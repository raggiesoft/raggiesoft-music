<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * src/lib/components/ListeningStageModal.svelte — Full-Screen Listening Stage
	 * ============================================================================
	 * Plain-English Overview (100-Level Svelte 5, Canvas & Accessibility Guide):
	 *   What is the Listening Stage?
	 *     When you press the "Stage" button on the bottom player bar (or choose
	 *     "Listening Stage" from the top View menu), this component opens a calm,
	 *     theater-style full-screen experience focused 100% on the music:
	 *       1. Large Album Sleeve Artwork + Gentle Ambient Sound Bars (`<canvas>`):
	 *          Reads live frequency bars from `player.sampleVisualizerBins(...)`
	 *          at 30–60 frames per second via `requestAnimationFrame()`. If the
	 *          listener's operating system has "Reduce Motion" turned on
	 *          (`prefers-reduced-motion: reduce`), the animation automatically
	 *          rests as a calm, static studio glow!
	 *       2. Large Centered Sing-Along Lyrics:
	 *          Automatically scrolls the currently sung line to the vertical center
	 *          of the lyric stage, and lets you click or tap ANY line to jump the
	 *          song directly to that verse!
	 *       3. Story & Companion Book Tab:
	 *          Lets you read the song's story notes and jump straight to the
	 *          matching novel in RaggieSoft Book Reader without interrupting playback.
	 * ============================================================================
	 */

	import { resolve } from '$app/paths';
	import { player, SOUND_PRESETS } from '#lib/player.svelte.js';
	import { listenerVault, getCompanionNovelInfo } from '#lib/listenerVault.svelte.js';
	import { formatStardustMarkdown } from '#lib/data/musicData.js';

	// Active right-hand pane mode inside the stage (`'lyrics'` or `'story'`)
	let stagePane = $state(/** @type {'lyrics' | 'story'} */ ('lyrics'));
	let stageLyricsEl = $state(/** @type {HTMLElement | null} */ (null));
	let visualizerCanvas = $state(/** @type {HTMLCanvasElement | null} */ (null));
	let prefersReducedMotion = $state(false);
	let lastScrolledCueIdx = -1;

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

	// EFFECT 3: Draw gentle 24-bar ambient audio visualizer when Stage is open
	$effect(() => {
		if (!player.isStageOpen || !visualizerCanvas || typeof window === 'undefined') {
			return;
		}
		const canvas = visualizerCanvas;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		const bins = new Uint8Array(32);
		let rafId = 0;
		let phase = 0;

		const drawFrame = () => {
			const w = canvas.width;
			const h = canvas.height;
			ctx.clearRect(0, 0, w, h);

			const barCount = 24;
			const gap = 4;
			const barWidth = Math.max(3, (w - gap * (barCount - 1)) / barCount);
			const hasLiveBins = !prefersReducedMotion && player.sampleVisualizerBins(bins);
			phase += 0.045;

			for (let i = 0; i < barCount; i++) {
				let ratio = 0.16;
				if (prefersReducedMotion || !player.isPlaying) {
					// Calm static studio horizon arch when paused or Reduce Motion is enabled
					const centerDist = Math.abs(i - (barCount - 1) / 2) / (barCount / 2);
					ratio = 0.18 + (1 - centerDist) * 0.24;
				} else if (hasLiveBins) {
					ratio = Math.max(0.12, (bins[i + 2] || 0) / 255);
				} else {
					// Gentle synthetic cadence fallback when Web Audio PCM tap is inactive
					ratio =
						0.22 +
						0.32 * Math.sin(phase + i * 0.42) * Math.cos(phase * 0.65 - i * 0.19) +
						0.18;
				}

				const barHeight = Math.max(5, Math.min(h - 4, ratio * (h - 6)));
				const x = i * (barWidth + gap);
				const y = h - barHeight;

				const grad = ctx.createLinearGradient(0, y, 0, h);
				grad.addColorStop(0, 'rgba(96, 165, 250, 0.92)');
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
	 * Closes the Listening Stage when the listener presses `Escape`.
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
					Listening Stage
				</span>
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

				<!-- Pane Switcher: Sing-Along Lyrics vs Song Story -->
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
			class="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 overflow-y-auto px-4 py-6 lg:grid-cols-12 lg:overflow-hidden lg:px-8"
		>
			<!-- Left Column: Album Sleeve, Song Identity, Visualizer & Transport Controls -->
			<div class="flex flex-col items-center justify-center gap-4 lg:col-span-5">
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

				<div class="w-full max-w-md text-center">
					<h2
						id="listening-stage-heading"
						class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
					>
						{player.currentTrack.title || 'Choose a Song to Begin'}
					</h2>
					<p class="mt-1 text-sm font-medium text-blue-300">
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

				<!-- Motion-Safe Ambient Sound Visualizer Canvas -->
				<div class="w-full max-w-xs">
					<canvas
						bind:this={visualizerCanvas}
						width="280"
						height="44"
						class="mx-auto block h-11 w-full"
						aria-hidden="true"
					></canvas>
				</div>

				<!-- Scrubber & Transport Controls -->
				<div class="w-full max-w-md space-y-2">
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
					<div class="flex justify-between text-xs font-medium text-slate-400">
						<span>{player.formattedCurrentTime}</span>
						<span>{player.formattedDuration}</span>
					</div>

					<div class="flex items-center justify-center gap-3 pt-1">
						<button
							type="button"
							onclick={() => player.toggleShuffle()}
							aria-pressed={player.isShuffle}
							class="rounded-full border px-3 py-1.5 text-xs font-semibold transition {player.isShuffle
								? 'border-blue-400 bg-blue-600/25 text-blue-200'
								: 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'}"
						>
							Shuffle
						</button>

						<button
							type="button"
							onclick={() => player.prev()}
							disabled={!player.currentTrack.audioUrl}
							class="rounded-full border border-slate-700 bg-slate-800 px-3.5 py-2 text-sm font-bold text-white transition hover:bg-slate-700 disabled:opacity-40"
							aria-label="Previous Song"
						>
							&laquo; Prev
						</button>

						<button
							type="button"
							onclick={() => player.togglePlay()}
							disabled={!player.currentTrack.audioUrl}
							class="rounded-full bg-blue-600 px-6 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-blue-600/30 transition hover:bg-blue-500 disabled:opacity-40"
						>
							{player.isPlaying ? 'Pause' : 'Play'}
						</button>

						<button
							type="button"
							onclick={() => player.next()}
							disabled={!player.currentTrack.audioUrl}
							class="rounded-full border border-slate-700 bg-slate-800 px-3.5 py-2 text-sm font-bold text-white transition hover:bg-slate-700 disabled:opacity-40"
							aria-label="Next Song"
						>
							Next &raquo;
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
				class="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/65 lg:col-span-7"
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
									onclick={() => player.seek(cue.start)}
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
							<div
								class="rounded-xl border border-blue-500/35 bg-blue-950/35 p-4"
							>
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
