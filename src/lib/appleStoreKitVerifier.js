/**
 * @license MIT
 * ============================================================================
 * src/lib/appleStoreKitVerifier.js — Zero-Account Client-Side Apple Purchase
 * & Studio Pass Cryptographic Verifier (Web Crypto API, Zero Dependencies)
 * ============================================================================
 * Plain-English Overview (100-Level Cryptography & Cross-Platform Guide):
 *   Suppose a listener buys an album or subscribes to the Studio Pass inside
 *   RaggieSoft Engine Room on their iPhone, iPad, Mac, or Apple TV, and wants
 *   to listen in 320 kbps High Quality, Apple Lossless, or watch Story Cinema
 *   on their Windows 11 PC or Web browser—without creating a user account or
 *   storing personal data in a cloud database.
 *
 *   How can a browser or Windows desktop app trust a pass file or 6-character
 *   pairing code without talking to an account database?
 *
 *   Every purchase in Apple's modern StoreKit 2 system produces a compact
 *   cryptographically signed receipt called a JWS (`header.payload.signature`).
 *   Inside `header.x5c`, Apple embeds a 3-certificate X.509 digital signature
 *   chain leading all the way up to Apple's master root certificate
 *   ("Apple Root CA - G3").
 *
 *   This module uses the browser's built-in W3C Web Crypto API (`crypto.subtle`)
 *   to perform the exact same verification offline on the listener's device:
 *     1. Decodes the Base64URL JWS header, payload, and signature.
 *     2. Parses each X.509 certificate's binary ASN.1 DER structure to extract
 *        its signed body (`TBSCertificate`), validity dates, `BasicConstraints`
 *        CA flag, public key (`SubjectPublicKeyInfo`), and ECDSA signature.
 *     3. Confirms the top certificate matches Apple's pinned SHA-256 root
 *        fingerprint (`Apple Root CA - G3`), verifies every signature down the
 *        certificate chain (`Root -> Intermediate -> Leaf`), and verifies that
 *        the Leaf certificate signed the JWS transaction itself.
 *     4. Confirms `bundleId === "com.raggiesoft.EngineRoom"`, checks that the
 *        purchase was not refunded (`revocationDate`), checks `expiresDate` on
 *        subscriptions against the current clock, and maps purchased album IDs
 *        deterministically to `artistSlug/albumSlug` keys in the catalog.
 * ============================================================================
 */

/**
 * Official SHA-256 DER fingerprint of "Apple Root CA - G3" (ECDSA P-384),
 * published by Apple PKI (`https://www.apple.com/certificateauthority/`).
 * Pinning this 64-character hex digest ensures nobody can mint a fake pass
 * signed by their own self-generated certificate chain.
 */
export const APPLE_ROOT_CA_G3_SHA256 =
	'63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179';

/**
 * Canonical Apple bundle identifier for RaggieSoft Engine Room across
 * iOS, iPadOS, macOS, and tvOS.
 */
export const ENGINE_ROOM_APPLE_BUNDLE_ID = 'com.raggiesoft.EngineRoom';

/**
 * 24-hour renewal grace buffer (in milliseconds) for active subscriptions so
 * normal App Store billing-cycle renewal handoffs or minor device clock drift
 * do not interrupt listening mid-day.
 */
const SUBSCRIPTION_RENEWAL_GRACE_MS = 24 * 60 * 60 * 1000;

/**
 * Maximum clock skew (24 hours) allowed for a JWS `signedDate` relative to the
 * verifying device's clock.
 */
const MAX_FUTURE_SIGNED_DATE_SKEW_MS = 24 * 60 * 60 * 1000;

/**
 * StoreKit 2 Subscription Product IDs:
 *   - Level 1 Studio Pass unlocks 320 kbps MP3, Apple Lossless (.m4a), and Story Cinema.
 *   - Level 2 Standard Pass is an iPhone/CarPlay 128 kbps offline commuter tier
 *     (recognized cleanly for messaging, while 128 kbps is already free on Web/Windows).
 */
const STUDIO_PASS_PRODUCT_IDS = new Set([
	'com.raggiesoft.engineroom.pass.studio.monthly',
	'com.raggiesoft.engineroom.pass.studio.annual'
]);

const STANDARD_PASS_PRODUCT_IDS = new Set([
	'com.raggiesoft.engineroom.pass.standard.monthly',
	'com.raggiesoft.engineroom.pass.standard.annual'
]);

/**
 * Explicit 3-SKU Deluxe family mappings matching `RaggieSoftModels.swift`
 * (`effectiveStoreKitConfig`) 1:1 so Standard, Deluxe 2-Disc, and Complete-My-Album
 * Disc 2 Upgrade purchases unlock the exact corresponding catalog albums.
 *
 * @type {Record<string, string[]>}
 */
