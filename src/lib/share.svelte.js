/**
 * @license MIT
 * ============================================================================
 * src/lib/share.svelte.js — Global Social Share & Direct Stage-View Link Engine
 * ============================================================================
 * Plain-English Overview (100-Level JavaScript, URLs & Svelte 5 Runes Guide):
 *   Why does RaggieSoft Engine Room have a dedicated `share.svelte.js` module?
 *     Listeners and creators want to share music from ANYWHERE inside the app
 *     or website—whether they are reading an Album page, watching a 20-scene
 *     Story Cinema slideshow inside the Full-Screen Listening Stage, using the
 *     bottom Now-Playing bar, or clicking "Share" in the top toolbar—without
 *     scrolling to the bottom of a long page!
 *
 *   What are the TWO kinds of Song Links this module builds?
 *     1. Standard Song Page Link:
 *        `https://music.raggiesoft.com/crimson-node/2002-crimson-node/the-illusion-syntax-error`
 *        Opens the full Song Page with Dual Chronology credits, storyboard
 *        gallery, clickable 3-line Sing-Along lyrics, and streaming links.
 *     2. Direct Stage View Link (`?stage=1`, plus optional `&scene=N` or `&t=SEC`):
 *        `https://music.raggiesoft.com/crimson-node/2002-crimson-node/the-illusion-syntax-error?stage=1`
 *        Loads the song into the audio deck, warms every Story Cinema slide
 *        (and future music video!), and opens STRAIGHT into the Full-Screen
 *        Listening Stage in widescreen Cinema Focus—while keeping the exact
 *        same canonical URL path so OpenGraph / Bluesky / Discord / iMessage
 *        preview cards unfurl cleanly with zero duplicate-page SEO penalties!
 *
 *   Why do we normalize `https://music.raggiesoft.app` -> `https://music.raggiesoft.com`?
 *     Inside the Windows desktop app (`ListeningRoom.exe`), WebView2 serves
 *     bundled offline files from the virtual origin `https://music.raggiesoft.app`.
 *     Normalizing every generated share link to `https://music.raggiesoft.com`
 *     guarantees desktop app users always copy real public web links!
 * ============================================================================
 */

import { SvelteURL } from 'svelte/reactivity';

export const PUBLIC_MUSIC_ORIGIN = 'https://music.raggiesoft.com';

/**
 * Normalizes any relative path or internal desktop/dev URL (`https://music.raggiesoft.app/...`
 * or `http://localhost:...`) into a canonical public `https://music.raggiesoft.com/...` URL.
 *
 * @param {string} rawUrlOrPath
 * @returns {string}
 */
export function toPublicMusicUrl(rawUrlOrPath) {
	const raw = String(rawUrlOrPath || '').trim();
	if (!raw) return `${PUBLIC_MUSIC_ORIGIN}/`;
	if (raw.startsWith('/')) {
		return `${PUBLIC_MUSIC_ORIGIN}${raw === '/' ? '/' : raw.replace(/\/+$/, '')}`;
	}
	try {
		const parsed = new SvelteURL(raw, PUBLIC_MUSIC_ORIGIN);
		const cleanPath = parsed.pathname === '/' ? '/' : parsed.pathname.replace(/\/+$/, '');
		return `${PUBLIC_MUSIC_ORIGIN}${cleanPath}${parsed.search}${parsed.hash}`;
	} catch {
		return `${PUBLIC_MUSIC_ORIGIN}/`;
	}
}

/**
 * Builds a canonical standalone Song Page URL (`https://music.raggiesoft.com/[artist]/[album]/[track]`)
 * from either `(track, album)` objects or a flattened `player.currentTrack` queue item.
 *
 * @param {Record<string, any> | null | undefined} track
 * @param {Record<string, any> | null | undefined} [album]
 * @returns {string}
 */
