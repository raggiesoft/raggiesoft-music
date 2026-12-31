<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/artists/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/artists (Engine Room Records Artists Hub)
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS (100-LEVEL GUIDE):
	 *   What is this file?
	 *     In SvelteKit's file-based routing system, placing `+page.svelte` inside
	 *     `src/routes/artists/` creates and pre-renders the canonical `/artists`
	 *     directory page across both `https://music.raggiesoft.com/artists` and
	 *     the desktop `RaggieSoft Engine Room` application. (Legacy deep links such as
	 *     `/artists/the-stardust-engine` continue to `301`-redirect cleanly to
	 *     root-level artist profiles like `/the-stardust-engine`.)
	 *
	 *   Why does it exist?
	 *     Gives visitors clicking "Artists" in the top navigation bar
	 *     (`Home • Artists • Albums • Story Cinema`) a calm, visual roster of all
	 *     original bands and ensembles on Engine Room Records—complete with each
	 *     band's widescreen banner, emblem, story era, genres, album/song/Story
	 *     Cinema counts, instant text search, and one-click "Play Band" streaming.
	 *
	 *   Inputs & Outputs:
	 *     - Inputs: `allArtists`, `allAlbums`, `catalogStats`, `fetchFreshCatalog()`,
	 *       `formatAlbumQueue()`, and `getMusicVideos()`.
	 *     - Outputs: Semantic WCAG 2.1 AA / Section 508 HTML5 landmarks, single `<h1>`,
	 *       OpenGraph (`<= 60` char `og:title`, `<= 155` char `og:description`),
	 *       Twitter Card, and Schema.org `CollectionPage` + `BreadcrumbList` JSON-LD.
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
		getMusicVideos
	} from '#lib/data/musicData.js';
	import { getArtistStudioPlaylist } from '#lib/playlists.svelte.js';
	import BrowseSectionTabs from '#lib/components/BrowseSectionTabs.svelte';

	// Reactive catalog state: starts with build-time `allAlbums` for instant static HTML
	// and refreshes from the live CDN `catalog.json` inside `onMount` when online.
	let currentCatalog = $state(allAlbums);
	let artistQuery = $state('');

	// Refresh live catalog metadata on browser mount without touching active playback.
	onMount(() => {
		fetchFreshCatalog().then((remoteData) => {
			if (remoteData) {
				currentCatalog = remoteData;
			}
		});
	});

	// Deduplicated Story Cinema releases across the active catalog
	let allStoryCinema = $derived(getMusicVideos(currentCatalog));

	// Per-artist Story Cinema entries so each band card can launch that band's Story Cinema directly
	let cinemaByArtist = $derived.by(() => {
		/** @type {Record<string, import('#lib/data/musicData.js').MusicVideoEntry[]>} */
		const grouped = {};
		for (const item of allStoryCinema) {
			if (!grouped[item.artistSlug]) grouped[item.artistSlug] = [];
			grouped[item.artistSlug].push(item);
		}
		return grouped;
	});

	// Per-artist released albums list so visitors see flagship albums & can press Play Band immediately
	let albumsByArtist = $derived.by(() => {
		/** @type {Record<string, import('#lib/data/musicData.js').Album[]>} */
		const grouped = {};
		for (const alb of currentCatalog) {
			if (!grouped[alb.artistSlug]) grouped[alb.artistSlug] = [];
			grouped[alb.artistSlug].push(alb);
		}
		return grouped;
	});

	// Live text filter across band names, genres, story descriptions, and album titles
	let filteredArtists = $derived.by(() => {
		const q = artistQuery.trim().toLowerCase();
		if (!q) return allArtists;
		return allArtists.filter((band) => {
			const matchBand =
				band.name.toLowerCase().includes(q) ||
				(band.description || '').toLowerCase().includes(q) ||
				(band.yearsActive || '').toLowerCase().includes(q) ||
				(band.genres || []).some((g) => g.toLowerCase().includes(q));
			if (matchBand) return true;
			const bandAlbums = albumsByArtist[band.slug] || [];
			return bandAlbums.some((a) => a.title.toLowerCase().includes(q));
		});
	});

	/**
	 * Queues and plays all playable songs by `band` (deduplicated by ISRC so repeat
	 * recordings across studio/compilation releases play once), preserving continuous
	 * playback if the listener is already streaming a song by this band.
	 *
	 * @param {import('#lib/data/musicData.js').ArtistSummary} band
	 */
	function playArtistCatalog(band) {
		const bandAlbums = (albumsByArtist[band.slug] || []).filter((a) => a.status !== 'coming-soon');
		/** @type {any[]} */
		const combinedQueue = [];
		const seenKeys = new Set();
		for (const alb of bandAlbums) {
			for (const item of formatAlbumQueue(alb)) {
				const dedupeKey = (item.isrc || item.id || '').trim().toUpperCase();
				if (dedupeKey && seenKeys.has(dedupeKey)) continue;
				if (dedupeKey) seenKeys.add(dedupeKey);
				combinedQueue.push(item);
			}
		}
		if (combinedQueue.length === 0) return;

		// Smart ISRC continuity: if a recording in this band's queue is already playing,
		// adopt the full band queue around that exact song without restarting from 0:00!
		const currentIsrc = (player.currentTrack.isrc || '').trim().toUpperCase();
		let startIdx = 0;
		if (currentIsrc) {
			const matchIdx = combinedQueue.findIndex(
				(t) => (t.isrc || '').trim().toUpperCase() === currentIsrc
			);
			if (matchIdx !== -1) startIdx = matchIdx;
		}
		player.loadQueue(combinedQueue, startIdx, true);
	}

	/**
	 * Queues and plays a band's canonical Studio Albums marathon from Track 1 of their
	 * earliest studio album through their latest studio release (with Shuffle OFF).
	 *
	 * @param {string} artistSlug
	 */
	function playArtistStudioMarathon(artistSlug) {
		const studioPl = getArtistStudioPlaylist(artistSlug, currentCatalog);
		if (!studioPl?.tracks?.length) return;
		player.isShuffle = false;
		player.loadQueue(studioPl.tracks, 0, true);
	}

	/**
	 * Launches full-screen Story Cinema queued to all Story Cinema songs by `artistSlug`.
	 *
	 * @param {string} artistSlug
	 */
	function watchArtistStoryCinema(artistSlug) {
		const entries = cinemaByArtist[artistSlug] || [];
		if (entries.length === 0) return;
		const queue = entries.map((entry) => buildMusicVideoQueueItem(entry));
		player.launchStoryCinemaQueue(queue, 0, 0, true);
	}

	const pageDescription = `Explore all ${catalogStats.artistCount} Engine Room Records bands in RaggieSoft Engine Room, stream full concept albums, read synchronized lyrics, and watch Story Cinema films.`;

	// Build Schema.org `CollectionPage` + `ItemList` + `BreadcrumbList` JSON-LD (`@graph`)
	let jsonLdScript = $derived.by(() => {
		const payload = {
			'@context': 'https://schema.org',
			'@graph': [
				{
					'@type': 'CollectionPage',
					'@id': 'https://music.raggiesoft.com/artists#collection',
					name: 'Artists & Bands — RaggieSoft Engine Room',
					url: 'https://music.raggiesoft.com/artists',
					description: pageDescription,
					mainEntity: {
						'@type': 'ItemList',
						numberOfItems: allArtists.length,
						itemListElement: allArtists.map((band, idx) => ({
							'@type': 'ListItem',
							position: idx + 1,
							url: `https://music.raggiesoft.com/${band.slug}`,
							name: band.name
						}))
					}
				},
				{
					'@type': 'BreadcrumbList',
					'@id': 'https://music.raggiesoft.com/artists#breadcrumb',
					itemListElement: [
						{
							'@type': 'ListItem',
							position: 1,
							name: 'Home',
							item: 'https://music.raggiesoft.com/'
						},
						{
							'@type': 'ListItem',
							position: 2,
							name: 'Artists & Bands',
							item: 'https://music.raggiesoft.com/artists'
						}
					]
				}
			]
		};
		const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
		return `<script type="application/ld+json">${safeJson}</` + `script>`;
	});