const EXPLICIT_ALBUM_PRODUCT_MAP = {
	'com.raggiesoft.engineroom.album.electric_color.standard': [
		'the-stardust-engine/1987-electric-color'
	],
	'com.raggiesoft.engineroom.album.electric_color.deluxe': [
		'the-stardust-engine/1987-electric-color',
		'the-stardust-engine/2012-electric-color-deluxe-edition'
	],
	'com.raggiesoft.engineroom.album.electric_color.deluxe_upgrade': [
		'the-stardust-engine/2012-electric-color-deluxe-edition'
	],
	'com.raggiesoft.engineroom.album.neon_hearts.standard': [
		'the-stardust-engine/1989-neon-hearts'
	],
	'com.raggiesoft.engineroom.album.neon_hearts.deluxe': [
		'the-stardust-engine/1989-neon-hearts',
		'the-stardust-engine/2012-neon-hearts-deluxe-edition'
	],
	'com.raggiesoft.engineroom.album.neon_hearts.deluxe_upgrade': [
		'the-stardust-engine/2012-neon-hearts-deluxe-edition'
	]
};

/**
 * Converts a standard Base64 or URL-safe Base64URL string into a `Uint8Array`
 * of raw bytes. Base64URL replaces `+` with `-`, replaces `/` with `_`, and
 * omits trailing `=` padding characters so tokens can travel safely inside URLs.
 *
 * @param {string} input
 * @returns {Uint8Array}
 */
export function decodeBase64Flexible(input) {
	const cleaned = String(input || '')
		.trim()
		.replace(/-/g, '+')
		.replace(/_/g, '/')
		.replace(/\s+/g, '');
	const padLen = (4 - (cleaned.length % 4)) % 4;
	const padded = cleaned + '='.repeat(padLen);

	if (typeof atob === 'function') {
		const bin = atob(padded);
		const out = new Uint8Array(bin.length);
		for (let i = 0; i < bin.length; i += 1) {
			out[i] = bin.charCodeAt(i);
		}
		return out;
	}

	// Node.js fallback if `atob` is ever unavailable in an older runtime
	const buf = Buffer.from(padded, 'base64');
	return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

/**
 * Computes the lowercase 64-character hexadecimal SHA-256 digest of a byte buffer
 * using Web Crypto (`crypto.subtle.digest`).
 *
 * @param {Uint8Array} bytes
 * @returns {Promise<string>}
 */
export async function sha256Hex(bytes) {
	const subtle = globalThis.crypto?.subtle;
	if (!subtle) {
		throw new Error('Web Crypto API (crypto.subtle) is required to verify pass signatures.');
	}
	const copy = new Uint8Array(bytes.byteLength);
	copy.set(bytes);
	const digestBuffer = await subtle.digest('SHA-256', copy);
	const digestBytes = new Uint8Array(digestBuffer);
	let hex = '';
	for (let i = 0; i < digestBytes.length; i += 1) {
		hex += digestBytes[i].toString(16).padStart(2, '0');
	}
	return hex;
}

/**
 * ============================================================================
 * Minimal ASN.1 DER Reader for X.509 Digital Certificates (RFC 5280)
 * ============================================================================
 * Plain-English Explanation:
 *   Digital certificates (`x5c`) are encoded in a compact binary format called
 *   ASN.1 DER (Distinguished Encoding Rules). Every value is stored as a
 *   3-part "TLV" box:
 *     - Tag (`1 byte`, e.g., `0x30` for SEQUENCE, `0x02` for INTEGER, `0x06` for OID)
 *     - Length (`1 byte` if `< 128`, or `0x80 | numLenBytes` followed by big-endian length)
 *     - Value (`length` raw bytes)
 *
 *   Because X.509 signatures sign the exact raw bytes of `tbsCertificate`,
 *   preserving both `raw` (Tag + Length + Value) and `value` (Value only) lets
 *   `crypto.subtle.verify()` check Apple's signatures byte-for-byte!
 */

/**
 * Reads a single ASN.1 DER TLV node starting at `offset` inside `bytes`.
 *
 * @param {Uint8Array} bytes
 * @param {number} offset
 * @returns {{ tag: number, headerLen: number, length: number, totalLen: number, raw: Uint8Array, value: Uint8Array }}
 */
function readDerNode(bytes, offset) {
	if (offset < 0 || offset >= bytes.length) {
		throw new Error('ASN.1 DER parse error: unexpected end of certificate.');
	}
	const tag = bytes[offset];
	if (offset + 1 >= bytes.length) {
		throw new Error('ASN.1 DER parse error: truncated length byte.');
	}

	const firstLenByte = bytes[offset + 1];
	let length = 0;
	let headerLen = 2;

	if ((firstLenByte & 0x80) === 0) {
		// Short form: length fits directly in 7 bits (`0..127`)
		length = firstLenByte;
	} else {
		// Long form: lower 7 bits tell how many big-endian length bytes follow
		const numLenBytes = firstLenByte & 0x7f;
		if (numLenBytes === 0 || numLenBytes > 4 || offset + 2 + numLenBytes > bytes.length) {
			throw new Error('ASN.1 DER parse error: unsupported or truncated length field.');
		}
		for (let i = 0; i < numLenBytes; i += 1) {
			length = (length << 8) | bytes[offset + 2 + i];
		}
		headerLen = 2 + numLenBytes;
	}

	const totalLen = headerLen + length;
	if (offset + totalLen > bytes.length) {
		throw new Error('ASN.1 DER parse error: element exceeds certificate boundary.');
	}

	return {
		tag,
		headerLen,
		length,
		totalLen,
		raw: bytes.subarray(offset, offset + totalLen),
		value: bytes.subarray(offset + headerLen, offset + totalLen)
	};
}

/**
 * Splits a constructed ASN.1 container's `value` slice into its sequential child nodes.
 *
 * @param {Uint8Array} containerValue
 * @returns {Array<ReturnType<typeof readDerNode>>}
 */
function readDerChildren(containerValue) {
	/** @type {Array<ReturnType<typeof readDerNode>>} */
	const children = [];
	let cursor = 0;
	while (cursor < containerValue.length) {
		const node = readDerNode(containerValue, cursor);
		children.push(node);
		cursor += node.totalLen;
	}
	return children;
}

/**
 * Decodes an ASN.1 `OBJECT IDENTIFIER` (`tag === 0x06`) value slice into its
 * standard dotted decimal string (for example, `'1.2.840.10045.4.3.2'`).
 *
 * @param {Uint8Array} oidValueBytes
 * @returns {string}
 */
function decodeDerOid(oidValueBytes) {
	if (!oidValueBytes || oidValueBytes.length === 0) {
		throw new Error('ASN.1 DER parse error: empty OBJECT IDENTIFIER.');
	}
	const b0 = oidValueBytes[0];
	const firstArc = b0 >= 80 ? 2 : Math.floor(b0 / 40);
	const secondArc = b0 >= 80 ? b0 - 80 : b0 % 40;
	const parts = [String(firstArc), String(secondArc)];

	let acc = 0n;
	for (let i = 1; i < oidValueBytes.length; i += 1) {
		const byte = oidValueBytes[i];
		acc = (acc << 7n) | BigInt(byte & 0x7f);
		if ((byte & 0x80) === 0) {
			parts.push(acc.toString(10));
			acc = 0n;
		}
	}
	return parts.join('.');
}

/**
 * Parses an ASN.1 `UTCTime` (`0x17`, `YYMMDDHHMMSSZ`) or `GeneralizedTime`
 * (`0x18`, `YYYYMMDDHHMMSSZ`) node into a Unix epoch millisecond timestamp.
 * Per RFC 5280 §4.1.2.5.1, 2-digit `UTCTime` years `>= 50` represent `1950–1999`
 * and `< 50` represent `2000–2049`.
 *
 * @param {ReturnType<typeof readDerNode>} timeNode
 * @returns {number}
 */
function parseDerTimeMs(timeNode) {
	const text = new TextDecoder('ascii').decode(timeNode.value).trim();
	if (timeNode.tag === 0x17) {
		// UTCTime: YYMMDDHHMMSSZ
		const match = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(text);
		if (!match) {
			throw new Error(`Unsupported X.509 UTCTime value: ${text}`);
		}
		const yy = Number(match[1]);
		const fullYear = yy >= 50 ? 1900 + yy : 2000 + yy;
		return Date.UTC(
			fullYear,
			Number(match[2]) - 1,
			Number(match[3]),
			Number(match[4]),
			Number(match[5]),
			Number(match[6])
		);
	}
	if (timeNode.tag === 0x18) {
		// GeneralizedTime: YYYYMMDDHHMMSS(.fff)Z
		const match = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\.\d+)?Z$/.exec(text);
		if (!match) {
			throw new Error(`Unsupported X.509 GeneralizedTime value: ${text}`);
		}
		return Date.UTC(
			Number(match[1]),
			Number(match[2]) - 1,
			Number(match[3]),
			Number(match[4]),
			Number(match[5]),
			Number(match[6])
		);
	}
	throw new Error(`Unexpected ASN.1 time tag: 0x${timeNode.tag.toString(16)}`);
}

