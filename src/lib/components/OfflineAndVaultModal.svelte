<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * src/lib/components/OfflineAndVaultModal.svelte — Saved Offline Music,
	 * Personal Favorites, Portable Listener Backup & Indie Album Add-Ons
	 * ============================================================================
	 * Plain-English Overview (100-Level Svelte 5 & Zero-Account Portability Guide):
	 *   This single, easy-to-navigate dialog brings together four everyday
	 *   collection tools shared 1:1:1 across the PWA, macOS, and Windows:
	 *     1. Saved Offline: View every album and playlist saved to your device
	 *        for airplane or commute listening, check storage space, or remove items.
	 *     2. Favorites: Quickly jump to songs and albums you've marked with a heart.
	 *     3. Backup & Restore: Export or import `raggiesoft-listening-backup.json`
	 *        to move playlists, favorites, sound settings, and your listening spot
	 *        between devices with zero sign-up or cloud tracking.
	 *     4. Album Add-Ons: Browse installed High-Quality & Independent releases
	 *        (or import an `album-addon.json` package created with Audio Studio).
	 * ============================================================================
	 */

	import { resolve } from '$app/paths';
	import { player } from '#lib/player.svelte.js';
	import { offlineAudioManager, formatBytesFriendly } from '#lib/offlineAudio.svelte.js';
	import { listenerVault } from '#lib/listenerVault.svelte.js';
	import { generateQrCodeSvgData } from '#lib/qrSvg.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import { allAlbums, formatAlbumQueue } from '#lib/data/musicData.js';

	let activeTab = $state(/** @type {'offline' | 'favorites' | 'backup' | 'addons'} */ ('offline'));
	let statusNotice = $state(/** @type {string | null} */ (null));
	let statusIsError = $state(false);
	let syncLinkInput = $state('');
	let applePassCodeModalInput = $state('');
	let isLinkingApplePassModal = $state(false);
	let expandedOfflineTracksByKey = $state(/** @type {Record<string, Array<any> | null>} */ ({}));
	let loadingOfflineKey = $state(/** @type {string | null} */ (null));

	let isOpen = $derived(player.isOfflineModalOpen || player.isVaultModalOpen);
	let liveSyncUrl = $derived(
		isOpen && activeTab === 'backup' ? listenerVault.buildPortableSyncLink(player) : ''
	);
	let liveSyncQr = $derived(liveSyncUrl ? generateQrCodeSvgData(liveSyncUrl) : null);

	// Group saved offline collections by Artist / Creator (`subtitle`) for an expandable
	// `Artist -> Album/Playlist -> Song` storage breakdown matching iOS Storage Settings!
	let groupedOfflineByArtist = $derived.by(() => {
		/** @type {Map<string, { artist: string, totalBytes: number, totalSongs: number, items: Array<any> }>} */
		const groups = new Map();
		for (const item of offlineAudioManager.items) {
			const groupName = item.subtitle || 'Engine Room Records';
			const existing = groups.get(groupName) || {
				artist: groupName,
				totalBytes: 0,
				totalSongs: 0,
				items: []
			};
			existing.totalBytes += Number(item.totalBytes) || 0;
			existing.totalSongs += Number(item.trackCount) || 0;
			existing.items.push(item);
			groups.set(groupName, existing);
		}
		return Array.from(groups.values()).sort((a, b) => b.totalBytes - a.totalBytes);
	});

	/**
	 * Expands or collapses the individual cached songs inside a saved offline album/playlist.
	 * @param {any} item
	 */
	async function toggleInspectOfflineCollection(item) {
		if (!item?.key) return;
		if (expandedOfflineTracksByKey[item.key]) {
			const copy = { ...expandedOfflineTracksByKey };
			delete copy[item.key];
			expandedOfflineTracksByKey = copy;
			return;
		}
		loadingOfflineKey = item.key;
		const list = await offlineAudioManager.inspectCachedTracksForCollection(item);
		loadingOfflineKey = null;
		expandedOfflineTracksByKey = {
			...expandedOfflineTracksByKey,
			[item.key]: list
		};
	}

	/**
	 * Deletes a single cached song from an expanded offline album/playlist.
	 * @param {any} item
	 * @param {any} songRec
	 */
	async function handleDeleteSingleOfflineSong(item, songRec) {
		await offlineAudioManager.removeSingleCachedSong(item.key, songRec.url, songRec.bytes);
		if (offlineAudioManager.isSaved(item.key)) {
			const refreshed = await offlineAudioManager.inspectCachedTracksForCollection(
				/** @type {any} */ (offlineAudioManager.items.find((it) => it.key === item.key))
			);
			expandedOfflineTracksByKey = {
				...expandedOfflineTracksByKey,
				[item.key]: refreshed
			};
		} else {
			const copy = { ...expandedOfflineTracksByKey };
			delete copy[item.key];
			expandedOfflineTracksByKey = copy;
		}
	}

	/**
	 * Removes every saved offline collection belonging to a grouped Artist.
	 * @param {Array<any>} items
	 */
	async function handleRemoveArtistOfflineGroup(items) {
		for (const it of items) {
			await offlineAudioManager.removeSavedCollection(it.key);
		}
	}

	async function copySyncLinkToClipboard() {
		const url = liveSyncUrl || listenerVault.buildPortableSyncLink(player);
		try {
			await navigator.clipboard.writeText(url);
			statusIsError = false;
			statusNotice = 'Copied Cross-Device Sync Link to clipboard.';
		} catch {
			statusIsError = true;
			statusNotice = 'Could not copy automatically—select and copy the Sync Link below.';
		}
	}

	function applyPastedSyncLink() {
		const res = listenerVault.importPortableSyncLinkOrCode(syncLinkInput, player);
		statusIsError = !res.ok;
		statusNotice = res.message;
		if (res.ok) {
			syncLinkInput = '';
		}
	}

	// Sync initial tab whenever the user opens either "Saved Offline Music" or "Backup / Add-Ons"
	$effect(() => {
		if (player.isOfflineModalOpen) {
			activeTab = 'offline';
			offlineAudioManager.refreshStorageEstimate();
		} else if (player.isVaultModalOpen) {
			activeTab = player.vaultModalInitialTab || 'backup';
		}
	});

	// Resolve Favorite Albums & Favorite Songs against the full catalog + Indie Add-Ons
	let favoriteAlbumsResolved = $derived.by(() => {
		const keys = new Set(listenerVault.favoriteAlbumKeys);
		if (keys.size === 0) return [];
		return allAlbums.filter((a) =>
			keys.has(`${(a.artistSlug || '').toLowerCase()}/${(a.slug || '').toLowerCase()}`)
		);
	});

	let favoriteTracksResolved = $derived.by(() => {
		const ids = new Set(listenerVault.favoriteTrackIds);
		if (ids.size === 0) return [];
		/** @type {Array<any>} */
		const found = [];
		for (const album of allAlbums) {
			const formatted = formatAlbumQueue(album);
			for (const t of formatted) {
				if (ids.has(t.id)) {
					found.push(t);
				}
			}
		}
		return found;
	});

	function closeModal() {
		player.isOfflineModalOpen = false;
		player.isVaultModalOpen = false;
		statusNotice = null;
	}

	/**
	 * Reads a selected `raggiesoft-listening-backup.json` file from `<input type="file">`.
	 * @param {Event} event
	 */
	async function handleBackupFileChosen(event) {
		const input = /** @type {HTMLInputElement} */ (event.currentTarget);
		const file = input.files?.[0];
		if (!file) return;
		const text = await file.text();
		const res = listenerVault.restoreFromBackupJson(text, player, allAlbums);
		statusIsError = !res.ok;
		statusNotice = res.message;
		input.value = '';
	}

	/**
	 * Claims a 5-minute 6-character pairing code from an Apple device inside the modal.
	 */
	async function handleModalClaimAppleCode() {
		if (!applePassCodeModalInput.trim() || isLinkingApplePassModal) return;
		isLinkingApplePassModal = true;
		const res = await listenerVault.claimApplePairingCode(applePassCodeModalInput, allAlbums);
		isLinkingApplePassModal = false;
		statusIsError = !res.ok;
		statusNotice = res.message;
		if (res.ok) {
			applePassCodeModalInput = '';
		}
	}

	/**
	 * Verifies an imported `.engineroom-pass` / `.json` Apple pass file inside the modal.
	 * @param {Event} event
	 */
	async function handleModalApplePassFileChosen(event) {
		const input = /** @type {HTMLInputElement} */ (event.currentTarget);
		const file = input.files?.[0];
		if (!file) return;
		isLinkingApplePassModal = true;
		const text = await file.text();
		const res = await listenerVault.importAppleEngineRoomPassJson(text, allAlbums);
		isLinkingApplePassModal = false;
		statusIsError = !res.ok;
		statusNotice = res.message;
		input.value = '';
	}

	/**
	 * Reads an independent `album-addon.json` manifest chosen by the user.
	 * @param {Event} event
	 */
	async function handleAddOnFileChosen(event) {
		const input = /** @type {HTMLInputElement} */ (event.currentTarget);
		const file = input.files?.[0];
		if (!file) return;
		const text = await file.text();
		const res = listenerVault.importIndieAlbumManifest(text);
		statusIsError = !res.ok;
		statusNotice = res.message;
		input.value = '';
	}

	/**
	 * Verifies a purchased Harper Album Vault `.zip` (`-alac.zip` or `-standard-archive.zip`)
	 * locally in the browser to unlock 320 kbps MP3, Apple Lossless, and Story Cinema™!
	 * @param {Event} event
	 */
	async function handleHarperVaultZipChosen(event) {
		const input = /** @type {HTMLInputElement} */ (event.currentTarget);
		const file = input.files?.[0];
		if (!file) return;
		const res = await listenerVault.unlockAlbumFromHarperZipFile(file, allAlbums);
		statusIsError = !res.ok;
		statusNotice = res.message;
		input.value = '';
	}

	/**
	 * Plays an Independent Album Add-On directly inside the global audio player.
	 * @param {any} indieAlbum
	 */
	function playIndieAlbum(indieAlbum) {
		const playable = (indieAlbum.tracks || [])
			.filter((/** @type {any} */ t) => Boolean(t.audioUrl))
			.map((/** @type {any} */ t) => ({
				...t,
				publisherBadge: indieAlbum.publisherBadge || `Independent Release • ${indieAlbum.artist}`
			}));
		if (playable.length === 0) {
			statusIsError = true;
			statusNotice = 'This Album Add-On includes liner metadata only (no playable audio URLs).';
			return;
		}
		player.loadQueue(playable, 0, true);
		closeModal();
	}
