<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * src/lib/components/Player.svelte — Persistent Bottom Audio Bar & Karaoke Drawer
	 * ============================================================================
	 * Plain-English Overview (100-Level JavaScript, Svelte 5 & Web Audio Guide):
	 *   This component is the visual and browser-API bridge for `src/lib/player.svelte.js`.
	 *   Mounted once inside `+layout.svelte`, it stays alive across every route
	 *   transition on `music.raggiesoft.com` and connects FIVE major web concepts:
	 *
	 *   1. Svelte 5 `$effect(() => { ... })` Side Effects:
	 *      Unlike `$derived()` (which computes a pure value), `$effect()` runs code
	 *      that talks to the *outside world* (the DOM or browser APIs) whenever any
	 *      reactive `$state` read inside it changes—such as scrolling the active
	 *      lyric line into the center of `lyricsContainer`, adjusting `audioElement.volume`,
	 *      or pushing album art to the operating system's lock screen!
	 *   2. HTML5 `<audio>` Lifecycle Events:
	 *      - `ontimeupdate`: Fires ~4x/sec while audio plays -> updates `player.currentTime`
	 *      - `onloadedmetadata`: Fires when MP3 headers arrive -> sets `player.duration`
	 *      - `onwaiting` / `oncanplay`: Toggles the spinning loading indicator while buffering
	 *      - `onended`: Fires when a song finishes -> triggers `player.onTrackEnded()`
	 *   3. W3C `navigator.mediaSession` API:
	 *      Sends track title, band name, album name, and artwork to macOS Now Playing,
	 *      Windows Media Overlay, iOS Lock Screen / Dynamic Island, CarPlay, and Android,
	 *      and wires hardware Play/Pause/Next/Previous/Scrub media keys back to `player`!
	 *   4. Interactive WebVTT Karaoke Highlighting & Click-to-Seek:
	 *      Loops through `player.cues` (`{#each}`), computes `{@const isActive = ...}`
	 *      for the current timestamp, highlights the active line, auto-scrolls it smoothly,
	 *      and lets listeners click ANY lyric line to jump straight to that verse!
	 *   5. Accessibility (`WCAG 2.1 AA`):
	 *      Includes an invisible `aria-live="polite"` announcer for screen readers,
	 *      keyboard shortcuts (`Space`, `ArrowLeft`, `ArrowRight`, `M`, `Escape`), and
	 *      safe scrubber dragging (`isScrubbing` prevents `ontimeupdate` from fighting
	 *      the user's finger/mouse while dragging the slider).
	 *
	 * Features:
	 * - Seamless gapless queue playback for multi-disc rock operas.
	 * - Full browser Media Session API synchronization (lockscreen, keyboard media keys).
	 * - Keyboard accessibility (Space to play/pause, Arrows to seek & adjust volume, M to mute).
	 * - ARIA live region announcements for assistive technologies on track change.
	 * - High-resolution album artwork presentation with expandable canonical lore & lyrics drawer.
	 * ============================================================================
	 */
	import { resolve } from '$app/paths';
	import { player } from '#lib/player.svelte.js';
	import { listenerVault } from '#lib/listenerVault.svelte.js';
	import { shareManager } from '#lib/share.svelte.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import { getGlobalBannerCopy } from '#lib/i18nGlobalBanners.js';
	import { buildSongFamilyComparisonQueue, getRelatedSongs } from '#lib/data/musicData.js';
	import StoreButton from '#lib/components/StoreButton.svelte';
	import VocalPauseDots from '#lib/components/VocalPauseDots.svelte';

	let bannerCopy = getGlobalBannerCopy();

	// `bind:this={audioElement}` binds the invisible `<audio>` HTML tag below directly to this `$state` variable.
	// `isScrubbing` + `scrubTime` hold temporary slider position while the user drags the progress bar
	// so `ontimeupdate` doesn't snap the thumb backward mid-drag!
	let audioElement = $state(/** @type {HTMLAudioElement | null} */ (null));
	let isScrubbing = $state(false);
	let scrubTime = $state(0);

	// Reactively compute related recordings and alternate versions (demos, live takes, mixes) for the active track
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

	/**
	 * Plays a selected alternate version directly inside the persistent player,
	 * loading the full song family comparison queue so the listener can step between versions.
	 * @param {import('#lib/data/musicData.js').RelatedSongEntry} relEntry
	 */
	function playDrawerRelatedVersion(relEntry) {
		if (!relEntry?.track?.isPlayable) return;
		const { queue, startIndex } = buildSongFamilyComparisonQueue(relEntry.track, relEntry.album);
		if (queue.length > 0) {
			player.loadQueue(queue, startIndex, true);
		} else {
			player.loadQueue([relEntry.playerTrack], 0, true);
		}
	}

	/**
	 * Loads all playable versions of the current song in chronological sequence.
	 */
	function compareCurrentSongVersions() {
		if (currentComparisonData.queue.length > 0) {
			player.loadQueue(currentComparisonData.queue, 0, true);
		}
	}

	// Synchronized lyrics scroll container (`bind:this={lyricsContainer}`) and previous timeline ID
	let lyricsContainer = $state(/** @type {HTMLElement | null} */ (null));
	let lastActiveTimelineId = '';

	// EFFECT 1: Auto-scroll synchronized karaoke lyrics (including `. .. ...` vocal-pause breaks)
	// to keep the active entry centered vertically inside `lyricsContainer`.
	$effect(() => {
		if (!player.isExpanded || player.drawerTab !== 'lyrics-lore') {
			lastActiveTimelineId = '';
			return;
		}

		const activeItem = player.lyricPlaybackState.activeItem;
		if (!activeItem || !lyricsContainer) return;

		if (activeItem.id !== lastActiveTimelineId) {
			lastActiveTimelineId = activeItem.id;
			const container = lyricsContainer;
			const reducedMotion =
				typeof window !== 'undefined' &&
				Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
			const scrollIntoCenter = () => {
				const activeEl = container.querySelector(`#drawer-timeline-${activeItem.id}`);
				if (activeEl instanceof HTMLElement) {
					const containerRect = container.getBoundingClientRect();
					const elRect = activeEl.getBoundingClientRect();
					const elTopInScroll = elRect.top - containerRect.top + container.scrollTop;
					const elHeight = Math.max(20, elRect.height || activeEl.clientHeight);
					const targetScrollTop = elTopInScroll - container.clientHeight / 2 + elHeight / 2;

					container.scrollTo({
						top: Math.max(0, targetScrollTop),
						behavior: reducedMotion ? 'auto' : 'smooth'
					});
				}
			};
			if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
				window.requestAnimationFrame(scrollIntoCenter);
			} else {
				scrollIntoCenter();
			}
		}
	});

	// EFFECT 2: Register the mounted HTML5 `<audio>` element with `player` in `player.svelte.js`.
	// Returning a cleanup arrow function `() => player.setAudioElement(null)` tells Svelte to clean up
	// the reference automatically if `Player.svelte` is ever unmounted.
	$effect(() => {
		if (audioElement) {
			audioElement.setAttribute('x-webkit-airplay', 'allow');
		}
		player.setAudioElement(audioElement);
		return () => player.setAudioElement(null);
	});

	// EFFECT 3: Synchronize `<audio>` DOM `.play()` / `.pause()` calls whenever `activeStreamUrl`, `isPlaying`, or `_playTrigger` changes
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

	// EFFECT 4: Synchronize `<audio>` volume (`0.0` to `1.0`, modulated by optional playlist crossfade) and boolean `.muted`
	$effect(() => {
		if (!audioElement) return;
		audioElement.volume = player.effectiveElementVolume;
		audioElement.muted = player.isMuted;
	});

	// EFFECT 5: Synchronize `<audio>` playback speed (`0.8x`, `1.0x`, `1.25x`, `1.5x`)
	$effect(() => {
		if (!audioElement) return;
		audioElement.playbackRate = player.playbackRate;
	});

	// Throttle timestamp for `navigator.mediaSession.setPositionState` updates (1 Hz during playback)
	let lastMediaPositionSyncMs = 0;

	/**
	 * Resolves a track cover image path into a full `https://` URL and MIME type
	 * required by iOS `MPNowPlayingInfoCenter` / Lock Screen / Dynamic Island / CarPlay.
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
	 * Pushes the active `<audio>` duration, playbackRate, and currentTime to the OS Lock Screen
	 * & Dynamic Island timeline scrubber, clamped strictly to `0 <= position <= duration` so
	 * Safari never throws a `TypeError` on sub-millisecond EOF overshoot.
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
			// Ignore transient duration NaN states while switching tracks
		}
	}

	/**
	 * Registers W3C `navigator.mediaSession` metadata, `playbackState`, and music transport
	 * action handlers (`play`, `pause`, `previoustrack`, `nexttrack`, `seekto`).
	 *
	 * Plain-English iOS Lock-Screen Detail:
	 *   On iOS WebKit (`MPNowPlayingInfoCenter`), registering `seekbackward` / `seekforward`
	 *   tells iOS the page is a Podcast and replaces the Lock Screen Previous Song (`|<<`) and
	 *   Next Song (`>>|`) buttons with `-10s` / `+10s` skip buttons! Explicitly clearing
	 *   `seekbackward` and `seekforward` to `null` gives listeners true Apple Music-style
	 *   Previous Track, Play/Pause, Next Track, and interactive Lock Screen timeline scrubbing!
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

		try {
			navigator.mediaSession.metadata = new MediaMetadata({
				title: musicI18n.trackTitle(player.currentTrack) || 'The Listening Room',
				artist: artistLabel,
				album: player.currentTrack.album || 'Engine Room Records',
				artwork: buildMediaSessionArtwork(player.currentTrack.artwork)
			});
		} catch {
			// Ignore metadata construction errors on older embedded WebViews
		}

		navigator.mediaSession.playbackState = player.isPlaying ? 'playing' : 'paused';

		const safeSetHandler = (
			/** @type {MediaSessionAction} */ action,
			/** @type {MediaSessionActionHandler | null} */ fn
		) => {
			try {
				navigator.mediaSession.setActionHandler(action, fn);
			} catch {
				// Unsupported action on older browser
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
		// Clear podcast skip handlers so iOS Lock Screen & CarPlay show Previous/Next Track buttons
		safeSetHandler('seekbackward', null);
		safeSetHandler('seekforward', null);
	}

	// EFFECT 6: W3C `navigator.mediaSession` integration for OS lock screens, Dynamic Island,
	// Bluetooth headphones, CarPlay / Android Auto, and desktop hardware media keys.
	$effect(() => {
		// Read reactive track, stream, playback, and rate dependencies so Svelte re-syncs immediately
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
	 * Global keyboard shortcut handler (`Space` = play/pause, `ArrowLeft`/`ArrowRight` = +/- 5s,
	 * `M` = mute, `Escape` = close expanded drawer).
	 * Crucial guard: ignores keystrokes when focus is inside `<input>`, `<textarea>`, or `<select>`
	 * so typing a space or "m" inside the Search bar doesn't accidentally pause or mute the music!
	 * @param {KeyboardEvent} event
	 */
	function handleKeydown(event) {
		const target = /** @type {HTMLElement} */ (event.target);
		if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
			return;
		}

		if (event.code === 'Space') {
			event.preventDefault();
			player.togglePlay();
		} else if (event.code === 'ArrowLeft') {
			event.preventDefault();
			const newTime = Math.max(0, player.currentTime - 5);
			player.seek(newTime);
		} else if (event.code === 'ArrowRight') {
			event.preventDefault();
			const newTime = Math.min(player.duration, player.currentTime + 5);
			player.seek(newTime);
		} else if (event.key === 'm' || event.key === 'M') {
			player.toggleMute();
		} else if (event.code === 'Escape' && player.isExpanded) {
			player.isExpanded = false;
		}
	}

	/**
	 * Fires continuously (`oninput`) while the user drags the range slider thumb.
	 * Sets `isScrubbing = true` so `ontimeupdate` on `<audio>` pauses overwriting the slider
	 * while updating `scrubTime` for live visual feedback.
	 * @param {Event} e
	 */
	function onScrubInput(e) {
		const target = /** @type {HTMLInputElement} */ (e.target);
		isScrubbing = true;
		scrubTime = parseFloat(target.value);
	}

	/**
	 * Fires once (`onchange`) when the user releases the range slider thumb (or presses an arrow key on the slider),
	 * committing the new playback timestamp to `player.seek(targetTime)`.
	 * @param {Event} e
	 */
	function onScrubChange(e) {
		const target = /** @type {HTMLInputElement} */ (e.target);
		const targetTime = parseFloat(target.value);
		isScrubbing = false;
		player.seek(targetTime);
	}
</script>

<!-- Attach global keyboard shortcut listener (`Space`, `ArrowLeft`, `ArrowRight`, `M`, `Escape`) -->
<svelte:window onkeydown={handleKeydown} />

<!--
	Invisible HTML5 Audio Engine:
	- `bind:this={audioElement}` connects this real DOM `<audio>` tag to our JavaScript `audioElement` variable.
	- `preload={player.isPlaying ? 'auto' : 'none'}` ensures static HTML renders with `preload="none"` so
	  visiting a page NEVER wastes mobile bandwidth downloading MP3 bytes until the listener presses Play!
	- `ontimeupdate`, `onloadedmetadata`, `onwaiting`, `oncanplay`, `onended`, and `onerror` push browser
	  media engine events straight back into `player` (`player.svelte.js`).
-->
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
		// Ignore automatic EOF pause right before `onended` advances to the next queued track!
		if (audioElement && !audioElement.ended && player.isPlaying && player._pendingQualitySeekTime === null) {
			player.isPlaying = false;
			player.saveSession();
			player.broadcastCompanionState();
		}
		if (typeof navigator !== 'undefined' && 'mediaSession' in navigator && audioElement && !audioElement.ended) {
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
			// Guard against browser EOF micro-reset (`currentTime -> 0` a few ms before `onended` fires)
			// so Story Cinema never flashes Page 1 of the outgoing chapter right before advancing!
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
		// 1. Automatic graceful fallback from `hq-mp3/` (320k) -> `web-mp3/` (128k) if an HQ stream is missing
		if (player.handleStreamErrorFallback()) {
			return;
		}
		// 2. Automatic fallback for third-party Indie Add-On streams without CORS headers
		if (player.useCorsAnonymous && !player.corsSafeMode && player.activeStreamUrl) {
			player.corsSafeMode = true;
			return;
		}
		player.error = 'Unable to stream audio track.';
		player.isLoading = false;
	}}
></audio>

<!--
	Screen Reader Announcement Live Region (WCAG 2.1 AA):
	`.sr-only` visually hides this `<div>` while keeping it readable by VoiceOver / NVDA / JAWS.
	`aria-live="polite"` waits until the screen reader finishes speaking its current sentence
	before announcing the new song title and artist!
-->
<div class="sr-only" aria-live="polite" aria-atomic="true">
	{#if player.currentTrack.title}
		{musicI18n.t(
			`Now playing ${musicI18n.trackTitle(player.currentTrack)} by ${player.currentTrack.artist}.`
		)}
	{/if}
</div>

<!-- ======================================================================= -->
<!-- EXPANDABLE DRAWER: LORE, TRACKLIST & LYRICS MODAL                       -->
<!-- ======================================================================= -->
{#if player.isExpanded}
	<div
		class="er-safe-drawer-overlay fixed inset-0 z-[1090] flex flex-col justify-end bg-black/80 backdrop-blur-md transition-opacity duration-300"
		role="dialog"
		aria-modal="true"
		aria-label="Now Playing, Lore Notes, and Album Details"
	>
		<!-- Backdrop click to dismiss -->
		<button
			class="absolute inset-0 h-full w-full cursor-default border-0 bg-transparent"
			onclick={() => (player.isExpanded = false)}
			aria-label="Close Now Playing Modal"
		></button>

		<!-- Content Panel -->
		<div
			class="er-safe-drawer-panel relative z-10 mx-auto flex max-h-[88vh] w-full max-w-5xl flex-col overflow-y-auto rounded-t-2xl border-t border-slate-700/80 bg-slate-900 p-6 shadow-2xl"
		>
			<!-- Header / Navigation Tabs / Close button -->
			<div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
				<div class="flex flex-wrap items-center gap-2">
					<button
						onclick={() => (player.drawerTab = 'lyrics-lore')}
						class="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 {player.drawerTab ===
						'lyrics-lore'
							? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
							: 'border border-slate-800 bg-slate-950 text-slate-400 hover:text-white'}"
					>
						<svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"
							/>
						</svg>
						Lyrics & Lore
					</button>

					{#if currentRelatedSongs.length > 0}
						<button
							onclick={() => (player.drawerTab = 'versions')}
							class="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 {player.drawerTab ===
							'versions'
								? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
								: 'border border-purple-500/40 bg-purple-950/40 text-purple-200 hover:border-purple-400 hover:text-white'}"
						>
							<span>🔀</span>
							<span>Other Versions ({currentRelatedSongs.length})</span>
						</button>
					{/if}

					<button
						onclick={() => (player.drawerTab = 'queue')}
						class="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 {player.drawerTab ===
						'queue'
							? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
							: 'border border-slate-800 bg-slate-950 text-slate-400 hover:text-white'}"
					>
						<svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M4 6h16M4 10h16M4 14h16M4 18h16"
							/>
						</svg>
						Queue ({player.queue.length})
					</button>

					<button
						onclick={() => (player.drawerTab = 'credits')}
						class="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 {player.drawerTab ===
						'credits'
							? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
							: 'border border-slate-800 bg-slate-950 text-slate-400 hover:text-white'}"
					>
						<svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
							/>
						</svg>
						Liner Notes & Masters
					</button>
				</div>

				<div class="flex items-center gap-2.5">
					{#if player.currentTrack.disc && player.currentTrack.track}
						<span class="font-mono text-xs text-slate-400">
							Disc {player.currentTrack.disc} • Track {player.currentTrack.track}
						</span>
					{/if}
					<button
						onclick={() => (player.isExpanded = false)}
						class="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
						aria-label="Close details"
					>
						<svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M6 18L18 6M6 6l12 12"
							/>
						</svg>
					</button>
				</div>
			</div>

			<!-- Main Drawer Grid -->
			<div class="grid grid-cols-1 gap-8 py-6 md:grid-cols-12">
				<!-- Left Column: Album Art, Expanded Controls, Speed & Sleep Timer -->
				<div
					class="flex flex-col items-center text-center md:col-span-5 md:items-start md:text-left"
				>
					<div class="flex w-full justify-center">
						<div class="group relative">
							{#if player.currentTrack.artwork}
								<img
									src={player.currentTrack.artwork}
									alt="Cover artwork for {player.currentTrack.album}"
									width="320"
									height="320"
									decoding="async"
									class="h-64 w-64 rounded-2xl border border-slate-800 object-cover shadow-2xl transition-transform md:h-80 md:w-80 {player.isPlaying
										? 'shadow-blue-500/10'
										: ''}"
								/>
							{:else}
								<div
									class="flex h-64 w-64 items-center justify-center rounded-2xl border border-slate-700 bg-slate-800 text-slate-600 md:h-80 md:w-80"
								>
									<span class="text-5xl">♫</span>
								</div>
							{/if}

							<!-- Equalizer visualizer badge overlay -->
							{#if player.isPlaying}
								<div
									class="absolute right-3 bottom-3 flex items-end gap-1 rounded-lg bg-black/70 px-2.5 py-1.5 backdrop-blur-md"
								>
									<span class="h-4 w-1 animate-pulse rounded bg-blue-400"></span>
									<span
										class="h-6 w-1 animate-pulse rounded bg-indigo-400"
										style="animation-delay: 150ms;"
									></span>
									<span
										class="h-3 w-1 animate-pulse rounded bg-blue-300"
										style="animation-delay: 300ms;"
									></span>
									<span
										class="h-5 w-1 animate-pulse rounded bg-purple-400"
										style="animation-delay: 450ms;"
									></span>
								</div>
							{/if}
						</div>
					</div>

					<div class="mt-5 w-full">
						<div class="mb-1.5 flex flex-wrap items-center justify-center gap-2 md:justify-start">
							<span
								class="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800/90 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-slate-300 uppercase"
							>
								<span>🎧</span>
								<span>
									{musicI18n.t(
										player.isPlayingHighQuality
											? '320kbps High-Quality Stream'
											: '128kbps Preview Stream'
									)}
								</span>
							</span>
							{#if player.currentTrack.version}
								<span
									class="inline-flex items-center gap-1 rounded-full border border-cyan-500/40 bg-cyan-950/60 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-cyan-200"
								>
									{musicI18n.trackVersion(player.currentTrack.version, player.currentTrack)}
								</span>
							{/if}
							{#if player.currentTrack.featuredArtist}
								{#if player.currentTrack.featuredArtistSlug}
									<a
										href={resolve('/[artist]', {
											artist: player.currentTrack.featuredArtistSlug
										})}
										onclick={() => (player.isExpanded = false)}
										class="inline-flex items-center gap-1 rounded-full border border-indigo-500/45 bg-indigo-950/65 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-indigo-200 transition-colors hover:border-indigo-400 hover:bg-indigo-600 hover:text-white"
										title="Visiting Artist: {player.currentTrack.featuredArtist}"
									>
										feat. {player.currentTrack.featuredArtist}
									</a>
								{:else}
									<span
										class="inline-flex items-center gap-1 rounded-full border border-indigo-500/45 bg-indigo-950/65 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-indigo-200"
									>
										feat. {player.currentTrack.featuredArtist}
									</span>
								{/if}
							{/if}
							{#if musicI18n.trackSungLanguageNotice(player.currentTrack)}
								<span
									class="inline-flex items-center gap-1 rounded-full border border-indigo-500/40 bg-indigo-950/60 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-200"
								>
									{musicI18n.trackSungLanguageNotice(player.currentTrack)}
								</span>
							{/if}
						</div>
						<h2 class="text-2xl font-bold tracking-tight text-white">
							{musicI18n.trackTitle(player.currentTrack) || musicI18n.t('The Listening Room')}
						</h2>
						<div class="mt-1 flex items-center justify-center gap-2 md:justify-start">
							{#if player.currentTrack.artistLogo}
								<img
									src={player.currentTrack.artistLogo}
									alt="{player.currentTrack.artist} logo"
									width="24"
									height="24"
									decoding="async"
									class="h-6 w-6 shrink-0 rounded-full border border-slate-700/80 bg-slate-950 object-cover shadow-sm"
								/>
							{/if}
							{#if player.currentTrack.artistSlug}
								<a
									href={resolve('/[artist]', { artist: player.currentTrack.artistSlug })}
									onclick={() => (player.isExpanded = false)}
									class="text-lg font-medium text-blue-400 hover:underline"
								>
									{player.currentTrack.artist}
								</a>
							{:else}
								<p class="text-lg font-medium text-blue-400">
									{player.currentTrack.artist || 'Select a track'}
								</p>
							{/if}
						</div>
						{#if player.currentTrack.albumSlug && player.currentTrack.artistSlug}
							<a
								href={resolve('/[artist]/[album]', {
									artist: player.currentTrack.artistSlug,
									album: player.currentTrack.albumSlug
								})}
								onclick={() => (player.isExpanded = false)}
								class="mt-0.5 inline-flex items-center gap-1 text-sm text-slate-400 transition-colors hover:text-blue-300 hover:underline"
							>
								<span>{player.currentTrack.album}</span>
								<svg
									class="h-3 w-3 opacity-70"
									fill="none"
									viewBox="0 0 24 24"
									stroke="currentColor"
								>
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M9 5l7 7-7 7"
									/>
								</svg>
							</a>
						{:else}
							<p class="mt-0.5 text-sm text-slate-400">{player.currentTrack.album}</p>
						{/if}

						{#if player.currentTrack.loreUrl || player.currentTrack.artistLoreUrl}
							<div class="mt-2">
								<a
									href={player.currentTrack.loreUrl || player.currentTrack.artistLoreUrl}
									target="_blank"
									rel="noopener noreferrer"
									class="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-950/50 px-2.5 py-1 text-xs font-semibold text-indigo-200 transition-colors hover:border-indigo-400 hover:bg-indigo-900/60 hover:text-white"
								>
									<span>
										{player.currentTrack.loreUrl
											? 'Album Lore Archive (RaggieSoft.com)'
											: `${player.currentTrack.artist} Lore Archive (RaggieSoft.com)`}
									</span>
									<span>&nearr;</span>
								</a>
							</div>
						{/if}

						{#if player.hasActiveExternalSupportLinks(player.currentTrack)}
							<div
								class="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2.5 text-left"
							>
								<span class="text-[11px] text-slate-400"> External music apps: </span>
								<StoreButton
									type="album"
									size="small"
									compactLabel={true}
									spotifyId={player.currentTrack.spotifyId}
									appleId={player.currentTrack.appleId}
									amazonId={player.currentTrack.amazonId}
									youtubeId={player.currentTrack.youtubeId}
									dspExempt={player.currentTrack.dspExempt}
									storeStandardUrl={player.currentTrack.storeStandardUrl}
									storeAudiophileUrl={player.currentTrack.storeAudiophileUrl}
								/>
							</div>
						{/if}

						<!-- In-Drawer Progress Scrubber -->
						<div class="mt-4">
							<div class="flex justify-between font-mono text-xs text-slate-400">
								<span>{player.formattedCurrentTime}</span>
								<span>{player.formattedDuration}</span>
							</div>
							<div class="relative mt-1.5 h-2 w-full cursor-pointer rounded-full bg-slate-800">
								<div
									class="h-full rounded-full bg-blue-500"
									style="width: {player.progressPercent}%"
								></div>
								<input
									type="range"
									min="0"
									max={player.duration || 100}
									step="0.1"
									value={isScrubbing ? scrubTime : player.currentTime}
									oninput={onScrubInput}
									onchange={onScrubChange}
									disabled={!player.currentTrack.audioUrl}
									aria-label="Seek track"
									class="absolute inset-0 h-full w-full cursor-pointer opacity-0"
								/>
							</div>
						</div>

						<!-- Playback Action Controls Row (Fits 320px+ phones without clipping Repeat!) -->
						<div class="mt-5 flex flex-wrap items-center justify-center gap-2 sm:gap-3 md:justify-start">
							<!-- Shuffle Toggle (Criss-Crossing Arrows + Responsive Label) -->
							<button
								type="button"
								onclick={() => player.toggleShuffle()}
								class="inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 {player.isShuffle
									? 'border-blue-500/60 bg-blue-600 text-white shadow-sm'
									: 'border-slate-700/80 bg-slate-800/80 text-slate-300 hover:border-slate-600 hover:text-white'}"
								title={player.isShuffle
									? 'Shuffle is ON: Playing queue in random order (Click to turn off)'
									: 'Shuffle is OFF: Playing queue in track order (Click to shuffle)'}
								aria-label={player.isShuffle ? 'Shuffle is on' : 'Shuffle is off'}
								aria-pressed={player.isShuffle}
							>
								<svg
									class="h-4 w-4 shrink-0"
									fill="none"
									viewBox="0 0 24 24"
									stroke="currentColor"
								>
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"
									/>
								</svg>
								<span class="hidden sm:inline">{player.isShuffle ? 'Shuffle: On' : 'Shuffle'}</span>
							</button>

							<!-- Previous Track -->
							<button
								type="button"
								onclick={() => player.prev()}
								disabled={!player.currentTrack.audioUrl}
								class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-slate-700/80 bg-slate-800/80 p-2.5 text-slate-200 hover:text-white disabled:opacity-40"
								aria-label="Previous track"
								title="Previous Track"
							>
								<svg class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
									<path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
								</svg>
							</button>

							<!-- Large Play/Pause Toggle -->
							<button
								type="button"
								onclick={() => player.togglePlay()}
								disabled={!player.currentTrack.audioUrl}
								class="flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/40 transition-all hover:bg-blue-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-400 disabled:opacity-40"
								aria-label={player.isPlaying ? 'Pause' : 'Play'}
							>
								{#if player.isPlaying}
									<svg class="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
										<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
									</svg>
								{:else}
									<svg class="h-6 w-6 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
										<path d="M8 5v14l11-7z" />
									</svg>
								{/if}
							</button>

							<!-- Next Track -->
							<button
								type="button"
								onclick={() => player.next()}
								disabled={!player.hasNext && !player.isShuffle}
								class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-slate-700/80 bg-slate-800/80 p-2.5 text-slate-200 hover:text-white disabled:opacity-40"
								aria-label="Next track"
								title="Next Track"
							>
								<svg class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
									<path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
								</svg>
							</button>

							<!-- Repeat Mode Cycle Button (Off -> Repeat Queue -> Repeat 1 Song) -->
							<button
								type="button"
								onclick={() => player.toggleRepeat()}
								class="relative inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 {player.repeatMode !==
								'none'
									? 'border-blue-500/60 bg-blue-600 text-white shadow-sm'
									: 'border-slate-700/80 bg-slate-800/80 text-slate-300 hover:border-slate-600 hover:text-white'}"
								title={player.repeatMode === 'none'
									? 'Repeat is OFF: Play queue once (Click to Repeat Entire Queue)'
									: player.repeatMode === 'all'
										? 'Repeat Queue (All): Looping entire album/playlist (Click to Repeat Single Song)'
										: 'Repeat 1 Song: Looping current track continuously (Click to turn Repeat Off)'}
								aria-label="Toggle repeat mode (currently {player.repeatMode})"
							>
								<svg
									class="h-4 w-4 shrink-0"
									fill="none"
									viewBox="0 0 24 24"
									stroke="currentColor"
								>
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M17 2l4 4-4 4M3 11V9a4 4 0 014-4h14M7 22l-4-4 4-4m14 1v2a4 4 0 01-4 4H3"
									/>
								</svg>
								{#if player.repeatMode === 'one'}
									<span class="font-mono text-[11px] font-extrabold sm:hidden">1</span>
								{/if}
								<span class="hidden sm:inline">
									{player.repeatMode === 'none'
										? 'Repeat: Off'
										: player.repeatMode === 'all'
											? 'Repeat: Queue'
											: 'Repeat: 1 Song'}
								</span>
							</button>
						</div>

						<!-- Streaming Quality, Playback Speed & Sleep Timer Utilities -->
						<div
							class="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4"
						>
							<!-- Streaming Audio Quality Quick Switcher -->
							<div class="flex items-center gap-1.5">
								<span class="text-[11px] font-medium text-slate-500 uppercase">Quality</span>
								<button
									type="button"
									onclick={() => player.cycleStreamingQuality()}
									class="rounded px-2 py-0.5 text-xs font-bold transition-colors {player.isPlayingHighQuality
										? 'border border-emerald-500/50 bg-emerald-950/70 text-emerald-200 hover:bg-emerald-900/80 hover:text-white'
										: 'border border-amber-500/40 bg-amber-950/60 text-amber-200 hover:bg-amber-900/70 hover:text-white'}"
									title="Click to switch streaming quality ({player.activeStreamingQualityMeta
										.label})"
								>
									{player.activeStreamQualityBadge}
								</button>
							</div>

							<!-- Playback Speed -->
							<div class="flex items-center gap-1.5">
								<span class="text-[11px] font-medium text-slate-500 uppercase">Speed</span>
								{#each [0.8, 1.0, 1.25, 1.5] as rate (rate)}
									<button
										onclick={() => player.setPlaybackRate(rate)}
										class="rounded px-2 py-0.5 text-xs font-semibold transition-colors {player.playbackRate ===
										rate
											? 'bg-blue-600 text-white'
											: 'bg-slate-800 text-slate-400 hover:text-white'}"
									>
										{rate}x
									</button>
								{/each}
							</div>

							<!-- Sleep Timer -->
							<div class="flex items-center gap-1.5">
								<span class="text-[11px] font-medium text-slate-500 uppercase">Sleep</span>
								{#each [null, 15, 30, 45] as min (min ?? 0)}
									<button
										onclick={() => player.setSleepTimer(min)}
										class="rounded px-2 py-0.5 text-xs font-semibold transition-colors {player.sleepTimerMinutes ===
										min
											? 'bg-indigo-600 text-white'
											: 'bg-slate-800 text-slate-400 hover:text-white'}"
									>
										{min ? `${min}m` : 'Off'}
									</button>
								{/each}
							</div>
						</div>
					</div>
				</div>

				<!-- Right Column: Tabs Content (Lyrics & Lore, Queue, Master Info) -->
				<div class="flex flex-col gap-6 md:col-span-7">
					{#if player.drawerTab === 'lyrics-lore'}
						<!-- Canonical Universe Lore Note -->
						{#if player.currentTrack.loreNote}
							<div class="rounded-xl border border-indigo-900/40 bg-slate-950/80 p-5 shadow-inner">
								<div
									class="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wider text-indigo-400 uppercase"
								>
									<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
										<path
											stroke-linecap="round"
											stroke-linejoin="round"
											stroke-width="2"
											d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
										/>
									</svg>
									Canonical Lore Note
								</div>
								<!-- eslint-disable svelte/no-at-html-tags -->
								<div class="er-lore-prose text-sm">
									{@html musicI18n.trackLoreHtml(player.currentTrack)}
								</div>
								<!-- eslint-enable svelte/no-at-html-tags -->
							</div>
						{/if}

						<!--
							Synchronized Lyrics (WebVTT Cues):
							- `{#each player.cues as cue, idx (cue.start + '-' + idx)}` renders one clickable `<button>` per lyric cue.
							- `{@const isActive = ...}` is Svelte's local template constant: it evaluates `true` while the audio
							  playhead (`player.currentTime`) sits between `cue.start` and `cue.end`, applying bold white styling
							  and `aria-current="true"` for assistive technologies.
							- Clicking any lyric line calls `player.seek(cue.start)` to jump straight to that timestamp!
						-->
						{#if player.lyricTimeline.length > 0}
							{@const drawerLyricState = player.lyricPlaybackState}
							<div class="rounded-xl border border-slate-800 bg-slate-950/60 p-5">
								<div class="mb-3 flex items-center justify-between">
									<h3 class="text-xs font-semibold tracking-wider text-slate-400 uppercase">
										Synchronized Lyrics
									</h3>
									<span class="flex items-center gap-1.5 text-xs text-blue-400">
										<span class="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-400"></span>
										Live Karaoke Sync
									</span>
								</div>
								<div
									bind:this={lyricsContainer}
									class="relative max-h-72 overflow-y-auto scroll-smooth pr-2"
								>
									{#each player.lyricTimeline as item, idx (item.id)}
										{@const isActive = idx === drawerLyricState.activeIndex}
										{#if item.kind === 'pause'}
											<div
												id="drawer-timeline-{item.id}"
												aria-hidden={!isActive}
												class="grid transition-[grid-template-rows,opacity,margin] duration-300 ease-out motion-reduce:transition-none {isActive
													? 'my-1 grid-rows-[1fr] opacity-100'
													: 'pointer-events-none my-0 grid-rows-[0fr] opacity-0'}"
											>
												<div class="overflow-hidden">
													<button
														type="button"
														tabindex={isActive ? 0 : -1}
														aria-label="Short instrumental break before next lyrics"
														onclick={() => {
															player.seek(item.seekTime);
															if (audioElement) audioElement.currentTime = item.seekTime;
														}}
														class="flex w-full cursor-pointer items-center rounded-lg border-l-4 border-blue-500 bg-blue-950/30 px-3 py-2 text-left"
													>
														<VocalPauseDots
															dotFills={drawerLyricState.dotFills}
															activeDotIndex={drawerLyricState.activeDotIndex}
															{isActive}
															isPlaying={player.isPlaying}
															imminent={drawerLyricState.isImminentVocalEntry}
															size="sm"
															accent="blue"
														/>
													</button>
												</div>
											</div>
										{:else}
											<button
												type="button"
												id="drawer-timeline-{item.id}"
												onclick={() => {
													player.seek(item.seekTime);
													if (audioElement) audioElement.currentTime = item.seekTime;
												}}
												class="my-1 block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm transition-all duration-200 hover:bg-slate-800/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 {isActive
													? 'scale-102 border-l-4 border-blue-500 bg-blue-950/30 pl-3 text-base font-bold text-white shadow-sm'
													: 'text-slate-400 hover:text-slate-200'}"
												aria-current={isActive ? 'true' : undefined}
											>
												{item.text}
											</button>
										{/if}
									{/each}
								</div>
							</div>
						{:else if player.currentTrack.lyrics}
							<!-- Static Formatted Lyrics from metadata.json / lyrics/*.md -->
							<div class="rounded-xl border border-slate-800 bg-slate-950/60 p-5">
								<h3 class="mb-3 text-xs font-semibold tracking-wider text-slate-400 uppercase">
									Official Song Lyrics
								</h3>
								<!-- eslint-disable svelte/no-at-html-tags -->
								<div class="er-lyrics-prose max-h-80 overflow-y-auto pr-2 font-sans text-sm">
									{@html musicI18n.trackLyricsHtml(player.currentTrack)}
								</div>
								<!-- eslint-enable svelte/no-at-html-tags -->
							</div>
						{:else}
							<div
								class="rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-500"
							>
								No lyrics manifest filed for this recording. Enjoy the music!
							</div>
						{/if}

						{#if currentRelatedSongs.length > 0}
							<div class="rounded-xl border border-purple-500/40 bg-purple-950/20 p-5">
								<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
									<div>
										<h3
											class="flex items-center gap-1.5 text-xs font-bold tracking-wider text-purple-300 uppercase"
										>
											<span>🔀</span>
											<span>Other Versions &amp; Recordings ({currentRelatedSongs.length})</span>
										</h3>
										<p class="mt-0.5 text-xs text-slate-300">
											Compare studio masters, early demos, alternate mixes, and live concert
											performances.
										</p>
									</div>

									{#if currentComparisonData.queue.length > 1}
										<button
											type="button"
											onclick={compareCurrentSongVersions}
											class="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-purple-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
										>
											<span>▶ Compare All {currentComparisonData.queue.length} Playable</span>
										</button>
									{/if}
								</div>

								<div class="max-h-60 space-y-2 overflow-y-auto pr-1">
									{#each currentRelatedSongs as rel (rel.key)}
										<div
											class="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/80 p-2.5"
										>
											<div class="flex min-w-0 items-center gap-2.5">
												<img
													src={rel.album.artwork}
													alt="{rel.album.title} cover art"
													width="40"
													height="40"
													loading="lazy"
													decoding="async"
													class="h-10 w-10 shrink-0 rounded border border-slate-700 object-cover"
												/>
												<div class="min-w-0">
													<div class="flex flex-wrap items-center gap-1.5">
														<span
															class="rounded border border-purple-500/40 bg-purple-950/80 px-1.5 py-0.5 text-[10px] font-bold text-purple-200 uppercase"
														>
															{rel.releaseYear} • {musicI18n.trackVersion(
																rel.versionLabel,
																rel.track
															)}
														</span>
														{#if rel.sharedMasterLabel}
															<span
																class="rounded border border-emerald-600/50 bg-emerald-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300"
																title="This album includes the exact same studio master recording ({rel
																	.track.isrc})"
															>
																🔗 {musicI18n.c(rel.sharedMasterLabel)}
															</span>
														{/if}
														{#if !rel.track.isPlayable}
															<span
																class="rounded border border-amber-800/60 bg-amber-950/80 px-1.5 py-0.5 text-[10px] font-medium text-amber-300 uppercase"
															>
																In Studio
															</span>
														{/if}
													</div>
													<div class="mt-0.5 truncate text-xs font-bold text-white">
														{musicI18n.trackTitle(rel.track)}
													</div>
													<div class="truncate text-[11px] text-slate-300">
														{rel.album.title}
													</div>
												</div>
											</div>

											<div class="flex shrink-0 items-center gap-1.5">
												{#if rel.track.isPlayable}
													<button
														type="button"
														onclick={() => playDrawerRelatedVersion(rel)}
														class="rounded-lg border border-blue-500/50 bg-blue-950/60 px-2.5 py-1 text-xs font-bold text-blue-200 transition-colors hover:bg-blue-600 hover:text-white"
													>
														▶ Play
													</button>
												{/if}
												<a
													href={resolve('/[artist]/[album]/[track]', {
														artist: rel.album.artistSlug,
														album: rel.album.slug,
														track: rel.track.slug
													})}
													onclick={() => (player.isExpanded = false)}
													class="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
												>
													Song &rarr;
												</a>
											</div>
										</div>
									{/each}
								</div>
							</div>
						{/if}
					{:else if player.drawerTab === 'versions'}
						<!-- Dedicated Alternate Versions & Recordings Comparison View -->
						<div class="rounded-xl border border-purple-500/40 bg-slate-950/80 p-5">
							<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
								<div>
									<h3 class="text-xs font-bold tracking-wider text-purple-300 uppercase">
										🔀 Related Recordings &amp; Alternate Versions ({currentRelatedSongs.length})
									</h3>
									<p class="mt-1 text-xs text-slate-300">
										{musicI18n.t(
											`Every known studio recording, early demo, alternate mix, and live concert performance of ${musicI18n.trackTitle(player.currentTrack)} across the Engine Room Records catalog.`
										)}
									</p>
								</div>

								{#if currentComparisonData.queue.length > 1}
									<button
										type="button"
										onclick={compareCurrentSongVersions}
										class="inline-flex items-center gap-1.5 rounded-xl bg-purple-600 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-purple-600/30 transition-all hover:bg-purple-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
									>
										<span>▶ Compare All {currentComparisonData.queue.length} Playable Versions</span
										>
									</button>
								{/if}
							</div>

							{#if currentRelatedSongs.length > 0}
								<div class="max-h-96 space-y-2.5 overflow-y-auto pr-1">
									{#each currentRelatedSongs as rel (rel.key)}
										<div
											class="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-3 transition-colors hover:border-purple-500/40"
										>
											<div class="flex min-w-0 items-center gap-3">
												<img
													src={rel.album.artwork}
													alt="{rel.album.title} cover art"
													width="48"
													height="48"
													loading="lazy"
													decoding="async"
													class="h-12 w-12 shrink-0 rounded-lg border border-slate-700 object-cover"
												/>
												<div class="min-w-0">
													<div class="flex flex-wrap items-center gap-1.5">
														<span
															class="rounded border border-purple-500/40 bg-purple-950/80 px-1.5 py-0.5 text-[10px] font-bold text-purple-200 uppercase"
														>
															{rel.releaseYear} • {musicI18n.trackVersion(
																rel.versionLabel,
																rel.track
															)}
														</span>
														{#if rel.sharedMasterLabel}
															<span
																class="rounded border border-emerald-600/50 bg-emerald-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300"
																title="This album includes the exact same studio master recording ({rel
																	.track.isrc})"
															>
																🔗 {musicI18n.c(rel.sharedMasterLabel)}
															</span>
														{/if}
														{#if !rel.track.isPlayable}
															<span
																class="rounded border border-amber-800/60 bg-amber-950/80 px-1.5 py-0.5 text-[10px] font-medium text-amber-300 uppercase"
															>
																In Studio
															</span>
														{/if}
													</div>
													<div class="mt-1 truncate text-xs font-bold text-white sm:text-sm">
														{musicI18n.trackTitle(rel.track)}
													</div>
													<div class="truncate text-[11px] text-slate-300">
														{rel.album.artist} • {rel.album.title}
														{musicI18n.t(`(Disc ${rel.track.disc || 1}, Track ${rel.track.track})`)}
													</div>
												</div>
											</div>

											<div class="flex shrink-0 items-center gap-2">
												{#if rel.track.isPlayable}
													<button
														type="button"
														onclick={() => playDrawerRelatedVersion(rel)}
														class="rounded-lg border border-blue-500/50 bg-blue-950/60 px-3 py-1.5 text-xs font-bold text-blue-200 transition-colors hover:bg-blue-600 hover:text-white"
													>
														▶ Play
													</button>
												{/if}
												<a
													href={resolve('/[artist]/[album]/[track]', {
														artist: rel.album.artistSlug,
														album: rel.album.slug,
														track: rel.track.slug
													})}
													onclick={() => (player.isExpanded = false)}
													class="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
												>
													Song &rarr;
												</a>
											</div>
										</div>
									{/each}
								</div>
							{:else}
								<p class="text-sm text-slate-400">
									No other recordings of this song were found in the catalog.
								</p>
							{/if}
						</div>
					{:else if player.drawerTab === 'queue'}
						<!-- Active Playback Queue List -->
						<div class="rounded-xl border border-slate-800/80 bg-slate-950/60 p-5">
							<div class="mb-3 flex items-center justify-between">
								<h3 class="text-xs font-semibold tracking-wider text-slate-400 uppercase">
									Album Sequence ({player.queue.length} Tracks)
								</h3>
								<span class="text-xs text-slate-500">Continuous Rock Opera Flow</span>
							</div>
							<div class="max-h-96 divide-y divide-slate-800/60 overflow-y-auto">
								{#each player.queue as track, idx (track.id || idx)}
									<button
										onclick={() => player.loadQueue(player.queue, idx, true)}
										class="group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-slate-800/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 {idx ===
										player.currentIndex
											? 'bg-slate-800 font-semibold text-blue-400'
											: 'text-slate-300'}"
									>
										<div class="flex items-center gap-3 truncate">
											<span class="w-6 text-center font-mono text-xs text-slate-500">
												{#if idx === player.currentIndex && player.isPlaying}
													<span class="text-blue-400">▶</span>
												{:else}
													{track.track || idx + 1}
												{/if}
											</span>
											<div class="truncate">
												<span class="block truncate text-sm">{musicI18n.trackTitle(track)}</span>
												{#if track.loreNote}
													<span class="block truncate text-[11px] text-slate-500"
														>{musicI18n.trackLoreText(track).slice(0, 60)}...</span
													>
												{/if}
											</div>
										</div>
										<span class="ml-4 shrink-0 font-mono text-xs text-slate-500">
											{track.duration || ''}
										</span>
									</button>
								{/each}
							</div>
						</div>
					{:else if player.drawerTab === 'credits'}
						<!-- Liner Notes, ISRC, and Master Details -->
						<div class="space-y-4 rounded-xl border border-slate-800/80 bg-slate-950/60 p-5">
							<h3 class="text-xs font-semibold tracking-wider text-slate-400 uppercase">
								Release Information & Sound Architecture
							</h3>

							<div class="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
								<div class="rounded-lg border border-slate-800 bg-slate-900/50 p-3.5">
									<span class="block text-xs font-medium text-slate-500 uppercase"
										>In-Universe Release</span
									>
									<span class="mt-0.5 block font-semibold text-slate-200">
										{musicI18n.formatDate(
											player.currentTrack.temporalCoverage,
											player.currentTrack.year
										)}
									</span>
								</div>

								<div class="rounded-lg border border-slate-800 bg-slate-900/50 p-3.5">
									<span class="block text-xs font-medium text-slate-500 uppercase"
										>Earth Release Year</span
									>
									<span class="mt-0.5 block font-semibold text-slate-200">
										{player.currentTrack.year || musicI18n.t('Standard Catalog')}
									</span>
								</div>

								<div class="rounded-lg border border-slate-800 bg-slate-900/50 p-3.5">
									<span class="block text-xs font-medium text-slate-500 uppercase">ISRC Code</span>
									{#if player.currentTrack.isrc}
										<!-- eslint-disable svelte/no-navigation-without-resolve -->
										<a
											href="https://engineroom.raggiesoft.com/isrc?code={encodeURIComponent(
												player.currentTrack.isrc
											)}"
											target="_blank"
											rel="noopener noreferrer"
											class="mt-0.5 inline-flex items-center gap-1 font-mono text-xs text-blue-400 underline decoration-blue-500/50 underline-offset-2 transition-colors hover:text-amber-300"
											title="Inspect ISRC {player.currentTrack
												.isrc} in the Official Engine Room Records ISRC Registry &amp; Decoder"
										>
											<span>{player.currentTrack.isrc}</span>
											<span class="text-[10px]">↗</span>
										</a>
										<!-- eslint-enable svelte/no-navigation-without-resolve -->
									{:else}
										<span class="mt-0.5 block font-mono text-xs text-blue-400">
											Pending Registration
										</span>
									{/if}
								</div>

								<div class="rounded-lg border border-slate-800 bg-slate-900/50 p-3.5">
									<span class="block text-xs font-medium text-slate-500 uppercase"
										>Master Quality Tier</span
									>
									<span class="mt-0.5 block font-semibold text-emerald-400">
										{musicI18n.c(player.currentTrack.legacyTier) ||
											musicI18n.t('Lossless Vault Master')}
									</span>
								</div>
							</div>

							<div
								class="rounded-lg border border-slate-800/60 bg-slate-900/30 p-3.5 text-xs leading-relaxed text-slate-400"
							>
								<p class="font-semibold text-slate-300">
									{bannerCopy.playerFreeStreamingTitle}
								</p>
								<!-- eslint-disable-next-line svelte/no-at-html-tags -->
								<p class="mt-1">{@html bannerCopy.playerFreeStreamingBodyHtml}</p>
							</div>

							{#if player.currentTrack.albumSlug && player.currentTrack.artistSlug}
								<div
									class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3"
								>
									<a
										href={resolve('/[artist]/[album]', {
											artist: player.currentTrack.artistSlug,
											album: player.currentTrack.albumSlug
										})}
										onclick={() => (player.isExpanded = false)}
										class="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 transition-colors hover:text-blue-300"
									>
										<span>View Dedicated Album Page & Lore</span>
										<svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
											<path
												stroke-linecap="round"
												stroke-linejoin="round"
												stroke-width="2"
												d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
											/>
										</svg>
									</a>

									<button
										type="button"
										onclick={() =>
											shareManager.openForTrack(player.currentTrack, undefined, {
												preferStage:
													Array.isArray(player.currentTrack.stageMedia) &&
													player.currentTrack.stageMedia.length > 0
											})}
										class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:border-blue-400 hover:bg-slate-700 hover:text-white"
									>
										<span>Share Song / Stage Link</span>
									</button>
								</div>
							{/if}
						</div>
					{/if}
				</div>
			</div>
		</div>
	</div>
{/if}

<!-- ======================================================================= -->
<!-- GENTLE OPTION-B END-OF-TRACK DSP & FOURTHWALL NUDGE BANNER              -->
<!-- ======================================================================= -->
{#if player.showDspNudgeBanner && player.hasActiveExternalSupportLinks(player.currentTrack)}
	<aside
		class="fixed right-4 bottom-24 left-4 z-40 mx-auto max-w-3xl rounded-2xl border border-blue-500/40 bg-slate-900/95 p-4 text-xs text-slate-200 shadow-2xl backdrop-blur-xl transition-all duration-300 sm:p-5"
		role="region"
		aria-label="Support the Artist on Streaming or Fourthwall"
	>
		<div class="flex flex-col gap-3">
			<!-- Header Row: Badge + Album Title + Prominent &times; Close Button -->
			<div class="flex items-start justify-between gap-3">
				<div class="flex flex-wrap items-center gap-2">
					<span
						class="rounded-full border border-blue-500/40 bg-blue-950/80 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-blue-300 uppercase"
					>
						Support the Artist
					</span>
					<span class="text-xs font-bold text-white sm:text-sm">
						{musicI18n.t(`Enjoying ${player.currentTrack.album}?`)}
					</span>
				</div>

				<button
					type="button"
					onclick={() => player.dismissDspNudge(false)}
					class="-mt-1 -mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-800/80 text-lg leading-none font-bold text-slate-300 transition-colors hover:border-slate-500 hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
					aria-label="Close notification"
					title="Dismiss notification"
				>
					&times;
				</button>
			</div>

			<!-- Full-Width Body Copy (Never Crushed by Action Buttons) -->
			<!-- eslint-disable-next-line svelte/no-at-html-tags -->
			<p class="text-xs leading-relaxed text-slate-300">
				{@html bannerCopy.playerSupportNudgeBodyHtml}
			</p>

			<!-- Bottom Action Row: Store / Streaming Links + Dismissal Options -->
			<div
				class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3"
			>
				<StoreButton
					type="album"
					size="small"
					spotifyId={player.currentTrack.spotifyId}
					appleId={player.currentTrack.appleId}
					amazonId={player.currentTrack.amazonId}
					youtubeId={player.currentTrack.youtubeId}
					dspExempt={player.currentTrack.dspExempt}
					storeStandardUrl={player.currentTrack.storeStandardUrl}
					storeAudiophileUrl={player.currentTrack.storeAudiophileUrl}
				/>

				<div class="flex flex-wrap items-center gap-2.5">
					<button
						type="button"
						onclick={() => player.dismissDspNudge(false)}
						class="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
						title="Keep listening to the 128kbps preview stream"
					>
						Keep Previewing
					</button>

					<button
						type="button"
						onclick={() => player.dismissDspNudge(true)}
						class="px-1.5 py-1 text-[11px] font-medium whitespace-nowrap text-slate-400 underline decoration-slate-600 underline-offset-2 transition-colors hover:text-slate-200"
						title="Don't show this reminder again"
					>
						Don’t remind me
					</button>
				</div>
			</div>
		</div>
	</aside>
{/if}

<!-- ======================================================================= -->
<!-- GENTLE ISRC MATCH NOTIFICATION BANNER                                   -->
<!-- ======================================================================= -->
{#if player.isrcNotice}
	<aside
		class="fixed bottom-22 left-1/2 z-50 flex max-w-[90vw] -translate-x-1/2 items-center gap-3 rounded-full border border-emerald-500/40 bg-slate-900/95 px-4 py-2.5 text-xs text-emerald-300 shadow-2xl backdrop-blur-md transition-all duration-300"
		role="status"
		aria-live="polite"
	>
		<div
			class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400"
		>
			<svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
				<path
					stroke-linecap="round"
					stroke-linejoin="round"
					stroke-width="2.5"
					d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
				/>
			</svg>
		</div>
		<div class="truncate text-left font-medium">
			<span class="font-bold text-white">{player.isrcNotice.title}</span>: {player.isrcNotice
				.message}
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			<a
				href="https://engineroom.raggiesoft.com/isrc?code={encodeURIComponent(
					player.isrcNotice.isrc
				)}"
				target="_blank"
				rel="noopener noreferrer"
				class="ml-1 font-mono text-[10px] text-emerald-400/90 underline decoration-emerald-500/50 underline-offset-2 hover:text-amber-300"
				title="Inspect ISRC {player.isrcNotice
					.isrc} in the Official Engine Room Records ISRC Registry"
			>
				({player.isrcNotice.isrc})
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</div>
		<button
			onclick={() => player.dismissIsrcNotice()}
			class="ml-1 rounded-full p-1 text-slate-400 transition-colors hover:text-white focus:outline-none"
			aria-label="Dismiss notice"
		>
			<svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
				<path
					stroke-linecap="round"
					stroke-linejoin="round"
					stroke-width="2"
					d="M6 18L18 6M6 6l12 12"
				/>
			</svg>
		</button>
	</aside>
{/if}

<!-- ======================================================================= -->
<!-- PERSISTENT BOTTOM PLAYER BAR (WCAG 2.1 AA + iOS Safe-Area Inset)       -->
<!-- ======================================================================= -->
<nav
	class="er-bottom-player-bar fixed bottom-0 left-0 z-40 w-full border-t border-slate-800/90 bg-slate-900/95 text-white shadow-2xl backdrop-blur-xl"
	aria-label="Audio Player Controls"
>
	<!-- Continuous Progress Scrub Bar (Full Width Top Edge) -->
	<div class="group relative h-2 w-full cursor-pointer bg-slate-800">
		<!-- Buffer / Duration Track -->
		<div
			class="absolute top-0 left-0 h-full bg-blue-500 transition-all duration-100"
			style="width: {isScrubbing
				? (scrubTime / (player.duration || 1)) * 100
				: player.progressPercent}%;"
		></div>
		<!-- Accessible Slider Control -->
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
			class="absolute top-0 left-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
		/>
	</div>

	<!-- ===================================================================
	     MOBILE 2-ROW MINI-PLAYER DECK (`< 640px`, `sm:hidden`):
	     Because a single mobile row doesn't have horizontal width for Repeat,
	     Shuffle, Sing Along, AND a readable Song Title at once, phones get a
	     clean two-tier layout:
	       - Row 1: Cover Art + Un-truncated Song Title / Artist / Time + Sing Along + Lore Drawer
	       - Row 2: Dedicated ergonomic transport row with Shuffle, Prev, Play/Pause, Next, Repeat (with "1" badge), & Share!
	     =================================================================== -->
	<div class="flex flex-col gap-1.5 px-3 py-2 sm:hidden">
		<!-- Mobile Row 1: Artwork + Readable Song Title/Artist/Timestamp + Sing Along & Drawer -->
		<div class="flex items-center justify-between gap-2">
			<button
				type="button"
				onclick={() => player.toggleExpanded()}
				class="flex min-w-0 flex-1 items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
				aria-label="Open Now Playing drawer, lyrics, and album details"
			>
				{#if player.currentTrack.artwork}
					<img
						src={player.currentTrack.artwork}
						alt="Cover artwork for {player.currentTrack.title}"
						width="40"
						height="40"
						decoding="async"
						class="h-10 w-10 shrink-0 rounded-md object-cover shadow-md"
					/>
				{:else}
					<div
						class="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-800 text-slate-500"
					>
						♫
					</div>
				{/if}

				<div class="min-w-0 flex-1">
					<h3 class="truncate text-xs leading-tight font-extrabold text-white">
						{musicI18n.trackTitle(player.currentTrack) || musicI18n.t('The Listening Room')}
					</h3>
					<div class="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-slate-400">
						{#if player.currentTrack.artistLogo}
							<img
								src={player.currentTrack.artistLogo}
								alt=""
								aria-hidden="true"
								width="13"
								height="13"
								decoding="async"
								class="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-700/80 bg-slate-950 object-cover"
							/>
						{/if}
						<span class="truncate">
							{player.currentTrack.artist || 'Pick a song to begin'}
						</span>
						{#if player.currentTrack.audioUrl || player.activeStreamUrl}
							<span class="shrink-0 font-mono text-[10px] text-slate-400">
								• {player.formattedCurrentTime} / {player.formattedDuration}
							</span>
						{/if}
					</div>
				</div>
			</button>

			<div class="flex shrink-0 items-center gap-1.5">
				{#if !player.currentTrack.id && player.hasSavedSession}
					<button
						type="button"
						onclick={() => player.resumeLastSession(true)}
						class="rounded-full border border-blue-400/50 bg-blue-600/20 px-2.5 py-1 text-[10px] font-bold text-blue-200 transition hover:bg-blue-600 hover:text-white"
					>
						Resume &rarr;
					</button>
				{/if}

				<button
					type="button"
					onclick={() => player.toggleStage(true)}
					disabled={!player.currentTrack.id}
					class="inline-flex min-h-9 items-center rounded-lg border px-2.5 py-1 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 {player
						.cues.length > 0
						? 'border-emerald-500/50 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-600 hover:text-white'
						: 'border-blue-500/40 bg-blue-950/50 text-blue-200 hover:bg-blue-600 hover:text-white'}"
				>
					{player.cues.length > 0 ? 'Sing Along' : 'Stage'}
				</button>

				<button
					type="button"
					onclick={() => player.toggleExpanded()}
					aria-label="Open lyrics, queue, and liner notes"
					title="Lyrics, Queue & Liner Notes"
					class="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-800/70 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
				>
					<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
						/>
					</svg>
					{#if player.currentTrack.loreNote}
						<span class="absolute top-1 right-1 h-2 w-2 rounded-full bg-indigo-500"></span>
					{/if}
				</button>
			</div>
		</div>

		<!-- Mobile Row 2: Full Transport Strip Including Shuffle, Prev, Play/Pause, Next, Repeat & Share -->
		<div class="flex items-center justify-between gap-1.5 border-t border-slate-800/70 pt-1.5">
			<!-- Mobile Shuffle Pill -->
			<button
				type="button"
				onclick={() => player.toggleShuffle()}
				aria-pressed={player.isShuffle}
				aria-label={player.isShuffle ? 'Turn Shuffle off' : 'Turn Shuffle on'}
				class="inline-flex h-10 min-w-11 items-center justify-center rounded-full border px-2.5 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {player.isShuffle
					? 'border-blue-400 bg-blue-600 text-white shadow-sm'
					: 'border-slate-700/80 bg-slate-800/80 text-slate-300 hover:text-white'}"
			>
				<svg class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"
					/>
				</svg>
			</button>

			<!-- Mobile Previous Track -->
			<button
				type="button"
				onclick={() => player.prev()}
				disabled={!player.currentTrack.audioUrl}
				aria-label="Previous track"
				class="inline-flex h-10 min-w-11 items-center justify-center rounded-full border border-slate-700/80 bg-slate-800/80 text-slate-200 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:opacity-40"
			>
				<svg class="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
					<path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
				</svg>
			</button>

			<!-- Mobile Play / Pause Primary Pill -->
			<button
				type="button"
				onclick={() => player.togglePlay()}
				disabled={!player.currentTrack.audioUrl}
				aria-label={player.isPlaying ? 'Pause' : 'Play'}
				class="inline-flex h-10 flex-1 max-w-32 items-center justify-center gap-1.5 rounded-full bg-blue-600 px-4 text-xs font-extrabold text-white shadow-md shadow-blue-600/30 transition hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:opacity-40"
			>
				{#if player.isLoading}
					<svg class="h-4 w-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
						<circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
						<path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
					</svg>
				{:else if player.isPlaying}
					<svg class="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
						<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
					</svg>
					<span>Pause</span>
				{:else}
					<svg class="h-4 w-4 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
						<path d="M8 5v14l11-7z" />
					</svg>
					<span>Play</span>
				{/if}
			</button>

			<!-- Mobile Next Track -->
			<button
				type="button"
				onclick={() => player.next()}
				disabled={!player.hasNext && !player.isShuffle}
				aria-label="Next track"
				class="inline-flex h-10 min-w-11 items-center justify-center rounded-full border border-slate-700/80 bg-slate-800/80 text-slate-200 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:opacity-40"
			>
				<svg class="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
					<path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
				</svg>
			</button>

			<!-- Mobile 3-Way Repeat Pill (`Off` -> `Repeat Queue` -> `Repeat 1 Song`) -->
			<button
				type="button"
				onclick={() => player.toggleRepeat()}
				aria-label="Repeat mode: {player.repeatMode === 'none'
					? 'Off'
					: player.repeatMode === 'all'
						? 'Repeat Queue'
						: 'Repeat One Song'}"
				class="inline-flex h-10 min-w-11 items-center justify-center gap-1 rounded-full border px-2.5 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 {player.repeatMode !==
				'none'
					? 'border-blue-400 bg-blue-600 text-white shadow-sm'
					: 'border-slate-700/80 bg-slate-800/80 text-slate-300 hover:text-white'}"
			>
				<svg class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M17 2l4 4-4 4M3 11V9a4 4 0 014-4h14M7 22l-4-4 4-4m14 1v2a4 4 0 01-4 4H3"
					/>
				</svg>
				{#if player.repeatMode === 'one'}
					<span class="font-mono text-[11px] font-extrabold">1</span>
				{/if}
			</button>

			<!-- Mobile Favorite / Share Quick Action -->
			{#if player.currentTrack.id && player.currentTrack.artistSlug && player.currentTrack.albumSlug}
				<button
					type="button"
					onclick={() =>
						shareManager.openForTrack(player.currentTrack, undefined, {
							preferStage:
								Array.isArray(player.currentTrack.stageMedia) &&
								player.currentTrack.stageMedia.length > 0,
							activeTimestampSeconds:
								player.currentTime >= 3 ? Math.floor(player.currentTime) : null
						})}
					aria-label="Share current song or Stage link"
					class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-700/80 bg-slate-800/80 text-slate-300 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
				>
					<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
						/>
					</svg>
				</button>
			{/if}
		</div>
	</div>

	<!-- ===================================================================
	     DESKTOP & TABLET SINGLE-ROW DECK (`>= 640px`, `hidden sm:flex`)
	     =================================================================== -->
	<div
		class="mx-auto hidden max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:flex sm:gap-4 sm:px-4 sm:py-2.5"
	>
		<!-- 1. LEFT: Album Art & Track Info -->
		<div class="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3.5">
			<!-- Clickable thumbnail toggles Expanded Drawer -->
			<button
				onclick={() => player.toggleExpanded()}
				class="group relative shrink-0 overflow-hidden rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
				aria-label="View album artwork and canonical lore"
			>
				{#if player.currentTrack.artwork}
					<img
						src={player.currentTrack.artwork}
						alt="Cover artwork for {player.currentTrack.title}"
						width="52"
						height="52"
						decoding="async"
						class="h-11 w-11 rounded-md object-cover shadow-md transition-opacity group-hover:opacity-85 sm:h-13 sm:w-13"
					/>
				{:else}
					<div
						class="flex h-11 w-11 items-center justify-center rounded-md border border-slate-700 bg-slate-800 text-slate-500 sm:h-13 sm:w-13"
					>
						♫
					</div>
				{/if}
				<div
					class="absolute inset-0 flex items-center justify-center bg-black/40 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100"
				>
					<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
						/>
					</svg>
				</div>
			</button>

			<div class="min-w-0 truncate text-left">
				<div class="flex items-center gap-1.5 truncate">
					<h3 class="truncate text-xs leading-snug font-bold text-white sm:text-sm">
						{musicI18n.trackTitle(player.currentTrack) || musicI18n.t('The Listening Room')}{player
							.currentTrack.version
							? ` (${musicI18n.trackVersion(player.currentTrack.version, player.currentTrack)})`
							: ''}
					</h3>
					{#if player.currentTrack.featuredArtist}
						<span
							class="hidden shrink-0 rounded border border-indigo-500/45 bg-indigo-950/65 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-indigo-200 sm:inline-block"
							title="Visiting Artist: {player.currentTrack.featuredArtist}"
						>
							feat. {player.currentTrack.featuredArtist}
						</span>
					{/if}
					{#if player.activeStreamUrl || player.currentTrack.audioUrl}
						<button
							type="button"
							onclick={() => player.cycleStreamingQuality()}
							class="hidden shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 sm:inline-block {player.isPlayingHighQuality
								? 'border-emerald-500/50 bg-emerald-950/75 text-emerald-200 hover:border-emerald-400 hover:text-white'
								: 'border-slate-700 bg-slate-800/90 text-slate-300 hover:border-blue-400 hover:text-white'}"
							title="Streaming Audio Quality: {player.activeStreamingQualityMeta
								.label} (Click to switch between Auto 320 kbps, Always 320 kbps, and 128 kbps Data Saver)"
						>
							{player.activeStreamQualityBadge}
						</button>
					{/if}
					{#if currentRelatedSongs.length > 0}
						<button
							type="button"
							onclick={() => {
								player.drawerTab = 'versions';
								player.isExpanded = true;
							}}
							class="hidden shrink-0 items-center gap-1 rounded border border-purple-500/50 bg-purple-950/70 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-purple-200 uppercase transition-colors hover:border-purple-400 hover:bg-purple-900/80 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 md:inline-flex"
							title="Compare {currentRelatedSongs.length} other {currentRelatedSongs.length === 1
								? 'version'
								: 'versions'} of {player.currentTrack.title}"
						>
							<span>🔀</span>
							<span>{currentRelatedSongs.length + 1} Versions</span>
						</button>
					{/if}
				</div>
				<div class="mt-0.5 flex items-center gap-1.5 truncate">
					{#if player.currentTrack.artistLogo}
						<img
							src={player.currentTrack.artistLogo}
							alt="{player.currentTrack.artist} logo"
							width="14"
							height="14"
							decoding="async"
							class="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-700/80 bg-slate-950 object-cover"
						/>
					{/if}
					<p class="truncate text-[11px] text-slate-400 sm:text-xs">
						{player.currentTrack.artist || 'Select any song or album to begin listening'}
					</p>
					{#if !player.currentTrack.id && player.hasSavedSession}
						<button
							type="button"
							onclick={() => player.resumeLastSession(true)}
							class="ml-1 shrink-0 rounded-full border border-blue-400/50 bg-blue-600/20 px-2.5 py-0.5 text-[10px] font-bold text-blue-200 transition hover:bg-blue-600 hover:text-white"
						>
							Continue Listening &rarr;
						</button>
					{/if}
				</div>
				{#if player.lyricPlaybackState.isVocalPause}
					<button
						type="button"
						onclick={() => player.toggleStage(true)}
						class="mt-0.5 hidden max-w-full items-center gap-2 truncate text-left text-[11px] font-medium text-emerald-300 transition-colors hover:text-emerald-200 md:inline-flex"
						title="Open Full-Screen Sing-Along Stage"
						aria-label="Short instrumental break before next lyrics — open Full-Screen Sing-Along Stage"
					>
						<span>&#9834;</span>
						<VocalPauseDots
							dotFills={player.lyricPlaybackState.dotFills}
							activeDotIndex={player.lyricPlaybackState.activeDotIndex}
							isActive={true}
							isPlaying={player.isPlaying}
							imminent={player.lyricPlaybackState.isImminentVocalEntry}
							size="sm"
							accent="emerald"
						/>
					</button>
				{:else if player.activeCue?.text}
					<button
						type="button"
						onclick={() => player.toggleStage(true)}
						class="mt-0.5 hidden max-w-full truncate text-left text-[11px] font-medium text-emerald-300 italic transition-colors hover:text-emerald-200 hover:underline md:block"
						title="Open Full-Screen Sing-Along Stage"
					>
						&#9834; {player.activeCue.text.replace(/\s+/g, ' ').trim()}
					</button>
				{/if}
			</div>
		</div>

		<!-- 2. CENTER: Playback Controls & Timestamp Display -->
		<div class="flex shrink-0 flex-col items-center justify-center">
			<div class="flex items-center gap-1 sm:gap-3">
				<!-- Shuffle Toggle (Desktop — Criss-Crossing Arrows + Explicit Label) -->
				<button
					type="button"
					onclick={() => player.toggleShuffle()}
					class="hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-all sm:flex {player.isShuffle
						? 'border-blue-500/60 bg-blue-600/20 text-blue-300 shadow-sm'
						: 'border-slate-700/80 bg-slate-800/60 text-slate-400 hover:border-slate-600 hover:text-white'}"
					aria-label={player.isShuffle ? 'Shuffle is on' : 'Shuffle is off'}
					aria-pressed={player.isShuffle}
					title={player.isShuffle
						? 'Shuffle is ON: Playing queue in random order (Click to turn off)'
						: 'Shuffle is OFF: Playing queue in track order (Click to shuffle)'}
				>
					<svg class="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"
						/>
					</svg>
					<span>{player.isShuffle ? 'Shuffle: On' : 'Shuffle'}</span>
				</button>

				<!-- Step Backward / Previous Track -->
				<button
					type="button"
					onclick={() => player.prev()}
					disabled={!player.currentTrack.audioUrl}
					aria-label="Previous track"
					title="Previous Track"
					class="rounded-full p-1.5 text-slate-400 transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-40 sm:p-2"
				>
					<svg class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
						<path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
					</svg>
				</button>

				<!-- Primary Play / Pause Toggle -->
				<button
					type="button"
					onclick={() => player.togglePlay()}
					disabled={!player.currentTrack.audioUrl}
					aria-label={player.isPlaying ? 'Pause' : 'Play'}
					class="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/30 transition-all hover:bg-blue-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-400 disabled:cursor-not-allowed disabled:opacity-40 sm:h-11 sm:w-11"
				>
					{#if player.isLoading}
						<svg class="h-5 w-5 animate-spin text-white" fill="none" viewBox="0 0 24 24">
							<circle
								class="opacity-25"
								cx="12"
								cy="12"
								r="10"
								stroke="currentColor"
								stroke-width="4"
							></circle>
							<path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
						</svg>
					{:else if player.isPlaying}
						<svg class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
							<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
						</svg>
					{:else}
						<svg class="h-5 w-5 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
							<path d="M8 5v14l11-7z" />
						</svg>
					{/if}
				</button>

				<!-- Step Forward / Next Track -->
				<button
					type="button"
					onclick={() => player.next()}
					disabled={!player.hasNext && !player.isShuffle}
					aria-label="Next track"
					title="Next Track"
					class="rounded-full p-1.5 text-slate-400 transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-40 sm:p-2"
				>
					<svg class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
						<path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
					</svg>
				</button>

				<!-- Repeat Toggle (Desktop — Rectangular Loop Icon + Explicit Mode Pill) -->
				<button
					type="button"
					onclick={() => player.toggleRepeat()}
					class="relative hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-all sm:flex {player.repeatMode !==
					'none'
						? 'border-blue-500/60 bg-blue-600/20 text-blue-300 shadow-sm'
						: 'border-slate-700/80 bg-slate-800/60 text-slate-400 hover:border-slate-600 hover:text-white'}"
					aria-label="Toggle repeat mode (currently {player.repeatMode})"
					title={player.repeatMode === 'none'
						? 'Repeat is OFF: Play queue once and stop (Click to Repeat Entire Queue)'
						: player.repeatMode === 'all'
							? 'Repeat Queue: Looping entire album/playlist (Click to Repeat 1 Song)'
							: 'Repeat 1 Song: Looping current track continuously (Click to turn Repeat Off)'}
				>
					<svg class="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M17 2l4 4-4 4M3 11V9a4 4 0 014-4h14M7 22l-4-4 4-4m14 1v2a4 4 0 01-4 4H3"
						/>
					</svg>
					<span>
						{player.repeatMode === 'none'
							? 'Repeat: Off'
							: player.repeatMode === 'all'
								? 'Repeat: Queue'
								: 'Repeat: 1 Song'}
					</span>
				</button>
			</div>

			<!-- Timestamp Counters -->
			<div
				class="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] text-slate-400 sm:mt-1 sm:gap-2 sm:text-xs"
			>
				<span>{player.formattedCurrentTime}</span>
				<span>/</span>
				<span>{player.formattedDuration}</span>
			</div>
		</div>

		<!-- 3. RIGHT: DSP Upgrade Pill, Lore/Lyrics Drawer Toggle & Volume Slider -->
		<div class="flex shrink-0 items-center justify-end gap-1.5 sm:flex-1 sm:gap-2.5">
			{#if player.hasActiveExternalSupportLinks(player.currentTrack)}
				<div class="hidden shrink-0 lg:block">
					<StoreButton
						type="album"
						size="small"
						compactLabel={true}
						showFourthwall={false}
						spotifyId={player.currentTrack.spotifyId}
						appleId={player.currentTrack.appleId}
						amazonId={player.currentTrack.amazonId}
						youtubeId={player.currentTrack.youtubeId}
						dspExempt={player.currentTrack.dspExempt}
					/>
				</div>
			{/if}

			<!-- Quick Favorite Toggle, Sound Preset Pill & Full-Screen Listening Stage Button -->
			{#if player.currentTrack.id}
				<button
					type="button"
					onclick={() => listenerVault.toggleFavoriteTrack(player.currentTrack.id)}
					aria-pressed={listenerVault.isTrackFavorite(player.currentTrack.id)}
					aria-label={listenerVault.isTrackFavorite(player.currentTrack.id)
						? 'Remove song from Favorites'
						: 'Save song to Favorites'}
					title={listenerVault.isTrackFavorite(player.currentTrack.id)
						? 'Saved in Favorites'
						: 'Save to Favorites'}
					class="hidden rounded-lg p-1.5 text-sm transition sm:inline-flex {listenerVault.isTrackFavorite(
						player.currentTrack.id
					)
						? 'text-rose-400 hover:bg-slate-800'
						: 'text-slate-400 hover:bg-slate-800 hover:text-white'}"
				>
					{listenerVault.isTrackFavorite(player.currentTrack.id) ? '♥' : '♡'}
				</button>
			{/if}

			<button
				type="button"
				onclick={() => player.cycleSoundPreset()}
				class="hidden rounded-lg border border-slate-700/80 bg-slate-800/80 px-2 py-1 text-[11px] font-bold text-slate-200 transition hover:border-blue-400 hover:text-white xl:inline-flex"
				title="Switch Sound Preset ({player.activeSoundPresetMeta.label})"
			>
				{player.activeSoundPresetMeta.shortLabel}
			</button>

			<button
				type="button"
				onclick={() => player.toggleStage(true)}
				disabled={!player.currentTrack.id}
				class="inline-flex rounded-lg border px-2.5 py-1 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 {player
					.cues.length > 0
					? 'border-emerald-500/50 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-600 hover:text-white'
					: 'border-blue-500/40 bg-blue-950/50 text-blue-200 hover:bg-blue-600 hover:text-white'}"
				title="Open Full-Screen Sing-Along Stage with large synchronized lyrics and ambient visualizer"
			>
				{player.cues.length > 0 ? 'Sing Along' : 'Stage'}
			</button>

			<!-- Direct Share Button for Active Song (Song Page or Direct Stage View Link) -->
			{#if player.currentTrack.id && player.currentTrack.artistSlug && player.currentTrack.albumSlug}
				<button
					type="button"
					onclick={() =>
						shareManager.openForTrack(player.currentTrack, undefined, {
							preferStage:
								Array.isArray(player.currentTrack.stageMedia) &&
								player.currentTrack.stageMedia.length > 0,
							activeTimestampSeconds:
								player.currentTime >= 3 ? Math.floor(player.currentTime) : null
						})}
					aria-label="Share current song or direct Stage View link"
					title="Share Song or Direct Stage View Link"
					class="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
				>
					<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
						/>
					</svg>
				</button>
			{/if}

			<!-- Lore / Lyrics Drawer Toggle Button -->
			<button
				onclick={() => player.toggleExpanded()}
				aria-label="Toggle canonical lore and lyrics"
				title="Lore & Lyrics"
				class="relative rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
			>
				<svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
					/>
				</svg>
				{#if player.currentTrack.loreNote}
					<span class="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-indigo-500"></span>
				{/if}
			</button>

			<!-- Volume Controls (Hidden on mobile < 768px where OS hardware volume buttons are used) -->
			<div class="hidden items-center gap-2 md:flex">
				<button
					onclick={() => player.toggleMute()}
					aria-label={player.isMuted ? 'Unmute' : 'Mute'}
					class="rounded-md p-1.5 text-slate-400 transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
				>
					{#if player.isMuted || player.volume === 0}
						<!-- Muted Icon -->
						<svg class="h-5 w-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
							/>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"
							/>
						</svg>
					{:else if player.volume < 0.5}
						<!-- Low Volume -->
						<svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
							/>
						</svg>
					{:else}
						<!-- High Volume -->
						<svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
							/>
						</svg>
					{/if}
				</button>

				<!-- Accessible Volume Slider -->
				<input
					type="range"
					min="0"
					max="1"
					step="0.05"
					value={player.isMuted ? 0 : player.volume}
					oninput={(e) =>
						player.setVolume(parseFloat(/** @type {HTMLInputElement} */ (e.target).value))}
					aria-label="Volume level slider"
					class="h-1.5 w-20 cursor-pointer appearance-none rounded-lg bg-slate-700 accent-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
				/>
			</div>
		</div>
	</div>
</nav>
