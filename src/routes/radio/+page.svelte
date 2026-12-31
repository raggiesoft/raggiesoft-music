<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/radio/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/radio
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * Located at `src/routes/radio/+page.svelte` (prerendered into `build/radio.html`),
	 * this component powers **Engine Room Radio**—a continuous, commercial-free
	 * broadcast station spanning every unique recording in the Engine Room Records catalog.
	 *
	 * HOW OUR "BLOCK-LEVEL" RADIO SHUFFLE LOGIC WORKS (VS. NORMAL RANDOM SHUFFLE):
	 * In a normal music app, hitting "Shuffle" scrambles individual songs completely
	 * at random. That ruins Rock Operas (where Act II Track 7 makes no narrative sense
	 * without Act I Track 1!) and causes duplicate songs when a compilation album
	 * reuses a studio master.
	 *
	 * Instead, `buildRadioBroadcast(allAlbums)` (imported from `#lib/data/musicData.js`)
	 * builds our station queue using four smart steps:
	 *   1. ISRC Deduplication: Every sound recording has a unique 12-character ISRC
	 *      fingerprint (e.g., `QTAHP2600001`). If the same master recording appears
	 *      on both a studio album and a Greatest Hits compilation, it is included
	 *      ONLY ONCE per broadcast cycle.
	 *   2. Multi-Album Rock Opera Series Locking (`rockOperaSetId`): Multi-album
	 *      sagas (like `Guiding Stars -> Static & Silence Book 1 -> Book 2`) are
	 *      glued together into a single indivisible "Series Block" in story order.
	 *   3. Single-Album Rock Opera Locking (`isRockOpera === true`): Concept rock
	 *      operas are glued together into a single indivisible "Opera Block".
	 *   4. Fisher-Yates Block Shuffle: Standalone songs (each a 1-song block) and
	 *      the glued Rock Opera blocks are shuffled at the BLOCK level, then flattened
	 *      into `broadcast.tracks`!
	 *
	 * Finally, when `startRadioBroadcast()` loads `broadcast.tracks` into `player`:
	 *   - It sets `player.isShuffle = false` (so the player walks straight down our
	 *     pre-shuffled block schedule without breaking operas apart!).
	 *   - It sets `player.repeatMode = 'all'` (so the 24/7 station loops seamlessly).
	 *
	 * WHAT THE USER SEES & INTERACTS WITH ON THIS SCREEN:
	 * 1. Broadcast Console Hero with "Tune In", "Reshuffle Broadcast Blocks", and
	 *    an Estimated Full-Catalog Block Time counter (Days / Hours / Minutes).
	 * 2. Gentle, Non-Interrupting DSP & Vault Companion Card (links open in a new
	 *    browser tab so live radio audio never pauses).
	 * 3. Protected Rock Opera & Series Block cards with one-click "Jump to Start of Saga".
	 * 4. Searchable Active Broadcast Queue Manifest showing every scheduled track.
	 * ============================================================================
	 */
	import { resolve } from '$app/paths';
	import { player } from '#lib/player.svelte.js';
	import { allAlbums, buildRadioBroadcast, hasAnyDsp } from '#lib/data/musicData.js';
	import { buildBreadcrumbJsonLdScript } from '#lib/seo.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import { getGlobalBannerCopy } from '#lib/i18nGlobalBanners.js';
	import StoreButton from '#lib/components/StoreButton.svelte';
	import ShareModal from '#lib/components/ShareModal.svelte';
	import ShareSection from '#lib/components/ShareSection.svelte';

	// Generate the initial block-shuffled broadcast schedule (`{ tracks, operaBlocks, stats }`).
	// Automatically respects `player.offlineOnlyMode` (Downloaded-Only Commute Mode) when enabled!
	function buildActiveRadioPool() {
		if (!player.offlineOnlyMode) return allAlbums;
		const savedAlbums = allAlbums.filter((alb) =>
			(alb.tracks || []).some((t) =>
				player.isTrackAvailableOffline({
					...t,
					artistSlug: alb.artistSlug,
					albumSlug: alb.slug
				})
			)
		);
		return savedAlbums.length > 0 ? savedAlbums : allAlbums;
	}

	let broadcast = $state(buildRadioBroadcast(allAlbums));
	let shareModalData = $state(/** @type {any} */ (null));
	let searchFilter = $state('');
	let bannerCopy = $derived(getGlobalBannerCopy(musicI18n.locale));

	// Determine whether the persistent global `<Player />` is currently loaded with
	// our radio broadcast queue (comparing queue length and first track ID).
	let isRadioActive = $derived(
		player.queue.length > 0 &&
			broadcast.tracks.length > 0 &&
			player.queue.length === broadcast.tracks.length &&
			player.queue[0]?.id === broadcast.tracks[0]?.id
	);

	// The track to highlight in the Broadcast Companion & DSP Nudge card:
	// Uses `player.currentTrack` if any song is loaded in the player, otherwise
	// previews the opening song of the generated radio schedule (`broadcast.tracks[0]`).
	let activeCompanionTrack = $derived(
		player.currentTrack?.id ? player.currentTrack : broadcast.tracks[0] || null
	);

	// Look up the matching radio queue entry so we can display Rock Opera Series
	// progress badges (e.g., `Rock Opera Series (4 of 38)`).
	let activeRadioQueueEntry = $derived(
		activeCompanionTrack
			? broadcast.tracks.find((t) => t.id === activeCompanionTrack.id) || activeCompanionTrack
			: null
	);

	// Filterable view of the broadcast queue for quick navigation:
	// CRITICAL DETAIL: Notice we call `.map((track, index) => ({ track, index }))`
	// BEFORE `.filter(...)`! Preserving each track's ORIGINAL `index` in `broadcast.tracks`
	// ensures that clicking a filtered search result tunes the radio to its exact
	// position in the full broadcast schedule (not index `0` of the filtered subset!).
	let filteredQueue = $derived.by(() => {
		const q = searchFilter.trim().toLowerCase();
		return broadcast.tracks
			.map((track, index) => ({ track, index }))
			.filter(({ track }) => {
				if (!q) return true;
				return (
					track.title.toLowerCase().includes(q) ||
					musicI18n.trackTitle(track).toLowerCase().includes(q) ||
					track.artist.toLowerCase().includes(q) ||
					track.album.toLowerCase().includes(q) ||
					(track.radioBlockTitle && track.radioBlockTitle.toLowerCase().includes(q)) ||
					(track.isrc && track.isrc.toLowerCase().includes(q))
				);
			});
	});

	/**
	 * Starts or resumes the Engine Room Radio broadcast at a given queue index.
	 * Forces sequential block playback (`isShuffle = false`, `repeatMode = 'all'`)
	 * so Rock Operas and Rock Opera Series play in unbroken narrative order.
	 *
	 * @param {number} [startIndex=0]
	 */
	function startRadioBroadcast(startIndex = 0) {
		if (broadcast.tracks.length === 0) return;
		player.isShuffle = false;
		player.repeatMode = 'all';
		player.loadQueue(broadcast.tracks, startIndex, true, {
			queueKind: 'radio',
			sourceSlug: '',
			collectionTitle: 'Engine Room Radio'
		});
	}

	/**
	 * Toggles play/pause if the radio broadcast is already loaded in `<Player />`,
	 * or boots up the broadcast from Track #1 (`index 0`) on first click.
	 */
	function toggleRadioPlay() {
		if (isRadioActive && player.currentTrack?.audioUrl) {
			player.togglePlay();
		} else {
			startRadioBroadcast(0);
		}
	}

	/**
	 * Generates a fresh Rock-Opera-preserving Fisher-Yates block shuffle and
	 * immediately restarts playback on the new schedule if the station was active.
	 */
	function reshuffleBroadcast() {
		broadcast = buildRadioBroadcast(buildActiveRadioPool());
		if (player.isPlaying || isRadioActive) {
			startRadioBroadcast(0);
		}
	}

	function toggleRadioCommuteMode() {
		player.toggleOfflineOnlyMode();
		broadcast = buildRadioBroadcast(buildActiveRadioPool());
		if (player.isPlaying && isRadioActive) {
			startRadioBroadcast(0);
		}
	}

	/**
	 * Finds the first track belonging to a named Rock Opera or Rock Opera Series
	 * block (`radioBlockTitle`) and tunes the live broadcast straight to its overture.
	 *
	 * @param {string} blockTitle
	 */
	function jumpToOperaBlock(blockTitle) {
		const targetIndex = broadcast.tracks.findIndex((t) => t.radioBlockTitle === blockTitle);
		if (targetIndex !== -1) {
			startRadioBroadcast(targetIndex);
		}
	}

	/**
	 * Converts raw seconds into a compact human-readable `Xh Ym` or `Ym` label
	 * using integer division (`Math.floor(secs / 3600)`) and modulo remainder (`secs % 3600`).
	 * @param {number} secs
	 * @returns {string}
	 */
	function formatBlockDuration(secs) {
		const hrs = Math.floor(secs / 3600);
		const mins = Math.max(1, Math.round((secs % 3600) / 60));
		return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
	}

	const radioDescription =
		'Stream Engine Room Radio on Engine Room Records: a commercial-free broadcast preserving full Rock Operas and story series in chronological order.';

	const radioBreadcrumbJsonLd = buildBreadcrumbJsonLdScript([
		{ name: 'Home', url: 'https://music.raggiesoft.com/' },
		{ name: 'Engine Room Radio', url: 'https://music.raggiesoft.com/radio' }
	]);
