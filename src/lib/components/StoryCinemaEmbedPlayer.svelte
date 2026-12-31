<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * src/lib/components/StoryCinemaEmbedPlayer.svelte — Fluid, Zero-Fixed-Pixel
	 * Chromeless Story Cinema™ Embed Theater (`/embed/...`)
	 * ============================================================================
	 * Plain-English Overview (100-Level Svelte 5, Media & Accessibility Guide):
	 *   What does this component render?
	 *     A self-contained, responsive Story Cinema™ theater designed to live cleanly
	 *     inside ANY responsive `<iframe style="width: 100%; ...">` on external
	 *     websites, blogs, portfolios (such as `michaelpragsdale.com`), and CMSs—
	 *     without ever requiring hardcoded `width="560" height="315"` pixel boxes!
	 *
	 *   How it supports BOTH Fluid Embed Modes seamlessly:
	 *     1. Mode 1 (Pure Zero-JS Fluid CSS Wrapper — Default):
	 *        Fills `100% × 100%` of the host's `aspect-ratio: 16/9` (or `4/3`) box,
	 *        scaling smoothly from a 320px phone viewport (400% WCAG 1.4.10 Reflow)
	 *        up to a wide desktop cinema column.
	 *     2. Mode 2 (`?autoheight=1` + `https://music.raggiesoft.com/embed.js`):
	 *        Measures its own natural DOM height via `ResizeObserver` and broadcasts
	 *        `{ type: 'rs-story-cinema:resize', height, aspect }` via `postMessage`
	 *        to the host window—allowing the iframe to smoothly change aspect ratio
	 *        (`16:9` <-> `4:3` VHS) or expand an interactive Chapters & Story Notes
	 *        drawer beneath the stage with zero black bars or inner scrollbars!
	 *
	 *   Accessibility & Standards Checklist:
	 *     - Zero auto-playing audio on load (`<audio preload="none">`, WCAG 1.4.2).
	 *     - Single semantic `<h1>` title in static HTML + explicit `width`/`height`
	 *       and descriptive `alt` text on every `<img>`.
	 *     - Automatic `prefers-reduced-motion: reduce` detection disabling Ken Burns
	 *       camera motion for motion-sensitive viewers.
	 *     - Live `WebVTT` (`.vtt`) synchronized closed captions (`CC` toggle).
	 * ============================================================================
	 */

	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import PlanetariumDomePlaceholder from '#lib/components/PlanetariumDomePlaceholder.svelte';

	/**
	 * Component Props:
	 * - `title`: Marquee title of the presentation or multi-chapter feature.
	 * - `subtitle`: Artist / Album or Feature subtitle.
	 * - `canonicalWatchUrl`: Public `https://music.raggiesoft.com/...` full theater URL.
	 * - `posterUrl`: Default `1200x630` or `16:9` poster shown before pressing Play.
	 * - `chapters`: Array of playable Story Cinema™ track objects (`1` item for a
	 *               single-song presentation; `5` items for the Ad Astra Feature!).
	 * - `initialShowId`: Optional pinned `stageShows` edition slug (e.g. `'apex-1987-vhs-4x3'`).
	 */
	let {
		title = 'Story Cinema™',
		subtitle = 'RaggieSoft Engine Room',
		canonicalWatchUrl = 'https://music.raggiesoft.com/story-cinema',
		posterUrl = 'https://assets.raggiesoft.com/engine-room-records/images/og/story-cinema-og.jpg',
		chapters = [],
		initialShowId = ''
	} = $props();

	const FALLBACK_STAGE_MOTION_CYCLE = [
		'push-in',
		'pan-right',
		'pull-out',
		'pan-left',
		'float',
		'drift-up-right'
	];

	// Reactive playback, chapter, edition, caption, and chrome visibility state
	let chapterIdx = $state(0);
	let selectedShowId = $state('');
	let hasStarted = $state(false);
	let isPlaying = $state(false);
	let isMuted = $state(false);
	let currentTime = $state(0);
	let duration = $state(0);
	let showCaptions = $state(true);
	let showDrawer = $state(false);
	let controlsVisible = $state(true);
	let prefersReducedMotion = $state(false);
	let isAutoHeightMode = $state(false);
	let isFullscreen = $state(false);

	/** @type {Array<{ start: number, end: number, text: string }>} */
	let vttCues = $state([]);
	let loadedVttUrl = '';

	/** @type {HTMLElement | null} */
	let rootEl = $state(null);
	/** @type {HTMLAudioElement | null} */
	let audioEl = $state(null);
	/** @type {ReturnType<typeof setTimeout> | null} */
	let hideTimer = null;

	// Sync initial pinned edition slug when props load or change
	$effect(() => {
		if (initialShowId) {
			selectedShowId = initialShowId;
		}
	});

	let activeTrack = $derived(chapters[chapterIdx] || chapters[0] || null);
	let isMultiChapter = $derived(chapters.length > 1);

	let availableShows = $derived(
		activeTrack && Array.isArray(activeTrack.stageShows) && activeTrack.stageShows.length > 1
			? activeTrack.stageShows
			: []
	);

	let activeShow = $derived.by(() => {
		if (availableShows.length === 0) return null;
		const wanted =
			selectedShowId || String(activeTrack?.activeStageShowId || '').trim() || availableShows[0].id;
		return availableShows.find((/** @type {any} */ s) => s.id === wanted) || availableShows[0];
	});

	let stageCues = $derived.by(() => {
		if (activeShow && Array.isArray(activeShow.media) && activeShow.media.length > 0) {
			return activeShow.media;
		}
		return Array.isArray(activeTrack?.stageMedia) ? activeTrack.stageMedia : [];
	});

	let activeAspect = $derived(
		String(activeShow?.aspect || activeTrack?.stageAspect || '16:9').trim() === '4:3'
			? '4:3'
			: '16:9'
	);
	let isFourByThree = $derived(activeAspect === '4:3');

	let activeAudioSrc = $derived(activeTrack?.hqAudioUrl || activeTrack?.audioUrl || '');
	let activePoster = $derived(
		activeShow?.socialPreview ||
			activeTrack?.socialPreview ||
			posterUrl ||
			stageCues[0]?.src ||
			'https://assets.raggiesoft.com/engine-room-records/images/og/story-cinema-og.jpg'
	);

	// Resolve active scene cue from `currentTime`
	let activeSlideIdx = $derived.by(() => {
		if (stageCues.length === 0) return -1;
		let idx = 0;
		for (let i = 0; i < stageCues.length; i++) {
			const cueSec = Number(stageCues[i]?.start || 0);
			if (currentTime + 0.08 >= cueSec) {
				idx = i;
			} else {
				break;
			}
		}
		return idx;
	});

	let activeSlide = $derived(
		activeSlideIdx >= 0 && activeSlideIdx < stageCues.length ? stageCues[activeSlideIdx] : null
	);

	// Resolve current WebVTT lyric line
	let activeCaptionText = $derived.by(() => {
		if (!showCaptions || vttCues.length === 0) return '';
		for (let i = vttCues.length - 1; i >= 0; i--) {
			const c = vttCues[i];
			if (currentTime >= c.start && currentTime <= c.end + 0.25) {
				return c.text;
			}
		}
		return '';
	});

	/**
	 * Parses a standard `HH:MM:SS.mmm` or `MM:SS.mmm` WebVTT timestamp into seconds.
	 * @param {string} raw
	 * @returns {number}
	 */
	function parseVttTime(raw) {
		const parts = String(raw || '')
			.trim()
			.split(':');
		if (parts.length === 3) {
			return parseFloat(parts[0]) * 3600 + parseFloat(parts[1]) * 60 + parseFloat(parts[2]);
		}
		if (parts.length === 2) {
			return parseFloat(parts[0]) * 60 + parseFloat(parts[1]);
		}
		return 0;
	}

	/**
	 * Fetches and parses the human-verified `.vtt` caption file for `vttUrl` on demand
	 * once the listener presses Play (zero wasted network bandwidth before interaction!).
	 * @param {string} vttUrl
	 */
	async function loadVttCaptions(vttUrl) {
		if (!vttUrl || vttUrl === loadedVttUrl) return;
		loadedVttUrl = vttUrl;
		try {
			const res = await fetch(vttUrl);
			if (!res.ok) {
				vttCues = [];
				return;
			}
			const text = await res.text();
			const blocks = text.replace(/\r\n/g, '\n').split(/\n\n+/);
			/** @type {Array<{ start: number, end: number, text: string }>} */
			const parsed = [];
			for (const block of blocks) {
				const lines = block.trim().split('\n');
				const arrowIdx = lines.findIndex((l) => l.includes('-->'));
				if (arrowIdx === -1) continue;
				const [sRaw, eRaw] = lines[arrowIdx].split('-->');
				const cueText = lines
					.slice(arrowIdx + 1)
					.join(' ')
					.replace(/<[^>]+>/g, '')
					.trim();
				if (!cueText) continue;
				parsed.push({
					start: parseVttTime(sRaw),
					end: parseVttTime((eRaw || '').trim().split(/\s+/)[0]),
					text: cueText
				});
			}
			vttCues = parsed;
		} catch {
			vttCues = [];
		}
	}

	$effect(() => {
		const url = activeTrack?.vttUrl || '';
		if (hasStarted && url) {
			loadVttCaptions(url);
		}
	});

	/**
	 * Posts current intrinsic height & aspect ratio to the host page (`embed.js` or
	 * Angular portfolio switcher) so Mode 2 embeds resize with zero black bars.
	 */
	function broadcastIntrinsicHeight() {
		if (typeof window === 'undefined' || !rootEl || window.parent === window) return;
		const rect = rootEl.getBoundingClientRect();
		if (rect.height < 120) return;
		try {
			window.parent.postMessage(
				{
					type: 'rs-story-cinema:resize',
					height: Math.ceil(rect.height),
					aspect: activeAspect,
					url: window.location.href
				},
				'*'
			);
		} catch {
			// Ignore cross-origin postMessage restrictions in sandboxed environments
		}
	}

	$effect(() => {
		// Re-broadcast whenever aspect ratio, drawer state, or chapter changes in Auto-Height mode
		const _watch = [activeAspect, showDrawer, chapterIdx, hasStarted, isAutoHeightMode];
		if (_watch && isAutoHeightMode) {
			setTimeout(broadcastIntrinsicHeight, 30);
		}
	});

	function bumpControls() {
		controlsVisible = true;
		if (hideTimer) clearTimeout(hideTimer);
		if (isPlaying) {
			hideTimer = setTimeout(() => {
				controlsVisible = false;
			}, 3000);
		}
	}

	async function togglePlay() {
		if (!audioEl || !activeAudioSrc) return;
		hasStarted = true;
		if (activeTrack?.vttUrl) {
			loadVttCaptions(activeTrack.vttUrl);
		}
		if (audioEl.paused) {
			try {
				await audioEl.play();
				isPlaying = true;
				bumpControls();
			} catch {
				isPlaying = false;
			}
		} else {
			audioEl.pause();
			isPlaying = false;
			controlsVisible = true;
		}
	}

	/**
	 * Switches to chapter `nextIdx` in a multi-chapter Story Cinema™ Feature.
	 * @param {number} nextIdx
	 * @param {boolean} [autoResume=true]
	 */
	async function selectChapter(nextIdx, autoResume = true) {
		if (nextIdx < 0 || nextIdx >= chapters.length) return;
		chapterIdx = nextIdx;
		selectedShowId = String(chapters[nextIdx]?.activeStageShowId || '');
		currentTime = 0;
		loadedVttUrl = '';
		vttCues = [];
		if (audioEl) {
			audioEl.currentTime = 0;
			if (hasStarted && autoResume) {
				setTimeout(async () => {
					try {
						await audioEl?.play();
						isPlaying = true;
						bumpControls();
					} catch {
						isPlaying = false;
					}
				}, 40);
			}
		}
	}

	/**
	 * Switches between editions of a multi-edition presentation (`16:9` vs `4:3` VHS / `35mm`)
	 * without interrupting audio playback!
	 * @param {string} showId
	 */
	function selectEdition(showId) {
		selectedShowId = showId;
		bumpControls();
	}

	/**
	 * Seeks within the current audio track via the range slider.
	 * @param {Event} e
	 */
	function handleSeek(e) {
		const target = /** @type {HTMLInputElement} */ (e.currentTarget);
		const nextSec = Number(target.value);
		if (!Number.isFinite(nextSec)) return;
		currentTime = nextSec;
		if (audioEl) {
			audioEl.currentTime = nextSec;
		}
		bumpControls();
	}

	function handleAudioEnded() {
		if (isMultiChapter && chapterIdx + 1 < chapters.length) {
			selectChapter(chapterIdx + 1, true);
		} else {
			isPlaying = false;
			controlsVisible = true;
		}
	}

	async function toggleFullscreen() {
		if (typeof document === 'undefined' || !rootEl) return;
		try {
			if (document.fullscreenElement) {
				await document.exitFullscreen();
			} else if (rootEl.requestFullscreen) {
				await rootEl.requestFullscreen();
			}
		} catch {
			// Ignore fullscreen permission errors in restricted iframes
		}
	}

	/**
	 * Formats seconds into `M:SS` display string.
	 * @param {number} sec
	 */
	function fmtTime(sec) {
		if (!Number.isFinite(sec) || sec < 0) return '0:00';
		const m = Math.floor(sec / 60);
		const s = Math.floor(sec % 60);
		return `${m}:${String(s).padStart(2, '0')}`;
	}

	/**
	 * Returns true when a 16:9 master plate is playing inside a 4:3 Telecine Pan & Scan stage.
	 * @param {Record<string, any> | null | undefined} slide
	 */
	function isTelecine16x9Slide(slide) {
		if (!isFourByThree) return false;
		const srcAspect = String(slide?.sourceAspect || activeShow?.sourceAspect || '16:9').trim();
		return srcAspect !== '4:3';
	}

	/**
	 * Maps a cue's `motion` vector (locking multi-phase `phaseGroup` shots together!)
	 * to its GPU CSS keyframe class.
	 * @param {Record<string, any> | null | undefined} slide
	 * @param {number} sIdx
	 * @param {boolean} telecineMode
	 */
	function resolveMotionClass(slide, sIdx, telecineMode) {
		let targetSlide = slide;
		let targetIdx = sIdx;
		const group = String(slide?.phaseGroup || '').trim();
		if (group) {
			const rootIdx = stageCues.findIndex((/** @type {any} */ c) => String(c?.phaseGroup || '').trim() === group);
			if (rootIdx >= 0) {
				targetSlide = stageCues[rootIdx];
				targetIdx = rootIdx;
			}
		}
		const raw = String(targetSlide?.motion || '')
			.trim()
			.toLowerCase();
		if (telecineMode) {
			if (raw === 'pan-left' || raw === 'telecine-left') return 'er-embed-telecine-pan-left';
			if (raw === 'pan-right' || raw === 'telecine-right') return 'er-embed-telecine-pan-right';
			if (raw === 'push-in' || raw === 'climb') {
				return targetIdx % 2 === 0 ? 'er-embed-telecine-push-right' : 'er-embed-telecine-push-left';
			}
			if (raw === 'pull-out' || raw === 'descend') {
				return targetIdx % 2 === 0 ? 'er-embed-telecine-pull-left' : 'er-embed-telecine-pull-right';
			}
			return targetIdx % 2 === 0 ? 'er-embed-telecine-pan-right' : 'er-embed-telecine-pan-left';
		}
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
				: FALLBACK_STAGE_MOTION_CYCLE[targetIdx % FALLBACK_STAGE_MOTION_CYCLE.length];
		return `er-embed-motion-${preset}`;
	}

	/**
	 * Keeps sibling phases in the same `phaseGroup` (e.g. 3-phase VHS intro) animating in lockstep.
	 * @param {Record<string, any> | null | undefined} slide
	 * @param {number} sIdx
	 */
	function isSlideAnimating(slide, sIdx) {
		if (!isPlaying || prefersReducedMotion) return false;
		if (sIdx === activeSlideIdx) return true;
		const activeGroup = String(activeSlide?.phaseGroup || '').trim();
		return Boolean(activeGroup && String(slide?.phaseGroup || '').trim() === activeGroup);
	}

	onMount(() => {
		const sp = page.url?.searchParams;
		if (sp) {
			const showParam = sp.get('show');
			if (showParam) selectedShowId = showParam;
			if (sp.get('autoheight') === '1') {
				isAutoHeightMode = true;
			}
			const chParam = Number(sp.get('chapter') || 0);
			if (Number.isFinite(chParam) && chParam >= 1 && chParam <= chapters.length) {
				chapterIdx = chParam - 1;
			}
		}

		if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
			const mq = window.matchMedia('(prefers-color-scheme: dark)');
			void mq;
			const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
			prefersReducedMotion = rm.matches;
			rm.addEventListener('change', (ev) => {
				prefersReducedMotion = ev.matches;
			});
		}

		const onFsChange = () => {
			isFullscreen = Boolean(document.fullscreenElement);
		};
		document.addEventListener('fullscreenchange', onFsChange);

		/** @type {ResizeObserver | null} */
		let ro = null;
		if (typeof ResizeObserver !== 'undefined' && rootEl) {
			ro = new ResizeObserver(() => {
				if (isAutoHeightMode && !isFullscreen) {
					broadcastIntrinsicHeight();
				}
			});
			ro.observe(rootEl);
		}
		if (isAutoHeightMode) {
			setTimeout(broadcastIntrinsicHeight, 50);
		}

		return () => {
			if (hideTimer) clearTimeout(hideTimer);
			document.removeEventListener('fullscreenchange', onFsChange);
			if (ro) ro.disconnect();
		};
	});
