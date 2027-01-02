<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/[artist]/[album]/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/[artist]/[album]
	 *             (e.g., `/the-stardust-engine/1987-electric-horizon`)
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * Paired with `src/routes/[artist]/[album]/+page.js` (which resolves
	 * `params.artist` and `params.album` into an album object + related context),
	 * this component renders the dedicated Album Showcase screen!
	 *
	 * KEY JAVASCRIPT & SVELTE 5 CONCEPTS IN THIS FILE:
	 * 1. Multi-Disc Red Book CD Grouping (`discs` `$derived.by()`):
	 *    - Groups `album.tracks` by `track.disc` (`1`, `2`, ...) and sums `MM:SS`
	 *      track durations so multi-disc releases display each disc's total runtime
	 *      against the classic 74:00 Red Book Compact Disc standard.
	 * 2. Flexible Track Deep-Linking (`findTrackByDeepLink()` + `$effect()`):
	 *    - When a novel or lore page links to `?track=moon-1-tidal-lock` or
	 *      `#track-...`, our `$effect()` matches the track, highlights it, expands
	 *      its Lore & Lyrics accordion, and uses `tick()` (waiting one microtask
	 *      for Svelte to finish updating the DOM) before calling `scrollIntoView()`.
	 *    - Audio only auto-starts if the user explicitly opted into
	 *      `dspManager.autoplayDeepLinks` in `/settings` (default `false` for
	 *      WCAG 2.1 Audio Control accessibility!).
	 * 3. Alternate Version & Shared-ISRC Comparison:
	 *    - Distinguishes between the exact album+track currently playing
	 *      (`isExactRelatedTrack`) vs. another album that shares the identical
	 *      master ISRC (`isSharedMasterPlaying`), and builds chronological
	 *      comparison queues across demos, studio masters, and live concerts.
	 * ============================================================================
	 */
	import { tick } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { player } from '#lib/player.svelte.js';
	import { dspManager } from '#lib/dspPreference.svelte.js';
	import { playlistManager } from '#lib/playlists.svelte.js';
	import { offlineAudioManager } from '#lib/offlineAudio.svelte.js';
	import { listenerVault, getCompanionNovelInfo } from '#lib/listenerVault.svelte.js';
	import {
		buildSongFamilyComparisonQueue,
		computeAlbumTrackVersionContext,
		formatAlbumQueue,
		formatReleaseDate,
		formatStardustMarkdown,
		getArchivalMilestoneSubtitle,
		getPartialReleaseBannerTitle,
		getPartialReleaseConsumerNotice,
		getReleaseFormatBadgeLabel,
		getRelatedSongs,
		getSongCountSummaryText,
		isPartialRelease
	} from '#lib/data/musicData.js';
	import { buildAlbumJsonLdScript, buildAlbumSeoMeta } from '#lib/seo.js';
	import { parseStageDeepLink, shareManager } from '#lib/share.svelte.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import { getGlobalBannerCopy } from '#lib/i18nGlobalBanners.js';
	import ShareSection from '#lib/components/ShareSection.svelte';
	import StoreButton from '#lib/components/StoreButton.svelte';

	// Receive `{ album, relatedAlbums, adjacentReleases, sameEraAlbums, connectedPlaylists, relatedArtists }`
	// returned by `load({ params })` in `src/routes/[artist]/[album]/+page.js`.
	let { data } = $props();

	// Wrap incoming `data` fields in `$derived(...)` so clicking between albums
	// (e.g., "Other Versions" or "Earlier Release" / "Next Release") updates every reactive dependency!
	let album = $derived(data.album);
	let otherVersions = $derived(data.otherVersions || []);
	let directOtherEditions = $derived(otherVersions.filter((v) => v.relationship === 'edition'));
	let relatedAlbums = $derived(data.relatedAlbums);
	let adjacentReleases = $derived(data.adjacentReleases || { previous: null, next: null });
	let sameEraAlbums = $derived(data.sameEraAlbums || []);
	let connectedPlaylists = $derived(data.connectedPlaylists || []);
	let relatedArtists = $derived(data.relatedArtists || []);
	let bannerCopy = $derived(getGlobalBannerCopy(musicI18n.locale));
	let localizedLinerNotes = $derived(musicI18n.albumLinerNotes(album));
	let localizedStudioArchives = $derived(musicI18n.albumStudioArchives(album));
	let localizedLiveTranscript = $derived(musicI18n.albumLiveTranscript(album));
	let localizedLoreLinks = $derived(musicI18n.albumLoreLinks(album));

	// Deterministic SEO metadata & canonical URL (`https://music.raggiesoft.com/[artist]/[album]`)
	let seo = $derived(buildAlbumSeoMeta(album));
	let canonicalUrl = $derived(seo.canonicalUrl);

	// Canonical Schema.org @graph JSON-LD (MusicAlbum + MusicRecording list + BreadcrumbList)
	let jsonLdScript = $derived(buildAlbumJsonLdScript(album));

	/**
	 * Computes the real-world phonogram (`℗`) year or year range (`"2026"`, `"2027"`, or `"2026–2027"`)
	 * dynamically from `seo.releaseDate` plus any individual track `.datePublished` or 12-character ISRC
	 * reference year (`CCXXXYYNNNNN` -> `20YY`, e.g., `QTAHP2700001` -> `2027`). Existing 2026 releases
	 * preserve `℗ 2026` forever, brand-new 2027 albums display `℗ 2027`, and multi-year rolling albums
	 * (such as *Live at the Crucible*) automatically display `℗ 2026–2027` once 2027 tracks arrive.
	 */
	let albumPhonogramYears = $derived.by(() => {
		const years = new Set();
		const baseMatch = String(seo?.releaseDate || album?.datePublished || '').match(/^(\d{4})/);
		if (baseMatch) {
			const by = Number.parseInt(baseMatch[1], 10);
			if (by >= 2026) years.add(by);
		}
		for (const t of album?.tracks || []) {
			const dpMatch = String(t?.datePublished || '').match(/^(\d{4})/);
			if (dpMatch) {
				const ty = Number.parseInt(dpMatch[1], 10);
				if (ty >= 2026) years.add(ty);
			}
			const isrcMatch = String(t?.isrc || '')
				.trim()
				.toUpperCase()
				.match(/^[A-Z]{2}[A-Z0-9]{3}(\d{2})\d{5}$/);
			if (isrcMatch) {
				const iy = 2000 + Number.parseInt(isrcMatch[1], 10);
				if (iy >= 2026 && iy <= 2099) years.add(iy);
			}
		}
		if (years.size === 0) return String(new Date().getFullYear());
		const sorted = [...years].sort((a, b) => a - b);
		return sorted.length === 1 ? String(sorted[0]) : `${sorted[0]}–${sorted[sorted.length - 1]}`;
	});

	/**
	 * Parses a "MM:SS" or "HH:MM:SS" duration string into total seconds (returns 0 for "In Studio").
	 * @param {string} durStr
	 * @returns {number}
	 */
	function parseDurationSeconds(durStr) {
		if (!durStr || typeof durStr !== 'string' || !durStr.includes(':')) return 0;
		const parts = durStr
			.trim()
			.split(':')
			.map((n) => parseInt(n, 10));
		if (parts.some((n) => Number.isNaN(n))) return 0;
		if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
		if (parts.length === 2) return parts[0] * 60 + parts[1];
		return 0;
	}

	/**
	 * Formats total seconds into a compact "MM:SS" string (e.g. "60:59" for CD length comparison).
	 * @param {number} totalSec
	 * @returns {string}
	 */
	function formatCdMinutesSeconds(totalSec) {
		if (!totalSec || totalSec <= 0) return '0:00';
		const mins = Math.floor(totalSec / 60);
		const secs = totalSec % 60;
		return `${mins}:${String(secs).padStart(2, '0')}`;
	}

	// Option A Partial-Album State (1:1 Lockstep with Apple Swift & Windows Desktop):
	// Only finished, playable recordings appear in the interactive album tracklist,
	// numbered sequentially (`1, 2, 3...`) when `albumIsPartial` is `true` so listeners
	// never encounter skipped track numbers or dead unplayable rows.
	let albumIsPartial = $derived(isPartialRelease(album));
	let partialFormatBadge = $derived(getReleaseFormatBadgeLabel(album));
	let partialBannerTitle = $derived(getPartialReleaseBannerTitle(album));
	let partialConsumerNotice = $derived(getPartialReleaseConsumerNotice(album));
	let playableAlbumTracks = $derived(
		(album.tracks || []).filter((t) => Boolean(t && t.isPlayable))
	);
	let upcomingPlannedTracks = $derived(
		(album.tracks || []).filter((t) => Boolean(t && !t.isPlayable))
	);
	let showPlannedUpcomingTracks = $state(false);
	$effect(() => {
		// Collapse the optional planned-setlist peek drawer whenever switching albums
		if (album?.id) {
			showPlannedUpcomingTracks = false;
		}
	});

	// Group playable tracks by disc number for clean multi-disc presentation with Red Book CD runtimes
	let discs = $derived.by(() => {
		/** @type {Record<number, any[]>} */
		const discMap = {};
		for (const track of playableAlbumTracks) {
			const dNum = track.disc || 1;
			if (!discMap[dNum]) {
				discMap[dNum] = [];
			}
			discMap[dNum].push(track);
		}
		return Object.entries(discMap).map(([discNumStr, tracks]) => {
			const totalSeconds = tracks.reduce(
				(acc, t) => acc + parseDurationSeconds(t.duration || ''),
				0
			);
			return {
				discNum: Number(discNumStr),
				discName: tracks[0]?.discName || '',
				tracks,
				totalSeconds,
				totalDurationFormatted: formatCdMinutesSeconds(totalSeconds)
			};
		});
	});

	let albumTotalSeconds = $derived(discs.reduce((acc, d) => acc + (d.totalSeconds || 0), 0));
	let albumTotalDurationFormatted = $derived(formatCdMinutesSeconds(albumTotalSeconds));
	let isAlbumSavedOffline = $derived(
		offlineAudioManager.isAlbumSaved(album.artistSlug, album.slug)
	);
	let isSavingAlbumNow = $derived(
		offlineAudioManager.activeKey === offlineAudioManager.albumKey(album.artistSlug, album.slug)
	);
	let isAlbumFavorite = $derived(listenerVault.isAlbumFavorite(album.artistSlug, album.slug));
	let isHqAlbumInstalled = $derived(
		listenerVault.isHighQualityInstalled(album.artistSlug, album.slug)
	);
	let companionNovel = $derived(getCompanionNovelInfo(album));
	let albumTrackVersionCtx = $derived(computeAlbumTrackVersionContext(album));

	async function handleSaveAlbumOffline() {
		const queue = formatAlbumQueue(album);
		await offlineAudioManager.saveAlbumOffline(album, queue);
	}

	// Active track expanded for lore/lyrics accordion view & active `•••` menu row
	let expandedTrackId = $state(/** @type {string | null} */ (null));
	let openTrackMenuId = $state(/** @type {string | null} */ (null));

	// Track ID matched via URL deep-link (?track=..., ?play=..., ?song=..., or #track-...)
	let deepLinkedTrackId = $state(/** @type {string | null} */ (null));
	let lastHandledDeepLinkKey = '';

	let deepLinkedTrack = $derived(
		deepLinkedTrackId ? album.tracks.find((t) => t.id === deepLinkedTrackId) || null : null
	);

	/**
	 * Normalizes a string into a lowercase alphanumeric hyphenated slug for flexible track matching.
	 * @param {string} str
	 * @returns {string}
	 */
	function slugifyTrackToken(str) {
		return (str || '')
			.toLowerCase()
			.trim()
			.replace(/^#?(?:track-)?/, '')
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '');
	}

	/**
	 * Resolves a track from `album.tracks` matching a URL query parameter (`?track=`, `?play=`, `?song=`)
	 * or hash fragment (`#track-...`). Supports matching by `fileName` (e.g. `2-04-moon-1-tidal-lock`),
	 * stripped `fileName` (`moon-1-tidal-lock`), `id`, `isrc`, `disc-track` (`2-4` / `2-04`), or title slug.
	 *
	 * @param {string} rawQuery
	 * @param {any[]} tracks
	 * @returns {any | null}
	 */
	function findTrackByDeepLink(rawQuery, tracks) {
		if (!rawQuery || !Array.isArray(tracks) || tracks.length === 0) return null;
		const cleanRaw = rawQuery
			.trim()
			.toLowerCase()
			.replace(/^#?(?:track-)?/, '');
		const cleanSlug = slugifyTrackToken(rawQuery);
		if (!cleanRaw && !cleanSlug) return null;

		for (const t of tracks) {
			const fileName = (t.fileName || '').toLowerCase();
			const strippedFileName = fileName.replace(/^\d+-\d+-/, '');
			const id = (t.id || '').toLowerCase();
			const isrc = (t.isrc || '').toLowerCase();
			const discNum = t.disc || 1;
			const trackNum = t.track || 1;
			const discTrackShort = `${discNum}-${trackNum}`;
			const discTrackPadded = `${discNum}-${String(trackNum).padStart(2, '0')}`;
			const titleSlug = slugifyTrackToken(t.title || '');

			if (
				fileName === cleanRaw ||
				fileName === cleanSlug ||
				(strippedFileName && (strippedFileName === cleanRaw || strippedFileName === cleanSlug)) ||
				id === cleanRaw ||
				id === cleanSlug ||
				(isrc && isrc === cleanRaw) ||
				discTrackShort === cleanRaw ||
				discTrackPadded === cleanRaw ||
				(titleSlug && titleSlug === cleanSlug)
			) {
				return t;
			}
		}

		// Secondary partial match on stripped fileName or titleSlug
		return (
			tracks.find((t) => {
				const strippedFileName = (t.fileName || '').toLowerCase().replace(/^\d+-\d+-/, '');
				const titleSlug = slugifyTrackToken(t.title || '');
				return (
					(strippedFileName && strippedFileName.includes(cleanSlug)) ||
					(titleSlug && titleSlug.includes(cleanSlug))
				);
			}) || null
		);
	}

	// Reactively detect incoming deep-link parameters (?track=, ?play=, ?song=, or #track-...)
	// and automatically highlight the requested song, expand its Lore & Lyrics, and scroll to it.
	// Audio playback only auto-starts if the user explicitly enabled `dspManager.autoplayDeepLinks`
	// in `/settings` (defaults to `false` for WCAG 2.1 SC 1.4.2 Audio Control compliance).
	$effect(() => {
		if (typeof window === 'undefined' || !page.url || !album?.tracks?.length) return;

		const trackParam =
			page.url.searchParams.get('track') ||
			page.url.searchParams.get('play') ||
			page.url.searchParams.get('song') ||
			'';
		const rawHash =
			page.url.hash &&
			page.url.hash !== '#share-album-section' &&
			page.url.hash !== '#stage' &&
			page.url.hash !== '#cinema'
				? page.url.hash
				: '';
		const targetQuery = trackParam || rawHash;

		if (!targetQuery) return;

		const stageReq = parseStageDeepLink(page.url);
		const deepLinkKey = `${album.id}::${targetQuery}::${stageReq.openStage ? 'stage' : 'page'}`;
		if (deepLinkKey === lastHandledDeepLinkKey) return;

		const matchedTrack = findTrackByDeepLink(targetQuery, album.tracks);
		if (!matchedTrack) return;

		lastHandledDeepLinkKey = deepLinkKey;
		deepLinkedTrackId = matchedTrack.id;
		expandedTrackId = matchedTrack.id;

		if (stageReq.openStage && matchedTrack.isPlayable) {
			const shouldAutoStart = Boolean(dspManager.autoplayDeepLinks);
			const queue = formatAlbumQueue(album);
			const trackIndex = queue.findIndex(
				(t) => t.id === matchedTrack.id || (t.isrc && t.isrc === matchedTrack.isrc)
			);
			if (trackIndex !== -1) {
				player.loadQueue(queue, trackIndex, shouldAutoStart);
				const scenes = Array.isArray(matchedTrack.stageMedia) ? matchedTrack.stageMedia : [];
				let seekSec = stageReq.timestampSeconds;
				if (
					seekSec === null &&
					stageReq.sceneNumber !== null &&
					scenes.length >= stageReq.sceneNumber
				) {
					seekSec = Number(scenes[stageReq.sceneNumber - 1]?.start ?? 0);
				}
				if (typeof seekSec === 'number' && seekSec > 0) {
					setTimeout(() => player.seek(seekSec), 90);
				}
			}
			player.toggleStage(true);
		} else if (dspManager.autoplayDeepLinks && matchedTrack.isPlayable) {
			playTrack(matchedTrack);
		}

		tick().then(() => {
			const rowDomId = `track-${matchedTrack.fileName || matchedTrack.id}`;
			const rowEl = document.getElementById(rowDomId);
			if (rowEl) {
				rowEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
			}
		});
	});

	/**
	 * Toggles lore and lyrics details for the specified track.
	 * @param {string} trackId
	 */
	function toggleTrackDetails(trackId) {
		expandedTrackId = expandedTrackId === trackId ? null : trackId;
	}

	/**
	 * Initiates continuous queue playback starting from the beginning of the album.
	 */
	function playAlbum() {
		const queue = formatAlbumQueue(album);
		if (queue.length > 0) {
			player.isShuffle = false;
			player.loadQueue(queue, 0, true);
		}
	}

	/**
	 * Shuffles all playable songs on this album starting from a random song.
	 */
	function shuffleAlbum() {
		const queue = formatAlbumQueue(album);
		if (queue.length > 0) {
			player.isShuffle = true;
			const randomStart = Math.floor(Math.random() * queue.length);
			player.loadQueue(queue, randomStart, true);
		}
	}

	/**
	 * Starts continuous playback of an alternate edition or box set directly from
	 * the Apple Music-style "Other Versions" shelf without leaving the page!
	 *
	 * @param {import('#lib/data/musicData.js').Album} targetAlbum
	 */
	function playOtherAlbumEdition(targetAlbum) {
		const queue = formatAlbumQueue(targetAlbum);
		if (queue.length > 0) {
			player.loadQueue(queue, 0, true);
		}
	}

	/**
	 * Plays a specific playable track from this album (or toggles play/pause if already loaded).
	 * @param {any} track
	 */
	function playTrack(track) {
		if (!track.isPlayable) return;
		if (isCurrentTrack(track)) {
			player.togglePlay();
			return;
		}
		const queue = formatAlbumQueue(album);
		const trackIndex = queue.findIndex(
			(t) => t.id === track.id || (t.isrc && t.isrc === track.isrc)
		);
		if (trackIndex !== -1) {
			player.loadQueue(queue, trackIndex, true);
		}
	}

	/**
	 * Starts playing `track` (if not already playing) and opens the Full-Screen
	 * Listening Stage so synced sing-along lyrics appear in 1 click from the album page!
	 *
	 * @param {any} track
	 */
	function singAlongTrack(track) {
		if (!track.isPlayable) return;
		if (isCurrentTrack(track)) {
			if (!player.isPlaying) {
				player.play();
			}
			player.toggleStage(true);
			return;
		}
		const queue = formatAlbumQueue(album);
		const trackIndex = queue.findIndex(
			(t) => t.id === track.id || (t.isrc && t.isrc === track.isrc)
		);
		if (trackIndex !== -1) {
			player.loadQueue(queue, trackIndex, true);
			player.toggleStage(true);
		}
	}

	/**
	 * Checks if the given track is currently playing or loaded in the active player.
	 * @param {any} track
	 * @returns {boolean}
	 */
	function isCurrentTrack(track) {
		if (!player.currentTrack) return false;
		if (track.isrc && player.currentTrack.isrc) {
			return track.isrc === player.currentTrack.isrc;
		}
		return player.currentTrack.id === track.id;
	}

	/**
	 * Checks whether a specific Related Song card is the exact album + track instance
	 * currently loaded in the audio player (prevents two cards that share an ISRC across
	 * a studio album and a compilation from both lighting up with duplicate blue
	 * `❚❚ Playing` buttons).
	 *
	 * @param {import('#lib/data/musicData.js').RelatedSongEntry} relEntry
	 * @returns {boolean}
	 */
	function isExactRelatedTrack(relEntry) {
		if (!player.currentTrack || !relEntry) return false;
		return (
			player.currentTrack.id === relEntry.track.id &&
			player.currentTrack.albumSlug === relEntry.album.slug
		);
	}

	/**
	 * Checks whether another album's copy of the exact same master recording (shared ISRC)
	 * is currently loaded in the audio player.
	 *
	 * @param {import('#lib/data/musicData.js').RelatedSongEntry} relEntry
	 * @returns {boolean}
	 */
	function isSharedMasterPlaying(relEntry) {
		if (!relEntry) return false;
		return !isExactRelatedTrack(relEntry) && isCurrentTrack(relEntry.track);
	}

	/**
	 * Plays a specific related version/recording directly in the persistent audio player,
	 * queuing all distinct playable versions of that song family so the listener can
	 * step forward/backward across versions.
	 *
	 * @param {import('#lib/data/musicData.js').RelatedSongEntry} relEntry
	 */
	function playRelatedVersion(relEntry) {
		if (!relEntry?.track?.isPlayable) return;
		if (isExactRelatedTrack(relEntry) || isSharedMasterPlaying(relEntry)) {
			player.togglePlay();
			return;
		}
		const { queue, startIndex } = buildSongFamilyComparisonQueue(relEntry.track, relEntry.album);
		if (queue.length > 0) {
			player.loadQueue(queue, startIndex, true);
		} else {
			player.loadQueue([relEntry.playerTrack], 0, true);
		}
	}

	/**
	 * Loads and plays all distinct playable recordings of a song family in chronological order
	 * (from the earliest demo/studio master through live recordings and remixes).
	 *
	 * @param {any} track
	 */
	function compareAllPlayableVersions(track) {
		const { queue } = buildSongFamilyComparisonQueue(track, album);
		if (queue.length > 0) {
			player.loadQueue(queue, 0, true);
		}
	}
</script>

<svelte:head>
	<!-- Primary Meta Tags -->
	<title>{seo.title}</title>
	<meta name="description" content={seo.description} />
	<link rel="canonical" href={seo.canonicalUrl} />

	<!-- Open Graph / Facebook -->
	<meta property="og:type" content="music.album" />
	<meta property="og:site_name" content="RaggieSoft Engine Room — Engine Room Records" />
	<meta property="og:url" content={seo.canonicalUrl} />
	<meta property="og:title" content={seo.ogTitle} />
	<meta property="og:description" content={seo.description} />
	<meta property="og:image" content={album.socialPreview} />
	<meta property="og:image:secure_url" content={album.socialPreview} />
	<meta
		property="og:image:type"
		content={String(album.socialPreview).split('?')[0].toLowerCase().endsWith('.png')
			? 'image/png'
			: 'image/jpeg'}
	/>
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta
		property="og:image:alt"
		content="{album.title} by {album.artist} — Album Cover & Lore on RaggieSoft Engine Room"
	/>
	<meta property="music:musician" content="https://music.raggiesoft.com/{album.artistSlug}" />
	<meta property="music:release_date" content={seo.releaseDate} />

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={seo.ogTitle} />
	<meta name="twitter:description" content={seo.description} />
	<meta name="twitter:image" content={album.socialPreview} />
	<meta
		name="twitter:image:alt"
		content="{album.title} by {album.artist} — Album Cover & Lore on RaggieSoft Engine Room"
	/>

	<!-- Structured Data (JSON-LD) for Schema.org MusicAlbum + BreadcrumbList -->
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html jsonLdScript}
</svelte:head>

