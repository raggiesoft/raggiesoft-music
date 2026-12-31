<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/playlists/[slug]/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/playlists/[slug]
	 *             (e.g., `/playlists/john-and-erin`)
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * Paired with `src/routes/playlists/[slug]/+page.js` (which resolves `params.slug`
	 * into a curated story playlist object), this component receives `data.playlist`
	 * via Svelte 5's `let { data } = $props()` rune and renders a dedicated,
	 * shareable Story Playlist & Chapter Soundtrack showcase!
	 *
	 * WHAT THE USER SEES & INTERACTS WITH ON THIS SCREEN:
	 * 1. Cinematic 16:9 Hero Card + 1:1 Cover Art with "Play Complete Story Arc"
	 *    and "Share Story Playlist" controls.
	 * 2. Companion Novel & Band Lore Gateway Box linking directly to Ocean View
	 *    Archives (`https://books.raggiesoft.com/...`) and Stardust Engine lore.
	 * 3. Chapter-by-Chapter Playable Track Suite where each act displays its POV,
	 *    parent album link, scene deep-link, MP3 download, "+ Playlist" adder,
	 *    and an expandable inline Lyrics & Archival Liner Note drawer.
	 * 4. Cross-Universe Echoes grid showing where characters in other RaggieSoft
	 *    books encounter these songs in-universe.
	 * ============================================================================
	 */
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { player } from '#lib/player.svelte.js';
	import {
		getCuratedPlaylistBySlug,
		playlistManager,
		STUDIO_PLAYLIST_PREFIX
	} from '#lib/playlists.svelte.js';
	import { offlineAudioManager } from '#lib/offlineAudio.svelte.js';
	import { allAlbums, fetchFreshCatalog, formatStardustMarkdown } from '#lib/data/musicData.js';
	import { buildPlaylistJsonLdScript, truncateMeta } from '#lib/seo.js';
	import { buildPlaylistStageShareUrl, shareManager } from '#lib/share.svelte.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import { getGlobalBannerCopy } from '#lib/i18nGlobalBanners.js';
	import ShareSection from '#lib/components/ShareSection.svelte';

	// Receive `{ playlist }` returned from `playlists/[slug]/+page.js` -> `load()`.
	let { data } = $props();

	// Refresh live catalog in the background so dynamic `studio-albums-[artist]` pages
	// pick up newly synced CDN studio albums/tracks immediately on mount!
	let currentCatalog = $state(allAlbums);

	// Keep `rawPlaylist` for build-time SEO & JSON-LD parity, while `playlist`
	// re-hydrates dynamically against `currentCatalog` when viewing a studio marathon.
	let rawPlaylist = $derived(data.playlist);
	let hydratedPlaylist = $derived(
		rawPlaylist?.isDynamicStudioDiscography
			? getCuratedPlaylistBySlug(rawPlaylist.slug, currentCatalog) || rawPlaylist
			: rawPlaylist
	);
	let playlist = $derived(musicI18n.playlist(hydratedPlaylist));
	let bannerCopy = $derived(getGlobalBannerCopy(musicI18n.locale));

	// Tracks which song card's "Lyrics & Lore" accordion or `•••` menu is open (`null` = all closed).
	let expandedTrackId = $state(/** @type {string | null} */ (null));
	let openPlaylistMenuKey = $state(/** @type {string | null} */ (null));

	/**
	 * Loads the full story playlist into the persistent bottom `<Player />` queue
	 * and begins playing immediately from track `index` (defaults to `0`).
	 * @param {number} [index=0]
	 */
	function playPlaylist(index = 0) {
		if (playlist?.tracks?.length > 0) {
			player.isShuffle = false;
			player.loadQueue(playlist.tracks, index, true);
		}
	}

	/**
	 * Launches the curated playlist directly into the Full-Screen Story Cinema Stage
	 * starting at Chapter `index + 1`, Page 1 (`0:00`) so all chapters play like a
	 * continuous slideshow movie.
	 * @param {number} [index=0]
	 */
	function launchPlaylistStoryCinema(index = 0) {
		if (playlist?.tracks?.length > 0) {
			player.launchStoryCinemaQueue(playlist.tracks, index, 0, true);
		}
	}

	// Dynamic per-artist studio album marathons (`isDynamicStudioDiscography`) are audio-first
	// front-to-back album queues rather than multi-chapter Story Cinema™ movies.
	let playlistStoryCinemaChapterCount = $derived(
		playlist?.isDynamicStudioDiscography
			? 0
			: (playlist?.tracks || []).filter(
					(/** @type {any} */ t) =>
						(Array.isArray(t?.stageMedia) && t.stageMedia.length > 0) ||
						Boolean(t?.domeProjectionScene)
				).length
	);
	let playlistStoryCinemaTotalPages = $derived(
		playlist?.isDynamicStudioDiscography
			? 0
			: (playlist?.tracks || []).reduce(
					(/** @type {number} */ sum, /** @type {any} */ t) =>
						sum + (Array.isArray(t?.stageMedia) ? t.stageMedia.length : 0),
					0
				)
	);
	let canonicalPlaylistUrl = $derived(`https://music.raggiesoft.com/playlists/${playlist.slug}`);
	let directPlaylistMovieUrl = $derived(
		playlistStoryCinemaChapterCount > 0 ? buildPlaylistStageShareUrl(playlist.slug) : ''
	);

	onMount(() => {
		if (typeof window === 'undefined') return;
		fetchFreshCatalog().then((remoteData) => {
			if (remoteData) {
				currentCatalog = remoteData;
			}
		});
		const params = new URLSearchParams(window.location.search);
		const stageFlag = (params.get('stage') || '').toLowerCase();
		if (
			(stageFlag === '1' ||
				stageFlag === 'true' ||
				stageFlag === 'yes' ||
				stageFlag === 'cinema') &&
			playlist?.tracks?.length > 0
		) {
			const reqChapter = Math.max(0, (parseInt(params.get('chapter') || '1', 10) || 1) - 1);
			player.launchStoryCinemaQueue(playlist.tracks, reqChapter, 0, false);
		}
	});

	/**
	 * Toggles inline lyrics & lore accordion for a track: clicking an already-open
	 * track collapses it (`null`); clicking a closed track opens it (`id`).
	 * @param {string} id
	 */
	function toggleExpandTrack(id) {
		expandedTrackId = expandedTrackId === id ? null : id;
	}

	/**
	 * Opens the global `<ShareModal />` pre-populated with both the Playlist Page URL
	 * and (when Story Cinema chapters exist) the Direct Story Cinema Movie Stage URL!
	 */
	function openShare() {
		shareManager.openForPlaylist(playlist, {
			preferStage: playlistStoryCinemaChapterCount > 0
		});
	}

	// Build Schema.org MusicPlaylist + BreadcrumbList @graph JSON-LD with ISO 8601 durations,
	// and clamp OpenGraph title (<= 60 chars) & description (<= 155 chars) for social cards.
	let playlistJsonLdScript = $derived(buildPlaylistJsonLdScript(rawPlaylist));
	let seoOgTitle = $derived(truncateMeta(rawPlaylist.ogTitle || rawPlaylist.title, 60));
	let seoDescription = $derived(
		truncateMeta(rawPlaylist.ogDescription || rawPlaylist.description, 155)
	);
	let isPlaylistSaved = $derived(offlineAudioManager.isPlaylistSaved(playlist.slug));
	let isSavingPlaylistNow = $derived(
		offlineAudioManager.activeKey === offlineAudioManager.playlistKey(playlist.slug)
	);
	let savedPlaylistBookmark = $derived(
		playlist?.isDynamicStudioDiscography
			? player.getQueueBookmark(
					'studioMarathon',
					playlist.artistSlug || String(playlist.slug || '').replace(STUDIO_PLAYLIST_PREFIX, '')
				)
			: player.getQueueBookmark('storyPlaylist', playlist.slug)
	);

	async function handleSavePlaylistOffline() {
		await offlineAudioManager.savePlaylistOffline(
			{
				slug: playlist.slug,
				title: playlist.title,
				subtitle: playlist.curator,
				routePath: `/playlists/${playlist.slug}`,
				artwork: playlist.artwork
			},
			playlist.tracks || []
		);
	}
