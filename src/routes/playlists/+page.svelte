<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/playlists/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/playlists
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * Placed inside `src/routes/playlists/`, this component serves `/playlists`
	 * (prerendered into `build/playlists.html` via root `+layout.js`). Notice how
	 * `src/routes/playlists/` ALSO has a child folder `[slug]/`—in SvelteKit,
	 * `playlists/+page.svelte` handles the exact `/playlists` index hub, while
	 * `playlists/[slug]/+page.svelte` handles individual playlist detail URLs
	 * like `/playlists/john-and-erin`!
	 *
	 * WHAT THE USER SEES & INTERACTS WITH ON THIS SCREEN:
	 * 1. Official Curated Story Playlists (Section 1):
	 *    - Multi-album narrative suites curated by Engine Room Records bands
	 *      (such as "Before the Distance: The Story of John & Erin"), complete
	 *      with one-click playback, act badges, and companion Ocean View Archives
	 *      book & lore links.
	 * 2. Interactive Custom User Playlist Studio (Section 2):
	 *    - Lets visitors create, rename, delete, reorder (`↑` / `↓`), play, and
	 *      share unlimited custom playlists stored privately in `localStorage`.
	 *    - Includes an instant catalog search picker across every playable song
	 *      plus automatic URL import when someone opens a shared `?import=...` link!
	 * ============================================================================
	 */
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { player } from '#lib/player.svelte.js';
	import { shareManager } from '#lib/share.svelte.js';
	import {
		allAlbums,
		catalogStats,
		fetchFreshCatalog,
		formatAlbumQueue
	} from '#lib/data/musicData.js';
	import { buildBreadcrumbJsonLdScript } from '#lib/seo.js';
	import {
		getAllCuratedPlaylists,
		getArtistStudioPlaylists,
		getNovelSoundtracks,
		getSmartMoodMixes,
		playlistManager,
		resolvePlaylistTracks,
		computePlaylistDuration
	} from '#lib/playlists.svelte.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import { getGlobalBannerCopy } from '#lib/i18nGlobalBanners.js';

	// Catalog, dynamic per-artist studio marathons, & official story playlists
	// (recomputed reactively if `currentCatalog` updates from live CDN `catalog.json`).
	let currentCatalog = $state(allAlbums);
	let studioArtistPlaylists = $derived(getArtistStudioPlaylists(currentCatalog));
	let rawOfficialPlaylists = $derived(getAllCuratedPlaylists(currentCatalog));
	let officialPlaylists = $derived(rawOfficialPlaylists.map((pl) => musicI18n.playlist(pl)));
	let novelSoundtracks = $derived(getNovelSoundtracks(currentCatalog));
	let smartMoodMixes = $derived(
		getSmartMoodMixes(currentCatalog)
			.map((mix) => ({
				...mix,
				visibleTracks: player.filterTracksForOfflineMode(mix.tracks)
			}))
			.filter((mix) => mix.visibleTracks.length > 0)
	);
	let historyTab = $state(/** @type {'recent' | 'most'} */ ('recent'));
	let recentlyPlayedTracks = $derived(player.getRecentlyPlayedTracks(currentCatalog));
	let mostPlayedTracks = $derived(player.getMostPlayedTracks(currentCatalog));
	let activeHistoryTracks = $derived(
		historyTab === 'recent' ? recentlyPlayedTracks : mostPlayedTracks
	);
	let bannerCopy = $derived(getGlobalBannerCopy(musicI18n.locale));

	// Custom playlist creation & editing `$state` variables bound to form inputs and buttons.
	let newTitle = $state('');
	let newDescription = $state('');
	let selectedCustomId = $state(/** @type {string | null} */ (null));
	let trackSearchQuery = $state('');
	let copiedShareId = $state(/** @type {string | null} */ (null));
	let importNotice = $state('');

	// Flatten all playable tracks across every album into a single searchable array
	// so the "Add Songs" picker can search the entire catalog in milliseconds.
	let allPlayableCatalogTracks = $derived.by(() => {
		/** @type {Array<any>} */
		const list = [];
		for (const album of currentCatalog) {
			const formatted = formatAlbumQueue(album);
			for (const t of formatted) {
				list.push(t);
			}
		}
		return list;
	});

	// Reactive search filter for the custom playlist track picker:
	// Shows the first 12 tracks when empty, or up to 20 matching songs when typing
	// (`.slice(0, 20)` keeps the scrollable DOM list fast and compact).
	let filteredPickerTracks = $derived.by(() => {
		const q = trackSearchQuery.trim().toLowerCase();
		if (!q) return allPlayableCatalogTracks.slice(0, 12);
		return allPlayableCatalogTracks
			.filter(
				(t) =>
					t.title.toLowerCase().includes(q) ||
					musicI18n.trackTitle(t).toLowerCase().includes(q) ||
					t.artist.toLowerCase().includes(q) ||
					t.album.toLowerCase().includes(q)
			)
			.slice(0, 20);
	});

	// Hydrate the currently selected custom playlist:
	// `playlistManager.playlists` stores lightweight `{ artistSlug, albumSlug, trackId }`
	// references in `localStorage`. `resolvePlaylistTracks()` joins those references
	// against `currentCatalog` to attach full titles, artwork, durations, and MP3 URLs!
	let activeCustomPlaylist = $derived.by(() => {
		const found =
			playlistManager.playlists.find((p) => p.id === selectedCustomId) ||
			playlistManager.playlists[0] ||
			null;
		if (!found) return null;
		const hydratedTracks = resolvePlaylistTracks(found.trackSpecs, currentCatalog);
		const durationInfo = computePlaylistDuration(hydratedTracks);
		// Object spread (`...found`) copies all properties of `found` and adds `tracks` + `formattedDuration`.
		return {
			...found,
			tracks: hydratedTracks,
			formattedDuration: durationInfo.formatted
		};
	});

	onMount(() => {
		// Refresh live catalog metadata in the background so newly published studio
		// albums or songs immediately join each band's dynamic studio playlist!
		fetchFreshCatalog().then((remoteData) => {
			if (remoteData) {
				currentCatalog = remoteData;
			}
		});

		// Load any saved custom playlists from `localStorage`.
		playlistManager.init();

		// URL-Based Playlist Sharing (`?import=...`):
		// Because we have zero backend database, sharing a custom playlist encodes its
		// title and track IDs directly into a URL query parameter! When a friend opens
		// that link, `importFromEncoded()` decodes it and saves a copy to their browser.
		const importParam = page.url?.searchParams?.get('import');
		if (importParam) {
			const importedId = playlistManager.importFromEncoded(importParam);
			if (importedId) {
				selectedCustomId = importedId;
				importNotice = 'Shared custom playlist imported into your library!';
				setTimeout(() => {
					importNotice = '';
				}, 5000);
			}
		} else if (playlistManager.playlists.length > 0) {
			selectedCustomId = playlistManager.playlists[0].id;
		}
	});

	/**
	 * Plays a hydrated track list in sequential order (forcing Shuffle OFF when
	 * `forceSequential` is `true` so studio albums play front-to-back from Track 1)
	 * starting at `startIndex` (defaults to `0`, the first song).
	 *
	 * @param {Array<any>} tracks
	 * @param {number} [startIndex=0]
	 * @param {boolean} [forceSequential=false]
	 */
	function playTrackList(tracks, startIndex = 0, forceSequential = false) {
		if (Array.isArray(tracks) && tracks.length > 0) {
			if (forceSequential) {
				player.isShuffle = false;
			}
			player.loadQueue(tracks, startIndex, true);
		}
	}

	/**
	 * Launches one of the 8 dynamic Soundtracks by Novel in chronological story order.
	 * @param {any} soundtrack
	 * @param {number} [startIndex=0]
	 */
	function playNovelSoundtrack(soundtrack, startIndex = 0) {
		if (!soundtrack?.tracks?.length) return;
		player.isShuffle = false;
		player.loadQueue(soundtrack.tracks, startIndex, true, {
			queueKind: 'novelSoundtrack',
			sourceSlug: soundtrack.bookSlug,
			collectionTitle: soundtrack.bookTitle
		});
	}

	/**
	 * Opens the companion novel directly inside native Windows `BookReader.exe` when running
	 * inside `ListeningRoom.exe` (`WebView2`), or opens `books.raggiesoft.com/<bookSlug>` on web!
	 * @param {MouseEvent} event
	 * @param {string} bookSlug
	 */
	function handleOpenNovelInBookReader(event, bookSlug) {
		if (typeof window === 'undefined' || !bookSlug) return;
		const wv = /** @type {any} */ (window).chrome?.webview;
		if (wv && typeof wv.postMessage === 'function') {
			event.preventDefault();
			wv.postMessage({ type: 'OPEN_IN_BOOK_READER', bookSlug, partPath: '' });
		}
	}

	/**
	 * Shuffles and launches one of the three on-device Smart Mood Mixes.
	 * @param {any} mix
	 */
	function playSmartMoodMix(mix) {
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

	/**
	 * Form `onsubmit` handler that creates a new custom user playlist.
	 * Calling `e.preventDefault()` stops the browser's default HTML `<form>`
	 * behavior of refreshing the whole page on submit!
	 * @param {SubmitEvent} e
	 */
	function handleCreatePlaylist(e) {
		e.preventDefault();
		if (!newTitle.trim()) return;
		const createdId = playlistManager.createPlaylist(newTitle.trim(), newDescription.trim());
		selectedCustomId = createdId;
		newTitle = '';
		newDescription = '';
	}

	/**
	 * Encodes a custom playlist into a shareable `?import=...` URL and copies it
	 * to the system clipboard using the async `navigator.clipboard.writeText()` API.
	 * @param {any} pl
	 */
	async function handleShareCustomPlaylist(pl) {
		const url = playlistManager.buildShareUrl(pl);
		try {
			await navigator.clipboard.writeText(url);
			copiedShareId = pl.id;
			setTimeout(() => {
				if (copiedShareId === pl.id) copiedShareId = null;
			}, 2500);
		} catch {
			// Fallback if clipboard API is restricted
		}
	}

	const playlistsDescription = `Stream official story playlists linked to The Ocean View Archives or build custom mixes across all ${catalogStats.trackCount} Engine Room Records songs.`;

	const playlistsBreadcrumbJsonLd = buildBreadcrumbJsonLdScript([
		{ name: 'Home', url: 'https://music.raggiesoft.com/' },
		{ name: 'Playlists & Story Suites', url: 'https://music.raggiesoft.com/playlists' }
	]);
</script>

<!-- SEO, OpenGraph, Twitter Card, and BreadcrumbList JSON-LD metadata for `/playlists` -->
<svelte:head>
	<title>Story Playlists &amp; Custom Queue Builder | RaggieSoft Engine Room</title>
	<meta name="description" content={playlistsDescription} />
	<link rel="canonical" href="https://music.raggiesoft.com/playlists" />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="RaggieSoft Engine Room by Engine Room Records" />
	<meta property="og:title" content="Story Playlists &amp; Queue Builder | RaggieSoft Engine Room" />
	<meta property="og:description" content={playlistsDescription} />
	<meta property="og:url" content="https://music.raggiesoft.com/playlists" />
	<meta
		property="og:image"
		content="https://assets.raggiesoft.com/engine-room-records/playlists/john-and-erin/social-preview.jpg"
	/>
	<meta
		property="og:image:secure_url"
		content="https://assets.raggiesoft.com/engine-room-records/playlists/john-and-erin/social-preview.jpg"
	/>
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta
		property="og:image:alt"
		content="Story Playlists &amp; Queue Builder — RaggieSoft Engine Room"
	/>
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content="Story Playlists &amp; Queue Builder | RaggieSoft Engine Room" />
	<meta name="twitter:description" content={playlistsDescription} />
	<meta
		name="twitter:image"
		content="https://assets.raggiesoft.com/engine-room-records/playlists/john-and-erin/social-preview.jpg"
	/>
	<meta
		name="twitter:image:alt"
		content="Story Playlists &amp; Queue Builder — RaggieSoft Engine Room"
	/>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html playlistsBreadcrumbJsonLd}
