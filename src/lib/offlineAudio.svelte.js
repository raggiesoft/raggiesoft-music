/**
 * @license MIT
 * ============================================================================
 * src/lib/offlineAudio.svelte.js — One-Tap Offline Albums & Playlists Manager
 * ============================================================================
 * Plain-English Overview (100-Level JavaScript, Svelte 5 & Cache Storage Guide):
 *   Why couldn't listeners save albums for airplane or subway listening before?
 *     Standard browser Service Workers only cache small HTML, CSS, and JS files
 *     automatically so they don't fill up a phone's storage uninvited.
 *
 *   How this module gives listeners full offline control (matching macOS & Windows):
 *     1. Explicit User Consent: Nothing big downloads automatically. Only when a
 *        listener clicks "Save Offline" on an Album or Playlist does `saveCollectionOffline()`
 *        fetch the songs, album cover, and timed lyrics into the browser's persistent
 *        `err-offline-audio-v1` Cache Storage bucket!
 *     2. Live Track-by-Track Progress: Reactive Svelte 5 `$state` fields (`activeKey`,
 *        `progressLabel`, `progressPercent`) update every UI button and the Saved
 *        Music modal in real time as tracks finish saving.
 *     3. Instant Offline Scrubbing: Once saved here, `static/sw.js` intercepts
 *        playback and slices `206 Partial Content` byte ranges straight out of
 *        `err-offline-audio-v1`—zero internet required!
 * ============================================================================
 */

import { allAlbums, formatAlbumQueue } from '#lib/data/musicData.js';
import { listenerVault } from '#lib/listenerVault.svelte.js';

// Must match `OFFLINE_AUDIO_CACHE` inside `static/sw.js`!
export const OFFLINE_AUDIO_CACHE_NAME = 'err-offline-audio-v1';
const MANIFEST_STORAGE_KEY = 'engine_room_offline_manifest_v1';

/**
 * Strips query parameters from an asset URL so Cache Storage lookups stay deterministic.
 * @param {string} rawUrl
 * @returns {string}
 */
function normalizeCacheUrl(rawUrl) {
	if (!rawUrl) return '';
	try {
		const u = new URL(
			rawUrl,
			typeof window !== 'undefined' ? window.location.origin : 'https://music.raggiesoft.com'
		);
		return `${u.origin}${u.pathname}`;
	} catch {
		return rawUrl;
	}
}

/**
 * Formats a raw byte count into an everyday, consumer-friendly label (`18.4 MB`).
 * @param {number} bytes
 * @returns {string}
 */
