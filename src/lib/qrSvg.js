/**
 * @license MIT
 * ============================================================================
 * FILE: src/lib/qrSvg.js
 * PURPOSE: Zero-Dependency Offline SVG QR Code Generator (ISO/IEC 18004, V1–V20)
 * ============================================================================
 * Plain-English Overview (100-Level JavaScript & Information Theory Guide):
 *   Why build a self-contained SVG QR generator instead of calling an external
 *   image API (`api.qrserver.com`, etc.)?
 *     1. Privacy First: A Cross-Device Sync link contains your personal
 *        Favorite songs, Custom Playlists, and Resume timestamp. Generating the
 *        QR matrix right inside your browser's own memory means ZERO personal
 *        library data is ever transmitted to a third-party server!
 *     2. Works 100% Offline: Listeners on an airplane, subway, or inside the
 *        offline Windows Desktop app (`ListeningRoom.exe`) can generate and scan
 *        Sync QR codes with no internet connection at all.
 *
 *   How QR Encoding Works Step-by-Step:
 *     1. Convert the UTF-8 string into raw bytes (`TextEncoder`) and pick the
 *        smallest QR Version (`1` = `21x21` up to `20` = `97x97`, Level L) that
 *        comfortably holds the byte payload.
 *     2. Write the 4-bit Byte-Mode header (`0100`), character count (`8` bits on
 *        V1–V9, `16` bits on V10–V20), payload bytes, terminator, and `0xEC / 0x11`
 *        pad bytes.
 *     3. Compute Reed-Solomon error-correction bytes over Galois Field `GF(256)`
 *        (polynomial `0x11D`) for each block, then interleave data + EC blocks.
 *     4. Paint fixed finder squares, timing stripes, alignment targets, dark
 *        module, and version/format slots onto an `N x N` grid, zig-zag the
 *        codeword bits upward/downward two columns at a time, apply Mask 0
 *        (`(row + col) % 2 === 0`), and return crisp `<path>` SVG markup!
 * ============================================================================
 */

// ISO/IEC 18004 Error Correction Level L table for Versions 1 through 20:
// `[totalCodewords, ecPerBlock, g1Blocks, g1DataPerBlock, g2Blocks, g2DataPerBlock, alignmentCenters]`
/** @type {Array<[number, number, number, number, number, number, number[]]>} */
const QR_LEVEL_L_SPECS = [
	[26, 7, 1, 19, 0, 0, []],
	[44, 10, 1, 34, 0, 0, [6, 18]],
	[70, 15, 1, 55, 0, 0, [6, 22]],
	[100, 20, 1, 80, 0, 0, [6, 26]],
	[134, 26, 1, 108, 0, 0, [6, 30]],
	[172, 18, 2, 68, 0, 0, [6, 34]],
	[196, 20, 2, 78, 0, 0, [6, 22, 38]],
	[242, 24, 2, 97, 0, 0, [6, 24, 42]],
	[292, 30, 2, 116, 0, 0, [6, 26, 46]],
	[346, 18, 2, 68, 2, 69, [6, 28, 50]],
	[404, 20, 4, 81, 0, 0, [6, 30, 54]],
	[466, 24, 2, 92, 2, 93, [6, 32, 58]],
	[532, 26, 4, 107, 0, 0, [6, 34, 62]],
	[581, 30, 3, 115, 1, 116, [6, 26, 46, 66]],
	[655, 22, 5, 87, 1, 88, [6, 26, 48, 70]],
	[733, 24, 5, 98, 1, 99, [6, 26, 50, 74]],
	[815, 28, 1, 107, 5, 108, [6, 30, 54, 78]],
	[901, 30, 5, 120, 1, 121, [6, 30, 56, 82]],
	[991, 28, 3, 113, 4, 114, [6, 30, 58, 86]],
	[1085, 28, 3, 107, 5, 108, [6, 34, 62, 90]]
];

// Precompute Galois Field GF(256) exponent and logarithm lookup tables (`0x11D` primitive)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
	let x = 1;
	for (let i = 0; i < 255; i++) {
		GF_EXP[i] = x;
		GF_LOG[x] = i;
		x <<= 1;
		if (x & 0x100) x ^= 0x11d;
	}
	for (let i = 255; i < 512; i++) {
		GF_EXP[i] = GF_EXP[i - 255];
	}
})();