</script>

<!-- Inject playlist-specific `<title>`, `og:type="music.playlist"`, social preview art, and JSON-LD -->
<svelte:head>
	<title>{rawPlaylist.ogTitle || `${rawPlaylist.title} | RaggieSoft Engine Room`}</title>
	<meta name="description" content={seoDescription} />
	<link rel="canonical" href="https://music.raggiesoft.com/playlists/{playlist.slug}" />
	<meta property="og:type" content="music.playlist" />
	<meta property="og:site_name" content="RaggieSoft Engine Room by Engine Room Records" />
	<meta property="og:title" content={seoOgTitle} />
	<meta property="og:description" content={seoDescription} />
	<meta property="og:url" content="https://music.raggiesoft.com/playlists/{playlist.slug}" />
	<meta property="og:image" content={playlist.socialPreview || playlist.artwork} />
	<meta property="og:image:secure_url" content={playlist.socialPreview || playlist.artwork} />
	<meta
		property="og:image:type"
		content={String(playlist.socialPreview || playlist.artwork)
			.split('?')[0]
			.toLowerCase()
			.endsWith('.png')
			? 'image/png'
			: 'image/jpeg'}
	/>
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta
		property="og:image:alt"
		content="{playlist.title} — Curated Story Playlist on RaggieSoft Engine Room"
	/>
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={seoOgTitle} />
	<meta name="twitter:description" content={seoDescription} />
	<meta name="twitter:image" content={playlist.socialPreview || playlist.artwork} />
	<meta
		name="twitter:image:alt"
		content="{playlist.title} — Curated Story Playlist on RaggieSoft Engine Room"
	/>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html playlistJsonLdScript}
</svelte:head>