/**
 * Converts an ASN.1 DER `ECDSA-Sig-Value` (`SEQUENCE { r INTEGER, s INTEGER }`)
 * from an X.509 certificate into the fixed-width IEEE P1363 `r || s` byte array
 * expected by Web Crypto (`64` bytes for P-256, `96` bytes for P-384).
 *
 * @param {Uint8Array} derSignatureBytes
 * @param {number} coordinateByteLength
 * @returns {Uint8Array}
 */
function derEcdsaSigToP1363(derSignatureBytes, coordinateByteLength) {
	const seq = readDerNode(derSignatureBytes, 0);
	if (seq.tag !== 0x30 || seq.totalLen !== derSignatureBytes.length) {
		throw new Error('Invalid DER ECDSA signature SEQUENCE.');
	}
	const parts = readDerChildren(seq.value);
	if (parts.length !== 2 || parts[0].tag !== 0x02 || parts[1].tag !== 0x02) {
		throw new Error('Invalid DER ECDSA signature INTEGER components.');
	}

	const out = new Uint8Array(coordinateByteLength * 2);
	for (let idx = 0; idx < 2; idx += 1) {
		let intBytes = parts[idx].value;
		// Strip leading 0x00 sign-padding byte(s) added by two's-complement ASN.1 INTEGER
		while (intBytes.length > 0 && intBytes[0] === 0x00) {
			intBytes = intBytes.subarray(1);
		}
		if (intBytes.length > coordinateByteLength) {
			throw new Error('ECDSA signature integer exceeds curve coordinate size.');
		}
		const targetStart = idx * coordinateByteLength + (coordinateByteLength - intBytes.length);
		out.set(intBytes, targetStart);
	}
	return out;
}

