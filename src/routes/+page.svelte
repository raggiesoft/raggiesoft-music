<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/ (Streamlined Home & Story Cinema Hub)
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * Because this `+page.svelte` sits directly inside `src/routes/`, it serves the
	 * root Home screen (`/`) of The Listening Room across the web app and the
	 * Windows desktop app (`ListeningRoom.exe`).
	 *
	 * WHY THIS HOME SCREEN IS STREAMLINED & MUSIC-FIRST:
	 * Instead of stacking ten competing full-width banners before a listener reaches
	 * the music, this page is organized into five calm, breathable tiers:
	 *   1. Unified Welcome Header + Inline Song & Sing-Along Search Bar:
	 *      Time-of-day greeting, `<h1>The Listening Room</h1>`, quick links to
	 *      `Engine Room Radio`, `All Albums`, and `Filter Menu`, an inline 1-click
	 *      song/lyric search bar, and a slim 1-row `Jump Back In` bar when a prior
	 *      listening session exists.
	 *   2. Story Cinema & Sing-Along Centerpiece — "The Illusion: Syntax Error":
	 *      Widescreen 16:9 interactive Story Cinema showcase (`fetchpriority="high"`
	 *      for fast Core Web Vitals Largest Contentful Paint) with clickable scene
	 *      thumbnails and a 1-click "Launch Story Cinema & Sing Along" trigger.
	 *   3. Bands of Engine Room Records (Clean 8-Band Roster Grid):
	 *      Direct SEO links to every band profile (`/[artist]`).
	 *   4. Curated Story Picks (Balanced 2-Column Row):
	 *      Side-by-side cards for the Featured Rock Opera (*Static & Silence*) and
	 *      Featured Story Playlist (*Before the Distance: The Story of John & Erin*).
	 *   5. Chronological Album Shelf + Calm Bottom Companion & About Section:
	 *      Horizontal timeline shelf (`1978`–`2017`), followed by compact Companion
	 *      links (*RaggieSoft Book Reader* & *RaggieSoft Backstage*), expandable
	 *      Dual-Timeline & Creative Fiction notices, and `<ShareSection />`.
	 * ============================================================================
	 */
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { player } from '#lib/player.svelte.js';
	import {
		ARTIST_STORY_CINEMA_SHOWCASES,
		allAlbums,
		allArtists,
		catalogStats,
		formatAlbumQueue,
		formatReleaseDate,
		getMusicVideos
	} from '#lib/data/musicData.js';
	import { getCuratedPlaylistBySlug } from '#lib/playlists.svelte.js';
	import { shareManager } from '#lib/share.svelte.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import { getGlobalBannerCopy } from '#lib/i18nGlobalBanners.js';
	import StoreButton from '#lib/components/StoreButton.svelte';
	import SearchFilterModal from '#lib/components/SearchFilterModal.svelte';
	import ShareModal from '#lib/components/ShareModal.svelte';
	import ShareSection from '#lib/components/ShareSection.svelte';

	// Reactive `$state` & `$derived` state for the streamlined Home dashboard:
	// `currentCatalog` starts with build-time `allAlbums` and refreshes from the
	// live `catalog.json` inside `onMount` when online.
	let currentCatalog = $state(allAlbums);
	let rawFeaturedStoryPlaylist = $derived(
		getCuratedPlaylistBySlug('john-and-erin', currentCatalog)
	);
	let featuredStoryPlaylist = $derived(
		rawFeaturedStoryPlaylist ? musicI18n.playlist(rawFeaturedStoryPlaylist) : null
	);
	let bannerCopy = $derived(getGlobalBannerCopy(musicI18n.locale));
	let savedSession = $state(/** @type {any} */ (null));
	let showSearchModal = $state(false);
	let shareModalData = $state(/** @type {any} */ (null));
	let homeSongQuery = $state('');

	// Featured Story Cinema spotlight picks across all four Story Cinema bands on the roster!
	// Slot 0 ("The Illusion: Syntax Error") is Crimson Node's flagship showcase, and Slot 1
	// ("Escape Velocity (Ad Astra)" from Live at the Crucible) is The Stardust Engine's
	// flagship showcase—letting listeners switch between every band's centerpiece in 1 click.
	const STORY_CINEMA_SPOTLIGHTS = [
		ARTIST_STORY_CINEMA_SHOWCASES['crimson-node'],
		ARTIST_STORY_CINEMA_SHOWCASES['the-stardust-engine'],
		{
			artistSlug: 'crimson-node',
			albumSlug: '2002-crimson-node',
			fileName: '1-14-the-clearance-protocol',
			defaultSceneIdx: 2,
			pillLabel: 'Crimson Node • Clearance Protocol',
			bookLabel: 'Crimson Node',
			bookSlug: 'crimson-node'
		},
		{
			artistSlug: 'the-stardust-engine',
			albumSlug: '2015-reignition',
			fileName: '1-08-neon-on-the-huckleberry-trail',
			defaultSceneIdx: 2,
			pillLabel: 'The Stardust Engine • Huckleberry Trail',
			bookLabel: 'The Stardust Engine',
			bookSlug: 'stardust-engine'
		},
		ARTIST_STORY_CINEMA_SHOWCASES['the-paper-wall'],
		{
			artistSlug: 'the-paper-wall',
			albumSlug: '2003-eleventh-child-book-1',
			fileName: '1-09-the-anchor-holds-aubries-theme',
			defaultSceneIdx: 0,
			pillLabel: "The Paper Wall • Aubrie's Theme",
			bookLabel: 'The Eleventh Child',
			bookSlug: 'aubrie'
		},
		ARTIST_STORY_CINEMA_SHOWCASES['mana-canvas']
	];

	let activeSpotlightIdx = $state(0);
	let showcaseChapterIdx = $state(0);
	let showcasePreviewIdx = $state(16);

	let activeSpotlightDef = $derived(
		STORY_CINEMA_SPOTLIGHTS[activeSpotlightIdx] || STORY_CINEMA_SPOTLIGHTS[0]
	);

	let activeShowcasePlaylist = $derived(
		activeSpotlightDef?.playlistSlug
			? getCuratedPlaylistBySlug(activeSpotlightDef.playlistSlug, currentCatalog)
			: null
	);

	// Count all unique Music Videos across the catalog for the Home navigation pill & showcase badge
	let totalMusicVideosCount = $derived(getMusicVideos(currentCatalog).length);

	/**
	 * Switches the Home Story Cinema centerpiece to another band's featured slideshow
	 * and jumps to its signature preview frame.
	 *
	 * @param {number} idx
	 */
	function selectStoryCinemaSpotlight(idx) {
		const def = STORY_CINEMA_SPOTLIGHTS[idx];
		if (!def) return;
		activeSpotlightIdx = idx;
		showcaseChapterIdx = 0;
		showcasePreviewIdx = def.defaultSceneIdx || 0;
	}

	/**
	 * Switches the previewed chapter inside a multi-chapter Story Cinema Movie showcase.
	 * @param {number} chIdx
	 */
	function selectShowcaseChapter(chIdx) {
		showcaseChapterIdx = chIdx;
		showcasePreviewIdx = 0;
	}

	let activeShowcaseChapterTrack = $derived(
		activeShowcasePlaylist?.tracks?.length
			? activeShowcasePlaylist.tracks[
					Math.min(Math.max(0, showcaseChapterIdx), activeShowcasePlaylist.tracks.length - 1)
				]
			: null
	);

	// Resolve the active Story Cinema Showcase album & track
	let showcaseAlbum = $derived(
		activeShowcaseChapterTrack
			? currentCatalog.find(
					(a) =>
						a.artistSlug === activeShowcaseChapterTrack.artistSlug &&
						a.slug === activeShowcaseChapterTrack.albumSlug
				) || currentCatalog[0]
			: currentCatalog.find(
					(a) =>
						a.artistSlug === activeSpotlightDef.artistSlug &&
						a.slug === activeSpotlightDef.albumSlug
				) ||
				currentCatalog.find(
					(a) => a.artistSlug === 'crimson-node' && a.slug === '2002-crimson-node'
				) ||
				currentCatalog[0]
	);

	let showcaseTrack = $derived(
		activeShowcaseChapterTrack ||
			showcaseAlbum?.tracks?.find((t) => t.fileName === activeSpotlightDef.fileName) ||
			showcaseAlbum?.tracks?.find((t) => Array.isArray(t.stageMedia) && t.stageMedia.length > 0) ||
			showcaseAlbum?.tracks?.[0]
	);

	let showcaseScenes = $derived(
		Array.isArray(showcaseTrack?.stageMedia) ? showcaseTrack.stageMedia : []
	);

	let activePreviewScene = $derived(
		showcaseScenes.length > 0
			? showcaseScenes[Math.min(Math.max(0, showcasePreviewIdx), showcaseScenes.length - 1)]
			: null
	);

	// Precache and decode all 7 Story Cinema plates for the Syntax Error showcase as soon as
	// the Home screen mounts so clicking scenes or launching Story Cinema has zero loading stall!
	$effect(() => {
		if (showcaseScenes.length > 0) {
			player.precacheStageMedia(showcaseScenes);
		}
	});

	/**
	 * Instant Home-screen song & lyric finder: lets listeners type any song title,
	 * band name, or lyric phrase (like "Syntax Error") right in the top bar and open
	 * full-screen synced Sing-Along lyrics or the Song Page in a single click!
	 */
	let homeQuickSongMatches = $derived.by(() => {
		const q = homeSongQuery.trim().toLowerCase();
		if (!q) return [];
		/** @type {Array<{ album: any, track: any, score: number }>} */
		const matches = [];
		for (const alb of currentCatalog) {
			for (const tr of alb.tracks || []) {
				const locTitle = musicI18n.trackTitle(tr);
				const titleHit =
					(tr.title || '').toLowerCase().includes(q) || locTitle.toLowerCase().includes(q);
				const artistHit = (alb.artist || '').toLowerCase().includes(q);
				const albumHit = (alb.title || '').toLowerCase().includes(q);
				const locLyrics = musicI18n.trackLyricsText(tr);
				const lyricHit = Boolean(
					(tr.lyrics && tr.lyrics.toLowerCase().includes(q)) ||
					(locLyrics && locLyrics.toLowerCase().includes(q))
				);
				if (titleHit || artistHit || albumHit || lyricHit) {
					let score = 0;
					if (titleHit) score += 10;
					if (Array.isArray(tr.stageMedia) && tr.stageMedia.length > 0) score += 4;
					if (tr.vttUrl) score += 3;
					if (tr.isPlayable) score += 2;
					if (lyricHit) score += 1;
					matches.push({ album: alb, track: tr, score });
				}
			}
		}
		return matches.sort((a, b) => b.score - a.score).slice(0, 6);
	});

	/**
	 * Queues `album` starting at `track` (and optionally seeks to `seekSec`), starts
	 * playback on explicit user click, and opens the Full-Screen Story Cinema &
	 * Sing-Along Stage immediately!
	 *
	 * @param {any} album
	 * @param {any} track
	 * @param {number | null} [seekSec=null]
	 */
	function launchSingAlongFromHome(album, track, seekSec = null) {
		if (!album || !track?.isPlayable) return;
		const queue = formatAlbumQueue(album);
		const idx = queue.findIndex(
			(item) => item.id === track.id || (item.isrc && item.isrc === track.isrc)
		);
		if (idx !== -1) {
			player.launchStoryCinemaQueue(queue, idx, seekSec, true);
		}
	}

	/**
	 * Launches the active Home Story Cinema Showcase:
	 *   - When `fromBeginning` is `true` ("Launch Story Cinema & Sing Along"), multi-chapter
	 *     Story Cinema Movies ALWAYS start at Chapter 1, Page 1 (`0:00`) and play all
	 *     chapters continuously from start to finish!
	 *   - When `fromBeginning` is `false` (tapping the play circle over a specific previewed
	 *     Chapter & Page), launches the full multi-chapter movie queue at that previewed point.
	 *
	 * @param {boolean} [fromBeginning=true]
	 */
	function launchActiveHomeShowcase(fromBeginning = true) {
		if (activeShowcasePlaylist?.tracks?.length) {
			const startChapter = fromBeginning
				? 0
				: Math.min(Math.max(0, showcaseChapterIdx), activeShowcasePlaylist.tracks.length - 1);
			const seekTo = fromBeginning ? 0 : activePreviewScene?.start || 0;
			player.launchStoryCinemaQueue(activeShowcasePlaylist.tracks, startChapter, seekTo, true);
			return;
		}
		launchSingAlongFromHome(
			showcaseAlbum,
			showcaseTrack,
			fromBeginning ? 0 : activePreviewScene?.start || 0
		);
	}

	/**
	 * Hands off to RaggieSoft Book Reader or RaggieSoft Backstage natively via
	 * Windows `ListeningRoom.exe` desktop messaging when running in the desktop app,
	 * or lets standard browser link navigation proceed cleanly.
	 *
	 * @param {MouseEvent} event
	 * @param {'books' | 'backstage'} property
	 * @param {string} [subPath]
	 */
	function handleCompanionPropertyClick(event, property, subPath = '') {
		if (typeof window === 'undefined') return;
		const wv = /** @type {any} */ (window).chrome?.webview;
		if (wv && typeof wv.postMessage === 'function') {
			event.preventDefault();
			if (property === 'books') {
				wv.postMessage({ type: 'OPEN_IN_BOOK_READER', bookSlug: subPath, partPath: '' });
			} else {
				wv.postMessage({ type: 'OPEN_IN_BACKSTAGE', slug: subPath });
			}
		}
	}

	// Dynamic time-of-day greeting computed via `$derived.by()` from the 24-hour clock (`0`..`23`)
	let timeGreeting = $derived.by(() => {
		const hour = new Date().getHours();
		if (hour < 12) return musicI18n.t('Good morning, Listener.');
		if (hour < 18) return musicI18n.t('Good afternoon, Listener.');
		return musicI18n.t('Good evening, Listener.');
	});

	// Featured Rock Opera spotlight album paired alongside our Featured Story Playlist
	let spotlightAlbum = $derived.by(() => {
		return (
			currentCatalog.find((a) => a.slug === '2001-static-and-silence-book-1') ||
			currentCatalog.find((a) => a.isRockOpera && a.status === 'released') ||
			currentCatalog[0]
		);
	});

	// Complete in-universe timeline sorted chronologically by full temporalCoverage (YYYY-MM-DD)
	let timelineMilestones = $derived.by(() => {
		return [...currentCatalog].sort((a, b) => {
			const da = a.temporalCoverage || a.year || '9999';
			const db = b.temporalCoverage || b.year || '9999';
			if (da !== db) return da.localeCompare(db);
			return a.slug.localeCompare(b.slug);
		});
	});

	onMount(() => {
		savedSession = player.checkSavedSession();

		fetch('https://assets.raggiesoft.com/engine-room-records/catalog.json', { cache: 'no-cache' })
			.then((res) => (res.ok ? res.json() : null))
			.then((remoteData) => {
				if (Array.isArray(remoteData) && remoteData.length > 0) {
					currentCatalog = remoteData;
				}
			})
			.catch(() => {
				// Retain bundled catalog when offline
			});
	});

	/**
	 * Plays an entire album sequentially, honoring continuous playback if the active
	 * song shares the same recording ISRC.
	 * @param {typeof currentCatalog[0]} album
	 */
	function playAlbum(album) {
		const queue = formatAlbumQueue(album);
		if (queue.length > 0) {
			const currentIsrc = (player.currentTrack.isrc || '').trim().toUpperCase();
			let targetIndex = 0;
			if (currentIsrc) {
				const matchingIndex = queue.findIndex(
					(t) => (t.isrc || '').trim().toUpperCase() === currentIsrc
				);
				if (matchingIndex !== -1) {
					targetIndex = matchingIndex;
				}
			}
			player.loadQueue(queue, targetIndex, true);
		}
	}

	/**
	 * Resumes playback from the listener's previous session.
	 */
	function handleResumeSession() {
		player.resumeLastSession();
		savedSession = player.getSavedSession();
	}

	/**
	 * Resumes the saved session and opens Full-Screen Sing-Along Stage immediately.
	 */
	function handleResumeSingAlong() {
		player.resumeLastSession();
		player.toggleStage(true);
		savedSession = player.getSavedSession();
	}

	/**
	 * Opens the Share Modal for an album or song showcase.
	 * @param {import('#lib/data/musicData.js').Album} album
	 */
	function openShareModal(album) {
		shareModalData = {
			title: album.title,
			subtitle: album.artist,
			description: album.description,
			url: `https://music.raggiesoft.com/${album.artistSlug}/${album.slug}`,
			socialPreview: album.socialPreview
		};
	}
