/**
 * @license MIT
 * ============================================================================
 * static/sw.js — Progressive Web App (PWA) & Offline Audio Service Worker
 * ============================================================================
 * Plain-English Overview (100-Level JavaScript & Browser Caching Guide):
 *   What is a Service Worker, and what does this file do?
 *     Normally, a web page stops working the moment your Wi-Fi or cellular
 *     connection drops. A Service Worker (`sw.js`) is a background proxy
 *     script registered by the browser for `https://music.raggiesoft.com`.
 *     Every time the app requests an HTML page, stylesheet, icon, lyric file,
 *     or `.mp3` song, the browser fires our `fetch` listener below so we can
 *     serve saved files directly from device storage when offline!
 *
 *   How Offline Albums & Scrubbing (`206 Partial Content`) Work Together:
 *     HTML5 `<audio>` players don't just ask for an entire `.mp3` file cleanly
 *     from byte 0—when you drag the playback slider to minute 04:30 of a
 *     rock opera, the browser sends an HTTP `Range: bytes=4320000-` header
 *     expecting a `206 Partial Content` slice of bytes.
 *       1. When a listener taps "Save Offline" on an album or playlist,
 *          `src/lib/offlineAudio.svelte.js` downloads the full `.mp3`, album
 *          cover, and `.vtt` lyrics into `OFFLINE_AUDIO_CACHE` (`err-offline-audio-v1`).
 *       2. Unlike `CACHE_NAME` (which rotates on code updates), `OFFLINE_AUDIO_CACHE`
 *          is permanently preserved across app updates so saved music is never lost!
 *       3. In our `fetch` listener below, we check `OFFLINE_AUDIO_CACHE` FIRST.
 *          If the song was saved offline AND the browser requested a `Range`,
 *          `buildRangeResponse()` slices the cached `ArrayBuffer` in memory and
 *          returns a genuine `206 Partial Content` response—giving instant
 *          airplane-mode scrubbing! If the song was NOT saved offline, we let
 *          the request stream directly from the live CDN as usual.
 * ============================================================================
 */

// Versioned app-shell & static bundle caches (rotated automatically on app updates
// so installed Safari Web Apps and PWAs immediately flush stale HTML/bundle caches
// while preserving `OFFLINE_AUDIO_CACHE` untouched!).
const CACHE_NAME = 'err-pwa-v28';
const STATIC_CACHE = 'err-static-v28';

// Persistent user-saved offline music, cover artwork, and synchronized lyric cache.
// CRITICAL: Kept in `PROTECTED_CACHES` so app updates never delete saved albums!
const OFFLINE_AUDIO_CACHE = 'err-offline-audio-v1';
const PROTECTED_CACHES = new Set([CACHE_NAME, STATIC_CACHE, OFFLINE_AUDIO_CACHE]);

// Synchronous in-memory index of normalized URLs stored inside `OFFLINE_AUDIO_CACHE`.
// Why do we keep an in-memory Set here?
//   On iOS Safari and installed iPhone Web Apps, locking the phone screen freezes the
//   JavaScript Service Worker process within a couple of seconds. If `sw.js` intercepts
//   a live streaming `.mp3` via `event.respondWith(async () => await fetch(request))`,
//   iOS's frozen Service Worker stalls the next HTTP `206` byte-range chunk and cuts off
//   locked-screen audio! By checking `offlineAudioUrls` synchronously, any online song
//   that is NOT saved offline simply `return;`s without calling `event.respondWith()`,
//   handing the stream straight to Apple's native OS `CoreMedia` / `AVPlayer` engine!
const offlineAudioUrls = new Set();
let offlineIndexHydrated = false;

async function hydrateOfflineAudioIndex() {
	try {
		const cache = await caches.open(OFFLINE_AUDIO_CACHE);
		const keys = await cache.keys();
		const nextSet = new Set();
		for (const req of keys) {
			const u = new URL(req.url);
			nextSet.add(`${u.origin}${u.pathname}`);
		}
		offlineAudioUrls.clear();
		for (const entry of nextSet) offlineAudioUrls.add(entry);
		offlineIndexHydrated = true;
	} catch {
		offlineIndexHydrated = true;
	}
}
void hydrateOfflineAudioIndex();

