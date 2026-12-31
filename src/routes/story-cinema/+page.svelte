<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/story-cinema/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/story-cinema (Official Story Cinema Hub)
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS (100-LEVEL GUIDE):
	 *   What is this file?
	 *     In SvelteKit's file-based routing system, placing `+page.svelte` inside
	 *     `src/routes/story-cinema/` automatically creates and pre-renders the
	 *     canonical `/story-cinema` page across both the public web application
	 *     (`https://music.raggiesoft.com/story-cinema`) and the native desktop app
	 *     (`ListeningRoom.exe`). Legacy `/videos` links permanently `301`-redirect
	 *     here via Nginx, `src/hooks.server.js`, and `src/app.html`.
	 *
	 *   Why does it exist?
	 *     **Story Cinema** is Engine Room Records' illustrated visual-film format—
	 *     synchronizing widescreen (`16:9`) and retro broadcast (`4:3` VHS) scenes
	 *     beat-for-beat with original songs and line-by-line sing-along lyrics.
	 *     Giving Story Cinema its own dedicated theater page lets visitors browse,
	 *     filter, switch editions, and binge continuous visual queues in one place.
	 *
	 *   What inputs feed into it, and what visible UI does it produce?
	 *     - Inputs: `allAlbums` (refreshed live from `catalog.json` when online),
	 *       `getMusicVideos(...)` (which deduplicates identical recording ISRCs across
	 *       albums while preserving all alternate `stageShows` editions), and
	 *       `getAllCuratedPlaylists(...)` (which supplies multi-chapter Story Cinema
	 *       feature films like *From Blueprints to the Stars: The U.S.S. Ad Astra*).
	 *     - Outputs:
	 *       1. A Story Cinema Theater Hero with a one-click "Watch All Story Cinema"
	 *          continuous full-screen queue launcher and "Share Theater" modal trigger.
	 *       2. Feature-Length Multi-Chapter Story Cinema showcase cards with direct
	 *          Chapter 1..N launch pills.
	 *       3. Accessible band pills, format/edition pills (`All Story Cinema`,
	 *          `Multiple Editions`, `1980s 4:3 VHS`, `Extended Story Cinema`,
	 *          `Live Concert Story Cinema`), and instant live text search.
	 *       4. Artist-grouped widescreen `16:9` Story Cinema cards with interactive
	 *          per-card Edition Switchers (`X-1 Stardust`, `1987 4:3 VHS Tape`,
	 *          `1990s 35mm Film`, `Clean Cinema`, etc.) and 1-click Copy Link buttons.
	 * ============================================================================
	 */
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { player } from '#lib/player.svelte.js';
	import {
		allAlbums,
		buildMusicVideoQueueItem,
		fetchFreshCatalog,
		getMusicVideos,
		parseDurationToSeconds
	} from '#lib/data/musicData.js';
	import { getAllCuratedPlaylists } from '#lib/playlists.svelte.js';
	import { shareManager } from '#lib/share.svelte.js';
	import BrowseSectionTabs from '#lib/components/BrowseSectionTabs.svelte';

	// Svelte 5 `$state(...)` creates reactive variables: whenever `currentCatalog`,
	// `selectedArtistSlug`, `selectedFormatFilter`, or `searchQuery` changes, Svelte
	// automatically recalculates every `$derived` list and updates the DOM cleanly.
	let currentCatalog = $state(allAlbums);

	// Active band filter (`'all'` or an artist slug such as `'the-stardust-engine'`)
	let selectedArtistSlug = $state('all');

	// Active Story Cinema format filter pill
	let selectedFormatFilter = $state(
		/** @type {'all' | 'behind-the-scenes' | 'multi-edition' | 'vhs' | 'live' | 'longform' | 'wip'} */ (
			'all'
		)
	);

	// Live search box text bound via `bind:value={searchQuery}`
	let searchQuery = $state('');

	// Per-card selected edition lookup (`video.key` -> `edition.id`) so visitors can
	// preview and launch alternate cuts (like `1987 4:3 VHS` vs. `Draft 1`) on individual cards!
	let selectedEditionByKey = $state(/** @type {Record<string, string>} */ ({}));

	// `$derived(...)` automatically recomputes the deduplicated Story Cinema list
	// whenever `currentCatalog` refreshes from the CDN.
	let allStoryCinema = $derived(getMusicVideos(currentCatalog));

	// Filter curated playlists down to continuous multi-chapter Story Cinema feature movies
	let featureStoryCinemaMovies = $derived(
		getAllCuratedPlaylists(currentCatalog).filter(
			(pl) => pl.isStoryCinemaMovie && pl.tracks.length > 0
		)
	);

	// Build a sorted list of bands that currently have Story Cinema releases, with counts
	let cinemaArtists = $derived.by(() => {
		/** @type {Record<string, { slug: string, name: string, logo: string | null, count: number, editionTotal: number }>} */
		const bySlug = {};
		for (const item of allStoryCinema) {
			if (!bySlug[item.artistSlug]) {
				bySlug[item.artistSlug] = {
					slug: item.artistSlug,
					name: item.artist,
					logo: item.artistLogo,
					count: 0,
					editionTotal: 0
				};
			}
			bySlug[item.artistSlug].count += 1;
			bySlug[item.artistSlug].editionTotal += item.editions.length;
		}
		// Sort bands with the most Story Cinema songs first, breaking ties alphabetically
		return Object.values(bySlug).sort((a, b) => {
			if (b.count !== a.count) return b.count - a.count;
			return a.name.localeCompare(b.name);
		});
	});

	// Count total distinct Story Cinema editions across all songs (including 4:3 VHS & 35mm cuts)
	let totalCinemaEditionsCount = $derived(
		allStoryCinema.reduce((sum, item) => sum + item.editions.length, 0)
	);

	// Counts displayed inside the View / Format filter pills so listeners never click an empty filter
	let multiEditionCount = $derived(
		allStoryCinema.filter((item) => item.editions.length > 1).length
	);

	let retroVhsCount = $derived(allStoryCinema.filter((item) => item.hasRetroVhs).length);

	let liveCinemaCount = $derived(allStoryCinema.filter((item) => item.isLive).length);

	let longformCinemaCount = $derived(
		allStoryCinema.filter((item) => item.editions.some((e) => e.sceneCount >= 8)).length
	);

	let wipCinemaCount = $derived(allStoryCinema.filter((item) => item.isWorkInProgress).length);

	let behindTheScenesList = $derived(
		allStoryCinema.filter((item) => item.isBehindTheScenes)
	);
	let behindTheScenesCount = $derived(behindTheScenesList.length);

	// Apply band pill + format pill + free-text search query to produce the visible Story Cinema list
	let filteredCinema = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		return allStoryCinema.filter((item) => {
			if (selectedArtistSlug !== 'all' && item.artistSlug !== selectedArtistSlug) {
				return false;
			}
			if (selectedFormatFilter === 'behind-the-scenes' && !item.isBehindTheScenes) {
				return false;
			}
			if (selectedFormatFilter === 'multi-edition' && item.editions.length <= 1) {
				return false;
			}
			if (selectedFormatFilter === 'vhs' && !item.hasRetroVhs) {
				return false;
			}
			if (selectedFormatFilter === 'live' && !item.isLive) {
				return false;
			}
			if (
				selectedFormatFilter === 'longform' &&
				!item.editions.some((e) => e.sceneCount >= 8)
			) {
				return false;
			}
			if (selectedFormatFilter === 'wip' && !item.isWorkInProgress) {
				return false;
			}
			if (q) {
				// Combine song title, version, band, album, year, and edition descriptions into one lowercase searchable string
				const haystack = [
					item.title,
					item.versionLabel,
					item.artist,
					item.album.title,
					item.year,
					...item.editions.map((e) => `${e.label} ${e.description}`)
				]
					.join(' ')
					.toLowerCase();
				if (!haystack.includes(q)) return false;
			}
			return true;
		});
	});

	// Group matching Story Cinema entries under each band's section header
	let groupedByArtist = $derived.by(() => {
		/** @type {Array<{ slug: string, name: string, logo: string | null, videos: typeof filteredCinema }>} */
		const groups = [];
		/** @type {Record<string, typeof groups[0]>} */
		const lookup = {};

		for (const artistInfo of cinemaArtists) {
			const matching = filteredCinema.filter((item) => item.artistSlug === artistInfo.slug);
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
		// Safety fallback in case a newly loaded CDN entry belongs to an artist not in `cinemaArtists`
		for (const item of filteredCinema) {
			if (!lookup[item.artistSlug]) {
				const fallbackGroup = {
					slug: item.artistSlug,
					name: item.artist,
					logo: item.artistLogo,
					videos: [item]
				};
				lookup[item.artistSlug] = fallbackGroup;
				groups.push(fallbackGroup);
			}
		}
		return groups;
	});

	/**
	 * Resolves which `MusicVideoEdition` is currently highlighted on a Story Cinema card.
	 * If the visitor clicked the "1980s 4:3 VHS" filter pill, we automatically select the
	 * `4:3` VHS edition on multi-edition songs unless they manually clicked another pill!
	 *
	 * @param {import('#lib/data/musicData.js').MusicVideoEntry} item
	 */
	function getActiveEdition(item) {
		const explicitId = selectedEditionByKey[item.key];
		if (explicitId) {
			const matched = item.editions.find((e) => e.id === explicitId);
			if (matched) return matched;
		}
		if (selectedFormatFilter === 'vhs') {
			const vhsEdition = item.editions.find((e) => e.aspect === '4:3');
			if (vhsEdition) return vhsEdition;
		}
		return item.editions[0];
	}

	/**
	 * Updates the active edition pill for a single multi-edition Story Cinema card.
	 * Spreading `...selectedEditionByKey` creates a fresh object reference so Svelte 5
	 * immediately re-renders that card's thumbnail, scene badge, and Share URL.
	 *
	 * @param {string} itemKey
	 * @param {string} editionId
	 */
	function selectCinemaEdition(itemKey, editionId) {
		selectedEditionByKey = {
			...selectedEditionByKey,
			[itemKey]: editionId
		};
	}

	/**
	 * Launches a Story Cinema song (pinned to its selected edition) inside a continuous
	 * full-screen Story Cinema queue so when one song finishes, the next Story Cinema
	 * song in `contextList` begins playing automatically!
	 *
	 * @param {import('#lib/data/musicData.js').MusicVideoEntry} targetItem
	 * @param {import('#lib/data/musicData.js').MusicVideoEntry[]} [contextList]
	 */
	function watchStoryCinema(targetItem, contextList = filteredCinema) {
		const list = Array.isArray(contextList) && contextList.length > 0 ? contextList : [targetItem];
		const queue = list.map((entry) => {
			const ed = getActiveEdition(entry);
			return buildMusicVideoQueueItem(entry, ed?.id || '');
		});
		const startIdx = Math.max(
			0,
			list.findIndex((entry) => entry.key === targetItem.key)
		);
		player.launchStoryCinemaQueue(queue, startIdx, 0, true);
	}

	/**
	 * Plays every Story Cinema entry in `list` sequentially from the first song in full screen.
	 *
	 * @param {import('#lib/data/musicData.js').MusicVideoEntry[]} [list]
	 */
	function watchAllStoryCinema(list = filteredCinema) {
		if (!Array.isArray(list) || list.length === 0) return;
		watchStoryCinema(list[0], list);
	}

	/**
	 * Launches a multi-chapter Feature Story Cinema Movie (starting at `chapterIdx`, default Chapter 1).
	 *
	 * @param {any} moviePlaylist
	 * @param {number} [chapterIdx=0]
	 */
	function watchFeatureMovie(moviePlaylist, chapterIdx = 0) {
		if (!moviePlaylist?.tracks?.length) return;
		player.launchStoryCinemaQueue(moviePlaylist.tracks, chapterIdx, 0, true);
	}

	// Build Schema.org `CollectionPage` + `ItemList` + `BreadcrumbList` structured data (`@graph`)
	// so search engines understand the full catalog of Story Cinema visual films and breadcrumb trail.
	let jsonLdScript = $derived.by(() => {
		const payload = {
			'@context': 'https://schema.org',
			'@graph': [
				{
					'@type': 'CollectionPage',
					'@id': 'https://music.raggiesoft.com/story-cinema#collection',
					name: 'Story Cinema — RaggieSoft Engine Room',
					url: 'https://music.raggiesoft.com/story-cinema',
					description:
						'Watch official Story Cinema across Engine Room Records, featuring multi-chapter feature films, 1980s VHS and 1990s 35mm editions, and synchronized sing-along lyrics.',
					mainEntity: {
						'@type': 'ItemList',
						numberOfItems: allStoryCinema.length,
						itemListElement: allStoryCinema.slice(0, 50).map((item, idx) => ({
							'@type': 'ListItem',
							position: idx + 1,
							url: `https://music.raggiesoft.com${item.editions[0]?.stagePath || item.songPath}`,
							name: `${item.title}${item.versionLabel ? ` (${item.versionLabel})` : ''} — ${item.artist}`
						}))
					}
				},
				{
					'@type': 'BreadcrumbList',
					'@id': 'https://music.raggiesoft.com/story-cinema#breadcrumb',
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
							name: 'Story Cinema',
							item: 'https://music.raggiesoft.com/story-cinema'
						}
					]
				}
			]
		};
		// Escape `<` as `\u003c` so song titles can never prematurely close the `<script>` tag
		const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
		return `<script type="application/ld+json">${safeJson}</` + `script>`;
	});

	// Format total runtime across currently visible Story Cinema songs (e.g., "1 hr 48 min")
	let filteredRuntimeLabel = $derived.by(() => {
		const totalSec = filteredCinema.reduce(
			(sum, item) => sum + (item.durationSeconds || parseDurationToSeconds(item.duration)),
			0
		);
		const hrs = Math.floor(totalSec / 3600);
		const mins = Math.floor((totalSec % 3600) / 60);
		if (hrs > 0) return `${hrs} hr ${mins} min`;
		return `${mins} min`;
	});

	// Toggle state for the consumer-friendly Story Cinema™ Format & Terminology Guide (`#terminology`)
	let showTerminologyGuide = $state(false);

	// `onMount` runs once in the browser after initial HTML hydration
	onMount(() => {
		// Honor deep-link query parameters like `/story-cinema?artist=the-stardust-engine`,
		// `/story-cinema?filter=vhs`, or `#terminology` hash links
		if (typeof window !== 'undefined') {
			if (window.location.hash === '#terminology') {
				showTerminologyGuide = true;
			}
			const params = new URLSearchParams(window.location.search);
			const artistParam = (params.get('artist') || '').trim();
			if (artistParam && allStoryCinema.some((item) => item.artistSlug === artistParam)) {
				selectedArtistSlug = artistParam;
			}
			const filterParam = (params.get('filter') || '').trim();
			if (
				filterParam === 'behind-the-scenes' ||
				filterParam === 'multi-edition' ||
				filterParam === 'vhs' ||
				filterParam === 'live' ||
				filterParam === 'longform'
			) {
				selectedFormatFilter = filterParam;
			}
		}

		// Background-fetch the live CDN `catalog.json` with cache-busting so newly published
		// Story Cinema plates and album covers appear right away without waiting for a reinstall
		fetchFreshCatalog().then((remoteData) => {
			if (remoteData) {
				currentCatalog = remoteData;
			}
		});
	});
