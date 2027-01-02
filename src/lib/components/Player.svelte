<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/lib/components/Player.svelte
	 * PURPOSE: Persistent HTML5 Audio Engine, OS Lock-Screen `MediaSession` Bridge,
	 *          Slim Mobile Mini-Player, and Desktop 3-Zone Transport Bar
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR 100-LEVEL READERS:
	 *   Mounted once at the root of `src/routes/+layout.svelte`, this component
	 *   owns the persistent HTML5 `<audio>` element so music plays continuously as
	 *   you browse from Home to Browse, Radio, Library, or Album pages.
	 *
	 *   HOW LAYER 2 (MINI-PLAYER) PAIRS WITH LAYER 3 (UNIFIED NOW PLAYING):
	 *     - Cold Launch Cleanliness: On mobile (`< 768px`), if no song has been
	 *       selected yet and there is no saved session to resume, the Mini-Player
	 *       stays completely out of the way so album artwork fills the screen.
	 *     - Mobile Slim Mini-Player (`< 768px`): Once a song is queued, a sleek
	 *       single-row card floats directly above the 5-Tab Bottom Bar showing
	 *       `[Cover Art] + Song Title / Artist + [Play/Pause] + [Next]`. Tapping
	 *       anywhere on the card expands the Unified Full-Screen Now Playing sheet
	 *       (`Cover | Story Cinema | Lyrics | Up Next | Story & Versions`).
	 *     - Desktop & Tablet 3-Zone Bar (`>= 768px`): Classic full-width bottom
	 *       deck with Artwork & Title on the left, `Shuffle • Prev • Play/Pause •
	 *       Next • Repeat` + time counter in the center, and `Now Playing`,
	 *       `128k/320k` quality, `Up Next`, `Share`, and `Volume` on the right.
	 * ============================================================================
	 */
	import { player } from '#lib/player.svelte.js';
	import { listenerVault } from '#lib/listenerVault.svelte.js';
	import { shareManager } from '#lib/share.svelte.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import VocalPauseDots from '#lib/components/VocalPauseDots.svelte';

	// Direct DOM reference to the single persistent HTML5 `<audio>` element
	let audioElement = $state(/** @type {HTMLAudioElement | null} */ (null));
	let isScrubbing = $state(false);
	let scrubTime = $state(0);

	// Register `<audio>` with `player` (`src/lib/player.svelte.js`) and enable AirPlay routing
	$effect(() => {
		if (audioElement) {
			audioElement.setAttribute('x-webkit-airplay', 'allow');
		}
		player.setAudioElement(audioElement);
		return () => player.setAudioElement(null);
	});

	// Synchronize DOM `.play()` / `.pause()` with reactive `player` state
	$effect(() => {
		const url = player.activeStreamUrl;
		const playing = player.isPlaying;
		const trigger = player._playTrigger;
		if (!audioElement || !url) return;

		if (playing || (trigger > 0 && player.isPlaying)) {
			const playPromise = audioElement.play();
			if (playPromise !== undefined) {
				playPromise.catch((err) => {
					console.warn('Playback intercepted by browser autoplay policy:', err);
					player.isPlaying = false;
				});
			}
		} else {
			audioElement.pause();
		}
	});

	// Synchronize volume (including optional crossfade envelope) and mute
	$effect(() => {
		if (!audioElement) return;
		audioElement.volume = player.effectiveElementVolume;
		audioElement.muted = player.isMuted;
	});

	// Synchronize playback speed (`0.8x` .. `1.5x`)
	$effect(() => {
		if (!audioElement) return;
		audioElement.playbackRate = player.playbackRate;
	});

	// Throttle timestamp for `navigator.mediaSession.setPositionState` updates (1 Hz)
	let lastMediaPositionSyncMs = 0;

	/**
	 * Builds absolute `https://` artwork entries for iOS Lock Screen, Dynamic Island,
	 * CarPlay, Android Auto, macOS Now Playing, and Windows Media Overlay.
	 * @param {string} rawArtwork
	 * @returns {Array<{ src: string, sizes: string, type: string }>}
	 */
	function buildMediaSessionArtwork(rawArtwork) {
		if (typeof window === 'undefined') return [];
		const candidate = String(rawArtwork || '/icons/icon-512.png?v=3').trim();
		if (!candidate) return [];
		let absUrl = candidate;
		try {
			absUrl = new URL(candidate, window.location.origin).href;
		} catch {
			return [];
		}
		const lower = absUrl.split('?')[0].toLowerCase();
		const mimeType = lower.endsWith('.png')
			? 'image/png'
			: lower.endsWith('.webp')
				? 'image/webp'
				: 'image/jpeg';
		return [
			{ src: absUrl, sizes: '96x96', type: mimeType },
			{ src: absUrl, sizes: '192x192', type: mimeType },
			{ src: absUrl, sizes: '256x256', type: mimeType },
			{ src: absUrl, sizes: '512x512', type: mimeType }
		];
	}

	/**
	 * Pushes duration, playbackRate, and currentTime to OS Lock Screen / Dynamic Island,
	 * clamped strictly to `0 <= position <= duration`.
	 * @param {boolean} [force=false]
	 */
	function syncMediaSessionPosition(force = false) {
		if (
			typeof navigator === 'undefined' ||
			!('mediaSession' in navigator) ||
			typeof navigator.mediaSession.setPositionState !== 'function' ||
			!audioElement
		) {
			return;
		}
		const now = Date.now();
		if (!force && now - lastMediaPositionSyncMs < 1000) return;
		const dur =
			Number.isFinite(audioElement.duration) && audioElement.duration > 0
				? audioElement.duration
				: Number.isFinite(player.duration) && player.duration > 0
					? player.duration
					: 0;
		if (dur <= 0) return;
		const rawPos = Number.isFinite(audioElement.currentTime)
			? audioElement.currentTime
			: player.currentTime || 0;
		const pos = Math.max(0, Math.min(dur, rawPos));
		const rate =
			Number.isFinite(audioElement.playbackRate) && audioElement.playbackRate > 0
				? audioElement.playbackRate
				: 1;
		try {
			navigator.mediaSession.setPositionState({
				duration: dur,
				playbackRate: rate,
				position: pos
			});
			lastMediaPositionSyncMs = now;
		} catch {
			// Ignore transient NaN states while switching tracks
		}
	}

	/**
	 * Registers W3C `navigator.mediaSession` metadata and hardware transport controls.
	 * Note: Clearing `seekbackward` and `seekforward` to `null` ensures iOS Lock Screen
	 * and CarPlay display Previous/Next Track buttons rather than Podcast +/-10s skip buttons.
	 */
	function syncMediaSessionMetadataAndHandlers() {
		if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
		const hasTrack = Boolean(
			player.activeStreamUrl || player.currentTrack.audioUrl || player.currentTrack.hqAudioUrl
		);
		if (!hasTrack) {
			navigator.mediaSession.playbackState = 'none';
			return;
		}

		const baseArtist = player.currentTrack.artist || 'Engine Room Records';
		const artistLabel = player.currentTrack.featuredArtist
			? `${baseArtist} (feat. ${player.currentTrack.featuredArtist})`
			: baseArtist;

		const baseTitle = musicI18n.trackTitle(player.currentTrack) || 'RaggieSoft Engine Room';
		const rawVer = String(player.currentTrack.version || '').trim();
		const cleanAlbum = String(player.currentTrack.album || '').trim();
		const distinctMediaVer =
			rawVer &&
			!cleanAlbum.toLowerCase().startsWith(rawVer.toLowerCase()) &&
			!baseTitle.toLowerCase().includes(rawVer.toLowerCase())
				? rawVer
				: rawVer;
		const mediaTitle =
			distinctMediaVer && !baseTitle.toLowerCase().includes(distinctMediaVer.toLowerCase())
				? `${baseTitle} (${distinctMediaVer})`
				: baseTitle;

		try {
			navigator.mediaSession.metadata = new MediaMetadata({
				title: mediaTitle,
				artist: artistLabel,
				album: player.currentTrack.album || 'Engine Room Records',
				artwork: buildMediaSessionArtwork(player.currentTrack.artwork)
			});
		} catch {
			// Ignore metadata errors on older embedded WebViews
		}

		navigator.mediaSession.playbackState = player.isPlaying ? 'playing' : 'paused';

		const safeSetHandler = (
			/** @type {MediaSessionAction} */ action,
			/** @type {MediaSessionActionHandler | null} */ fn
		) => {
			try {
				navigator.mediaSession.setActionHandler(action, fn);
			} catch {
				// Ignore unsupported action
			}
		};

		safeSetHandler('play', () => {
			player.play();
			navigator.mediaSession.playbackState = 'playing';
			syncMediaSessionPosition(true);
		});
		safeSetHandler('pause', () => {
			player.pause();
			navigator.mediaSession.playbackState = 'paused';
			syncMediaSessionPosition(true);
		});
		safeSetHandler('previoustrack', () => player.prev());
		safeSetHandler('nexttrack', () => player.next());
		safeSetHandler('seekto', (details) => {
			if (details.seekTime !== undefined && details.seekTime !== null) {
				if (details.fastSeek && audioElement && typeof audioElement.fastSeek === 'function') {
					audioElement.fastSeek(details.seekTime);
					player.currentTime = details.seekTime;
				} else {
					player.seek(details.seekTime);
				}
				syncMediaSessionPosition(true);
			}
		});
		safeSetHandler('seekbackward', null);
		safeSetHandler('seekforward', null);
	}

	$effect(() => {
		void player.activeStreamUrl;
		void player.currentTrack.id;
		void player.currentTrack.title;
		void player.currentTrack.artist;
		void player.currentTrack.featuredArtist;
		void player.currentTrack.album;
		void player.currentTrack.artwork;
		void player.isPlaying;
		void player.playbackRate;

		syncMediaSessionMetadataAndHandlers();
		syncMediaSessionPosition(true);
	});

	/**
	 * Global keyboard playback shortcuts (`Space` = Play/Pause, `ArrowLeft`/`ArrowRight` = +/-5s, `M` = Mute).
	 * Skips handling when focus is inside a text input or when Now Playing handles its own keys.
	 * @param {KeyboardEvent} event
	 */
	function handleKeydown(event) {
		if (player.isStageOpen) return;
		const target = /** @type {HTMLElement} */ (event.target);
		if (
			target &&
			(['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
		) {
			return;
		}
		if (event.metaKey || event.ctrlKey || event.altKey) return;

		if (event.code === 'Space' && target?.tagName !== 'BUTTON' && target?.tagName !== 'A') {
			event.preventDefault();
			if (player.currentTrack.audioUrl) player.togglePlay();
			else if (player.hasSavedSession) player.resumeLastSession(true);
		} else if (event.code === 'ArrowLeft' && player.currentTrack.audioUrl) {
			event.preventDefault();
			player.seek(Math.max(0, player.currentTime - 5));
		} else if (event.code === 'ArrowRight' && player.currentTrack.audioUrl) {
			event.preventDefault();
			player.seek(Math.min(player.duration, player.currentTime + 5));
		} else if ((event.key === 'm' || event.key === 'M') && player.currentTrack.audioUrl) {
			player.toggleMute();
		}
	}

	/** @param {Event} e */
	function onScrubInput(e) {
		const target = /** @type {HTMLInputElement} */ (e.target);
		isScrubbing = true;
		scrubTime = parseFloat(target.value);
	}

	/** @param {Event} e */
	function onScrubChange(e) {
		const target = /** @type {HTMLInputElement} */ (e.target);
		const targetTime = parseFloat(target.value);
		isScrubbing = false;
		player.seek(targetTime);
	}

	let hasActiveTrack = $derived(Boolean(player.currentTrack?.id));
	let hasTrackStoryCinema = $derived(
		(Array.isArray(player.currentTrack?.stageMedia) && player.currentTrack.stageMedia.length > 0) ||
			Boolean(player.currentTrack?.domeProjectionScene)
	);
	let effectiveProgressPercent = $derived(
		isScrubbing
			? player.duration > 0
				? Math.min(100, (scrubTime / player.duration) * 100)
				: 0
			: player.progressPercent
	);
</script>

<svelte:window onkeydown={handleKeydown} />

<!-- Persistent HTML5 `<audio>` Engine (`preload="none"` in static SSR HTML per `validate-seo.js`) -->
<audio
	bind:this={audioElement}
	src={player.activeStreamUrl || undefined}
	crossorigin={player.useCorsAnonymous ? 'anonymous' : undefined}
	loop={player.repeatMode === 'one'}
	preload={player.activeStreamUrl ? 'auto' : 'none'}
	onplay={() => {
		if (!player.isPlaying) player.isPlaying = true;
		syncMediaSessionMetadataAndHandlers();
		syncMediaSessionPosition(true);
	}}
	onplaying={() => {
		player.isLoading = false;
		if (!player.isPlaying) player.isPlaying = true;
		syncMediaSessionMetadataAndHandlers();
		syncMediaSessionPosition(true);
	}}
	onpause={() => {
		if (
			audioElement &&
			!audioElement.ended &&
			player.isPlaying &&
			player._pendingQualitySeekTime === null
		) {
			player.isPlaying = false;
			player.saveSession();
			player.broadcastCompanionState();
		}
		if (
			typeof navigator !== 'undefined' &&
			'mediaSession' in navigator &&
			audioElement &&
			!audioElement.ended
		) {
			navigator.mediaSession.playbackState = 'paused';
		}
		syncMediaSessionPosition(true);
	}}
	ondurationchange={() => {
		if (audioElement && Number.isFinite(audioElement.duration) && audioElement.duration > 0) {
			player.duration = audioElement.duration;
			syncMediaSessionPosition(true);
		}
	}}
	onratechange={() => syncMediaSessionPosition(true)}
	onseeked={() => syncMediaSessionPosition(true)}
	ontimeupdate={() => {
		if (!isScrubbing && audioElement && !audioElement.ended) {
			const rawT = audioElement.currentTime;
			if (
				rawT === 0 &&
				player.currentTime > 5 &&
				player.duration > 5 &&
				player.currentTime >= player.duration - 2
			) {
				return;
			}
			player.handleTimeTick(rawT);
			syncMediaSessionPosition(false);
		}
	}}
	onloadedmetadata={() => {
		if (audioElement) {
			player.duration = audioElement.duration;
			player.isLoading = false;
			syncMediaSessionMetadataAndHandlers();
			syncMediaSessionPosition(true);
			if (player._pendingQualitySeekTime !== null) {
				const targetSeek = Math.min(
					Math.max(0, player._pendingQualitySeekTime),
					audioElement.duration || player._pendingQualitySeekTime
				);
				player._pendingQualitySeekTime = null;
				audioElement.currentTime = targetSeek;
				player.currentTime = targetSeek;
				if (player._pendingQualityAutoPlay) {
					player._pendingQualityAutoPlay = false;
					const p = audioElement.play();
					if (p !== undefined) p.catch(() => {});
				}
			}
		}
	}}
	onwaiting={() => player.handleAudioWaiting()}
	oncanplay={() => (player.isLoading = false)}
	onended={() => player.onTrackEnded()}
	onerror={() => {
		if (player.handleStreamErrorFallback()) {
			return;
		}
		if (player.useCorsAnonymous && !player.corsSafeMode && player.activeStreamUrl) {
			player.corsSafeMode = true;
			return;
		}
		player.error = 'Unable to stream audio track.';
		player.isLoading = false;
	}}
></audio>

<!-- Polite Screen-Reader Track Change Announcer -->
<div class="sr-only" aria-live="polite" aria-atomic="true">
	{#if player.currentTrack.title}
		{musicI18n.t(
			`Now playing ${musicI18n.trackTitle(player.currentTrack)} by ${player.currentTrack.artist}.`
		)}
	{/if}
</div>

<!-- Gentle ISRC Continuity Toast -->
{#if player.isrcNotice}
	<aside
		class="fixed bottom-32 left-1/2 z-50 flex max-w-[90vw] -translate-x-1/2 items-center gap-3 rounded-full border border-emerald-500/40 bg-slate-900/95 px-4 py-2 text-xs text-emerald-300 shadow-2xl backdrop-blur-md md:bottom-24"
		role="status"
		aria-live="polite"
	>
		<span class="truncate font-medium">
			<strong class="text-white">{player.isrcNotice.title}</strong>: {player.isrcNotice.message}
		</span>
		<button
			type="button"
			onclick={() => player.dismissIsrcNotice()}
			class="rounded-full p-1 text-slate-400 hover:text-white"
			aria-label="Dismiss notice"
		>
			&times;
		</button>
	</aside>
{/if}

<!-- ======================================================================= -->
<!-- 1. MOBILE SLIM DOCKED MINI-PLAYER (`< 768px`, `md:hidden`)              -->
<!--    Hidden on cold launch until a track is active or a session resumes!  -->
<!-- ======================================================================= -->
{#if hasActiveTrack || player.hasSavedSession}
	<aside
		aria-label="Mini Audio Player"
		style="bottom: calc(3.85rem + env(safe-area-inset-bottom, 0px));"
		class="fixed right-2.5 left-2.5 z-40 overflow-hidden rounded-2xl border border-slate-700/85 bg-slate-900/96 text-white shadow-2xl backdrop-blur-xl md:hidden"
	>
		{#if hasActiveTrack}
			<!-- Thin top progress edge (0px wide at 0:00 so no stray dot appears) -->
			<div class="h-0.75 w-full bg-slate-800" aria-hidden="true">
				{#if effectiveProgressPercent > 0.2}
					<div
						class="h-full bg-blue-500 transition-[width] duration-150"
						style="width: {effectiveProgressPercent}%;"
					></div>
				{/if}
			</div>

			<div class="flex h-14 items-center justify-between gap-2 px-2.5">
				<!-- Tapping Artwork or Song Info opens Unified Full-Screen Now Playing -->
				<button
					type="button"
					onclick={() => player.openNowPlaying('auto')}
					class="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl py-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
					aria-label="Open Now Playing for {musicI18n.trackTitle(player.currentTrack)}"
				>
					{#if player.currentTrack.artwork}
						<img
							src={player.currentTrack.artwork}
							alt="Cover artwork for {player.currentTrack.title}"
							width="40"
							height="40"
							decoding="async"
							class="h-10 w-10 shrink-0 rounded-xl border border-slate-700/80 object-cover shadow-sm"
						/>
					{:else}
						<div
							class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-xs text-slate-400"
						>
							&#9835;
						</div>
					{/if}

					<div class="min-w-0 flex-1">
						<div class="flex items-center gap-1.5">
							<span class="truncate text-xs font-extrabold text-white">
								{musicI18n.trackTitle(player.currentTrack)}
							</span>
							{#if hasTrackStoryCinema}
								<span
									class="shrink-0 rounded bg-rose-600/25 px-1.5 py-0.5 text-[9px] font-bold text-rose-200"
								>
									Cinema
								</span>
							{/if}
						</div>

						{#if player.activeCue?.text}
							<p class="truncate text-[11px] font-medium text-blue-300">
								&#9834; {player.activeCue.text.replace(/\s+/g, ' ').trim()}
							</p>
						{:else}
							<p class="truncate text-[11px] text-slate-400">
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
						{/if}
					</div>
				</button>

				<!-- Clean 2-Button Thumb Transport (`Play/Pause` + `Next`) — Full Controls Live Inside Now Playing! -->
				<div class="flex shrink-0 items-center gap-1">
					<button
						type="button"
						onclick={() => player.togglePlay()}
						disabled={!player.currentTrack.audioUrl}
						aria-label={player.isPlaying ? 'Pause' : 'Play'}
						class="inline-flex h-11 w-11 items-center justify-center rounded-full bg-blue-600 text-white shadow-sm transition hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:opacity-40"
					>
						{#if player.isLoading}
							<svg class="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
								<circle
									class="opacity-25"
									cx="12"
									cy="12"
									r="10"
									stroke="currentColor"
									stroke-width="4"
								></circle>
								<path
									class="opacity-75"
									fill="currentColor"
									d="M4 12a8 8 0 018-8v8H4z"
								></path>
							</svg>
						{:else if player.isPlaying}
							<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
								<path d="M6 5h4v14H6zm8 0h4v14h-4z" />
							</svg>
						{:else}
							<svg
								class="h-4 w-4 translate-x-0.5 fill-current"
								viewBox="0 0 24 24"
								aria-hidden="true"
							>
								<path d="M8 5v14l11-7z" />
							</svg>
						{/if}
					</button>

					<button
						type="button"
						onclick={() => player.next()}
						disabled={!player.hasNext && !player.isShuffle && player.repeatMode === 'none'}
						aria-label="Next song"
						class="inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-200 transition hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:opacity-35"
					>
						<svg class="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
							<path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
						</svg>
					</button>
				</div>
			</div>
		{:else}
			<!-- Slim 1-Row Saved Session Resume Pill -->
			<div class="flex h-13 items-center justify-between gap-2.5 px-3">
				<div class="min-w-0">
					<p class="truncate text-xs font-extrabold text-white">Continue Listening</p>
					<p class="truncate text-[11px] text-slate-400">Pick up right where you left off</p>
				</div>
				<button
					type="button"
					onclick={() => player.resumeLastSession(true)}
					class="shrink-0 rounded-full bg-blue-600 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-blue-500"
				>
					Resume
				</button>
			</div>
		{/if}
	</aside>
{/if}

<!-- ======================================================================= -->
<!-- 2. DESKTOP & TABLET 3-ZONE BOTTOM PLAYER BAR (`>= 768px`, `hidden md:block`) -->
<!-- ======================================================================= -->
<nav
	aria-label="Audio Player Controls"
	class="er-bottom-player-bar fixed inset-x-0 bottom-0 z-40 hidden border-t border-slate-800/90 bg-slate-900/95 text-white shadow-2xl backdrop-blur-xl md:block"
>
	<!-- Full-Width Interactive Progress Scrub Edge -->
	<div class="group relative h-1.5 w-full cursor-pointer bg-slate-800 transition-all hover:h-2">
		{#if effectiveProgressPercent > 0.15}
			<div
				class="absolute top-0 left-0 h-full bg-blue-500 transition-[width] duration-100"
				style="width: {effectiveProgressPercent}%;"
			></div>
		{/if}
		<input
			type="range"
			min="0"
			max={player.duration || 100}
			step="0.1"
			value={isScrubbing ? scrubTime : player.currentTime}
			oninput={onScrubInput}
			onchange={onScrubChange}
			disabled={!player.currentTrack.audioUrl}
			aria-label="Track progress slider"
			aria-valuemin="0"
			aria-valuemax={player.duration || 100}
			aria-valuenow={Math.round(player.currentTime)}
			aria-valuetext="{player.formattedCurrentTime} of {player.formattedDuration}"
			class="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
		/>
	</div>

	<div class="flex items-center justify-between gap-4 px-4 py-2.5 lg:px-6">
		<!-- ZONE 1 (LEFT): Cover Art + Song Title + Visiting Artist Pill + Favorite -->
		<div class="flex min-w-0 flex-1 items-center gap-3">
			<button
				type="button"
				onclick={() => {
					if (hasActiveTrack) player.openNowPlaying('auto');
				}}
				disabled={!hasActiveTrack}
				class="group relative shrink-0 overflow-hidden rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-default"
				aria-label="Open full-screen Now Playing"
			>
				{#if player.currentTrack.artwork}
					<img
						src={player.currentTrack.artwork}
						alt="Cover artwork for {player.currentTrack.title}"
						width="48"
						height="48"
						decoding="async"
						class="h-12 w-12 rounded-xl border border-slate-700/80 object-cover shadow-md transition-opacity group-hover:opacity-85"
					/>
				{:else}
					<div
						class="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-400"
					>
						&#9835;
					</div>
				{/if}
			</button>

			<div class="min-w-0 flex-1">
				<div class="flex items-center gap-1.5">
					<button
						type="button"
						onclick={() => {
							if (hasActiveTrack) player.openNowPlaying('auto');
						}}
						disabled={!hasActiveTrack}
						class="truncate text-left text-sm font-extrabold text-white transition hover:text-blue-300 disabled:cursor-default disabled:hover:text-white"
					>
						{musicI18n.trackTitle(player.currentTrack) || 'RaggieSoft Engine Room'}
					</button>

					{#if player.currentTrack.featuredArtist}
						<span
							class="shrink-0 rounded-full border border-indigo-500/45 bg-indigo-950/70 px-2 py-0.5 text-[10px] font-bold text-indigo-200"
						>
							feat. {player.currentTrack.featuredArtist}
						</span>
					{/if}

					{#if player.currentTrack.version && !String(player.currentTrack.album || '')
							.trim()
							.toLowerCase()
							.startsWith(String(player.currentTrack.version).trim().toLowerCase())}
						<span
							class="shrink-0 rounded-full border border-cyan-500/40 bg-cyan-950/70 px-2 py-0.5 text-[10px] font-semibold text-cyan-200"
						>
							{musicI18n.trackVersion(player.currentTrack.version, player.currentTrack)}
						</span>
					{/if}
				</div>

				<div class="mt-0.5 flex items-center gap-2 truncate text-xs text-slate-400">
					<span class="truncate">
						{player.currentTrack.artist || 'Pick any song, album, playlist, or radio station'}
						{#if player.currentTrack.album}
							<span> &bull; {player.currentTrack.album}</span>
						{/if}
					</span>

					{#if !hasActiveTrack && player.hasSavedSession}
						<button
							type="button"
							onclick={() => player.resumeLastSession(true)}
							class="shrink-0 rounded-full bg-blue-600 px-2.5 py-0.5 text-[11px] font-bold text-white transition hover:bg-blue-500"
						>
							Resume
						</button>
					{/if}
				</div>

				{#if player.lyricPlaybackState.isVocalPause}
					<button
						type="button"
						onclick={() => player.openNowPlaying('lyrics')}
						class="mt-0.5 inline-flex items-center gap-1.5 text-left text-[11px] font-medium text-blue-300 hover:underline"
					>
						<span>&#9834;</span>
						<VocalPauseDots
							dotFills={player.lyricPlaybackState.dotFills}
							activeDotIndex={player.lyricPlaybackState.activeDotIndex}
							isActive={true}
							isPlaying={player.isPlaying}
							imminent={player.lyricPlaybackState.isImminentVocalEntry}
							size="sm"
							accent="blue"
						/>
					</button>
				{:else if player.activeCue?.text}
					<button
						type="button"
						onclick={() => player.openNowPlaying('lyrics')}
						class="mt-0.5 block max-w-full truncate text-left text-[11px] font-medium text-blue-300 hover:underline"
					>
						&#9834; {player.activeCue.text.replace(/\s+/g, ' ').trim()}
					</button>
				{/if}
			</div>

			{#if hasActiveTrack}
				<button
					type="button"
					onclick={() => listenerVault.toggleFavoriteTrack(player.currentTrack.id)}
					aria-pressed={listenerVault.isTrackFavorite(player.currentTrack.id)}
					aria-label={listenerVault.isTrackFavorite(player.currentTrack.id)
						? 'Remove from Favorites'
						: 'Add to Favorites'}
					class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition {listenerVault.isTrackFavorite(
						player.currentTrack.id
					)
						? 'text-rose-400 hover:bg-slate-800'
						: 'text-slate-400 hover:bg-slate-800 hover:text-white'}"
				>
					{listenerVault.isTrackFavorite(player.currentTrack.id) ? '♥' : '♡'}
				</button>
			{/if}
		</div>

		<!-- ZONE 2 (CENTER): Transport Controls (`Shuffle • Prev • Play/Pause • Next • Repeat`) + Time -->
		<div class="flex shrink-0 flex-col items-center justify-center">
			<div class="flex items-center gap-2">
				<button
					type="button"
					onclick={() => player.toggleShuffle()}
					aria-pressed={player.isShuffle}
					aria-label={player.isShuffle ? 'Turn Shuffle off' : 'Turn Shuffle on'}
					title={player.isShuffle ? 'Shuffle On' : 'Shuffle Off'}
					class="inline-flex h-9 w-9 items-center justify-center rounded-full transition {player.isShuffle
						? 'bg-blue-600 text-white shadow-sm'
						: 'text-slate-400 hover:bg-slate-800 hover:text-white'}"
				>
					<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"
						/>
					</svg>
				</button>

				<button
					type="button"
					onclick={() => player.prev()}
					disabled={!player.currentTrack.audioUrl}
					aria-label="Previous song"
					class="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-35"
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
					class="inline-flex h-11 w-11 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/30 transition hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:opacity-40"
				>
					{#if player.isLoading}
						<svg class="h-5 w-5 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
							<circle
								class="opacity-25"
								cx="12"
								cy="12"
								r="10"
								stroke="currentColor"
								stroke-width="4"
							></circle>
							<path
								class="opacity-75"
								fill="currentColor"
								d="M4 12a8 8 0 018-8v8H4z"
							></path>
						</svg>
					{:else if player.isPlaying}
						<svg class="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
							<path d="M6 5h4v14H6zm8 0h4v14h-4z" />
						</svg>
					{:else}
						<svg
							class="h-5 w-5 translate-x-0.5 fill-current"
							viewBox="0 0 24 24"
							aria-hidden="true"
						>
							<path d="M8 5v14l11-7z" />
						</svg>
					{/if}
				</button>

				<button
					type="button"
					onclick={() => player.next()}
					disabled={!player.hasNext && !player.isShuffle && player.repeatMode === 'none'}
					aria-label="Next song"
					class="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-35"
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
					title={player.repeatMode === 'none'
						? 'Repeat Off'
						: player.repeatMode === 'all'
							? 'Repeat Queue'
							: 'Repeat 1 Song'}
					class="inline-flex h-9 min-w-9 items-center justify-center gap-0.5 rounded-full px-2 text-xs font-bold transition {player.repeatMode !==
					'none'
						? 'bg-blue-600 text-white shadow-sm'
						: 'text-slate-400 hover:bg-slate-800 hover:text-white'}"
				>
					<svg class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M17 2l4 4-4 4M3 11V9a4 4 0 014-4h14M7 22l-4-4 4-4m14 1v2a4 4 0 01-4 4H3"
						/>
					</svg>
					{#if player.repeatMode === 'one'}
						<span class="font-mono text-[10px] font-extrabold">1</span>
					{/if}
				</button>
			</div>

			<div class="mt-0.5 font-mono text-[11px] text-slate-400">
				<span>{player.formattedCurrentTime}</span>
				<span> / </span>
				<span>{player.formattedDuration}</span>
			</div>
		</div>

		<!-- ZONE 3 (RIGHT): Unified Now Playing (`Cinema / Lyrics`), `128k/320k`, `Up Next`, & `Volume` -->
		<div class="flex min-w-0 flex-1 items-center justify-end gap-2">
			{#if hasActiveTrack}
				<button
					type="button"
					onclick={() => player.cycleStreamingQuality()}
					class="hidden rounded-lg border px-2 py-1 font-mono text-[10px] font-bold transition lg:inline-flex {player.isPlayingHighQuality
						? 'border-emerald-500/45 bg-emerald-950/75 text-emerald-200 hover:border-emerald-400 hover:text-white'
						: 'border-slate-700 bg-slate-800/85 text-slate-300 hover:border-blue-400 hover:text-white'}"
					title="Audio Streaming Quality: {player.activeStreamingQualityMeta.label}"
				>
					{player.isPlayingLossless ? 'Lossless' : player.isPlayingHighQuality ? '320k' : '128k'}
				</button>
			{/if}

			{#if hasTrackStoryCinema}
				<button
					type="button"
					onclick={() => player.openNowPlaying('cinema')}
					disabled={!hasActiveTrack}
					class="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-rose-500 disabled:opacity-40"
				>
					<span>Story Cinema</span>
				</button>
			{/if}

			<button
				type="button"
				onclick={() => player.openNowPlaying(player.cues.length > 0 ? 'lyrics' : 'auto')}
				disabled={!hasActiveTrack}
				class="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/85 px-3 py-1.5 text-xs font-bold text-slate-100 transition hover:border-blue-400 hover:bg-slate-800 hover:text-white disabled:opacity-40"
			>
				<span>{player.cues.length > 0 ? 'Lyrics' : 'Now Playing'}</span>
			</button>

			<button
				type="button"
				onclick={() => player.openNowPlaying('queue')}
				disabled={!hasActiveTrack && player.queue.length === 0}
				aria-label="Up Next queue"
				title="Up Next Queue ({player.queue.length})"
				class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/70 text-slate-300 transition hover:border-blue-400 hover:text-white disabled:opacity-40"
			>
				<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M4 6h16M4 12h16M4 18h10"
					/>
				</svg>
			</button>

			<div class="hidden items-center gap-1.5 lg:flex">
				<button
					type="button"
					onclick={() => player.toggleMute()}
					aria-label={player.isMuted ? 'Unmute' : 'Mute'}
					class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:text-white"
				>
					{#if player.isMuted || player.volume === 0}
						<svg class="h-4 w-4 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15zM17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"
							/>
						</svg>
					{:else}
						<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
							/>
						</svg>
					{/if}
				</button>

				<input
					type="range"
					min="0"
					max="1"
					step="0.05"
					value={player.isMuted ? 0 : player.volume}
					oninput={(e) =>
						player.setVolume(parseFloat(/** @type {HTMLInputElement} */ (e.target).value))}
					aria-label="Volume level slider"
					class="h-1.5 w-20 cursor-pointer appearance-none rounded-lg bg-slate-700 accent-blue-500"
				/>
			</div>
		</div>
	</div>
</nav>
