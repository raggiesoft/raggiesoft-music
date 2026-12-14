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

	import { tick } from 'svelte';
	import { pushState, replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { player, SOUND_PRESETS, STREAMING_QUALITY_MODES } from '#lib/player.svelte.js';
	import { listenerVault, getCompanionNovelInfo } from '#lib/listenerVault.svelte.js';
	import { shareManager } from '#lib/share.svelte.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import LanguageSwitcherPill from '#lib/components/LanguageSwitcherPill.svelte';
	import VocalPauseDots from '#lib/components/VocalPauseDots.svelte';

	// Active right-hand pane mode inside the stage (`'lyrics'` or `'story'`)
	let stagePane = $state(/** @type {'lyrics' | 'story'} */ ('lyrics'));
	// Stage visual layout mode:
	// - `'theater'`: Cinema Focus (16:9 image/video front & center, compact side lyrics rail — music-video ready!)
	// - `'cinema'`: Split Stage (50/50 balanced 16:9 Story Cinema + large sing-along lyrics)
	// - `'cover'`: Classic 1:1 Album Cover + large sing-along lyrics
	let visualMode = $state(/** @type {'theater' | 'cinema' | 'cover'} */ ('theater'));
	// Optional manual scene override (`null` = auto-follow song playback timestamps!)
	let manualSlideOverrideIdx = $state(/** @type {number | null} */ (null));
	let lastTrackIdForSlides = '';

	let stageLyricsEl = $state(/** @type {HTMLElement | null} */ (null));
	let sceneTimelineStripEl = $state(/** @type {HTMLElement | null} */ (null));
	let visualizerCanvas = $state(/** @type {HTMLCanvasElement | null} */ (null));
	let prefersReducedMotion = $state(false);
	let lastScrolledTimelineId = '';

	// Non-reactive browser History / Address-Bar sync trackers so opening Stage View from
	// `/` (Home), `/discography`, `/playlists`, or `/radio` immediately reflects the active
	// song's canonical `?stage=1` URL in the browser address bar (and restores the underlying
	// page URL cleanly on "Exit Stage", `Escape`, or the browser Back button!).
	let wasStageOpenForUrl = false;
	let preStageReturnUrl = '';
	let didPushStageHistoryEntry = false;
	let closingStageFromPopstate = false;

	/**
	 * Resolves the active song's canonical path (`/[artist]/[album]/[track]`), or `''` if unavailable.
	 * @param {Record<string, any> | null | undefined} track
	 * @returns {string}
	 */
	function resolveActiveTrackStagePath(track) {
		if (!track) return '';
		const artist = String(track.artistSlug || '').trim();
		const album = String(track.albumSlug || '').trim();
		const trackSlug = String(
			track.slug || String(track.fileName || '').replace(/^\d+-\d+-/, '') || ''
		).trim();
		if (!artist || !album || !trackSlug) return '';
		return resolve('/[artist]/[album]/[track]', {
			artist,
			album,
			track: trackSlug
		});
	}

	/**
	 * Safely updates the browser address bar via SvelteKit's router history helpers
	 * (falling back to `window.history` if called before client router hydration completes)
	 * with zero full-page reload and zero audio playback interruption.
	 *
	 * @param {'push' | 'replace'} mode
	 * @param {string} targetUrl
	 */
	function syncBrowserAddressBar(mode, targetUrl) {
		if (typeof window === 'undefined' || !targetUrl) return;
		tick().then(() => {
			try {
				if (mode === 'push') {
					// eslint-disable-next-line svelte/no-navigation-without-resolve
					pushState(targetUrl, page.state);
				} else {
					// eslint-disable-next-line svelte/no-navigation-without-resolve
					replaceState(targetUrl, page.state);
				}
			} catch {
				try {
					if (mode === 'push') {
						window.history.pushState(window.history.state, '', targetUrl);
					} else {
						window.history.replaceState(window.history.state, '', targetUrl);
					}
				} catch {
					// Ignore restricted WebView history errors
				}
			}
		});
	}

	// Keep the browser's URL address bar synchronized with Stage View open/close and Next/Prev track changes!
	$effect(() => {
		if (typeof window === 'undefined') return;
		const isOpen = player.isStageOpen;
		const canonicalTrackPath = resolveActiveTrackStagePath(player.currentTrack);

		if (isOpen && canonicalTrackPath) {
			const curPath = window.location.pathname.replace(/\/+$/, '') || '/';
			const normTrackPath = canonicalTrackPath.replace(/\/+$/, '') || '/';
			const curSearch = window.location.search || '';
			const hasStageParam =
				/[?&]stage=(1|true|yes|cinema|theater|split|cover)\b/i.test(curSearch) ||
				window.location.hash.toLowerCase() === '#stage';

			if (!wasStageOpenForUrl) {
				wasStageOpenForUrl = true;
				if (curPath === normTrackPath && hasStageParam) {
					// Visitor arrived directly via a `?stage=1` (or `&scene=N`) link: preserve query params,
					// and strip `?stage=1` to the clean Song Page URL if they later click "Exit Stage".
					preStageReturnUrl = canonicalTrackPath;
					didPushStageHistoryEntry = false;
				} else {
					preStageReturnUrl =
						`${window.location.pathname}${window.location.search}${window.location.hash}` || '/';
					didPushStageHistoryEntry = true;
					syncBrowserAddressBar('push', `${canonicalTrackPath}?stage=1`);
				}
			} else if (curPath !== normTrackPath || !hasStageParam) {
				// Listener skipped to Next / Prev song while inside Stage View: update URL in place!
				syncBrowserAddressBar('replace', `${canonicalTrackPath}?stage=1`);
			}
		} else if (!isOpen && wasStageOpenForUrl) {
			wasStageOpenForUrl = false;
			const restoreUrl = preStageReturnUrl || '/';
			const viaPopstate = closingStageFromPopstate;
			closingStageFromPopstate = false;
			didPushStageHistoryEntry = false;
			preStageReturnUrl = '';

			if (!viaPopstate) {
				const currentFull = `${window.location.pathname}${window.location.search}${window.location.hash}`;
				if (currentFull !== restoreUrl) {
					syncBrowserAddressBar('replace', restoreUrl);
				}
			}
		}
	});

	// Close Stage View cleanly when the listener presses the browser's Back button after opening Stage View
	$effect(() => {
		if (typeof window === 'undefined') return;
		const onPopState = () => {
			if (!player.isStageOpen || !didPushStageHistoryEntry) return;
			const hasStageParam =
				/[?&]stage=(1|true|yes|cinema|theater|split|cover)\b/i.test(window.location.search || '') ||
				window.location.hash.toLowerCase() === '#stage';
			if (!hasStageParam) {
				closingStageFromPopstate = true;
				player.toggleStage(false);
			}
		};
		window.addEventListener('popstate', onPopState);
		return () => window.removeEventListener('popstate', onPopState);
	});

	/**
	 * Updates and persists the listener's preferred Stage visual layout mode.
	 * @param {'theater' | 'cinema' | 'cover'} mode
	 */
	function setStageVisualMode(mode) {
		visualMode = mode;
		if (typeof window !== 'undefined') {
			try {
				localStorage.setItem('rs_music_stage_visual_mode', mode);
			} catch {
				// Ignore storage quota errors
			}
		}
	}

	// Restore saved Stage layout preference once in browser
	$effect(() => {
		if (typeof window === 'undefined') return;
		try {
			const saved = localStorage.getItem('rs_music_stage_visual_mode');
			if (saved === 'theater' || saved === 'cinema' || saved === 'cover') {
				visualMode = saved;
			}
		} catch {
			// Default remains 'theater' (Cinema Focus)
		}
	});

	// Reset manual slide override whenever the active song changes
	$effect(() => {
		const tid = player.currentTrack?.id || '';
		if (tid !== lastTrackIdForSlides) {
			lastTrackIdForSlides = tid;
			manualSlideOverrideIdx = null;
			if (
				visualMode === 'cover' &&
				Array.isArray(player.currentTrack?.stageMedia) &&
				player.currentTrack.stageMedia.length > 0
			) {
				try {
					const saved =
						typeof window !== 'undefined'
							? localStorage.getItem('rs_music_stage_visual_mode')
							: null;
					if (saved !== 'cover') visualMode = 'theater';
				} catch {
					visualMode = 'theater';
				}
			}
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

	let isShowingCinemaFrame = $derived(
		hasStoryCinema && (visualMode === 'theater' || visualMode === 'cinema')
	);
	let isCinemaFocusMode = $derived(hasStoryCinema && visualMode === 'theater');

	/**
	 * Alternating default camera movements used when a Story Cinema cue does not specify
	 * an explicit `slide.motion` preset—ensuring consecutive scenes naturally vary their
	 * camera direction instead of drifting along the exact same vector every time.
	 */
	const FALLBACK_STAGE_MOTION_CYCLE = [
		'push-in',
		'pan-right',
		'pull-out',
		'pan-left',
		'float',
		'drift-up-right'
	];

	/**
	 * Maps a Story Cinema cue's optional `motion` field (such as `'climb'` during rocket
	 * liftoff, `'float'` in zero gravity, or `'descend'` on planetary re-entry) to its
	 * GPU-accelerated CSS `@keyframes` class defined at the bottom of this component.
	 *
	 * @param {Record<string, any> | null | undefined} slide
	 * @param {number} sIdx
	 * @returns {string}
	 */
	function resolveSlideMotionClass(slide, sIdx) {
		const raw = String(slide?.motion || '')
			.trim()
			.toLowerCase();
		const preset =
			raw === 'push-in' ||
			raw === 'pull-out' ||
			raw === 'climb' ||
			raw === 'descend' ||
			raw === 'float' ||
			raw === 'pan-left' ||
			raw === 'pan-right' ||
			raw === 'drift-up-right'
				? raw
				: FALLBACK_STAGE_MOTION_CYCLE[sIdx % FALLBACK_STAGE_MOTION_CYCLE.length];
		return `er-stage-motion-${preset}`;
	}

	// Keep the active timestamp pill centered in the horizontal scene strip during 15+ scene showcases
	$effect(() => {
		const idx = activeSlideIdx;
		if (idx < 0 || !sceneTimelineStripEl) return;
		const pill = /** @type {HTMLElement | null} */ (
			sceneTimelineStripEl.querySelector(`[data-stage-scene-pill="${idx}"]`)
		);
		if (!pill) return;
		const targetLeft = Math.max(
			0,
			pill.offsetLeft - sceneTimelineStripEl.clientWidth / 2 + pill.clientWidth / 2
		);
		sceneTimelineStripEl.scrollTo({
			left: targetLeft,
			behavior: prefersReducedMotion ? 'auto' : 'smooth'
		});
	});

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

	// EFFECT 2: Smoothly center the active karaoke lyric line (or Apple Music `. .. ...`
	// vocal-pause row during instrumental sections!) inside `stageLyricsEl`.
	$effect(() => {
		if (!player.isStageOpen || stagePane !== 'lyrics' || !stageLyricsEl) {
			lastScrolledTimelineId = '';
			return;
		}
		const activeItem = player.lyricPlaybackState.activeItem;
		const activeId = activeItem ? activeItem.id : '';
		if (activeId && activeId !== lastScrolledTimelineId) {
			lastScrolledTimelineId = activeId;
			const container = stageLyricsEl;
			const scrollRowIntoCenter = () => {
				const row = container.querySelector(`#stage-timeline-${activeId}`);
				if (row instanceof HTMLElement) {
					const targetTop =
						row.offsetTop - container.clientHeight / 2 + Math.max(20, row.clientHeight) / 2;
					container.scrollTo({
						top: Math.max(0, targetTop),
						behavior: prefersReducedMotion ? 'auto' : 'smooth'
					});
				}
			};
			if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
				window.requestAnimationFrame(scrollRowIntoCenter);
			} else {
				scrollRowIntoCenter();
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
				let ratio;
				if (prefersReducedMotion || !player.isPlaying) {
					// Calm static studio horizon arch when paused or Reduce Motion is enabled
					const centerDist = Math.abs(i - (barCount - 1) / 2) / (barCount / 2);
					ratio = 0.16 + (1 - centerDist) * 0.24;
				} else if (hasLiveBins) {
					ratio = Math.max(0.1, (bins[i] || 0) / 255);
				} else {
					// Fallback only for external third-party streams without CORS headers
					ratio =
						0.22 + 0.32 * Math.sin(phase + i * 0.42) * Math.cos(phase * 0.65 - i * 0.19) + 0.18;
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
		class="fixed inset-0 z-[1100] flex flex-col overflow-hidden bg-slate-950/98 text-slate-100 backdrop-blur-xl"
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
					{isCinemaFocusMode
						? 'Cinema Focus Stage'
						: isShowingCinemaFrame
							? 'Story Cinema Stage'
							: 'Listening Stage'}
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
						{musicI18n.c(player.currentTrack.publisherBadge)}
					</span>
				{/if}
				{#if musicI18n.trackSungLanguageNotice(player.currentTrack)}
					<span
						class="hidden rounded-full border border-indigo-400/40 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-200 xl:inline-block"
					>
						{musicI18n.trackSungLanguageNotice(player.currentTrack)}
					</span>
				{/if}
			</div>

			<div class="flex flex-wrap items-center gap-2">
				{#if hasStoryCinema}
					<div
						class="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-0.5"
						role="tablist"
						aria-label="Stage visual layout"
					>
						<button
							type="button"
							role="tab"
							aria-selected={visualMode === 'theater'}
							onclick={() => setStageVisualMode('theater')}
							class="rounded-md px-2.5 py-1 text-xs font-semibold transition {visualMode ===
							'theater'
								? 'bg-rose-600 text-white shadow-sm'
								: 'text-slate-300 hover:text-white'}"
							title="Front-and-center widescreen Story Cinema & future Music Video view with side lyrics"
						>
							Cinema Focus
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={visualMode === 'cinema'}
							onclick={() => setStageVisualMode('cinema')}
							class="rounded-md px-2.5 py-1 text-xs font-semibold transition {visualMode ===
							'cinema'
								? 'bg-rose-600 text-white shadow-sm'
								: 'text-slate-300 hover:text-white'}"
							title="Balanced 50/50 split between Story Cinema and large Sing-Along Lyrics"
						>
							Split Stage
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={visualMode === 'cover'}
							onclick={() => setStageVisualMode('cover')}
							class="rounded-md px-2.5 py-1 text-xs font-semibold transition {visualMode === 'cover'
								? 'bg-blue-600 text-white shadow-sm'
								: 'text-slate-300 hover:text-white'}"
							title="Classic square album cover with large Sing-Along Lyrics"
						>
							Album Cover
						</button>
					</div>
				{/if}

				<!-- Audio Quality Quick Selector -->
				<button
					type="button"
					onclick={() => player.cycleStreamingQuality()}
					class="rounded-lg border px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {player.isPlayingHighQuality
						? 'border-emerald-500/50 bg-emerald-950/70 text-emerald-200 hover:border-emerald-400 hover:text-white'
						: 'border-slate-700 bg-slate-800/90 text-slate-200 hover:border-blue-400 hover:text-white'}"
					title="Switch Streaming Audio Quality ({STREAMING_QUALITY_MODES.map((m) => m.label).join(
						', '
					)})"
				>
					Quality: {player.activeStreamQualityBadge}
				</button>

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

				<!-- Direct Stage Link Quick Copy + Full Share Options -->
				{#if player.currentTrack.id && player.currentTrack.artistSlug && player.currentTrack.albumSlug}
					<button
						type="button"
						onclick={() =>
							shareManager.copyTrackStageUrl(player.currentTrack, undefined, 'stage-ribbon-copy')}
						class="rounded-lg border px-3 py-1.5 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 {shareManager.quickCopiedKey ===
						'stage-ribbon-copy'
							? 'border-emerald-400 bg-emerald-600 text-white'
							: 'border-rose-500/60 bg-rose-950/70 text-rose-100 hover:border-rose-400 hover:bg-rose-600 hover:text-white'}"
						title="Copy a direct link that opens this exact song straight into Stage View"
					>
						{shareManager.quickCopiedKey === 'stage-ribbon-copy'
							? '✓ Stage Link Copied'
							: 'Copy Stage Link'}
					</button>

					<button
						type="button"
						onclick={() =>
							shareManager.openForTrack(player.currentTrack, undefined, {
								preferStage: true,
								activeSceneNumber:
									hasStoryCinema && activeSlideIdx >= 0 ? activeSlideIdx + 1 : null,
								activeTimestampSeconds:
									player.currentTime >= 3 ? Math.floor(player.currentTime) : null
							})}
						class="rounded-lg border border-slate-700 bg-slate-800/90 px-3 py-1.5 text-xs font-bold text-slate-100 transition hover:border-blue-400 hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
						title="Share this song or Story Cinema Stage View on Bluesky, Facebook, or clipboard"
					>
						Share
					</button>
				{/if}

				<LanguageSwitcherPill variant="stage" />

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

		<!-- Main Split / Cinema-Focus Theater Canvas -->
		<div
			class="mx-auto grid w-full flex-1 grid-cols-1 gap-5 overflow-y-auto px-4 py-4 lg:grid-cols-12 lg:overflow-hidden lg:px-7 {isCinemaFocusMode
				? 'max-w-[94rem]'
				: 'max-w-7xl'}"
		>
			<!-- Primary Visual Column: Front-and-Center 16:9 Theater (col-span-8), 50/50 Split (col-span-6), or Sleeve (col-span-5) -->
			<div
				class="flex flex-col items-center justify-center {isCinemaFocusMode
					? 'gap-2.5 lg:col-span-8'
					: isShowingCinemaFrame
						? 'gap-3.5 lg:col-span-6'
						: 'gap-3.5 lg:col-span-5'}"
			>
				{#if isShowingCinemaFrame && activeSlide}
					<!-- WIDESCREEN 16:9 STORY CINEMA & MUSIC VIDEO STAGE (Images Today + Synced Video Tomorrow!) -->
					<div class="flex w-full flex-col items-center space-y-2">
						<div
							class="relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-700/90 bg-slate-950 shadow-2xl {isCinemaFocusMode
								? 'max-h-[54vh] max-w-5xl'
								: ''}"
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
										alt={isSlideVisible ? musicI18n.sceneAlt(slide) : ''}
										aria-hidden={!isSlideVisible}
										width="1280"
										height="720"
										loading="eager"
										decoding="async"
										fetchpriority={sIdx === 0 || isSlideVisible ? 'high' : 'auto'}
										class="absolute inset-0 h-full w-full object-cover transition-opacity duration-300 motion-reduce:transition-none {isSlideVisible
											? 'z-[2] opacity-100'
											: 'pointer-events-none z-[1] opacity-0'} {isSlideVisible &&
										!prefersReducedMotion
											? resolveSlideMotionClass(slide, sIdx)
											: ''} {isSlideVisible && !prefersReducedMotion && !player.isPlaying
											? 'er-stage-motion-paused'
											: ''}"
									/>
								{/if}
							{/each}

							<!-- Subtle bottom vignette + corner album badge & scene counter -->
							<div
								class="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent"
							></div>

							<!-- One-Click Play Overlay when arriving from a shared `?stage=1` link (`autoplay = false` until user clicks!) -->
							{#if !player.isPlaying && player.currentTrack.audioUrl}
								<div
									class="absolute inset-0 z-[3] flex items-center justify-center bg-slate-950/25"
								>
									<button
										type="button"
										onclick={() => player.play()}
										class="inline-flex items-center gap-2.5 rounded-full border border-white/25 bg-rose-600/95 px-6 py-3 text-sm font-extrabold text-white shadow-2xl shadow-rose-950/70 backdrop-blur-md transition-transform hover:scale-105 hover:bg-rose-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-300 sm:text-base"
										aria-label="Play {player.currentTrack.title} in Story Cinema Stage"
									>
										<svg
											class="h-5 w-5 translate-x-0.5 fill-current"
											viewBox="0 0 24 24"
											aria-hidden="true"
										>
											<path d="M8 5v14l11-7z" />
										</svg>
										<span>
											{player.currentTime > 1
												? 'Resume Story Cinema'
												: `Play Story Cinema (${stageMediaCues.length} ${stageMediaCues.length === 1 ? 'Scene' : 'Scenes'})`}
										</span>
									</button>
								</div>
							{/if}

							<div class="absolute top-3 left-3 z-[4] flex items-center gap-2">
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
								<div class="absolute right-3 bottom-3 z-[4] flex items-center gap-1.5">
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

						<!-- Interactive Scene Timeline Strip (horizontally scrollable so 15+ scenes fit on one sleek row!) -->
						{#if stageMediaCues.length > 1}
							<div
								bind:this={sceneTimelineStripEl}
								class="flex w-full max-w-5xl scrollbar-thin items-center gap-1.5 overflow-x-auto pb-0.5"
								role="group"
								aria-label="Jump to story scene in song"
							>
								{#each stageMediaCues as cueItem, sIdx (sIdx)}
									<button
										type="button"
										data-stage-scene-pill={sIdx}
										onclick={() => jumpSongToSlide(sIdx)}
										class="shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold transition {sIdx ===
										activeSlideIdx
											? 'bg-rose-600 text-white shadow-sm'
											: 'border border-slate-800 bg-slate-900/90 text-slate-400 hover:border-slate-600 hover:text-white'}"
										title="Scene {sIdx + 1} ({player.formatTime(
											cueItem.start || 0
										)}) — {musicI18n.sceneKicker(cueItem) || musicI18n.sceneAlt(cueItem)}"
									>
										{sIdx + 1} &bull; {player.formatTime(cueItem.start || 0)}
									</button>
								{/each}
							</div>
						{/if}

						<!-- Story Beat Metadata Caption Card -->
						<div
							class="w-full max-w-5xl rounded-xl border border-slate-800/90 bg-slate-900/85 px-3.5 py-2 text-left shadow-md"
						>
							<div class="flex flex-wrap items-center justify-between gap-2">
								{#if activeSlide.kicker}
									<span class="text-[11px] font-extrabold tracking-wider text-rose-300 uppercase">
										{musicI18n.sceneKicker(activeSlide)}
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
								<p
									class="mt-0.5 text-xs leading-relaxed text-slate-200 {isCinemaFocusMode
										? 'line-clamp-2'
										: 'sm:text-[13px]'}"
								>
									{musicI18n.sceneCaption(activeSlide)}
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

				<!-- Song Title + Band Identity + Real 24-Band Song Audio Spectrum Meter -->
				<div
					class="flex w-full items-center gap-4 {isCinemaFocusMode
						? 'max-w-5xl flex-wrap justify-between'
						: 'max-w-lg flex-col justify-center text-center'}"
				>
					<div
						class="flex min-w-0 items-center gap-3 {isCinemaFocusMode
							? 'text-left'
							: 'justify-center text-center'}"
					>
						{#if isShowingCinemaFrame && player.currentTrack.artwork}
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
								class="truncate text-base font-extrabold tracking-tight text-white sm:text-xl"
							>
								{musicI18n.trackTitle(player.currentTrack) || musicI18n.t('Choose a Song to Begin')}
							</h2>
							{#if musicI18n.trackOriginalTitle(player.currentTrack)}
								<p class="truncate text-[11px] text-slate-400 italic">
									{musicI18n.trackOriginalTitle(player.currentTrack)}
								</p>
							{/if}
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
					<div class="w-full {isCinemaFocusMode ? 'max-w-[240px]' : 'max-w-xs'}">
						<canvas
							bind:this={visualizerCanvas}
							width="280"
							height="38"
							class="mx-auto block h-8 w-full"
							aria-hidden="true"
						></canvas>
					</div>
				</div>

				<!-- Scrubber & Full Transport Controls (Shuffle • Prev • Play/Pause • Next • Repeat • Favorite) -->
				<div class="w-full space-y-1 {isCinemaFocusMode ? 'max-w-5xl' : 'max-w-lg'}">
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

			<!-- Right Column: Side Lyric Rail in Cinema Focus (col-span-4), Balanced Split (col-span-6), or Classic (col-span-7) -->
			<div
				class="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/65 {isCinemaFocusMode
					? 'lg:col-span-4'
					: isShowingCinemaFrame
						? 'lg:col-span-6'
						: 'lg:col-span-7'}"
			>
				{#if stagePane === 'lyrics'}
					{@const lyricState = player.lyricPlaybackState}
					<div
						bind:this={stageLyricsEl}
						data-no-ui-i18n="true"
						class="flex-1 overflow-y-auto {isCinemaFocusMode
							? 'px-3.5 py-5 sm:px-5'
							: 'px-5 py-8 sm:px-8'}"
						aria-label="Synchronized Sing-Along Lyrics"
					>
						{#if player.lyricTimeline.length > 0}
							{#each player.lyricTimeline as item, tIdx (item.id)}
								{@const isCurrent = tIdx === lyricState.activeIndex}
								{@const isUpNextAfterPause =
									lyricState.isVocalPause && tIdx === lyricState.upcomingVocalIndex}

								{#if item.kind === 'pause'}
									<!--
										Pure Apple Music `. .. ...` Vocal-Pause Row:
										Appears ONLY while playback is actively inside an instrumental intro,
										turnaround, or solo before upcoming vocals (`grid-rows-[0fr]` -> `grid-rows-[1fr]`),
										with ZERO text labels (`Intro`, `Guitar Solo`, `Outro`, etc.), and disappears
										cleanly the instant the singer starts singing again!
									-->
									<div
										id="stage-timeline-{item.id}"
										aria-hidden={!isCurrent}
										class="grid transition-[grid-template-rows,opacity,margin] duration-300 ease-out motion-reduce:transition-none {isCurrent
											? isCinemaFocusMode
												? 'my-1 grid-rows-[1fr] opacity-100'
												: 'my-1.5 grid-rows-[1fr] opacity-100'
											: 'pointer-events-none my-0 grid-rows-[0fr] opacity-0'}"
									>
										<div class="overflow-hidden">
											<button
												type="button"
												tabindex={isCurrent ? 0 : -1}
												aria-label="Short instrumental break before next lyrics"
												onclick={() => {
													player.seek(item.seekTime);
													if (!player.isPlaying) player.play();
												}}
												class="flex w-full items-center rounded-xl text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {isCinemaFocusMode
													? 'bg-rose-600/15 px-3 py-2.5'
													: 'bg-blue-600/15 px-4 py-3'}"
											>
												<VocalPauseDots
													dotFills={lyricState.dotFills}
													activeDotIndex={lyricState.activeDotIndex}
													isActive={isCurrent}
													isPlaying={player.isPlaying}
													imminent={lyricState.isImminentVocalEntry}
													{prefersReducedMotion}
													size={isCinemaFocusMode ? 'md' : 'lg'}
													accent={isCinemaFocusMode ? 'rose' : 'blue'}
												/>
											</button>
										</div>
									</div>
								{:else}
									<!-- Standard Sung / Spoken Lyric Line -->
									<button
										type="button"
										id="stage-timeline-{item.id}"
										aria-current={isCurrent ? 'true' : undefined}
										onclick={() => {
											player.seek(item.seekTime);
											if (!player.isPlaying) player.play();
										}}
										class="block w-full rounded-xl text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {isCinemaFocusMode
											? isCurrent
												? 'my-1 bg-rose-600/20 px-3 py-2 text-base leading-snug font-extrabold text-white shadow-sm sm:text-lg'
												: isUpNextAfterPause
													? 'my-1 bg-slate-800/45 px-3 py-1.5 text-sm leading-snug font-semibold text-slate-200 hover:bg-slate-800/70 hover:text-white'
													: 'my-1 px-3 py-1.5 text-sm leading-snug font-medium text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
											: isCurrent
												? 'my-1.5 bg-blue-600/20 px-4 py-2.5 text-xl font-extrabold text-white shadow-sm sm:text-2xl'
												: isUpNextAfterPause
													? 'my-1.5 bg-slate-800/45 px-4 py-2.5 text-base font-semibold text-slate-200 hover:bg-slate-800/70 hover:text-white sm:text-lg'
													: 'my-1.5 px-4 py-2.5 text-base font-medium text-slate-400 hover:bg-slate-800/60 hover:text-slate-200 sm:text-lg'}"
									>
										{item.text}
									</button>
								{/if}
							{/each}
						{:else if player.currentTrack.lyrics}
							<div class="prose max-w-none whitespace-pre-line text-slate-200 prose-invert">
								{musicI18n.trackLyricsText(player.currentTrack)}
							</div>
						{:else}
							<p class="py-16 text-center text-sm text-slate-400">
								{player.currentTrack.id
									? musicI18n.t('Instrumental or lyrics sheet not available for this recording.')
									: musicI18n.t(
											'Pick any album, playlist, or radio broadcast to light up the Listening Stage.'
										)}
							</p>
						{/if}
					</div>
				{:else}
					<div class="flex-1 space-y-5 overflow-y-auto p-6">
						<h3 class="text-lg font-bold text-white">Behind the Song &amp; Story Connection</h3>

						{#if player.currentTrack.loreNote}
							<div class="prose prose-sm max-w-none text-slate-200 prose-invert">
								<!-- eslint-disable-next-line svelte/no-at-html-tags -->
								{@html musicI18n.trackLoreHtml(player.currentTrack)}
							</div>
						{:else}
							<p class="text-sm text-slate-300">
								{musicI18n.t(
									`From ${player.currentTrack.album || 'Engine Room Records'} by ${player.currentTrack.artist || 'Engine Room Records'}.`
								)}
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
									{musicI18n.t(companionNovel.tagline)}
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
	/* ============================================================================
	 * SCENE-AWARE KEN BURNS CAMERA MOTION ENGINE (GPU `transform: scale + translate3d`)
	 * ============================================================================
	 * Plain-English CSS Animation Guide:
	 *   - Why animate `transform` (`scale` + `translate3d`) instead of `top`/`left`/`width`?
	 *     Animating `top`, `left`, or `width` forces the browser to recalculate layout on
	 *     every frame. `transform: scale(...) translate3d(...)` runs directly on the GPU
	 *     compositor at 60/120 fps with zero layout thrashing!
	 *   - Why use `.er-stage-motion-paused { animation-play-state: paused; }` when paused?
	 *     Instead of stripping the animation class on Pause (which would abruptly snap the
	 *     image back to `scale(1)`), `animation-play-state: paused` freezes the camera
	 *     smoothly on its exact current frame and resumes seamlessly when Play is pressed!
	 *   - Accessibility: When OS `prefers-reduced-motion: reduce` is enabled, Svelte omits
	 *     these classes completely so still images remain 100% stationary.
	 * ============================================================================ */

	/* 1. `push-in`: Steady theatrical dolly-in toward the scene's focal point */
	@keyframes erStageMotionPushIn {
		0% {
			transform: scale(1) translate3d(0, 0, 0);
		}
		100% {
			transform: scale(1.07) translate3d(-0.6%, -0.5%, 0);
		}
	}

	/* 2. `pull-out`: Wide reveal pullback expanding the cosmic or stadium horizon */
	@keyframes erStageMotionPullOut {
		0% {
			transform: scale(1.075) translate3d(0.5%, -0.4%, 0);
		}
		100% {
			transform: scale(1.005) translate3d(0, 0, 0);
		}
	}

	/* 3. `climb`: Vertical rocket-ascent camera climb (Ignition & orbital liftoff) */
	@keyframes erStageMotionClimb {
		0% {
			transform: scale(1.075) translate3d(0, 2.2%, 0);
		}
		100% {
			transform: scale(1.02) translate3d(0, -2.1%, 0);
		}
	}

	/* 4. `descend`: Atmospheric entry & planetary glide downward (Re-entry & landing) */
	@keyframes erStageMotionDescend {
		0% {
			transform: scale(1.02) translate3d(0, -2.1%, 0);
		}
		100% {
			transform: scale(1.075) translate3d(0, 2.1%, 0);
		}
	}

	/* 5. `float`: Weightless `0.00G` orbital sway (Sanctuary Zero-G & deep-space solos) */
	@keyframes erStageMotionFloat {
		0% {
			transform: scale(1.045) translate3d(-1.3%, 0.8%, 0);
		}
		50% {
			transform: scale(1.065) translate3d(0.7%, -0.9%, 0);
		}
		100% {
			transform: scale(1.045) translate3d(1.3%, 0.5%, 0);
		}
	}

	/* 6. `pan-left`: Smooth widescreen lateral pan right-to-left across the frame */
	@keyframes erStageMotionPanLeft {
		0% {
			transform: scale(1.07) translate3d(1.9%, -0.3%, 0);
		}
		100% {
			transform: scale(1.07) translate3d(-1.9%, 0.3%, 0);
		}
	}

	/* 7. `pan-right`: Smooth widescreen lateral pan left-to-right across the frame */
	@keyframes erStageMotionPanRight {
		0% {
			transform: scale(1.07) translate3d(-1.9%, 0.3%, 0);
		}
		100% {
			transform: scale(1.07) translate3d(1.9%, -0.3%, 0);
		}
	}

	/* 8. `drift-up-right`: Sweeping diagonal starfield & nebula glide */
	@keyframes erStageMotionDriftUpRight {
		0% {
			transform: scale(1.02) translate3d(-1.5%, 1.4%, 0);
		}
		100% {
			transform: scale(1.075) translate3d(1.5%, -1.4%, 0);
		}
	}

	.er-stage-motion-push-in {
		animation: erStageMotionPushIn 18s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-stage-motion-pull-out {
		animation: erStageMotionPullOut 18s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-stage-motion-climb {
		animation: erStageMotionClimb 16s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-stage-motion-descend {
		animation: erStageMotionDescend 17s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-stage-motion-float {
		animation: erStageMotionFloat 22s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-stage-motion-pan-left {
		animation: erStageMotionPanLeft 19s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-stage-motion-pan-right {
		animation: erStageMotionPanRight 19s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-stage-motion-drift-up-right {
		animation: erStageMotionDriftUpRight 18s ease-in-out infinite alternate;
		will-change: transform;
	}

	.er-stage-motion-paused {
		animation-play-state: paused;
	}
</style>