<svelte:window
	onclick={(e) => {
		if (
			openTrackMenuId &&
			!(e.target instanceof Element && e.target.closest('[data-track-menu-root]'))
		) {
			openTrackMenuId = null;
		}
	}}
	onkeydown={(e) => {
		if (e.key === 'Escape' && openTrackMenuId) {
			openTrackMenuId = null;
		}
	}}
/>

<div class="space-y-10">
	<!-- Breadcrumb Navigation Bar -->
	<nav
		class="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400 sm:text-sm"
		aria-label="Breadcrumb"
	>
		<a
			href={resolve('/')}
			class="transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
		>
			Home
		</a>
		<span class="text-slate-600">/</span>
		<a
			href={resolve('/discography')}
			class="transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
		>
			Discography
		</a>
		<span class="text-slate-600">/</span>
		<a
			href={resolve('/[artist]', { artist: album.artistSlug })}
			class="text-slate-400 transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
		>
			{album.artist}
		</a>
		<span class="text-slate-600">/</span>
		<span class="truncate font-semibold text-slate-200">{album.title}</span>
	</nav>

	<!-- Album Hero Showcase Area -->
	<section
		class="relative rounded-3xl border border-slate-800/80 bg-gradient-to-b from-slate-900/90 via-slate-900/60 to-slate-950/80 p-6 shadow-2xl backdrop-blur-xl sm:p-10"
	>
		<div class="flex flex-col gap-8 md:flex-row md:items-start lg:gap-12">
			<!-- Artwork Container (with optional Play Overlay) -->
			<div
				class="group relative mx-auto h-64 w-64 shrink-0 overflow-hidden rounded-2xl border border-slate-700/80 shadow-2xl sm:h-72 sm:w-72 md:mx-0"
			>
				<img
					src={album.artwork}
					alt="Cover artwork for {album.title}"
					width="600"
					height="600"
					fetchpriority="high"
					decoding="async"
					class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
				/>

				{#if albumIsPartial}
					<span
						class="pointer-events-none absolute top-3 left-3 rounded-full border border-sky-400/50 bg-slate-950/85 px-3 py-1 text-[11px] font-extrabold tracking-wide text-sky-200 shadow-lg backdrop-blur-sm"
					>
						{partialFormatBadge}
					</span>
				{/if}

				{#if album.status !== 'coming-soon'}
					<button
						onclick={playAlbum}
						class="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-500"
						aria-label="Play {album.title} ({player.preferredQualityTier === 'high'
							? '320 kbps High Quality'
							: '128 kbps Data Saver'})"
					>
						<span
							class="flex h-16 w-16 items-center justify-center rounded-full bg-blue-600 text-white shadow-xl shadow-blue-600/50 transition-transform hover:scale-110"
						>
							<svg class="h-8 w-8 translate-x-0.5 fill-current" viewBox="0 0 24 24">
								<path d="M8 5v14l11-7z" />
							</svg>
						</span>
					</button>
				{:else}
					<div
						class="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100"
					>
						<span
							class="rounded-full border border-amber-600/60 bg-amber-950/90 px-3.5 py-1.5 text-xs font-semibold text-amber-300 shadow-lg"
						>
							In Studio
						</span>
					</div>
				{/if}
			</div>

			<!-- Album Metadata & Synopsis -->
			<div class="flex flex-1 flex-col justify-between text-left">
				<div>
					<div class="mb-3 flex flex-wrap items-center gap-2">
						{#if album.isRockOpera}
							<span
								class="rounded-md border border-indigo-700/50 bg-indigo-900/80 px-2.5 py-0.5 text-xs font-bold tracking-wider text-indigo-300 uppercase shadow-sm"
							>
								Rock Opera ⚡
							</span>
						{/if}
						{#if isHqAlbumInstalled}
							<span
								class="rounded-md border border-amber-400/50 bg-amber-950/85 px-2.5 py-0.5 text-xs font-bold tracking-wider text-amber-200 uppercase shadow-sm"
							>
								★ High-Quality Studio Audio
							</span>
						{/if}
						{#if album.albumType === 'live'}
							<span
								class="rounded-md border border-rose-600/50 bg-rose-950/80 px-2.5 py-0.5 text-xs font-bold tracking-wider text-rose-300 uppercase shadow-sm"
							>
								Live Album ⚡
							</span>
						{:else if album.albumType === 'box-set'}
							<span
								class="rounded-md border border-amber-500/60 bg-amber-950/85 px-2.5 py-0.5 text-xs font-bold tracking-wider text-amber-300 uppercase shadow-sm"
							>
								Box Set 📦
							</span>
						{:else if album.albumType === 'compilation'}
							<span
								class="rounded-md border border-purple-600/50 bg-purple-950/80 px-2.5 py-0.5 text-xs font-bold tracking-wider text-purple-300 uppercase shadow-sm"
							>
								Compilation 💿
							</span>
						{:else if album.albumType === 'soundtrack'}
							<span
								class="rounded-md border border-teal-600/50 bg-teal-950/80 px-2.5 py-0.5 text-xs font-bold tracking-wider text-teal-300 uppercase shadow-sm"
							>
								Soundtrack 🎬
							</span>
						{:else}
							<span
								class="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-xs font-bold tracking-wider text-slate-300 uppercase shadow-sm"
							>
								Studio Album 🎙️
							</span>
						{/if}
						{#if discs.length > 1}
							<span
								class="rounded-md border border-cyan-500/50 bg-cyan-950/80 px-2.5 py-0.5 text-xs font-bold tracking-wider text-cyan-200 uppercase shadow-sm"
								title="{discs.length}-Disc Red Book Digital Audio CD Release ({albumTotalDurationFormatted} total runtime)"
							>
								{discs.length}-Disc CD Set 💿
							</span>
						{/if}
						{#if album.status === 'coming-soon'}
							<span
								class="rounded-md border border-amber-600/50 bg-amber-950/80 px-2.5 py-0.5 text-xs font-bold tracking-wider text-amber-300 uppercase shadow-sm"
							>
								Upcoming Album Preview
							</span>
						{:else if albumIsPartial}
							<span
								class="rounded-md border border-sky-500/55 bg-sky-950/85 px-2.5 py-0.5 text-xs font-bold tracking-wider text-sky-200 uppercase shadow-sm"
							>
								{getSongCountSummaryText(album)}
							</span>
						{:else}
							<span
								class="rounded-md border border-emerald-600/50 bg-emerald-950/80 px-2.5 py-0.5 text-xs font-bold tracking-wider text-emerald-300 uppercase shadow-sm"
							>
								{getSongCountSummaryText(album)}
							</span>
						{/if}
						<span class="font-mono text-xs font-semibold text-slate-400">
							{musicI18n.t('Narrative Release:')}
							{musicI18n.formatDate(album.temporalCoverage, album.year)} •
							{musicI18n.t('Real-World DSP Release:')}
							{musicI18n.formatDate(seo.releaseDate)} • {musicI18n.albumGenre(album.genre)}
							{#if album.upc}
								• UPC: {album.upc}
							{/if}
						</span>
					</div>

					<h1 class="text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
						{album.title}
					</h1>

					{#if album.subtitle}
						<p class="mt-1.5 text-sm font-bold tracking-wide text-amber-400 uppercase sm:text-base">
							{musicI18n.albumSubtitle(album)}
						</p>
					{/if}

					<a
						href={resolve('/[artist]', { artist: album.artistSlug })}
						class="group/artist mt-2.5 inline-flex items-center gap-3"
					>
						{#if album.artistLogo}
							<img
								src={album.artistLogo}
								alt="{album.artist} logo badge"
								width="36"
								height="36"
								decoding="async"
								class="h-8 w-8 shrink-0 rounded-full border border-slate-700/80 bg-slate-950 object-cover shadow-md sm:h-9 sm:w-9"
							/>
						{/if}
						<span class="text-lg font-bold text-blue-400 group-hover/artist:underline sm:text-xl">
							{album.artist}
						</span>
					</a>

					<!-- Explicit Dual-Timeline & Creator Attribution Strip -->
					<div
						class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-slate-800/90 bg-slate-950/70 px-3.5 py-2.5 text-xs text-slate-300"
					>
						<span>
							<strong class="text-slate-200">{musicI18n.t('Narrative Release:')}</strong>
							{musicI18n.formatDate(album.temporalCoverage, album.year)}
						</span>
						<span class="text-slate-600" aria-hidden="true">•</span>
						<span>
							<strong class="text-slate-200">{musicI18n.t('Real-World DSP Release:')}</strong>
							{musicI18n.formatDate(seo.releaseDate)}
						</span>
						<span class="text-slate-600" aria-hidden="true">•</span>
						<span>
							<strong class="text-slate-200">{musicI18n.t('Sound recording:')}</strong>
							℗ {albumPhonogramYears}
							<a
								href="https://engineroom.raggiesoft.com"
								target="_blank"
								rel="noopener noreferrer"
								class="font-semibold text-blue-300 hover:underline"
							>
								Engine Room Records
							</a>
							(Michael P. Ragsdale)
						</span>
					</div>

					<!-- Compact Jump Link to Apple Music-Style "Other Versions" Shelf Below Tracklist -->
					{#if otherVersions.length > 0}
						<div class="mt-3">
							<a
								href="#other-versions"
								class="inline-flex items-center gap-1.5 rounded-full border border-slate-700/90 bg-slate-900/80 px-3 py-1 text-xs font-bold text-blue-300 transition-colors hover:border-blue-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							>
								<span>
									{otherVersions.length} Other {otherVersions.length === 1 ? 'Version' : 'Versions'} Available
								</span>
								<span aria-hidden="true">&darr;</span>
							</a>
						</div>
					{/if}

					{#if localizedLinerNotes.length > 0}
						<div class="mt-4 space-y-3">
							{#each localizedLinerNotes as paragraph, pIdx (pIdx)}
								<p
									class="leading-relaxed {pIdx === 0
										? 'text-sm font-medium text-slate-200 sm:text-base'
										: 'text-sm text-slate-300'}"
								>
									{paragraph}
								</p>
							{/each}
						</div>
					{:else}
						<p class="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
							{musicI18n.albumDescription(album)}
						</p>
					{/if}
				</div>

				<!-- Action Buttons & Discovery Hub Upgrade Row -->
				<div class="mt-8 space-y-4 border-t border-slate-800/80 pt-6">
					{#if album.dspExempt && album.dspNotice}
						<div
							class="rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-xs leading-relaxed text-amber-200"
						>
							<strong class="font-extrabold tracking-wider text-amber-300 uppercase">
								{musicI18n.t('Vault Exclusive:')}
							</strong>
							{musicI18n.albumDspNotice(album)}
						</div>
					{/if}

					<div class="flex flex-wrap items-center gap-3">
						<!-- 1. Primary Built-In High-Quality / Smart-Quality Stream Button -->
						{#if album.status === 'coming-soon'}
							<span
								class="flex cursor-not-allowed items-center gap-2 rounded-xl border border-amber-800/60 bg-amber-950/40 px-5 py-3 text-sm font-semibold text-amber-300 select-none"
							>
								<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
									/>
								</svg>
								Upcoming Studio Release
							</span>
						{:else if albumIsPartial}
							<button
								type="button"
								data-album-play-all="true"
								onclick={playAlbum}
								class="flex items-center gap-2.5 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/30 transition-all hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							>
								<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24">
									<path d="M8 5v14l11-7z" />
								</svg>
								Play {partialFormatBadge}
							</button>
							{#if playableAlbumTracks.length > 1}
								<button
									type="button"
									onclick={shuffleAlbum}
									class="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/90 px-4 py-3 text-sm font-bold text-slate-100 transition hover:border-blue-400 hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
								>
									<span>Shuffle</span>
								</button>
							{/if}
						{:else}
							<button
								type="button"
								data-album-play-all="true"
								onclick={playAlbum}
								class="flex items-center gap-2.5 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/30 transition-all hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							>
								<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24">
									<path d="M8 5v14l11-7z" />
								</svg>
								Play
							</button>
							<button
								type="button"
								onclick={shuffleAlbum}
								class="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/90 px-4 py-3 text-sm font-bold text-slate-100 transition hover:border-blue-400 hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
							>
								<span>Shuffle</span>
							</button>
						{/if}

						<!-- 3. CC BY-SA 4.0 Free 128kbps MP3 ZIP Archive Download Button -->
						{#if album.freeArchiveUrl}
							<!-- eslint-disable svelte/no-navigation-without-resolve -->
							<a
								href={album.freeArchiveUrl}
								download
								target="_blank"
								rel="noopener noreferrer"
								class="flex items-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-950/50 px-4 py-3 text-sm font-semibold text-emerald-200 shadow-md transition-colors hover:border-emerald-400 hover:bg-emerald-900/60 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
								title="Download Free 128kbps MP3 Album Archive (.zip) — Licensed under CC BY-SA 4.0"
							>
								<svg
									class="h-4 w-4 text-emerald-400"
									fill="none"
									viewBox="0 0 24 24"
									stroke="currentColor"
								>
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
									/>
								</svg>
								<span>Free 128kbps MP3 (.zip)</span>
							</a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						{/if}

						<!-- Save Album Offline, Digital Liner Booklet & Favorite Buttons -->
						{#if albumIsPartial}
					<span
						class="pointer-events-none absolute top-3 left-3 rounded-full border border-sky-400/50 bg-slate-950/85 px-3 py-1 text-[11px] font-extrabold tracking-wide text-sky-200 shadow-lg backdrop-blur-sm"
					>
						{partialFormatBadge}
					</span>
				{/if}

				{#if album.status !== 'coming-soon'}
							<button
								type="button"
								disabled={isSavingAlbumNow}
								onclick={handleSaveAlbumOffline}
								class="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/90 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-blue-400 hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50"
							>
								{#if isSavingAlbumNow}
									<span>{offlineAudioManager.progressLabel || 'Saving Offline…'}</span>
								{:else if isAlbumSavedOffline}
									<span>Saved Offline ✓</span>
								{:else}
									<span>Save Offline</span>
								{/if}
							</button>
						{/if}

						<button
							type="button"
							onclick={() => player.openBooklet(album)}
							class="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/90 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-blue-400 hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
						>
							<span>Album Booklet</span>
						</button>

						<!-- eslint-disable svelte/no-navigation-without-resolve -->
						<a
							href="https://backstage.raggiesoft.com/music/{album.artistSlug}/{album.slug}"
							target="_blank"
							rel="noopener noreferrer"
							class="flex items-center gap-1.5 rounded-xl border border-teal-500/45 bg-teal-950/40 px-4 py-3 text-sm font-semibold text-teal-200 transition-colors hover:border-teal-400 hover:bg-teal-900/50 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
							title="Open this album's Liner Booklet, Studio Console & Song Stories page on RaggieSoft Backstage"
						>
							<span>Backstage Liner Vault</span>
							<span aria-hidden="true">&nearr;</span>
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->

						<button
							type="button"
							onclick={() => listenerVault.toggleFavoriteAlbum(album.artistSlug, album.slug)}
							aria-pressed={isAlbumFavorite}
							class="flex items-center gap-1.5 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 {isAlbumFavorite
								? 'border-rose-400/60 bg-rose-950/50 text-rose-200 hover:bg-rose-900/50'
								: 'border-slate-700/80 bg-slate-800/90 text-slate-200 hover:border-slate-600 hover:bg-slate-700 hover:text-white'}"
						>
							<span>{isAlbumFavorite ? '♥ Favorite' : '♡ Favorite'}</span>
						</button>

						{#if companionNovel && (!album.loreLinks || album.loreLinks.length === 0)}
							<!-- eslint-disable svelte/no-navigation-without-resolve -->
							<a
								href={companionNovel.webUrl}
								target="_blank"
								rel="noopener noreferrer"
								class="flex items-center gap-2 rounded-xl border border-blue-500/40 bg-blue-950/40 px-4 py-3 text-sm font-semibold text-blue-200 transition-colors hover:border-blue-400 hover:bg-blue-900/50 hover:text-white"
							>
								<span>Companion Novel: {companionNovel.bookTitle} &rarr;</span>
							</a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						{/if}

						<!-- Share Album Button (Opens Share Dialog directly with zero scrolling!) -->
						<button
							type="button"
							onclick={() => shareManager.openForAlbum(album)}
							class="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/90 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-blue-400 hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
						>
							<svg
								class="h-4 w-4 text-blue-400"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
							>
								<path
									stroke-linecap="round"
									stroke-linejoin="round"
									stroke-width="2"
									d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
								/>
							</svg>
							<span>Share Album</span>
						</button>

						<!-- Deep-Dive Story & Novel Lore Links -->
						{#if localizedLoreLinks.length > 0}
							{#each localizedLoreLinks as loreLink (loreLink.url)}
								<!-- eslint-disable svelte/no-navigation-without-resolve -->
								<a
									href={loreLink.url}
									target={loreLink.url.startsWith('http') ? '_blank' : undefined}
									rel={loreLink.url.startsWith('http') ? 'noopener noreferrer' : undefined}
									class="flex items-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-950/50 px-4 py-3 text-sm font-semibold text-indigo-200 transition-colors hover:border-indigo-400 hover:bg-indigo-900/60 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
									title={loreLink.description || loreLink.label}
								>
									<svg
										class="h-4 w-4 text-indigo-400"
										fill="none"
										viewBox="0 0 24 24"
										stroke="currentColor"
									>
										<path
											stroke-linecap="round"
											stroke-linejoin="round"
											stroke-width="2"
											d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
										/>
									</svg>
									<span>{loreLink.label}</span>
								</a>
								<!-- eslint-enable svelte/no-navigation-without-resolve -->
							{/each}
						{:else if album.loreUrl}
							<!-- eslint-disable svelte/no-navigation-without-resolve -->
							<a
								href={album.loreUrl}
								target="_blank"
								rel="noopener noreferrer"
								class="flex items-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-950/50 px-4 py-3 text-sm font-semibold text-indigo-200 transition-colors hover:border-indigo-400 hover:bg-indigo-900/60 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
							>
								<svg
									class="h-4 w-4 text-indigo-400"
									fill="none"
									viewBox="0 0 24 24"
									stroke="currentColor"
								>
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
									/>
								</svg>
								<span>Story Archive (RaggieSoft.com)</span>
							</a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						{:else if album.artistLoreUrl}
							<!-- eslint-disable svelte/no-navigation-without-resolve -->
							<a
								href={album.artistLoreUrl}
								target="_blank"
								rel="noopener noreferrer"
								class="flex items-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-950/50 px-4 py-3 text-sm font-semibold text-indigo-200 transition-colors hover:border-indigo-400 hover:bg-indigo-900/60 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
							>
								<svg
									class="h-4 w-4 text-indigo-400"
									fill="none"
									viewBox="0 0 24 24"
									stroke="currentColor"
								>
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
									/>
								</svg>
								<span>{album.artist} Lore Archive (RaggieSoft.com)</span>
							</a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						{/if}

						<!-- Link to Artist Page -->
						<a
							href={resolve('/[artist]', { artist: album.artistSlug })}
							class="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
						>
							{album.artist} Profile &rarr;
						</a>

						<!-- Secondary De-Emphasized External DSP Link -->
						<StoreButton
							type="album"
							size="medium"
							compactLabel={true}
							spotifyId={album.spotifyId}
							appleId={album.appleId}
							amazonId={album.amazonId}
							youtubeId={album.youtubeId}
							dspExempt={album.dspExempt}
							storeStandardUrl={album.storeStandardUrl}
							storeAudiophileUrl={album.storeAudiophileUrl}
						/>
					</div>

					<!-- Transparent CC BY-SA 4.0 Free Streaming & Download Microcopy -->
					{#if album.freeArchiveUrl || album.playableTrackCount > 0}
						<!-- eslint-disable-next-line svelte/no-at-html-tags -->
						<div
							class="rounded-2xl border border-slate-800/90 bg-slate-950/70 px-4 py-3 text-xs leading-relaxed text-slate-300 shadow-inner"
						>
							<p>{@html bannerCopy.albumFreeStreamingHtml(album.freeArchiveUrl)}</p>
						</div>
					{/if}
				</div>
			</div>
		</div>
	</section>

	<!-- Live Stage Transcript Section (when present in album.json) -->
	{#if localizedLiveTranscript}
		<section
			class="rounded-2xl border border-rose-500/40 bg-gradient-to-br from-rose-950/30 via-slate-900/90 to-slate-950 p-6 shadow-xl sm:p-8"
		>
			<div class="mb-4 flex flex-wrap items-center justify-between gap-2">
				<span
					class="inline-flex items-center gap-2 rounded-full border border-rose-500/50 bg-rose-950/80 px-3.5 py-1 text-xs font-bold tracking-wider text-rose-300 uppercase"
				>
					🎤 {localizedLiveTranscript.title}
				</span>
				{#if localizedLiveTranscript.venue}
					<span class="font-mono text-xs text-slate-400">{localizedLiveTranscript.venue}</span>
				{/if}
			</div>

			{#if localizedLiveTranscript.paragraphs?.length}
				<div class="space-y-3 text-sm leading-relaxed text-slate-300 italic">
					{#each localizedLiveTranscript.paragraphs as p, idx (idx)}
						<p>{p}</p>
					{/each}
				</div>
			{/if}

			{#if localizedLiveTranscript.quote}
				<blockquote
					class="mt-5 rounded-xl border-l-4 border-amber-500 bg-slate-950/90 p-4 font-mono text-sm font-bold tracking-wide text-amber-300 shadow-inner sm:text-base"
				>
					"{localizedLiveTranscript.quote}"
					{#if localizedLiveTranscript.attribution}
						<footer class="mt-2 text-xs font-normal text-slate-400">
							— {localizedLiveTranscript.attribution}
						</footer>
					{/if}
				</blockquote>
			{/if}
		</section>
	{/if}

	<!-- Studio Archives & Production Lore Section (migrated from raggiesoft-hub) -->
	{#if localizedStudioArchives.length > 0}
		<section class="space-y-4">
			<div class="border-b border-slate-800/80 pb-3">
				<h2 class="text-xl font-bold tracking-tight text-white uppercase sm:text-2xl">
					Studio Archives &amp; Liner Notes
				</h2>
				<p class="text-xs text-slate-400 sm:text-sm">
					Behind-the-scenes production logs, engineering notes, and historical context from the
					Engine Room Records vault
				</p>
			</div>

			<div
				class="grid grid-cols-1 gap-4 {localizedStudioArchives.length === 1
					? 'md:grid-cols-1'
					: localizedStudioArchives.length === 3
						? 'lg:grid-cols-3'
						: 'md:grid-cols-2'}"
			>
				{#each localizedStudioArchives as archive, aIdx (aIdx)}
					<div
						class="flex flex-col justify-between rounded-2xl border p-5 shadow-lg {archive.variant ===
						'warning'
							? 'border-amber-500/30 bg-amber-950/15'
							: archive.variant === 'danger'
								? 'border-rose-500/30 bg-rose-950/15'
								: archive.variant === 'success'
									? 'border-emerald-500/30 bg-emerald-950/15'
									: archive.variant === 'primary'
										? 'border-indigo-500/30 bg-indigo-950/20'
										: 'border-cyan-500/30 bg-slate-900/80'}"
					>
						<div>
							<h3
								class="mb-2 text-sm font-extrabold tracking-wider uppercase {archive.variant ===
								'warning'
									? 'text-amber-300'
									: archive.variant === 'danger'
										? 'text-rose-300'
										: archive.variant === 'success'
											? 'text-emerald-300'
											: archive.variant === 'primary'
												? 'text-indigo-300'
												: 'text-cyan-300'}"
							>
								{archive.title}
							</h3>
							<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
								{archive.content}
							</p>
						</div>

						{#if archive.link}
							<div class="mt-4 pt-2">
								<a
									href={archive.link.url}
									target={archive.link.url.startsWith('http') ? '_blank' : undefined}
									rel={archive.link.url.startsWith('http') ? 'noopener noreferrer' : undefined}
									class="inline-flex items-center gap-1.5 text-xs font-bold text-blue-400 hover:text-blue-300 hover:underline"
								>
									<span>{archive.link.label}</span>
									<span>&rarr;</span>
								</a>
							</div>
						{/if}
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Tracklist & Discography Sequence -->
	<section class="space-y-6">
		{#if albumIsPartial && partialConsumerNotice}
			<!-- Option A Partial-Album Listener Notice (1:1 Lockstep with Swift & Windows) -->
			<div
				class="rounded-2xl border border-sky-500/40 bg-sky-950/30 p-4 shadow-lg sm:p-5"
				role="status"
			>
				<div class="flex flex-wrap items-start justify-between gap-4">
					<div class="flex items-start gap-3.5">
						<span
							class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/35 bg-sky-900/50 text-sky-200"
							aria-hidden="true"
						>
							<!-- Crisp Dual-Reel Studio Tape SVG (works instantly both online and 100% offline) -->
							<svg
								class="h-5 w-5"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="1.9"
								stroke-linecap="round"
								stroke-linejoin="round"
							>
								<rect x="2.5" y="5.5" width="19" height="13" rx="2.5" />
								<circle cx="8" cy="11.5" r="2.1" />
								<circle cx="16" cy="11.5" r="2.1" />
								<path d="M8 13.6h8" />
								<path d="M6.5 18.5l1.3-2.5h8.4l1.3 2.5" />
							</svg>
						</span>
						<div class="space-y-1">
							<h3 class="text-sm font-extrabold text-white sm:text-base">
								{partialBannerTitle}
							</h3>
							<p class="max-w-3xl text-xs leading-relaxed text-slate-300 sm:text-sm">
								{partialConsumerNotice}
							</p>
						</div>
					</div>

					{#if upcomingPlannedTracks.length > 0}
						<button
							type="button"
							aria-expanded={showPlannedUpcomingTracks}
							aria-controls="planned-upcoming-setlist"
							onclick={() => (showPlannedUpcomingTracks = !showPlannedUpcomingTracks)}
							class="shrink-0 rounded-xl border border-sky-400/40 bg-slate-900/80 px-3.5 py-2 text-xs font-bold text-sky-200 transition-colors hover:border-sky-300 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
						>
							{showPlannedUpcomingTracks
								? 'Hide Planned Full Setlist'
								: `View Planned Upcoming Songs (${upcomingPlannedTracks.length})`}
						</button>
					{/if}
				</div>
			</div>
		{:else if album.status === 'coming-soon'}
			<div
				class="rounded-2xl border border-amber-500/40 bg-amber-950/30 p-4 shadow-lg sm:p-5"
				role="status"
			>
				<div class="flex items-start gap-3.5">
					<span
						class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-900/50 text-amber-200"
						aria-hidden="true"
					>
						<svg
							class="h-5 w-5"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="1.9"
							stroke-linecap="round"
							stroke-linejoin="round"
						>
							<rect x="2.5" y="5.5" width="19" height="13" rx="2.5" />
							<circle cx="8" cy="11.5" r="2.1" />
							<circle cx="16" cy="11.5" r="2.1" />
							<path d="M8 13.6h8" />
							<path d="M6.5 18.5l1.3-2.5h8.4l1.3 2.5" />
						</svg>
					</span>
					<div class="space-y-1">
						<h3 class="text-sm font-extrabold text-white sm:text-base">
							Upcoming Album Preview • {album.totalTracksCount} Planned Songs In Studio Production
						</h3>
						<p class="max-w-3xl text-xs leading-relaxed text-slate-300 sm:text-sm">
							Audio masters for {album.title} are currently in studio production. You can explore the planned
							story lore and upcoming setlist notes below while recordings are completed.
						</p>
					</div>
				</div>
			</div>
		{/if}

		<div
			class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4"
		>
			<div>
				<h2 class="text-2xl font-bold tracking-tight text-white">
					{album.status === 'coming-soon'
						? 'Planned Album Setlist & Story Notes'
						: 'Tracklist, Lyrics & Canonical Lore'}
				</h2>
				<p class="text-xs text-slate-400 sm:text-sm">
					{#if discs.length > 1}
						<strong class="text-cyan-300">{musicI18n.t(`${discs.length}-Disc CD Set 💿`)}</strong> •
					{/if}
					<span>{getSongCountSummaryText(album)}</span>{#if albumTotalSeconds > 0}
						<span>{' '}({albumTotalDurationFormatted})</span>{/if}
					• <span>128 kbps MP3 &amp; Lyrics: CC BY-SA 4.0</span>
				</p>
			</div>

			{#if album.freeArchiveUrl}
				<!-- eslint-disable svelte/no-navigation-without-resolve -->
				<a
					href={album.freeArchiveUrl}
					download
					target="_blank"
					rel="noopener noreferrer"
					class="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3.5 py-2 text-xs font-bold text-emerald-300 transition-colors hover:border-emerald-400 hover:bg-emerald-900/60 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
					title="Download Full Album 128kbps MP3 Archive (.zip) under CC BY-SA 4.0"
				>
					<span>⬇ Download Album 128kbps MP3 (.zip)</span>
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{/if}
		</div>

		{#if deepLinkedTrack}
			<div
				class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-500/50 bg-blue-950/30 p-4 shadow-lg"
			>
				<div class="flex items-center gap-3">
					<span
						class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600/30 text-blue-300"
					>
						🎵
					</span>
					<div>
						<div class="text-[11px] font-bold tracking-wider text-blue-300 uppercase">
							Featured Track Deep-Link • Disc {deepLinkedTrack.disc || 1}, Track {deepLinkedTrack.track}
						</div>
						<div class="flex flex-wrap items-center gap-1.5 text-sm font-bold text-white sm:text-base">
							<span>
								{musicI18n.trackTitle(deepLinkedTrack)}{deepLinkedTrack.version
									? ` (${musicI18n.trackVersion(deepLinkedTrack.version, deepLinkedTrack)})`
									: ''}
							</span>
							{#if deepLinkedTrack.featuredArtist}
								{#if deepLinkedTrack.featuredArtistSlug}
									<a
										href={resolve('/[artist]', {
											artist: deepLinkedTrack.featuredArtistSlug
										})}
										class="rounded border border-indigo-500/45 bg-indigo-950/65 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-indigo-200 transition-colors hover:border-indigo-400 hover:bg-indigo-600 hover:text-white"
										title="Visiting Artist: {deepLinkedTrack.featuredArtist}"
									>
										feat. {deepLinkedTrack.featuredArtist}
									</a>
								{:else}
									<span
										class="rounded border border-indigo-500/45 bg-indigo-950/65 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-indigo-200"
										title="Visiting Artist: {deepLinkedTrack.featuredArtist}"
									>
										feat. {deepLinkedTrack.featuredArtist}
									</span>
								{/if}
							{/if}
						</div>
						<div class="mt-0.5 text-[11px] text-slate-300">
							Autoplay on Deep-Links:
							<strong class={dspManager.autoplayDeepLinks ? 'text-emerald-300' : 'text-amber-300'}>
								{dspManager.autoplayDeepLinks ? 'On' : 'Off (Default)'}
							</strong>
							•
							<a
								href={resolve('/settings')}
								class="font-semibold text-blue-300 underline decoration-blue-400/60 hover:text-white"
							>
								Configure in Settings
							</a>
						</div>
					</div>
				</div>
				{#if deepLinkedTrack.isPlayable}
					<div class="flex flex-wrap items-center gap-2">
						<button
							type="button"
							onclick={() => playTrack(deepLinkedTrack)}
							class="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/30 transition-all hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 sm:text-sm"
						>
							{#if isCurrentTrack(deepLinkedTrack) && player.isPlaying}
								<span>❚❚ Pause Track</span>
							{:else}
								<span>▶ Play "{deepLinkedTrack.title}"</span>
							{/if}
						</button>
						{#if deepLinkedTrack.audioUrl}
							<!-- eslint-disable svelte/no-navigation-without-resolve -->
							<a
								href={deepLinkedTrack.audioUrl}
								download="{deepLinkedTrack.fileName || deepLinkedTrack.id}.mp3"
								target="_blank"
								rel="noopener noreferrer"
								class="flex items-center gap-1.5 rounded-xl border border-emerald-500/50 bg-emerald-950/60 px-3.5 py-2 text-xs font-bold text-emerald-200 transition-colors hover:border-emerald-400 hover:bg-emerald-900/70 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 sm:text-sm"
								title="Download 128kbps MP3 ({deepLinkedTrack.title}) under CC BY-SA 4.0"
							>
								<span>⬇ 128kbps MP3</span>
							</a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						{/if}
					</div>
				{/if}
			</div>
		{/if}

		<div class="space-y-8">
			{#each discs as disc (disc.discNum)}
				<div
					class="rounded-2xl border border-slate-800/80 bg-slate-900/60 shadow-xl"
				>
					{#if discs.length > 1}
						<div
							class="flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-slate-800 bg-gradient-to-r from-slate-800/80 via-slate-900/90 to-slate-800/60 px-5 py-3.5"
						>
							<div class="flex flex-wrap items-center gap-2.5">
								<span
									class="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/70 px-2.5 py-1 font-mono text-xs font-extrabold tracking-wider text-cyan-200 uppercase"
								>
									Disc {disc.discNum} of {discs.length}
								</span>
								{#if disc.discName}
									<span class="text-sm font-bold tracking-wide text-white sm:text-base">
										{musicI18n.discName(disc.discName)}
									</span>
								{/if}
							</div>
							<div class="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-300">
								<span>{disc.tracks.length} Songs</span>
								{#if disc.totalSeconds > 0}
									<span>&bull; {disc.totalDurationFormatted}</span>
								{/if}
							</div>
						</div>
					{/if}

					<div class="divide-y divide-slate-800/60">
						{#each disc.tracks as track, discTrackIdx (track.id)}
							{@const displayTrackNum = albumIsPartial ? discTrackIdx + 1 : track.track}
							{@const relatedSongs = getRelatedSongs(track, album)}
							{@const comparisonData =
								relatedSongs.length > 0
									? buildSongFamilyComparisonQueue(track, album)
									: { queue: [], startIndex: 0 }}
							{@const hasRowCinema =
								(Array.isArray(track.stageMedia) && track.stageMedia.length > 0) ||
								Boolean(track.domeProjectionScene)}
							{@const trackVerKey = track.id || track.fileName || `${track.disc || 1}-${track.track || 1}`}
							{@const distinctRowVersion = albumTrackVersionCtx.albumVersionById[trackVerKey] || ''}
							{@const showDistinctVersionPill = Boolean(distinctRowVersion)}
							{@const archivalRowSubtitle = getArchivalMilestoneSubtitle(track.legacyTier)}
							{@const isMenuOpen = openTrackMenuId === track.id}
							<div
								id="track-{track.fileName || track.id}"
								class="group relative flex flex-col transition-colors {isCurrentTrack(track)
									? 'bg-blue-950/25'
									: deepLinkedTrackId === track.id
										? 'bg-indigo-950/25 ring-1 ring-blue-500/40'
										: 'hover:bg-slate-800/45'}"
							>
								<div class="flex items-center justify-between gap-3 px-3.5 py-2.5 sm:px-5 sm:py-3">
									<!-- Primary Tap-to-Play Track Row Surface (Apple Music / Spotify Single-Tap Row) -->
									<div class="flex min-w-0 flex-1 items-center gap-3">
										{#if track.isPlayable}
											<button
												type="button"
												onclick={() => playTrack(track)}
												aria-label="Play {track.title}"
												class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition {isCurrentTrack(
													track
												)
													? 'bg-blue-600 font-bold text-white shadow-sm'
													: 'font-mono text-xs text-slate-400 group-hover:bg-blue-600 group-hover:text-white'}"
											>
												{#if isCurrentTrack(track) && player.isPlaying}
													<span class="text-xs">&#10074;&#10074;</span>
												{:else if isCurrentTrack(track)}
													<span class="translate-x-0.5 text-xs">&#9654;</span>
												{:else}
													<span class="group-hover:hidden">{displayTrackNum}</span>
													<span class="hidden translate-x-0.5 text-xs group-hover:inline"
														>&#9654;</span
													>
												{/if}
											</button>
										{:else}
											<div
												class="flex h-9 w-9 shrink-0 items-center justify-center font-mono text-xs text-slate-500"
											>
												{displayTrackNum}
											</div>
										{/if}

										<div class="min-w-0 flex-1">
											<div class="flex flex-wrap items-center gap-1.5">
												{#if track.isPlayable}
													<button
														type="button"
														onclick={() => playTrack(track)}
														class="truncate text-left text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {isCurrentTrack(
															track
														)
															? 'font-extrabold text-blue-400'
															: 'text-white group-hover:text-blue-300'}"
													>
														{musicI18n.trackTitle(track)}
													</button>
												{:else}
													<h3 class="truncate text-sm font-semibold text-slate-300">
														{musicI18n.trackTitle(track)}
													</h3>
												{/if}

												<!-- Visiting Artist Pill (`feat. Crimson Node`) -->
												{#if track.featuredArtist}
													{#if track.featuredArtistSlug}
														<a
															href={resolve('/[artist]', {
																artist: track.featuredArtistSlug
															})}
															class="rounded-full border border-indigo-500/45 bg-indigo-950/70 px-2 py-0.5 text-[10px] font-bold text-indigo-200 transition hover:border-indigo-400 hover:bg-indigo-600 hover:text-white"
															title="Visiting Artist: {track.featuredArtist}"
														>
															feat. {track.featuredArtist}
														</a>
													{:else}
														<span
															class="rounded-full border border-indigo-500/45 bg-indigo-950/70 px-2 py-0.5 text-[10px] font-bold text-indigo-200"
														>
															feat. {track.featuredArtist}
														</span>
													{/if}
												{/if}

												<!-- Venue / Take / Edition Pill (`First Draft Take 1`, `Corporate Demo`, etc.) -->
												{#if showDistinctVersionPill}
													<span
														class="rounded-full border border-cyan-500/40 bg-cyan-950/65 px-2 py-0.5 text-[10px] font-semibold text-cyan-200"
													>
														{musicI18n.trackVersion(distinctRowVersion, track)}
													</span>
												{/if}

												<!-- Story Cinema Pill -->
												{#if hasRowCinema && track.isPlayable}
													<button
														type="button"
														onclick={() => singAlongTrack(track)}
														class="rounded-full border border-rose-500/45 bg-rose-950/70 px-2 py-0.5 text-[10px] font-bold text-rose-200 transition hover:bg-rose-600 hover:text-white"
														title="Watch Story Cinema for {track.title}"
													>
														Story Cinema
													</button>
												{/if}

												{#if !track.isPlayable}
													<span
														class="rounded-full border border-amber-800/60 bg-amber-950/80 px-2 py-0.5 text-[10px] font-medium text-amber-300 uppercase"
													>
														In Studio
													</span>
												{/if}
											</div>

											{#if archivalRowSubtitle}
												<p class="mt-0.5 truncate text-xs text-slate-400">
													{archivalRowSubtitle}
												</p>
											{/if}
										</div>
									</div>

									<!-- Right Side: Clean Duration + Single `•••` Action Menu -->
									<div class="flex shrink-0 items-center gap-1.5 sm:gap-2">
										<span class="font-mono text-xs text-slate-400">{track.duration}</span>

										<div class="relative" data-track-menu-root>
											<button
												type="button"
												onclick={() =>
													(openTrackMenuId = openTrackMenuId === track.id ? null : track.id)}
												aria-expanded={isMenuOpen}
												aria-controls="track-menu-{track.id}"
												aria-label="More options for {track.title}"
												class="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
											>
												<svg
													class="h-5 w-5 fill-current"
													viewBox="0 0 24 24"
													aria-hidden="true"
												>
													<circle cx="5" cy="12" r="1.9" />
													<circle cx="12" cy="12" r="1.9" />
													<circle cx="19" cy="12" r="1.9" />
												</svg>
											</button>

											<!--
												SSR-Rendered Dropdown Panel (`hidden` when closed so `validate-seo.js`
												crawls 100% of `/[artist]/[album]/[track]` & multi-show links with zero
												orphan pages, while keeping the track row 100% clean visually!).
											-->
											<div
												id="track-menu-{track.id}"
												class="{isMenuOpen
													? 'block'
													: 'hidden'} absolute top-full right-0 z-30 mt-1 w-64 rounded-2xl border border-slate-700 bg-slate-900 p-1.5 text-xs font-semibold text-slate-100 shadow-2xl"
											>
												{#if track.isPlayable}
													<button
														type="button"
														onclick={() => {
															openTrackMenuId = null;
															playTrack(track);
														}}
														class="flex min-h-9 w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-slate-800"
													>
														<span>{isCurrentTrack(track) && player.isPlaying ? 'Pause Song' : 'Play Song'}</span>
														<span>&#9654;</span>
													</button>

													<button
														type="button"
														onclick={() => {
															openTrackMenuId = null;
															singAlongTrack(track);
														}}
														class="flex min-h-9 w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-slate-800"
													>
														<span>
															{hasRowCinema
																? 'Open in Story Cinema'
																: track.vttUrl
																	? 'Open Sing-Along Lyrics'
																	: 'Open in Now Playing'}
														</span>
													</button>

													<button
														type="button"
														onclick={() => {
															openTrackMenuId = null;
															const queue = formatAlbumQueue(album);
															const formatted = queue.find((t) => t.id === track.id);
															if (formatted) player.playNextInQueue(formatted);
														}}
														class="flex min-h-9 w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-slate-800"
													>
														<span>Play Next</span>
													</button>

													{#if track.audioUrl}
														<button
															type="button"
															onclick={() => {
																openTrackMenuId = null;
																playlistManager.openAddModal({
																	artistSlug: album.artistSlug,
																	albumSlug: album.slug,
																	trackId: track.id,
																	title: track.title,
																	artist: album.artist,
																	album: album.title,
																	artwork: album.artwork
																});
															}}
															class="flex min-h-9 w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-slate-800"
														>
															<span>Add to Playlist…</span>
														</button>
													{/if}

													<button
														type="button"
														onclick={() => {
															openTrackMenuId = null;
															listenerVault.toggleFavoriteTrack(track.id);
														}}
														class="flex min-h-9 w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-slate-800"
													>
														<span>
															{listenerVault.isTrackFavorite(track.id)
																? 'Remove from Favorites'
																: 'Save to Favorites'}
														</span>
													</button>
												{/if}

												{#if track.loreNote || track.lyrics || relatedSongs.length > 0}
													<button
														type="button"
														onclick={() => {
															openTrackMenuId = null;
															toggleTrackDetails(track.id);
														}}
														class="flex min-h-9 w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-slate-800"
													>
														<span>
															{expandedTrackId === track.id
																? 'Hide Story & Versions'
																: relatedSongs.length > 0
																	? `Story & Alternate Versions (${relatedSongs.length + 1})`
																	: 'Song Story & Lyrics'}
														</span>
													</button>
												{/if}

												<a
													href={resolve('/[artist]/[album]/[track]', {
														artist: album.artistSlug,
														album: album.slug,
														track: track.slug
													})}
													onclick={() => (openTrackMenuId = null)}
													class="flex min-h-9 w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-slate-800"
												>
													<span>Song Details &amp; Credits</span>
													<span>&rarr;</span>
												</a>

												{#if Array.isArray(track.stageShows) && track.stageShows.length > 1}
													{#each track.stageShows as showOpt (showOpt.id)}
														<a
															href={resolve('/[artist]/[album]/[track]/[show]', {
																artist: album.artistSlug,
																album: album.slug,
																track: track.slug,
																show: showOpt.id
															})}
															onclick={() => (openTrackMenuId = null)}
															class="flex min-h-9 w-full items-center justify-between rounded-xl px-3 py-2 text-left text-indigo-200 hover:bg-slate-800"
														>
															<span>Edition: {showOpt.shortLabel || showOpt.label}</span>
															<span>&rarr;</span>
														</a>
													{/each}
												{/if}

												<button
													type="button"
													onclick={() => {
														openTrackMenuId = null;
														shareManager.openForTrack(track, album, {
															preferStage: hasRowCinema
														});
													}}
													class="flex min-h-9 w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-slate-800"
												>
													<span>Share Song…</span>
												</button>

												{#if track.isPlayable && track.audioUrl}
													<!-- eslint-disable svelte/no-navigation-without-resolve -->
													<a
														href={track.audioUrl}
														download="{track.fileName || track.id}.mp3"
														target="_blank"
														rel="noopener noreferrer"
														onclick={() => (openTrackMenuId = null)}
														class="flex min-h-9 w-full items-center justify-between rounded-xl px-3 py-2 text-left text-emerald-300 hover:bg-slate-800"
													>
														<span>Download MP3</span>
													</a>
													<!-- eslint-enable svelte/no-navigation-without-resolve -->
												{/if}
											</div>
										</div>
									</div>
								</div>

								<!-- Expandable Lore, Related Versions & Lyrics Accordion -->
								{#if expandedTrackId === track.id}
									<div class="space-y-4 border-t border-slate-800/60 bg-slate-950/70 p-5 sm:px-8">
										{#if track.loreNote}
											<div class="rounded-xl border border-indigo-900/40 bg-indigo-950/20 p-4">
												<div
													class="mb-1.5 flex items-center gap-1.5 text-xs font-bold tracking-wider text-indigo-400 uppercase"
												>
													<svg
														class="h-4 w-4"
														fill="none"
														viewBox="0 0 24 24"
														stroke="currentColor"
													>
														<path
															stroke-linecap="round"
															stroke-linejoin="round"
															stroke-width="2"
															d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
														/>
													</svg>
													In-Universe Lore Note
												</div>
												<!-- eslint-disable svelte/no-at-html-tags -->
												<div class="er-lore-prose text-sm">
													{@html musicI18n.trackLoreHtml(track)}
												</div>
												<!-- eslint-enable svelte/no-at-html-tags -->
											</div>
										{/if}

										<!-- Related Recordings & Alternate Versions Panel -->
										{#if relatedSongs.length > 0}
											<div class="rounded-xl border border-purple-500/40 bg-purple-950/20 p-4">
												<div class="mb-3 flex flex-wrap items-center justify-between gap-3">
													<div>
														<div
															class="flex items-center gap-1.5 text-xs font-bold tracking-wider text-purple-300 uppercase"
														>
															<span>🔀</span>
															<span>
																Related Recordings &amp; Alternate Versions ({relatedSongs.length})
															</span>
														</div>
														<p class="mt-0.5 text-xs text-slate-300">
															Explore studio originals, early demos, alternate mixes, and live
															concert recordings of this song across the catalog.
														</p>
													</div>

													{#if comparisonData.queue.length > 1}
														<button
															type="button"
															onclick={() => compareAllPlayableVersions(track)}
															class="inline-flex items-center gap-1.5 rounded-xl bg-purple-600 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-purple-600/30 transition-all hover:bg-purple-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
															title="Queue all {comparisonData.queue
																.length} distinct playable versions in chronological order"
														>
															<span
																>▶ Compare All {comparisonData.queue.length} Playable Versions</span
															>
														</button>
													{/if}
												</div>

												<div class="grid grid-cols-1 gap-3 md:grid-cols-2">
													{#each relatedSongs as rel (rel.key)}
														<div
															class="flex items-center justify-between gap-3 rounded-xl border p-3 transition-all {isExactRelatedTrack(
																rel
															)
																? 'border-blue-500/60 bg-blue-950/30'
																: isSharedMasterPlaying(rel)
																	? 'border-emerald-500/40 bg-emerald-950/15'
																	: 'border-slate-800/90 bg-slate-900/75 hover:border-purple-500/40'}"
														>
															<div class="flex min-w-0 items-center gap-3">
																<!-- Album Cover Thumbnail -->
																<img
																	src={rel.album.artwork}
																	alt="{rel.album.title} cover art"
																	width="48"
																	height="48"
																	loading="lazy"
																	decoding="async"
																	class="h-12 w-12 shrink-0 rounded-lg border border-slate-700/80 object-cover shadow-sm"
																/>

																<div class="min-w-0">
																	<div class="flex flex-wrap items-center gap-1.5">
																		<span
																			class="rounded border border-purple-500/40 bg-purple-950/80 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-purple-200 uppercase"
																		>
																			{rel.releaseYear} • {musicI18n.trackVersion(
																				rel.versionLabel,
																				rel.track
																			)}
																		</span>
																		{#if rel.sharedMasterLabel}
																			<span
																				class="rounded border border-emerald-600/50 bg-emerald-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300"
																			>
																				🔗 {musicI18n.c(rel.sharedMasterLabel)}
																			</span>
																		{/if}
																		{#if !rel.track.isPlayable}
																			<span
																				class="rounded border border-amber-800/60 bg-amber-950/80 px-1.5 py-0.5 text-[10px] font-medium text-amber-300 uppercase"
																			>
																				In Studio
																			</span>
																		{/if}
																	</div>

																	<div
																		class="mt-1 truncate text-xs font-bold text-white sm:text-sm"
																	>
																		{musicI18n.trackTitle(rel.track)}
																	</div>

																	<div class="truncate text-[11px] text-slate-300">
																		{#if rel.album.artistSlug !== album.artistSlug}
																			<span class="font-semibold text-blue-300"
																				>{rel.album.artist}</span
																			>
																			•
																		{/if}
																		<span>{rel.album.title}</span>
																		<span class="text-slate-400">
																			(Disc {rel.track.disc || 1}, Track {rel.track.track})
																		</span>
																	</div>
																</div>
															</div>

															<div
																class="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center"
															>
																{#if rel.track.isPlayable}
																	<button
																		type="button"
																		onclick={() => playRelatedVersion(rel)}
																		class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {isExactRelatedTrack(
																			rel
																		)
																			? 'bg-blue-600 text-white'
																			: isSharedMasterPlaying(rel)
																				? 'border border-emerald-500/50 bg-emerald-950/70 text-emerald-200 hover:bg-emerald-800 hover:text-white'
																				: 'border border-blue-500/50 bg-blue-950/60 text-blue-200 hover:bg-blue-600 hover:text-white'}"
																		aria-label="Play {rel.track.title} from {rel.album.title}"
																		title={isSharedMasterPlaying(rel)
																			? 'This album shares the same audio recording that is currently playing'
																			: `Play ${rel.track.title} from ${rel.album.title}`}
																	>
																		{#if isExactRelatedTrack(rel) && player.isPlaying}
																			<span>❚❚ Playing</span>
																		{:else if isSharedMasterPlaying(rel) && player.isPlaying}
																			<span>🔗 Same Audio Playing</span>
																		{:else}
																			<span>▶ Play</span>
																		{/if}
																	</button>
																{/if}

																<a
																	href={resolve('/[artist]/[album]/[track]', {
																		artist: rel.album.artistSlug,
																		album: rel.album.slug,
																		track: rel.track.slug
																	})}
																	class="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
																	title="Open {rel.track.title} on {rel.album.title}"
																>
																	<span>Song &rarr;</span>
																</a>
															</div>
														</div>
													{/each}
												</div>
											</div>
										{/if}

										{#if track.lyrics}
											<div class="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
												<div class="mb-2 flex flex-wrap items-center justify-between gap-2">
													<span class="text-xs font-bold tracking-wider text-slate-400 uppercase">
														Official Lyrics
													</span>
													{#if musicI18n.trackSungLanguageNotice(track)}
														<span
															class="rounded-full border border-blue-500/40 bg-blue-950/60 px-2.5 py-0.5 text-[10px] font-semibold text-blue-200"
														>
															{musicI18n.trackSungLanguageNotice(track)}
														</span>
													{/if}
												</div>
												<!-- eslint-disable svelte/no-at-html-tags -->
												<div
													class="er-lyrics-prose max-h-80 overflow-y-auto pr-2 font-sans text-sm"
												>
													{@html musicI18n.trackLyricsHtml(track)}
												</div>
												<!-- eslint-enable svelte/no-at-html-tags -->
											</div>
										{/if}
									</div>
								{/if}
							</div>
						{/each}
					</div>
				</div>
			{/each}
		</div>

		{#if upcomingPlannedTracks.length > 0}
			<!--
				SSR-Rendered Planned Upcoming Recordings Panel:
				Collapsed (`hidden`) by default on partially completed albums so the primary
				interactive player displays strictly finished, playable songs (`1, 2, 3...`),
				while keeping all prerendered `/[artist]/[album]/[track]` story/lyric links
				discoverable in the static link graph (`0` orphan pages in `validate-seo.js`).
			-->
			<div
				id="planned-upcoming-setlist"
				class="{album.status === 'coming-soon' || showPlannedUpcomingTracks
					? 'block'
					: 'hidden'} rounded-2xl border border-slate-800/80 bg-slate-950/65 p-4 sm:p-5"
			>
				<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
					<div>
						<h3 class="text-sm font-bold text-slate-200 sm:text-base">
							Full Album Story &amp; Planned Upcoming Recordings ({upcomingPlannedTracks.length})
						</h3>
						<p class="text-xs text-slate-400">
							These planned chapters are currently finishing studio production and will unlock for
							streaming automatically as each recording is completed.
						</p>
					</div>
				</div>

				<div class="divide-y divide-slate-800/60">
					{#each upcomingPlannedTracks as plannedTrack (plannedTrack.id)}
						<div class="flex items-center justify-between gap-3 py-2 text-xs text-slate-400">
							<a
								href={resolve('/[artist]/[album]/[track]', {
									artist: album.artistSlug,
									album: album.slug,
									track: plannedTrack.slug
								})}
								class="truncate font-medium text-slate-300 transition-colors hover:text-blue-400 hover:underline"
							>
								{#if discs.length > 1 || (plannedTrack.disc || 1) > 1}
									Disc {plannedTrack.disc || 1}, Track {plannedTrack.track}:
								{:else}
									Planned Track {plannedTrack.track}:
								{/if}
								{musicI18n.trackTitle(plannedTrack)}
							</a>
							<span
								class="shrink-0 rounded-full border border-slate-700/80 bg-slate-900 px-2.5 py-0.5 text-[10px] font-semibold text-slate-400"
							>
								Upcoming Studio Recording
							</span>
						</div>
					{/each}
				</div>
			</div>
		{/if}
	</section>

	<!-- Apple Music-Style "Other Versions" Shelf (Works for ANY Artist's Deluxe Editions, Variants & Box Sets) -->
	{#if otherVersions.length > 0}
		<section
			id="other-versions"
			class="space-y-4 border-t border-slate-800/80 pt-8"
			aria-labelledby="other-versions-heading"
		>
			<div class="flex flex-wrap items-end justify-between gap-3">
				<div>
					<h2
						id="other-versions-heading"
						class="text-xl font-bold tracking-tight text-white sm:text-2xl"
					>
						{album.albumType === 'box-set'
							? 'Other Versions & Standalone Releases'
							: 'Other Versions'}
					</h2>
					<p class="mt-0.5 text-xs text-slate-400 sm:text-sm">
						{#if album.albumType === 'box-set'}
							Standalone original albums, deluxe editions, and live recordings collected inside {album.title}
						{:else}
							Switch between standard, deluxe, and archival box set editions of {album.title}
						{/if}
					</p>
				</div>
			</div>

			<div
				class="grid grid-cols-1 gap-4 {otherVersions.length === 1
					? 'md:grid-cols-1 lg:max-w-2xl'
					: otherVersions.length === 2
						? 'md:grid-cols-2'
						: 'md:grid-cols-2 lg:grid-cols-3'}"
			>
				{#each otherVersions as ver (ver.album.id)}
					<div
						class="group flex flex-col justify-between rounded-2xl border p-4 shadow-lg transition-all {ver.relationship ===
						'edition'
							? 'border-amber-500/45 bg-gradient-to-br from-amber-950/25 via-slate-900/90 to-slate-950 hover:border-amber-400'
							: 'border-slate-800 bg-slate-900/75 hover:border-blue-500/60 hover:bg-slate-900'}"
					>
						<a
							href={resolve('/[artist]/[album]', {
								artist: ver.album.artistSlug,
								album: ver.album.slug
							})}
							class="flex items-start gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
						>
							<div
								class="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-700/80 shadow-md sm:h-24 sm:w-24"
							>
								<img
									src={ver.album.artwork}
									alt="Cover artwork for {ver.album.title}"
									width="160"
									height="160"
									loading="lazy"
									decoding="async"
									class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
								/>
							</div>

							<div class="min-w-0 flex-1">
								<div class="mb-1.5 flex flex-wrap items-center gap-1.5">
									<span
										class="rounded-md border px-2 py-0.5 text-[10px] font-extrabold tracking-wider uppercase {ver.relationship ===
										'edition'
											? 'border-amber-400/50 bg-amber-950/80 text-amber-200'
											: ver.relationship === 'box-set'
												? 'border-purple-500/50 bg-purple-950/80 text-purple-200'
												: 'border-cyan-500/45 bg-cyan-950/75 text-cyan-200'}"
									>
										{ver.editionBadge}
									</span>
									<span class="font-mono text-[11px] font-semibold text-slate-400">
										{ver.album.year} &bull; {ver.discCount > 1
											? `${ver.discCount} Discs • `
											: ''}{ver.trackCount} Songs
									</span>
								</div>

								<h3 class="text-sm font-bold text-white group-hover:text-blue-400 sm:text-base">
									{ver.album.title}
								</h3>

								{#if ver.comparisonNote}
									<p class="mt-1 text-xs leading-snug text-slate-300">
										{ver.comparisonNote}
									</p>
								{/if}
							</div>
						</a>

						<div
							class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3"
						>
							{#if ver.album.playableTrackCount > 0}
								<button
									type="button"
									onclick={() => playOtherAlbumEdition(ver.album)}
									class="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
									aria-label="Play {ver.album.title}"
								>
									<span>▶ Play Edition</span>
								</button>
							{:else}
								<span></span>
							{/if}

							<a
								href={resolve('/[artist]/[album]', {
									artist: ver.album.artistSlug,
									album: ver.album.slug
								})}
								class="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:border-blue-400 hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							>
								<span>Open Edition</span>
								<span aria-hidden="true">&rarr;</span>
							</a>
						</div>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Previous & Next Release in Artist Chronology -->
	{#if adjacentReleases.previous || adjacentReleases.next}
		<section class="space-y-4 border-t border-slate-800/80 pt-8">
			<h2 class="text-xl font-bold tracking-tight text-white">
				{album.artist} Chronology
			</h2>
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
				{#if adjacentReleases.previous}
					<a
						href={resolve('/[artist]/[album]', {
							artist: adjacentReleases.previous.artistSlug,
							album: adjacentReleases.previous.slug
						})}
						class="group flex items-center gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 transition-all hover:border-blue-500/60 hover:bg-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
					>
						<img
							src={adjacentReleases.previous.artwork}
							alt="Cover artwork for {adjacentReleases.previous.title}"
							width="64"
							height="64"
							loading="lazy"
							decoding="async"
							class="h-16 w-16 shrink-0 rounded-xl border border-slate-700 object-cover"
						/>
						<div class="min-w-0">
							<div class="text-xs font-bold tracking-wider text-slate-400 uppercase">
								&larr; Earlier Release ({adjacentReleases.previous.year})
							</div>
							<h3
								class="truncate text-sm font-bold text-white group-hover:text-blue-400 sm:text-base"
							>
								{adjacentReleases.previous.title}
							</h3>
							<p class="truncate text-xs text-slate-400">
								{getSongCountSummaryText(adjacentReleases.previous)} &bull;
								{musicI18n.albumGenre(adjacentReleases.previous.genre)}
							</p>
						</div>
					</a>
				{:else}
					<div class="hidden sm:block"></div>
				{/if}

				{#if adjacentReleases.next}
					<a
						href={resolve('/[artist]/[album]', {
							artist: adjacentReleases.next.artistSlug,
							album: adjacentReleases.next.slug
						})}
						class="group flex items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-right transition-all hover:border-blue-500/60 hover:bg-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
					>
						<div class="min-w-0 flex-1">
							<div class="text-xs font-bold tracking-wider text-slate-400 uppercase">
								Next Release ({adjacentReleases.next.year}) &rarr;
							</div>
							<h3
								class="truncate text-sm font-bold text-white group-hover:text-blue-400 sm:text-base"
							>
								{adjacentReleases.next.title}
							</h3>
							<p class="truncate text-xs text-slate-400">
								{getSongCountSummaryText(adjacentReleases.next)} &bull;
								{musicI18n.albumGenre(adjacentReleases.next.genre)}
							</p>
						</div>
						<img
							src={adjacentReleases.next.artwork}
							alt="Cover artwork for {adjacentReleases.next.title}"
							width="64"
							height="64"
							loading="lazy"
							decoding="async"
							class="h-16 w-16 shrink-0 rounded-xl border border-slate-700 object-cover"
						/>
					</a>
				{/if}
			</div>
		</section>
	{/if}

	<!-- Connected Story Playlists -->
	{#if connectedPlaylists.length > 0}
		<section class="space-y-4 border-t border-slate-800/80 pt-8">
			<div class="flex items-center justify-between gap-4">
				<div>
					<h2 class="text-xl font-bold tracking-tight text-white">
						Featured in Curated Story Playlists
					</h2>
					<p class="mt-0.5 text-xs text-slate-400 sm:text-sm">
						Songs from {album.title} appear in these multi-era Engine Room Records playlists
					</p>
				</div>
				<a
					href={resolve('/playlists')}
					class="text-xs font-semibold text-blue-400 hover:text-blue-300"
				>
					All Playlists &rarr;
				</a>
			</div>
			<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
				{#each connectedPlaylists.map((p) => musicI18n.playlist(p)) as pl (pl.slug)}
					<div
						class="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-5 transition-all hover:border-indigo-500/60 hover:bg-slate-900"
					>
						<a
							href={resolve('/playlists/[slug]', { slug: pl.slug })}
							class="group focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
						>
							<div class="text-xs font-bold tracking-wider text-indigo-300 uppercase">
								{pl.subtitle}
							</div>
							<h3
								class="mt-1 text-base font-bold text-white group-hover:text-indigo-300 sm:text-lg"
							>
								{pl.title}
							</h3>
							<p class="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-400 sm:text-sm">
								{pl.description}
							</p>
						</a>
						<div class="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3">
							<a
								href={resolve('/playlists/[slug]', { slug: pl.slug })}
								class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:border-indigo-400 hover:text-white"
							>
								Open Playlist &rarr;
							</a>
							{#if pl.isStoryCinemaMovie}
								<button
									type="button"
									onclick={() =>
										shareManager.copyPlaylistStageUrl(pl.slug, `alb-pl-movie:${pl.slug}`)}
									class="rounded-lg border px-3 py-1.5 text-xs font-bold transition {shareManager.quickCopiedKey ===
									`alb-pl-movie:${pl.slug}`
										? 'border-emerald-500 bg-emerald-600 text-white'
										: 'border-rose-500/50 bg-rose-950/50 text-rose-200 hover:border-rose-400 hover:bg-rose-600 hover:text-white'}"
								>
									{shareManager.quickCopiedKey === `alb-pl-movie:${pl.slug}`
										? '✓ Movie Link Copied!'
										: 'Copy Story Cinema Movie Link'}
								</button>
							{:else}
								<button
									type="button"
									onclick={() =>
										shareManager.copyUrl(
											`https://music.raggiesoft.com/playlists/${pl.slug}`,
											`alb-pl-url:${pl.slug}`,
											'Playlist link copied!'
										)}
									class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-bold text-slate-300 transition hover:border-blue-400 hover:text-white"
								>
									{shareManager.quickCopiedKey === `alb-pl-url:${pl.slug}`
										? '✓ Link Copied!'
										: 'Copy Playlist Link'}
								</button>
							{/if}
						</div>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Related Artist Releases Shelf -->
	{#if relatedAlbums.length > 0}
		<section class="space-y-4 border-t border-slate-800/80 pt-8">
			<div class="flex items-center justify-between">
				<h2 class="text-xl font-bold tracking-tight text-white">
					More by {album.artist}
				</h2>
				<a
					href={resolve('/[artist]', { artist: album.artistSlug })}
					class="text-xs font-semibold text-blue-400 hover:text-blue-300"
				>
					Full {album.artist} Discography &rarr;
				</a>
			</div>

			<div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
				{#each relatedAlbums as rel (rel.id)}
					<a
						href={resolve('/[artist]/[album]', { artist: rel.artistSlug, album: rel.slug })}
						class="group flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60 p-3 transition-all hover:border-blue-600/60 hover:bg-slate-900 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
					>
						<div
							class="relative aspect-square w-full overflow-hidden rounded-lg border border-slate-800"
						>
							<img
								src={rel.artwork}
								alt="Cover artwork for {rel.title}"
								width="300"
								height="300"
								loading="lazy"
								decoding="async"
								class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
							/>
						</div>
						<div class="mt-2.5 min-w-0">
							<h3
								class="truncate text-xs font-bold text-white group-hover:text-blue-400 sm:text-sm"
							>
								{rel.title}
							</h3>
							<p class="truncate text-[11px] text-slate-400">
								{musicI18n.formatDate(rel.temporalCoverage, rel.year)} •
								{musicI18n.t(`${rel.tracks.length} Tracks`)}
							</p>
						</div>
					</a>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Appears in the Same Narrative Era (Cross-Artist Discovery) -->
	{#if sameEraAlbums.length > 0}
		<section class="space-y-4 border-t border-slate-800/80 pt-8">
			<div class="flex items-center justify-between gap-4">
				<div>
					<h2 class="text-xl font-bold tracking-tight text-white">From the Same Story Era</h2>
					<p class="mt-0.5 text-xs text-slate-400 sm:text-sm">
						Contemporary releases from fellow bands across the RaggieSoft timeline
					</p>
				</div>
				<a
					href={resolve('/discography')}
					class="text-xs font-semibold text-blue-400 hover:text-blue-300"
				>
					Explore Timeline &rarr;
				</a>
			</div>

			<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
				{#each sameEraAlbums as eraAlb (eraAlb.id)}
					<a
						href={resolve('/[artist]/[album]', { artist: eraAlb.artistSlug, album: eraAlb.slug })}
						class="group flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60 p-3 transition-all hover:border-blue-600/60 hover:bg-slate-900 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
					>
						<div
							class="relative aspect-square w-full overflow-hidden rounded-lg border border-slate-800"
						>
							<img
								src={eraAlb.artwork}
								alt="Cover artwork for {eraAlb.title} by {eraAlb.artist}"
								width="300"
								height="300"
								loading="lazy"
								decoding="async"
								class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
							/>
						</div>
						<div class="mt-2.5 min-w-0">
							<h3
								class="truncate text-xs font-bold text-white group-hover:text-blue-400 sm:text-sm"
							>
								{eraAlb.title}
							</h3>
							<p class="truncate text-[11px] text-slate-300">{eraAlb.artist}</p>
							<p class="truncate text-[11px] text-slate-500">
								{eraAlb.year} • {musicI18n.t(`${eraAlb.tracks.length} Tracks`)}
							</p>
						</div>
					</a>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Related Engine Room Records Artists & Official Streaming Verification -->
	{#if relatedArtists.length > 0}
		<section class="space-y-4 border-t border-slate-800/80 pt-8">
			<div class="flex flex-wrap items-center justify-between gap-4">
				<h2 class="text-xl font-bold tracking-tight text-white">Explore Fellow Label Artists</h2>
				<!-- eslint-disable svelte/no-navigation-without-resolve -->
				<a
					href="https://engineroom.raggiesoft.com/verification/{album.artistSlug}/{album.slug}"
					target="_blank"
					rel="noopener noreferrer"
					class="text-xs font-semibold text-emerald-400 hover:text-emerald-300 hover:underline"
				>
					Official Release &amp; Rights Verification &nearr;
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</div>

			<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
				{#each relatedArtists as relArtist (relArtist.slug)}
					<a
						href={resolve('/[artist]', { artist: relArtist.slug })}
						class="group flex items-center gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-3.5 transition-all hover:border-blue-500/60 hover:bg-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
					>
						{#if relArtist.logo}
							<img
								src={relArtist.logo}
								alt="{relArtist.name} band emblem"
								width="48"
								height="48"
								loading="lazy"
								decoding="async"
								class="h-12 w-12 shrink-0 rounded-xl border border-slate-700/80 bg-slate-950 object-contain p-1"
							/>
						{/if}
						<div class="min-w-0">
							<h3 class="truncate text-sm font-bold text-white group-hover:text-blue-400">
								{relArtist.name}
							</h3>
							<p class="truncate text-xs text-slate-400">
								{relArtist.albumCount}
								{relArtist.albumCount === 1 ? 'Release' : 'Releases'} &bull; {relArtist.trackCount} Songs
							</p>
						</div>
					</a>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Book-Reader Style Share Section for this Album -->
	<div id="share-album-section" class="pt-4">
		<ShareSection
			title={album.title}
			subtitle={album.artist}
			description={musicI18n.albumDescription(album)}
			url={canonicalUrl}
			socialPreview={album.socialPreview}
			sharePrompt={musicI18n.t(
				'Share this direct album link with friends, including full lyrics, story notes, and social preview artwork.'
			)}
		/>
	</div>
</div>
