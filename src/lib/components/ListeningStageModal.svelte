<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * src/lib/components/ListeningStageModal.svelte — Full-Screen Story Cinema &
	 * Sing-Along Listening Stage
	 * ============================================================================
	 * Plain-English Overview (100-Level Svelte 5, Canvas & Multimedia Guide):
	 *   What is the Listening Stage?
	 *     When you press "Sing Along" or "Stage" anywhere in The Listening Room,
	 *     this component opens a widescreen theater experience uniting music,
	 *     story artwork (and future video clips!), live audio metering, and lyrics:
	 *       1. Story Cinema 16:9 Multimedia Slideshow (`stageMedia`):
	 *          Whenever a song includes timestamped `stageMedia` cues (`kind: 'image'`
	 *          today, or `kind: 'video'` `<video muted playsinline>` tomorrow!), the
	 *          left stage automatically morphs into a widescreen 16:9 Story Cinema
	 *          frame synchronized to `player.currentTime`—showing each scene's date,
	 *          location kicker, dramatic caption, manual scene stepper, and a 1-click
	 *          "Read This Scene in Book Reader" link (with a quick toggle to switch
	 *          between `Story Cinema` and classic `Album Cover` view anytime).
	 *       2. Live 24-Band Song Spectrum Meter (`<canvas>`):
	 *          Reads real logarithmic musical frequency bands (`~55 Hz` bass through
	 *          `~15 kHz` air) from `player.sampleVisualizerBins(...)` at 60 fps.
	 *          Automatically rests as a calm static arch when paused or when the OS
	 *          `prefers-reduced-motion: reduce` accessibility setting is active.
	 *       3. Full Transport Controls (Including Shuffle, Repeat & Favorites) +
	 *          Auto-Centered Sing-Along Lyrics:
	 *          Click any lyric line to jump straight to that verse, or cycle Repeat
	 *          (`Off` -> `Repeat Queue` -> `Repeat 1 Song`) without leaving the Stage!
	 * ============================================================================
	 */

	import { resolve } from '$app/paths';
	import { player, SOUND_PRESETS } from '#lib/player.svelte.js';
	import { listenerVault, getCompanionNovelInfo } from '#lib/listenerVault.svelte.js';
	import { formatStardustMarkdown } from '#lib/data/musicData.js';

	// Active right-hand pane mode inside the stage (`'lyrics'` or `'story'`)
	let stagePane = $state(/** @type {'lyrics' | 'story'} */ ('lyrics'));
	// Left-hand visual mode (`'cinema'` when `stageMedia` exists, toggleable to `'cover'`)
	let visualMode = $state(/** @type {'cinema' | 'cover'} */ ('cinema'));
	// Optional manual scene override (`null` = auto-follow song playback timestamps!)
	let manualSlideOverrideIdx = $state(/** @type {number | null} */ (null));
	let lastTrackIdForSlides = '';

	let stageLyricsEl = $state(/** @type {HTMLElement | null} */ (null));
	let visualizerCanvas = $state(/** @type {HTMLCanvasElement | null} */ (null));
	let prefersReducedMotion = $state(false);
	let lastScrolledCueIdx = -1;

	// Reset manual slide override whenever the active song changes
	$effect(() => {
		const tid = player.currentTrack?.id || '';
		if (tid !== lastTrackIdForSlides) {
			lastTrackIdForSlides = tid;
			manualSlideOverrideIdx = null;
			visualMode = 'cinema';
		}
	});

	let stageMediaCues = $derived(
		Array.isArray(player.currentTrack?.stageMedia) ? player.currentTrack.stageMedia : []
	);

	// Eagerly warm and decode every Story Cinema plate as soon as a song loads or Stage opens
	$effect(() => {
		if (stageMediaCues.length > 0) {
			player.precacheStageMedia(stageMediaCues);
		}
	});

	let hasStoryCinema = $derived(stageMediaCues.length > 0);

	// Compute whichever Story Cinema cue matches `player.currentTime`
	let timeSyncedSlideIdx = $derived.by(() => {
		if (stageMediaCues.length === 0) return -1;
		const t = player.currentTime || 0;
		let active = 0;
		for (let i = 0; i < stageMediaCues.length; i++) {
			const cueStart = Number(stageMediaCues[i].start || 0);
			if (t >= cueStart) {
				active = i;
			}
		}
		return active;
	});

	let activeSlideIdx = $derived(
		manualSlideOverrideIdx !== null &&
			manualSlideOverrideIdx >= 0 &&
			manualSlideOverrideIdx < stageMediaCues.length
			? manualSlideOverrideIdx
			: timeSyncedSlideIdx
	);

	let activeSlide = $derived(
		activeSlideIdx >= 0 && activeSlideIdx < stageMediaCues.length
			? stageMediaCues[activeSlideIdx]
			: null
	);

	/**
	 * Steps manually forward/backward across the song's Story Cinema slides.
	 * @param {number} delta
	 */
	function stepCinemaSlide(delta) {
		if (stageMediaCues.length <= 1) return;
		const base = activeSlideIdx >= 0 ? activeSlideIdx : 0;
		manualSlideOverrideIdx = (base + delta + stageMediaCues.length) % stageMediaCues.length;
	}

	/**
	 * Seeks audio playback straight to a Story Cinema slide's timestamp and resumes auto-sync.
	 * @param {number} idx
	 */
	function jumpSongToSlide(idx) {
		if (idx < 0 || idx >= stageMediaCues.length) return;
		manualSlideOverrideIdx = null;
		const targetSec = Number(stageMediaCues[idx].start || 0);
		player.seek(targetSec);
		if (!player.isPlaying) {
			player.play();
		}
	}

	// Resolve companion Ocean View Archives novel for the active track
	let companionNovel = $derived(
		player.currentTrack?.id ? getCompanionNovelInfo(player.currentTrack) : null
	);

	let isFavorite = $derived(
		player.currentTrack?.id ? listenerVault.isTrackFavorite(player.currentTrack.id) : false
	);

	let isHqAlbum = $derived(
		player.currentTrack?.artistSlug && player.currentTrack?.albumSlug
			? listenerVault.isHighQualityInstalled(
					player.currentTrack.artistSlug,
					player.currentTrack.albumSlug
				)
			: false
	);

	/**
	 * Hands off a chapter scene link natively to Windows `BookReader.exe` via WebView2
	 * Named Pipes when running inside `ListeningRoom.exe`, or opens `books.raggiesoft.com`
	 * cleanly in a browser tab.
	 *
	 * @param {MouseEvent} event
	 * @param {string} [bookSlug]
	 */
	function handleSceneBookClick(event, bookSlug = '') {
		if (typeof window === 'undefined' || !bookSlug) return;
		const wv = /** @type {any} */ (window).chrome?.webview;
		if (wv && typeof wv.postMessage === 'function') {
			event.preventDefault();
			wv.postMessage({ type: 'OPEN_IN_BOOK_READER', bookSlug, partPath: '' });
		}
	}

	// EFFECT 1: Observe OS `prefers-reduced-motion` accessibility preference
	$effect(() => {
		if (typeof window === 'undefined' || !window.matchMedia) return;
		const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
		prefersReducedMotion = mq.matches;
		const onChange = (/** @type {MediaQueryListEvent} */ e) => {
			prefersReducedMotion = e.matches;
		};
		mq.addEventListener('change', onChange);
		return () => mq.removeEventListener('change', onChange);
	});

	// EFFECT 2: Smoothly center the active karaoke lyric line inside `stageLyricsEl`
	$effect(() => {
		if (!player.isStageOpen || stagePane !== 'lyrics' || !stageLyricsEl) {
			lastScrolledCueIdx = -1;
			return;
		}
		const idx = player.activeCueIndex;
		if (idx >= 0 && idx !== lastScrolledCueIdx) {
			lastScrolledCueIdx = idx;
			const row = stageLyricsEl.querySelector(`#stage-cue-${idx}`);
			if (row instanceof HTMLElement) {
				const targetTop =
					row.offsetTop - stageLyricsEl.clientHeight / 2 + row.clientHeight / 2;
				stageLyricsEl.scrollTo({
					top: Math.max(0, targetTop),
					behavior: prefersReducedMotion ? 'auto' : 'smooth'
				});
			}
		}
	});

	// EFFECT 3: Draw real 24-band song spectrum visualizer when Stage is open
	$effect(() => {
		if (!player.isStageOpen || !visualizerCanvas || typeof window === 'undefined') {
			return;
		}
		const canvas = visualizerCanvas;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		const barCount = 24;
		const bins = new Uint8Array(barCount);
		let rafId = 0;
		let phase = 0;

		const drawFrame = () => {
			const w = canvas.width;
			const h = canvas.height;
			ctx.clearRect(0, 0, w, h);

			const gap = 4;
			const barWidth = Math.max(3, (w - gap * (barCount - 1)) / barCount);
			const hasLiveBins = !prefersReducedMotion && player.sampleVisualizerBins(bins);
			phase += 0.045;

			for (let i = 0; i < barCount; i++) {
				let ratio = 0.16;
				if (prefersReducedMotion || !player.isPlaying) {
					// Calm static studio horizon arch when paused or Reduce Motion is enabled
					const centerDist = Math.abs(i - (barCount - 1) / 2) / (barCount / 2);
					ratio = 0.16 + (1 - centerDist) * 0.24;
				} else if (hasLiveBins) {
					ratio = Math.max(0.1, (bins[i] || 0) / 255);
				} else {
					// Fallback only for external third-party streams without CORS headers
					ratio =
						0.22 +
						0.32 * Math.sin(phase + i * 0.42) * Math.cos(phase * 0.65 - i * 0.19) +
						0.18;
				}

				const barHeight = Math.max(5, Math.min(h - 4, ratio * (h - 6)));
				const x = i * (barWidth + gap);
				const y = h - barHeight;

				const grad = ctx.createLinearGradient(0, y, 0, h);
				grad.addColorStop(0, 'rgba(96, 165, 250, 0.94)');
				grad.addColorStop(1, 'rgba(59, 130, 246, 0.28)');
				ctx.fillStyle = grad;
				ctx.beginPath();
				ctx.roundRect(x, y, barWidth, barHeight, 3);
				ctx.fill();
			}

			if (!prefersReducedMotion && player.isPlaying) {
				rafId = window.requestAnimationFrame(drawFrame);
			}
		};

		drawFrame();
		return () => {
			if (rafId) window.cancelAnimationFrame(rafId);
		};
	});

	/**
	 * Closes the Listening Stage on `Escape`, or steps Story Cinema scenes with `[` / `]`.
	 * @param {KeyboardEvent} e
	 */
	function handleStageKeydown(e) {
		if (!player.isStageOpen) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			player.toggleStage(false);
		}
	}
