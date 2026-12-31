<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/settings/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/settings
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 *   Mounts the unified RaggieSoft Settings control center
	 *   (`<rs-settings-panel default-tab="music">`) directly inside The Listening
	 *   Room so listeners—especially inside an installed Home Screen or Desktop
	 *   PWA—can configure RaggieSoft Engine Room's streaming service, sound shaping,
	 *   quality, and palette alongside network-wide language, layout, Book Reader,
	 *   and Backstage preferences without EVER being kicked out to an external
	 *   browser!
	 *
	 *   Right below the unified settings panel, Section 2 retains The Listening
	 *   Room's device-local Offline Saved Music manager, Portable Collection
	 *   Backup, and Saved Session / Reminder reset buttons.
	 * ============================================================================
	 */
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { player } from '#lib/player.svelte.js';
	import { offlineAudioManager, formatBytesFriendly } from '#lib/offlineAudio.svelte.js';
	import { listenerVault } from '#lib/listenerVault.svelte.js';
	import { generateQrCodeSvgData } from '#lib/qrSvg.js';
	import { dspManager } from '#lib/dspPreference.svelte.js';
	import { musicI18n } from '#lib/i18n.svelte.js';

	let statusMessage = $state(/** @type {string | null} */ (null));
	let syncPasteInput = $state('');
	let settingsSyncUrl = $derived(listenerVault.buildPortableSyncLink(player));
	let settingsSyncQr = $derived(settingsSyncUrl ? generateQrCodeSvgData(settingsSyncUrl) : null);

	/**
	 * @param {string} msg
	 */
	function notifyChange(msg) {
		statusMessage = msg;
		setTimeout(() => {
			statusMessage = null;
		}, 4200);
	}

	async function handleCopySyncUrl() {
		try {
			await navigator.clipboard.writeText(settingsSyncUrl);
			notifyChange('Copied Cross-Device Sync Link to clipboard.');
		} catch {
			notifyChange('Select and copy your Sync Link below.');
		}
	}

	function handleApplyPastedSync() {
		const res = listenerVault.importPortableSyncLinkOrCode(syncPasteInput, player);
		notifyChange(res.message);
		if (res.ok) {
			syncPasteInput = '';
		}
	}

	onMount(() => {
		if (typeof window === 'undefined') return;
		const params = new URLSearchParams(window.location.search);
		const incomingSync = params.get('sync');
		if (incomingSync) {
			const res = listenerVault.importPortableSyncLinkOrCode(window.location.href, player);
			notifyChange(res.message);
			try {
				const cleanUrl = `${window.location.pathname}${window.location.hash || ''}`;
				window.history.replaceState(window.history.state, '', cleanUrl);
			} catch {
				// Ignore restricted history errors
			}
		}
	});

	function restoreStreamingNudges() {
		dspManager.resetPlayerNudges();
		notifyChange('End-of-track streaming support reminders restored.');
	}

	function clearPlaybackHistory() {
		if (typeof window !== 'undefined') {
			try {
				localStorage.removeItem('raggiesoft_music_session_v1');
				localStorage.removeItem('raggiesoft-music-last-session');
				player.hasSavedSession = false;
				notifyChange('Saved playback session cleared.');
			} catch {
				// Ignore storage errors
			}
		}
	}

	function restoreTransparencyBanner() {
		if (typeof window !== 'undefined') {
			try {
				localStorage.removeItem('raggiesoft_music_transparency_dismissed');
				notifyChange('Transparency & Dual Timeline banner restored on Home screen.');
			} catch {
				// Ignore storage errors
			}
		}
	}
</script>