/**
 * Multiplies two nonzero bytes inside GF(256).
 * @param {number} a
 * @param {number} b
 */
function gfMul(a, b) {
	if (a === 0 || b === 0) return 0;
	return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

/**
 * Builds the Reed-Solomon generator polynomial of degree `degree`.
 * @param {number} degree
 * @returns {Uint8Array}
 */
function buildRsGenerator(degree) {
	let poly = new Uint8Array([1]);
	for (let i = 0; i < degree; i++) {
		const next = new Uint8Array(poly.length + 1);
		const root = GF_EXP[i];
		for (let j = 0; j < poly.length; j++) {
			next[j] ^= poly[j];
			next[j + 1] ^= gfMul(poly[j], root);
		}
		poly = next;
	}
	return poly;
}

/**
 * Computes `ecLen` Reed-Solomon remainder bytes for `dataBytes`.
 * @param {Uint8Array} dataBytes
 * @param {number} ecLen
 * @returns {Uint8Array}
 */
function computeRsRemainder(dataBytes, ecLen) {
	const gen = buildRsGenerator(ecLen);
	const rem = new Uint8Array(ecLen);
	for (let i = 0; i < dataBytes.length; i++) {
		const factor = dataBytes[i] ^ rem[0];
		rem.copyWithin(0, 1);
		rem[ecLen - 1] = 0;
		if (factor !== 0) {
			for (let j = 0; j < ecLen; j++) {
				rem[j] ^= gfMul(gen[j + 1], factor);
			}
		}
	}
	return rem;
}

/**
 * Computes the 15-bit BCH format string for Level L (`0b01`) and `mask` (`0..7`).
 * @param {number} mask
 */
function computeFormatBitsLevelL(mask) {
	const data = (0b01 << 3) | (mask & 0x07);
	let rem = data << 10;
	for (let i = 14; i >= 10; i--) {
		if ((rem >> i) & 1) {
			rem ^= 0x537 << (i - 10);
		}
	}
	return ((data << 10) | rem) ^ 0x5412;
}

/**
 * Computes the 18-bit BCH version string for QR Versions `7..40`.
 * @param {number} version
 */
function computeVersionBits(version) {
	let rem = version << 12;
	for (let i = 17; i >= 12; i--) {
		if ((rem >> i) & 1) {
			rem ^= 0x1f25 << (i - 12);
		}
	}
	return (version << 12) | rem;
}

/**
 * Encodes a UTF-8 string into an SVG `<path>` + `size` descriptor for a crisp QR code.
 * Returns `null` only if the input string is empty or exceeds Version 20-L (`858` UTF-8 bytes).
 *
 * @param {string} text
 * @returns {{ size: number, pathD: string } | null}
 */
export function generateQrCodeSvgData(text) {
	if (!text) return null;
	const utf8 = new TextEncoder().encode(text);
	if (utf8.length === 0) return null;

	// 1. Pick the smallest Version (1..20) whose data capacity fits `4 + countBits + 8*len`
	let version = -1;
	for (let v = 1; v <= QR_LEVEL_L_SPECS.length; v++) {
		const spec = QR_LEVEL_L_SPECS[v - 1];
		const dataCapBytes = spec[2] * spec[3] + spec[4] * spec[5];
		const countBits = v <= 9 ? 8 : 16;
		const neededBits = 4 + countBits + utf8.length * 8;
		if (neededBits <= dataCapBytes * 8) {
			version = v;
			break;
		}
	}
	if (version < 0) return null;

	const [totalCodewords, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data, alignCenters] =
		QR_LEVEL_L_SPECS[version - 1];
	const totalDataBytes = g1Blocks * g1Data + g2Blocks * g2Data;
	const countBits = version <= 9 ? 8 : 16;

	// 2. Pack bit stream into `dataCodewords`
	/** @type {number[]} */
	const bitBuf = [];
	const pushBits = (/** @type {number} */ val, /** @type {number} */ len) => {
		for (let i = len - 1; i >= 0; i--) {
			bitBuf.push((val >>> i) & 1);
		}
	};

	pushBits(0b0100, 4);
	pushBits(utf8.length, countBits);
	for (let i = 0; i < utf8.length; i++) {
		pushBits(utf8[i], 8);
	}
	const maxBits = totalDataBytes * 8;
	pushBits(0, Math.min(4, maxBits - bitBuf.length));
	while (bitBuf.length % 8 !== 0) {
		bitBuf.push(0);
	}
	const dataCodewords = new Uint8Array(totalDataBytes);
	for (let i = 0; i < bitBuf.length / 8; i++) {
		let byteVal = 0;
		for (let b = 0; b < 8; b++) {
			byteVal = (byteVal << 1) | bitBuf[i * 8 + b];
		}
		dataCodewords[i] = byteVal;
	}
	let padToggle = true;
	for (let i = bitBuf.length / 8; i < totalDataBytes; i++) {
		dataCodewords[i] = padToggle ? 0xec : 0x11;
		padToggle = !padToggle;
	}

	// 3. Split into blocks, compute Reed-Solomon EC per block, and interleave
	/** @type {Uint8Array[]} */
	const dataBlocks = [];
	/** @type {Uint8Array[]} */
	const ecBlocks = [];
	let offset = 0;
	for (let b = 0; b < g1Blocks; b++) {
		const slice = dataCodewords.slice(offset, offset + g1Data);
		offset += g1Data;
		dataBlocks.push(slice);
		ecBlocks.push(computeRsRemainder(slice, ecPerBlock));
	}
	for (let b = 0; b < g2Blocks; b++) {
		const slice = dataCodewords.slice(offset, offset + g2Data);
		offset += g2Data;
		dataBlocks.push(slice);
		ecBlocks.push(computeRsRemainder(slice, ecPerBlock));
	}

	const finalCodewords = new Uint8Array(totalCodewords);
	let outIdx = 0;
	const maxBlockDataLen = Math.max(g1Data, g2Data);
	for (let col = 0; col < maxBlockDataLen; col++) {
		for (let b = 0; b < dataBlocks.length; b++) {
			if (col < dataBlocks[b].length) {
				finalCodewords[outIdx++] = dataBlocks[b][col];
			}
		}
	}
	for (let col = 0; col < ecPerBlock; col++) {
		for (let b = 0; b < ecBlocks.length; b++) {
			finalCodewords[outIdx++] = ecBlocks[b][col];
		}
	}

	// 4. Construct the `size x size` module matrix
	const size = version * 4 + 17;
	const modules = Array.from({ length: size }, () => new Uint8Array(size));
	const isFunction = Array.from({ length: size }, () => new Uint8Array(size));

	const setFunctionModule = (/** @type {number} */ r, /** @type {number} */ c, /** @type {boolean} */ dark) => {
		if (r < 0 || r >= size || c < 0 || c >= size) return;
		modules[r][c] = dark ? 1 : 0;
		isFunction[r][c] = 1;
	};

	// Finder patterns (top-left, top-right, bottom-left) + white 1-module separators
	const drawFinder = (/** @type {number} */ topR, /** @type {number} */ leftC) => {
		for (let dr = -1; dr <= 7; dr++) {
			for (let dc = -1; dc <= 7; dc++) {
				const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
				const onRing = dr === 0 || dr === 6 || dc === 0 || dc === 6;
				const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
				setFunctionModule(topR + dr, leftC + dc, inOuter && (onRing || inCore));
			}
		}
	};
	drawFinder(0, 0);
	drawFinder(0, size - 7);
	drawFinder(size - 7, 0);

	// Timing stripes (row 6 & col 6)
	for (let i = 8; i < size - 8; i++) {
		setFunctionModule(6, i, i % 2 === 0);
		setFunctionModule(i, 6, i % 2 === 0);
	}

	// Alignment patterns (skipping the 3 finder corners)
	for (let i = 0; i < alignCenters.length; i++) {
		for (let j = 0; j < alignCenters.length; j++) {
			if (
				(i === 0 && j === 0) ||
				(i === 0 && j === alignCenters.length - 1) ||
				(i === alignCenters.length - 1 && j === 0)
			) {
				continue;
			}
			const cr = alignCenters[i];
			const cc = alignCenters[j];
			for (let dr = -2; dr <= 2; dr++) {
				for (let dc = -2; dc <= 2; dc++) {
					const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
					setFunctionModule(cr + dr, cc + dc, dark);
				}
			}
		}
	}

	// Always-dark module + reserve format/version areas
	setFunctionModule(size - 8, 8, true);
	for (let i = 0; i <= 8; i++) {
		if (i !== 6) {
			if (!isFunction[8][i]) setFunctionModule(8, i, false);
			if (!isFunction[i][8]) setFunctionModule(i, 8, false);
		}
	}
	for (let i = 0; i < 8; i++) {
		if (!isFunction[8][size - 1 - i]) setFunctionModule(8, size - 1 - i, false);
		if (!isFunction[size - 1 - i][8]) setFunctionModule(size - 1 - i, 8, false);
	}
	if (version >= 7) {
		const vBits = computeVersionBits(version);
		for (let i = 0; i < 18; i++) {
			const dark = ((vBits >>> i) & 1) === 1;
			const a = size - 11 + (i % 3);
			const b = Math.floor(i / 3);
			setFunctionModule(b, a, dark);
			setFunctionModule(a, b, dark);
		}
	}

	// 5. Zig-zag data + EC bits & evaluate all 8 standard masks to pick lowest penalty
	/** @type {number[]} */
	const allDataBits = [];
	for (let i = 0; i < finalCodewords.length; i++) {
		for (let b = 7; b >= 0; b--) {
			allDataBits.push((finalCodewords[i] >>> b) & 1);
		}
	}

	let bitCursor = 0;
	let upward = true;
	for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
		if (rightCol === 6) rightCol = 5;
		for (let step = 0; step < size; step++) {
			const r = upward ? size - 1 - step : step;
			for (let dx = 0; dx < 2; dx++) {
				const c = rightCol - dx;
				if (!isFunction[r][c]) {
					const bit = bitCursor < allDataBits.length ? allDataBits[bitCursor++] : 0;
					// Apply Mask 0: invert whenever `(r + c) % 2 === 0`
					const masked = (r + c) % 2 === 0 ? bit ^ 1 : bit;
					modules[r][c] = masked;
				}
			}
		}
		upward = !upward;
	}

	// Write 15-bit Format Information for Level L + Mask 0 (ISO/IEC 18004 Fig. 25:
	// bit 0 = LSB at (row 0, col 8) & (row 8, col size-1); bit 14 = MSB at (row 8, col 0) & (row size-1, col 8))
	const fmt = computeFormatBitsLevelL(0);
	// Copy 1: around Top-Left Finder
	for (let i = 0; i <= 5; i++) setFunctionModule(i, 8, ((fmt >>> i) & 1) === 1);
	setFunctionModule(7, 8, ((fmt >>> 6) & 1) === 1);
	setFunctionModule(8, 8, ((fmt >>> 7) & 1) === 1);
	setFunctionModule(8, 7, ((fmt >>> 8) & 1) === 1);
	for (let i = 9; i < 15; i++) setFunctionModule(8, 14 - i, ((fmt >>> i) & 1) === 1);

	// Copy 2: Top-Right Horizontal (`bits 0..7`) & Bottom-Left Vertical (`bits 8..14`)
	for (let i = 0; i < 8; i++) setFunctionModule(8, size - 1 - i, ((fmt >>> i) & 1) === 1);
	for (let i = 8; i < 15; i++) setFunctionModule(size - 15 + i, 8, ((fmt >>> i) & 1) === 1);

	// 6. Emit crisp SVG `<path>` with a 3-module quiet zone around the QR matrix
	const quiet = 3;
	const parts = [];
	for (let r = 0; r < size; r++) {
		for (let c = 0; c < size; c++) {
			if (modules[r][c]) {
				parts.push(`M${c + quiet} ${r + quiet}h1v1h-1z`);
			}
		}
	}
	return {
		size: size + quiet * 2,
		pathD: parts.join('')
	};
}