export function buildCanonicalTrackUrl(track, album = undefined) {
	if (!track) return `${PUBLIC_MUSIC_ORIGIN}/`;
	const artistSlug = String(album?.artistSlug || track.artistSlug || '').trim();
	const albumSlug = String(album?.slug || track.albumSlug || '').trim();
	const rawTrackSlug = String(
		track.slug ||
			String(track.fileName || '').replace(/^\d+-\d+-/, '') ||
			track.fileName ||
			track.id ||
			''
	).trim();

	if (artistSlug && albumSlug && rawTrackSlug) {
		return `${PUBLIC_MUSIC_ORIGIN}/${artistSlug}/${albumSlug}/${rawTrackSlug}`;
	}
	if (artistSlug && albumSlug) {
		return `${PUBLIC_MUSIC_ORIGIN}/${artistSlug}/${albumSlug}`;
	}
	if (artistSlug) {
		return `${PUBLIC_MUSIC_ORIGIN}/${artistSlug}`;
	}
	return `${PUBLIC_MUSIC_ORIGIN}/`;
}

/**
 * Resolves the active `stageShows` entry for a multi-slideshow track (when a song
 * offers 2+ distinct Story Cinema slideshows, such as `ad-astra-draft-1` vs.
 * `apex-1987-video`), honoring an explicit `showId` override first, then
 * `track.activeStageShowId`, and finally defaulting to `track.stageShows[0]`.
 *
 * Returns `null` for standard single-slideshow or audio-only tracks.
 *
 * @param {Record<string, any> | null | undefined} track
 * @param {string | null | undefined} [explicitShowId]
 * @returns {Record<string, any> | null}
 */
export function resolveActiveTrackStageShow(track, explicitShowId = null) {
	if (!track || !Array.isArray(track.stageShows) || track.stageShows.length <= 1) {
		return null;
	}
	const desiredId = String(explicitShowId || track.activeStageShowId || '').trim();
	if (desiredId) {
		const matched = track.stageShows.find((/** @type {any} */ s) => s && s.id === desiredId);
		if (matched) return matched;
	}
	return track.stageShows[0] || null;
}

/**
 * Builds a Direct Stage View link that opens a song immediately inside the
 * Full-Screen Story Cinema & Sing-Along Listening Stage!
 *
 * HOW MULTI-SLIDESHOW ROUTES WORK:
 *   - For single-slideshow songs (`/[artist]/[album]/[track]`), appends `?stage=1`
 *     so the canonical Song Page URL opens straight into Full-Screen Stage View.
 *   - For multi-slideshow songs (or when a 4-segment `/[artist]/[album]/[track]/[show]`
 *     URL or `options.showId` is supplied), uses the clean static per-slideshow path
 *     `https://music.raggiesoft.com/[artist]/[album]/[track]/[show]` with NO `?stage=1`
 *     clutter needed—so iMessage, Discord, Bluesky, Slack, and Facebook unfurl that
 *     specific slideshow's dedicated `1200x630` OpenGraph card!
 *
 * Optional deep-link refinements:
 *   - `sceneNumber` (`> 1`): appends `?scene=<N>` (or `&scene=<N>`) to start at Scene N.
 *   - `timestampSeconds` (`>= 1`): appends `?t=<wholeSeconds>` to start at a lyric beat.
 *   - `showId`: selects a specific `stageShows` slug (`ad-astra-draft-1`, `apex-1987-video`, etc.).
 *
 * @param {string} canonicalOrStageSongUrl
 * @param {{ sceneNumber?: number | null, timestampSeconds?: number | null, showId?: string | null }} [options]
 * @returns {string}
 */
export function buildStageShareUrl(canonicalOrStageSongUrl, options = {}) {
	const publicBase = toPublicMusicUrl(canonicalOrStageSongUrl);
	try {
		const url = new SvelteURL(publicBase);
		url.hash = '';
		const cleanShowId = String(options.showId || '').trim();
		const segments = url.pathname.split('/').filter(Boolean);

		// If caller passed a 3-segment Song URL (`/[artist]/[album]/[track]`) plus `showId`,
		// upgrade the path to the dedicated 4-segment slideshow route (`/.../[track]/[showId]`)!
		if (cleanShowId && segments.length === 3) {
			url.pathname = `/${segments.join('/')}/${cleanShowId}`;
		}

		const finalSegments = url.pathname.split('/').filter(Boolean);
		const isDedicatedSlideshowRoute = finalSegments.length === 4;

		if (isDedicatedSlideshowRoute) {
			url.searchParams.delete('stage');
			url.searchParams.delete('show');
		} else {
			url.searchParams.set('stage', '1');
		}

		const sceneNum = Number(options.sceneNumber || 0);
		const timeSec = Number(options.timestampSeconds || 0);
		if (Number.isFinite(sceneNum) && sceneNum > 1) {
			url.searchParams.set('scene', String(Math.floor(sceneNum)));
			url.searchParams.delete('t');
		} else if (Number.isFinite(timeSec) && timeSec >= 1) {
			url.searchParams.set('t', String(Math.floor(timeSec)));
			url.searchParams.delete('scene');
		} else {
			url.searchParams.delete('scene');
			url.searchParams.delete('t');
		}
		return url.toString();
	} catch {
		const joiner = publicBase.includes('?') ? '&' : '?';
		return `${publicBase}${joiner}stage=1`;
	}
}

