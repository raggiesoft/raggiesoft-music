<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/[artist]/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/[artist]
	 *             (e.g., `/the-stardust-engine`, `/fractured-prisms`)
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * Paired with `src/routes/[artist]/+page.js` (which resolves `params.artist`
	 * into `{ artist, artistAlbums, featuredTracks, relatedArtists }`), this
	 * component renders a band's dedicated profile and complete discography!
	 *
	 * HOW `data` PROP REACTIVITY WORKS WHEN CLICKING BETWEEN BANDS:
	 * When you are viewing `/the-stardust-engine` and click a "Related Artist" card
	 * at the bottom (say, `/firelight`), SvelteKit re-runs `load()` in `+page.js`
	 * and updates the `data` prop on THIS same component instance! Wrapping
	 * `data.artist`, `data.artistAlbums`, etc. inside `$derived(...)` guarantees
	 * that every heading, SEO tag, and album list updates seamlessly.
	 *
	 * Architectural Principles:
	 * 1. Artist-First Heading Hierarchy: The Artist Name is the primary `<h1>`
	 *    heading at the top of the page.
	 * 2. Hierarchical URLs: Every album links to `/[artist]/[album]` and every
	 *    song links to `/[artist]/[album]/[track]`.
	 * 3. Collapsible Search & Filter Menu: Toolbar button opens `SearchFilterModal`
	 *    bound to local `$state` filters (`searchQuery`, `activeTypeFilter`, `activeStatusFilter`).
	 * 4. Book-Reader-Style Social Sharing: Includes both a Share Modal for
	 *    individual albums and an inline `<ShareSection />` at the bottom.
	 * ============================================================================
	 */
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { player } from '#lib/player.svelte.js';
	import {
		albumTypeDefinitions,
		allAlbums,
		buildMusicVideoQueueItem,
		formatAlbumQueue,
		getOtherAlbumVersions,
		getReleaseFormatBadgeLabel,
		getSongCountSummaryText,
		isPartialRelease,
		isSecondaryAlbumEdition
	} from '#lib/data/musicData.js';
	import { getArtistStudioPlaylist, getCuratedPlaylistBySlug } from '#lib/playlists.svelte.js';
	import { shareManager } from '#lib/share.svelte.js';
	import { buildArtistJsonLdScript, buildArtistSeoMeta, ensureRealWorldDate } from '#lib/seo.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import { getGlobalBannerCopy } from '#lib/i18nGlobalBanners.js';
	import StoreButton from '#lib/components/StoreButton.svelte';
	import ShareSection from '#lib/components/ShareSection.svelte';
	import ShareModal from '#lib/components/ShareModal.svelte';
	import SearchFilterModal from '#lib/components/SearchFilterModal.svelte';

	// Receive `{ artist, artistAlbums, featuredTracks, relatedArtists }` from `[artist]/+page.js`
	let { data } = $props();

	// Derive reactive references so navigating client-side between artists refreshes everything
	let artist = $derived(data.artist);
	let artistAlbums = $derived(data.artistAlbums);
	let featuredTracks = $derived(data.featuredTracks || []);
	let showcaseSlideshow = $derived(data.showcaseSlideshow || null);
	let artistVideos = $derived(data.artistVideos || []);
	let relatedArtists = $derived(data.relatedArtists || []);
	let seo = $derived(buildArtistSeoMeta(artist));
	let bannerCopy = $derived(getGlobalBannerCopy(musicI18n.locale));

	// Per-card active video edition selection (`video.key` -> `edition.id`) & expand toggle
	let selectedArtistVideoEditions = $state(/** @type {Record<string, string>} */ ({}));
	let showAllArtistVideos = $state(false);
	$effect(() => {
		// Reset expanded toggle when navigating between different artist profiles
		const _slug = artist.slug;
		if (_slug) {
			showAllArtistVideos = false;
		}
	});

	// Rank highlights first when collapsed (multi-edition cuts & extended story videos first),
	// and switch to pure chronological story order when expanded to all videos!
	let displayedArtistVideos = $derived.by(() => {
		if (showAllArtistVideos || artistVideos.length <= 6) {
			return artistVideos;
		}
		const ranked = [...artistVideos].sort((a, b) => {
			const multiDiff = (b.editions.length > 1 ? 1 : 0) - (a.editions.length > 1 ? 1 : 0);
			if (multiDiff !== 0) return multiDiff;
			const maxScenesA = Math.max(...a.editions.map((e) => e.sceneCount));
			const maxScenesB = Math.max(...b.editions.map((e) => e.sceneCount));
			if (maxScenesB !== maxScenesA) return maxScenesB - maxScenesA;
			return a.sortDate.localeCompare(b.sortDate);
		});
		return ranked.slice(0, 6);
	});

	/**
	 * Resolves the currently selected video edition on an artist Music Video card.
	 * @param {import('#lib/data/musicData.js').MusicVideoEntry} video
	 */
	function getActiveArtistVideoEdition(video) {
		const chosen = selectedArtistVideoEditions[video.key];
		if (chosen) {
			const matched = video.editions.find((e) => e.id === chosen);
			if (matched) return matched;
		}
		return video.editions[0];
	}

	/**
	 * Selects an alternate video edition pill on an artist Music Video card.
	 * @param {string} videoKey
	 * @param {string} editionId
	 */
	function selectArtistVideoEdition(videoKey, editionId) {
		selectedArtistVideoEditions = {
			...selectedArtistVideoEditions,
			[videoKey]: editionId
		};
	}

	/**
	 * Launches a specific Music Video (pinned to its selected edition) inside the
	 * band's full chronological Music Video queue in full-screen stage view.
	 * @param {import('#lib/data/musicData.js').MusicVideoEntry} targetVideo
	 */
	function watchArtistMusicVideo(targetVideo) {
		const list = artistVideos.length > 0 ? artistVideos : [targetVideo];
		const queue = list.map((item) => {
			const ed = getActiveArtistVideoEdition(item);
			return buildMusicVideoQueueItem(item, ed?.id || '');
		});
		const startIdx = Math.max(
			0,
			list.findIndex((item) => item.key === targetVideo.key)
		);
		player.launchStoryCinemaQueue(queue, startIdx, 0, true);
	}

	/**
	 * Plays all Music Videos by this artist sequentially from the first video.
	 */
	function watchAllArtistMusicVideos() {
		if (artistVideos.length === 0) return;
		watchArtistMusicVideo(artistVideos[0]);
	}

	// Interactive preview chapter & page indices for the band's flagship Story Cinema Showcase card
	let artistShowcaseChapterIdx = $state(0);
	let artistShowcaseSceneIdx = $state(0);
	$effect(() => {
		artistShowcaseChapterIdx = 0;
		artistShowcaseSceneIdx = showcaseSlideshow ? showcaseSlideshow.defaultSceneIdx : 0;
	});
	let artistShowcasePlaylist = $derived(
		showcaseSlideshow?.definition?.playlistSlug
			? getCuratedPlaylistBySlug(showcaseSlideshow.definition.playlistSlug, allAlbums)
			: null
	);
	let activeArtistShowcaseTrack = $derived(
		artistShowcasePlaylist?.tracks?.length
			? artistShowcasePlaylist.tracks[
					Math.min(Math.max(0, artistShowcaseChapterIdx), artistShowcasePlaylist.tracks.length - 1)
				]
			: showcaseSlideshow?.track || null
	);
	let activeArtistShowcaseAlbum = $derived(
		activeArtistShowcaseTrack && artistShowcasePlaylist
			? allAlbums.find(
					(a) =>
						a.artistSlug === activeArtistShowcaseTrack.artistSlug &&
						a.slug === activeArtistShowcaseTrack.albumSlug
				) || showcaseSlideshow?.album
			: showcaseSlideshow?.album || null
	);
	let artistShowcaseScenes = $derived(
		Array.isArray(activeArtistShowcaseTrack?.stageMedia) ? activeArtistShowcaseTrack.stageMedia : []
	);
	let activeArtistShowcaseScene = $derived(
		artistShowcaseScenes.length > 0
			? artistShowcaseScenes[
					Math.min(Math.max(0, artistShowcaseSceneIdx), artistShowcaseScenes.length - 1)
				]
			: null
	);
	$effect(() => {
		if (artistShowcaseScenes.length > 0) {
			player.precacheStageMedia(artistShowcaseScenes);
		}
	});

	// Optional local filter `$state` within this artist's catalog (two-way bound to `SearchFilterModal`)
	let searchQuery = $state('');
	let activeTypeFilter = $state('all');
	let activeStatusFilter = $state('all');
	let albumSortOrder = $state(/** @type {'newest' | 'narrative'} */ ('newest'));
	let expandedAlbumId = $state(/** @type {string | null} */ (null));
	let showFilterMenu = $state(false);

	onMount(() => {
		try {
			const savedSort = window.localStorage.getItem('er_album_sort_order');
			if (savedSort === 'newest' || savedSort === 'narrative') {
				albumSortOrder = savedSort;
			}
		} catch {
			// Ignore private-browsing storage restrictions
		}
	});

	/**
	 * Updates and persists the listener's preferred album release ordering.
	 * @param {'newest' | 'narrative'} nextOrder
	 */
	function setAlbumSortOrder(nextOrder) {
		albumSortOrder = nextOrder;
		if (typeof window !== 'undefined') {
			try {
				window.localStorage.setItem('er_album_sort_order', nextOrder);
			} catch {
				// Ignore private-browsing storage restrictions
			}
		}
	}

	/**
	 * Sorts an artist's albums in either reverse chronological (`'newest'`, default)
	 * or narrative release order (`'narrative'`).
	 * @param {import('#lib/data/musicData.js').Album[]} list
	 * @param {'newest' | 'narrative'} order
	 */
	function sortArtistAlbums(list, order) {
		return [...list].sort((a, b) => {
			const dateA = a.temporalCoverage || a.year || '';
			const dateB = b.temporalCoverage || b.year || '';
			if (dateA !== dateB) {
				return order === 'newest' ? dateB.localeCompare(dateA) : dateA.localeCompare(dateB);
			}
			const aMoon1 = a.slug.includes('sanctuary-zero-g');
			const bMoon1 = b.slug.includes('sanctuary-zero-g');
			if (aMoon1 !== bMoon1) {
				return order === 'newest' ? (aMoon1 ? 1 : -1) : aMoon1 ? -1 : 1;
			}
			return order === 'newest' ? b.slug.localeCompare(a.slug) : a.slug.localeCompare(b.slug);
		});
	}

	// Share Modal state for individual album cards
	let shareModalData = $state(/** @type {any} */ (null));

	// Filter this artist's albums based on any active search or type filter
	// (defaulting multi-disc families like Live at the Crucible AND expanded Deluxe reissues
	// like Electric Color (Deluxe Edition) / Neon Hearts (Deluxe Edition) into their original albums!)
	let filteredArtistAlbums = $derived(
		sortArtistAlbums(
			artistAlbums.filter((album) => {
				if (!searchQuery.trim() && isSecondaryAlbumEdition(album, allAlbums)) {
					return false;
				}
				if (activeStatusFilter !== 'all' && album.status !== activeStatusFilter) return false;
			if (activeTypeFilter !== 'all' && (album.albumType || 'studio') !== activeTypeFilter)
				return false;
			if (searchQuery.trim()) {
				const q = searchQuery.toLowerCase().trim();
				const matchAlbum =
					album.title.toLowerCase().includes(q) ||
					album.genre.toLowerCase().includes(q) ||
					album.year.includes(q) ||
					(album.temporalCoverage && album.temporalCoverage.includes(q));
				const matchTrack = album.tracks.some(
					(t) =>
						t.title.toLowerCase().includes(q) ||
						musicI18n.trackTitle(t).toLowerCase().includes(q) ||
						(t.loreNote && t.loreNote.toLowerCase().includes(q)) ||
						(t.lyrics && t.lyrics.toLowerCase().includes(q)) ||
						(t.isrc && t.isrc.toLowerCase().includes(q))
				);
				return matchAlbum || matchTrack;
			}
			return true;
		}),
		albumSortOrder
		)
	);

	// Group filtered albums by production category (Studio, Live, Compilation, Soundtrack)
	let groupedSections = $derived.by(() => {
		return albumTypeDefinitions
			.map((def) => ({
				...def,
				albums: filteredArtistAlbums.filter((a) => (a.albumType || 'studio') === def.id)
			}))
			.filter((sec) => sec.albums.length > 0);
	});

	// Count of active local filters
	let activeFilterCount = $derived(
		(searchQuery.trim() ? 1 : 0) +
			(activeTypeFilter !== 'all' ? 1 : 0) +
			(activeStatusFilter !== 'all' ? 1 : 0)
	);

	// Dynamic beginning-to-end Studio Albums marathon playlist for this band
	// (excludes live albums, compilations, box sets, and duplicate deluxe reissues).
	let artistStudioPlaylist = $derived(getArtistStudioPlaylist(artist.slug, allAlbums));

	// Canonical Schema.org MusicGroup + BreadcrumbList JSON-LD (@graph)
	let jsonLdScript = $derived(buildArtistJsonLdScript(artist, artistAlbums));

	/**
	 * Plays all canonical studio albums by this artist in chronological front-to-back order
	 * (excluding live albums, compilation war chests, and duplicate anniversary reissues).
	 */
	function playArtistStudioAlbums() {
		if (artistStudioPlaylist?.tracks?.length) {
			player.isShuffle = false;
			player.loadQueue(artistStudioPlaylist.tracks, 0, true);
		}
	}

	/**
	 * Plays all playable tracks across the artist's entire discography in chronological order.
	 */
	function playArtistCatalog() {
		const combinedQueue = artistAlbums.flatMap((alb) => formatAlbumQueue(alb));
		if (combinedQueue.length > 0) {
			player.loadQueue(combinedQueue, 0, true);
		}
	}

	/**
	 * Plays a specific album from this artist.
	 * @param {import('#lib/data/musicData.js').Album} album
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
				if (matchingIndex !== -1) targetIndex = matchingIndex;
			}
			player.loadQueue(queue, targetIndex, true);
		}
	}

	/**
	 * Plays a specific track from an album.
	 * @param {import('#lib/data/musicData.js').Album} album
	 * @param {import('#lib/data/musicData.js').Track} track
	 */
	function playTrack(album, track) {
		if (!track.isPlayable || !track.audioUrl) return;
		const queue = formatAlbumQueue(album);
		let qIdx = queue.findIndex((item) => item.id === track.id);
		if (qIdx === -1 && track.isrc) {
			const targetIsrc = track.isrc.trim().toUpperCase();
			qIdx = queue.findIndex((item) => (item.isrc || '').trim().toUpperCase() === targetIsrc);
		}
		if (qIdx !== -1) {
			player.loadQueue(queue, qIdx, true);
		}
	}

	/**
	 * Launches the band's flagship Story Cinema showcase straight into the
	 * Full-Screen Story Cinema & Sing-Along Stage at `seekSec`.
	 *
	 * @param {import('#lib/data/musicData.js').Album} album
	 * @param {import('#lib/data/musicData.js').Track} track
	 * @param {number | null} [seekSec=null]
	 */
	function launchArtistShowcaseStage(album, track, seekSec = null, fromBeginning = true) {
		if (artistShowcasePlaylist?.tracks?.length) {
			const startChapter = fromBeginning
				? 0
				: Math.min(Math.max(0, artistShowcaseChapterIdx), artistShowcasePlaylist.tracks.length - 1);
			const targetSeek = fromBeginning ? 0 : seekSec || 0;
			player.launchStoryCinemaQueue(artistShowcasePlaylist.tracks, startChapter, targetSeek, true);
			return;
		}
		if (!album || !track?.isPlayable || !track.audioUrl) return;
		const queue = formatAlbumQueue(album);
		const qIdx = queue.findIndex(
			(item) => item.id === track.id || (item.isrc && item.isrc === track.isrc)
		);
		if (qIdx !== -1) {
			player.launchStoryCinemaQueue(queue, qIdx, fromBeginning ? 0 : seekSec, true);
		}
	}

	/**
	 * Opens the book-reader-style Share Modal for a specific album.
	 * @param {import('#lib/data/musicData.js').Album} album
	 */
	function openAlbumShareModal(album) {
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
	<title>{seo.title}</title>
	<meta name="description" content={seo.description} />
	<link rel="canonical" href={seo.canonicalUrl} />

	<!-- Open Graph / Facebook -->
	<meta property="og:type" content="profile" />
	<meta property="og:site_name" content="RaggieSoft Engine Room — Engine Room Records" />
	<meta property="og:url" content={seo.canonicalUrl} />
	<meta property="og:title" content={seo.ogTitle} />
	<meta property="og:description" content={seo.description} />
	<meta property="og:image" content={artist.socialPreview} />
	<meta property="og:image:secure_url" content={artist.socialPreview} />
	<meta
		property="og:image:type"
		content={String(artist.socialPreview).split('?')[0].toLowerCase().endsWith('.png')
			? 'image/png'
			: 'image/jpeg'}
	/>
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta
		property="og:image:alt"
		content="{artist.name} — Albums, Songs & Lore on RaggieSoft Engine Room"
	/>

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={seo.ogTitle} />
	<meta name="twitter:description" content={seo.description} />
	<meta name="twitter:image" content={artist.socialPreview} />
	<meta
		name="twitter:image:alt"
		content="{artist.name} — Albums, Songs & Lore on RaggieSoft Engine Room"
	/>

	<!-- Structured Data (JSON-LD) -->
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html jsonLdScript}
</svelte:head>

