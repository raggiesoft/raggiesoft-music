<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/+layout.svelte
	 * ROUTE SCOPE: Global Visual Shell Wrapping EVERY Page on
	 *              `https://music.raggiesoft.com/*`
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * Think of `+layout.svelte` as the "picture frame" around the entire website.
	 * When you click from `/` (Home) to `/discography` or `/the-stardust-engine`,
	 * SvelteKit does NOT tear down and reload this layout! Instead, this layout
	 * stays mounted in the browser—which is the secret to how our `<Player />`
	 * bar at the bottom keeps playing music continuously without skipping a beat
	 * while the middle of the screen (`{@render children()}`) swaps from page to page!
	 *
	 * HOW `+layout.svelte` PAIRS WITH `+layout.js` AND CHILD `+page.svelte` FILES:
	 * - `+layout.js` sets global build options (`prerender = true`, `ssr = true`).
	 * - `+layout.svelte` (this file) receives whatever child `+page.svelte` matches
	 *   the current URL via `let { children } = $props()`, and renders that page
	 *   inside `<main>` using `{@render children()}`.
	 *
	 * Architectural Responsibilities:
	 * 1. Adaptive Theme & OS Color Scheme Initialization:
	 *    - Invokes `themeManager.init()` on mount to bind the OS
	 *      `window.matchMedia('(prefers-color-scheme: dark)')` listener and sync
	 *      with `localStorage` (`engine_room_settings`).
	 * 2. Dual Logo Rendering (Light vs. Dark Mode):
	 *    - Renders both `/logos/engine-room-records-logo.png` (pure black on
	 *      transparent background for light mode, `.er-logo-light`) and
	 *      `/logos/engine-room-records-logo-white.png` (pure white on transparent
	 *      background for dark mode, `.er-logo-dark`). CSS rules in `app.css`
	 *      toggle their visibility instantaneously with zero layout shift or FOUC.
	 * 3. Global Navigation, Dual-Timelines Disclaimer, Footer & Persistent Audio:
	 *    - Renders the RaggieSoft Network bar, sticky header, mobile drawer,
	 *      context-aware Dual Timelines / DSP Verification notice, legal footer,
	 *      global Search & Add-to-Playlist modals, and the `<Player />` audio deck.
	 * ============================================================================
	 */

	// Import the global Tailwind CSS + custom theme stylesheet once for the whole app.
	import '../app.css';

	// `onMount` schedules a function to run ONLY in the user's browser right after
	// this layout first appears in the DOM (it never runs during build-time SSR,
	// where `window` and `navigator` do not exist).
	import { onMount } from 'svelte';

	// Reactive URL query-string builder (`?artist=...&album=...&track=...`).
	import { SvelteURLSearchParams } from 'svelte/reactivity';

	// SvelteKit routing helpers: `resolve()` builds safe internal URLs, `goto()`
	// performs client-side SPA transitions without reloading audio, and `page`
	// is a reactive state object holding the current URL, route `params`, and `data`.
	import { afterNavigate, goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';

	// Shared Svelte 5 reactive state managers (`.svelte.js` modules) for themes,
	// preferred streaming apps (Spotify/Apple/Amazon/YouTube), user playlists,
	// offline album caching, favorites/backup, and global audio playback.
	import { themeManager } from '#lib/theme.svelte.js';
	import { dspManager } from '#lib/dspPreference.svelte.js';
	import { playlistManager } from '#lib/playlists.svelte.js';
	import { offlineAudioManager } from '#lib/offlineAudio.svelte.js';
	import { listenerVault } from '#lib/listenerVault.svelte.js';
	import { player } from '#lib/player.svelte.js';
	import { shareManager } from '#lib/share.svelte.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import { getGlobalBannerCopy } from '#lib/i18nGlobalBanners.js';

	// Persistent UI components rendered once at the bottom of the root layout.
	import Player from '#lib/components/Player.svelte';
	import SearchFilterModal from '#lib/components/SearchFilterModal.svelte';
	import AddToPlaylistModal from '#lib/components/AddToPlaylistModal.svelte';
	import ListeningStageModal from '#lib/components/ListeningStageModal.svelte';
	import LinerBookletModal from '#lib/components/LinerBookletModal.svelte';
	import OfflineAndVaultModal from '#lib/components/OfflineAndVaultModal.svelte';
	import ShareModal from '#lib/components/ShareModal.svelte';

	// SVELTE 5 RUNE — `$props()`:
	// Every layout receives a special `children` snippet prop representing the
	// currently active `+page.svelte` (or `+error.svelte`) screen.
	let { children } = $props();

	// SVELTE 5 RUNE — `$state(...)`:
	// Declares reactive variables. Whenever any `$state` value changes (for example,
	// `mobileMenuOpen = true`), Svelte automatically updates ONLY the exact DOM
	// elements that depend on that variable—no manual `document.querySelector` needed!
	let deferredPrompt = $state(/** @type {any} */ (null)); // Holds browser's PWA install event
	let canInstall = $state(false); // Controls whether the "Install App" button is shown
	let showGlobalSearch = $state(false); // Opens/closes the global `<SearchFilterModal />`
	let mobileMenuOpen = $state(false); // Expands/collapses the `< 768px` hamburger menu

	// SVELTE 5 RUNE — `$derived(...)`:
	// Automatically recomputes `currentPath` whenever the user navigates to a new URL,
	// letting our `<nav>` links and `<rs-ui-shell>` highlight whichever section is active.
	let currentPath = $derived(page.url?.pathname || '/');
	let isEmbedRoute = $derived(currentPath === '/embed' || currentPath.startsWith('/embed/'));

	const EDITORIAL_ROOT_PREFIXES = [
		'/artists',
		'/discography',
		'/story-cinema',
		'/playlists',
		'/embed',
		'/radio',
		'/settings',
		'/behind-the-scenes',
		'/privacy',
		'/terms',
		'/studio',
		'/404'
	];

	// Computes which top-level navigation command (`Home • Artists • Albums • Story Cinema • ...`)
	// should highlight for the active route across both `<rs-ui-shell>` and mobile menus.
	let activeShellNavId = $derived.by(() => {
		const path = currentPath.replace(/\/+$/, '') || '/';
		if (path === '/') return 'nav-home';
		if (path.startsWith('/story-cinema')) return 'nav-story-cinema';
		if (path.startsWith('/playlists')) return 'nav-playlists';
		if (path.startsWith('/radio')) return 'nav-radio';
		if (path.startsWith('/settings')) return 'nav-settings';
		if (path.startsWith('/behind-the-scenes')) return 'nav-bts';
		if (path.startsWith('/privacy')) return 'nav-privacy';
		if (path.startsWith('/terms')) return 'nav-terms';
		if (path.startsWith('/discography')) return 'nav-discography';
		if (path === '/artists') return 'nav-artists';

		const isEditorial = EDITORIAL_ROOT_PREFIXES.some(
			(prefix) => path === prefix || path.startsWith(`${prefix}/`)
		);
		if (!isEditorial) {
			const segments = path.split('/').filter(Boolean);
			if (segments.length === 1) return 'nav-artists';
			if (segments.length >= 2) return 'nav-discography';
		}
		return '';
	});

	// Keep `<rs-ui-shell>`'s highlighted toolbar/menu button (`aria-current="page"`)
	// synchronized with SvelteKit's live `activeShellNavId` across every SPA transition.
	$effect(() => {
		if (typeof document === 'undefined') return;
		const navId = activeShellNavId;
		const syncActiveNav = () => {
			const shellEl = /** @type {any} */ (document.getElementById('rs-music-ui-shell'));
			if (shellEl && typeof shellEl.setActiveCommand === 'function') {
				shellEl.setActiveCommand(navId);
			}
		};
		syncActiveNav();
		if (typeof customElements !== 'undefined' && !customElements.get('rs-ui-shell')) {
			customElements
				.whenDefined('rs-ui-shell')
				.then(syncActiveNav)
				.catch(() => {});
		}
	});

	// Context-aware metadata for the Global Dual Timelines & DSP Verification Disclaimer:
	// Child routes (`/[artist]`, `/[artist]/[album]`, `/[artist]/[album]/[track]`)
	// return `artist`, `album`, and/or `track` from their `+page.js` `load()` functions.
	// Reading `page.data` here lets the top disclaimer banner tailor its wording to the
	// exact band/album on screen!
	let activeTrack = $derived(/** @type {any} */ (page.data)?.track || null);
	let activeAlbum = $derived(/** @type {any} */ (page.data)?.album || null);
	let activeArtist = $derived(/** @type {any} */ (page.data)?.artist || null);
	let activeArtistSlug = $derived(
		page.params?.artist || activeAlbum?.artistSlug || activeArtist?.slug || ''
	);
	let activeArtistName = $derived(activeAlbum?.artist || activeArtist?.name || '');
	let activeAlbumSlug = $derived(page.params?.album || activeAlbum?.slug || '');
	let activeAlbumTitle = $derived(activeAlbum?.title || '');
	let activeLoreDate = $derived(activeAlbum?.temporalCoverage || activeAlbum?.year || '');
	let activeRealDate = $derived(activeAlbum?.datePublished || '2026');
	let queryTrackSlug = $state('');

	// SVELTE 5 RUNE — `$effect(() => { ... })`:
	// Runs in the browser after rendering and re-runs automatically whenever `page.url`
	// changes. We guard `typeof window === 'undefined'` because query parameters on
	// static builds (`?track=...`) only exist at runtime in the visitor's browser,
	// not during `npm run build` static prerendering.
	$effect(() => {
		if (typeof window === 'undefined' || !page.url) {
			queryTrackSlug = '';
			return;
		}
		queryTrackSlug =
			page.url.searchParams.get('track') ||
			page.url.searchParams.get('play') ||
			page.url.searchParams.get('song') ||
			'';
	});

	// Combine route track info, URL param `[track]`, or `?track=` query param into one slug.
	let activeTrackSlug = $derived(
		activeTrack?.fileName || page.params?.track || queryTrackSlug || ''
	);

	// Keep Windows `ListeningRoom.exe` DWM titlebar Dark/Light mode and taskbar window
	// title synchronized with our live Svelte 5 theme & Now-Playing song!
	$effect(() => {
		if (typeof window === 'undefined') return;
		const wv = /** @type {any} */ (window).chrome?.webview;
		if (!wv || typeof wv.postMessage !== 'function') return;
		const resolvedDark = Boolean(themeManager.isDark);
		try {
			wv.postMessage({
				type: 'THEME_CHANGED',
				scheme: resolvedDark ? 'dark' : 'light'
			});
		} catch {
			// Safe no-op outside WebView2
		}
	});

	$effect(() => {
		if (typeof window === 'undefined') return;
		const wv = /** @type {any} */ (window).chrome?.webview;
		if (!wv || typeof wv.postMessage !== 'function') return;
		const songTitle = musicI18n.trackTitle(player.currentTrack) || '';
		const songArtist = player.currentTrack?.artist || '';
		const subTitle = songTitle && songArtist ? `${songTitle} — ${songArtist}` : songTitle;
		try {
			wv.postMessage({
				type: 'UPDATE_WINDOW_TITLE',
				title: subTitle
			});
		} catch {
			// Safe no-op outside WebView2
		}
	});

	// SVELTE 5 RUNE — `$derived.by(() => { ... })`:
	// Whereas `$derived(expr)` is for single-line expressions, `$derived.by(fn)` lets
	// you write a multi-line function with `if` statements and local variables!
	// Here it builds a deep link to the official DSP Verification Ledger pre-filtered
	// to the active artist, album, and song.
	let dspVerificationUrl = $derived.by(() => {
		const baseUrl = 'https://engineroom.raggiesoft.com/dsp-verification/';
		if (!activeArtistSlug) return baseUrl;
		const params = new SvelteURLSearchParams();
		params.set('artist', activeArtistSlug);
		if (activeAlbumSlug) {
			params.set('album', activeAlbumSlug);
		}
		if (activeTrackSlug) {
			params.set('track', activeTrackSlug);
		}
		return `${baseUrl}?${params.toString()}`;
	});

	// Localized Global Dual Timelines Banner & Footer Copy (reactive on 1-click language switch)
	let bannerCopy = $derived(getGlobalBannerCopy(musicI18n.locale));

	// Human-readable link text matching the deep-linked DSP Verification URL above.
	let dspVerificationLabel = $derived.by(() => {
		if (activeArtistName && activeAlbumTitle) {
			return bannerCopy.dspVerifyArtistAlbum(activeArtistName, activeAlbumTitle);
		}
		if (activeArtistName) {
			return bannerCopy.dspVerifyArtist(activeArtistName);
		}
		return bannerCopy.dspVerifyAll;
	});

	afterNavigate(() => {
		musicI18n.scheduleApply();
	});

	// Browser-only initialization hook: runs once when the layout mounts on screen.
	onMount(() => {
		// 1. Hydrate user preferences from `localStorage` and attach OS dark/light & 9-language listeners.
		themeManager.init();
		dspManager.init();
		playlistManager.init();
		offlineAudioManager.init();
		listenerVault.init();
		player.initPreferences();
		musicI18n.init();

		// 1B. Bind `<rs-ui-shell>` command & Focus Mode events so the portfolio-wide
		//     Switchable UI Shell drives client-side SvelteKit routes & player actions
		//     without interrupting continuous audio playback!
		const shellEl = document.getElementById('rs-music-ui-shell');
		const handleShellCommand = (/** @type {Event} */ evt) => {
			const detail = /** @type {CustomEvent} */ (evt).detail || {};
			// `<rs-ui-shell>` dispatches the command object directly as `evt.detail`
			const cmd = detail.command || detail;
			const cmdId = detail.id || cmd.id || '';

			// Handle client-side internal route links smoothly via SvelteKit `goto()`
			// and call `evt.preventDefault()` so `<rs-ui-shell>` NEVER runs `window.location.href`
			// (which would trigger a full-page reload and clear active song playback!).
			if (cmd.href && !cmd.external && String(cmd.href).startsWith('/')) {
				evt.preventDefault();
				goto(resolve(/** @type {any} */ (cmd.href)));
				return;
			}

			switch (cmdId) {
				case 'music-offline':
					player.isOfflineModalOpen = true;
					break;
				case 'music-favorites':
					player.vaultModalInitialTab = 'favorites';
					player.isVaultModalOpen = true;
					break;
				case 'music-backup':
					player.vaultModalInitialTab = 'backup';
					player.isVaultModalOpen = true;
					break;
				case 'music-share':
					shareManager.openForCurrentContext(page, player);
					break;
				case 'music-addons':
					player.vaultModalInitialTab = 'addons';
					player.isVaultModalOpen = true;
					break;
				case 'view-stage':
					player.toggleStage(true);
					break;
				case 'play-toggle':
					if (player.currentTrack.audioUrl) {
						player.togglePlay();
					} else {
						player.resumeLastSession(true);
					}
					break;
				case 'play-prev':
					player.prev();
					break;
				case 'play-next':
					player.next();
					break;
				case 'play-lyrics':
					player.drawerTab = 'lyrics-lore';
					player.isExpanded = true;
					break;
				case 'play-sound':
					player.cycleSoundPreset();
					break;
				case 'play-quality':
					player.cycleStreamingQuality();
					break;
				case 'play-sleep':
					player.cycleSleepTimer();
					break;
				case 'help-search':
					showGlobalSearch = true;
					break;
			}
		};

		const handleShellModeChange = (/** @type {Event} */ evt) => {
			const detail = /** @type {CustomEvent} */ (evt).detail || {};
			if (typeof detail.focusMode === 'boolean' && detail.focusMode) {
				player.toggleStage(true);
			}
		};

		const handleShellInternalAnchorClick = (/** @type {MouseEvent} */ evt) => {
			if (evt.defaultPrevented || evt.button !== 0 || evt.metaKey || evt.ctrlKey || evt.shiftKey || evt.altKey) {
				return;
			}
			const targetEl = evt.target instanceof Element ? evt.target : null;
			const anchor = /** @type {HTMLAnchorElement | null} */ (
				targetEl ? targetEl.closest('a.rs-shell-brand-badge[href]') : null
			);
			if (!anchor) return;
			const rawHref = anchor.getAttribute('href') || '';
			if (rawHref.startsWith('/') && !rawHref.startsWith('//')) {
				evt.preventDefault();
				goto(resolve(/** @type {any} */ (rawHref)));
			}
		};

		if (shellEl) {
			shellEl.addEventListener('rs-shell-command', handleShellCommand);
			shellEl.addEventListener('rs-shell-mode-change', handleShellModeChange);
			shellEl.addEventListener('click', handleShellInternalAnchorClick);
		}

		// 1C. Windows `ListeningRoom.exe` Native C++20 `WebView2` Bridge Listener:
		//     Handles Named Pipe IPC commands (`OPEN_ALBUM`, `PLAY_TRACK`, `TOGGLE_PLAY_PAUSE`,
		//     `NEXT_TRACK`, `PREV_TRACK`, `RELEASE_AUDIO_LOCK`) sent from Book Reader, Launcher,
		//     taskbar media buttons, hardware media keys, or Album Add-On installers!
		const triggerPrimaryPagePlay = () => {
			const playBtn = /** @type {HTMLButtonElement | null} */ (
				document.querySelector('button[data-album-play-all], main button[aria-label*="Play"]')
			);
			if (playBtn) {
				playBtn.click();
			} else if (player.currentTrack.audioUrl && !player.isPlaying) {
				player.togglePlay();
			}
		};

		const handleDesktopBridgeMessage = (/** @type {any} */ event) => {
			const msg = event?.data;
			if (!msg || typeof msg !== 'object') return;
			switch (msg.type) {
				case 'TOGGLE_PLAY_PAUSE':
					if (player.currentTrack.audioUrl) player.togglePlay();
					else player.resumeLastSession(true);
					break;
				case 'NEXT_TRACK':
					player.next();
					break;
				case 'PREV_TRACK':
					player.prev();
					break;
				case 'OPEN_LISTENING_STAGE':
					player.toggleStage(true);
					break;
				case 'FULLSCREEN_CHANGED':
					if (
						typeof msg.isFullScreen === 'boolean' &&
						msg.isFullScreen &&
						player.currentTrack.audioUrl
					) {
						player.isStageOpen = true;
					}
					break;
				case 'TRIGGER_CURRENT_PAGE_PLAY':
					triggerPrimaryPagePlay();
					break;
				case 'RELEASE_AUDIO_LOCK':
					player.releaseAudioLock(msg.artistSlug || '', msg.albumSlug || '');
					break;
				case 'HOST_NETWORK_STATE':
					player.setHostNetworkMetered(Boolean(msg.metered));
					break;
				case 'rs-settings:prefs-updated':
					break;
				case 'NAVIGATE_MUSIC':
					if (typeof msg.path === 'string' && msg.path.startsWith('/')) {
						const qp = new SvelteURLSearchParams();
						if (msg.trackSlug) qp.set('track', String(msg.trackSlug));
						if (msg.openStage) qp.set('stage', '1');
						const querySuffix = qp.toString() ? `?${qp.toString()}` : '';
						goto(resolve(/** @type {any} */ (`${msg.path}${querySuffix}`))).then(() => {
							if (msg.openStage) {
								setTimeout(() => player.toggleStage(true), 180);
							} else if (msg.startPlayback && !msg.trackSlug) {
								setTimeout(triggerPrimaryPagePlay, 250);
							}
						});
					}
					break;
			}
		};
		window.addEventListener('message', handleDesktopBridgeMessage);
		const desktopWebView = /** @type {any} */ (window).chrome?.webview;
		if (desktopWebView && typeof desktopWebView.addEventListener === 'function') {
			desktopWebView.addEventListener('message', handleDesktopBridgeMessage);
		}
		if (desktopWebView && typeof desktopWebView.postMessage === 'function') {
			try {
				desktopWebView.postMessage({ type: 'WEB_READY' });
			} catch {
				// Ignore
			}
		}

		// 2. Bind the cross-site RaggieSoft Network dropdown & mobile menu script if loaded.
		if (
			typeof window !== 'undefined' &&
			typeof (/** @type {any} */ (window).initRaggieSoftNetworkMenu) === 'function'
		) {
			/** @type {any} */ (window).initRaggieSoftNetworkMenu();
		}

		// 3. Register `/sw.js` Service Worker with `{ updateViaCache: 'none' }` so installed
		//    Safari Web Apps and PWAs ALWAYS bypass browser HTTP caching when checking `/sw.js`,
		//    re-check on window focus/visibility, and automatically refresh an idle PWA window
		//    once when a newly deployed Service Worker claims control (`controllerchange`).
		if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
			const hadExistingController = Boolean(navigator.serviceWorker.controller);
			let hasReloadedForSwUpgrade = false;

			navigator.serviceWorker.addEventListener('controllerchange', () => {
				// Only auto-reload when upgrading an already-installed Service Worker (`hadExistingController`),
				// never on a brand-new visitor's first visit, and never interrupt active song playback!
				if (!hadExistingController || hasReloadedForSwUpgrade) return;
				if (player.isPlaying) return;
				hasReloadedForSwUpgrade = true;
				try {
					const guardKey = 'rs_music_sw_reload_ts';
					const lastReloadTs = Number(sessionStorage.getItem(guardKey) || '0');
					if (Date.now() - lastReloadTs < 15000) return;
					sessionStorage.setItem(guardKey, String(Date.now()));
				} catch {
					// Proceed cleanly if sessionStorage is restricted
				}
				window.location.reload();
			});

			navigator.serviceWorker
				.register('/sw.js', { updateViaCache: 'none' })
				.then((reg) => {
					reg.update().catch(() => {});
					document.addEventListener('visibilitychange', () => {
						if (document.visibilityState === 'visible') {
							reg.update().catch(() => {});
						}
					});
				})
				.catch((err) => {
					console.warn('PWA service worker registration failed:', err);
				});
		}

		// 4. Cross-PWA Incoming Link Consumer (Launch Handler API: `window.launchQueue`):
		//    If the user already has The Listening Room installed as a standalone app
		//    and clicks a `music.raggiesoft.com` link from another app, we synthesize
		//    a hidden `<a href>` click so SvelteKit navigates client-side without
		//    reloading the window or interrupting the song currently playing!
		const winAny = /** @type {any} */ (window);
		if (
			typeof window !== 'undefined' &&
			'launchQueue' in winAny &&
			winAny.launchQueue &&
			typeof winAny.launchQueue.setConsumer === 'function'
		) {
			winAny.launchQueue.setConsumer((/** @type {any} */ launchParams) => {
				if (!launchParams || !launchParams.targetURL) return;
				try {
					const incoming = new URL(launchParams.targetURL, window.location.origin);
					if (incoming.origin !== window.location.origin) return;
					const dest = incoming.pathname + incoming.search + incoming.hash;
					const here = window.location.pathname + window.location.search + window.location.hash;
					if (dest === here) return;

					const spaLink = document.createElement('a');
					spaLink.href = dest;
					spaLink.style.display = 'none';
					document.body.appendChild(spaLink);
					spaLink.click();
					spaLink.remove();
				} catch (err) {
					console.warn('LaunchQueue navigation ignored:', err);
				}
			});
		}

		// 5. Sibling RaggieSoft PWA Outbound Handoff Enhancer:
		//    When running as an installed standalone PWA, ensure clicks to Book Reader or
		//    Backstage use `target="_blank" rel="noopener"` so Chromium/Android PWA Link
		//    Capturing hands them directly to the sibling PWA window while audio keeps playing.
		const isStandalonePwa =
			(window.matchMedia &&
				window.matchMedia(
					'(display-mode: standalone), (display-mode: window-controls-overlay), (display-mode: minimal-ui), (display-mode: fullscreen)'
				).matches) ||
			/** @type {any} */ (window.navigator).standalone === true;

		const siblingPwaHosts = ['books.raggiesoft.com', 'backstage.raggiesoft.com'];
		const handleSiblingPwaClick = (/** @type {MouseEvent} */ event) => {
			if (!isStandalonePwa || event.defaultPrevented) return;
			const targetEl = event.target instanceof Element ? event.target : null;
			const anchor = /** @type {HTMLAnchorElement | null} */ (
				targetEl ? targetEl.closest('a[href]') : null
			);
			if (!anchor) return;
			try {
				const destUrl = new URL(anchor.href, window.location.href);
				if (
					destUrl.hostname !== window.location.hostname &&
					siblingPwaHosts.includes(destUrl.hostname)
				) {
					anchor.target = '_blank';
					const relParts = (anchor.getAttribute('rel') || '').split(/\s+/).filter(Boolean);
					if (!relParts.includes('noopener')) {
						relParts.push('noopener');
					}
					anchor.setAttribute('rel', relParts.join(' '));
				}
			} catch {
				// Ignore malformed hrefs
			}
		};
		// `true` as the 3rd argument attaches the listener in the DOM "capture" phase
		// so `target="_blank"` is applied before the browser processes the link click.
		document.addEventListener('click', handleSiblingPwaClick, true);

		// 6. Intercept Chromium's `beforeinstallprompt` event so we can offer a clean
		//    in-header "Install App" button whenever the user chooses to install.
		const handleBeforeInstall = (/** @type {Event} */ e) => {
			e.preventDefault();
			deferredPrompt = e;
			canInstall = true;
		};

		window.addEventListener('beforeinstallprompt', handleBeforeInstall);

		window.addEventListener('appinstalled', () => {
			canInstall = false;
			deferredPrompt = null;
		});

		// Cleanup function returned from `onMount`: Svelte calls this automatically
		// if the component is ever unmounted, preventing duplicate event listeners.
		return () => {
			if (shellEl) {
				shellEl.removeEventListener('rs-shell-command', handleShellCommand);
				shellEl.removeEventListener('rs-shell-mode-change', handleShellModeChange);
				shellEl.removeEventListener('click', handleShellInternalAnchorClick);
			}
			window.removeEventListener('message', handleDesktopBridgeMessage);
			if (desktopWebView && typeof desktopWebView.removeEventListener === 'function') {
				desktopWebView.removeEventListener('message', handleDesktopBridgeMessage);
			}
			document.removeEventListener('click', handleSiblingPwaClick, true);
			window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
		};
	});

	/**
	 * Triggers the native browser "Install App" dialog stored in `deferredPrompt`
	 * and awaits the user's choice (`'accepted'` or `'dismissed'`).
	 */
	async function installApp() {
		if (!deferredPrompt) return;
		deferredPrompt.prompt();
		const { outcome } = await deferredPrompt.userChoice;
		if (outcome === 'accepted') {
			canInstall = false;
		}
		deferredPrompt = null;
	}