/**
 * Builds a Direct Story Cinema Movie Stage link for a curated playlist
 * (`https://music.raggiesoft.com/playlists/[slug]?stage=1`, plus optional `&chapter=N`).
 *
 * @param {string} playlistSlug
 * @param {number | null | undefined} [chapterNumber]
 * @returns {string}
 */
export function buildPlaylistStageShareUrl(playlistSlug, chapterNumber = null) {
	const slug = String(playlistSlug || '')
		.trim()
		.replace(/^\/+|\/+$/g, '');
	if (!slug) return `${PUBLIC_MUSIC_ORIGIN}/playlists`;
	const url = new SvelteURL(`${PUBLIC_MUSIC_ORIGIN}/playlists/${slug}`);
	url.searchParams.set('stage', '1');
	const ch = Number(chapterNumber || 0);
	if (Number.isFinite(ch) && ch > 1) {
		url.searchParams.set('chapter', String(Math.floor(ch)));
	}
	return url.toString();
}

/**
 * Parses a human-friendly URL timestamp token (`"45"`, `"1:18"`, `"1m18s"`) into seconds.
 * Returns `null` when absent or invalid.
 *
 * @param {string | null | undefined} rawToken
 * @returns {number | null}
 */
export function parseDeepLinkTimestamp(rawToken) {
	const clean = String(rawToken || '')
		.trim()
		.toLowerCase();
	if (!clean) return null;

	if (/^\d+(\.\d+)?$/.test(clean)) {
		const val = parseFloat(clean);
		return Number.isFinite(val) && val >= 0 ? val : null;
	}

	// Support `1m18s` / `45s` shorthand
	const hmsMatch = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s)?$/.exec(clean);
	if (hmsMatch && (hmsMatch[1] || hmsMatch[2] || hmsMatch[3])) {
		const h = parseInt(hmsMatch[1] || '0', 10);
		const m = parseInt(hmsMatch[2] || '0', 10);
		const s = parseFloat(hmsMatch[3] || '0');
		return h * 3600 + m * 60 + s;
	}

	// Support `MM:SS` or `HH:MM:SS`
	if (clean.includes(':')) {
		const parts = clean.split(':').map((p) => parseFloat(p));
		if (parts.every((n) => Number.isFinite(n) && n >= 0)) {
			if (parts.length === 2) return parts[0] * 60 + parts[1];
			if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
		}
	}

	return null;
}

/**
 * Inspects a browser or SvelteKit `URL` for Direct Stage View deep-link flags (`?stage=1`,
 * `?stage=true`, `?view=stage`, `#stage`, `#cinema`, `#sing-along`), optional scene number
 * (`?scene=3`), optional starting timestamp (`?t=45` or `?start=1:18`), and optional visual mode.
 *
 * @param {{ searchParams: { get(name: string): string | null }, hash?: string } | null | undefined} url
 * @returns {{
 *   openStage: boolean,
 *   sceneNumber: number | null,
 *   timestampSeconds: number | null,
 *   visualMode: 'theater' | 'cinema' | 'cover' | null
 * }}
 */
