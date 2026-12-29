<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * src/lib/components/ListeningStageModal.svelte — Full-Screen Story Cinema,
	 * True Fullscreen Theater, Screen Wake Lock & Sing-Along Listening Stage
	 * ============================================================================
	 * Plain-English Overview (100-Level Svelte 5, Accessibility & Media Guide):
	 *   What is the Listening Stage?
	 *     When a listener taps "Story Cinema" or "Sing Along" anywhere in The
	 *     Listening Room, this component opens an immersive theater uniting music,
	 *     16:9 synchronized story illustrations (or video clips), live frequency
	 *     metering, and auto-centered karaoke lyrics:
	 *
	 *   Key Capabilities & Accessibility Architecture:
	 *     1. Background Page Scroll Lock (Desktop & Mobile):
	 *        Locks `overflow: hidden` on `<html>` and `<body>` while Stage View is
	 *        open and restores prior scroll settings automatically on close, so
	 *        tall catalog pages underneath never show a phantom scrollbar.
	 *     2. Screen Sleep Prevention (Screen Wake Lock API):
	 *        Requests `navigator.wakeLock.request('screen')` ONLY while Stage View
	 *        is open AND music is actively playing (`player.isPlaying === true`).
	 *        The moment playback pauses, finishes, or Stage View closes, the lock
	 *        is released so phones and laptops sleep normally to save battery.
	 *     3. True Fullscreen Cinema Mode (`requestFullscreen` + iPhone Theater Mode):
	 *        Uses the browser Fullscreen API on Desktop, iPad, and Android, and
	 *        gracefully falls back to an edge-to-edge dark cinema theater canvas
	 *        on iPhone Safari / Home Screen PWAs—complete with optional live 2-line
	 *        sing-along subtitles over the bottom of the widescreen frame.
	 *     4. Video-Player Auto-Hiding Header, Hamburger Menu & Controls (3 Seconds):
	 *        Shows a clean single-row top header (clear of the iPhone Dynamic
	 *        Island) with Fullscreen, Hamburger Menu, and Exit buttons plus a
	 *        sleek bottom playback bar. After 3 seconds of active playback with no
	 *        pointer or keyboard activity, both bars slide smoothly out of view so
	 *        the slideshow and lyrics shine—reappearing immediately on any tap,
	 *        mouse movement, click, or keypress (with an optional "Keep Controls
	 *        on Screen" toggle in the menu and full keyboard/screen-reader access).
	 * ============================================================================
	 */

	import { tick } from 'svelte';
	import { pushState, replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { player, SOUND_PRESETS, STREAMING_QUALITY_MODES } from '#lib/player.svelte.js';
	import { listenerVault, getCompanionNovelInfo } from '#lib/listenerVault.svelte.js';
	import { getCuratedPlaylistBySlug } from '#lib/playlists.svelte.js';
	import { shareManager } from '#lib/share.svelte.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import VocalPauseDots from '#lib/components/VocalPauseDots.svelte';
	import PlanetariumDomePlaceholder from '#lib/components/PlanetariumDomePlaceholder.svelte';

	// How long (in milliseconds) active playback waits without input before sliding
	// the top header and bottom playback bars smoothly out of view.
	const AUTO_HIDE_DELAY_MS = 3000;

	// Active content tab inside the lyrics/story pane (`'lyrics'` or `'story'`)
	let stagePane = $state(/** @type {'lyrics' | 'story'} */ ('lyrics'));

	// Desktop/Stage visual mode:
	// - `'theater'`: Cinema Focus (16:9 front & center, side lyrics on desktop)
	// - `'cinema'`: Split Stage (balanced 50/50 16:9 Story Cinema + large lyrics on desktop)
	// - `'cover'`: Classic 1:1 Album Cover + large lyrics
	let visualMode = $state(/** @type {'theater' | 'cinema' | 'cover'} */ ('theater'));

	// Optional manual scene preview index (`null` = follow song timestamps automatically)
	let manualSlideOverrideIdx = $state(/** @type {number | null} */ (null));
	let lastTrackIdForSlides = '';

	// Fullscreen, Hamburger Menu, Subtitle Overlay & Auto-Hide Chrome State
	let isNativeFullscreen = $state(false);
	let isPseudoFullscreen = $state(false);
	let isFullscreenMode = $derived(isNativeFullscreen || isPseudoFullscreen);
	let showFullscreenSubtitles = $state(true);
	let isStageMenuOpen = $state(false);
	let controlsVisible = $state(true);
	let pinControlsVisible = $state(false);
	let isChromeFocused = $state(false);
	let isPointerHoveringChrome = $state(false);
	let isScrubbingStage = $state(false);
	let isScreenWakeLocked = $state(false);
	let isCompactLandscape = $state(false);

	// DOM element references for focus management, fullscreen, scrolling, and spectrum canvas
	let stageRootEl = $state(/** @type {HTMLElement | null} */ (null));
	let stageMenuBtnEl = $state(/** @type {HTMLButtonElement | null} */ (null));
	let stageExitBtnEl = $state(/** @type {HTMLButtonElement | null} */ (null));
	let stageMenuDrawerEl = $state(/** @type {HTMLElement | null} */ (null));
	let stageMenuCloseBtnEl = $state(/** @type {HTMLButtonElement | null} */ (null));
	let stageLyricsEl = $state(/** @type {HTMLElement | null} */ (null));
	let stageBottomBarEl = $state(/** @type {HTMLElement | null} */ (null));
	let chapterTimelineStripEl = $state(/** @type {HTMLElement | null} */ (null));
	let sceneTimelineStripEl = $state(/** @type {HTMLElement | null} */ (null));
	let visualizerCanvas = $state(/** @type {HTMLCanvasElement | null} */ (null));

	let prefersReducedMotion = $state(false);
	let lastScrolledTimelineId = '';

	// Internal timers & non-reactive lifecycle trackers
	/** @type {ReturnType<typeof setTimeout> | null} */
	let autoHideTimer = null;
	let lastMouseX = -1;
	let lastMouseY = -1;
	/** @type {HTMLElement | null} */
	let previousFocusedElement = null;
	let wasStageOpenForFocus = false;

	// Browser URL address-bar synchronization trackers (`?stage=1`)
	let wasStageOpenForUrl = false;
	let preStageReturnUrl = '';
	let didPushStageHistoryEntry = false;
	let closingStageFromPopstate = false;

	// Controls remain visible whenever paused, menu is open, pinned by user,
	// hovered by mouse, focused via keyboard, or actively scrubbing.
	let effectiveControlsVisible = $derived(
		controlsVisible ||
			pinControlsVisible ||
			!player.isPlaying ||
			isStageMenuOpen ||
			isChromeFocused ||
			isPointerHoveringChrome ||
			isScrubbingStage
	);

	/**
	 * Clears any pending 3-second auto-hide timer.
	 */
	function clearAutoHideTimer() {
		if (autoHideTimer !== null) {
			clearTimeout(autoHideTimer);
			autoHideTimer = null;
		}
	}

	/**
	 * Schedules the top header and bottom playback bar to slide out of view after
	 * 3 seconds of uninterrupted playback.
	 */
	function scheduleAutoHide() {
		clearAutoHideTimer();
		if (
			!player.isStageOpen ||
			!player.isPlaying ||
			pinControlsVisible ||
			isStageMenuOpen ||
			isChromeFocused ||
			isPointerHoveringChrome ||
			isScrubbingStage
		) {
			return;
		}
		autoHideTimer = setTimeout(() => {
			if (
				player.isStageOpen &&
				player.isPlaying &&
				!pinControlsVisible &&
				!isStageMenuOpen &&
				!isChromeFocused &&
				!isPointerHoveringChrome &&
				!isScrubbingStage
			) {
				controlsVisible = false;
			}
		}, AUTO_HIDE_DELAY_MS);
	}

	/**
	 * Reveals the top header and bottom playback bar immediately and restarts
	 * the 3-second inactivity countdown.
	 */
	function wakeStageControls() {
		controlsVisible = true;
		scheduleAutoHide();
	}

	/**
	 * Toggles the "Keep Controls on Screen" preference and saves it privately in the browser.
	 */
	function togglePinControlsVisible() {
		pinControlsVisible = !pinControlsVisible;
		if (pinControlsVisible) {
			controlsVisible = true;
			clearAutoHideTimer();
		} else {
			scheduleAutoHide();
		}
		if (typeof window !== 'undefined') {
			try {
				localStorage.setItem('rs_music_stage_pin_controls', pinControlsVisible ? '1' : '0');
			} catch {
				// Ignore storage quota errors
			}
		}
	}

	/**
	 * Toggles live karaoke subtitles in Fullscreen Cinema Mode and persists preference.
	 */
	function toggleFullscreenSubtitles() {
		showFullscreenSubtitles = !showFullscreenSubtitles;
		wakeStageControls();
		if (typeof window !== 'undefined') {
			try {
				localStorage.setItem('rs_music_stage_subtitles', showFullscreenSubtitles ? '1' : '0');
			} catch {
				// Ignore storage quota errors
			}
		}
	}

	/**
	 * Opens or closes the Stage Hamburger Menu with accessible focus handoff.
	 * @param {boolean} [forceState]
	 */
	function toggleStageMenu(forceState) {
		const next = typeof forceState === 'boolean' ? forceState : !isStageMenuOpen;
		isStageMenuOpen = next;
		if (next) {
			controlsVisible = true;
			clearAutoHideTimer();
			tick().then(() => {
				stageMenuCloseBtnEl?.focus({ preventScroll: true });
			});
		} else {
			scheduleAutoHide();
			tick().then(() => {
				stageMenuBtnEl?.focus({ preventScroll: true });
			});
		}
	}

	/**
	 * Enters or exits Fullscreen Cinema Mode:
	 *   - Uses the native browser Fullscreen API (`requestFullscreen`) on Desktop, iPad, and Android.
	 *   - Falls back cleanly to edge-to-edge dark Cinema Theater mode on iPhone Safari / Home Screen PWAs
	 *     where iOS restricts `div.requestFullscreen()`.
	 */
	async function toggleStageFullscreen() {
		if (typeof document === 'undefined') return;
		wakeStageControls();

		const docAny = /** @type {any} */ (document);
		const activeFsEl = document.fullscreenElement || docAny.webkitFullscreenElement || null;

		if (activeFsEl || isPseudoFullscreen) {
			isPseudoFullscreen = false;
			if (activeFsEl) {
				try {
					if (document.exitFullscreen) {
						await document.exitFullscreen();
					} else if (typeof docAny.webkitExitFullscreen === 'function') {
						docAny.webkitExitFullscreen();
					}
				} catch {
					// Ignore fullscreen exit errors
				}
			}
			return;
		}

		const elAny = /** @type {any} */ (stageRootEl);
		if (elAny && (elAny.requestFullscreen || elAny.webkitRequestFullscreen)) {
			try {
				if (elAny.requestFullscreen) {
					await elAny.requestFullscreen();
				} else {
					elAny.webkitRequestFullscreen();
				}
				return;
			} catch {
				// Fall through to iPhone / restricted-WebView immersive theater fullscreen
			}
		}

		isPseudoFullscreen = true;
	}

	/**
	 * Exits Stage View cleanly (dropping native Fullscreen first if active).
	 */
	function closeListeningStage() {
		isStageMenuOpen = false;
		isPseudoFullscreen = false;
		if (typeof document !== 'undefined') {
			const docAny = /** @type {any} */ (document);
			const activeFsEl = document.fullscreenElement || docAny.webkitFullscreenElement || null;
			if (activeFsEl) {
				try {
					if (document.exitFullscreen) {
						void document.exitFullscreen().catch(() => {});
					} else if (typeof docAny.webkitExitFullscreen === 'function') {
						docAny.webkitExitFullscreen();
					}
				} catch {
					// Ignore exit error
				}
			}
		}
		player.toggleStage(false);
	}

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
	 * Updates the browser address bar without triggering a page reload or interrupting audio.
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

	// EFFECT A: Synchronize browser URL address bar (`?stage=1`) on open, close, and track change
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
					preStageReturnUrl = canonicalTrackPath;
					didPushStageHistoryEntry = false;
				} else {
					preStageReturnUrl =
						`${window.location.pathname}${window.location.search}${window.location.hash}` || '/';
					didPushStageHistoryEntry = true;
					syncBrowserAddressBar('push', `${canonicalTrackPath}?stage=1`);
				}
			} else if (curPath !== normTrackPath || !hasStageParam) {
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

	// EFFECT B: Close Stage View cleanly when the listener presses the browser Back button
	$effect(() => {
		if (typeof window === 'undefined') return;
		const onPopState = () => {
			if (!player.isStageOpen || !didPushStageHistoryEntry) return;
			const hasStageParam =
				/[?&]stage=(1|true|yes|cinema|theater|split|cover)\b/i.test(window.location.search || '') ||
				window.location.hash.toLowerCase() === '#stage';
			if (!hasStageParam) {
				closingStageFromPopstate = true;
				closeListeningStage();
			}
		};
		window.addEventListener('popstate', onPopState);
		return () => window.removeEventListener('popstate', onPopState);
	});

	// EFFECT C: Lock background `<html>` and `<body>` scrolling whenever Stage View is open
	// so tall catalog pages behind the Stage never display or scroll a phantom scrollbar!
	$effect(() => {
		if (typeof document === 'undefined' || !player.isStageOpen) return;
		const htmlEl = document.documentElement;
		const bodyEl = document.body;
		const prevHtmlOverflow = htmlEl.style.overflow;
		const prevHtmlOverscroll = htmlEl.style.overscrollBehavior;
		const prevBodyOverflow = bodyEl.style.overflow;

		htmlEl.style.overflow = 'hidden';
		htmlEl.style.overscrollBehavior = 'none';
		bodyEl.style.overflow = 'hidden';

		return () => {
			htmlEl.style.overflow = prevHtmlOverflow;
			htmlEl.style.overscrollBehavior = prevHtmlOverscroll;
			bodyEl.style.overflow = prevBodyOverflow;
		};
	});

	// EFFECT D: Modal Focus Handoff & Restoration + Auto-Hide Reset on Open/Close
	$effect(() => {
		if (typeof document === 'undefined') return;
		if (player.isStageOpen && !wasStageOpenForFocus) {
			wasStageOpenForFocus = true;
			previousFocusedElement =
				document.activeElement instanceof HTMLElement ? document.activeElement : null;
			controlsVisible = true;
			isStageMenuOpen = false;
			tick().then(() => {
				stageExitBtnEl?.focus({ preventScroll: true });
				scheduleAutoHide();
			});
		} else if (!player.isStageOpen && wasStageOpenForFocus) {
			wasStageOpenForFocus = false;
			isStageMenuOpen = false;
			isPseudoFullscreen = false;
			isChromeFocused = false;
			isPointerHoveringChrome = false;
			clearAutoHideTimer();
			const toRestore = previousFocusedElement;
			previousFocusedElement = null;
			if (toRestore && typeof toRestore.focus === 'function') {
				tick().then(() => {
					try {
						toRestore.focus({ preventScroll: true });
					} catch {
						// Ignore detached node focus errors
					}
				});
			}
		}
	});

	// EFFECT E: Restart or pause the 3-second auto-hide timer whenever play/pause or menu states change
	$effect(() => {
		const isOpen = player.isStageOpen;
		const playing = player.isPlaying;
		const menuOpen = isStageMenuOpen;
		const pinned = pinControlsVisible;
		const focused = isChromeFocused;
		const hovered = isPointerHoveringChrome;
		const scrubbing = isScrubbingStage;

		if (!isOpen) {
			clearAutoHideTimer();
			return;
		}
		if (!playing || menuOpen || pinned || focused || hovered || scrubbing) {
			controlsVisible = true;
			clearAutoHideTimer();
		} else {
			scheduleAutoHide();
		}
		return () => clearAutoHideTimer();
	});

	// EFFECT F: Track native OS Fullscreen state (`fullscreenchange` / `webkitfullscreenchange`)
	$effect(() => {
		if (typeof document === 'undefined') return;
		const syncFs = () => {
			const docAny = /** @type {any} */ (document);
			const activeFsEl = document.fullscreenElement || docAny.webkitFullscreenElement || null;
			isNativeFullscreen = Boolean(activeFsEl);
			wakeStageControls();
		};
		document.addEventListener('fullscreenchange', syncFs);
		document.addEventListener('webkitfullscreenchange', syncFs);
		return () => {
			document.removeEventListener('fullscreenchange', syncFs);
			document.removeEventListener('webkitfullscreenchange', syncFs);
		};
	});

	// EFFECT G: Screen Wake Lock API (`navigator.wakeLock.request('screen')`)
	// Keeps the phone, tablet, or computer screen from dimming or locking ONLY while
	// Stage View is open AND playback is actively running—just like YouTube video playback!
	$effect(() => {
		if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
		const shouldHoldWakeLock = player.isStageOpen && player.isPlaying;
		const navAny = /** @type {any} */ (navigator);
		if (!shouldHoldWakeLock || !navAny.wakeLock?.request) {
			isScreenWakeLocked = false;
			return;
		}

		let cancelled = false;
		/** @type {any} */
		let sentinel = null;

		const acquireWakeLock = async () => {
			if (cancelled || sentinel || document.visibilityState !== 'visible') return;
			try {
				const lock = await navAny.wakeLock.request('screen');
				if (cancelled) {
					await lock.release().catch(() => {});
					return;
				}
				sentinel = lock;
				isScreenWakeLocked = true;
				lock.addEventListener('release', () => {
					if (sentinel === lock) {
						sentinel = null;
						isScreenWakeLocked = false;
					}
				});
			} catch {
				// Gracefully ignore when browser denies wake lock (e.g. Low Power Mode on battery-saver OS)
				isScreenWakeLocked = false;
			}
		};

		const handleVisibilityChange = () => {
			if (!cancelled && document.visibilityState === 'visible') {
				void acquireWakeLock();
			}
		};

		void acquireWakeLock();
		document.addEventListener('visibilitychange', handleVisibilityChange);

		return () => {
			cancelled = true;
			document.removeEventListener('visibilitychange', handleVisibilityChange);
			isScreenWakeLocked = false;
			if (sentinel) {
				const toRelease = sentinel;
				sentinel = null;
				void toRelease.release().catch(() => {});
			}
		};
	});

	/**
	 * Updates and persists the listener's preferred Stage visual layout mode.
	 * @param {'theater' | 'cinema' | 'cover'} mode
	 */
	function setStageVisualMode(mode) {
		visualMode = mode;
		wakeStageControls();
		if (typeof window !== 'undefined') {
			try {
				localStorage.setItem('rs_music_stage_visual_mode', mode);
			} catch {
				// Ignore storage quota errors
			}
		}
	}

	// Restore saved Stage preferences (`visualMode`, `pinControlsVisible`, `showFullscreenSubtitles`)
	$effect(() => {
		if (typeof window === 'undefined') return;
		try {
			const savedMode = localStorage.getItem('rs_music_stage_visual_mode');
			if (savedMode === 'theater' || savedMode === 'cinema' || savedMode === 'cover') {
				visualMode = savedMode;
			}
			pinControlsVisible = localStorage.getItem('rs_music_stage_pin_controls') === '1';
			const savedSubs = localStorage.getItem('rs_music_stage_subtitles');
			if (savedSubs === '0') showFullscreenSubtitles = false;
		} catch {
			// Defaults remain active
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
				((Array.isArray(player.currentTrack?.stageMedia) &&
					player.currentTrack.stageMedia.length > 0) ||
					Boolean(player.currentTrack?.domeProjectionScene))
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
	let availableStageShows = $derived(
		Array.isArray(player.currentTrack?.stageShows) && player.currentTrack.stageShows.length > 1
			? player.currentTrack.stageShows
			: []
	);
	let showStageVersionPicker = $derived(
		availableStageShows.length > 1 && !player.currentTrack?.isStoryCinemaMovie
	);

	/**
	 * Switches between alternate Story Cinema slideshows on the current song in real time,
	 * waking the auto-hiding Stage header so controls stay visible while comparing versions.
	 * @param {string} showId
	 */
	function switchStageShowVersion(showId) {
		if (player.selectStageShow(showId)) {
			manualSlideOverrideIdx = null;
		}
		wakeStageControls();
	}

	// Eagerly preload and decode Story Cinema plates when Stage opens or song changes
	$effect(() => {
		if (stageMediaCues.length > 0) {
			player.precacheStageMedia(stageMediaCues);
		}
	});

	let hasStoryCinema = $derived(stageMediaCues.length > 0);
	let domeProjectionScene = $derived(String(player.currentTrack?.domeProjectionScene || '').trim());
	let domeProjectionCaption = $derived(
		String(player.currentTrack?.domeProjectionCaption || '').trim()
	);
	let hasDomePlaceholder = $derived(!hasStoryCinema && domeProjectionScene.length > 0);
	let hasWidescreenStageVisual = $derived(hasStoryCinema || hasDomePlaceholder);
	let isTrackWorkInProgress = $derived(
		Boolean(player.currentTrack?.storyCinemaWip || player.currentTrack?.isWorkInProgressMovie)
	);
	let planetariumDomeShowUrl = $derived.by(() => {
		const albSlug = String(player.currentTrack?.albumSlug || '');
		const chNum = Number(player.currentTrack?.track || 1);
		if (albSlug === '2003-sanctuary-zero-g') {
			return `https://planetarium.raggiesoft.com/dome/sanctuary-zero-g?chapter=${chNum}`;
		}
		if (albSlug === '2003-mile-marker-98') {
			return `https://planetarium.raggiesoft.com/dome/mile-marker-98?chapter=${chNum}`;
		}
		return '';
	});

	// Build the ordered list of Story Cinema chapters across the active playback queue so
	// multi-song Story Cinema playlists, live albums, and Planetarium Work-in-Progress
	// features play and navigate like one continuous slideshow movie (including chapters
	// currently displaying the Planetarium Dome Theater preview while being built)!
	let storyCinemaChapters = $derived.by(() => {
		const q = Array.isArray(player.queue) ? player.queue : [];
		/** @type {Array<{ queueIndex: number, chapterNum: number, shortTitle: string, pageCount: number, isDomePlaceholder: boolean, track: any }>} */
		const chapters = [];
		for (let i = 0; i < q.length; i++) {
			const item = q[i];
			const pages = Array.isArray(item?.stageMedia) ? item.stageMedia.length : 0;
			const hasDome = Boolean(item?.domeProjectionScene);
			if (pages > 0 || hasDome) {
				const rawNum = Number(item.chapterNumber || 0);
				chapters.push({
					queueIndex: i,
					chapterNum: rawNum > 0 ? rawNum : chapters.length + 1,
					shortTitle:
						item.chapterShortTitle ||
						musicI18n.trackTitle(item) ||
						item.title ||
						`Chapter ${chapters.length + 1}`,
					pageCount: pages,
					isDomePlaceholder: pages === 0 && hasDome,
					track: item
				});
			}
		}
		return chapters;
	});

	let activeCinemaChapterPos = $derived(
		storyCinemaChapters.findIndex((c) => c.queueIndex === player.currentIndex)
	);
	let activeCinemaChapter = $derived(
		activeCinemaChapterPos >= 0 ? storyCinemaChapters[activeCinemaChapterPos] : null
	);
	let isMultiChapterCinema = $derived(storyCinemaChapters.length > 1);
	let totalStoryCinemaPages = $derived(
		storyCinemaChapters.reduce((sum, ch) => sum + ch.pageCount, 0)
	);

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

	// Resolve active slideshow edition (`stageShows`) and viewport aspect ratio (`16:9` vs `4:3`).
	// When `isFourByThreeStage` is active over a `16:9` source image (`sourceAspect !== '4:3'`),
	// Story Cinema activates Live Telecine 4:3 Pan & Scan—gliding the 4:3 CRT television viewport
	// horizontally across the full unclipped 16:9 frame on the GPU compositor!
	let activeStageShow = $derived.by(() => {
		if (availableStageShows.length === 0) return null;
		const desiredId = String(player.currentTrack?.activeStageShowId || '').trim();
		return availableStageShows.find((s) => s.id === desiredId) || availableStageShows[0] || null;
	});

	let activeStageAspect = $derived(
		String(
			activeSlide?.aspect ||
				activeStageShow?.aspect ||
				player.currentTrack?.stageAspect ||
				'16:9'
		).trim()
	);

	let isFourByThreeStage = $derived(activeStageAspect === '4:3');

	/**
	 * Returns true when a slide is a 16:9 widescreen plate playing inside a 4:3 Pan & Scan
	 * viewport (as opposed to an already pre-cropped native `sourceAspect: '4:3'` file).
	 * @param {Record<string, any> | null | undefined} slide
	 */
	function isTelecine16x9Slide(slide) {
		if (!isFourByThreeStage) return false;
		const srcAspect = String(
			slide?.sourceAspect || activeStageShow?.sourceAspect || '16:9'
		).trim();
		return srcAspect !== '4:3';
	}

	let isShowingCinemaFrame = $derived(
		hasWidescreenStageVisual && (visualMode === 'theater' || visualMode === 'cinema')
	);
	let isCinemaFocusMode = $derived(hasWidescreenStageVisual && visualMode === 'theater');

	// Dynamic vertical height reserve (in `rem`) for non-fullscreen Desktop (`lg:`) Stage View
	// so the 16:9 / 4:3 Story Cinema frame + optional Slideshow/Chapter/Page strips + Story Beat
	// card ALWAYS fit cleanly between the visible top header bar and bottom transport deck!
	let desktopCinemaReserveRem = $derived(
		13.5 +
			5.25 +
			(showStageVersionPicker ? 2.65 : 0) +
			(isMultiChapterCinema ? 2.55 : 0) +
			(stageMediaCues.length > 1 ? 2.55 : 0)
	);

	const FALLBACK_STAGE_MOTION_CYCLE = [
		'push-in',
		'pan-right',
		'pull-out',
		'pan-left',
		'float',
		'drift-up-right'
	];

	/**
	 * Maps a Story Cinema cue's `motion` field to its GPU-accelerated CSS `@keyframes` class.
	 * When `telecineMode` is true (a 16:9 frame inside a 4:3 CRT viewport), uses wide-travel
	 * horizontal telecine Pan & Scan keyframes so the 4:3 TV window sweeps smoothly across
	 * the left and right wings of the 16:9 artwork without ever clipping to black.
	 * @param {Record<string, any> | null | undefined} slide
	 * @param {number} sIdx
	 * @param {boolean} [telecineMode]
	 * @returns {string}
	 */
	function resolveSlideMotionClass(slide, sIdx, telecineMode = false) {
		// Multi-phase shots (e.g. 3-phase VHS intro: Phase 1 PLAY ▶ + Chyron -> Phase 2 Chyron ->
		// Phase 3 Clean VHS) lock all sibling cues in the same `phaseGroup` to the group root's
		// exact motion preset so the camera glides continuously with zero reset when overlays fade!
		let targetSlide = slide;
		let targetIdx = sIdx;
		const group = String(slide?.phaseGroup || '').trim();
		if (group) {
			const rootIdx = stageMediaCues.findIndex((c) => String(c?.phaseGroup || '').trim() === group);
			if (rootIdx >= 0) {
				targetSlide = stageMediaCues[rootIdx];
				targetIdx = rootIdx;
			}
		}
		const raw = String(targetSlide?.motion || '')
			.trim()
			.toLowerCase();
		if (telecineMode) {
			if (raw === 'pan-left' || raw === 'telecine-left') return 'er-stage-telecine-pan-left';
			if (raw === 'pan-right' || raw === 'telecine-right') return 'er-stage-telecine-pan-right';
			if (raw === 'push-in' || raw === 'climb') {
				return targetIdx % 2 === 0 ? 'er-stage-telecine-push-right' : 'er-stage-telecine-push-left';
			}
			if (raw === 'pull-out' || raw === 'descend') {
				return targetIdx % 2 === 0 ? 'er-stage-telecine-pull-left' : 'er-stage-telecine-pull-right';
			}
			return targetIdx % 2 === 0 ? 'er-stage-telecine-pan-right' : 'er-stage-telecine-pan-left';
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
		return `er-stage-motion-${preset}`;
	}

	/**
	 * Returns true when `slide` is either currently visible OR shares the active slide's
	 * `phaseGroup`—keeping all phases of a multi-phase shot pixel-synchronized in real time!
	 * @param {Record<string, any> | null | undefined} slide
	 * @param {number} sIdx
	 */
	function isSlideMotionRunning(slide, sIdx) {
		if (sIdx === activeSlideIdx) return true;
		const activeGroup = String(activeSlide?.phaseGroup || '').trim();
		return Boolean(activeGroup && String(slide?.phaseGroup || '').trim() === activeGroup);
	}

	// Keep the active chapter pill centered in the horizontal chapter strip
	$effect(() => {
		const pos = activeCinemaChapterPos;
		if (pos < 0 || !chapterTimelineStripEl || isFullscreenMode) return;
		const pill = /** @type {HTMLElement | null} */ (
			chapterTimelineStripEl.querySelector(`[data-stage-chapter-pill="${pos}"]`)
		);
		if (!pill) return;
		const targetLeft = Math.max(
			0,
			pill.offsetLeft - chapterTimelineStripEl.clientWidth / 2 + pill.clientWidth / 2
		);
		chapterTimelineStripEl.scrollTo({
			left: targetLeft,
			behavior: prefersReducedMotion ? 'auto' : 'smooth'
		});
	});

	// Keep the active timestamp page pill centered in the horizontal page strip
	$effect(() => {
		const idx = activeSlideIdx;
		if (idx < 0 || !sceneTimelineStripEl || isFullscreenMode) return;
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
	 * Jumps directly to a specific Chapter (`queueIdx`) and Page (`targetPageIdx`) inside
	 * a multi-chapter Story Cinema movie while keeping Stage View open and playing seamlessly.
	 *
	 * @param {number} queueIdx
	 * @param {number} [targetPageIdx=0]
	 */
	function jumpToCinemaChapter(queueIdx, targetPageIdx = 0) {
		if (queueIdx < 0 || queueIdx >= player.queue.length) return;
		const targetTrack = player.queue[queueIdx];
		if (!targetTrack) return;
		manualSlideOverrideIdx = null;
		const targetCues = Array.isArray(targetTrack.stageMedia) ? targetTrack.stageMedia : [];
		const clampedPage =
			targetCues.length > 0 ? Math.max(0, Math.min(targetCues.length - 1, targetPageIdx)) : 0;
		const targetSec = Number(targetCues[clampedPage]?.start || 0);

		if (queueIdx === player.currentIndex) {
			player.seek(targetSec);
			if (!player.isPlaying) player.play();
		} else {
			player.currentIndex = queueIdx;
			player.loadTrack(targetTrack, true, true);
			if (targetSec > 0) {
				setTimeout(() => player.seek(targetSec), 90);
			}
		}
		wakeStageControls();
	}

	/**
	 * Steps manually forward/backward across Story Cinema pages—and when playing a
	 * multi-chapter Story Cinema movie, turns seamlessly into the next or previous Chapter!
	 * @param {number} delta
	 */
	function stepCinemaSlide(delta) {
		if (stageMediaCues.length === 0) {
			if (isMultiChapterCinema && activeCinemaChapterPos >= 0) {
				if (delta > 0 && activeCinemaChapterPos + 1 < storyCinemaChapters.length) {
					jumpToCinemaChapter(storyCinemaChapters[activeCinemaChapterPos + 1].queueIndex, 0);
				} else if (delta < 0 && activeCinemaChapterPos > 0) {
					const prevCh = storyCinemaChapters[activeCinemaChapterPos - 1];
					jumpToCinemaChapter(prevCh.queueIndex, Math.max(0, prevCh.pageCount - 1));
				}
			}
			return;
		}
		const base = activeSlideIdx >= 0 ? activeSlideIdx : 0;
		const nextIdx = base + delta;

		if (isMultiChapterCinema && activeCinemaChapterPos >= 0) {
			if (nextIdx >= stageMediaCues.length && activeCinemaChapterPos + 1 < storyCinemaChapters.length) {
				const nextChapter = storyCinemaChapters[activeCinemaChapterPos + 1];
				jumpToCinemaChapter(nextChapter.queueIndex, 0);
				return;
			}
			if (nextIdx < 0 && activeCinemaChapterPos > 0) {
				const prevChapter = storyCinemaChapters[activeCinemaChapterPos - 1];
				jumpToCinemaChapter(prevChapter.queueIndex, Math.max(0, prevChapter.pageCount - 1));
				return;
			}
		}

		if (stageMediaCues.length <= 1) return;
		manualSlideOverrideIdx = (nextIdx + stageMediaCues.length) % stageMediaCues.length;
		wakeStageControls();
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
		wakeStageControls();
	}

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
	 * Hands off a chapter scene link natively to desktop `BookReader` when running inside
	 * WebView2, or opens `books.raggiesoft.com` cleanly in a browser tab.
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

	let activeStagePlaylist = $derived(
		player.currentTrack?.playlistSlug
			? getCuratedPlaylistBySlug(player.currentTrack.playlistSlug)
			: null
	);

	/**
	 * Opens the Share dialog for the current song/scene (exiting native OS fullscreen first
	 * if active so the app-level Share modal renders cleanly above Stage View).
	 */
	async function openStageShareDialog() {
		isStageMenuOpen = false;
		if (typeof document !== 'undefined' && document.fullscreenElement) {
			try {
				await document.exitFullscreen();
			} catch {
				// Ignore fullscreen exit errors
			}
		}
		shareManager.openForTrack(player.currentTrack, undefined, {
			preferStage: true,
			showId: player.currentTrack?.activeStageShowId || null,
			activeSceneNumber: hasStoryCinema && activeSlideIdx >= 0 ? activeSlideIdx + 1 : null,
			activeTimestampSeconds: player.currentTime >= 3 ? Math.floor(player.currentTime) : null
		});
	}

	/**
	 * Opens the Share dialog for the active multi-chapter Story Cinema Movie playlist
	 * (`/playlists/[slug]` and `/playlists/[slug]?stage=1`).
	 */
	async function openStagePlaylistShareDialog() {
		if (!activeStagePlaylist) return;
		isStageMenuOpen = false;
		if (typeof document !== 'undefined' && document.fullscreenElement) {
			try {
				await document.exitFullscreen();
			} catch {
				// Ignore fullscreen exit errors
			}
		}
		shareManager.openForPlaylist(activeStagePlaylist, {
			preferStage: true,
			chapterNumber: activeCinemaChapter?.chapterNum || null
		});
	}

	// EFFECT 1: Observe OS `prefers-reduced-motion` and compact landscape phone orientation
	$effect(() => {
		if (typeof window === 'undefined' || !window.matchMedia) return;
		const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
		const landscapeMq = window.matchMedia('(max-height: 520px) and (orientation: landscape)');
		prefersReducedMotion = motionMq.matches;
		isCompactLandscape = landscapeMq.matches;

		const onMotion = (/** @type {MediaQueryListEvent} */ e) => {
			prefersReducedMotion = e.matches;
		};
		const onLandscape = (/** @type {MediaQueryListEvent} */ e) => {
			isCompactLandscape = e.matches;
		};

		motionMq.addEventListener('change', onMotion);
		landscapeMq.addEventListener('change', onLandscape);
		return () => {
			motionMq.removeEventListener('change', onMotion);
			landscapeMq.removeEventListener('change', onLandscape);
		};
	});

	// EFFECT 2: Auto-center the active sing-along lyric line inside the VISIBLE unobstructed
	// portion of `stageLyricsEl` using `getBoundingClientRect()` (never `row.offsetTop`, which
	// measures relative to the outer modal root and buried active lines beneath the album cover
	// and `Sing-Along Lyrics` / `Story & Booklet` tabs on mobile!).
	$effect(() => {
		const isOpen = player.isStageOpen;
		const fs = isFullscreenMode;
		const pane = stagePane;
		const container = stageLyricsEl;
		const trackId = player.currentTrack?.id || '';
		// Also re-evaluate when visualMode or landscape layout changes
		void visualMode;
		void isCompactLandscape;

		if (!isOpen || fs || pane !== 'lyrics' || !container) {
			lastScrolledTimelineId = '';
			return;
		}
		const activeItem = player.lyricPlaybackState.activeItem;
		const activeId = activeItem ? activeItem.id : '';
		const scrollKey = `${trackId}:${pane}:${visualMode}:${isCompactLandscape ? 'land' : 'port'}:${activeId}`;
		if (activeId && scrollKey !== lastScrolledTimelineId) {
			lastScrolledTimelineId = scrollKey;
			const scrollRowIntoCenter = () => {
				const row = container.querySelector(`#stage-timeline-${activeId}`);
				if (row instanceof HTMLElement) {
					const containerRect = container.getBoundingClientRect();
					const rowRect = row.getBoundingClientRect();
					const rowTopInScroll = rowRect.top - containerRect.top + container.scrollTop;
					const rowHeight = Math.max(24, rowRect.height || row.clientHeight);

					// Account for the floating bottom playback deck (`stageBottomBarEl`) overlaying
					// the bottom of `stageLyricsEl` so the active sung lyric always sits dead-center
					// in the open space BETWEEN the `Sing-Along Lyrics` tabs and the bottom player card!
					const barHeight =
						stageBottomBarEl && typeof window !== 'undefined' && window.innerWidth < 1024
							? Math.min(container.clientHeight * 0.48, stageBottomBarEl.offsetHeight || 0)
							: stageBottomBarEl && effectiveControlsVisible
								? Math.max(
										0,
										Math.min(
											container.clientHeight * 0.45,
											containerRect.bottom - stageBottomBarEl.getBoundingClientRect().top
										)
									)
								: 0;
					const visibleWindowHeight = Math.max(110, container.clientHeight - barHeight);
					const targetTop = rowTopInScroll - visibleWindowHeight / 2 + rowHeight / 2;

					container.scrollTo({
						top: Math.max(0, targetTop),
						behavior: prefersReducedMotion ? 'auto' : 'smooth'
					});
				}
			};
			tick().then(() => {
				if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
					window.requestAnimationFrame(scrollRowIntoCenter);
				} else {
					scrollRowIntoCenter();
				}
			});
		}
	});

	// EFFECT 3: Draw real 24-band song spectrum visualizer when Stage transport bar is mounted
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

			const gap = 3;
			const barWidth = Math.max(2.5, (w - gap * (barCount - 1)) / barCount);
			const hasLiveBins = !prefersReducedMotion && player.sampleVisualizerBins(bins);
			phase += 0.045;

			for (let i = 0; i < barCount; i++) {
				let ratio;
				if (prefersReducedMotion || !player.isPlaying) {
					const centerDist = Math.abs(i - (barCount - 1) / 2) / (barCount / 2);
					ratio = 0.18 + (1 - centerDist) * 0.24;
				} else if (hasLiveBins) {
					ratio = Math.max(0.12, (bins[i] || 0) / 255);
				} else {
					ratio =
						0.22 + 0.32 * Math.sin(phase + i * 0.42) * Math.cos(phase * 0.65 - i * 0.19) + 0.18;
				}

				const barHeight = Math.max(4, Math.min(h - 2, ratio * (h - 4)));
				const x = i * (barWidth + gap);
				const y = h - barHeight;

				const grad = ctx.createLinearGradient(0, y, 0, h);
				grad.addColorStop(0, 'rgba(96, 165, 250, 0.96)');
				grad.addColorStop(1, 'rgba(59, 130, 246, 0.34)');
				ctx.fillStyle = grad;
				ctx.beginPath();
				ctx.roundRect(x, y, barWidth, barHeight, 2.5);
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
	 * Returns visible, enabled focusable elements within `container` for modal focus trapping.
	 * @param {HTMLElement | null} container
	 * @returns {HTMLElement[]}
	 */
	function collectFocusableElements(container) {
		if (!container) return [];
		const nodes = container.querySelectorAll(
			'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
		);
		/** @type {HTMLElement[]} */
		const list = [];
		for (const node of nodes) {
			if (!(node instanceof HTMLElement)) continue;
			if (node.closest('[inert]')) continue;
			const style = window.getComputedStyle(node);
			if (style.display === 'none' || style.visibility === 'hidden') continue;
			list.push(node);
		}
		return list;
	}

	/**
	 * Handles keyboard accessibility across Stage View:
	 *   - Wakes auto-hidden controls immediately on any keypress so focus is always visible.
	 *   - Traps `Tab` / `Shift+Tab` inside the Stage modal (or open Hamburger drawer).
	 *   - `Escape` closes the Hamburger menu first, exits Fullscreen second, or closes Stage View.
	 *   - `F` toggles Fullscreen, `C` toggles Fullscreen Subtitles, `[` / `]` step scenes.
	 *
	 * @param {KeyboardEvent} e
	 */
	function handleStageKeydown(e) {
		if (!player.isStageOpen) return;

		// Wake controls immediately before focus moves so keyboard users never see invisible focus
		if (!controlsVisible) {
			controlsVisible = true;
		}
		scheduleAutoHide();

		if (e.key === 'Escape') {
			e.preventDefault();
			if (isStageMenuOpen) {
				toggleStageMenu(false);
				return;
			}
			if (isPseudoFullscreen) {
				isPseudoFullscreen = false;
				return;
			}
			closeListeningStage();
			return;
		}

		if (e.key === 'Tab') {
			const trapScope = isStageMenuOpen && stageMenuDrawerEl ? stageMenuDrawerEl : stageRootEl;
			const focusables = collectFocusableElements(trapScope);
			if (focusables.length > 0) {
				const first = focusables[0];
				const last = focusables[focusables.length - 1];
				const active = document.activeElement;
				if (e.shiftKey) {
					if (active === first || !trapScope?.contains(active)) {
						e.preventDefault();
						last.focus();
					}
				} else if (active === last || !trapScope?.contains(active)) {
					e.preventDefault();
					first.focus();
				}
			}
			return;
		}

		// Ignore single-letter shortcuts if typing inside a form input
		const targetTag = e.target instanceof HTMLElement ? e.target.tagName.toLowerCase() : '';
		if (targetTag === 'input' || targetTag === 'textarea' || targetTag === 'select') {
			return;
		}
		if (e.metaKey || e.ctrlKey || e.altKey) return;

		if (e.key === 'f' || e.key === 'F') {
			e.preventDefault();
			void toggleStageFullscreen();
		} else if ((e.key === 'c' || e.key === 'C') && isFullscreenMode) {
			e.preventDefault();
			toggleFullscreenSubtitles();
				} else if (e.key === '[' && (stageMediaCues.length > 1 || isMultiChapterCinema)) {
			e.preventDefault();
			stepCinemaSlide(-1);
		} else if (e.key === ']' && (stageMediaCues.length > 1 || isMultiChapterCinema)) {
			e.preventDefault();
			stepCinemaSlide(1);
		}
	}

	/**
	 * Wakes controls on genuine desktop mouse movement (> 4px delta so micro-jitter never blocks auto-hide).
	 * Touch devices toggle/wake via explicit tap (`handleStageSurfaceClick`) so touch events never conflict!
	 * @param {PointerEvent} e
	 */
	function handleStagePointerMove(e) {
		if (e.pointerType !== 'mouse') return;
		const dx = e.clientX - lastMouseX;
		const dy = e.clientY - lastMouseY;
		if (lastMouseX >= 0 && Math.hypot(dx, dy) < 4) return;
		lastMouseX = e.clientX;
		lastMouseY = e.clientY;
		wakeStageControls();
	}

	/**
	 * Video-player tap/click handler on non-button Stage surfaces (e.g., the 16:9 artwork frame):
	 *   - If controls are hidden, tapping wakes them immediately for 3 seconds.
	 *   - If controls are visible and music is actively playing, tapping empty artwork dismisses
	 *     the overlay bars right away (just like YouTube & Apple TV).
	 * @param {MouseEvent} e
	 */
	function handleCinemaFrameSurfaceClick(e) {
		const target = /** @type {HTMLElement | null} */ (e.target);
		if (target?.closest('button, a, input, [role="tab"]')) {
			wakeStageControls();
			return;
		}
		if (!effectiveControlsVisible) {
			wakeStageControls();
		} else if (player.isPlaying && !pinControlsVisible && !isStageMenuOpen) {
			clearAutoHideTimer();
			controlsVisible = false;
		}
	}

	/**
	 * Wakes controls if the listener taps anywhere on the Stage container while controls are hidden.
	 * @param {MouseEvent} e
	 */
	function handleStageBackgroundClick(e) {
		if (!effectiveControlsVisible) {
			const target = /** @type {HTMLElement | null} */ (e.target);
			if (!target?.closest('[data-cinema-tap-toggle]')) {
				wakeStageControls();
			}
		}
	}

	/**
	 * Tracks whether keyboard focus currently sits inside the top header or bottom transport bar
	 * so auto-hide NEVER slides a bar away from under an active keyboard focus ring!
	 * @param {FocusEvent} e
	 */
	function handleChromeFocusIn(e) {
		if (e.currentTarget instanceof HTMLElement) {
			isChromeFocused = true;
			controlsVisible = true;
			clearAutoHideTimer();
		}
	}

	/**
	 * Clears `isChromeFocused` when focus leaves the floating chrome bars.
	 * @param {FocusEvent} e
	 */
	function handleChromeFocusOut(e) {
		const bar = e.currentTarget;
		const next = e.relatedTarget;
		if (bar instanceof HTMLElement && next instanceof Node && bar.contains(next)) {
			return;
		}
		isChromeFocused = false;
		scheduleAutoHide();
	}
</script>

<svelte:window onkeydown={handleStageKeydown} />

{#if player.isStageOpen}
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<div
		bind:this={stageRootEl}
		tabindex="-1"
		onpointermove={handleStagePointerMove}
		onclick={handleStageBackgroundClick}
		class="fixed inset-0 z-[1100] flex h-[100dvh] w-full flex-col overflow-hidden bg-slate-950 text-slate-100 select-none focus:outline-none {isFullscreenMode
			? 'er-cinema-dark-scope'
			: ''} {isFullscreenMode && !effectiveControlsVisible ? 'cursor-none' : ''}"
		role="dialog"
		aria-modal="true"
		aria-labelledby="listening-stage-heading"
	>
		<!--
			Screen-Reader & Switch-Control Wake Button (Visible on Focus when Controls are Auto-Hidden):
			Ensures iOS VoiceOver / Android TalkBack swipe navigation (which does not fire `keydown`)
			can always reveal the playback header and transport controls with a single activation.
		-->
		{#if !effectiveControlsVisible}
			<button
				type="button"
				onclick={wakeStageControls}
				class="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:min-h-11 focus:rounded-xl focus:border focus:border-blue-400 focus:bg-slate-900 focus:px-4 focus:py-2.5 focus:text-xs focus:font-bold focus:text-white focus:shadow-2xl"
			>
				Show Stage Controls
			</button>
		{/if}

		<!-- =====================================================================
		     1. FLOATING AUTO-HIDING TOP HEADER + HAMBURGER BAR (3-Second Slide-Out)
		     =====================================================================
		     Single sleek row offset safely below the iPhone Dynamic Island via
		     `.er-stage-safe-top-bar`. Slides smoothly upward (`-translate-y-full`)
		     after 3 seconds of active playback and glides back in on tap/mouse/key.
		-->
		<div
			role="toolbar"
			aria-label="Stage header controls"
			tabindex="-1"
			inert={!effectiveControlsVisible ? true : undefined}
			onpointerenter={(e) => {
				if (e.pointerType === 'mouse') isPointerHoveringChrome = true;
			}}
			onpointerleave={(e) => {
				if (e.pointerType === 'mouse') {
					isPointerHoveringChrome = false;
					scheduleAutoHide();
				}
			}}
			onfocusin={handleChromeFocusIn}
			onfocusout={handleChromeFocusOut}
			class="er-stage-safe-top-bar absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 border-b border-slate-800/90 bg-slate-900/92 pb-2.5 shadow-lg backdrop-blur-xl transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none sm:px-6 {effectiveControlsVisible
				? 'translate-y-0 opacity-100'
				: 'pointer-events-none -translate-y-full opacity-0'}"
		>
			<!-- Left Identity & Active Scene Counter -->
			<div class="flex min-w-0 items-center gap-2">
				<span
					class="inline-flex h-2.5 w-2.5 shrink-0 rounded-full {player.isPlaying
						? 'bg-emerald-400'
						: 'bg-slate-500'}"
					aria-hidden="true"
				></span>
				<span class="truncate text-xs font-extrabold tracking-wider text-blue-300 uppercase">
					{#if isFullscreenMode}
						{#if isMultiChapterCinema && activeCinemaChapter}
							Chapter {activeCinemaChapter.chapterNum}: {activeCinemaChapter.shortTitle}
						{:else}
							{musicI18n.trackTitle(player.currentTrack) || 'Story Cinema'}
						{/if}
					{:else if hasStoryCinema && activeSlideIdx >= 0}
						{#if isMultiChapterCinema && activeCinemaChapter}
							Chapter {activeCinemaChapter.chapterNum} of {storyCinemaChapters.length} &bull; Page {activeSlideIdx +
								1} of {stageMediaCues.length}
						{:else}
							Page {activeSlideIdx + 1} of {stageMediaCues.length}
						{/if}
					{:else if hasDomePlaceholder}
						{#if isMultiChapterCinema && activeCinemaChapter}
							Chapter {activeCinemaChapter.chapterNum} of {storyCinemaChapters.length} &bull; Dome Preview (Being Built)
						{:else}
							Planetarium Dome Preview &bull; Scene Being Built
						{/if}
					{:else}
						Listening Stage
					{/if}
				</span>
				{#if isTrackWorkInProgress && !isFullscreenMode}
					<span
						class="hidden shrink-0 rounded-full border border-dashed border-amber-400/75 bg-amber-950/75 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 sm:inline-block"
					>
						Work in Progress
					</span>
				{/if}
				{#if hasStoryCinema && isFullscreenMode && activeSlideIdx >= 0}
					<span
						class="hidden shrink-0 rounded-full border border-rose-500/50 bg-rose-950/80 px-2.5 py-0.5 font-mono text-[11px] font-bold text-rose-200 sm:inline-block"
					>
						{#if isMultiChapterCinema && activeCinemaChapter}
							Ch. {activeCinemaChapter.chapterNum}/{storyCinemaChapters.length} &bull; Page {activeSlideIdx +
								1}/{stageMediaCues.length}
						{:else}
							Page {activeSlideIdx + 1} / {stageMediaCues.length}
						{/if}
					</span>
				{:else if hasDomePlaceholder && isFullscreenMode}
					<span
						class="hidden shrink-0 rounded-full border border-dashed border-amber-400/75 bg-amber-950/80 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 sm:inline-block"
					>
						Dome Preview &bull; Scene Being Built
					</span>
				{/if}
				{#if isHqAlbum && !isFullscreenMode}
					<span
						class="hidden shrink-0 rounded-full border border-amber-500/50 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 xl:inline-block"
					>
						High-Quality Studio Audio
					</span>
				{/if}
				{#if musicI18n.trackSungLanguageNotice(player.currentTrack) && !isFullscreenMode}
					<span
						class="hidden shrink-0 rounded-full border border-indigo-400/50 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-200 xl:inline-block"
					>
						{musicI18n.trackSungLanguageNotice(player.currentTrack)}
					</span>
				{/if}
			</div>

			<!-- Right Controls: Desktop Widescreen Layout Switcher + Fullscreen + Hamburger Menu + Exit -->
			<div class="flex shrink-0 items-center gap-1.5 sm:gap-2">
				{#if hasWidescreenStageVisual && !isFullscreenMode}
					<!-- Desktop-only 3-way column ratio switcher (hidden on single-column phones!) -->
					<div
						class="hidden rounded-xl border border-slate-600 bg-slate-950/80 p-0.5 lg:inline-flex"
						role="group"
						aria-label="Desktop stage layout"
					>
						<button
							type="button"
							aria-pressed={visualMode === 'theater'}
							onclick={() => setStageVisualMode('theater')}
							class="min-h-9 rounded-lg px-3 py-1.5 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {visualMode ===
							'theater'
								? 'bg-rose-600 text-white shadow-sm'
								: 'text-slate-200 hover:text-white'}"
						>
							Cinema Focus
						</button>
						<button
							type="button"
							aria-pressed={visualMode === 'cinema'}
							onclick={() => setStageVisualMode('cinema')}
							class="min-h-9 rounded-lg px-3 py-1.5 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {visualMode ===
							'cinema'
								? 'bg-rose-600 text-white shadow-sm'
								: 'text-slate-200 hover:text-white'}"
						>
							Split Stage
						</button>
						<button
							type="button"
							aria-pressed={visualMode === 'cover'}
							onclick={() => setStageVisualMode('cover')}
							class="min-h-9 rounded-lg px-3 py-1.5 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {visualMode ===
							'cover'
								? 'bg-blue-600 text-white shadow-sm'
								: 'text-slate-200 hover:text-white'}"
						>
							Album Cover
						</button>
					</div>
				{/if}

				{#if isFullscreenMode && showStageVersionPicker}
					<!-- Fullscreen Story Cinema Version Switcher (Hidden during multi-chapter Cinema Movie playlists!) -->
					<div
						class="hidden items-center gap-1 rounded-xl border border-indigo-400/50 bg-slate-950/85 p-1 sm:inline-flex"
						role="group"
						aria-label="Switch Story Cinema edition"
					>
						{#each availableStageShows as fsShowItem (fsShowItem.id)}
							{@const isFsSelectedShow = player.currentTrack.activeStageShowId === fsShowItem.id}
							<button
								type="button"
								aria-pressed={isFsSelectedShow}
								onclick={() => switchStageShowVersion(fsShowItem.id)}
								class="min-h-9 rounded-lg px-3 py-1.5 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 {isFsSelectedShow
									? 'bg-indigo-600 text-white shadow-sm'
									: 'text-slate-200 hover:bg-slate-800 hover:text-white'}"
								title={fsShowItem.description || fsShowItem.label}
							>
								{fsShowItem.shortLabel || fsShowItem.label}
							</button>
						{/each}
					</div>
				{/if}

				{#if isFullscreenMode && player.lyricTimeline.length > 0}
					<button
						type="button"
						onclick={toggleFullscreenSubtitles}
						aria-pressed={showFullscreenSubtitles}
						class="inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {showFullscreenSubtitles
							? 'border-blue-400 bg-blue-600 text-white'
							: 'border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white'}"
						aria-label={showFullscreenSubtitles
							? 'Hide fullscreen lyric subtitles'
							: 'Show fullscreen lyric subtitles'}
						title="Toggle Lyric Subtitles (C)"
					>
						<svg
							class="h-4 w-4 shrink-0"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							aria-hidden="true"
						>
							<rect x="2" y="5" width="20" height="14" rx="2.5" />
							<path d="M6 12h4M14 12h4M6 15.5h7M15.5 15.5H18" stroke-linecap="round" />
						</svg>
						<span class="hidden sm:inline">Subtitles</span>
					</button>
				{/if}

				<!-- Fullscreen Toggle Button (>= 44x44px touch target) -->
				<button
					type="button"
					onclick={() => void toggleStageFullscreen()}
					aria-pressed={isFullscreenMode}
					class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {isFullscreenMode
						? 'border-rose-400 bg-rose-600 text-white'
						: 'border-slate-600 bg-slate-800 text-slate-100 hover:border-blue-400 hover:bg-slate-700 hover:text-white'}"
					aria-label={isFullscreenMode ? 'Exit Fullscreen' : 'Enter Fullscreen'}
					title={isFullscreenMode ? 'Exit Fullscreen (F)' : 'Enter Fullscreen (F)'}
				>
					{#if isFullscreenMode}
						<svg
							class="h-4 w-4 shrink-0"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2.2"
							aria-hidden="true"
						>
							<path
								d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
						<span class="hidden sm:inline">Exit Fullscreen</span>
					{:else}
						<svg
							class="h-4 w-4 shrink-0"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2.2"
							aria-hidden="true"
						>
							<path
								d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
						<span class="hidden sm:inline">Fullscreen</span>
					{/if}
				</button>

				<!-- Hamburger Options Menu Button (>= 44x44px touch target) -->
				<button
					bind:this={stageMenuBtnEl}
					type="button"
					onclick={() => toggleStageMenu()}
					aria-expanded={isStageMenuOpen}
					aria-controls="stage-options-drawer"
					aria-label="Open Stage menu"
					title="Stage options, audio quality, sleep timer & sharing"
					class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-100 transition hover:border-blue-400 hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
				>
					<svg
						class="h-5 w-5 shrink-0"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.2"
						aria-hidden="true"
					>
						<path d="M4 6h16M4 12h16M4 18h16" stroke-linecap="round" />
					</svg>
					<span class="hidden md:inline">Menu</span>
				</button>

				<!-- Exit Stage Button (>= 44x44px touch target) -->
				<button
					bind:this={stageExitBtnEl}
					type="button"
					onclick={closeListeningStage}
					aria-label="Exit Listening Stage"
					title="Exit Listening Stage (Esc)"
					class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-100 transition hover:border-rose-400 hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
				>
					<svg
						class="h-4 w-4 shrink-0"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.4"
						aria-hidden="true"
					>
						<path d="M6 6l12 12M18 6L6 18" stroke-linecap="round" />
					</svg>
					<span>Exit</span>
				</button>
			</div>
		</div>

		<!-- =====================================================================
		     2. MAIN THEATER CANVAS (FULLSCREEN CINEMA VS. RESPONSIVE SPLIT STAGE)
		     ===================================================================== -->
		{#if isFullscreenMode}
			<!--
				TRUE FULLSCREEN CINEMA MODE (Desktop, iPad, Android & iPhone Portrait/Landscape):
				Centers the 16:9 Story Cinema slideshow edge-to-edge on a pure dark theater canvas
				with optional 2-line live sing-along subtitles docked cleanly near the bottom.
			-->
			<!-- svelte-ignore a11y_click_events_have_key_events -->
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div
				data-cinema-tap-toggle="true"
				onclick={handleCinemaFrameSurfaceClick}
				class="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden bg-slate-950"
			>
				{#if hasStoryCinema && activeSlide}
					<div
						class="relative mx-auto max-h-full max-w-full overflow-hidden bg-slate-950 shadow-2xl {isFourByThreeStage
							? 'aspect-[4/3] ring-1 ring-slate-700/80'
							: 'aspect-video w-full'}"
						style={isFourByThreeStage
							? 'aspect-ratio: 4 / 3; width: min(100%, calc(100dvh * 4 / 3)); max-height: 100%;'
							: 'aspect-ratio: 16 / 9; width: min(100%, calc(100dvh * 16 / 9)); max-height: 100%;'}
					>
						{#each stageMediaCues as slide, sIdx (`${player.currentTrack?.id || player.currentTrack?.isrc || 'track'}:${activeStageShow?.id || 'default'}:${sIdx}:${slide.src}`)}
							{@const isSlideVisible = sIdx === activeSlideIdx}
							{@const isTelecine = isTelecine16x9Slide(slide)}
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
									decoding={sIdx === 0 || isSlideVisible ? 'sync' : 'async'}
									fetchpriority={sIdx === 0 || isSlideVisible ? 'high' : 'auto'}
									class="object-cover transition-opacity duration-300 motion-reduce:transition-none {isTelecine
										? 'er-stage-telecine-16x9-in-4x3'
										: 'absolute inset-0 h-full w-full'} {isSlideVisible
										? 'z-[2] opacity-100'
										: 'pointer-events-none z-[1] opacity-0'} {isSlideMotionRunning(
										slide,
										sIdx
									) && !prefersReducedMotion
										? resolveSlideMotionClass(slide, sIdx, isTelecine)
										: ''} {isSlideMotionRunning(slide, sIdx) &&
									!prefersReducedMotion &&
									!player.isPlaying
										? 'er-stage-motion-paused'
										: ''}"
								/>
							{/if}
						{/each}

						{#if !player.isPlaying && player.currentTrack.audioUrl}
							<div class="absolute inset-0 z-[4] flex items-center justify-center bg-black/35">
								<button
									type="button"
									onclick={() => player.play()}
									class="inline-flex min-h-12 items-center gap-2.5 rounded-full border border-white/30 bg-rose-600 px-6 py-3 text-sm font-extrabold text-white shadow-2xl transition-transform hover:scale-105 hover:bg-rose-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-300 sm:text-base"
									aria-label="Play {player.currentTrack.title} in Fullscreen Story Cinema"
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
											: isMultiChapterCinema
												? `Play Story Cinema Movie (${storyCinemaChapters.length} Chapters • ${totalStoryCinemaPages} Pages)`
												: `Play Story Cinema (${stageMediaCues.length} ${stageMediaCues.length === 1 ? 'Page' : 'Pages'})`}
									</span>
								</button>
							</div>
						{/if}

						{#if stageMediaCues.length > 1 || isMultiChapterCinema}
							<div
								inert={!effectiveControlsVisible ? true : undefined}
								class="pointer-events-none absolute top-1/2 right-3 left-3 z-[4] flex -translate-y-1/2 items-center justify-between transition-opacity duration-300 motion-reduce:transition-none {effectiveControlsVisible
									? 'opacity-100'
									: 'opacity-0'}"
							>
								<button
									type="button"
									onclick={() => stepCinemaSlide(-1)}
									class="pointer-events-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/25 bg-black/75 text-sm font-bold text-white shadow-lg backdrop-blur-md transition hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
									aria-label="Preview previous story scene"
									title="Previous Scene ([)"
								>
									&larr;
								</button>
								<button
									type="button"
									onclick={() => stepCinemaSlide(1)}
									class="pointer-events-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/25 bg-black/75 text-sm font-bold text-white shadow-lg backdrop-blur-md transition hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
									aria-label="Preview next story scene"
									title="Next Scene (])"
								>
									&rarr;
								</button>
							</div>
						{/if}

						<!-- YouTube-Style Sliding Bottom-Right Artist Watermark Bug (Fullscreen Cinema) -->
						{#if player.currentTrack.artistWatermarkLogo}
							<img
								src={player.currentTrack.artistWatermarkLogo}
								alt=""
								aria-hidden="true"
								width="112"
								height="112"
								decoding="async"
								class="pointer-events-none absolute right-3 z-[3] aspect-square h-[11.5%] max-h-24 min-h-10 w-auto opacity-85 drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] transition-[bottom,opacity,transform] duration-300 ease-out select-none motion-reduce:transition-none sm:right-4 lg:right-5 {effectiveControlsVisible
									? 'bottom-12 sm:bottom-32 lg:bottom-36'
									: 'bottom-2.5 sm:bottom-4 lg:bottom-5'}"
							/>
						{/if}
					</div>
				{:else if hasDomePlaceholder}
					<div
						class="relative mx-auto aspect-video max-h-full w-full max-w-full overflow-hidden bg-slate-950 shadow-2xl"
						style="aspect-ratio: 16 / 9; width: min(100%, calc(100dvh * 16 / 9)); max-height: 100%;"
					>
						<PlanetariumDomePlaceholder
							scene={domeProjectionScene}
							caption={domeProjectionCaption}
							chapterTitle={player.currentTrack?.title || ''}
							chapterNumber={activeCinemaChapter?.chapterNum || Number(player.currentTrack?.track || 0)}
							totalChapters={storyCinemaChapters.length}
							isPlaying={player.isPlaying}
							{prefersReducedMotion}
						/>

						{#if !player.isPlaying && player.currentTrack.audioUrl}
							<div class="absolute inset-0 z-[4] flex items-center justify-center bg-black/35">
								<button
									type="button"
									onclick={() => player.play()}
									class="inline-flex min-h-12 items-center gap-2.5 rounded-full border border-white/30 bg-rose-600 px-6 py-3 text-sm font-extrabold text-white shadow-2xl transition-transform hover:scale-105 hover:bg-rose-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-300 sm:text-base"
									aria-label="Play {player.currentTrack.title} in Fullscreen Dome Preview"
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
											? 'Resume Planetarium Dome Preview'
											: 'Play Chapter (Dome Theater Preview)'}
									</span>
								</button>
							</div>
						{/if}

						{#if isMultiChapterCinema}
							<div
								inert={!effectiveControlsVisible ? true : undefined}
								class="pointer-events-none absolute top-1/2 right-3 left-3 z-[4] flex -translate-y-1/2 items-center justify-between transition-opacity duration-300 motion-reduce:transition-none {effectiveControlsVisible
									? 'opacity-100'
									: 'opacity-0'}"
							>
								<button
									type="button"
									onclick={() => stepCinemaSlide(-1)}
									class="pointer-events-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/25 bg-black/75 text-sm font-bold text-white shadow-lg backdrop-blur-md transition hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
									aria-label="Previous chapter"
								>
									&larr;
								</button>
								<button
									type="button"
									onclick={() => stepCinemaSlide(1)}
									class="pointer-events-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/25 bg-black/75 text-sm font-bold text-white shadow-lg backdrop-blur-md transition hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
									aria-label="Next chapter"
								>
									&rarr;
								</button>
							</div>
						{/if}

						{#if player.currentTrack.artistWatermarkLogo}
							<img
								src={player.currentTrack.artistWatermarkLogo}
								alt=""
								aria-hidden="true"
								width="112"
								height="112"
								decoding="async"
								class="pointer-events-none absolute right-3 z-[3] aspect-square h-[11.5%] max-h-24 min-h-10 w-auto opacity-85 drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] transition-[bottom,opacity,transform] duration-300 ease-out select-none motion-reduce:transition-none sm:right-4 lg:right-5 {effectiveControlsVisible
									? 'bottom-12 sm:bottom-32 lg:bottom-36'
									: 'bottom-2.5 sm:bottom-4 lg:bottom-5'}"
							/>
						{/if}
					</div>
				{:else}
					<!-- Centered Album Artwork when Fullscreen is used on a song without Story Cinema -->
					<div
						class="relative aspect-square w-64 overflow-hidden rounded-3xl border border-slate-700 bg-slate-900 shadow-2xl sm:w-80 md:w-96"
					>
						<img
							src={player.currentTrack.artwork || '/icons/icon-512.png?v=3'}
							alt="{player.currentTrack.album || 'Album'} Cover Artwork"
							width="384"
							height="384"
							class="h-full w-full object-cover"
						/>
					</div>
				{/if}

				<!-- Live 2-Line Karaoke Subtitle Overlay in Fullscreen Cinema Mode -->
				{#if showFullscreenSubtitles && player.lyricTimeline.length > 0}
					{@const fsLyricState = player.lyricPlaybackState}
					{@const fsActiveItem = fsLyricState.activeItem}
					{@const fsUpcomingItem = fsLyricState.upcomingVocalItem}
					<div
						class="pointer-events-none absolute inset-x-4 z-20 flex justify-center transition-[bottom] duration-300 ease-out motion-reduce:transition-none {effectiveControlsVisible
							? 'bottom-40 sm:bottom-36'
							: 'bottom-8 sm:bottom-10'}"
					>
						{#if fsLyricState.isVocalPause}
							<div
								class="inline-flex flex-col items-center gap-1 rounded-2xl border border-white/15 bg-black/80 px-5 py-2.5 text-center shadow-2xl backdrop-blur-md"
							>
								<VocalPauseDots
									dotFills={fsLyricState.dotFills}
									activeDotIndex={fsLyricState.activeDotIndex}
									isActive={true}
									isPlaying={player.isPlaying}
									imminent={fsLyricState.isImminentVocalEntry}
									{prefersReducedMotion}
									size="md"
									accent="rose"
								/>
								{#if fsUpcomingItem?.text}
									<p class="max-w-2xl text-xs font-semibold text-slate-300 sm:text-sm">
										{fsUpcomingItem.text}
									</p>
								{/if}
							</div>
						{:else if fsActiveItem?.kind === 'lyric' && fsActiveItem.text}
							<div
								class="max-w-3xl rounded-2xl border border-white/15 bg-black/82 px-5 py-2.5 text-center shadow-2xl backdrop-blur-md"
							>
								<p class="text-base leading-snug font-extrabold text-white sm:text-xl md:text-2xl">
									{fsActiveItem.text}
								</p>
							</div>
						{/if}
					</div>
				{/if}
			</div>
		{:else}
			<!--
				STANDARD RESPONSIVE STAGE VIEW (Mobile Portrait, Mobile Landscape & Desktop):
				  - Mobile Portrait (< 1024px): Pinned 16:9 Story Cinema on top + spacious
				    flex-1 tabbed Lyrics / Scene & Story pane filling the middle of the screen!
				  - Mobile Landscape (`isCompactLandscape`) & Desktop (`lg:`): Side-by-side
				    widescreen theater grid with zero outer scrollbar!
			-->
			<div
				class="er-stage-safe-canvas-top mx-auto flex min-h-0 w-full flex-1 flex-col gap-2.5 overflow-hidden pb-2 lg:grid lg:grid-cols-12 lg:gap-5 lg:pb-34 {isCompactLandscape
					? 'grid grid-cols-12 gap-3 pb-24'
					: ''} {isCinemaFocusMode ? 'max-w-[94rem]' : 'max-w-7xl'}"
			>
				<!-- Visual Column: Pinned Top on Portrait Phone, Left Column on Landscape/Desktop.
				     Uses `min-h-0` + inner `my-auto` instead of `justify-center` so vertical centering
				     clamps `margin-top >= 0` on compact laptop screens and NEVER pushes the top of
				     Story Cinema upward behind the Stage header bar! -->
				<div
					class="flex min-h-0 shrink-0 flex-col items-center justify-start gap-2 lg:overflow-y-auto {isCompactLandscape
						? 'col-span-7'
						: ''} {isCinemaFocusMode
						? 'lg:col-span-8'
						: isShowingCinemaFrame
							? 'lg:col-span-6'
							: 'lg:col-span-5'}"
				>
					{#if isShowingCinemaFrame && (activeSlide || hasDomePlaceholder)}
						<div class="my-auto flex w-full flex-col items-center gap-1.5 lg:gap-2">
							<!-- 16:9 Story Cinema / Planetarium Dome Preview Frame (Dark Cinema Scope keeps badges crisp in Light & Dark modes) -->
							<!-- svelte-ignore a11y_click_events_have_key_events -->
							<!-- svelte-ignore a11y_no_static_element_interactions -->
							<div
								data-cinema-tap-toggle="true"
								onclick={handleCinemaFrameSurfaceClick}
								class="er-cinema-dark-scope relative mx-auto w-full overflow-hidden rounded-2xl border border-slate-700/90 bg-slate-950 shadow-2xl {isFourByThreeStage
									? 'er-stage-nonfs-frame-4x3 aspect-[4/3]'
									: 'er-stage-nonfs-frame-16x9 aspect-video'} {isCompactLandscape
									? 'max-h-[60dvh]'
									: ''}"
								style={isCompactLandscape
									? isFourByThreeStage
										? 'max-width: min(100%, calc(60dvh * 4 / 3));'
										: 'max-width: min(100%, calc(60dvh * 16 / 9));'
									: `--er-desktop-frame-max-h: calc(100dvh - ${desktopCinemaReserveRem}rem);`}
							>
								{#if hasDomePlaceholder}
									<PlanetariumDomePlaceholder
										scene={domeProjectionScene}
										caption={domeProjectionCaption}
										chapterTitle={player.currentTrack?.title || ''}
										chapterNumber={activeCinemaChapter?.chapterNum || Number(player.currentTrack?.track || 0)}
										totalChapters={storyCinemaChapters.length}
										isPlaying={player.isPlaying}
										{prefersReducedMotion}
									/>
								{:else}
								{#each stageMediaCues as slide, sIdx (`${player.currentTrack?.id || player.currentTrack?.isrc || 'track'}:${activeStageShow?.id || 'default'}:${sIdx}:${slide.src}`)}
									{@const isSlideVisible = sIdx === activeSlideIdx}
									{@const isTelecine = isTelecine16x9Slide(slide)}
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
											decoding={sIdx === 0 || isSlideVisible ? 'sync' : 'async'}
											fetchpriority={sIdx === 0 || isSlideVisible ? 'high' : 'auto'}
											class="object-cover transition-opacity duration-300 motion-reduce:transition-none {isTelecine
												? 'er-stage-telecine-16x9-in-4x3'
												: 'absolute inset-0 h-full w-full'} {isSlideVisible
												? 'z-[2] opacity-100'
												: 'pointer-events-none z-[1] opacity-0'} {isSlideMotionRunning(
												slide,
												sIdx
											) && !prefersReducedMotion
												? resolveSlideMotionClass(slide, sIdx, isTelecine)
												: ''} {isSlideMotionRunning(slide, sIdx) &&
											!prefersReducedMotion &&
											!player.isPlaying
												? 'er-stage-motion-paused'
												: ''}"
										/>
									{/if}
								{/each}
								{/if}

								{#if hasStoryCinema && isTrackWorkInProgress}
									<div
										class="pointer-events-none absolute top-2.5 left-2.5 z-[3] rounded-full border border-dashed border-amber-400/75 bg-amber-950/85 px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-amber-200 uppercase shadow-lg backdrop-blur-md transition-opacity duration-300 {effectiveControlsVisible
											? 'opacity-100'
											: 'opacity-0'}"
									>
										Story Cinema™ &bull; Work in Progress
									</div>
								{/if}

								<!-- One-Click Play Overlay on shared `?stage=1` arrival (WCAG 1.4.2 Audio Control) -->
								{#if !player.isPlaying && player.currentTrack.audioUrl}
									<div class="absolute inset-0 z-[3] flex items-center justify-center bg-black/35">
										<button
											type="button"
											onclick={() => player.play()}
											class="inline-flex min-h-12 items-center gap-2.5 rounded-full border border-white/30 bg-rose-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-2xl transition-transform hover:scale-105 hover:bg-rose-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-300 sm:px-6 sm:py-3 sm:text-base"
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
													: hasDomePlaceholder
														? 'Play Chapter (Dome Theater Preview)'
														: isMultiChapterCinema
															? `Play Story Cinema Feature (${storyCinemaChapters.length} Chapters)`
															: `Play Story Cinema (${stageMediaCues.length} ${stageMediaCues.length === 1 ? 'Scene' : 'Scenes'})`}
											</span>
										</button>
									</div>
								{/if}

								<!-- YouTube-Style Sliding Bottom-Right Artist Watermark Bug (Card / Cinema Focus) -->
								{#if player.currentTrack.artistWatermarkLogo}
									<img
										src={player.currentTrack.artistWatermarkLogo}
										alt=""
										aria-hidden="true"
										width="96"
										height="96"
										decoding="async"
										class="pointer-events-none absolute right-2.5 z-[3] aspect-square h-[12%] max-h-16 min-h-9 w-auto opacity-85 drop-shadow-[0_2px_8px_rgba(0,0,0,0.72)] transition-[bottom,opacity,transform] duration-300 ease-out select-none motion-reduce:transition-none sm:right-3.5 {effectiveControlsVisible
											? 'bottom-15 sm:bottom-16'
											: 'bottom-2.5 sm:bottom-3.5'}"
									/>
								{/if}

								<!-- Auto-fading Bottom Action Controls inside the 16:9 Frame (Never occluded by top header!) -->
								<div
									inert={!effectiveControlsVisible ? true : undefined}
									class="pointer-events-none absolute inset-x-0 bottom-0 z-[4] flex items-end justify-between gap-2 bg-gradient-to-t from-black/70 via-black/20 to-transparent p-2.5 pt-8 transition-opacity duration-300 motion-reduce:transition-none sm:p-3 {effectiveControlsVisible
										? 'opacity-100'
										: 'opacity-0'}"
								>
									<div class="flex items-center gap-2">
										<span
											class="hidden rounded-full border border-white/20 bg-black/80 px-2.5 py-1 font-mono text-[11px] font-bold text-white backdrop-blur-md lg:inline-block"
										>
											{#if hasDomePlaceholder}
												{#if isMultiChapterCinema && activeCinemaChapter}
													Chapter {activeCinemaChapter.chapterNum} of {storyCinemaChapters.length} &bull; Dome Preview (Being Built)
												{:else}
													Dome Theater Preview &bull; Scene Being Built
												{/if}
											{:else if isMultiChapterCinema && activeCinemaChapter}
												Chapter {activeCinemaChapter.chapterNum} of {storyCinemaChapters.length} &bull; Page {activeSlideIdx +
													1} of {stageMediaCues.length}
											{:else}
												Page {activeSlideIdx + 1} of {stageMediaCues.length}
											{/if}
										</span>
										{#if manualSlideOverrideIdx !== null}
											<button
												type="button"
												onclick={() => {
													manualSlideOverrideIdx = null;
													wakeStageControls();
												}}
												class="pointer-events-auto min-h-11 rounded-full border border-emerald-400/70 bg-emerald-950/90 px-3.5 py-1.5 text-xs font-bold text-emerald-200 backdrop-blur-md transition hover:bg-emerald-600 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
											>
												Resume Auto-Sync
											</button>
										{/if}
									</div>

									<div class="flex items-center justify-end gap-1.5">
										{#if stageMediaCues.length > 1 || isMultiChapterCinema}
											<button
												type="button"
												onclick={() => stepCinemaSlide(-1)}
												class="pointer-events-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-white/25 bg-black/80 text-sm font-bold text-white backdrop-blur-md transition hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
												aria-label="Previous story page"
												title="Previous Page ([)"
											>
												&larr;
											</button>
											<button
												type="button"
												onclick={() => stepCinemaSlide(1)}
												class="pointer-events-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-white/25 bg-black/80 text-sm font-bold text-white backdrop-blur-md transition hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
												aria-label="Next story page"
												title="Next Page (])"
											>
												&rarr;
											</button>
										{/if}
										<button
											type="button"
											onclick={() => void toggleStageFullscreen()}
											class="pointer-events-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-white/25 bg-black/80 text-white backdrop-blur-md transition hover:bg-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
											aria-label="Enter Fullscreen Cinema"
											title="Fullscreen Cinema (F)"
										>
											<svg
												class="h-4 w-4"
												viewBox="0 0 24 24"
												fill="none"
												stroke="currentColor"
												stroke-width="2.2"
												aria-hidden="true"
											>
												<path
													d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
													stroke-linecap="round"
													stroke-linejoin="round"
												/>
											</svg>
										</button>
									</div>
								</div>
							</div>

							<!-- Alternate Story Cinema Version Switcher (When a Song Has 2+ Selectable Slideshows) -->
							{#if showStageVersionPicker && !isCompactLandscape}
								<div
									class="flex w-full max-w-5xl scrollbar-thin items-center gap-1.5 overflow-x-auto rounded-xl border border-indigo-500/35 bg-slate-900/90 px-3 py-1.5"
									role="group"
									aria-label="Choose Story Cinema edition"
								>
									<span class="mr-1 shrink-0 text-[11px] font-extrabold tracking-wider text-indigo-300 uppercase">
										Edition:
									</span>
									{#each availableStageShows as showItem (showItem.id)}
										{@const isSelectedShow = player.currentTrack.activeStageShowId === showItem.id}
										<button
											type="button"
											onclick={() => switchStageShowVersion(showItem.id)}
											aria-pressed={isSelectedShow}
											class="min-h-8 shrink-0 rounded-full px-3 py-1 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 {isSelectedShow
												? 'bg-indigo-600 text-white shadow-sm'
												: 'border border-slate-700 bg-slate-950/80 text-slate-300 hover:border-indigo-400 hover:text-white'}"
											title={showItem.description || showItem.label}
										>
											{showItem.shortLabel || showItem.label}
										</button>
									{/each}
									<button
										type="button"
										onclick={() =>
											shareManager.copyTrackStageUrl(
												player.currentTrack,
												undefined,
												`stage-bar-show:${player.currentTrack.id}:${player.currentTrack.activeStageShowId || ''}`,
												{ showId: player.currentTrack.activeStageShowId || null }
											)}
										class="ml-auto min-h-8 shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 {shareManager.quickCopiedKey ===
										`stage-bar-show:${player.currentTrack.id}:${player.currentTrack.activeStageShowId || ''}`
											? 'border-emerald-400 bg-emerald-600 text-white'
											: 'border-rose-500/50 bg-rose-950/60 text-rose-100 hover:border-rose-400 hover:bg-rose-600 hover:text-white'}"
										title="Copy the direct shareable URL for this slideshow version (with its own dedicated social preview card)"
									>
										{shareManager.quickCopiedKey ===
										`stage-bar-show:${player.currentTrack.id}:${player.currentTrack.activeStageShowId || ''}`
											? '✓ Edition Link Copied'
											: 'Copy Edition Link'}
									</button>
								</div>
							{/if}

							<!-- Continuous Movie Chapter Selector Strip (Each Song = Chapter) -->
							{#if isMultiChapterCinema && !isCompactLandscape}
								<div
									bind:this={chapterTimelineStripEl}
									class="flex w-full max-w-5xl scrollbar-thin items-center gap-1.5 overflow-x-auto py-0.5"
									role="group"
									aria-label="Jump to Story Cinema chapter"
								>
									{#each storyCinemaChapters as chItem, cPos (chItem.queueIndex)}
										{@const isCurrentChapter = cPos === activeCinemaChapterPos}
										<button
											type="button"
											data-stage-chapter-pill={cPos}
											onclick={() => jumpToCinemaChapter(chItem.queueIndex, 0)}
											class="min-h-8 shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {isCurrentChapter
												? 'border border-amber-400/80 bg-amber-500/20 text-amber-200 shadow-sm'
												: chItem.isDomePlaceholder
													? 'border border-dashed border-amber-500/45 bg-slate-900/85 text-amber-200/85 hover:border-amber-400 hover:text-white'
													: 'border border-slate-700 bg-slate-900/85 text-slate-300 hover:border-amber-400/60 hover:text-white'}"
											title="Chapter {chItem.chapterNum} of {storyCinemaChapters.length}: {chItem.shortTitle} ({chItem.isDomePlaceholder
												? 'Dome Theater Preview — Story Cinema™ Scene Being Built'
												: `${chItem.pageCount} ${chItem.pageCount === 1 ? 'Scene' : 'Scenes'}`})"
										>
											Ch. {chItem.chapterNum} &bull; {chItem.shortTitle}{chItem.isDomePlaceholder
												? ' (Dome Preview)'
												: ''}
										</button>
									{/each}
									{#if activeStagePlaylist}
										<button
											type="button"
											onclick={() =>
												shareManager.copyPlaylistStageUrl(
													activeStagePlaylist.slug,
													`stage-bar-movie:${activeStagePlaylist.slug}`
												)}
											class="ml-auto min-h-8 shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 {shareManager.quickCopiedKey ===
											`stage-bar-movie:${activeStagePlaylist.slug}`
												? 'border-emerald-400 bg-emerald-600 text-white'
												: 'border-rose-500/50 bg-rose-950/60 text-rose-100 hover:border-rose-400 hover:bg-rose-600 hover:text-white'}"
											title="Copy the direct shareable URL for this complete {storyCinemaChapters.length}-chapter Story Cinema Movie"
										>
											{shareManager.quickCopiedKey === `stage-bar-movie:${activeStagePlaylist.slug}`
												? '✓ Movie Link Copied'
												: 'Copy Movie Link'}
										</button>
									{/if}
								</div>
							{/if}

							<!-- Single-Row Horizontally Scrollable Page Jump Strip (Each Plate = Page in Chapter) -->
							{#if stageMediaCues.length > 1 && !isCompactLandscape}
								<div
									bind:this={sceneTimelineStripEl}
									class="flex w-full max-w-5xl scrollbar-thin items-center gap-1.5 overflow-x-auto py-0.5"
									role="group"
									aria-label="Jump to page in current chapter"
								>
									{#each stageMediaCues as cueItem, sIdx (sIdx)}
										<button
											type="button"
											data-stage-scene-pill={sIdx}
											onclick={() => jumpSongToSlide(sIdx)}
											class="min-h-8 shrink-0 rounded-full px-3 py-1 font-mono text-[11px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {sIdx ===
											activeSlideIdx
												? 'bg-rose-600 text-white shadow-sm'
												: 'border border-slate-600 bg-slate-900 text-slate-200 hover:border-blue-400 hover:text-white'}"
											title="Page {sIdx + 1} ({player.formatTime(
												cueItem.start || 0
											)}) — {musicI18n.sceneKicker(cueItem) || musicI18n.sceneAlt(cueItem)}"
										>
											Page {sIdx + 1} &bull; {player.formatTime(cueItem.start || 0)}
										</button>
									{/each}
								</div>
							{/if}

							<!-- Desktop Story Beat Card (Shown below 16:9 on Desktop `lg:`; inside `Scene & Story` tab on Mobile so Lyrics stay spacious!) -->
							<div
								class="hidden w-full max-w-5xl rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-left shadow-md lg:block"
							>
								{#if hasDomePlaceholder}
									<div class="flex flex-wrap items-center justify-between gap-2">
										<span class="text-[11px] font-extrabold tracking-wider text-amber-300 uppercase">
											Work in Progress &bull; Story Cinema™ Scene Being Built (Planetarium Dome Preview)
										</span>
										{#if planetariumDomeShowUrl}
											<!-- eslint-disable svelte/no-navigation-without-resolve -->
											<a
												href={planetariumDomeShowUrl}
												target="_blank"
												rel="noopener noreferrer"
												class="text-xs font-bold text-amber-200 underline decoration-amber-400/60 underline-offset-2 transition hover:text-white"
											>
												Open in Planetarium Dome &nearr;
											</a>
											<!-- eslint-enable svelte/no-navigation-without-resolve -->
										{/if}
									</div>
									{#if domeProjectionCaption}
										<p class="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-200">
											{domeProjectionCaption}
										</p>
									{/if}
								{:else if activeSlide}
									<div class="flex flex-wrap items-center justify-between gap-2">
										<span class="text-[11px] font-extrabold tracking-wider text-rose-300 uppercase">
											{musicI18n.sceneKicker(activeSlide) || 'Story Scene'}
										</span>
										{#if activeSlide.bookUrl}
											<a
												href={activeSlide.bookUrl}
												target="_blank"
												rel="noopener noreferrer"
												onclick={(e) => handleSceneBookClick(e, activeSlide.bookSlug || '')}
												class="text-xs font-bold text-teal-300 underline decoration-teal-500/60 underline-offset-2 transition hover:text-white"
											>
												Read Scene in Book Reader &nearr;
											</a>
										{:else if planetariumDomeShowUrl}
											<!-- eslint-disable svelte/no-navigation-without-resolve -->
											<a
												href={planetariumDomeShowUrl}
												target="_blank"
												rel="noopener noreferrer"
												class="text-xs font-bold text-amber-200 underline decoration-amber-400/60 underline-offset-2 transition hover:text-white"
											>
												Open in Planetarium Dome &nearr;
											</a>
											<!-- eslint-enable svelte/no-navigation-without-resolve -->
										{/if}
									</div>
									{#if activeSlide.caption}
										<p class="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-200">
											{musicI18n.sceneCaption(activeSlide)}
										</p>
									{/if}
								{/if}
							</div>
						</div>
					{:else}
						<!-- Classic 1:1 Album Sleeve Artwork (Compact on Portrait Mobile so Lyrics still get ample height) -->
						<!-- svelte-ignore a11y_click_events_have_key_events -->
						<!-- svelte-ignore a11y_no_static_element_interactions -->
						<div
							data-cinema-tap-toggle="true"
							onclick={handleCinemaFrameSurfaceClick}
							class="relative aspect-square w-36 overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl sm:w-56 lg:w-80"
						>
							<img
								src={player.currentTrack.artwork || '/icons/icon-512.png?v=3'}
								alt="{player.currentTrack.album || 'Album'} Cover Artwork"
								width="320"
								height="320"
								class="h-full w-full object-cover"
							/>
						</div>
					{/if}
				</div>

				<!-- Lyrics & Story Column: Fills All Remaining Screen Height on Mobile (`flex-1 min-h-0`) and Right Column on Desktop -->
				<div
					class="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-700/90 bg-slate-900/75 {isCompactLandscape
						? 'col-span-5'
						: ''} {isCinemaFocusMode
						? 'lg:col-span-4'
						: isShowingCinemaFrame
							? 'lg:col-span-6'
							: 'lg:col-span-7'}"
				>
					<!-- Clean 2-Tab Switcher (`Sing-Along Lyrics` vs `Scene & Story`) -->
					<div
						class="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-3 py-1.5"
						role="tablist"
						aria-label="Lyrics and story view"
					>
						<div class="grid w-full grid-cols-2 gap-1.5 sm:inline-flex sm:w-auto">
							<button
								id="stage-tab-lyrics"
								type="button"
								role="tab"
								aria-selected={stagePane === 'lyrics'}
								aria-controls="stage-panel-lyrics"
								onclick={() => (stagePane = 'lyrics')}
								class="min-h-11 rounded-xl px-3.5 py-1.5 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {stagePane ===
								'lyrics'
									? 'bg-blue-600 text-white shadow-sm'
									: 'bg-slate-800/80 text-slate-200 hover:bg-slate-800 hover:text-white'}"
							>
								Sing-Along Lyrics
							</button>
							<button
								id="stage-tab-story"
								type="button"
								role="tab"
								aria-selected={stagePane === 'story'}
								aria-controls="stage-panel-story"
								onclick={() => (stagePane = 'story')}
								class="min-h-11 rounded-xl px-3.5 py-1.5 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {stagePane ===
								'story'
									? 'bg-blue-600 text-white shadow-sm'
									: 'bg-slate-800/80 text-slate-200 hover:bg-slate-800 hover:text-white'}"
							>
								{hasStoryCinema ? 'Scene & Story' : 'Story & Booklet'}
							</button>
						</div>

						{#if hasStoryCinema && activeSlide?.bookUrl}
							<a
								href={activeSlide.bookUrl}
								target="_blank"
								rel="noopener noreferrer"
								onclick={(e) => handleSceneBookClick(e, activeSlide.bookSlug || '')}
								class="hidden shrink-0 text-xs font-bold text-teal-300 underline decoration-teal-500/60 underline-offset-2 hover:text-white sm:inline-block lg:hidden"
							>
								Read Scene &nearr;
							</a>
						{/if}
					</div>

					{#if stagePane === 'lyrics'}
						{@const lyricState = player.lyricPlaybackState}
						<div
							id="stage-panel-lyrics"
							role="tabpanel"
							aria-labelledby="stage-tab-lyrics"
							bind:this={stageLyricsEl}
							onscroll={() => {
								if (effectiveControlsVisible) scheduleAutoHide();
							}}
							class="relative min-h-0 flex-1 overflow-y-auto px-3.5 pt-4 pb-44 sm:px-6 sm:pt-6 lg:pb-16"
						>
							{#if player.lyricTimeline.length > 0}
								{#each player.lyricTimeline as item, tIdx (item.id)}
									{@const isCurrent = tIdx === lyricState.activeIndex}
									{@const isUpNextAfterPause =
										lyricState.isVocalPause && tIdx === lyricState.upcomingVocalIndex}

									{#if item.kind === 'pause'}
										<div
											id="stage-timeline-{item.id}"
											aria-hidden={!isCurrent}
											class="grid transition-[grid-template-rows,opacity,margin] duration-300 ease-out motion-reduce:transition-none {isCurrent
												? 'my-1 grid-rows-[1fr] opacity-100'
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
													class="flex min-h-11 w-full items-center rounded-xl bg-rose-600/15 px-3.5 py-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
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
										<button
											type="button"
											id="stage-timeline-{item.id}"
											aria-current={isCurrent ? 'true' : undefined}
											onclick={() => {
												player.seek(item.seekTime);
												if (!player.isPlaying) player.play();
											}}
											class="block min-h-11 w-full rounded-xl text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {isCinemaFocusMode
												? isCurrent
													? 'my-1.5 border border-l-4 border-rose-500/55 border-l-rose-500 bg-rose-600/20 px-3.5 py-2.5 text-base leading-snug font-extrabold text-white shadow-md ring-1 ring-rose-500/30 sm:text-lg'
													: isUpNextAfterPause
														? 'my-1 bg-slate-800/60 px-3.5 py-2 text-sm leading-snug font-semibold text-slate-100 hover:bg-slate-800 hover:text-white'
														: 'my-1 px-3.5 py-2 text-sm leading-snug font-medium text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
												: isCurrent
													? 'my-1.5 border border-l-4 border-blue-500/55 border-l-blue-500 bg-blue-600/20 px-4 py-3 text-lg leading-snug font-extrabold text-white shadow-md ring-1 ring-blue-500/30 sm:text-2xl'
													: isUpNextAfterPause
														? 'my-1.5 bg-slate-800/60 px-4 py-2.5 text-base font-semibold text-slate-100 hover:bg-slate-800 hover:text-white sm:text-lg'
														: 'my-1.5 px-4 py-2.5 text-base font-medium text-slate-400 hover:bg-slate-800/60 hover:text-slate-100 sm:text-lg'}"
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
								<p class="py-12 text-center text-sm text-slate-300">
									{player.currentTrack.id
										? 'Instrumental or lyrics sheet not available for this recording.'
										: 'Pick any album, playlist, or radio broadcast to light up the Listening Stage.'}
								</p>
							{/if}
						</div>
					{:else}
						<!-- Scene Beat, Book Reader Link, Song Lore & Companion Novel Pane -->
						<div
							id="stage-panel-story"
							role="tabpanel"
							aria-labelledby="stage-tab-story"
							class="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pt-4 pb-36 sm:px-6 lg:pb-12"
						>
							{#if showStageVersionPicker}
								<div
									class="flex flex-wrap items-center gap-1.5 rounded-xl border border-indigo-500/35 bg-slate-950/80 p-3"
									role="group"
									aria-label="Choose Story Cinema edition"
								>
									<span class="w-full text-[11px] font-extrabold tracking-wider text-indigo-300 uppercase">
										Choose Story Cinema™ Edition
									</span>
									{#each availableStageShows as showItem (showItem.id)}
										{@const isSelectedShow = player.currentTrack.activeStageShowId === showItem.id}
										<button
											type="button"
											onclick={() => switchStageShowVersion(showItem.id)}
											aria-pressed={isSelectedShow}
											class="min-h-9 rounded-full px-3.5 py-1.5 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 {isSelectedShow
												? 'bg-indigo-600 text-white shadow-sm'
												: 'border border-slate-700 bg-slate-900 text-slate-200 hover:border-indigo-400 hover:text-white'}"
										>
											{showItem.shortLabel || showItem.label}
										</button>
									{/each}
									<button
										type="button"
										onclick={() =>
											shareManager.copyTrackStageUrl(
												player.currentTrack,
												undefined,
												`stage-mob-show:${player.currentTrack.id}:${player.currentTrack.activeStageShowId || ''}`,
												{ showId: player.currentTrack.activeStageShowId || null }
											)}
										class="min-h-9 rounded-full border border-rose-500/55 bg-rose-950/60 px-3.5 py-1.5 text-xs font-bold text-rose-100 transition hover:bg-rose-600 hover:text-white"
									>
										{shareManager.quickCopiedKey ===
										`stage-mob-show:${player.currentTrack.id}:${player.currentTrack.activeStageShowId || ''}`
											? '✓ Edition Link Copied'
											: 'Copy Edition Link'}
									</button>
								</div>
							{/if}

							{#if hasStoryCinema && activeSlide}
								<div class="rounded-xl border border-rose-500/40 bg-slate-950/75 p-4 shadow-md">
									<div class="flex flex-wrap items-center justify-between gap-2">
										<span class="text-xs font-extrabold tracking-wider text-rose-300 uppercase">
											{#if isMultiChapterCinema && activeCinemaChapter}
												Chapter {activeCinemaChapter.chapterNum} of {storyCinemaChapters.length} &bull; Page {activeSlideIdx +
													1} of {stageMediaCues.length}
											{:else}
												Page {activeSlideIdx + 1} of {stageMediaCues.length}
											{/if}
											{#if activeSlide.kicker}
												&bull; {musicI18n.sceneKicker(activeSlide)}
											{/if}
										</span>
										{#if activeSlide.bookUrl}
											<a
												href={activeSlide.bookUrl}
												target="_blank"
												rel="noopener noreferrer"
												onclick={(e) => handleSceneBookClick(e, activeSlide.bookSlug || '')}
												class="inline-flex min-h-10 items-center rounded-lg border border-teal-500/50 bg-teal-950/50 px-3 py-1.5 text-xs font-bold text-teal-200 transition hover:bg-teal-600 hover:text-white"
											>
												Read Scene in Book Reader &nearr;
											</a>
										{/if}
									</div>
									{#if activeSlide.caption}
										<p class="mt-2 text-sm leading-relaxed text-slate-200">
											{musicI18n.sceneCaption(activeSlide)}
										</p>
									{/if}
								</div>
							{/if}

							<h3 class="text-base font-bold text-white sm:text-lg">
								Behind the Song &amp; Story Connection
							</h3>

							{#if player.currentTrack.loreNote}
								<div class="prose prose-sm max-w-none text-slate-200 prose-invert">
									<!-- eslint-disable-next-line svelte/no-at-html-tags -->
									{@html musicI18n.trackLoreHtml(player.currentTrack)}
								</div>
							{:else}
								<p class="text-sm text-slate-200">
									From {player.currentTrack.album || 'Engine Room Records'} by {player.currentTrack
										.artist || 'Engine Room Records'}.
								</p>
							{/if}

							{#if companionNovel}
								<div class="rounded-xl border border-blue-500/40 bg-blue-950/40 p-4">
									<span class="text-[11px] font-bold tracking-wider text-blue-300 uppercase">
										Companion Novel • Ocean View Archives
									</span>
									<h4 class="mt-1 text-base font-bold text-white">
										{companionNovel.bookTitle}
									</h4>
									<p class="mt-1 text-xs text-slate-200">
										{companionNovel.tagline}
									</p>
									<div class="mt-3 flex flex-wrap gap-2">
										<a
											href={companionNovel.webUrl}
											target="_blank"
											rel="noopener"
											class="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-500"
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
		{/if}

		<!-- =====================================================================
		     3. FLOATING AUTO-HIDING BOTTOM PLAYBACK & TRANSPORT DECK (3-Second Slide-Out)
		     =====================================================================
		     Offset safely above the iPhone Home Indicator via `.er-stage-safe-bottom-bar`.
		     Slides smoothly downward (`translate-y-full`) after 3 seconds of active
		     playback and reappears immediately on tap, mouse move, click, or keypress!
		-->
		<div
			bind:this={stageBottomBarEl}
			role="toolbar"
			aria-label="Stage playback controls"
			tabindex="-1"
			inert={!effectiveControlsVisible ? true : undefined}
			onpointerenter={(e) => {
				if (e.pointerType === 'mouse') isPointerHoveringChrome = true;
			}}
			onpointerleave={(e) => {
				if (e.pointerType === 'mouse') {
					isPointerHoveringChrome = false;
					scheduleAutoHide();
				}
			}}
			onfocusin={handleChromeFocusIn}
			onfocusout={handleChromeFocusOut}
			class="er-stage-safe-bottom-bar absolute inset-x-0 bottom-0 z-30 border-t border-slate-800/90 bg-slate-900/94 pt-2.5 shadow-2xl backdrop-blur-xl transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none sm:px-6 {effectiveControlsVisible
				? 'translate-y-0 opacity-100'
				: 'pointer-events-none translate-y-full opacity-0'}"
		>
			<div class="mx-auto flex w-full max-w-5xl flex-col gap-1.5">
				<!-- Row 1: Song Title, Artist/Album Link, Live 24-Band Spectrum & Favorite Heart -->
				<div class="flex items-center justify-between gap-3">
					<div class="flex min-w-0 items-center gap-2.5">
						{#if player.currentTrack.artwork}
							<img
								src={player.currentTrack.artwork}
								alt="{player.currentTrack.album || 'Album'} thumbnail"
								width="36"
								height="36"
								class="hidden h-9 w-9 shrink-0 rounded-lg border border-slate-700 object-cover sm:block"
							/>
						{/if}
						<div class="min-w-0">
							<h2
								id="listening-stage-heading"
								class="truncate text-sm font-extrabold tracking-tight text-white sm:text-base"
							>
								{musicI18n.trackTitle(player.currentTrack) || 'Choose a Song to Begin'}
							</h2>
							<p class="truncate text-xs font-medium text-blue-300">
								{player.currentTrack.artist || 'Engine Room Records'}
								{#if player.currentTrack.album}
									<span class="text-slate-400"> • </span>
									{#if player.currentTrack.artistSlug && player.currentTrack.albumSlug}
										<a
											href={resolve('/[artist]/[album]', {
												artist: player.currentTrack.artistSlug,
												album: player.currentTrack.albumSlug
											})}
											onclick={closeListeningStage}
											class="underline decoration-blue-400/60 underline-offset-2 hover:text-white"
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

					<div class="flex shrink-0 items-center gap-2">
						<div class="hidden w-36 sm:block md:w-48">
							<canvas
								bind:this={visualizerCanvas}
								width="240"
								height="30"
								class="block h-7 w-full"
								aria-hidden="true"
							></canvas>
						</div>

						{#if player.currentTrack.id}
							<button
								type="button"
								onclick={() => {
									listenerVault.toggleFavoriteTrack(player.currentTrack.id);
									wakeStageControls();
								}}
								aria-pressed={isFavorite}
								aria-label={isFavorite ? 'Remove song from Favorites' : 'Save song to Favorites'}
								title={isFavorite ? 'Saved in Favorites' : 'Save to Favorites'}
								class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {isFavorite
									? 'border-rose-400 bg-rose-600 text-white'
									: 'border-slate-600 bg-slate-800 text-slate-200 hover:border-rose-400 hover:text-white'}"
							>
								<svg
									class="h-5 w-5"
									viewBox="0 0 24 24"
									fill={isFavorite ? 'currentColor' : 'none'}
									stroke="currentColor"
									stroke-width="2"
									aria-hidden="true"
								>
									<path
										d="M12 20.5s-7.5-4.6-9.5-9A5.4 5.4 0 0 1 12 6a5.4 5.4 0 0 1 9.5 5.5c-2 4.4-9.5 9-9.5 9z"
										stroke-linejoin="round"
									/>
								</svg>
							</button>
						{/if}
					</div>
				</div>

				<!-- Row 2: Accessible Playback Scrubber + Timestamps -->
				<div class="flex items-center gap-2.5">
					<span class="w-10 shrink-0 text-right font-mono text-[11px] font-semibold text-slate-200">
						{player.formattedCurrentTime}
					</span>
					<input
						type="range"
						min="0"
						max={player.duration > 0 ? player.duration : 100}
						step="0.25"
						value={player.currentTime}
						onpointerdown={() => {
							isScrubbingStage = true;
							clearAutoHideTimer();
						}}
						onpointerup={() => {
							isScrubbingStage = false;
							scheduleAutoHide();
						}}
						onpointercancel={() => {
							isScrubbingStage = false;
							scheduleAutoHide();
						}}
						oninput={(e) => {
							player.seek(parseFloat(/** @type {HTMLInputElement} */ (e.currentTarget).value));
							wakeStageControls();
						}}
						aria-label="Song playback position"
						aria-valuetext="{player.formattedCurrentTime} of {player.formattedDuration}"
						class="h-2 min-w-0 flex-1 cursor-pointer accent-blue-500"
					/>
					<span class="w-10 shrink-0 font-mono text-[11px] font-semibold text-slate-200">
						{player.formattedDuration}
					</span>
				</div>

				<!-- Row 3: Single Non-Wrapping Ergonomic Transport Row (All >= 44x44px Touch Targets, Fits 320px Screens!) -->
				<div class="flex items-center justify-center gap-2 sm:gap-3">
					<!-- Shuffle -->
					<button
						type="button"
						onclick={() => {
							player.toggleShuffle();
							wakeStageControls();
						}}
						aria-pressed={player.isShuffle}
						aria-label={player.isShuffle ? 'Turn Shuffle off' : 'Turn Shuffle on'}
						title={player.isShuffle ? 'Shuffle is On' : 'Turn Shuffle On'}
						class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {player.isShuffle
							? 'border-blue-400 bg-blue-600 text-white'
							: 'border-slate-600 bg-slate-800 text-slate-200 hover:border-blue-400 hover:text-white'}"
					>
						<svg
							class="h-4 w-4 shrink-0"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2.1"
							aria-hidden="true"
						>
							<path
								d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
						<span class="hidden sm:inline">{player.isShuffle ? 'Shuffle: On' : 'Shuffle'}</span>
					</button>

					<!-- Previous Song -->
					<button
						type="button"
						onclick={() => {
							player.prev();
							wakeStageControls();
						}}
						disabled={!player.currentTrack.audioUrl}
						aria-label="Previous Song"
						title="Previous Song"
						class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full border border-slate-600 bg-slate-800 px-3.5 text-xs font-bold text-slate-100 transition hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:opacity-40"
					>
						<svg class="h-4 w-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
							<path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
						</svg>
						<span class="hidden sm:inline">Prev</span>
					</button>

					<!-- Play / Pause Primary Button -->
					<button
						type="button"
						onclick={() => {
							player.togglePlay();
							wakeStageControls();
						}}
						disabled={!player.currentTrack.audioUrl}
						aria-label={player.isPlaying ? 'Pause song' : 'Play song'}
						class="inline-flex min-h-12 min-w-24 items-center justify-center gap-2 rounded-full bg-blue-600 px-6 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-blue-600/30 transition hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 disabled:opacity-40"
					>
						{#if player.isPlaying}
							<svg class="h-4 w-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
								<path d="M6 5h4v14H6zm8 0h4v14h-4z" />
							</svg>
							<span>Pause</span>
						{:else}
							<svg
								class="h-4 w-4 shrink-0 translate-x-0.5 fill-current"
								viewBox="0 0 24 24"
								aria-hidden="true"
							>
								<path d="M8 5v14l11-7z" />
							</svg>
							<span>Play</span>
						{/if}
					</button>

					<!-- Next Song -->
					<button
						type="button"
						onclick={() => {
							player.next();
							wakeStageControls();
						}}
						disabled={!player.currentTrack.audioUrl}
						aria-label="Next Song"
						title="Next Song"
						class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full border border-slate-600 bg-slate-800 px-3.5 text-xs font-bold text-slate-100 transition hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:opacity-40"
					>
						<span class="hidden sm:inline">Next</span>
						<svg class="h-4 w-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
							<path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
						</svg>
					</button>

					<!-- 3-Way Repeat (`Off` -> `Repeat Queue` -> `Repeat 1 Song`) -->
					<button
						type="button"
						onclick={() => {
							player.toggleRepeat();
							wakeStageControls();
						}}
						aria-label="Repeat mode: {player.repeatMode === 'none'
							? 'Off'
							: player.repeatMode === 'all'
								? 'Repeat Queue'
								: 'Repeat One Song'}"
						title={player.repeatMode === 'none'
							? 'Repeat is Off — tap to Repeat Queue'
							: player.repeatMode === 'all'
								? 'Repeating Queue — tap to Repeat 1 Song'
								: 'Repeating 1 Song — tap to turn Repeat Off'}
						class="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {player.repeatMode !==
						'none'
							? 'border-blue-400 bg-blue-600 text-white'
							: 'border-slate-600 bg-slate-800 text-slate-200 hover:border-blue-400 hover:text-white'}"
					>
						<svg
							class="h-4 w-4 shrink-0"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2.1"
							aria-hidden="true"
						>
							<path d="M17 2l4 4-4 4" stroke-linecap="round" stroke-linejoin="round" />
							<path d="M3 11V9a3 3 0 0 1 3-3h15" stroke-linecap="round" />
							<path d="M7 22l-4-4 4-4" stroke-linecap="round" stroke-linejoin="round" />
							<path d="M21 13v2a3 3 0 0 1-3 3H3" stroke-linecap="round" />
						</svg>
						{#if player.repeatMode === 'one'}
							<span class="font-mono text-[11px] font-extrabold">1</span>
						{/if}
						<span class="hidden sm:inline">
							{player.repeatMode === 'none'
								? 'Repeat'
								: player.repeatMode === 'all'
									? 'Repeat: Queue'
									: 'Repeat: 1 Song'}
						</span>
					</button>
				</div>
			</div>
		</div>

		<!-- =====================================================================
		     4. STAGE HAMBURGER MENU DRAWER (`#stage-options-drawer`)
		     =====================================================================
		     Houses all secondary audio, display, sleep-timer, and share controls so
		     mobile and fullscreen headers stay 100% uncluttered!
		-->
		{#if isStageMenuOpen}
			<div class="fixed inset-0 z-40 flex justify-end">
				<!-- Dismiss Backdrop -->
				<button
					type="button"
					tabindex="-1"
					aria-label="Close Stage menu"
					onclick={() => toggleStageMenu(false)}
					class="absolute inset-0 bg-black/60 backdrop-blur-xs"
				></button>

				<aside
					bind:this={stageMenuDrawerEl}
					id="stage-options-drawer"
					aria-label="Stage Options and Audio Controls"
					class="er-stage-safe-top-bar er-stage-safe-bottom-bar relative z-10 flex h-full w-full max-w-sm flex-col overflow-y-auto border-l border-slate-700 bg-slate-900 px-5 shadow-2xl"
				>
					<div class="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
						<div>
							<p class="text-[11px] font-extrabold tracking-wider text-blue-300 uppercase">
								Listening Stage
							</p>
							<h3 class="text-base font-extrabold text-white">Stage &amp; Audio Options</h3>
						</div>
						<button
							bind:this={stageMenuCloseBtnEl}
							type="button"
							onclick={() => toggleStageMenu(false)}
							aria-label="Close Stage menu"
							class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-600 bg-slate-800 text-xs font-bold text-slate-100 transition hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
						>
							✕
						</button>
					</div>

					<div class="mt-4 space-y-5 pb-4">
						<!-- Screen Awake Status Notice -->
						<div
							class="rounded-xl border border-slate-700 bg-slate-950/75 px-3.5 py-2.5 text-xs text-slate-200"
						>
							<div class="flex items-center gap-2 font-bold text-emerald-300">
								<span
									class="inline-block h-2 w-2 rounded-full {isScreenWakeLocked
										? 'bg-emerald-400'
										: 'bg-slate-500'}"
									aria-hidden="true"
								></span>
								<span>
									{isScreenWakeLocked
										? 'Screen stays awake while playing'
										: 'Screen sleeps normally when paused'}
								</span>
							</div>
							<p class="mt-1 text-[11px] leading-relaxed text-slate-300">
								While Stage View is actively playing, The Listening Room keeps your display awake so
								your Story Cinema™ presentation and lyrics never dim mid-song.
							</p>
						</div>

						<!-- Story Cinema Version Switcher inside Stage Menu (Always reachable on mobile & fullscreen!) -->
						{#if showStageVersionPicker}
							<div class="space-y-2">
								<p class="text-[11px] font-extrabold tracking-wider text-indigo-300 uppercase">
									Story Cinema™ Edition
								</p>
								{#each availableStageShows as menuShowItem (menuShowItem.id)}
									{@const isMenuSelectedShow =
										player.currentTrack.activeStageShowId === menuShowItem.id}
									<button
										type="button"
										aria-pressed={isMenuSelectedShow}
										onclick={() => switchStageShowVersion(menuShowItem.id)}
										class="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 {isMenuSelectedShow
											? 'border-indigo-400 bg-indigo-600 text-white shadow-sm'
											: 'border-slate-600 bg-slate-800 text-slate-100 hover:border-indigo-400 hover:text-white'}"
									>
										<span>{menuShowItem.label}</span>
									</button>
								{/each}
							</div>
						{/if}

						<!-- Display & Accessibility Controls -->
						<div class="space-y-2">
							<p class="text-[11px] font-extrabold tracking-wider text-slate-300 uppercase">
								Display &amp; Controls
							</p>

							<button
								type="button"
								onclick={() => {
									toggleStageMenu(false);
									void toggleStageFullscreen();
								}}
								class="flex min-h-11 w-full items-center justify-between rounded-xl border border-slate-600 bg-slate-800 px-3.5 py-2.5 text-left text-xs font-bold text-slate-100 transition hover:border-blue-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							>
								<span>Fullscreen Theater Mode</span>
								<span class="rounded-md bg-slate-950 px-2 py-0.5 text-[11px] text-blue-300">
									{isFullscreenMode ? 'Active' : 'Enter'}
								</span>
							</button>

							{#if hasStoryCinema}
								<button
									type="button"
									onclick={() => setStageVisualMode(visualMode === 'cover' ? 'theater' : 'cover')}
									class="flex min-h-11 w-full items-center justify-between rounded-xl border border-slate-600 bg-slate-800 px-3.5 py-2.5 text-left text-xs font-bold text-slate-100 transition hover:border-blue-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
								>
									<span>Stage Artwork</span>
									<span class="rounded-md bg-slate-950 px-2 py-0.5 text-[11px] text-rose-300">
										{visualMode === 'cover' ? 'Album Cover' : 'Story Cinema'}
									</span>
								</button>
							{/if}

							{#if player.lyricTimeline.length > 0}
								<button
									type="button"
									onclick={toggleFullscreenSubtitles}
									aria-pressed={showFullscreenSubtitles}
									class="flex min-h-11 w-full items-center justify-between rounded-xl border border-slate-600 bg-slate-800 px-3.5 py-2.5 text-left text-xs font-bold text-slate-100 transition hover:border-blue-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
								>
									<span>Fullscreen Lyric Subtitles</span>
									<span
										class="rounded-md px-2 py-0.5 text-[11px] {showFullscreenSubtitles
											? 'bg-blue-600 text-white'
											: 'bg-slate-950 text-slate-300'}"
									>
										{showFullscreenSubtitles ? 'On' : 'Off'}
									</span>
								</button>
							{/if}

							<button
								type="button"
								onclick={togglePinControlsVisible}
								aria-pressed={pinControlsVisible}
								class="flex min-h-11 w-full items-center justify-between rounded-xl border border-slate-600 bg-slate-800 px-3.5 py-2.5 text-left text-xs font-bold text-slate-100 transition hover:border-blue-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							>
								<span>Keep Controls on Screen</span>
								<span
									class="rounded-md px-2 py-0.5 text-[11px] {pinControlsVisible
										? 'bg-blue-600 text-white'
										: 'bg-slate-950 text-slate-300'}"
								>
									{pinControlsVisible ? 'Always On' : 'Auto-Hide (3s)'}
								</span>
							</button>
						</div>

						<!-- Audio Quality, Sound Shaping & Sleep Timer -->
						<div class="space-y-2">
							<p class="text-[11px] font-extrabold tracking-wider text-slate-300 uppercase">
								Audio &amp; Sleep Timer
							</p>

							<button
								type="button"
								onclick={() => player.cycleStreamingQuality()}
								title="Available modes: {STREAMING_QUALITY_MODES.map((m) => m.label).join(', ')}"
								class="flex min-h-11 w-full items-center justify-between rounded-xl border border-slate-600 bg-slate-800 px-3.5 py-2.5 text-left text-xs font-bold text-slate-100 transition hover:border-emerald-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							>
								<span>Streaming Quality</span>
								<span class="rounded-md bg-slate-950 px-2 py-0.5 text-[11px] text-emerald-300">
									{player.activeStreamQualityBadge}
								</span>
							</button>

							<button
								type="button"
								onclick={() => player.cycleSoundPreset()}
								title="Available presets: {SOUND_PRESETS.map((p) => p.label).join(', ')}"
								class="flex min-h-11 w-full items-center justify-between rounded-xl border border-slate-600 bg-slate-800 px-3.5 py-2.5 text-left text-xs font-bold text-slate-100 transition hover:border-blue-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							>
								<span>Sound Shaping</span>
								<span class="rounded-md bg-slate-950 px-2 py-0.5 text-[11px] text-blue-300">
									{player.activeSoundPresetMeta.shortLabel}
								</span>
							</button>

							<button
								type="button"
								onclick={() => player.cycleSleepTimer()}
								class="flex min-h-11 w-full items-center justify-between rounded-xl border border-slate-600 bg-slate-800 px-3.5 py-2.5 text-left text-xs font-bold text-slate-100 transition hover:border-blue-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							>
								<span>Sleep Timer</span>
								<span class="rounded-md bg-slate-950 px-2 py-0.5 text-[11px] text-slate-200">
									{player.sleepTimerMinutes ? `${player.sleepTimerMinutes} min` : 'Off'}
								</span>
							</button>
						</div>

						<!-- Share & Companion Reading -->
						{#if player.currentTrack.id && player.currentTrack.artistSlug && player.currentTrack.albumSlug}
							<div class="space-y-2">
								<p class="text-[11px] font-extrabold tracking-wider text-slate-300 uppercase">
									Share &amp; Story Links
								</p>

								{#if activeStagePlaylist}
									<button
										type="button"
										onclick={() =>
											shareManager.copyPlaylistStageUrl(
												activeStagePlaylist.slug,
												'stage-menu-copy-movie'
											)}
										class="flex min-h-11 w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 {shareManager.quickCopiedKey ===
										'stage-menu-copy-movie'
											? 'border-emerald-400 bg-emerald-600 text-white'
											: 'border-amber-400/60 bg-amber-950/55 text-amber-100 hover:border-amber-300 hover:bg-amber-600 hover:text-white'}"
									>
										<span>
											{shareManager.quickCopiedKey === 'stage-menu-copy-movie'
												? '✓ Full Movie Stage Link Copied'
												: `Copy Full ${storyCinemaChapters.length}-Chapter Movie Link`}
										</span>
										<span aria-hidden="true">↗</span>
									</button>

									<button
										type="button"
										onclick={() => void openStagePlaylistShareDialog()}
										class="flex min-h-11 w-full items-center justify-between rounded-xl border border-slate-600 bg-slate-800 px-3.5 py-2.5 text-left text-xs font-bold text-slate-100 transition hover:border-amber-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
									>
										<span>Share Full Story Cinema Movie…</span>
										<span aria-hidden="true">→</span>
									</button>
								{/if}

								<button
									type="button"
									onclick={() =>
										shareManager.copyTrackStageUrl(
											player.currentTrack,
											undefined,
											'stage-menu-copy',
											{ showId: player.currentTrack.activeStageShowId || null }
										)}
									class="flex min-h-11 w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 {shareManager.quickCopiedKey ===
									'stage-menu-copy'
										? 'border-emerald-400 bg-emerald-600 text-white'
										: 'border-rose-500/60 bg-rose-950/60 text-rose-100 hover:border-rose-400 hover:bg-rose-600 hover:text-white'}"
								>
									<span>
										{shareManager.quickCopiedKey === 'stage-menu-copy'
											? '✓ Direct Stage Link Copied'
											: showStageVersionPicker
												? 'Copy Current Edition Link'
												: activeStagePlaylist
													? 'Copy Current Chapter Song Link'
													: 'Copy Direct Stage Link'}
									</span>
									<span aria-hidden="true">↗</span>
								</button>

								<button
									type="button"
									onclick={() => void openStageShareDialog()}
									class="flex min-h-11 w-full items-center justify-between rounded-xl border border-slate-600 bg-slate-800 px-3.5 py-2.5 text-left text-xs font-bold text-slate-100 transition hover:border-blue-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
								>
									<span>
										{showStageVersionPicker
											? 'Pick or Share Story Cinema™ Editions…'
											: 'Share Song or Story Scene…'}
									</span>
									<span aria-hidden="true">→</span>
								</button>

								{#if activeSlide?.bookUrl}
									<a
										href={activeSlide.bookUrl}
										target="_blank"
										rel="noopener noreferrer"
										onclick={(e) => handleSceneBookClick(e, activeSlide.bookSlug || '')}
										class="flex min-h-11 w-full items-center justify-between rounded-xl border border-teal-500/50 bg-teal-950/40 px-3.5 py-2.5 text-left text-xs font-bold text-teal-200 transition hover:bg-teal-600 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
									>
										<span>Read Current Scene in Book Reader</span>
										<span aria-hidden="true">↗</span>
									</a>
								{/if}
							</div>
						{/if}
					</div>
				</aside>
			</div>
		{/if}
	</div>
{/if}

<style>
	/* ============================================================================
	 * SCENE-AWARE KEN BURNS CAMERA MOTION ENGINE (GPU `transform: scale + translate3d`)
	 * ============================================================================
	 * Plain-English CSS Animation Guide:
	 *   - Animating `transform` (`scale` + `translate3d`) runs directly on the GPU
	 *     compositor at 60/120 fps with zero layout reflow.
	 *   - `.er-stage-motion-paused` freezes the camera smoothly on its exact frame
	 *     when paused and resumes seamlessly when Play is pressed.
	 *   - Accessibility: When OS `prefers-reduced-motion: reduce` is enabled, Svelte
	 *     omits these classes completely so still images remain 100% stationary.
	 * ============================================================================ */

	@keyframes erStageMotionPushIn {
		0% {
			transform: scale(1) translate3d(0, 0, 0);
		}
		100% {
			transform: scale(1.07) translate3d(-0.6%, -0.5%, 0);
		}
	}

	@keyframes erStageMotionPullOut {
		0% {
			transform: scale(1.075) translate3d(0.5%, -0.4%, 0);
		}
		100% {
			transform: scale(1.005) translate3d(0, 0, 0);
		}
	}

	@keyframes erStageMotionClimb {
		0% {
			transform: scale(1.075) translate3d(0, 2.2%, 0);
		}
		100% {
			transform: scale(1.02) translate3d(0, -2.1%, 0);
		}
	}

	@keyframes erStageMotionDescend {
		0% {
			transform: scale(1.02) translate3d(0, -2.1%, 0);
		}
		100% {
			transform: scale(1.075) translate3d(0, 2.1%, 0);
		}
	}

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

	@keyframes erStageMotionPanLeft {
		0% {
			transform: scale(1.07) translate3d(1.9%, -0.3%, 0);
		}
		100% {
			transform: scale(1.07) translate3d(-1.9%, 0.3%, 0);
		}
	}

	@keyframes erStageMotionPanRight {
		0% {
			transform: scale(1.07) translate3d(-1.9%, 0.3%, 0);
		}
		100% {
			transform: scale(1.07) translate3d(1.9%, -0.3%, 0);
		}
	}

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

	/* ============================================================================
	 * LIVE TELECINE 4:3 PAN & SCAN OVER UNCLIPPED 16:9 VHS ARTWORK
	 * ============================================================================
	 * A 16:9 frame has width = (16/9) / (4/3) = 133.3333% of a 4:3 container's width
	 * at 100% height. Positioning the <img> at `left: -16.6667%; width: 133.3333%`
	 * preserves 100% of the left and right wings unclipped outside the 4:3 TV frame
	 * (`±12.5%` of image width), allowing GPU `translate3d` to pan horizontally
	 * across the entire widescreen scene at 60/120 fps without revealing black bars!
	 * ============================================================================ */
	.er-stage-telecine-16x9-in-4x3 {
		position: absolute;
		top: 0;
		bottom: 0;
		left: -16.6667%;
		width: 133.3333%;
		height: 100%;
		max-width: none;
	}

	@keyframes erStageTelecinePanRight {
		0% {
			transform: scale(1.02) translate3d(10.8%, -0.2%, 0);
		}
		100% {
			transform: scale(1.02) translate3d(-10.8%, 0.2%, 0);
		}
	}

	@keyframes erStageTelecinePanLeft {
		0% {
			transform: scale(1.02) translate3d(-10.8%, 0.2%, 0);
		}
		100% {
			transform: scale(1.02) translate3d(10.8%, -0.2%, 0);
		}
	}

	@keyframes erStageTelecinePushRight {
		0% {
			transform: scale(1.01) translate3d(8.5%, 0, 0);
		}
		100% {
			transform: scale(1.065) translate3d(-8.5%, -0.4%, 0);
		}
	}

	@keyframes erStageTelecinePushLeft {
		0% {
			transform: scale(1.01) translate3d(-8.5%, 0, 0);
		}
		100% {
			transform: scale(1.065) translate3d(8.5%, -0.4%, 0);
		}
	}

	@keyframes erStageTelecinePullLeft {
		0% {
			transform: scale(1.065) translate3d(-8.5%, -0.4%, 0);
		}
		100% {
			transform: scale(1.01) translate3d(8.5%, 0, 0);
		}
	}

	@keyframes erStageTelecinePullRight {
		0% {
			transform: scale(1.065) translate3d(8.5%, -0.4%, 0);
		}
		100% {
			transform: scale(1.01) translate3d(-8.5%, 0, 0);
		}
	}

	.er-stage-telecine-pan-right {
		animation: erStageTelecinePanRight 16s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-stage-telecine-pan-left {
		animation: erStageTelecinePanLeft 16s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-stage-telecine-push-right {
		animation: erStageTelecinePushRight 17s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-stage-telecine-push-left {
		animation: erStageTelecinePushLeft 17s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-stage-telecine-pull-left {
		animation: erStageTelecinePullLeft 17s ease-in-out infinite alternate;
		will-change: transform;
	}
	.er-stage-telecine-pull-right {
		animation: erStageTelecinePullRight 17s ease-in-out infinite alternate;
		will-change: transform;
	}

	.er-stage-motion-paused {
		animation-play-state: paused;
	}

	/* Proportional non-fullscreen Desktop (`lg:`) Story Cinema frame sizing so both
	 * height AND width scale in exact 16:9 or 4:3 lockstep below the visible header bar. */
	@media (min-width: 1024px) {
		.er-stage-nonfs-frame-16x9 {
			max-height: max(13.5rem, var(--er-desktop-frame-max-h, 52dvh));
			max-width: min(64rem, 100%, calc(max(13.5rem, var(--er-desktop-frame-max-h, 52dvh)) * 16 / 9));
		}
		.er-stage-nonfs-frame-4x3 {
			max-height: max(13.5rem, var(--er-desktop-frame-max-h, 56dvh));
			max-width: min(100%, calc(max(13.5rem, var(--er-desktop-frame-max-h, 56dvh)) * 4 / 3));
		}
	}
</style>
