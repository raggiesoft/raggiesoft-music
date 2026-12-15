<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/ (The Listening Room Home Hub)
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * Because this `+page.svelte` sits directly inside `src/routes/`, it serves the
	 * root landing screen (`/`) of The Listening Room across the web app and the
	 * desktop application (`ListeningRoom.exe`).
	 *
	 * WHY THIS LANDING PAGE IS ORGANIZED INTO FIVE CALM, BREATHABLE SHELVES:
	 * Visitors arriving at a music and music-video hub should immediately see what
	 * to watch or play within three seconds—without wading through walls of tabs,
	 * dozens of tiny thumbnail strips, or six competing buttons per card:
	 *   1. Clean Welcome Header, Continue-Listening Pill & Instant Search:
	 *      A warm time-of-day greeting, `<h1>The Listening Room</h1>`, an inline
	 *      1-click Resume pill whenever a previous session exists, and one clean
	 *      search bar across every song, album, lyric, and music video.
	 *   2. Featured Music Video Hero (3 Curated Spotlights, 2 Clear Actions):
	 *      A widescreen 16:9 centerpiece spotlighting *From Blueprints to the Stars:
	 *      U.S.S. Ad Astra*, *Brother's Keeper*, and *The Illusion: Syntax Error*
	 *      with two focused buttons: "Watch Music Video" and "Browse Music Videos".
	 *   3. Official Music Videos Shelf (6 Widescreen 16:9 Cards):
	 *      One-click widescreen cards across Engine Room Records bands—including
	 *      multi-edition badges for songs offering Retro VHS, 35mm Film, and
	 *      Widescreen cuts—paired with a direct link to `/videos`.
	 *   4. Featured Albums & Story Playlists (6 Square Album Covers + 3 Story Suites):
	 *      Clean album-cover grid with instant hover/tap play buttons, followed by
	 *      the three official narrative playlists.
	 *   5. Explore by Band & Companion Experiences:
	 *      All 8 Engine Room Records bands in a clean 4-column grid, plus a calm
	 *      3-card footer row for The Listening Room Radio, Book Reader, and Backstage.
	 * ============================================================================
	 */
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { player } from '#lib/player.svelte.js';
	import {
		allAlbums,
		allArtists,
		buildMusicVideoQueueItem,
		catalogStats,
		formatAlbumQueue,
		getMusicVideos
	} from '#lib/data/musicData.js';
	import { getAllCuratedPlaylists, getCuratedPlaylistBySlug } from '#lib/playlists.svelte.js';

	// Reactive catalog state: starts with build-time `allAlbums` and refreshes from
	// live `catalog.json` inside `onMount` when online.
	let currentCatalog = $state(allAlbums);
	let savedSession = $state(/** @type {any} */ (null));
	let homeQuery = $state('');
	let activeHeroIdx = $state(0);

	// Derive all deduplicated Music Videos & official Story Playlists
	let allMusicVideos = $derived(getMusicVideos(currentCatalog));
	let storyPlaylists = $derived(getAllCuratedPlaylists(currentCatalog));

	// Dynamic time-of-day greeting computed from the visitor's local 24-hour clock
	let timeGreeting = $derived.by(() => {
		const hour = new Date().getHours();
		if (hour < 12) return 'Good morning, Listener';
		if (hour < 18) return 'Good afternoon, Listener';
		return 'Good evening, Listener';
	});

	// Three calm, high-impact hero spotlights (zero 7-tab wall, zero 28-thumbnail clutter!)
	const HERO_SPOTLIGHT_SPECS = [
		{
			id: 'ad-astra-movie',
			pill: '5-Chapter Feature Video',
			badge: 'Feature Music Video • 5 Chapters • 42:11',
			kind: 'playlist',
			playlistSlug: 'ad-astra-evolution',
			title: 'From Blueprints to the Stars: The U.S.S. Ad Astra',
			artist: 'The Stardust Engine',
			artistSlug: 'the-stardust-engine',
			summary:
				"Follow the five-chapter starship evolution as one continuous widescreen music video—from Aunt Martha's Progress Street basement blueprints through the X-1 and X-2 prototypes, the wheelchair-accessible cruiser U.S.S. Ad Astra, and 65,000 fans aboard the flagship U.S.S. Aethelgard.",
			image:
				'https://assets.raggiesoft.com/raggiesoft-books/images/scenes/ad-astra/slides-x1-prototype/x1-03-night-liftoff-appalachian-ridge.jpg'
		},
		{
			id: 'brothers-keeper',
			pill: "Brother's Keeper",
			badge: 'Dual Video Editions • 35mm Film & Clean Cinema',
			kind: 'video',
			artistSlug: 'the-stardust-engine',
			albumSlug: '2008-our-own-frequency',
			trackSlug: 'brother-s-keeper',
			showId: '1990-35mm-film',
			title: "Brother's Keeper",
			artist: 'The Stardust Engine',
			summary:
				"Ryan and Cassidy introduce the most candid, personal song their family ever wrote before stepping into ten heartfelt 35mm film and clean cinema scenes from Star City General Hospital and Aunt Martha's Progress Street farmhouse.",
			image:
				'https://assets.raggiesoft.com/raggiesoft-books/images/scenes/stardust-engine/slides-1990-brothers-keeper-35mm/bk90-07-unbolted-armrest-acoustic-piano-duet.jpg'
		},
		{
			id: 'syntax-error',
			pill: 'The Illusion: Syntax Error',
			badge: 'Official Music Video • 20 Synchronized Scenes',
			kind: 'video',
			artistSlug: 'crimson-node',
			albumSlug: '2002-crimson-node',
			trackSlug: 'the-illusion-syntax-error',
			showId: '',
			title: 'The Illusion: Syntax Error',
			artist: 'Crimson Node',
			summary:
				'Experience Crimson Node’s signature twenty-scene widescreen music video synchronized beat-for-beat with karaoke sing-along lyrics.',
			image: ''
		}
	];

	// Hydrate hero spotlights with live catalog artwork & playable objects
	let heroSpotlights = $derived.by(() => {
		return HERO_SPOTLIGHT_SPECS.map((spec) => {
			if (spec.kind === 'playlist' && spec.playlistSlug) {
				const pl = getCuratedPlaylistBySlug(spec.playlistSlug, currentCatalog);
				return {
					...spec,
					playlist: pl,
					videoEntry: null,
					posterUrl:
						spec.image ||
						pl?.tracks?.[0]?.stageMedia?.[0]?.src ||
						pl?.socialPreview ||
						'https://music.raggiesoft.com/og-image.jpg'
				};
			}
			const matchedVideo = allMusicVideos.find(
				(v) =>
					v.artistSlug === spec.artistSlug &&
					v.album.slug === spec.albumSlug &&
					v.track.slug === spec.trackSlug
			);
			const matchedEdition =
				matchedVideo?.editions.find((e) => e.id === spec.showId) || matchedVideo?.editions[0];
			return {
				...spec,
				playlist: null,
				videoEntry: matchedVideo || null,
				posterUrl:
					spec.image ||
					matchedEdition?.thumbnailUrl ||
					matchedVideo?.album.socialPreview ||
					'https://music.raggiesoft.com/og-image.jpg'
			};
		});
	});

	let activeHero = $derived(heroSpotlights[activeHeroIdx] || heroSpotlights[0]);

	// Curated 6-card Music Videos shelf representing distinct styles & bands across the label
	const FEATURED_VIDEO_TARGETS = [
		{
			artistSlug: 'the-stardust-engine',
			albumSlug: '1987-electric-color',
			trackSlug: 'electric-color',
			preferredEditionId: 'apex-1987-vhs-4x3'
		},
		{
			artistSlug: 'the-stardust-engine',
			albumSlug: '2008-our-own-frequency',
			trackSlug: 'brother-s-keeper',
			preferredEditionId: '1990-35mm-film'
		},
		{
			artistSlug: 'the-stardust-engine',
			albumSlug: '2011-starfield-calibration',
			trackSlug: 'the-stardust-engine',
			preferredEditionId: 'starfield-calibration'
		},
		{
			artistSlug: 'the-stardust-engine',
			albumSlug: '2016-live-at-the-crucible',
			trackSlug: 'escape-velocity-ad-astra',
			preferredEditionId: ''
		},
		{
			artistSlug: 'crimson-node',
			albumSlug: '2002-crimson-node',
			trackSlug: 'the-illusion-syntax-error',
			preferredEditionId: ''
		},
		{
			artistSlug: 'the-paper-wall',
			albumSlug: '2001-static-and-silence-book-2',
			trackSlug: 'airside-sanctuary',
			preferredEditionId: ''
		}
	];

	let featuredMusicVideos = $derived.by(() => {
		/** @type {Array<{ video: import('#lib/data/musicData.js').MusicVideoEntry, edition: import('#lib/data/musicData.js').MusicVideoEdition }>} */
		const picks = [];
		for (const target of FEATURED_VIDEO_TARGETS) {
			const v = allMusicVideos.find(
				(item) =>
					item.artistSlug === target.artistSlug &&
					item.album.slug === target.albumSlug &&
					item.track.slug === target.trackSlug
			);
			if (!v) continue;
			const ed =
				v.editions.find((e) => e.id === target.preferredEditionId) || v.editions[0];
			picks.push({ video: v, edition: ed });
		}
		return picks;
	});

	// Curated 6-album shelf representing flagship releases across Engine Room Records bands
	const FEATURED_ALBUM_SLUGS = [
		'1987-electric-color',
		'1997-hard-reset',
		'2016-live-at-the-crucible',
		'2002-crimson-node',
		'2001-static-and-silence-book-1',
		'2017-silver-gauntlet-of-aethel-book-i'
	];

	let featuredAlbumsShelf = $derived.by(() => {
		/** @type {import('#lib/data/musicData.js').Album[]} */
		const resolved = [];
		for (const slug of FEATURED_ALBUM_SLUGS) {
			const found = currentCatalog.find((a) => a.slug === slug && a.status !== 'coming-soon');
			if (found) resolved.push(found);
		}
		// Fill up to 6 if any slug wasn't found
		if (resolved.length < 6) {
			for (const alb of currentCatalog) {
				if (resolved.length >= 6) break;
				if (alb.status !== 'coming-soon' && !resolved.some((r) => r.id === alb.id)) {
					resolved.push(alb);
				}
			}
		}
		return resolved;
	});

	// Per-artist Music Video counts so every Band card shows both Releases and Videos!
	let videoCountByArtist = $derived.by(() => {
		/** @type {Record<string, number>} */
		const counts = {};
		for (const v of allMusicVideos) {
			counts[v.artistSlug] = (counts[v.artistSlug] || 0) + 1;
		}
		return counts;
	});

	// Instant inline search across Songs, Music Videos, Albums, and Lyrics (shown only while typing)
	let quickSearchResults = $derived.by(() => {
		const q = homeQuery.trim().toLowerCase();
		if (!q) return [];
		/** @type {Array<{ album: any, track: any, hasVideo: boolean, score: number }>} */
		const hits = [];
		for (const alb of currentCatalog) {
			for (const tr of alb.tracks || []) {
				const titleHit = (tr.title || '').toLowerCase().includes(q);
				const artistHit = (alb.artist || '').toLowerCase().includes(q);
				const albumHit = (alb.title || '').toLowerCase().includes(q);
				const lyricHit = Boolean(tr.lyrics && tr.lyrics.toLowerCase().includes(q));
				if (titleHit || artistHit || albumHit || lyricHit) {
					const hasVideo = Array.isArray(tr.stageMedia) && tr.stageMedia.length > 0;
					let score = 0;
					if (titleHit) score += 10;
					if (hasVideo) score += 4;
					if (tr.vttUrl) score += 3;
					if (tr.isPlayable) score += 2;
					if (lyricHit) score += 1;
					hits.push({ album: alb, track: tr, hasVideo, score });
				}
			}
		}
		return hits.sort((a, b) => b.score - a.score).slice(0, 6);
	});

	/**
	 * Launches the active Hero Spotlight straight into Full-Screen Music Video playback.
	 */
	function launchActiveHero() {
		const spot = activeHero;
		if (!spot) return;
		if (spot.playlist?.tracks?.length) {
			player.launchStoryCinemaQueue(spot.playlist.tracks, 0, 0, true);
			return;
		}
		if (spot.videoEntry) {
			const item = buildMusicVideoQueueItem(spot.videoEntry, spot.showId || '');
			player.launchStoryCinemaQueue([item], 0, 0, true);
		}
	}

	/**
	 * Launches a card from the Featured Music Videos shelf inside the full Music Videos queue.
	 *
	 * @param {import('#lib/data/musicData.js').MusicVideoEntry} video
	 * @param {string} [editionId='']
	 */
	function watchShelfMusicVideo(video, editionId = '') {
		const queue = allMusicVideos.map((v) =>
			v.key === video.key ? buildMusicVideoQueueItem(v, editionId) : buildMusicVideoQueueItem(v)
		);
		const idx = Math.max(
			0,
			allMusicVideos.findIndex((v) => v.key === video.key)
		);
		player.launchStoryCinemaQueue(queue, idx, 0, true);
	}

	/**
	 * Plays an album from Track 1 (preserving continuous playback if the same recording is active).
	 *
	 * @param {import('#lib/data/musicData.js').Album} album
	 */
	function playAlbum(album) {
		const queue = formatAlbumQueue(album);
		if (queue.length === 0) return;
		const currentIsrc = (player.currentTrack.isrc || '').trim().toUpperCase();
		let startIdx = 0;
		if (currentIsrc) {
			const matchIdx = queue.findIndex(
				(t) => (t.isrc || '').trim().toUpperCase() === currentIsrc
			);
			if (matchIdx !== -1) startIdx = matchIdx;
		}
		player.loadQueue(queue, startIdx, true);
	}

	/**
	 * Plays a search-result song (opening the full-screen stage if `openStage` is true).
	 *
	 * @param {any} album
	 * @param {any} track
	 * @param {boolean} [openStage=false]
	 */
	function playSearchHit(album, track, openStage = false) {
		if (!album || !track?.isPlayable) return;
		const queue = formatAlbumQueue(album);
		const idx = queue.findIndex(
			(item) => item.id === track.id || (item.isrc && item.isrc === track.isrc)
		);
		if (idx === -1) return;
		if (openStage) {
			player.launchStoryCinemaQueue(queue, idx, 0, true);
		} else {
			player.loadQueue(queue, idx, true);
		}
	}

	/**
	 * Resumes the listener's previous audio session in one click.
	 */
	function handleResumeSession() {
		player.resumeLastSession();
		savedSession = player.getSavedSession();
	}

	/**
	 * Hands off companion links natively when running inside `ListeningRoom.exe` on Windows.
	 *
	 * @param {MouseEvent} event
	 * @param {'books' | 'backstage'} property
	 */
	function handleCompanionClick(event, property) {
		if (typeof window === 'undefined') return;
		const wv = /** @type {any} */ (window).chrome?.webview;
		if (wv && typeof wv.postMessage === 'function') {
			event.preventDefault();
			if (property === 'books') {
				wv.postMessage({ type: 'OPEN_IN_BOOK_READER', bookSlug: '', partPath: '' });
			} else {
				wv.postMessage({ type: 'OPEN_IN_BACKSTAGE', slug: '' });
			}
		}
	}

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
				// Retain bundled offline catalog
			});
	});
