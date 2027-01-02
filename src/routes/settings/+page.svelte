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
	import { player, STORY_CINEMA_LAUNCH_MODES } from '#lib/player.svelte.js';
	import { offlineAudioManager, formatBytesFriendly } from '#lib/offlineAudio.svelte.js';
	import { listenerVault } from '#lib/listenerVault.svelte.js';
	import { generateQrCodeSvgData } from '#lib/qrSvg.js';
	import { dspManager } from '#lib/dspPreference.svelte.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import { allAlbums } from '#lib/data/musicData.js';

	let statusMessage = $state(/** @type {string | null} */ (null));
	let syncPasteInput = $state('');
	let applePairingCodeInput = $state('');
	let isVerifyingApplePass = $state(false);
	let fullscreenSubtitlesOn = $state(true);

	function handleToggleFullscreenSubtitles() {
		fullscreenSubtitlesOn = !fullscreenSubtitlesOn;
		if (typeof window !== 'undefined') {
			try {
				localStorage.setItem('rs_music_stage_subtitles', fullscreenSubtitlesOn ? '1' : '0');
			} catch {
				// Ignore storage restrictions
			}
		}
		notifyChange(
			fullscreenSubtitlesOn
				? 'Closed Captions enabled in Full-Screen Story Cinema.'
				: 'Closed Captions turned off in Full-Screen Story Cinema.'
		);
	}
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

	/**
	 * Claims a 6-character pairing code (`K7P-9M2`) generated in RaggieSoft Engine Room
	 * on iPhone, iPad, Mac, or Apple TV to unlock Studio Audio & Story Cinema here.
	 */
	async function handleClaimApplePairingCode() {
		if (!applePairingCodeInput.trim() || isVerifyingApplePass) return;
		isVerifyingApplePass = true;
		const res = await listenerVault.claimApplePairingCode(applePairingCodeInput, allAlbums);
		isVerifyingApplePass = false;
		notifyChange(res.message);
		if (res.ok) {
			applePairingCodeInput = '';
		}
	}

	/**
	 * Verifies an offline `.engineroom-pass` / `.json` pass file exported from an Apple device.
	 * @param {Event} event
	 */
	async function handleApplePassFileSelected(event) {
		const input = /** @type {HTMLInputElement} */ (event.currentTarget);
		const file = input.files?.[0];
		if (!file) return;
		isVerifyingApplePass = true;
		const rawText = await file.text();
		const res = await listenerVault.importAppleEngineRoomPassJson(rawText, allAlbums);
		isVerifyingApplePass = false;
		notifyChange(res.message);
		input.value = '';
	}

	onMount(() => {
		if (typeof window === 'undefined') return;
		try {
			fullscreenSubtitlesOn = localStorage.getItem('rs_music_stage_subtitles') !== '0';
		} catch {
			// Default on
		}
		const params = new URLSearchParams(window.location.search);
		const incomingSync = params.get('sync');
		const incomingApplePassCode = params.get('pass');
		if (incomingSync) {
			const res = listenerVault.importPortableSyncLinkOrCode(window.location.href, player);
			notifyChange(res.message);
		}
		if (incomingApplePassCode) {
			applePairingCodeInput = incomingApplePassCode;
			void (async () => {
				isVerifyingApplePass = true;
				const res = await listenerVault.claimApplePairingCode(incomingApplePassCode, allAlbums);
				isVerifyingApplePass = false;
				notifyChange(res.message);
				if (res.ok) {
					applePairingCodeInput = '';
				}
			})();
		}
		if (incomingSync || incomingApplePassCode) {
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

	<!-- 1A. Story Cinema & Full-Screen Theater Behavior (Tablet, Desktop & iPhone/Mobile Configurable) -->
	<section class="rounded-3xl border border-rose-500/35 bg-slate-900/70 p-6 shadow-xl sm:p-8">
		<div class="space-y-4">
			<div>
				<span class="text-xs font-extrabold tracking-wider text-rose-400 uppercase">
					Story Cinema &amp; Closed Captions
				</span>
				<h2 class="mt-1 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
					Full-Screen Story Cinema Launch Behavior
				</h2>
				<p class="mt-1 text-xs leading-relaxed text-slate-300 sm:text-sm">
					Choose whether clicking <strong>Watch Story Cinema</strong> opens straight into
					edge-to-edge Full-Screen Theater (including on iPhone and mobile screens) or opens in
					Split View alongside live Sing-Along Lyrics.
				</p>
			</div>

			<div
				class="grid gap-3 sm:grid-cols-3"
				role="radiogroup"
				aria-label="Story Cinema Launch Mode"
			>
				{#each STORY_CINEMA_LAUNCH_MODES as mode (mode.id)}
					{@const isSelected = player.storyCinemaLaunchMode === mode.id}
					<button
						type="button"
						role="radio"
						aria-checked={isSelected}
						onclick={() => {
							player.setStoryCinemaLaunchMode(/** @type {any} */ (mode.id));
							notifyChange(`Story Cinema launch mode set to: ${mode.label}`);
						}}
						class="flex flex-col justify-between rounded-2xl border p-4 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 {isSelected
							? 'border-rose-400 bg-rose-950/45 text-white shadow-md'
							: 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700 hover:text-white'}"
					>
						<div class="space-y-1.5">
							<div class="flex items-center justify-between gap-2">
								<span class="text-xs font-extrabold sm:text-sm">{mode.shortLabel}</span>
								{#if isSelected}
									<span
										class="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white"
									>
										Active
									</span>
								{/if}
							</div>
							<p class="text-[11px] leading-relaxed text-slate-300 sm:text-xs">
								{mode.description}
							</p>
						</div>
					</button>
				{/each}
			</div>

			<div
				class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4"
			>
				<div class="space-y-0.5">
					<p class="text-xs font-bold text-white sm:text-sm">
						Closed Captions (CC) in Full-Screen Story Cinema
					</p>
					<p class="text-[11px] text-slate-400 sm:text-xs">
						Displays live synchronized lyrics and musical cues along the bottom of Full-Screen
						Story Cinema.
					</p>
				</div>
				<button
					type="button"
					role="switch"
					aria-checked={fullscreenSubtitlesOn}
					onclick={handleToggleFullscreenSubtitles}
					class="rounded-xl border px-4 py-2 text-xs font-bold transition {fullscreenSubtitlesOn
						? 'border-blue-400 bg-blue-600 text-white'
						: 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white'}"
				>
					{fullscreenSubtitlesOn ? 'Closed Captions: On' : 'Closed Captions: Off'}
				</button>
			</div>
		</div>
	</section>

	<!-- 1B. Use Apple App Purchases on Windows & Web (`Apple -> Windows / Web`, Zero Accounts) -->
	<section class="rounded-3xl border border-amber-500/35 bg-slate-900/70 p-6 shadow-xl sm:p-8">
		<div class="space-y-4">
			<div class="flex flex-wrap items-start justify-between gap-3">
				<div class="max-w-3xl space-y-1.5">
					<span class="text-xs font-extrabold tracking-wider text-amber-400 uppercase">
						Apple App Purchases &amp; Studio Pass Bridge
					</span>
					<h2 class="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
						Use Your Apple App Purchases on This Device
					</h2>
					<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
						Bought an album or subscribed to the Studio Pass in <strong>RaggieSoft Engine Room</strong>
						on iPhone, iPad, Mac, or Apple TV? Scan the 5-minute QR code, enter the 6-character
						pairing code shown in the Apple app, or import your Engine Room Pass file to unlock
						320 kbps High Quality, Apple Lossless, and Story Cinema here with zero user accounts.
					</p>
				</div>

				{#if listenerVault.isStudioPassActive || listenerVault.unlockedAlbumKeys.length > 0}
					<div class="flex flex-wrap items-center gap-2">
						<span
							class="rounded-full border border-emerald-400/45 bg-emerald-950/55 px-3.5 py-1.5 text-xs font-extrabold text-emerald-200"
						>
							{#if listenerVault.isStudioPassActive}
								Studio Pass Active{listenerVault.studioPassValidThroughLabel
									? ` • Through ${listenerVault.studioPassValidThroughLabel}`
									: ''}
							{:else}
								{listenerVault.unlockedAlbumKeys.length}
								{listenerVault.unlockedAlbumKeys.length === 1 ? 'Album' : 'Albums'} Unlocked
							{/if}
						</span>
						<button
							type="button"
							onclick={() => {
								listenerVault.clearLinkedApplePurchases();
								notifyChange('Unlinked Apple pass receipts from this device.');
							}}
							class="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-300 hover:border-rose-400/60 hover:text-rose-200"
						>
							Unlink This Device
						</button>
					</div>
				{/if}
			</div>

			<div class="flex flex-wrap items-center gap-2.5 pt-1">
				<label for="settings-apple-pairing-code" class="sr-only">
					Enter 6-Character Pairing Code from Apple Device
				</label>
				<input
					id="settings-apple-pairing-code"
					type="text"
					maxlength="9"
					bind:value={applePairingCodeInput}
					placeholder="6-character pairing code (e.g. K7P-9M2)…"
					class="w-64 rounded-xl border border-slate-700 bg-slate-950/85 px-3.5 py-2.5 font-mono text-xs tracking-wider text-white uppercase placeholder-slate-400 focus:border-amber-400 focus:outline-none sm:text-sm"
				/>
				<button
					type="button"
					disabled={!applePairingCodeInput.trim() || isVerifyingApplePass}
					onclick={() => void handleClaimApplePairingCode()}
					class="rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-md hover:bg-amber-400 disabled:opacity-45 sm:text-sm"
				>
					{isVerifyingApplePass ? 'Verifying…' : 'Link 6-Character Code'}
				</button>

				<label
					class="cursor-pointer rounded-xl border border-amber-400/45 bg-amber-950/30 px-4 py-2.5 text-xs font-bold text-amber-100 transition hover:bg-amber-900/40 hover:text-white sm:text-sm"
				>
					<span>Import Engine Room Pass File…</span>
					<input
						type="file"
						accept=".engineroom-pass,.json,application/json"
						onchange={handleApplePassFileSelected}
						class="sr-only"
					/>
				</label>
			</div>
		</div>
	</section>

	<!-- 1C. Zero-Account Cross-Device Sync (`Apple <-> Windows <-> Web`) -->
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

		<div
			class="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-slate-950/55 p-4"
		>
			<div class="space-y-0.5">
				<p class="text-xs font-extrabold text-white sm:text-sm">
					Downloaded-Only Commute Mode
				</p>
				<p class="text-[11px] text-slate-400 sm:text-xs">
					Restricts Smart Mood Mixes, Listening History, and Radio to songs saved offline on this
					device so commutes and flights use zero mobile data.
				</p>
			</div>
			<button
				type="button"
				role="switch"
				aria-checked={player.offlineOnlyMode}
				onclick={() => {
					player.toggleOfflineOnlyMode();
					notifyChange(
						player.offlineOnlyMode
							? 'Downloaded-Only Commute Mode turned on.'
							: 'Showing full online and offline catalog.'
					);
				}}
				class="rounded-xl border px-4 py-2 text-xs font-bold transition {player.offlineOnlyMode
					? 'border-emerald-400 bg-emerald-600 text-white'
					: 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white'}"
			>
				{player.offlineOnlyMode ? 'Commute Mode: On' : 'Commute Mode: Off'}
			</button>
		</div>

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
				onclick={() => {
					player.clearQueueBookmarks();
					notifyChange('Cleared all saved Marathon, Story Show, and Novel Soundtrack bookmarks.');
				}}
				class="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white sm:text-sm"
			>
				Clear Saved Marathon Bookmarks ({player.sortedQueueBookmarks.length})
			</button>

			<button
				type="button"
				onclick={() => {
					player.clearListeningHistory();
					notifyChange('Cleared private on-device Recently Played and Most Played history.');
				}}
				class="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white sm:text-sm"
			>
				Clear Listening History ({player.recentTrackIds.length})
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
