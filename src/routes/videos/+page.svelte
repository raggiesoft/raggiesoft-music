<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/videos/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/videos (Official Music Videos Hub)
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * Because this `+page.svelte` lives inside `src/routes/videos/`, SvelteKit
	 * automatically pre-renders it as the top-level `/videos` page of The Listening
	 * Room across both the web app (`music.raggiesoft.com/videos`) and the desktop
	 * application (`ListeningRoom.exe`).
	 *
	 * WHAT THIS PAGE DOES FOR LISTENERS:
	 *   1. Feature-Length & Multi-Chapter Music Videos:
	 *      Spotlights continuous multi-song music video movies—such as The Stardust
	 *      Engine's five-chapter *From Blueprints to the Stars: The U.S.S. Ad Astra*
	 *      feature—so listeners can watch all chapters straight through from the
	 *      beginning in one click.
	 *   2. Multi-Edition Music Video Switcher:
	 *      Some songs have more than one official music video cut (for example,
	 *      *"The Stardust Engine"* offers Draft 1 `X-1 Stardust`, the `1987 4:3 VHS
	 *      Tape`, and `1987 Clean Widescreen`; *"Brother's Keeper"* offers `1990s
	 *      35mm Film` and `Clean Cinema`). Clicking an edition pill right on a
	 *      video card previews that cut's artwork, updates its scene count and
	 *      format badge, and launches or shares that exact edition directly!
	 *   3. Band & Format Filtering + Continuous Video Queue:
	 *      Lets visitors filter by band, search by song or album title, filter to
	 *      multi-edition or retro 4:3 VHS videos, and click "Watch All Music Videos"
	 *      to play the entire filtered video lineup continuously in full screen.
	 * ============================================================================
	 */
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { player } from '#lib/player.svelte.js';
	import {
		allAlbums,
		buildMusicVideoQueueItem,
		getMusicVideos,
		parseDurationToSeconds
	} from '#lib/data/musicData.js';
	import { getAllCuratedPlaylists } from '#lib/playlists.svelte.js';
	import { shareManager } from '#lib/share.svelte.js';

	// Start with build-time `allAlbums` and refresh from live `catalog.json` inside `onMount`
	let currentCatalog = $state(allAlbums);

	// Reactive filter & search controls (`$state` automatically re-renders matching cards)
	let selectedArtistSlug = $state('all');
	let selectedFormatFilter = $state(
		/** @type {'all' | 'multi-edition' | 'vhs' | 'live' | 'longform'} */ ('all')
	);
	let searchQuery = $state('');

	// Per-card selected edition ID (`video.key` -> `edition.id`) for multi-video songs
	let selectedEditionByKey = $state(/** @type {Record<string, string>} */ ({}));

	// Derive all deduplicated Music Videos across the catalog
	let allMusicVideos = $derived(getMusicVideos(currentCatalog));

	// Feature-length multi-chapter Music Video Movies from curated playlists
	let featureVideoMovies = $derived(
		getAllCuratedPlaylists(currentCatalog).filter(
			(pl) => pl.isStoryCinemaMovie && pl.tracks.length > 0
		)
	);

	// Derive the list of bands that currently have Music Videos, with per-band counts
	let videoArtists = $derived.by(() => {
		/** @type {Record<string, { slug: string, name: string, logo: string | null, count: number, editionTotal: number }>} */
		const bySlug = {};
		for (const video of allMusicVideos) {
			if (!bySlug[video.artistSlug]) {
				bySlug[video.artistSlug] = {
					slug: video.artistSlug,
					name: video.artist,
					logo: video.artistLogo,
					count: 0,
					editionTotal: 0
				};
			}
			bySlug[video.artistSlug].count += 1;
			bySlug[video.artistSlug].editionTotal += video.editions.length;
		}
		return Object.values(bySlug).sort((a, b) => {
			if (b.count !== a.count) return b.count - a.count;
			return a.name.localeCompare(b.name);
		});
	});

	// Count total video cuts (counting distinct alternate editions like 1987 VHS & 1990s 35mm)
	let totalVideoCutsCount = $derived(
		allMusicVideos.reduce((sum, v) => sum + v.editions.length, 0)
	);

	let multiEditionCount = $derived(
		allMusicVideos.filter((v) => v.editions.length > 1).length
	);

	let retroVhsCount = $derived(allMusicVideos.filter((v) => v.hasRetroVhs).length);

	let liveVideoCount = $derived(allMusicVideos.filter((v) => v.isLive).length);

	let longformVideoCount = $derived(
		allMusicVideos.filter((v) => v.editions.some((e) => e.sceneCount >= 8)).length
	);

	// Filter Music Videos according to active band pill, format pill, and search query
	let filteredVideos = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		return allMusicVideos.filter((video) => {
			if (selectedArtistSlug !== 'all' && video.artistSlug !== selectedArtistSlug) {
				return false;
			}
			if (selectedFormatFilter === 'multi-edition' && video.editions.length <= 1) {
				return false;
			}
			if (selectedFormatFilter === 'vhs' && !video.hasRetroVhs) {
				return false;
			}
			if (selectedFormatFilter === 'live' && !video.isLive) {
				return false;
			}
			if (
				selectedFormatFilter === 'longform' &&
				!video.editions.some((e) => e.sceneCount >= 8)
			) {
				return false;
			}
			if (q) {
				const haystack = [
					video.title,
					video.versionLabel,
					video.artist,
					video.album.title,
					video.year,
					...video.editions.map((e) => `${e.label} ${e.description}`)
				]
					.join(' ')
					.toLowerCase();
				if (!haystack.includes(q)) return false;
			}
			return true;
		});
	});

	// Group filtered videos by artist when viewing "All Artists" with no search filter active
	let groupedByArtist = $derived.by(() => {
		/** @type {Array<{ slug: string, name: string, logo: string | null, videos: typeof filteredVideos }>} */
		const groups = [];
		/** @type {Record<string, typeof groups[0]>} */
		const lookup = {};

		for (const artistInfo of videoArtists) {
			const matching = filteredVideos.filter((v) => v.artistSlug === artistInfo.slug);
			if (matching.length > 0) {
				const group = {
					slug: artistInfo.slug,
					name: artistInfo.name,
					logo: artistInfo.logo,
					videos: matching
				};
				lookup[artistInfo.slug] = group;
				groups.push(group);
			}
		}
		// Include any artist not yet in lookup just in case
		for (const v of filteredVideos) {
			if (!lookup[v.artistSlug]) {
				const fallbackGroup = {
					slug: v.artistSlug,
					name: v.artist,
					logo: v.artistLogo,
					videos: [v]
				};
				lookup[v.artistSlug] = fallbackGroup;
				groups.push(fallbackGroup);
			}
		}
		return groups;
	});

	/**
	 * Resolves the currently selected `MusicVideoEdition` for a video card.
	 * When the user filters specifically to "4:3 Retro VHS", automatically highlights
	 * the `4:3` VHS cut unless the user explicitly clicked another pill on that card!
	 *
	 * @param {import('#lib/data/musicData.js').MusicVideoEntry} video
	 */
	function getActiveEdition(video) {
		const explicitId = selectedEditionByKey[video.key];
		if (explicitId) {
			const matched = video.editions.find((e) => e.id === explicitId);
			if (matched) return matched;
		}
		if (selectedFormatFilter === 'vhs') {
			const vhsEdition = video.editions.find((e) => e.aspect === '4:3');
			if (vhsEdition) return vhsEdition;
		}
		return video.editions[0];
	}

	/**
	 * Selects a specific video edition pill on a multi-edition Music Video card.
	 *
	 * @param {string} videoKey
	 * @param {string} editionId
	 */
	function selectVideoEdition(videoKey, editionId) {
		selectedEditionByKey = {
			...selectedEditionByKey,
			[videoKey]: editionId
		};
	}

	/**
	 * Launches a single Music Video (pinned to its selected edition) inside a continuous
	 * video queue of the current filtered list (or single band list) so when one music
	 * video finishes, the next music video plays automatically!
	 *
	 * @param {import('#lib/data/musicData.js').MusicVideoEntry} targetVideo
	 * @param {import('#lib/data/musicData.js').MusicVideoEntry[]} [contextList]
	 */
	function watchMusicVideo(targetVideo, contextList = filteredVideos) {
		const list = Array.isArray(contextList) && contextList.length > 0 ? contextList : [targetVideo];
		const queue = list.map((item) => {
			const ed = getActiveEdition(item);
			return buildMusicVideoQueueItem(item, ed?.id || '');
		});
		const startIdx = Math.max(
			0,
			list.findIndex((item) => item.key === targetVideo.key)
		);
		player.launchStoryCinemaQueue(queue, startIdx, 0, true);
	}

	/**
	 * Plays every Music Video in `list` continuously from the first video in full-screen view.
	 *
	 * @param {import('#lib/data/musicData.js').MusicVideoEntry[]} [list]
	 */
	function watchAllVideos(list = filteredVideos) {
		if (!Array.isArray(list) || list.length === 0) return;
		watchMusicVideo(list[0], list);
	}

	/**
	 * Launches a multi-chapter Feature Music Video Movie from Chapter 1 (`0:00`).
	 *
	 * @param {any} moviePlaylist
	 * @param {number} [chapterIdx=0]
	 */
	function watchFeatureMovie(moviePlaylist, chapterIdx = 0) {
		if (!moviePlaylist?.tracks?.length) return;
		player.launchStoryCinemaQueue(moviePlaylist.tracks, chapterIdx, 0, true);
	}

	// Build Schema.org CollectionPage + ItemList + BreadcrumbList JSON-LD (@graph) for search discovery
	let jsonLdScript = $derived.by(() => {
		const payload = {
			'@context': 'https://schema.org',
			'@graph': [
				{
					'@type': 'CollectionPage',
					'@id': 'https://music.raggiesoft.com/videos#collection',
					name: 'Music Videos — The Listening Room',
					url: 'https://music.raggiesoft.com/videos',
					description:
						'Watch official Music Videos across Engine Room Records, featuring multi-chapter feature music videos, 1980s VHS and 1990s 35mm editions, and synchronized sing-along lyrics.',
					mainEntity: {
						'@type': 'ItemList',
						numberOfItems: allMusicVideos.length,
						itemListElement: allMusicVideos.slice(0, 50).map((video, idx) => ({
							'@type': 'ListItem',
							position: idx + 1,
							url: `https://music.raggiesoft.com${video.editions[0]?.stagePath || video.songPath}`,
							name: `${video.title}${video.versionLabel ? ` (${video.versionLabel})` : ''} — ${video.artist}`
						}))
					}
				},
				{
					'@type': 'BreadcrumbList',
					'@id': 'https://music.raggiesoft.com/videos#breadcrumb',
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
							name: 'Music Videos',
							item: 'https://music.raggiesoft.com/videos'
						}
					]
				}
			]
		};
		const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
		return `<script type="application/ld+json">${safeJson}</` + `script>`;
	});

	// Compute total runtime across currently filtered Music Videos
	let filteredRuntimeLabel = $derived.by(() => {
		const totalSec = filteredVideos.reduce(
			(sum, v) => sum + (v.durationSeconds || parseDurationToSeconds(v.duration)),
			0
		);
		const hrs = Math.floor(totalSec / 3600);
		const mins = Math.floor((totalSec % 3600) / 60);
		if (hrs > 0) return `${hrs} hr ${mins} min`;
		return `${mins} min`;
	});

	onMount(() => {
		// Support deep links like `/videos?artist=the-stardust-engine` or `/videos?filter=multi-edition`
		if (typeof window !== 'undefined') {
			const params = new URLSearchParams(window.location.search);
			const artistParam = (params.get('artist') || '').trim();
			if (artistParam && allMusicVideos.some((v) => v.artistSlug === artistParam)) {
				selectedArtistSlug = artistParam;
			}
			const filterParam = (params.get('filter') || '').trim();
			if (
				filterParam === 'multi-edition' ||
				filterParam === 'vhs' ||
				filterParam === 'live' ||
				filterParam === 'longform'
			) {
				selectedFormatFilter = filterParam;
			}
		}

		// Refresh from live CDN catalog when online so new Music Videos appear immediately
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
	<title>Music Videos | The Listening Room — Engine Room Records</title>
	<meta
		name="description"
		content="Watch official Music Videos across Engine Room Records, with multi-chapter feature videos, 1980s VHS &amp; 1990s 35mm editions, and synced sing-along lyrics."
	/>
	<link rel="canonical" href="https://music.raggiesoft.com/videos" />

	<!-- Open Graph / Facebook -->
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="The Listening Room — Engine Room Records" />
	<meta property="og:url" content="https://music.raggiesoft.com/videos" />
	<meta property="og:title" content="Official Music Videos — The Listening Room" />
	<meta
		property="og:description"
		content="Watch official Music Videos across Engine Room Records, with multi-chapter feature videos, 1980s VHS &amp; 1990s 35mm editions, and synced sing-along lyrics."
	/>
	<meta
		property="og:image"
		content="https://assets.raggiesoft.com/engine-room-records/playlists/ad-astra-evolution/social-preview.jpg"
	/>
	<meta
		property="og:image:secure_url"
		content="https://assets.raggiesoft.com/engine-room-records/playlists/ad-astra-evolution/social-preview.jpg"
	/>
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta
		property="og:image:alt"
		content="Official Music Videos on The Listening Room — Engine Room Records"
	/>

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:site" content="@RaggieSoft" />
	<meta name="twitter:title" content="Official Music Videos — The Listening Room" />
	<meta
		name="twitter:description"
		content="Watch official Music Videos across Engine Room Records, with multi-chapter feature videos, 1980s VHS &amp; 1990s 35mm editions, and synced sing-along lyrics."
	/>
	<meta
		name="twitter:image"
		content="https://assets.raggiesoft.com/engine-room-records/playlists/ad-astra-evolution/social-preview.jpg"
	/>
	<meta
		name="twitter:image:alt"
		content="Official Music Videos on The Listening Room — Engine Room Records"
	/>

	<!-- Structured Data (JSON-LD) -->
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html jsonLdScript}
</svelte:head>

<div class="space-y-10">
	<!-- =================================================================== -->
	<!-- 1. BREADCRUMB & MUSIC VIDEOS HERO HEADER                            -->
	<!-- =================================================================== -->
	<div class="space-y-4">
		<nav
			class="flex items-center gap-2 text-xs font-medium text-slate-400 sm:text-sm"
			aria-label="Breadcrumb"
		>
			<a
				href={resolve('/')}
				class="transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
			>
				Home
			</a>
			<span class="text-slate-600">/</span>
			<span class="font-semibold text-slate-200">Music Videos</span>
		</nav>

		<section
			class="relative overflow-hidden rounded-3xl border border-rose-500/35 bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-rose-950/35 p-6 shadow-2xl sm:p-8"
		>
			<div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
				<div class="max-w-3xl space-y-2.5">
					<div class="flex flex-wrap items-center gap-2">
						<span
							class="rounded-full border border-rose-500/45 bg-rose-950/80 px-3 py-1 text-[11px] font-extrabold tracking-wider text-rose-200 uppercase"
						>
							Official Music Video Theater
						</span>
						<span
							class="rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1 font-mono text-xs font-semibold text-slate-300"
						>
							{allMusicVideos.length} Songs &bull; {totalVideoCutsCount} Video Editions &bull; {videoArtists.length}
							Bands
						</span>
					</div>

					<h1 class="text-3xl font-black tracking-tight text-white sm:text-5xl">
						Music Videos
					</h1>

					<p class="text-sm leading-relaxed text-slate-300 sm:text-base">
						Watch official illustrated music videos across Engine Room Records—synchronized scene
						for scene with the music and sing-along lyrics, including multi-chapter feature
						movies, 1980s 4:3 broadcast VHS tapes, and 1990s 35mm film editions.
					</p>
				</div>

				<div class="flex flex-wrap items-center gap-2.5">
					{#if filteredVideos.length > 0}
						<button
							type="button"
							onclick={() => watchAllVideos(filteredVideos)}
							class="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-rose-600/30 transition-all hover:bg-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
						>
							<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
								<path d="M8 5v14l11-7z" />
							</svg>
							<span>
								Watch {selectedArtistSlug === 'all' &&
								selectedFormatFilter === 'all' &&
								!searchQuery.trim()
									? `All ${filteredVideos.length} Music Videos`
									: `${filteredVideos.length} Matching Videos`} ({filteredRuntimeLabel})
							</span>
						</button>
					{/if}

					<button
						type="button"
						onclick={() =>
							shareManager.openModal({
								title: 'Music Videos — The Listening Room',
								subtitle: 'Engine Room Records',
								description:
									'Watch official Music Videos across Engine Room Records with synchronized sing-along lyrics.',
								url: 'https://music.raggiesoft.com/videos',
								socialPreview:
									'https://assets.raggiesoft.com/engine-room-records/playlists/ad-astra-evolution/social-preview.jpg',
								sharePrompt: 'Share the Engine Room Records Music Videos theater with friends.'
							})}
						class="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-sm font-bold text-slate-200 transition-colors hover:border-blue-400 hover:bg-slate-800 hover:text-white"
					>
						<span>Share Theater</span>
					</button>
				</div>
			</div>
		</section>
	</div>

	<!-- =================================================================== -->
	<!-- 2. FEATURE-LENGTH & MULTI-CHAPTER MUSIC VIDEO MOVIES                -->
	<!-- =================================================================== -->
	{#if featureVideoMovies.length > 0 && selectedFormatFilter === 'all' && !searchQuery.trim() && (selectedArtistSlug === 'all' || featureVideoMovies.some((m) => m.artistSlug === selectedArtistSlug))}
		<section aria-labelledby="feature-music-videos-heading" class="space-y-4">
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<div>
					<h2
						id="feature-music-videos-heading"
						class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
					>
						Feature-Length Multi-Chapter Music Videos
					</h2>
					<p class="text-xs text-slate-400 sm:text-sm">
						Continuous multi-song music video movies that play chapter-by-chapter from the very
						beginning
					</p>
				</div>
			</div>

			{#each featureVideoMovies.filter((m) => selectedArtistSlug === 'all' || m.artistSlug === selectedArtistSlug) as movie (movie.slug)}
				<article
					class="overflow-hidden rounded-3xl border border-amber-500/35 bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-amber-950/25 p-5 shadow-xl sm:p-7"
				>
					<div class="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
						<div class="lg:col-span-5">
							<div
								class="group relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 shadow-xl"
							>
								<img
									src={movie.tracks[0]?.stageMedia?.[0]?.src || movie.socialPreview || movie.artwork}
									alt={movie.title}
									width="1280"
									height="720"
									loading="eager"
									decoding="async"
									class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
								/>
								<div
									class="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent"
								></div>
								<span
									class="absolute top-3 left-3 rounded-full border border-amber-400/50 bg-slate-950/85 px-3 py-1 text-[11px] font-extrabold text-amber-200 backdrop-blur-md"
								>
									{movie.tracks.length} Chapters &bull; {movie.formattedDuration}
								</span>
								<button
									type="button"
									onclick={() => watchFeatureMovie(movie, 0)}
									class="absolute right-3 bottom-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-600 text-white shadow-xl shadow-rose-600/40 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-400"
									aria-label="Watch {movie.title} from Chapter 1"
								>
									<svg class="h-6 w-6 translate-x-0.5 fill-current" viewBox="0 0 24 24">
										<path d="M8 5v14l11-7z" />
									</svg>
								</button>
							</div>
						</div>

						<div class="flex flex-col justify-between space-y-4 lg:col-span-7">
							<div class="space-y-2.5">
								<div class="flex flex-wrap items-center gap-2">
									<span
										class="rounded-full border border-amber-500/45 bg-amber-950/75 px-3 py-0.5 text-[11px] font-extrabold tracking-wider text-amber-200 uppercase"
									>
										{movie.badge}
									</span>
									<a
										href={resolve('/[artist]', { artist: movie.artistSlug })}
										class="text-xs font-bold text-rose-300 hover:underline"
									>
										{movie.curator}
									</a>
								</div>

								<h3 class="text-2xl font-black tracking-tight text-white sm:text-3xl">
									<a
										href={resolve('/playlists/[slug]', { slug: movie.slug })}
										class="transition-colors hover:text-amber-200"
									>
										{movie.title}
									</a>
								</h3>

								<p class="line-clamp-3 text-xs leading-relaxed text-slate-300 sm:text-sm">
									{movie.description}
								</p>

								<!-- Direct Chapter Launch Pills -->
								<div class="flex flex-wrap items-center gap-1.5 pt-1">
									{#each movie.tracks as chTrack, cIdx (chTrack.id + '-' + cIdx)}
										<button
											type="button"
											onclick={() => watchFeatureMovie(movie, cIdx)}
											class="rounded-full border border-slate-700/80 bg-slate-950/80 px-3 py-1 text-[11px] font-bold text-slate-200 transition-colors hover:border-amber-400/70 hover:bg-amber-950/50 hover:text-amber-100"
											title="Jump directly to Chapter {cIdx + 1}: {chTrack.title}"
										>
											▶ Ch. {cIdx + 1}: {chTrack.chapterShortTitle || chTrack.title}
										</button>
									{/each}
								</div>
							</div>

							<div class="flex flex-wrap items-center gap-2.5 pt-1">
								<button
									type="button"
									onclick={() => watchFeatureMovie(movie, 0)}
									class="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-rose-600/30 transition-all hover:bg-rose-500 sm:text-sm"
								>
									<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
										<path d="M8 5v14l11-7z" />
									</svg>
									<span>Watch Feature Video (From Ch. 1)</span>
								</button>

								<button
									type="button"
									onclick={() =>
										shareManager.copyPlaylistStageUrl(movie.slug, `videos-movie:${movie.slug}`)}
									class="rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-colors sm:text-sm {shareManager.quickCopiedKey ===
									`videos-movie:${movie.slug}`
										? 'border-emerald-500 bg-emerald-600 text-white'
										: 'border-rose-500/45 bg-rose-950/55 text-rose-100 hover:border-rose-400 hover:bg-rose-600 hover:text-white'}"
								>
									{shareManager.quickCopiedKey === `videos-movie:${movie.slug}`
										? '✓ Video Link Copied!'
										: 'Copy Video Link'}
								</button>

								<a
									href={resolve('/playlists/[slug]', { slug: movie.slug })}
									class="rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:border-amber-400/60 hover:text-white sm:text-sm"
								>
									Chapter Guide &rarr;
								</a>
							</div>
						</div>
					</div>
				</article>
			{/each}
		</section>
	{/if}

	<!-- =================================================================== -->
	<!-- 3. BAND & VIDEO EDITION FILTER BAR + SEARCH                         -->
	<!-- =================================================================== -->
	<section
		aria-label="Filter Music Videos by band, edition, or search"
		class="space-y-4 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-5"
	>
		<!-- Band Filter Pills -->
		<div class="flex flex-wrap items-center gap-2">
			<span class="mr-1 text-xs font-extrabold tracking-wider text-slate-400 uppercase">
				Band:
			</span>
			<button
				type="button"
				onclick={() => (selectedArtistSlug = 'all')}
				aria-pressed={selectedArtistSlug === 'all'}
				class="rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors {selectedArtistSlug ===
				'all'
					? 'border-rose-400 bg-rose-600 text-white shadow-sm'
					: 'border-slate-700/80 bg-slate-950/75 text-slate-300 hover:border-rose-400/60 hover:text-white'}"
			>
				All Bands ({allMusicVideos.length})
			</button>

			{#each videoArtists as band (band.slug)}
				<button
					type="button"
					onclick={() => (selectedArtistSlug = band.slug)}
					aria-pressed={selectedArtistSlug === band.slug}
					class="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors {selectedArtistSlug ===
					band.slug
						? 'border-rose-400 bg-rose-600 text-white shadow-sm'
						: 'border-slate-700/80 bg-slate-950/75 text-slate-300 hover:border-rose-400/60 hover:text-white'}"
				>
					{#if band.logo}
						<img
							src={band.logo}
							alt=""
							aria-hidden="true"
							width="18"
							height="18"
							loading="lazy"
							decoding="async"
							class="h-4 w-4 rounded-full object-contain"
						/>
					{/if}
					<span>{band.name} ({band.count})</span>
				</button>
			{/each}
		</div>

		<!-- Format / Edition Filter Pills + Inline Search Input -->
		<div class="flex flex-col justify-between gap-3 border-t border-slate-800/80 pt-3.5 lg:flex-row lg:items-center">
			<div class="flex flex-wrap items-center gap-1.5">
				<span class="mr-1 text-xs font-extrabold tracking-wider text-slate-400 uppercase">
					View:
				</span>
				<button
					type="button"
					onclick={() => (selectedFormatFilter = 'all')}
					aria-pressed={selectedFormatFilter === 'all'}
					class="rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors {selectedFormatFilter ===
					'all'
						? 'border-blue-400 bg-blue-600 text-white'
						: 'border-slate-800 bg-slate-950/80 text-slate-300 hover:border-slate-600 hover:text-white'}"
				>
					All Videos ({allMusicVideos.length})
				</button>
				{#if multiEditionCount > 0}
					<button
						type="button"
						onclick={() => (selectedFormatFilter = 'multi-edition')}
						aria-pressed={selectedFormatFilter === 'multi-edition'}
						class="rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors {selectedFormatFilter ===
						'multi-edition'
							? 'border-indigo-400 bg-indigo-600 text-white'
							: 'border-slate-800 bg-slate-950/80 text-slate-300 hover:border-indigo-400/60 hover:text-white'}"
					>
						Multiple Video Editions ({multiEditionCount})
					</button>
				{/if}
				{#if retroVhsCount > 0}
					<button
						type="button"
						onclick={() => (selectedFormatFilter = 'vhs')}
						aria-pressed={selectedFormatFilter === 'vhs'}
						class="rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors {selectedFormatFilter ===
						'vhs'
							? 'border-amber-400 bg-amber-600 text-white'
							: 'border-slate-800 bg-slate-950/80 text-slate-300 hover:border-amber-400/60 hover:text-white'}"
					>
						1980s 4:3 VHS ({retroVhsCount})
					</button>
				{/if}
				{#if longformVideoCount > 0}
					<button
						type="button"
						onclick={() => (selectedFormatFilter = 'longform')}
						aria-pressed={selectedFormatFilter === 'longform'}
						class="rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors {selectedFormatFilter ===
						'longform'
							? 'border-rose-400 bg-rose-600 text-white'
							: 'border-slate-800 bg-slate-950/80 text-slate-300 hover:border-rose-400/60 hover:text-white'}"
					>
						Extended Story Videos ({longformVideoCount})
					</button>
				{/if}
				{#if liveVideoCount > 0}
					<button
						type="button"
						onclick={() => (selectedFormatFilter = 'live')}
						aria-pressed={selectedFormatFilter === 'live'}
						class="rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors {selectedFormatFilter ===
						'live'
							? 'border-emerald-400 bg-emerald-600 text-white'
							: 'border-slate-800 bg-slate-950/80 text-slate-300 hover:border-emerald-400/60 hover:text-white'}"
					>
						Live Concert Videos ({liveVideoCount})
					</button>
				{/if}
			</div>

			<div class="relative w-full lg:w-80">
				<label for="music-videos-search-input" class="sr-only">
					Search music videos by song, band, or album
				</label>
				<input
					id="music-videos-search-input"
					type="search"
					bind:value={searchQuery}
					placeholder="Search videos by song, album, or year..."
					class="w-full rounded-xl border border-slate-700/80 bg-slate-950/90 py-2 pr-14 pl-3.5 text-xs text-white placeholder-slate-400 focus:border-rose-400 focus:ring-1 focus:ring-rose-400 focus:outline-none sm:text-sm"
				/>
				{#if searchQuery}
					<button
						type="button"
						onclick={() => (searchQuery = '')}
						class="absolute inset-y-0 right-0 px-3 text-xs font-bold text-slate-400 hover:text-white"
					>
						Clear
					</button>
				{/if}
			</div>
		</div>
	</section>

	<!-- =================================================================== -->
	<!-- 4. ARTIST-GROUPED WIDESCREEN MUSIC VIDEO GALLERIES                  -->
	<!-- =================================================================== -->
	{#if filteredVideos.length === 0}
		<div class="rounded-2xl border border-dashed border-slate-800 p-12 text-center">
			<p class="text-base font-semibold text-slate-300">
				No music videos matched your current filter.
			</p>
			<button
				type="button"
				onclick={() => {
					selectedArtistSlug = 'all';
					selectedFormatFilter = 'all';
					searchQuery = '';
				}}
				class="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500"
			>
				Show All Music Videos
			</button>
		</div>
	{:else}
		<div class="space-y-12">
			{#each groupedByArtist as group (group.slug)}
				<section
					id="videos-{group.slug}"
					aria-labelledby="videos-heading-{group.slug}"
					class="space-y-5"
				>
					<div
						class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3"
					>
						<div class="flex items-center gap-3">
							{#if group.logo}
								<a
									href={resolve('/[artist]', { artist: group.slug })}
									class="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950 p-1 shadow-md"
								>
									<img
										src={group.logo}
										alt="{group.name} emblem"
										width="44"
										height="44"
										loading="lazy"
										decoding="async"
										class="h-full w-full object-contain"
									/>
								</a>
							{/if}
							<div>
								<h2
									id="videos-heading-{group.slug}"
									class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
								>
									<a
										href={resolve('/[artist]', { artist: group.slug })}
										class="transition-colors hover:text-rose-300"
									>
										{group.name}
									</a>
								</h2>
								<p class="text-xs text-slate-400">
									{group.videos.length}
									{group.videos.length === 1 ? 'Music Video' : 'Music Videos'} in chronological story
									order
								</p>
							</div>
						</div>

						<div class="flex flex-wrap items-center gap-2">
							<button
								type="button"
								onclick={() => watchAllVideos(group.videos)}
								class="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-rose-500"
							>
								<svg class="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
									<path d="M8 5v14l11-7z" />
								</svg>
								<span>Play All {group.name} Videos ({group.videos.length})</span>
							</button>
							<a
								href="{resolve('/[artist]', { artist: group.slug })}#music-videos"
								class="rounded-xl border border-slate-700/80 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-blue-400 hover:text-white"
							>
								Artist Profile &rarr;
							</a>
						</div>
					</div>

					<div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
						{#each group.videos as video (video.key)}
							{@const activeEdition = getActiveEdition(video)}
							{@const copyKey = `video-hub:${video.key}:${activeEdition.id || 'default'}`}
							<article
								class="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 shadow-xl transition-all hover:border-rose-500/45 hover:bg-slate-900"
							>
								<div>
									<!-- 16:9 Music Video Thumbnail + Click-to-Watch Overlay -->
									<div class="relative aspect-video w-full overflow-hidden bg-slate-950">
										<img
											src={activeEdition.thumbnailUrl}
											alt="Music video scene from {video.title} by {video.artist}"
											width="640"
											height="360"
											loading="lazy"
											decoding="async"
											class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
										/>
										<div
											class="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/15 to-transparent"
										></div>

										<!-- Top-Left Format & Scene Badges -->
										<div class="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
											<span
												class="rounded-md border border-slate-700/80 bg-slate-950/85 px-2 py-0.5 text-[10px] font-extrabold text-rose-200 backdrop-blur-md"
											>
												{activeEdition.sceneCount}
												{activeEdition.sceneCount === 1 ? 'Scene' : 'Scenes'}
											</span>
											{#if activeEdition.aspect === '4:3'}
												<span
													class="rounded-md border border-amber-400/60 bg-amber-950/90 px-2 py-0.5 text-[10px] font-extrabold text-amber-200 backdrop-blur-md"
												>
													4:3 VHS
												</span>
											{/if}
											{#if video.editions.length > 1}
												<span
													class="rounded-md border border-indigo-400/60 bg-indigo-950/90 px-2 py-0.5 text-[10px] font-extrabold text-indigo-200 backdrop-blur-md"
												>
													{video.editions.length} Video Cuts
												</span>
											{/if}
										</div>

										<!-- Bottom-Left Synced Lyrics Pill & Bottom-Right Runtime Badge -->
										<div
											class="absolute right-2.5 bottom-2.5 left-2.5 flex items-center justify-between gap-2"
										>
											{#if video.hasSyncedLyrics}
												<span
													class="rounded bg-emerald-950/85 px-2 py-0.5 text-[10px] font-bold text-emerald-300 backdrop-blur-md"
												>
													Synced Lyrics
												</span>
											{:else}
												<span></span>
											{/if}
											<span
												class="rounded bg-black/85 px-2 py-0.5 font-mono text-[11px] font-bold text-white"
											>
												{video.duration}
											</span>
										</div>

										<!-- Center Play Button Overlay -->
										<button
											type="button"
											onclick={() => watchMusicVideo(video, group.videos)}
											class="absolute inset-0 flex items-center justify-center bg-slate-950/10 opacity-95 transition-opacity group-hover:bg-slate-950/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-inset"
											aria-label="Watch {video.title}{video.editions.length > 1
												? ` (${activeEdition.pillLabel})`
												: ''} Music Video by {video.artist}"
										>
											<span
												class="flex h-12 w-12 items-center justify-center rounded-full bg-rose-600/95 text-white shadow-xl shadow-rose-600/40 transition-transform group-hover:scale-110"
											>
												<svg
													class="h-6 w-6 translate-x-0.5 fill-current"
													viewBox="0 0 24 24"
													aria-hidden="true"
												>
													<path d="M8 5v14l11-7z" />
												</svg>
											</span>
										</button>
									</div>

									<!-- Multi-Edition Switcher Strip (for songs with 2+ distinct Music Videos!) -->
									{#if video.editions.length > 1}
										<div
											class="flex flex-wrap items-center gap-1.5 border-b border-slate-800/80 bg-slate-950/75 px-3.5 py-2.5"
											role="group"
											aria-label="Choose video edition for {video.title}"
										>
											<span
												class="mr-0.5 text-[10px] font-extrabold tracking-wider text-indigo-300 uppercase"
											>
												Edition:
											</span>
											{#each video.editions as ed (ed.id)}
												{@const isSelected = activeEdition.id === ed.id}
												<button
													type="button"
													aria-pressed={isSelected}
													onclick={() => selectVideoEdition(video.key, ed.id)}
													class="rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 {isSelected
														? 'border-indigo-400 bg-indigo-600 text-white shadow-sm'
														: 'border-slate-700/80 bg-slate-900 text-slate-300 hover:border-indigo-400/60 hover:text-white'}"
												>
													{ed.pillLabel}
												</button>
											{/each}
										</div>
									{/if}

									<!-- Card Metadata -->
									<div class="space-y-1.5 p-4">
										<h3 class="text-base leading-snug font-extrabold text-white">
											<a
												href={resolve('/[artist]/[album]/[track]', {
													artist: video.artistSlug,
													album: video.album.slug,
													track: video.track.slug
												})}
												class="transition-colors hover:text-rose-300"
											>
												{video.title}
											</a>
											{#if video.versionLabel && !video.title
													.toLowerCase()
													.includes(video.versionLabel.toLowerCase())}
												<span class="ml-1 text-xs font-semibold text-rose-300">
													({video.versionLabel})
												</span>
											{/if}
										</h3>

										<p class="text-xs text-slate-400">
											<a
												href={resolve('/[artist]/[album]', {
													artist: video.artistSlug,
													album: video.album.slug
												})}
												class="font-semibold text-slate-300 hover:text-white hover:underline"
											>
												{video.album.title}
											</a>
											<span> &bull; {video.year}</span>
										</p>

										{#if activeEdition.description}
											<p class="line-clamp-2 pt-0.5 text-xs leading-relaxed text-slate-400">
												{activeEdition.description}
											</p>
										{/if}

										{#if video.alsoAppearsOn.length > 0}
											<p class="pt-0.5 text-[11px] text-slate-500">
												Also included on {video.alsoAppearsOn.map((a) => a.albumTitle).join(', ')}
											</p>
										{/if}
									</div>
								</div>

								<!-- Card Action Bar -->
								<div
									class="flex flex-wrap items-center gap-2 border-t border-slate-800/80 px-4 py-3"
								>
									<button
										type="button"
										onclick={() => watchMusicVideo(video, group.videos)}
										class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
									>
										<svg class="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
											<path d="M8 5v14l11-7z" />
										</svg>
										<span>
											Watch{video.editions.length > 1 ? ` (${activeEdition.pillLabel})` : ' Video'}
										</span>
									</button>

									<button
										type="button"
										onclick={() =>
											shareManager.copyTrackStageUrl(video.track, video.album, copyKey, {
												showId: activeEdition.id || null
											})}
										class="rounded-xl border px-3 py-2 text-xs font-bold transition-colors {shareManager.quickCopiedKey ===
										copyKey
											? 'border-emerald-500 bg-emerald-600 text-white'
											: 'border-slate-700 bg-slate-800/90 text-slate-200 hover:border-rose-400/60 hover:text-white'}"
										title="Copy direct shareable link for this Music Video"
									>
										{shareManager.quickCopiedKey === copyKey ? '✓ Copied!' : 'Copy Link'}
									</button>

									<button
										type="button"
										onclick={() =>
											shareManager.openForTrack(video.track, video.album, {
												preferStage: true,
												showId: activeEdition.id || null
											})}
										class="rounded-xl border border-slate-800 bg-slate-950/80 px-2.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-blue-400 hover:text-white"
										title="Open share options for {video.title}"
									>
										Share
									</button>
								</div>
							</article>
						{/each}
					</div>
				</section>
			{/each}
		</div>
	{/if}
</div>