</script>

<!--
	`<svelte:head>` injects route-specific SEO tags, canonical URL, OpenGraph cards
	(`<= 60` char `og:title`, `<= 155` char `og:description`), Twitter Card tags,
	and JSON-LD structured data into `<head>` during build-time prerendering.
-->
<svelte:head>
	<title>Story Cinema | RaggieSoft Engine Room — Engine Room Records</title>
	<meta
		name="description"
		content="Watch Story Cinema across Engine Room Records, with multi-chapter feature films, 1980s VHS &amp; 1990s 35mm editions, and synced sing-along lyrics."
	/>
	<link rel="canonical" href="https://music.raggiesoft.com/story-cinema" />

	<!-- Open Graph / Facebook -->
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="RaggieSoft Engine Room — Engine Room Records" />
	<meta property="og:url" content="https://music.raggiesoft.com/story-cinema" />
	<meta property="og:title" content="Story Cinema — RaggieSoft Engine Room" />
	<meta
		property="og:description"
		content="Watch Story Cinema across Engine Room Records, with multi-chapter feature films, 1980s VHS &amp; 1990s 35mm editions, and synced sing-along lyrics."
	/>
	<meta
		property="og:image"
		content="https://assets.raggiesoft.com/engine-room-records/images/og/story-cinema-og.jpg?v=72faf983"
	/>
	<meta
		property="og:image:secure_url"
		content="https://assets.raggiesoft.com/engine-room-records/images/og/story-cinema-og.jpg?v=72faf983"
	/>
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta
		property="og:image:alt"
		content="Story Cinema™ on RaggieSoft Engine Room — Engine Room Records"
	/>

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:site" content="@RaggieSoft" />
	<meta name="twitter:title" content="Story Cinema™ — RaggieSoft Engine Room" />
	<meta
		name="twitter:description"
		content="Watch Story Cinema across Engine Room Records, with multi-chapter feature films, 1980s VHS &amp; 1990s 35mm editions, and synced sing-along lyrics."
	/>
	<meta
		name="twitter:image"
		content="https://assets.raggiesoft.com/engine-room-records/images/og/story-cinema-og.jpg?v=72faf983"
	/>
	<meta
		name="twitter:image:alt"
		content="Story Cinema on RaggieSoft Engine Room — Engine Room Records"
	/>

	<!-- Structured Data (JSON-LD) -->
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html jsonLdScript}
</svelte:head>