</script>

<!-- Radio Station SEO, dedicated `og-radio.jpg` OpenGraph/Twitter card, and Breadcrumb JSON-LD -->
<svelte:head>
	<title>Engine Room Radio | Engine Room Records</title>
	<meta name="description" content={radioDescription} />
	<link rel="canonical" href="https://music.raggiesoft.com/radio" />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="RaggieSoft Engine Room — Engine Room Records" />
	<meta property="og:title" content="Engine Room Radio | Engine Room Records" />
	<meta property="og:description" content={radioDescription} />
	<meta property="og:url" content="https://music.raggiesoft.com/radio" />
	<meta property="og:image" content="https://music.raggiesoft.com/og-radio.jpg?v=20261231b" />
	<meta property="og:image:secure_url" content="https://music.raggiesoft.com/og-radio.jpg?v=20261231b" />
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta
		property="og:image:alt"
		content="Engine Room Radio — Engine Room Records Broadcast Booth"
	/>
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content="Engine Room Radio | Engine Room Records" />
	<meta name="twitter:description" content={radioDescription} />
	<meta name="twitter:image" content="https://music.raggiesoft.com/og-radio.jpg?v=20261231b" />
	<meta
		name="twitter:image:alt"
		content="Engine Room Radio — Engine Room Records Broadcast Booth"
	/>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html radioBreadcrumbJsonLd}