export function parseStageDeepLink(url) {
	if (!url) {
		return {
			openStage: false,
			sceneNumber: null,
			timestampSeconds: null,
			visualMode: null
		};
	}

	const stageParam = String(url.searchParams.get('stage') || '')
		.trim()
		.toLowerCase();
	const viewParam = String(url.searchParams.get('view') || '')
		.trim()
		.toLowerCase();
	const modeParam = String(url.searchParams.get('mode') || '')
		.trim()
		.toLowerCase();
	const hashToken = String(url.hash || '')
		.trim()
		.toLowerCase();

	const stageTruthyTokens = ['1', 'true', 'yes', 'on', 'cinema', 'theater', 'lyrics'];
	const stageHashes = ['#stage', '#cinema', '#story-cinema', '#sing-along'];

	const openStage =
		stageTruthyTokens.includes(stageParam) ||
		viewParam === 'stage' ||
		viewParam === 'cinema' ||
		stageHashes.includes(hashToken);

	const rawScene = parseInt(String(url.searchParams.get('scene') || ''), 10);
	const sceneNumber = Number.isFinite(rawScene) && rawScene >= 1 ? rawScene : null;

	const timestampSeconds = parseDeepLinkTimestamp(
		url.searchParams.get('t') || url.searchParams.get('start')
	);

	/** @type {'theater' | 'cinema' | 'cover' | null} */
	let visualMode = null;
	if (modeParam === 'theater' || stageParam === 'theater') visualMode = 'theater';
	else if (modeParam === 'cinema' || stageParam === 'cinema') visualMode = 'cinema';
	else if (modeParam === 'cover') visualMode = 'cover';

	return {
		openStage,
		sceneNumber,
		timestampSeconds,
		visualMode
	};
}

/**
 * Global reactive controller managing the pop-up `<ShareModal />` and 1-click
 * clipboard / native OS share feedback across the entire Svelte 5 application.
 */
class ShareController {
	/** Whether the global `<ShareModal />` dialog in `+layout.svelte` is open. */
	isOpen = $state(false);

	/**
	 * Active metadata displayed inside the global `<ShareModal />`.
	 * @type {{
	 *   title: string,
	 *   subtitle: string,
	 *   description: string,
	 *   url: string,
	 *   stageUrl: string,
	 *   socialPreview: string,
	 *   stageSocialPreview: string,
	 *   sharePrompt: string,
	 *   hasStoryCinema: boolean,
	 *   sceneCount: number,
	 *   activeSceneNumber: number | null,
	 *   activeTimestampSeconds: number | null,
	 *   defaultUseStage: boolean,
	 *   stageShows: Array<{ id: string, label: string, shortLabel?: string, description?: string, aspect?: string, socialPreview?: string, sceneCount: number, url: string }>,
	 *   selectedShowId: string
	 * }}
	 */
	modalData = $state({
		title: 'RaggieSoft Engine Room',
		subtitle: 'Engine Room Records',
		description:
			'Stream free song previews, sing along with synchronized lyrics, and watch illustrated Story Cinema scenes across Engine Room Records.',
		url: `${PUBLIC_MUSIC_ORIGIN}/`,
		stageUrl: '',
		socialPreview: `${PUBLIC_MUSIC_ORIGIN}/og-image.jpg?v=20261231b`,
		stageSocialPreview: '',
		sharePrompt: 'Share this link with friends and fellow listeners.',
		hasStoryCinema: false,
		sceneCount: 0,
		activeSceneNumber: null,
		activeTimestampSeconds: null,
		defaultUseStage: false,
		stageShows: [],
		selectedShowId: ''
	});

	/** Key of the most recently quick-copied button (flips to `"✓ Copied!"` for 2.5s). */
	quickCopiedKey = $state('');

	/** Brief polite screen-reader & visual confirmation toast text. */
	toastMessage = $state('');

	/** @type {any} */
	_quickCopyTimer = null;

	/** @type {any} */
	_toastTimer = null;