<svelte:head>
	<title>Preferences &amp; Theme Settings | RaggieSoft Engine Room (Engine Room Records)</title>
	<meta name="robots" content="noindex,follow" />
	<meta
		name="description"
		content="Customize your preferred streaming service, visual theme palette, audio quality, and RaggieSoft network preferences in RaggieSoft Engine Room."
	/>
	<link rel="canonical" href="https://music.raggiesoft.com/settings" />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="RaggieSoft Engine Room — Engine Room Records" />
	<meta property="og:url" content="https://music.raggiesoft.com/settings" />
	<meta property="og:title" content="Preferences &amp; Theme Settings | RaggieSoft Engine Room" />
	<meta
		property="og:description"
		content="Customize your preferred streaming service, visual theme palette, audio quality, and RaggieSoft network preferences in RaggieSoft Engine Room."
	/>
	<meta property="og:image" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta property="og:image:secure_url" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="Preferences &amp; Theme Settings — RaggieSoft Engine Room" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content="Preferences &amp; Theme Settings | RaggieSoft Engine Room" />
	<meta
		name="twitter:description"
		content="Customize your preferred streaming service, visual theme palette, audio quality, and RaggieSoft network preferences in RaggieSoft Engine Room."
	/>
	<meta name="twitter:image" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta name="twitter:image:alt" content="Preferences &amp; Theme Settings — RaggieSoft Engine Room" />
</svelte:head>