</script>

<!--
	Fluid Root Container:
	- In Mode 1 (Pure CSS host aspect-ratio wrapper): `h-screen w-full` fills 100% of the iframe viewport.
	- In Mode 2 (`?autoheight=1` + `embed.js`): `w-full` sizes naturally to its `16:9` or `4:3` stage + optional drawer!
-->
<div
	bind:this={rootEl}
	onmousemove={bumpControls}
	ontouchstart={bumpControls}
	onfocusin={bumpControls}
	role="region"
	aria-label="Story Cinema™ Embedded Player: {title}"
	class="relative flex w-full flex-col overflow-hidden bg-slate-950 text-slate-100 select-none {isAutoHeightMode &&
	!isFullscreen
		? 'h-auto'
		: 'h-screen'}"
>
	<!-- Zero-Autoplay Audio Engine (`preload="none"` satisfies WCAG 1.4.2 & Core Web Vitals) -->
	<audio
		bind:this={audioEl}
		src={activeAudioSrc}
		preload="none"
		muted={isMuted}
		ontimeupdate={() => {
			if (audioEl) currentTime = audioEl.currentTime || 0;
		}}
		onloadedmetadata={() => {
			if (audioEl && Number.isFinite(audioEl.duration)) duration = audioEl.duration;
		}}
		onplay={() => (isPlaying = true)}
		onpause={() => (isPlaying = false)}
		onended={handleAudioEnded}
	></audio>

	<!-- Primary Optical Stage Viewport -->
	<div
		class="relative flex w-full items-center justify-center overflow-hidden bg-black {isAutoHeightMode &&
		!isFullscreen
			? isFourByThree
				? 'aspect-[4/3]'
				: 'aspect-video'
			: 'min-h-0 flex-1'}"
	>
		<!-- Inner Aspect-Ratio Stage Canvas (Centers 4:3 CRT cleanly inside 16:9 Mode 1 boxes too!) -->
		<div
			class="relative overflow-hidden bg-black {isAutoHeightMode && !isFullscreen
				? 'h-full w-full'
				: isFourByThree
					? 'aspect-[4/3] h-full max-h-full max-w-full'
					: 'h-full w-full'}"
		>
			{#if !hasStarted}
				<!-- Pre-Play Poster State -->
				<img
					src={activePoster}
					alt="Story Cinema™ poster for {activeTrack?.title || title}"
					width="1200"
					height="630"
					class="h-full w-full object-cover"
				/>
				<div
					class="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-slate-950/65"
				></div>
			{:else if stageCues.length === 0 && activeTrack?.domeProjectionScene}
				<PlanetariumDomePlaceholder
					scene={String(activeTrack.domeProjectionScene)}
					caption={String(activeTrack.domeProjectionCaption || '')}
					chapterTitle={activeTrack?.title || title}
					chapterNumber={isMultiChapter ? chapterIdx + 1 : 0}
					totalChapters={isMultiChapter ? chapters.length : 0}
					{isPlaying}
					{prefersReducedMotion}
					compact={true}
				/>
			{:else}
				<!-- Active Synchronized Story Cinema™ Plates (Keyed by Track + Index to Prevent Stale Frame Flashes) -->
				{#each stageCues as slide, sIdx (`${activeTrack?.id || chapterIdx}-${activeShow?.id || 'default'}-${sIdx}`)}
					{@const isActive = sIdx === activeSlideIdx}
					{@const telecine = isTelecine16x9Slide(slide)}
					{@const motionCls = prefersReducedMotion ? '' : resolveMotionClass(slide, sIdx, telecine)}
					{@const running = isSlideAnimating(slide, sIdx)}
					{#if Math.abs(sIdx - activeSlideIdx) <= 2 || slide?.phaseGroup}
						<img
							src={slide.src}
							alt={slide.alt || activeTrack?.title || title}
							width="1920"
							height="1080"
							decoding={isActive || sIdx === 0 ? 'sync' : 'async'}
							class="pointer-events-none transition-opacity duration-500 {telecine
								? 'er-embed-telecine-16x9-in-4x3 object-cover'
								: 'absolute inset-0 h-full w-full object-cover'} {motionCls} {!running
								? 'er-embed-motion-paused'
								: ''} {isActive ? 'z-[2] opacity-100' : 'z-[1] opacity-0'}"
						/>
					{/if}
				{/each}
			{/if}

			<!-- Sliding Bottom-Right Artist Watermark Bug (Glides Up When Transport Controls Show!) -->
			{#if hasStarted && activeTrack?.artistWatermarkLogo}
				<img
					src={activeTrack.artistWatermarkLogo}
					alt=""
					aria-hidden="true"
					width="160"
					height="64"
					class="pointer-events-none absolute right-3.5 z-20 h-8 w-auto object-contain opacity-80 drop-shadow-lg transition-all duration-300 sm:h-10 {controlsVisible ||
					!isPlaying
						? 'bottom-16 sm:bottom-20'
						: 'bottom-3.5'}"
				/>
			{/if}

			<!-- Synchronized 2-Line Sing-Along Closed Caption Overlay -->
			{#if hasStarted && showCaptions && activeCaptionText}
				<div
					class="pointer-events-none absolute inset-x-4 z-20 flex justify-center transition-all duration-300 {controlsVisible ||
					!isPlaying
						? 'bottom-16 sm:bottom-20'
						: 'bottom-4'}"
					aria-live="off"
				>
					<p
						class="max-w-2xl rounded-xl border border-white/15 bg-slate-950/85 px-3.5 py-1.5 text-center text-xs font-bold text-white shadow-xl backdrop-blur-md sm:text-sm"
					>
						{activeCaptionText}
					</p>
				</div>
			{/if}

			<!-- Top Chrome Bar: Single Semantic <h1>, Edition Switcher & "Watch on RaggieSoft Engine Room ↗" -->
			<header
				class="absolute inset-x-0 top-0 z-30 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-slate-950/90 via-slate-950/55 to-transparent px-3.5 py-2.5 transition-opacity duration-300 {controlsVisible ||
				!hasStarted ||
				!isPlaying
					? 'opacity-100'
					: 'pointer-events-none opacity-0'}"
			>
				<div class="min-w-0 flex-1">
					<div class="flex items-center gap-2">
						<span
							class="shrink-0 rounded-full border border-rose-500/50 bg-rose-950/85 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-rose-200 uppercase"
						>
							Story Cinema™
						</span>
						{#if isMultiChapter}
							<span class="truncate text-[11px] font-bold text-slate-300">
								Ch. {chapterIdx + 1} of {chapters.length}
							</span>
						{/if}
					</div>
					<h1 class="mt-0.5 truncate text-xs font-extrabold text-white sm:text-sm">
						{isMultiChapter && activeTrack ? `${title} — ${activeTrack.title}` : title}
					</h1>
				</div>

				<div class="flex shrink-0 flex-wrap items-center gap-1.5">
					{#if availableShows.length > 1}
						<div class="flex items-center gap-1 rounded-full border border-white/15 bg-slate-950/80 p-0.5">
							{#each availableShows as sh (sh.id)}
								{@const isPicked = activeShow?.id === sh.id}
								<button
									type="button"
									onclick={() => selectEdition(sh.id)}
									aria-pressed={isPicked}
									class="rounded-full px-2 py-0.5 text-[10px] font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 {isPicked
										? 'bg-rose-600 text-white'
										: 'text-slate-300 hover:text-white'}"
								>
									{sh.shortLabel || sh.label}
								</button>
							{/each}
						</div>
					{/if}

					<!-- eslint-disable svelte/no-navigation-without-resolve -->
					<a
						href={canonicalWatchUrl}
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex items-center gap-1 rounded-full border border-white/20 bg-slate-900/85 px-2.5 py-1 text-[11px] font-bold text-slate-100 shadow transition-colors hover:border-blue-400 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
						aria-label="Open {title} in RaggieSoft Engine Room (opens in new tab)"
					>
						<span>Engine Room ↗</span>
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</div>
			</header>

			<!-- Big Center Play Trigger Before Playback Starts -->
			{#if !hasStarted}
				<div class="absolute inset-0 z-20 flex flex-col items-center justify-center p-4">
					<button
						type="button"
						onclick={togglePlay}
						class="group flex items-center gap-3 rounded-full border border-rose-400/60 bg-rose-600/95 px-6 py-3.5 text-sm font-extrabold text-white shadow-2xl transition-all hover:scale-105 hover:bg-rose-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-300 sm:text-base"
						aria-label="Play Story Cinema™ presentation: {title}"
					>
						<svg class="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
							<path d="M8 5v14l11-7z" />
						</svg>
						<span>Play Story Cinema™</span>
					</button>
					<p class="mt-2.5 text-center text-xs font-medium text-slate-300 drop-shadow">
						{subtitle}
					</p>
				</div>
			{/if}

			<!-- Bottom Transport & Controls Bar -->
			{#if hasStarted}
				<div
					class="absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-slate-950/95 via-slate-950/75 to-transparent px-3.5 pt-5 pb-2.5 transition-opacity duration-300 {controlsVisible ||
					!isPlaying
						? 'opacity-100'
						: 'pointer-events-none opacity-0'}"
				>
					<div class="flex items-center gap-2">
						<button
							type="button"
							onclick={togglePlay}
							class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white shadow hover:bg-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
							aria-label={isPlaying ? 'Pause Story Cinema™' : 'Play Story Cinema™'}
						>
							{#if isPlaying}
								<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
									<path d="M6 5h4v14H6zm8 0h4v14h-4z" />
								</svg>
							{:else}
								<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
									<path d="M8 5v14l11-7z" />
								</svg>
							{/if}
						</button>

						{#if isMultiChapter}
							<button
								type="button"
								onclick={() => selectChapter(Math.max(0, chapterIdx - 1), true)}
								disabled={chapterIdx === 0}
								class="rounded-lg border border-white/15 bg-slate-900/80 px-2 py-1 text-[11px] font-bold text-slate-200 disabled:opacity-40"
								aria-label="Previous chapter"
							>
								Prev
							</button>
							<button
								type="button"
								onclick={() => selectChapter(Math.min(chapters.length - 1, chapterIdx + 1), true)}
								disabled={chapterIdx >= chapters.length - 1}
								class="rounded-lg border border-white/15 bg-slate-900/80 px-2 py-1 text-[11px] font-bold text-slate-200 disabled:opacity-40"
								aria-label="Next chapter"
							>
								Next
							</button>
						{/if}

						<span class="shrink-0 font-mono text-[11px] text-slate-300">
							{fmtTime(currentTime)}
						</span>

						<input
							type="range"
							min="0"
							max={duration > 0 ? duration : 100}
							step="0.25"
							value={currentTime}
							oninput={handleSeek}
							aria-label="Seek timeline"
							class="h-1.5 min-w-0 flex-1 cursor-pointer accent-rose-500"
						/>

						<span class="shrink-0 font-mono text-[11px] text-slate-400">
							{duration > 0 ? fmtTime(duration) : activeTrack?.duration || '0:00'}
						</span>

						<button
							type="button"
							onclick={() => (showCaptions = !showCaptions)}
							aria-pressed={showCaptions}
							class="rounded-lg border px-2 py-1 text-[10px] font-extrabold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {showCaptions
								? 'border-blue-400/70 bg-blue-950/80 text-blue-200'
								: 'border-white/15 bg-slate-900/80 text-slate-400'}"
							aria-label="Toggle sing-along captions"
						>
							CC
						</button>

						<button
							type="button"
							onclick={() => (isMuted = !isMuted)}
							aria-pressed={isMuted}
							class="rounded-lg border border-white/15 bg-slate-900/80 px-2 py-1 text-[10px] font-bold text-slate-200 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
						>
							{isMuted ? 'Muted' : 'Audio'}
						</button>

						{#if isAutoHeightMode && (isMultiChapter || activeSlide?.caption)}
							<button
								type="button"
								onclick={() => (showDrawer = !showDrawer)}
								aria-expanded={showDrawer}
								class="rounded-lg border border-white/15 bg-slate-900/80 px-2 py-1 text-[10px] font-bold text-slate-200 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							>
								{isMultiChapter ? 'Chapters' : 'Story'}
							</button>
						{/if}

						<button
							type="button"
							onclick={toggleFullscreen}
							class="rounded-lg border border-white/15 bg-slate-900/80 px-2 py-1 text-[10px] font-bold text-slate-200 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
						>
							{isFullscreen ? 'Exit' : 'Full'}
						</button>
					</div>
				</div>
			{/if}
		</div>
	</div>

	<!-- Optional Auto-Height Story Beat & Chapter Drawer (Resizes Host Iframe Smoothly in Mode 2!) -->
	{#if isAutoHeightMode && !isFullscreen && (showDrawer || (isMultiChapter && !hasStarted))}
		<div class="border-t border-slate-800 bg-slate-950 px-4 py-3">
			{#if isMultiChapter}
				<div class="flex flex-wrap items-center gap-1.5" aria-label="Story Cinema™ Chapters">
					{#each chapters as ch, cIdx (ch.id || cIdx)}
						<button
							type="button"
							onclick={() => selectChapter(cIdx, true)}
							aria-current={cIdx === chapterIdx ? 'true' : undefined}
							class="rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 {cIdx ===
							chapterIdx
								? 'border-rose-500/80 bg-rose-950/75 text-white'
								: 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700 hover:text-white'}"
						>
							Ch. {cIdx + 1} • {ch.title}
						</button>
					{/each}
				</div>
			{/if}
			{#if hasStarted && activeSlide?.caption}
				<p class="mt-2 text-xs leading-relaxed text-slate-300">
					{#if activeSlide.kicker}
						<strong class="text-rose-300">{activeSlide.kicker}:</strong>
					{/if}
					{activeSlide.caption}
				</p>
			{/if}
		</div>
	{/if}
</div>

<style>
	@keyframes erEmbedPushIn {
		0% {
			transform: scale(1.01) translate3d(0, 0, 0);
		}
		100% {
			transform: scale(1.08) translate3d(0, -1%, 0);
		}
	}
	@keyframes erEmbedPullOut {
		0% {
			transform: scale(1.08) translate3d(0, -1%, 0);
		}
		100% {
			transform: scale(1.01) translate3d(0, 0, 0);
		}
	}
	@keyframes erEmbedClimb {
		0% {
			transform: scale(1.075) translate3d(0, 2.2%, 0);
		}
		100% {
			transform: scale(1.02) translate3d(0, -2.1%, 0);
		}
	}
	@keyframes erEmbedDescend {
		0% {
			transform: scale(1.02) translate3d(0, -2.1%, 0);
		}
		100% {
			transform: scale(1.075) translate3d(0, 2.1%, 0);
		}
	}
	@keyframes erEmbedFloat {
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
	@keyframes erEmbedPanLeft {
		0% {
			transform: scale(1.07) translate3d(1.9%, -0.3%, 0);
		}
		100% {
			transform: scale(1.07) translate3d(-1.9%, 0.3%, 0);
		}
	}
	@keyframes erEmbedPanRight {
		0% {
			transform: scale(1.07) translate3d(-1.9%, 0.3%, 0);
		}
		100% {
			transform: scale(1.07) translate3d(1.9%, -0.3%, 0);
		}
	}
	@keyframes erEmbedDriftUpRight {
		0% {
			transform: scale(1.02) translate3d(-1.5%, 1.4%, 0);
		}
		100% {
			transform: scale(1.075) translate3d(1.5%, -1.4%, 0);
		}
	}

	.er-embed-motion-push-in {
		animation: erEmbedPushIn 18s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-embed-motion-pull-out {
		animation: erEmbedPullOut 18s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-embed-motion-climb {
		animation: erEmbedClimb 16s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-embed-motion-descend {
		animation: erEmbedDescend 17s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-embed-motion-float {
		animation: erEmbedFloat 22s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-embed-motion-pan-left {
		animation: erEmbedPanLeft 19s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-embed-motion-pan-right {
		animation: erEmbedPanRight 19s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-embed-motion-drift-up-right {
		animation: erEmbedDriftUpRight 18s ease-in-out infinite alternate;
		will-change: transform;
	}

	.er-embed-telecine-16x9-in-4x3 {
		position: absolute;
		top: 0;
		bottom: 0;
		left: -16.6667%;
		width: 133.3333%;
		height: 100%;
		max-width: none;
	}

	@keyframes erEmbedTelecinePanRight {
		0% {
			transform: scale(1.02) translate3d(10.8%, -0.2%, 0);
		}
		100% {
			transform: scale(1.02) translate3d(-10.8%, 0.2%, 0);
		}
	}
	@keyframes erEmbedTelecinePanLeft {
		0% {
			transform: scale(1.02) translate3d(-10.8%, 0.2%, 0);
		}
		100% {
			transform: scale(1.02) translate3d(10.8%, -0.2%, 0);
		}
	}
	@keyframes erEmbedTelecinePushRight {
		0% {
			transform: scale(1.01) translate3d(8.5%, 0, 0);
		}
		100% {
			transform: scale(1.065) translate3d(-8.5%, -0.4%, 0);
		}
	}
	@keyframes erEmbedTelecinePushLeft {
		0% {
			transform: scale(1.01) translate3d(-8.5%, 0, 0);
		}
		100% {
			transform: scale(1.065) translate3d(8.5%, -0.4%, 0);
		}
	}
	@keyframes erEmbedTelecinePullLeft {
		0% {
			transform: scale(1.065) translate3d(-8.5%, -0.4%, 0);
		}
		100% {
			transform: scale(1.01) translate3d(8.5%, 0, 0);
		}
	}
	@keyframes erEmbedTelecinePullRight {
		0% {
			transform: scale(1.065) translate3d(8.5%, -0.4%, 0);
		}
		100% {
			transform: scale(1.01) translate3d(-8.5%, 0, 0);
		}
	}

	.er-embed-telecine-pan-right {
		animation: erEmbedTelecinePanRight 16s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-embed-telecine-pan-left {
		animation: erEmbedTelecinePanLeft 16s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-embed-telecine-push-right {
		animation: erEmbedTelecinePushRight 17s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-embed-telecine-push-left {
		animation: erEmbedTelecinePushLeft 17s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-embed-telecine-pull-left {
		animation: erEmbedTelecinePullLeft 17s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-embed-telecine-pull-right {
		animation: erEmbedTelecinePullRight 17s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-embed-motion-paused {
		animation-play-state: paused;
	}
</style>