/**
 * Parses an X.509 v3 DER certificate byte array into the fields needed for
 * full chain validation (`tbsRaw`, signature OID & bytes, validity dates,
 * `SubjectPublicKeyInfo` curve & DER, and `isCa` from `BasicConstraints`).
 *
 * @param {Uint8Array} certDerBytes
 */
export function parseX509Certificate(certDerBytes) {
	const rootSeq = readDerNode(certDerBytes, 0);
	if (rootSeq.tag !== 0x30) {
		throw new Error('X.509 certificate is not an ASN.1 SEQUENCE.');
	}
	const topChildren = readDerChildren(rootSeq.value);
	if (topChildren.length < 3) {
		throw new Error('X.509 certificate missing TBSCertificate, signatureAlgorithm, or signature.');
	}

	const tbsNode = topChildren[0];
	const sigAlgNode = topChildren[1];
	const sigBitStringNode = topChildren[2];

	if (tbsNode.tag !== 0x30 || sigAlgNode.tag !== 0x30 || sigBitStringNode.tag !== 0x03) {
		throw new Error('Malformed top-level X.509 certificate sections.');
	}

	// 1. Signature algorithm OID on outer Certificate (`ecdsa-with-SHA256` or `ecdsa-with-SHA384`)
	const sigAlgChildren = readDerChildren(sigAlgNode.value);
	if (sigAlgChildren.length < 1 || sigAlgChildren[0].tag !== 0x06) {
		throw new Error('Missing X.509 signatureAlgorithm OID.');
	}
	const signatureAlgorithmOid = decodeDerOid(sigAlgChildren[0].value);

	// 2. Signature BIT STRING (first byte = unused bits count, must be 0x00 for ECDSA)
	if (sigBitStringNode.value.length < 2 || sigBitStringNode.value[0] !== 0x00) {
		throw new Error('Invalid X.509 signatureValue BIT STRING.');
	}
	const signatureDerBytes = sigBitStringNode.value.subarray(1);

	// 3. Parse TBSCertificate children
	const tbsChildren = readDerChildren(tbsNode.value);
	let idx = 0;
	// Optional explicit `[0] Version` (`tag === 0xa0`)
	if (tbsChildren[0]?.tag === 0xa0) {
		idx = 1;
	}
	if (tbsChildren.length < idx + 6) {
		throw new Error('Truncated X.509 TBSCertificate fields.');
	}

	const validityNode = tbsChildren[idx + 3];
	const spkiNode = tbsChildren[idx + 5];

	// Validity `[notBefore, notAfter]`
	const validityChildren = readDerChildren(validityNode.value);
	if (validityChildren.length < 2) {
		throw new Error('Malformed X.509 Validity period.');
	}
	const notBeforeMs = parseDerTimeMs(validityChildren[0]);
	const notAfterMs = parseDerTimeMs(validityChildren[1]);

	// SubjectPublicKeyInfo (`SEQUENCE { AlgorithmIdentifier, subjectPublicKey BIT STRING }`)
	const spkiChildren = readDerChildren(spkiNode.value);
	if (spkiChildren.length < 2 || spkiChildren[0].tag !== 0x30) {
		throw new Error('Malformed X.509 SubjectPublicKeyInfo.');
	}
	const pubAlgChildren = readDerChildren(spkiChildren[0].value);
	if (pubAlgChildren.length < 2 || pubAlgChildren[0].tag !== 0x06 || pubAlgChildren[1].tag !== 0x06) {
		throw new Error('X.509 public key is not a standard named-curve ECDSA key.');
	}
	const pubKeyTypeOid = decodeDerOid(pubAlgChildren[0].value);
	const curveOid = decodeDerOid(pubAlgChildren[1].value);
	if (pubKeyTypeOid !== '1.2.840.10045.2.1') {
		throw new Error(`Unsupported X.509 public key algorithm OID: ${pubKeyTypeOid}`);
	}

	/** @type {'P-256' | 'P-384'} */
	let namedCurve;
	let coordinateBytes = 32;
	if (curveOid === '1.2.840.10045.3.1.7') {
		namedCurve = 'P-256';
		coordinateBytes = 32;
	} else if (curveOid === '1.3.132.0.34') {
		namedCurve = 'P-384';
		coordinateBytes = 48;
	} else {
		throw new Error(`Unsupported X.509 ECDSA curve OID: ${curveOid}`);
	}

	// 4. Inspect X.509v3 Extensions (`[3] EXPLICIT`, `tag === 0xa3`) for `BasicConstraints` (`2.5.29.19`)
	let isCa = false;
	for (let extContainerIdx = idx + 6; extContainerIdx < tbsChildren.length; extContainerIdx += 1) {
		const candidate = tbsChildren[extContainerIdx];
		if (candidate.tag === 0xa3) {
			const extSeq = readDerNode(candidate.value, 0);
			if (extSeq.tag === 0x30) {
				const extensions = readDerChildren(extSeq.value);
				for (const ext of extensions) {
					if (ext.tag !== 0x30) continue;
					const extFields = readDerChildren(ext.value);
					if (extFields.length < 2 || extFields[0].tag !== 0x06) continue;
					const extOid = decodeDerOid(extFields[0].value);
					if (extOid === '2.5.29.19') {
						// BasicConstraints value is inside the trailing OCTET STRING (`0x04`)
						const octetNode = extFields[extFields.length - 1];
						if (octetNode.tag === 0x04 && octetNode.value.length > 0) {
							const bcSeq = readDerNode(octetNode.value, 0);
							if (bcSeq.tag === 0x30 && bcSeq.value.length > 0) {
								const bcFields = readDerChildren(bcSeq.value);
								// First optional field is `cA BOOLEAN` (`tag === 0x01`, non-zero = TRUE)
								if (
									bcFields.length > 0 &&
									bcFields[0].tag === 0x01 &&
									bcFields[0].value.length === 1 &&
									bcFields[0].value[0] !== 0x00
								) {
									isCa = true;
								}
							}
						}
					}
				}
			}
		}
	}

	return {
		tbsRaw: tbsNode.raw,
		signatureAlgorithmOid,
		signatureDerBytes,
		notBeforeMs,
		notAfterMs,
		spkiRaw: spkiNode.raw,
		namedCurve,
		coordinateBytes,
		isCa
	};
}