<svelte:window
	onclick={(e) => {
		if (
			openPlaylistMenuKey &&
			!(e.target instanceof Element && e.target.closest('[data-pl-menu-root]'))
		) {
			openPlaylistMenuKey = null;
		}
	}}
	onkeydown={(e) => {
		if (e.key === 'Escape' && openPlaylistMenuKey) {
			openPlaylistMenuKey = null;
		}
	}}
/>

<div class="space-y-10">
	<!-- Breadcrumb Navigation -->
	<nav
		aria-label="Breadcrumb"
		class="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-400"
	>
		<a href={resolve('/')} class="hover:text-white">Home</a>
		<span>/</span>
		<a href={resolve('/playlists')} class="hover:text-white">Playlists</a>
		<span>/</span>
		<span class="text-blue-400">{playlist.title}</span>
	</nav>

	<!-- ===================================================================== -->
	<!-- HERO SHOWCASE CARD                                                    -->
	<!-- ===================================================================== -->
	<section
		class="overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950/50 shadow-2xl"
	>
		<!-- 16:9 Cinematic Banner Preview -->
		<div class="relative max-h-96 w-full overflow-hidden border-b border-slate-800">
			<img
				src={playlist.socialPreview}
				alt="{playlist.title} banner artwork"
				width="1200"
				height="630"
				fetchpriority="high"
				decoding="async"
				class="h-full w-full object-cover"
			/>
			<div
				class="
					absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-transparent
				"
			></div>
			<div class="absolute right-6 bottom-4 left-6 flex flex-wrap items-end justify-between gap-3">
				<span
					class="rounded-full border border-amber-400/50 bg-slate-950/85 px-3.5 py-1 text-xs font-extrabold tracking-wider text-amber-300 uppercase backdrop-blur-md"
				>
					{musicI18n.c(playlist.badge)}
				</span>
				<span
					class="rounded-full border border-slate-700 bg-slate-950/85 px-3 py-1 font-mono text-xs text-slate-300 backdrop-blur-md"
				>
					{playlist.tracks.length} Songs &bull; {playlist.formattedDuration}
				</span>
			</div>
		</div>

		<div class="grid gap-8 p-6 sm:p-10 lg:grid-cols-12">
			<!-- Left Column: Square Cover + Action Controls (4 cols) -->
			<div class="flex flex-col items-center space-y-4 lg:col-span-4">
				<img
					src={playlist.artwork}
					alt="{playlist.title} cover artwork"
					width="320"
					height="320"
					decoding="async"
					class="aspect-square w-full max-w-xs rounded-2xl border border-slate-700/80 object-cover shadow-2xl"
				/>

				<div class="w-full max-w-xs space-y-2.5">
					{#if savedPlaylistBookmark}
						<button
							type="button"
							onclick={() => player.resumeQueueBookmark(savedPlaylistBookmark, currentCatalog)}
							class="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/55 bg-emerald-600 px-4 py-3 text-xs font-extrabold text-white shadow-lg transition-all hover:bg-emerald-500"
						>
							<span>
								▶ Resume {playlist.isStoryCinemaMovie ? 'Chapter' : 'Song'}
								{Number(savedPlaylistBookmark.trackIndex || 0) + 1} ({savedPlaylistBookmark.trackTitle}
								&bull; {player.formatTime(Number(savedPlaylistBookmark.positionSeconds || 0))})
							</span>
						</button>
					{/if}

					{#if playlistStoryCinemaChapterCount > 0}
						<button
							type="button"
							onclick={() => launchPlaylistStoryCinema(0)}
							class="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-rose-600/30 transition-all hover:bg-rose-500"
						>
							<svg class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
								<path d="M8 5v14l11-7z" />
							</svg>
							<span>
								Launch Story Cinema™ ({playlistStoryCinemaChapterCount} Chapters)
							</span>
						</button>

						<button
							type="button"
							onclick={() =>
								shareManager.copyPlaylistStageUrl(
									playlist.slug,
									`pl-hero-movie:${playlist.slug}`
								)}
							class="flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-extrabold transition-colors {shareManager.quickCopiedKey ===
							`pl-hero-movie:${playlist.slug}`
								? 'border-emerald-500 bg-emerald-600 text-white'
								: 'border-rose-500/55 bg-rose-950/60 text-rose-100 hover:border-rose-400 hover:bg-rose-600 hover:text-white'}"
						>
							<span>
								{shareManager.quickCopiedKey === `pl-hero-movie:${playlist.slug}`
									? '✓ Story Cinema Movie Link Copied!'
									: 'Copy Story Cinema Movie Link'}
							</span>
						</button>
					{/if}

					<button
						type="button"
						onclick={() => playPlaylist(0)}
						class="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-blue-600/30 transition-all hover:bg-blue-500"
					>
						<svg class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
							<path d="M8 5v14l11-7z" />
						</svg>
						{playlist.isDynamicStudioDiscography
							? `Play All Studio Albums (${playlist.tracks.length} Songs)`
							: 'Play Complete Story Arc'}
					</button>

					<button
						type="button"
						disabled={isSavingPlaylistNow}
						onclick={handleSavePlaylistOffline}
						class="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:border-blue-500/50 hover:text-white disabled:opacity-50"
					>
						{#if isSavingPlaylistNow}
							<span>{offlineAudioManager.progressLabel || 'Saving Offline…'}</span>
						{:else if isPlaylistSaved}
							<span>Saved Offline ✓</span>
						{:else}
							<span>Save Playlist Offline</span>
						{/if}
					</button>

					<button
						type="button"
						onclick={openShare}
						class="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:border-blue-500/50 hover:text-white"
					>
						<span>
							🔗 {playlist.isDynamicStudioDiscography
								? 'Share Studio Playlist'
								: 'Share Story Playlist'}
						</span>
					</button>
				</div>
			</div>

			<!-- Right Column: Story Overview + Direct Links to Book & Lore (8 cols) -->
			<div class="space-y-6 lg:col-span-8">
				<div>
					<p class="text-xs font-bold tracking-widest text-blue-400 uppercase">
						{playlist.curator} &bull; {playlist.year}
					</p>
					<h1 class="mt-1 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
						{playlist.title}
					</h1>
					<p class="mt-1 text-base font-semibold text-amber-300">
						{playlist.subtitle}
					</p>
				</div>

				<!-- Prominent Companion Book / Artist Profile & Lore Gateway Box -->
				<div class="rounded-2xl border border-amber-500/40 bg-amber-950/20 p-5 shadow-inner">
					<h2 class="text-xs font-extrabold tracking-wider text-amber-300 uppercase">
						📚 {playlist.isDynamicStudioDiscography
							? `${playlist.artistName} Artist Profile & Official Band Lore`
							: playlist.bookUrl
								? musicI18n.t('Official Companion Novel & Band Lore Archive')
								: musicI18n.t('Explore Official Sonic Architecture & Band Lore')}
					</h2>
					{#if playlist.isDynamicStudioDiscography}
						<p class="mt-1 text-xs leading-relaxed text-slate-300">
							Explore the complete discography, live concert recordings, Story Cinema films, and
							archival band lore for <strong class="text-white">{playlist.artistName}</strong>.
						</p>
					{:else}
						<!-- eslint-disable-next-line svelte/no-at-html-tags -->
						<p class="mt-1 text-xs leading-relaxed text-slate-300">
							{@html bannerCopy.playlistGatewayHtml(Boolean(playlist.loreUrl))}
						</p>
					{/if}
					<div class="mt-3.5 flex flex-wrap gap-3">
						{#if playlist.artistSlug}
							<a
								href={resolve('/[artist]', { artist: playlist.artistSlug })}
								class="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-md transition-colors hover:bg-emerald-500"
							>
								<span>Explore {playlist.artistName || 'Artist'} Profile</span>
								<span aria-hidden="true">&rarr;</span>
							</a>
						{/if}
						{#if playlist.bookUrl}
							<a
								href={playlist.bookUrl}
								target="_blank"
								rel="noopener noreferrer"
								class="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-md transition-colors hover:bg-amber-400"
							>
								<span>📖 Read Novel on Ocean View Archives</span>
								<span>↗</span>
							</a>
						{/if}
						{#if playlist.loreUrl}
							<a
								href={playlist.loreUrl}
								target="_blank"
								rel="noopener noreferrer"
								class="inline-flex items-center gap-2 rounded-xl border border-blue-400/50 bg-blue-600/20 px-4 py-2.5 text-xs font-extrabold text-blue-200 transition-colors hover:bg-blue-600 hover:text-white"
							>
								<span>🎸 Official {playlist.artistName || 'Band'} Lore Archive</span>
								<span>↗</span>
							</a>
						{/if}
						{#if playlist.hubBookUrl}
							<a
								href={playlist.hubBookUrl}
								target="_blank"
								rel="noopener noreferrer"
								class="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-xs font-bold text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
							>
								<span
									>{playlist.bookUrl
										? 'Contemporary Library Index (raggiesoft.com)'
										: 'Ad Astra Lore Archive (raggiesoft.com)'}</span
								>
								<span>↗</span>
							</a>
						{/if}
					</div>
				</div>

				<!-- Narrative Synopsis Paragraphs -->
				<div class="space-y-3 text-sm leading-relaxed text-slate-300 sm:text-base">
					{#each playlist.storyParagraphs || [] as paragraph, i (i)}
						<p>{musicI18n.c(paragraph)}</p>
					{/each}
				</div>

				<!-- Discoverable Shareable Playlist & Story Cinema Movie URLs -->
				<div class="space-y-2.5 rounded-2xl border border-indigo-500/35 bg-slate-950/80 p-4">
					<h2 class="text-xs font-extrabold tracking-wider text-indigo-300 uppercase">
						Shareable Links for This {playlistStoryCinemaChapterCount > 0
							? 'Story Cinema Movie & Playlist'
							: 'Story Playlist'}
					</h2>
					<div class="space-y-2 text-xs">
						<div class="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900/75 p-2.5 sm:flex-row sm:items-center sm:justify-between">
							<div class="min-w-0">
								<div class="font-bold text-white">Playlist Page (All Chapters, Lyrics &amp; Lore)</div>
								<div class="truncate font-mono text-[11px] text-slate-300 select-all">
									{canonicalPlaylistUrl}
								</div>
							</div>
							<button
								type="button"
								onclick={() =>
									shareManager.copyUrl(
										canonicalPlaylistUrl,
										`pl-page:${playlist.slug}`,
										'Playlist page link copied!'
									)}
								class="shrink-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:border-blue-400 hover:text-white"
							>
								{shareManager.quickCopiedKey === `pl-page:${playlist.slug}`
									? '✓ Link Copied!'
									: 'Copy Playlist URL'}
							</button>
						</div>

						{#if directPlaylistMovieUrl}
							<div class="flex flex-col gap-2 rounded-xl border border-rose-500/35 bg-rose-950/25 p-2.5 sm:flex-row sm:items-center sm:justify-between">
								<div class="min-w-0">
									<div class="font-bold text-rose-200">
										Direct Full-Screen Story Cinema™ Feature ({playlistStoryCinemaChapterCount} Chapters)
									</div>
									<div class="truncate font-mono text-[11px] text-slate-200 select-all">
										{directPlaylistMovieUrl}
									</div>
								</div>
								<button
									type="button"
									onclick={() =>
										shareManager.copyPlaylistStageUrl(
											playlist.slug,
											`pl-direct-movie:${playlist.slug}`
										)}
									class="shrink-0 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-rose-500"
								>
									{shareManager.quickCopiedKey === `pl-direct-movie:${playlist.slug}`
										? '✓ Movie Link Copied!'
										: 'Copy Movie Stage URL'}
								</button>
							</div>
						{/if}
					</div>
				</div>
			</div>
		</div>
	</section>

	<!-- ===================================================================== -->
	<!-- INCLUDED STUDIO ALBUMS JUMP GRID (DYNAMIC STUDIO DISCOGRAPHY ONLY)    -->
	<!-- ===================================================================== -->
	{#if Array.isArray(playlist.includedAlbums) && playlist.includedAlbums.length > 0}
		<section class="space-y-4" aria-labelledby="included-studio-albums-heading">
			<div
				class="flex flex-col justify-between gap-2 border-b border-slate-800 pb-3 sm:flex-row sm:items-end"
			>
				<div>
					<span class="text-xs font-bold tracking-widest text-emerald-400 uppercase">
						Chronological Album Sequence &bull; Live &amp; Compilations Excluded
					</span>
					<h2 id="included-studio-albums-heading" class="mt-0.5 text-2xl font-extrabold text-white">
						Included Studio Albums ({playlist.includedAlbums.length})
					</h2>
				</div>
				<p class="text-xs text-slate-400">
					Tap &ldquo;Start Here&rdquo; on any album to begin the marathon from Track 1 of that release
				</p>
			</div>

			<div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
				{#each playlist.includedAlbums as alb, albIdx (alb.slug)}
					{@const isThisStudioAlbumActive =
						player.currentTrack?.artistSlug === playlist.artistSlug &&
						player.currentTrack?.albumSlug === alb.slug &&
						player.isPlaying}
					<div
						class="flex items-center justify-between gap-3 rounded-2xl border p-3.5 transition-colors {isThisStudioAlbumActive
							? 'border-emerald-500 bg-emerald-950/25 shadow-md'
							: 'border-slate-800 bg-slate-900/85 hover:border-slate-700'}"
					>
						<div class="flex min-w-0 items-center gap-3">
							<a
								href={resolve('/[artist]/[album]', {
									artist: playlist.artistSlug,
									album: alb.slug
								})}
								class="block h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950"
							>
								<img
									src={alb.artwork}
									alt="{alb.title} album cover"
									width="56"
									height="56"
									loading="lazy"
									decoding="async"
									class="h-full w-full object-cover"
								/>
							</a>
							<div class="min-w-0">
								<p class="text-[11px] font-bold text-emerald-400 uppercase">
									Album {albIdx + 1} of {playlist.includedAlbums.length} &bull; {alb.year}
								</p>
								<p class="truncate text-sm font-extrabold text-white">
									<a
										href={resolve('/[artist]/[album]', {
											artist: playlist.artistSlug,
											album: alb.slug
										})}
										class="hover:text-blue-300 hover:underline"
									>
										{alb.title}
									</a>
								</p>
								<p class="text-xs text-slate-400">
									{alb.trackCount}
									{alb.trackCount === 1 ? 'song' : 'songs'} &bull; {alb.formattedDuration}
								</p>
							</div>
						</div>

						<button
							type="button"
							onclick={() => playPlaylist(alb.startTrackIndex)}
							class="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors {isThisStudioAlbumActive
								? 'bg-emerald-500 text-slate-950'
								: 'bg-blue-600 text-white hover:bg-blue-500'}"
							aria-label="Start studio marathon at {alb.title}"
						>
							<span>&#9654;</span>
							<span>{isThisStudioAlbumActive ? 'Playing' : 'Start'}</span>
						</button>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- ===================================================================== -->
	<!-- CHAPTER-BY-CHAPTER PLAYABLE TRACK SUITE                               -->
	<!-- ===================================================================== -->
	<section class="space-y-4" aria-labelledby="story-tracks-heading">
		<div
			class="flex flex-col justify-between gap-2 border-b border-slate-800 pb-3 sm:flex-row sm:items-end"
		>
			<div>
				<span class="text-xs font-bold tracking-widest text-blue-400 uppercase">
					{playlist.isDynamicStudioDiscography
						? `${playlist.includedAlbums?.length || 1} Studio ${(playlist.includedAlbums?.length || 1) === 1 ? 'Album' : 'Albums'} • ${playlist.tracks.length} Songs`
						: `${playlist.tracks.length}-Song Curated Arc`}
				</span>
				<h2 id="story-tracks-heading" class="mt-0.5 text-2xl font-extrabold text-white">
					{playlist.isDynamicStudioDiscography
						? 'Complete Chronological Studio Tracklist'
						: playlist.bookUrl
							? 'Chapter-by-Chapter Soundtrack'
							: 'Track-by-Track Evolution & Lore'}
				</h2>
			</div>
			<p class="text-xs text-slate-400">
				Click any track to stream in {player.preferredQualityTier === 'high'
					? '320 kbps High Quality'
					: '128 kbps Data Saver'} or expand full lyrics &amp; liner notes
			</p>
		</div>

		<div class="space-y-4">
			<!--
				Loop over every curated track in story-arc or chronological studio order,
				computing `isPlayingThis` and `isExpanded` per row via `{@const ...}` so
				active playback and inline Lyrics & Archival Liner Note drawers update
				independently per song.
			-->
			{#each playlist.tracks as track, idx (track.id + '-' + idx)}
				{@const isPlayingThis = player.currentTrack.id === track.id && player.isPlaying}
				{@const isExpanded = expandedTrackId === track.id}
				{@const rowMenuKey = `${track.id}-${idx}`}
				{@const isRowMenuOpen = openPlaylistMenuKey === rowMenuKey}
				{@const hasChapterCinema =
					(Array.isArray(track.stageMedia) && track.stageMedia.length > 0) ||
					Boolean(track.domeProjectionScene)}
				{@const startsNewStudioAlbum =
					Boolean(playlist.isDynamicStudioDiscography) &&
					(idx === 0 || playlist.tracks[idx - 1]?.albumSlug !== track.albumSlug)}

				{#if startsNewStudioAlbum}
					<div
						class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-slate-900/95 px-4 py-3 shadow-md"
					>
						<div class="flex min-w-0 items-center gap-3">
							<img
								src={track.artwork}
								alt="{track.album} cover art"
								width="48"
								height="48"
								loading="lazy"
								decoding="async"
								class="h-12 w-12 shrink-0 rounded-xl border border-slate-700/80 object-cover"
							/>
							<div class="min-w-0">
								<p class="text-[11px] font-extrabold tracking-wider text-emerald-400 uppercase">
									Studio Album {track.albumSequenceNumber || 1} of {track.totalStudioAlbums || 1} &bull;
									{track.year}
								</p>
								<h3 class="truncate text-base font-extrabold text-white sm:text-lg">
									<a
										href={resolve('/[artist]/[album]', {
											artist: track.artistSlug,
											album: track.albumSlug
										})}
										class="hover:text-blue-300 hover:underline"
									>
										{track.album}
									</a>
								</h3>
							</div>
						</div>

						<button
							type="button"
							onclick={() => playPlaylist(idx)}
							class="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-emerald-500"
						>
							<span>&#9654; Play From {track.album}</span>
						</button>
					</div>
				{/if}
				<article
					class="relative rounded-2xl border transition-all {isPlayingThis
						? 'border-blue-500 bg-blue-950/25 shadow-lg shadow-blue-950/40'
						: 'border-slate-800 bg-slate-900/85 hover:border-slate-700'}"
				>
					<div class="flex items-start justify-between gap-3 p-4 sm:p-5">
						<div class="flex min-w-0 flex-1 items-start gap-3.5">
							<button
								type="button"
								onclick={() => playPlaylist(idx)}
								class="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-sm font-bold shadow-sm transition-all {isPlayingThis
									? 'border-blue-400 bg-blue-600 text-white'
									: 'border-slate-700 bg-slate-800 text-slate-200 hover:border-blue-500 hover:bg-blue-600 hover:text-white'}"
								aria-label="Play {track.title}"
							>
								{#if isPlayingThis}
									<span>&#10074;&#10074;</span>
								{:else}
									<svg class="h-4 w-4 translate-x-0.5 fill-current" viewBox="0 0 24 24">
										<path d="M8 5v14l11-7z" />
									</svg>
								{/if}
							</button>

							<div class="min-w-0 flex-1 space-y-1">
								<div class="flex flex-wrap items-center gap-1.5">
									{#if track.actLabel}
										<span
											class="rounded-full bg-blue-500/20 px-2.5 py-0.5 text-[11px] font-bold text-blue-300"
										>
											{musicI18n.c(track.actLabel)}
										</span>
									{/if}
									{#if track.featuredArtist}
										<span
											class="rounded-full border border-indigo-500/45 bg-indigo-950/70 px-2 py-0.5 text-[10px] font-bold text-indigo-200"
										>
											feat. {track.featuredArtist}
										</span>
									{/if}
									{#if hasChapterCinema}
										<button
											type="button"
											onclick={() =>
												playlist.isDynamicStudioDiscography
													? player.launchStoryCinemaQueue([track], 0, 0, true)
													: launchPlaylistStoryCinema(idx)}
											class="rounded-full border border-rose-500/50 bg-rose-950/75 px-2.5 py-0.5 text-[10px] font-bold text-rose-200 transition hover:bg-rose-600 hover:text-white"
										>
											Story Cinema
										</button>
									{/if}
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

								<h3 class="text-base font-extrabold text-white sm:text-lg">
									<button
										type="button"
										onclick={() => playPlaylist(idx)}
										class="text-left transition hover:text-blue-300"
									>
										{idx + 1}. {musicI18n.trackTitle(track)}
									</button>
									{#if track.chapterTitle}
										<span class="text-sm font-medium text-amber-300">
											— &ldquo;{musicI18n.c(track.chapterTitle)}&rdquo;
										</span>
									{/if}
								</h3>

								{#if track.storySummary}
									<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
										{musicI18n.c(track.storySummary)}
									</p>
								{/if}
							</div>
						</div>

						<!-- Right Side: Clean Duration + Single `•••` Action Menu -->
						<div class="flex shrink-0 items-center gap-1.5">
							<span class="font-mono text-xs text-slate-400">{track.duration}</span>

							<div class="relative" data-pl-menu-root>
								<button
									type="button"
									onclick={() =>
										(openPlaylistMenuKey = isRowMenuOpen ? null : rowMenuKey)}
									aria-expanded={isRowMenuOpen}
									aria-controls="pl-track-menu-{rowMenuKey}"
									aria-label="More options for {track.title}"
									class="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
								>
									<svg class="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
										<circle cx="5" cy="12" r="1.9" />
										<circle cx="12" cy="12" r="1.9" />
										<circle cx="19" cy="12" r="1.9" />
									</svg>
								</button>

								<div
									id="pl-track-menu-{rowMenuKey}"
									class="{isRowMenuOpen
										? 'block'
										: 'hidden'} absolute top-full right-0 z-30 mt-1 w-64 rounded-2xl border border-slate-700 bg-slate-900 p-1.5 text-xs font-semibold text-slate-100 shadow-2xl"
								>
									<button
										type="button"
										onclick={() => {
											openPlaylistMenuKey = null;
											playPlaylist(idx);
										}}
										class="flex min-h-9 w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-slate-800"
									>
										<span>Play From Here</span>
										<span>&#9654;</span>
									</button>

									{#if hasChapterCinema}
										<button
											type="button"
											onclick={() => {
												openPlaylistMenuKey = null;
												if (playlist.isDynamicStudioDiscography) {
													player.launchStoryCinemaQueue([track], 0, 0, true);
												} else {
													launchPlaylistStoryCinema(idx);
												}
											}}
											class="flex min-h-9 w-full items-center justify-between rounded-xl px-3 py-2 text-left text-rose-200 hover:bg-slate-800"
										>
											<span>Watch Story Cinema</span>
										</button>
									{/if}

									<button
										type="button"
										onclick={() => {
											openPlaylistMenuKey = null;
											playlistManager.openAddModal({
												artistSlug: track.artistSlug,
												albumSlug: track.albumSlug,
												trackId: track.id,
												title: track.title,
												artist: track.artist,
												album: track.album,
												artwork: track.artwork
											});
										}}
										class="flex min-h-9 w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-slate-800"
									>
										<span>Add to Playlist…</span>
									</button>

									<button
										type="button"
										onclick={() => {
											openPlaylistMenuKey = null;
											toggleExpandTrack(track.id);
										}}
										class="flex min-h-9 w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-slate-800"
									>
										<span>{isExpanded ? 'Hide Lyrics & Story' : 'Show Lyrics & Story'}</span>
									</button>

									<a
										href={resolve('/[artist]/[album]/[track]', {
											artist: track.artistSlug,
											album: track.albumSlug,
											track: track.slug
										})}
										onclick={() => (openPlaylistMenuKey = null)}
										class="flex min-h-9 w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-slate-800"
									>
										<span>Song Details &amp; Credits</span>
										<span>&rarr;</span>
									</a>

									{#if Array.isArray(track.stageShows) && track.stageShows.length > 1 && track.activeStageShowId}
										<a
											href={resolve('/[artist]/[album]/[track]/[show]', {
												artist: track.artistSlug,
												album: track.albumSlug,
												track: track.slug,
												show: track.activeStageShowId
											})}
											onclick={() => (openPlaylistMenuKey = null)}
											class="flex min-h-9 w-full items-center justify-between rounded-xl px-3 py-2 text-left text-indigo-200 hover:bg-slate-800"
										>
											<span>Standalone Edition Link</span>
											<span>&rarr;</span>
										</a>
									{/if}

									{#if track.chapterUrl}
										<!-- eslint-disable svelte/no-navigation-without-resolve -->
										<a
											href={track.chapterUrl}
											target="_blank"
											rel="noopener noreferrer"
											onclick={() => (openPlaylistMenuKey = null)}
											class="flex min-h-9 w-full items-center justify-between rounded-xl px-3 py-2 text-left text-amber-200 hover:bg-slate-800"
										>
											<span>Read Scene in Book Reader</span>
											<span>&nearr;</span>
										</a>
										<!-- eslint-enable svelte/no-navigation-without-resolve -->
									{/if}

									{#if track.audioUrl}
										<!-- eslint-disable svelte/no-navigation-without-resolve -->
										<a
											href={track.audioUrl}
											download="{track.fileName || track.id}.mp3"
											target="_blank"
											rel="noopener noreferrer"
											onclick={() => (openPlaylistMenuKey = null)}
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

					{#if isExpanded}
						<div class="grid gap-6 border-t border-slate-800 bg-slate-950/70 p-5 lg:grid-cols-2">
							{#if track.loreNote}
								<div class="space-y-2">
									<h4 class="text-xs font-bold tracking-wider text-amber-400 uppercase">
										Archival Liner Note
									</h4>
									<!-- eslint-disable svelte/no-at-html-tags -->
									<div class="er-lore-prose text-xs sm:text-sm">
										{@html musicI18n.trackLoreHtml(track)}
									</div>
									<!-- eslint-enable svelte/no-at-html-tags -->
								</div>
							{/if}
							{#if track.lyrics}
								<div class="space-y-2">
									<h4 class="text-xs font-bold tracking-wider text-blue-400 uppercase">
										Official Lyrics
									</h4>
									<!-- eslint-disable svelte/no-at-html-tags -->
									<div
										class="er-lyrics-prose max-h-80 overflow-y-auto font-sans text-xs sm:text-sm"
									>
										{@html musicI18n.trackLyricsHtml(track)}
									</div>
									<!-- eslint-enable svelte/no-at-html-tags -->
								</div>
							{/if}
						</div>
					{/if}
				</article>
			{/each}
		</div>
	</section>

	<!-- ===================================================================== -->
	<!-- CROSS-UNIVERSE ECHOES (JESSICA'S TRAIN RIDE & FREDDIE / PAIGE)        -->
	<!-- ===================================================================== -->
	{#if playlist.crossUniverseLinks && playlist.crossUniverseLinks.length > 0}
		<section class="space-y-4" aria-labelledby="cross-universe-heading">
			<div class="border-b border-slate-800 pb-3">
				<span class="text-xs font-bold tracking-widest text-amber-400 uppercase">
					Interconnected RaggieSoft Universe
				</span>
				<h2 id="cross-universe-heading" class="mt-0.5 text-2xl font-extrabold text-white">
					Where Characters Encounter This Story
				</h2>
			</div>

			<div class="grid gap-6 md:grid-cols-2">
				{#each playlist.crossUniverseLinks as echo (echo.url)}
					<div
						class="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-lg"
					>
						<div class="space-y-2.5">
							<span
								class="inline-block rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-0.5 text-xs font-bold text-blue-300"
							>
								{musicI18n.c(echo.label)}
							</span>
							<h3 class="text-lg font-extrabold text-white">{musicI18n.c(echo.title)}</h3>
							<p class="text-sm leading-relaxed text-slate-300">{musicI18n.c(echo.description)}</p>
						</div>
						<div class="mt-4 pt-2">
							<a
								href={echo.url}
								target="_blank"
								rel="noopener noreferrer"
								class="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300 hover:text-amber-200 hover:underline"
							>
								<span>Explore Connected Story</span>
								<span>↗</span>
							</a>
						</div>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Bottom Inline Social Share & Direct Story Cinema Movie Link Card -->
	<div id="share-playlist-section" class="pt-2">
		<ShareSection
			title={playlist.title}
			subtitle={playlist.subtitle || playlist.curator}
			description={playlist.description}
			url={canonicalPlaylistUrl}
			stageUrl={directPlaylistMovieUrl}
			socialPreview={playlist.socialPreview || playlist.artwork}
			stageSocialPreview={playlist.socialPreview || playlist.artwork}
			hasStoryCinema={playlistStoryCinemaChapterCount > 0}
			sceneCount={playlistStoryCinemaTotalPages}
			defaultUseStage={playlistStoryCinemaChapterCount > 0}
			sharePrompt={playlistStoryCinemaChapterCount > 0
				? `Share this ${playlistStoryCinemaChapterCount}-chapter Story Playlist page, or send a Direct Story Cinema™ Feature link that opens straight into the continuous full-screen screening!`
				: 'Share this curated story playlist with friends and fellow listeners.'}
		/>
	</div>
</div>