</script>

<svelte:head>
	<title>The Listening Room | Music, Music Videos &amp; Sing-Along Lyrics</title>
	<meta
		name="description"
		content="Stream {catalogStats.albumCount} Engine Room Records albums, watch official Music Videos, and sing along with synchronized lyrics in The Listening Room."
	/>
	<link rel="canonical" href="https://music.raggiesoft.com/" />

	<!-- Open Graph / Facebook -->
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="The Listening Room — Engine Room Records" />
	<meta property="og:url" content="https://music.raggiesoft.com/" />
	<meta property="og:title" content="The Listening Room — Music &amp; Official Music Videos" />
	<meta
		property="og:description"
		content="Stream {catalogStats.albumCount} Engine Room Records albums, watch official Music Videos, and sing along with synchronized lyrics in The Listening Room."
	/>
	<meta property="og:image" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta property="og:image:secure_url" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta
		property="og:image:alt"
		content="The Listening Room — Music &amp; Official Music Videos Hub by Engine Room Records"
	/>

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:site" content="@RaggieSoft" />
	<meta name="twitter:title" content="The Listening Room — Music &amp; Official Music Videos" />
	<meta
		name="twitter:description"
		content="Stream {catalogStats.albumCount} Engine Room Records albums, watch official Music Videos, and sing along with synchronized lyrics in The Listening Room."
	/>
	<meta name="twitter:image" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta
		name="twitter:image:alt"
		content="The Listening Room — Music &amp; Official Music Videos Hub by Engine Room Records"
	/>