	/**
	 * Opens the global Share Modal with explicit metadata.
	 *
	 * @param {Partial<typeof this.modalData>} config
	 */
	openModal(config) {
		const cleanUrl = toPublicMusicUrl(config.url || `${PUBLIC_MUSIC_ORIGIN}/`);
		this.modalData = {
			title: config.title || 'RaggieSoft Engine Room',
			subtitle: config.subtitle || 'Engine Room Records',
			description: config.description || '',
			url: cleanUrl,
			stageUrl: config.stageUrl ? toPublicMusicUrl(config.stageUrl) : '',
			socialPreview: config.socialPreview || `${PUBLIC_MUSIC_ORIGIN}/og-image.jpg?v=20261231b`,
			stageSocialPreview: config.stageSocialPreview || '',
			sharePrompt: config.sharePrompt || 'Share this release with friends and fellow listeners.',
			hasStoryCinema: Boolean(config.hasStoryCinema),
			sceneCount: Number(config.sceneCount || 0),
			activeSceneNumber: config.activeSceneNumber ?? null,
			activeTimestampSeconds: config.activeTimestampSeconds ?? null,
			defaultUseStage: Boolean(config.defaultUseStage && config.stageUrl),
			stageShows: Array.isArray(config.stageShows) ? config.stageShows : [],
			selectedShowId: String(config.selectedShowId || '')
		};
		this.isOpen = true;
	}

	/**
	 * Closes the global Share Modal.
	 */
	closeModal() {
		this.isOpen = false;
	}

	/**
	 * Opens the global Share Modal configured for a specific Song (offering BOTH
	 * the Standard Song Page / Picker Link and the Direct Stage View / Per-Slideshow Link!).
	 *
	 * @param {Record<string, any>} track
	 * @param {Record<string, any> | null | undefined} [album]
	 * @param {{
	 *   preferStage?: boolean,
	 *   activeSceneNumber?: number | null,
	 *   activeTimestampSeconds?: number | null,
	 *   showId?: string | null
	 * }} [options]
	 */
	openForTrack(track, album = undefined, options = {}) {
		if (!track) return;
		const songUrl = buildCanonicalTrackUrl(track, album);
		const activeShow = resolveActiveTrackStageShow(track, options.showId);
		const stageUrl = buildStageShareUrl(songUrl, { showId: activeShow?.id || null });
		const scenes =
			activeShow && Array.isArray(activeShow.media)
				? activeShow.media
				: Array.isArray(track.stageMedia)
					? track.stageMedia
					: [];
		const hasStoryCinema = scenes.length > 0;
		const artistName = String(album?.artist || track.artist || 'Engine Room Records').trim();
		const albumTitle = String(album?.title || track.album || 'Engine Room Records').trim();
		const displayTitle =
			track.version &&
			!String(track.title || '')
				.toLowerCase()
				.includes(String(track.version).toLowerCase())
				? `${track.title} (${track.version})`
				: String(track.title || 'Song');

		const previewImg =
			track.socialPreview ||
			(track.hasCustomStageProduction && scenes[0] ? scenes[0].poster || scenes[0].src : '') ||
			album?.socialPreview ||
			track.artwork ||
			album?.artwork ||
			`${PUBLIC_MUSIC_ORIGIN}/og-image.jpg?v=20261231b`;
		const stagePreviewImg = activeShow?.socialPreview || previewImg;
		const cleanShowName = activeShow
			? String(activeShow.shortLabel || activeShow.label || '')
					.replace(/\s*\(\d+\s*(?:pages?|scenes?)\)\s*$/i, '')
					.trim()
			: '';

		const desc = hasStoryCinema
			? cleanShowName
				? `Watch the "${cleanShowName}" Story Cinema™ edition and sing along to "${displayTitle}" by ${artistName} (${albumTitle}) in RaggieSoft Engine Room.`
				: `Watch the Story Cinema™ presentation and sing along to "${displayTitle}" by ${artistName} (${albumTitle}) in RaggieSoft Engine Room.`
			: `Listen to a free preview and sing along to "${displayTitle}" by ${artistName} (${albumTitle}) in RaggieSoft Engine Room.`;

		const stageShowOptions =
			Array.isArray(track.stageShows) && track.stageShows.length > 1
				? track.stageShows.map((/** @type {any} */ s) => ({
						id: String(s.id || ''),
						label: String(s.label || 'Story Cinema'),
						shortLabel: String(s.shortLabel || s.label || 'Story Cinema'),
						description: String(s.description || ''),
						aspect: String(s.aspect || track.stageAspect || '16:9'),
						socialPreview: String(s.socialPreview || previewImg),
						sceneCount: Array.isArray(s.media) ? s.media.length : 0,
						url: `${songUrl}/${s.id}`
					}))
				: [];

		this.openModal({
			title: displayTitle,
			subtitle: cleanShowName
				? `${artistName} — ${albumTitle} • ${cleanShowName}`
				: `${artistName} — ${albumTitle}`,
			description: desc,
			url: songUrl,
			stageUrl,
			socialPreview: previewImg,
			stageSocialPreview: stagePreviewImg,
			sharePrompt: hasStoryCinema
				? activeShow
					? `Choose "Edition Picker Page" so friends can choose any edition, or pick a specific Story Cinema™ edition below to open straight into that edition with its own preview card!`
					: 'Choose "Direct Stage View" to open straight into the widescreen Story Cinema™ presentation & sing-along lyrics!'
				: 'Choose "Direct Stage View" to open straight into the full-screen Sing-Along Stage!',
			hasStoryCinema,
			sceneCount: scenes.length,
			activeSceneNumber: options.activeSceneNumber ?? null,
			activeTimestampSeconds: options.activeTimestampSeconds ?? null,
			defaultUseStage: options.preferStage ?? hasStoryCinema,
			stageShows: stageShowOptions,
			selectedShowId: activeShow?.id || ''
		});
	}

