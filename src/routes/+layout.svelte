<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/+layout.svelte
	 * ROUTE SCOPE: Global Application Shell Wrapping EVERY Page on
	 *              `https://music.raggiesoft.com/*` and Windows `ListeningRoom.exe`
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR 100-LEVEL WEB DEVELOPERS:
	 *   Think of `+layout.svelte` as the permanent frame around the entire music app.
	 *   When a listener navigates from `/` (Home) to `/discography` (Browse),
	 *   `/radio`, `/playlists` (Library), or an Album page, SvelteKit swaps ONLY
	 *   `{@render children()}` inside `<main>`—keeping `<Player />` and the Unified
	 *   Now Playing sheet alive so music never skips a single beat!
	 *
	 *   3-LAYER CONSUMER MUSIC NAVIGATION ARCHITECTURE:
	 *     1. Layer 1 — Five Primary Destinations (`Home • Browse • Radio • Library • Search`):
	 *        - Desktop & Tablet (`>= 768px`): Flush-left (`left: 0`) Apple Music / Spotify
	 *          Left Sidebar (`<aside>`) with direct sub-pills for Browse (`Albums`,
	 *          `Artists`, `Story Cinema`) and Library (`Playlists`, `Favorites`,
	 *          `Downloaded Offline`), plus audio quality, Settings, and native Windows
	 *          Desktop (`ListeningRoom.exe`) Offline Pack controls.
	 *        - Mobile (`< 768px`): Compact single-row sticky `<header>` with a real
	 *          contextual `< Back` drill-down button on Artist/Album/Song/Playlist
	 *          detail screens, plus a thumb-friendly 5-Tab Bottom Bar anchored above
	 *          the iOS Home Indicator.
	 *     2. Layer 2 — Slim Docked Mini-Player (`<Player />`):
	 *        - Hidden on cold launch until a song is queued (or shows a 1-row
	 *          "Continue Listening" resume pill), floating cleanly above the Mobile
	 *          5-Tab Bar or spanning the Desktop bottom bar.
	 *     3. Layer 3 — Unified Full-Screen Now Playing (`<ListeningStageModal />`):
	 *        - One unified sheet housing `Cover | Story Cinema | Lyrics`, `Up Next`,
	 *          and `Song Story & Versions`.
	 * ============================================================================
	 */

	import '../app.css';

	import { onMount } from 'svelte';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { afterNavigate, goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';

	// Shared Svelte 5 reactive state managers (`.svelte.js` singletons)
	import { themeManager } from '#lib/theme.svelte.js';
	import { dspManager } from '#lib/dspPreference.svelte.js';
	import { playlistManager } from '#lib/playlists.svelte.js';
	import { offlineAudioManager } from '#lib/offlineAudio.svelte.js';
	import { listenerVault } from '#lib/listenerVault.svelte.js';
	import { player } from '#lib/player.svelte.js';
	import { shareManager } from '#lib/share.svelte.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import { getGlobalBannerCopy } from '#lib/i18nGlobalBanners.js';
	import { allAlbums } from '#lib/data/musicData.js';

	// Persistent global audio player, desktop/PWA/Windows menu bar, Unified Now Playing sheet, & utility modals
	import EngineRoomMenuBar from '#lib/components/EngineRoomMenuBar.svelte';
	import Player from '#lib/components/Player.svelte';
	import SearchFilterModal from '#lib/components/SearchFilterModal.svelte';
	import AddToPlaylistModal from '#lib/components/AddToPlaylistModal.svelte';
	import ListeningStageModal from '#lib/components/ListeningStageModal.svelte';
	import LinerBookletModal from '#lib/components/LinerBookletModal.svelte';
	import OfflineAndVaultModal from '#lib/components/OfflineAndVaultModal.svelte';
	import ShareModal from '#lib/components/ShareModal.svelte';

	let { children } = $props();

	// Browser PWA install prompt, Search modal, Mobile drawer, & Windows WebView2 host state
	let deferredPrompt = $state(/** @type {any} */ (null));
	let canInstall = $state(false);
	let showGlobalSearch = $state(false);
	let mobileMenuOpen = $state(false);
	let isDesktopHost = $state(false);
	let vaultUnlockFeedback = $state(/** @type {{ ok: boolean, message: string } | null} */ (null));

	async function handleUpgradeVaultZipChosen(/** @type {Event} */ event) {
		const input = /** @type {HTMLInputElement} */ (event.currentTarget);
		const file = input.files?.[0];
		if (!file) return;
		const res = await listenerVault.unlockAlbumFromHarperZipFile(file, allAlbums);
		vaultUnlockFeedback = { ok: res.ok, message: res.message };
		input.value = '';
		if (res.ok) {
			const reason = player.upgradePrompt?.reason || 'audio';
			player.setStreamingQuality('high', true);
			setTimeout(() => {
				vaultUnlockFeedback = null;
				player.closeUpgradePrompt();
				if (reason === 'cinema') {
					player.openNowPlaying('cinema');
				}
			}, 1100);
		}
	}

	// Reactive current pathname (stripped of trailing slash except root `/`)
	let currentPath = $derived(page.url?.pathname || '/');
	let normalizedPath = $derived(currentPath.replace(/\/+$/, '') || '/');
	let isEmbedRoute = $derived(normalizedPath === '/embed' || normalizedPath.startsWith('/embed/'));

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

	// Computes which of the 6 primary navigation pillars (`home | browse | cinema | radio | library | search`)
	// is currently active so both the Desktop Left Sidebar and Mobile Bottom Tab Bar highlight in lockstep.
	let activePrimaryTab = $derived.by(() => {
		if (showGlobalSearch) return 'search';
		if (normalizedPath === '/') return 'home';
		if (normalizedPath.startsWith('/story-cinema')) return 'cinema';
		if (normalizedPath.startsWith('/radio')) return 'radio';
		if (normalizedPath.startsWith('/playlists')) return 'library';
		if (normalizedPath.startsWith('/discography') || normalizedPath.startsWith('/artists')) {
			return 'browse';
		}
		const isEditorial = EDITORIAL_ROOT_PREFIXES.some(
			(prefix) => normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`)
		);
		if (!isEditorial) {
			// Dynamic catalog routes (`/[artist]`, `/[artist]/[album]`, `/[artist]/[album]/[track]`) belong to Browse!
			return 'browse';
		}
		return '';
	});

	// Computes hierarchical `< Back` destination for mobile drill-down navigation
	// (`Browse -> Artist -> Album -> Song` AND `Story Cinema -> Artist -> Album`)
	let queryCinemaArtistSlug = $state('');
	let queryCinemaAlbumSlug = $state('');
	$effect(() => {
		if (typeof window === 'undefined' || !page.url) {
			queryCinemaArtistSlug = '';
			queryCinemaAlbumSlug = '';
			return;
		}
		queryCinemaArtistSlug = (page.url.searchParams.get('artist') || '').trim();
		queryCinemaAlbumSlug = (page.url.searchParams.get('album') || '').trim();
	});

	let mobileBackTarget = $derived.by(() => {
		if (normalizedPath === '/') return null;
		if (normalizedPath === '/story-cinema') {
			if (queryCinemaArtistSlug && queryCinemaAlbumSlug) {
				const matchedAlb = allAlbums.find(
					(a) => a.artistSlug === queryCinemaArtistSlug
				);
				return {
					href: `/story-cinema?artist=${encodeURIComponent(queryCinemaArtistSlug)}`,
					label: matchedAlb?.artist || 'Artist'
				};
			}
			if (queryCinemaArtistSlug) {
				return { href: '/story-cinema', label: 'Story Cinema' };
			}
			return null;
		}
		if (normalizedPath.startsWith('/playlists/')) {
			return { href: '/playlists', label: 'Library' };
		}
		const isEditorial = EDITORIAL_ROOT_PREFIXES.some(
			(prefix) => normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`)
		);
		if (!isEditorial) {
			const segments = normalizedPath.split('/').filter(Boolean);
			if (segments.length === 1) {
				return { href: '/artists', label: 'Artists' };
			}
			if (segments.length === 2) {
				return {
					href: `/${segments[0]}`,
					label: activeArtistName || 'Artist'
				};
			}
			if (segments.length >= 3) {
				return {
					href: `/${segments[0]}/${segments[1]}`,
					label: activeAlbumTitle || 'Album'
				};
			}
		}
		if (
			normalizedPath === '/settings' ||
			normalizedPath === '/behind-the-scenes' ||
			normalizedPath === '/terms' ||
			normalizedPath === '/privacy'
		) {
			return { href: '/', label: 'Home' };
		}
		return null;
	});

	// Context-aware metadata for the collapsible Story Timeline & Release Note bar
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
	let activeRealDate = $derived(
		activeTrack?.datePublished || activeAlbum?.datePublished || String(new Date().getFullYear())
	);
	let queryTrackSlug = $state('');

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

	let activeTrackSlug = $derived(
		activeTrack?.fileName || page.params?.track || queryTrackSlug || ''
	);

	// Synchronize Windows `ListeningRoom.exe` native DWM Dark/Light titlebar & taskbar song title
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

	let dspVerificationUrl = $derived.by(() => {
		const baseUrl = 'https://engineroom.raggiesoft.com/dsp-verification/';
		if (!activeArtistSlug) return baseUrl;
		const params = new SvelteURLSearchParams();
		params.set('artist', activeArtistSlug);
		if (activeAlbumSlug) params.set('album', activeAlbumSlug);
		if (activeTrackSlug) params.set('track', activeTrackSlug);
		return `${baseUrl}?${params.toString()}`;
	});

	let bannerCopy = $derived(getGlobalBannerCopy(musicI18n.locale));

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
		mobileMenuOpen = false;
		musicI18n.scheduleApply();
	});

	/**
	 * Posts a native desktop command to Windows `ListeningRoom.exe` when hosted inside WebView2.
	 * @param {Record<string, any>} payload
	 */
	function postDesktopHostCommand(payload) {
		if (typeof window === 'undefined') return;
		const winAny = /** @type {any} */ (window);
		if (winAny.raggieSoftDesktop && typeof winAny.raggieSoftDesktop.post === 'function') {
			winAny.raggieSoftDesktop.post(payload);
		} else if (winAny.chrome?.webview && typeof winAny.chrome.webview.postMessage === 'function') {
			winAny.chrome.webview.postMessage(payload);
		}
	}

	/**
	 * Global `Cmd+K` / `Ctrl+K` keyboard shortcut to open instant Search from any screen.
	 * @param {KeyboardEvent} evt
	 */
	function handleGlobalLayoutKeydown(evt) {
		if ((evt.metaKey || evt.ctrlKey) && evt.key.toLowerCase() === 'k') {
			evt.preventDefault();
			showGlobalSearch = !showGlobalSearch;
		} else if (evt.key === 'Escape' && player.upgradePrompt) {
			evt.preventDefault();
			vaultUnlockFeedback = null;
			player.closeUpgradePrompt();
		} else if (evt.key === 'Escape' && mobileMenuOpen) {
			mobileMenuOpen = false;
		}
	}

	onMount(() => {
		// 1. Hydrate user preferences from `localStorage`
		themeManager.init();
		dspManager.init();
		playlistManager.init();
		offlineAudioManager.init();
		listenerVault.init();
		player.initPreferences();
		musicI18n.init();

		// Detect Windows `ListeningRoom.exe` WebView2 host so native Offline Packs & About live in the sidebar
		isDesktopHost = Boolean(
			document.documentElement.classList.contains('is-raggiesoft-desktop') ||
				/** @type {any} */ (window).raggieSoftDesktop ||
				/** @type {any} */ (window).chrome?.webview
		);

		// 2. Windows `ListeningRoom.exe` Named Pipe & Media Key Bridge Listener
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
			const msg = event?.data || event?.detail;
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
					player.openNowPlaying('auto');
					break;
				case 'FULLSCREEN_CHANGED':
					if (
						typeof msg.isFullScreen === 'boolean' &&
						msg.isFullScreen &&
						player.currentTrack.audioUrl
					) {
						player.openNowPlaying('auto');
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
				case 'NAVIGATE_MUSIC':
					if (typeof msg.path === 'string' && msg.path.startsWith('/')) {
						const qp = new SvelteURLSearchParams();
						if (msg.trackSlug) qp.set('track', String(msg.trackSlug));
						if (msg.openStage) qp.set('stage', '1');
						const querySuffix = qp.toString() ? `?${qp.toString()}` : '';
						goto(resolve(/** @type {any} */ (`${msg.path}${querySuffix}`))).then(() => {
							if (msg.openStage) {
								setTimeout(() => player.openNowPlaying('auto'), 180);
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

		// 3. Bind cross-site RaggieSoft Network dropdown & mobile menu script on web
		if (
			typeof window !== 'undefined' &&
			typeof (/** @type {any} */ (window).initRaggieSoftNetworkMenu) === 'function'
		) {
			/** @type {any} */ (window).initRaggieSoftNetworkMenu();
		}

		// 4. Register `/sw.js` Service Worker (`updateViaCache: 'none'`)
		if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
			const hadExistingController = Boolean(navigator.serviceWorker.controller);
			let hasReloadedForSwUpgrade = false;

			navigator.serviceWorker.addEventListener('controllerchange', () => {
				if (!hadExistingController || hasReloadedForSwUpgrade) return;
				if (player.isPlaying) return;
				hasReloadedForSwUpgrade = true;
				try {
					const guardKey = 'rs_music_sw_reload_ts';
					const lastReloadTs = Number(sessionStorage.getItem(guardKey) || '0');
					if (Date.now() - lastReloadTs < 15000) return;
					sessionStorage.setItem(guardKey, String(Date.now()));
				} catch {
					// Proceed cleanly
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

		// 5. Cross-PWA Launch Handler (`window.launchQueue`)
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

		// 6. Sibling RaggieSoft PWA Outbound Handoff Enhancer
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
		document.addEventListener('click', handleSiblingPwaClick, true);

		// 7. Chromium PWA `beforeinstallprompt` capture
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

		return () => {
			window.removeEventListener('message', handleDesktopBridgeMessage);
			if (desktopWebView && typeof desktopWebView.removeEventListener === 'function') {
				desktopWebView.removeEventListener('message', handleDesktopBridgeMessage);
			}
			document.removeEventListener('click', handleSiblingPwaClick, true);
			window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
		};
	});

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

<svelte:window onkeydown={handleGlobalLayoutKeydown} />

{#if isEmbedRoute}
	<main id="main-content" class="w-full bg-slate-950 text-slate-100">
		{@render children()}
	</main>
{:else}
	<div
		class="flex min-h-screen max-w-full flex-col overflow-x-clip bg-slate-950 text-slate-100 selection:bg-blue-600 selection:text-white"
	>
		<!-- Accessible Keyboard Skip Link (WCAG 2.1 AA 2.4.1 / Section 508) -->
		<a href="#main-content" class="rs-skip-link er-skip-link">Skip to main content</a>

		<!-- Omnidirectional RaggieSoft Ecosystem Network Bar (Desktop Web only; hidden automatically on standalone PWA, Windows desktop, & < 768px mobile) -->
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
									><span aria-hidden="true">🎧</span><span>RaggieSoft Engine Room</span></a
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

		<!-- =================================================================== -->
		<!-- COMPACT MOBILE TOP HEADER (`< 768px`: Contextual `< Back` + Brand + -->
		<!-- Single Hamburger Drawer for Secondary & Ecosystem Links)            -->
		<!-- =================================================================== -->
		<header
			data-theme="dark"
			class="er-global-header sticky top-0 z-30 border-b border-slate-800/90 bg-slate-900/92 px-2.5 py-1.5 backdrop-blur-md md:hidden"
		>
			<div class="flex items-center justify-between gap-1.5">
				<div class="flex min-w-0 items-center gap-1.5">
					{#if mobileBackTarget}
						<a
							href={resolve(/** @type {any} */ (mobileBackTarget.href))}
							class="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-800/85 px-2.5 py-1.5 text-xs font-bold text-blue-300 transition hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
							aria-label="Back to {mobileBackTarget.label}"
						>
							<svg
								class="h-4 w-4 shrink-0"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								aria-hidden="true"
							>
								<path
									stroke-linecap="round"
									stroke-linejoin="round"
									stroke-width="2.25"
									d="M15 19l-7-7 7-7"
								/>
							</svg>
							<span class="whitespace-nowrap">{mobileBackTarget.label}</span>
						</a>
					{:else}
						<a
							href={resolve('/')}
							onclick={() => (mobileMenuOpen = false)}
							aria-label="RaggieSoft Engine Room by Engine Room Records — Home"
							class="flex min-w-0 items-center gap-1.5 rounded-lg p-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
						>
							<div
								class="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-700/80 bg-slate-900 shadow-sm"
							>
								<img
									src="/icons/icon-192.png?v=3"
									alt="RaggieSoft Engine Room App Icon"
									width="32"
									height="32"
									decoding="async"
									class="h-full w-full object-cover"
								/>
							</div>
							<div class="min-w-0">
								<span
									class="block whitespace-nowrap text-[12.5px] leading-tight font-extrabold tracking-tight text-white min-[410px]:text-[13.5px] sm:text-sm"
								>
									<span class="max-[349px]:hidden">RaggieSoft Engine Room</span>
									<span class="min-[350px]:hidden">Engine Room</span>
								</span>
								<span
									class="block truncate text-[10px] font-semibold tracking-wider text-blue-400 uppercase"
								>
									Engine Room Records
								</span>
							</div>
						</a>
					{/if}
				</div>

				<div class="flex shrink-0 items-center gap-1">
					<button
						type="button"
						onclick={() => (showGlobalSearch = true)}
						aria-label="Search songs, albums, artists, and Story Cinema"
						class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/80 text-slate-200 transition hover:border-blue-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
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
								d="M21 21l-5.2-5.2m1.7-4.3a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z"
							/>
						</svg>
					</button>

					<button
						type="button"
						onclick={() => player.cycleStreamingQuality()}
						class="inline-flex min-h-9 items-center rounded-lg border border-slate-700/80 bg-slate-800/80 px-1.5 py-1 font-mono text-[10px] font-bold text-slate-200 transition hover:border-blue-400 hover:text-white"
						title="Audio streaming quality ({player.activeStreamingQualityMeta.label})"
					>
						{player.isPlayingLossless ? 'Lossless' : player.isPlayingHighQuality ? '320k' : '128k'}
					</button>

					<a
						href={resolve('/settings')}
						aria-label="Settings and color theme"
						class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/80 text-slate-200 transition hover:border-blue-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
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
					</a>

					<!-- Single Mobile Hamburger Toggle (`>= 44x44px`, wired to `#header-navigation-panel`) -->
					<button
						type="button"
						id="mobile-menu-toggle"
						data-rs-mobile-toggle
						onclick={() => (mobileMenuOpen = !mobileMenuOpen)}
						aria-expanded={mobileMenuOpen}
						aria-controls="header-navigation-panel"
						aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
						class="rs-mobile-header-toggle flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/80 text-slate-200 hover:border-blue-500/50 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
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

			<!-- Secondary Mobile Drawer (`#header-navigation-panel`, where `raggiesoft-network.js` also mounts cross-site links on web) -->
			<div
				id="header-navigation-panel"
				data-rs-collapsible="true"
				class="{mobileMenuOpen
					? 'block'
					: 'hidden'} mt-2.5 border-t border-slate-800 pt-2.5"
			>
				<nav
					class="grid grid-cols-2 gap-2 text-xs font-bold"
					aria-label="More Engine Room Options"
				>
					<button
						type="button"
						onclick={() => {
							mobileMenuOpen = false;
							player.isOfflineModalOpen = true;
						}}
						class="flex min-h-10 items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-left text-slate-200"
					>
						<span>Downloaded Offline</span>
					</button>
					<button
						type="button"
						onclick={() => {
							mobileMenuOpen = false;
							player.vaultModalInitialTab = 'favorites';
							player.isVaultModalOpen = true;
						}}
						class="flex min-h-10 items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-left text-slate-200"
					>
						<span>Favorites &amp; Backup</span>
					</button>
					<button
						type="button"
						onclick={() => {
							mobileMenuOpen = false;
							shareManager.openForCurrentContext(page, player);
						}}
						class="flex min-h-10 items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-left text-slate-200"
					>
						<span>Share Page or Song</span>
					</button>
					<a
						href={resolve('/behind-the-scenes')}
						onclick={() => (mobileMenuOpen = false)}
						class="flex min-h-10 items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-slate-200"
					>
						<span>Behind the Music</span>
					</a>
					<a
						href="https://downloads.raggiesoft.com/engine-room"
						onclick={() => (mobileMenuOpen = false)}
						class="col-span-2 flex min-h-10 items-center justify-between gap-2 rounded-xl border border-blue-500/40 bg-blue-950/45 px-3 py-2 text-blue-200"
					>
						<span>Get the App (iPhone, iPad, Mac &amp; Desktop)</span>
						<span aria-hidden="true">&rarr;</span>
					</a>
					{#if canInstall}
						<button
							type="button"
							onclick={() => {
								mobileMenuOpen = false;
								void installApp();
							}}
							class="col-span-2 flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-white"
						>
							<span>Install RaggieSoft Engine Room App</span>
						</button>
					{/if}
				</nav>
			</div>
		</header>

		<!-- =================================================================== -->
		<!-- SLIM DESKTOP, INSTALLED PWA & WINDOWS `ListeningRoom.exe` MENU BAR  -->
		<!-- (`File -> Edit -> View -> Controls -> Song -> Help`, `>= 768px`)    -->
		<!-- =================================================================== -->
		<EngineRoomMenuBar
			{activePrimaryTab}
			{normalizedPath}
			{isDesktopHost}
			onOpenGlobalSearch={() => (showGlobalSearch = true)}
			onPostDesktopCommand={postDesktopHostCommand}
		/>

		<!-- =================================================================== -->
		<!-- FULL-WIDTH FLEX WORKSPACE: FLUSH-LEFT SIDEBAR (`>= 768px`) + MAIN   -->
		<!-- =================================================================== -->
		<div class="flex w-full flex-1">
			<!-- Apple Music / Spotify Flush-Left Sidebar (`left: 0`, `hidden md:flex`) -->
			<aside
				aria-label="Primary Engine Room Navigation"
				class="hidden shrink-0 border-r border-slate-800/85 bg-slate-900/75 md:flex md:w-64"
			>
				<div
					class="sticky top-0 flex h-dvh max-h-dvh w-full flex-col justify-between overflow-y-auto px-3.5 pt-5 pb-24"
				>
					<div class="space-y-6">
						<!-- Brand Lockup -->
						<a
							href={resolve('/')}
							aria-label="RaggieSoft Engine Room by Engine Room Records — Home"
							class="group flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition hover:bg-slate-800/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
						>
							<div
								class="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950 shadow-md transition-transform group-hover:scale-105"
							>
								<img
									src="/icons/icon-192.png?v=3"
									alt="RaggieSoft Engine Room App Icon"
									width="40"
									height="40"
									decoding="async"
									class="h-full w-full object-cover"
								/>
							</div>
							<div class="min-w-0">
								<span
									class="block whitespace-nowrap text-[13.5px] leading-tight font-extrabold tracking-tight text-white"
								>
									RaggieSoft Engine Room
								</span>
								<span
									class="mt-0.5 flex items-center gap-1 truncate text-[10px] font-bold tracking-wider text-blue-400 uppercase"
								>
									<img
										src="https://assets.raggiesoft.com/engine-room-records/images/logos/engine-room-records-logo.png"
										alt=""
										width="13"
										height="13"
										decoding="async"
										aria-hidden="true"
										class="er-logo-light inline-block h-3.25 w-3.25 shrink-0 object-contain"
									/>
									<img
										src="https://assets.raggiesoft.com/engine-room-records/images/logos/engine-room-records-logo-white.png"
										alt=""
										width="13"
										height="13"
										decoding="async"
										aria-hidden="true"
										class="er-logo-dark inline-block h-3.25 w-3.25 shrink-0 object-contain"
									/>
									<span class="truncate">Engine Room Records</span>
								</span>
							</div>
						</a>

						<!-- 5 Primary Navigation Pillars (`Home • Browse • Radio • Library • Search`) -->
						<nav class="space-y-1" aria-label="Main Destinations">
							<!-- 1. Home -->
							<a
								href={resolve('/')}
								aria-current={activePrimaryTab === 'home' ? 'page' : undefined}
								class="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {activePrimaryTab ===
								'home'
									? 'bg-blue-600 text-white shadow-sm'
									: 'text-slate-300 hover:bg-slate-800/80 hover:text-white'}"
							>
								<svg
									class="h-5 w-5 shrink-0"
									fill="none"
									viewBox="0 0 24 24"
									stroke="currentColor"
									aria-hidden="true"
								>
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5.5v-6h-5v6H4a1 1 0 01-1-1v-9.5z"
									/>
								</svg>
								<span>Home</span>
							</a>

							<!-- 2. Browse (`Artists • Albums` — Defaults to Artists) -->
							<div class="space-y-1">
								<a
									href={resolve('/artists')}
									aria-current={activePrimaryTab === 'browse' ? 'page' : undefined}
									class="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {activePrimaryTab ===
									'browse'
										? 'bg-blue-600 text-white shadow-sm'
										: 'text-slate-300 hover:bg-slate-800/80 hover:text-white'}"
								>
									<svg
										class="h-5 w-5 shrink-0"
										fill="none"
										viewBox="0 0 24 24"
										stroke="currentColor"
										aria-hidden="true"
									>
										<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.75" stroke-width="2" />
										<rect x="13" y="3.5" width="7.5" height="7.5" rx="1.75" stroke-width="2" />
										<rect x="3.5" y="13" width="7.5" height="7.5" rx="1.75" stroke-width="2" />
										<rect x="13" y="13" width="7.5" height="7.5" rx="1.75" stroke-width="2" />
									</svg>
									<span>Browse</span>
								</a>

								<!-- Clean Sub-Navigation for Browse (Artists first!) -->
								<div class="ml-5 space-y-0.5 border-l border-slate-800 pl-3 text-xs font-semibold">
									<a
										href={resolve('/artists')}
										aria-current={normalizedPath === '/artists' ? 'page' : undefined}
										class="block rounded-lg px-2.5 py-1.5 transition {normalizedPath === '/artists'
											? 'bg-slate-800 font-bold text-blue-300'
											: 'text-slate-400 hover:bg-slate-800/50 hover:text-white'}"
									>
										Artists
									</a>
									<a
										href={resolve('/discography')}
										aria-current={normalizedPath === '/discography' ? 'page' : undefined}
										class="block rounded-lg px-2.5 py-1.5 transition {normalizedPath ===
										'/discography'
											? 'bg-slate-800 font-bold text-blue-300'
											: 'text-slate-400 hover:bg-slate-800/50 hover:text-white'}"
									>
										Albums
									</a>
								</div>
							</div>

							<!-- 3. Story Cinema (First-Class Primary Sidebar Pillar for Feature Shows & Visual Editions) -->
							<a
								href={resolve('/story-cinema')}
								aria-current={activePrimaryTab === 'cinema' ? 'page' : undefined}
								class="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 {activePrimaryTab ===
								'cinema'
									? 'bg-rose-600 text-white shadow-sm'
									: 'text-slate-300 hover:bg-slate-800/80 hover:text-white'}"
							>
								<svg
									class="h-5 w-5 shrink-0"
									fill="none"
									viewBox="0 0 24 24"
									stroke="currentColor"
									aria-hidden="true"
								>
									<rect x="3" y="5" width="18" height="14" rx="2.5" stroke-width="2" />
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M10 9.5l5 2.5-5 2.5v-5z"
									/>
								</svg>
								<span>Story Cinema</span>
							</a>

							<!-- 3. Radio -->
							<a
								href={resolve('/radio')}
								aria-current={activePrimaryTab === 'radio' ? 'page' : undefined}
								class="flex min-h-11 items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {activePrimaryTab ===
								'radio'
									? 'bg-blue-600 text-white shadow-sm'
									: 'text-slate-300 hover:bg-slate-800/80 hover:text-white'}"
							>
								<span class="flex items-center gap-3">
									<svg
										class="h-5 w-5 shrink-0"
										fill="none"
										viewBox="0 0 24 24"
										stroke="currentColor"
										aria-hidden="true"
									>
										<path
											stroke-linecap="round"
											stroke-linejoin="round"
											stroke-width="2"
											d="M8.5 8.5a5 5 0 017 0M5.5 5.5a9 9 0 0113 0M15.5 15.5a5 5 0 01-7 0m10 3a9 9 0 01-13 0M12 12h.01"
										/>
									</svg>
									<span>Radio</span>
								</span>
								<span class="h-2 w-2 rounded-full bg-rose-500" aria-hidden="true"></span>
							</a>

							<!-- 4. Library (`Playlists • Favorites • Downloaded Offline`) -->
							<div class="space-y-1">
								<a
									href={resolve('/playlists')}
									aria-current={activePrimaryTab === 'library' ? 'page' : undefined}
									class="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {activePrimaryTab ===
									'library'
										? 'bg-blue-600 text-white shadow-sm'
										: 'text-slate-300 hover:bg-slate-800/80 hover:text-white'}"
								>
									<svg
										class="h-5 w-5 shrink-0"
										fill="none"
										viewBox="0 0 24 24"
										stroke="currentColor"
										aria-hidden="true"
									>
										<path
											stroke-linecap="round"
											stroke-linejoin="round"
											stroke-width="2"
											d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z"
										/>
									</svg>
									<span>Library</span>
								</a>

								<div class="ml-5 space-y-0.5 border-l border-slate-800 pl-3 text-xs font-semibold">
									<a
										href={resolve('/playlists')}
										class="block rounded-lg px-2.5 py-1.5 transition {normalizedPath.startsWith(
											'/playlists'
										)
											? 'bg-slate-800 font-bold text-blue-300'
											: 'text-slate-400 hover:bg-slate-800/50 hover:text-white'}"
									>
										Playlists &amp; Marathons
									</a>
									<button
										type="button"
										onclick={() => {
											player.vaultModalInitialTab = 'favorites';
											player.isVaultModalOpen = true;
										}}
										class="block w-full rounded-lg px-2.5 py-1.5 text-left text-slate-400 transition hover:bg-slate-800/50 hover:text-white"
									>
										Favorites
									</button>
									<button
										type="button"
										onclick={() => (player.isOfflineModalOpen = true)}
										class="block w-full rounded-lg px-2.5 py-1.5 text-left text-slate-400 transition hover:bg-slate-800/50 hover:text-white"
									>
										Downloaded Offline
									</button>
								</div>
							</div>

							<!-- 5. Search -->
							<button
								type="button"
								onclick={() => (showGlobalSearch = true)}
								class="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {activePrimaryTab ===
								'search'
									? 'bg-blue-600 text-white shadow-sm'
									: 'text-slate-300 hover:bg-slate-800/80 hover:text-white'}"
							>
								<span class="flex items-center gap-3">
									<svg
										class="h-5 w-5 shrink-0"
										fill="none"
										viewBox="0 0 24 24"
										stroke="currentColor"
										aria-hidden="true"
									>
										<path
											stroke-linecap="round"
											stroke-linejoin="round"
											stroke-width="2"
											d="M21 21l-5.2-5.2m1.7-4.3a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z"
										/>
									</svg>
									<span>Search</span>
								</span>
								<kbd
									class="rounded border border-slate-700 bg-slate-950/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-400"
								>
									⌘K
								</kbd>
							</button>
						</nav>
					</div>

					<!-- Sidebar Bottom Utility Stack (Audio Quality, Settings, Share, & Windows Desktop Host Actions) -->
					<div class="mt-6 space-y-2 border-t border-slate-800/85 pt-3.5 text-xs">
						<!-- Golden High-Quality Offline Pill (Toggled live by Windows `ListeningRoom.exe` when local HQ pack is installed) -->
						<div
							id="rs-desktop-hq-pill"
							class="hidden items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 shadow-sm"
						>
							<span>★ High-Quality Offline</span>
						</div>

						<!-- 1-Click 128 kbps / 320 kbps Streaming Quality Switcher -->
						<button
							type="button"
							onclick={() => player.cycleStreamingQuality()}
							class="flex min-h-9 w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-left font-semibold text-slate-300 transition hover:border-blue-500/50 hover:text-white"
							title="Click to switch between Auto (320 kbps Wi-Fi / 128 kbps Cellular), Always 320 kbps, and 128 kbps Data Saver"
						>
							<span>Audio Quality</span>
							<span
								class="rounded-md px-2 py-0.5 font-mono text-[10px] font-bold {player.isPlayingHighQuality
									? 'bg-emerald-950 text-emerald-300'
									: 'bg-slate-800 text-slate-300'}"
							>
								{player.activeStreamQualityBadge}
							</span>
						</button>

						{#if isDesktopHost}
							<div class="grid grid-cols-2 gap-1.5">
								<button
									type="button"
									onclick={() =>
										postDesktopHostCommand({ type: 'SHOW_LIBRARY_MANAGER', tab: 'music' })}
									class="min-h-9 rounded-xl border border-slate-800 bg-slate-950/60 px-2.5 py-1.5 font-semibold text-slate-300 transition hover:border-blue-500/50 hover:text-white"
								>
									Offline Packs
								</button>
								<button
									type="button"
									onclick={() => postDesktopHostCommand({ type: 'SHOW_ABOUT_DIALOG' })}
									class="min-h-9 rounded-xl border border-slate-800 bg-slate-950/60 px-2.5 py-1.5 font-semibold text-slate-300 transition hover:border-blue-500/50 hover:text-white"
								>
									About App
								</button>
							</div>
						{/if}

						{#if canInstall}
							<button
								type="button"
								onclick={installApp}
								class="flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 font-bold text-white shadow-sm transition hover:bg-blue-500"
							>
								<span>Install App</span>
							</button>
						{/if}

						<div class="flex items-center justify-between gap-1.5">
							<a
								href={resolve('/settings')}
								aria-current={normalizedPath === '/settings' ? 'page' : undefined}
								class="flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/60 px-2.5 py-1.5 font-semibold transition {normalizedPath ===
								'/settings'
									? 'border-blue-500/60 text-blue-300'
									: 'text-slate-300 hover:border-slate-700 hover:text-white'}"
							>
								<span>Settings &amp; Theme</span>
							</a>
							<button
								type="button"
								onclick={() => shareManager.openForCurrentContext(page, player)}
								aria-label="Share current page or song"
								title="Share Link"
								class="inline-flex min-h-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-1.5 font-semibold text-slate-300 transition hover:border-blue-500/50 hover:text-white"
							>
								Share
							</button>
						</div>
					</div>
				</div>
			</aside>

			<!-- Primary Scrollable Content Column -->
			<div
				class="flex min-w-0 flex-1 flex-col pb-[calc(9.5rem+env(safe-area-inset-bottom,0px))] md:pb-28"
			>
				<main
					id="main-content"
					tabindex="-1"
					class="mx-auto w-full max-w-7xl flex-grow overflow-x-clip px-4 py-6 outline-none sm:px-6 lg:px-8"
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

							<div
								class="mt-2.5 space-y-2 border-t border-slate-800/80 pt-2.5 leading-relaxed text-amber-100/95"
							>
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
									<a
										href={resolve('/behind-the-scenes')}
										class="text-amber-300 underline hover:text-white"
									>
										{bannerCopy.behindTheScenesLink}
									</a>
								</div>
							</div>
						</details>
					</aside>

					{@render children()}
				</main>

				<!-- Global Legal & Licensing Footer -->
				<footer
					class="mt-12 border-t border-slate-800/80 bg-slate-900/60 px-4 py-8 text-xs text-slate-400 sm:px-6 lg:px-8"
				>
					<div
						class="mx-auto flex max-w-7xl flex-col justify-between gap-6 lg:flex-row lg:items-center"
					>
						<div class="space-y-1.5">
							<div class="flex flex-wrap items-center gap-2 font-bold text-slate-200">
								<span>{musicI18n.t('RaggieSoft Engine Room')}</span>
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
									class="text-blue-400 underline hover:text-blue-300"
									>{bannerCopy.footerCommercialLink}</a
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
							<a href="https://downloads.raggiesoft.com/engine-room" class="transition-colors hover:text-blue-400">
								Get the App
							</a>
							<a
								href="https://downloads.raggiesoft.com/engine-room/age-suitability"
								class="transition-colors hover:text-blue-400"
							>
								Age Suitability (13+)
							</a>
							<a href={resolve('/behind-the-scenes')} class="transition-colors hover:text-blue-400">
								Behind the Scenes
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
		</div>

		<!-- =================================================================== -->
		<!-- MOBILE 5-TAB BOTTOM NAVIGATION BAR (`< 768px`, `md:hidden`)         -->
		<!-- `Home • Browse • Radio • Library • Search`                          -->
		<!-- =================================================================== -->
		<nav
			aria-label="Primary Bottom Navigation"
			style="padding-bottom: env(safe-area-inset-bottom, 0px);"
			class="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800/90 bg-slate-900/96 backdrop-blur-xl md:hidden"
		>
			<div class="grid h-14 grid-cols-5 items-stretch px-1">
				<a
					href={resolve('/')}
					aria-current={activePrimaryTab === 'home' ? 'page' : undefined}
					class="flex flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-bold transition {activePrimaryTab ===
					'home'
						? 'text-blue-400'
						: 'text-slate-400 hover:text-white'}"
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
							stroke-width="2"
							d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5.5v-6h-5v6H4a1 1 0 01-1-1v-9.5z"
						/>
					</svg>
					<span>Home</span>
				</a>

				<a
					href={resolve('/artists')}
					aria-current={activePrimaryTab === 'browse' ? 'page' : undefined}
					class="flex flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-bold transition {activePrimaryTab ===
					'browse'
						? 'text-blue-400'
						: 'text-slate-400 hover:text-white'}"
				>
					<svg
						class="h-5 w-5"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						aria-hidden="true"
					>
						<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.75" stroke-width="2" />
						<rect x="13" y="3.5" width="7.5" height="7.5" rx="1.75" stroke-width="2" />
						<rect x="3.5" y="13" width="7.5" height="7.5" rx="1.75" stroke-width="2" />
						<rect x="13" y="13" width="7.5" height="7.5" rx="1.75" stroke-width="2" />
					</svg>
					<span>Browse</span>
				</a>

				<a
					href={resolve('/story-cinema')}
					aria-current={activePrimaryTab === 'cinema' ? 'page' : undefined}
					class="flex flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-bold transition {activePrimaryTab ===
					'cinema'
						? 'text-rose-400'
						: 'text-slate-400 hover:text-white'}"
				>
					<svg
						class="h-5 w-5"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						aria-hidden="true"
					>
						<rect x="3" y="5" width="18" height="14" rx="2.5" stroke-width="2" />
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M10 9.5l5 2.5-5 2.5v-5z"
						/>
					</svg>
					<span>Cinema</span>
				</a>

				<a
					href={resolve('/radio')}
					aria-current={activePrimaryTab === 'radio' ? 'page' : undefined}
					class="flex flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-bold transition {activePrimaryTab ===
					'radio'
						? 'text-blue-400'
						: 'text-slate-400 hover:text-white'}"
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
							stroke-width="2"
							d="M8.5 8.5a5 5 0 017 0M5.5 5.5a9 9 0 0113 0M15.5 15.5a5 5 0 01-7 0m10 3a9 9 0 01-13 0M12 12h.01"
						/>
					</svg>
					<span>Radio</span>
				</a>

				<a
					href={resolve('/playlists')}
					aria-current={activePrimaryTab === 'library' ? 'page' : undefined}
					class="flex flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-bold transition {activePrimaryTab ===
					'library'
						? 'text-blue-400'
						: 'text-slate-400 hover:text-white'}"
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
							stroke-width="2"
							d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z"
						/>
					</svg>
					<span>Library</span>
				</a>
			</div>
		</nav>
	</div>

	<!-- Global Search & Filter Modal -->
	<SearchFilterModal
		isOpen={showGlobalSearch}
		onClose={() => (showGlobalSearch = false)}
		isStandaloneGlobal={true}
	/>

	<!-- Global Add-to-Playlist Modal -->
	<AddToPlaylistModal />

	<!-- Unified Full-Screen Now Playing Sheet (`Cover | Story Cinema | Lyrics | Queue | Story`) -->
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

	{#if shareManager.toastMessage}
		<div
			class="pointer-events-none fixed bottom-24 left-1/2 z-[70] -translate-x-1/2 rounded-full border border-emerald-400/50 bg-slate-900/95 px-4 py-2 text-xs font-bold text-emerald-200 shadow-2xl backdrop-blur-md"
			role="status"
			aria-live="polite"
		>
			✓ {musicI18n.t(shareManager.toastMessage)}
		</div>
	{/if}

	{#if player.upgradePrompt}
		<div
			class="fixed inset-0 z-[1220] flex items-center justify-center bg-slate-950/88 p-4 backdrop-blur-md"
			role="dialog"
			aria-modal="true"
			aria-labelledby="er-studio-unlock-heading"
		>
			<div
				class="w-full max-w-lg space-y-4 rounded-3xl border border-slate-700/90 bg-slate-900 p-6 text-slate-100 shadow-2xl"
			>
				<div class="flex items-start justify-between gap-3">
					<div>
						<span
							class="inline-block rounded-full border border-amber-400/45 bg-amber-950/70 px-3 py-0.5 text-[11px] font-extrabold tracking-wider text-amber-200 uppercase"
						>
							{player.upgradePrompt.reason === 'cinema'
								? 'Story Cinema™ & Studio Audio'
								: '320 kbps & Apple Lossless Studio Audio'}
						</span>
						<h2 id="er-studio-unlock-heading" class="mt-2 text-xl font-black text-white">
							Unlock "{player.upgradePrompt.album}"
						</h2>
						<p class="text-xs font-semibold text-slate-400">
							{player.upgradePrompt.artist}
						</p>
					</div>
					<button
						type="button"
						onclick={() => {
							vaultUnlockFeedback = null;
							player.closeUpgradePrompt();
						}}
						aria-label="Close Studio Unlock dialog"
						class="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700 hover:text-white"
					>
						Close
					</button>
				</div>

				<div class="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950/70 p-4 text-xs leading-relaxed text-slate-300">
					<p>
						<strong class="text-amber-200">Always Free (128 kbps MP3 &amp; Story Cinema&trade;):</strong> Every
						finished song streams free in <strong>128 kbps MP3</strong> with synchronized Sing-Along
						Lyrics, <strong>Story Cinema&trade;</strong> presentations, and free
						<strong>128 kbps MP3 (.zip)</strong> Community Edition downloads.
					</p>
					<p>
						<strong class="text-amber-200">Collector Studio Audio Unlock:</strong> Unlock an album
						with a studio vault archive or paired Engine Room Pass to stream
						<strong>320 kbps High-Quality MP3</strong> and <strong>Apple Lossless (.m4a)</strong>.
					</p>
				</div>

				{#if vaultUnlockFeedback}
					<div
						class="rounded-xl border px-3.5 py-2.5 text-xs font-bold {vaultUnlockFeedback.ok
							? 'border-emerald-500/50 bg-emerald-950/50 text-emerald-200'
							: 'border-rose-500/50 bg-rose-950/50 text-rose-200'}"
						role="status"
					>
						{vaultUnlockFeedback.message}
					</div>
				{/if}

				<div class="flex flex-col gap-2.5">
					<!-- eslint-disable svelte/no-navigation-without-resolve -->
					<a
						href={player.upgradePrompt.storeUrl}
						target="_blank"
						rel="noopener noreferrer"
						class="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-center text-xs font-extrabold text-white shadow-lg transition hover:bg-blue-500 sm:text-sm"
					>
						<span>Get Album Vault on RaggieSoft Store &nearr;</span>
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->

					{#if isDesktopHost}
						<button
							type="button"
							onclick={() => {
								vaultUnlockFeedback = null;
								player.closeUpgradePrompt();
								postDesktopHostCommand({ type: 'SHOW_LIBRARY_MANAGER', tab: 'music' });
							}}
							class="flex min-h-11 items-center justify-center rounded-xl border border-emerald-500/50 bg-emerald-950/45 px-4 py-2.5 text-xs font-bold text-emerald-200 transition hover:border-emerald-400 hover:bg-emerald-900/55 hover:text-white sm:text-sm"
						>
							Import Purchased Vault Archive in Offline Packs…
						</button>
					{/if}

					<label
						class="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-emerald-500/50 bg-emerald-950/40 px-4 py-2.5 text-center text-xs font-bold text-emerald-200 transition hover:border-emerald-400 hover:bg-emerald-900/55 hover:text-white sm:text-sm"
					>
						<span>Already Purchased? Select Vault Archive (.zip) to Unlock</span>
						<input
							type="file"
							accept=".zip,application/zip"
							onchange={handleUpgradeVaultZipChosen}
							class="sr-only"
						/>
					</label>

					<button
						type="button"
						onclick={() => {
							vaultUnlockFeedback = null;
							player.closeUpgradePrompt();
						}}
						class="min-h-10 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
					>
						Continue Listening Free in 128 kbps MP3
					</button>
				</div>
			</div>
		</div>
	{/if}

	<!-- Persistent Layer-2 Audio Engine & Slim Mini-Player -->
	<Player />
{/if}