</svelte:head>

<div class="space-y-10">
	<!-- ===================================================================== -->
	<!-- UNIFIED LIBRARY SECTION PILLS (`Playlists • Favorites • Offline`)     -->
	<!-- ===================================================================== -->
	<nav
		aria-label="Your Library Sections"
		class="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-2xl border border-slate-800/90 bg-slate-900/80 p-1.5 shadow-sm"
	>
		<span
			aria-current="page"
			class="inline-flex min-h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm sm:text-sm"
		>
			<span>Playlists</span>
		</span>

		<button
			type="button"
			onclick={() => {
				player.vaultModalInitialTab = 'favorites';
				player.isVaultModalOpen = true;
			}}
			class="inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-slate-300 transition hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 sm:text-sm"
		>
			<span>Favorites</span>
		</button>

		<button
			type="button"
			onclick={() => (player.isOfflineModalOpen = true)}
			class="inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-slate-300 transition hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 sm:text-sm"
		>
			<span>Downloaded Offline</span>
		</button>

		<button
			type="button"
			onclick={() => {
				player.vaultModalInitialTab = 'backup';
				player.isVaultModalOpen = true;
			}}
			class="inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-slate-300 transition hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 sm:text-sm"
		>
			<span>Backup &amp; Add-Ons</span>
		</button>

		<button
			type="button"
			role="switch"
			aria-checked={player.offlineOnlyMode}
			onclick={() => player.toggleOfflineOnlyMode()}
			class="inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 sm:text-sm {player.offlineOnlyMode
				? 'border-emerald-400 bg-emerald-600 text-white shadow-sm'
				: 'border-slate-700/80 bg-slate-950/60 text-slate-300 hover:bg-slate-800 hover:text-white'}"
			title="Restrict Smart Mixes, Listening History, and Radio to songs saved offline on this device"
		>
			<i class="ph-bold ph-download-simple" aria-hidden="true"></i>
			<span>{player.offlineOnlyMode ? 'Commute Mode: Offline Only' : 'Downloaded-Only Mode'}</span>
		</button>
	</nav>

	<!-- ===================================================================== -->
	<!-- HERO HEADER                                                           -->
	<!-- ===================================================================== -->
	<section
		class="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950/60 p-6 shadow-2xl sm:p-10"
	>
		<div class="relative z-10 max-w-3xl space-y-4">
			<div class="flex flex-wrap items-center gap-2">
				<span
					class="inline-flex items-center gap-1.5 rounded-full border border-blue-500/40 bg-blue-500/15 px-3 py-1 text-xs font-bold tracking-wider text-blue-300 uppercase"
				>
					<span>🎧</span> Official Story Arcs &amp; Custom Mixes
				</span>
				<span
					class="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300"
				>
					Connected to The Ocean View Archives
				</span>
			</div>

			<h1 class="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
				Playlists &amp; Story Suites
			</h1>

			<!-- eslint-disable-next-line svelte/no-at-html-tags -->
			<p class="text-base leading-relaxed text-slate-300 sm:text-lg">
				{@html bannerCopy.playlistsHeroHtml}
			</p>
		</div>
	</section>

	{#if importNotice}
		<div
			class="rounded-2xl border border-emerald-500/40 bg-emerald-950/50 px-5 py-4 text-sm font-semibold text-emerald-200 shadow-lg"
			role="status"
		>
			✓ {musicI18n.t(importNotice)}
		</div>
	{/if}

	<!-- ===================================================================== -->
	<!-- SECTION 0: DYNAMIC STUDIO ALBUMS BY ARTIST (FRONT-TO-BACK MARATHONS)  -->
	<!-- ===================================================================== -->
	<section class="space-y-6" aria-labelledby="studio-albums-by-artist-heading">
		<div
			class="flex flex-col justify-between gap-2 border-b border-slate-800 pb-4 sm:flex-row sm:items-end"
		>
			<div>
				<span class="text-xs font-bold tracking-widest text-emerald-400 uppercase">
					Dynamic Per-Artist Discography Queues &bull; Auto-Updated
				</span>
				<h2
					id="studio-albums-by-artist-heading"
					class="mt-1 text-2xl font-extrabold text-white sm:text-3xl"
				>
					Studio Albums by Artist
				</h2>
			</div>
			<p class="text-xs text-slate-400">
				Every official studio album in chronological order &bull; Live &amp; compilation albums excluded
			</p>
		</div>

		<p class="max-w-4xl text-sm leading-relaxed text-slate-300">
			Pick any band below to stream their complete studio albums straight through from beginning to
			end—or tap any individual album chip to jump directly into that album and keep rolling forward
			chronologically. As new studio albums and songs arrive, each band’s playlist updates automatically.
		</p>

		<div class="grid grid-cols-1 gap-6 xl:grid-cols-2">
			{#each studioArtistPlaylists as studioPl (studioPl.slug)}
				{@const isThisArtistStudioQueueActive =
					player.currentTrack?.playlistSlug === studioPl.slug && player.isPlaying}
				{@const studioBookmark = player.getQueueBookmark('studioMarathon', studioPl.artistSlug)}
				<article
					class="flex flex-col justify-between overflow-hidden rounded-3xl border bg-slate-900/90 p-5 shadow-xl transition-colors sm:p-6 {isThisArtistStudioQueueActive
						? 'border-emerald-500/70 shadow-emerald-950/30'
						: 'border-slate-800 hover:border-slate-700'}"
				>
					<div class="space-y-4">
						<!-- Card Header: Official Band Logo Crest + Band Name + Album/Song/Duration Totals -->
						<div class="flex items-start gap-4">
							<a
								href={resolve('/playlists/[slug]', { slug: studioPl.slug })}
								class="group relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 p-1.5 shadow-lg sm:h-24 sm:w-24"
							>
								<img
									src={studioPl.artistLogo || studioPl.artwork}
									alt="{studioPl.artistName || studioPl.title} official band logo"
									width="96"
									height="96"
									loading="lazy"
									decoding="async"
									class="h-full w-full {studioPl.artistLogo ? 'object-contain' : 'object-cover'} transition-transform duration-300 group-hover:scale-105"
								/>
							</a>

							<div class="min-w-0 flex-1 space-y-1.5">
								<div class="flex flex-wrap items-center gap-2">
									<span
										class="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-300"
									>
										{studioPl.includedAlbums.length}
										{studioPl.includedAlbums.length === 1 ? 'Studio Album' : 'Studio Albums'}
									</span>
									<span class="font-mono text-xs font-semibold text-slate-400">
										{studioPl.tracks.length}
										{studioPl.tracks.length === 1 ? 'Song' : 'Songs'} &bull; {studioPl.formattedDuration}
									</span>
								</div>

								<h3 class="text-lg font-extrabold tracking-tight text-white sm:text-xl">
									<a
										href={resolve('/playlists/[slug]', { slug: studioPl.slug })}
										class="transition-colors hover:text-emerald-300"
									>
										{studioPl.artistName}
									</a>
								</h3>

								<p class="text-xs font-medium text-blue-300">
									{studioPl.subtitle}
								</p>
							</div>
						</div>

						<!-- Chronological Studio Album Jump Chips (1-Tap Start From Any Album!) -->
						<div class="space-y-2 rounded-2xl border border-slate-800/90 bg-slate-950/60 p-3.5">
							<p class="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
								Chronological Studio Sequence &mdash; Tap Any Album to Start There:
							</p>
							<div class="flex flex-wrap gap-1.5">
								{#each studioPl.includedAlbums as alb, albIdx (alb.slug)}
									{@const isAlbumPlaying =
										player.currentTrack?.artistSlug === studioPl.artistSlug &&
										player.currentTrack?.albumSlug === alb.slug &&
										player.isPlaying}
									<button
										type="button"
										onclick={() => playTrackList(studioPl.tracks, alb.startTrackIndex, true)}
										class="inline-flex min-h-8 items-center gap-1.5 rounded-xl border px-2.5 py-1 text-left text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 {isAlbumPlaying
											? 'border-emerald-400 bg-emerald-600 text-white shadow-sm'
											: 'border-slate-700/90 bg-slate-900/90 text-slate-200 hover:border-emerald-400/60 hover:bg-slate-800 hover:text-white'}"
										title="Start {studioPl.artistName} studio marathon at {alb.title} ({alb.year} • {alb.trackCount} {alb.trackCount === 1 ? 'song' : 'songs'})"
									>
										<span class="font-mono text-[11px] opacity-80">{albIdx + 1}.</span>
										<span>{alb.title}</span>
										<span class="text-[11px] opacity-75">({alb.year})</span>
									</button>
								{/each}
							</div>
						</div>
					</div>

					<!-- Bottom Action Row: 1-Tap Resume Bookmark (When Present) + Sequential Play + Full Playlist + Artist Profile -->
					<div class="mt-4 flex flex-wrap items-center gap-2.5 border-t border-slate-800/80 pt-4">
						{#if studioBookmark}
							<button
								type="button"
								onclick={() => player.resumeQueueBookmark(studioBookmark, currentCatalog)}
								class="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-blue-400/50 bg-blue-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-md transition-colors hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 sm:text-sm"
							>
								<span>
									▶ Resume Song {Number(studioBookmark.trackIndex || 0) + 1} ({studioBookmark.trackTitle}
									&bull; {player.formatTime(Number(studioBookmark.positionSeconds || 0))})
								</span>
							</button>
						{/if}

						<button
							type="button"
							onclick={() => playTrackList(studioPl.tracks, 0, true)}
							class="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-md shadow-emerald-950/40 transition-colors hover:bg-emerald-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 sm:text-sm"
						>
							<svg class="h-4 w-4 shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
								<path d="M8 5v14l11-7z" />
							</svg>
							<span>
								Play Studio Albums ({studioPl.tracks.length}
								{studioPl.tracks.length === 1 ? 'Song' : 'Songs'})
							</span>
						</button>

						<a
							href={resolve('/playlists/[slug]', { slug: studioPl.slug })}
							class="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2.5 text-xs font-bold text-slate-100 transition-colors hover:border-blue-400 hover:bg-slate-800 hover:text-white"
						>
							<span>Open Playlist</span>
							<span aria-hidden="true">&rarr;</span>
						</a>

						<a
							href={resolve('/[artist]', { artist: studioPl.artistSlug })}
							class="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2.5 text-xs font-semibold text-slate-300 transition-colors hover:border-slate-600 hover:text-white"
						>
							Band Page
						</a>
					</div>
				</article>
			{/each}
		</div>
	</section>

	<!-- ===================================================================== -->
	<!-- SECTION 1: OFFICIAL CURATED STORY PLAYLISTS                           -->
	<!-- ===================================================================== -->
	<section class="space-y-6" aria-labelledby="official-playlists-heading">
		<div
			class="flex flex-col justify-between gap-2 border-b border-slate-800 pb-4 sm:flex-row sm:items-end"
		>
			<div>
				<span class="text-xs font-bold tracking-widest text-blue-400 uppercase">
					Canonical Narrative Suites
				</span>
				<h2
					id="official-playlists-heading"
					class="mt-1 text-2xl font-extrabold text-white sm:text-3xl"
				>
					Official Story Playlists
				</h2>
			</div>
			<p class="text-xs text-slate-400">
				Curated by the bands of Engine Room Records &bull; Linked directly to novels &amp; lore
			</p>
		</div>

		{#each officialPlaylists as playlist (playlist.slug)}
			{@const cinemaTracks = (playlist.tracks || []).filter(
				(/** @type {any} */ t) => Array.isArray(t?.stageMedia) && t.stageMedia.length > 0
			)}
			{@const cinemaTotalPages = cinemaTracks.reduce(
				(/** @type {number} */ sum, /** @type {any} */ t) => sum + t.stageMedia.length,
				0
			)}
			{@const storyBookmark = player.getQueueBookmark('storyPlaylist', playlist.slug)}
			<article
				class="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/90 shadow-2xl transition-colors hover:border-slate-700"
			>
				<div class="grid gap-8 p-6 sm:p-8 lg:grid-cols-12">
					<!-- Left Column: 1:1 Cover Artwork + Primary CTAs -->
					<div class="flex flex-col items-center space-y-4 lg:col-span-4">
						<a
							href={resolve('/playlists/[slug]', { slug: playlist.slug })}
							class="group relative block aspect-square w-full max-w-xs overflow-hidden rounded-2xl border border-slate-700/80 shadow-2xl"
						>
							<img
								src={playlist.artwork}
								alt="{playlist.title} cover artwork"
								width="320"
								height="320"
								loading="lazy"
								decoding="async"
								class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
							/>
							<div
								class="absolute inset-0 flex items-center justify-center bg-slate-950/40 opacity-0 transition-opacity group-hover:opacity-100"
							>
								<span
									class="rounded-full bg-blue-600 px-4 py-2 text-xs font-bold tracking-wider text-white uppercase shadow-lg"
								>
									Open Story Page &rarr;
								</span>
							</div>
						</a>

						<div class="w-full max-w-xs space-y-2.5">
							{#if storyBookmark}
								<button
									type="button"
									onclick={() => player.resumeQueueBookmark(storyBookmark, currentCatalog)}
									class="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/55 bg-emerald-600 px-4 py-3 text-xs font-extrabold text-white shadow-lg transition-all hover:bg-emerald-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
								>
									<span>
										▶ Resume Chapter {Number(storyBookmark.trackIndex || 0) + 1} ({player.formatTime(
											Number(storyBookmark.positionSeconds || 0)
										)})
									</span>
								</button>
							{/if}

							{#if cinemaTracks.length > 0}
								<button
									type="button"
									onclick={() => player.launchStoryCinemaQueue(playlist.tracks, 0, 0, true)}
									class="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-rose-600/30 transition-all hover:bg-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
								>
									<svg class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
										<path d="M8 5v14l11-7z" />
									</svg>
									<span>
										Watch Story Cinema™ ({cinemaTracks.length} Chapters)
									</span>
								</button>
							{/if}

							<button
								type="button"
								onclick={() => playTrackList(playlist.tracks, 0)}
								class="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/30 transition-all hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							>
								<svg class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
									<path d="M8 5v14l11-7z" />
								</svg>
								Play Complete {playlist.tracks.length}-Song Story
							</button>

							<a
								href={resolve('/playlists/[slug]', { slug: playlist.slug })}
								class="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-xs font-bold text-slate-100 transition-colors hover:border-blue-500/50 hover:bg-slate-800 hover:text-white"
							>
								<span>View Chapter-by-Chapter Breakdown</span>
								<span>&rarr;</span>
							</a>

							<div class="grid grid-cols-2 gap-2">
								{#if cinemaTracks.length > 0}
									<button
										type="button"
										onclick={() =>
											shareManager.copyPlaylistStageUrl(
												playlist.slug,
												`hub-pl-movie:${playlist.slug}`
											)}
										class="flex items-center justify-center rounded-xl border px-3 py-2 text-xs font-bold transition-colors {shareManager.quickCopiedKey ===
										`hub-pl-movie:${playlist.slug}`
											? 'border-emerald-500 bg-emerald-600 text-white'
											: 'border-rose-500/50 bg-rose-950/50 text-rose-200 hover:border-rose-400 hover:bg-rose-600 hover:text-white'}"
									>
										{shareManager.quickCopiedKey === `hub-pl-movie:${playlist.slug}`
											? '✓ Movie Link'
											: 'Copy Movie Link'}
									</button>
								{:else}
									<button
										type="button"
										onclick={() =>
											shareManager.copyUrl(
												`https://music.raggiesoft.com/playlists/${playlist.slug}`,
												`hub-pl-url:${playlist.slug}`,
												'Playlist link copied!'
											)}
										class="flex items-center justify-center rounded-xl border px-3 py-2 text-xs font-bold transition-colors {shareManager.quickCopiedKey ===
										`hub-pl-url:${playlist.slug}`
											? 'border-emerald-500 bg-emerald-600 text-white'
											: 'border-slate-700 bg-slate-800/80 text-slate-200 hover:border-blue-400 hover:text-white'}"
									>
										{shareManager.quickCopiedKey === `hub-pl-url:${playlist.slug}`
											? '✓ Link Copied'
											: 'Copy URL'}
									</button>
								{/if}

								<button
									type="button"
									onclick={() =>
										shareManager.openForPlaylist(playlist, {
											preferStage: cinemaTracks.length > 0
										})}
									class="flex items-center justify-center rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-bold text-slate-200 transition-colors hover:border-blue-400 hover:text-white"
								>
									Share…
								</button>
							</div>
						</div>
					</div>

					<!-- Right Column: Narrative Context, Lore & Book Links, and Tracklist -->
					<div class="flex flex-col justify-between space-y-6 lg:col-span-8">
						<div class="space-y-4">
							<div class="flex flex-wrap items-center gap-2">
								<span
									class="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300"
								>
									{musicI18n.c(playlist.badge)}
								</span>
								<span class="text-xs font-semibold text-slate-400">
									{playlist.tracks.length} Tracks &bull; {playlist.formattedDuration}
								</span>
							</div>

							<div>
								<h3 class="text-2xl font-extrabold text-white sm:text-3xl">
									<a
										href={resolve('/playlists/[slug]', { slug: playlist.slug })}
										class="transition-colors hover:text-blue-400"
									>
										{playlist.title}
									</a>
								</h3>
								<p class="mt-1 text-sm font-semibold text-blue-400">
									{playlist.subtitle} &bull; {musicI18n.t(`Curated by ${playlist.curator}`)}
								</p>
							</div>

							<p class="text-sm leading-relaxed text-slate-300 sm:text-base">
								{playlist.description}
							</p>

							<!-- Direct Cross-Property Gateway Links (Book + Lore Page) -->
							<div class="rounded-2xl border border-blue-500/30 bg-blue-950/25 p-4">
								<p class="mb-2.5 text-xs font-bold tracking-wider text-blue-300 uppercase">
									📖 {playlist.bookUrl
										? 'Read the Companion Novel & Band Lore'
										: 'Explore Official Sonic Architecture & Band Lore'}
								</p>
								<div class="flex flex-wrap gap-2.5">
									{#if playlist.bookUrl}
										<a
											href={playlist.bookUrl}
											target="_blank"
											rel="noopener noreferrer"
											class="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-md transition-colors hover:bg-amber-400"
										>
											<span>📚 Read Book on Ocean View Archives</span>
											<span>↗</span>
										</a>
									{/if}
									{#if playlist.loreUrl}
										<a
											href={playlist.loreUrl}
											target="_blank"
											rel="noopener noreferrer"
											class="inline-flex items-center gap-2 rounded-xl border border-blue-400/50 bg-slate-900/90 px-4 py-2 text-xs font-bold text-blue-300 transition-colors hover:border-blue-400 hover:bg-slate-800 hover:text-white"
										>
											<span>🎸 Official Stardust Engine Lore Page</span>
											<span>↗</span>
										</a>
									{/if}
									{#if playlist.hubBookUrl}
										<a
											href={playlist.hubBookUrl}
											target="_blank"
											rel="noopener noreferrer"
											class="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
										>
											<span
												>{playlist.bookUrl
													? 'RaggieSoft Hub Reader'
													: 'Ad Astra Lore Archive'}</span
											>
											<span>↗</span>
										</a>
									{/if}
								</div>
							</div>
						</div>

						<!-- Interactive 5-Track Story Sequence List -->
						<div class="space-y-2">
							<h4 class="text-xs font-bold tracking-wider text-slate-400 uppercase">
								Story Sequence ({playlist.tracks.length} Songs)
							</h4>
							<div
								class="divide-y divide-slate-800/80 rounded-2xl border border-slate-800 bg-slate-950/60"
							>
								{#each playlist.tracks as track, idx (track.id + '-' + idx)}
									{@const isCurrent =
										player.currentTrack.audioUrl === track.audioUrl && player.isPlaying}
									<div
										class="flex flex-col justify-between gap-3 p-3.5 transition-colors hover:bg-slate-900/90 sm:flex-row sm:items-start"
									>
										<div class="flex min-w-0 flex-1 items-start gap-3.5">
											<button
												type="button"
												onclick={() => playTrackList(playlist.tracks, idx)}
												class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border {isCurrent
													? 'border-blue-400 bg-blue-600 text-white'
													: 'border-slate-700 bg-slate-800 text-slate-200 hover:border-blue-500 hover:bg-blue-600 hover:text-white'} transition-colors"
												aria-label="Play {track.title}"
											>
												{#if isCurrent}
													<span class="text-xs font-bold">❚❚</span>
												{:else}
													<svg class="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
														<path d="M8 5v14l11-7z" />
													</svg>
												{/if}
											</button>
											<div class="min-w-0 flex-1">
												<div class="flex flex-wrap items-center gap-2">
													<span
														class="rounded bg-blue-500/15 px-2 py-0.5 text-[11px] font-bold text-blue-300"
													>
														{musicI18n.c(track.actLabel)}
													</span>
													<a
														href={resolve('/[artist]/[album]', {
															artist: track.artistSlug,
															album: track.albumSlug
														})}
														class="text-xs font-medium text-slate-400 hover:text-blue-400 hover:underline"
													>
														{track.album} ({track.year})
													</a>
												</div>
												<p class="mt-0.5 text-sm font-bold text-white">
													<a
														href={resolve('/[artist]/[album]/[track]', {
															artist: track.artistSlug,
															album: track.albumSlug,
															track: track.slug
														})}
														class="transition-colors hover:text-blue-400 hover:underline"
													>
														{idx + 1}. {musicI18n.trackTitle(track)}
													</a>
												</p>
												{#if track.storySummary}
													<p class="mt-1 text-xs leading-relaxed text-slate-400">
														{musicI18n.c(track.storySummary)}
													</p>
												{/if}
											</div>
										</div>

										<div class="flex flex-wrap items-center gap-2 self-end sm:shrink-0 sm:pt-0.5">
											{#if track.chapterUrl}
												<a
													href={track.chapterUrl}
													target="_blank"
													rel="noopener noreferrer"
													class="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold text-amber-300 transition-colors hover:bg-amber-500/20"
													title="Read {track.chapterTitle} on Ocean View Archives"
												>
													📖 Read Scene ↗
												</a>
											{/if}
											<span class="font-mono text-xs text-slate-400">{track.duration}</span>
										</div>
									</div>
								{/each}
							</div>
						</div>
					</div>
				</div>
			</article>
		{/each}
	</section>

	<!-- ===================================================================== -->
	<!-- SECTION 1B: SOUNDTRACKS BY NOVEL (2-WAY BOOK READER INTEGRATION)      -->
	<!-- ===================================================================== -->
	{#if novelSoundtracks.length > 0}
		<section class="space-y-6" aria-labelledby="novel-soundtracks-heading">
			<div
				class="flex flex-col justify-between gap-2 border-b border-slate-800 pb-4 sm:flex-row sm:items-end"
			>
				<div>
					<span class="text-xs font-bold tracking-widest text-teal-400 uppercase">
						Paired With RaggieSoft Book Reader &bull; Ocean View Archives
					</span>
					<h2
						id="novel-soundtracks-heading"
						class="mt-1 text-2xl font-extrabold text-white sm:text-3xl"
					>
						Soundtracks by Novel
					</h2>
				</div>
				<p class="text-xs text-slate-400">
					Stream every song woven through each novel &bull; 1-tap handoff to Book Reader
				</p>
			</div>

			<div class="grid grid-cols-1 gap-5 md:grid-cols-2">
				{#each novelSoundtracks as novel (novel.bookSlug)}
					{@const novelBookmark = player.getQueueBookmark('novelSoundtrack', novel.bookSlug)}
					<article
						class="flex flex-col justify-between rounded-3xl border border-slate-800 bg-slate-900/90 p-5 shadow-xl transition-colors hover:border-teal-500/45 sm:p-6"
					>
						<div class="flex items-start gap-4">
							{#if novel.artwork}
								<img
									src={novel.artwork}
									alt="{novel.bookTitle} soundtrack artwork"
									width="88"
									height="88"
									loading="lazy"
									decoding="async"
									class="h-20 w-20 shrink-0 rounded-2xl border border-slate-700/80 object-cover shadow-lg sm:h-22 sm:w-22"
								/>
							{/if}
							<div class="min-w-0 flex-1 space-y-1.5">
								<div class="flex flex-wrap items-center gap-2">
									<span
										class="rounded-full border border-teal-500/40 bg-teal-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-teal-300"
									>
										Novel Soundtrack
									</span>
									<span class="font-mono text-xs text-slate-400">
										{novel.tracks.length} Songs &bull; {novel.formattedDuration}
									</span>
								</div>
								<h3 class="text-lg font-extrabold tracking-tight text-white sm:text-xl">
									{novel.bookTitle}
								</h3>
								<p class="text-xs leading-relaxed text-slate-300">
									{novel.tagline}
								</p>
							</div>
						</div>

						<div class="mt-4 flex flex-wrap items-center gap-2.5 border-t border-slate-800/80 pt-4">
							{#if novelBookmark}
								<button
									type="button"
									onclick={() => player.resumeQueueBookmark(novelBookmark, currentCatalog)}
									class="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-emerald-500"
								>
									<span>
										▶ Resume Song {Number(novelBookmark.trackIndex || 0) + 1} ({novelBookmark.trackTitle}
										&bull; {player.formatTime(Number(novelBookmark.positionSeconds || 0))})
									</span>
								</button>
							{/if}

							<button
								type="button"
								onclick={() => playNovelSoundtrack(novel, 0)}
								class="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-extrabold text-white shadow-md transition-colors hover:bg-blue-500"
							>
								<svg class="h-4 w-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
									<path d="M8 5v14l11-7z" />
								</svg>
								<span>Play Soundtrack ({novel.tracks.length})</span>
							</button>

							<a
								href={novel.bookUrl}
								target="_blank"
								rel="noopener noreferrer"
								onclick={(e) => handleOpenNovelInBookReader(e, novel.bookSlug)}
								class="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-teal-500/45 bg-teal-950/50 px-3.5 py-2 text-xs font-bold text-teal-200 transition-colors hover:border-teal-400 hover:bg-teal-900/60 hover:text-white"
							>
								<i class="ph-bold ph-book-open-text" aria-hidden="true"></i>
								<span>Read in Book Reader</span>
							</a>
						</div>
					</article>
				{/each}
			</div>
		</section>
	{/if}

	<!-- ===================================================================== -->
	<!-- SECTION 1C: SMART MOOD MIXES & PRIVATE ON-DEVICE LISTENING HISTORY    -->
	<!-- ===================================================================== -->
	<section class="space-y-6" aria-labelledby="mood-mixes-and-history-heading">
		<div
			class="flex flex-col justify-between gap-2 border-b border-slate-800 pb-4 sm:flex-row sm:items-end"
		>
			<div>
				<span class="text-xs font-bold tracking-widest text-blue-400 uppercase">
					100% On-Device &bull; Zero Tracking
				</span>
				<h2
					id="mood-mixes-and-history-heading"
					class="mt-1 text-2xl font-extrabold text-white sm:text-3xl"
				>
					Smart Mood Mixes &amp; Listening History
				</h2>
			</div>
			<p class="text-xs text-slate-400">
				Instant mixes and private Recent / Most-Played lists stored only on this device
			</p>
		</div>

		{#if smartMoodMixes.length > 0}
			<div class="grid grid-cols-1 gap-4 md:grid-cols-3">
				{#each smartMoodMixes as mix (mix.id)}
					<div
						class="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/85 p-5 shadow-lg transition-colors hover:border-blue-500/50"
					>
						<div class="space-y-2.5">
							<div class="flex items-center justify-between gap-2">
								<span
									class="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-500/35 bg-blue-950/60 text-blue-300"
									aria-hidden="true"
								>
									<i class="ph-duotone {mix.iconClass} text-2xl"></i>
								</span>
								<span class="font-mono text-xs font-semibold text-slate-400">
									{mix.visibleTracks.length} Songs
								</span>
							</div>
							<h3 class="text-lg font-extrabold text-white">{mix.title}</h3>
							<p class="text-xs leading-relaxed text-slate-300">{mix.subtitle}</p>
						</div>

						<button
							type="button"
							onclick={() => playSmartMoodMix(mix)}
							class="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-extrabold text-white shadow-md transition-colors hover:bg-blue-500"
						>
							<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
								<path d="M8 5v14l11-7z" />
							</svg>
							<span>Shuffle {mix.title}</span>
						</button>
					</div>
				{/each}
			</div>
		{/if}

		<!-- Private On-Device Recently Played & Most Played Switcher -->
		<div class="rounded-3xl border border-slate-800 bg-slate-900/85 p-5 shadow-xl sm:p-6">
			<div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
				<div class="flex flex-wrap items-center gap-2" role="tablist" aria-label="Listening History">
					<button
						type="button"
						role="tab"
						aria-selected={historyTab === 'recent'}
						onclick={() => (historyTab = 'recent')}
						class="rounded-xl px-3.5 py-2 text-xs font-extrabold transition {historyTab === 'recent'
							? 'bg-blue-600 text-white'
							: 'bg-slate-800/80 text-slate-300 hover:text-white'}"
					>
						Recently Played ({recentlyPlayedTracks.length})
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={historyTab === 'most'}
						onclick={() => (historyTab = 'most')}
						class="rounded-xl px-3.5 py-2 text-xs font-extrabold transition {historyTab === 'most'
							? 'bg-blue-600 text-white'
							: 'bg-slate-800/80 text-slate-300 hover:text-white'}"
					>
						Most Played ({mostPlayedTracks.length})
					</button>
				</div>

				{#if activeHistoryTracks.length > 0}
					<div class="flex flex-wrap items-center gap-2">
						<button
							type="button"
							onclick={() =>
								player.loadQueue(activeHistoryTracks, 0, true, {
									queueKind: 'customPlaylist',
									sourceSlug: historyTab,
									collectionTitle:
										historyTab === 'recent' ? 'Recently Played' : 'Most Played'
								})}
							class="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-blue-500"
						>
							▶ Play All ({activeHistoryTracks.length})
						</button>
						<button
							type="button"
							onclick={() => player.clearListeningHistory()}
							class="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:text-white"
						>
							Clear History
						</button>
					</div>
				{/if}
			</div>

			{#if activeHistoryTracks.length === 0}
				<p class="py-6 text-center text-xs text-slate-400 sm:text-sm">
					Songs you listen to will appear here privately on your device—no account and zero tracking.
				</p>
			{:else}
				<div class="mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-2">
					{#each activeHistoryTracks.slice(0, 10) as tr, idx (`${tr.artistSlug}/${tr.albumSlug}/${tr.id}-${idx}`)}
						<button
							type="button"
							onclick={() =>
								player.loadQueue(activeHistoryTracks, idx, true, {
									queueKind: 'customPlaylist',
									sourceSlug: historyTab,
									collectionTitle:
										historyTab === 'recent' ? 'Recently Played' : 'Most Played'
								})}
							class="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-950/65 p-2.5 text-left transition hover:border-blue-500/45 hover:bg-slate-900"
						>
							<div class="flex min-w-0 items-center gap-3">
								<img
									src={tr.artwork}
									alt=""
									aria-hidden="true"
									width="40"
									height="40"
									loading="lazy"
									decoding="async"
									class="h-10 w-10 shrink-0 rounded-lg object-cover"
								/>
								<div class="min-w-0">
									<p class="truncate text-xs font-bold text-white sm:text-sm">{tr.title}</p>
									<p class="truncate text-[11px] text-slate-400">
										{tr.artist} &bull; {tr.album}
									</p>
								</div>
							</div>
							<span class="shrink-0 font-mono text-xs text-slate-400">{tr.duration}</span>
						</button>
					{/each}
				</div>
			{/if}
		</div>
	</section>

	<!-- ===================================================================== -->
	<!-- SECTION 2: CUSTOM USER PLAYLIST STUDIO                                -->
	<!-- ===================================================================== -->
	<section class="space-y-6" aria-labelledby="custom-playlists-heading">
		<div
			class="flex flex-col justify-between gap-2 border-b border-slate-800 pb-4 sm:flex-row sm:items-end"
		>
			<div>
				<span class="text-xs font-bold tracking-widest text-emerald-400 uppercase">
					Personal Queue Builder
				</span>
				<h2
					id="custom-playlists-heading"
					class="mt-1 text-2xl font-extrabold text-white sm:text-3xl"
				>
					Your Custom Playlists
				</h2>
			</div>
			<p class="text-xs text-slate-400">
				Saved automatically in your browser &bull; Add songs from any album or search below
			</p>
		</div>

		<div class="grid gap-8 lg:grid-cols-12">
			<!-- Left Column: Create Playlist Form & Saved Custom Playlists List (4 cols) -->
			<div class="space-y-6 lg:col-span-4">
				<!-- Create New Custom Playlist Card -->
				<form
					onsubmit={handleCreatePlaylist}
					class="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-xl"
				>
					<h3 class="text-sm font-bold tracking-wider text-white uppercase">
						+ Create New Playlist
					</h3>
					<div>
						<label for="custom-pl-title" class="mb-1 block text-xs font-semibold text-slate-300">
							Playlist Title
						</label>
						<input
							id="custom-pl-title"
							type="text"
							bind:value={newTitle}
							placeholder="e.g., Progress Street & CPI Favorites"
							required
							class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
						/>
					</div>
					<div>
						<label for="custom-pl-desc" class="mb-1 block text-xs font-semibold text-slate-300">
							Description / Liner Notes (Optional)
						</label>
						<input
							id="custom-pl-desc"
							type="text"
							bind:value={newDescription}
							placeholder="What connects these tracks?"
							class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
						/>
					</div>
					<button
						type="submit"
						class="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold tracking-wider text-white uppercase shadow-md shadow-emerald-600/25 transition-colors hover:bg-emerald-500"
					>
						Create Custom Playlist
					</button>
				</form>

				<!-- List of User's Custom Playlists -->
				<div class="space-y-2.5">
					<h3 class="text-xs font-bold tracking-wider text-slate-400 uppercase">
						Saved Custom Playlists ({playlistManager.playlists.length})
					</h3>

					{#if playlistManager.playlists.length === 0}
						<div
							class="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-6 text-center"
						>
							<p class="text-sm font-semibold text-slate-300">No custom playlists yet</p>
							<p class="mt-1 text-xs text-slate-400">
								Use the form above to create your first playlist, or click
								<strong class="text-slate-200">+ Playlist</strong> on any track across the catalog.
							</p>
						</div>
					{:else}
						<div class="space-y-2">
							{#each playlistManager.playlists as pl (pl.id)}
								{@const isSelected = activeCustomPlaylist?.id === pl.id}
								<div
									class="flex items-center justify-between rounded-2xl border p-3.5 transition-all {isSelected
										? 'border-blue-500 bg-blue-950/30 shadow-md'
										: 'border-slate-800 bg-slate-900/70 hover:border-slate-700'}"
								>
									<button
										type="button"
										onclick={() => (selectedCustomId = pl.id)}
										class="min-w-0 flex-1 text-left"
									>
										<p class="truncate text-sm font-bold text-white">{pl.name}</p>
										<p class="truncate text-xs text-slate-400">
											{pl.trackSpecs.length}
											{pl.trackSpecs.length === 1 ? 'track' : 'tracks'}
											{#if pl.description}
												&bull; {pl.description}
											{/if}
										</p>
									</button>
									<button
										type="button"
										onclick={() => {
											playlistManager.deletePlaylist(pl.id);
											if (selectedCustomId === pl.id) {
												selectedCustomId = playlistManager.playlists[0]?.id || null;
											}
										}}
										class="ml-2 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-950/60 hover:text-rose-300"
										aria-label="Delete playlist {pl.name}"
										title="Delete playlist"
									>
										<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
											<path
												stroke-linecap="round"
												stroke-linejoin="round"
												stroke-width="2"
												d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
											/>
										</svg>
									</button>
								</div>
							{/each}
						</div>
					{/if}
				</div>
			</div>

			<!-- Right Column: Active Custom Playlist Editor & Catalog Track Picker (8 cols) -->
			<div class="space-y-6 lg:col-span-8">
				{#if activeCustomPlaylist}
					<div class="space-y-6 rounded-3xl border border-slate-800 bg-slate-900/90 p-6 shadow-xl">
						<div
							class="flex flex-col justify-between gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-center"
						>
							<div>
								<span class="text-xs font-bold tracking-wider text-emerald-400 uppercase">
									Custom Playlist
								</span>
								<h3 class="mt-0.5 text-2xl font-extrabold text-white">
									{activeCustomPlaylist.name}
								</h3>
								{#if activeCustomPlaylist.description}
									<p class="mt-1 text-sm text-slate-300">{activeCustomPlaylist.description}</p>
								{/if}
								<p class="mt-1 text-xs text-slate-400">
									{activeCustomPlaylist.tracks.length}
									{activeCustomPlaylist.tracks.length === 1 ? 'track' : 'tracks'} &bull;
									{activeCustomPlaylist.formattedDuration}
								</p>
							</div>

							<div class="flex flex-wrap items-center gap-2.5">
								<button
									type="button"
									disabled={activeCustomPlaylist.tracks.length === 0}
									onclick={() => playTrackList(activeCustomPlaylist.tracks, 0)}
									class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
								>
									<svg class="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
										<path d="M8 5v14l11-7z" />
									</svg>
									Play Playlist
								</button>

								<button
									type="button"
									disabled={activeCustomPlaylist.tracks.length === 0}
									onclick={() => handleShareCustomPlaylist(activeCustomPlaylist)}
									class="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:border-blue-500/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
								>
									{#if copiedShareId === activeCustomPlaylist.id}
										<span class="text-emerald-400">✓ Share Link Copied!</span>
									{:else}
										<span>🔗 Copy Shareable Link</span>
									{/if}
								</button>
							</div>
						</div>

						<!-- Current Tracks in Active Custom Playlist -->
						<!--
							Allows one-click playback from any row, upward/downward reordering
							(`playlistManager.moveTrack`), and single-track removal (`removeTrackAt`).
						-->
						{#if activeCustomPlaylist.tracks.length === 0}
							<div
								class="rounded-2xl border border-dashed border-slate-800 bg-slate-950/50 p-6 text-center"
							>
								<p class="text-sm font-semibold text-slate-300">
									This playlist is empty. Search the catalog below to add songs!
								</p>
							</div>
						{:else}
							<div
								class="divide-y divide-slate-800/80 rounded-2xl border border-slate-800 bg-slate-950/60"
							>
								{#each activeCustomPlaylist.tracks as track, idx (track.id + '-' + idx)}
									<div class="flex items-center justify-between gap-3 p-3 hover:bg-slate-900/80">
										<div class="flex min-w-0 items-center gap-3">
											<button
												type="button"
												onclick={() => playTrackList(activeCustomPlaylist.tracks, idx)}
												class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:border-blue-500 hover:bg-blue-600 hover:text-white"
												aria-label="Play {track.title}"
											>
												<svg class="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
													<path d="M8 5v14l11-7z" />
												</svg>
											</button>
											<img
												src={track.artwork}
												alt="{track.album} cover artwork"
												width="36"
												height="36"
												loading="lazy"
												decoding="async"
												class="h-9 w-9 shrink-0 rounded-lg object-cover"
											/>
											<div class="min-w-0">
												<p class="truncate text-sm font-bold text-white">
													{idx + 1}. {musicI18n.trackTitle(track)}
												</p>
												<p class="truncate text-xs text-slate-400">
													{track.artist} &bull; {track.album}
												</p>
											</div>
										</div>

										<div class="flex shrink-0 items-center gap-1.5">
											<span class="mr-2 font-mono text-xs text-slate-400">{track.duration}</span>
											<button
												type="button"
												disabled={idx === 0}
												onclick={() =>
													playlistManager.moveTrack(activeCustomPlaylist.id, idx, idx - 1)}
												class="rounded p-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
												aria-label="Move track up"
												title="Move up"
											>
												↑
											</button>
											<button
												type="button"
												disabled={idx === activeCustomPlaylist.tracks.length - 1}
												onclick={() =>
													playlistManager.moveTrack(activeCustomPlaylist.id, idx, idx + 1)}
												class="rounded p-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
												aria-label="Move track down"
												title="Move down"
											>
												↓
											</button>
											<button
												type="button"
												onclick={() => playlistManager.removeTrackAt(activeCustomPlaylist.id, idx)}
												class="rounded p-1 text-xs text-slate-400 hover:bg-rose-950/60 hover:text-rose-300"
												aria-label="Remove {track.title} from playlist"
												title="Remove track"
											>
												✕
											</button>
										</div>
									</div>
								{/each}
							</div>
						{/if}

						<!-- Catalog Search & Instant Track Adder -->
						<div class="space-y-3 border-t border-slate-800 pt-5">
							<div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
								<label
									for="playlist-catalog-search"
									class="text-xs font-bold tracking-wider text-slate-300 uppercase"
								>
									Add Songs to "{activeCustomPlaylist.name}"
								</label>
								<span class="text-xs text-slate-400">
									Searching {allPlayableCatalogTracks.length} playable tracks
								</span>
							</div>

							<input
								id="playlist-catalog-search"
								type="search"
								bind:value={trackSearchQuery}
								placeholder="Search by song title, artist, or album (e.g., 'Before the Distance', 'Stardust Engine')..."
								class="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
							/>

							<div
								class="max-h-72 divide-y divide-slate-800/70 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-950/80"
							>
								{#each filteredPickerTracks as item (item.artistSlug + '-' + item.albumSlug + '-' + item.id)}
									<div
										class="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-slate-900"
									>
										<div class="flex min-w-0 items-center gap-3">
											<img
												src={item.artwork}
												alt="{item.album} cover artwork"
												width="32"
												height="32"
												loading="lazy"
												decoding="async"
												class="h-8 w-8 shrink-0 rounded object-cover"
											/>
											<div class="min-w-0">
												<p class="truncate text-xs font-bold text-white">
													{musicI18n.trackTitle(item)}
												</p>
												<p class="truncate text-[11px] text-slate-400">
													{item.artist} &bull; {item.album} ({item.duration})
												</p>
											</div>
										</div>
										<button
											type="button"
											onclick={() =>
												playlistManager.addTrack(activeCustomPlaylist.id, {
													artistSlug: item.artistSlug,
													albumSlug: item.albumSlug,
													trackId: item.id
												})}
											class="shrink-0 rounded-lg border border-blue-500/40 bg-blue-600/20 px-3 py-1 text-xs font-bold text-blue-300 transition-colors hover:bg-blue-600 hover:text-white"
										>
											+ Add
										</button>
									</div>
								{/each}
							</div>
						</div>
					</div>
				{:else}
					<div
						class="flex h-full flex-col items-center justify-center rounded-3xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center"
					>
						<p class="text-lg font-bold text-white">Build Your Own Custom Playlists</p>
						<p class="mt-2 max-w-md text-sm text-slate-400">
							Create a playlist on the left to start combining songs across all {catalogStats.artistCount}
							Engine Room Records bands—or click <strong class="text-slate-200">+ Playlist</strong> on
							any song while browsing an album.
						</p>
					</div>
				{/if}
			</div>
		</div>
	</section>
</div>