/**
 * Imports a parsed X.509 certificate's `SubjectPublicKeyInfo` (`spkiRaw`) into
 * Web Crypto as an ECDSA verification `CryptoKey`.
 *
 * @param {ReturnType<typeof parseX509Certificate>} parsedCert
 * @returns {Promise<CryptoKey>}
 */
async function importCertVerifyKey(parsedCert) {
	const subtle = globalThis.crypto?.subtle;
	if (!subtle) {
		throw new Error('Web Crypto API (crypto.subtle) is unavailable.');
	}
	const spkiCopy = new Uint8Array(parsedCert.spkiRaw.byteLength);
	spkiCopy.set(parsedCert.spkiRaw);
	return subtle.importKey(
		'spki',
		spkiCopy,
		{ name: 'ECDSA', namedCurve: parsedCert.namedCurve },
		false,
		['verify']
	);
}

/**
 * Verifies that `issuerCert` cryptographically signed `childCert.tbsRaw`.
 *
 * @param {ReturnType<typeof parseX509Certificate>} childCert
 * @param {ReturnType<typeof parseX509Certificate>} issuerCert
 * @returns {Promise<boolean>}
 */
async function verifyCertificateSignature(childCert, issuerCert) {
	const subtle = globalThis.crypto?.subtle;
	if (!subtle) return false;

	/** @type {'SHA-256' | 'SHA-384'} */
	let hashName;
	if (childCert.signatureAlgorithmOid === '1.2.840.10045.4.3.2') {
		hashName = 'SHA-256';
	} else if (childCert.signatureAlgorithmOid === '1.2.840.10045.4.3.3') {
		hashName = 'SHA-384';
	} else {
		throw new Error(`Unsupported X.509 signature hash OID: ${childCert.signatureAlgorithmOid}`);
	}

	const issuerKey = await importCertVerifyKey(issuerCert);
	const p1363Sig = derEcdsaSigToP1363(childCert.signatureDerBytes, issuerCert.coordinateBytes);
	const tbsCopy = new Uint8Array(childCert.tbsRaw.byteLength);
	tbsCopy.set(childCert.tbsRaw);

	return subtle.verify(
		{ name: 'ECDSA', hash: hashName },
		issuerKey,
		/** @type {BufferSource} */ (p1363Sig),
		/** @type {BufferSource} */ (tbsCopy)
	);
}

/**
 * Verifies a single Apple StoreKit 2 `JWSTransaction` compact token (`header.payload.signature`)
 * and returns its verified transaction claims.
 *
 * @param {string} jwsToken
 * @param {Object} [options]
 * @param {string[]} [options.trustedRootSha256Hex] - Defaults to `[APPLE_ROOT_CA_G3_SHA256]`
 * @param {string} [options.expectedBundleId] - Defaults to `ENGINE_ROOM_APPLE_BUNDLE_ID`
 * @param {boolean} [options.allowXcodeEnvironment] - Allows Xcode `.storekit` single-cert tokens on localhost/dev only
 * @param {number} [options.nowMs] - Override current timestamp for deterministic unit tests
 * @returns {Promise<{
 *   productId: string,
 *   bundleId: string,
 *   environment: string,
 *   transactionId: string,
 *   originalTransactionId: string,
 *   purchaseDateMs: number,
 *   expiresDateMs: number,
 *   revocationDateMs: number,
 *   signedDateMs: number
 * }>}
 */
