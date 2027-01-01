<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * src/lib/components/SearchFilterModal.svelte — Catalog Search & Filter Drawer
	 * ============================================================================
	 * Plain-English Overview (100-Level JavaScript & Svelte 5 Guide):
	 *   What does this modal do, and how does it work in TWO different places?
	 *     1. On `/discography` (`isStandaloneGlobal = false`): The parent page passes
	 *        its filter variables in via Svelte 5's `$bindable()` rune (`bind:searchQuery`,
	 *        `bind:activeTypeFilter`, etc.), so clicking any filter pill inside this
	 *        modal filters the `/discography` album grid in real time!
	 *     2. In the Global Header (`+layout.svelte`, where `isStandaloneGlobal = true`):
	 *        Listeners can open Search from ANY page (Home, Radio, Playlists, Artist).
	 *        Typing shows up to 6 instant album matches (`quickMatches`), or pressing
	 *        `Enter` / "View Matching Releases →" builds a clean query string with
	 *        `SvelteURLSearchParams` and navigates via `goto('/discography?q=...')`!
	 *
	 *   What is `$bindable(...)` in Svelte 5?
	 *     Normally, component props flow one-way (parent -> child). Declaring
	 *     `searchQuery = $bindable('')` inside `$props()` opts that prop into safe
	 *     two-way binding (`parent <-> child`) whenever the parent writes
	 *     `<SearchFilterModal bind:searchQuery ... />`.
	 *
	 * Architectural Rationale:
	 * Previously, the 3-tier sorting and filtering matrix (Release Types, Statuses,
	 * Artists, Rock Operas, and Search Bar) remained permanently expanded on-screen,
	 * pushing page content down and competing with the primary `<h1>` heading.
	 *
	 * By encapsulating this system inside a toggleable Search & Filter Menu:
	 * 1. Artist and Album pages keep the Artist Name or Album Name as the uncontested
	 *    top `<h1>` heading.
	 * 2. Listeners can open the menu from the global header or the discography toolbar
	 *    at any time to search tracks/lyrics/ISRCs, jump directly to an Artist's
	 *    dedicated SEO URL (`/artist/[slug]`), or apply multi-faceted filters on
	 *    `/discography`.
	 * ============================================================================
	 */
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import { player } from '#lib/player.svelte.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import {
		allAlbums,
		allArtists,
		catalogStats,
		formatAlbumQueue,
		formatReleaseDate
	} from '#lib/data/musicData.js';

	// Receive modal visibility props + two-way `$bindable` filter states from parent
	let {
		isOpen = false,
		onClose = () => {},
		searchQuery = $bindable(''),
		activeTypeFilter = $bindable('all'),
		activeStatusFilter = $bindable('all'),
		activeFilter = $bindable('all'),
		isStandaloneGlobal = false
	} = $props();

	// Compute counts for release production types (`studio`, `live`, `compilation`, `box-set`, `soundtrack`)
	let typeCounts = $derived.by(() => {
		/** @type {Record<string, number>} */
		const counts = {
			all: allAlbums.length,
			studio: 0,
			live: 0,
			compilation: 0,
			'box-set': 0,
			soundtrack: 0
		};
		for (const alb of allAlbums) {
			const t = alb.albumType || 'studio';
			if (counts[t] !== undefined) counts[t]++;
		}
		return counts;
	});

	// Direct song matches (`quickSongMatches`) prioritized by title match + synced lyrics availability,
	// letting listeners launch Full-Screen Sing-Along or open the Song Page in a single click!
	let quickSongMatches = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return [];
		/** @type {Array<{ album: any, track: any, score: number }>} */
		const hits = [];
		for (const album of allAlbums) {
			for (const t of album.tracks || []) {
				const locTitle = musicI18n.trackTitle(t).toLowerCase();
				const locLyrics = musicI18n.trackLyricsText(t).toLowerCase();
				const locLore = musicI18n.trackLoreText(t).toLowerCase();
				const titleHit = t.title.toLowerCase().includes(q) || locTitle.includes(q);
				const lyricHit =
					Boolean(t.lyrics && t.lyrics.toLowerCase().includes(q)) ||
					Boolean(locLyrics && locLyrics.includes(q));
				const loreHit =
					Boolean(t.loreNote && t.loreNote.toLowerCase().includes(q)) ||
					Boolean(locLore && locLore.includes(q));
				const isrcHit = Boolean(t.isrc && t.isrc.toLowerCase().includes(q));
				if (titleHit || lyricHit || loreHit || isrcHit) {
					let score = 0;
					if (titleHit) score += 10;
					if (isrcHit) score += 8;
					if (t.vttUrl) score += 3;
					if (t.isPlayable) score += 2;
					if (lyricHit) score += 1;
					hits.push({ album, track: t, score });
				}
			}
		}
		return hits.sort((a, b) => b.score - a.score).slice(0, 6);
	});

	/**
	 * Queues `album` at `track`, begins playback, opens Full-Screen Sing-Along Stage,
	 * and dismisses the search modal in a single user gesture.
	 *
	 * @param {any} album
	 * @param {any} track
	 */
	function playSongSingAlong(album, track) {
		if (!track?.isPlayable) return;
		const queue = formatAlbumQueue(album);
		const idx = queue.findIndex(
			(item) => item.id === track.id || (item.isrc && item.isrc === track.isrc)
		);
		if (idx !== -1) {
			player.loadQueue(queue, idx, true);
			player.toggleStage(true);
			onClose();
		}
	}

	// Live full-text search preview across album titles, artists, dates, song titles, lore notes, lyrics, and ISRCs!
	// `.slice(0, 6)` caps the instant preview at 6 cards so the modal stays compact on mobile screens.
	let quickMatches = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return [];
		return allAlbums
			.filter((album) => {
				const formattedDate = formatReleaseDate(album.temporalCoverage, album.year).toLowerCase();
				const locDate = musicI18n.formatDate(album.temporalCoverage, album.year).toLowerCase();
				const matchAlbum =
					album.title.toLowerCase().includes(q) ||
					album.artist.toLowerCase().includes(q) ||
					album.genre.toLowerCase().includes(q) ||
					musicI18n.albumGenre(album.genre).toLowerCase().includes(q) ||
					album.year.includes(q) ||
					(album.temporalCoverage && album.temporalCoverage.includes(q)) ||
					formattedDate.includes(q) ||
					locDate.includes(q);
				const matchTrack = album.tracks.some(
					(t) =>
						t.title.toLowerCase().includes(q) ||
						musicI18n.trackTitle(t).toLowerCase().includes(q) ||
						(t.loreNote && t.loreNote.toLowerCase().includes(q)) ||
						musicI18n.trackLoreText(t).toLowerCase().includes(q) ||
						(t.lyrics && t.lyrics.toLowerCase().includes(q)) ||
						musicI18n.trackLyricsText(t).toLowerCase().includes(q) ||
						(t.isrc && t.isrc.toLowerCase().includes(q))
				);
				return matchAlbum || matchTrack;
			})
			.slice(0, 6);
	});

	/**
	 * Applies filters and navigates to `/discography` with URL query parameters
	 * (`?q=...&type=...&status=...&filter=...`) when triggered from outside the discography page.
	 */
	function applyAndNavigate() {
		if (isStandaloneGlobal) {
			const params = new SvelteURLSearchParams();
			if (searchQuery.trim()) params.set('q', searchQuery.trim());
			if (activeTypeFilter !== 'all') params.set('type', activeTypeFilter);
			if (activeStatusFilter !== 'all') params.set('status', activeStatusFilter);
			if (activeFilter !== 'all') params.set('filter', activeFilter);
			const qs = params.toString();
			const base = resolve('/discography');
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			goto(qs ? `${base}?${qs}` : base);
		}
		onClose();
	}

	/**
	 * Resets all active search & filter criteria back to `'all'` / empty string.
	 */
	function resetAllFilters() {
		searchQuery = '';
		activeTypeFilter = 'all';
		activeStatusFilter = 'all';
		activeFilter = 'all';
	}

	/**
	 * Closes modal on Escape key press (`WCAG 2.1 AA` keyboard dismissal).
	 * @param {KeyboardEvent} e
	 */
	function handleKeydown(e) {
		if (isOpen && e.key === 'Escape') {
			onClose();
		}
	}
