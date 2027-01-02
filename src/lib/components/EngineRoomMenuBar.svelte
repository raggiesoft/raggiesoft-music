<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/lib/components/EngineRoomMenuBar.svelte
	 * SCOPE: Desktop, Tablet, Installed PWA & Windows `ListeningRoom.exe` Menu Bar
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR 100-LEVEL WEB DEVELOPERS:
	 *   What is this component?
	 *     This component renders the slim, accessible top-of-window Menu Bar for
	 *     **RaggieSoft Engine Room** on desktop web browsers, installed desktop PWAs,
	 *     and the Windows 11 desktop application (`ListeningRoom.exe`), matching our
	 *     native **macOS** and **iPadOS** menu bar (`EngineRoomMenuCommands` in
	 *     `EngineRoomApp.swift`) 1:1!
	 *
	 *   Canonical Left-to-Right Menu Order (`RSG-MENU-ORDER`):
	 *     `File` (10) -> `Edit` (20) -> `View` (30) -> `Controls` (50) -> `Song` (50) -> `Help` (100)
	 *     (`Help` is strictly the rightmost menu across every platform.)
	 *
	 *   How Keyboard Accessibility Works (WCAG 2.1 AA / Section 508):
	 *     1. Follows the W3C WAI-ARIA `role="menubar"` Authoring Practice:
	 *        - `ArrowRight` / `ArrowLeft` moves focus across top-level menu buttons.
	 *        - `ArrowDown` / `Enter` / `Space` opens the focused menu and lands on
	 *          the first enabled item.
	 *        - `Escape` closes the open menu and returns focus cleanly to its trigger.
	 *        - `Alt+F`, `Alt+E`, `Alt+V`, `Alt+C`, `Alt+S`, and `Alt+H` open each
	 *          menu directly on Windows and Linux keyboards!
	 *     2. Global Keyboard Accelerators:
	 *        - Detects macOS (`⌘` / `⌥` / `⇧`) vs. Windows/Linux (`Ctrl+` / `Alt+` / `Shift+`)
	 *          automatically so shortcut hints and keybindings match the listener's OS.
	 *        - Safely ignores bare `Space` Play/Pause whenever focus is inside an
	 *          `<input>`, `<textarea>`, `<select>`, `[contenteditable]`, or button so
	 *          typing song titles in Search or Playlist Name inputs never pauses audio!
	 * ============================================================================
	 */

	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';

	import {
		player,
		CROSSFADE_OPTIONS,
		STREAMING_QUALITY_MODES,
		SOUND_PRESETS
	} from '#lib/player.svelte.js';
	import { themeManager, THEME_PALETTES } from '#lib/theme.svelte.js';
	import { playlistManager } from '#lib/playlists.svelte.js';
	import { offlineAudioManager } from '#lib/offlineAudio.svelte.js';
	import { listenerVault } from '#lib/listenerVault.svelte.js';
	import { shareManager, buildCanonicalTrackUrl, toPublicMusicUrl } from '#lib/share.svelte.js';
	import {
		allAlbums,
		allArtists,
		buildRadioBroadcast,
		buildSongFamilyComparisonQueue,
		describeTrackVersion,
		formatAlbumQueue,
		getOtherAlbumVersions
	} from '#lib/data/musicData.js';

	/**
	 * Props passed from `src/routes/+layout.svelte`:
	 *   - `activePrimaryTab`: `'home' | 'browse' | 'radio' | 'library' | 'search' | ''`
	 *   - `normalizedPath`: Current URL pathname without trailing slash
	 *   - `isDesktopHost`: `true` when running inside Windows `ListeningRoom.exe` (`WebView2`)
	 *   - `onOpenGlobalSearch`: Opens the instant `SearchFilterModal`
	 *   - `onPostDesktopCommand`: Sends a native JSON message to Windows `ListeningRoom.exe`
	 */
	let {
		activePrimaryTab = '',
		normalizedPath = '/',
		isDesktopHost = false,
		onOpenGlobalSearch = () => {},
		onPostDesktopCommand = (/** @type {Record<string, any>} */ _payload) => {}
	} = $props();

	// Canonical left-to-right top-level menu IDs (`RSG-MENU-ORDER`: 10 -> 20 -> 30 -> 50 -> 50 -> 100)
	const TOP_MENUS = /** @type {const} */ ([
		{ id: 'file', label: 'File', mnemonic: 'f' },
		{ id: 'edit', label: 'Edit', mnemonic: 'e' },
		{ id: 'view', label: 'View', mnemonic: 'v' },
		{ id: 'controls', label: 'Controls', mnemonic: 'c' },
		{ id: 'song', label: 'Song', mnemonic: 's' },
		{ id: 'help', label: 'Help', mnemonic: 'h' }
	]);

	let openMenuId = $state(/** @type {string | null} */ (null));
	let focusedTopIndex = $state(0);
	let isMacKeyboard = $state(false);
	let subtitlesEnabled = $state(true);

	// Lightweight New Playlist & Story World / About dialogs triggered from the Menu Bar
	let showNewPlaylistDialog = $state(false);
	let newPlaylistName = $state('');
	let newPlaylistDesc = $state('');
	let showAboutDialog = $state(false);

	let menubarEl = $state(/** @type {HTMLElement | null} */ (null));
	let backupFileInputEl = $state(/** @type {HTMLInputElement | null} */ (null));
	let newPlaylistInputEl = $state(/** @type {HTMLInputElement | null} */ (null));

	/**
	 * Helper formatting platform-native keyboard shortcut badges (`⌘N` on Mac vs `Ctrl+N` on Windows).
	 * @param {string} macLabel
	 * @param {string} winLabel
	 */
	function sc(macLabel, winLabel) {
		return isMacKeyboard ? macLabel : winLabel;
	}

	// Reactive active track, active album, alternate song versions, and sibling album editions
	let hasLoadedTrack = $derived(Boolean(player.currentTrack?.audioUrl));

	let currentCatalogAlbum = $derived.by(() => {
		const aSlug = player.currentTrack?.artistSlug;
		const bSlug = player.currentTrack?.albumSlug;
		if (!aSlug || !bSlug) return null;
		return (
			allAlbums.find(
				(alb) =>
					alb.artistSlug.toLowerCase() === aSlug.toLowerCase() &&
					alb.slug.toLowerCase() === bSlug.toLowerCase()
			) || null
		);
	});

	let isCurrentAlbumOffline = $derived(
		currentCatalogAlbum
			? offlineAudioManager.isAlbumSaved(currentCatalogAlbum.artistSlug, currentCatalogAlbum.slug)
			: false
	);

	let hasStoryCinema = $derived(
		Boolean(
			hasLoadedTrack &&
				Array.isArray(player.currentTrack?.stageMedia) &&
				player.currentTrack.stageMedia.length > 0
		)
	);

	let isCurrentTrackFavorite = $derived(
		hasLoadedTrack && player.currentTrack?.id
			? listenerVault.isTrackFavorite(player.currentTrack.id)
			: false
	);

	let alternateRecordings = $derived.by(() => {
		if (!hasLoadedTrack || !player.currentTrack?.title) return [];
		const family = buildSongFamilyComparisonQueue(
			player.currentTrack,
			currentCatalogAlbum || player.currentTrack.albumSlug,
			allAlbums
		);
		return family.queue || [];
	});

	let otherAlbumEditions = $derived.by(() => {
		if (!currentCatalogAlbum) return [];
		return getOtherAlbumVersions(currentCatalogAlbum, allAlbums) || [];
	});

	onMount(() => {
		if (typeof navigator !== 'undefined') {
			const plat = String(navigator.platform || navigator.userAgent || '');
			isMacKeyboard = !isDesktopHost && /Mac|iPhone|iPad|iPod/i.test(plat);
		}
		try {
			subtitlesEnabled = localStorage.getItem('rs_music_stage_subtitles') !== '0';
		} catch {
			subtitlesEnabled = true;
		}

		const handlePointerDownOutside = (/** @type {PointerEvent} */ ev) => {
			if (!openMenuId || !menubarEl) return;
			if (ev.target instanceof Node && !menubarEl.contains(ev.target)) {
				openMenuId = null;
			}
		};

		const handleHostWindowMessage = (/** @type {any} */ ev) => {
			const data = ev?.detail || {};
			if (data.type === 'MINI_WINDOW_CHANGED') {
				player.isCompactMiniWindow = Boolean(data.isMiniWindow);
			}
		};

		window.addEventListener('pointerdown', handlePointerDownOutside);
		window.addEventListener('raggiesoft-host-message', handleHostWindowMessage);
		return () => {
			window.removeEventListener('pointerdown', handlePointerDownOutside);
			window.removeEventListener('raggiesoft-host-message', handleHostWindowMessage);
		};
	});

	function closeMenus(restoreTriggerFocus = false) {
		const prevId = openMenuId;
		openMenuId = null;
		if (restoreTriggerFocus && prevId && menubarEl) {
			const btn = /** @type {HTMLButtonElement | null} */ (
				menubarEl.querySelector(`button[data-er-menu-trigger="${prevId}"]`)
			);
			btn?.focus();
		}
	}

	/**
	 * Opens top-level menu at `idx`, optionally focusing its first enabled item.
	 * @param {number} idx
	 * @param {boolean} [focusFirstItem=false]
	 */
	async function openMenuByIndex(idx, focusFirstItem = false) {
		const bounded = ((idx % TOP_MENUS.length) + TOP_MENUS.length) % TOP_MENUS.length;
		focusedTopIndex = bounded;
		openMenuId = TOP_MENUS[bounded].id;
		await tick();
		if (!menubarEl) return;
		if (focusFirstItem) {
			const panel = menubarEl.querySelector(
				`[data-er-menu-panel="${TOP_MENUS[bounded].id}"]`
			);
			const firstItem = /** @type {HTMLElement | null} */ (
				panel?.querySelector('button:not(:disabled), a[href]')
			);
			firstItem?.focus();
		} else {
			const btn = /** @type {HTMLButtonElement | null} */ (
				menubarEl.querySelector(`button[data-er-menu-trigger="${TOP_MENUS[bounded].id}"]`)
			);
			btn?.focus();
		}
	}

	function handleTopTriggerKeydown(/** @type {KeyboardEvent} */ ev, /** @type {number} */ idx) {
		if (ev.key === 'ArrowRight') {
			ev.preventDefault();
			void openMenuByIndex(idx + 1, Boolean(openMenuId));
		} else if (ev.key === 'ArrowLeft') {
			ev.preventDefault();
			void openMenuByIndex(idx - 1, Boolean(openMenuId));
		} else if (ev.key === 'ArrowDown' || ev.key === 'Enter' || ev.key === ' ') {
			ev.preventDefault();
			void openMenuByIndex(idx, true);
		} else if (ev.key === 'Escape' && openMenuId) {
			ev.preventDefault();
			closeMenus(true);
		}
	}

	function handleDropdownKeydown(/** @type {KeyboardEvent} */ ev) {
		if (!openMenuId || !menubarEl) return;
		const panel = menubarEl.querySelector(`[data-er-menu-panel="${openMenuId}"]`);
		if (!panel) return;
		const items = /** @type {HTMLElement[]} */ (
			Array.from(panel.querySelectorAll('button:not(:disabled), a[href]'))
		);
		const currentIdx = items.indexOf(/** @type {HTMLElement} */ (document.activeElement));

		if (ev.key === 'Escape') {
			ev.preventDefault();
			closeMenus(true);
		} else if (ev.key === 'ArrowDown') {
			ev.preventDefault();
			const next = items[(currentIdx + 1) % Math.max(1, items.length)];
			next?.focus();
		} else if (ev.key === 'ArrowUp') {
			ev.preventDefault();
			const prev = items[(currentIdx - 1 + items.length) % Math.max(1, items.length)];
			prev?.focus();
		} else if (ev.key === 'ArrowRight') {
			ev.preventDefault();
			void openMenuByIndex(focusedTopIndex + 1, true);
		} else if (ev.key === 'ArrowLeft') {
			ev.preventDefault();
			void openMenuByIndex(focusedTopIndex - 1, true);
		}
	}

	function isEditableTarget(/** @type {EventTarget | null} */ target) {
		if (!(target instanceof HTMLElement)) return false;
		const tag = target.tagName;
		if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
		if (target.isContentEditable) return true;
		return Boolean(target.closest('[contenteditable="true"]'));
	}

	// =========================================================================
	// MENU ACTIONS (Shared by Clicks & Keyboard Accelerators)
	// =========================================================================

	function showBriefToast(/** @type {string} */ msg) {
		shareManager.toastMessage = msg;
		setTimeout(() => {
			if (shareManager.toastMessage === msg) {
				shareManager.toastMessage = '';
			}
		}, 2400);
	}

	async function promptNewPlaylist() {
		closeMenus();
		newPlaylistName = '';
		newPlaylistDesc = '';
		showNewPlaylistDialog = true;
		await tick();
		newPlaylistInputEl?.focus();
	}

	function confirmCreatePlaylist(/** @type {SubmitEvent} */ ev) {
		ev.preventDefault();
		const trimmed = newPlaylistName.trim();
		if (!trimmed) return;
		const createdId = playlistManager.createPlaylist(trimmed, newPlaylistDesc.trim(), []);
		showNewPlaylistDialog = false;
		if (createdId) {
			showBriefToast(`Created playlist "${trimmed}"`);
			void goto(resolve(/** @type {any} */ (`/playlists`)));
		}
	}

	async function toggleCurrentAlbumOffline() {
		closeMenus();
		if (!currentCatalogAlbum) return;
		const key = offlineAudioManager.albumKey(
			currentCatalogAlbum.artistSlug,
			currentCatalogAlbum.slug
		);
		if (offlineAudioManager.isSaved(key)) {
			await offlineAudioManager.removeSavedCollection(key);
			showBriefToast(`Removed offline copy of "${currentCatalogAlbum.title}"`);
		} else {
			player.isOfflineModalOpen = true;
			await offlineAudioManager.saveAlbumOffline(
				currentCatalogAlbum,
				formatAlbumQueue(currentCatalogAlbum)
			);
		}
	}

	function triggerExportBackup() {
		closeMenus();
		listenerVault.downloadBackupFile(player);
		showBriefToast('Saved Favorites & Playlists backup');
	}

	function triggerImportBackupPicker() {
		closeMenus();
		backupFileInputEl?.click();
	}

	async function handleBackupFileChosen(/** @type {Event} */ ev) {
		const input = /** @type {HTMLInputElement} */ (ev.currentTarget);
		const file = input?.files?.[0];
		if (!file) return;
		try {
			const text = await file.text();
			const result = listenerVault.restoreFromBackupJson(text, player);
			if (result?.ok) {
				showBriefToast('Restored Favorites & Playlists backup');
			} else {
				showBriefToast('Could not read backup file');
			}
		} catch {
			showBriefToast('Could not read backup file');
		} finally {
			input.value = '';
		}
	}

	async function copyActiveSongLink() {
		closeMenus();
		if (!hasLoadedTrack) return;
		const canonical = toPublicMusicUrl(buildCanonicalTrackUrl(player.currentTrack));
		try {
			await navigator.clipboard.writeText(canonical);
			showBriefToast('Copied song link');
		} catch {
			shareManager.openForCurrentContext(page, player);
		}
	}

	function startStation(/** @type {string | null} */ artistSlug) {
		closeMenus();
		const baseCatalog = artistSlug
			? allAlbums.filter((alb) => alb.artistSlug === artistSlug)
			: allAlbums;
		const offlineFiltered = player.offlineOnlyMode
			? baseCatalog.filter((alb) =>
					(alb.tracks || []).some((t) =>
						player.isTrackAvailableOffline({
							...t,
							artistSlug: alb.artistSlug,
							albumSlug: alb.slug
						})
					)
				)
			: baseCatalog;
		const schedule = buildRadioBroadcast(
			offlineFiltered.length > 0 ? offlineFiltered : baseCatalog.length > 0 ? baseCatalog : allAlbums
		);
		if (!schedule?.tracks?.length) return;
		player.isShuffle = false;
		player.repeatMode = 'all';
		player.loadQueue(schedule.tracks, 0, true, {
			queueKind: 'radio',
			sourceSlug: artistSlug || '',
			collectionTitle: 'Engine Room Radio'
		});
		const stationTitle = artistSlug
			? `${allArtists.find((a) => a.slug === artistSlug)?.name || 'Artist'} Radio`
			: 'Engine Room Radio';
		showBriefToast(`Tuning in to ${stationTitle}`);
	}

	function toggleDesktopMiniWindow() {
		closeMenus();
		if (!isDesktopHost) return;
		onPostDesktopCommand({ type: 'TOGGLE_MINI_WINDOW' });
	}

	function triggerPlayOrResume() {
		closeMenus();
		if (hasLoadedTrack) {
			player.togglePlay();
		} else {
			player.resumeLastSession(true);
		}
	}

	function openStageMode(
		/** @type {'cover' | 'cinema' | 'lyrics' | 'versions' | 'queue' | 'story'} */ mode
	) {
		closeMenus();
		if (!hasLoadedTrack) return;
		player.openNowPlaying(mode);
	}

	function toggleFullscreenStoryCinema() {
		closeMenus();
		if (!hasStoryCinema) return;
		window.dispatchEvent(new CustomEvent('er:toggle-stage-fullscreen'));
	}

	function toggleClosedCaptions() {
		closeMenus();
		subtitlesEnabled = !subtitlesEnabled;
		window.dispatchEvent(new CustomEvent('er:toggle-stage-subtitles'));
		showBriefToast(subtitlesEnabled ? 'Closed Captions On' : 'Closed Captions Off');
	}

	function handleGlobalMenuKeydown(/** @type {KeyboardEvent} */ ev) {
		const editable = isEditableTarget(ev.target);

		// Windows / Linux `Alt+<Letter>` top-level menu mnemonics (`Alt+F/E/V/C/S/H`)
		if (ev.altKey && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey && !isMacKeyboard) {
			const lower = ev.key.toLowerCase();
			const matchIdx = TOP_MENUS.findIndex((m) => m.mnemonic === lower);
			if (matchIdx >= 0) {
				ev.preventDefault();
				void openMenuByIndex(matchIdx, true);
				return;
			}
		}

		// Bare `Space` toggles Play/Pause ONLY when focus is not inside a text field, button, or dialog
		if (
			ev.key === ' ' &&
			!ev.metaKey &&
			!ev.ctrlKey &&
			!ev.altKey &&
			!ev.shiftKey &&
			!editable &&
			!openMenuId &&
			!showNewPlaylistDialog &&
			!showAboutDialog &&
			!(ev.target instanceof HTMLElement && ev.target.closest('button, a[href], summary, dialog'))
		) {
			if (hasLoadedTrack || player.hasSavedSession) {
				ev.preventDefault();
				triggerPlayOrResume();
				return;
			}
		}

		const primaryMod = isMacKeyboard ? ev.metaKey : ev.ctrlKey;
		if (!primaryMod) {
			// Windows / Web `Alt+1..3` & `Alt+U` & `Alt+Left/Right` shortcuts when Ctrl is not pressed
			if (!isMacKeyboard && ev.altKey && !ev.shiftKey && !editable) {
				if (ev.key === '1' && hasLoadedTrack) {
					ev.preventDefault();
					openStageMode('cover');
				} else if (ev.key === '2' && hasStoryCinema) {
					ev.preventDefault();
					openStageMode('cinema');
				} else if (ev.key === '3' && hasLoadedTrack) {
					ev.preventDefault();
					openStageMode('lyrics');
				} else if (ev.key.toLowerCase() === 'u' && hasLoadedTrack) {
					ev.preventDefault();
					openStageMode('queue');
				} else if (ev.key === 'ArrowRight' && hasLoadedTrack) {
					ev.preventDefault();
					player.seekRelative(15);
				} else if (ev.key === 'ArrowLeft' && hasLoadedTrack) {
					ev.preventDefault();
					player.seekRelative(-15);
				}
			}
			return;
		}

		const keyLower = ev.key.toLowerCase();

		// `⌘,` / `Ctrl+,` -> Settings
		if (ev.key === ',' && !ev.shiftKey && !ev.altKey) {
			ev.preventDefault();
			closeMenus();
			void goto(resolve('/settings'));
			return;
		}

		// `⌘N` / `Ctrl+N` -> New Playlist (works cleanly inside installed PWAs and Windows WebView2)
		if (keyLower === 'n' && !ev.shiftKey && !ev.altKey) {
			ev.preventDefault();
			void promptNewPlaylist();
			return;
		}

		// `⌘F` / `Ctrl+F` -> Find in Catalog
		if (keyLower === 'f' && !ev.shiftKey && !ev.altKey) {
			ev.preventDefault();
			closeMenus();
			onOpenGlobalSearch();
			return;
		}

		// `⇧⌘F` / `Ctrl+Shift+F` -> Fullscreen Story Cinema
		if (keyLower === 'f' && ev.shiftKey && !ev.altKey && hasStoryCinema) {
			ev.preventDefault();
			toggleFullscreenStoryCinema();
			return;
		}

		// `⌘1`–`⌘5` / `Ctrl+1`–`Ctrl+5` -> Primary 5 Destinations (`⌥⌘1..3` on Mac for Now Playing tabs)
		if (!ev.shiftKey && ev.altKey && isMacKeyboard) {
			if (ev.code === 'Digit1' && hasLoadedTrack) {
				ev.preventDefault();
				openStageMode('cover');
				return;
			}
			if (ev.code === 'Digit2' && hasStoryCinema) {
				ev.preventDefault();
				openStageMode('cinema');
				return;
			}
			if (ev.code === 'Digit3' && hasLoadedTrack) {
				ev.preventDefault();
				openStageMode('lyrics');
				return;
			}
			if (ev.code === 'KeyU' && hasLoadedTrack) {
				ev.preventDefault();
				openStageMode('queue');
				return;
			}
			if (ev.key === 'ArrowRight' && hasLoadedTrack) {
				ev.preventDefault();
				player.seekRelative(15);
				return;
			}
			if (ev.key === 'ArrowLeft' && hasLoadedTrack) {
				ev.preventDefault();
				player.seekRelative(-15);
				return;
			}
		}

		if (!ev.shiftKey && !ev.altKey) {
			if (ev.key === '1') {
				ev.preventDefault();
				closeMenus();
				void goto(resolve('/'));
				return;
			}
			if (ev.key === '2') {
				ev.preventDefault();
				closeMenus();
				void goto(resolve('/artists'));
				return;
			}
			if (ev.key === '3') {
				ev.preventDefault();
				closeMenus();
				void goto(resolve('/story-cinema'));
				return;
			}
			if (ev.key === '4') {
				ev.preventDefault();
				closeMenus();
				void goto(resolve('/radio'));
				return;
			}
			if (ev.key === '5') {
				ev.preventDefault();
				closeMenus();
				void goto(resolve('/playlists'));
				return;
			}
			if (ev.key === '6') {
				ev.preventDefault();
				closeMenus();
				onOpenGlobalSearch();
				return;
			}
			if (keyLower === 'l' && hasLoadedTrack && !editable) {
				ev.preventDefault();
				openStageMode('lyrics');
				return;
			}
			if (keyLower === 'i' && hasLoadedTrack && !editable) {
				ev.preventDefault();
				openStageMode('story');
				return;
			}
			if (keyLower === 'd' && hasLoadedTrack && !editable) {
				ev.preventDefault();
				listenerVault.toggleFavoriteTrack(player.currentTrack.id);
				return;
			}
			if (ev.key === 'ArrowRight' && !editable && player.queue.length > 0) {
				ev.preventDefault();
				player.next();
				return;
			}
			if (ev.key === 'ArrowLeft' && !editable && player.queue.length > 0) {
				ev.preventDefault();
				player.prev();
				return;
			}
			if (ev.key === 'ArrowUp' && !editable) {
				ev.preventDefault();
				player.setVolume(Math.min(1, player.volume + 0.08));
				return;
			}
			if (ev.key === 'ArrowDown' && !editable) {
				ev.preventDefault();
				player.setVolume(Math.max(0, player.volume - 0.08));
				return;
			}
		}

		// `⌥⌘↓` / `Ctrl+Alt+↓` -> Mute
		if (ev.altKey && !ev.shiftKey && ev.key === 'ArrowDown') {
			ev.preventDefault();
			player.toggleMute();
			return;
		}

		// `⇧⌘` / `Ctrl+Shift+` shortcuts
		if (ev.shiftKey && !ev.altKey) {
			if (keyLower === 'p' && hasLoadedTrack) {
				ev.preventDefault();
				closeMenus();
				player.toggleStage();
			} else if (keyLower === 's' && !editable) {
				ev.preventDefault();
				player.toggleShuffle();
			} else if (keyLower === 'r' && !editable) {
				ev.preventDefault();
				player.toggleRepeat();
			} else if (keyLower === 'a' && hasLoadedTrack) {
				ev.preventDefault();
				closeMenus();
				void goto(
					resolve(
						/** @type {any} */ (
							`/${player.currentTrack.artistSlug}/${player.currentTrack.albumSlug}`
						)
					)
				);
			} else if (keyLower === 'c' && hasLoadedTrack && !editable) {
				ev.preventDefault();
				void copyActiveSongLink();
			} else if (keyLower === 'd' && currentCatalogAlbum) {
				ev.preventDefault();
				void toggleCurrentAlbumOffline();
			} else if (keyLower === 'm' && isDesktopHost) {
				ev.preventDefault();
				toggleDesktopMiniWindow();
			} else if (keyLower === 'e') {
				ev.preventDefault();
				triggerExportBackup();
			} else if (keyLower === 'i') {
				ev.preventDefault();
				triggerImportBackupPicker();
			}
		}
	}