</script>

<svelte:head>
	<title>Artists &amp; Bands | RaggieSoft Engine Room (Engine Room Records)</title>
	<meta name="description" content={pageDescription} />
	<link rel="canonical" href="https://music.raggiesoft.com/artists" />

	<!-- Open Graph / Facebook (`<= 60` char title, `<= 155` char description) -->
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="RaggieSoft Engine Room — Engine Room Records" />
	<meta property="og:url" content="https://music.raggiesoft.com/artists" />
	<meta property="og:title" content="Artists &amp; Bands | RaggieSoft Engine Room" />
	<meta property="og:description" content={pageDescription} />
	<meta property="og:image" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta property="og:image:secure_url" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta
		property="og:image:alt"
		content="Artists and Bands Roster — RaggieSoft Engine Room by Engine Room Records"
	/>

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:site" content="@RaggieSoft" />
	<meta name="twitter:title" content="Artists &amp; Bands | RaggieSoft Engine Room" />
	<meta name="twitter:description" content={pageDescription} />
	<meta name="twitter:image" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta
		name="twitter:image:alt"
		content="Artists and Bands Roster — RaggieSoft Engine Room by Engine Room Records"
	/>

	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html jsonLdScript}
</svelte:head>

<div class="space-y-8">
	<BrowseSectionTabs active="artists" />

	<!-- =================================================================== -->
	<!-- 1. ARTISTS ROSTER HEADER + INSTANT BAND / GENRE FILTER              -->
	<!-- =================================================================== -->
	<section class="space-y-4" aria-labelledby="artists-page-heading">
		<div class="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
			<div class="space-y-1.5">
				<p class="text-xs font-extrabold tracking-widest text-blue-400 uppercase">
					Engine Room Records Roster &bull; {allArtists.length} Original Bands &amp; Ensembles
				</p>
				<h1
					id="artists-page-heading"
					class="text-3xl font-black tracking-tight text-white sm:text-4xl"
				>
					Artists &amp; Bands
				</h1>
				<p class="max-w-3xl text-xs leading-relaxed text-slate-300 sm:text-sm">
					Meet every band and ensemble across Engine Room Records. Open any artist page for full
					albums, synchronized sing-along lyrics, Story Cinema visual films, and companion novel
					connections.
				</p>
			</div>

			<div class="flex flex-wrap items-center gap-2">
				<a
					href={resolve('/discography')}
					class="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2 text-xs font-bold text-slate-200 transition-colors hover:border-blue-500/60 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
				>
					<span>Browse All {catalogStats.albumCount} Albums</span>
				</a>
				<a
					href={resolve('/story-cinema')}
					class="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-md transition-colors hover:bg-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
				>
					<span>Watch Story Cinema</span>
				</a>
			</div>
		</div>

		<!-- Accessible Search Box Across Bands, Genres & Releases -->
		<div class="max-w-xl">
			<label for="artists-filter-input" class="sr-only">
				Filter artists by band name, genre, or album title
			</label>
			<div class="relative">
				<div
					class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400"
				>
					<svg
						class="h-4 w-4"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						aria-hidden="true"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
						/>
					</svg>
				</div>
				<input
					id="artists-filter-input"
					type="search"
					bind:value={artistQuery}
					placeholder="Filter bands by name, genre, or album..."
					class="w-full rounded-2xl border border-slate-800 bg-slate-900/80 py-2.5 pr-16 pl-11 text-sm text-white placeholder-slate-400 transition-colors focus:border-blue-500 focus:bg-slate-950 focus:ring-1 focus:ring-blue-500 focus:outline-none"
				/>
				{#if artistQuery}
					<button
						type="button"
						onclick={() => (artistQuery = '')}
						class="absolute inset-y-0 right-0 px-4 text-xs font-bold text-slate-400 hover:text-white"
					>
						Clear
					</button>
				{/if}
			</div>
		</div>
	</section>

	<!-- =================================================================== -->
	<!-- 2. WIDESCREEN ARTIST CARDS GRID (2-COLUMN RESPONSIVE SHOWCASE)      -->
	<!-- =================================================================== -->
	{#if filteredArtists.length > 0}
		<section aria-label="Engine Room Records Artist Directory">
			<div class="grid grid-cols-1 gap-6 md:grid-cols-2">
				{#each filteredArtists as band (band.slug)}
					{@const bandCinema = cinemaByArtist[band.slug] || []}
					{@const bandStudioPlaylist = getArtistStudioPlaylist(band.slug, currentCatalog)}
					{@const hasPlayableSongs = (band.playableTrackCount || 0) > 0}
					<article
						class="group flex flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 shadow-lg transition-colors hover:border-blue-500/45 hover:bg-slate-900"
					>
						<!-- 16:9 Artist Banner Linking Straight to the Band Profile (`/[artist]`) -->
						<a
							href={resolve('/[artist]', { artist: band.slug })}
							class="relative block aspect-video w-full overflow-hidden bg-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
						>
							<img
								src={band.socialPreview}
								alt="{band.name} — {(band.genres || []).slice(0, 2).join(', ') || 'Engine Room Records'}"
								width="1200"
								height="630"
								loading="lazy"
								decoding="async"
								class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
							/>
							<div
								class="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent p-3.5 pt-10"
							>
								{#if band.yearsActive}
									<span
										class="rounded-full border border-slate-600/80 bg-slate-950/85 px-2.5 py-0.5 text-[11px] font-bold text-slate-200 backdrop-blur-sm"
									>
										Story Era: {band.yearsActive}
									</span>
								{/if}
								{#if bandCinema.length > 0}
									<span
										class="rounded-full border border-rose-400/60 bg-rose-950/90 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-200 backdrop-blur-sm"
									>
										{bandCinema.length} Story Cinema
									</span>
								{/if}
							</div>
						</a>

						<!-- Artist Identity, Genres, Bio & Direct Actions -->
						<div class="flex flex-1 flex-col justify-between gap-4 p-5">
							<div class="space-y-3">
								<div class="flex items-start gap-3.5">
									{#if band.logo}
										<img
											src={band.logo}
											alt="{band.name} emblem"
											width="48"
											height="48"
											loading="lazy"
											decoding="async"
											class="h-12 w-12 shrink-0 rounded-xl border border-slate-700/80 bg-slate-950 object-contain p-0.5 shadow-md"
										/>
									{/if}
									<div class="min-w-0 flex-1">
										<h2 class="text-lg font-extrabold tracking-tight text-white sm:text-xl">
											<a
												href={resolve('/[artist]', { artist: band.slug })}
												class="transition-colors hover:text-blue-300 focus:outline-none focus-visible:underline"
											>
												{band.name}
											</a>
										</h2>
										<p class="mt-0.5 text-xs font-semibold text-blue-300">
											{band.albumCount}
											{band.albumCount === 1 ? 'Album' : 'Albums'}
											<span class="text-slate-500"> &bull; </span>
											{band.trackCount}
											{band.trackCount === 1 ? 'Song' : 'Songs'}
											{#if bandCinema.length > 0}
												<span class="text-slate-500"> &bull; </span>
												<span class="text-rose-300">{bandCinema.length} Story Cinema</span>
											{/if}
										</p>
									</div>
								</div>

								{#if band.genres?.length}
									<div class="flex flex-wrap gap-1.5">
										{#each band.genres as genre (genre)}
											<span
												class="rounded-full border border-slate-700/90 bg-slate-800/70 px-2.5 py-0.5 text-[11px] font-semibold text-slate-200"
											>
												{genre}
											</span>
										{/each}
									</div>
								{/if}

								{#if band.description}
									<p class="line-clamp-3 text-xs leading-relaxed text-slate-300 sm:text-sm">
										{band.description}
									</p>
								{/if}
							</div>

							<div class="flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3.5">
								<a
									href={resolve('/[artist]', { artist: band.slug })}
									class="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
								>
									Explore Band &rarr;
								</a>

								{#if bandStudioPlaylist?.tracks?.length}
									<button
										type="button"
										onclick={() => playArtistStudioMarathon(band.slug)}
										class="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-emerald-500/50 bg-emerald-950/60 px-3.5 py-2 text-xs font-bold text-emerald-100 transition-colors hover:border-emerald-400 hover:bg-emerald-600 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
										aria-label="Play all studio albums by {band.name}"
									>
										<span>
											&#9654; Studio Albums ({bandStudioPlaylist.includedAlbums.length})
										</span>
									</button>
								{/if}

								{#if hasPlayableSongs}
									<button
										type="button"
										onclick={() => playArtistCatalog(band)}
										class="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2 text-xs font-bold text-slate-100 transition-colors hover:border-blue-400 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
										aria-label="Play songs by {band.name}"
									>
										<span>&#9654; All Songs</span>
									</button>
								{/if}

								{#if bandCinema.length > 0}
									<button
										type="button"
										onclick={() => watchArtistStoryCinema(band.slug)}
										class="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-rose-500/50 bg-rose-950/60 px-3.5 py-2 text-xs font-bold text-rose-100 transition-colors hover:border-rose-400 hover:bg-rose-600 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
										aria-label="Watch Story Cinema by {band.name}"
									>
										<span>&#9654; Story Cinema ({bandCinema.length})</span>
									</button>
								{/if}
							</div>
						</div>
					</article>
				{/each}
			</div>
		</section>
	{:else}
		<div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center">
			<p class="text-sm font-bold text-white">No bands matched "{artistQuery}".</p>
			<button
				type="button"
				onclick={() => (artistQuery = '')}
				class="mt-3 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500"
			>
				Show All {allArtists.length} Bands
			</button>
		</div>
	{/if}
</div>