</script>

<svelte:window onkeydown={handleStageKeydown} />

{#if player.isStageOpen}
	<div
		class="fixed inset-0 z-50 flex flex-col overflow-hidden bg-slate-950/98 text-slate-100 backdrop-blur-xl"
		role="dialog"
		aria-modal="true"
		aria-labelledby="listening-stage-heading"
	>
		<!-- Top Stage Control Ribbon -->
		<div
			class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-900/75 px-4 py-3 sm:px-6"
		>
			<div class="flex items-center gap-2.5">
				<span
					class="inline-flex h-2.5 w-2.5 rounded-full {player.isPlaying
						? 'bg-emerald-400'
						: 'bg-slate-500'}"
					aria-hidden="true"
				></span>
				<span class="text-xs font-bold tracking-wider text-blue-300 uppercase">
					{hasStoryCinema && visualMode === 'cinema' ? 'Story Cinema Stage' : 'Listening Stage'}
				</span>
				{#if hasStoryCinema}
					<span
						class="hidden rounded-full border border-rose-500/40 bg-rose-950/60 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200 sm:inline-block"
					>
						{stageMediaCues.length} Synchronized Story Scenes
					</span>
				{/if}
				{#if isHqAlbum}
					<span
						class="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200"
					>
						High-Quality Studio Audio
					</span>
				{/if}
				{#if player.currentTrack.publisherBadge}
					<span
						class="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200"
					>
						{player.currentTrack.publisherBadge}
					</span>
				{/if}
			</div>

			<div class="flex flex-wrap items-center gap-2">
				{#if hasStoryCinema}
					<div class="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-0.5">
						<button
							type="button"
							onclick={() => (visualMode = 'cinema')}
							class="rounded-md px-2.5 py-1 text-xs font-semibold transition {visualMode ===
							'cinema'
								? 'bg-rose-600 text-white'
								: 'text-slate-300 hover:text-white'}"
						>
							Story Cinema
						</button>
						<button
							type="button"
							onclick={() => (visualMode = 'cover')}
							class="rounded-md px-2.5 py-1 text-xs font-semibold transition {visualMode === 'cover'
								? 'bg-blue-600 text-white'
								: 'text-slate-300 hover:text-white'}"
						>
							Album Cover
						</button>
					</div>
				{/if}

				<!-- Sound Preset Quick Selector -->
				<button
					type="button"
					onclick={() => player.cycleSoundPreset()}
					class="rounded-lg border border-slate-700 bg-slate-800/90 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-blue-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
					title="Switch Sound Preset ({SOUND_PRESETS.map((p) => p.label).join(', ')})"
				>
					Sound: {player.activeSoundPresetMeta.shortLabel}
				</button>

				<!-- Sleep Timer Pill -->
				<button
					type="button"
					onclick={() => player.cycleSleepTimer()}
					class="rounded-lg border border-slate-700 bg-slate-800/90 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-blue-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
					title="Set or change Sleep Timer"
				>
					{player.sleepTimerMinutes ? `Sleep: ${player.sleepTimerMinutes}m` : 'Sleep Timer'}
				</button>

				<!-- Right-Pane Switcher: Sing-Along Lyrics vs Song Story -->
				<div class="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-0.5">
					<button
						type="button"
						onclick={() => (stagePane = 'lyrics')}
						class="rounded-md px-3 py-1 text-xs font-semibold transition {stagePane === 'lyrics'
							? 'bg-blue-600 text-white'
							: 'text-slate-300 hover:text-white'}"
					>
						Sing-Along Lyrics
					</button>
					<button
						type="button"
						onclick={() => (stagePane = 'story')}
						class="rounded-md px-3 py-1 text-xs font-semibold transition {stagePane === 'story'
							? 'bg-blue-600 text-white'
							: 'text-slate-300 hover:text-white'}"
					>
						Story &amp; Booklet
					</button>
				</div>

				<button
					type="button"
					onclick={() => player.toggleStage(false)}
					class="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-100 transition hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
					aria-label="Exit Listening Stage"
				>
					Exit Stage
				</button>
			</div>
		</div>

		<!-- Main Split Theater Canvas -->
		<div
			class="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 overflow-y-auto px-4 py-5 lg:grid-cols-12 lg:overflow-hidden lg:px-8"
		>
			<!-- Left Column: 16:9 Story Cinema Slideshow (or 1:1 Album Sleeve), Visualizer & Transport -->
			<div
				class="flex flex-col items-center justify-center gap-3.5 {hasStoryCinema &&
				visualMode === 'cinema'
					? 'lg:col-span-6'
					: 'lg:col-span-5'}"
			>
				{#if hasStoryCinema && visualMode === 'cinema' && activeSlide}
					<!-- WIDESCREEN 16:9 STORY CINEMA STAGE (Images Today + Synced Video Tomorrow!) -->
					<div class="w-full space-y-2.5">
						<div
							class="relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-700/90 bg-slate-950 shadow-2xl"
						>
							{#each stageMediaCues as slide, sIdx (sIdx)}
								{@const isSlideVisible = sIdx === activeSlideIdx}
								{#if slide.kind === 'video'}
									{#if isSlideVisible}
										<video
											src={slide.src}
											poster={slide.poster || player.currentTrack.artwork || undefined}
											autoplay={player.isPlaying && !prefersReducedMotion}
											muted
											loop
											playsinline
											class="absolute inset-0 z-[2] h-full w-full object-cover"
										></video>
									{/if}
								{:else}
									<img
										src={slide.src}
										alt={isSlideVisible ? slide.alt : ''}
										aria-hidden={!isSlideVisible}
										width="1280"
										height="720"
										loading="eager"
										decoding="async"
										fetchpriority={sIdx === 0 || isSlideVisible ? 'high' : 'auto'}
										class="absolute inset-0 h-full w-full object-cover transition-opacity duration-300 motion-reduce:transition-none {isSlideVisible
											? 'z-[2] opacity-100'
											: 'pointer-events-none z-[1] opacity-0'} {isSlideVisible &&
										!prefersReducedMotion &&
										player.isPlaying
											? 'er-stage-kenburns'
											: ''}"
									/>
								{/if}
							{/each}

							<!-- Subtle bottom vignette + corner album badge & scene counter -->
							<div
								class="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent"
							></div>

							<div class="absolute top-3 left-3 flex items-center gap-2">
								<span
									class="rounded-full border border-white/15 bg-slate-950/80 px-2.5 py-1 font-mono text-[11px] font-bold text-white backdrop-blur-md"
								>
									Scene {activeSlideIdx + 1} of {stageMediaCues.length}
								</span>
								{#if manualSlideOverrideIdx !== null}
									<button
										type="button"
										onclick={() => (manualSlideOverrideIdx = null)}
										class="rounded-full border border-emerald-400/60 bg-emerald-950/90 px-2.5 py-1 text-[11px] font-bold text-emerald-200 backdrop-blur-md transition hover:bg-emerald-600 hover:text-white"
									>
										Resume Auto-Sync
									</button>
								{/if}
							</div>

							{#if stageMediaCues.length > 1}
								<div class="absolute right-3 bottom-3 flex items-center gap-1.5">
									<button
										type="button"
										onclick={() => stepCinemaSlide(-1)}
										class="rounded-lg border border-white/15 bg-slate-950/80 px-2.5 py-1 text-xs font-bold text-slate-200 backdrop-blur-md transition hover:bg-slate-800 hover:text-white"
										aria-label="Preview previous story scene"
										title="Preview previous story scene"
									>
										&larr;
									</button>
									<button
										type="button"
										onclick={() => stepCinemaSlide(1)}
										class="rounded-lg border border-white/15 bg-slate-950/80 px-2.5 py-1 text-xs font-bold text-slate-200 backdrop-blur-md transition hover:bg-slate-800 hover:text-white"
										aria-label="Preview next story scene"
										title="Preview next story scene"
									>
										&rarr;
									</button>
								</div>
							{/if}
						</div>

						<!-- Interactive Scene Timeline Dots (click any scene dot to jump the song to that story moment!) -->
						{#if stageMediaCues.length > 1}
							<div
								class="flex flex-wrap items-center justify-center gap-1.5"
								role="group"
								aria-label="Jump to story scene in song"
							>
								{#each stageMediaCues as cueItem, sIdx (sIdx)}
									<button
										type="button"
										onclick={() => jumpSongToSlide(sIdx)}
										class="rounded-full px-2 py-0.5 font-mono text-[10px] font-bold transition {sIdx ===
										activeSlideIdx
											? 'bg-rose-600 text-white shadow-sm'
											: 'border border-slate-800 bg-slate-900/90 text-slate-400 hover:border-slate-600 hover:text-white'}"
										title="Jump song to {player.formatTime(cueItem.start || 0)} — {cueItem.kicker ||
											cueItem.alt}"
									>
										{player.formatTime(cueItem.start || 0)}
									</button>
								{/each}
							</div>
						{/if}

						<!-- Story Beat Metadata Caption Card -->
						<div
							class="rounded-xl border border-slate-800/90 bg-slate-900/85 px-3.5 py-2.5 text-left shadow-md"
						>
							<div class="flex flex-wrap items-center justify-between gap-2">
								{#if activeSlide.kicker}
									<span class="text-[11px] font-extrabold tracking-wider text-rose-300 uppercase">
										{activeSlide.kicker}
									</span>
								{:else}
									<span class="text-[11px] font-extrabold tracking-wider text-blue-300 uppercase">
										Story Scene
									</span>
								{/if}
								{#if activeSlide.bookUrl}
									<!-- eslint-disable svelte/no-navigation-without-resolve -->
									<a
										href={activeSlide.bookUrl}
										target="_blank"
										rel="noopener noreferrer"
										onclick={(e) => handleSceneBookClick(e, activeSlide.bookSlug || '')}
										class="text-[11px] font-bold text-teal-300 underline decoration-teal-500/50 underline-offset-2 transition hover:text-white"
									>
										Read Scene in Book Reader &nearr;
									</a>
									<!-- eslint-enable svelte/no-navigation-without-resolve -->
								{/if}
							</div>
							{#if activeSlide.caption}
								<p class="mt-1 text-xs leading-relaxed text-slate-200 sm:text-[13px]">
									{activeSlide.caption}
								</p>
							{/if}
						</div>
					</div>
				{:else}
					<!-- Classic 1:1 Album Sleeve Artwork -->
					<div
						class="relative aspect-square w-56 overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900 shadow-2xl sm:w-72 lg:w-80"
					>
						{#if player.currentTrack.artwork}
							<img
								src={player.currentTrack.artwork}
								alt="{player.currentTrack.album || 'Album'} Cover Artwork"
								width="320"
								height="320"
								class="h-full w-full object-cover"
							/>
						{:else}
							<img
								src="/icons/icon-512.png?v=3"
								alt="The Listening Room Artwork"
								width="320"
								height="320"
								class="h-full w-full object-cover opacity-80"
							/>
						{/if}
					</div>
				{/if}

				<!-- Song Title + Band & Album Identity -->
				<div class="flex w-full max-w-lg items-center justify-center gap-3 text-center">
					{#if hasStoryCinema && visualMode === 'cinema' && player.currentTrack.artwork}
						<img
							src={player.currentTrack.artwork}
							alt=""
							aria-hidden="true"
							width="40"
							height="40"
							class="hidden h-10 w-10 shrink-0 rounded-lg border border-slate-700 object-cover sm:block"
						/>
					{/if}
					<div class="min-w-0">
						<h2
							id="listening-stage-heading"
							class="truncate text-lg font-extrabold tracking-tight text-white sm:text-xl"
						>
							{player.currentTrack.title || 'Choose a Song to Begin'}
						</h2>
						<p class="mt-0.5 truncate text-xs font-medium text-blue-300 sm:text-sm">
							{player.currentTrack.artist || 'Engine Room Records'}
							{#if player.currentTrack.album}
								<span class="text-slate-400"> • </span>
								{#if player.currentTrack.artistSlug && player.currentTrack.albumSlug}
									<a
										href={resolve('/[artist]/[album]', {
											artist: player.currentTrack.artistSlug,
											album: player.currentTrack.albumSlug
										})}
										onclick={() => player.toggleStage(false)}
										class="underline decoration-blue-400/50 underline-offset-2 hover:text-white"
									>
										{player.currentTrack.album}
									</a>
								{:else}
									<span>{player.currentTrack.album}</span>
								{/if}
							{/if}
						</p>
					</div>
				</div>

				<!-- Real 24-Band Song Audio Spectrum Visualizer Canvas -->
				<div class="w-full max-w-xs">
					<canvas
						bind:this={visualizerCanvas}
						width="280"
						height="38"
						class="mx-auto block h-9 w-full"
						aria-hidden="true"
					></canvas>
				</div>

				<!-- Scrubber & Full Transport Controls (Shuffle • Prev • Play/Pause • Next • Repeat • Favorite) -->
				<div class="w-full max-w-lg space-y-1.5">
					<input
						type="range"
						min="0"
						max={player.duration > 0 ? player.duration : 100}
						step="0.25"
						value={player.currentTime}
						oninput={(e) =>
							player.seek(parseFloat(/** @type {HTMLInputElement} */ (e.currentTarget).value))}
						aria-label="Song playback position"
						class="w-full accent-blue-500"
					/>
					<div class="flex justify-between font-mono text-xs font-medium text-slate-400">
						<span>{player.formattedCurrentTime}</span>
						<span>{player.formattedDuration}</span>
					</div>

					<div class="flex flex-wrap items-center justify-center gap-2 pt-0.5 sm:gap-2.5">
						<button
							type="button"
							onclick={() => player.toggleShuffle()}
							aria-pressed={player.isShuffle}
							title={player.isShuffle ? 'Shuffle is On (click to turn off)' : 'Turn Shuffle On'}
							class="rounded-full border px-3 py-1.5 text-xs font-semibold transition {player.isShuffle
								? 'border-blue-400 bg-blue-600/25 text-blue-200'
								: 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'}"
						>
							{player.isShuffle ? 'Shuffle: On' : 'Shuffle'}
						</button>

						<button
							type="button"
							onclick={() => player.prev()}
							disabled={!player.currentTrack.audioUrl}
							class="rounded-full border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-slate-700 disabled:opacity-40 sm:text-sm"
							aria-label="Previous Song"
						>
							&laquo; Prev
						</button>

						<button
							type="button"
							onclick={() => player.togglePlay()}
							disabled={!player.currentTrack.audioUrl}
							class="rounded-full bg-blue-600 px-6 py-2 text-sm font-extrabold text-white shadow-lg shadow-blue-600/30 transition hover:bg-blue-500 disabled:opacity-40"
						>
							{player.isPlaying ? 'Pause' : 'Play'}
						</button>

						<button
							type="button"
							onclick={() => player.next()}
							disabled={!player.currentTrack.audioUrl}
							class="rounded-full border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-slate-700 disabled:opacity-40 sm:text-sm"
							aria-label="Next Song"
						>
							Next &raquo;
						</button>

						<!-- 3-Way Repeat Cycle (`Off` -> `Repeat: Queue` -> `Repeat: 1 Song`) -->
						<button
							type="button"
							onclick={() => player.toggleRepeat()}
							aria-label="Toggle repeat mode (currently {player.repeatMode})"
							title={player.repeatMode === 'none'
								? 'Repeat is Off — click to Repeat Queue'
								: player.repeatMode === 'all'
									? 'Repeating Queue — click to Repeat 1 Song'
									: 'Repeating 1 Song — click to turn Repeat Off'}
							class="rounded-full border px-3 py-1.5 text-xs font-semibold transition {player.repeatMode !==
							'none'
								? 'border-blue-400 bg-blue-600/25 text-blue-200'
								: 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'}"
						>
							{player.repeatMode === 'none'
								? 'Repeat: Off'
								: player.repeatMode === 'all'
									? 'Repeat: Queue'
									: 'Repeat: 1 Song'}
						</button>

						{#if player.currentTrack.id}
							<button
								type="button"
								onclick={() => listenerVault.toggleFavoriteTrack(player.currentTrack.id)}
								aria-pressed={isFavorite}
								class="rounded-full border px-3 py-1.5 text-xs font-semibold transition {isFavorite
									? 'border-rose-400 bg-rose-600/25 text-rose-200'
									: 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'}"
								aria-label={isFavorite ? 'Remove from Favorites' : 'Save to Favorites'}
							>
								{isFavorite ? '♥ Saved' : '♡ Favorite'}
							</button>
						{/if}
					</div>
				</div>
			</div>

			<!-- Right Column: Centered Karaoke Lyrics OR Story & Companion Novel Card -->
			<div
				class="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/65 {hasStoryCinema &&
				visualMode === 'cinema'
					? 'lg:col-span-6'
					: 'lg:col-span-7'}"
			>
				{#if stagePane === 'lyrics'}
					<div
						bind:this={stageLyricsEl}
						class="flex-1 space-y-3 overflow-y-auto px-5 py-8 sm:px-8"
						aria-label="Synchronized Sing-Along Lyrics"
					>
						{#if player.cues.length > 0}
							{#each player.cues as cue, idx (idx)}
								{@const isCurrent = idx === player.activeCueIndex}
								<button
									type="button"
									id="stage-cue-{idx}"
									onclick={() => {
										player.seek(cue.start);
										if (!player.isPlaying) player.play();
									}}
									class="block w-full rounded-xl px-4 py-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {isCurrent
										? 'bg-blue-600/20 text-xl font-extrabold text-white shadow-sm sm:text-2xl'
										: 'text-base font-medium text-slate-400 hover:bg-slate-800/60 hover:text-slate-200 sm:text-lg'}"
								>
									{cue.text}
								</button>
							{/each}
						{:else if player.currentTrack.lyrics}
							<div class="prose prose-invert max-w-none whitespace-pre-line text-slate-200">
								{player.currentTrack.lyrics}
							</div>
						{:else}
							<p class="py-16 text-center text-sm text-slate-400">
								{player.currentTrack.id
									? 'Instrumental or lyrics sheet not available for this recording.'
									: 'Pick any album, playlist, or radio broadcast to light up the Listening Stage.'}
							</p>
						{/if}
					</div>
				{:else}
					<div class="flex-1 space-y-5 overflow-y-auto p-6">
						<h3 class="text-lg font-bold text-white">Behind the Song &amp; Story Connection</h3>

						{#if player.currentTrack.loreNote}
							<div class="prose prose-sm prose-invert max-w-none text-slate-200">
								<!-- eslint-disable-next-line svelte/no-at-html-tags -->
								{@html formatStardustMarkdown(player.currentTrack.loreNote)}
							</div>
						{:else}
							<p class="text-sm text-slate-300">
								From <em>{player.currentTrack.album || 'Engine Room Records'}</em> by
								<strong>{player.currentTrack.artist || 'Engine Room Records'}</strong>.
							</p>
						{/if}

						{#if companionNovel}
							<div class="rounded-xl border border-blue-500/35 bg-blue-950/35 p-4">
								<span class="text-[11px] font-bold tracking-wider text-blue-300 uppercase">
									Companion Novel • Ocean View Archives
								</span>
								<h4 class="mt-1 text-base font-bold text-white">
									{companionNovel.bookTitle}
								</h4>
								<p class="mt-1 text-xs text-slate-300">
									{companionNovel.tagline}
								</p>
								<div class="mt-3 flex flex-wrap gap-2">
									<a
										href={companionNovel.webUrl}
										target="_blank"
										rel="noopener"
										class="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-blue-500"
									>
										Read in RaggieSoft Book Reader &rarr;
									</a>
								</div>
							</div>
						{/if}
					</div>
				{/if}
			</div>
		</div>
	</div>
{/if}

<style>
	/* Gentle theater-style slow pan/zoom across Story Cinema still plates (disabled when paused or under OS Reduce Motion) */
	@keyframes erStageKenBurns {
		0% {
			transform: scale(1) translate3d(0, 0, 0);
		}
		100% {
			transform: scale(1.055) translate3d(-0.8%, -0.6%, 0);
		}
	}
	.er-stage-kenburns {
		animation: erStageKenBurns 18s ease-in-out infinite alternate;
	}
</style>