// Core App Shell assets pre-cached on initial Service Worker installation,
// including our local copy of the RaggieSoft Switchable UI Shell (`<rs-ui-shell>`).
const PRECACHE_ASSETS = [
	'/',
	'/favicon.ico?v=3',
	'/favicon.svg?v=3',
	'/icons/icon-192.png?v=3',
	'/icons/icon-512.png?v=3',
	'/icons/apple-touch-icon.png',
	'/og-image.jpg',
	'/shell/raggiesoft-ui-shell.css?v=20261221c',
	'/shell/raggiesoft-ui-shell.js?v=20261221c'
];

/**
 * Slices a full cached `Response` (e.g., a saved `.mp3` file) into an RFC 9110
 * HTTP `206 Partial Content` byte-range response so HTML5 `<audio>` scrubbing
 * works seamlessly while completely offline!
 *
 * Plain-English Math Walkthrough:
 *   An HTTP header like `Range: bytes=1000-1999` asks for bytes 1000 through
 *   1999 (inclusive), which is `1999 - 1000 + 1 = 1000` bytes total.
 *   JavaScript's `ArrayBuffer.prototype.slice(start, endExclusive)` takes an
 *   exclusive end index, so we pass `slice(start, end + 1)`.
 *
 * @param {Request} request - Incoming browser fetch request containing `Range`.
 * @param {Response} cachedResponse - Full `200 OK` response stored in Cache API.
 * @returns {Promise<Response>}
 */
async function buildRangeResponse(request, cachedResponse) {
	const rangeHeader = request.headers.get('range');
	if (!rangeHeader || !rangeHeader.trim().toLowerCase().startsWith('bytes=')) {
		return cachedResponse;
	}

	const fullBuffer = await cachedResponse.arrayBuffer();
	const totalBytes = fullBuffer.byteLength;
	if (totalBytes === 0) {
		return cachedResponse;
	}

	// Parse `bytes=START-END`, `bytes=START-`, or suffix `bytes=-SUFFIX`
	const spec = rangeHeader.trim().slice(6).split(',')[0].trim();
	const dashIndex = spec.indexOf('-');
	if (dashIndex === -1) {
		return cachedResponse;
	}

	const startPart = spec.slice(0, dashIndex).trim();
	const endPart = spec.slice(dashIndex + 1).trim();

	let start = 0;
	let end = totalBytes - 1;

	if (startPart === '' && endPart !== '') {
		// Suffix range (`bytes=-500` -> last 500 bytes of the file)
		const suffixLength = Number.parseInt(endPart, 10);
		if (Number.isFinite(suffixLength) && suffixLength > 0) {
			start = Math.max(0, totalBytes - suffixLength);
		}
	} else {
		const parsedStart = Number.parseInt(startPart, 10);
		const parsedEnd = endPart !== '' ? Number.parseInt(endPart, 10) : totalBytes - 1;
		if (Number.isFinite(parsedStart) && parsedStart >= 0) {
			start = parsedStart;
		}
		if (Number.isFinite(parsedEnd) && parsedEnd >= start) {
			end = Math.min(totalBytes - 1, parsedEnd);
		}
	}

	// If the requested start byte lies past the end of the file, return `416 Range Not Satisfiable`.
	if (start >= totalBytes || start > end) {
		return new Response(null, {
			status: 416,
			statusText: 'Range Not Satisfiable',
			headers: {
				'Content-Range': `bytes */${totalBytes}`
			}
		});
	}

	const slicedChunk = fullBuffer.slice(start, end + 1);
	const contentType = cachedResponse.headers.get('Content-Type') || 'audio/mpeg';

	return new Response(slicedChunk, {
		status: 206,
		statusText: 'Partial Content',
		headers: {
			'Content-Type': contentType,
			'Content-Length': String(slicedChunk.byteLength),
			'Content-Range': `bytes ${start}-${end}/${totalBytes}`,
			'Accept-Ranges': 'bytes',
			'Cache-Control': 'public, max-age=31536000'
		}
	});
}

// ============================================================================
// LIFECYCLE EVENT 1: `install`
// Pre-caches core app-shell icons, root HTML, and UI shell scripts.
// IMPORTANT: Uses `{ cache: 'reload' }` on every precache `Request` so the
// installing Service Worker bypasses Safari/Chromium's browser HTTP disk cache
// instead of copying a stale `/` HTML document into the newly rotated cache!
// ============================================================================
self.addEventListener('install', (event) => {
	event.waitUntil(
		caches.open(CACHE_NAME).then((cache) => {
			return Promise.all(
				PRECACHE_ASSETS.map((assetUrl) =>
					cache.add(new Request(assetUrl, { cache: 'reload' }))
				)
			);
		})
	);
	self.skipWaiting();
});