</script>

<!-- Window-level Escape key listener -->
<svelte:window onkeydown={handleKeydown} />

{#if isOpen}
	<div
		class="er-safe-modal-overlay fixed inset-0 z-[1120] flex items-start justify-center overflow-y-auto bg-black/75 p-4 pt-12 backdrop-blur-sm sm:pt-20"
		role="dialog"
		aria-modal="true"
		aria-label="Search and Filter Catalog"
	>
		<!-- Backdrop click area (`tabindex="-1"` keeps keyboard focus inside the modal controls) -->
		<button
			type="button"
			onclick={() => onClose()}
			class="fixed inset-0 h-full w-full cursor-default"
			aria-label="Close search and filter menu"
			tabindex="-1"
		></button>

		<!-- Modal Panel -->
		<div
			class="relative z-10 w-full max-w-3xl overflow-hidden rounded-3xl border border-slate-700/80 bg-slate-900 p-6 shadow-2xl sm:p-8"
		>
			<!-- Modal Header -->
			<div class="mb-6 flex items-center justify-between border-b border-slate-800 pb-4">
				<div>
					<span class="text-xs font-bold tracking-widest text-blue-400 uppercase">
						Catalog Explorer
					</span>
					<h2 class="mt-0.5 text-2xl font-extrabold tracking-tight text-white">
						Search &amp; Filter Menu
					</h2>
				</div>
				<button
					type="button"
					onclick={() => onClose()}
					class="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
					aria-label="Close search menu"
				>
					<svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M6 18L18 6M6 6l12 12"
						/>
					</svg>
				</button>
			</div>

			<div class="space-y-6">
				<!-- 1. Keyword Search Bar (`bind:value={searchQuery}` updates `quickMatches` on every keystroke) -->
				<div>
					<label
						for="catalog-search-input"
						class="mb-2 block text-xs font-bold tracking-wider text-slate-300 uppercase"
					>
						Search Songs, Albums, Lyrics, Lore &amp; ISRCs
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
							id="catalog-search-input"
							type="text"
							bind:value={searchQuery}
							onkeydown={(/** @type {KeyboardEvent} */ e) =>
								e.key === 'Enter' && applyAndNavigate()}
							placeholder="Type an album title, song lyric, character name, or ISRC..."
							class="w-full rounded-xl border border-slate-700 bg-slate-950 py-3 pr-16 pl-10 text-sm text-white placeholder-slate-400 shadow-inner transition-colors focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
						/>
						{#if searchQuery}
							<button
								type="button"
								onclick={() => (searchQuery = '')}
								class="absolute inset-y-0 right-0 flex items-center pr-3.5 text-xs font-semibold text-slate-400 hover:text-white"
							>
								Clear
							</button>
						{/if}
					</div>

					<!-- Instant Direct Song & Sing-Along Matches (1-click Sing Along or Song Page!) -->
					{#if quickSongMatches.length > 0}
						<div class="mt-3 rounded-xl border border-emerald-900/50 bg-slate-950/85 p-3">
							<div class="mb-2 text-[11px] font-bold tracking-wider text-emerald-400 uppercase">
								Direct Song &amp; Sing-Along Matches ({quickSongMatches.length})
							</div>
							<div class="grid grid-cols-1 gap-2">
								{#each quickSongMatches as item (item.album.id + '::' + item.track.id)}
									<div
										class="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-slate-800/90 bg-slate-900/90 p-2"
									>
										<div class="flex min-w-0 flex-1 items-center gap-3">
											<img
												src={item.album.artwork}
												alt=""
												aria-hidden="true"
												width="38"
												height="38"
												loading="lazy"
												decoding="async"
												class="h-9 w-9 shrink-0 rounded-md object-cover"
											/>
											<div class="min-w-0">
												<div class="flex flex-wrap items-center gap-1.5">
													<a
														href={resolve('/[artist]/[album]/[track]', {
															artist: item.album.artistSlug,
															album: item.album.slug,
															track: item.track.slug
														})}
														onclick={() => onClose()}
														class="truncate text-xs font-bold text-white hover:text-blue-300 hover:underline"
													>
														{musicI18n.trackTitle(item.track)}{item.track.version
															? ` (${musicI18n.trackVersion(item.track.version, item.track)})`
															: ''}
													</a>
													{#if item.track.featuredArtist}
														<span
															class="rounded border border-indigo-500/45 bg-indigo-950/65 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-indigo-200"
														>
															feat. {item.track.featuredArtist}
														</span>
													{/if}
												</div>
												<div class="truncate text-[11px] text-slate-400">
													{item.album.artist} &bull; {item.album.title}
													{#if item.track.vttUrl}
														<span class="ml-1 font-semibold text-emerald-400">
															&bull; Synced Lyrics
														</span>
													{/if}
												</div>
											</div>
										</div>
										<div class="flex shrink-0 items-center gap-1.5">
											{#if item.track.isPlayable}
												<button
													type="button"
													onclick={() => playSongSingAlong(item.album, item.track)}
													class="rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-emerald-500"
												>
													Sing Along
												</button>
											{/if}
											<a
												href={resolve('/[artist]/[album]/[track]', {
													artist: item.album.artistSlug,
													album: item.album.slug,
													track: item.track.slug
												})}
												onclick={() => onClose()}
												class="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-blue-400 hover:text-white"
											>
												Song Page &rarr;
											</a>
										</div>
									</div>
								{/each}
							</div>
						</div>
					{/if}

					<!-- Instant Quick Matches Preview (up to 6 direct album links matching `searchQuery`) -->
					{#if quickMatches.length > 0}
						<div class="mt-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3">
							<div class="mb-2 text-[11px] font-bold tracking-wider text-blue-400 uppercase">
								Direct Album Matches ({quickMatches.length})
							</div>
							<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
								{#each quickMatches as match (match.id)}
									<a
										href={resolve('/[artist]/[album]', {
											artist: match.artistSlug,
											album: match.slug
										})}
										onclick={() => onClose()}
										class="flex items-center gap-3 rounded-lg border border-slate-800/80 bg-slate-900/90 p-2 transition-colors hover:border-blue-500/50 hover:bg-slate-800"
									>
										<img
											src={match.artwork}
											alt="{match.title} cover artwork"
											width="40"
											height="40"
											loading="lazy"
											decoding="async"
											class="h-10 w-10 shrink-0 rounded-md object-cover"
										/>
										<div class="min-w-0 flex-1">
											<div class="truncate text-xs font-bold text-white">{match.title}</div>
											<div class="truncate text-[11px] text-slate-400">
												{match.artist} &bull; {musicI18n.formatDate(
													match.temporalCoverage,
													match.year
												)}
											</div>
										</div>
									</a>
								{/each}
							</div>
						</div>
					{/if}
				</div>

				<!-- 2. Direct Artist Pages (SEO `<a href>` links straight to `/[artist]`) -->
				<div>
					<div class="mb-2 flex items-center justify-between">
						<span class="text-xs font-bold tracking-wider text-slate-300 uppercase">
							Browse by Artist (Dedicated Pages)
						</span>
						<span class="text-[11px] text-slate-400">Opens full artist discography</span>
					</div>
					<div class="flex flex-wrap gap-2">
						{#each allArtists as artist (artist.slug)}
							<a
								href={resolve('/[artist]', { artist: artist.slug })}
								onclick={() => onClose()}
								class="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/70 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-all hover:border-blue-500/60 hover:bg-slate-800 hover:text-white"
							>
								{#if artist.logo}
									<!-- Decorative icon next to visible artist name text uses `alt=""` + `aria-hidden="true"` so screen readers don't announce the artist name twice -->
									<img
										src={artist.logo}
										alt=""
										aria-hidden="true"
										width="16"
										height="16"
										loading="lazy"
										decoding="async"
										class="h-4 w-4 rounded-full object-cover"
									/>
								{/if}
								<span>{artist.name}</span>
								<span class="font-mono text-[10px] text-slate-400">({artist.albumCount})</span>
							</a>
						{/each}
					</div>
				</div>

				<!-- 3. Filter Discography by Category / Artist -->
				<div>
					<span class="mb-2 block text-xs font-bold tracking-wider text-slate-300 uppercase">
						Discography View Filter
					</span>
					<div class="flex flex-wrap gap-2">
						<button
							type="button"
							onclick={() => (activeFilter = 'all')}
							class="rounded-lg px-3 py-1.5 text-xs font-semibold transition-all {activeFilter ===
							'all'
								? 'bg-blue-600 text-white shadow-sm'
								: 'border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800 hover:text-white'}"
						>
							All Releases ({allAlbums.length})
						</button>
						<button
							type="button"
							onclick={() => (activeFilter = 'rock-opera')}
							class="rounded-lg px-3 py-1.5 text-xs font-semibold transition-all {activeFilter ===
							'rock-opera'
								? 'bg-indigo-600 text-white shadow-sm'
								: 'border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800 hover:text-white'}"
						>
							Rock Operas ⚡
						</button>
						{#each allArtists as artist (artist.slug)}
							<button
								type="button"
								onclick={() => (activeFilter = artist.slug)}
								class="rounded-lg px-3 py-1.5 text-xs font-semibold transition-all {activeFilter ===
								artist.slug
									? 'bg-blue-600 text-white shadow-sm'
									: 'border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800 hover:text-white'}"
							>
								{artist.name}
							</button>
						{/each}
					</div>
				</div>

				<!-- 4. Release Type & Production Status Filters -->
				<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<!-- Production Type -->
					<div>
						<span class="mb-2 block text-xs font-bold tracking-wider text-slate-300 uppercase">
							Release Format
						</span>
						<div class="flex flex-wrap gap-1.5">
							<button
								type="button"
								onclick={() => (activeTypeFilter = 'all')}
								class="rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all {activeTypeFilter ===
								'all'
									? 'bg-blue-600 text-white'
									: 'border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800'}"
							>
								All ({typeCounts.all})
							</button>
							<button
								type="button"
								onclick={() => (activeTypeFilter = 'studio')}
								class="rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all {activeTypeFilter ===
								'studio'
									? 'bg-blue-600 text-white'
									: 'border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800'}"
							>
								Studio ({typeCounts.studio})
							</button>
							<button
								type="button"
								onclick={() => (activeTypeFilter = 'live')}
								class="rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all {activeTypeFilter ===
								'live'
									? 'bg-rose-600 text-white'
									: 'border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800'}"
							>
								Live ({typeCounts.live})
							</button>
							<button
								type="button"
								onclick={() => (activeTypeFilter = 'compilation')}
								class="rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all {activeTypeFilter ===
								'compilation'
									? 'bg-purple-600 text-white'
									: 'border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800'}"
							>
								Compilations ({typeCounts.compilation})
							</button>
							{#if typeCounts['box-set'] > 0}
								<button
									type="button"
									onclick={() => (activeTypeFilter = 'box-set')}
									class="rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all {activeTypeFilter ===
									'box-set'
										? 'bg-amber-600 text-white'
										: 'border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800'}"
								>
									Box Sets ({typeCounts['box-set']})
								</button>
							{/if}
							{#if typeCounts.soundtrack > 0}
								<button
									type="button"
									onclick={() => (activeTypeFilter = 'soundtrack')}
									class="rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all {activeTypeFilter ===
									'soundtrack'
										? 'bg-teal-600 text-white'
										: 'border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800'}"
								>
									Soundtracks ({typeCounts.soundtrack})
								</button>
							{/if}
						</div>
					</div>

					<!-- Release Availability Status -->
					<div>
						<span class="mb-2 block text-xs font-bold tracking-wider text-slate-300 uppercase">
							Streaming Availability
						</span>
						<div class="flex flex-wrap gap-1.5">
							<button
								type="button"
								onclick={() => (activeStatusFilter = 'all')}
								class="rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all {activeStatusFilter ===
								'all'
									? 'bg-blue-600 text-white'
									: 'border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800'}"
							>
								All Statuses
							</button>
							<button
								type="button"
								onclick={() => (activeStatusFilter = 'released')}
								class="rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all {activeStatusFilter ===
								'released'
									? 'bg-emerald-600 text-white'
									: 'border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800'}"
							>
								Complete Albums ({catalogStats.playableTracks} Songs)
							</button>
							<button
								type="button"
								onclick={() => (activeStatusFilter = 'in-progress')}
								class="rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all {activeStatusFilter ===
								'in-progress'
									? 'bg-sky-600 text-white'
									: 'border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800'}"
							>
								Singles, EPs &amp; Previews
							</button>
							<button
								type="button"
								onclick={() => (activeStatusFilter = 'coming-soon')}
								class="rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all {activeStatusFilter ===
								'coming-soon'
									? 'bg-amber-600 text-white'
									: 'border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800'}"
							>
								Upcoming Lore Previews
							</button>
						</div>
					</div>
				</div>
			</div>

			<!-- Modal Footer Actions -->
			<div class="mt-8 flex items-center justify-between border-t border-slate-800 pt-4">
				<button
					type="button"
					onclick={resetAllFilters}
					class="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
				>
					Reset All Filters
				</button>

				<button
					type="button"
					onclick={applyAndNavigate}
					class="rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-bold text-white shadow-lg shadow-blue-600/30 transition-all hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 sm:text-sm"
				>
					{isStandaloneGlobal ? 'View Matching Releases →' : 'Apply & Show Results'}
				</button>
			</div>
		</div>
	</div>
{/if}