<div class="mx-auto max-w-5xl space-y-10">
	<!-- Top Page Header -->
	<section class="border-b border-slate-800/80 pb-6">
		<div class="flex flex-wrap items-center justify-between gap-4">
			<div>
				<span class="text-xs font-bold tracking-widest text-blue-400 uppercase">
					RaggieSoft Engine Room Preferences
				</span>
				<h1 class="mt-1 text-3xl font-black tracking-tight text-white sm:text-4xl">
					Audio, Themes &amp; Network Settings
				</h1>
				<p class="mt-1 text-xs text-slate-400 sm:text-sm">
					{musicI18n.t(
						'Choose how songs stream inside RaggieSoft Engine Room, manage offline storage and portable backups, and set your preferred external music service. Every setting is saved privately in your browser with zero tracking.'
					)}
				</p>
			</div>

			<div class="flex flex-wrap items-center gap-2.5">
				<a
					href={resolve('/')}
					class="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white sm:text-sm"
				>
					&larr; Back to RaggieSoft Engine Room
				</a>
				<a
					href="https://settings.raggiesoft.com/#music"
					class="rs-browser-only-portal-link inline-flex items-center gap-2 rounded-xl border border-blue-500/40 bg-blue-950/40 px-4 py-2.5 text-xs font-bold text-blue-200 transition-colors hover:bg-blue-900/50 hover:text-white sm:text-sm"
				>
					settings.raggiesoft.com
				</a>
			</div>
		</div>

		{#if statusMessage}
			<div
				class="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-xs font-bold text-emerald-200 sm:text-sm"
				role="status"
				aria-live="polite"
			>
				<span>✓</span>
				<span>{musicI18n.t(statusMessage)}</span>
			</div>
		{/if}
	</section>

	<!-- 1. Unified In-App RaggieSoft Settings Panel (Never Ejects Installed PWAs!) -->
	<section aria-label="Unified RaggieSoft Preferences">
		<rs-settings-panel default-tab="music"></rs-settings-panel>
	</section>

	<!-- 1B. Zero-Account Cross-Device Sync (`Apple <-> Windows <-> Web`) -->
	<section class="rounded-3xl border border-blue-500/35 bg-slate-900/70 p-6 shadow-xl sm:p-8">
		<div class="flex flex-col gap-6 sm:flex-row sm:items-center">
			{#if settingsSyncQr}
				<div class="mx-auto shrink-0 rounded-2xl bg-white p-3 shadow-lg sm:mx-0">
					<svg
						viewBox="0 0 {settingsSyncQr.size} {settingsSyncQr.size}"
						width="144"
						height="144"
						role="img"
						aria-label="Scannable Cross-Device Sync QR Code"
						shape-rendering="crispEdges"
					>
						<rect width={settingsSyncQr.size} height={settingsSyncQr.size} fill="#ffffff" />
						<path d={settingsSyncQr.pathD} fill="#000000" />
					</svg>
				</div>
			{/if}

			<div class="min-w-0 flex-1 space-y-2.5">
				<span class="text-xs font-extrabold tracking-wider text-blue-400 uppercase">
					Zero-Account Cross-Device Sync
				</span>
				<h2 class="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
					Sync Across iPhone, iPad, Mac, Apple TV, Windows &amp; Web
				</h2>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					Scan this QR code with your iPhone or iPad camera—or copy your Sync Link—to bring your
					Favorite songs, Playlists, and Resume spot to another device instantly with no account or
					sign-in.
				</p>
				<div class="flex flex-wrap items-center gap-3 pt-1">
					<button
						type="button"
						onclick={() => void handleCopySyncUrl()}
						class="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-500 sm:text-sm"
					>
						Copy Cross-Device Sync Link
					</button>
				</div>
			</div>
		</div>

		<div class="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-800/80 pt-4">
			<label for="settings-sync-paste-input" class="sr-only">
				Paste Cross-Device Sync Link or Code
			</label>
			<input
				id="settings-sync-paste-input"
				type="text"
				bind:value={syncPasteInput}
				placeholder="Paste a Cross-Device Sync Link or Code from another device…"
				class="min-w-60 flex-1 rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-xs text-white placeholder-slate-400 focus:border-blue-400 focus:outline-none sm:text-sm"
			/>
			<button
				type="button"
				disabled={!syncPasteInput.trim()}
				onclick={handleApplyPastedSync}
				class="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-45 sm:text-sm"
			>
				Sync Favorites &amp; Playlists Now
			</button>
		</div>
	</section>

	<!-- 2. Offline Music Vault, Portable Collection Backup & Session Controls -->
	<section class="rounded-3xl border border-slate-800/80 bg-slate-900/60 p-6 shadow-xl sm:p-8">
		<h2 class="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
			Offline Music Vault, Collection Backup &amp; Playback Session
		</h2>
		<p class="mt-1 text-xs text-slate-400 sm:text-sm">
			{musicI18n.t(
				'Manage albums saved on this device for offline listening, export or restore your personal favorites & playlists, or import purchased High-Quality Album Add-Ons.'
			)}
			({offlineAudioManager.items.length} &bull; {formatBytesFriendly(
				offlineAudioManager.savedMusicBytes
			)})
		</p>

		<div class="mt-5 flex flex-wrap items-center gap-3">
			<button
				type="button"
				onclick={() => (player.isOfflineModalOpen = true)}
				class="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-500 sm:text-sm"
			>
				Manage Saved Offline Music ({offlineAudioManager.items.length})
			</button>

			<button
				type="button"
				onclick={() => {
					listenerVault.downloadBackupFile(player);
					notifyChange('Downloaded your RaggieSoft Engine Room backup file.');
				}}
				class="rounded-xl border border-blue-500/50 bg-blue-950/40 px-4 py-2.5 text-xs font-bold text-blue-200 hover:bg-blue-900/50 hover:text-white sm:text-sm"
			>
				Download Collection Backup
			</button>

			<button
				type="button"
				onclick={() => {
					player.vaultModalInitialTab = 'backup';
					player.isVaultModalOpen = true;
				}}
				class="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700 hover:text-white sm:text-sm"
			>
				Restore Backup or Manage Add-Ons…
			</button>
		</div>

		<div class="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-800/80 pt-5">
			<button
				type="button"
				onclick={clearPlaybackHistory}
				class="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white sm:text-sm"
			>
				Clear Saved "Jump Back In" Session
			</button>

			<button
				type="button"
				onclick={restoreTransparencyBanner}
				class="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white sm:text-sm"
			>
				Restore Transparency Notice Banner
			</button>

			<button
				type="button"
				onclick={restoreStreamingNudges}
				class="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white sm:text-sm"
			>
				Restore Streaming Support Reminders
			</button>
		</div>
	</section>
</div>

<style>
	@media (display-mode: standalone),
		(display-mode: window-controls-overlay),
		(display-mode: minimal-ui),
		(display-mode: fullscreen) {
		.rs-browser-only-portal-link {
			display: none !important;
		}
	}
</style>