</svelte:head>

<div class="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 lg:px-8">
	<!-- =================================================================== -->
	<!-- 1. BROADCAST CONSOLE HERO & ESTIMATED BLOCK TIME                    -->
	<!-- =================================================================== -->
	<section
		class="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-950 to-blue-950/40 p-6 shadow-2xl sm:p-10"
		aria-labelledby="radio-hero-heading"
	>
		<div class="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
			<!-- Left Column: Station Identity & Controls -->
			<div class="space-y-5 lg:col-span-7">
				<div class="flex flex-wrap items-center gap-2.5">
					<span
						class="inline-flex items-center gap-2 rounded-full border border-red-500/50 bg-red-950/70 px-3 py-1 text-xs font-extrabold tracking-widest text-red-300 uppercase shadow-sm"
					>
						<span
							class="h-2 w-2 rounded-full {isRadioActive && player.isPlaying
								? 'animate-ping bg-red-400'
								: 'bg-red-500'}"
						></span>
						<span
							>{isRadioActive && player.isPlaying ? 'On Air • Broadcasting' : 'Station Ready'}</span
						>
					</span>

					<span
						class="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-950/60 px-3 py-1 text-xs font-bold text-amber-300"
					>
						<span>🎭</span>
						<span>Rock Opera &amp; Series Lock Enabled</span>
					</span>

					<span
						class="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1 font-mono text-xs font-semibold text-slate-300"
					>
						<span>{broadcast.stats.totalTracks} Unique Songs</span>
					</span>
				</div>

				<div>
					<h1
						id="radio-hero-heading"
						class="text-3xl font-extrabold tracking-tight text-white sm:text-5xl"
					>
						Engine Room Radio
					</h1>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					<p class="mt-3 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
						{@html bannerCopy.radioHeroHtml(player.preferredQualityTier === 'high')}
					</p>
				</div>

				<!-- Primary Broadcast Action Buttons -->
				<div class="flex flex-wrap items-center gap-3 pt-2">
					<button
						type="button"
						onclick={toggleRadioPlay}
						class="inline-flex items-center gap-2.5 rounded-2xl bg-blue-600 px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-blue-600/30 transition-all hover:bg-blue-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-400 sm:text-base"
					>
						{#if isRadioActive && player.isPlaying}
							<svg class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
								<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
							</svg>
							<span>Pause Broadcast</span>
						{:else if isRadioActive}
							<svg class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
								<path d="M8 5v14l11-7z" />
							</svg>
							<span>Resume Broadcast</span>
						{:else}
							<svg class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
								<path d="M8 5v14l11-7z" />
							</svg>
							<span>Tune In &amp; Start Broadcast</span>
						{/if}
					</button>

					<button
						type="button"
						onclick={reshuffleBroadcast}
						class="inline-flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-800/90 px-5 py-3.5 text-sm font-bold text-slate-200 transition-all hover:border-blue-500/60 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
						title="Generate a new block-level shuffle while keeping Rock Operas and Series intact"
					>
						<svg
							class="h-4 w-4 text-blue-400"
							fill="none"
							viewBox="0 0 24 24"
							stroke="currentColor"
						>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
							/>
						</svg>
						<span>Reshuffle Broadcast Blocks</span>
					</button>

					<button
						type="button"
						onclick={() =>
							(shareModalData = {
								title: 'Engine Room Radio',
								subtitle: 'Engine Room Records',
								description:
									'Tune into Engine Room Radio on Engine Room Records! Full catalog broadcast with unbroken Rock Operas and Rock Opera Series.',
								url: 'https://music.raggiesoft.com/radio',
								socialPreview: 'https://music.raggiesoft.com/og-radio.jpg?v=20261231b'
							})}
						class="inline-flex items-center gap-2 rounded-2xl border border-slate-700/80 bg-slate-900/80 px-4 py-3.5 text-sm font-semibold text-slate-300 transition-colors hover:border-slate-600 hover:text-white"
					>
						<span>🔗</span>
						<span>Share Station</span>
					</button>

					<button
						type="button"
						role="switch"
						aria-checked={player.offlineOnlyMode}
						onclick={toggleRadioCommuteMode}
						class="inline-flex items-center gap-2 rounded-2xl border px-4 py-3.5 text-sm font-bold transition-colors {player.offlineOnlyMode
							? 'border-emerald-400 bg-emerald-600 text-white shadow-md'
							: 'border-slate-700/80 bg-slate-900/80 text-slate-300 hover:border-slate-600 hover:text-white'}"
					>
						<i class="ph-bold ph-download-simple" aria-hidden="true"></i>
						<span>{player.offlineOnlyMode ? 'Commute Mode: Offline Only' : 'Downloaded-Only Mode'}</span>
					</button>
				</div>
			</div>

			<!-- Right Column: Estimated Block Time & Reality Check Panel -->
			<div class="lg:col-span-5">
				<div
					class="rounded-2xl border border-slate-800 bg-slate-950/90 p-6 text-center shadow-inner"
				>
					<span
						class="block font-mono text-xs font-extrabold tracking-widest text-slate-400 uppercase"
					>
						Estimated Full-Catalog Block Time
					</span>

					<div class="my-5 flex items-center justify-center gap-6 sm:gap-8">
						{#if broadcast.stats.days > 0}
							<div>
								<span class="block font-mono text-4xl font-extrabold text-amber-400 sm:text-5xl">
									{broadcast.stats.days}
								</span>
								<span class="mt-1 block text-xs font-bold tracking-wider text-slate-400 uppercase">
									{broadcast.stats.days === 1 ? 'Day' : 'Days'}
								</span>
							</div>
						{/if}

						<div>
							<span class="block font-mono text-4xl font-extrabold text-blue-400 sm:text-5xl">
								{broadcast.stats.hours}
							</span>
							<span class="mt-1 block text-xs font-bold tracking-wider text-slate-400 uppercase">
								{broadcast.stats.hours === 1 ? 'Hour' : 'Hours'}
							</span>
						</div>

						<div>
							<span class="block font-mono text-4xl font-extrabold text-emerald-400 sm:text-5xl">
								{broadcast.stats.minutes}
							</span>
							<span class="mt-1 block text-xs font-bold tracking-wider text-slate-400 uppercase">
								{broadcast.stats.minutes === 1 ? 'Minute' : 'Minutes'}
							</span>
						</div>
					</div>

					<div class="border-t border-slate-800/80 pt-4 text-left">
						<p class="text-xs leading-relaxed text-slate-300">
							<span class="mr-1 text-amber-400">✈️</span>
							<strong class="text-white">{musicI18n.t('Reality Check:')}</strong>
							<span class="italic">{musicI18n.t(broadcast.stats.realityCheck)}</span>
						</p>
						<p class="mt-2 text-[11px] text-slate-400">
							{musicI18n.t(
								'Curated across all studio albums, rock operas, live arena concerts & soundtracks'
							)}
						</p>
					</div>
				</div>
			</div>
		</div>
	</section>

	<!-- =================================================================== -->
	<!-- 2. GENTLE NON-INTERRUPTING DSP & ARCHIVE COMPANION CARD             -->
	<!-- =================================================================== -->
	{#if activeCompanionTrack}
		<section
			class="rounded-3xl border border-blue-500/30 bg-slate-900/90 p-6 shadow-xl"
			aria-labelledby="dsp-companion-heading"
		>
			<div class="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
				<!-- Currently Playing / Queued Track Summary -->
				<div class="flex flex-col gap-4 sm:flex-row sm:items-center lg:col-span-6">
					<div class="relative shrink-0">
						{#if activeCompanionTrack.artwork}
							<img
								src={activeCompanionTrack.artwork}
								alt="Cover art for {activeCompanionTrack.album}"
								width="112"
								height="112"
								decoding="async"
								class="h-24 w-24 rounded-2xl border border-slate-700 object-cover shadow-lg sm:h-28 sm:w-28"
							/>
						{/if}
						{#if player.isPlaying && player.currentTrack?.id === activeCompanionTrack.id}
							<span
								class="absolute -top-2 -right-2 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-white uppercase shadow"
							>
								Live
							</span>
						{/if}
					</div>

					<div class="min-w-0 space-y-1.5">
						<div class="flex flex-wrap items-center gap-2">
							<span
								class="rounded-md border border-blue-500/40 bg-blue-950/70 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-300 uppercase"
							>
								{player.currentTrack?.id === activeCompanionTrack.id
									? 'Now Playing on Radio'
									: 'Queued First on Radio'}
							</span>

							{#if activeRadioQueueEntry?.radioBlockType === 'series'}
								<span
									class="rounded-md border border-amber-500/40 bg-amber-950/70 px-2 py-0.5 text-[10px] font-bold text-amber-300"
								>
									🎭 Rock Opera Series ({activeRadioQueueEntry.radioBlockTrackIndex} of {activeRadioQueueEntry.radioBlockTrackCount})
								</span>
							{:else if activeRadioQueueEntry?.radioBlockType === 'opera'}
								<span
									class="rounded-md border border-purple-500/40 bg-purple-950/70 px-2 py-0.5 text-[10px] font-bold text-purple-300"
								>
									🎭 Full Rock Opera ({activeRadioQueueEntry.radioBlockTrackIndex} of {activeRadioQueueEntry.radioBlockTrackCount})
								</span>
							{/if}
						</div>

						<h2 id="dsp-companion-heading" class="truncate text-xl font-extrabold text-white">
							{#if activeCompanionTrack.artistSlug && activeCompanionTrack.albumSlug && activeCompanionTrack.slug}
								<a
									href={resolve('/[artist]/[album]/[track]', {
										artist: activeCompanionTrack.artistSlug,
										album: activeCompanionTrack.albumSlug,
										track: activeCompanionTrack.slug
									})}
									class="transition-colors hover:text-blue-400 hover:underline"
								>
									{musicI18n.trackTitle(activeCompanionTrack)}
								</a>
							{:else}
								{musicI18n.trackTitle(activeCompanionTrack)}
							{/if}
						</h2>

						<div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-300">
							{#if activeCompanionTrack.artistSlug}
								<a
									href={resolve('/[artist]', { artist: activeCompanionTrack.artistSlug })}
									class="font-bold text-blue-400 hover:underline"
								>
									{activeCompanionTrack.artist}
								</a>
							{:else}
								<span class="font-bold text-blue-400">{activeCompanionTrack.artist}</span>
							{/if}
							<span class="text-slate-600">•</span>
							{#if activeCompanionTrack.artistSlug && activeCompanionTrack.albumSlug}
								<a
									href={resolve('/[artist]/[album]', {
										artist: activeCompanionTrack.artistSlug,
										album: activeCompanionTrack.albumSlug
									})}
									class="text-slate-300 hover:text-white hover:underline"
								>
									{activeCompanionTrack.album}
								</a>
							{:else}
								<span>{activeCompanionTrack.album}</span>
							{/if}
						</div>

						{#if activeRadioQueueEntry?.radioBlockTitle}
							<p class="text-xs font-medium text-amber-300/90">
								Narrative Sequence: {activeRadioQueueEntry.radioBlockTitle}
							</p>
						{/if}
					</div>
				</div>

				<!-- Companion Lyrics, Lore & Optional External App Links -->
				<div
					class="rounded-2xl border border-slate-800 bg-slate-950/85 p-5 shadow-inner lg:col-span-6"
				>
					<div class="mb-2 flex items-center justify-between gap-2">
						<span class="text-xs font-extrabold tracking-wider text-emerald-400 uppercase">
							🎧 Now-Playing Album &amp; Story Companion
						</span>
					</div>

					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					<p class="mb-4 text-xs leading-relaxed text-slate-300">
						{@html bannerCopy.radioOperaCompanionHtml}
					</p>

					<div class="flex flex-wrap items-center gap-3">
						<button
							type="button"
							onclick={() => {
								player.drawerTab = 'lyrics-lore';
								player.isExpanded = true;
							}}
							class="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/20 transition-colors hover:bg-blue-500"
						>
							<span>📖</span>
							<span>Read Lyrics &amp; Lore</span>
						</button>

						{#if hasAnyDsp(activeCompanionTrack)}
							<StoreButton
								type="album"
								size="small"
								compactLabel={true}
								spotifyId={activeCompanionTrack.spotifyId}
								appleId={activeCompanionTrack.appleId}
								amazonId={activeCompanionTrack.amazonId}
								youtubeId={activeCompanionTrack.youtubeId}
								dspExempt={activeCompanionTrack.dspExempt}
								storeStandardUrl={activeCompanionTrack.storeStandardUrl}
								storeAudiophileUrl={activeCompanionTrack.storeAudiophileUrl}
							/>
						{/if}
					</div>
					{#if !hasAnyDsp(activeCompanionTrack) && activeCompanionTrack.dspNotice}
						<div class="flex flex-wrap items-center justify-between gap-3">
							<p class="text-xs text-amber-300/90 italic">
								{musicI18n.c(activeCompanionTrack.dspNotice)}
							</p>
							<button
								type="button"
								onclick={() => {
									player.drawerTab = 'lyrics-lore';
									player.isExpanded = true;
								}}
								class="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:border-blue-500 hover:text-white"
							>
								<span>📖</span>
								<span>Read Lyrics &amp; Lore</span>
							</button>
						</div>
					{:else}
						<div class="flex flex-wrap items-center gap-3">
							{#if activeCompanionTrack.artistSlug && activeCompanionTrack.albumSlug}
								<a
									href={resolve('/[artist]/[album]', {
										artist: activeCompanionTrack.artistSlug,
										album: activeCompanionTrack.albumSlug
									})}
									class="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-950/60 px-3.5 py-1.5 text-xs font-bold text-blue-300 transition-colors hover:bg-blue-900/60 hover:text-white"
								>
									<span>💿</span>
									<span>Explore Full Album Page</span>
								</a>
							{/if}
							<button
								type="button"
								onclick={() => {
									player.drawerTab = 'lyrics-lore';
									player.isExpanded = true;
								}}
								class="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:border-blue-500 hover:text-white"
							>
								<span>📖</span>
								<span>Read Lyrics &amp; Lore</span>
							</button>
						</div>
					{/if}
				</div>
			</div>
		</section>
	{/if}

	<!-- =================================================================== -->
	<!-- 3. PROTECTED ROCK OPERA SERIES & NARRATIVE BLOCKS                   -->
	<!-- =================================================================== -->
	{#if broadcast.operaBlocks.length > 0}
		<section class="space-y-4" aria-labelledby="opera-blocks-heading">
			<div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
				<div>
					<h2 id="opera-blocks-heading" class="text-xl font-extrabold tracking-tight text-white">
						Protected Rock Opera &amp; Multi-Album Series Blocks
					</h2>
					<p class="text-sm text-slate-400">
						{musicI18n.t(
							'Whenever the radio shuffler lands on one of these narrative works, it locks in the entire rock opera from Track 1 to the finale so the story is never broken apart.'
						)}
					</p>
				</div>
			</div>

			<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
				{#each broadcast.operaBlocks as block (block.id)}
					<div
						class="flex flex-col justify-between rounded-2xl border border-amber-500/30 bg-slate-900/80 p-5 shadow-lg transition-all hover:border-amber-500/60"
					>
						<div class="space-y-2">
							<div class="flex flex-wrap items-center justify-between gap-2">
								<span
									class="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-950/70 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300 uppercase"
								>
									<span>🎭</span>
									<span
										>{block.type === 'series'
											? 'Multi-Album Rock Opera Series'
											: 'Full Rock Opera'}</span
									>
								</span>

								<span class="font-mono text-xs font-semibold text-slate-400">
									{block.trackCount} Tracks • {formatBlockDuration(block.durationSeconds)}
								</span>
							</div>

							<h3 class="text-lg font-extrabold text-white">{musicI18n.c(block.title)}</h3>
							<p class="text-xs font-semibold text-blue-400">{block.artist}</p>

							<div class="pt-1">
								<span class="block text-[10px] font-bold tracking-wider text-slate-500 uppercase">
									Unbroken Playback Order:
								</span>
								<ol class="mt-1.5 space-y-1 text-xs text-slate-300">
									{#each block.albums as albumName, idx (albumName)}
										<li class="flex items-center gap-2">
											<span
												class="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-800 font-mono text-[10px] font-bold text-amber-400"
											>
												{idx + 1}
											</span>
											<span>{albumName}</span>
										</li>
									{/each}
								</ol>
							</div>
						</div>

						<div class="mt-5 border-t border-slate-800/80 pt-3">
							<button
								type="button"
								onclick={() => jumpToOperaBlock(block.title)}
								class="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/50 px-4 py-2 text-xs font-extrabold text-amber-200 transition-colors hover:border-amber-400 hover:bg-amber-900/60 hover:text-white"
							>
								<span>▶</span>
								<span>Jump to Start of Saga in Broadcast</span>
							</button>
						</div>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- =================================================================== -->
	<!-- 4. FULL BROADCAST QUEUE MANIFEST                                    -->
	<!-- =================================================================== -->
	<section class="space-y-4" aria-labelledby="broadcast-queue-heading">
		<div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
			<div>
				<h2 id="broadcast-queue-heading" class="text-xl font-extrabold tracking-tight text-white">
					Active Broadcast Queue ({filteredQueue.length} of {broadcast.tracks.length} Tracks)
				</h2>
				<p class="text-sm text-slate-400">
					{musicI18n.t(
						'Click any track below to tune the broadcast directly to that moment in the shuffled schedule'
					)}
				</p>
			</div>

			<div class="w-full sm:w-72">
				<input
					type="search"
					bind:value={searchFilter}
					placeholder="Filter broadcast queue..."
					aria-label="Filter broadcast queue by song, artist, album, or ISRC"
					class="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/40 focus:outline-none"
				/>
			</div>
		</div>

		<div class="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 shadow-xl">
			<div class="max-h-[640px] divide-y divide-slate-800/70 overflow-y-auto">
				<!--
					Destructures `{ track, index }` from `filteredQueue` so clicking ANY row
					calls `startRadioBroadcast(index)` with that track's true position in the
					unbroken broadcast schedule!
				-->
				{#each filteredQueue as { track, index } (track.id + '-' + index)}
					{@const isCurrent =
						player.currentTrack?.id === track.id &&
						(!isRadioActive || player.currentIndex === index)}
					<div
						class="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-800/60 {isCurrent
							? 'bg-blue-950/40'
							: ''}"
					>
						<button
							type="button"
							onclick={() => startRadioBroadcast(index)}
							class="flex min-w-0 flex-1 items-center gap-3.5 text-left focus:outline-none"
						>
							<span
								class="w-8 shrink-0 text-center font-mono text-xs {isCurrent
									? 'font-extrabold text-blue-400'
									: 'text-slate-500'}"
							>
								{#if isCurrent && player.isPlaying}
									▶
								{:else}
									{index + 1}
								{/if}
							</span>

							{#if track.artwork}
								<img
									src={track.artwork}
									alt=""
									aria-hidden="true"
									width="40"
									height="40"
									loading="lazy"
									decoding="async"
									class="h-10 w-10 shrink-0 rounded-lg border border-slate-700/80 object-cover"
								/>
							{/if}

							<div class="min-w-0 flex-1">
								<div class="flex flex-wrap items-center gap-2">
									{#if track.artistSlug && track.albumSlug && track.slug}
										<a
											href={resolve('/[artist]/[album]/[track]', {
												artist: track.artistSlug,
												album: track.albumSlug,
												track: track.slug
											})}
											class="truncate text-sm font-bold transition-colors hover:text-blue-400 hover:underline {isCurrent
												? 'text-blue-300'
												: 'text-white'}"
										>
											{musicI18n.trackTitle(track)}
										</a>
									{:else}
										<span
											class="truncate text-sm font-bold {isCurrent
												? 'text-blue-300'
												: 'text-white'}"
										>
											{musicI18n.trackTitle(track)}
										</span>
									{/if}

									{#if track.radioBlockType === 'series'}
										<span
											class="rounded border border-amber-500/40 bg-amber-950/70 px-1.5 py-0.5 text-[10px] font-bold text-amber-300"
											title={track.radioBlockTitle}
										>
											🎭 Series {track.radioBlockTrackIndex}/{track.radioBlockTrackCount}
										</span>
									{:else if track.radioBlockType === 'opera'}
										<span
											class="rounded border border-purple-500/40 bg-purple-950/70 px-1.5 py-0.5 text-[10px] font-bold text-purple-300"
											title={track.radioBlockTitle}
										>
											🎭 Opera {track.radioBlockTrackIndex}/{track.radioBlockTrackCount}
										</span>
									{/if}
								</div>

								<div class="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-400">
									<span class="font-medium text-slate-300">{track.artist}</span>
									<span>•</span>
									<span class="truncate">{track.album}</span>
									{#if track.isrc}
										<span class="hidden font-mono text-[10px] text-slate-500 sm:inline">
											({track.isrc})
										</span>
									{/if}
								</div>
							</div>
						</button>

						<div class="flex shrink-0 items-center gap-3">
							{#if track.isrc}
								<!-- eslint-disable svelte/no-navigation-without-resolve -->
								<a
									href="https://engineroom.raggiesoft.com/isrc?code={encodeURIComponent(
										track.isrc
									)}"
									target="_blank"
									rel="noopener noreferrer"
									class="hidden rounded border border-slate-700/80 bg-slate-800/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 transition-colors hover:border-amber-500/50 hover:text-amber-300 md:inline-block"
									title="Inspect ISRC {track.isrc} in the Official Engine Room Records ISRC Registry"
								>
									{track.isrc}
								</a>
								<!-- eslint-enable svelte/no-navigation-without-resolve -->
							{/if}
							<span class="font-mono text-xs text-slate-400">{track.duration}</span>
						</div>
					</div>
				{/each}
			</div>
		</div>
	</section>

	<!-- =================================================================== -->
	<!-- 5. SHARE RAGGIESOFT ENGINE ROOM RADIO                                   -->
	<!-- =================================================================== -->
	<ShareSection
		title={musicI18n.t('Engine Room Radio')}
		subtitle="Engine Room Records"
		description={musicI18n.t(
			'Curated across all studio albums, rock operas, live arena concerts & soundtracks'
		)}
		url="https://music.raggiesoft.com/radio"
		socialPreview="https://music.raggiesoft.com/og-radio.jpg?v=20261231b"
	/>
</div>

<ShareModal
	isOpen={!!shareModalData}
	onClose={() => (shareModalData = null)}
	title={shareModalData?.title || ''}
	subtitle={shareModalData?.subtitle || ''}
	description={shareModalData?.description || ''}
	url={shareModalData?.url || ''}
	socialPreview={shareModalData?.socialPreview || ''}
/>
