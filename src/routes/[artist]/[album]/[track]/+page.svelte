<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/[artist]/[album]/[track]/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/[artist]/[album]/[track]
	 *             (e.g., `/the-stardust-engine/1996-ad-astra-single/escape-velocity-ad-astra`)
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * Paired with `src/routes/[artist]/[album]/[track]/+page.js` (which resolves
	 * all three dynamic URL segments `[artist]`, `[album]`, and `[track]`), this
	 * component renders the canonical standalone Song Page for every track in the
	 * Engine Room Records catalog!
	 *
	 * WHAT THE USER (AND SEARCH CRAWLERS) SEE ON THIS SCREEN:
	 * 1. Authoritative Song Hero Header:
	 *    - Album cover art with a user-initiated Play/Pause preview button, disc &
	 *      track position badge, runtime, genre, `<h1>` song title, artist & parent
	 *      album links, Dual Chronology `<dl>` grid (Narrative Era vs. Real-World
	 *      real-world DSP release date + clickable US ISRC Registry code), `<StoreButton />`
	 *      lossless streaming links, free 128 kbps MP3 download, and "+ Add to Playlist".
	 * 2. Album Sequence Navigation (`<nav>`):
	 *    - One-click cards for `<- Previous Song`, `Full Album Tracklist`, and `Next Song ->`.
	 * 3. Two-Column Story Lore & Official Lyrics Layout:
	 *    - Left 5 columns: In-Universe Song Story & Lore Context + Connected Story Playlists.
	 *    - Right 7 columns: Official Lyrics (intelligently linking unmastered live
	 *      setlist entries to the primary studio recording via `resolveCanonicalComposition()`
	 *      to avoid duplicate-content SEO penalties!).
	 * 4. Alternate Versions Comparison & Same-Era Catalog Discovery Shelves.
	 * ============================================================================
	 */
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { buildSyncedLyricTimeline, player, resolveSyncedLyricState } from '#lib/player.svelte.js';
	import { dspManager } from '#lib/dspPreference.svelte.js';
	import { playlistManager } from '#lib/playlists.svelte.js';
	import { parseStageDeepLink, shareManager } from '#lib/share.svelte.js';
	import {
		buildSongFamilyComparisonQueue,
		formatAlbumQueue,
		formatReleaseDate,
		formatStardustMarkdown,
		getSongCountSummaryText,
		isPartialRelease
	} from '#lib/data/musicData.js';
	import {
		buildTrackJsonLdScript,
		buildTrackSeoMeta,
		buildTrackSlideshowJsonLdScript,
		buildTrackSlideshowSeoMeta,
		resolveCanonicalComposition
	} from '#lib/seo.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import { getGlobalBannerCopy } from '#lib/i18nGlobalBanners.js';
	import ShareSection from '#lib/components/ShareSection.svelte';
	import StoreButton from '#lib/components/StoreButton.svelte';
	import VocalPauseDots from '#lib/components/VocalPauseDots.svelte';

	// Receive the loaded song graph from `[artist]/[album]/[track]/+page.js` -> `load()`.
	let { data } = $props();

	// Reactive `$derived(...)` bindings ensure every field updates cleanly when
	// clicking "Previous Song" or "Next Song" without a full browser reload!
	let album = $derived(data.album);
	let track = $derived(data.track);
	let pinnedShow = $derived(/** @type {any} */ (data).pinnedShow || null);
	let prevTrack = $derived(data.prevTrack);
	let nextTrack = $derived(data.nextTrack);
	let relatedSongs = $derived(data.relatedSongs || []);
	let connectedPlaylists = $derived(data.connectedPlaylists || []);
	let sameEraAlbums = $derived(data.sameEraAlbums || []);
	let bannerCopy = $derived(getGlobalBannerCopy(musicI18n.locale));
	let localizedTrackTitle = $derived.by(() => {
		const base = musicI18n.trackTitle(track);
		const ver = track?.version ? musicI18n.trackVersion(track.version, track) : '';
		return ver && !base.toLowerCase().includes(ver.toLowerCase()) ? `${base} (${ver})` : base;
	});
	let localizedLoreLinks = $derived(musicI18n.albumLoreLinks(album));

	// Build SEO meta tags, primary-composition deduplication info, and JSON-LD.
	// When rendering a dedicated per-slideshow share route (`data.pinnedShow`), emit that
	// specific slideshow's `1200x630` OpenGraph card, `noindex,follow`, and 6-crumb BreadcrumbList!
	let canonicalSongPageUrl = $derived(
		`https://music.raggiesoft.com/${album.artistSlug}/${album.slug}/${track.slug}`
	);
	let seo = $derived(
		pinnedShow
			? buildTrackSlideshowSeoMeta(track, album, pinnedShow)
			: buildTrackSeoMeta(track, album)
	);
	let compositionMeta = $derived(resolveCanonicalComposition(track, album));
	let jsonLdScript = $derived(
		pinnedShow
			? buildTrackSlideshowJsonLdScript(track, album, pinnedShow)
			: buildTrackJsonLdScript(track, album)
	);

	/**
	 * Resolves this specific sound recording's real-world phonogram (`℗`) year (`>= 2026`):
	 *   1. Explicit `track.datePublished` year when present (`>= 2026`).
	 *   2. 12-character ISRC reference year (`CCXXXYYNNNNN` -> `20YY`) when newer than the parent
	 *      album's initial `datePublished` (so a `QTAHP27...` master added in 2027 to an ongoing
	 *      2026 album displays `℗ 2027` while 2026 tracks on the same album keep `℗ 2026`).
	 *   3. Parent album `seo.releaseDate` year (defaulting to current calendar year).
	 */
	let trackPhonogramYear = $derived.by(() => {
		const trackDateMatch = String(track?.datePublished || '').match(/^(\d{4})/);
		if (trackDateMatch) {
			const ty = Number.parseInt(trackDateMatch[1], 10);
			if (ty >= 2026) return String(ty);
		}
		const albumDateMatch = String(seo?.releaseDate || album?.datePublished || '').match(/^(\d{4})/);
		const albumYr = albumDateMatch ? Number.parseInt(albumDateMatch[1], 10) : 2026;
		const isrcMatch = String(track?.isrc || '')
			.trim()
			.toUpperCase()
			.match(/^[A-Z]{2}[A-Z0-9]{3}(\d{2})\d{5}$/);
		if (isrcMatch) {
			const isrcYr = 2000 + Number.parseInt(isrcMatch[1], 10);
			if (isrcYr >= 2026 && isrcYr <= 2099 && isrcYr > albumYr) {
				return String(isrcYr);
			}
		}
		return albumYr >= 2026 ? String(albumYr) : String(new Date().getFullYear());
	});

	// Check with `.some()` whether any playable track on this album sits on Disc 2+, formatting
	// `positionSummary` truthfully under Option A so partial releases never confuse listeners
	// with skipped track numbers when additional songs are still in studio production.
	let playableAlbumTracks = $derived(
		(album.tracks || []).filter((t) => Boolean(t && t.isPlayable))
	);
	let isMultiDisc = $derived(
		(playableAlbumTracks.length > 0 ? playableAlbumTracks : album.tracks).some(
			(t) => (t.disc || 1) > 1
		)
	);
	let positionSummary = $derived.by(() => {
		if (isPartialRelease(album) && track.isPlayable) {
			const seqIdx = playableAlbumTracks.findIndex((t) => t.id === track.id);
			const seqPos = seqIdx >= 0 ? seqIdx + 1 : 1;
			return `${getSongCountSummaryText(album)} • Song ${seqPos} of ${playableAlbumTracks.length} Available`;
		}
		if (!track.isPlayable) {
			return `Planned Track ${track.track} of ${album.totalTracksCount} (Upcoming Studio Recording)`;
		}
		return isMultiDisc
			? `Disc ${track.disc || 1}, Track ${track.track}`
			: `Track ${track.track} of ${album.totalTracksCount}`;
	});

	// Build a URL-encoded deep-link to the official DSP Verification Ledger for this exact track.
	let dspVerificationHref = $derived(
		`https://engineroom.raggiesoft.com/dsp-verification/?artist=${encodeURIComponent(album.artistSlug)}&album=${encodeURIComponent(album.slug)}&track=${encodeURIComponent(track.fileName || track.slug || track.id)}`
	);

	// Pre-compute the chronological multi-version comparison queue if alternate recordings exist.
	let comparisonData = $derived(
		relatedSongs.length > 0
			? buildSongFamilyComparisonQueue(track, album)
			: { queue: [], startIndex: 0 }
	);

	/**
	 * Reactive boolean indicating whether THIS track (or an identical ISRC master)
	 * is currently loaded inside the persistent bottom `<Player />`.
	 */
	let isActiveInPlayer = $derived.by(() => {
		if (!player.currentTrack) return false;
		if (track.isrc && player.currentTrack.isrc) {
			return track.isrc === player.currentTrack.isrc;
		}
		return player.currentTrack.id === track.id;
	});

	/**
	 * Starts or toggles user-initiated 128 kbps preview playback for this song,
	 * queuing the parent album so playback flows naturally to subsequent tracks.
	 */
	function togglePreviewTrack() {
		if (!track.isPlayable || !track.audioUrl) return;
		if (isActiveInPlayer) {
			player.togglePlay();
			return;
		}
		const queue = formatAlbumQueue(album);
		const idx = queue.findIndex(
			(item) => item.id === track.id || (item.isrc && item.isrc === track.isrc)
		);
		if (idx !== -1) {
			player.loadQueue(queue, idx, true);
		}
	}

	/**
	 * Optional multi-slideshow state (`track.stageShows`) when a song offers more
	 * than one Story Cinema slideshow (for example, 1987 Apex Neon Broadcast Video
	 * vs. U.S.S. Ad Astra Draft 1 Prototype on `QZTB52600731`).
	 */
	let trackStageShows = $derived(
		Array.isArray(track?.stageShows) && track.stageShows.length > 1 ? track.stageShows : []
	);
	let selectedPageShowId = $state('');
	$effect(() => {
		if (trackStageShows.length > 1) {
			if (pinnedShow?.id && trackStageShows.some((/** @type {any} */ s) => s.id === pinnedShow.id)) {
				selectedPageShowId = pinnedShow.id;
				return;
			}
			const urlShow =
				typeof window !== 'undefined' && page.url
					? (page.url.searchParams.get('show') || '').trim()
					: '';
			const validUrlShow = trackStageShows.find((/** @type {any} */ s) => s.id === urlShow);
			if (validUrlShow) {
				selectedPageShowId = validUrlShow.id;
			} else if (!trackStageShows.some((/** @type {any} */ s) => s.id === selectedPageShowId)) {
				selectedPageShowId = trackStageShows[0].id;
			}
		} else {
			selectedPageShowId = '';
		}
	});
	let activePageStageShow = $derived(
		trackStageShows.length > 1
			? trackStageShows.find((/** @type {any} */ s) => s.id === selectedPageShowId) ||
					trackStageShows[0]
			: null
	);

	/**
	 * Starts playback of `track` (if not already playing) at an optional starting
	 * timestamp, activates the chosen `showOverrideId` slideshow when applicable,
	 * and opens the Full-Screen Story Cinema & Sing-Along Stage in 1 click!
	 * @param {number | null} [seekSec=null]
	 * @param {string | null} [showOverrideId=null]
	 */
	function openSingAlongStage(seekSec = null, showOverrideId = null) {
		if (!track.isPlayable || !track.audioUrl) return;
		const desiredShowId = showOverrideId || selectedPageShowId || null;
		if (desiredShowId) {
			selectedPageShowId = desiredShowId;
		}
		if (!isActiveInPlayer) {
			const queue = formatAlbumQueue(album);
			const idx = queue.findIndex(
				(item) => item.id === track.id || (item.isrc && item.isrc === track.isrc)
			);
			if (idx !== -1) {
				if (desiredShowId && Array.isArray(queue[idx].stageShows)) {
					const found = queue[idx].stageShows.find(
						(/** @type {any} */ s) => s.id === desiredShowId
					);
					if (found && Array.isArray(found.media) && found.media.length > 0) {
						queue[idx] = {
							...queue[idx],
							activeStageShowId: found.id,
							stageMedia: found.media
						};
					}
				}
				player.loadQueue(queue, idx, true);
				if (typeof seekSec === 'number' && seekSec >= 0) {
					setTimeout(() => player.seek(seekSec), 80);
				}
			}
		} else {
			if (desiredShowId) {
				player.selectStageShow(desiredShowId);
			}
			if (typeof seekSec === 'number' && seekSec >= 0) {
				player.seek(seekSec);
			}
			if (!player.isPlaying) {
				player.play();
			}
		}
		player.toggleStage(true);
	}

	let stageMediaCues = $derived(
		activePageStageShow && Array.isArray(activePageStageShow.media)
			? activePageStageShow.media
			: Array.isArray(track?.stageMedia)
				? track.stageMedia
				: []
	);

	// Warm all Story Cinema plates into memory as soon as a Song Page with `stageMedia` opens
	$effect(() => {
		if (stageMediaCues.length > 0) {
			player.precacheStageMedia(stageMediaCues);
		}
	});

	// =========================================================================
	// DIRECT STAGE VIEW DEEP-LINK HANDLER (`?stage=1`, `&scene=N`, `&t=SEC`, `#stage`)
	// =========================================================================
	// Allows sharing a song URL like:
	//   `https://music.raggiesoft.com/crimson-node/2002-crimson-node/the-illusion-syntax-error?stage=1`
	// so recipients open straight into the Full-Screen Story Cinema slideshow & Sing-Along Stage!
	// Audio playback strictly honors `dspManager.autoplayDeepLinks` (default `false` per WCAG 2.1 AA
	// SC 1.4.2 Audio Control), presenting a 1-click "Play Story Cinema" button on the Stage screen.
	let lastHandledStageDeepLinkKey = '';
	$effect(() => {
		if (typeof window === 'undefined' || !page.url || !track) return;
		const stageReq = parseStageDeepLink(page.url);
		const stageExplicitlySuppressed = page.url.searchParams.get('stage') === '0';
		const shouldOpenStage =
			stageReq.openStage || (Boolean(pinnedShow?.id) && !stageExplicitlySuppressed);
		if (!shouldOpenStage) return;

		const deepKey = `${album.id}::${track.id}::${pinnedShow?.id || ''}::${page.url.search}::${page.url.hash}`;
		if (deepKey === lastHandledStageDeepLinkKey) return;
		lastHandledStageDeepLinkKey = deepKey;

		const reqShowId = pinnedShow?.id || (page.url.searchParams.get('show') || '').trim();
		const targetCues =
			reqShowId && Array.isArray(track.stageShows)
				? track.stageShows.find((/** @type {any} */ s) => s.id === reqShowId)?.media ||
					stageMediaCues
				: stageMediaCues;

		// Optional starting timestamp from `?t=` / `?start=` or 1-based `?scene=N`
		let targetSeekSec = stageReq.timestampSeconds;
		if (
			targetSeekSec === null &&
			stageReq.sceneNumber !== null &&
			targetCues.length >= stageReq.sceneNumber
		) {
			targetSeekSec = Number(targetCues[stageReq.sceneNumber - 1]?.start ?? 0);
		}

		if (stageReq.visualMode) {
			try {
				localStorage.setItem('rs_music_stage_visual_mode', stageReq.visualMode);
			} catch {
				// Ignore storage errors
			}
		}

		const shouldAutoStart = Boolean(dspManager.autoplayDeepLinks);
		if (track.isPlayable && track.audioUrl) {
			if (!isActiveInPlayer) {
				const queue = formatAlbumQueue(album);
				const idx = queue.findIndex(
					(item) => item.id === track.id || (item.isrc && item.isrc === track.isrc)
				);
				if (idx !== -1) {
					if (reqShowId && Array.isArray(queue[idx].stageShows)) {
						const found = queue[idx].stageShows.find(
							(/** @type {any} */ s) => s.id === reqShowId
						);
						if (found && Array.isArray(found.media) && found.media.length > 0) {
							queue[idx] = {
								...queue[idx],
								activeStageShowId: found.id,
								stageMedia: found.media
							};
						}
					}
					player.loadQueue(queue, idx, shouldAutoStart);
				}
			} else {
				if (reqShowId) {
					player.selectStageShow(reqShowId);
				}
				if (shouldAutoStart && !player.isPlaying) {
					player.play();
				}
			}

			if (typeof targetSeekSec === 'number' && targetSeekSec > 0) {
				setTimeout(() => player.seek(targetSeekSec), 90);
			}
		}

		player.toggleStage(true);
	});

	// =========================================================================
	// INLINE TIME-SYNCED SING-ALONG LYRICS ON THE DEDICATED SONG PAGE
	// =========================================================================
	// Fetches `track.vttUrl` on client mount / route change so visitors arriving
	// directly on `/[artist]/[album]/[track]` (including from Book Reader's
	// "Song in RaggieSoft Engine Room" link!) immediately get interactive, clickable
	// Sing-Along lyrics right on the page without hunting through menus!
	let pageCues = $state(/** @type {Array<{ start: number, end: number, text: string }>} */ ([]));
	let lyricsViewMode = $state(/** @type {'synced' | 'sheet'} */ ('synced'));
	let lyricsScrollContainer = $state(/** @type {HTMLElement | null} */ (null));

	$effect(() => {
		const url = track?.vttUrl || '';
		if (typeof window === 'undefined' || !url) {
			pageCues = [];
			return;
		}
		let cancelled = false;
		fetch(url)
			.then((res) => (res.ok ? res.text() : ''))
			.then((txt) => {
				if (!cancelled) {
					pageCues = txt ? player.parseVtt(txt) : [];
					if (pageCues.length > 0) {
						lyricsViewMode = 'synced';
					}
				}
			})
			.catch(() => {
				if (!cancelled) pageCues = [];
			});
		return () => {
			cancelled = true;
		};
	});

	// Build the Apple Music-style synced lyric timeline (including `. .. ...` vocal-pause rows)
	let pageTimeline = $derived(buildSyncedLyricTimeline(pageCues));
	let pageLyricState = $derived(
		isActiveInPlayer
			? resolveSyncedLyricState(pageTimeline, player.currentTime, player.isPlaying)
			: resolveSyncedLyricState(pageTimeline, 0, false)
	);

	// Gently scroll only the inner `lyricsScrollContainer` (never the outer browser page!)
	// to keep the active lyric line or `. .. ...` vocal-pause indicator centered as the song plays.
	$effect(() => {
		const activeItem = pageLyricState.activeItem;
		if (!isActiveInPlayer || !activeItem || lyricsViewMode !== 'synced' || !lyricsScrollContainer) {
			return;
		}
		const container = lyricsScrollContainer;
		const reducedMotion =
			typeof window !== 'undefined' &&
			Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
		const scrollCenter = () => {
			const activeBtn = /** @type {HTMLElement | null} */ (
				container.querySelector(`[data-page-timeline-id="${activeItem.id}"]`)
			);
			if (!activeBtn) return;
			const targetTop = Math.max(
				0,
				activeBtn.offsetTop - container.clientHeight / 2 + Math.max(20, activeBtn.clientHeight) / 2
			);
			container.scrollTo({
				top: targetTop,
				behavior: reducedMotion ? 'auto' : 'smooth'
			});
		};
		if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
			window.requestAnimationFrame(scrollCenter);
		} else {
			scrollCenter();
		}
	});

	/**
	 * Starts playing `track` (if not already loaded/playing) and jumps straight to `cueStartSec`.
	 * @param {number} cueStartSec
	 */
	function seekOrPlayFromCue(cueStartSec) {
		if (!track.isPlayable || !track.audioUrl) return;
		if (!isActiveInPlayer) {
			const queue = formatAlbumQueue(album);
			const idx = queue.findIndex(
				(item) => item.id === track.id || (item.isrc && item.isrc === track.isrc)
			);
			if (idx !== -1) {
				player.loadQueue(queue, idx, true);
				setTimeout(() => player.seek(cueStartSec), 80);
			}
			return;
		}
		player.seek(cueStartSec);
		if (!player.isPlaying) {
			player.play();
		}
	}

	/**
	 * Queues all playable recordings in this song's family for chronological comparison.
	 */
	function compareAllVersions() {
		if (comparisonData.queue.length > 0) {
			player.loadQueue(comparisonData.queue, 0, true);
		}
	}

	/**
	 * Plays a specific alternate recording in the persistent audio player.
	 * @param {import('#lib/data/musicData.js').RelatedSongEntry} relEntry
	 */
	function playRelatedVersion(relEntry) {
		if (!relEntry?.track?.isPlayable) return;
		const { queue, startIndex } = buildSongFamilyComparisonQueue(relEntry.track, relEntry.album);
		if (queue.length > 0) {
			player.loadQueue(queue, startIndex, true);
		}
	}
