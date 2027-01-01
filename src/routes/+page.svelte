<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/ (RaggieSoft Engine Room Home Hub)
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS (100-LEVEL GUIDE):
	 *   What is this file?
	 *     Because this `+page.svelte` sits directly inside `src/routes/`, SvelteKit
	 *     pre-renders and hydrates it as the root landing page (`/`) of **RaggieSoft
	 *     Engine Room** across both the web application (`music.raggiesoft.com`)
	 *     and the Windows/macOS desktop application (`ListeningRoom.exe`).
	 *
	 *   Why is this landing page organized into five calm, breathable shelves?
	 *     Visitors arriving at a music and Story Cinema hub should immediately spot
	 *     what to watch or stream within three seconds—without scrolling past tall
	 *     banner boxes, seven competing tabs, or six buttons per card:
	 *       1. Clean Welcome Header, Continue-Listening Pill & Instant Search:
	 *          A warm time-of-day greeting, `<h1>RaggieSoft Engine Room</h1>`, an inline
	 *          1-click Resume pill whenever a saved listening session exists, and a
	 *          unified instant search bar across songs, Story Cinema, albums, and lyrics.
	 *       2. Featured Story Cinema Hero (3 Curated Spotlights, 2 Clear Actions):
	 *          A widescreen `16:9` marquee spotlighting *From Blueprints to the Stars:
	 *          The U.S.S. Ad Astra*, *Brother's Keeper*, and *The Illusion: Syntax Error*
	 *          with two focused buttons: "Watch Story Cinema" and "All Story Cinema".
	 *       3. Official Story Cinema Shelf (6 Widescreen `16:9` Cards):
	 *          One-click widescreen cards across Engine Room Records bands—including
	 *          multi-edition badges for songs offering 1980s `4:3` VHS, 1990s 35mm
	 *          Film, and Widescreen cuts—paired with a direct link to `/story-cinema`.
	 *       4. Featured Albums & Story Playlists (6 Square Album Covers + 3 Story Suites):
	 *          Clean `1:1` album-cover grid with instant hover/tap play buttons,
	 *          followed by the three official Story Playlists.
	 *       5. Explore by Band & Companion Experiences:
	 *          All 8 Engine Room Records bands in a clean 4-column grid, plus a calm
	 *          3-tile footer row for Engine Room Radio, Book Reader, and Backstage.
	 *
	 *   Inputs & Outputs:
	 *     - Inputs: `allAlbums`, `allArtists`, `catalogStats`, `getMusicVideos(...)`,
	 *       `getAllCuratedPlaylists(...)`, and `player.checkSavedSession()`.
	 *     - Outputs: Semantic accessible HTML5 landmarks (`<section aria-labelledby>`),
	 *       complete OpenGraph (`<= 60` char `og:title`, `<= 155` char `og:description`)
	 *       and Twitter Card tags, and 1-click full-screen Story Cinema & album queues.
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
		fetchFreshCatalog,
		formatAlbumQueue,
		getMusicVideos,
		isSecondaryAlbumEdition
	} from '#lib/data/musicData.js';
	import {
		getAllCuratedPlaylists,
		getCuratedPlaylistBySlug,
		getSmartMoodMixes
	} from '#lib/playlists.svelte.js';

	// Svelte 5 `$state(...)` reactive variables: starts with build-time `allAlbums`
	// so static HTML prerendering succeeds immediately, then refreshes from the live
	// CDN `catalog.json` inside `onMount` when the listener is online.
	let currentCatalog = $state(allAlbums);
	let savedSession = $state(/** @type {any} */ (null));
	let homeQuery = $state('');
	let activeHeroIdx = $state(0);

	// Tracks per-spotlight fallback index (`spot.id` -> candidate index in `spot.posterCandidates`)
	// so if any widescreen hero plate fails to load (e.g., offline airplane mode or transient
	// CDN hiccup), the `<img onerror={...}>` handler steps cleanly through backup catalog/local
	// posters—and hides broken raw alt text if completely offline with zero images cached!
	let heroPosterStepById = $state(/** @type {Record<string, number>} */ ({}));

	// `$derived(...)` automatically recomputes deduplicated Story Cinema songs and
	// curated Story Playlists whenever `currentCatalog` updates.
	let allStoryCinema = $derived(getMusicVideos(currentCatalog));
	let storyPlaylists = $derived(getAllCuratedPlaylists(currentCatalog));
	let smartMoodMixes = $derived(
		getSmartMoodMixes(currentCatalog)
			.map((mix) => ({
				...mix,
				visibleTracks: player.filterTracksForOfflineMode(mix.tracks)
			}))
			.filter((mix) => mix.visibleTracks.length > 0)
	);

	/**
	 * Shuffles and launches one of the three dynamic Smart Mood Mixes
	 * (`Acoustic & Quiet Nights`, `Stadium Anthems`, `Instrumental & Focus`).
	 * @param {any} mix
	 */
	function launchSmartMoodMix(mix) {
		const pool = [...(mix.visibleTracks || mix.tracks || [])];
		if (pool.length === 0) return;
		for (let i = pool.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[pool[i], pool[j]] = [pool[j], pool[i]];
		}
		player.isShuffle = false;
		player.loadQueue(pool, 0, true, {
			queueKind: 'smartMix',
			sourceSlug: mix.id,
			collectionTitle: mix.title
		});
	}

	// Dynamic time-of-day greeting computed from the visitor's local 24-hour clock
	let timeGreeting = $derived.by(() => {
		const hour = new Date().getHours();
		if (hour < 12) return 'Good morning, Listener';
		if (hour < 18) return 'Good afternoon, Listener';
		return 'Good evening, Listener';
	});

	// Three calm, high-impact Story Cinema hero spotlights
	const HERO_SPOTLIGHT_SPECS = [
		{
			id: 'ad-astra-movie',
			pill: '5-Chapter Story Cinema™',
			badge: 'Story Cinema™ Feature • 5 Chapters • 42:11',
			kind: 'playlist',
			playlistSlug: 'ad-astra-evolution',
			title: 'From Blueprints to the Stars: The U.S.S. Ad Astra',
			artist: 'The Stardust Engine',
			artistSlug: 'the-stardust-engine',
			summary:
				"Follow the five-chapter starship evolution as one continuous Story Cinema™ feature—from Aunt Martha's Progress Street basement blueprints through the X-1 and X-2 prototypes, the wheelchair-accessible cruiser U.S.S. Ad Astra, and 65,000 fans aboard the flagship U.S.S. Aethelgard.",
			image: ''
		},
		{
			id: 'brothers-keeper',
			pill: "Brother's Keeper",
			badge: 'Dual Story Cinema™ • 35mm Film & Widescreen Cinema',
			kind: 'video',
			artistSlug: 'the-stardust-engine',
			albumSlug: '2008-our-own-frequency',
			trackSlug: 'brother-s-keeper',
			showId: '1990-35mm-film',
			title: "Brother's Keeper",
			artist: 'The Stardust Engine',
			summary:
				"Ryan and Cassidy introduce the most candid, personal song their family ever wrote before stepping into heartfelt 1990s 35mm film and widescreen Story Cinema™ scenes from Star City General Hospital and Aunt Martha's Progress Street farmhouse.",
			image: ''
		},
		{
			id: 'syntax-error',
			pill: 'The Illusion: Syntax Error',
			badge: 'Story Cinema™ • Official Edition',
			kind: 'video',
			artistSlug: 'crimson-node',
			albumSlug: '2002-crimson-node',
			trackSlug: 'the-illusion-syntax-error',
			showId: '',
			title: 'The Illusion: Syntax Error',
			artist: 'Crimson Node',
			summary:
				'Experience Crimson Node’s signature widescreen Story Cinema™ presentation synchronized beat-for-beat with sing-along lyrics.',
			image: ''
		}
	];

	/**
	 * Builds an ordered, deduplicated list of candidate poster URLs for a hero spotlight
	 * so runtime `onerror` recovery always has verified catalog and app-shell fallbacks.
	 *
	 * @param {Array<string | undefined | null>} urls
	 * @returns {string[]}
	 */
	function uniquePosterUrls(urls) {
		/** @type {string[]} */
		const out = [];
		for (const raw of urls) {
			const clean = typeof raw === 'string' ? raw.trim() : '';
			if (clean && !out.includes(clean)) {
				out.push(clean);
			}
		}
		return out;
	}

	// Hydrate hero spotlights with live catalog artwork, multi-step fallback URLs & playable objects
	let heroSpotlights = $derived.by(() => {
		return HERO_SPOTLIGHT_SPECS.map((spec) => {
			if (spec.kind === 'playlist' && spec.playlistSlug) {
				const pl = getCuratedPlaylistBySlug(spec.playlistSlug, currentCatalog);
				const posterCandidates = uniquePosterUrls([
					spec.image,
					pl?.socialPreview,
					pl?.artwork,
					'/og-image.jpg'
				]);
				const step = heroPosterStepById[spec.id] ?? 0;
				return {
					...spec,
					playlist: pl,
					videoEntry: null,
					posterCandidates,
					posterExhausted: step >= posterCandidates.length,
					posterUrl: posterCandidates[Math.min(step, posterCandidates.length - 1)] || '/og-image.jpg'
				};
			}
			const matchedCinema = allStoryCinema.find(
				(v) =>
					v.artistSlug === spec.artistSlug &&
					v.album.slug === spec.albumSlug &&
					v.track.slug === spec.trackSlug
			);
			const matchedEdition =
				matchedCinema?.editions.find((e) => e.id === spec.showId) || matchedCinema?.editions[0];
			const posterCandidates = uniquePosterUrls([
				spec.image,
				matchedEdition?.thumbnailUrl,
				matchedCinema?.album.socialPreview,
				matchedCinema?.album.artwork,
				'/og-image.jpg'
			]);
			const step = heroPosterStepById[spec.id] ?? 0;
			return {
				...spec,
				playlist: null,
				videoEntry: matchedCinema || null,
				posterCandidates,
				posterExhausted: step >= posterCandidates.length,
				posterUrl: posterCandidates[Math.min(step, posterCandidates.length - 1)] || '/og-image.jpg'
			};
		});
	});

	/**
	 * Advances a Hero Spotlight to its next backup poster URL whenever an image request fails,
	 * preventing WebKit/Chromium from rendering raw broken-image `alt` text inside the marquee.
	 *
	 * @param {{ id: string, posterCandidates: string[] }} spot
	 */
	function handleHeroPosterError(spot) {
		if (!spot?.id) return;
		const currentStep = heroPosterStepById[spot.id] ?? 0;
		if (currentStep < spot.posterCandidates.length) {
			heroPosterStepById = {
				...heroPosterStepById,
				[spot.id]: currentStep + 1
			};
		}
	}

	// Active spotlight currently selected in the 3-pill hero tablist
	let activeHero = $derived(heroSpotlights[activeHeroIdx] || heroSpotlights[0]);

	// Curated 6-card Story Cinema shelf representing distinct visual styles & bands across the label
	const FEATURED_CINEMA_TARGETS = [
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
			artistSlug: 'the-stardust-engine',
			albumSlug: '1987-electric-color',
			trackSlug: 'light-up-the-night',
			preferredEditionId: 'apex-1987-vhs-4x3'
		}
	];

	// Match each target specification against `allStoryCinema` so thumbnails & durations stay live
	let featuredStoryCinema = $derived.by(() => {
		/** @type {Array<{ video: import('#lib/data/musicData.js').MusicVideoEntry, edition: import('#lib/data/musicData.js').MusicVideoEdition }>} */
		const picks = [];
		for (const target of FEATURED_CINEMA_TARGETS) {
			const v = allStoryCinema.find(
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

	// Curated 6-album shelf representing 100%-completed flagship releases across Engine Room Records bands!
	// Strict Rule: If even 1 track on an album is still "In Studio" (`!isPlayable`), that album is NEVER
	// permitted in Featured Albums.
	const FEATURED_ALBUM_SLUGS = [
		'2015-reignition',
		'1997-hard-reset',
		'2003-eleventh-child-book-1',
		'2002-crimson-node',
		'2001-static-and-silence-book-1',
		'1992-runebreaker-ost'
	];

	/**
	 * Returns `true` strictly when an album is a primary release (not a single-disc sub-edition)
	 * AND 100% of its tracks are completed and playable (`0` "In Studio" tracks remaining).
	 *
	 * @param {any} alb
	 * @returns {boolean}
	 */
	function isCompletedPrimaryAlbum(alb) {
		if (!alb || alb.status === 'coming-soon' || alb.status === 'in-progress') return false;
		if (isSecondaryAlbumEdition(alb, currentCatalog)) return false;
		const tracks = Array.isArray(alb.tracks) ? alb.tracks : [];
		if (tracks.length === 0) return false;
		if (
			typeof alb.totalTracksCount === 'number' &&
			typeof alb.playableTrackCount === 'number' &&
			alb.playableTrackCount < alb.totalTracksCount
		) {
			return false;
		}
		return tracks.every((/** @type {any} */ t) => Boolean(t?.fileName && t?.isPlayable !== false));
	}

	let featuredAlbumsShelf = $derived.by(() => {
		/** @type {import('#lib/data/musicData.js').Album[]} */
		const resolved = [];
		for (const slug of FEATURED_ALBUM_SLUGS) {
			const found = currentCatalog.find((a) => a.slug === slug && isCompletedPrimaryAlbum(a));
			if (found) resolved.push(found);
		}
		// Fill up to 6 completed primary albums automatically if any slug wasn't found
		if (resolved.length < 6) {
			for (const alb of currentCatalog) {
				if (resolved.length >= 6) break;
				if (isCompletedPrimaryAlbum(alb) && !resolved.some((r) => r.id === alb.id)) {
					resolved.push(alb);
				}
			}
		}
		return resolved;
	});

	// Per-artist Story Cinema counts so every Band card displays both Albums and Story Cinema!
	let cinemaCountByArtist = $derived.by(() => {
		/** @type {Record<string, number>} */
		const counts = {};
		for (const v of allStoryCinema) {
			counts[v.artistSlug] = (counts[v.artistSlug] || 0) + 1;
		}
		return counts;
	});

	// Instant inline search across Songs, Story Cinema, Albums, and Lyrics (shown only while typing)
	let quickSearchResults = $derived.by(() => {
		const q = homeQuery.trim().toLowerCase();
		if (!q) return [];
		/** @type {Array<{ album: any, track: any, hasCinema: boolean, score: number }>} */
		const hits = [];
		for (const alb of currentCatalog) {
			for (const tr of alb.tracks || []) {
				const titleHit = (tr.title || '').toLowerCase().includes(q);
				const artistHit = (alb.artist || '').toLowerCase().includes(q);
				const albumHit = (alb.title || '').toLowerCase().includes(q);
				const lyricHit = Boolean(tr.lyrics && tr.lyrics.toLowerCase().includes(q));
				if (titleHit || artistHit || albumHit || lyricHit) {
					const hasCinema = Array.isArray(tr.stageMedia) && tr.stageMedia.length > 0;
					let score = 0;
					if (titleHit) score += 10;
					if (hasCinema) score += 4;
					if (tr.vttUrl) score += 3;
					if (tr.isPlayable) score += 2;
					if (lyricHit) score += 1;
					hits.push({ album: alb, track: tr, hasCinema, score });
				}
			}
		}
		return hits.sort((a, b) => b.score - a.score).slice(0, 6);
	});

	/**
	 * Launches the active Hero Spotlight straight into Full-Screen Story Cinema playback.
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
	 * Launches a card from the Featured Story Cinema shelf inside the full Story Cinema queue
	 * so playback flows seamlessly into the next Story Cinema song when finished.
	 *
	 * @param {import('#lib/data/musicData.js').MusicVideoEntry} video
	 * @param {string} [editionId='']
	 */
	function watchShelfStoryCinema(video, editionId = '') {
		const queue = allStoryCinema.map((v) =>
			v.key === video.key ? buildMusicVideoQueueItem(v, editionId) : buildMusicVideoQueueItem(v)
		);
		const idx = Math.max(
			0,
			allStoryCinema.findIndex((v) => v.key === video.key)
		);
		player.launchStoryCinemaQueue(queue, idx, 0, true);
	}

	/**
	 * Plays an album from Track 1 (preserving seamless continuity if the same recording ISRC is active).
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
	 * Plays a search-result song (opening the full-screen Story Cinema stage if `openStage` is true).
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
	 * Resumes the listener's saved audio session in one click.
	 */
	function handleResumeSession() {
		player.resumeLastSession();
		savedSession = player.getSavedSession();
	}

	/**
	 * Hands off companion Book Reader and Backstage links natively via WebView2 IPC
	 * when running inside `ListeningRoom.exe` on Windows, or follows normal links in web browsers.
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

	// Browser mount lifecycle: check for a resumable session and refresh catalog from CDN
	onMount(() => {
		savedSession = player.checkSavedSession();

		fetchFreshCatalog().then((remoteData) => {
			if (remoteData) {
				currentCatalog = remoteData;
			}
		});
	});
</script>

<!--
	Route-specific SEO, Canonical URL, OpenGraph (`<= 60` char `og:title`, `<= 155` char
	`og:description`), and Twitter Card metadata for `https://music.raggiesoft.com/`.
-->
<svelte:head>
	<title>RaggieSoft Engine Room | Music, Story Cinema &amp; Lyrics</title>
	<meta
		name="description"
		content="Stream {catalogStats.albumCount} Engine Room Records albums, watch Story Cinema visual films, and sing along with synchronized lyrics in RaggieSoft Engine Room."
	/>
	<link rel="canonical" href="https://music.raggiesoft.com/" />

	<!-- Open Graph / Facebook -->
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="RaggieSoft Engine Room — Engine Room Records" />
	<meta property="og:url" content="https://music.raggiesoft.com/" />
	<meta property="og:title" content="RaggieSoft Engine Room — Music &amp; Story Cinema" />
	<meta
		property="og:description"
		content="Stream {catalogStats.albumCount} Engine Room Records albums, watch Story Cinema visual films, and sing along with synchronized lyrics in RaggieSoft Engine Room."
	/>
	<meta property="og:image" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta property="og:image:secure_url" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta
		property="og:image:alt"
		content="RaggieSoft Engine Room — Music &amp; Story Cinema Hub by Engine Room Records"
	/>

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:site" content="@RaggieSoft" />
	<meta name="twitter:title" content="RaggieSoft Engine Room — Music &amp; Story Cinema" />
	<meta
		name="twitter:description"
		content="Stream {catalogStats.albumCount} Engine Room Records albums, watch Story Cinema visual films, and sing along with synchronized lyrics in RaggieSoft Engine Room."
	/>
	<meta name="twitter:image" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta
		name="twitter:image:alt"
		content="RaggieSoft Engine Room — Music &amp; Story Cinema Hub by Engine Room Records"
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
					RaggieSoft Engine Room
				</h1>
				<p class="mt-1 text-xs text-slate-400 sm:text-sm">
					Stream full albums, experience Story Cinema™ presentations, and sing along across {currentCatalog.length}
					Engine Room Records releases.
				</p>
			</div>

			{#if !player.currentTrack.audioUrl && savedSession?.track?.audioUrl}
				<!-- Compact Inline Continue-Listening Pill (Shown only when idle and a saved session exists) -->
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

		<!-- Sleek Unified Search Bar Across Songs, Story Cinema, Albums & Lyrics -->
		<div>
			<label for="home-search-input" class="sr-only">
				Search songs, Story Cinema, bands, albums, or lyrics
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
					placeholder="Search any song, Story Cinema presentation, band, or lyric..."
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
										{#if hit.hasCinema}
											<button
												type="button"
												onclick={() => playSearchHit(hit.album, hit.track, true)}
												class="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-rose-500"
											>
												▶ Story Cinema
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
						<a href={resolve('/story-cinema')} class="font-semibold text-rose-300 underline">
							Story Cinema
						</a>.
					</p>
				{/if}
			{/if}
		</div>
	</section>

	<!-- =================================================================== -->
	<!-- 2. FEATURED STORY CINEMA SPOTLIGHT (CLEAN 2-BUTTON HERO)            -->
	<!-- =================================================================== -->
	{#if player.offlineOnlyMode}
		<div
			class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-950/35 px-4 py-2.5 text-xs text-emerald-100 shadow-md"
			role="status"
		>
			<span class="flex items-center gap-2 font-semibold">
				<i class="ph-bold ph-download-simple text-sm text-emerald-300" aria-hidden="true"></i>
				<span>Downloaded-Only Commute Mode is on — Smart Mixes and Radio only play saved offline songs.</span>
			</span>
			<button
				type="button"
				onclick={() => player.setOfflineOnlyMode(false)}
				class="rounded-lg border border-emerald-400/50 bg-emerald-900/60 px-3 py-1 font-bold text-white transition hover:bg-emerald-800"
			>
				Show Full Online Catalog
			</button>
		</div>
	{/if}

	{#if player.sortedQueueBookmarks.length > 0}
		<!-- Multi-Slot Marathon, Story Show & Novel Soundtrack Resume Bookmarks -->
		<section aria-labelledby="home-bookmarks-heading" class="space-y-3">
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<div>
					<h2
						id="home-bookmarks-heading"
						class="text-lg font-extrabold tracking-tight text-white sm:text-xl"
					>
						Continue Your Marathons &amp; Shows
					</h2>
					<p class="text-xs text-slate-400">
						Each Studio Marathon, Story Cinema feature, and Novel Soundtrack keeps its own saved spot
					</p>
				</div>
				<a
					href={resolve('/playlists')}
					class="text-xs font-bold text-blue-400 transition-colors hover:text-blue-300"
				>
					All Marathons &amp; Soundtracks &rarr;
				</a>
			</div>

			<div class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
				{#each player.sortedQueueBookmarks.slice(0, 6) as bm (bm.key)}
					<div
						class="flex items-center justify-between gap-3 rounded-2xl border border-blue-500/30 bg-slate-900/80 p-3 shadow-md transition-colors hover:border-blue-400/55"
					>
						<div class="flex min-w-0 items-center gap-3">
							{#if bm.artwork}
								<img
									src={bm.artwork}
									alt=""
									aria-hidden="true"
									width="48"
									height="48"
									loading="lazy"
									decoding="async"
									class="h-12 w-12 shrink-0 rounded-xl border border-slate-700/80 object-cover"
								/>
							{/if}
							<div class="min-w-0">
								<span class="block truncate text-[10px] font-extrabold tracking-wider text-blue-400 uppercase">
									{bm.collectionTitle}
								</span>
								<p class="truncate text-xs font-bold text-white sm:text-sm">
									{bm.trackTitle}
								</p>
								<p class="truncate text-[11px] text-slate-400">
									Song {Number(bm.trackIndex || 0) + 1} of {bm.totalTracks} &bull; {player.formatTime(
										Number(bm.positionSeconds || 0)
									)}
								</p>
							</div>
						</div>

						<div class="flex shrink-0 items-center gap-1.5">
							<button
								type="button"
								onclick={() => player.resumeQueueBookmark(bm, currentCatalog)}
								class="rounded-xl bg-blue-600 px-3 py-2 text-xs font-extrabold text-white transition-colors hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							>
								▶ Resume
							</button>
							<button
								type="button"
								onclick={() => player.removeQueueBookmark(bm.key)}
								class="rounded-lg p-1.5 text-xs text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
								aria-label="Dismiss saved spot for {bm.collectionTitle}"
								title="Dismiss saved spot"
							>
								✕
							</button>
						</div>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	{#if activeHero}
		<section
			aria-labelledby="home-hero-heading"
			class="overflow-hidden rounded-3xl border border-slate-800/90 bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-rose-950/30 p-5 shadow-2xl sm:p-7"
		>
			<div class="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center lg:gap-8">
				<!-- Left 7 Columns: Stamped 1200x630 Story Cinema™ Poster Frame -->
				<div class="lg:col-span-7">
					<div
						class="group relative aspect-[1200/630] w-full overflow-hidden rounded-2xl border border-slate-700/80 bg-gradient-to-br from-slate-950 via-indigo-950/65 to-rose-950/55 shadow-2xl"
					>
						{#if !activeHero.posterExhausted}
							<img
								src={activeHero.posterUrl}
								alt="{activeHero.title} — {activeHero.artist}"
								width="1200"
								height="630"
								fetchpriority="high"
								decoding="async"
								onerror={() => handleHeroPosterError(activeHero)}
								class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
							/>
						{/if}

						<button
							type="button"
							onclick={launchActiveHero}
							class="absolute inset-0 flex items-center justify-center focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-400 focus-visible:ring-inset"
							aria-label="Watch {activeHero.title} Story Cinema by {activeHero.artist}"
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
						aria-label="Featured Story Cinema Spotlights"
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

					<!-- Strictly 2 Clear Buttons: Watch Story Cinema + All Story Cinema -->
					<div class="flex flex-wrap items-center gap-3 pt-1">
						<button
							type="button"
							onclick={launchActiveHero}
							class="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-rose-600/30 transition-all hover:bg-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
						>
							<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
								<path d="M8 5v14l11-7z" />
							</svg>
							<span>Watch Story Cinema</span>
						</button>

						<a
							href={resolve('/story-cinema')}
							class="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-sm font-bold text-slate-100 transition-colors hover:border-rose-400/60 hover:bg-slate-800 hover:text-white"
						>
							<span>All Story Cinema ({allStoryCinema.length}) &rarr;</span>
						</a>
					</div>
				</div>
			</div>
		</section>
	{/if}

	<!-- =================================================================== -->
	<!-- 3. STORY CINEMA SHELF (6 CLEAN WIDESCREEN CARDS)                    -->
	<!-- =================================================================== -->
	{#if featuredStoryCinema.length > 0}
		<section aria-labelledby="home-story-cinema-heading" class="space-y-4">
			<div class="flex flex-wrap items-end justify-between gap-2">
				<div>
					<h2
						id="home-story-cinema-heading"
						class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
					>
						Story Cinema™
					</h2>
					<p class="mt-0.5 text-xs text-slate-400 sm:text-sm">
						Dynamic camera-motion Story Cinema™ presentations with original studio &amp; live audio,
						sing-along lyrics, and retro VHS &amp; 35mm editions
					</p>
				</div>
				<a
					href={resolve('/story-cinema')}
					class="text-xs font-bold text-rose-300 transition-colors hover:text-rose-200 sm:text-sm"
				>
					See All {allStoryCinema.length} Story Cinema &rarr;
				</a>
			</div>

			<div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
				{#each featuredStoryCinema as { video, edition } (video.key)}
					<article
						class="group flex flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/65 shadow-lg transition-all hover:border-rose-500/45 hover:bg-slate-900"
					>
						<div class="relative aspect-[1200/630] w-full overflow-hidden bg-slate-950">
							<img
								src={edition.thumbnailUrl}
								alt="Story Cinema™ card for {video.title} by {video.artist}"
								width="1200"
								height="630"
								loading="lazy"
								decoding="async"
								class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
							/>

							<button
								type="button"
								onclick={() => watchShelfStoryCinema(video, edition.id)}
								class="absolute inset-0 flex items-center justify-center bg-slate-950/0 transition-colors group-hover:bg-slate-950/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-inset"
								aria-label="Watch {video.title} Story Cinema by {video.artist}"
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
									<span> &bull; {video.album.title} &bull; {video.duration}</span>
								</p>
							</div>
						</div>
					</article>
				{/each}
			</div>
		</section>
	{/if}

	<!-- =================================================================== -->
	<!-- 3B. EXPLORE BY ARTIST (OFFICIAL BAND LOGO CRESTS -> ARTIST PAGES)   -->
	<!-- =================================================================== -->
	{#if allArtists.length > 0}
		<section aria-labelledby="home-explore-artists-heading" class="space-y-4">
			<div class="flex flex-wrap items-end justify-between gap-2">
				<div>
					<h2
						id="home-explore-artists-heading"
						class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
					>
						Explore by Artist
					</h2>
					<p class="mt-0.5 text-xs text-slate-400 sm:text-sm">
						Official band discographies, studio marathons, and commercial-free artist radio
					</p>
				</div>
				<a
					href={resolve('/artists')}
					class="text-xs font-bold text-blue-400 transition-colors hover:text-blue-300 sm:text-sm"
				>
					See All {allArtists.length} Artists &rarr;
				</a>
			</div>

			<div class="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
				{#each allArtists as band (band.slug)}
					{@const cinemaCount = cinemaCountByArtist[band.slug] || 0}
					<a
						href={resolve('/[artist]', { artist: band.slug })}
						class="group flex flex-col rounded-2xl border border-slate-800/80 bg-slate-900/60 p-3 transition-all hover:border-blue-500/50 hover:bg-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
					>
						<div class="relative aspect-square w-full overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-2.5">
							{#if band.logo}
								<img
									src={band.logo}
									alt="{band.name} official band logo"
									width="256"
									height="256"
									loading="lazy"
									decoding="async"
									class="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
								/>
							{:else}
								<div
									class="flex h-full w-full items-center justify-center rounded-lg bg-gradient-to-tr from-blue-700 to-indigo-700 text-2xl font-black text-white"
								>
									{band.name.charAt(0)}
								</div>
							{/if}
						</div>

						<div class="mt-2.5 min-w-0">
							<h3 class="truncate text-xs font-extrabold text-white group-hover:text-blue-300 sm:text-sm">
								{band.name}
							</h3>
							<p class="mt-0.5 truncate text-[11px] text-slate-400">
								{band.albumCount}
								{band.albumCount === 1 ? 'Release' : 'Releases'}{#if cinemaCount > 0}
									<span class="text-rose-300"> &bull; {cinemaCount} Story Cinema</span>
								{:else}
									<span>
										&bull; {band.playableTrackCount}
										{band.playableTrackCount === 1 ? 'Song' : 'Songs'}
									</span>
								{/if}
							</p>
						</div>
					</a>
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
										{pl.isStoryCinemaMovie
											? `${pl.tracks.length}-Chapter Story Cinema`
											: `${pl.tracks.length} Songs`}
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
		<!-- Dynamic On-Device Smart Mood Mixes (Zero Tracking, Domain Phosphor Icons) -->
		{#if smartMoodMixes.length > 0}
			<div class="space-y-3 pt-3">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<div>
						<h3 class="text-base font-extrabold tracking-tight text-white sm:text-lg">
							Smart Mood Mixes
						</h3>
						<p class="text-xs text-slate-400">
							One-tap shuffled mixes curated privately on your device
						</p>
					</div>
					<a
						href={resolve('/playlists')}
						class="text-xs font-bold text-blue-400 transition-colors hover:text-blue-300"
					>
						Soundtracks by Novel &amp; History &rarr;
					</a>
				</div>

				<div class="grid grid-cols-1 gap-3.5 md:grid-cols-3">
					{#each smartMoodMixes as mix (mix.id)}
						<button
							type="button"
							onclick={() => launchSmartMoodMix(mix)}
							class="group flex items-center justify-between gap-3.5 rounded-2xl border border-slate-800/90 bg-slate-900/65 p-4 text-left transition-colors hover:border-blue-500/50 hover:bg-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
						>
							<div class="flex min-w-0 items-center gap-3.5">
								<span
									class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-blue-500/35 bg-blue-950/60 text-blue-300 shadow-inner"
									aria-hidden="true"
								>
									<i class="ph-duotone {mix.iconClass} text-2xl"></i>
								</span>
								<div class="min-w-0">
									<span class="block text-[10px] font-extrabold tracking-wider text-blue-400 uppercase">
										{mix.visibleTracks.length} Songs &bull; Instant Mix
									</span>
									<span class="block truncate text-sm font-extrabold text-white group-hover:text-blue-200">
										{mix.title}
									</span>
									<span class="block truncate text-xs text-slate-400">
										{mix.subtitle}
									</span>
								</div>
							</div>
							<span
								class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white shadow-md transition-transform group-hover:scale-105"
								aria-hidden="true"
							>
								<svg class="h-4 w-4 translate-x-0.5 fill-current" viewBox="0 0 24 24">
									<path d="M8 5v14l11-7z" />
								</svg>
							</span>
						</button>
					{/each}
				</div>
			</div>
		{/if}
	</section>
	<!-- =================================================================== -->
	<!-- 5. CALM 3-TILE RADIO & COMPANION STORY FOOTER ROW                   -->
	<!-- =================================================================== -->
	<section
		aria-label="Radio and Companion Story Experiences"
		class="grid grid-cols-1 gap-3.5 border-t border-slate-800/80 pt-8 md:grid-cols-3"
	>
		<a
			href={resolve('/radio')}
			class="group flex items-center justify-between gap-3.5 rounded-2xl border border-slate-800 bg-slate-900/65 p-4 transition-colors hover:border-red-500/45 hover:bg-slate-900"
		>
			<div class="min-w-0">
				<span
					class="flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-red-400 uppercase"
				>
					<span class="h-2 w-2 rounded-full bg-red-500" aria-hidden="true"></span>
					<span>Non-Stop Broadcast</span>
				</span>
				<span
					class="mt-0.5 block truncate text-sm font-extrabold text-white group-hover:text-red-200"
				>
					Engine Room Radio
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
					src="https://assets.raggiesoft.com/raggiesoft-books/images/pwa-icons/icon-192.png?v=9175f4da"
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
			href="https://backstage.raggiesoft.com/music"
			onclick={(e) => handleCompanionClick(e, 'backstage')}
			class="group flex items-center justify-between gap-3.5 rounded-2xl border border-slate-800 bg-slate-900/65 p-4 transition-colors hover:border-rose-500/45 hover:bg-slate-900"
		>
			<div class="flex min-w-0 items-center gap-3">
				<img
					src="https://assets.raggiesoft.com/raggiesoft-backstage/images/pwa-icons/icon-192.png?v=9e898d44"
					alt="RaggieSoft Backstage Icon"
					width="40"
					height="40"
					loading="lazy"
					decoding="async"
					class="h-10 w-10 shrink-0 rounded-xl object-cover shadow-md"
				/>
				<div class="min-w-0">
					<span class="block text-[10px] font-extrabold tracking-wider text-rose-400 uppercase">
						Album Liner Vault
					</span>
					<span class="block truncate text-sm font-extrabold text-white group-hover:text-rose-300">
						RaggieSoft Backstage
					</span>
					<span class="block truncate text-xs text-slate-400">
						40 album liner booklets, studio notes &amp; song stories
					</span>
				</div>
			</div>
			<span class="shrink-0 text-xs font-bold text-rose-300 group-hover:text-white">
				Open &rarr;
			</span>
		</a>
	</section>
</div>