</script>

{#if isOpen}
	<div
		class="fixed inset-0 z-[1120] flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md sm:p-6"
		role="dialog"
		aria-modal="true"
		aria-labelledby="vault-modal-heading"
	>
		<div
			class="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900 text-slate-100 shadow-2xl"
		>
			<!-- Header -->
			<div
				class="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/75 px-5 py-3.5"
			>
				<h2 id="vault-modal-heading" class="text-base font-extrabold text-white sm:text-lg">
					My Music Collection, Offline Library &amp; Backup
				</h2>
				<button
					type="button"
					onclick={closeModal}
					class="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700 hover:text-white"
				>
					Done
				</button>
			</div>

			<!-- Tab Strip -->
			<div
				class="flex shrink-0 flex-wrap gap-1.5 border-b border-slate-800 bg-slate-900/90 px-5 py-2.5"
				role="tablist"
				aria-label="Collection Sections"
			>
				<button
					type="button"
					role="tab"
					aria-selected={activeTab === 'offline'}
					onclick={() => (activeTab = 'offline')}
					class="rounded-lg px-3 py-1.5 text-xs font-bold transition {activeTab === 'offline'
						? 'bg-blue-600 text-white'
						: 'bg-slate-800 text-slate-300 hover:text-white'}"
				>
					Saved Offline ({offlineAudioManager.items.length})
				</button>
				<button
					type="button"
					role="tab"
					aria-selected={activeTab === 'favorites'}
					onclick={() => (activeTab = 'favorites')}
					class="rounded-lg px-3 py-1.5 text-xs font-bold transition {activeTab === 'favorites'
						? 'bg-blue-600 text-white'
						: 'bg-slate-800 text-slate-300 hover:text-white'}"
				>
					Favorites ({listenerVault.favoriteTrackIds.length +
						listenerVault.favoriteAlbumKeys.length})
				</button>
				<button
					type="button"
					role="tab"
					aria-selected={activeTab === 'backup'}
					onclick={() => (activeTab = 'backup')}
					class="rounded-lg px-3 py-1.5 text-xs font-bold transition {activeTab === 'backup'
						? 'bg-blue-600 text-white'
						: 'bg-slate-800 text-slate-300 hover:text-white'}"
				>
					Backup &amp; Restore
				</button>
				<button
					type="button"
					role="tab"
					aria-selected={activeTab === 'addons'}
					onclick={() => (activeTab = 'addons')}
					class="rounded-lg px-3 py-1.5 text-xs font-bold transition {activeTab === 'addons'
						? 'bg-blue-600 text-white'
						: 'bg-slate-800 text-slate-300 hover:text-white'}"
				>
					Album Add-Ons ({listenerVault.indieAlbums.length +
						new Set([...listenerVault.hqAlbumKeys, ...listenerVault.unlockedAlbumKeys]).size})
				</button>
			</div>

			<!-- Body -->
			<div class="flex-1 space-y-4 overflow-y-auto p-5">
				{#if statusNotice}
					<div
						class="rounded-xl border px-4 py-2.5 text-xs font-semibold {statusIsError
							? 'border-rose-500/50 bg-rose-950/40 text-rose-200'
							: 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'}"
					>
						{musicI18n.t(statusNotice)}
					</div>
				{/if}

				{#if activeTab === 'offline'}
					<div
						class="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-300"
					>
						<div class="flex flex-wrap items-center justify-between gap-2">
							<span>
								<strong>{musicI18n.t('Saved Music Space:')}</strong>
								{formatBytesFriendly(offlineAudioManager.savedMusicBytes)}
								{#if offlineAudioManager.estimatedQuotaBytes > 0}
									<span class="text-slate-400">
										{musicI18n.t(
											`(Device browser storage available: ${formatBytesFriendly(offlineAudioManager.estimatedQuotaBytes)})`
										)}
									</span>
								{/if}
							</span>
							{#if offlineAudioManager.items.length > 0}
								<button
									type="button"
									onclick={() => offlineAudioManager.clearAllOfflineMusic()}
									class="rounded-md border border-rose-500/40 bg-rose-950/30 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-900/40"
								>
									Remove All Saved Music
								</button>
							{/if}
						</div>

						{#if offlineAudioManager.activeKey}
							<div class="mt-3 space-y-1.5">
								<div class="flex justify-between font-semibold text-blue-300">
									<span>{offlineAudioManager.progressLabel}</span>
									<span>{offlineAudioManager.progressPercent}%</span>
								</div>
								<div class="h-2 overflow-hidden rounded-full bg-slate-800">
									<div
										class="h-full bg-blue-500 transition-all"
										style="width: {offlineAudioManager.progressPercent}%"
									></div>
								</div>
							</div>
						{/if}
					</div>

					{#if offlineAudioManager.items.length === 0}
						<p class="py-10 text-center text-sm text-slate-400">
							{musicI18n.t(
								'No albums or playlists are saved offline yet. Open any Album or Playlist and tap Save Offline for uninterrupted airplane and commute listening!'
							)}
						</p>
					{:else}
						<div class="space-y-4">
							{#each groupedOfflineByArtist as group (group.artist)}
								<div class="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950/45 p-3.5">
									<div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
										<div>
											<h3 class="text-sm font-extrabold text-white">{group.artist}</h3>
											<p class="text-xs text-slate-400">
												{group.items.length}
												{group.items.length === 1 ? 'release' : 'releases'} &bull;
												{group.totalSongs}
												{group.totalSongs === 1 ? 'song' : 'songs'} &bull;
												{formatBytesFriendly(group.totalBytes)}
											</p>
										</div>
										<button
											type="button"
											onclick={() => void handleRemoveArtistOfflineGroup(group.items)}
											aria-label="Remove all saved offline downloads for {group.artist}"
											class="rounded-lg border border-rose-500/35 bg-rose-950/25 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-900/40"
										>
											Remove Artist
										</button>
									</div>

									<div class="space-y-2">
										{#each group.items as item (item.key)}
											{@const expandedSongs = expandedOfflineTracksByKey[item.key] || null}
											<div class="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
												<div class="flex flex-wrap items-center justify-between gap-3">
													<div class="flex min-w-0 flex-1 items-center gap-3">
														<img
															src={item.artwork || '/icons/icon-192.png?v=3'}
															alt="{item.title} Cover"
															width="44"
															height="44"
															class="h-11 w-11 shrink-0 rounded-lg object-cover"
														/>
														<div class="min-w-0">
															<a
																href={resolve(/** @type {any} */ (item.routePath || '/discography'))}
																onclick={closeModal}
																class="block truncate text-sm font-bold text-white hover:text-blue-300"
															>
																{item.title}
															</a>
															<p class="truncate text-xs text-slate-400">
																{musicI18n.t(`${item.trackCount} songs`)} &bull;
																{formatBytesFriendly(item.totalBytes)} &bull;
																{musicI18n.t(
																	item.qualityTier === 'lossless'
																		? 'Apple Lossless'
																		: item.qualityTier === 'high'
																			? '320 kbps'
																			: '128 kbps'
																)}
															</p>
														</div>
													</div>
													<div class="flex shrink-0 items-center gap-1.5">
														<button
															type="button"
															aria-expanded={Boolean(expandedSongs)}
															onclick={() => void toggleInspectOfflineCollection(item)}
															class="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-blue-400 hover:text-white"
														>
															{loadingOfflineKey === item.key
																? 'Loading…'
																: expandedSongs
																	? 'Hide Songs'
																	: 'Songs'}
														</button>
														<button
															type="button"
															onclick={() => offlineAudioManager.removeSavedCollection(item.key)}
															aria-label="Remove offline download for {item.title}"
															class="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-rose-400 hover:text-rose-200"
														>
															Remove
														</button>
													</div>
												</div>

												{#if expandedSongs}
													<div class="mt-2.5 space-y-1 border-t border-slate-800 pt-2">
														{#each expandedSongs as songRec (songRec.url)}
															<div class="flex items-center justify-between gap-2 rounded-lg bg-slate-950/60 px-2.5 py-1.5">
																<div class="min-w-0 flex-1">
																	<p class="truncate text-xs font-semibold text-slate-100">
																		{songRec.trackNumber > 0 ? `${songRec.trackNumber}. ` : ''}{songRec.title}
																	</p>
																	<p class="truncate text-[11px] text-slate-400">
																		{songRec.qualityBadge} &bull; {formatBytesFriendly(songRec.bytes)}
																		{#if songRec.duration}
																			&bull; {songRec.duration}
																		{/if}
																	</p>
																</div>
																<div class="flex shrink-0 items-center gap-1.5">
																	{#if songRec.playerTrack}
																		<button
																			type="button"
																			onclick={() => player.loadQueue([songRec.playerTrack], 0, true)}
																			class="rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-500"
																		>
																			Play
																		</button>
																	{/if}
																	<button
																		type="button"
																		onclick={() => void handleDeleteSingleOfflineSong(item, songRec)}
																		aria-label="Delete offline song {songRec.title}"
																		class="rounded-md border border-slate-700 px-2 py-1 text-[11px] font-semibold text-rose-300 hover:border-rose-400 hover:bg-rose-950/40"
																	>
																		Delete
																	</button>
																</div>
															</div>
														{/each}
													</div>
												{/if}
											</div>
										{/each}
									</div>
								</div>
							{/each}
						</div>
					{/if}
				{:else if activeTab === 'favorites'}
					{#if favoriteAlbumsResolved.length === 0 && favoriteTracksResolved.length === 0}
						<p class="py-10 text-center text-sm text-slate-400">
							{musicI18n.t(
								'Tap Favorite on any album or song to build your personal quick-access shelf.'
							)}
						</p>
					{:else}
						{#if favoriteAlbumsResolved.length > 0}
							<div class="space-y-2">
								<h3 class="text-xs font-bold tracking-wider text-blue-300 uppercase">
									Favorite Albums
								</h3>
								{#each favoriteAlbumsResolved as favAlbum (favAlbum.slug)}
									<div
										class="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/50 p-3"
									>
										<a
											href={resolve('/[artist]/[album]', {
												artist: favAlbum.artistSlug,
												album: favAlbum.slug
											})}
											onclick={closeModal}
											class="min-w-0 flex-1 truncate text-sm font-bold text-white hover:text-blue-300"
										>
											{favAlbum.title}
											<span class="font-normal text-slate-400"> — {favAlbum.artist}</span>
										</a>
										<button
											type="button"
											onclick={() => {
												const q = formatAlbumQueue(favAlbum);
												if (q.length > 0) player.loadQueue(q, 0, true);
											}}
											class="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-500"
										>
											Play
										</button>
									</div>
								{/each}
							</div>
						{/if}

						{#if favoriteTracksResolved.length > 0}
							<div class="space-y-2">
								<div class="flex items-center justify-between">
									<h3 class="text-xs font-bold tracking-wider text-blue-300 uppercase">
										Favorite Songs ({favoriteTracksResolved.length})
									</h3>
									<button
										type="button"
										onclick={() => player.loadQueue(favoriteTracksResolved, 0, true)}
										class="rounded-lg bg-blue-600 px-3 py-1 text-xs font-bold text-white hover:bg-blue-500"
									>
										Play All Favorites
									</button>
								</div>
								{#each favoriteTracksResolved as track, idx (track.id)}
									<div
										class="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/50 p-2.5"
									>
										<div class="min-w-0">
											<p class="truncate text-sm font-bold text-white">
												{musicI18n.trackTitle(track)}
											</p>
											<p class="truncate text-xs text-slate-400">
												{track.artist} • {track.album}
											</p>
										</div>
										<div class="flex shrink-0 gap-1.5">
											<button
												type="button"
												onclick={() => player.loadQueue(favoriteTracksResolved, idx, true)}
												class="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-600"
											>
												Play
											</button>
											<button
												type="button"
												onclick={() => listenerVault.toggleFavoriteTrack(track.id)}
												class="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-slate-800"
												aria-label="Remove {track.title} from Favorites"
											>
												♥
											</button>
										</div>
									</div>
								{/each}
							</div>
						{/if}
					{/if}
				{:else if activeTab === 'backup'}
					<div class="space-y-4">
						<!-- Zero-Account Cross-Device Sync QR & Sync Link (`Apple <-> Windows <-> Web`) -->
						<div class="rounded-xl border border-blue-500/35 bg-slate-950/70 p-5">
							<div class="flex flex-col gap-5 sm:flex-row sm:items-center">
								{#if liveSyncQr}
									<div class="mx-auto shrink-0 rounded-2xl bg-white p-2.5 shadow-lg sm:mx-0">
										<svg
											viewBox="0 0 {liveSyncQr.size} {liveSyncQr.size}"
											width="132"
											height="132"
											role="img"
											aria-label="Scannable Cross-Device Sync QR Code"
											shape-rendering="crispEdges"
										>
											<rect width={liveSyncQr.size} height={liveSyncQr.size} fill="#ffffff" />
											<path d={liveSyncQr.pathD} fill="#000000" />
										</svg>
									</div>
								{/if}

								<div class="min-w-0 flex-1 space-y-2.5">
									<h3 class="text-sm font-bold text-white">
										Instant Cross-Device Sync (iPhone, iPad, Mac, Apple TV, Windows &amp; Web)
									</h3>
									<p class="text-xs leading-relaxed text-slate-300">
										Scan this QR code with your iPhone or iPad camera—or copy your Sync Link—to bring
										your Favorite songs, Playlists, and Resume spot to another device with zero
										accounts or cloud sign-ups.
									</p>
									<div class="flex flex-wrap gap-2">
										<button
											type="button"
											onclick={() => void copySyncLinkToClipboard()}
											class="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-500"
										>
											Copy Cross-Device Sync Link
										</button>
									</div>
								</div>
							</div>

							<div class="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3.5">
								<label for="vault-sync-link-input" class="sr-only">
									Paste Cross-Device Sync Link or Code
								</label>
								<input
									id="vault-sync-link-input"
									type="text"
									bind:value={syncLinkInput}
									placeholder="Paste a Sync Link or Code from another device…"
									class="min-w-52 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-400 focus:border-blue-400 focus:outline-none"
								/>
								<button
									type="button"
									disabled={!syncLinkInput.trim()}
									onclick={applyPastedSyncLink}
									class="rounded-xl border border-blue-400/50 bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-45"
								>
									Sync Now
								</button>
							</div>
						</div>

						<!-- Full Backup File Export / Import -->
						<div class="space-y-4 rounded-xl border border-slate-800 bg-slate-950/60 p-5">
							<h3 class="text-sm font-bold text-white">
								Full Offline Backup File (Web, Mac &amp; Windows)
							</h3>
							<p class="text-xs leading-relaxed text-slate-300">
								Save a personal backup file anytime to archive your playlists, favorite songs, color
								theme, sound preset, preferred streaming service, and listening position on your own
								drive.
							</p>

							<div class="flex flex-wrap gap-3 pt-1">
								<button
									type="button"
									onclick={() => {
										listenerVault.downloadBackupFile(player);
										statusIsError = false;
										statusNotice = 'Downloaded your RaggieSoft Engine Room backup file.';
									}}
									class="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-500"
								>
									Download Backup File
								</button>

								<label
									class="cursor-pointer rounded-xl border border-slate-600 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-100 transition hover:border-blue-400 hover:bg-slate-700"
								>
									<span>Restore From Backup File…</span>
									<input
										type="file"
										accept=".json,application/json"
										onchange={handleBackupFileChosen}
										class="sr-only"
									/>
								</label>
							</div>
						</div>
					</div>
				{:else if activeTab === 'addons'}
					<div class="space-y-4">
						<!-- Zero-Account Apple App Purchase & Studio Pass Bridge -->
						<div class="space-y-3 rounded-xl border border-amber-500/35 bg-slate-950/70 p-4">
							<div class="flex flex-wrap items-start justify-between gap-2">
								<div class="max-w-lg space-y-1">
									<h3 class="text-sm font-bold text-white">
										Use Apple App Purchases on This Device
									</h3>
									<p class="text-xs leading-relaxed text-slate-300">
										Enter the 5-minute 6-character pairing code from <strong>RaggieSoft Engine Room</strong>
										on iPhone, iPad, Mac, or Apple TV—or import your Engine Room Pass file—to unlock
										320 kbps High Quality, Apple Lossless, and Story Cinema with zero accounts.
									</p>
								</div>
								{#if listenerVault.isStudioPassActive}
									<span
										class="rounded-full border border-emerald-400/45 bg-emerald-950/50 px-3 py-1 text-[11px] font-extrabold text-emerald-200"
									>
										Studio Pass Active{listenerVault.studioPassValidThroughLabel
											? ` (${listenerVault.studioPassValidThroughLabel})`
											: ''}
									</span>
								{/if}
							</div>

							<div class="flex flex-wrap items-center gap-2">
								<label for="modal-apple-pairing-code" class="sr-only">
									6-Character Pairing Code
								</label>
								<input
									id="modal-apple-pairing-code"
									type="text"
									maxlength="9"
									bind:value={applePassCodeModalInput}
									placeholder="Code (e.g. K7P-9M2)…"
									class="w-44 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs tracking-wider text-white uppercase placeholder-slate-400 focus:border-amber-400 focus:outline-none"
								/>
								<button
									type="button"
									disabled={!applePassCodeModalInput.trim() || isLinkingApplePassModal}
									onclick={() => void handleModalClaimAppleCode()}
									class="rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-45"
								>
									{isLinkingApplePassModal ? 'Verifying…' : 'Link Code'}
								</button>
								<label
									class="cursor-pointer rounded-xl border border-amber-400/45 bg-amber-950/30 px-3.5 py-2 text-xs font-bold text-amber-100 hover:bg-amber-900/40"
								>
									<span>Import Engine Room Pass…</span>
									<input
										type="file"
										accept=".engineroom-pass,.json,application/json"
										onchange={handleModalApplePassFileChosen}
										class="sr-only"
									/>
								</label>
							</div>
						</div>

						<div class="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
							<div class="flex flex-wrap items-center justify-between gap-3">
								<div class="max-w-lg">
									<h3 class="text-sm font-bold text-white">
										High-Quality &amp; Independent Album Add-Ons
									</h3>
									<p class="mt-1 text-xs text-slate-300">
										{musicI18n.t(
											'Albums installed in your local Music folder or packaged with RaggieSoft Audio Studio appear automatically here with their publisher badge, liner notes, and synchronized lyrics.'
										)}
									</p>
								</div>
								<div class="flex flex-wrap items-center gap-2">
									<label
										class="cursor-pointer rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
									>
										<span>Unlock Purchased Vault (.zip)…</span>
										<input
											type="file"
											accept=".zip,application/zip"
											onchange={handleHarperVaultZipChosen}
											class="sr-only"
										/>
									</label>
									<label
										class="cursor-pointer rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-500"
									>
										<span>Import Album Add-On…</span>
										<input
											type="file"
											accept=".json,application/json"
											onchange={handleAddOnFileChosen}
											class="sr-only"
										/>
									</label>
								</div>
							</div>
						</div>

						{#if listenerVault.hqAlbumKeys.length > 0 || listenerVault.unlockedAlbumKeys.length > 0}
							{@const allUnlockedKeys = Array.from(
								new Set([...listenerVault.hqAlbumKeys, ...listenerVault.unlockedAlbumKeys])
							)}
							<div class="space-y-2">
								<h4 class="text-xs font-bold tracking-wider text-amber-300 uppercase">
									Unlocked Studio Audio &amp; Story Cinema Albums ({allUnlockedKeys.length})
								</h4>
								<div class="flex flex-wrap gap-2">
									{#each allUnlockedKeys as hqKey (hqKey)}
										<a
											href={resolve(/** @type {any} */ (`/${hqKey}`))}
											onclick={closeModal}
											class="rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
										>
											★ {hqKey}
										</a>
									{/each}
								</div>
							</div>
						{/if}

						{#if listenerVault.indieAlbums.length === 0}
							<p class="py-6 text-center text-xs text-slate-400">
								No independent Album Add-Ons imported yet.
							</p>
						{:else}
							<div class="space-y-2.5">
								{#each listenerVault.indieAlbums as indie (indie.id)}
									<div
										class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/50 p-3.5"
									>
										<div class="min-w-0">
											<div class="flex flex-wrap items-center gap-2">
												<span class="text-sm font-bold text-white">{indie.title}</span>
												<span
													class="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200"
												>
													{indie.publisherBadge}
												</span>
											</div>
											<p class="mt-0.5 text-xs text-slate-400">
												{indie.artist} • {musicI18n.t(`${(indie.tracks || []).length} songs`)}
											</p>
										</div>
										<div class="flex items-center gap-2">
											<button
												type="button"
												onclick={() => playIndieAlbum(indie)}
												class="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-500"
											>
												Play Album
											</button>
											{#if indie.source !== 'desktop'}
												<button
													type="button"
													onclick={() => listenerVault.removeImportedIndieAlbum(indie.id)}
													class="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:text-rose-300"
												>
													Remove
												</button>
											{/if}
										</div>
									</div>
								{/each}
							</div>
						{/if}
					</div>
				{/if}
			</div>
		</div>
	</div>
{/if}