<div class="space-y-10">
	<BrowseSectionTabs active="story-cinema" />

	<!-- =================================================================== -->
	<!-- 1. BREADCRUMB & STORY CINEMA THEATER HERO                           -->
	<!-- =================================================================== -->
	<div class="space-y-4">
		<!-- Visible Breadcrumb Navigation matching our JSON-LD BreadcrumbList -->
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
			<span class="font-semibold text-slate-200">Story Cinema</span>
		</nav>

		<!-- Main Theater Marquee Banner with Continuous Queue Launcher & Share Trigger -->
		<section
			class="relative overflow-hidden rounded-3xl border border-rose-500/35 bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-rose-950/35 p-6 shadow-2xl sm:p-8"
		>
			<div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
				<div class="max-w-3xl space-y-2.5">
					<div class="flex flex-wrap items-center gap-2">
						<span
							class="rounded-full border border-rose-500/45 bg-rose-950/80 px-3 py-1 text-[11px] font-extrabold tracking-wider text-rose-200 uppercase"
						>
							Official Story Cinema™ Theater
						</span>
						<span
							class="rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1 font-mono text-xs font-semibold text-slate-300"
						>
							{allStoryCinema.length} Presentations &bull; {totalCinemaEditionsCount} Editions &bull; {cinemaArtists.length}
							Bands
						</span>
					</div>

					<h1 class="text-3xl font-black tracking-tight text-white sm:text-5xl">
						Story Cinema™
					</h1>

					<p class="text-sm leading-relaxed text-slate-300 sm:text-base">
						Experience director-crafted Story Cinema™ presentations across Engine Room
						Records—combining fluid camera motion, original studio and live recordings, and
						line-by-line sing-along lyrics across multi-chapter features, 1980s 4:3 broadcast VHS
						editions, and 1990s 35mm film editions.
					</p>
				</div>

				<div class="flex flex-wrap items-center gap-2.5">
					{#if filteredCinema.length > 0}
						<button
							type="button"
							onclick={() => watchAllStoryCinema(filteredCinema)}
							class="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-rose-600/30 transition-all hover:bg-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
						>
							<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
								<path d="M8 5v14l11-7z" />
							</svg>
							<span>
								Watch {selectedArtistSlug === 'all' &&
								selectedFormatFilter === 'all' &&
								!searchQuery.trim()
									? `All ${filteredCinema.length} Story Cinema`
									: `${filteredCinema.length} Matching Story Cinema`} ({filteredRuntimeLabel})
							</span>
						</button>
					{/if}

					<button
						type="button"
						onclick={() => {
							showTerminologyGuide = !showTerminologyGuide;
							if (showTerminologyGuide && typeof document !== 'undefined') {
								requestAnimationFrame(() => {
									document
										.getElementById('terminology')
										?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
								});
							}
						}}
						aria-expanded={showTerminologyGuide}
						aria-controls="terminology"
						class="inline-flex items-center gap-2 rounded-xl border border-amber-500/45 bg-amber-950/45 px-4 py-3 text-sm font-bold text-amber-100 transition-colors hover:border-amber-400 hover:bg-amber-950/75 hover:text-white"
					>
						<span>Format &amp; Terminology Guide</span>
					</button>

					<button
						type="button"
						onclick={() =>
							shareManager.openModal({
								title: 'Story Cinema — RaggieSoft Engine Room',
								subtitle: 'Engine Room Records',
								description:
									'Watch official Story Cinema across Engine Room Records with synchronized sing-along lyrics.',
								url: 'https://music.raggiesoft.com/story-cinema',
								socialPreview:
									'https://assets.raggiesoft.com/engine-room-records/images/og/story-cinema-og.jpg?v=72faf983',
								sharePrompt: 'Share the Engine Room Records Story Cinema™ theater with friends.'
							})}
						class="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-sm font-bold text-slate-200 transition-colors hover:border-blue-400 hover:bg-slate-800 hover:text-white"
					>
						<span>Share Theater</span>
					</button>
				</div>
			</div>
		</section>

		<!-- Expandable Story Cinema Format & Terminology Guide (`#terminology`) -->
		<section
			id="terminology"
			aria-labelledby="story-cinema-terminology-heading"
			class="overflow-hidden rounded-3xl border border-slate-800/90 bg-slate-900/75 shadow-xl"
		>
			<button
				type="button"
				onclick={() => (showTerminologyGuide = !showTerminologyGuide)}
				aria-expanded={showTerminologyGuide}
				class="flex w-full items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-slate-800/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-inset sm:px-7"
			>
				<div>
					<span
						class="text-[11px] font-extrabold tracking-wider text-amber-300 uppercase"
					>
						Viewer Reference &amp; Format Glossary
					</span>
					<h2
						id="story-cinema-terminology-heading"
						class="mt-0.5 text-base font-extrabold text-white sm:text-lg"
					>
						How Story Cinema™ Works: Presentations, Features, Chapters &amp; Editions
					</h2>
				</div>
				<span
					class="shrink-0 rounded-full border border-slate-700 bg-slate-950/80 px-3 py-1 text-xs font-bold text-slate-200"
				>
					{showTerminologyGuide ? 'Hide Guide' : 'Read Guide'}
				</span>
			</button>

			{#if showTerminologyGuide}
				<div class="border-t border-slate-800/90 px-6 py-6 sm:px-7">
					<p class="max-w-4xl text-xs leading-relaxed text-slate-300 sm:text-sm">
						<strong>Story Cinema™</strong> is Engine Room Records’ visual storytelling medium:
						director-composed cinema plates brought to life with expressive camera motion, original
						studio and live master recordings, authentic period film and broadcast finishes, and
						line-by-line sing-along lyrics. Here is what each label in the theater means:
					</p>

					<dl class="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						<div class="rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
							<dt class="text-xs font-extrabold tracking-wide text-rose-300 uppercase">
								Story Cinema™ Presentation
							</dt>
							<dd class="mt-1.5 text-xs leading-relaxed text-slate-300">
								A complete visual story choreographed to one individual song (such as
								<em>Brother’s Keeper</em> or <em>Light Up the Night</em>), opening directly inside
								full-screen Stage View.
							</dd>
						</div>

						<div class="rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
							<dt class="text-xs font-extrabold tracking-wide text-amber-300 uppercase">
								Story Cinema™ Feature
							</dt>
							<dd class="mt-1.5 text-xs leading-relaxed text-slate-300">
								A continuous multi-song movie—such as <em>From Blueprints to the Stars: The U.S.S.
								Ad Astra</em>, full live concerts, or an <em>Engine Room Records Planetarium</em>
								show—where every song flows straight into the next as one unbroken story.
							</dd>
						</div>

						<div class="rounded-2xl border border-teal-800/60 bg-slate-950/75 p-4">
							<dt class="text-xs font-extrabold tracking-wide text-teal-300 uppercase">
								Behind-the-Scenes Feature
							</dt>
							<dd class="mt-1.5 text-xs leading-relaxed text-slate-300">
								An archival documentary presentation—with film cameras, clapperboards, lighting
								rigs, playback monitors, and sidelined bandmates visible in frame—pulling back the
								curtain on how a pivotal studio or label shoot unfolded rather than presenting a
								finished broadcast cut.
							</dd>
						</div>

						<div class="rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
							<dt class="text-xs font-extrabold tracking-wide text-sky-300 uppercase">
								Chapters &amp; Scenes
							</dt>
							<dd class="mt-1.5 text-xs leading-relaxed text-slate-300">
								Just like an illustrated novel, a multi-song <strong>Feature</strong> is divided
								into musical <strong>Chapters</strong> (one per song), while each visual moment
								inside a song is a <strong>Scene</strong> synchronized to the music.
							</dd>
						</div>

						<div class="rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
							<dt class="text-xs font-extrabold tracking-wide text-emerald-300 uppercase">
								Editions (Alternate Cuts)
							</dt>
							<dd class="mt-1.5 text-xs leading-relaxed text-slate-300">
								Different visual versions of the same song that you can switch between at any
								time—including crisp <strong>16:9 Widescreen Cinema</strong>, warm
								<strong>1990s 35mm Film</strong>, <strong>1980s 4:3 Broadcast VHS</strong> with
								classic on-screen tape graphics, or <strong>True Concert vs. Record-Label
								Promo</strong> perspectives.
							</dd>
						</div>

						<div class="rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
							<dt class="text-xs font-extrabold tracking-wide text-purple-300 uppercase">
								Stage View &amp; Sing-Along Captions
							</dt>
							<dd class="mt-1.5 text-xs leading-relaxed text-slate-300">
								<strong>Stage View</strong> is RaggieSoft Engine Room’s full-screen theater, pairing
								gentle camera pans and zooms (which automatically pause if your device prefers
								reduced motion) with live sing-along captions and companion novel links.
							</dd>
						</div>

						<div class="rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
							<dt class="text-xs font-extrabold tracking-wide text-amber-200 uppercase">
								Fluid Frame &amp; Auto-Sizing Embeds
							</dt>
							<dd class="mt-1.5 text-xs leading-relaxed text-slate-300">
								Found under <strong>Share &amp; Embed</strong> on every card, website embeds scale
								automatically to any phone, tablet, or article column without forcing a rigid width
								or height—either as a simple <strong>Fluid Frame</strong> or an
								<strong>Auto-Sizing Frame</strong> with an interactive chapter bar.
							</dd>
						</div>
					</dl>
				</div>
			{/if}
		</section>
	</div>

	<!-- =================================================================== -->
	<!-- 2. FEATURE-LENGTH & MULTI-CHAPTER STORY CINEMA MOVIES               -->
	<!-- =================================================================== -->
	{#if featureStoryCinemaMovies.length > 0 && selectedFormatFilter === 'all' && !searchQuery.trim() && (selectedArtistSlug === 'all' || featureStoryCinemaMovies.some((m) => m.artistSlug === selectedArtistSlug))}
		<section aria-labelledby="feature-story-cinema-heading" class="space-y-4">
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<div>
					<h2
						id="feature-story-cinema-heading"
						class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
					>
						Feature-Length Multi-Chapter Story Cinema™
					</h2>
					<p class="text-xs text-slate-400 sm:text-sm">
						Continuous multi-chapter Story Cinema™ features that play seamlessly from the very
						beginning
					</p>
				</div>
			</div>

			{#each featureStoryCinemaMovies.filter((m) => selectedArtistSlug === 'all' || m.artistSlug === selectedArtistSlug) as movie (movie.slug)}
				<article
					class="overflow-hidden rounded-3xl border border-amber-500/35 bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-amber-950/25 p-5 shadow-xl sm:p-7"
				>
					<div class="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
						<!-- Left 5 Columns: Stamped 1200x630 Feature Poster Frame -->
						<div class="lg:col-span-5">
							<div
								class="group relative aspect-[1200/630] w-full overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 shadow-xl"
							>
								<img
									src={movie.socialPreview || movie.artwork}
									alt={movie.title}
									width="1200"
									height="630"
									loading="eager"
									decoding="async"
									class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
								/>
								<button
									type="button"
									onclick={() => watchFeatureMovie(movie, 0)}
									class="absolute inset-0 flex items-center justify-center focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-400 focus-visible:ring-inset"
									aria-label="Watch {movie.title} from Chapter 1"
								>
									<span
										class="flex h-12 w-12 items-center justify-center rounded-full bg-rose-600/95 text-white shadow-xl shadow-rose-600/40 transition-transform group-hover:scale-110"
									>
										<svg class="h-6 w-6 translate-x-0.5 fill-current" viewBox="0 0 24 24">
											<path d="M8 5v14l11-7z" />
										</svg>
									</span>
								</button>
							</div>
						</div>

						<!-- Right 7 Columns: Movie Description, Chapter Jump Pills & Launch Bar -->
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
										{@const isDomePreviewCh =
											(!Array.isArray(chTrack.stageMedia) || chTrack.stageMedia.length === 0) &&
											Boolean(chTrack.domeProjectionScene)}
										<button
											type="button"
											onclick={() => watchFeatureMovie(movie, cIdx)}
											class="rounded-full px-3 py-1 text-[11px] font-bold transition-colors {isDomePreviewCh
												? 'border border-dashed border-amber-500/50 bg-slate-950/80 text-amber-200/90 hover:border-amber-400 hover:bg-amber-950/60 hover:text-amber-100'
												: 'border border-slate-700/80 bg-slate-950/80 text-slate-200 hover:border-amber-400/70 hover:bg-amber-950/50 hover:text-amber-100'}"
											title="Jump directly to Chapter {cIdx + 1}: {chTrack.title}{isDomePreviewCh
												? ' (Planetarium Dome Theater Preview — Story Cinema™ scene being built)'
												: ''}"
										>
											▶ Ch. {cIdx + 1}: {chTrack.chapterShortTitle || chTrack.title}{isDomePreviewCh
												? ' (Dome Preview)'
												: ''}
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
									<span>Watch Story Cinema Feature (From Ch. 1)</span>
								</button>

								<button
									type="button"
									onclick={() =>
										shareManager.copyPlaylistStageUrl(movie.slug, `cinema-movie:${movie.slug}`)}
									class="rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-colors sm:text-sm {shareManager.quickCopiedKey ===
									`cinema-movie:${movie.slug}`
										? 'border-emerald-500 bg-emerald-600 text-white'
										: 'border-rose-500/45 bg-rose-950/55 text-rose-100 hover:border-rose-400 hover:bg-rose-600 hover:text-white'}"
								>
									{shareManager.quickCopiedKey === `cinema-movie:${movie.slug}`
										? '✓ Movie Link Copied!'
										: 'Copy Movie Link'}
								</button>

								<button
									type="button"
									onclick={() => shareManager.openForPlaylist(movie, { preferStage: true })}
									class="rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:border-amber-400/60 hover:text-white sm:text-sm"
									title="Share or embed {movie.title} on a website"
								>
									Share &amp; Embed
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
	<!-- 2B. BEHIND-THE-SCENES DOCUMENTARY FEATURES                          -->
	<!-- =================================================================== -->
	{#if behindTheScenesList.length > 0 && (selectedFormatFilter === 'all' || selectedFormatFilter === 'behind-the-scenes') && !searchQuery.trim() && (selectedArtistSlug === 'all' || behindTheScenesList.some((m) => m.artistSlug === selectedArtistSlug))}
		<section aria-labelledby="behind-the-scenes-cinema-heading" class="space-y-4">
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<div>
					<h2
						id="behind-the-scenes-cinema-heading"
						class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
					>
						Behind-the-Scenes Documentary Features
					</h2>
					<p class="text-xs text-slate-400 sm:text-sm">
						Archival documentary reconstructions pulling back the curtain behind the cameras,
						lighting rigs, and playback monitors
					</p>
				</div>
			</div>

			{#each behindTheScenesList.filter((m) => selectedArtistSlug === 'all' || m.artistSlug === selectedArtistSlug) as bts (bts.key)}
				{@const btsEdition = getActiveEdition(bts)}
				{@const btsCopyKey = `cinema-bts:${bts.key}`}
				<article
					class="overflow-hidden rounded-3xl border border-teal-500/40 bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-teal-950/30 p-5 shadow-xl sm:p-7"
				>
					<div class="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
						<div class="lg:col-span-5">
							<div
								class="group relative aspect-[1200/630] w-full overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 shadow-xl"
							>
								<img
									src={btsEdition.thumbnailUrl}
									alt="Behind-the-Scenes Story Cinema™ documentary card for {bts.title} by {bts.artist}"
									width="1200"
									height="630"
									loading="lazy"
									decoding="async"
									class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
								/>
								<button
									type="button"
									onclick={() => watchStoryCinema(bts, [bts])}
									class="absolute inset-0 flex items-center justify-center focus:outline-none focus-visible:ring-4 focus-visible:ring-teal-400 focus-visible:ring-inset"
									aria-label="Watch Behind-the-Scenes Documentary Feature for {bts.title}"
								>
									<span
										class="flex h-12 w-12 items-center justify-center rounded-full bg-teal-600/95 text-white shadow-xl shadow-teal-600/40 transition-transform group-hover:scale-110"
									>
										<svg class="h-6 w-6 translate-x-0.5 fill-current" viewBox="0 0 24 24">
											<path d="M8 5v14l11-7z" />
										</svg>
									</span>
								</button>
							</div>
						</div>

						<div class="flex flex-col justify-between space-y-4 lg:col-span-7">
							<div class="space-y-2.5">
								<div class="flex flex-wrap items-center gap-2">
									<span
										class="rounded-full border border-teal-400/50 bg-teal-950/80 px-3 py-0.5 text-[11px] font-extrabold tracking-wider text-teal-200 uppercase"
									>
										Behind-the-Scenes Documentary Feature
									</span>
									<a
										href={resolve('/[artist]', { artist: bts.artistSlug })}
										class="text-xs font-bold text-rose-300 hover:underline"
									>
										{bts.artist}
									</a>
									<span class="text-xs text-slate-400">
										&bull; {bts.album.title} ({bts.year}) &bull; {bts.duration}
									</span>
								</div>

								<h3 class="text-2xl font-black tracking-tight text-white sm:text-3xl">
									<a
										href={resolve('/[artist]/[album]/[track]', {
											artist: bts.artistSlug,
											album: bts.album.slug,
											track: bts.track.slug
										})}
										class="transition-colors hover:text-teal-200"
									>
										{bts.title}
										{#if bts.storyCinemaSubtitle}
											<span class="block text-base font-bold text-teal-300 sm:text-lg">
												{bts.storyCinemaSubtitle}
											</span>
										{/if}
									</a>
								</h3>

								<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
									{bts.storyCinemaDescription || btsEdition.description}
								</p>
							</div>

							<div class="flex flex-wrap items-center gap-2.5 pt-1">
								<button
									type="button"
									onclick={() => watchStoryCinema(bts, [bts])}
									class="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-teal-600/30 transition-all hover:bg-teal-500 sm:text-sm"
								>
									<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
										<path d="M8 5v14l11-7z" />
									</svg>
									<span>Watch Behind-the-Scenes Feature</span>
								</button>

								<button
									type="button"
									onclick={() =>
										shareManager.copyTrackStageUrl(bts.track, bts.album, btsCopyKey)}
									class="rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-colors sm:text-sm {shareManager.quickCopiedKey ===
									btsCopyKey
										? 'border-emerald-500 bg-emerald-600 text-white'
										: 'border-teal-500/45 bg-teal-950/55 text-teal-100 hover:border-teal-400 hover:bg-teal-600 hover:text-white'}"
								>
									{shareManager.quickCopiedKey === btsCopyKey
										? '✓ Feature Link Copied!'
										: 'Copy Feature Link'}
								</button>

								<button
									type="button"
									onclick={() =>
										shareManager.openForTrack(bts.track, bts.album, { preferStage: true })}
									class="rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:border-teal-400/60 hover:text-white sm:text-sm"
									title="Share or embed {bts.title} on a website"
								>
									Share &amp; Embed
								</button>

								<a
									href={resolve('/[artist]/[album]/[track]', {
										artist: bts.artistSlug,
										album: bts.album.slug,
										track: bts.track.slug
									})}
									class="rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:border-teal-400/60 hover:text-white sm:text-sm"
								>
									Documentary Notes &amp; Scenes &rarr;
								</a>
							</div>
						</div>
					</div>
				</article>
			{/each}
		</section>
	{/if}

	<!-- =================================================================== -->
	<!-- 3. BAND & EDITION FILTER BAR + SEARCH                               -->
	<!-- =================================================================== -->
	<section
		aria-label="Filter Story Cinema by band, edition, or search"
		class="space-y-4 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-5"
	>
		<!-- Band Filter Pills (`aria-pressed` communicates toggle state to screen readers) -->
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
				All Bands ({allStoryCinema.length})
			</button>

			{#each cinemaArtists as band (band.slug)}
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
		<div
			class="flex flex-col justify-between gap-3 border-t border-slate-800/80 pt-3.5 lg:flex-row lg:items-center"
		>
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
					All Story Cinema ({allStoryCinema.length})
				</button>
				{#if behindTheScenesCount > 0}
					<button
						type="button"
						onclick={() => (selectedFormatFilter = 'behind-the-scenes')}
						aria-pressed={selectedFormatFilter === 'behind-the-scenes'}
						class="rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors {selectedFormatFilter ===
						'behind-the-scenes'
							? 'border-teal-400 bg-teal-600 text-white'
							: 'border-slate-800 bg-slate-950/80 text-slate-300 hover:border-teal-400/60 hover:text-white'}"
					>
						Behind the Scenes ({behindTheScenesCount})
					</button>
				{/if}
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
						Multiple Editions ({multiEditionCount})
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
				{#if longformCinemaCount > 0}
					<button
						type="button"
						onclick={() => (selectedFormatFilter = 'longform')}
						aria-pressed={selectedFormatFilter === 'longform'}
						class="rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors {selectedFormatFilter ===
						'longform'
							? 'border-rose-400 bg-rose-600 text-white'
							: 'border-slate-800 bg-slate-950/80 text-slate-300 hover:border-rose-400/60 hover:text-white'}"
					>
						Extended Story Cinema ({longformCinemaCount})
					</button>
				{/if}
				{#if liveCinemaCount > 0}
					<button
						type="button"
						onclick={() => (selectedFormatFilter = 'live')}
						aria-pressed={selectedFormatFilter === 'live'}
						class="rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors {selectedFormatFilter ===
						'live'
							? 'border-emerald-400 bg-emerald-600 text-white'
							: 'border-slate-800 bg-slate-950/80 text-slate-300 hover:border-emerald-400/60 hover:text-white'}"
					>
						Live Concert Story Cinema ({liveCinemaCount})
					</button>
				{/if}
				{#if wipCinemaCount > 0}
					<button
						type="button"
						onclick={() => (selectedFormatFilter = 'wip')}
						aria-pressed={selectedFormatFilter === 'wip'}
						class="rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors {selectedFormatFilter ===
						'wip'
							? 'border-amber-400 bg-amber-600 text-white'
							: 'border-dashed border-amber-500/45 bg-slate-950/80 text-amber-200 hover:border-amber-400 hover:text-white'}"
					>
						Planetarium Work in Progress ({wipCinemaCount})
					</button>
				{/if}
			</div>

			<div class="relative w-full lg:w-80">
				<label for="story-cinema-search-input" class="sr-only">
					Search Story Cinema by song, band, or album
				</label>
				<input
					id="story-cinema-search-input"
					type="search"
					bind:value={searchQuery}
					placeholder="Search Story Cinema by song, album, or year..."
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
	<!-- 4. ARTIST-GROUPED WIDESCREEN STORY CINEMA GALLERIES                 -->
	<!-- =================================================================== -->
	{#if filteredCinema.length === 0}
		<div class="rounded-2xl border border-dashed border-slate-800 p-12 text-center">
			<p class="text-base font-semibold text-slate-300">
				No Story Cinema presentations matched your current filter.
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
				Show All Story Cinema
			</button>
		</div>
	{:else}
		<div class="space-y-12">
			{#each groupedByArtist as group (group.slug)}
				<section
					id="story-cinema-{group.slug}"
					aria-labelledby="story-cinema-heading-{group.slug}"
					class="space-y-5"
				>
					<!-- Band Section Header + Play All Band Story Cinema Button -->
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
									id="story-cinema-heading-{group.slug}"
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
									{group.videos.length === 1
										? 'Story Cinema presentation'
										: 'Story Cinema presentations'} in chronological story order
								</p>
							</div>
						</div>

						<div class="flex flex-wrap items-center gap-2">
							<button
								type="button"
								onclick={() => watchAllStoryCinema(group.videos)}
								class="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-rose-500"
							>
								<svg class="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
									<path d="M8 5v14l11-7z" />
								</svg>
								<span>Play All {group.name} Story Cinema ({group.videos.length})</span>
							</button>
							<a
								href="{resolve('/[artist]', { artist: group.slug })}#story-cinema"
								class="rounded-xl border border-slate-700/80 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-blue-400 hover:text-white"
							>
								Artist Profile &rarr;
							</a>
						</div>
					</div>

					<!-- 3-Column Widescreen 16:9 Story Cinema Card Grid -->
					<div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
						{#each group.videos as video (video.key)}
							{@const activeEdition = getActiveEdition(video)}
							{@const copyKey = `cinema-hub:${video.key}:${activeEdition.id || 'default'}`}
							<article
								class="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 shadow-xl transition-all hover:border-rose-500/45 hover:bg-slate-900"
							>
								<div>
									<!-- Stamped 1200x630 Story Cinema™ Poster Card + Click-to-Watch Overlay -->
									<div class="relative aspect-[1200/630] w-full overflow-hidden bg-slate-950">
										<img
											src={activeEdition.thumbnailUrl}
											alt="Story Cinema™ card for {video.title} by {video.artist}"
											width="1200"
											height="630"
											loading="lazy"
											decoding="async"
											class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
										/>

										<!-- Center Play Button Overlay -->
										<button
											type="button"
											onclick={() => watchStoryCinema(video, group.videos)}
											class="absolute inset-0 flex items-center justify-center bg-slate-950/0 transition-colors group-hover:bg-slate-950/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-inset"
											aria-label="Watch {video.title}{video.editions.length > 1
												? ` (${activeEdition.pillLabel})`
												: ''} Story Cinema by {video.artist}"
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

									<!-- Multi-Edition Switcher Strip (for songs with 2+ distinct Story Cinema cuts!) -->
									{#if video.editions.length > 1}
										<div
											class="flex flex-wrap items-center gap-1.5 border-b border-slate-800/80 bg-slate-950/75 px-3.5 py-2.5"
											role="group"
											aria-label="Choose Story Cinema edition for {video.title}"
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
													onclick={() => selectCinemaEdition(video.key, ed.id)}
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

										<p class="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
											<a
												href={resolve('/[artist]/[album]', {
													artist: video.artistSlug,
													album: video.album.slug
												})}
												class="font-semibold text-slate-300 hover:text-white hover:underline"
											>
												{video.album.title}
											</a>
											<span>&bull; {video.year}</span>
											<span>&bull; {video.duration}</span>
											{#if video.hasSyncedLyrics}
												<span
													class="rounded bg-emerald-950/85 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300"
												>
													Synced Lyrics
												</span>
											{/if}
											{#if video.isBehindTheScenes}
												<span
													class="rounded border border-teal-400/50 bg-teal-950/85 px-1.5 py-0.5 text-[10px] font-bold text-teal-200"
												>
													Behind the Scenes
												</span>
											{/if}
											{#if video.isWorkInProgress}
												<span
													class="rounded border border-dashed border-amber-400/70 bg-amber-950/85 px-1.5 py-0.5 text-[10px] font-bold text-amber-200"
												>
													Work in Progress
												</span>
											{/if}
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
										onclick={() => watchStoryCinema(video, group.videos)}
										class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
									>
										<svg class="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
											<path d="M8 5v14l11-7z" />
										</svg>
										<span>
											{video.editions.length > 1
												? `Watch (${activeEdition.pillLabel})`
												: video.isBehindTheScenes
													? 'Watch Behind the Scenes'
													: 'Watch Story Cinema'}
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
										title="Copy direct shareable link for this Story Cinema song"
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
										title="Share or embed {video.title} on a website"
									>
										Share &amp; Embed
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