<div class="space-y-10">
	<!-- Breadcrumb & Search Menu Trigger Bar -->
	<div class="flex flex-wrap items-center justify-between gap-4">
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
			<a
				href={resolve('/artists')}
				class="transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
			>
				Artists
			</a>
			<span class="text-slate-600">/</span>
			<span class="font-semibold text-slate-200">{artist.name}</span>
		</nav>

		<button
			type="button"
			onclick={() => (showFilterMenu = true)}
			class="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3.5 py-2 text-xs font-bold text-slate-200 shadow-sm transition-all hover:border-blue-500/60 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:text-sm"
		>
			<svg class="h-4 w-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
				<path
					stroke-linecap="round"
					stroke-linejoin="round"
					stroke-width="2"
					d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
				/>
			</svg>
			<span>Search &amp; Filter Catalog</span>
			{#if activeFilterCount > 0}
				<span class="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
					{activeFilterCount}
				</span>
			{/if}
		</button>
	</div>

	<!-- =================================================================== -->
	<!-- ARTIST HERO HEADER (Artist Name is the top <h1> heading)            -->
	<!-- =================================================================== -->
	<section
		class="relative rounded-3xl border border-slate-800/80 bg-gradient-to-b from-slate-900/90 via-slate-900/60 to-slate-950/80 p-6 shadow-2xl backdrop-blur-xl sm:p-10"
	>
		<div
			class="flex flex-col items-center gap-6 text-center md:flex-row md:items-start md:gap-10 md:text-left"
		>
			<!-- Artist Crest / Emblem -->
			{#if artist.logo}
				<div
					class="h-36 w-36 shrink-0 overflow-hidden rounded-3xl border border-slate-700/80 bg-slate-950 p-2 shadow-2xl sm:h-44 sm:w-44"
				>
					<img
						src={artist.logo}
						alt="{artist.name} official band emblem"
						width="176"
						height="176"
						fetchpriority="high"
						decoding="async"
						class="h-full w-full rounded-2xl object-contain"
					/>
				</div>
			{:else}
				<div
					class="flex h-36 w-36 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-tr from-blue-700 to-indigo-700 text-5xl font-black text-white shadow-2xl sm:h-44 sm:w-44"
				>
					{artist.name.charAt(0)}
				</div>
			{/if}

			<div class="flex flex-1 flex-col justify-between">
				<div>
					<div class="mb-3 flex flex-wrap items-center justify-center gap-2 md:justify-start">
						<span
							class="rounded-md border border-blue-700/50 bg-blue-950/80 px-2.5 py-0.5 font-mono text-xs font-bold tracking-wider text-blue-300 uppercase"
						>
							Official Artist Profile
						</span>
						<span
							class="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-300"
						>
							{musicI18n.t(`Active: ${artist.yearsActive}`)}
						</span>
						<span class="font-mono text-xs font-semibold text-slate-400">
							{musicI18n.t(
								`${artist.albumCount} ${artist.albumCount === 1 ? 'Release' : 'Releases'} • ${artist.playableTrackCount} ${artist.playableTrackCount === 1 ? 'Song' : 'Songs'} Available`
							)}
						</span>
					</div>

					<!-- Primary Top Heading: Artist Name -->
					<h1 class="text-3xl font-black tracking-tight text-white sm:text-5xl">
						{artist.name}
					</h1>

					<!-- Genre Pills -->
					<div class="mt-3 flex flex-wrap items-center justify-center gap-1.5 md:justify-start">
						{#each musicI18n.artistGenres(artist) as genre, gIdx (gIdx)}
							<span
								class="rounded-full border border-slate-700/80 bg-slate-800/70 px-3 py-0.5 text-xs font-medium text-slate-300"
							>
								{genre}
							</span>
						{/each}
					</div>

					<!-- Canonical Artist Biography -->
					<p class="mt-4 max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-base">
						{musicI18n.artistDescription(artist)}
					</p>

					<!-- Explicit Fictional-Universe & Real-World Provenance Disclosure -->
					<div
						class="mt-4 max-w-3xl rounded-2xl border border-slate-800/90 bg-slate-950/70 px-4 py-3 text-left text-xs leading-relaxed text-slate-300"
					>
						<!-- eslint-disable-next-line svelte/no-at-html-tags -->
						{@html bannerCopy.artistProvenanceHtml(
							artist.name,
							musicI18n.artistYearsActive(artist)
						)}
					</div>
				</div>

				<!-- Hero Action Buttons (RaggieSoft Engine Room Primary, External DSPs Secondary) -->
				<div class="mt-6 border-t border-slate-800/80 pt-5">
					<div class="flex flex-wrap items-center justify-center gap-3 md:justify-start">
						<!-- 1. Primary Onsite High-Quality Stream (Studio Albums Marathon + Full Catalog) -->
						{#if artistStudioPlaylist?.tracks?.length}
							<button
								type="button"
								onclick={playArtistStudioAlbums}
								class="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/30 transition-all hover:bg-emerald-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
							>
								<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
									<path d="M8 5v14l11-7z" />
								</svg>
								<span>
									Play Studio Albums ({artistStudioPlaylist.includedAlbums.length}
									{artistStudioPlaylist.includedAlbums.length === 1 ? 'Album' : 'Albums'} &bull; {artistStudioPlaylist
										.tracks.length} Songs)
								</span>
							</button>

							<a
								href={resolve('/playlists/[slug]', { slug: artistStudioPlaylist.slug })}
								class="flex items-center gap-2 rounded-xl border border-emerald-500/45 bg-emerald-950/50 px-4 py-3 text-sm font-bold text-emerald-100 transition-colors hover:border-emerald-400 hover:bg-emerald-600 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
							>
								<span>Studio Playlist &rarr;</span>
							</a>
						{/if}

						{#if artist.playableTrackCount > 0}
							<button
								type="button"
								onclick={playArtistCatalog}
								class="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/30 transition-all hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							>
								<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24">
									<path d="M8 5v14l11-7z" />
								</svg>
								<span>Play Full Catalog ({artist.playableTrackCount} Songs)</span>
							</button>
						{/if}

						{#if artistVideos.length > 0}
							<a
								href="#story-cinema"
								class="flex items-center gap-2 rounded-xl border border-rose-500/50 bg-rose-950/65 px-4 py-3 text-sm font-bold text-rose-100 shadow-md shadow-rose-950/30 transition-colors hover:border-rose-400 hover:bg-rose-600 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
							>
								<svg
									class="h-4 w-4 fill-current text-rose-300"
									viewBox="0 0 24 24"
									aria-hidden="true"
								>
									<path d="M8 5v14l11-7z" />
								</svg>
								<span>Story Cinema ({artistVideos.length})</span>
							</a>
						{/if}

						<a
							href="#share-artist-section"
							class="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/90 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
						>
							<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path
									stroke-linecap="round"
									stroke-linejoin="round"
									stroke-width="2"
									d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
								/>
							</svg>
							Share Profile
						</a>

						{#if artist.loreUrl}
							<a
								href={artist.loreUrl}
								target="_blank"
								rel="noopener noreferrer"
								class="flex items-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-950/50 px-4 py-3 text-sm font-semibold text-indigo-200 transition-colors hover:border-indigo-400 hover:bg-indigo-900/60 hover:text-white"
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
								<span>Official Lore Archive (RaggieSoft.com)</span>
								<svg
									class="h-3.5 w-3.5 opacity-80"
									fill="none"
									viewBox="0 0 24 24"
									stroke="currentColor"
								>
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
									/>
								</svg>
							</a>
						{/if}

						<!-- Secondary De-Emphasized External DSP Link -->
						<StoreButton
							type={artist.dspTargetType || 'artist'}
							size="medium"
							compactLabel={true}
							spotifyId={artist.spotifyId}
							appleId={artist.appleId}
							amazonId={artist.amazonId}
							youtubeId={artist.youtubeId}
							storefrontUrl={artist.storefrontUrl}
						/>

						<a
							href={resolve('/discography')}
							class="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-sm font-medium text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
						>
							All Label Artists &rarr;
						</a>
					</div>
				</div>
			</div>
		</div>
	</section>

	<!-- =================================================================== -->
	<!-- FLAGSHIP STORY CINEMA SHOWCASE FOR THIS BAND                        -->
	<!-- =================================================================== -->
	{#if showcaseSlideshow && activeArtistShowcaseAlbum && activeArtistShowcaseTrack && activeFilterCount === 0}
		{@const scAlbum = activeArtistShowcaseAlbum}
		{@const scTrack = activeArtistShowcaseTrack}
		{@const scDef = showcaseSlideshow.definition}
		<section
			aria-labelledby="artist-story-cinema-showcase-heading"
			class="relative overflow-hidden rounded-3xl border border-rose-500/35 bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-rose-950/30 p-5 shadow-2xl sm:p-8"
		>
			<div class="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center lg:gap-8">
				<!-- Left 7 Columns: Widescreen 16:9 Interactive Story Cinema Frame + Scene Filmstrip -->
				<div class="space-y-3 lg:col-span-7">
					<div
						class="group relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 shadow-2xl"
					>
						{#if artistShowcaseScenes.length > 0}
							{#each artistShowcaseScenes as scene, idx (idx)}
								{@const isActiveScene =
									idx ===
									Math.min(Math.max(0, artistShowcaseSceneIdx), artistShowcaseScenes.length - 1)}
								<img
									src={scene.poster || scene.src}
									alt={isActiveScene ? musicI18n.sceneAlt(scene) : ''}
									aria-hidden={!isActiveScene}
									width="1280"
									height="720"
									loading="lazy"
									decoding="async"
									class="absolute inset-0 h-full w-full object-cover transition-opacity duration-300 motion-reduce:transition-none {isActiveScene
										? 'z-[2] opacity-100 group-hover:scale-[1.02]'
										: 'pointer-events-none z-[1] opacity-0'}"
								/>
							{/each}
						{:else}
							<img
								src={scAlbum.socialPreview || scAlbum.artwork}
								alt="Story Cinema scene from {scTrack.title} by {artist.name}"
								width="1280"
								height="720"
								loading="lazy"
								decoding="async"
								class="h-full w-full object-cover"
							/>
						{/if}
						<div
							class="pointer-events-none absolute inset-0 z-[3] bg-gradient-to-t from-slate-950/90 via-slate-950/15 to-transparent"
						></div>

						{#if activeArtistShowcaseScene}
							<div
								class="absolute top-3 left-3 z-[4] flex flex-wrap items-center gap-2 rounded-full border border-slate-700/80 bg-slate-950/85 px-3 py-1 text-[11px] font-bold text-rose-200 backdrop-blur-md"
							>
								<span>
									{#if artistShowcasePlaylist?.tracks?.length}
										Chapter {Math.min(
											artistShowcaseChapterIdx + 1,
											artistShowcasePlaylist.tracks.length
										)} of {artistShowcasePlaylist.tracks.length} &bull; Page {Math.min(
											artistShowcaseSceneIdx + 1,
											artistShowcaseScenes.length
										)} of {artistShowcaseScenes.length}
									{:else}
										Page {Math.min(artistShowcaseSceneIdx + 1, artistShowcaseScenes.length)} of
										{artistShowcaseScenes.length}
									{/if}
								</span>
								<span class="text-slate-500" aria-hidden="true">&bull;</span>
								<span class="font-mono text-white">
									{player.formatTime(activeArtistShowcaseScene.start)}
								</span>
							</div>
						{/if}

						<div
							class="absolute right-3 bottom-3 left-3 z-[4] flex items-end justify-between gap-3"
						>
							<div class="min-w-0">
								{#if activeArtistShowcaseScene?.kicker}
									<p class="truncate text-[11px] font-bold tracking-wider text-rose-300 uppercase">
										{musicI18n.sceneKicker(activeArtistShowcaseScene)}
									</p>
								{/if}
								{#if activeArtistShowcaseScene?.caption}
									<p class="mt-0.5 line-clamp-2 text-xs leading-snug text-slate-100 sm:text-sm">
										{musicI18n.sceneCaption(activeArtistShowcaseScene)}
									</p>
								{/if}
							</div>

							<button
								type="button"
								onclick={() =>
									launchArtistShowcaseStage(
										scAlbum,
										scTrack,
										activeArtistShowcaseScene?.start || 0,
										false
									)}
								class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white shadow-xl shadow-rose-600/40 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-400"
								aria-label="Play {scTrack.title} in full-screen Story Cinema from this page"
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

					{#if artistShowcasePlaylist?.tracks?.length}
						<div
							class="flex scrollbar-thin items-center gap-1.5 overflow-x-auto pb-0.5"
							role="tablist"
							aria-label="Preview chapters in {artistShowcasePlaylist.title}"
						>
							{#each artistShowcasePlaylist.tracks as chTrack, cIdx (chTrack.id + '-' + cIdx)}
								<button
									type="button"
									role="tab"
									aria-selected={artistShowcaseChapterIdx === cIdx}
									onclick={() => {
										artistShowcaseChapterIdx = cIdx;
										artistShowcaseSceneIdx = 0;
									}}
									class="shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 {artistShowcaseChapterIdx ===
									cIdx
										? 'border-amber-400/80 bg-amber-500/20 text-amber-200 shadow-sm'
										: 'border-slate-800 bg-slate-950/75 text-slate-300 hover:border-amber-400/50 hover:text-white'}"
								>
									Ch. {cIdx + 1} &bull; {chTrack.chapterShortTitle || musicI18n.trackTitle(chTrack)}
								</button>
							{/each}
						</div>
					{/if}

					{#if artistShowcaseScenes.length > 1}
						<div
							class="flex scrollbar-thin items-center gap-2 overflow-x-auto pb-1"
							role="tablist"
							aria-label="Preview Story Cinema pages for {scTrack.title}"
						>
							{#each artistShowcaseScenes as scene, idx (idx)}
								<button
									type="button"
									role="tab"
									aria-selected={artistShowcaseSceneIdx === idx}
									onclick={() => (artistShowcaseSceneIdx = idx)}
									class="group relative aspect-video w-24 shrink-0 overflow-hidden rounded-lg border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 sm:w-28 {artistShowcaseSceneIdx ===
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
										loading="lazy"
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
								{scDef.showcaseBadge || `${artist.name} Story Cinema™ Showcase`}
							</span>
							{#if scTrack.vttUrl}
								<span
									class="rounded-full border border-emerald-500/35 bg-emerald-950/60 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300"
								>
									Synced Sing-Along
								</span>
							{/if}
						</div>

						<div>
							<h2
								id="artist-story-cinema-showcase-heading"
								class="text-2xl font-black tracking-tight text-white sm:text-3xl"
							>
								{#if artistShowcasePlaylist}
									<a
										href={resolve('/playlists/[slug]', {
											slug: artistShowcasePlaylist.slug
										})}
										class="transition-colors hover:text-rose-300"
									>
										{scDef.showcaseTitle || artistShowcasePlaylist.title}
									</a>
								{:else}
									<a
										href={resolve('/[artist]/[album]/[track]', {
											artist: scAlbum.artistSlug,
											album: scAlbum.slug,
											track: scTrack.slug
										})}
										class="transition-colors hover:text-rose-300"
									>
										{musicI18n.trackTitle(scTrack)}
									</a>
								{/if}
							</h2>
							<p class="mt-1 text-sm font-semibold text-slate-300">
								{#if artistShowcasePlaylist}
									<span class="font-bold text-rose-300">
										Chapter {artistShowcaseChapterIdx + 1}: {musicI18n.trackTitle(
											scTrack
										)}{scTrack.version ? ` (${scTrack.version})` : ''}
									</span>
									<span class="text-slate-500">&bull;</span>
									<span class="font-mono text-xs text-slate-400">
										{artistShowcasePlaylist.formattedDuration}
									</span>
								{:else}
									<a
										href={resolve('/[artist]/[album]', {
											artist: scAlbum.artistSlug,
											album: scAlbum.slug
										})}
										class="font-bold text-rose-300 hover:underline"
									>
										{scAlbum.title} ({scAlbum.year})
									</a>
									<span class="text-slate-500">&bull;</span>
									<span class="font-mono text-xs text-slate-400">{scTrack.duration}</span>
								{/if}
							</p>
						</div>

						{#if scDef.showcaseDescription}
							<p class="line-clamp-4 text-sm leading-relaxed text-slate-300">
								{scDef.showcaseDescription}
							</p>
						{:else if scTrack.loreNote}
							<p class="line-clamp-4 text-sm leading-relaxed text-slate-300">
								{musicI18n.trackLoreText(scTrack)}
							</p>
						{/if}
					</div>

					<div class="flex flex-wrap items-center gap-2.5 pt-1">
						<button
							type="button"
							onclick={() => launchArtistShowcaseStage(scAlbum, scTrack, 0, true)}
							class="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-rose-600/30 transition-all hover:bg-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
						>
							<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
								<path d="M8 5v14l11-7z" />
							</svg>
							<span>
								{artistShowcasePlaylist
									? 'Watch Story Cinema Movie (Ch. 1)'
									: 'Watch Story Cinema & Sing Along'}
							</span>
						</button>

						{#if artistShowcasePlaylist}
							<a
								href={resolve('/playlists/[slug]', {
									slug: artistShowcasePlaylist.slug
								})}
								class="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-xs font-bold text-slate-100 transition-colors hover:border-rose-400/60 hover:bg-slate-800 hover:text-white sm:text-sm"
							>
								<span>All {artistShowcasePlaylist.tracks.length} Chapters &rarr;</span>
							</a>
						{:else}
							<a
								href={resolve('/[artist]/[album]/[track]', {
									artist: scAlbum.artistSlug,
									album: scAlbum.slug,
									track: scTrack.slug
								})}
								class="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-xs font-bold text-slate-100 transition-colors hover:border-rose-400/60 hover:bg-slate-800 hover:text-white sm:text-sm"
							>
								<span>Song &amp; Storyboard &rarr;</span>
							</a>
						{/if}

						<button
							type="button"
							onclick={() =>
								artistShowcasePlaylist
									? shareManager.copyPlaylistStageUrl(
											artistShowcasePlaylist.slug,
											`artist-showcase-stage:${artist.slug}`
										)
									: shareManager.copyTrackStageUrl(
											scTrack,
											scAlbum,
											`artist-showcase-stage:${artist.slug}`
										)}
							class="inline-flex items-center gap-1.5 rounded-xl border px-4 py-3 text-xs font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 sm:text-sm {shareManager.quickCopiedKey ===
							`artist-showcase-stage:${artist.slug}`
								? 'border-emerald-500 bg-emerald-600 text-white'
								: 'border-rose-500/50 bg-rose-950/60 text-rose-100 hover:border-rose-400 hover:bg-rose-600 hover:text-white'}"
							title={artistShowcasePlaylist
								? `Copy a direct link to the ${artistShowcasePlaylist.title} Story Cinema Movie`
								: `Copy a direct link that opens ${scTrack.title} straight into the Story Cinema Stage`}
						>
							<span>
								{shareManager.quickCopiedKey === `artist-showcase-stage:${artist.slug}`
									? artistShowcasePlaylist
										? '✓ Movie Link Copied!'
										: '✓ Stage Link Copied!'
									: artistShowcasePlaylist
										? 'Copy Movie Link'
										: 'Copy Stage Link'}
							</span>
						</button>

						<button
							type="button"
							onclick={() =>
								artistShowcasePlaylist
									? shareManager.openForPlaylist(artistShowcasePlaylist, {
											preferStage: true
										})
									: shareManager.openForTrack(scTrack, scAlbum, {
											preferStage: true
										})}
							class="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-xs font-bold text-slate-100 transition-colors hover:border-blue-400 hover:bg-slate-800 hover:text-white sm:text-sm"
						>
							<span>Share</span>
						</button>
					</div>
				</div>
			</div>
		</section>
	{/if}

	<!-- =================================================================== -->
	<!-- DEDICATED STORY CINEMA SECTION FOR THIS ARTIST                      -->
	<!-- =================================================================== -->
	{#if artistVideos.length > 0 && activeFilterCount === 0}
		<section
			id="story-cinema"
			aria-labelledby="artist-story-cinema-heading"
			class="scroll-mt-24 space-y-5"
		>
			<div
				class="flex flex-col gap-3 border-b border-slate-800/80 pb-3.5 sm:flex-row sm:items-end sm:justify-between"
			>
				<div>
					<div class="flex flex-wrap items-center gap-2">
						<h2
							id="artist-story-cinema-heading"
							class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
						>
							Story Cinema by {artist.name}
						</h2>
						<span
							class="rounded-full border border-rose-500/40 bg-rose-950/60 px-2.5 py-0.5 font-mono text-xs font-bold text-rose-200"
						>
							{artistVideos.length} Story Cinema
						</span>
					</div>
					<p class="mt-1 text-xs text-slate-400 sm:text-sm">
						Watch illustrated Story Cinema visual films with synchronized sing-along lyrics{artistVideos.some(
							(v) => v.editions.length > 1
						)
							? ' and switchable retro VHS, 35mm film, and widescreen editions'
							: ''}
					</p>
				</div>

				<div class="flex flex-wrap items-center gap-2">
					<button
						type="button"
						onclick={watchAllArtistMusicVideos}
						class="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-extrabold text-white shadow-md shadow-rose-600/25 transition-colors hover:bg-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
					>
						<svg class="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
							<path d="M8 5v14l11-7z" />
						</svg>
						<span>Play All {artistVideos.length} Story Cinema</span>
					</button>

					<a
						href="{resolve('/story-cinema')}?artist={artist.slug}"
						class="rounded-xl border border-slate-700/80 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-200 transition-colors hover:border-rose-400/60 hover:text-white"
					>
						Story Cinema Theater &rarr;
					</a>
				</div>
			</div>

			<div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
				{#each displayedArtistVideos as video (video.key)}
					{@const activeEdition = getActiveArtistVideoEdition(video)}
					{@const copyKey = `artist-cinema:${artist.slug}:${video.key}:${activeEdition.id || 'default'}`}
					<article
						class="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 shadow-xl transition-all hover:border-rose-500/45 hover:bg-slate-900"
					>
						<div>
							<!-- Stamped 1200x630 Story Cinema™ Poster Card + Click-to-Watch Overlay -->
							<div class="relative aspect-[1200/630] w-full overflow-hidden bg-slate-950">
								<img
									src={activeEdition.thumbnailUrl}
									alt="Story Cinema™ card for {video.title} by {artist.name}"
									width="1200"
									height="630"
									loading="lazy"
									decoding="async"
									class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
								/>

								<button
									type="button"
									onclick={() => watchArtistMusicVideo(video)}
									class="absolute inset-0 flex items-center justify-center bg-slate-950/0 transition-colors group-hover:bg-slate-950/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-inset"
									aria-label="Watch {video.title}{video.editions.length > 1
										? ` (${activeEdition.pillLabel})`
										: ''} Story Cinema by {artist.name}"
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

							<!-- Multi-Edition Switcher Pills -->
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
											onclick={() => selectArtistVideoEdition(video.key, ed.id)}
											class="rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 {isSelected
												? 'border-indigo-400 bg-indigo-600 text-white shadow-sm'
												: 'border-slate-700/80 bg-slate-900 text-slate-300 hover:border-indigo-400/60 hover:text-white'}"
										>
											{ed.pillLabel}
										</button>
									{/each}
								</div>
							{/if}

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
								</p>
							</div>
						</div>

						<div class="flex flex-wrap items-center gap-2 border-t border-slate-800/80 px-4 py-3">
							<button
								type="button"
								onclick={() => watchArtistMusicVideo(video)}
								class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
							>
								<svg class="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
									<path d="M8 5v14l11-7z" />
								</svg>
								<span>
									Watch{video.editions.length > 1
										? ` (${activeEdition.pillLabel})`
										: ' Story Cinema'}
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
								title="Open share options for {video.title}"
							>
								Share
							</button>
						</div>
					</article>
				{/each}
			</div>

			{#if artistVideos.length > 6}
				<div class="flex flex-wrap items-center justify-center gap-3 pt-1">
					<button
						type="button"
						onclick={() => (showAllArtistVideos = !showAllArtistVideos)}
						class="rounded-xl border border-rose-500/45 bg-rose-950/50 px-5 py-2.5 text-xs font-extrabold text-rose-100 transition-colors hover:border-rose-400 hover:bg-rose-900/60 hover:text-white sm:text-sm"
					>
						{showAllArtistVideos
							? 'Show Featured Story Cinema (6)'
							: `Show All ${artistVideos.length} Story Cinema Songs by ${artist.name}`}
					</button>
				</div>
			{/if}
		</section>
	{/if}

	<!-- =================================================================== -->
	<!-- FEATURED SONGS HUB (Direct Crawlable Track Links for Search & Fans) -->
	<!-- =================================================================== -->
	{#if featuredTracks.length > 0 && activeFilterCount === 0}
		<section class="space-y-4">
			<div
				class="flex flex-col gap-1 border-b border-slate-800/80 pb-3 sm:flex-row sm:items-end sm:justify-between"
			>
				<div>
					<h2 class="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
						{musicI18n.t(`Featured Songs by ${artist.name}`)}
					</h2>
					<p class="mt-1 text-xs text-slate-400 sm:text-sm">
						{musicI18n.t(
							'Jump into dedicated song pages with official lyrics, in-universe story lore, and 128 kbps previews'
						)}
					</p>
				</div>
			</div>

			<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
				{#each featuredTracks as entry (entry.track.id + '::' + entry.album.slug)}
					<div
						class="group flex items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-3.5 shadow-md transition-all hover:border-blue-500/50 hover:bg-slate-900"
					>
						<div class="flex min-w-0 items-center gap-3">
							{#if entry.track.isPlayable}
								<button
									type="button"
									onclick={() => playTrack(entry.album, entry.track)}
									class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-blue-300 transition-colors hover:bg-blue-600 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
									aria-label="Play {entry.track.title} by {artist.name}"
								>
									<svg
										class="h-4 w-4 translate-x-0.5 fill-current"
										viewBox="0 0 24 24"
										aria-hidden="true"
									>
										<path d="M8 5v14l11-7z" />
									</svg>
								</button>
							{:else}
								<img
									src={entry.album.artwork}
									alt="Cover artwork for {entry.album.title}"
									width="40"
									height="40"
									loading="lazy"
									decoding="async"
									class="h-10 w-10 shrink-0 rounded-xl border border-slate-700 object-cover"
								/>
							{/if}

							<div class="min-w-0">
								<h3 class="truncate text-sm font-bold text-white">
									<a
										href={resolve('/[artist]/[album]/[track]', {
											artist: entry.album.artistSlug,
											album: entry.album.slug,
											track: entry.track.slug
										})}
										class="transition-colors hover:text-blue-400 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
									>
										{musicI18n.trackTitle(entry.track)}
									</a>
								</h3>
								<p class="truncate text-xs text-slate-400">
									<a
										href={resolve('/[artist]/[album]', {
											artist: entry.album.artistSlug,
											album: entry.album.slug
										})}
										class="hover:text-slate-200 hover:underline"
									>
										{entry.album.title}
									</a>
									<span> &bull; {entry.album.year}</span>
								</p>
							</div>
						</div>

						<a
							href={resolve('/[artist]/[album]/[track]', {
								artist: entry.album.artistSlug,
								album: entry.album.slug,
								track: entry.track.slug
							})}
							class="shrink-0 rounded-lg border border-slate-700/80 bg-slate-800/80 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition-colors hover:border-blue-500/60 hover:bg-blue-600 hover:text-white"
							aria-label="Lyrics and lore for {entry.track.title}"
						>
							Lyrics &rarr;
						</a>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Active Filter Chips (only shown when user has filtered via Search & Filter Menu) -->
	{#if activeFilterCount > 0}
		<div
			class="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/60 px-4 py-3"
		>
			<span class="text-xs font-bold tracking-wider text-slate-400 uppercase">Active Filters:</span>
			{#if searchQuery.trim()}
				<span
					class="inline-flex items-center gap-1.5 rounded-lg bg-blue-600/20 px-2.5 py-1 text-xs font-semibold text-blue-300"
				>
					Search: "{searchQuery}"
					<button type="button" onclick={() => (searchQuery = '')} class="hover:text-white"
						>&times;</button
					>
				</span>
			{/if}
			{#if activeTypeFilter !== 'all'}
				<span
					class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600/20 px-2.5 py-1 text-xs font-semibold text-indigo-300 uppercase"
				>
					Format: {activeTypeFilter}
					<button type="button" onclick={() => (activeTypeFilter = 'all')} class="hover:text-white"
						>&times;</button
					>
				</span>
			{/if}
			{#if activeStatusFilter !== 'all'}
				<span
					class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600/20 px-2.5 py-1 text-xs font-semibold text-emerald-300 uppercase"
				>
					Status: {activeStatusFilter}
					<button
						type="button"
						onclick={() => (activeStatusFilter = 'all')}
						class="hover:text-white">&times;</button
					>
				</span>
			{/if}
			<button
				type="button"
				onclick={() => {
					searchQuery = '';
					activeTypeFilter = 'all';
					activeStatusFilter = 'all';
				}}
				class="ml-auto text-xs font-semibold text-slate-400 underline hover:text-white"
			>
				Clear All
			</button>
		</div>
	{/if}

	<!-- =================================================================== -->
	<!-- ARTIST DISCOGRAPHY SECTIONS                                         -->
	<!-- =================================================================== -->
	{#if groupedSections.length === 0}
		<div class="rounded-2xl border border-dashed border-slate-800 p-12 text-center">
			<p class="text-base text-slate-400">
				No releases by {artist.name} match your active filter criteria.
			</p>
			<button
				type="button"
				onclick={() => {
					searchQuery = '';
					activeTypeFilter = 'all';
					activeStatusFilter = 'all';
				}}
				class="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
			>
				Reset Filters
			</button>
		</div>
	{:else}
		<div class="space-y-12">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<span class="text-xs font-bold tracking-wider text-slate-400 uppercase">
					Album Release Order
				</span>
				<div
					role="group"
					aria-label="Album release order"
					class="inline-flex items-center rounded-xl border border-slate-700/80 bg-slate-900/90 p-1"
				>
					<button
						type="button"
						onclick={() => setAlbumSortOrder('newest')}
						aria-pressed={albumSortOrder === 'newest'}
						class="rounded-lg px-3 py-1.5 text-xs font-bold transition {albumSortOrder === 'newest'
							? 'bg-blue-600 text-white shadow-sm'
							: 'text-slate-300 hover:text-white'}"
					>
						Newest First
					</button>
					<button
						type="button"
						onclick={() => setAlbumSortOrder('narrative')}
						aria-pressed={albumSortOrder === 'narrative'}
						class="rounded-lg px-3 py-1.5 text-xs font-bold transition {albumSortOrder ===
						'narrative'
							? 'bg-blue-600 text-white shadow-sm'
							: 'text-slate-300 hover:text-white'}"
					>
						Narrative Order
					</button>
				</div>
			</div>

			{#each groupedSections as section (section.id)}
				<section class="space-y-5">
					<div
						class="flex flex-col gap-1 border-b border-slate-800/80 pb-3 sm:flex-row sm:items-end sm:justify-between"
					>
						<div>
							<div class="flex items-center gap-2">
								<span class="text-xl">{section.icon}</span>
								<h2 class="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
									{musicI18n.t(section.title)}
								</h2>
								<span
									class="rounded-full bg-slate-800 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-300"
								>
									{section.albums.length}
									{section.albums.length === 1 ? 'Release' : 'Releases'}
								</span>
							</div>
							<p class="mt-1 text-xs text-slate-400 sm:text-sm">
								{musicI18n.t(section.description)}
							</p>
						</div>
					</div>

					<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
						{#each section.albums as album (album.id)}
							<div
								id={album.id}
								class="relative flex flex-col rounded-2xl border border-slate-800/80 bg-slate-900/60 shadow-xl transition-all focus-within:z-30 hover:z-20 hover:border-slate-700"
							>
								<div class="flex flex-col gap-5 p-5 sm:flex-row sm:p-6">
									<!-- Album Cover Art (Links to /[artist]/[album]) -->
									<div
										class="group relative h-40 w-40 shrink-0 self-center overflow-hidden rounded-xl border border-slate-800 shadow-lg sm:h-44 sm:w-44 sm:self-start"
									>
										<a
											href={resolve('/[artist]/[album]', {
												artist: album.artistSlug,
												album: album.slug
											})}
											class="block h-full w-full"
										>
											<img
												src={album.artwork}
												alt="Cover artwork for {album.title}"
												width="300"
												height="300"
												loading="lazy"
												decoding="async"
												class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
											/>
										</a>
										{#if isPartialRelease(album)}
											<span
												class="pointer-events-none absolute top-2.5 left-2.5 rounded-full border border-sky-400/50 bg-slate-950/85 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-sky-200 shadow-md"
											>
												{getReleaseFormatBadgeLabel(album)}
											</span>
										{/if}
										{#if album.status !== 'coming-soon'}
											<button
												type="button"
												onclick={() => playAlbum(album)}
												class="absolute right-2.5 bottom-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-blue-600 text-white shadow-xl shadow-blue-600/50 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
												aria-label="Preview {album.title} (128kbps stream)"
											>
												<svg class="h-5 w-5 translate-x-0.5 fill-current" viewBox="0 0 24 24">
													<path d="M8 5v14l11-7z" />
												</svg>
											</button>
										{/if}
									</div>

									<!-- Album Info -->
									<div class="flex min-w-0 flex-1 flex-col justify-between text-left">
										<div>
											<div class="mb-2 flex flex-wrap items-center gap-2">
												{#if album.isRockOpera}
													<span
														class="rounded border border-indigo-700/50 bg-indigo-900/80 px-2 py-0.5 text-[11px] font-bold tracking-wider text-indigo-300 uppercase"
													>
														Rock Opera
													</span>
												{/if}
												{#if album.dspExempt}
													<span
														class="rounded border border-amber-600/50 bg-amber-950/80 px-2 py-0.5 text-[11px] font-bold tracking-wider text-amber-300 uppercase"
													>
														Vault Exclusive
													</span>
												{/if}
												{#if album.status === 'coming-soon'}
													<span
														class="rounded border border-amber-600/50 bg-amber-950/80 px-2 py-0.5 text-[11px] font-bold tracking-wider text-amber-300 uppercase"
													>
														Upcoming Album Preview
													</span>
												{:else if isPartialRelease(album)}
													<span
														class="rounded border border-sky-500/55 bg-sky-950/85 px-2 py-0.5 text-[11px] font-bold tracking-wider text-sky-200 uppercase"
													>
														{getSongCountSummaryText(album)} ({album.playableTrackCount} of {album.totalTracksCount} Planned)
													</span>
												{:else}
													<span
														class="rounded border border-emerald-600/50 bg-emerald-950/80 px-2 py-0.5 text-[11px] font-bold tracking-wider text-emerald-300 uppercase"
													>
														{getSongCountSummaryText(album)}
													</span>
												{/if}
												<span class="font-mono text-xs font-semibold text-slate-400">
													{musicI18n.t('Narrative Release:')}
													{musicI18n.formatDate(album.temporalCoverage, album.year)} &bull;
													{musicI18n.t('Real-World DSP Release:')}
													{musicI18n.formatDate(ensureRealWorldDate(album.datePublished))} &bull;
													{musicI18n.albumGenre(album.genre)}
												</span>
											</div>

											<h3
												class="text-xl leading-snug font-bold tracking-tight text-white sm:text-2xl"
											>
												<a
													href={resolve('/[artist]/[album]', {
														artist: album.artistSlug,
														album: album.slug
													})}
													class="transition-colors hover:text-blue-400"
												>
													{album.title}
												</a>
											</h3>

											<p
												class="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-400 sm:text-sm"
											>
												{musicI18n.albumDescription(album)}
											</p>

											{#snippet artistCardOtherVersions(/** @type {any} */ currentAlb)}
												{@const directVariants = getOtherAlbumVersions(
													currentAlb,
													allAlbums
												).filter((v) => v.relationship === 'edition')}
												{#if directVariants.length > 0}
													<div class="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
														<span class="font-bold tracking-wider text-amber-300 uppercase">
															Other Versions:
														</span>
														{#each directVariants as ver (ver.album.id)}
															<a
																href={resolve('/[artist]/[album]', {
																	artist: ver.album.artistSlug,
																	album: ver.album.slug
																})}
																class="inline-flex items-center gap-1 rounded-md border border-amber-500/45 bg-amber-950/35 px-2 py-0.5 font-semibold text-amber-200 transition-colors hover:border-amber-400 hover:bg-amber-900/50 hover:text-white"
															>
																<span>{ver.editionBadge} ({ver.trackCount})</span>
																<span aria-hidden="true">&rarr;</span>
															</a>
														{/each}
													</div>
												{/if}
											{/snippet}
											{@render artistCardOtherVersions(album)}
										</div>

										<!-- Action Buttons (Primary Stream in RaggieSoft Engine Room + Secondary External DSP) -->
										<div
											class="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3.5"
										>
											{#if album.status !== 'coming-soon'}
												<button
													type="button"
													onclick={() => playAlbum(album)}
													class="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-md shadow-blue-600/20 transition-colors hover:bg-blue-500"
												>
													<svg class="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24">
														<path d="M8 5v14l11-7z" />
													</svg>
													<span>
														{isPartialRelease(album)
															? `Play ${getReleaseFormatBadgeLabel(album)}`
															: 'Play Album'}
													</span>
												</button>
											{/if}

											<button
												type="button"
												onclick={() =>
													(expandedAlbumId = expandedAlbumId === album.id ? null : album.id)}
												class="rounded-lg border border-slate-700/80 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
											>
												{expandedAlbumId === album.id
													? 'Hide Tracks'
													: album.playableTrackCount > 0
														? `Songs (${album.playableTrackCount})`
														: `Planned Setlist (${album.tracks.length})`}
											</button>

											<button
												type="button"
												onclick={() => openAlbumShareModal(album)}
												class="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
											>
												<svg
													class="h-3.5 w-3.5"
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
												<span>Share</span>
											</button>

											<a
												href={resolve('/[artist]/[album]', {
													artist: album.artistSlug,
													album: album.slug
												})}
												class="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
											>
												<span>Lyrics &amp; Lore</span>
												<span>&rarr;</span>
											</a>

											<StoreButton
												type="album"
												size="small"
												compactLabel={true}
												spotifyId={album.spotifyId}
												appleId={album.appleId}
												amazonId={album.amazonId}
												youtubeId={album.youtubeId}
												dspExempt={album.dspExempt}
												storeStandardUrl={album.storeStandardUrl}
												storeAudiophileUrl={album.storeAudiophileUrl}
											/>

											{#if album.loreUrl}
												<a
													href={album.loreUrl}
													target="_blank"
													rel="noopener noreferrer"
													class="flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-950/50 px-2.5 py-1.5 text-xs font-medium text-indigo-200 transition-colors hover:border-indigo-400 hover:bg-indigo-900/60 hover:text-white"
													title="Read the official in-universe album lore archive on RaggieSoft.com"
												>
													<span>Lore Archive</span>
													<span>&nearr;</span>
												</a>
											{/if}
										</div>
									</div>
								</div>

								<!-- Expandable Tracklist Drawer (Option A: Strictly playable recordings numbered sequentially on partial releases) -->
								{#if expandedAlbumId === album.id}
									{@const drawerTracks =
										album.playableTrackCount > 0
											? album.tracks.filter((t) => Boolean(t && t.isPlayable))
											: album.tracks}
									{@const drawerIsPartial = isPartialRelease(album)}
									<div class="rounded-b-2xl border-t border-slate-800 bg-slate-950/60 p-4 sm:p-6">
										{#if drawerIsPartial}
											<p class="mb-3 rounded-xl border border-sky-500/35 bg-sky-950/30 px-3.5 py-2 text-xs text-sky-200">
												<strong>{getSongCountSummaryText(album)}:</strong> Showing all {album.playableTrackCount}
												finished recordings available now ({album.totalTracksCount - album.playableTrackCount}
												additional planned songs are completing studio production).
											</p>
										{/if}
										<div class="divide-y divide-slate-800/60">
											{#each drawerTracks as track, tIdx (track.id || tIdx)}
												{@const rowNumber = drawerIsPartial ? tIdx + 1 : track.track}
												<div
													class="group flex items-center justify-between rounded-lg px-3 py-2.5 transition-colors {track.isPlayable
														? 'hover:bg-slate-800/50'
														: 'opacity-65'} {player.currentTrack.id === track.id
														? 'bg-slate-800/80 text-blue-400'
														: 'text-slate-300'}"
												>
													<div class="flex min-w-0 flex-1 items-center gap-3">
														{#if track.isPlayable}
															<button
																type="button"
																onclick={() => playTrack(album, track)}
																class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-800 text-slate-400 transition-colors group-hover:bg-blue-600 group-hover:text-white"
																aria-label="Preview {track.title}"
															>
																<svg
																	class="h-3.5 w-3.5 translate-x-0.5 fill-current"
																	viewBox="0 0 24 24"
																>
																	<path d="M8 5v14l11-7z" />
																</svg>
															</button>
														{:else}
															<span
																class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-800 bg-slate-900 font-mono text-xs text-slate-500"
															>
																{rowNumber}
															</span>
														{/if}
														<a
															href={resolve('/[artist]/[album]/[track]', {
																artist: album.artistSlug,
																album: album.slug,
																track: track.slug
															})}
															class="truncate text-sm font-medium transition-colors hover:text-blue-400 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
														>
															{rowNumber}. {musicI18n.trackTitle(track)}
														</a>
													</div>
													<div class="ml-4 flex shrink-0 items-center gap-2">
														<span class="font-mono text-xs text-slate-500">{track.duration}</span>
														<a
															href={resolve('/[artist]/[album]/[track]', {
																artist: album.artistSlug,
																album: album.slug,
																track: track.slug
															})}
															class="rounded border border-slate-700/80 bg-slate-800/80 px-2 py-0.5 text-[11px] font-semibold text-slate-300 transition-colors hover:border-blue-500/60 hover:bg-blue-600 hover:text-white"
															aria-label="Open song page for {track.title}"
														>
															Song &rarr;
														</a>
													</div>
												</div>
											{/each}
										</div>
									</div>
								{/if}
							</div>
						{/each}
					</div>
				</section>
			{/each}
		</div>
	{/if}

	<!-- =================================================================== -->
	<!-- RELATED ENGINE ROOM RECORDS ARTISTS                                 -->
	<!-- =================================================================== -->
	{#if relatedArtists.length > 0}
		<section class="space-y-4 border-t border-slate-800/80 pt-8">
			<div class="flex items-center justify-between gap-4">
				<div>
					<h2 class="text-xl font-bold tracking-tight text-white">
						Related Engine Room Records Artists
					</h2>
					<p class="mt-0.5 text-xs text-slate-400 sm:text-sm">
						Explore sister bands and fellow touring artists from the RaggieSoft story universe
					</p>
				</div>
				<a
					href={resolve('/discography')}
					class="text-xs font-semibold text-blue-400 hover:text-blue-300"
				>
					Full Label Roster &rarr;
				</a>
			</div>

			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
				{#each relatedArtists as relArtist (relArtist.slug)}
					<a
						href={resolve('/[artist]', { artist: relArtist.slug })}
						class="group flex items-center gap-3.5 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 transition-all hover:border-blue-500/60 hover:bg-slate-900 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
					>
						{#if relArtist.logo}
							<img
								src={relArtist.logo}
								alt="{relArtist.name} band emblem"
								width="56"
								height="56"
								loading="lazy"
								decoding="async"
								class="h-14 w-14 shrink-0 rounded-2xl border border-slate-700/80 bg-slate-950 object-contain p-1"
							/>
						{:else}
							<div
								class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-700 text-xl font-black text-white"
							>
								{relArtist.name.charAt(0)}
							</div>
						{/if}
						<div class="min-w-0">
							<h3 class="truncate text-sm font-bold text-white group-hover:text-blue-400">
								{relArtist.name}
							</h3>
							<p class="truncate text-xs text-slate-400">
								{relArtist.albumCount}
								{relArtist.albumCount === 1 ? 'Release' : 'Releases'} &bull; {relArtist.trackCount} Songs
							</p>
							<p class="mt-0.5 truncate text-[11px] text-slate-500">
								{musicI18n.artistGenres(relArtist).slice(0, 2).join(' / ')}
							</p>
						</div>
					</a>
				{/each}
			</div>
		</section>
	{/if}

	<!-- =================================================================== -->
	<!-- BOOK-READER STYLE SHARE SECTION FOR THIS ARTIST                     -->
	<!-- =================================================================== -->
	<div id="share-artist-section" class="pt-4">
		<ShareSection
			title={artist.name}
			subtitle="RaggieSoft Engine Room — Engine Room Records"
			description={musicI18n.artistDescription(artist)}
			url="https://music.raggiesoft.com/{artist.slug}"
			socialPreview={artist.socialPreview}
			sharePrompt={musicI18n.t('Share this release with friends and fellow listeners.')}
		/>
	</div>
</div>

<!--
	Two-way prop binding (`bind:searchQuery`, `bind:activeTypeFilter`, `bind:activeStatusFilter`)
	keeps this artist page's local filter `$state` synchronized with `<SearchFilterModal />`.
-->
<!-- Collapsible Search & Filter Menu -->
<SearchFilterModal
	isOpen={showFilterMenu}
	onClose={() => (showFilterMenu = false)}
	bind:searchQuery
	bind:activeTypeFilter
	bind:activeStatusFilter
/>

<!-- Book-Reader-Style Share Modal for Individual Albums -->
<ShareModal
	isOpen={!!shareModalData}
	onClose={() => (shareModalData = null)}
	title={shareModalData?.title || ''}
	subtitle={shareModalData?.subtitle || ''}
	description={shareModalData?.description || ''}
	url={shareModalData?.url || ''}
	socialPreview={shareModalData?.socialPreview || ''}
/>