// Allow client pages to request immediate activation or push updated offline URL indexes.
self.addEventListener('message', (event) => {
	if (event.data && event.data.type === 'SKIP_WAITING') {
		self.skipWaiting();
	} else if (event.data && event.data.type === 'REFRESH_OFFLINE_INDEX') {
		if (Array.isArray(event.data.urls)) {
			offlineAudioUrls.clear();
			for (const u of event.data.urls) {
				if (typeof u === 'string' && u) offlineAudioUrls.add(u);
			}
			offlineIndexHydrated = true;
		}
		void hydrateOfflineAudioIndex();
	}
});

// ============================================================================
// LIFECYCLE EVENT 2: `activate`
// Rotates outdated app-shell caches while preserving `OFFLINE_AUDIO_CACHE`!
// ============================================================================
self.addEventListener('activate', (event) => {
	event.waitUntil(
		Promise.all([
			hydrateOfflineAudioIndex(),
			caches.keys().then((keys) => {
				return Promise.all(
					keys.filter((key) => !PROTECTED_CACHES.has(key)).map((key) => caches.delete(key))
				);
			})
		])
	);
	self.clients.claim();
});

// ============================================================================
// LIFECYCLE EVENT 3: `fetch`
// Routes saved offline music (with `206` byte-range support), app navigations,
// immutable SvelteKit bundles, and live CDN fallbacks.
// ============================================================================
self.addEventListener('fetch', (event) => {
	const request = event.request;
	const url = new URL(request.url);

	// Bypass non-GET calls, deployment version probes (`/_app/version.json`), manifest updates,
	// and crawler verification files so update checks ALWAYS hit the live server directly!
	if (
		request.method !== 'GET' ||
		url.pathname === '/_app/version.json' ||
		url.pathname === '/_app/env.js' ||
		url.pathname === '/manifest.json' ||
		url.pathname === '/robots.txt' ||
		url.pathname === '/sitemap.xml' ||
		url.pathname.startsWith('/sitemaps/') ||
		url.pathname.endsWith('.txt')
	) {
		return;
	}

	const isAudioOrRangeRequest =
		url.pathname.endsWith('.mp3') ||
		url.pathname.endsWith('.wav') ||
		url.pathname.endsWith('.ogg') ||
		url.pathname.endsWith('.flac') ||
		request.headers.has('range');

	// 0A. Saved Offline Audio Responder (with Cross-Tier `hq-mp3` <-> `web-mp3` Offline Fallback!):
	//     1. If the exact requested tier (`/hq-mp3/` 320k or `/web-mp3/` 128k) was saved into
	//        `OFFLINE_AUDIO_CACHE`, serve it immediately from local device storage (synthesizing
	//        `206 Partial Content` whenever `Range` is requested!).
	//     2. If the exact tier isn't cached, try live CDN streaming first; if the device is
	//        offline (airplane mode / subway) and the *other* quality tier WAS saved offline,
	//        transparently serve that saved sibling MP3 so offline albums always play!
	if (isAudioOrRangeRequest) {
		const cleanLookupUrl = `${url.origin}${url.pathname}`;
		const siblingLookupUrl = cleanLookupUrl.includes('/hq-mp3/')
			? cleanLookupUrl.replace('/hq-mp3/', '/web-mp3/')
			: cleanLookupUrl.includes('/web-mp3/')
				? cleanLookupUrl.replace('/web-mp3/', '/hq-mp3/')
				: '';

		// CRITICAL iOS LOCKED-SCREEN STREAMING BYPASS:
		// When the device is online and this song is NOT saved in `OFFLINE_AUDIO_CACHE`,
		// do NOT call `event.respondWith()`—returning synchronously lets iOS `AVPlayer`
		// stream directly through native OS `CoreMedia` even after the screen locks!
		const isOnline = self.navigator.onLine !== false;
		if (
			isOnline &&
			offlineIndexHydrated &&
			!offlineAudioUrls.has(cleanLookupUrl) &&
			(!siblingLookupUrl || !offlineAudioUrls.has(siblingLookupUrl))
		) {
			return;
		}

		event.respondWith(
			(async () => {
				let offlineCache = null;
				try {
					offlineCache = await caches.open(OFFLINE_AUDIO_CACHE);
					const cachedAudio =
						(await offlineCache.match(cleanLookupUrl)) ||
						(await offlineCache.match(request, { ignoreSearch: true }));
					if (cachedAudio) {
						return await buildRangeResponse(request, cachedAudio);
					}
					if (!self.navigator.onLine && siblingLookupUrl) {
						const siblingAudio = await offlineCache.match(siblingLookupUrl);
						if (siblingAudio) {
							return await buildRangeResponse(request, siblingAudio);
						}
					}
				} catch {
					// If Cache Storage inspection fails, fall back cleanly to live network streaming
				}

				try {
					return await fetch(request);
				} catch (netErr) {
					if (offlineCache && siblingLookupUrl) {
						try {
							const siblingAudio = await offlineCache.match(siblingLookupUrl);
							if (siblingAudio) {
								return await buildRangeResponse(request, siblingAudio);
							}
						} catch {
							// Ignore fallback cache error
						}
					}
					throw netErr;
				}
			})()
		);
		return;
	}

	// 0B. Normalize legacy `/artists/<slug>` navigations to root `/<slug>` routes
	//     and retired `/videos` navigations to `/story-cinema`.
	if (request.mode === 'navigate' && /^\/artists\//i.test(url.pathname)) {
		const targetUrl = new URL(url.href);
		targetUrl.pathname = url.pathname.replace(/^\/artists\//i, '/');
		event.respondWith(Response.redirect(targetUrl.href, 301));
		return;
	}
	if (request.mode === 'navigate' && /^\/videos\/?$/i.test(url.pathname)) {
		const targetUrl = new URL(url.href);
		targetUrl.pathname = '/story-cinema';
		event.respondWith(Response.redirect(targetUrl.href, 301));
		return;
	}

	// 1. HTML Page Navigations: Network-First (`cache: 'no-cache'` to bypass browser HTTP disk cache)
	//    with offline Cache Storage fallback when disconnected.
	if (request.mode === 'navigate') {
		event.respondWith(
			fetch(request, { cache: 'no-cache' })
				.then((response) => {
					if (response.ok) {
						const copy = response.clone();
						caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
					}
					return response;
				})
				.catch(() => {
					return caches.match(request).then((cached) => {
						return cached || caches.match('/');
					});
				})
		);
		return;
	}

	// 2. Content-Hashed Immutable App Bundles (`/_app/immutable/**`, `/icons/**`, `/shell/**`): Cache-First.
	//    IMPORTANT: Match `/_app/immutable/` (NOT `/_app/version.json` or `/_app/env.js`), so SvelteKit's
	//    live deployment version polling always reaches the network first and never gets stuck on old chunks!
	if (
		url.pathname.includes('/_app/immutable/') ||
		url.pathname.startsWith('/icons/') ||
		url.pathname.startsWith('/shell/')
	) {
		const normalizedRequest =
			url.pathname.includes('/_app/') && !url.pathname.startsWith('/_app/')
				? new Request(
						new URL(url.pathname.slice(url.pathname.indexOf('/_app/')), url.origin),
						request
					)
				: request;
		event.respondWith(
			caches.match(normalizedRequest).then((cached) => {
				if (cached) return cached;
				return fetch(normalizedRequest).then((response) => {
					if (response.ok) {
						const copy = response.clone();
						caches.open(STATIC_CACHE).then((cache) => cache.put(normalizedRequest, copy));
					}
					return response;
				});
			})
		);
		return;
	}

	// 3. Cover artwork, synchronized lyric cues, and JSON metadata:
	//    When online and fetching cross-origin CDN assets not saved offline, allow native
	//    browser caching directly; otherwise check `OFFLINE_AUDIO_CACHE` fallback when offline.
	if (
		url.origin !== self.location.origin &&
		self.navigator.onLine !== false &&
		offlineIndexHydrated &&
		!offlineAudioUrls.has(`${url.origin}${url.pathname}`)
	) {
		return;
	}
	event.respondWith(
		fetch(request).catch(async () => {
			const offlineCache = await caches.open(OFFLINE_AUDIO_CACHE);
			const savedOffline = await offlineCache.match(request, { ignoreSearch: true });
			if (savedOffline) return savedOffline;
			const fallback = await caches.match(request, { ignoreSearch: true });
			return fallback || Response.error();
		})
	);
});