export async function verifyAppleStoreKitTransactionJws(jwsToken, options = {}) {
	const subtle = globalThis.crypto?.subtle;
	if (!subtle) {
		throw new Error('Your browser does not support Web Crypto verification (requires HTTPS or localhost).');
	}

	const trimmed = String(jwsToken || '').trim();
	const parts = trimmed.split('.');
	if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
		throw new Error('Invalid pass token format (expected 3-part signed JWS).');
	}

	const decoder = new TextDecoder('utf-8');
	const header = JSON.parse(decoder.decode(decodeBase64Flexible(parts[0])));
	const payload = JSON.parse(decoder.decode(decodeBase64Flexible(parts[1])));
	const jwsSigBytes = decodeBase64Flexible(parts[2]);

	if (header?.alg !== 'ES256') {
		throw new Error(`Unsupported JWS signature algorithm: ${String(header?.alg || 'none')}`);
	}
	if (!Array.isArray(header?.x5c) || header.x5c.length === 0) {
		throw new Error('Pass token is missing its Apple x5c certificate chain.');
	}

	const nowMs = typeof options.nowMs === 'number' ? options.nowMs : Date.now();
	const environment = String(payload?.environment || 'Production');
	const expectedBundleId = options.expectedBundleId || ENGINE_ROOM_APPLE_BUNDLE_ID;

	if (String(payload?.bundleId || '') !== expectedBundleId) {
		throw new Error(`Pass bundle mismatch (expected ${expectedBundleId}).`);
	}

	const certDers = header.x5c.map((/** @type {string} */ b64) => decodeBase64Flexible(b64));
	const parsedCerts = certDers.map((/** @type {Uint8Array} */ der) => parseX509Certificate(der));

	const isLocalXcodeToken =
		environment === 'Xcode' && Boolean(options.allowXcodeEnvironment) && parsedCerts.length >= 1;

	if (!isLocalXcodeToken) {
		// Production & TestFlight/App Store Sandbox MUST carry a full 3+ certificate chain
		// anchored to Apple's pinned Root CA (`Apple Root CA - G3`).
		if (parsedCerts.length < 3) {
			throw new Error('Incomplete Apple certificate chain in pass token.');
		}

		const trustedRoots = new Set(
			(options.trustedRootSha256Hex || [APPLE_ROOT_CA_G3_SHA256]).map((h) => h.toLowerCase())
		);
		const rootDer = certDers[certDers.length - 1];
		const rootSha256 = await sha256Hex(rootDer);
		if (!trustedRoots.has(rootSha256)) {
			throw new Error('Certificate chain is not anchored to Apple Root CA - G3.');
		}

		// Validate certificate timestamps at the moment Apple signed the JWS (`signedDate`),
		// matching Apple's official `SignedDataVerifier` so permanent Non-Consumable album
		// pass files remain offline-verifiable years after Apple rotates short-lived leaf keys.
		const rawSignedDate = Number(payload?.signedDate) || nowMs;
		if (rawSignedDate > nowMs + MAX_FUTURE_SIGNED_DATE_SKEW_MS) {
			throw new Error('Pass token has an invalid future signature timestamp.');
		}
		const certValidationTimeMs = rawSignedDate > 0 ? rawSignedDate : nowMs;

		for (let i = 0; i < parsedCerts.length; i += 1) {
			const cert = parsedCerts[i];
			if (certValidationTimeMs < cert.notBeforeMs || certValidationTimeMs > cert.notAfterMs) {
				throw new Error(`Certificate ${i} in pass chain was outside its validity window.`);
			}
			// Every intermediate and root certificate (`i > 0`) MUST assert `BasicConstraints cA = TRUE`
			if (i > 0 && !cert.isCa) {
				throw new Error(`Certificate ${i} in pass chain is not authorized as a Certificate Authority.`);
			}
		}

		// Verify every link in the X.509 chain (`x5c[i + 1]` signed `x5c[i]`), plus root self-signature
		for (let i = 0; i < parsedCerts.length - 1; i += 1) {
			const ok = await verifyCertificateSignature(parsedCerts[i], parsedCerts[i + 1]);
			if (!ok) {
				throw new Error(`Apple certificate chain signature failed at link ${i}.`);
			}
		}
		const rootSelfOk = await verifyCertificateSignature(
			parsedCerts[parsedCerts.length - 1],
			parsedCerts[parsedCerts.length - 1]
		);
		if (!rootSelfOk) {
			throw new Error('Apple root certificate self-signature check failed.');
		}
	}

	// Verify the leaf certificate (`x5c[0]`, ECDSA P-256) signed the JWS (`ASCII(header.payload)`)
	const leafCert = parsedCerts[0];
	if (leafCert.namedCurve !== 'P-256' || jwsSigBytes.length !== 64) {
		throw new Error('Invalid ES256 leaf key or JWS signature length.');
	}
	const leafKey = await importCertVerifyKey(leafCert);
	const signingInputBytes = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
	const jwsSigCopy = new Uint8Array(jwsSigBytes.byteLength);
	jwsSigCopy.set(jwsSigBytes);

	const jwsValid = await subtle.verify(
		{ name: 'ECDSA', hash: 'SHA-256' },
		leafKey,
		jwsSigCopy,
		signingInputBytes
	);
	if (!jwsValid) {
		throw new Error('Pass JWS cryptographic signature check failed.');
	}

	const productId = String(payload?.productId || '').trim();
	if (!productId) {
		throw new Error('Verified pass token is missing productId.');
	}

	return {
		productId,
		bundleId: String(payload.bundleId),
		environment,
		transactionId: String(payload?.transactionId || ''),
		originalTransactionId: String(payload?.originalTransactionId || ''),
		purchaseDateMs: Number(payload?.purchaseDate) || 0,
		expiresDateMs: Number(payload?.expiresDate) || 0,
		revocationDateMs: Number(payload?.revocationDate) || 0,
		signedDateMs: Number(payload?.signedDate) || 0
	};
}