	/**
	 * Opens the global Share Modal configured for a Curated Story Playlist or
	 * Multi-Chapter Story Cinema Movie (`/playlists/[slug]` and `/playlists/[slug]?stage=1`).
	 *
	 * @param {Record<string, any>} playlist
	 * @param {{ preferStage?: boolean, chapterNumber?: number | null }} [options]
	 */
	openForPlaylist(playlist, options = {}) {
		if (!playlist || !playlist.slug) return;
		const playlistUrl = `${PUBLIC_MUSIC_ORIGIN}/playlists/${playlist.slug}`;
		const cinemaTracks = (playlist.tracks || []).filter(
			(/** @type {any} */ t) => Array.isArray(t?.stageMedia) && t.stageMedia.length > 0
		);
		const totalPages = cinemaTracks.reduce(
			(/** @type {number} */ sum, /** @type {any} */ t) => sum + t.stageMedia.length,
			0
		);
		const hasStoryCinema = cinemaTracks.length > 0;
		const stageUrl = hasStoryCinema
			? buildPlaylistStageShareUrl(playlist.slug, options.chapterNumber)
			: '';
		const previewImg =
			playlist.socialPreview || playlist.artwork || `${PUBLIC_MUSIC_ORIGIN}/og-image.jpg?v=20261231b`;

		this.openModal({
			title: playlist.title || 'Story Playlist',
			subtitle: playlist.subtitle || playlist.curator || 'Curated Story Playlist',
			description: playlist.description || '',
			url: playlistUrl,
			stageUrl,
			socialPreview: previewImg,
			stageSocialPreview: previewImg,
			sharePrompt: hasStoryCinema
				? `Choose "Playlist Page" for the full ${cinemaTracks.length}-chapter breakdown, or "Direct Stage View" to launch straight into the continuous ${totalPages}-page Story Cinema Movie!`
				: 'Share this story playlist with friends and readers.',
			hasStoryCinema,
			sceneCount: totalPages,
			defaultUseStage: options.preferStage ?? hasStoryCinema
		});
	}

	/**
	 * Opens the global Share Modal configured for an Album.
	 *
	 * @param {Record<string, any>} album
	 */
	openForAlbum(album) {
		if (!album) return;
		this.openModal({
			title: album.title || 'Album',
			subtitle: album.artist || 'Engine Room Records',
			description:
				album.description ||
				`Play free song previews and read lyrics from ${album.title} by ${album.artist} on RaggieSoft Engine Room.`,
			url: `${PUBLIC_MUSIC_ORIGIN}/${album.artistSlug}/${album.slug}`,
			stageUrl: '',
			socialPreview: album.socialPreview || album.artwork || `${PUBLIC_MUSIC_ORIGIN}/og-image.jpg?v=20261231b`,
			sharePrompt: 'Share this album with friends and fellow listeners.'
		});
	}