</script>

<!--
	Song-level `<svelte:head>`:
	- Marks unmastered "In Studio" placeholder entries `noindex,follow` (`!seo.isIndexableRecording`)
	  so search engines only index finished sound recordings or full lyric sheets.
	- Emits `og:type="music.song"`, `music:album`, `music:duration`, `og:audio`,
	  and Schema.org `MusicRecording` JSON-LD!
-->
<svelte:head>
	<title>{seo.title}</title>
	<meta name="description" content={seo.description} />
	{#if !seo.isIndexableRecording}
		<meta name="robots" content="noindex,follow" />
	{/if}
	<link rel="canonical" href={seo.canonicalUrl} />

	<!-- Open Graph -->
	<meta property="og:type" content={seo.isIndexableRecording ? 'music.song' : 'website'} />
	<meta property="og:site_name" content="RaggieSoft Engine Room — Engine Room Records" />
	<meta property="og:url" content={seo.canonicalUrl} />
	<meta property="og:title" content={seo.ogTitle} />
	<meta property="og:description" content={seo.description} />
	<meta property="og:image" content={seo.socialPreview} />
	<meta property="og:image:secure_url" content={seo.socialPreview} />
	<meta
		property="og:image:type"
		content={String(seo.socialPreview).split('?')[0].toLowerCase().endsWith('.png')
			? 'image/png'
			: 'image/jpeg'}
	/>
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta
		property="og:image:alt"
		content={pinnedShow
			? `${seo.displayTitle} (${pinnedShow.label}) from ${album.title} by ${album.artist}`
			: `${seo.displayTitle} from ${album.title} by ${album.artist}`}
	/>
	{#if seo.isIndexableRecording}
		<meta property="music:musician" content="https://music.raggiesoft.com/{album.artistSlug}" />
		<meta
			property="music:album"
			content="https://music.raggiesoft.com/{album.artistSlug}/{album.slug}"
		/>
		<meta property="music:album:disc" content={String(track.disc || 1)} />
		<meta property="music:album:track" content={String(track.track)} />
		<meta property="music:release_date" content={seo.releaseDate} />
		{#if seo.durationSeconds > 0}
			<meta property="music:duration" content={String(seo.durationSeconds)} />
		{/if}
	{/if}
	{#if track.isPlayable && track.audioUrl}
		<meta property="og:audio" content={track.audioUrl} />
		<meta property="og:audio:type" content="audio/mpeg" />
	{/if}

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={seo.ogTitle} />
	<meta name="twitter:description" content={seo.description} />
	<meta name="twitter:image" content={seo.socialPreview} />
	<meta
		name="twitter:image:alt"
		content={pinnedShow
			? `${seo.displayTitle} (${pinnedShow.label}) from ${album.title} by ${album.artist}`
			: `${seo.displayTitle} from ${album.title} by ${album.artist}`}
	/>

	<!-- Structured Data (Schema.org MusicRecording + BreadcrumbList) -->
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html jsonLdScript}
</svelte:head>

<article class="space-y-10">
	<!-- Breadcrumb Navigation -->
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
		<span class="text-slate-600" aria-hidden="true">/</span>
		<a
			href={resolve('/discography')}
			class="transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
		>
			Discography
		</a>
		<span class="text-slate-600" aria-hidden="true">/</span>
		<a
			href={resolve('/[artist]', { artist: album.artistSlug })}
			class="transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
		>
			{album.artist}
		</a>
		<span class="text-slate-600" aria-hidden="true">/</span>
		<a
			href={resolve('/[artist]/[album]', { artist: album.artistSlug, album: album.slug })}
			class="transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
		>
			{album.title}
		</a>
		<span class="text-slate-600" aria-hidden="true">/</span>
		{#if pinnedShow}
			<a
				href={resolve('/[artist]/[album]/[track]', {
					artist: album.artistSlug,
					album: album.slug,
					track: track.slug
				})}
				class="transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
			>
				{localizedTrackTitle}
			</a>
			<span class="text-slate-600" aria-hidden="true">/</span>
			<span class="font-semibold text-slate-200">{pinnedShow.label}</span>
		{:else}
			<span class="font-semibold text-slate-200">{localizedTrackTitle}</span>
		{/if}
	</nav>

	<!-- =================================================================== -->
	<!-- SONG HERO HEADER                                                    -->
	<!-- =================================================================== -->
	<section
		class="relative rounded-3xl border border-slate-800/80 bg-gradient-to-b from-slate-900/90 via-slate-900/60 to-slate-950/80 p-6 shadow-2xl backdrop-blur-xl sm:p-10"
	>
		<div class="flex flex-col gap-8 md:flex-row md:items-start lg:gap-12">
			<!-- Album Artwork (LCP Hero Image with Explicit Dimensions & High Priority) -->
			<div
				class="group relative mx-auto h-60 w-60 shrink-0 overflow-hidden rounded-2xl border border-slate-700/80 shadow-2xl sm:h-72 sm:w-72 md:mx-0"
			>
				<a
					href={resolve('/[artist]/[album]', { artist: album.artistSlug, album: album.slug })}
					class="block h-full w-full"
					title="View full album {album.title} by {album.artist}"
				>
					<img
						src={album.artwork}
						alt="Album cover artwork for {album.title} by {album.artist}, featuring the song {seo.displayTitle}"
						width="600"
						height="600"
						fetchpriority="high"
						decoding="async"
						class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
					/>
				</a>

				{#if track.isPlayable}
					<button
						type="button"
						onclick={togglePreviewTrack}
						class="absolute right-3 bottom-3 flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-xl shadow-blue-600/50 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-400"
						aria-label="{isActiveInPlayer && player.isPlaying
							? 'Pause'
							: 'Play'} {seo.displayTitle} ({player.preferredQualityTier === 'high'
							? '320 kbps'
							: '128 kbps'})"
					>
						{#if isActiveInPlayer && player.isPlaying}
							<span class="text-base font-black">❚❚</span>
						{:else}
							<svg
								class="h-7 w-7 translate-x-0.5 fill-current"
								viewBox="0 0 24 24"
								aria-hidden="true"
							>
								<path d="M8 5v14l11-7z" />
							</svg>
						{/if}
					</button>
				{/if}
			</div>

			<!-- Song Title, Dual Chronology, Credits & Streaming Actions -->
			<div class="flex flex-1 flex-col justify-between text-left">
				<div>
					<div class="mb-3 flex flex-wrap items-center gap-2">
						<span
							class="rounded-md border border-blue-700/50 bg-blue-950/80 px-2.5 py-0.5 font-mono text-xs font-bold tracking-wider text-blue-300 uppercase"
						>
							{musicI18n.t(positionSummary)}
						</span>
						<span
							class="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-200"
						>
							{musicI18n.t(track.duration)}
						</span>
						<span
							class="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-xs font-semibold text-slate-300"
						>
							{musicI18n.albumGenre(album.genre)}
						</span>
						{#if track.version}
							<span
								class="rounded-md border border-cyan-500/40 bg-cyan-950/60 px-2.5 py-0.5 text-xs font-bold tracking-wider text-cyan-200"
							>
								{musicI18n.trackVersion(track.version, track)}
							</span>
						{/if}
						{#if track.featuredArtist}
							{#if track.featuredArtistSlug}
								<a
									href={resolve('/[artist]', { artist: track.featuredArtistSlug })}
									class="rounded-md border border-indigo-500/45 bg-indigo-950/65 px-2.5 py-0.5 text-xs font-bold tracking-wider text-indigo-200 transition-colors hover:border-indigo-400 hover:bg-indigo-600 hover:text-white"
									title="Visiting Artist: {track.featuredArtist} — open artist page"
								>
									feat. {track.featuredArtist}
								</a>
							{:else}
								<span
									class="rounded-md border border-indigo-500/45 bg-indigo-950/65 px-2.5 py-0.5 text-xs font-bold tracking-wider text-indigo-200"
									title="Visiting Artist: {track.featuredArtist}"
								>
									feat. {track.featuredArtist}
								</span>
							{/if}
						{/if}
						{#if track.legacyTier}
							<span
								class="rounded-md border border-indigo-600/50 bg-indigo-950/70 px-2.5 py-0.5 text-xs font-bold tracking-wider text-indigo-300 uppercase"
							>
								{musicI18n.c(track.legacyTier)}
							</span>
						{/if}
						{#if !track.isPlayable}
							<span
								class="rounded-md border border-amber-700/60 bg-amber-950/80 px-2.5 py-0.5 text-xs font-semibold text-amber-300 uppercase"
							>
								In Studio
							</span>
						{/if}
					</div>

					<!-- Single Primary H1 Song Title -->
					<h1 class="text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
						{localizedTrackTitle}
					</h1>

					<!-- Artist & Parent Album Links -->
					<div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm sm:text-base">
						<a
							href={resolve('/[artist]', { artist: album.artistSlug })}
							class="inline-flex items-center gap-2 font-bold text-blue-400 hover:underline"
						>
							{#if album.artistLogo}
								<img
									src={album.artistLogo}
									alt="{album.artist} emblem"
									width="28"
									height="28"
									decoding="async"
									class="h-7 w-7 shrink-0 rounded-full border border-slate-700/80 bg-slate-950 object-cover"
								/>
							{/if}
							<span>{album.artist}</span>
						</a>
						<span class="text-slate-600" aria-hidden="true">&bull;</span>
						<span class="text-slate-300">
							<a
								href={resolve('/[artist]/[album]', {
									artist: album.artistSlug,
									album: album.slug
								})}
								class="font-bold text-white underline decoration-slate-600 underline-offset-4 hover:text-blue-300 hover:decoration-blue-400"
							>
								{album.title}
							</a>
							{#if track.discName}
								<span class="text-slate-400">({musicI18n.discName(track.discName)})</span>
							{/if}
						</span>
					</div>

					<!--
						HTML `<dl>` (Description List) pairs `<dt>` (Description Term) labels
						with `<dd>` (Description Details) values—ideal semantic HTML for key-value
						metadata grids like Narrative Release vs. Real-World DSP Release!
					-->
					<!-- Dual Chronology & Provenance Grid -->
					<dl
						class="mt-5 grid grid-cols-1 gap-3 rounded-2xl border border-slate-800/90 bg-slate-950/70 p-4 text-xs sm:grid-cols-2 lg:grid-cols-3"
					>
						<div>
							<dt class="font-bold tracking-wider text-amber-300 uppercase">Narrative Release</dt>
							<dd class="mt-0.5 font-mono text-sm font-semibold text-white">
								{musicI18n.formatDate(album.temporalCoverage, album.year)}
							</dd>
							<dd class="text-[11px] text-slate-400">In-universe story era</dd>
						</div>
						<div>
							<dt class="font-bold tracking-wider text-emerald-300 uppercase">
								{seo.isIndexableRecording ? 'Real-World DSP Release' : 'Recording Status'}
							</dt>
							{#if seo.isIndexableRecording}
								<dd class="mt-0.5 font-mono text-sm font-semibold text-white">
									{musicI18n.formatDate(seo.releaseDate)}
								</dd>
								<dd class="text-[11px] text-slate-400">
									Sound recording: &#8471; {trackPhonogramYear} Engine Room Records
								</dd>
							{:else}
								<dd class="mt-0.5 font-mono text-sm font-semibold text-amber-200">
									In Studio Production
								</dd>
								<dd class="text-[11px] text-slate-400">
									Story setlist entry &bull; Audio master pending
								</dd>
							{/if}
						</div>
						<div>
							<dt class="font-bold tracking-wider text-blue-300 uppercase">
								Credits &amp; Registry
							</dt>
							<dd class="mt-0.5 text-slate-200">
								<strong class="text-white">Michael P. Ragsdale</strong>
							</dd>
							<dd class="mt-0.5 text-[11px] text-slate-400">
								Engine Room Records
								{#if track.isrc}
									&bull;
									<!-- eslint-disable svelte/no-navigation-without-resolve -->
									<a
										href="https://engineroom.raggiesoft.com/isrc?code={encodeURIComponent(
											track.isrc
										)}"
										target="_blank"
										rel="noopener noreferrer"
										class="font-mono text-amber-300 underline hover:text-white"
									>
										ISRC {track.isrc}
									</a>
									<!-- eslint-enable svelte/no-navigation-without-resolve -->
								{/if}
							</dd>
						</div>
					</dl>

					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					<p class="mt-3 text-xs leading-relaxed text-slate-400">
						{@html bannerCopy.songDualChronologyHtml(
							album.artist,
							album.year,
							seo.releaseDate.slice(0, 4)
						)}
					</p>
				</div>

				<!-- Primary High-Quality Engine Room Actions + Secondary External DSP Link -->
				<div class="mt-6 space-y-3 border-t border-slate-800/80 pt-5">
					<div class="flex flex-wrap items-center gap-3">
						{#if track.isPlayable && track.audioUrl}
							<button
								type="button"
								onclick={togglePreviewTrack}
								class="flex items-center gap-2.5 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/30 transition-all hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							>
								{#if isActiveInPlayer && player.isPlaying}
									<span>❚❚ Pause Song</span>
								{:else}
									<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
										<path d="M8 5v14l11-7z" />
									</svg>
									<span>Play Song</span>
								{/if}
							</button>

							{#if track.vttUrl || stageMediaCues.length > 0}
								<button
									type="button"
									onclick={() => openSingAlongStage()}
									class="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 transition-all hover:bg-emerald-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
									title="Play {seo.displayTitle} and open full-screen Story Cinema & Sing-Along Stage"
								>
									<span>
										{stageMediaCues.length > 0 ? 'Story Cinema & Sing Along' : 'Sing-Along Stage'}
									</span>
								</button>
							{/if}

							<!-- eslint-disable svelte/no-navigation-without-resolve -->
							<a
								href={player.preferredQualityTier === 'high' && track.hqAudioUrl
									? track.hqAudioUrl
									: track.audioUrl}
								download="{track.fileName || track.id}.mp3"
								target="_blank"
								rel="noopener noreferrer"
								class="flex items-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-950/50 px-4 py-3 text-sm font-semibold text-emerald-200 transition-colors hover:border-emerald-400 hover:bg-emerald-900/60 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
								title="Download free 128 kbps MP3 of {seo.displayTitle} under CC BY-SA 4.0"
							>
								<span>⬇ Free 128kbps MP3</span>
							</a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->

							<button
								type="button"
								onclick={() =>
									playlistManager.openAddModal({
										artistSlug: album.artistSlug,
										albumSlug: album.slug,
										trackId: track.id,
										title: track.title,
										artist: album.artist,
										album: album.title,
										artwork: album.artwork
									})}
								class="rounded-xl border border-slate-700/80 bg-slate-800/90 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-emerald-500/50 hover:bg-slate-700 hover:text-white"
							>
								+ Add to Playlist
							</button>

							<!-- 1-Click Direct Stage View Link Copy -->
							<button
								type="button"
								onclick={() =>
									shareManager.copyTrackStageUrl(track, album, `song-hero-stage:${track.id}`, {
										showId: selectedPageShowId || null
									})}
								class="rounded-xl border px-4 py-3 text-sm font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 {shareManager.quickCopiedKey ===
								`song-hero-stage:${track.id}`
									? 'border-emerald-500 bg-emerald-600 text-white'
									: 'border-rose-500/50 bg-rose-950/50 text-rose-200 hover:border-rose-400 hover:bg-rose-600 hover:text-white'}"
								title="Copy a direct link that opens {seo.displayTitle} straight into full-screen Stage View"
							>
								{shareManager.quickCopiedKey === `song-hero-stage:${track.id}`
									? '✓ Stage Link Copied!'
									: stageMediaCues.length > 0
										? 'Copy Story Cinema Link'
										: 'Copy Stage Link'}
							</button>
						{:else}
							<span
								class="rounded-xl border border-amber-800/60 bg-amber-950/40 px-4 py-3 text-sm font-semibold text-amber-300"
							>
								Audio Master Currently in Studio Production
							</span>
						{/if}

						<!-- Direct 1-Click Share Dialog Button (no scrolling required!) -->
						<button
							type="button"
							onclick={() =>
								shareManager.openForTrack(track, album, {
									preferStage: stageMediaCues.length > 0,
									showId: selectedPageShowId || null
								})}
							class="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/90 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-blue-400 hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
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
							<span>Share Song</span>
						</button>

						<!-- eslint-disable svelte/no-navigation-without-resolve -->
						<a
							href={dspVerificationHref}
							target="_blank"
							rel="noopener noreferrer"
							class="rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-xs font-semibold text-slate-300 transition-colors hover:border-amber-500/50 hover:text-amber-300 sm:text-sm"
						>
							Real-World DSP Verification &nearr;
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->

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
				</div>
			</div>
		</div>
	</section>

	<!-- =================================================================== -->
	<!-- PREVIOUS / NEXT TRACK SEQUENCE NAVIGATION                           -->
	<!-- =================================================================== -->
	<nav aria-label="Album track sequence navigation" class="grid grid-cols-1 gap-3 sm:grid-cols-3">
		{#if prevTrack && prevTrack.slug}
			<a
				href={resolve('/[artist]/[album]/[track]', {
					artist: album.artistSlug,
					album: album.slug,
					track: prevTrack.slug
				})}
				class="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-4 transition-all hover:border-blue-500/50 hover:bg-slate-900"
			>
				<span class="font-mono text-[11px] font-bold tracking-wider text-slate-400 uppercase">
					&larr; Previous Song (Track {prevTrack.track})
				</span>
				<span class="mt-1 truncate text-sm font-bold text-white group-hover:text-blue-400">
					{musicI18n.trackTitle(prevTrack)}{prevTrack.version
						? ` (${musicI18n.trackVersion(prevTrack.version, prevTrack)})`
						: ''}
				</span>
			</a>
		{:else}
			<div
				class="hidden items-center rounded-2xl border border-slate-800/40 bg-slate-950/40 p-4 text-xs text-slate-500 sm:flex"
			>
				Opening track on {album.title}
			</div>
		{/if}

		<a
			href={resolve('/[artist]/[album]', { artist: album.artistSlug, album: album.slug })}
			class="flex flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-center transition-all hover:border-blue-500/50 hover:bg-slate-900"
		>
			<span class="font-mono text-[11px] font-bold tracking-wider text-blue-400 uppercase">
				Full Album Tracklist
			</span>
			<span class="mt-1 truncate text-sm font-bold text-white">
				{album.title} ({getSongCountSummaryText(album)})
			</span>
		</a>

		{#if nextTrack && nextTrack.slug}
			<a
				href={resolve('/[artist]/[album]/[track]', {
					artist: album.artistSlug,
					album: album.slug,
					track: nextTrack.slug
				})}
				class="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-right transition-all hover:border-blue-500/50 hover:bg-slate-900"
			>
				<span class="font-mono text-[11px] font-bold tracking-wider text-slate-400 uppercase">
					Next Song (Track {nextTrack.track}) &rarr;
				</span>
				<span class="mt-1 truncate text-sm font-bold text-white group-hover:text-blue-400">
					{musicI18n.trackTitle(nextTrack)}{nextTrack.version
						? ` (${musicI18n.trackVersion(nextTrack.version, nextTrack)})`
						: ''}
				</span>
			</a>
		{:else}
			<div
				class="hidden items-center justify-end rounded-2xl border border-slate-800/40 bg-slate-950/40 p-4 text-xs text-slate-500 sm:flex"
			>
				Closing track on {album.title}
			</div>
		{/if}
	</nav>

	<!-- =================================================================== -->
	<!-- STORY CINEMA SYNCHRONIZED SCENE GALLERY (WHEN PRESENT)              -->
	<!-- =================================================================== -->
	{#if stageMediaCues.length > 0}
		<section
			id="slideshow-picker"
			class="space-y-5 rounded-3xl border border-rose-500/35 bg-gradient-to-br from-slate-900/95 via-slate-900/80 to-rose-950/25 p-6 shadow-2xl sm:p-8"
			aria-labelledby="song-story-cinema-heading"
		>
			<div class="flex flex-wrap items-center justify-between gap-4">
				<div class="min-w-0 flex-1 basis-80">
					<div class="mb-1.5 flex flex-wrap items-center gap-2">
						{#if track.storyCinemaFormat === 'behind-the-scenes'}
							<span
								class="rounded-full border border-teal-400/50 bg-teal-950/80 px-3 py-0.5 text-[11px] font-bold tracking-wider text-teal-200 uppercase"
							>
								Behind-the-Scenes Feature &bull; {stageMediaCues.length} Documentary Scenes
							</span>
						{:else}
							<span
								class="rounded-full border border-rose-500/40 bg-rose-950/70 px-3 py-0.5 text-[11px] font-bold tracking-wider text-rose-200 uppercase"
							>
								Story Cinema &bull; {stageMediaCues.length} Synchronized Scenes
							</span>
						{/if}
					</div>
					<h2
						id="song-story-cinema-heading"
						class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
					>
						{#if track.storyCinemaFormat === 'behind-the-scenes'}
							Behind the Scenes: {track.storyCinemaSubtitle ||
								'Watch the Archival Documentary Unfold'}
						{:else}
							Watch the Story Unfold Alongside the Song
						{/if}
					</h2>
					<p class="mt-1 text-xs text-slate-300 sm:text-sm">
						{#if activePageStageShow?.description}
							{activePageStageShow.description}
						{:else if track.storyCinemaDescription}
							{track.storyCinemaDescription}
						{:else}
							Click any scene below to launch the full-screen Story Cinema Stage at that exact musical
							turning point, complete with synchronized sing-along lyrics.
						{/if}
					</p>
				</div>
				{#if track.isPlayable}
					<div class="flex flex-wrap items-center gap-2.5">
						<button
							type="button"
							onclick={() => openSingAlongStage(null, selectedPageShowId || null)}
							class="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-rose-600/30 transition-all hover:bg-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
						>
							<span>
								▶ Launch {activePageStageShow
									? activePageStageShow.shortLabel || activePageStageShow.label
									: track.storyCinemaFormat === 'behind-the-scenes'
										? 'Behind-the-Scenes Feature'
										: 'Full-Screen Story Cinema'}
							</span>
						</button>
						<button
							type="button"
							onclick={() =>
								shareManager.copyTrackStageUrl(track, album, `cinema-gallery-stage:${track.id}`, {
									showId: selectedPageShowId || null
								})}
							class="inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 sm:text-sm {shareManager.quickCopiedKey ===
							`cinema-gallery-stage:${track.id}`
								? 'border-emerald-500 bg-emerald-600 text-white'
								: 'border-rose-500/50 bg-slate-950/80 text-rose-200 hover:border-rose-400 hover:bg-rose-600 hover:text-white'}"
							title="Copy a direct link that opens {seo.displayTitle} straight into this Story Cinema™ edition"
						>
							<span>
								{shareManager.quickCopiedKey === `cinema-gallery-stage:${track.id}`
									? '✓ Stage Link Copied!'
									: activePageStageShow
										? `Share ${activePageStageShow.shortLabel || 'Edition'} Link`
										: 'Share Stage Link'}
							</span>
						</button>
					</div>
				{/if}
			</div>

			{#if trackStageShows.length > 1}
				<div
					class="space-y-3 rounded-2xl border border-indigo-500/40 bg-slate-950/80 p-4"
					role="group"
					aria-label="Pick which Story Cinema edition to watch"
				>
					<div class="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
						<div class="text-xs font-extrabold tracking-wider text-indigo-300 uppercase">
							{trackStageShows.length} Story Cinema™ Editions Available — Choose Your Edition:
						</div>
						<div class="flex flex-wrap items-center gap-2">
							{#each trackStageShows as showOpt (showOpt.id)}
								{@const isPicked = selectedPageShowId === showOpt.id}
								<button
									type="button"
									onclick={() => {
										selectedPageShowId = showOpt.id;
										if (isActiveInPlayer) {
											player.selectStageShow(showOpt.id);
										}
									}}
									aria-pressed={isPicked}
									class="inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 sm:text-sm {isPicked
										? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
										: 'border border-slate-700 bg-slate-900 text-slate-200 hover:border-indigo-400 hover:text-white'}"
								>
									<span>{showOpt.label}</span>
								</button>
							{/each}
						</div>
					</div>

					{#if activePageStageShow}
						<div class="space-y-2 border-t border-slate-800/90 pt-3 text-xs">
							<div class="text-[11px] font-extrabold tracking-wider text-slate-300 uppercase">
								Shareable Links for This Song (Each Opens With Its Own Preview Card):
							</div>

							<!-- 1. Picker Page URL -->
							<div
								class="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900/75 p-2.5 sm:flex-row sm:items-center sm:justify-between"
							>
								<div class="min-w-0">
									<div class="font-bold text-white">
										Edition Picker Page (Lets Viewer Choose Any Story Cinema™ Edition)
									</div>
									<a
										href={resolve('/[artist]/[album]/[track]', {
											artist: album.artistSlug,
											album: album.slug,
											track: track.slug
										})}
										class="block truncate font-mono text-[11px] text-slate-300 underline decoration-slate-600 underline-offset-4 hover:text-white"
									>
										{canonicalSongPageUrl}
									</a>
								</div>
								<button
									type="button"
									onclick={() =>
										shareManager.copyUrl(
											canonicalSongPageUrl,
											`picker-page:${track.id}`,
											'Edition picker page link copied!'
										)}
									class="shrink-0 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:border-blue-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
								>
									{shareManager.quickCopiedKey === `picker-page:${track.id}`
										? '✓ Picker Link Copied!'
										: 'Copy Picker Link'}
								</button>
							</div>

							<!-- 2. Every Individual Slideshow's Direct Share URL -->
							{#each trackStageShows as showLinkOpt (showLinkOpt.id)}
								{@const isActiveLink = activePageStageShow.id === showLinkOpt.id}
								<div
									class="flex flex-col gap-2 rounded-xl border p-2.5 sm:flex-row sm:items-center sm:justify-between {isActiveLink
										? 'border-indigo-500/55 bg-indigo-950/35'
										: 'border-slate-800 bg-slate-900/55'}"
								>
									<div class="min-w-0">
										<div class="flex flex-wrap items-center gap-1.5 font-bold text-indigo-200">
											<span>Direct Edition: {showLinkOpt.label}</span>
										</div>
										<a
											href={resolve('/[artist]/[album]/[track]/[show]', {
												artist: album.artistSlug,
												album: album.slug,
												track: track.slug,
												show: showLinkOpt.id
											})}
											class="block truncate font-mono text-[11px] text-slate-200 underline decoration-indigo-500/60 underline-offset-4 hover:text-white"
										>
											{canonicalSongPageUrl}/{showLinkOpt.id}
										</a>
									</div>
									<div class="flex flex-wrap items-center gap-1.5 sm:shrink-0">
										<a
											href={resolve('/[artist]/[album]/[track]/[show]', {
												artist: album.artistSlug,
												album: album.slug,
												track: track.slug,
												show: showLinkOpt.id
											})}
											class="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-200 transition hover:border-indigo-400 hover:text-white"
										>
											Open
										</a>
										<button
											type="button"
											onclick={() =>
												shareManager.copyTrackStageUrl(
													track,
													album,
													`direct-show:${track.id}:${showLinkOpt.id}`,
													{ showId: showLinkOpt.id }
												)}
											class="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
										>
											{shareManager.quickCopiedKey ===
											`direct-show:${track.id}:${showLinkOpt.id}`
												? '✓ Link Copied!'
												: 'Copy Edition Link'}
										</button>
									</div>
								</div>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{#each stageMediaCues as scene, sIdx (sIdx)}
					<button
						type="button"
						onclick={() => openSingAlongStage(scene.start)}
						class="group flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/80 text-left shadow-lg transition-all hover:-translate-y-0.5 hover:border-rose-500/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
					>
						<div class="relative aspect-video w-full overflow-hidden bg-slate-950">
							<img
								src={scene.poster || scene.src}
								alt={musicI18n.sceneAlt(scene)}
								width="640"
								height="360"
								loading="lazy"
								decoding="async"
								class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
							/>
							<span
								class="absolute top-2.5 left-2.5 rounded-lg border border-slate-700/80 bg-slate-950/85 px-2.5 py-0.5 font-mono text-xs font-bold text-rose-200 backdrop-blur-sm"
							>
								Scene {sIdx + 1} &bull; {player.formatTime(scene.start)}
							</span>
						</div>
						<div class="flex flex-1 flex-col justify-between p-4">
							<div>
								{#if scene.kicker}
									<div class="text-[11px] font-bold tracking-wider text-rose-300 uppercase">
										{musicI18n.sceneKicker(scene)}
									</div>
								{/if}
								<p class="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-300">
									{musicI18n.sceneCaption(scene)}
								</p>
							</div>
							<div class="mt-3 text-xs font-bold text-rose-300 group-hover:text-white">
								Play from {player.formatTime(scene.start)} in Story Cinema &rarr;
							</div>
						</div>
					</button>
				{/each}
			</div>
		</section>
	{/if}

	<!-- =================================================================== -->
	<!-- SONG LORE & OFFICIAL LYRICS                                         -->
	<!-- =================================================================== -->
	<div class="grid grid-cols-1 gap-8 lg:grid-cols-12">
		<!-- Story & Production Context Column -->
		<section class="space-y-6 lg:col-span-5">
			<div class="rounded-2xl border border-indigo-500/30 bg-indigo-950/20 p-6 shadow-xl">
				<h2 class="text-lg font-extrabold tracking-tight text-indigo-300 uppercase sm:text-xl">
					Song Story &amp; Lore Context
				</h2>
				{#if track.loreNote}
					<!-- eslint-disable svelte/no-at-html-tags -->
					<div class="er-lore-prose mt-3 text-sm leading-relaxed text-slate-200">
						{@html musicI18n.trackLoreHtml(track)}
					</div>
					<!-- eslint-enable svelte/no-at-html-tags -->
				{:else}
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					<p class="mt-3 text-sm leading-relaxed text-slate-300">
						{@html bannerCopy.songStoryFallbackHtml(
							localizedTrackTitle,
							musicI18n.t(positionSummary).toLowerCase(),
							resolve('/[artist]/[album]', { artist: album.artistSlug, album: album.slug }),
							album.title,
							musicI18n.formatDate(album.temporalCoverage, album.year),
							resolve('/[artist]', { artist: album.artistSlug }),
							album.artist,
							musicI18n.albumDescription(album)
						)}
					</p>
				{/if}

				{#if localizedLoreLinks.length > 0}
					<div class="mt-5 border-t border-indigo-500/20 pt-4">
						<h3 class="text-xs font-bold tracking-wider text-indigo-300 uppercase">
							Connected Books &amp; Lore Archives
						</h3>
						<div class="mt-2.5 flex flex-wrap gap-2">
							{#each localizedLoreLinks as loreLink (loreLink.url)}
								<!-- eslint-disable svelte/no-navigation-without-resolve -->
								<a
									href={loreLink.url}
									target={loreLink.url.startsWith('http') ? '_blank' : undefined}
									rel={loreLink.url.startsWith('http') ? 'noopener noreferrer' : undefined}
									class="rounded-lg border border-indigo-500/40 bg-indigo-950/60 px-3 py-1.5 text-xs font-semibold text-indigo-200 transition-colors hover:border-indigo-400 hover:text-white"
								>
									{loreLink.label} &nearr;
								</a>
								<!-- eslint-enable svelte/no-navigation-without-resolve -->
							{/each}
						</div>
					</div>
				{:else if album.loreUrl || album.artistLoreUrl}
					<div class="mt-5 border-t border-indigo-500/20 pt-4">
						<!-- eslint-disable svelte/no-navigation-without-resolve -->
						<a
							href={album.loreUrl || album.artistLoreUrl}
							target="_blank"
							rel="noopener noreferrer"
							class="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-300 underline hover:text-white"
						>
							<span>Explore Official {album.artist} Story Archive</span>
							<span>&nearr;</span>
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					</div>
				{/if}
			</div>

			{#if connectedPlaylists.length > 0}
				<div class="rounded-2xl border border-emerald-500/30 bg-emerald-950/15 p-6 shadow-xl">
					<h2 class="text-base font-extrabold tracking-tight text-emerald-300 uppercase">
						Featured in Story Playlists
					</h2>
					<div class="mt-3 space-y-3">
						{#each connectedPlaylists.map((p) => musicI18n.playlist(p)) as pl (pl.slug)}
							<div
								class="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/80 p-3.5 transition-colors hover:border-emerald-500/50"
							>
								<a
									href={resolve('/playlists/[slug]', { slug: pl.slug })}
									class="block hover:underline"
								>
									<div class="text-sm font-bold text-white">{pl.title}</div>
									{#if pl.actLabel || pl.chapterTitle}
										<div class="mt-0.5 text-xs font-medium text-emerald-300">
											{pl.actLabel}{pl.chapterTitle ? ` — ${pl.chapterTitle}` : ''}
										</div>
									{/if}
									<div class="mt-1 text-xs text-slate-400">{pl.subtitle}</div>
								</a>

								<div class="flex flex-wrap items-center gap-2 border-t border-slate-800/90 pt-2">
									<a
										href={resolve('/playlists/[slug]', { slug: pl.slug })}
										class="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-bold text-slate-200 transition hover:border-emerald-400 hover:text-white"
									>
										Open Playlist &rarr;
									</a>
									{#if pl.isStoryCinemaMovie}
										<button
											type="button"
											onclick={() =>
												shareManager.copyPlaylistStageUrl(
													pl.slug,
													`song-pl-movie:${pl.slug}`
												)}
											class="rounded-lg border px-2.5 py-1 text-xs font-bold transition {shareManager.quickCopiedKey ===
											`song-pl-movie:${pl.slug}`
												? 'border-emerald-500 bg-emerald-600 text-white'
												: 'border-rose-500/50 bg-rose-950/50 text-rose-200 hover:border-rose-400 hover:bg-rose-600 hover:text-white'}"
										>
											{shareManager.quickCopiedKey === `song-pl-movie:${pl.slug}`
												? '✓ Movie Link Copied!'
												: 'Copy 5-Chapter Movie Link'}
										</button>
									{:else}
										<button
											type="button"
											onclick={() =>
												shareManager.copyUrl(
													`https://music.raggiesoft.com/playlists/${pl.slug}`,
													`song-pl-url:${pl.slug}`,
													'Playlist link copied!'
												)}
											class="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-bold text-slate-300 transition hover:border-blue-400 hover:text-white"
										>
											{shareManager.quickCopiedKey === `song-pl-url:${pl.slug}`
												? '✓ Link Copied!'
												: 'Copy Playlist Link'}
										</button>
									{/if}
								</div>
							</div>
						{/each}
					</div>
				</div>
			{/if}
		</section>

		<!-- Official Lyrics Column -->
		<section class="lg:col-span-7">
			<div class="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-xl sm:p-8">
				<div
					class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4"
				>
					<div>
						<div class="flex flex-wrap items-center gap-2">
							<h2 class="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
								Official Lyrics
							</h2>
							{#if musicI18n.trackSungLanguageNotice(track)}
								<span
									class="rounded-full border border-blue-500/40 bg-blue-950/60 px-2.5 py-0.5 text-[10px] font-semibold text-blue-200"
								>
									{musicI18n.trackSungLanguageNotice(track)}
								</span>
							{/if}
						</div>
						<p class="mt-0.5 text-xs text-slate-400">
							Written by Michael P. Ragsdale &bull; Licensed under CC BY-SA 4.0
						</p>
					</div>
					{#if pageCues.length > 0}
						<div class="flex flex-wrap items-center gap-2">
							<div
								class="inline-flex rounded-xl border border-slate-700/90 bg-slate-950/90 p-1"
								role="tablist"
								aria-label="Lyrics display mode"
							>
								<button
									type="button"
									role="tab"
									aria-selected={lyricsViewMode === 'synced'}
									onclick={() => (lyricsViewMode = 'synced')}
									class="rounded-lg px-3 py-1 text-xs font-bold transition-colors {lyricsViewMode ===
									'synced'
										? 'bg-emerald-600 text-white shadow-sm'
										: 'text-slate-300 hover:text-white'}"
								>
									Synced Sing-Along
								</button>
								<button
									type="button"
									role="tab"
									aria-selected={lyricsViewMode === 'sheet'}
									onclick={() => (lyricsViewMode = 'sheet')}
									class="rounded-lg px-3 py-1 text-xs font-bold transition-colors {lyricsViewMode ===
									'sheet'
										? 'bg-blue-600 text-white shadow-sm'
										: 'text-slate-300 hover:text-white'}"
								>
									Full Lyric Sheet
								</button>
							</div>
							{#if track.isPlayable}
								<button
									type="button"
									onclick={() => openSingAlongStage()}
									class="rounded-xl border border-emerald-500/50 bg-emerald-950/50 px-3 py-1.5 text-xs font-bold text-emerald-200 transition-colors hover:border-emerald-400 hover:bg-emerald-600 hover:text-white"
								>
									Full-Screen Stage
								</button>
							{/if}
						</div>
					{:else if track.vttUrl}
						<button
							type="button"
							onclick={() => openSingAlongStage()}
							class="rounded-full border border-emerald-500/40 bg-emerald-950/60 px-3 py-1 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-900/70 hover:text-white"
						>
							Open Time-Synced Sing-Along
						</button>
					{/if}
				</div>

				{#if compositionMeta.suppressDuplicateStubLyrics && compositionMeta.composition}
					<div
						class="mt-5 space-y-3 rounded-xl border border-blue-500/30 bg-blue-950/25 p-5 text-sm leading-relaxed text-slate-200"
					>
						<p>
							This live concert setlist entry performs the lyrics from the primary studio release of
							<strong>{compositionMeta.composition.name}</strong> on
							<em>{compositionMeta.composition.albumTitle}</em>
							({compositionMeta.composition.albumYear}).
						</p>
						<div>
							<a
								href={resolve('/[artist]/[album]/[track]', {
									artist: compositionMeta.composition.artistSlug,
									album: compositionMeta.composition.albumSlug,
									track: compositionMeta.composition.trackSlug
								})}
								class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md transition-colors hover:bg-blue-500 sm:text-sm"
							>
								<span>▶ Play Free Sample &amp; Read Official Studio Lyrics</span>
								<span aria-hidden="true">&rarr;</span>
							</a>
						</div>
					</div>
				{:else if pageTimeline.length > 0 && lyricsViewMode === 'synced'}
					<!-- 3-Line Sing-Along Focus Teleprompter + Interactive Click-to-Seek Lyric Timeline -->
					{@const prevLyricItem = (() => {
						const startFrom =
							pageLyricState.activeIndex > 0
								? pageLyricState.activeIndex - 1
								: pageLyricState.upcomingVocalIndex > 0
									? pageLyricState.upcomingVocalIndex - 1
									: -1;
						for (let p = startFrom; p >= 0; p--) {
							if (pageTimeline[p]?.kind === 'lyric') return pageTimeline[p];
						}
						return null;
					})()}
					{@const currItem = pageLyricState.activeItem}
					{@const nextLyricItem = pageLyricState.upcomingVocalItem}
					<div class="mt-5 space-y-4">
						<div
							class="rounded-xl border border-emerald-500/35 bg-slate-950/90 p-3.5 shadow-inner"
							role="region"
							aria-label="Three-line Sing-Along focus teleprompter"
						>
							<div class="mb-1 flex items-center justify-between text-[11px] text-slate-400">
								<span class="font-bold tracking-wider text-emerald-400 uppercase">
									{musicI18n.t('3-Line Sing-Along Focus')}
								</span>
								<span>{musicI18n.t('Click any line to sing along from that moment')}</span>
							</div>
							<div class="space-y-1">
								<div class="truncate text-xs text-slate-400/75">
									{prevLyricItem ? prevLyricItem.text.replace(/\s+/g, ' ') : '—'}
								</div>
								<div
									class="flex min-h-6 items-center truncate text-sm font-extrabold sm:text-base {currItem?.kind ===
									'lyric'
										? 'text-white'
										: 'text-emerald-200/90'}"
									aria-live="polite"
								>
									{#if pageLyricState.isVocalPause}
										<VocalPauseDots
											dotFills={pageLyricState.dotFills}
											activeDotIndex={pageLyricState.activeDotIndex}
											isActive={true}
											isPlaying={isActiveInPlayer && player.isPlaying}
											imminent={pageLyricState.isImminentVocalEntry}
											size="md"
											accent="emerald"
										/>
									{:else if currItem}
										&#9834; {currItem.text.replace(/\s+/g, ' ')}
									{:else}
										<span class="italic">
											{musicI18n.t('♪ Press Play or click any line below to start singing along')}
										</span>
									{/if}
								</div>
								<div class="truncate text-xs text-emerald-200/80 italic">
									{nextLyricItem
										? musicI18n.t(`Next: ${nextLyricItem.text.replace(/\s+/g, ' ')}`)
										: '—'}
								</div>
							</div>
						</div>

						<div
							bind:this={lyricsScrollContainer}
							class="relative max-h-[32rem] overflow-y-auto rounded-xl border border-slate-800/90 bg-slate-950/60 p-3 sm:p-4"
						>
							{#each pageTimeline as item, tIdx (item.id)}
								{@const isCueActive = isActiveInPlayer && tIdx === pageLyricState.activeIndex}
								{@const isCueNext = tIdx === pageLyricState.upcomingVocalIndex}
								{#if item.kind === 'pause'}
									<div
										data-page-timeline-id={item.id}
										aria-hidden={!isCueActive}
										class="grid transition-[grid-template-rows,opacity,margin] duration-300 ease-out motion-reduce:transition-none {isCueActive
											? 'my-1 grid-rows-[1fr] opacity-100'
											: 'pointer-events-none my-0 grid-rows-[0fr] opacity-0'}"
									>
										<div class="overflow-hidden">
											<button
												type="button"
												tabindex={isCueActive ? 0 : -1}
												aria-label="Short instrumental break before next lyrics"
												onclick={() => seekOrPlayFromCue(item.seekTime)}
												class="flex w-full items-center gap-3 rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-3 py-2 text-left"
											>
												<VocalPauseDots
													dotFills={pageLyricState.dotFills}
													activeDotIndex={pageLyricState.activeDotIndex}
													isActive={isCueActive}
													isPlaying={isActiveInPlayer && player.isPlaying}
													imminent={pageLyricState.isImminentVocalEntry}
													size="md"
													accent="emerald"
												/>
											</button>
										</div>
									</div>
								{:else}
									<button
										type="button"
										data-page-timeline-id={item.id}
										aria-current={isCueActive ? 'true' : undefined}
										onclick={() => seekOrPlayFromCue(item.seekTime)}
										class="my-1 flex w-full items-baseline gap-3 rounded-lg px-3 py-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 {isCueActive
											? 'border border-emerald-500/50 bg-emerald-950/60 font-extrabold text-white shadow-sm'
											: isCueNext
												? 'bg-slate-900/90 font-semibold text-emerald-100/90 hover:bg-slate-800'
												: 'text-slate-300 hover:bg-slate-900 hover:text-white'}"
									>
										<span class="shrink-0 font-mono text-[11px] text-slate-400">
											{player.formatTime(item.seekTime)}
										</span>
										<span class="text-sm leading-relaxed whitespace-pre-line sm:text-base">
											{item.text}
										</span>
									</button>
								{/if}
							{/each}
						</div>
					</div>
				{:else if track.lyrics}
					<!-- eslint-disable svelte/no-at-html-tags -->
					<div
						class="er-lyrics-prose mt-5 font-sans text-sm leading-relaxed text-slate-200 sm:text-base"
					>
						{@html musicI18n.trackLyricsHtml(track)}
					</div>
					<!-- eslint-enable svelte/no-at-html-tags -->
				{:else}
					<p class="mt-5 text-sm leading-relaxed text-slate-400">
						{#if track.duration === 'In Studio' || (!track.isPlayable && !track.isrc)}
							{musicI18n.t('Audio Master Currently in Studio Production')} —
							<strong>{localizedTrackTitle}</strong>.
							{#if compositionMeta.composition && !compositionMeta.isPrimaryCompositionPage && compositionMeta.composition.isPlayable}
								<a
									href={resolve('/[artist]/[album]/[track]', {
										artist: compositionMeta.composition.artistSlug,
										album: compositionMeta.composition.albumSlug,
										track: compositionMeta.composition.trackSlug
									})}
									class="ml-1 font-semibold text-blue-300 underline hover:text-white"
								>
									{compositionMeta.composition.albumTitle} ({compositionMeta.composition.albumYear})
									&rarr;
								</a>
							{/if}
						{:else}
							{musicI18n.t('No lyrics manifest filed for this recording. Enjoy the music!')}
						{/if}
					</p>
				{/if}
			</div>
		</section>
	</div>

	<!-- =================================================================== -->
	<!-- RELATED RECORDINGS & ALTERNATE VERSIONS                             -->
	<!-- =================================================================== -->
	{#if relatedSongs.length > 0}
		<section
			class="space-y-4 rounded-2xl border border-purple-500/40 bg-purple-950/15 p-6 shadow-xl"
		>
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h2 class="text-xl font-bold tracking-tight text-white">
						Alternate Versions &amp; Related Recordings ({relatedSongs.length})
					</h2>
					<p class="text-xs text-slate-300 sm:text-sm">
						Compare studio masters, demos, remixes, and live concert performances of this song
						across the Engine Room Records catalog.
					</p>
				</div>

				{#if comparisonData.queue.length > 1}
					<button
						type="button"
						onclick={compareAllVersions}
						class="rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-purple-600/30 transition-colors hover:bg-purple-500 sm:text-sm"
					>
						▶ Compare All {comparisonData.queue.length} Playable Versions
					</button>
				{/if}
			</div>

			<div class="grid grid-cols-1 gap-3 md:grid-cols-2">
				{#each relatedSongs as rel (rel.key)}
					<div
						class="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-3.5 transition-colors hover:border-purple-500/40"
					>
						<div class="flex min-w-0 items-center gap-3">
							<img
								src={rel.album.artwork}
								alt="Cover artwork for {rel.album.title} by {rel.album.artist}"
								width="48"
								height="48"
								loading="lazy"
								decoding="async"
								class="h-12 w-12 shrink-0 rounded-lg border border-slate-700 object-cover"
							/>
							<div class="min-w-0">
								<div class="flex flex-wrap items-center gap-1.5">
									<span
										class="rounded border border-purple-500/40 bg-purple-950/80 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-purple-200 uppercase"
									>
										{rel.releaseYear} &bull; {musicI18n.trackVersion(rel.versionLabel, rel.track)}
									</span>
									{#if rel.sharedMasterLabel}
										<span
											class="rounded border border-emerald-600/50 bg-emerald-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300"
										>
											{musicI18n.c(rel.sharedMasterLabel)}
										</span>
									{/if}
								</div>
								<div class="mt-1 truncate text-sm font-bold text-white">
									{#if rel.track.slug}
										<a
											href={resolve('/[artist]/[album]/[track]', {
												artist: rel.album.artistSlug,
												album: rel.album.slug,
												track: rel.track.slug
											})}
											class="hover:text-blue-400 hover:underline"
										>
											{musicI18n.trackTitle(rel.track)}
										</a>
									{:else}
										{musicI18n.trackTitle(rel.track)}
									{/if}
								</div>
								<div class="truncate text-xs text-slate-400">
									<a
										href={resolve('/[artist]/[album]', {
											artist: rel.album.artistSlug,
											album: rel.album.slug
										})}
										class="hover:text-slate-200 hover:underline"
									>
										{rel.album.title}
									</a>
									({rel.album.artist})
								</div>
							</div>
						</div>

						<div class="flex shrink-0 items-center gap-2">
							{#if rel.track.isPlayable}
								<button
									type="button"
									onclick={() => playRelatedVersion(rel)}
									class="rounded-lg border border-blue-500/50 bg-blue-950/60 px-2.5 py-1.5 text-xs font-bold text-blue-200 transition-colors hover:bg-blue-600 hover:text-white"
								>
									▶ Play
								</button>
							{/if}
							{#if rel.track.slug}
								<a
									href={resolve('/[artist]/[album]/[track]', {
										artist: rel.album.artistSlug,
										album: rel.album.slug,
										track: rel.track.slug
									})}
									class="rounded-lg border border-slate-700 bg-slate-800/90 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
								>
									Song &rarr;
								</a>
							{/if}
						</div>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- =================================================================== -->
	<!-- APPEARS IN THE SAME NARRATIVE ERA                                   -->
	<!-- =================================================================== -->
	{#if sameEraAlbums.length > 0}
		<section class="space-y-4 border-t border-slate-800/80 pt-8">
			<div class="flex items-center justify-between">
				<div>
					<h2 class="text-xl font-bold tracking-tight text-white">
						From the Same Narrative Era ({album.year})
					</h2>
					<p class="text-xs text-slate-400">
						Explore contemporary releases across the Engine Room Records story timeline
					</p>
				</div>
				<a
					href={resolve('/discography')}
					class="text-xs font-semibold text-blue-400 hover:text-blue-300"
				>
					Full Label Timeline &rarr;
				</a>
			</div>

			<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
				{#each sameEraAlbums as eraAlbum (eraAlbum.id)}
					<a
						href={resolve('/[artist]/[album]', {
							artist: eraAlbum.artistSlug,
							album: eraAlbum.slug
						})}
						class="group flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60 p-3 transition-all hover:border-blue-600/60 hover:bg-slate-900"
					>
						<div class="aspect-square w-full overflow-hidden rounded-lg border border-slate-800">
							<img
								src={eraAlbum.artwork}
								alt="Cover artwork for {eraAlbum.title} by {eraAlbum.artist}"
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
								{eraAlbum.title}
							</h3>
							<p class="truncate text-[11px] text-slate-400">
								{eraAlbum.artist} &bull; {eraAlbum.year}
							</p>
						</div>
					</a>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Share Song Section -->
	<div id="share-song-section" class="pt-4">
		<ShareSection
			title={localizedTrackTitle}
			subtitle="{album.artist} — {album.title}"
			description={track.loreNote
				? musicI18n.trackLoreText(track)
				: musicI18n.albumDescription(album)}
			url={canonicalSongPageUrl}
			stageUrl={track.isPlayable
				? activePageStageShow
					? `${canonicalSongPageUrl}/${activePageStageShow.id}`
					: seo.stageUrl
				: ''}
			socialPreview={track.socialPreview || seo.socialPreview}
			stageSocialPreview={activePageStageShow?.socialPreview || seo.socialPreview}
			hasStoryCinema={stageMediaCues.length > 0}
			sceneCount={stageMediaCues.length}
			defaultUseStage={stageMediaCues.length > 0}
			stageShows={trackStageShows.map((/** @type {any} */ s) => ({
				id: s.id,
				label: s.label,
				shortLabel: s.shortLabel || s.label,
				description: s.description || '',
				aspect: String(s.aspect || track.stageAspect || '16:9'),
				socialPreview: s.socialPreview || seo.socialPreview,
				sceneCount: Array.isArray(s.media) ? s.media.length : 0,
				url: `${canonicalSongPageUrl}/${s.id}`
			}))}
			selectedShowId={selectedPageShowId}
			sharePrompt={musicI18n.t(
				"Share this song's page or send a Direct Stage View link that opens straight into the full-screen Story Cinema™ presentation & sing-along lyrics."
			)}
		/>
	</div>
</article>