</script>

{#if isEmbedRoute}
	<main id="main-content" class="w-full bg-slate-950 text-slate-100">
		{@render children()}
	</main>
{:else}
<div
	class="flex min-h-screen max-w-full flex-col overflow-x-clip bg-slate-950 pb-[calc(9rem+env(safe-area-inset-bottom,0px))] text-slate-100 selection:bg-blue-600 selection:text-white"
>
	<!-- Accessible Keyboard Skip Link (WCAG 2.1 AA 2.4.1 / Section 508): First Tab stop jumps past navbars straight to #main-content -->
	<a href="#main-content" class="rs-skip-link er-skip-link">Skip to main content</a>

	<!-- Omnidirectional RaggieSoft Ecosystem Network Bar (Hidden on mobile < 768px via raggiesoft-network.css?v=20261121e) -->
	<nav class="rs-network-bar" aria-label="RaggieSoft Ecosystem Network">
		<div class="rs-network-bar-inner">
			<span class="rs-network-label">✦ RaggieSoft Network:</span>
			<ul class="rs-network-links">
				<li><a href="https://raggiesoft.com">🌐 Hub</a></li>
				<li><a href="https://nebulae.raggiesoft.com">🌌 Nebulae</a></li>
				<li><a href="https://books.raggiesoft.com">📚 Books</a></li>
				<li class="rs-network-dropdown">
					<button
						type="button"
						class="rs-network-dropdown-toggle is-active"
						aria-expanded="false"
						aria-controls="rs-static-err-menu"
					>
						<span aria-hidden="true">⚙️</span>
						<span>Engine Room</span>
						<span class="rs-network-caret" aria-hidden="true">▾</span>
					</button>
					<ul
						id="rs-static-err-menu"
						class="rs-network-dropdown-menu"
						aria-label="Engine Room Records & Band Roster"
					>
						<li>
							<a href="https://engineroom.raggiesoft.com"
								><span aria-hidden="true">⚙️</span><span>Engine Room Records Hub</span></a
							>
						</li>
						<li>
							<a href="https://music.raggiesoft.com" aria-current="page" class="is-active"
								><span aria-hidden="true">🎧</span><span>The Listening Room</span></a
							>
						</li>
						<li>
							<a href="https://engineroom.raggiesoft.com/artists"
								><span aria-hidden="true">🎸</span><span>All Artists Directory (8)</span></a
							>
						</li>
						<li>
							<a href="https://engineroom.raggiesoft.com/isrc"
								><span aria-hidden="true">🏷️</span><span>Official Music Catalog Registry</span></a
							>
						</li>
						<li>
							<a href="https://engineroom.raggiesoft.com/dsp-verification"
								><span aria-hidden="true">🔍</span><span>DSP Verification Ledger</span></a
							>
						</li>
						<li class="rs-network-dropdown-divider" aria-hidden="true"></li>
						<li class="rs-network-dropdown-header" aria-hidden="true">✦ Band Roster (A–Z)</li>
						<li>
							<a href="https://engineroom.raggiesoft.com/artists/crimson-node"
								><span aria-hidden="true">🔴</span><span>Crimson Node</span></a
							>
						</li>
						<li>
							<a href="https://engineroom.raggiesoft.com/artists/firelight"
								><span aria-hidden="true">🔥</span><span>Firelight</span></a
							>
						</li>
						<li>
							<a href="https://engineroom.raggiesoft.com/artists/fractured-prisms"
								><span aria-hidden="true">💎</span><span>Fractured Prisms</span></a
							>
						</li>
						<li>
							<a href="https://engineroom.raggiesoft.com/artists/mana-canvas"
								><span aria-hidden="true">🎨</span><span>Mana Canvas</span></a
							>
						</li>
						<li>
							<a href="https://engineroom.raggiesoft.com/artists/the-arctic-symphony-project"
								><span aria-hidden="true">❄️</span><span>The Arctic Symphony Project</span></a
							>
						</li>
						<li>
							<a href="https://engineroom.raggiesoft.com/artists/the-paper-wall"
								><span aria-hidden="true">🧱</span><span>The Paper Wall</span></a
							>
						</li>
						<li>
							<a href="https://stardust.raggiesoft.com"
								><span aria-hidden="true">🚀</span><span>The Stardust Engine</span></a
							>
						</li>
					</ul>
				</li>
				<li><a href="https://corporate.raggiesoft.com">🏢 Corporate</a></li>
				<li><a href="https://storetrainer.raggiesoft.com">💾 StoreTrainer</a></li>
				<li><a href="https://michaelpragsdale.com">👔 Portfolio &amp; Resume</a></li>
			</ul>
		</div>
	</nav>

	<!-- Desktop & Tablet Switchable UI Shell (`>= 768px`: Sticky top bar with 1-click Language Pill, Classic Toolbar, Compact Bar, Category Tabs, & Listening Focus) -->
	<div id="rs-music-desktop-shell-wrap" class="sticky top-0 z-40 hidden md:block">
		<rs-ui-shell
			id="rs-music-ui-shell"
			app-slug="listening-room"
			app-name="The Listening Room"
			family="consumer"
			brand-href="/"
			brand-logo="/icons/icon-192.png?v=3"
			brand-icon="audio-waveform"
			allow-focus="true"
		>
			<script type="application/json" data-rs-shell-config>
				{
					"commands": [
						{
							"id": "nav-home",
							"menu": "Music",
							"label": "Home",
							"shortLabel": "Home",
							"icon": "home",
							"href": "/",
							"ribbonTab": "Music",
							"ribbonGroup": "Browse",
							"classicToolbar": true,
							"classicShowLabel": true,
							"compactStrip": true,
							"compactShowLabel": true,
							"active": true
						},
						{
							"id": "nav-artists",
							"menu": "Music",
							"label": "Browse Artists & Bands",
							"shortLabel": "Artists",
							"icon": "artists-group",
							"href": "/artists",
							"ribbonTab": "Music",
							"ribbonGroup": "Browse",
							"classicToolbar": true,
							"classicShowLabel": true,
							"compactStrip": true,
							"compactShowLabel": true
						},
						{
							"id": "nav-discography",
							"menu": "Music",
							"label": "Browse Albums",
							"shortLabel": "Albums",
							"icon": "cd-disc",
							"href": "/discography",
							"ribbonTab": "Music",
							"ribbonGroup": "Browse",
							"classicToolbar": true,
							"classicShowLabel": true,
							"compactStrip": true,
							"compactShowLabel": true
						},
						{
							"id": "nav-story-cinema",
							"menu": "Music",
							"label": "Story Cinema",
							"shortLabel": "Story Cinema",
							"icon": "scorm-slide",
							"href": "/story-cinema",
							"ribbonTab": "Music",
							"ribbonGroup": "Browse",
							"classicToolbar": true,
							"classicShowLabel": true,
							"compactStrip": true,
							"compactShowLabel": true
						},
						{
							"id": "nav-playlists",
							"menu": "Music",
							"label": "Story & Custom Playlists",
							"shortLabel": "Playlists",
							"icon": "signpost",
							"href": "/playlists",
							"ribbonTab": "Music",
							"ribbonGroup": "Browse",
							"classicToolbar": true,
							"classicShowLabel": true,
							"compactStrip": true,
							"compactShowLabel": true
						},
						{
							"id": "nav-radio",
							"menu": "Music",
							"label": "The Listening Room Radio",
							"shortLabel": "Radio",
							"icon": "audio-waveform",
							"href": "/radio",
							"ribbonTab": "Music",
							"ribbonGroup": "Browse",
							"classicToolbar": true,
							"classicShowLabel": true,
							"compactStrip": true,
							"compactShowLabel": true
						},
						{
							"id": "music-offline",
							"menu": "Music",
							"label": "Saved Offline Music...",
							"shortLabel": "Offline",
							"icon": "download-offline",
							"ribbonTab": "Music",
							"ribbonGroup": "My Collection",
							"classicToolbar": true,
							"classicShowLabel": true,
							"compactStrip": false,
							"dividerBefore": true
						},
						{
							"id": "music-favorites",
							"menu": "Music",
							"label": "Favorite Songs & Albums...",
							"shortLabel": "Favorites",
							"icon": "bookmark",
							"ribbonTab": "Music",
							"ribbonGroup": "My Collection",
							"classicToolbar": true,
							"classicShowLabel": false,
							"compactStrip": false
						},
						{
							"id": "music-addons",
							"menu": "Music",
							"label": "Album Add-Ons...",
							"shortLabel": "Add-Ons",
							"icon": "folder-add",
							"ribbonTab": "Music",
							"ribbonGroup": "My Collection",
							"classicToolbar": false,
							"compactStrip": false
						},
						{
							"id": "music-backup",
							"menu": "Music",
							"label": "Backup & Restore Collection...",
							"shortLabel": "Backup",
							"icon": "save-disk",
							"ribbonTab": "Music",
							"ribbonGroup": "My Collection",
							"classicToolbar": false,
							"compactStrip": false
						},
						{
							"id": "music-share",
							"menu": "Music",
							"label": "Share Page or Song Link...",
							"shortLabel": "Share",
							"icon": "globe",
							"ribbonTab": "Music",
							"ribbonGroup": "Share",
							"classicToolbar": true,
							"classicShowLabel": true,
							"compactStrip": true,
							"compactRight": true,
							"dividerBefore": true
						},
						{
							"id": "view-stage",
							"menu": "View",
							"label": "Listening Stage (Full Screen)",
							"shortLabel": "Stage",
							"icon": "focus-maximize",
							"ribbonTab": "Appearance",
							"ribbonGroup": "Display",
							"classicToolbar": true,
							"classicShowLabel": true,
							"compactStrip": true,
							"compactRight": true,
							"dividerBefore": true
						},
						{
							"id": "nav-settings",
							"menu": "View",
							"label": "Color Theme & Preferences",
							"shortLabel": "Appearance",
							"icon": "moon-theme",
							"href": "/settings",
							"ribbonTab": "Appearance",
							"ribbonGroup": "Display",
							"classicToolbar": true,
							"classicShowLabel": true,
							"compactStrip": true,
							"compactRight": true
						},
						{
							"id": "play-toggle",
							"menu": "Playback",
							"label": "Play or Pause",
							"shortLabel": "Play/Pause",
							"icon": "play-build",
							"shortcut": "Space",
							"ribbonTab": "Now Playing",
							"ribbonGroup": "Controls",
							"classicToolbar": false,
							"compactStrip": false
						},
						{
							"id": "play-prev",
							"menu": "Playback",
							"label": "Previous Song",
							"shortLabel": "Previous",
							"icon": "undo",
							"ribbonTab": "Now Playing",
							"ribbonGroup": "Controls",
							"classicToolbar": false,
							"compactStrip": false
						},
						{
							"id": "play-next",
							"menu": "Playback",
							"label": "Next Song",
							"shortLabel": "Next",
							"icon": "redo",
							"ribbonTab": "Now Playing",
							"ribbonGroup": "Controls",
							"classicToolbar": false,
							"compactStrip": false
						},
						{
							"id": "play-lyrics",
							"menu": "Playback",
							"label": "Sing-Along Lyrics & Queue",
							"shortLabel": "Lyrics",
							"icon": "book-open",
							"ribbonTab": "Now Playing",
							"ribbonGroup": "Lyrics & Sound",
							"classicToolbar": true,
							"classicShowLabel": false,
							"compactStrip": false
						},
						{
							"id": "play-sound",
							"menu": "Playback",
							"label": "Switch Sound Preset",
							"shortLabel": "Sound",
							"icon": "audio-waveform",
							"ribbonTab": "Now Playing",
							"ribbonGroup": "Lyrics & Sound",
							"classicToolbar": false,
							"compactStrip": false
						},
						{
							"id": "play-quality",
							"menu": "Playback",
							"label": "Switch Audio Streaming Quality",
							"shortLabel": "Quality",
							"icon": "audio-waveform",
							"ribbonTab": "Now Playing",
							"ribbonGroup": "Lyrics & Sound",
							"classicToolbar": false,
							"compactStrip": false
						},
						{
							"id": "play-sleep",
							"menu": "Playback",
							"label": "Cycle Sleep Timer",
							"shortLabel": "Sleep Timer",
							"icon": "moon-theme",
							"ribbonTab": "Now Playing",
							"ribbonGroup": "Lyrics & Sound",
							"classicToolbar": false,
							"compactStrip": false
						},
						{
							"id": "comp-books",
							"menu": "Companion",
							"label": "Open RaggieSoft Book Reader",
							"shortLabel": "Books",
							"icon": "book-open",
							"href": "https://books.raggiesoft.com",
							"external": true,
							"ribbonTab": "Companion",
							"ribbonGroup": "Story World",
							"classicToolbar": false,
							"compactStrip": false
						},
						{
							"id": "comp-backstage",
							"menu": "Companion",
							"label": "Open RaggieSoft Backstage",
							"shortLabel": "Backstage",
							"icon": "wizard-compass",
							"href": "https://backstage.raggiesoft.com",
							"external": true,
							"ribbonTab": "Companion",
							"ribbonGroup": "Story World",
							"classicToolbar": false,
							"compactStrip": false
						},
						{
							"id": "nav-bts",
							"menu": "Companion",
							"label": "Behind the Music & Process",
							"shortLabel": "Behind Music",
							"icon": "gear",
							"href": "/behind-the-scenes",
							"ribbonTab": "Companion",
							"ribbonGroup": "Story World",
							"classicToolbar": false,
							"compactStrip": false
						},
						{
							"id": "help-search",
							"menu": "Help",
							"label": "Search Songs & Albums...",
							"shortLabel": "Search",
							"icon": "search",
							"ribbonTab": "Help",
							"ribbonGroup": "Find & Legal",
							"classicToolbar": true,
							"classicShowLabel": true,
							"compactStrip": true,
							"compactRight": true
						},
						{
							"id": "nav-privacy",
							"menu": "Help",
							"label": "Privacy & Offline Storage",
							"shortLabel": "Privacy",
							"icon": "check-shield",
							"href": "/privacy",
							"ribbonTab": "Help",
							"ribbonGroup": "Find & Legal",
							"classicToolbar": false,
							"compactStrip": false
						},
						{
							"id": "nav-terms",
							"menu": "Help",
							"label": "About & Work of Fiction Notice",
							"shortLabel": "About",
							"icon": "help",
							"href": "/terms",
							"ribbonTab": "Help",
							"ribbonGroup": "Find & Legal",
							"classicToolbar": true,
							"classicShowLabel": false,
							"compactStrip": false
						}
					]
				}
			</script>
		</rs-ui-shell>
	</div>

	<!-- Primary Global Mobile Header (Compact `< 768px` single-row mobile header; desktop uses `<rs-ui-shell>` above) -->
	<header
		class="er-global-header sticky top-0 z-30 border-b border-slate-800 bg-slate-900/90 px-3 py-1.5 backdrop-blur-md sm:px-4 sm:py-1.5 md:hidden"
	>
		<div class="mx-auto flex max-w-7xl items-center justify-between gap-2">
			<!-- Brand Logo & Home Link (Serves as the primary Home link across all viewports) -->
			<a
				href={resolve('/')}
				onclick={() => (mobileMenuOpen = false)}
				title="Return to The Listening Room Home (music.raggiesoft.com)"
				aria-label="The Listening Room by Engine Room Records — Home"
				class="group flex min-w-0 items-center gap-2 rounded-lg p-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:gap-2.5"
			>
				<div
					class="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-700/80 bg-slate-900/90 shadow-sm transition-transform group-hover:scale-105 sm:h-9 sm:w-9"
				>
					<img
						src="/icons/icon-192.png?v=3"
						alt="The Listening Room App Icon"
						width="36"
						height="36"
						decoding="async"
						class="h-full w-full object-cover"
					/>
				</div>
				<div class="min-w-0">
					<span
						class="block truncate text-sm leading-tight font-extrabold tracking-tight text-white sm:text-base"
						>The Listening Room</span
					>
					<span
						class="flex items-center gap-1 truncate text-[10px] font-semibold tracking-wider text-blue-400 uppercase sm:text-[11px]"
					>
						<img
							src="https://assets.raggiesoft.com/engine-room-records/images/logos/engine-room-records-logo.png"
							alt=""
							width="14"
							height="14"
							decoding="async"
							aria-hidden="true"
							class="er-logo-light inline-block h-3.5 w-3.5 shrink-0 object-contain"
						/>
						<img
							src="https://assets.raggiesoft.com/engine-room-records/images/logos/engine-room-records-logo-white.png"
							alt=""
							width="14"
							height="14"
							decoding="async"
							aria-hidden="true"
							class="er-logo-dark inline-block h-3.5 w-3.5 shrink-0 object-contain"
						/>
						<span>by Engine Room Records</span>
					</span>
				</div>
			</a>

			<!-- Trimmed Global Navigation Links & Action Controls -->
			<div class="flex shrink-0 items-center gap-1.5 sm:gap-2">
				<nav
					class="hidden items-center gap-1 text-xs font-semibold md:flex lg:gap-2 lg:text-sm"
					aria-label="Global Navigation"
				>
					{#if canInstall}
						<button
							type="button"
							onclick={installApp}
							class="hidden items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-md shadow-blue-600/30 transition-all hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 xl:flex"
							aria-label="Install Engine Room Records as an App"
						>
							<svg
								class="h-4 w-4"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								aria-hidden="true"
							>
								<path
									stroke-linecap="round"
									stroke-linejoin="round"
									stroke-width="2"
									d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
								/>
							</svg>
							Install App
						</button>
					{/if}

					<a
						href={resolve('/')}
						aria-current={activeShellNavId === 'nav-home' ? 'page' : undefined}
						class="rounded-lg px-2.5 py-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 lg:px-3 {activeShellNavId ===
						'nav-home'
							? 'bg-blue-600 text-white shadow-sm'
							: 'text-slate-300 hover:bg-slate-800 hover:text-white'}"
					>
						Home
					</a>

					<a
						href={resolve('/artists')}
						aria-current={activeShellNavId === 'nav-artists' ? 'page' : undefined}
						class="rounded-lg px-2.5 py-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 lg:px-3 {activeShellNavId ===
						'nav-artists'
							? 'bg-blue-600 text-white shadow-sm'
							: 'text-slate-300 hover:bg-slate-800 hover:text-white'}"
					>
						Artists
					</a>

					<a
						href={resolve('/discography')}
						aria-current={activeShellNavId === 'nav-discography' ? 'page' : undefined}
						class="rounded-lg px-2.5 py-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 lg:px-3 {activeShellNavId ===
						'nav-discography'
							? 'bg-blue-600 text-white shadow-sm'
							: 'text-slate-300 hover:bg-slate-800 hover:text-white'}"
					>
						Albums
					</a>

					<a
						href={resolve('/story-cinema')}
						aria-current={activeShellNavId === 'nav-story-cinema' ? 'page' : undefined}
						class="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 lg:px-3 {activeShellNavId ===
						'nav-story-cinema'
							? 'bg-rose-600 text-white shadow-sm'
							: 'text-slate-300 hover:bg-slate-800 hover:text-white'}"
					>
						<span>Story Cinema</span>
					</a>

					<a
						href={resolve('/playlists')}
						class="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 lg:px-3 {currentPath.startsWith(
							'/playlists'
						)
							? 'bg-blue-600 text-white shadow-sm'
							: 'text-slate-300 hover:bg-slate-800 hover:text-white'}"
					>
						<span>Playlists</span>
					</a>

					<a
						href={resolve('/radio')}
						class="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 lg:px-3 {currentPath.startsWith(
							'/radio'
						)
							? 'bg-blue-600 text-white shadow-sm'
							: 'text-slate-300 hover:bg-slate-800 hover:text-white'}"
					>
						<span class="h-1.5 w-1.5 rounded-full bg-red-500"></span>
						<span>Radio</span>
					</a>

					<a
						href={resolve('/settings')}
						class="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 lg:px-3 {currentPath.startsWith(
							'/settings'
						)
							? 'bg-blue-600 text-white shadow-sm'
							: 'text-slate-300 hover:bg-slate-800 hover:text-white'}"
						aria-label="Theme and Preferences Settings"
						title="Themes & Settings"
					>
						<svg
							class="h-4 w-4"
							fill="none"
							viewBox="0 0 24 24"
							stroke="currentColor"
							aria-hidden="true"
						>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
							/>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
							/>
						</svg>
						<span class="hidden lg:inline">Settings</span>
					</a>
				</nav>

				<!-- Direct Share Button on Mobile Header -->
				<button
					type="button"
					onclick={() => shareManager.openForCurrentContext(page, player)}
					class="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/80 px-2.5 py-1 text-xs font-semibold text-slate-200 transition-colors hover:border-blue-500/50 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
					aria-label="Share current page or song link"
					title="Share Link or Direct Stage View"
				>
					<svg
						class="h-4 w-4 text-blue-400"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						aria-hidden="true"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
						/>
					</svg>
					<span class="hidden sm:inline">Share</span>
				</button>

				<!-- Global Search & Filter Menu Button -->
				<button
					type="button"
					onclick={() => (showGlobalSearch = true)}
					class="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/80 px-2.5 py-1 text-xs font-semibold text-slate-200 transition-colors hover:border-blue-500/50 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:px-3"
					aria-label="Open Search and Filter Menu"
					title="Search & Filter Catalog"
				>
					<svg
						class="h-4 w-4 text-blue-400"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						aria-hidden="true"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
						/>
					</svg>
					<span class="hidden sm:inline">Search</span>
				</button>

				<!--
					Single Mobile Hamburger Menu Toggle (`< 768px`, hidden on `md:` and wider):
					Accessibility attributes explained:
					- `aria-expanded={mobileMenuOpen}` tells screen readers if the drawer is open (`true`) or closed (`false`).
					- `aria-controls="music-mobile-navigation"` points to the exact `id` of the drawer panel below.
					- `aria-label` dynamically switches between "Open navigation menu" and "Close navigation menu".
				-->
				<button
					type="button"
					id="mobile-menu-toggle"
					onclick={() => (mobileMenuOpen = !mobileMenuOpen)}
					aria-expanded={mobileMenuOpen}
					aria-controls="music-mobile-navigation"
					aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
					class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-800/80 text-slate-200 hover:border-blue-500/50 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 md:hidden"
				>
					<svg
						class="h-5 w-5"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						aria-hidden="true"
					>
						{#if mobileMenuOpen}
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2.25"
								d="M6 18L18 6M6 6l12 12"
							/>
						{:else}
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2.25"
								d="M4 6h16M4 12h16M4 18h16"
							/>
						{/if}
					</svg>
				</button>
			</div>
		</div>

		<!-- Unified Mobile Hamburger Menu Panel (Local Links + Auto-Injected RaggieSoft Network Grid) -->
		<div
			id="music-mobile-navigation"
			class="{mobileMenuOpen
				? 'block'
				: 'hidden'} mx-auto mt-3 max-w-7xl border-t border-slate-800 pt-3 md:hidden"
		>
			<nav
				class="grid grid-cols-2 gap-2 text-xs font-bold"
				aria-label="Mobile Listening Room Navigation"
			>
				<a
					href={resolve('/')}
					onclick={() => (mobileMenuOpen = false)}
					aria-current={activeShellNavId === 'nav-home' ? 'page' : undefined}
					class="flex items-center gap-2 rounded-lg border px-3 py-2.5 {activeShellNavId ===
					'nav-home'
						? 'border-blue-500 bg-blue-600/20 text-blue-300'
						: 'border-slate-800 bg-slate-900/90 text-slate-200'}"
				>
					🏠 Home
				</a>
				<a
					href={resolve('/artists')}
					onclick={() => (mobileMenuOpen = false)}
					aria-current={activeShellNavId === 'nav-artists' ? 'page' : undefined}
					class="flex items-center gap-2 rounded-lg border px-3 py-2.5 {activeShellNavId ===
					'nav-artists'
						? 'border-blue-500 bg-blue-600/20 text-blue-300'
						: 'border-slate-800 bg-slate-900/90 text-slate-200'}"
				>
					🎸 Artists
				</a>
				<a
					href={resolve('/discography')}
					onclick={() => (mobileMenuOpen = false)}
					aria-current={activeShellNavId === 'nav-discography' ? 'page' : undefined}
					class="flex items-center gap-2 rounded-lg border px-3 py-2.5 {activeShellNavId ===
					'nav-discography'
						? 'border-blue-500 bg-blue-600/20 text-blue-300'
						: 'border-slate-800 bg-slate-900/90 text-slate-200'}"
				>
					💿 Albums
				</a>
				<a
					href={resolve('/story-cinema')}
					onclick={() => (mobileMenuOpen = false)}
					aria-current={activeShellNavId === 'nav-story-cinema' ? 'page' : undefined}
					class="flex items-center gap-2 rounded-lg border px-3 py-2.5 {activeShellNavId ===
					'nav-story-cinema'
						? 'border-rose-500 bg-rose-600/20 text-rose-200'
						: 'border-slate-800 bg-slate-900/90 text-slate-200'}"
				>
					🎬 Story Cinema
				</a>
				<a
					href={resolve('/playlists')}
					onclick={() => (mobileMenuOpen = false)}
					class="flex items-center gap-2 rounded-lg border px-3 py-2.5 {currentPath.startsWith(
						'/playlists'
					)
						? 'border-blue-500 bg-blue-600/20 text-blue-300'
						: 'border-slate-800 bg-slate-900/90 text-slate-200'}"
				>
					🎶 Playlists
				</a>
				<a
					href={resolve('/radio')}
					onclick={() => (mobileMenuOpen = false)}
					class="flex items-center gap-2 rounded-lg border px-3 py-2.5 {currentPath.startsWith(
						'/radio'
					)
						? 'border-blue-500 bg-blue-600/20 text-blue-300'
						: 'border-slate-800 bg-slate-900/90 text-slate-200'}"
				>
					📻 Radio
				</a>
				<a
					href={resolve('/behind-the-scenes')}
					onclick={() => (mobileMenuOpen = false)}
					class="flex items-center gap-2 rounded-lg border px-3 py-2.5 {currentPath.startsWith(
						'/behind-the-scenes'
					)
						? 'border-blue-500 bg-blue-600/20 text-blue-300'
						: 'border-slate-800 bg-slate-900/90 text-slate-200'}"
				>
					🎚️ Studio Workflow
				</a>
				<a
					href={resolve('/settings')}
					onclick={() => (mobileMenuOpen = false)}
					class="flex items-center gap-2 rounded-lg border px-3 py-2.5 {currentPath.startsWith(
						'/settings'
					)
						? 'border-blue-500 bg-blue-600/20 text-blue-300'
						: 'border-slate-800 bg-slate-900/90 text-slate-200'}"
				>
					⚙️ Themes &amp; Settings
				</a>
				<button
					type="button"
					onclick={() => {
						mobileMenuOpen = false;
						player.isOfflineModalOpen = true;
					}}
					class="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2.5 text-left text-slate-200"
				>
					📥 Saved Offline
				</button>
				<button
					type="button"
					onclick={() => {
						mobileMenuOpen = false;
						player.vaultModalInitialTab = 'backup';
						player.isVaultModalOpen = true;
					}}
					class="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2.5 text-left text-slate-200"
				>
					💾 Backup &amp; Favorites
				</button>
				<button
					type="button"
					onclick={() => {
						mobileMenuOpen = false;
						shareManager.openForCurrentContext(page, player);
					}}
					class="col-span-2 flex items-center justify-center gap-2 rounded-lg border border-blue-500/40 bg-blue-950/35 px-3 py-2.5 text-center text-blue-200"
				>
					🔗 Share Current Page or Stage View Link
				</button>
			</nav>
		</div>
	</header>

	<!-- Main Page Slot (Routes render here; id="main-content" and tabindex="-1" serve as the keyboard Skip Link target) -->
	<main
		id="main-content"
		tabindex="-1"
		class="mx-auto w-full max-w-7xl flex-grow overflow-x-clip px-4 py-8 outline-none sm:px-6 lg:px-8"
	>
		<!-- Slim, Collapsible 1-Line Story Timeline & Official Release Registry Bar -->
		<aside
			class="mb-6"
			aria-label="Dual Timelines and DSP Copyright Verification Disclaimer"
		>
			<details
				class="group rounded-xl border border-slate-800/90 bg-slate-900/60 px-3.5 py-2 text-xs text-slate-300 transition-colors open:border-amber-500/35 open:bg-amber-950/25 sm:px-4"
			>
				<summary
					class="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 focus:outline-none"
				>
					<span class="flex flex-wrap items-center gap-2">
						<span class="font-bold tracking-wide text-amber-300/95">
							Story Timeline &amp; Release Note
						</span>
						<span class="hidden text-slate-500 sm:inline" aria-hidden="true">&bull;</span>
						<span class="hidden text-slate-400 sm:inline">
							Fictional story dates vs. real-world recordings
						</span>
					</span>
					<span class="font-semibold text-slate-400 transition-colors group-hover:text-white">
						<span class="group-open:hidden">Details &darr;</span>
						<span class="hidden group-open:inline">Hide &uarr;</span>
					</span>
				</summary>

				<div class="mt-2.5 space-y-2 border-t border-slate-800/80 pt-2.5 leading-relaxed text-amber-100/95">
					<!-- eslint-disable svelte/no-at-html-tags -->
					<p>
						{#if activeArtistName && activeAlbumTitle}
							{@html bannerCopy.dualBodyAlbumHtml(
								activeArtistName,
								activeAlbumTitle,
								musicI18n.formatDate(activeLoreDate),
								musicI18n.formatDate(activeRealDate)
							)}
						{:else if activeArtistName}
							{@html bannerCopy.dualBodyArtistHtml(activeArtistName)}
						{:else}
							{@html bannerCopy.dualBodyCatalogHtml}
						{/if}
					</p>
					<!-- eslint-enable svelte/no-at-html-tags -->
					<div class="flex flex-wrap items-center gap-3 text-[11px] font-bold">
						<a
							href={dspVerificationUrl}
							target="_blank"
							rel="noopener noreferrer"
							class="text-amber-300 underline hover:text-white"
						>
							{dspVerificationLabel}
						</a>
						{#if activeArtistSlug}
							<span class="text-amber-500/60" aria-hidden="true">&bull;</span>
							<a
								href="https://engineroom.raggiesoft.com/dsp-verification/"
								target="_blank"
								rel="noopener noreferrer"
								class="text-amber-300 underline hover:text-white"
							>
								{bannerCopy.officialRegistry}
							</a>
						{/if}
						<span class="text-amber-500/60" aria-hidden="true">&bull;</span>
						<a href={resolve('/behind-the-scenes')} class="text-amber-300 underline hover:text-white">
							{bannerCopy.behindTheScenesLink}
						</a>
					</div>
				</div>
			</details>
		</aside>

		<!--
			SVELTE 5 `{@render children()}` TAG:
			This is the dynamic content slot! Whatever `+page.svelte` (or `+error.svelte`)
			matches the current browser URL gets rendered right here inside `<main>`,
			while the header above, the footer below, and `<Player />` at the bottom
			remain intact across page navigations.
		-->
		{@render children()}
	</main>

	<!-- ===================================================================== -->
	<!-- GLOBAL FOOTER: BEHIND THE SCENES, LEGAL, & HYBRID LICENSING           -->
	<!-- Displays MIT (code) + CC BY-SA 4.0 / Commercial (music) licensing     -->
	<!-- alongside the mandatory Fictitious Persons & Entities Disclaimer.      -->
	<!-- ===================================================================== -->
	<footer
		class="mt-12 border-t border-slate-800/80 bg-slate-900/60 px-4 py-8 text-xs text-slate-400 sm:px-6 lg:px-8"
	>
		<div class="mx-auto flex max-w-7xl flex-col justify-between gap-6 lg:flex-row lg:items-center">
			<div class="space-y-1.5">
				<div class="flex flex-wrap items-center gap-2 font-bold text-slate-200">
					<span>{musicI18n.t('The Listening Room')}</span>
					<span class="text-slate-600">&bull;</span>
					<span class="text-blue-400">Engine Room Records</span>
					<span class="text-slate-600">&bull;</span>
					<span>{bannerCopy.footerDivision}</span>
				</div>
				<p class="leading-relaxed text-slate-400">
					<strong>{bannerCopy.footerCodeLabel}</strong>
					<a href={resolve('/terms')} class="text-slate-300 underline hover:text-white"
						>{musicI18n.t('MIT License')}</a
					>
					&bull;
					<strong>{bannerCopy.footerContentLabel}</strong>
					<a
						href="https://creativecommons.org/licenses/by-sa/4.0/"
						target="_blank"
						rel="noopener noreferrer"
						class="text-slate-300 underline hover:text-white">CC BY-SA 4.0</a
					>
					{bannerCopy.footerOrDsp}
					<a
						href="https://raggiesoft.com/raggiesoft-media/licensing/commercial"
						target="_blank"
						rel="noopener noreferrer"
						class="text-blue-400 underline hover:text-blue-300">{bannerCopy.footerCommercialLink}</a
					>)
				</p>
				<p class="leading-relaxed text-slate-400">
					<strong class="text-slate-300">{bannerCopy.footerFictionLabel}</strong>
					{bannerCopy.footerFictionBody}
				</p>
			</div>

			<nav
				class="flex flex-wrap items-center gap-x-5 gap-y-2 font-semibold text-slate-300"
				aria-label="Footer Legal and Behind the Scenes Links"
			>
				<a href={resolve('/behind-the-scenes')} class="transition-colors hover:text-blue-400">
					Behind the Scenes (AI &amp; Process)
				</a>
				<a href={resolve('/terms')} class="transition-colors hover:text-blue-400">
					Terms &amp; Licensing
				</a>
				<a href={resolve('/privacy')} class="transition-colors hover:text-blue-400">
					Privacy Policy
				</a>
				<a
					href="https://raggiesoft.com/about/privacy"
					target="_blank"
					rel="noopener noreferrer"
					class="transition-colors hover:text-blue-400"
				>
					Network Privacy ↗
				</a>
				<a
					href="https://raggiesoft.com/about/terms"
					target="_blank"
					rel="noopener noreferrer"
					class="transition-colors hover:text-blue-400"
				>
					Network Terms ↗
				</a>
				<a
					href="https://raggiesoft.com/about/ai-disclaimer"
					target="_blank"
					rel="noopener noreferrer"
					class="transition-colors hover:text-blue-400"
				>
					AI &amp; Creative Process ↗
				</a>
				<a
					href="https://raggiesoft.com/raggiesoft-media/licensing/commercial"
					target="_blank"
					rel="noopener noreferrer"
					class="text-amber-300 transition-colors hover:text-amber-200"
				>
					Commercial Licensing ↗
				</a>
			</nav>
		</div>
	</footer>
</div>

<!--
	GLOBAL OVERLAY MODALS & PERSISTENT AUDIO PLAYER:
	Mounting these three components outside `<main>` at the root of `+layout.svelte`
	means:
	1. `<SearchFilterModal />` can be opened from the header button on ANY route.
	2. `<AddToPlaylistModal />` can be triggered by any "+ Playlist" button site-wide.
	3. `<Player />` stays mounted in the DOM permanently, so `<audio>` playback and
	   WebVTT synchronized lyrics continue uninterrupted as you browse the site!
-->

<!-- Global Search & Filter Modal -->
<SearchFilterModal
	isOpen={showGlobalSearch}
	onClose={() => (showGlobalSearch = false)}
	isStandaloneGlobal={true}
/>

<!-- Global Add-to-Playlist Modal -->
<AddToPlaylistModal />

<!-- Full-Screen Immersive Listening Stage -->
<ListeningStageModal />

<!-- Digital Album Liner-Notes Booklet -->
<LinerBookletModal />

<!-- Saved Offline Music, Favorites, Portable Backup & Indie Album Add-Ons Modal -->
<OfflineAndVaultModal />

<!-- Global Social Share & Direct Stage View Link Modal -->
<ShareModal
	isOpen={shareManager.isOpen}
	onClose={() => shareManager.closeModal()}
	title={shareManager.modalData.title}
	subtitle={shareManager.modalData.subtitle}
	description={shareManager.modalData.description}
	url={shareManager.modalData.url}
	stageUrl={shareManager.modalData.stageUrl}
	socialPreview={shareManager.modalData.socialPreview}
	stageSocialPreview={shareManager.modalData.stageSocialPreview}
	sharePrompt={shareManager.modalData.sharePrompt}
	hasStoryCinema={shareManager.modalData.hasStoryCinema}
	sceneCount={shareManager.modalData.sceneCount}
	activeSceneNumber={shareManager.modalData.activeSceneNumber}
	activeTimestampSeconds={shareManager.modalData.activeTimestampSeconds}
	defaultUseStage={shareManager.modalData.defaultUseStage}
	stageShows={shareManager.modalData.stageShows}
	selectedShowId={shareManager.modalData.selectedShowId}
/>

<!-- Polite Clipboard / Share Confirmation Toast -->
{#if shareManager.toastMessage}
	<div
		class="pointer-events-none fixed bottom-24 left-1/2 z-[70] -translate-x-1/2 rounded-full border border-emerald-400/50 bg-slate-900/95 px-4 py-2 text-xs font-bold text-emerald-200 shadow-2xl backdrop-blur-md"
		role="status"
		aria-live="polite"
	>
		✓ {musicI18n.t(shareManager.toastMessage)}
	</div>
{/if}

<!-- Persistent Global Audio Player -->
<Player />
{/if}