	/**
	 * Opens the global Share Modal for whichever page or currently playing song is active!
	 * Called from the top `<rs-ui-shell>` toolbar / menu and mobile header Share button.
	 *
	 * @param {Record<string, any>} pageState - SvelteKit `page` state (`$app/state`).
	 * @param {Record<string, any>} playerInstance - Global `player` singleton.
	 */
	openForCurrentContext(pageState, playerInstance) {
		const data = /** @type {any} */ (pageState?.data) || {};

		// 1. If the listener currently has the Full-Screen Listening Stage open, share that exact Stage song!
		if (playerInstance?.isStageOpen && playerInstance?.currentTrack?.id) {
			this.openForTrack(playerInstance.currentTrack, undefined, {
				preferStage: true,
				activeTimestampSeconds:
					playerInstance.currentTime >= 2 ? Math.floor(playerInstance.currentTime) : null
			});
			return;
		}

		// 2. Dedicated Song route (`/[artist]/[album]/[track]` or `/[artist]/[album]/[track]/[show]`)
		if (data.track && data.album) {
			const urlShow =
				data.pinnedShow?.id ||
				(pageState?.url?.searchParams ? pageState.url.searchParams.get('show') : '') ||
				null;
			this.openForTrack(data.track, data.album, {
				preferStage: Array.isArray(data.track.stageMedia) && data.track.stageMedia.length > 0,
				showId: urlShow
			});
			return;
		}

		// 3. Dedicated Album route (`/[artist]/[album]`)
		if (data.album) {
			this.openForAlbum(data.album);
			return;
		}

		// 4. Dedicated Artist route (`/[artist]`)
		if (data.artist) {
			this.openModal({
				title: data.artist.name,
				subtitle: 'Engine Room Records Artist Profile',
				description: data.artist.description || '',
				url: `${PUBLIC_MUSIC_ORIGIN}/${data.artist.slug}`,
				socialPreview: data.artist.socialPreview || `${PUBLIC_MUSIC_ORIGIN}/og-image.jpg?v=20261231b`,
				sharePrompt: `Share ${data.artist.name}'s discography, lyrics, and story archive.`
			});
			return;
		}

		// 5. Curated Story Playlist route (`/playlists/[slug]`)
		if (data.playlist) {
			this.openForPlaylist(data.playlist);
			return;
		}

		// 6. If a song is currently playing in the deck on Home / Radio / Discography, share that song!
		if (playerInstance?.currentTrack?.id && playerInstance?.currentTrack?.artistSlug) {
			this.openForTrack(playerInstance.currentTrack, undefined, {
				preferStage:
					Array.isArray(playerInstance.currentTrack.stageMedia) &&
					playerInstance.currentTrack.stageMedia.length > 0
			});
			return;
		}

		// 7. Fallback: Share the current page (`/radio`, `/story-cinema`, `/discography`, `/playlists`, or `/`)
		const pathname = pageState?.url?.pathname || '/';
		const isRadio = pathname.startsWith('/radio');
		const isStoryCinema = pathname.startsWith('/story-cinema');
		this.openModal({
			title: isRadio
				? 'Engine Room Radio'
				: isStoryCinema
					? 'Story Cinema — RaggieSoft Engine Room'
					: 'RaggieSoft Engine Room',
			subtitle: 'Engine Room Records',
			description: isRadio
				? 'Tune in to continuous, commercial-free shuffle broadcasts across the entire Engine Room Records catalog.'
				: isStoryCinema
					? 'Watch official Story Cinema visual films across Engine Room Records with multi-chapter movies, retro VHS & 35mm editions, and synchronized sing-along lyrics.'
					: 'Stream free song previews, sing along with synchronized lyrics, and watch illustrated Story Cinema scenes across Engine Room Records.',
			url: toPublicMusicUrl(pathname),
			socialPreview: isRadio
				? `${PUBLIC_MUSIC_ORIGIN}/og-radio.jpg?v=20261231b`
				: isStoryCinema
					? 'https://assets.raggiesoft.com/engine-room-records/images/og/story-cinema-og.jpg?v=72faf983'
					: `${PUBLIC_MUSIC_ORIGIN}/og-image.jpg?v=20261231b`,
			sharePrompt: isStoryCinema
				? 'Share the Engine Room Records Story Cinema theater with friends.'
				: 'Share RaggieSoft Engine Room with friends and fellow music fans.'
		});
	}