/**
 * Computes the deterministic StoreKit 2 Non-Consumable Product ID for a single-edition
 * completed catalog album, matching `AlbumSummary.effectiveStoreKitConfig` in
 * `RaggieSoftModels.swift` 1:1:
 *   `1985-without-the-leash` -> `com.raggiesoft.engineroom.album.without_the_leash.standard`
 *
 * @param {string} albumSlug
 * @returns {string}
 */
export function deriveStandardStoreKitProductId(albumSlug) {
	const stripped = String(albumSlug || '')
		.trim()
		.replace(/^\d{4}-/, '')
		.replace(/-/g, '_')
		.toLowerCase();
	return stripped ? `com.raggiesoft.engineroom.album.${stripped}.standard` : '';
}

/**
 * Maps a verified Apple StoreKit 2 `productId` onto one or more `artistSlug/albumSlug`
 * keys in `catalogAlbums` using deterministic catalog rules (never trusting unverified
 * outer JSON hints to remap an unrelated SKU).
 *
 * @param {string} productId
 * @param {Array<any>} catalogAlbums
 * @returns {string[]}
 */
export function mapStoreKitProductToCatalogAlbumKeys(productId, catalogAlbums = []) {
	const pid = String(productId || '').trim().toLowerCase();
	if (!pid.startsWith('com.raggiesoft.engineroom.album.')) {
		return [];
	}

	/** @type {Set<string>} */
	const matchedKeys = new Set();

	// 1. Explicit Deluxe & Standard 3-SKU families (*Electric Color* & *Neon Hearts*)
	const explicitList = EXPLICIT_ALBUM_PRODUCT_MAP[pid];
	if (explicitList) {
		for (const key of explicitList) {
			matchedKeys.add(key.toLowerCase());
		}
	}

	// 2. Match against `catalogAlbums` (`album.storekit` explicit config or derived `.standard` SKU)
	for (const alb of catalogAlbums) {
		const artistSlug = String(alb?.artistSlug || '').trim().toLowerCase();
		const albumSlug = String(alb?.slug || alb?.albumSlug || '').trim().toLowerCase();
		if (!artistSlug || !albumSlug) continue;
		const key = `${artistSlug}/${albumSlug}`;

		const sk = alb?.storekit;
		if (sk && typeof sk === 'object') {
			const stdId = String(sk.standardProductId || '').toLowerCase();
			const dlxId = String(sk.deluxeProductId || '').toLowerCase();
			const upgId = String(sk.deluxeUpgradeProductId || '').toLowerCase();
			if (pid === stdId || pid === dlxId || pid === upgId) {
				matchedKeys.add(key);
				continue;
			}
		}

		if (deriveStandardStoreKitProductId(albumSlug) === pid) {
			matchedKeys.add(key);
		}
	}

	return Array.from(matchedKeys);
}

/**
 * Verifies an entire `.engineroom-pass` JSON bundle (or 5-minute pairing relay bundle)
 * containing `signedTransactions: string[]` and resolves all currently active entitlements.
 *
 * @param {string | Record<string, any>} rawPassInput
 * @param {Array<any>} catalogAlbums
 * @param {Object} [options]
 * @param {string[]} [options.trustedRootSha256Hex]
 * @param {boolean} [options.allowXcodeEnvironment]
 * @param {number} [options.nowMs]
 * @returns {Promise<{
 *   ok: boolean,
 *   message: string,
 *   hasStudioPass: boolean,
 *   studioPassExpiresAtMs: number,
 *   hasStandardCommuterPass: boolean,
 *   unlockedAlbumKeys: string[],
 *   verifiedSignedTransactions: string[],
 *   environment: string
 * }>}
 */