</script>

<svelte:window onkeydown={handleGlobalMenuKeydown} />

<!-- Hidden file input for `File -> Import Backup…` (`Shift+Ctrl+I` / `⇧⌘I`) -->
<input
	bind:this={backupFileInputEl}
	type="file"
	accept=".json,application/json"
	class="sr-only"
	tabindex="-1"
	aria-hidden="true"
	onchange={handleBackupFileChosen}
/>

<!--
	===========================================================================
	SLIM DESKTOP, INSTALLED PWA & WINDOWS `ListeningRoom.exe` MENU BAR (`>= 768px`)
	Canonical `RSG-MENU-ORDER`: `File -> Edit -> View -> Controls -> Song -> Help`
	===========================================================================
-->
<div
	bind:this={menubarEl}
	role="menubar"
	aria-label="Engine Room Application Menu Bar"
	class="er-desktop-menubar sticky top-0 z-40 hidden h-8 w-full shrink-0 items-center justify-between border-b border-slate-800/90 bg-slate-900/95 px-2.5 text-xs select-none backdrop-blur-md md:flex"
>
	<div class="flex items-center gap-0.5">
		{#each TOP_MENUS as menu, idx (menu.id)}
			{@const isOpen = openMenuId === menu.id}
			<div class="relative">
				<button
					type="button"
					role="menuitem"
					aria-haspopup="menu"
					aria-expanded={isOpen}
					data-er-menu-trigger={menu.id}
					tabindex={focusedTopIndex === idx ? 0 : -1}
					onclick={() => {
						if (isOpen) {
							closeMenus();
						} else {
							void openMenuByIndex(idx, false);
						}
					}}
					onpointerenter={() => {
						if (openMenuId && openMenuId !== menu.id) {
							focusedTopIndex = idx;
							openMenuId = menu.id;
						}
					}}
					onkeydown={(ev) => handleTopTriggerKeydown(ev, idx)}
					class="rounded-md px-2.5 py-1 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {isOpen
						? 'bg-blue-600 text-white shadow-xs'
						: 'text-slate-200 hover:bg-slate-800/90 hover:text-white'}"
				>
					{menu.label}
				</button>

				{#if isOpen}
					<!-- svelte-ignore a11y_interactive_supports_focus -->
					<div
						role="menu"
						aria-label="{menu.label} menu"
						data-er-menu-panel={menu.id}
						onkeydown={handleDropdownKeydown}
						class="er-menubar-dropdown absolute top-full left-0 z-50 mt-1 max-h-[calc(100dvh-4.5rem)] w-76 overflow-y-auto rounded-xl border border-slate-700/90 bg-slate-900/98 p-1.5 text-xs text-slate-100 shadow-2xl backdrop-blur-xl"
					>
						{#if menu.id === 'file'}
							<!-- ================================================= -->
							<!-- 1. FILE MENU                                      -->
							<!-- ================================================= -->
							<button
								type="button"
								role="menuitem"
								onclick={promptNewPlaylist}
								class="er-menu-item"
							>
								<span>New Playlist…</span>
								<kbd class="er-menu-kbd">{sc('⌘N', 'Ctrl+N')}</kbd>
							</button>

							<div class="er-menu-divider" role="separator"></div>

							<button
								type="button"
								role="menuitem"
								disabled={!currentCatalogAlbum}
								onclick={toggleCurrentAlbumOffline}
								class="er-menu-item"
							>
								<span class="truncate pr-2">
									{#if currentCatalogAlbum}
										{isCurrentAlbumOffline
											? `Remove "${currentCatalogAlbum.title}" Offline Copy`
											: `Save "${currentCatalogAlbum.title}" Offline`}
									{:else}
										Save Current Album Offline
									{/if}
								</span>
								<kbd class="er-menu-kbd">{sc('⇧⌘D', 'Ctrl+Shift+D')}</kbd>
							</button>

							<button
								type="button"
								role="menuitem"
								onclick={() => {
									closeMenus();
									player.isOfflineModalOpen = true;
								}}
								class="er-menu-item"
							>
								<span>Manage Offline Downloads…</span>
							</button>

							{#if isDesktopHost}
								<button
									type="button"
									role="menuitem"
									onclick={() => {
										closeMenus();
										onPostDesktopCommand({ type: 'SHOW_LIBRARY_MANAGER', tab: 'music' });
									}}
									class="er-menu-item"
								>
									<span>Installed Offline Album Packs…</span>
								</button>
							{/if}

							<div class="er-menu-divider" role="separator"></div>

							<button
								type="button"
								role="menuitem"
								onclick={triggerExportBackup}
								class="er-menu-item"
							>
								<span>Export Favorites &amp; Playlists Backup…</span>
								<kbd class="er-menu-kbd">{sc('⇧⌘E', 'Ctrl+Shift+E')}</kbd>
							</button>

							<button
								type="button"
								role="menuitem"
								onclick={triggerImportBackupPicker}
								class="er-menu-item"
							>
								<span>Import Backup…</span>
								<kbd class="er-menu-kbd">{sc('⇧⌘I', 'Ctrl+Shift+I')}</kbd>
							</button>

							<div class="er-menu-divider" role="separator"></div>

							<a
								href={resolve('/settings')}
								role="menuitem"
								onclick={() => closeMenus()}
								class="er-menu-item"
							>
								<span>Settings…</span>
								<kbd class="er-menu-kbd">{sc('⌘,', 'Ctrl+,')}</kbd>
							</a>

							{#if isDesktopHost}
								<div class="er-menu-divider" role="separator"></div>
								<button
									type="button"
									role="menuitem"
									onclick={() => {
										closeMenus();
										onPostDesktopCommand({ type: 'EXIT_APP' });
									}}
									class="er-menu-item"
								>
									<span>Exit</span>
									<kbd class="er-menu-kbd">Alt+F4</kbd>
								</button>
							{/if}
						{:else if menu.id === 'edit'}
							<!-- ================================================= -->
							<!-- 2. EDIT MENU                                      -->
							<!-- ================================================= -->
							<button
								type="button"
								role="menuitem"
								disabled={!hasLoadedTrack}
								onclick={copyActiveSongLink}
								class="er-menu-item"
							>
								<span>Copy Song Link</span>
								<kbd class="er-menu-kbd">{sc('⇧⌘C', 'Ctrl+Shift+C')}</kbd>
							</button>

							<button
								type="button"
								role="menuitem"
								onclick={() => {
									closeMenus();
									shareManager.openForCurrentContext(page, player);
								}}
								class="er-menu-item"
							>
								<span>Share Current Page or Song…</span>
							</button>

							<div class="er-menu-divider" role="separator"></div>

							<button
								type="button"
								role="menuitem"
								onclick={() => {
									closeMenus();
									onOpenGlobalSearch();
								}}
								class="er-menu-item"
							>
								<span>Find in Catalog…</span>
								<kbd class="er-menu-kbd">{sc('⌘F', 'Ctrl+F')}</kbd>
							</button>

							<button
								type="button"
								role="menuitem"
								onclick={() => {
									closeMenus();
									onOpenGlobalSearch();
								}}
								class="er-menu-item"
							>
								<span>Quick Search…</span>
								<kbd class="er-menu-kbd">{sc('⌘K', 'Ctrl+K')}</kbd>
							</button>
						{:else if menu.id === 'view'}
							<!-- ================================================= -->
							<!-- 3. VIEW MENU                                      -->
							<!-- ================================================= -->
							<div class="er-menu-section-heading">Sections</div>
							<a
								href={resolve('/')}
								role="menuitemradio"
								aria-checked={activePrimaryTab === 'home'}
								onclick={() => closeMenus()}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check">{activePrimaryTab === 'home' ? '✓' : ''}</span>
									<span>Home</span>
								</span>
								<kbd class="er-menu-kbd">{sc('⌘1', 'Ctrl+1')}</kbd>
							</a>
							<a
								href={resolve('/artists')}
								role="menuitemradio"
								aria-checked={activePrimaryTab === 'browse' && normalizedPath === '/artists'}
								onclick={() => closeMenus()}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check">{activePrimaryTab === 'browse' ? '✓' : ''}</span>
									<span>Browse (Artists)</span>
								</span>
								<kbd class="er-menu-kbd">{sc('⌘2', 'Ctrl+2')}</kbd>
							</a>
							<a
								href={resolve('/discography')}
								role="menuitemradio"
								aria-checked={normalizedPath === '/discography'}
								onclick={() => closeMenus()}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check"
										>{normalizedPath === '/discography' ? '✓' : ''}</span
									>
									<span>Browse Albums</span>
								</span>
							</a>
							<a
								href={resolve('/story-cinema')}
								role="menuitemradio"
								aria-checked={activePrimaryTab === 'cinema' || normalizedPath.startsWith('/story-cinema')}
								onclick={() => closeMenus()}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check"
										>{activePrimaryTab === 'cinema' || normalizedPath.startsWith('/story-cinema')
											? '✓'
											: ''}</span
									>
									<span>Story Cinema</span>
								</span>
								<kbd class="er-menu-kbd">{sc('⌘3', 'Ctrl+3')}</kbd>
							</a>
							<a
								href={resolve('/radio')}
								role="menuitemradio"
								aria-checked={activePrimaryTab === 'radio'}
								onclick={() => closeMenus()}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check">{activePrimaryTab === 'radio' ? '✓' : ''}</span>
									<span>Radio</span>
								</span>
								<kbd class="er-menu-kbd">{sc('⌘4', 'Ctrl+4')}</kbd>
							</a>
							<a
								href={resolve('/playlists')}
								role="menuitemradio"
								aria-checked={activePrimaryTab === 'library'}
								onclick={() => closeMenus()}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check">{activePrimaryTab === 'library' ? '✓' : ''}</span>
									<span>Library</span>
								</span>
								<kbd class="er-menu-kbd">{sc('⌘5', 'Ctrl+5')}</kbd>
							</a>
							<button
								type="button"
								role="menuitem"
								onclick={() => {
									closeMenus();
									onOpenGlobalSearch();
								}}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check">{activePrimaryTab === 'search' ? '✓' : ''}</span>
									<span>Search</span>
								</span>
								<kbd class="er-menu-kbd">{sc('⌘5', 'Ctrl+5')}</kbd>
							</button>

							<div class="er-menu-divider" role="separator"></div>
							<div class="er-menu-section-heading">Now Playing</div>

							<button
								type="button"
								role="menuitem"
								disabled={!hasLoadedTrack}
								onclick={() => {
									closeMenus();
									player.toggleStage();
								}}
								class="er-menu-item"
							>
								<span>{player.isStageOpen ? 'Hide Full Player' : 'Show Full Player'}</span>
								<kbd class="er-menu-kbd">{sc('⇧⌘P', 'Ctrl+Shift+P')}</kbd>
							</button>

							<button
								type="button"
								role="menuitemradio"
								aria-checked={player.isStageOpen && player.nowPlayingMode === 'cover'}
								disabled={!hasLoadedTrack}
								onclick={() => openStageMode('cover')}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check"
										>{player.isStageOpen && player.nowPlayingMode === 'cover' ? '✓' : ''}</span
									>
									<span>Album Cover</span>
								</span>
								<kbd class="er-menu-kbd">{sc('⌥⌘1', 'Alt+1')}</kbd>
							</button>

							<button
								type="button"
								role="menuitemradio"
								aria-checked={player.isStageOpen && player.nowPlayingMode === 'cinema'}
								disabled={!hasStoryCinema}
								onclick={() => openStageMode('cinema')}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check"
										>{player.isStageOpen && player.nowPlayingMode === 'cinema' ? '✓' : ''}</span
									>
									<span>Story Cinema</span>
								</span>
								<kbd class="er-menu-kbd">{sc('⌥⌘2', 'Alt+2')}</kbd>
							</button>

							<button
								type="button"
								role="menuitem"
								disabled={!hasStoryCinema}
								onclick={toggleFullscreenStoryCinema}
								class="er-menu-item"
							>
								<span>Fullscreen Story Cinema</span>
								<kbd class="er-menu-kbd">{sc('⇧⌘F', 'F11')}</kbd>
							</button>

							<button
								type="button"
								role="menuitemcheckbox"
								aria-checked={subtitlesEnabled}
								onclick={toggleClosedCaptions}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check">{subtitlesEnabled ? '✓' : ''}</span>
									<span>Closed Captions in Fullscreen</span>
								</span>
							</button>

							<button
								type="button"
								role="menuitemradio"
								aria-checked={player.isStageOpen && player.nowPlayingMode === 'lyrics'}
								disabled={!hasLoadedTrack}
								onclick={() => openStageMode('lyrics')}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check"
										>{player.isStageOpen && player.nowPlayingMode === 'lyrics' ? '✓' : ''}</span
									>
									<span>Sing-Along Lyrics</span>
								</span>
								<kbd class="er-menu-kbd">{sc('⌘L', 'Ctrl+L')}</kbd>
							</button>

							<button
								type="button"
								role="menuitemradio"
								aria-checked={player.isStageOpen && player.nowPlayingMode === 'queue'}
								disabled={!hasLoadedTrack}
								onclick={() => openStageMode('queue')}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check"
										>{player.isStageOpen && player.nowPlayingMode === 'queue' ? '✓' : ''}</span
									>
									<span>Up Next Queue</span>
								</span>
								<kbd class="er-menu-kbd">{sc('⌥⌘U', 'Alt+U')}</kbd>
							</button>

							<button
								type="button"
								role="menuitemradio"
								aria-checked={player.isStageOpen && player.nowPlayingMode === 'story'}
								disabled={!hasLoadedTrack}
								onclick={() => openStageMode('story')}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check"
										>{player.isStageOpen && player.nowPlayingMode === 'story' ? '✓' : ''}</span
									>
									<span>Song Story &amp; Liner Notes</span>
								</span>
								<kbd class="er-menu-kbd">{sc('⌘I', 'Ctrl+I')}</kbd>
							</button>

							{#if isDesktopHost}
								<div class="er-menu-divider" role="separator"></div>
								<div class="er-menu-section-heading">Window Layout</div>
								<button
									type="button"
									role="menuitemcheckbox"
									aria-checked={player.isCompactMiniWindow}
									onclick={toggleDesktopMiniWindow}
									class="er-menu-item"
								>
									<span class="flex items-center gap-2">
										<span class="er-menu-check"
											>{player.isCompactMiniWindow ? '✓' : ''}</span
										>
										<span>Compact Mini-Player Window</span>
									</span>
									<kbd class="er-menu-kbd">Ctrl+Shift+M</kbd>
								</button>
							{/if}

							<div class="er-menu-divider" role="separator"></div>
							<div class="er-menu-section-heading">Color Mode</div>

							{#each [{ id: 'auto', label: 'Match Device' }, { id: 'dark', label: 'Dark' }, { id: 'light', label: 'Light' }] as cm (cm.id)}
								<button
									type="button"
									role="menuitemradio"
									aria-checked={themeManager.colorMode === cm.id}
									onclick={() => {
										themeManager.setColorMode(/** @type {any} */ (cm.id));
										closeMenus();
									}}
									class="er-menu-item"
								>
									<span class="flex items-center gap-2">
										<span class="er-menu-check"
											>{themeManager.colorMode === cm.id ? '✓' : ''}</span
										>
										<span>{cm.label}</span>
									</span>
								</button>
							{/each}

							<div class="er-menu-divider" role="separator"></div>
							<div class="er-menu-section-heading">Theme Palette</div>

							{#each THEME_PALETTES as pal (pal.id)}
								<button
									type="button"
									role="menuitemradio"
									aria-checked={themeManager.theme === pal.id}
									onclick={() => {
										themeManager.setTheme(/** @type {any} */ (pal.id));
										closeMenus();
									}}
									class="er-menu-item"
								>
									<span class="flex items-center gap-2">
										<span class="er-menu-check"
											>{themeManager.theme === pal.id ? '✓' : ''}</span
										>
										<span>{pal.name.replace(' (Default)', '')}</span>
									</span>
								</button>
							{/each}
						{:else if menu.id === 'controls'}
							<!-- ================================================= -->
							<!-- 4. CONTROLS MENU                                  -->
							<!-- ================================================= -->
							<button
								type="button"
								role="menuitem"
								disabled={!hasLoadedTrack && !player.hasSavedSession}
								onclick={triggerPlayOrResume}
								class="er-menu-item"
							>
								<span>{player.isPlaying ? 'Pause' : 'Play'}</span>
								<kbd class="er-menu-kbd">Space</kbd>
							</button>

							<button
								type="button"
								role="menuitem"
								disabled={player.queue.length === 0}
								onclick={() => {
									closeMenus();
									player.next();
								}}
								class="er-menu-item"
							>
								<span>Next Song</span>
								<kbd class="er-menu-kbd">{sc('⌘→', 'Ctrl+→')}</kbd>
							</button>

							<button
								type="button"
								role="menuitem"
								disabled={player.queue.length === 0}
								onclick={() => {
									closeMenus();
									player.prev();
								}}
								class="er-menu-item"
							>
								<span>Previous Song</span>
								<kbd class="er-menu-kbd">{sc('⌘←', 'Ctrl+←')}</kbd>
							</button>

							<button
								type="button"
								role="menuitem"
								disabled={!hasLoadedTrack}
								onclick={() => {
									closeMenus();
									player.seekRelative(15);
								}}
								class="er-menu-item"
							>
								<span>Skip Forward 15 Seconds</span>
								<kbd class="er-menu-kbd">{sc('⌥⌘→', 'Alt+→')}</kbd>
							</button>

							<button
								type="button"
								role="menuitem"
								disabled={!hasLoadedTrack}
								onclick={() => {
									closeMenus();
									player.seekRelative(-15);
								}}
								class="er-menu-item"
							>
								<span>Skip Back 15 Seconds</span>
								<kbd class="er-menu-kbd">{sc('⌥⌘←', 'Alt+←')}</kbd>
							</button>

							<div class="er-menu-divider" role="separator"></div>

							<button
								type="button"
								role="menuitem"
								onclick={() => {
									player.setVolume(Math.min(1, player.volume + 0.08));
									closeMenus();
								}}
								class="er-menu-item"
							>
								<span>Increase Volume</span>
								<kbd class="er-menu-kbd">{sc('⌘↑', 'Ctrl+↑')}</kbd>
							</button>

							<button
								type="button"
								role="menuitem"
								onclick={() => {
									player.setVolume(Math.max(0, player.volume - 0.08));
									closeMenus();
								}}
								class="er-menu-item"
							>
								<span>Decrease Volume</span>
								<kbd class="er-menu-kbd">{sc('⌘↓', 'Ctrl+↓')}</kbd>
							</button>

							<button
								type="button"
								role="menuitemcheckbox"
								aria-checked={player.isMuted}
								onclick={() => {
									player.toggleMute();
									closeMenus();
								}}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check">{player.isMuted ? '✓' : ''}</span>
									<span>Mute</span>
								</span>
								<kbd class="er-menu-kbd">{sc('⌥⌘↓', 'Ctrl+Alt+↓')}</kbd>
							</button>

							<div class="er-menu-divider" role="separator"></div>

							<button
								type="button"
								role="menuitemcheckbox"
								aria-checked={player.isShuffle}
								onclick={() => {
									player.toggleShuffle();
									closeMenus();
								}}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check">{player.isShuffle ? '✓' : ''}</span>
									<span>Shuffle</span>
								</span>
								<kbd class="er-menu-kbd">{sc('⇧⌘S', 'Ctrl+Shift+S')}</kbd>
							</button>

							<div class="er-menu-section-heading">Repeat</div>
							{#each [{ id: 'none', label: 'Off' }, { id: 'all', label: 'Repeat All' }, { id: 'one', label: 'Repeat Current Song' }] as rep (rep.id)}
								<button
									type="button"
									role="menuitemradio"
									aria-checked={player.repeatMode === rep.id}
									onclick={() => {
										player.repeatMode = /** @type {any} */ (rep.id);
										closeMenus();
									}}
									class="er-menu-item"
								>
									<span class="flex items-center gap-2">
										<span class="er-menu-check">{player.repeatMode === rep.id ? '✓' : ''}</span>
										<span>{rep.label}</span>
									</span>
									{#if rep.id === 'all'}
										<kbd class="er-menu-kbd">{sc('⇧⌘R', 'Ctrl+Shift+R')}</kbd>
									{/if}
								</button>
							{/each}

							<div class="er-menu-divider" role="separator"></div>
							<div class="er-menu-section-heading">Start Radio</div>
							<button
								type="button"
								role="menuitem"
								onclick={() => startStation(null)}
								class="er-menu-item"
							>
								<span>All-Roster Engine Room Radio</span>
							</button>
							{#if hasLoadedTrack && player.currentTrack.artistSlug}
								<button
									type="button"
									role="menuitem"
									onclick={() => startStation(player.currentTrack.artistSlug)}
									class="er-menu-item"
								>
									<span class="truncate">Start {player.currentTrack.artist} Radio</span>
								</button>
							{/if}

							<div class="er-menu-divider" role="separator"></div>
							<button
								type="button"
								role="menuitemcheckbox"
								aria-checked={player.offlineOnlyMode}
								onclick={() => {
									player.toggleOfflineOnlyMode();
									closeMenus();
									showBriefToast(
										player.offlineOnlyMode
											? 'Downloaded-Only Commute Mode On'
											: 'Downloaded-Only Commute Mode Off'
									);
								}}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check">{player.offlineOnlyMode ? '✓' : ''}</span>
									<span>Downloaded-Only Commute Mode</span>
								</span>
							</button>

							<div class="er-menu-divider" role="separator"></div>
							<div class="er-menu-section-heading">Playlist &amp; Radio Crossfade</div>
							{#each CROSSFADE_OPTIONS as cf (cf.seconds)}
								<button
									type="button"
									role="menuitemradio"
									aria-checked={player.crossfadeSeconds === cf.seconds}
									onclick={() => {
										player.setCrossfadeSeconds(cf.seconds);
										closeMenus();
									}}
									class="er-menu-item"
								>
									<span class="flex items-center gap-2">
										<span class="er-menu-check"
											>{player.crossfadeSeconds === cf.seconds ? '✓' : ''}</span
										>
										<span>{cf.label}</span>
									</span>
								</button>
							{/each}

							<div class="er-menu-divider" role="separator"></div>
							<div class="er-menu-section-heading">Streaming Quality</div>
							{#each STREAMING_QUALITY_MODES as qm (qm.id)}
								<button
									type="button"
									role="menuitemradio"
									aria-checked={player.streamingQuality === qm.id}
									onclick={() => {
										player.setStreamingQuality(/** @type {any} */ (qm.id));
										closeMenus();
									}}
									class="er-menu-item"
								>
									<span class="flex items-center gap-2">
										<span class="er-menu-check"
											>{player.streamingQuality === qm.id ? '✓' : ''}</span
										>
										<span>{qm.label}</span>
									</span>
								</button>
							{/each}

							<div class="er-menu-divider" role="separator"></div>
							<div class="er-menu-section-heading">Sound Preset</div>
							{#each SOUND_PRESETS as sp (sp.id)}
								<button
									type="button"
									role="menuitemradio"
									aria-checked={player.soundPreset === sp.id}
									onclick={() => {
										player.setSoundPreset(/** @type {any} */ (sp.id));
										closeMenus();
									}}
									class="er-menu-item"
								>
									<span class="flex items-center gap-2">
										<span class="er-menu-check">{player.soundPreset === sp.id ? '✓' : ''}</span>
										<span>{sp.label}</span>
									</span>
								</button>
							{/each}

							<div class="er-menu-divider" role="separator"></div>
							<div class="er-menu-section-heading">Sleep Timer</div>
							<button
								type="button"
								role="menuitemradio"
								aria-checked={!player.sleepTimerMinutes && !player.sleepTimerStopAtEndOfSong}
								onclick={() => {
									player.setSleepTimer(null);
									closeMenus();
								}}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check"
										>{!player.sleepTimerMinutes && !player.sleepTimerStopAtEndOfSong
											? '✓'
											: ''}</span
									>
									<span>Off</span>
								</span>
							</button>
							{#each [15, 30, 45, 60] as mins (mins)}
								<button
									type="button"
									role="menuitemradio"
									aria-checked={player.sleepTimerMinutes === mins &&
										!player.sleepTimerStopAtEndOfSong}
									onclick={() => {
										player.setSleepTimer(mins);
										closeMenus();
									}}
									class="er-menu-item"
								>
									<span class="flex items-center gap-2">
										<span class="er-menu-check"
											>{player.sleepTimerMinutes === mins && !player.sleepTimerStopAtEndOfSong
												? '✓'
												: ''}</span
										>
										<span>{mins} Minutes</span>
									</span>
								</button>
							{/each}
							<button
								type="button"
								role="menuitemradio"
								disabled={!hasLoadedTrack}
								aria-checked={player.sleepTimerStopAtEndOfSong}
								onclick={() => {
									player.setSleepTimerEndOfCurrentSong();
									closeMenus();
									showBriefToast('Sleep Timer: Stopping at end of current song');
								}}
								class="er-menu-item"
							>
								<span class="flex items-center gap-2">
									<span class="er-menu-check"
										>{player.sleepTimerStopAtEndOfSong ? '✓' : ''}</span
									>
									<span>End of Current Song</span>
								</span>
							</button>
						{:else if menu.id === 'song'}
							<!-- ================================================= -->
							<!-- 5. SONG MENU                                      -->
							<!-- ================================================= -->
							<button
								type="button"
								role="menuitem"
								disabled={!hasLoadedTrack}
								onclick={() => {
									if (hasLoadedTrack && player.currentTrack.id) {
										listenerVault.toggleFavoriteTrack(player.currentTrack.id);
									}
									closeMenus();
								}}
								class="er-menu-item"
							>
								<span>{isCurrentTrackFavorite ? 'Remove from Favorites' : 'Add to Favorites'}</span>
								<kbd class="er-menu-kbd">{sc('⌘D', 'Ctrl+D')}</kbd>
							</button>

							<button
								type="button"
								role="menuitem"
								disabled={!hasLoadedTrack}
								onclick={() => {
									closeMenus();
									if (hasLoadedTrack) {
										playlistManager.openAddModal({
											artistSlug: player.currentTrack.artistSlug,
											albumSlug: player.currentTrack.albumSlug,
											trackId:
												player.currentTrack.fileName ||
												player.currentTrack.slug ||
												player.currentTrack.id,
											title: player.currentTrack.title,
											artist: player.currentTrack.artist,
											album: player.currentTrack.album,
											artwork: player.currentTrack.artwork
										});
									}
								}}
								class="er-menu-item"
							>
								<span>Add to Playlist…</span>
							</button>

							<div class="er-menu-divider" role="separator"></div>

							{#if hasLoadedTrack && alternateRecordings.length > 1}
								<div class="er-menu-section-heading">
									Alternate Versions ({alternateRecordings.length})
								</div>
								{#each alternateRecordings as take (take.id || `${take.albumSlug}-${take.slug}`)}
									{@const isActiveTake =
										take.id === player.currentTrack.id ||
										(take.audioUrl && take.audioUrl === player.currentTrack.audioUrl)}
									{@const takeBadge = describeTrackVersion(take, take) || take.version || ''}
									<button
										type="button"
										role="menuitemradio"
										aria-checked={isActiveTake}
										onclick={() => {
											player.switchActiveTrackVersion(take);
											closeMenus();
										}}
										class="er-menu-item"
									>
										<span class="flex min-w-0 items-center gap-2">
											<span class="er-menu-check">{isActiveTake ? '✓' : ''}</span>
											<span class="truncate">
												{take.year ? `${take.year} • ` : ''}{take.album}{takeBadge
													? ` — ${takeBadge}`
													: ''}
											</span>
										</span>
									</button>
								{/each}
								<button
									type="button"
									role="menuitem"
									onclick={() => openStageMode('versions')}
									class="er-menu-item text-blue-300"
								>
									<span>Compare All Versions…</span>
								</button>
							{:else}
								<button type="button" role="menuitem" disabled class="er-menu-item">
									<span>
										{hasLoadedTrack ? 'Alternate Versions (1 Recording)' : 'Alternate Versions'}
									</span>
								</button>
							{/if}

							{#if otherAlbumEditions.length > 0}
								<div class="er-menu-divider" role="separator"></div>
								<div class="er-menu-section-heading">Other Album Editions</div>
								{#each otherAlbumEditions as edition (edition.album.slug)}
									<a
										href={resolve(
											/** @type {any} */ (`/${edition.album.artistSlug}/${edition.album.slug}`)
										)}
										role="menuitem"
										onclick={() => {
											player.isStageOpen = false;
											closeMenus();
										}}
										class="er-menu-item"
									>
										<span class="truncate"
											>{edition.album.title}{edition.editionBadge
												? ` (${edition.editionBadge})`
												: ''}</span
										>
									</a>
								{/each}
							{/if}

							<div class="er-menu-divider" role="separator"></div>

							{#if hasLoadedTrack && player.currentTrack.artistSlug}
								<a
									href={resolve(/** @type {any} */ (`/${player.currentTrack.artistSlug}`))}
									role="menuitem"
									onclick={() => {
										player.isStageOpen = false;
										closeMenus();
									}}
									class="er-menu-item"
								>
									<span class="truncate">Go to {player.currentTrack.artist}</span>
								</a>
								<a
									href={resolve(
										/** @type {any} */ (
											`/${player.currentTrack.artistSlug}/${player.currentTrack.albumSlug}`
										)
									)}
									role="menuitem"
									onclick={() => {
										player.isStageOpen = false;
										closeMenus();
									}}
									class="er-menu-item"
								>
									<span class="truncate pr-2">Go to {player.currentTrack.album}</span>
									<kbd class="er-menu-kbd">{sc('⇧⌘A', 'Ctrl+Shift+A')}</kbd>
								</a>
							{:else}
								<button type="button" role="menuitem" disabled class="er-menu-item">
									<span>Go to Artist</span>
								</button>
								<button type="button" role="menuitem" disabled class="er-menu-item">
									<span>Go to Album</span>
									<kbd class="er-menu-kbd">{sc('⇧⌘A', 'Ctrl+Shift+A')}</kbd>
								</button>
							{/if}

							<div class="er-menu-divider" role="separator"></div>

							<button
								type="button"
								role="menuitem"
								disabled={!hasLoadedTrack}
								onclick={copyActiveSongLink}
								class="er-menu-item"
							>
								<span>Copy Song Link</span>
								<kbd class="er-menu-kbd">{sc('⇧⌘C', 'Ctrl+Shift+C')}</kbd>
							</button>
						{:else if menu.id === 'help'}
							<!-- ================================================= -->
							<!-- 6. HELP MENU (STRICTLY RIGHTMOST — RANK 100)      -->
							<!-- ================================================= -->
							<button
								type="button"
								role="menuitem"
								onclick={() => {
									closeMenus();
									showAboutDialog = true;
								}}
								class="er-menu-item"
							>
								<span>Story World &amp; Fictional Disclaimer…</span>
							</button>

							<a
								href={resolve('/behind-the-scenes')}
								role="menuitem"
								onclick={() => closeMenus()}
								class="er-menu-item"
							>
								<span>Behind the Music</span>
							</a>

							<a
								href="https://downloads.raggiesoft.com/engine-room/age-suitability"
								role="menuitem"
								onclick={() => closeMenus()}
								class="er-menu-item"
							>
								<span>Age Suitability Guide (13+)</span>
							</a>

							{#if !isDesktopHost}
								<a
									href="https://downloads.raggiesoft.com/engine-room"
									role="menuitem"
									onclick={() => closeMenus()}
									class="er-menu-item"
								>
									<span>Get the App (iPhone, iPad, Mac &amp; Desktop)</span>
								</a>
							{/if}

							<div class="er-menu-divider" role="separator"></div>

							<button
								type="button"
								role="menuitem"
								onclick={() => {
									closeMenus();
									if (isDesktopHost) {
										onPostDesktopCommand({ type: 'SHOW_ABOUT_DIALOG' });
									} else {
										showAboutDialog = true;
									}
								}}
								class="er-menu-item"
							>
								<span>About RaggieSoft Engine Room</span>
							</button>
						{/if}
					</div>
				{/if}
			</div>
		{/each}
	</div>

	<!-- Right-side subtle live status badge inside the Menu Bar -->
	<div class="flex items-center gap-2 pr-1 text-[11px] text-slate-400">
		{#if player.sleepTimerMinutes || player.sleepTimerStopAtEndOfSong}
			<span class="rounded-full border border-blue-500/40 bg-blue-950/60 px-2 py-0.5 font-semibold text-blue-300">
				Sleep: {player.sleepTimerStopAtEndOfSong ? 'End of Song' : `${player.sleepTimerMinutes}m`}
			</span>
		{/if}
		{#if hasLoadedTrack}
			<button
				type="button"
				onclick={() => player.openNowPlaying('auto')}
				class="max-w-72 truncate font-semibold text-slate-300 transition hover:text-white"
				title="Open Full Player"
			>
				{player.isPlaying ? '▶' : '❚❚'} {player.currentTrack.title} — {player.currentTrack.artist}
			</button>
		{/if}
	</div>
</div>

<!-- ======================================================================= -->
<!-- NEW PLAYLIST MODAL (`File -> New Playlist…` / `⌘N` / `Ctrl+N`)          -->
<!-- ======================================================================= -->
{#if showNewPlaylistDialog}
	<div
		class="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
		role="dialog"
		aria-modal="true"
		aria-labelledby="er-new-playlist-title"
	>
		<form
			onsubmit={confirmCreatePlaylist}
			class="w-full max-w-md space-y-4 rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl"
		>
			<div class="flex items-center justify-between">
				<h2 id="er-new-playlist-title" class="text-base font-extrabold">New Playlist</h2>
				<button
					type="button"
					onclick={() => (showNewPlaylistDialog = false)}
					class="rounded-lg px-2 py-1 text-xs font-bold text-slate-400 hover:bg-slate-800 hover:text-white"
				>
					Cancel
				</button>
			</div>

			<div class="space-y-3 text-xs">
				<label class="block space-y-1">
					<span class="font-bold text-slate-300">Playlist Name</span>
					<input
						bind:this={newPlaylistInputEl}
						bind:value={newPlaylistName}
						type="text"
						required
						maxlength="80"
						placeholder="Late-Night Drive, Studio Favorites…"
						class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
					/>
				</label>

				<label class="block space-y-1">
					<span class="font-bold text-slate-300">Optional Description</span>
					<input
						bind:value={newPlaylistDesc}
						type="text"
						maxlength="160"
						placeholder="Notes about this mix…"
						class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
					/>
				</label>
			</div>

			<div class="flex justify-end gap-2 pt-1">
				<button
					type="button"
					onclick={() => (showNewPlaylistDialog = false)}
					class="rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800"
				>
					Cancel
				</button>
				<button
					type="submit"
					disabled={!newPlaylistName.trim()}
					class="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-500 disabled:opacity-45"
				>
					Create Playlist
				</button>
			</div>
		</form>
	</div>
{/if}

<!-- ======================================================================= -->
<!-- STORY WORLD & ABOUT ENGINE ROOM DIALOG (`Help -> About / Story World`)  -->
<!-- ======================================================================= -->
{#if showAboutDialog}
	<div
		class="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
		role="dialog"
		aria-modal="true"
		aria-labelledby="er-about-dialog-title"
	>
		<div
			class="w-full max-w-lg space-y-4 rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl"
		>
			<div class="flex items-start justify-between gap-3">
				<div class="flex items-center gap-3">
					<img
						src="/icons/icon-192.png?v=3"
						alt="RaggieSoft Engine Room Icon"
						width="44"
						height="44"
						class="h-11 w-11 rounded-xl border border-slate-700"
					/>
					<div>
						<h2 id="er-about-dialog-title" class="text-base font-extrabold">
							RaggieSoft Engine Room
						</h2>
						<p class="text-xs font-semibold text-blue-400">
							Version 0.2.0 &bull; Engine Room Records &bull; Story Cinema &amp; Discography Companion
						</p>
					</div>
				</div>
				<button
					type="button"
					onclick={() => (showAboutDialog = false)}
					class="rounded-lg px-2.5 py-1 text-xs font-bold text-slate-400 hover:bg-slate-800 hover:text-white"
				>
					Done
				</button>
			</div>

			<div class="space-y-2.5 text-xs leading-relaxed text-slate-300">
				<p class="font-bold text-amber-300">Fictional Story World &amp; Characters Notice</p>
				<p>
					All bands, characters, biographies, universities (including Commonwealth Polytechnic
					Institute and Virginia Dominion University), corporations (including OmniCorp, Apex
					Records, Prairie Coachworks, and Sainte-Claire), transit agencies (BRT and CVTA), venues
					(including the Engine Room Records Planetarium and The Fortress), correspondence, filings,
					and narrative events depicted across RaggieSoft Media, Ocean View Archives, and Engine
					Room Records are works of fiction. Any resemblance to actual persons, living or dead, or
					actual institutions is purely coincidental.
				</p>
				<p class="text-[11px] text-slate-400">
					Copyright &copy; {new Date().getFullYear() > 2026
						? `2026–${new Date().getFullYear()}`
						: '2026'} Michael P. Ragsdale. RaggieSoft, RaggieSoft Media, Ocean View
					Archives, and Engine Room Records are unincorporated personal brand names of Michael P.
					Ragsdale. Application source licensed under MIT; 128 kbps MP3 Community Editions and lyrics
					licensed under CC BY-SA 4.0; 320 kbps, Apple Lossless, and Story Cinema&trade; Collector
					Editions &copy; Michael P. Ragsdale (All Rights Reserved).
				</p>
			</div>

			<div class="flex justify-end pt-1">
				<button
					type="button"
					onclick={() => (showAboutDialog = false)}
					class="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500"
				>
					Done
				</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.er-menu-item {
		display: flex;
		width: 100%;
		min-height: 1.9rem;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		border-radius: 0.5rem;
		padding: 0.3rem 0.6rem;
		text-align: left;
		font-weight: 600;
		color: inherit;
		transition:
			background-color 120ms ease,
			color 120ms ease;
	}

	.er-menu-item:hover:not(:disabled),
	.er-menu-item:focus-visible:not(:disabled) {
		background-color: rgb(37 99 235);
		color: #ffffff;
		outline: none;
	}

	.er-menu-item:disabled {
		cursor: not-allowed;
		opacity: 0.42;
	}

	.er-menu-kbd {
		flex-shrink: 0;
		font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
		font-size: 10.5px;
		font-weight: 600;
		opacity: 0.72;
	}

	.er-menu-item:hover:not(:disabled) .er-menu-kbd,
	.er-menu-item:focus-visible:not(:disabled) .er-menu-kbd {
		opacity: 0.95;
	}

	.er-menu-check {
		display: inline-block;
		width: 0.85rem;
		flex-shrink: 0;
		text-align: center;
		font-weight: 800;
	}

	.er-menu-divider {
		margin: 0.3rem 0.35rem;
		border-top: 1px solid rgba(148, 163, 184, 0.22);
	}

	.er-menu-section-heading {
		padding: 0.25rem 0.6rem 0.15rem;
		font-size: 10px;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		opacity: 0.62;
	}

	/* Light Mode contrast tokens (`prefers-color-scheme: light` / `data-color-scheme="light"`) */
	:global(html[data-color-scheme='light']) .er-desktop-menubar {
		background-color: rgba(248, 250, 252, 0.96);
		border-bottom-color: rgba(203, 213, 225, 0.9);
		color: #0f172a;
	}

	:global(html[data-color-scheme='light']) .er-menubar-dropdown {
		background-color: rgba(255, 255, 255, 0.98);
		border-color: rgba(203, 213, 225, 0.95);
		color: #0f172a;
	}
</style>