	/**
	 * Copies `rawUrl` to the system clipboard with an automatic `<textarea>` fallback
	 * for restricted embedded webviews, sets `quickCopiedKey`, and shows a confirmation toast.
	 *
	 * @param {string} rawUrl
	 * @param {string} [copyKey='']
	 * @param {string} [toastLabel='Link copied to clipboard!']
	 * @returns {Promise<boolean>}
	 */
	async copyUrl(rawUrl, copyKey = '', toastLabel = 'Link copied to clipboard!') {
		const finalUrl = toPublicMusicUrl(rawUrl);
		let ok = false;

		if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
			try {
				await navigator.clipboard.writeText(finalUrl);
				ok = true;
			} catch {
				ok = false;
			}
		}

		if (!ok && typeof document !== 'undefined') {
			try {
				const ta = document.createElement('textarea');
				ta.value = finalUrl;
				ta.setAttribute('readonly', 'true');
				ta.style.position = 'fixed';
				ta.style.opacity = '0';
				document.body.appendChild(ta);
				ta.select();
				ok = document.execCommand('copy');
				ta.remove();
			} catch {
				ok = false;
			}
		}

		if (ok) {
			if (copyKey) {
				this.quickCopiedKey = copyKey;
				if (this._quickCopyTimer) clearTimeout(this._quickCopyTimer);
				this._quickCopyTimer = setTimeout(() => {
					if (this.quickCopiedKey === copyKey) {
						this.quickCopiedKey = '';
					}
				}, 2600);
			}
			this.showToast(toastLabel);
		}
		return ok;
	}

	/**
	 * Copies a song's Direct Stage View (`?stage=1` or `/[track]/[showId]`) link in a single click!
	 *
	 * @param {Record<string, any>} track
	 * @param {Record<string, any> | null | undefined} [album]
	 * @param {string} [copyKey='']
	 * @param {{ sceneNumber?: number | null, timestampSeconds?: number | null, showId?: string | null }} [options]
	 */
	async copyTrackStageUrl(track, album = undefined, copyKey = '', options = {}) {
		const base = buildCanonicalTrackUrl(track, album);
		const activeShow = resolveActiveTrackStageShow(track, options.showId);
		const stageUrl = buildStageShareUrl(base, {
			...options,
			showId: activeShow?.id || options.showId || null
		});
		const hasCinema =
			(activeShow && Array.isArray(activeShow.media) && activeShow.media.length > 0) ||
			(Array.isArray(track?.stageMedia) && track.stageMedia.length > 0);
		return this.copyUrl(
			stageUrl,
			copyKey || `stage:${track?.id || base}`,
			hasCinema
				? activeShow
					? `"${activeShow.shortLabel || activeShow.label}" Stage link copied!`
					: 'Story Cinema Stage link copied to clipboard!'
				: 'Direct Stage View link copied to clipboard!'
		);
	}

	/**
	 * Copies a Curated Story Cinema Movie playlist's Direct Stage View link
	 * (`https://music.raggiesoft.com/playlists/[slug]?stage=1`, plus optional `&chapter=N`).
	 *
	 * @param {string} playlistSlug
	 * @param {string} [copyKey='']
	 * @param {number | null} [chapterNumber=null]
	 * @returns {Promise<boolean>}
	 */
	async copyPlaylistStageUrl(playlistSlug, copyKey = '', chapterNumber = null) {
		const stageUrl = buildPlaylistStageShareUrl(playlistSlug, chapterNumber);
		return this.copyUrl(
			stageUrl,
			copyKey || `playlist-stage:${playlistSlug}:${chapterNumber || 1}`,
			chapterNumber && chapterNumber > 1
				? `Story Cinema Movie (Chapter ${chapterNumber}) link copied!`
				: 'Story Cinema Movie link copied to clipboard!'
		);
	}

	/**
	 * Displays a brief floating status toast at the bottom of the viewport.
	 *
	 * @param {string} message
	 */
	showToast(message) {
		this.toastMessage = message;
		if (this._toastTimer) clearTimeout(this._toastTimer);
		this._toastTimer = setTimeout(() => {
			this.toastMessage = '';
		}, 2800);
	}
}

export const shareManager = new ShareController();
