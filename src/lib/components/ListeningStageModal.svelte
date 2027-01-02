<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/lib/components/ListeningStageModal.svelte
	 * PURPOSE: Unified Full-Screen "Now Playing" Sheet (`Cover | Story Cinema | Lyrics`,
	 *          plus `Up Next` Queue, `Story & Alternate Versions`, Fullscreen Theater,
	 *          and Screen Wake Lock)
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR 100-LEVEL READERS:
	 *   In modern music apps (Apple Music, Spotify, YouTube Music), tapping the
	 *   Mini-Player slides up ONE unified "Now Playing" screen instead of bouncing
	 *   between separate "Lyrics Drawer", "Listening Stage", and "Queue" modals.
	 *
	 *   KEY ARCHITECTURAL GUARANTEES:
	 *     1. Always Dark Cinema Surface (`.er-cinema-dark-scope`):
	 *        Keeps Now Playing on a rich dark theater canvas even when the rest of
	 *        the site is in Light Mode, guaranteeing 12:1+ contrast on glowing
	 *        white active karaoke lyrics and Story Cinema plates.
	 *     2. Non-Overlapping Flex Layout (Outside Fullscreen Theater Mode):
	 *        `Top Header -> Flex-1 Middle Content -> Dedicated Bottom Transport`
	 *        means the active karaoke lyric line can NEVER hide underneath the
	 *        album cover or bottom transport controls!
	 *     3. Apple Music Full-Height `Lyrics` Mode:
	 *        When `Lyrics` is selected, the large album cover shrinks into a
	 *        compact `44x44` header row so the entire middle of the screen displays
	 *        large, auto-centered time-synced `.vtt` lyrics.
	 *     4. YouTube Music `Cover | Story Cinema | Lyrics` Pill Switcher:
	 *        Whenever a song includes `16:9` (or `4:3` VHS Telecine) Story Cinema
	 *        plates, `Story Cinema` lights up right in the top mode pill bar—complete
	 *        with Fullscreen Theater Mode, 2-line karaoke subtitles, and Screen Wake Lock.
	 * ============================================================================
	 */

	import { tick } from 'svelte';
	import { pushState, replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { player, SOUND_PRESETS, STREAMING_QUALITY_MODES } from '#lib/player.svelte.js';
	import { listenerVault, getCompanionNovelInfo } from '#lib/listenerVault.svelte.js';
	import { getCuratedPlaylistBySlug } from '#lib/playlists.svelte.js';
	import { allAlbums, buildSongFamilyComparisonQueue, getRelatedSongs } from '#lib/data/musicData.js';
	import { shareManager } from '#lib/share.svelte.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import VocalPauseDots from '#lib/components/VocalPauseDots.svelte';
	import PlanetariumDomePlaceholder from '#lib/components/PlanetariumDomePlaceholder.svelte';

	const AUTO_HIDE_DELAY_MS = 3000;

	// Manual scene preview index (`null` = follow audio timestamps automatically)
	let manualSlideOverrideIdx = $state(/** @type {number | null} */ (null));
	let lastTrackIdForSlides = '';

	// Fullscreen Theater Mode (`requestFullscreen` + iPhone Theater Mode fallback)
	let isNativeFullscreen = $state(false);
	let isPseudoFullscreen = $state(false);
	let isFullscreenMode = $derived(isNativeFullscreen || isPseudoFullscreen);
	let lastHandledFullscreenTick = 0;
	let showFullscreenSubtitles = $state(true);
	let isStageMenuOpen = $state(false);
	let controlsVisible = $state(true);
	let pinControlsVisible = $state(false);
	let isChromeFocused = $state(false);
	let isPointerHoveringChrome = $state(false);
	let isScrubbingStage = $state(false);
	let isScreenWakeLocked = $state(false);
	let isCompactLandscape = $state(false);

	// DOM element references
	let stageRootEl = $state(/** @type {HTMLElement | null} */ (null));
	let stageMenuBtnEl = $state(/** @type {HTMLButtonElement | null} */ (null));
	let stageExitBtnEl = $state(/** @type {HTMLButtonElement | null} */ (null));
	let stageMenuDrawerEl = $state(/** @type {HTMLElement | null} */ (null));
	let stageMenuCloseBtnEl = $state(/** @type {HTMLButtonElement | null} */ (null));
	let stageLyricsEl = $state(/** @type {HTMLElement | null} */ (null));
	let chapterTimelineStripEl = $state(/** @type {HTMLElement | null} */ (null));
	let sceneTimelineStripEl = $state(/** @type {HTMLElement | null} */ (null));
	let visualizerCanvas = $state(/** @type {HTMLCanvasElement | null} */ (null));

	let prefersReducedMotion = $state(false);
	let lastScrolledTimelineId = '';
	let isAmbientDimmed = $state(false);
	/** @type {ReturnType<typeof setTimeout> | null} */
	let ambientIdleTimer = null;
	let isSavingQueueFormOpen = $state(false);
	let saveQueuePlaylistName = $state('');
	let queueActionNotice = $state('');

	/** @type {ReturnType<typeof setTimeout> | null} */
	let autoHideTimer = null;
	let lastMouseX = -1;
	let lastMouseY = -1;
	/** @type {HTMLElement | null} */
	let previousFocusedElement = null;
	let wasStageOpenForFocus = false;

	// Browser URL address-bar synchronization (`?stage=1`)
	let wasStageOpenForUrl = false;
	let preStageReturnUrl = '';
	let didPushStageHistoryEntry = false;
	let closingStageFromPopstate = false;

	// Auto-hide applies ONLY inside Fullscreen Cinema Theater Mode (`isFullscreenMode`);
	// in standard Now Playing sheet mode, controls remain 100% docked and non-overlapping!
	let effectiveControlsVisible = $derived(
		!isFullscreenMode ||
			controlsVisible ||
			pinControlsVisible ||
			!player.isPlaying ||
			isStageMenuOpen ||
			isChromeFocused ||
			isPointerHoveringChrome ||
			isScrubbingStage
	);

	function clearAutoHideTimer() {
		if (autoHideTimer !== null) {
			clearTimeout(autoHideTimer);
			autoHideTimer = null;
		}
	}

	function scheduleAutoHide() {
		clearAutoHideTimer();
		if (
			!isFullscreenMode ||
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
				isFullscreenMode &&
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

	function wakeStageControls() {
		controlsVisible = true;
		if (isAmbientDimmed) {
			isAmbientDimmed = false;
		}
		scheduleAutoHide();
		scheduleAmbientDim();
	}

	function clearAmbientTimer() {
		if (ambientIdleTimer !== null) {
			clearTimeout(ambientIdleTimer);
			ambientIdleTimer = null;
		}
	}

	// Touch flick-down-to-mini-player state for mobile/tablet touchscreens (matching native iOS/iPadOS)
	let touchSwipeStartY = 0;
	let touchSwipeStartX = 0;
	let touchSwipeStartMs = 0;
	let stagePullOffsetY = $state(0);

	/** @param {TouchEvent} e */
	function handleStagePullTouchStart(e) {
		if (isStageMenuOpen || e.touches.length !== 1) return;
		touchSwipeStartY = e.touches[0].clientY;
		touchSwipeStartX = e.touches[0].clientX;
		touchSwipeStartMs = performance.now();
		stagePullOffsetY = 0;
	}

	/** @param {TouchEvent} e */
	function handleStagePullTouchMove(e) {
		if (!touchSwipeStartMs || isStageMenuOpen || e.touches.length !== 1) return;
		const dy = e.touches[0].clientY - touchSwipeStartY;
		const dx = e.touches[0].clientX - touchSwipeStartX;
		if (dy > 10 && Math.abs(dy) > Math.abs(dx) * 1.15) {
			stagePullOffsetY = dy;
		} else if (stagePullOffsetY > 0 && dy <= 0) {
			stagePullOffsetY = 0;
		}
	}

	/** @param {TouchEvent} e */
	function handleStagePullTouchEnd(e) {
		if (!touchSwipeStartMs) return;
		const changed = e.changedTouches?.[0];
		const dy = changed ? changed.clientY - touchSwipeStartY : stagePullOffsetY;
		const dx = changed ? changed.clientX - touchSwipeStartX : 0;
		const elapsedSec = Math.max(0.05, (performance.now() - touchSwipeStartMs) / 1000);
		const velocityY = dy / elapsedSec;
		touchSwipeStartMs = 0;
		stagePullOffsetY = 0;

		if (dy > 24 && Math.abs(dy) > Math.abs(dx) * 1.1 && (dy > 105 || velocityY > 520)) {
			if (isFullscreenMode) {
				void toggleStageFullscreen();
			} else {
				closeListeningStage();
			}
		}
	}

	function scheduleAmbientDim() {
		clearAmbientTimer();
		if (
			isFullscreenMode ||
			!player.isAmbientStage ||
			!player.isStageOpen ||
			!player.isPlaying ||
			isStageMenuOpen ||
			isChromeFocused ||
			isPointerHoveringChrome ||
			isScrubbingStage
		) {
			isAmbientDimmed = false;
			return;
		}
		ambientIdleTimer = setTimeout(() => {
			if (
				!isFullscreenMode &&
				player.isAmbientStage &&
				player.isStageOpen &&
				player.isPlaying &&
				!isStageMenuOpen &&
				!isChromeFocused &&
				!isPointerHoveringChrome &&
				!isScrubbingStage
			) {
				isAmbientDimmed = true;
			}
		}, 4500);
	}

	$effect(() => {
		const open = player.isStageOpen;
		const ambient = player.isAmbientStage;
		const playing = player.isPlaying;
		const fs = isFullscreenMode;
		const menu = isStageMenuOpen;
		const focused = isChromeFocused;
		const scrubbing = isScrubbingStage;
		if (!open || !ambient || !playing || fs || menu || focused || scrubbing) {
			isAmbientDimmed = false;
			clearAmbientTimer();
			return;
		}
		scheduleAmbientDim();
		return () => clearAmbientTimer();
	});

	function toggleFullscreenSubtitles() {
		showFullscreenSubtitles = !showFullscreenSubtitles;
		wakeStageControls();
		if (typeof window !== 'undefined') {
			try {
				localStorage.setItem('rs_music_stage_subtitles', showFullscreenSubtitles ? '1' : '0');
			} catch {
				// Ignore storage restrictions
			}
		}
	}

	/** @param {boolean} [forceState] */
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
	 * Notifies the native Windows 11 WebView2 host (`MainWindow.xaml.cs`) when Story Cinema
	 * enters or leaves borderless Full-Screen Theater so the OS window frame expands edge-to-edge
	 * reliably even when reactive `$effect` runs outside a direct DOM click handler.
	 * @param {boolean} enabled
	 */
	function syncNativeDesktopBorderlessFullscreen(enabled) {
		if (typeof window === 'undefined') return;
		const winAny = /** @type {any} */ (window);
		if (winAny.raggieSoftDesktop && typeof winAny.raggieSoftDesktop.post === 'function') {
			winAny.raggieSoftDesktop.post({
				type: 'SET_BORDERLESS_FULLSCREEN',
				enabled
			});
		}
	}

	async function toggleStageFullscreen() {
		if (typeof document === 'undefined') return;
		wakeStageControls();

		const docAny = /** @type {any} */ (document);
		const activeFsEl = document.fullscreenElement || docAny.webkitFullscreenElement || null;

		if (activeFsEl || isPseudoFullscreen) {
			isPseudoFullscreen = false;
			syncNativeDesktopBorderlessFullscreen(false);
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

		if (hasWidescreenStageVisual) {
			if (
				!listenerVault.hasStoryCinemaEntitlement(
					player.currentTrack?.artistSlug,
					player.currentTrack?.albumSlug
				)
			) {
				player.openUpgradePrompt('cinema', player.currentTrack);
				return;
			}
			player.nowPlayingMode = 'cinema';
		}

		const elAny = /** @type {any} */ (stageRootEl);
		if (elAny && (elAny.requestFullscreen || elAny.webkitRequestFullscreen)) {
			try {
				if (elAny.requestFullscreen) {
					await elAny.requestFullscreen();
				} else {
					elAny.webkitRequestFullscreen();
				}
				syncNativeDesktopBorderlessFullscreen(true);
				return;
			} catch {
				// Fall through to iPhone / WebView immersive fullscreen
			}
		}

		isPseudoFullscreen = true;
		syncNativeDesktopBorderlessFullscreen(true);
	}

	// Automatically enter edge-to-edge Full-Screen Story Cinema whenever `player.cinemaFullscreenRequestTick`
	// fires (honoring the user's `storyCinemaLaunchMode` preference across Desktop, Windows, iPad, and iPhone).
	$effect(() => {
		const reqTick = player.cinemaFullscreenRequestTick;
		if (reqTick <= lastHandledFullscreenTick) return;
		lastHandledFullscreenTick = reqTick;
		if (!player.isStageOpen) return;
		player.nowPlayingMode = 'cinema';
		isPseudoFullscreen = true;
		syncNativeDesktopBorderlessFullscreen(true);
		wakeStageControls();
		tick().then(() => {
			const docAny = /** @type {any} */ (document);
			const activeFsEl =
				typeof document !== 'undefined'
					? document.fullscreenElement || docAny.webkitFullscreenElement || null
					: null;
			if (activeFsEl) return;
			const elAny = /** @type {any} */ (stageRootEl);
			if (elAny && typeof elAny.requestFullscreen === 'function') {
				elAny.requestFullscreen().catch(() => {
					// Keeps `isPseudoFullscreen = true` immersive full-window theater active when browser policy declines OS fullscreen
				});
			}
		});
	});

	function closeListeningStage() {
		isStageMenuOpen = false;
		isPseudoFullscreen = false;
		syncNativeDesktopBorderlessFullscreen(false);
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

	// Synchronize `?stage=1` address bar for shareable deep-links & browser Back button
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

	// Lock background page scroll while Now Playing is open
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

	// Focus handoff & restoration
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
						// Ignore detached node errors
					}
				});
			}
		}
	});

	$effect(() => {
		const isOpen = player.isStageOpen;
		const fs = isFullscreenMode;
		const playing = player.isPlaying;
		const menuOpen = isStageMenuOpen;
		const pinned = pinControlsVisible;
		const focused = isChromeFocused;
		const hovered = isPointerHoveringChrome;
		const scrubbing = isScrubbingStage;

		if (!isOpen || !fs) {
			controlsVisible = true;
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

	$effect(() => {
		if (typeof document === 'undefined') return;
		const syncFs = () => {
			const docAny = /** @type {any} */ (document);
			const activeFsEl = document.fullscreenElement || docAny.webkitFullscreenElement || null;
			isNativeFullscreen = Boolean(activeFsEl);
			wakeStageControls();
		};
		const handleMenuToggleFullscreen = () => {
			if (!player.currentTrack?.audioUrl) return;
			if (
				!listenerVault.hasStoryCinemaEntitlement(
					player.currentTrack?.artistSlug,
					player.currentTrack?.albumSlug
				)
			) {
				player.openUpgradePrompt('cinema', player.currentTrack);
				return;
			}
			if (!player.isStageOpen) {
				player.openNowPlaying('cinema');
			} else {
				player.nowPlayingMode = 'cinema';
			}
			setTimeout(() => {
				void toggleStageFullscreen();
			}, 60);
		};

		const handleMenuToggleSubtitles = () => {
			toggleFullscreenSubtitles();
		};

		window.addEventListener('er:toggle-stage-fullscreen', handleMenuToggleFullscreen);
		window.addEventListener('er:toggle-stage-subtitles', handleMenuToggleSubtitles);
		document.addEventListener('fullscreenchange', syncFs);
		document.addEventListener('webkitfullscreenchange', syncFs);
		return () => {
			window.removeEventListener('er:toggle-stage-fullscreen', handleMenuToggleFullscreen);
			window.removeEventListener('er:toggle-stage-subtitles', handleMenuToggleSubtitles);
			document.removeEventListener('fullscreenchange', syncFs);
			document.removeEventListener('webkitfullscreenchange', syncFs);
		};
	});

	// Screen Wake Lock API: keeps display awake while Now Playing is open & playing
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

	$effect(() => {
		if (typeof window === 'undefined') return;
		try {
			pinControlsVisible = localStorage.getItem('rs_music_stage_pin_controls') === '1';
			const savedSubs = localStorage.getItem('rs_music_stage_subtitles');
			if (savedSubs === '0') showFullscreenSubtitles = false;
		} catch {
			// Defaults remain active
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

	// Keep `player.nowPlayingMode` aligned when tracks change (e.g., step into or out of Story Cinema)
	$effect(() => {
		const tid = player.currentTrack?.id || '';
		if (tid !== lastTrackIdForSlides) {
			lastTrackIdForSlides = tid;
			manualSlideOverrideIdx = null;
			if (player.nowPlayingMode === 'cinema' && !hasWidescreenStageVisual) {
				player.nowPlayingMode =
					player.cues.length > 0 || Boolean(player.currentTrack?.vttUrl) ? 'lyrics' : 'cover';
			} else if (player.nowPlayingMode === 'cover' && hasWidescreenStageVisual) {
				player.nowPlayingMode = 'cinema';
			}
		}
	});

	$effect(() => {
		if (stageMediaCues.length > 0) {
			player.precacheStageMedia(stageMediaCues);
		}
	});

	/** @param {string} showId */
	function switchStageShowVersion(showId) {
		if (player.selectStageShow(showId)) {
			manualSlideOverrideIdx = null;
		}
		wakeStageControls();
	}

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

	/** @param {Record<string, any> | null | undefined} slide */
	function isTelecine16x9Slide(slide) {
		if (!isFourByThreeStage) return false;
		const srcAspect = String(
			slide?.sourceAspect || activeStageShow?.sourceAspect || '16:9'
		).trim();
		return srcAspect !== '4:3';
	}

	const FALLBACK_STAGE_MOTION_CYCLE = [
		'push-in',
		'pan-right',
		'pull-out',
		'pan-left',
		'float',
		'drift-up-right'
	];

	/**
	 * @param {Record<string, any> | null | undefined} slide
	 * @param {number} sIdx
	 * @param {boolean} [telecineMode]
	 * @returns {string}
	 */
	function resolveSlideMotionClass(slide, sIdx, telecineMode = false) {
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
	 * @param {Record<string, any> | null | undefined} slide
	 * @param {number} sIdx
	 */
	function isSlideMotionRunning(slide, sIdx) {
		if (sIdx === activeSlideIdx) return true;
		const activeGroup = String(activeSlide?.phaseGroup || '').trim();
		return Boolean(activeGroup && String(slide?.phaseGroup || '').trim() === activeGroup);
	}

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

	/** @param {number} delta */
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
			if (
				nextIdx >= stageMediaCues.length &&
				activeCinemaChapterPos + 1 < storyCinemaChapters.length
			) {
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

	/** @param {number} idx */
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

	let activeAlbumRecord = $derived(
		player.currentTrack?.artistSlug && player.currentTrack?.albumSlug
			? allAlbums.find(
					(a) =>
						a.artistSlug === player.currentTrack.artistSlug &&
						a.slug === player.currentTrack.albumSlug
				) || null
			: null
	);

	// Alternate studio/demo/live versions of the active song for inline comparison
	let currentRelatedSongs = $derived(
		player.currentTrack?.title
			? getRelatedSongs(player.currentTrack, player.currentTrack.albumSlug)
			: []
	);
	let currentComparisonData = $derived(
		currentRelatedSongs.length > 0
			? buildSongFamilyComparisonQueue(player.currentTrack, player.currentTrack.albumSlug)
			: { queue: [], startIndex: 0 }
	);

	function compareCurrentSongVersions() {
		if (currentComparisonData.queue.length > 0) {
			player.loadQueue(currentComparisonData.queue, 0, true);
		}
	}

	/** @param {import('#lib/data/musicData.js').RelatedSongEntry} relEntry */
	function playRelatedVersion(relEntry) {
		if (!relEntry?.track?.isPlayable) return;
		player.switchActiveTrackVersion(relEntry.playerTrack);
	}

	/** @param {import('#lib/data/musicData.js').RelatedSongEntry} relEntry */
	function queueRelatedVersionNext(relEntry) {
		if (!relEntry?.track?.isPlayable) return;
		player.playNextInQueue(relEntry.playerTrack);
		queueActionNotice = `Queued "${relEntry.album.title}" (${relEntry.releaseYear}) next`;
		setTimeout(() => {
			queueActionNotice = '';
		}, 2600);
	}

	/**
	 * @param {MouseEvent} event
	 */
	function handleBackstageCompanionClick(event) {
		if (typeof window === 'undefined') return;
		const wv = /** @type {any} */ (window).chrome?.webview;
		if (wv && typeof wv.postMessage === 'function') {
			event.preventDefault();
			wv.postMessage({ type: 'OPEN_IN_BACKSTAGE', slug: 'music' });
		}
	}

	function submitSaveQueueAsPlaylist() {
		const defaultName = `${player.currentTrack?.artist || 'Engine Room'} Mix`;
		const createdId = player.saveCurrentQueueAsPlaylist(saveQueuePlaylistName || defaultName);
		if (createdId) {
			isSavingQueueFormOpen = false;
			queueActionNotice = `Saved ${player.queue.length} songs to Your Playlists`;
			setTimeout(() => {
				queueActionNotice = '';
			}, 2800);
		}
	}

	/**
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

	async function openStageShareDialog() {
		isStageMenuOpen = false;
		if (typeof document !== 'undefined' && document.fullscreenElement) {
			try {
				await document.exitFullscreen();
			} catch {
				// Ignore
			}
		}
		shareManager.openForTrack(player.currentTrack, undefined, {
			preferStage: hasWidescreenStageVisual,
			showId: player.currentTrack?.activeStageShowId || null,
			activeSceneNumber: hasStoryCinema && activeSlideIdx >= 0 ? activeSlideIdx + 1 : null,
			activeTimestampSeconds: player.currentTime >= 3 ? Math.floor(player.currentTime) : null
		});
	}

	// Observe OS `prefers-reduced-motion` and compact phone landscape orientation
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

	// Auto-center the active karaoke lyric row strictly inside the unobstructed `stageLyricsEl` viewport!
	$effect(() => {
		const isOpen = player.isStageOpen;
		const fs = isFullscreenMode;
		const mode = player.nowPlayingMode;
		const container = stageLyricsEl;
		const trackId = player.currentTrack?.id || '';
		void isCompactLandscape;

		if (!isOpen || fs || (mode !== 'lyrics' && mode !== 'cinema') || !container) {
			lastScrolledTimelineId = '';
			return;
		}
		const activeItem = player.lyricPlaybackState.activeItem;
		const activeId = activeItem ? activeItem.id : '';
		const scrollKey = `${trackId}:${mode}:${isCompactLandscape ? 'land' : 'port'}:${activeId}`;
		if (activeId && scrollKey !== lastScrolledTimelineId) {
			lastScrolledTimelineId = scrollKey;
			const scrollRowIntoCenter = () => {
				const row = container.querySelector(`#stage-timeline-${activeId}`);
				if (row instanceof HTMLElement) {
					const containerRect = container.getBoundingClientRect();
					const rowRect = row.getBoundingClientRect();
					const rowTopInScroll = rowRect.top - containerRect.top + container.scrollTop;
					const rowHeight = Math.max(24, rowRect.height || row.clientHeight);
					const targetTop = rowTopInScroll - container.clientHeight / 2 + rowHeight / 2;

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

	// 24-band spectrum canvas visualizer inside `Cover` mode
	$effect(() => {
		if (
			!player.isStageOpen ||
			player.nowPlayingMode !== 'cover' ||
			!visualizerCanvas ||
			typeof window === 'undefined'
		) {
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

	/** @param {KeyboardEvent} e */
	function handleStageKeydown(e) {
		if (!player.isStageOpen) return;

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

		const targetTag = e.target instanceof HTMLElement ? e.target.tagName.toLowerCase() : '';
		if (targetTag === 'input' || targetTag === 'textarea' || targetTag === 'select') {
			return;
		}
		if (e.metaKey || e.ctrlKey || e.altKey) return;

		if (e.code === 'Space' && targetTag !== 'button' && targetTag !== 'a') {
			e.preventDefault();
			player.togglePlay();
		} else if (e.key === 'f' || e.key === 'F') {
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

	/** @param {PointerEvent} e */
	function handleStagePointerMove(e) {
		if (isAmbientDimmed) {
			wakeStageControls();
		}
		if (!isFullscreenMode || e.pointerType !== 'mouse') return;
		const dx = e.clientX - lastMouseX;
		const dy = e.clientY - lastMouseY;
		if (lastMouseX >= 0 && Math.hypot(dx, dy) < 4) return;
		lastMouseX = e.clientX;
		lastMouseY = e.clientY;
		wakeStageControls();
	}

	/** @param {MouseEvent} e */
	function handleCinemaFrameSurfaceClick(e) {
		if (!isFullscreenMode) return;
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

	/** @param {FocusEvent} e */
	function handleChromeFocusIn(e) {
		if (e.currentTarget instanceof HTMLElement) {
			isChromeFocused = true;
			controlsVisible = true;
			clearAutoHideTimer();
		}
	}

	/** @param {FocusEvent} e */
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
	<!--
		Always apply `.er-cinema-dark-scope` + explicit dark theater background so Light Mode
		NEVER inverts surface variables into white-on-white active karaoke lyrics!
	-->
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<div
		bind:this={stageRootEl}
		tabindex="-1"
		onpointermove={handleStagePointerMove}
		style="background-color: #060b19; color: #f8fafc;"
		class="er-cinema-dark-scope fixed inset-0 z-[1100] flex h-[100dvh] w-full flex-col overflow-hidden select-none focus:outline-none {isFullscreenMode &&
		!effectiveControlsVisible
			? 'cursor-none'
			: ''}"
		role="dialog"
		aria-modal="true"
		aria-labelledby="listening-stage-heading"
	>
		{#if isFullscreenMode && !effectiveControlsVisible}
			<button
				type="button"
				onclick={wakeStageControls}
				class="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:min-h-11 focus:rounded-xl focus:border focus:border-blue-400 focus:bg-slate-900 focus:px-4 focus:py-2.5 focus:text-xs focus:font-bold focus:text-white focus:shadow-2xl"
			>
				Show Now Playing Controls
			</button>
		{/if}

		<!-- =====================================================================
		     1. TOP HEADER BAR: Collapse Chevron + `Cover | Story Cinema | Lyrics`
		        Segmented Mode Pill + Fullscreen / Options Menu
		     ===================================================================== -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<header
			onfocusin={handleChromeFocusIn}
			onfocusout={handleChromeFocusOut}
			ontouchstart={handleStagePullTouchStart}
			ontouchmove={handleStagePullTouchMove}
			ontouchend={handleStagePullTouchEnd}
			ontouchcancel={() => {
				touchSwipeStartMs = 0;
				stagePullOffsetY = 0;
			}}
			class="er-stage-safe-top-bar z-30 flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3 pb-2.5 backdrop-blur-xl transition-[transform,opacity] duration-300 motion-reduce:transition-none sm:px-6 {isFullscreenMode
				? 'absolute inset-x-0 top-0 bg-black/80 ' +
					(effectiveControlsVisible
						? 'translate-y-0 opacity-100'
						: 'pointer-events-none -translate-y-full opacity-0')
				: 'relative bg-[#080f22]/95 ' + (isAmbientDimmed ? 'opacity-20 hover:opacity-100' : 'opacity-100')}"
		>
			<!-- Left: Collapse Chevron (`⌄`) -->
			<button
				bind:this={stageExitBtnEl}
				type="button"
				onclick={() => {
					if (isFullscreenMode) {
						void toggleStageFullscreen();
					} else {
						closeListeningStage();
					}
				}}
				aria-label={isFullscreenMode ? 'Exit Fullscreen' : 'Collapse Now Playing'}
				title={isFullscreenMode ? 'Exit Fullscreen (Esc)' : 'Collapse Now Playing (Esc)'}
				class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
			>
				<svg
					class="h-5 w-5"
					fill="none"
					viewBox="0 0 24 24"
					stroke="currentColor"
					aria-hidden="true"
				>
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2.4"
						d="M19 9l-7 7-7-7"
					/>
				</svg>
			</button>

			<!-- Center: YouTube Music / Apple Music Mode Pill Switcher (`Cover | Story Cinema | Lyrics`) -->
			{#if !isFullscreenMode}
				<div
					role="tablist"
					aria-label="Now Playing visual mode"
					class="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/8 p-1"
				>
					<button
						type="button"
						role="tab"
						aria-selected={player.nowPlayingMode === 'cover'}
						onclick={() => (player.nowPlayingMode = 'cover')}
						class="min-h-8 rounded-full px-3 py-1 text-xs font-extrabold whitespace-nowrap transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 sm:px-3.5 {player.nowPlayingMode ===
						'cover'
							? 'bg-blue-600 text-white shadow-sm'
							: 'text-slate-300 hover:text-white'}"
					>
						Cover
					</button>

					{#if hasWidescreenStageVisual}
						<button
							type="button"
							role="tab"
							aria-selected={player.nowPlayingMode === 'cinema'}
							onclick={() => player.requestStoryCinemaMode()}
							class="min-h-8 rounded-full px-3 py-1 text-xs font-extrabold whitespace-nowrap transition focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 sm:px-3.5 {player.nowPlayingMode ===
							'cinema'
								? 'bg-rose-600 text-white shadow-sm'
								: 'text-slate-300 hover:text-white'}"
						>
							Story Cinema{player.isCurrentTrackEntitled ? '' : ' • Studio'}
						</button>
					{/if}

					<button
						type="button"
						role="tab"
						aria-selected={player.nowPlayingMode === 'lyrics'}
						onclick={() => (player.nowPlayingMode = 'lyrics')}
						class="min-h-8 rounded-full px-3 py-1 text-xs font-extrabold whitespace-nowrap transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 sm:px-3.5 {player.nowPlayingMode ===
						'lyrics'
							? 'bg-blue-600 text-white shadow-sm'
							: 'text-slate-300 hover:text-white'}"
					>
						Lyrics
					</button>
				</div>
			{:else}
				<div class="min-w-0 truncate text-center text-xs font-extrabold text-white">
					{#if isMultiChapterCinema && activeCinemaChapter}
						Chapter {activeCinemaChapter.chapterNum} of {storyCinemaChapters.length}: {activeCinemaChapter.shortTitle}
					{:else}
						{musicI18n.trackTitle(player.currentTrack) || 'Story Cinema'}
					{/if}
				</div>
			{/if}

			<!-- Right: Ambient Stage (wide screens; available in `•••` drawer on phones) + Fullscreen Theater Toggle + `•••` More Options -->
			<div class="flex shrink-0 items-center gap-1.5">
				{#if !isFullscreenMode}
					<button
						type="button"
						onclick={() => {
							player.toggleAmbientStage();
							wakeStageControls();
						}}
						aria-pressed={player.isAmbientStage}
						aria-label={player.isAmbientStage ? 'Turn Ambient Stage off' : 'Turn Ambient Stage on'}
						title="Ambient Stage (Auto-dims header and controls while playing)"
						class="hidden h-11 items-center justify-center rounded-full border px-3 text-xs font-bold whitespace-nowrap transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 sm:inline-flex {player.isAmbientStage
							? 'border-blue-400 bg-blue-600 text-white'
							: 'border-white/15 bg-white/10 text-slate-200 hover:bg-white/20'}"
					>
						Ambient
					</button>
				{/if}

				{#if isFullscreenMode && player.lyricTimeline.length > 0}
					<button
						type="button"
						onclick={toggleFullscreenSubtitles}
						aria-pressed={showFullscreenSubtitles}
						class="inline-flex h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition {showFullscreenSubtitles
							? 'border-blue-400 bg-blue-600 text-white'
							: 'border-white/20 bg-white/10 text-slate-200 hover:bg-white/20'}"
						title="Toggle Subtitles (C)"
					>
						<span>CC</span>
					</button>
				{/if}

				{#if hasWidescreenStageVisual}
					<button
						type="button"
						onclick={() => void toggleStageFullscreen()}
						aria-pressed={isFullscreenMode}
						aria-label={isFullscreenMode ? 'Exit Fullscreen Theater' : 'Enter Fullscreen Theater'}
						title={isFullscreenMode ? 'Exit Fullscreen (F)' : 'Fullscreen Theater (F)'}
						class="inline-flex h-11 w-11 items-center justify-center rounded-full border transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {isFullscreenMode
							? 'border-rose-400 bg-rose-600 text-white'
							: 'border-white/15 bg-white/10 text-white hover:bg-white/20'}"
					>
						<svg
							class="h-4 w-4"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2.2"
							aria-hidden="true"
						>
							{#if isFullscreenMode}
								<path
									d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							{:else}
								<path
									d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							{/if}
						</svg>
					</button>
				{/if}

				<button
					bind:this={stageMenuBtnEl}
					type="button"
					onclick={() => toggleStageMenu()}
					aria-expanded={isStageMenuOpen}
					aria-controls="stage-options-drawer"
					aria-label="More audio and playback options"
					class="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
				>
					<svg class="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
						<circle cx="5" cy="12" r="2" />
						<circle cx="12" cy="12" r="2" />
						<circle cx="19" cy="12" r="2" />
					</svg>
				</button>
			</div>
		</header>

		<!-- =====================================================================
		     2. MIDDLE WORKSPACE (`min-h-0 flex-1`, NEVER Overlapped by Bottom Bar)
		     ===================================================================== -->
		{#if isFullscreenMode}
			<!-- FULLSCREEN STORY CINEMA THEATER MODE -->
			<!-- svelte-ignore a11y_click_events_have_key_events -->
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div
				data-cinema-tap-toggle="true"
				onclick={handleCinemaFrameSurfaceClick}
				class="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden bg-black"
			>
				{#if hasStoryCinema && activeSlide}
					<div
						class="relative mx-auto max-h-full max-w-full overflow-hidden bg-black shadow-2xl {isFourByThreeStage
							? 'aspect-[4/3] ring-1 ring-white/15'
							: 'aspect-video w-full'}"
						style={isFourByThreeStage
							? 'aspect-ratio: 4 / 3; width: min(100%, calc(100dvh * 4 / 3)); max-height: 100%;'
							: 'aspect-ratio: 16 / 9; width: min(100%, calc(100dvh * 16 / 9)); max-height: 100%;'}
					>
						{#each stageMediaCues as slide, sIdx (`${player.currentTrack?.id || 'track'}:${activeStageShow?.id || 'default'}:${sIdx}:${slide.src}`)}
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

						{#if stageMediaCues.length > 1 || isMultiChapterCinema}
							<div
								inert={!effectiveControlsVisible ? true : undefined}
								class="pointer-events-none absolute top-1/2 right-3 left-3 z-[4] flex -translate-y-1/2 items-center justify-between transition-opacity duration-300 {effectiveControlsVisible
									? 'opacity-100'
									: 'opacity-0'}"
							>
								<button
									type="button"
									onclick={() => stepCinemaSlide(-1)}
									class="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/75 text-sm font-bold text-white"
									aria-label="Previous story scene"
								>
									&larr;
								</button>
								<button
									type="button"
									onclick={() => stepCinemaSlide(1)}
									class="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/75 text-sm font-bold text-white"
									aria-label="Next story scene"
								>
									&rarr;
								</button>
							</div>
						{/if}
					</div>
				{:else if hasDomePlaceholder}
					<div
						class="relative mx-auto aspect-video max-h-full w-full max-w-full overflow-hidden bg-black shadow-2xl"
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
					</div>
				{/if}

				<!-- Live 2-Line Karaoke Subtitle Overlay in Fullscreen Theater -->
				{#if showFullscreenSubtitles && player.lyricTimeline.length > 0}
					{@const fsLyricState = player.lyricPlaybackState}
					{@const fsActiveItem = fsLyricState.activeItem}
					{@const fsUpcomingItem = fsLyricState.upcomingVocalItem}
					<div
						class="pointer-events-none absolute inset-x-4 z-20 flex justify-center transition-[bottom] duration-300 {effectiveControlsVisible
							? 'bottom-36'
							: 'bottom-8'}"
					>
						{#if fsLyricState.isVocalPause}
							<div
								class="inline-flex flex-col items-center gap-1 rounded-2xl border border-white/15 bg-black/82 px-5 py-2.5 text-center shadow-2xl backdrop-blur-md"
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
									<p class="max-w-2xl whitespace-pre-line text-xs font-semibold text-slate-300 sm:text-sm">
										{fsUpcomingItem.text}
									</p>
								{/if}
							</div>
						{:else if fsActiveItem?.kind === 'lyric' && fsActiveItem.text}
							<div
								class="max-w-3xl rounded-2xl border border-white/15 bg-black/85 px-5 py-2.5 text-center shadow-2xl backdrop-blur-md"
							>
								<p class="whitespace-pre-line text-base leading-snug font-extrabold text-white sm:text-xl md:text-2xl">
									{fsActiveItem.text}
								</p>
							</div>
						{/if}
					</div>
				{/if}
			</div>
		{:else if player.nowPlayingMode === 'cover'}
			<!-- =================================================================
			     MODE A: CLASSIC `1:1` ALBUM COVER VIEW
			     ================================================================= -->
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div
				ontouchstart={handleStagePullTouchStart}
				ontouchmove={handleStagePullTouchMove}
				ontouchend={handleStagePullTouchEnd}
				ontouchcancel={() => {
					touchSwipeStartMs = 0;
					stagePullOffsetY = 0;
				}}
				style={stagePullOffsetY > 0 ? `transform: translateY(${Math.min(260, stagePullOffsetY)}px);` : ''}
				class="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col items-center justify-center gap-4 overflow-y-auto px-5 py-4 transition-transform duration-150 motion-reduce:transition-none"
			>
				<div
					class="relative aspect-square w-60 max-w-[68vw] overflow-hidden rounded-3xl border border-white/15 bg-slate-900 shadow-2xl sm:w-76 md:w-84"
				>
					<img
						src={player.currentTrack.artwork || '/icons/icon-512.png?v=3'}
						alt="{player.currentTrack.album || 'Album'} Cover Artwork"
						width="340"
						height="340"
						class="h-full w-full object-cover"
					/>
				</div>

				<div class="hidden w-56 sm:block">
					<canvas
						bind:this={visualizerCanvas}
						width="240"
						height="28"
						class="block h-7 w-full"
						aria-hidden="true"
					></canvas>
				</div>
			</div>
		{:else if player.nowPlayingMode === 'lyrics'}
			{@const lyricState = player.lyricPlaybackState}
			<!-- =================================================================
			     MODE B: APPLE MUSIC FULL-HEIGHT SING-ALONG LYRICS VIEW
			     (Shrinks Album Cover into a 44x44 Compact Header so Lyrics Get
			     100% of the Middle Screen Height — Never Buried Under Art!)
			     ================================================================= -->
			<div class="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col overflow-hidden px-4 pt-3">
				<!-- Compact 44x44 Song Context Strip -->
				<div
					class="mb-2 flex shrink-0 items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-2"
				>
					<div class="flex min-w-0 items-center gap-2.5">
						<img
							src={player.currentTrack.artwork || '/icons/icon-512.png?v=3'}
							alt="{player.currentTrack.album || 'Album'} cover"
							width="44"
							height="44"
							class="h-11 w-11 shrink-0 rounded-xl border border-white/15 object-cover"
						/>
						<div class="min-w-0">
							<p class="truncate text-sm font-extrabold text-white">
								{musicI18n.trackTitle(player.currentTrack) || 'RaggieSoft Engine Room'}
							</p>
							<p class="truncate text-xs text-slate-300">
								{#if player.currentTrack.version && !String(player.currentTrack.album || '')
										.trim()
										.toLowerCase()
										.startsWith(String(player.currentTrack.version).trim().toLowerCase())}
									<span class="font-semibold text-cyan-300"
										>{musicI18n.trackVersion(
											player.currentTrack.version,
											player.currentTrack
										)}</span
									>
									<span> &bull; </span>
								{/if}
								{player.currentTrack.artist}
								{#if player.currentTrack.featuredArtist}
									<span> &bull; feat. {player.currentTrack.featuredArtist}</span>
								{/if}
							</p>
						</div>
					</div>

					{#if activeAlbumRecord}
						<button
							type="button"
							onclick={() => player.openBooklet(activeAlbumRecord)}
							class="shrink-0 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:bg-white/20 hover:text-white"
						>
							Booklet
						</button>
					{/if}
				</div>

				<!-- Unobstructed Full-Height Synchronized Karaoke Scroll Viewport -->
				<div
					bind:this={stageLyricsEl}
					class="min-h-0 flex-1 overflow-y-auto px-1 py-6 sm:px-4"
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
									class="grid transition-[grid-template-rows,opacity,margin] duration-300 {isCurrent
										? 'my-2 grid-rows-[1fr] opacity-100'
										: 'pointer-events-none my-0 grid-rows-[0fr] opacity-0'}"
								>
									<div class="overflow-hidden">
										<button
											type="button"
											tabindex={isCurrent ? 0 : -1}
											aria-label="Instrumental break before next lyrics"
											onclick={() => {
												player.seek(item.seekTime);
												if (!player.isPlaying) player.play();
											}}
											class="flex min-h-12 w-full items-center rounded-2xl bg-blue-500/20 px-4 py-3 text-left"
										>
											<VocalPauseDots
												dotFills={lyricState.dotFills}
												activeDotIndex={lyricState.activeDotIndex}
												isActive={isCurrent}
												isPlaying={player.isPlaying}
												imminent={lyricState.isImminentVocalEntry}
												{prefersReducedMotion}
												size="lg"
												accent="blue"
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
									style={isCurrent
										? 'background-color: rgba(37, 99, 235, 0.32); color: #ffffff;'
										: isUpNextAfterPause
											? 'color: #f1f5f9;'
											: 'color: rgba(203, 213, 225, 0.62);'}
									class="my-1.5 block min-h-12 w-full whitespace-pre-line rounded-2xl px-4 py-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {isCurrent
										? 'border-l-4 border-blue-400 text-xl leading-snug font-black shadow-lg sm:text-3xl'
										: isUpNextAfterPause
											? 'bg-white/8 text-lg leading-snug font-bold sm:text-2xl'
											: 'text-lg leading-snug font-semibold hover:bg-white/6 sm:text-2xl'}"
								>
									{item.text}
								</button>
							{/if}
						{/each}
					{:else if player.currentTrack.lyrics}
						<div class="whitespace-pre-line px-3 py-4 text-base leading-relaxed text-slate-200 sm:text-lg">
							{musicI18n.trackLyricsText(player.currentTrack)}
						</div>
					{:else}
						<div class="flex h-full flex-col items-center justify-center py-12 text-center">
							<p class="text-sm font-semibold text-slate-300">
								Instrumental recording — no sung lyrics for this track.
							</p>
						</div>
					{/if}
				</div>
			</div>
		{:else if player.nowPlayingMode === 'cinema'}
			{@const cinemaLyricState = player.lyricPlaybackState}
			<!-- =================================================================
			     MODE C: STORY CINEMA VIEW (16:9 Cinema Frame + Synced Karaoke Lyrics)
			     ================================================================= -->
			<div
				class="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col gap-2.5 overflow-hidden px-3 pt-2.5 sm:px-6 lg:grid lg:grid-cols-12 lg:gap-5 {isCompactLandscape
					? 'grid grid-cols-12 gap-3'
					: ''}"
			>
				<!-- 16:9 / 4:3 Story Cinema Frame + Edition / Chapter Strips -->
				<div
					class="flex min-h-0 shrink-0 flex-col items-center justify-start gap-1.5 lg:col-span-7 lg:justify-center {isCompactLandscape
						? 'col-span-7'
						: ''}"
				>
					<div
						class="relative mx-auto w-full overflow-hidden rounded-2xl border border-white/15 bg-black shadow-2xl {isFourByThreeStage
							? 'aspect-[4/3] max-w-xl'
							: 'aspect-video'}"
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
							{#each stageMediaCues as slide, sIdx (`${player.currentTrack?.id || 'track'}:${activeStageShow?.id || 'default'}:${sIdx}:${slide.src}`)}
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
								class="pointer-events-none absolute top-2.5 left-2.5 z-[3] rounded-full border border-dashed border-amber-400/75 bg-black/80 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-200 uppercase"
							>
								Work in Progress
							</div>
						{/if}

						{#if !player.isPlaying && player.currentTrack.audioUrl}
							<div class="absolute inset-0 z-[3] flex items-center justify-center bg-black/35">
								<button
									type="button"
									onclick={() => player.play()}
									class="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/30 bg-rose-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-2xl transition hover:bg-rose-500 sm:text-sm"
								>
									<span>&#9654; Play Story Cinema</span>
								</button>
							</div>
						{/if}

						<!-- Scene Badge & Prev/Next Scene Controls -->
						<div
							class="pointer-events-none absolute inset-x-0 bottom-0 z-[4] flex items-center justify-between gap-2 bg-gradient-to-t from-black/75 via-black/20 to-transparent px-3 py-2 pt-6"
						>
							<span class="rounded-full bg-black/75 px-2.5 py-0.5 font-mono text-[10px] font-bold text-white">
								{#if hasDomePlaceholder}
									Dome Preview
								{:else if isMultiChapterCinema && activeCinemaChapter}
									Ch. {activeCinemaChapter.chapterNum}/{storyCinemaChapters.length} &bull; Scene {activeSlideIdx +
										1}/{stageMediaCues.length}
								{:else}
									Scene {activeSlideIdx + 1} of {stageMediaCues.length}
								{/if}
							</span>

							{#if stageMediaCues.length > 1 || isMultiChapterCinema}
								<div class="flex items-center gap-1">
									{#if manualSlideOverrideIdx !== null}
										<button
											type="button"
											onclick={() => (manualSlideOverrideIdx = null)}
											class="pointer-events-auto rounded-full bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white"
										>
											Sync
										</button>
									{/if}
									<button
										type="button"
										onclick={() => stepCinemaSlide(-1)}
										aria-label="Previous scene"
										class="pointer-events-auto inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/75 text-xs font-bold text-white hover:bg-white/20"
									>
										&larr;
									</button>
									<button
										type="button"
										onclick={() => stepCinemaSlide(1)}
										aria-label="Next scene"
										class="pointer-events-auto inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/75 text-xs font-bold text-white hover:bg-white/20"
									>
										&rarr;
									</button>
								</div>
							{/if}
						</div>
					</div>

					<!-- Optional Edition Picker & Chapter Strip -->
					{#if showStageVersionPicker && !isCompactLandscape}
						<div
							class="flex w-full items-center gap-1.5 overflow-x-auto py-0.5"
							role="group"
							aria-label="Story Cinema editions"
						>
							{#each availableStageShows as showItem (showItem.id)}
								{@const isSelectedShow = player.currentTrack.activeStageShowId === showItem.id}
								<button
									type="button"
									onclick={() => switchStageShowVersion(showItem.id)}
									class="shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition {isSelectedShow
										? 'bg-indigo-600 text-white'
										: 'border border-white/15 bg-white/5 text-slate-300 hover:text-white'}"
								>
									{showItem.shortLabel || showItem.label}
								</button>
							{/each}
						</div>
					{/if}

					{#if isMultiChapterCinema && !isCompactLandscape}
						<div
							bind:this={chapterTimelineStripEl}
							class="flex w-full items-center gap-1.5 overflow-x-auto py-0.5"
							role="group"
							aria-label="Story Cinema chapters"
						>
							{#each storyCinemaChapters as chItem, cPos (chItem.queueIndex)}
								<button
									type="button"
									data-stage-chapter-pill={cPos}
									onclick={() => jumpToCinemaChapter(chItem.queueIndex, 0)}
									class="shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition {cPos ===
									activeCinemaChapterPos
										? 'bg-amber-500 text-slate-950'
										: 'border border-white/15 bg-white/5 text-slate-300 hover:text-white'}"
								>
									Ch. {chItem.chapterNum} &bull; {chItem.shortTitle}
								</button>
							{/each}
						</div>
					{/if}
				</div>

				<!-- Companion Synced Karaoke Lyrics Below (Portrait) / Right Column (Desktop & Landscape) -->
				<div
					bind:this={stageLyricsEl}
					class="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-white/10 bg-white/5 px-3.5 py-3 lg:col-span-5 {isCompactLandscape
						? 'col-span-5'
						: ''}"
				>
					{#if player.lyricTimeline.length > 0}
						{#each player.lyricTimeline as item, tIdx (item.id)}
							{@const isCurrent = tIdx === cinemaLyricState.activeIndex}
							{@const isUpNextAfterPause =
								cinemaLyricState.isVocalPause && tIdx === cinemaLyricState.upcomingVocalIndex}

							{#if item.kind === 'pause'}
								<div
									id="stage-timeline-{item.id}"
									aria-hidden={!isCurrent}
									class="grid transition-[grid-template-rows,opacity] duration-300 {isCurrent
										? 'my-1 grid-rows-[1fr] opacity-100'
										: 'pointer-events-none my-0 grid-rows-[0fr] opacity-0'}"
								>
									<div class="overflow-hidden">
										<button
											type="button"
											tabindex={isCurrent ? 0 : -1}
											aria-label="Instrumental break before next lyrics"
											onclick={() => {
												player.seek(item.seekTime);
												if (!player.isPlaying) player.play();
											}}
											class="flex min-h-10 w-full items-center rounded-xl bg-rose-500/20 px-3 py-2"
										>
											<VocalPauseDots
												dotFills={cinemaLyricState.dotFills}
												activeDotIndex={cinemaLyricState.activeDotIndex}
												isActive={isCurrent}
												isPlaying={player.isPlaying}
												imminent={cinemaLyricState.isImminentVocalEntry}
												{prefersReducedMotion}
												size="md"
												accent="rose"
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
									style={isCurrent
										? 'background-color: rgba(225, 29, 72, 0.28); color: #ffffff;'
										: isUpNextAfterPause
											? 'color: #f8fafc;'
											: 'color: rgba(203, 213, 225, 0.65);'}
									class="my-1 block min-h-10 w-full whitespace-pre-line rounded-xl px-3.5 py-2 text-left transition {isCurrent
										? 'border-l-4 border-rose-400 text-base leading-snug font-extrabold shadow-md sm:text-lg'
										: 'text-sm leading-snug font-semibold hover:bg-white/6 sm:text-base'}"
								>
									{item.text}
								</button>
							{/if}
						{/each}
					{:else if activeSlide?.caption}
						<div class="space-y-2 p-2">
							<p class="text-[11px] font-extrabold tracking-wider text-rose-300 uppercase">
								{musicI18n.sceneKicker(activeSlide) || 'Story Scene'}
							</p>
							<p class="text-sm leading-relaxed text-slate-200">
								{musicI18n.sceneCaption(activeSlide)}
							</p>
						</div>
					{:else}
						<p class="py-8 text-center text-xs text-slate-400">
							Instrumental Story Cinema presentation.
						</p>
					{/if}
				</div>
			</div>
		{:else if player.nowPlayingMode === 'versions'}
			<!-- =================================================================
			     MODE F: `SONG VERSIONS & ERAS` IN-PLACE SWITCHER VIEW
			     ================================================================= -->
			<div class="mx-auto min-h-0 w-full max-w-3xl flex-1 space-y-3 overflow-y-auto px-4 py-4">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div>
						<h3 class="text-base font-extrabold text-white">
							Song Versions &amp; Eras ({currentRelatedSongs.length + 1})
						</h3>
						<p class="text-xs text-slate-300">
							Switch recordings in place while keeping the rest of your Up Next queue intact, or tap
							Play Next to compare two eras back-to-back.
						</p>
					</div>
					<button
						type="button"
						onclick={() => player.openNowPlaying('auto')}
						class="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold text-slate-200 hover:bg-white/20 hover:text-white"
					>
						Back to Player
					</button>
				</div>

				{#if queueActionNotice}
					<div
						role="status"
						aria-live="polite"
						class="rounded-xl border border-emerald-400/40 bg-emerald-950/45 px-3.5 py-2 text-xs font-bold text-emerald-200"
					>
						{queueActionNotice}
					</div>
				{/if}

				<!-- Active Recording Card -->
				<div class="flex items-center justify-between gap-3 rounded-2xl border border-blue-400/60 bg-blue-600/20 p-3">
					<div class="flex min-w-0 items-center gap-3">
						<img
							src={player.currentTrack.artwork || '/icons/icon-192.png?v=3'}
							alt=""
							aria-hidden="true"
							width="48"
							height="48"
							class="h-12 w-12 shrink-0 rounded-xl border border-white/15 object-cover"
						/>
						<div class="min-w-0">
							<div class="flex flex-wrap items-center gap-1.5">
								<span class="truncate text-sm font-extrabold text-white">
									{player.currentTrack.year ? `${player.currentTrack.year} • ` : ''}{player.currentTrack.album}
								</span>
								<span class="rounded-full bg-blue-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
									Playing Now
								</span>
							</div>
							<p class="truncate text-xs text-slate-200">
								{player.currentTrack.version || 'Studio Album Recording'} &bull; {player.currentTrack.artist}
							</p>
						</div>
					</div>
					<span class="shrink-0 font-mono text-xs text-slate-200">
						{player.currentTrack.duration || ''}
					</span>
				</div>

				<!-- Alternate Era Recordings -->
				<div class="space-y-2">
					{#each currentRelatedSongs as rel (rel.key)}
						<div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 transition hover:bg-white/10">
							<div class="flex min-w-0 flex-1 items-center gap-3">
								<img
									src={rel.album.artwork || '/icons/icon-192.png?v=3'}
									alt=""
									aria-hidden="true"
									width="48"
									height="48"
									class="h-12 w-12 shrink-0 rounded-xl border border-white/15 object-cover"
								/>
								<div class="min-w-0">
									<div class="flex flex-wrap items-center gap-1.5">
										<p class="truncate text-sm font-bold text-white">
											{rel.releaseYear} &bull; {rel.album.title}
										</p>
										{#if Array.isArray(rel.track.stageMedia) && rel.track.stageMedia.length > 0}
											<span class="rounded-full border border-rose-400/45 bg-rose-950/60 px-2 py-0.5 text-[10px] font-bold text-rose-200">
												Story Cinema
											</span>
										{/if}
									</div>
									<p class="truncate text-xs text-slate-300">
										{musicI18n.trackVersion(rel.versionLabel, rel.track)} &bull; {rel.album.artist}
										{#if rel.track.duration}
											&bull; {rel.track.duration}
										{/if}
									</p>
								</div>
							</div>

							<div class="flex shrink-0 items-center gap-1.5">
								<button
									type="button"
									disabled={!rel.track.isPlayable}
									onclick={() => playRelatedVersion(rel)}
									class="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-blue-500 disabled:opacity-45"
								>
									Switch Version
								</button>
								<button
									type="button"
									disabled={!rel.track.isPlayable}
									onclick={() => queueRelatedVersionNext(rel)}
									class="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:bg-white/20 hover:text-white disabled:opacity-45"
								>
									Play Next
								</button>
							</div>
						</div>
					{/each}
				</div>
			</div>
		{:else if player.nowPlayingMode === 'queue'}
			<!-- =================================================================
			     MODE D: `UP NEXT` INTERACTIVE QUEUE VIEW
			     ================================================================= -->
			<div class="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col overflow-hidden px-4 pt-3">
				<div class="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2">
					<h3 class="text-sm font-extrabold tracking-wide text-white uppercase">
						Up Next ({player.queue.length}
						{player.queue.length === 1 ? 'Song' : 'Songs'})
					</h3>
					<div class="flex flex-wrap items-center gap-1.5">
						{#if player.queue.length > 0}
							<button
								type="button"
								onclick={() => {
									saveQueuePlaylistName = `${player.currentTrack?.artist || 'Engine Room'} Mix`;
									isSavingQueueFormOpen = !isSavingQueueFormOpen;
								}}
								class="rounded-full bg-blue-600 px-3 py-1 text-xs font-bold text-white hover:bg-blue-500"
							>
								Save as Playlist
							</button>
						{/if}
						{#if player.currentIndex >= 0 && player.currentIndex + 1 < player.queue.length}
							<button
								type="button"
								onclick={() => player.clearUpcomingQueue()}
								class="rounded-full border border-rose-400/40 bg-rose-950/40 px-3 py-1 text-xs font-bold text-rose-200 hover:bg-rose-900/50"
							>
								Clear Upcoming ({player.queue.length - (player.currentIndex + 1)})
							</button>
						{/if}
						<button
							type="button"
							onclick={() => player.openNowPlaying('auto')}
							class="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold text-slate-200 hover:bg-white/20 hover:text-white"
						>
							Back to Visuals
						</button>
					</div>
				</div>

				{#if isSavingQueueFormOpen}
					<div class="mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-blue-400/40 bg-blue-950/35 p-2.5">
						<label for="save-queue-playlist-input" class="sr-only">Playlist Name</label>
						<input
							id="save-queue-playlist-input"
							type="text"
							bind:value={saveQueuePlaylistName}
							placeholder="Playlist Name"
							class="min-w-44 flex-1 rounded-lg border border-white/20 bg-slate-950/80 px-3 py-1.5 text-xs text-white placeholder-slate-400 focus:border-blue-400 focus:outline-none"
						/>
						<button
							type="button"
							onclick={submitSaveQueueAsPlaylist}
							class="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-500"
						>
							Save ({player.queue.length} Songs)
						</button>
						<button
							type="button"
							onclick={() => (isSavingQueueFormOpen = false)}
							class="rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
						>
							Cancel
						</button>
					</div>
				{/if}

				{#if queueActionNotice}
					<div
						role="status"
						aria-live="polite"
						class="mb-2 rounded-xl border border-emerald-400/40 bg-emerald-950/45 px-3.5 py-2 text-xs font-bold text-emerald-200"
					>
						{queueActionNotice}
					</div>
				{/if}

				<div class="min-h-0 flex-1 space-y-1.5 overflow-y-auto py-1">
					{#if player.queue.length === 0}
						<p class="py-12 text-center text-sm text-slate-400">
							No songs queued yet. Pick any album, playlist, or radio station to start listening.
						</p>
					{:else}
						{#each player.queue as qTrack, qIdx (`${qTrack.id || qIdx}-${qIdx}`)}
							{@const isPlayingRow = qIdx === player.currentIndex}
							<div
								class="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 {isPlayingRow
									? 'border-blue-400/60 bg-blue-600/25'
									: 'border-white/10 bg-white/5 hover:bg-white/10'}"
							>
								<button
									type="button"
									onclick={() => {
										player.currentIndex = qIdx;
										player.loadTrack(qTrack, true, true);
									}}
									class="flex min-w-0 flex-1 items-center gap-3 text-left"
								>
									<span class="w-6 shrink-0 text-center font-mono text-xs font-bold text-slate-400">
										{isPlayingRow ? '▶' : qIdx + 1}
									</span>
									<div class="min-w-0 flex-1">
										<p class="truncate text-sm font-bold text-white">
											{musicI18n.trackTitle(qTrack)}
										</p>
										<p class="truncate text-xs text-slate-400">
											{#if qTrack.version && !String(qTrack.album || '')
													.trim()
													.toLowerCase()
													.startsWith(String(qTrack.version).trim().toLowerCase())}
												<span class="font-semibold text-cyan-300"
													>{musicI18n.trackVersion(qTrack.version, qTrack)}</span
												>
												<span> &bull; </span>
											{/if}
											{qTrack.artist} &bull; {qTrack.album}
										</p>
									</div>
								</button>

								<div class="flex shrink-0 items-center gap-1">
									<span class="mr-1 font-mono text-xs text-slate-400">{qTrack.duration || ''}</span>
									<button
										type="button"
										disabled={qIdx === 0}
										onclick={() => player.moveQueueItem(qIdx, qIdx - 1)}
										aria-label="Move {qTrack.title} up in queue"
										class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold text-slate-300 hover:bg-white/15 hover:text-white disabled:opacity-30"
									>
										&uarr;
									</button>
									<button
										type="button"
										disabled={qIdx + 1 >= player.queue.length}
										onclick={() => player.moveQueueItem(qIdx, qIdx + 1)}
										aria-label="Move {qTrack.title} down in queue"
										class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold text-slate-300 hover:bg-white/15 hover:text-white disabled:opacity-30"
									>
										&darr;
									</button>
									<button
										type="button"
										onclick={() => player.removeFromQueue(qIdx)}
										aria-label="Remove {qTrack.title} from queue"
										class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/15 hover:text-white"
									>
										&times;
									</button>
								</div>
							</div>
						{/each}
					{/if}
				</div>
			</div>
		{:else}
			<!-- =================================================================
			     MODE E: `SONG STORY, BOOKLET & ALTERNATE VERSIONS` VIEW
			     ================================================================= -->
			<div
				class="mx-auto min-h-0 w-full max-w-3xl flex-1 space-y-4 overflow-y-auto px-4 py-4"
			>
				<div class="flex items-center justify-between gap-2">
					<h3 class="text-base font-extrabold text-white">Song Story &amp; Alternate Versions</h3>
					<button
						type="button"
						onclick={() => player.openNowPlaying('auto')}
						class="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold text-slate-200 hover:bg-white/20 hover:text-white"
					>
						Back to Player
					</button>
				</div>

				{#if hasStoryCinema && activeSlide}
					<div class="rounded-2xl border border-rose-500/40 bg-white/5 p-4">
						<div class="flex flex-wrap items-center justify-between gap-2">
							<span class="text-xs font-extrabold tracking-wider text-rose-300 uppercase">
								Scene {activeSlideIdx + 1} of {stageMediaCues.length}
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
									class="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-500"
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

				{#if player.currentTrack.loreNote}
					<div class="rounded-2xl border border-white/10 bg-white/5 p-4">
						<p class="mb-2 text-xs font-extrabold tracking-wider text-blue-300 uppercase">
							Behind the Song
						</p>
						<div class="prose prose-sm max-w-none text-slate-200 prose-invert">
							<!-- eslint-disable-next-line svelte/no-at-html-tags -->
							{@html musicI18n.trackLoreHtml(player.currentTrack)}
						</div>
					</div>
				{/if}

				{#if currentRelatedSongs.length > 0}
					<div class="space-y-2.5 rounded-2xl border border-purple-400/35 bg-purple-950/25 p-4">
						<div class="flex flex-wrap items-center justify-between gap-2">
							<p class="text-xs font-extrabold tracking-wider text-purple-200 uppercase">
								Alternate Recordings &amp; Versions ({currentRelatedSongs.length})
							</p>
							{#if currentComparisonData.queue.length > 1}
								<button
									type="button"
									onclick={compareCurrentSongVersions}
									class="rounded-full bg-purple-600 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-purple-500"
								>
									&#9654; Compare All {currentComparisonData.queue.length} Versions
								</button>
							{/if}
						</div>

						<div class="space-y-1.5">
							{#each currentRelatedSongs as rel (rel.key)}
								<div
									class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2"
								>
									<div class="min-w-0 flex-1">
										<p class="truncate text-xs font-bold text-white">
											{rel.album.title} ({rel.releaseYear})
										</p>
										<p class="truncate text-[11px] text-slate-300">
											{musicI18n.trackVersion(rel.versionLabel, rel.track)}
											{#if rel.track.duration}
												&bull; {rel.track.duration}
											{/if}
										</p>
									</div>
									<div class="flex shrink-0 items-center gap-1.5">
										<button
											type="button"
											disabled={!rel.track.isPlayable}
											onclick={() => playRelatedVersion(rel)}
											class="rounded-lg bg-purple-600 px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-purple-500 disabled:opacity-45"
										>
											Switch Version
										</button>
										<button
											type="button"
											disabled={!rel.track.isPlayable}
											onclick={() => queueRelatedVersionNext(rel)}
											class="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-white/20 disabled:opacity-45"
										>
											Play Next
										</button>
									</div>
								</div>
							{/each}
						</div>
					</div>
				{/if}

				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					{#if companionNovel}
						<div class="rounded-2xl border border-blue-400/35 bg-blue-950/30 p-4">
							<p class="text-[11px] font-extrabold tracking-wider text-blue-300 uppercase">
								Companion Novel &bull; Ocean View Archives
							</p>
							<h4 class="mt-1 text-base font-bold text-white">{companionNovel.bookTitle}</h4>
							<p class="mt-1 text-xs text-slate-200">{companionNovel.tagline}</p>
							<a
								href={companionNovel.webUrl}
								target="_blank"
								rel="noopener noreferrer"
								onclick={(e) => handleSceneBookClick(e, companionNovel.bookSlug)}
								class="mt-3 inline-flex min-h-10 items-center rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500"
							>
								Read in RaggieSoft Book Reader &rarr;
							</a>
						</div>
					{/if}

					<div class="rounded-2xl border border-teal-400/35 bg-teal-950/25 p-4">
						<p class="text-[11px] font-extrabold tracking-wider text-teal-300 uppercase">
							Liner Archive &bull; RaggieSoft Backstage
						</p>
						<h4 class="mt-1 text-base font-bold text-white">Production Dossiers &amp; Booklets</h4>
						<p class="mt-1 text-xs text-slate-200">
							Explore album liner booklets, studio history, and behind-the-scenes story dossiers across the roster.
						</p>
						<a
							href="https://backstage.raggiesoft.com/music"
							target="_blank"
							rel="noopener noreferrer"
							onclick={handleBackstageCompanionClick}
							class="mt-3 inline-flex min-h-10 items-center rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-500"
						>
							Explore in RaggieSoft Backstage &rarr;
						</a>
					</div>
				</div>
			</div>
		{/if}

		<!-- =====================================================================
		     3. DEDICATED BOTTOM TRANSPORT & UTILITY DECK (Never Overlaps Lyrics!)
		     ===================================================================== -->
		<footer
			onfocusin={handleChromeFocusIn}
			onfocusout={handleChromeFocusOut}
			class="er-stage-safe-bottom-bar z-30 shrink-0 border-t border-white/10 px-4 pt-3 backdrop-blur-xl transition-[transform,opacity] duration-300 motion-reduce:transition-none sm:px-6 {isFullscreenMode
				? 'absolute inset-x-0 bottom-0 bg-black/85 ' +
					(effectiveControlsVisible
						? 'translate-y-0 opacity-100'
						: 'pointer-events-none translate-y-full opacity-0')
				: 'relative bg-[#080f22]/98 ' + (isAmbientDimmed ? 'opacity-20 hover:opacity-100' : 'opacity-100')}"
		>
			<div class="mx-auto flex w-full max-w-3xl flex-col gap-2">
				<!-- Row 1: Song Title + Visiting Artist Pill + Artist / Album Link + Favorite -->
				<div class="flex items-center justify-between gap-3">
					<div class="min-w-0 flex-1">
						<div class="flex flex-wrap items-center gap-1.5">
							<h2
								id="listening-stage-heading"
								class="truncate text-base font-black tracking-tight text-white sm:text-lg"
							>
								{musicI18n.trackTitle(player.currentTrack) || 'Select a Song'}
							</h2>
							{#if player.currentTrack.featuredArtist}
								<span
									class="shrink-0 rounded-full border border-indigo-400/45 bg-indigo-950/80 px-2 py-0.5 text-[10px] font-bold text-indigo-200"
								>
									feat. {player.currentTrack.featuredArtist}
								</span>
							{/if}
							{#if player.currentTrack.version && !String(player.currentTrack.album || '')
									.trim()
									.toLowerCase()
									.startsWith(String(player.currentTrack.version).trim().toLowerCase())}
								<span
									class="shrink-0 rounded-full border border-cyan-400/45 bg-cyan-950/80 px-2 py-0.5 text-[10px] font-semibold text-cyan-200"
								>
									{musicI18n.trackVersion(player.currentTrack.version, player.currentTrack)}
								</span>
							{/if}
						</div>

						<p class="truncate text-xs font-medium text-blue-300">
							{#if player.currentTrack.artistSlug}
								<a
									href={resolve('/[artist]', { artist: player.currentTrack.artistSlug })}
									onclick={closeListeningStage}
									class="hover:text-white hover:underline"
								>
									{player.currentTrack.artist}
								</a>
							{:else}
								<span>{player.currentTrack.artist || 'Engine Room Records'}</span>
							{/if}
							{#if player.currentTrack.album}
								<span class="text-slate-400"> &bull; </span>
								{#if player.currentTrack.artistSlug && player.currentTrack.albumSlug}
									<a
										href={resolve('/[artist]/[album]', {
											artist: player.currentTrack.artistSlug,
											album: player.currentTrack.albumSlug
										})}
										onclick={closeListeningStage}
										class="hover:text-white hover:underline"
									>
										{player.currentTrack.album}
									</a>
								{:else}
									<span>{player.currentTrack.album}</span>
								{/if}
							{/if}
						</p>
					</div>

					{#if player.currentTrack.id}
						<button
							type="button"
							onclick={() => listenerVault.toggleFavoriteTrack(player.currentTrack.id)}
							aria-pressed={isFavorite}
							aria-label={isFavorite ? 'Remove from Favorites' : 'Save to Favorites'}
							class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition {isFavorite
								? 'border-rose-400 bg-rose-600 text-white'
								: 'border-white/15 bg-white/10 text-slate-200 hover:bg-white/20'}"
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

				<!-- Row 2: Scrubber + Elapsed / Total Time -->
				<div class="flex items-center gap-2.5">
					<span class="w-10 shrink-0 text-right font-mono text-[11px] font-semibold text-slate-300">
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
					<span class="w-10 shrink-0 font-mono text-[11px] font-semibold text-slate-300">
						{player.formattedDuration}
					</span>
				</div>

				<!-- Row 3: Full 5-Button Transport (`Shuffle • Prev • Play/Pause • Next • Repeat` — Fits Every Phone!) -->
				<div class="flex items-center justify-between gap-2 sm:justify-center sm:gap-4">
					<button
						type="button"
						onclick={() => player.toggleShuffle()}
						aria-pressed={player.isShuffle}
						aria-label={player.isShuffle ? 'Turn Shuffle off' : 'Turn Shuffle on'}
						class="inline-flex h-11 w-11 items-center justify-center rounded-full border transition {player.isShuffle
							? 'border-blue-400 bg-blue-600 text-white'
							: 'border-white/15 bg-white/10 text-slate-200 hover:bg-white/20'}"
					>
						<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2.1"
								d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"
							/>
						</svg>
					</button>

					<button
						type="button"
						onclick={() => player.prev()}
						disabled={!player.currentTrack.audioUrl}
						aria-label="Previous song"
						class="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-40"
					>
						<svg class="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
							<path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
						</svg>
					</button>

					<button
						type="button"
						onclick={() => player.togglePlay()}
						disabled={!player.currentTrack.audioUrl}
						aria-label={player.isPlaying ? 'Pause' : 'Play'}
						class="inline-flex h-13 min-w-28 items-center justify-center gap-2 rounded-full bg-blue-600 px-6 text-sm font-extrabold text-white shadow-lg shadow-blue-600/35 transition hover:bg-blue-500 disabled:opacity-40"
					>
						{#if player.isPlaying}
							<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
								<path d="M6 5h4v14H6zm8 0h4v14h-4z" />
							</svg>
							<span>Pause</span>
						{:else}
							<svg
								class="h-4 w-4 translate-x-0.5 fill-current"
								viewBox="0 0 24 24"
								aria-hidden="true"
							>
								<path d="M8 5v14l11-7z" />
							</svg>
							<span>Play</span>
						{/if}
					</button>

					<button
						type="button"
						onclick={() => player.next()}
						disabled={!player.currentTrack.audioUrl}
						aria-label="Next song"
						class="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-40"
					>
						<svg class="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
							<path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
						</svg>
					</button>

					<button
						type="button"
						onclick={() => player.toggleRepeat()}
						aria-label="Repeat mode: {player.repeatMode === 'none'
							? 'Off'
							: player.repeatMode === 'all'
								? 'Repeat Queue'
								: 'Repeat One Song'}"
						class="inline-flex h-11 min-w-11 items-center justify-center gap-0.5 rounded-full border px-2.5 text-xs font-bold transition {player.repeatMode !==
						'none'
							? 'border-blue-400 bg-blue-600 text-white'
							: 'border-white/15 bg-white/10 text-slate-200 hover:bg-white/20'}"
					>
						<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2.1"
								d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"
							/>
						</svg>
						{#if player.repeatMode === 'one'}
							<span class="font-mono text-[10px] font-extrabold">1</span>
						{/if}
					</button>
				</div>

				<!-- Row 4: Apple Music-Style Bottom Utility Row (`Quality • Versions • Story • Up Next • Share`) -->
				{#if !isFullscreenMode}
					<div class="flex flex-wrap items-center justify-center gap-1.5 pt-0.5 sm:justify-between">
						<button
							type="button"
							onclick={() => player.cycleStreamingQuality()}
							class="rounded-full border border-white/15 bg-white/8 px-3 py-1.5 font-mono text-[11px] font-bold whitespace-nowrap text-emerald-300 transition hover:bg-white/15"
						>
							{player.isPlayingHighQuality ? '320 kbps' : '128 kbps'}
						</button>

						{#if currentRelatedSongs.length > 0}
							<button
								type="button"
								onclick={() =>
									(player.nowPlayingMode =
										player.nowPlayingMode === 'versions' ? 'cover' : 'versions')}
								class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition {player.nowPlayingMode ===
								'versions'
									? 'border-blue-400 bg-blue-600 text-white'
									: 'border-blue-400/50 bg-blue-600/25 text-blue-100 hover:bg-blue-600/40'}"
							>
								<span>Versions</span>
								<span class="rounded-full bg-white/20 px-1.5 py-0.5 font-mono text-[10px] leading-none font-black text-white">
									{currentRelatedSongs.length + 1}
								</span>
							</button>
						{/if}

						<button
							type="button"
							onclick={() =>
								(player.nowPlayingMode =
									player.nowPlayingMode === 'story' ? 'cover' : 'story')}
							class="rounded-full border px-3 py-1.5 text-xs font-bold whitespace-nowrap transition {player.nowPlayingMode ===
							'story'
								? 'border-blue-400 bg-blue-600 text-white'
								: 'border-white/15 bg-white/8 text-slate-200 hover:bg-white/15'}"
						>
							Story
						</button>

						<button
							type="button"
							onclick={() =>
								(player.nowPlayingMode =
									player.nowPlayingMode === 'queue' ? 'cover' : 'queue')}
							class="rounded-full border px-3 py-1.5 text-xs font-bold whitespace-nowrap transition {player.nowPlayingMode ===
							'queue'
								? 'border-blue-400 bg-blue-600 text-white'
								: 'border-white/15 bg-white/8 text-slate-200 hover:bg-white/15'}"
						>
							Up Next ({player.queue.length})
						</button>

						{#if player.currentTrack.id}
							<button
								type="button"
								onclick={() => void openStageShareDialog()}
								class="rounded-full border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-bold whitespace-nowrap text-slate-200 transition hover:bg-white/15"
							>
								Share
							</button>
						{/if}
					</div>
				{/if}
			</div>
		</footer>

		<!-- =====================================================================
		     4. `•••` OPTIONS DRAWER (`Quality`, `Sound Shaping`, `Sleep Timer`,
		        `Booklet`, `Edition Switcher`, & `Share`)
		     ===================================================================== -->
		{#if isStageMenuOpen}
			<div class="fixed inset-0 z-40 flex justify-end">
				<button
					type="button"
					tabindex="-1"
					aria-label="Close options menu"
					onclick={() => toggleStageMenu(false)}
					class="absolute inset-0 bg-black/65 backdrop-blur-xs"
				></button>

				<aside
					bind:this={stageMenuDrawerEl}
					id="stage-options-drawer"
					aria-label="Now Playing Options"
					style="background-color: #0b132b;"
					class="er-stage-safe-top-bar er-stage-safe-bottom-bar relative z-10 flex h-full w-full max-w-sm flex-col overflow-y-auto border-l border-white/15 px-5 shadow-2xl"
				>
					<div class="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
						<div>
							<p class="text-[11px] font-extrabold tracking-wider text-blue-300 uppercase">
								Now Playing
							</p>
							<h3 class="text-base font-extrabold text-white">Audio &amp; Playback Options</h3>
						</div>
						<button
							bind:this={stageMenuCloseBtnEl}
							type="button"
							onclick={() => toggleStageMenu(false)}
							aria-label="Close options menu"
							class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-sm font-bold text-white"
						>
							&times;
						</button>
					</div>

					<div class="mt-4 space-y-4 pb-6">
						<button
							type="button"
							onclick={() => player.cycleStreamingQuality()}
							class="flex min-h-11 w-full items-center justify-between rounded-xl border border-white/15 bg-white/8 px-3.5 py-2.5 text-left text-xs font-bold text-white"
						>
							<span>Streaming Audio Quality</span>
							<span class="rounded-md bg-black/50 px-2 py-0.5 text-[11px] text-emerald-300">
								{player.activeStreamQualityBadge}
							</span>
						</button>

						<button
							type="button"
							onclick={() => player.cycleSoundPreset()}
							class="flex min-h-11 w-full items-center justify-between rounded-xl border border-white/15 bg-white/8 px-3.5 py-2.5 text-left text-xs font-bold text-white"
						>
							<span>Sound Preset</span>
							<span class="rounded-md bg-black/50 px-2 py-0.5 text-[11px] text-blue-300">
								{player.activeSoundPresetMeta.shortLabel}
							</span>
						</button>

						<button
							type="button"
							onclick={() => player.cycleSleepTimer()}
							class="flex min-h-11 w-full items-center justify-between rounded-xl border border-white/15 bg-white/8 px-3.5 py-2.5 text-left text-xs font-bold text-white"
						>
							<span>Sleep Timer (Gentle Fade)</span>
							<span class="rounded-md bg-black/50 px-2 py-0.5 text-[11px] text-slate-200">
								{player.sleepTimerMinutes ? `${player.sleepTimerMinutes} min` : 'Off'}
							</span>
						</button>

						<button
							type="button"
							onclick={() => player.toggleAmbientStage()}
							class="flex min-h-11 w-full items-center justify-between rounded-xl border border-white/15 bg-white/8 px-3.5 py-2.5 text-left text-xs font-bold text-white"
						>
							<span>Ambient Stage (Auto-Dim Controls)</span>
							<span class="rounded-md bg-black/50 px-2 py-0.5 text-[11px] text-blue-300">
								{player.isAmbientStage ? 'On' : 'Off'}
							</span>
						</button>

						{#if activeAlbumRecord}
							<button
								type="button"
								onclick={() => {
									toggleStageMenu(false);
									player.openBooklet(activeAlbumRecord);
								}}
								class="flex min-h-11 w-full items-center justify-between rounded-xl border border-white/15 bg-white/8 px-3.5 py-2.5 text-left text-xs font-bold text-white"
							>
								<span>Digital Album Booklet</span>
								<span>&rarr;</span>
							</button>
						{/if}

						{#if showStageVersionPicker}
							<div class="space-y-1.5 pt-2">
								<p class="text-[11px] font-extrabold tracking-wider text-indigo-300 uppercase">
									Story Cinema Edition
								</p>
								{#each availableStageShows as menuShowItem (menuShowItem.id)}
									<button
										type="button"
										onclick={() => switchStageShowVersion(menuShowItem.id)}
										class="flex min-h-10 w-full items-center justify-between rounded-xl border px-3.5 py-2 text-left text-xs font-bold {player
											.currentTrack.activeStageShowId === menuShowItem.id
											? 'border-indigo-400 bg-indigo-600 text-white'
											: 'border-white/15 bg-white/8 text-slate-200'}"
									>
										<span>{menuShowItem.label}</span>
									</button>
								{/each}
							</div>
						{/if}

						{#if planetariumDomeShowUrl}
							<a
								href={planetariumDomeShowUrl}
								target="_blank"
								rel="noopener noreferrer"
								class="flex min-h-11 w-full items-center justify-between rounded-xl border border-amber-400/45 bg-amber-950/40 px-3.5 py-2.5 text-left text-xs font-bold text-amber-200"
							>
								<span>Open in Planetarium Dome</span>
								<span>&nearr;</span>
							</a>
						{/if}

						<div class="rounded-xl border border-white/10 bg-black/35 p-3 text-[11px] text-slate-300">
							{isScreenWakeLocked
								? 'Display stays awake automatically while Now Playing is actively playing.'
								: 'Display sleeps normally while music is paused.'}
						</div>
					</div>
				</aside>
			</div>
		{/if}
	</div>
{/if}

<style>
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
</style>