export function formatBytesFriendly(bytes) {
	if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
	const mb = bytes / (1024 * 1024);
	if (mb >= 1024) {
		return `${(mb / 1024).toFixed(2)} GB`;
	}
	if (mb >= 1) {
		return `${mb.toFixed(1)} MB`;
	}
	return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * @typedef {Object} SavedOfflineCollection
 * @property {string} key - Unique key (`album:artist/album` or `playlist:slug`).
 * @property {'album' | 'playlist'} kind - Collection category.
 * @property {string} title - Album or playlist display title.
 * @property {string} subtitle - Artist or curator name.
 * @property {string} routePath - Internal route to jump back to this release.
 * @property {string} artwork - Cover artwork URL.
 * @property {number} trackCount - Number of playable tracks saved.
 * @property {number} totalBytes - Approximate bytes stored in Cache Storage.
 * @property {'lossless' | 'high' | 'saver'} [qualityTier] - Audio tier saved (`'lossless'` = ALAC .m4a, `'high'` = 320 kbps, `'saver'` = 128 kbps).
 * @property {string} savedAt - ISO 8601 timestamp when saved.
 * @property {string[]} cachedUrls - Normalized URLs stored for this collection.
 */

class OfflineAudioManager {
	/** @type {SavedOfflineCollection[]} */
	items = $state([]);

	// Live download telemetry for progress bars and button badges
	activeKey = $state(/** @type {string | null} */ (null));
	progressLabel = $state('');
	progressPercent = $state(0);
	lastError = $state(/** @type {string | null} */ (null));

	// Device storage estimates reported by the browser (`navigator.storage.estimate()`)
	estimatedUsageBytes = $state(0);
	estimatedQuotaBytes = $state(0);
	isSupported = $state(false);
	initialized = $state(false);

	// Total bytes across explicitly saved Engine Room albums & playlists
	savedMusicBytes = $derived(
		this.items.reduce((sum, item) => sum + (Number(item.totalBytes) || 0), 0)
	);

	/**
	 * Hydrates saved offline collection metadata from `localStorage` on startup.
	 */
	init() {
		if (typeof window === 'undefined') return;
		this.isSupported = 'caches' in window;

		try {
			const raw = localStorage.getItem(MANIFEST_STORAGE_KEY);
			if (raw) {
				const parsed = JSON.parse(raw);
				if (Array.isArray(parsed)) {
					// Rehydrate saved album artwork URLs against the latest `allAlbums` SHA-256 `?v=`
					// digests so previously saved offline albums display refreshed sleeve art immediately.
					let didRefreshArtwork = false;
					this.items = parsed.map((item) => {
						if (item && item.kind === 'album' && typeof item.key === 'string') {
							const slugPair = item.key.replace(/^album:/i, '');
							const [artistSlug, albumSlug] = slugPair.split('/');
							const freshAlbum = allAlbums.find(
								(a) => a.artistSlug === artistSlug && a.slug === albumSlug
							);
							if (freshAlbum?.artwork && freshAlbum.artwork !== item.artwork) {
								didRefreshArtwork = true;
								return { ...item, artwork: freshAlbum.artwork };
							}
						}
						return item;
					});
					if (didRefreshArtwork) {
						this.persistManifest();
					}
				}
			}
		} catch (err) {
			console.warn('Unable to read saved offline music list:', err);
		}

		this.initialized = true;
		this.notifyServiceWorkerOfflineIndex();
		this.refreshStorageEstimate();
	}

	/**
	 * Signals `/sw.js` to refresh its synchronous in-memory `Set` of saved offline URLs
	 * so live online `.mp3` streams that are NOT saved offline bypass `event.respondWith()`
	 * and stream directly through iOS's native locked-screen `CoreMedia` pipeline.
	 */
	notifyServiceWorkerOfflineIndex() {
		if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
		try {
			const urls = [];
			for (const item of this.items) {
				if (Array.isArray(item?.cachedUrls)) {
					for (const u of item.cachedUrls) {
						if (u) urls.push(normalizeCacheUrl(u));
					}
				}
			}
			navigator.serviceWorker.controller?.postMessage({
				type: 'REFRESH_OFFLINE_INDEX',
				urls
			});
		} catch {
			// Non-fatal if Service Worker is still installing
		}
	}

	/**
	 * Persists the current `this.items` index into `localStorage`.
	 */
	persistManifest() {
		if (typeof window === 'undefined') return;
		try {
			localStorage.setItem(MANIFEST_STORAGE_KEY, JSON.stringify(this.items));
		} catch (err) {
			console.warn('Unable to save offline music manifest:', err);
		}
		this.notifyServiceWorkerOfflineIndex();
	}

	/**
	 * Queries the browser's StorageManager API (`navigator.storage.estimate()`)
	 * so listeners can see how much free space remains on their device.
	 */
	async refreshStorageEstimate() {
		if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return;
		try {
			const est = await navigator.storage.estimate();
			this.estimatedUsageBytes = est.usage || 0;
			this.estimatedQuotaBytes = est.quota || 0;
		} catch {
			// Ignore on browsers that restrict storage estimation
		}
	}

	/**
	 * Builds the canonical storage key for an album (`album:the-stardust-engine/1997-hard-reset`).
	 * @param {string} artistSlug
	 * @param {string} albumSlug
	 */
	albumKey(artistSlug, albumSlug) {
		return `album:${(artistSlug || '').toLowerCase()}/${(albumSlug || '').toLowerCase()}`;
	}

	/**
	 * Builds the canonical storage key for a playlist (`playlist:john-and-erin`).
	 * @param {string} slugOrId
	 */
	playlistKey(slugOrId) {
		return `playlist:${(slugOrId || '').toLowerCase()}`;
	}

	/**
	 * Returns `true` if a collection key is currently saved for offline playback.
	 * @param {string} key
	 */
	isSaved(key) {
		return this.items.some((item) => item.key === key);
	}

	/**
	 * Convenience check for album pages & cards.
	 * @param {string} artistSlug
	 * @param {string} albumSlug
	 */
	isAlbumSaved(artistSlug, albumSlug) {
		return this.isSaved(this.albumKey(artistSlug, albumSlug));
	}

	/**
	 * Convenience check for playlist pages & cards.
	 * @param {string} slugOrId
	 */
	isPlaylistSaved(slugOrId) {
		return this.isSaved(this.playlistKey(slugOrId));
	}

	/**
	 * Downloads and stores an entire Album or Playlist (audio streams, synchronized
	 * lyric files, and cover artwork) into `OFFLINE_AUDIO_CACHE` for offline listening.
	 *
	 * @param {Object} opts
	 * @param {string} opts.key
	 * @param {'album' | 'playlist'} opts.kind
	 * @param {string} opts.title
	 * @param {string} opts.subtitle
	 * @param {string} opts.routePath
	 * @param {string} opts.artwork
	 * @param {Array<any>} opts.tracks - Formatted player queue tracks (`audioUrl`, `hqAudioUrl`, `vttUrl`, `artwork`, `title`).
	 * @param {'lossless' | 'high' | 'saver'} [opts.qualityTier] - Requested offline audio tier (defaults to listener's active quality preference).
	 * @returns {Promise<boolean>}
	 */
	async saveCollectionOffline(opts) {
		if (typeof window === 'undefined' || !('caches' in window)) {
			this.lastError = 'Offline music saving is not available in this browser.';
			return false;
		}
		if (this.activeKey) {
			return false;
		}

		/** @type {'lossless' | 'high' | 'saver'} */
		let targetTier = opts.qualityTier || 'saver';
		if (!opts.qualityTier) {
			try {
				const rawPrefs = localStorage.getItem('engine_room_audio_prefs_v1');
				if (rawPrefs) {
					const parsed = JSON.parse(rawPrefs);
					if (parsed?.streamingQuality === 'lossless') {
						targetTier = 'lossless';
					} else if (parsed?.streamingQuality === 'high') {
						targetTier = 'high';
					} else if (parsed?.streamingQuality === 'auto') {
						const navAny = /** @type {any} */ (navigator);
						const conn = navAny?.connection || navAny?.mozConnection || navAny?.webkitConnection;
						targetTier =
							conn?.saveData || String(conn?.type || '').toLowerCase() === 'cellular'
								? 'saver'
								: 'high';
					}
				}
			} catch {
				targetTier = 'saver';
			}
		}

		const playableTracks = (opts.tracks || []).filter((t) =>
			Boolean(t?.audioUrl || t?.hqAudioUrl || t?.alacAudioUrl)
		);
		if (playableTracks.length === 0) {
			this.lastError = 'No playable songs were found to save offline.';
			return false;
		}

		this.activeKey = opts.key;
		this.lastError = null;
		this.progressPercent = 2;
		this.progressLabel = `Preparing "${opts.title}" for offline listening…`;

		// Request persistent storage permission from the browser so the OS doesn't
		// auto-evict saved albums when disk space gets moderately full.
		if (navigator.storage && typeof navigator.storage.persist === 'function') {
			try {
				await navigator.storage.persist();
			} catch {
				// Non-fatal
			}
		}

		try {
			const cache = await caches.open(OFFLINE_AUDIO_CACHE_NAME);
			/** @type {Set<string>} */
			const storedUrlSet = new Set();
			let accumulatedBytes = 0;

			/**
			 * Fetches a single asset URL and writes a clean `200 OK` copy into `cache`,
			 * recording its byte size so we can show honest storage totals to the user.
			 * @param {string} targetUrl
			 * @param {boolean} required
			 */
			const cacheSingleUrl = async (targetUrl, required) => {
				const cleanUrl = normalizeCacheUrl(targetUrl);
				if (!cleanUrl) return;

				const existing = await cache.match(cleanUrl);
				if (existing) {
					storedUrlSet.add(cleanUrl);
					const lenHdr = Number.parseInt(existing.headers.get('Content-Length') || '0', 10);
					if (lenHdr > 0) {
						accumulatedBytes += lenHdr;
					} else {
						const buf = await existing.clone().arrayBuffer();
						accumulatedBytes += buf.byteLength;
					}
					return;
				}

				try {
					const response = await fetch(cleanUrl, { mode: 'cors', credentials: 'omit' });
					if (!response.ok) {
						if (required) {
							throw new Error(`HTTP ${response.status} while saving ${cleanUrl}`);
						}
						return;
					}
					const buffer = await response.arrayBuffer();
					accumulatedBytes += buffer.byteLength;
					const contentType =
						response.headers.get('Content-Type') ||
						(cleanUrl.endsWith('.m4a')
							? 'audio/mp4'
							: cleanUrl.endsWith('.mp3')
								? 'audio/mpeg'
								: cleanUrl.endsWith('.jpg') || cleanUrl.endsWith('.jpeg')
									? 'image/jpeg'
									: 'text/plain; charset=utf-8');

					const storableResponse = new Response(buffer, {
						status: 200,
						statusText: 'OK',
						headers: {
							'Content-Type': contentType,
							'Content-Length': String(buffer.byteLength),
							'Accept-Ranges': 'bytes'
						}
					});
					await cache.put(cleanUrl, storableResponse);
					storedUrlSet.add(cleanUrl);
				} catch (err) {
					if (required) throw err;
				}
			};

			// 1. Save primary cover artwork (and any distinct per-track playlist cover art)
			if (opts.artwork) {
				await cacheSingleUrl(opts.artwork, false);
			}

			// 2. Save each song's audio stream (128 kbps Free Default, or 320 kbps / Apple Lossless + Story Cinema
			//    scene plates when the track's album is unlocked!) + synchronized lyric cues & cover art
			let anyHighSaved = false;
			let anyLosslessSaved = false;
			for (let i = 0; i < playableTracks.length; i++) {
				const track = playableTracks[i];
				this.progressLabel = `Saving song ${i + 1} of ${playableTracks.length}: ${track.title || 'Song'}…`;
				this.progressPercent = Math.round(((i + 0.25) / playableTracks.length) * 100);

				const trackEntitled = listenerVault.hasHighQualityEntitlement(
					track.artistSlug,
					track.albumSlug
				);
				const effectiveTrackTier = trackEntitled ? targetTier : 'saver';

				const hqCandidate =
					track.hqAudioUrl ||
					(track.audioUrl?.includes('/engine-room-records/artists/') &&
					track.audioUrl?.includes('/web-mp3/')
						? track.audioUrl.replace('/web-mp3/', '/hq-mp3/')
						: '');
				const alacCandidate =
					track.alacAudioUrl ||
					(track.audioUrl?.includes('/engine-room-records/artists/') &&
					track.audioUrl?.includes('/web-mp3/')
						? track.audioUrl.replace('/web-mp3/', '/alac-m4a/').replace(/\.mp3(\?|$)/i, '.m4a$1')
						: '');

				if (effectiveTrackTier === 'lossless' && alacCandidate) {
					try {
						await cacheSingleUrl(alacCandidate, true);
						anyLosslessSaved = true;
					} catch {
						await cacheSingleUrl(hqCandidate || track.audioUrl, true);
						anyHighSaved = Boolean(hqCandidate);
					}
				} else if (
					(effectiveTrackTier === 'high' || effectiveTrackTier === 'lossless') &&
					hqCandidate
				) {
					try {
						await cacheSingleUrl(hqCandidate, true);
						anyHighSaved = true;
					} catch {
						await cacheSingleUrl(track.audioUrl, true);
					}
				} else {
					await cacheSingleUrl(track.audioUrl || hqCandidate, true);
				}
				if (track.vttUrl) {
					await cacheSingleUrl(track.vttUrl, false);
				}
				if (track.artwork && track.artwork !== opts.artwork) {
					await cacheSingleUrl(track.artwork, false);
				}

				// When the album is unlocked for Tier 1 / Story Cinema™, cache all Story Cinema scene plates offline too!
				if (trackEntitled) {
					const sceneSources = new Set();
					for (const cue of track.stageMedia || []) {
						if (cue?.kind !== 'video' && cue?.src) sceneSources.add(cue.src);
						if (cue?.poster) sceneSources.add(cue.poster);
					}
					for (const show of track.stageShows || []) {
						for (const cue of show?.media || []) {
							if (cue?.kind !== 'video' && cue?.src) sceneSources.add(cue.src);
							if (cue?.poster) sceneSources.add(cue.poster);
						}
					}
					for (const sceneUrl of sceneSources) {
						await cacheSingleUrl(sceneUrl, false);
					}
				}

				this.progressPercent = Math.round(((i + 1) / playableTracks.length) * 100);
			}

			/** @type {SavedOfflineCollection} */
			const record = {
				key: opts.key,
				kind: opts.kind,
				title: opts.title,
				subtitle: opts.subtitle,
				routePath: opts.routePath,
				artwork: opts.artwork || playableTracks[0]?.artwork || '',
				trackCount: playableTracks.length,
				totalBytes: accumulatedBytes,
				qualityTier: anyLosslessSaved ? 'lossless' : anyHighSaved ? 'high' : 'saver',
				savedAt: new Date().toISOString(),
				cachedUrls: Array.from(storedUrlSet)
			};

			this.items = [record, ...this.items.filter((it) => it.key !== opts.key)];
			this.persistManifest();
			await this.refreshStorageEstimate();

			this.progressLabel = `Saved "${opts.title}" for offline listening.`;
			this.progressPercent = 100;
			return true;
		} catch (err) {
			console.warn('Offline music download failed:', err);
			this.lastError =
				'Could not finish saving for offline listening. Please check your connection and available storage.';
			return false;
		} finally {
			this.activeKey = null;
		}
	}

	/**
	 * Convenience wrapper to save an Album and its formatted queue tracks offline.
	 * @param {any} album
	 * @param {Array<any>} formattedQueue
	 */
	async saveAlbumOffline(album, formattedQueue) {
		if (!album) return false;
		const key = this.albumKey(album.artistSlug, album.slug);
		return this.saveCollectionOffline({
			key,
			kind: 'album',
			title: album.title,
			subtitle: album.artist,
			routePath: `/${album.artistSlug}/${album.slug}`,
			artwork: album.artwork || formattedQueue?.[0]?.artwork || '',
			tracks: formattedQueue
		});
	}

	/**
	 * Convenience wrapper to save a Curated or Custom Playlist offline.
	 * @param {Object} playlistMeta
	 * @param {string} playlistMeta.slug
	 * @param {string} playlistMeta.title
	 * @param {string} playlistMeta.subtitle
	 * @param {string} playlistMeta.routePath
	 * @param {string} playlistMeta.artwork
	 * @param {Array<any>} formattedQueue
	 */
	async savePlaylistOffline(playlistMeta, formattedQueue) {
		const key = this.playlistKey(playlistMeta.slug);
		return this.saveCollectionOffline({
			key,
			kind: 'playlist',
			title: playlistMeta.title,
			subtitle: playlistMeta.subtitle || 'Playlist',
			routePath: playlistMeta.routePath || '/playlists',
			artwork: playlistMeta.artwork || formattedQueue?.[0]?.artwork || '',
			tracks: formattedQueue
		});
	}

	/**
	 * Removes a saved offline album or playlist, deleting any cached URLs that
	 * aren't still referenced by another saved playlist/album!
	 * @param {string} key
	 */
	async removeSavedCollection(key) {
		const target = this.items.find((it) => it.key === key);
		const remaining = this.items.filter((it) => it.key !== key);
		this.items = remaining;
		this.persistManifest();

		if (target && typeof window !== 'undefined' && 'caches' in window) {
			const stillNeeded = new Set();
			for (const other of remaining) {
				for (const u of other.cachedUrls || []) {
					stillNeeded.add(u);
				}
			}
			try {
				const cache = await caches.open(OFFLINE_AUDIO_CACHE_NAME);
				for (const u of target.cachedUrls || []) {
					if (!stillNeeded.has(u)) {
						await cache.delete(u);
					}
				}
			} catch {
				// Ignore individual cache cleanup errors
			}
		}

		await this.refreshStorageEstimate();
	}

	/**
	 * Inspects the individual cached `.mp3` songs inside `OFFLINE_AUDIO_CACHE_NAME` for a saved
	 * collection (`item`), resolving exact per-song byte sizes, `320 kbps` / `128 kbps` badges,
	 * and playable track objects so listeners can expand `Artist -> Album -> Song` and delete
	 * individual songs just like iOS Storage Settings!
	 *
	 * @param {SavedOfflineCollection} item
	 * @returns {Promise<Array<{ url: string, vttUrl: string, title: string, artist: string, album: string, trackNumber: number, duration: string, qualityBadge: string, bytes: number, playerTrack: any }>>}
	 */
	async inspectCachedTracksForCollection(item) {
		if (!item || !Array.isArray(item.cachedUrls) || typeof window === 'undefined' || !('caches' in window)) {
			return [];
		}
		const audioUrls = item.cachedUrls.filter((u) => /\.(?:mp3|m4a)$/i.test(u));
		if (audioUrls.length === 0) return [];

		let cache = null;
		try {
			cache = await caches.open(OFFLINE_AUDIO_CACHE_NAME);
		} catch {
			cache = null;
		}

		/** @type {Array<{ url: string, vttUrl: string, title: string, artist: string, album: string, trackNumber: number, duration: string, qualityBadge: string, bytes: number, playerTrack: any }>} */
		const resolved = [];

		for (const mp3Url of audioUrls) {
			let bytes = 0;
			if (cache) {
				try {
					const resp = await cache.match(mp3Url);
					if (resp) {
						const lenHdr = Number.parseInt(resp.headers.get('Content-Length') || '0', 10);
						if (lenHdr > 0) {
							bytes = lenHdr;
						} else {
							const buf = await resp.clone().arrayBuffer();
							bytes = buf.byteLength;
						}
					}
				} catch {
					bytes = 0;
				}
			}

			// Match `/engine-room-records/artists/<artistSlug>/<albumSlug>/(alac-m4a|hq-mp3|web-mp3)/<fileName>.(mp3|m4a)`
			const m = mp3Url.match(
				/\/artists\/([^/]+)\/([^/]+)\/(alac-m4a|hq-mp3|web-mp3)\/([^/?#]+)\.(?:mp3|m4a)$/i
			);
			const artistSlug = m ? m[1] : '';
			const albumSlug = m ? m[2] : '';
			const folderKind = m ? m[3].toLowerCase() : '';
			const isLossless = folderKind === 'alac-m4a' || mp3Url.includes('/alac-m4a/');
			const isHq = folderKind === 'hq-mp3' || mp3Url.includes('/hq-mp3/');
			const fileName = m
				? m[4]
				: mp3Url
						.split('/')
						.pop()
						?.replace(/\.(?:mp3|m4a)$/i, '') || 'song';

			const matchedAlbum = allAlbums.find(
				(a) => a.artistSlug === artistSlug && a.slug === albumSlug
			);
			const queuePool = matchedAlbum ? formatAlbumQueue(matchedAlbum) : [];
			const matchedTrack = queuePool.find((t) => t.fileName === fileName) || null;
			const vttGuess = mp3Url
				.replace(/\/(alac-m4a|hq-mp3|web-mp3)\//i, '/lyrics/')
				.replace(/\.(?:mp3|m4a)$/i, '.vtt');

			resolved.push({
				url: mp3Url,
				vttUrl: vttGuess,
				title: matchedTrack?.title || fileName.replace(/^\d+-\d+-/, '').replace(/-/g, ' '),
				artist: matchedAlbum?.artist || item.subtitle || 'Engine Room Records',
				album: matchedAlbum?.title || item.title,
				trackNumber: Number(matchedTrack?.track || 0),
				duration: matchedTrack?.duration || '',
				qualityBadge: isLossless ? 'Apple Lossless' : isHq ? '320 kbps' : '128 kbps',
				bytes,
				playerTrack: matchedTrack
			});
		}

		return resolved.sort((a, b) => (a.trackNumber || 999) - (b.trackNumber || 999));
	}

	/**
	 * Removes a single cached `.mp3` song from a saved collection (`collectionKey`), updating its
	 * byte count and track count (or removing the collection row altogether if that was the last song).
	 *
	 * @param {string} collectionKey
	 * @param {string} songUrl
	 * @param {number} [songBytes=0]
	 */
	async removeSingleCachedSong(collectionKey, songUrl, songBytes = 0) {
		const target = this.items.find((it) => it.key === collectionKey);
		if (!target) return;

		const cleanSongUrl = normalizeCacheUrl(songUrl);
		const companionVtt = cleanSongUrl
			.replace(/\/(alac-m4a|hq-mp3|web-mp3)\//i, '/lyrics/')
			.replace(/\.(?:mp3|m4a)$/i, '.vtt');

		const remainingUrls = (target.cachedUrls || []).filter(
			(u) => u !== cleanSongUrl && u !== companionVtt
		);
		const remainingMp3Count = remainingUrls.filter((u) => /\.(?:mp3|m4a)$/i.test(u)).length;

		if (remainingMp3Count === 0) {
			await this.removeSavedCollection(collectionKey);
			return;
		}

		this.items = this.items.map((it) =>
			it.key === collectionKey
				? {
						...it,
						trackCount: remainingMp3Count,
						totalBytes: Math.max(0, (Number(it.totalBytes) || 0) - Math.max(0, songBytes)),
						cachedUrls: remainingUrls
					}
				: it
		);
		this.persistManifest();

		if (typeof window !== 'undefined' && 'caches' in window) {
			const stillUsedElsewhere = this.items.some(
				(it) =>
					(it.cachedUrls || []).includes(cleanSongUrl) ||
					(it.cachedUrls || []).includes(companionVtt)
			);
			if (!stillUsedElsewhere) {
				try {
					const cache = await caches.open(OFFLINE_AUDIO_CACHE_NAME);
					await cache.delete(cleanSongUrl);
					await cache.delete(companionVtt);
				} catch {
					// Non-fatal
				}
			}
		}

		await this.refreshStorageEstimate();
	}

	/**
	 * Clears every saved offline album and playlist from device Cache Storage.
	 */
	async clearAllOfflineMusic() {
		this.items = [];
		this.persistManifest();
		if (typeof window !== 'undefined' && 'caches' in window) {
			try {
				await caches.delete(OFFLINE_AUDIO_CACHE_NAME);
			} catch {
				// Ignore
			}
		}
		await this.refreshStorageEstimate();
	}
}

export const offlineAudioManager = new OfflineAudioManager();