</svelte:head>

<div class="space-y-12">
	<!-- =================================================================== -->
	<!-- 1. CLEAN WELCOME HEADER + INLINE CONTINUE LISTENING & SEARCH        -->
	<!-- =================================================================== -->
	<section class="space-y-4">
		<div class="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
			<div>
				<p class="text-xs font-bold tracking-widest text-blue-400 uppercase">
					{timeGreeting}
				</p>
				<h1 class="mt-0.5 text-3xl font-black tracking-tight text-white sm:text-4xl">
					The Listening Room
				</h1>
				<p class="mt-1 text-xs text-slate-400 sm:text-sm">
					Stream full albums, watch official music videos, and sing along across {currentCatalog.length}
					Engine Room Records releases.
				</p>
			</div>

			{#if savedSession?.track?.audioUrl}
				<!-- Compact Inline Continue-Listening Pill (Shown only when a saved session exists) -->
				<div
					class="flex items-center justify-between gap-3 rounded-2xl border border-blue-500/30 bg-slate-900/85 px-3.5 py-2.5 shadow-lg lg:max-w-md"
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
								Continue Listening
							</span>
							<p class="truncate text-xs font-bold text-white sm:text-sm">
								{savedSession.track.title}
								<span class="font-normal text-slate-400">&bull; {savedSession.track.artist}</span>
							</p>
						</div>
					</div>
					<button
						type="button"
						onclick={handleResumeSession}
						class="shrink-0 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
					>
						▶ Resume
					</button>
				</div>
			{/if}
		</div>

		<!-- Sleek Unified Search Bar -->
		<div>
			<label for="home-search-input" class="sr-only">
				Search songs, music videos, bands, albums, or lyrics
			</label>
			<div class="relative">
				<div
					class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400"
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
					id="home-search-input"
					type="search"
					bind:value={homeQuery}
					placeholder="Search any song, music video, band, or lyric..."
					class="w-full rounded-2xl border border-slate-800 bg-slate-900/80 py-3 pr-16 pl-11 text-sm text-white placeholder-slate-400 transition-colors focus:border-blue-500 focus:bg-slate-950 focus:ring-1 focus:ring-blue-500 focus:outline-none"
				/>
				{#if homeQuery}
					<button
						type="button"
						onclick={() => (homeQuery = '')}
						class="absolute inset-y-0 right-0 px-4 text-xs font-bold text-slate-400 hover:text-white"
					>
						Clear
					</button>
				{/if}
			</div>

			{#if homeQuery.trim()}
				{#if quickSearchResults.length > 0}
					<div class="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
						{#each quickSearchResults as hit (hit.album.id + '::' + hit.track.id)}
							<div
								class="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/95 p-2.5 transition-colors hover:border-blue-500/40"
							>
								<div class="flex min-w-0 items-center gap-3">
									<img
										src={hit.album.artwork}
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
												artist: hit.album.artistSlug,
												album: hit.album.slug,
												track: hit.track.slug
											})}
											class="block truncate text-xs font-bold text-white hover:text-blue-300 hover:underline sm:text-sm"
										>
											{hit.track.title}{hit.track.version ? ` (${hit.track.version})` : ''}
										</a>
										<p class="truncate text-[11px] text-slate-400">
											{hit.album.artist} &bull; {hit.album.title}
										</p>
									</div>
								</div>

								<div class="flex shrink-0 items-center gap-1.5">
									{#if hit.track.isPlayable}
										{#if hit.hasVideo}
											<button
												type="button"
												onclick={() => playSearchHit(hit.album, hit.track, true)}
												class="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-rose-500"
											>
												▶ Video
											</button>
										{/if}
										<button
											type="button"
											onclick={() => playSearchHit(hit.album, hit.track, false)}
											class="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-blue-500"
										>
											▶ Play
										</button>
									{/if}
								</div>
							</div>
						{/each}
					</div>
				{:else}
					<p class="mt-2.5 text-xs text-slate-400">
						No matches for "{homeQuery.trim()}". Try browsing
						<a href={resolve('/discography')} class="font-semibold text-blue-400 underline">
							All Albums
						</a>
						or
						<a href={resolve('/videos')} class="font-semibold text-rose-300 underline">
							Music Videos
						</a>.
					</p>
				{/if}
			{/if}
		</div>
	</section>

	<!-- =================================================================== -->
	<!-- 2. FEATURED MUSIC VIDEO SPOTLIGHT (CLEAN 2-BUTTON HERO)             -->
	<!-- =================================================================== -->
	{#if activeHero}
		<section
			aria-labelledby="home-hero-heading"
			class="overflow-hidden rounded-3xl border border-slate-800/90 bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-rose-950/30 p-5 shadow-2xl sm:p-7"
		>
			<div class="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center lg:gap-8">
				<!-- Left 7 Columns: Clean Widescreen 16:9 Frame -->
				<div class="lg:col-span-7">
					<div
						class="group relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 shadow-2xl"
					>
						<img
							src={activeHero.posterUrl}
							alt="{activeHero.title} — {activeHero.artist}"
							width="1280"
							height="720"
							fetchpriority="high"
							decoding="async"
							class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
						/>
						<div
							class="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/15 to-transparent"
						></div>

						<button
							type="button"
							onclick={launchActiveHero}
							class="absolute inset-0 flex items-center justify-center focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-400 focus-visible:ring-inset"
							aria-label="Watch {activeHero.title} by {activeHero.artist}"
						>
							<span
								class="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600/95 text-white shadow-2xl shadow-rose-600/50 transition-transform group-hover:scale-110"
							>
								<svg
									class="h-7 w-7 translate-x-0.5 fill-current"
									viewBox="0 0 24 24"
									aria-hidden="true"
								>
									<path d="M8 5v14l11-7z" />
								</svg>
							</span>
						</button>
					</div>
				</div>

				<!-- Right 5 Columns: Calm Spotlight Details & 2 Clear Actions -->
				<div class="flex flex-col justify-between space-y-5 lg:col-span-5">
					<!-- Clean 3-Pill Spotlight Switcher -->
					<div
						class="flex flex-wrap items-center gap-1.5"
						role="tablist"
						aria-label="Featured Music Video Spotlights"
					>
						{#each heroSpotlights as spot, idx (spot.id)}
							<button
								type="button"
								role="tab"
								aria-selected={activeHeroIdx === idx}
								onclick={() => (activeHeroIdx = idx)}
								class="rounded-full border px-3 py-1 text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 {activeHeroIdx ===
								idx
									? 'border-rose-400 bg-rose-600 text-white'
									: 'border-slate-700/80 bg-slate-950/70 text-slate-300 hover:border-rose-400/50 hover:text-white'}"
							>
								{spot.pill}
							</button>
						{/each}
					</div>

					<div class="space-y-2.5">
						<span
							class="inline-block rounded-full border border-rose-500/40 bg-rose-950/70 px-3 py-0.5 text-[11px] font-extrabold tracking-wider text-rose-200 uppercase"
						>
							{activeHero.badge}
						</span>

						<h2
							id="home-hero-heading"
							class="text-2xl font-black tracking-tight text-white sm:text-3xl"
						>
							{activeHero.title}
						</h2>

						<p class="text-sm font-bold text-rose-300">
							<a
								href={resolve('/[artist]', { artist: activeHero.artistSlug })}
								class="hover:underline"
							>
								{activeHero.artist}
							</a>
						</p>

						<p class="text-sm leading-relaxed text-slate-300">
							{activeHero.summary}
						</p>
					</div>

					<!-- Strictly 2 Clear Buttons: Watch Now + Browse Music Videos -->
					<div class="flex flex-wrap items-center gap-3 pt-1">
						<button
							type="button"
							onclick={launchActiveHero}
							class="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-rose-600/30 transition-all hover:bg-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
						>
							<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
								<path d="M8 5v14l11-7z" />
							</svg>
							<span>Watch Music Video</span>
						</button>

						<a
							href={resolve('/videos')}
							class="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-sm font-bold text-slate-100 transition-colors hover:border-rose-400/60 hover:bg-slate-800 hover:text-white"
						>
							<span>All Music Videos ({allMusicVideos.length}) &rarr;</span>
						</a>
					</div>
				</div>
			</div>
		</section>
	{/if}

	<!-- =================================================================== -->
	<!-- 3. OFFICIAL MUSIC VIDEOS SHELF (6 CLEAN WIDESCREEN CARDS)           -->
	<!-- =================================================================== -->
	{#if featuredMusicVideos.length > 0}
		<section aria-labelledby="home-music-videos-heading" class="space-y-4">
			<div class="flex flex-wrap items-end justify-between gap-2">
				<div>
					<h2
						id="home-music-videos-heading"
						class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
					>
						Official Music Videos
					</h2>
					<p class="mt-0.5 text-xs text-slate-400 sm:text-sm">
						Watch illustrated music videos with synchronized sing-along lyrics and retro VHS &amp;
						35mm editions
					</p>
				</div>
				<a
					href={resolve('/videos')}
					class="text-xs font-bold text-rose-300 transition-colors hover:text-rose-200 sm:text-sm"
				>
					See All {allMusicVideos.length} Music Videos &rarr;
				</a>
			</div>

			<div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
				{#each featuredMusicVideos as { video, edition } (video.key)}
					<article
						class="group flex flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/65 shadow-lg transition-all hover:border-rose-500/45 hover:bg-slate-900"
					>
						<div class="relative aspect-video w-full overflow-hidden bg-slate-950">
							<img
								src={edition.thumbnailUrl}
								alt="Music video scene from {video.title} by {video.artist}"
								width="640"
								height="360"
								loading="lazy"
								decoding="async"
								class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
							/>
							<div
								class="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-transparent"
							></div>

							<div class="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
								{#if edition.aspect === '4:3'}
									<span
										class="rounded-md border border-amber-400/60 bg-amber-950/90 px-2 py-0.5 text-[10px] font-extrabold text-amber-200 backdrop-blur-md"
									>
										Retro VHS
									</span>
								{/if}
								{#if video.editions.length > 1}
									<span
										class="rounded-md border border-indigo-400/60 bg-indigo-950/90 px-2 py-0.5 text-[10px] font-extrabold text-indigo-200 backdrop-blur-md"
									>
										{video.editions.length} Video Cuts
									</span>
								{:else}
									<span
										class="rounded-md border border-slate-700/80 bg-slate-950/85 px-2 py-0.5 text-[10px] font-extrabold text-rose-200 backdrop-blur-md"
									>
										{edition.sceneCount} Scenes
									</span>
								{/if}
							</div>

							<span
								class="absolute right-2.5 bottom-2.5 rounded bg-black/85 px-2 py-0.5 font-mono text-[11px] font-bold text-white"
							>
								{video.duration}
							</span>

							<button
								type="button"
								onclick={() => watchShelfMusicVideo(video, edition.id)}
								class="absolute inset-0 flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-inset"
								aria-label="Watch {video.title} Music Video by {video.artist}"
							>
								<span
									class="flex h-11 w-11 items-center justify-center rounded-full bg-rose-600/95 text-white shadow-xl shadow-rose-600/40 transition-transform group-hover:scale-110"
								>
									<svg
										class="h-5 w-5 translate-x-0.5 fill-current"
										viewBox="0 0 24 24"
										aria-hidden="true"
									>
										<path d="M8 5v14l11-7z" />
									</svg>
								</span>
							</button>
						</div>

						<div class="flex flex-1 flex-col justify-between p-4">
							<div>
								<h3 class="truncate text-sm font-extrabold text-white sm:text-base">
									<a
										href={resolve('/[artist]/[album]/[track]', {
											artist: video.artistSlug,
											album: video.album.slug,
											track: video.track.slug
										})}
										class="transition-colors hover:text-rose-300"
									>
										{video.title}{video.versionLabel ? ` (${video.versionLabel})` : ''}
									</a>
								</h3>
								<p class="mt-0.5 truncate text-xs text-slate-400">
									<a
										href={resolve('/[artist]', { artist: video.artistSlug })}
										class="font-semibold text-slate-300 hover:text-white hover:underline"
									>
										{video.artist}
									</a>
									<span> &bull; {video.album.title}</span>
								</p>
							</div>
						</div>
					</article>
				{/each}
			</div>
		</section>
	{/if}

	<!-- =================================================================== -->
	<!-- 4. FEATURED ALBUMS & STORY PLAYLISTS                                -->
	<!-- =================================================================== -->
	<section aria-labelledby="home-albums-heading" class="space-y-6">
		<div class="flex flex-wrap items-end justify-between gap-2">
			<div>
				<h2
					id="home-albums-heading"
					class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
				>
					Featured Albums
				</h2>
				<p class="mt-0.5 text-xs text-slate-400 sm:text-sm">
					Full studio albums, rock operas, and live stadium concerts in High Quality audio
				</p>
			</div>
			<a
				href={resolve('/discography')}
				class="text-xs font-bold text-blue-400 transition-colors hover:text-blue-300 sm:text-sm"
			>
				Browse All {currentCatalog.length} Albums &rarr;
			</a>
		</div>

		<!-- Clean 6-Cover Square Album Shelf -->
		<div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
			{#each featuredAlbumsShelf as album (album.id)}
				<article
					class="group flex flex-col rounded-2xl border border-slate-800/80 bg-slate-900/60 p-3 transition-all hover:border-blue-500/45 hover:bg-slate-900"
				>
					<div class="relative aspect-square w-full overflow-hidden rounded-xl bg-slate-950">
						<a
							href={resolve('/[artist]/[album]', {
								artist: album.artistSlug,
								album: album.slug
							})}
							class="block h-full w-full"
						>
							<img
								src={album.artwork}
								alt="Cover artwork for {album.title} by {album.artist}"
								width="300"
								height="300"
								loading="lazy"
								decoding="async"
								class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
							/>
						</a>
						<button
							type="button"
							onclick={() => playAlbum(album)}
							class="absolute right-2 bottom-2 flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/40 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							aria-label="Play {album.title} by {album.artist}"
						>
							<svg class="h-4 w-4 translate-x-0.5 fill-current" viewBox="0 0 24 24">
								<path d="M8 5v14l11-7z" />
							</svg>
						</button>
					</div>

					<div class="mt-2.5 min-w-0">
						<h3 class="truncate text-xs font-extrabold text-white sm:text-sm" title={album.title}>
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
						<p class="mt-0.5 truncate text-[11px] text-slate-400">
							<a
								href={resolve('/[artist]', { artist: album.artistSlug })}
								class="hover:text-slate-200 hover:underline"
							>
								{album.artist}
							</a>
						</p>
					</div>
				</article>
			{/each}
		</div>

		<!-- Compact 3-Card Official Story Playlists Strip -->
		{#if storyPlaylists.length > 0}
			<div class="space-y-3 pt-2">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h3 class="text-base font-extrabold tracking-tight text-white sm:text-lg">
						Curated Story Playlists
					</h3>
					<a
						href={resolve('/playlists')}
						class="text-xs font-bold text-blue-400 transition-colors hover:text-blue-300"
					>
						Playlists &amp; Custom Queue Builder &rarr;
					</a>
				</div>

				<div class="grid grid-cols-1 gap-3.5 md:grid-cols-3">
					{#each storyPlaylists as pl (pl.slug)}
						<div
							class="flex items-center justify-between gap-3.5 rounded-2xl border border-slate-800/90 bg-slate-900/65 p-3.5 transition-colors hover:border-amber-500/40 hover:bg-slate-900"
						>
							<a
								href={resolve('/playlists/[slug]', { slug: pl.slug })}
								class="flex min-w-0 flex-1 items-center gap-3.5"
							>
								<img
									src={pl.artwork}
									alt="Cover artwork for {pl.title}"
									width="64"
									height="64"
									loading="lazy"
									decoding="async"
									class="h-14 w-14 shrink-0 rounded-xl border border-slate-700/80 object-cover shadow-md"
								/>
								<div class="min-w-0">
									<span
										class="block text-[10px] font-extrabold tracking-wider text-amber-300 uppercase"
									>
										{pl.isStoryCinemaMovie ? '5-Chapter Video Movie' : `${pl.tracks.length} Songs`}
									</span>
									<p class="truncate text-sm font-extrabold text-white hover:text-amber-200">
										{pl.title}
									</p>
									<p class="truncate text-xs text-slate-400">{pl.formattedDuration}</p>
								</div>
							</a>

							<button
								type="button"
								onclick={() =>
									pl.isStoryCinemaMovie
										? player.launchStoryCinemaQueue(pl.tracks, 0, 0, true)
										: player.loadQueue(pl.tracks, 0, true)}
								class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full {pl.isStoryCinemaMovie
									? 'bg-rose-600 shadow-rose-600/30 hover:bg-rose-500'
									: 'bg-amber-500 text-slate-950 hover:bg-amber-400'} text-white shadow-md transition-transform hover:scale-105"
								aria-label="Play {pl.title}"
							>
								<svg class="h-4 w-4 translate-x-0.5 fill-current" viewBox="0 0 24 24">
									<path d="M8 5v14l11-7z" />
								</svg>
							</button>
						</div>
					{/each}
				</div>
			</div>
		{/if}
	</section>

	<!-- =================================================================== -->
	<!-- 5. EXPLORE BY BAND (8 ARTISTS) + RADIO & COMPANION STRIP            -->
	<!-- =================================================================== -->
	<section aria-labelledby="home-bands-heading" class="space-y-4">
		<div class="flex flex-wrap items-baseline justify-between gap-2">
			<h2
				id="home-bands-heading"
				class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
			>
				Bands of Engine Room Records
			</h2>
			<span class="text-xs text-slate-400">
				Select any band for albums, music videos, lyrics, and story history
			</span>
		</div>

		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
			{#each allArtists as band (band.slug)}
				{@const vidCount = videoCountByArtist[band.slug] || 0}
				<a
					href={resolve('/[artist]', { artist: band.slug })}
					class="group flex items-center justify-between rounded-2xl border border-slate-800/90 bg-slate-900/60 p-3.5 transition-all hover:border-blue-500/50 hover:bg-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
				>
					<div class="flex min-w-0 items-center gap-3">
						{#if band.logo}
							<img
								src={band.logo}
								alt="{band.name} emblem"
								width="44"
								height="44"
								loading="lazy"
								decoding="async"
								class="h-11 w-11 shrink-0 rounded-xl border border-slate-800 bg-slate-950 object-contain p-0.5 shadow-md"
							/>
						{:else}
							<div
								class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-700 to-indigo-700 font-bold text-white shadow-md"
							>
								{band.name.charAt(0)}
							</div>
						{/if}
						<div class="min-w-0">
							<h3 class="truncate text-sm font-bold text-white group-hover:text-blue-400">
								{band.name}
							</h3>
							<p class="truncate text-xs text-slate-400">
								{band.albumCount} {band.albumCount === 1 ? 'Album' : 'Albums'}{#if vidCount > 0}
									<span class="text-rose-300"> &bull; {vidCount} Videos</span>
								{:else}
									<span> &bull; {band.trackCount} Songs</span>
								{/if}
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

	<!-- Calm 3-Tile Radio & Companion Story Footer Row -->
	<section
		aria-label="Radio and Companion Story Experiences"
		class="grid grid-cols-1 gap-3.5 border-t border-slate-800/80 pt-8 md:grid-cols-3"
	>
		<a
			href={resolve('/radio')}
			class="group flex items-center justify-between gap-3.5 rounded-2xl border border-slate-800 bg-slate-900/65 p-4 transition-colors hover:border-red-500/45 hover:bg-slate-900"
		>
			<div class="min-w-0">
				<span class="flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-red-400 uppercase">
					<span class="h-2 w-2 rounded-full bg-red-500" aria-hidden="true"></span>
					<span>Non-Stop Broadcast</span>
				</span>
				<span class="mt-0.5 block truncate text-sm font-extrabold text-white group-hover:text-red-200">
					The Listening Room Radio
				</span>
				<span class="block truncate text-xs text-slate-400">
					Shuffle the catalog while keeping Rock Operas intact
				</span>
			</div>
			<span class="shrink-0 text-xs font-bold text-red-300 group-hover:text-white">
				Tune In &rarr;
			</span>
		</a>

		<a
			href="https://books.raggiesoft.com"
			onclick={(e) => handleCompanionClick(e, 'books')}
			class="group flex items-center justify-between gap-3.5 rounded-2xl border border-slate-800 bg-slate-900/65 p-4 transition-colors hover:border-teal-500/45 hover:bg-slate-900"
		>
			<div class="flex min-w-0 items-center gap-3">
				<img
					src="https://assets.raggiesoft.com/raggiesoft-books/images/pwa-icons/icon-192.png?v=20261207"
					alt="RaggieSoft Book Reader Icon"
					width="40"
					height="40"
					loading="lazy"
					decoding="async"
					class="h-10 w-10 shrink-0 rounded-xl object-cover shadow-md"
				/>
				<div class="min-w-0">
					<span class="block text-[10px] font-extrabold tracking-wider text-teal-400 uppercase">
						Ocean View Archives
					</span>
					<span class="block truncate text-sm font-extrabold text-white group-hover:text-teal-300">
						RaggieSoft Book Reader
					</span>
					<span class="block truncate text-xs text-slate-400">
						Read the novels connected to every band
					</span>
				</div>
			</div>
			<span class="shrink-0 text-xs font-bold text-teal-300 group-hover:text-white">
				Open &rarr;
			</span>
		</a>

		<a
			href="https://backstage.raggiesoft.com"
			onclick={(e) => handleCompanionClick(e, 'backstage')}
			class="group flex items-center justify-between gap-3.5 rounded-2xl border border-slate-800 bg-slate-900/65 p-4 transition-colors hover:border-rose-500/45 hover:bg-slate-900"
		>
			<div class="flex min-w-0 items-center gap-3">
				<img
					src="https://assets.raggiesoft.com/raggiesoft-backstage/images/pwa-icons/icon-192.png?v=20261207"
					alt="RaggieSoft Backstage Icon"
					width="40"
					height="40"
					loading="lazy"
					decoding="async"
					class="h-10 w-10 shrink-0 rounded-xl object-cover shadow-md"
				/>
				<div class="min-w-0">
					<span class="block text-[10px] font-extrabold tracking-wider text-rose-400 uppercase">
						Behind the Music
					</span>
					<span class="block truncate text-sm font-extrabold text-white group-hover:text-rose-300">
						RaggieSoft Backstage
					</span>
					<span class="block truncate text-xs text-slate-400">
						Bonus scenes and band story dossiers
					</span>
				</div>
			</div>
			<span class="shrink-0 text-xs font-bold text-rose-300 group-hover:text-white">
				Open &rarr;
			</span>
		</a>
	</section>
</div>