</script>

<svelte:head>
	<title>The Listening Room | Free Song Samples, Lyrics &amp; Lossless Streaming</title>
	<meta
		name="description"
		content="Discover {catalogStats.albumCount} Engine Room Records albums: play free song samples, sing along with synced lyrics &amp; Story Cinema scenes, and stream lossless audio."
	/>
	<link rel="canonical" href="https://music.raggiesoft.com/" />

	<!-- Open Graph / Facebook -->
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="The Listening Room — Engine Room Records" />
	<meta property="og:url" content="https://music.raggiesoft.com/" />
	<meta property="og:title" content="The Listening Room — Free Song Samples &amp; Story Cinema" />
	<meta
		property="og:description"
		content="Discover {catalogStats.albumCount} Engine Room Records albums: play free song samples, sing along with synced lyrics &amp; Story Cinema scenes, and stream lossless audio."
	/>
	<meta property="og:image" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta property="og:image:secure_url" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta
		property="og:image:alt"
		content="The Listening Room — Music Discovery Hub by Engine Room Records"
	/>

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:site" content="@RaggieSoft" />
	<meta name="twitter:title" content="The Listening Room — Free Song Samples &amp; Story Cinema" />
	<meta
		name="twitter:description"
		content="Discover {catalogStats.albumCount} Engine Room Records albums: play free song samples, sing along with synced lyrics &amp; Story Cinema scenes, and stream lossless audio."
	/>
	<meta name="twitter:image" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta
		name="twitter:image:alt"
		content="The Listening Room — Music Discovery Hub by Engine Room Records"
	/>