export async function verifyAppleEngineRoomPassBundle(rawPassInput, catalogAlbums = [], options = {}) {
	/** @type {any} */
	let doc = rawPassInput;
	if (typeof rawPassInput === 'string') {
		try {
			doc = JSON.parse(rawPassInput);
		} catch {
			return {
				ok: false,
				message: 'That file does not look like a valid RaggieSoft Engine Room Pass.',
				hasStudioPass: false,
				studioPassExpiresAtMs: 0,
				hasStandardCommuterPass: false,
				unlockedAlbumKeys: [],
				verifiedSignedTransactions: [],
				environment: ''
			};
		}
	}

	// Support either a direct `.engineroom-pass` document or an embedded `applePurchasePass` block
	const passObj =
		doc?.applePurchasePass && typeof doc.applePurchasePass === 'object'
			? doc.applePurchasePass
			: doc;

	const rawTokens = Array.isArray(passObj?.signedTransactions) ? passObj.signedTransactions : [];
	if (rawTokens.length === 0) {
		return {
			ok: false,
			message: 'No active Apple purchases or Studio Pass receipts were found in that pass.',
			hasStudioPass: false,
			studioPassExpiresAtMs: 0,
			hasStandardCommuterPass: false,
			unlockedAlbumKeys: [],
			verifiedSignedTransactions: [],
			environment: ''
		};
	}

	const nowMs = typeof options.nowMs === 'number' ? options.nowMs : Date.now();
	const isLocalDevOrigin =
		typeof window !== 'undefined' &&
		(window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
	const allowXcode = options.allowXcodeEnvironment ?? isLocalDevOrigin;

	let hasStudioPass = false;
	let studioPassExpiresAtMs = 0;
	let expiredStudioPassSeen = false;
	let hasStandardCommuterPass = false;
	let detectedEnvironment = '';
	/** @type {Set<string>} */
	const unlockedAlbums = new Set();
	/** @type {string[]} */
	const verifiedTokens = [];
	/** @type {string[]} */
	const errors = [];

	for (const token of rawTokens) {
		if (typeof token !== 'string' || !token.includes('.')) continue;
		try {
			const tx = await verifyAppleStoreKitTransactionJws(token, {
				...options,
				nowMs,
				allowXcodeEnvironment: allowXcode
			});

			// Skip refunded / revoked transactions
			if (tx.revocationDateMs > 0) {
				continue;
			}

			detectedEnvironment = detectedEnvironment || tx.environment;
			const pidLower = tx.productId.toLowerCase();

			if (STUDIO_PASS_PRODUCT_IDS.has(pidLower)) {
				// Auto-renewable Studio Pass requires a non-expired `expiresDate`
				if (tx.expiresDateMs > 0 && tx.expiresDateMs + SUBSCRIPTION_RENEWAL_GRACE_MS >= nowMs) {
					hasStudioPass = true;
					const effectiveExpiry = tx.expiresDateMs + SUBSCRIPTION_RENEWAL_GRACE_MS;
					if (effectiveExpiry > studioPassExpiresAtMs) {
						studioPassExpiresAtMs = effectiveExpiry;
					}
					verifiedTokens.push(token.trim());
				} else {
					expiredStudioPassSeen = true;
				}
				continue;
			}

			if (STANDARD_PASS_PRODUCT_IDS.has(pidLower)) {
				if (tx.expiresDateMs > 0 && tx.expiresDateMs + SUBSCRIPTION_RENEWAL_GRACE_MS >= nowMs) {
					hasStandardCommuterPass = true;
				}
				continue;
			}

			const albumKeys = mapStoreKitProductToCatalogAlbumKeys(pidLower, catalogAlbums);
			if (albumKeys.length > 0) {
				for (const k of albumKeys) {
					unlockedAlbums.add(k);
				}
				verifiedTokens.push(token.trim());
			}
		} catch (err) {
			errors.push(err instanceof Error ? err.message : String(err));
		}
	}

	// If a listener bought `.standard` AND later bought `.deluxe_upgrade` for *Electric Color*
	// or *Neon Hearts*, both keys are already in `unlockedAlbums` (`1987-electric-color` +
	// `2012-electric-color-deluxe-edition`).
	const unlockedAlbumKeys = Array.from(unlockedAlbums);

	if (!hasStudioPass && unlockedAlbumKeys.length === 0) {
		if (expiredStudioPassSeen) {
			return {
				ok: false,
				message:
					'That Studio Pass subscription receipt has expired. Open RaggieSoft Engine Room on your Apple device after your latest renewal to generate a fresh pass.',
				hasStudioPass: false,
				studioPassExpiresAtMs: 0,
				hasStandardCommuterPass,
				unlockedAlbumKeys: [],
				verifiedSignedTransactions: [],
				environment: detectedEnvironment
			};
		}
		if (hasStandardCommuterPass) {
			return {
				ok: false,
				message:
					'Your Apple Standard Pass is for 128 kbps offline commuting on iPhone & CarPlay (128 kbps streaming and downloads are already free here). Upgrade to Studio Pass or purchase an album for 320 kbps, Apple Lossless & Story Cinema.',
				hasStudioPass: false,
				studioPassExpiresAtMs: 0,
				hasStandardCommuterPass: true,
				unlockedAlbumKeys: [],
				verifiedSignedTransactions: [],
				environment: detectedEnvironment
			};
		}
		return {
			ok: false,
			message:
				errors[0] ||
				'Could not verify any active Studio Pass or completed album purchases in that pass.',
			hasStudioPass: false,
			studioPassExpiresAtMs: 0,
			hasStandardCommuterPass: false,
			unlockedAlbumKeys: [],
			verifiedSignedTransactions: [],
			environment: detectedEnvironment
		};
	}

	// Build a warm, consumer-friendly confirmation message with zero developer jargon
	/** @type {string[]} */
	const unlockedParts = [];
	if (hasStudioPass) {
		const realExpiryDate = new Date(
			Math.max(nowMs, studioPassExpiresAtMs - SUBSCRIPTION_RENEWAL_GRACE_MS)
		);
		const formattedDate = realExpiryDate.toLocaleDateString('en-US', {
			month: 'short',
			day: 'numeric',
			year: 'numeric'
		});
		unlockedParts.push(`Studio Pass active through ${formattedDate}`);
	}
	if (unlockedAlbumKeys.length > 0) {
		unlockedParts.push(
			`${unlockedAlbumKeys.length} permanent ${unlockedAlbumKeys.length === 1 ? 'album' : 'albums'} unlocked`
		);
	}

	return {
		ok: true,
		message: `Apple purchases linked! Unlocked 320 kbps High Quality, Apple Lossless & Story Cinema (${unlockedParts.join(' + ')}).`,
		hasStudioPass,
		studioPassExpiresAtMs,
		hasStandardCommuterPass,
		unlockedAlbumKeys,
		verifiedSignedTransactions: verifiedTokens,
		environment: detectedEnvironment
	};
}