</svelte:head>

<div class="space-y-10">
	<!-- =================================================================== -->
	<!-- 1. UNIFIED WELCOME HEADER + INLINE QUICK SONG & LYRIC SEARCH        -->
	<!-- =================================================================== -->
	<section class="space-y-4 border-b border-slate-800/80 pb-6">
		<div class="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
			<div class="max-w-2xl">
				<p class="text-xs font-bold tracking-widest text-blue-400 uppercase">
					{timeGreeting}
				</p>
				<h1 class="mt-1 text-3xl font-black tracking-tight text-white sm:text-4xl">
					The Listening Room
				</h1>
				<p class="mt-1 text-xs leading-relaxed text-slate-400 sm:text-sm">
					{musicI18n
						.t(
							'Stream full albums in High Quality, sing along with synchronized lyrics, and watch illustrated Story Cinema scenes across 40 Engine Room Records albums.'
						)
						.replace('40', String(catalogStats.albumCount))}
				</p>
			</div>

			<!-- Clean 3-Button Primary Navigation -->
			<div class="flex flex-wrap items-center gap-2">
				<button
					type="button"
					onclick={() => (showSearchModal = true)}
					class="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3.5 py-2 text-xs font-bold text-slate-200 transition-colors hover:border-blue-500/60 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:text-sm"
				>
					<svg class="h-4 w-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
						/>
					</svg>
					<span>Filter Catalog</span>
				</button>

				<a
					href={resolve('/videos')}
					class="flex items-center gap-2 rounded-xl border border-rose-500/45 bg-rose-950/60 px-3.5 py-2 text-xs font-bold text-rose-100 transition-colors hover:border-rose-400 hover:bg-rose-600 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 sm:text-sm"
				>
					<span>▶ Music Videos ({totalMusicVideosCount})</span>
				</a>

				<a
					href={resolve('/radio')}
					class="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/60 px-3.5 py-2 text-xs font-bold text-red-200 transition-colors hover:border-red-400 hover:bg-red-900/60 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400 sm:text-sm"
				>
					<span class="h-2 w-2 rounded-full bg-red-400" aria-hidden="true"></span>
					<span>Engine Room Radio</span>
				</a>

				<a
					href={resolve('/discography')}
					class="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/25 transition-colors hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 sm:text-sm"
				>
					<span>All Albums ({currentCatalog.length}) &rarr;</span>
				</a>
			</div>
		</div>

		<!-- Inline Quick Song & Sing-Along Search Input -->
		<div>
			<label for="home-quick-song-input" class="sr-only">
				Find any song, lyric, or band to sing along
			</label>
			<div class="relative">
				<div
					class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400"
				>
					<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
						/>
					</svg>
				</div>
				<input
					id="home-quick-song-input"
					type="search"
					bind:value={homeSongQuery}
					placeholder="Jump to any song or sing-along lyric (try &quot;Syntax Error&quot;, &quot;Ad Astra&quot;, or &quot;Static&quot;)..."
					class="w-full rounded-xl border border-slate-800 bg-slate-900/85 py-2.5 pr-16 pl-10 text-sm text-white placeholder-slate-400 transition-colors focus:border-blue-500 focus:bg-slate-950 focus:ring-1 focus:ring-blue-500 focus:outline-none"
				/>
				{#if homeSongQuery}
					<button
						type="button"
						onclick={() => (homeSongQuery = '')}
						class="absolute inset-y-0 right-0 flex items-center pr-3.5 text-xs font-semibold text-slate-400 hover:text-white"
					>
						Clear
					</button>
				{/if}
			</div>

			{#if homeSongQuery.trim()}
				{#if homeQuickSongMatches.length > 0}
					<div class="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
						{#each homeQuickSongMatches as item (item.album.id + '::' + item.track.id)}
							<div
								class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/90 p-2.5 transition-colors hover:border-blue-500/40"
							>
								<div class="flex min-w-0 flex-1 items-center gap-3">
									<img
										src={item.album.artwork}
										alt=""
										aria-hidden="true"
										width="40"
										height="40"
										loading="lazy"
										decoding="async"
										class="h-10 w-10 shrink-0 rounded-lg object-cover"
									/>
									<div class="min-w-0">
										<a
											href={resolve('/[artist]/[album]/[track]', {
												artist: item.album.artistSlug,
												album: item.album.slug,
												track: item.track.slug
											})}
											class="block truncate text-xs font-bold text-white hover:text-blue-300 hover:underline sm:text-sm"
										>
											{musicI18n.trackTitle(item.track)}{item.track.version
												? ` (${musicI18n.trackVersion(item.track.version, item.track)})`
												: ''}
										</a>
										<div class="truncate text-[11px] text-slate-400">
											{item.album.artist} &bull; {item.album.title}
											{#if Array.isArray(item.track.stageMedia) && item.track.stageMedia.length > 0}
												<span class="ml-1 font-semibold text-rose-400">&bull; Story Cinema</span>
											{:else if item.track.vttUrl}
												<span class="ml-1 font-semibold text-emerald-400">&bull; Synced Lyrics</span
												>
											{/if}
										</div>
									</div>
								</div>

								<div class="flex shrink-0 items-center gap-1.5">
									{#if item.track.isPlayable}
										<button
											type="button"
											onclick={() => launchSingAlongFromHome(item.album, item.track)}
											class="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
										>
											Sing Along
										</button>
										<button
											type="button"
											onclick={() =>
												shareManager.copyTrackStageUrl(
													item.track,
													item.album,
													`home-search-stage:${item.track.id}`
												)}
											class="rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors {shareManager.quickCopiedKey ===
											`home-search-stage:${item.track.id}`
												? 'border-emerald-500 bg-emerald-600 text-white'
												: 'border-rose-500/45 bg-rose-950/45 text-rose-200 hover:border-rose-400 hover:bg-rose-600 hover:text-white'}"
											title="Copy direct Stage View link for {item.track.title}"
										>
											{shareManager.quickCopiedKey === `home-search-stage:${item.track.id}`
												? '✓ Stage Link'
												: 'Stage Link'}
										</button>
									{/if}
									<button
										type="button"
										onclick={() =>
											shareManager.openForTrack(item.track, item.album, {
												preferStage:
													Array.isArray(item.track.stageMedia) && item.track.stageMedia.length > 0
											})}
										class="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-blue-400 hover:text-white"
										title="Share {item.track.title}"
									>
										Share
									</button>
									<a
										href={resolve('/[artist]/[album]/[track]', {
											artist: item.album.artistSlug,
											album: item.album.slug,
											track: item.track.slug
										})}
										class="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-blue-400 hover:text-white"
									>
										Song &rarr;
									</a>
								</div>
							</div>
						{/each}
					</div>
				{:else}
					<p class="mt-2.5 text-xs text-slate-400">
						<span>{musicI18n.t(`No songs matched "${homeSongQuery.trim()}".`)}</span>
						<button
							type="button"
							onclick={() => (showSearchModal = true)}
							class="ml-1 font-semibold text-blue-400 underline hover:text-white"
						>
							{musicI18n.t('Filter Catalog')}
						</button>
					</p>
				{/if}
			{/if}
		</div>

		<!-- Slim Single-Row Jump Back In Bar (Only shown when a prior listening session exists) -->
		{#if savedSession && savedSession.track && savedSession.track.audioUrl}
			<div
				class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-500/25 bg-blue-950/25 px-3.5 py-2.5"
			>
				<div class="flex min-w-0 items-center gap-3">
					{#if savedSession.track.artwork}
						<img
							src={savedSession.track.artwork}
							alt=""
							aria-hidden="true"
							width="40"
							height="40"
							decoding="async"
							class="h-10 w-10 shrink-0 rounded-lg border border-slate-700/80 object-cover"
						/>
					{/if}
					<div class="min-w-0">
						<span class="block text-[10px] font-bold tracking-wider text-blue-400 uppercase">
							Jump Back In
						</span>
						<div class="truncate text-xs text-slate-200 sm:text-sm">
							<strong class="font-bold text-white"
								>{musicI18n.trackTitle(savedSession.track)}</strong
							>
							<span class="text-slate-400">
								&bull; {savedSession.track.artist} ({savedSession.track.album})
							</span>
						</div>
					</div>
				</div>

				<div class="flex shrink-0 items-center gap-2">
					<button
						type="button"
						onclick={handleResumeSession}
						class="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
					>
						<span>▶ Resume</span>
					</button>
					{#if savedSession.track.vttUrl}
						<button
							type="button"
							onclick={handleResumeSingAlong}
							class="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-950/60 px-3 py-1.5 text-xs font-bold text-emerald-200 transition-colors hover:border-emerald-400 hover:bg-emerald-900/70 hover:text-white"
						>
							<span>Sing Along</span>
						</button>
					{/if}
				</div>
			</div>
		{/if}
	</section>

	<!-- =================================================================== -->
	<!-- 2. CENTERPIECE HERO: MULTI-BAND STORY CINEMA SHOWCASE               -->
	<!-- =================================================================== -->
	{#if showcaseAlbum && showcaseTrack}
		<section
			aria-labelledby="home-story-cinema-showcase-heading"
			class="relative overflow-hidden rounded-3xl border border-rose-500/35 bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-rose-950/30 p-5 shadow-2xl sm:p-8"
		>
			<!-- Multi-Band Story Cinema Switcher Bar -->
			<div
				class="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4"
			>
				<div
					class="flex flex-wrap items-center gap-1.5"
					role="tablist"
					aria-label="Featured Story Cinema Songs"
				>
					{#each STORY_CINEMA_SPOTLIGHTS as spot, sIdx (spot.artistSlug + '/' + spot.fileName)}
						<button
							type="button"
							role="tab"
							aria-selected={activeSpotlightIdx === sIdx}
							onclick={() => selectStoryCinemaSpotlight(sIdx)}
							class="rounded-full border px-3 py-1.5 text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 {activeSpotlightIdx ===
							sIdx
								? 'border-rose-400 bg-rose-600 text-white shadow-sm shadow-rose-600/30'
								: 'border-slate-700/80 bg-slate-950/70 text-slate-300 hover:border-rose-400/50 hover:text-white'}"
						>
							{spot.pillLabel}
						</button>
					{/each}
				</div>
				{#if totalMusicVideosCount > 1}
					<a
						href={resolve('/videos')}
						class="rounded-full border border-rose-500/35 bg-rose-950/50 px-3 py-1 text-[11px] font-bold text-rose-200 transition-colors hover:border-rose-400 hover:bg-rose-600 hover:text-white"
					>
						All {totalMusicVideosCount} Music Videos &rarr;
					</a>
				{/if}
			</div>

			<div class="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center lg:gap-8">
				<!-- Left 7 Columns: Widescreen 16:9 Interactive Story Cinema Frame + 7-Scene Strip -->
				<div class="space-y-3 lg:col-span-7">
					<div
						class="group relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 shadow-2xl"
					>
						{#if showcaseScenes.length > 0}
							{#each showcaseScenes as scene, idx (idx)}
								{@const isActiveScene =
									idx === Math.min(Math.max(0, showcasePreviewIdx), showcaseScenes.length - 1)}
								<img
									src={scene.poster || scene.src}
									alt={isActiveScene ? musicI18n.sceneAlt(scene) : ''}
									aria-hidden={!isActiveScene}
									width="1280"
									height="720"
									loading="eager"
									fetchpriority={isActiveScene ? 'high' : 'auto'}
									decoding="async"
									class="absolute inset-0 h-full w-full object-cover transition-opacity duration-300 motion-reduce:transition-none {isActiveScene
										? 'z-[2] opacity-100 group-hover:scale-[1.02]'
										: 'pointer-events-none z-[1] opacity-0'}"
								/>
							{/each}
						{:else}
							<img
								src={showcaseAlbum.socialPreview || showcaseAlbum.artwork}
								alt="Story Cinema scene from {showcaseTrack.title} by {showcaseAlbum.artist}"
								width="1280"
								height="720"
								fetchpriority="high"
								decoding="async"
								class="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
							/>
						{/if}
						<div
							class="pointer-events-none absolute inset-0 z-[3] bg-gradient-to-t from-slate-950/90 via-slate-950/15 to-transparent"
						></div>

						<!-- Top-Left Chapter & Page Badge -->
						{#if activePreviewScene}
							<div
								class="absolute top-3 left-3 z-[4] flex flex-wrap items-center gap-2 rounded-full border border-slate-700/80 bg-slate-950/85 px-3 py-1 text-[11px] font-bold text-rose-200 backdrop-blur-md"
							>
								<span>
									{#if activeShowcasePlaylist?.tracks?.length}
										Chapter {Math.min(
											showcaseChapterIdx + 1,
											activeShowcasePlaylist.tracks.length
										)} of {activeShowcasePlaylist.tracks.length} &bull; Page {Math.min(
											showcasePreviewIdx + 1,
											showcaseScenes.length
										)} of {showcaseScenes.length}
									{:else}
										Page {Math.min(showcasePreviewIdx + 1, showcaseScenes.length)} of
										{showcaseScenes.length}
									{/if}
								</span>
								<span class="text-slate-500" aria-hidden="true">&bull;</span>
								<span class="font-mono text-white">
									{player.formatTime(activePreviewScene.start)}
								</span>
							</div>
						{/if}

						<!-- Bottom Caption Overlay + 1-Click Play Overlay -->
						<div
							class="absolute right-3 bottom-3 left-3 z-[4] flex items-end justify-between gap-3"
						>
							<div class="min-w-0">
								{#if activePreviewScene?.kicker}
									<p class="truncate text-[11px] font-bold tracking-wider text-rose-300 uppercase">
										{musicI18n.sceneKicker(activePreviewScene)}
									</p>
								{/if}
								{#if activePreviewScene?.caption}
									<p class="mt-0.5 line-clamp-2 text-xs leading-snug text-slate-100 sm:text-sm">
										{musicI18n.sceneCaption(activePreviewScene)}
									</p>
								{/if}
							</div>

							<button
								type="button"
								onclick={() => launchActiveHomeShowcase(false)}
								class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white shadow-xl shadow-rose-600/40 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-400"
								aria-label="Play {showcaseTrack.title} in full-screen Story Cinema from this page"
							>
								<svg
									class="h-6 w-6 translate-x-0.5 fill-current"
									viewBox="0 0 24 24"
									aria-hidden="true"
								>
									<path d="M8 5v14l11-7z" />
								</svg>
							</button>
						</div>
					</div>

					<!-- Interactive Chapter Selector Strip (when the active showcase is a multi-chapter Story Cinema Movie) -->
					{#if activeShowcasePlaylist?.tracks?.length}
						<div
							class="flex scrollbar-thin items-center gap-1.5 overflow-x-auto pb-0.5"
							role="tablist"
							aria-label="Preview chapters in {activeShowcasePlaylist.title}"
						>
							{#each activeShowcasePlaylist.tracks as chTrack, cIdx (chTrack.id + '-' + cIdx)}
								<button
									type="button"
									role="tab"
									aria-selected={showcaseChapterIdx === cIdx}
									onclick={() => selectShowcaseChapter(cIdx)}
									class="shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 {showcaseChapterIdx ===
									cIdx
										? 'border-amber-400/80 bg-amber-500/20 text-amber-200 shadow-sm'
										: 'border-slate-800 bg-slate-950/75 text-slate-300 hover:border-amber-400/50 hover:text-white'}"
								>
									Ch. {cIdx + 1} &bull; {chTrack.chapterShortTitle || musicI18n.trackTitle(chTrack)}
								</button>
							{/each}
						</div>
					{/if}

					<!-- Interactive Page Filmstrip Preview (horizontally scrollable so thumbnails stay crisp!) -->
					{#if showcaseScenes.length > 1}
						<div
							class="flex scrollbar-thin items-center gap-2 overflow-x-auto pb-1"
							role="tablist"
							aria-label="Preview Story Cinema pages for {showcaseTrack.title}"
						>
							{#each showcaseScenes as scene, idx (idx)}
								<button
									type="button"
									role="tab"
									aria-selected={showcasePreviewIdx === idx}
									onclick={() => (showcasePreviewIdx = idx)}
									class="group relative aspect-video w-24 shrink-0 overflow-hidden rounded-lg border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 sm:w-28 {showcasePreviewIdx ===
									idx
										? 'border-rose-400 ring-2 ring-rose-500/40'
										: 'border-slate-800 opacity-70 hover:border-slate-600 hover:opacity-100'}"
									title="Preview Page {idx + 1} ({player.formatTime(
										scene.start
									)}) — {scene.kicker || scene.alt}"
								>
									<img
										src={scene.poster || scene.src}
										alt=""
										aria-hidden="true"
										width="160"
										height="90"
										loading="eager"
										decoding="async"
										class="h-full w-full object-cover"
									/>
									<span
										class="absolute right-1 bottom-0.5 rounded bg-black/75 px-1 font-mono text-[9px] font-bold text-white"
									>
										{player.formatTime(scene.start)}
									</span>
								</button>
							{/each}
						</div>
					{/if}
				</div>

				<!-- Right 5 Columns: Showcase Story Summary & One-Click Launch Actions -->
				<div class="flex flex-col justify-between space-y-4 lg:col-span-5">
					<div class="space-y-3">
						<div class="flex flex-wrap items-center gap-2">
							<span
								class="rounded-full border border-rose-500/45 bg-rose-950/75 px-3 py-1 text-[11px] font-extrabold tracking-wider text-rose-200 uppercase"
							>
								{activeSpotlightDef.showcaseBadge ||
									`Story Cinema Showcase • ${showcaseScenes.length || 7} Pages`}
							</span>
							<span
								class="rounded-full border border-emerald-500/35 bg-emerald-950/60 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300"
							>
								Synced Sing-Along
							</span>
						</div>

						<div>
							<h2
								id="home-story-cinema-showcase-heading"
								class="text-2xl font-black tracking-tight text-white sm:text-3xl lg:text-4xl"
							>
								{#if activeShowcasePlaylist}
									<a
										href={resolve('/playlists/[slug]', {
											slug: activeShowcasePlaylist.slug
										})}
										class="transition-colors hover:text-rose-300"
									>
										{activeSpotlightDef.showcaseTitle || activeShowcasePlaylist.title}
									</a>
								{:else}
									<a
										href={resolve('/[artist]/[album]/[track]', {
											artist: showcaseAlbum.artistSlug,
											album: showcaseAlbum.slug,
											track: showcaseTrack.slug
										})}
										class="transition-colors hover:text-rose-300"
									>
										{musicI18n.trackTitle(showcaseTrack)}
									</a>
								{/if}
							</h2>
							<p class="mt-1 text-sm font-semibold text-slate-300">
								<a
									href={resolve('/[artist]', { artist: showcaseAlbum.artistSlug })}
									class="font-bold text-rose-300 hover:underline"
								>
									{showcaseAlbum.artist}
								</a>
								<span class="text-slate-500">&bull;</span>
								{#if activeShowcasePlaylist}
									<span>
										Chapter {showcaseChapterIdx + 1}: {musicI18n.trackTitle(showcaseTrack)}{showcaseTrack.version
											? ` (${showcaseTrack.version})`
											: ''}
									</span>
									<span class="text-slate-500">&bull;</span>
									<span class="font-mono text-xs text-slate-400">
										{activeShowcasePlaylist.formattedDuration}
									</span>
								{:else}
									<a
										href={resolve('/[artist]/[album]', {
											artist: showcaseAlbum.artistSlug,
											album: showcaseAlbum.slug
										})}
										class="hover:text-white hover:underline"
									>
										{showcaseAlbum.title} ({showcaseAlbum.year})
									</a>
									<span class="text-slate-500">&bull;</span>
									<span class="font-mono text-xs text-slate-400">{showcaseTrack.duration}</span>
								{/if}
							</p>
						</div>

						<p class="line-clamp-4 text-sm leading-relaxed text-slate-300">
							{#if activeSpotlightDef.showcaseDescription}
								{activeSpotlightDef.showcaseDescription}
							{:else if showcaseTrack.loreNote}
								{musicI18n.trackLoreText(showcaseTrack)}
							{:else}
								{musicI18n.t(
									'Experience a full widescreen Story Cinema slideshow synchronized beat-for-beat to the lyrics—chronicling Matt’s late-night basement sessions, Courtney’s forged chatroom handle, and the May 1999 turning point at Charlottesville High.'
								)}
							{/if}
						</p>
					</div>

					<div class="space-y-3 pt-1">
						<div class="flex flex-wrap items-center gap-2.5">
							<button
								type="button"
								onclick={() => launchActiveHomeShowcase(true)}
								class="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-rose-600/30 transition-all hover:bg-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
							>
								<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
									<path d="M8 5v14l11-7z" />
								</svg>
								<span>
									{activeShowcasePlaylist
										? 'Launch Story Cinema Movie (Ch. 1)'
										: 'Launch Story Cinema & Sing Along'}
								</span>
							</button>

							{#if activeShowcasePlaylist}
								<a
									href={resolve('/playlists/[slug]', {
										slug: activeShowcasePlaylist.slug
									})}
									class="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-xs font-bold text-slate-100 transition-colors hover:border-rose-400/60 hover:bg-slate-800 hover:text-white sm:text-sm"
								>
									<span>All {activeShowcasePlaylist.tracks.length} Chapters &rarr;</span>
								</a>
							{:else}
								<a
									href={resolve('/[artist]/[album]/[track]', {
										artist: showcaseAlbum.artistSlug,
										album: showcaseAlbum.slug,
										track: showcaseTrack.slug
									})}
									class="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-xs font-bold text-slate-100 transition-colors hover:border-rose-400/60 hover:bg-slate-800 hover:text-white sm:text-sm"
								>
									<span>Song &amp; Storyboard &rarr;</span>
								</a>
							{/if}

							<button
								type="button"
								onclick={() =>
									activeShowcasePlaylist
										? shareManager.copyPlaylistStageUrl(
												activeShowcasePlaylist.slug,
												'home-showcase-stage'
											)
										: shareManager.copyTrackStageUrl(
												showcaseTrack,
												showcaseAlbum,
												'home-showcase-stage'
											)}
								class="inline-flex items-center gap-1.5 rounded-xl border px-4 py-3 text-xs font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 sm:text-sm {shareManager.quickCopiedKey ===
								'home-showcase-stage'
									? 'border-emerald-500 bg-emerald-600 text-white'
									: 'border-rose-500/50 bg-rose-950/60 text-rose-100 hover:border-rose-400 hover:bg-rose-600 hover:text-white'}"
								title={activeShowcasePlaylist
									? `Copy a direct link to the ${activeShowcasePlaylist.title} 5-chapter Story Cinema Movie`
									: `Copy a direct link that opens ${showcaseTrack.title} straight into the Story Cinema Stage`}
							>
								<span>
									{shareManager.quickCopiedKey === 'home-showcase-stage'
										? activeShowcasePlaylist
											? '✓ Movie Link Copied!'
											: '✓ Stage Link Copied!'
										: activeShowcasePlaylist
											? 'Copy Movie Link'
											: 'Copy Stage Link'}
								</span>
							</button>

							<button
								type="button"
								onclick={() =>
									activeShowcasePlaylist
										? shareManager.openForPlaylist(activeShowcasePlaylist, {
												preferStage: true
											})
										: shareManager.openForTrack(showcaseTrack, showcaseAlbum, {
												preferStage: true,
												activeSceneNumber:
													showcaseScenes.length > 0
														? Math.min(showcasePreviewIdx + 1, showcaseScenes.length)
														: null
											})}
								class="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-xs font-bold text-slate-100 transition-colors hover:border-blue-400 hover:bg-slate-800 hover:text-white sm:text-sm"
								title="Share on Bluesky, Facebook, or clipboard"
							>
								<span>Share</span>
							</button>
						</div>

						<div class="flex flex-wrap items-center gap-2.5">
							<a
								href={activePreviewScene?.bookUrl ||
									`https://books.raggiesoft.com/${activeSpotlightDef.bookSlug}`}
								target="_blank"
								rel="noopener noreferrer"
								onclick={(e) =>
									handleCompanionPropertyClick(
										e,
										'books',
										activePreviewScene?.bookSlug || activeSpotlightDef.bookSlug
									)}
								class="inline-flex items-center gap-1.5 rounded-xl border border-teal-500/40 bg-teal-950/45 px-3.5 py-2 text-xs font-bold text-teal-200 transition-colors hover:border-teal-400 hover:bg-teal-900/60 hover:text-white"
							>
								<span>Read {activeSpotlightDef.bookLabel} in Book Reader &nearr;</span>
							</a>

							<StoreButton
								type="album"
								size="small"
								spotifyId={showcaseAlbum.spotifyId}
								appleId={showcaseAlbum.appleId}
								amazonId={showcaseAlbum.amazonId}
								youtubeId={showcaseAlbum.youtubeId}
								dspExempt={showcaseAlbum.dspExempt}
								storeStandardUrl={showcaseAlbum.storeStandardUrl}
								storeAudiophileUrl={showcaseAlbum.storeAudiophileUrl}
							/>
						</div>
					</div>
				</div>
			</div>
		</section>
	{/if}

	<!-- =================================================================== -->
	<!-- 3. BANDS OF ENGINE ROOM RECORDS (CLEAN 8-BAND ROSTER GRID)          -->
	<!-- =================================================================== -->
	<section aria-labelledby="home-bands-heading">
		<div class="mb-3 flex flex-wrap items-baseline justify-between gap-2">
			<h2
				id="home-bands-heading"
				class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
			>
				Bands of Engine Room Records
			</h2>
			<span class="text-xs text-slate-400">
				Select any band for full discography, lyrics, and story history
			</span>
		</div>

		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
			{#each allArtists as artist (artist.slug)}
				<a
					href={resolve('/[artist]', { artist: artist.slug })}
					class="group flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 text-left transition-all hover:border-blue-600/60 hover:bg-slate-900 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
				>
					<div class="flex min-w-0 items-center gap-3">
						{#if artist.logo}
							<img
								src={artist.logo}
								alt="{artist.name} emblem"
								width="44"
								height="44"
								loading="lazy"
								decoding="async"
								class="h-11 w-11 shrink-0 rounded-lg border border-slate-800 bg-slate-950 object-contain p-0.5 shadow-md"
							/>
						{:else}
							<div
								class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-gradient-to-tr from-blue-700 to-indigo-700 font-bold text-white shadow-md"
							>
								{artist.name.charAt(0)}
							</div>
						{/if}
						<div class="min-w-0">
							<h3 class="truncate text-sm font-bold text-white group-hover:text-blue-400">
								{artist.name}
							</h3>
							<p class="truncate text-xs text-slate-400">
								{artist.albumCount}
								{artist.albumCount === 1 ? 'Release' : 'Releases'} &bull; {artist.trackCount} Songs
							</p>
						</div>
					</div>
					<svg
						class="h-4 w-4 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-400"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						aria-hidden="true"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M9 5l7 7-7 7"
						/>
					</svg>
				</a>
			{/each}
		</div>
	</section>

	<!-- =================================================================== -->
	<!-- 4. CURATED STORY PICKS (BALANCED 2-COLUMN ROCK OPERA & PLAYLIST)    -->
	<!-- =================================================================== -->
	{#if spotlightAlbum || featuredStoryPlaylist}
		<section aria-labelledby="home-curated-picks-heading" class="space-y-3">
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<h2
					id="home-curated-picks-heading"
					class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
				>
					Featured Rock Opera &amp; Story Playlist
				</h2>
				<a
					href={resolve('/playlists')}
					class="text-xs font-semibold text-blue-400 hover:text-blue-300"
				>
					All Story Playlists &rarr;
				</a>
			</div>

			<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
				{#if spotlightAlbum}
					<article
						class="flex flex-col justify-between gap-4 rounded-2xl border border-indigo-500/30 bg-slate-900/75 p-5 shadow-xl"
					>
						<div class="flex items-start gap-4">
							<a
								href={resolve('/[artist]/[album]', {
									artist: spotlightAlbum.artistSlug,
									album: spotlightAlbum.slug
								})}
								class="group h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-700/80 shadow-lg sm:h-28 sm:w-28"
							>
								<img
									src={spotlightAlbum.artwork}
									alt="Cover artwork for {spotlightAlbum.title}"
									width="224"
									height="224"
									loading="lazy"
									decoding="async"
									class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
								/>
							</a>
							<div class="min-w-0 flex-1">
								<span
									class="inline-block rounded border border-indigo-500/40 bg-indigo-950/75 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-indigo-300 uppercase"
								>
									{musicI18n.t(
										`Featured Rock Opera • ${formatReleaseDate(
											spotlightAlbum.temporalCoverage,
											spotlightAlbum.year
										)}`
									)}
								</span>
								<h3 class="mt-1.5 text-lg font-extrabold text-white sm:text-xl">
									<a
										href={resolve('/[artist]/[album]', {
											artist: spotlightAlbum.artistSlug,
											album: spotlightAlbum.slug
										})}
										class="hover:text-blue-400"
									>
										{spotlightAlbum.title}
									</a>
								</h3>
								<p class="text-xs font-semibold text-blue-400">{spotlightAlbum.artist}</p>
								<p class="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
									{musicI18n.albumDescription(spotlightAlbum)}
								</p>
							</div>
						</div>

						<div class="flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3.5">
							<button
								type="button"
								onclick={() => playAlbum(spotlightAlbum)}
								class="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-blue-500"
							>
								<span>▶ Play Rock Opera</span>
							</button>
							<a
								href={resolve('/[artist]/[album]', {
									artist: spotlightAlbum.artistSlug,
									album: spotlightAlbum.slug
								})}
								class="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
							>
								Tracklist &amp; Lyrics ({spotlightAlbum.tracks.length}) &rarr;
							</a>
							<button
								type="button"
								onclick={() => openShareModal(spotlightAlbum)}
								class="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
							>
								Share
							</button>
						</div>
					</article>
				{/if}

				{#if featuredStoryPlaylist}
					<article
						class="flex flex-col justify-between gap-4 rounded-2xl border border-amber-500/30 bg-slate-900/75 p-5 shadow-xl"
					>
						<div class="flex items-start gap-4">
							<a
								href={resolve('/playlists/[slug]', { slug: featuredStoryPlaylist.slug })}
								class="group h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-amber-500/40 shadow-lg sm:h-28 sm:w-28"
							>
								<img
									src={featuredStoryPlaylist.artwork}
									alt={featuredStoryPlaylist.title}
									width="224"
									height="224"
									loading="lazy"
									decoding="async"
									class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
								/>
							</a>
							<div class="min-w-0 flex-1">
								<span
									class="inline-block rounded border border-amber-500/40 bg-amber-950/75 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase"
								>
									Story Playlist &bull; {featuredStoryPlaylist.tracks.length} Songs ({featuredStoryPlaylist.formattedDuration})
								</span>
								<h3 class="mt-1.5 text-lg font-extrabold text-white sm:text-xl">
									<a
										href={resolve('/playlists/[slug]', { slug: featuredStoryPlaylist.slug })}
										class="hover:text-amber-300"
									>
										{featuredStoryPlaylist.title}
									</a>
								</h3>
								<p class="text-xs font-semibold text-blue-400">
									{featuredStoryPlaylist.subtitle}
								</p>
								<p class="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
									{featuredStoryPlaylist.description}
								</p>
							</div>
						</div>

						<div class="flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3.5">
							<button
								type="button"
								onclick={() => player.loadQueue(featuredStoryPlaylist.tracks, 0, true)}
								class="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-sm transition-colors hover:bg-amber-400"
							>
								<span>▶ Play Story Arc</span>
							</button>
							<a
								href={resolve('/playlists/[slug]', { slug: featuredStoryPlaylist.slug })}
								class="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
							>
								Open Playlist &rarr;
							</a>
							{#if featuredStoryPlaylist.bookUrl}
								<a
									href={featuredStoryPlaylist.bookUrl}
									target="_blank"
									rel="noopener noreferrer"
									onclick={(e) => handleCompanionPropertyClick(e, 'books', 'erin')}
									class="rounded-xl border border-teal-500/40 bg-teal-950/40 px-3 py-2 text-xs font-semibold text-teal-200 transition-colors hover:bg-teal-900/50 hover:text-white"
								>
									Read Novel &nearr;
								</a>
							{/if}
						</div>
					</article>
				{/if}
			</div>
		</section>
	{/if}

	<!-- =================================================================== -->
	<!-- 5. IN-UNIVERSE CHRONOLOGICAL ALBUM SHELF                            -->
	<!-- =================================================================== -->
	<section aria-labelledby="home-timeline-heading">
		<div class="mb-3 flex items-center justify-between">
			<div>
				<h2
					id="home-timeline-heading"
					class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
				>
					Chronological Album Timeline
				</h2>
				<p class="text-xs text-slate-400">
					Browse all {timelineMilestones.length} releases in historical story order
				</p>
			</div>
			<a
				href={resolve('/discography')}
				class="text-xs font-semibold text-blue-400 hover:text-blue-300"
			>
				Full Discography &rarr;
			</a>
		</div>

		<div class="flex scrollbar-thin gap-4 overflow-x-auto pb-4">
			{#each timelineMilestones as album (album.id)}
				<div
					class="flex w-56 shrink-0 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 p-3.5 transition-all hover:border-slate-700 hover:shadow-lg"
				>
					<a
						href={resolve('/[artist]/[album]', {
							artist: album.artistSlug,
							album: album.slug
						})}
						class="relative aspect-square w-full overflow-hidden rounded-xl"
					>
						<img
							src={album.artwork}
							alt="Cover artwork for {album.title}"
							width="224"
							height="224"
							loading="lazy"
							decoding="async"
							class="h-full w-full object-cover transition-transform hover:scale-105"
						/>
						<span
							class="absolute top-2 left-2 rounded bg-black/75 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-300 backdrop-blur-md"
						>
							{album.temporalCoverage ? album.temporalCoverage.slice(0, 4) : album.year}
						</span>
					</a>

					<div class="mt-3 flex flex-1 flex-col justify-between">
						<div>
							<h3 class="truncate text-sm font-bold text-white" title={album.title}>
								<a
									href={resolve('/[artist]/[album]', {
										artist: album.artistSlug,
										album: album.slug
									})}
									class="hover:text-blue-400"
								>
									{album.title}
								</a>
							</h3>
							<a
								href={resolve('/[artist]', { artist: album.artistSlug })}
								class="mt-0.5 block truncate text-xs font-medium text-blue-400 hover:underline"
							>
								{album.artist}
							</a>
						</div>

						<div class="mt-2.5 flex items-center justify-between border-t border-slate-800/80 pt-2">
							<span class="text-[11px] text-slate-400">
								{album.playableTrackCount}
								{album.playableTrackCount === 1 ? 'Song' : 'Songs'}
							</span>
							{#if album.status !== 'coming-soon'}
								<button
									type="button"
									onclick={() => playAlbum(album)}
									class="flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-white shadow-md shadow-blue-600/30 transition-transform hover:scale-110"
									aria-label="Play {album.title} in The Listening Room"
								>
									<svg class="h-3.5 w-3.5 translate-x-0.5 fill-current" viewBox="0 0 24 24">
										<path d="M8 5v14l11-7z" />
									</svg>
								</button>
							{:else}
								<span class="text-[10px] font-semibold text-amber-400">In Studio</span>
							{/if}
						</div>
					</div>
				</div>
			{/each}
		</div>
	</section>

	<!-- =================================================================== -->
	<!-- 6. CALM FOOTER COMPANION LINKS & TRANSPARENCY / FICTION NOTICE      -->
	<!-- =================================================================== -->
	<section
		aria-labelledby="lr-companion-footer-heading"
		class="space-y-4 border-t border-slate-800/80 pt-8"
	>
		<div class="flex flex-wrap items-baseline justify-between gap-2">
			<h2
				id="lr-companion-footer-heading"
				class="text-base font-extrabold tracking-tight text-white sm:text-lg"
			>
				Companion RaggieSoft Story Experiences
			</h2>
			<span class="text-xs text-slate-400">
				Read the connected novels and behind-the-scenes bonus archives
			</span>
		</div>

		<div class="grid gap-3 md:grid-cols-2">
			<a
				href="https://books.raggiesoft.com"
				onclick={(e) => handleCompanionPropertyClick(e, 'books', '')}
				class="group flex items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 transition-colors hover:border-teal-500/50 hover:bg-slate-900"
			>
				<div class="flex min-w-0 items-center gap-3.5">
					<img
						src="https://assets.raggiesoft.com/raggiesoft-books/images/pwa-icons/icon-192.png?v=20261207"
						alt="RaggieSoft Book Reader Icon"
						width="48"
						height="48"
						loading="lazy"
						class="h-12 w-12 shrink-0 rounded-xl object-cover shadow-md"
					/>
					<div class="min-w-0">
						<span class="block text-[10px] font-extrabold tracking-wider text-teal-400 uppercase">
							Ocean View Archives
						</span>
						<span
							class="block truncate text-sm font-extrabold text-white group-hover:text-teal-300"
						>
							RaggieSoft Book Reader
						</span>
						<span class="block truncate text-xs text-slate-400">
							Read the novels and interactive Story Crossroads books paired with every band
						</span>
					</div>
				</div>
				<span class="shrink-0 text-xs font-bold text-teal-300 group-hover:text-white">
					Open &rarr;
				</span>
			</a>

			<a
				href="https://backstage.raggiesoft.com"
				onclick={(e) => handleCompanionPropertyClick(e, 'backstage', '')}
				class="group flex items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 transition-colors hover:border-rose-500/50 hover:bg-slate-900"
			>
				<div class="flex min-w-0 items-center gap-3.5">
					<img
						src="https://assets.raggiesoft.com/raggiesoft-backstage/images/pwa-icons/icon-192.png?v=20261207"
						alt="RaggieSoft Backstage Icon"
						width="48"
						height="48"
						loading="lazy"
						class="h-12 w-12 shrink-0 rounded-xl object-cover shadow-md"
					/>
					<div class="min-w-0">
						<span class="block text-[10px] font-extrabold tracking-wider text-rose-400 uppercase">
							Behind the Scenes
						</span>
						<span
							class="block truncate text-sm font-extrabold text-white group-hover:text-rose-300"
						>
							RaggieSoft Backstage
						</span>
						<span class="block truncate text-xs text-slate-400">
							Explore illustrated bonus scenes, band origin dossiers, and Story Arc playlists
						</span>
					</div>
				</div>
				<span class="shrink-0 text-xs font-bold text-rose-300 group-hover:text-white">
					Open &rarr;
				</span>
			</a>
		</div>

		<!-- Compact, Always-Clear Creative Fiction Summary + Expandable Full Transparency Details -->
		<!-- eslint-disable svelte/no-at-html-tags -->
		<details
			class="group rounded-2xl border border-slate-800/90 bg-slate-950/65 p-4 text-xs text-slate-300 sm:p-5"
		>
			<summary
				class="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 font-semibold text-slate-200 focus:outline-none"
			>
				<span>
					<strong class="text-white">{bannerCopy.homeAboutSummaryLabel}</strong>
					{bannerCopy.homeAboutSummaryText}
				</span>
				<span class="text-blue-400 group-open:hidden">{musicI18n.t('Read Details ↓')}</span>
				<span class="hidden text-blue-400 group-open:inline">{musicI18n.t('Hide Details ↑')}</span>
			</summary>

			<div class="mt-4 space-y-3 border-t border-slate-800/80 pt-4 leading-relaxed text-slate-300">
				<p>{@html bannerCopy.homeTransparencyHtml}</p>
				<p>{@html bannerCopy.homeClosedHtml}</p>
				<p>
					<strong class="text-amber-300">{bannerCopy.footerFictionLabel}</strong>
					{bannerCopy.footerFictionBody}
				</p>
				<div class="flex flex-wrap items-center gap-4 pt-1">
					<a
						href={resolve('/behind-the-scenes')}
						class="font-semibold text-blue-400 underline hover:text-white"
					>
						{bannerCopy.behindTheScenesLink}
					</a>
					<a
						href="https://raggiesoft.com/about/ai-disclaimer"
						target="_blank"
						rel="noopener noreferrer nofollow"
						class="font-semibold text-cyan-400 underline hover:text-white"
					>
						{musicI18n.t('AI & Creative Process ↗')}
					</a>
					<a
						href="https://raggiesoft.com/in-memoriam"
						target="_blank"
						rel="noopener noreferrer"
						class="font-semibold text-amber-300 underline hover:text-white"
					>
						{bannerCopy.homeMemoriamLink}
					</a>
				</div>
			</div>
		</details>
		<!-- eslint-enable svelte/no-at-html-tags -->
	</section>

	<!-- =================================================================== -->
	<!-- 7. SHARE SECTION                                                    -->
	<!-- =================================================================== -->
	<ShareSection
		title={musicI18n.t('The Listening Room')}
		subtitle={musicI18n.t('Free Streaming • Synchronized Lyrics • Story Cinema')}
		description={musicI18n.t(
			'Share The Listening Room with friends—every album and song link includes a widescreen preview card and optional one-click Stage View.'
		)}
		url="https://music.raggiesoft.com/"
		socialPreview="https://music.raggiesoft.com/og-image.jpg"
	/>
</div>

<!-- Collapsible Search & Filter Modal -->
<SearchFilterModal
	isOpen={showSearchModal}
	onClose={() => (showSearchModal = false)}
	isStandaloneGlobal={true}
/>

<!-- Share Modal -->
<ShareModal
	isOpen={!!shareModalData}
	onClose={() => (shareModalData = null)}
	title={shareModalData?.title || ''}
	subtitle={shareModalData?.subtitle || ''}
	description={shareModalData?.description || ''}
	url={shareModalData?.url || ''}
	socialPreview={shareModalData?.socialPreview || ''}
/>
