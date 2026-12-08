/**
 * @license MIT
 * ============================================================================
 * src/lib/player.svelte.js — Global Reactive Audio Player, WebVTT Lyric Engine,
 * Gapless Prebuffer, Sound Presets & Companion Sync Controller
 * ============================================================================
 * Plain-English Overview (100-Level JavaScript, Svelte 5 Runes & Web Audio Guide):
 *   How does music keep playing seamlessly even when you click from an Album
 *   page to `/playlists`, `/radio`, or `/discography`?
 *     In SvelteKit, `Player.svelte` sits in the persistent root `+layout.svelte`,
 *     and all of its brainpower lives right here in `player.svelte.js`!
 *     Because this file ends in `.svelte.js`, its `AudioPlayer` class uses
 *     Svelte 5 Runes (`$state` and `$derived`) to store one global source of
 *     truth (`export const player = new AudioPlayer()`):
 *       - `$state(...)` variables hold live changing data: `isPlaying`,
 *         `currentTime`, `duration`, `volume`, `queue`, `currentTrack`,
 *         `soundPreset`, `crossfadeSeconds`, `isStageOpen`, and parsed `cues`.
 *       - `$derived(...)` properties act like live spreadsheet formulas:
 *         `activeCue` automatically finds whichever lyric line matches
 *         `currentTime` ~4 times per second, and `progressPercent` computes
 *         the scrubber bar width (`0` to `100%`) automatically!
 *
 *   Key Engine Room Capabilities Built Into `AudioPlayer`:
 *     1. ISRC Continuous Playback:
 *        If a song from a studio album is playing at `1:42` and you click that
 *        exact same recording on a compilation album, `loadTrack()` matches
 *        their 12-character ISRC codes—updating album artwork and liner notes
 *        WITHOUT restarting the audio stream from `0:00`!
 *     2. True Gapless Next-Track Pre-Buffering & Rock-Opera-Safe Crossfade:
 *        During the final 25 seconds of a song, `_prebufferNextTrack()` quietly
 *        warms up the next song in a background `Audio` buffer so multi-part
 *        Rock Operas (*Static & Silence*, *Hard Reset Live*, *Ad Astra*) step
 *        into the next track with near-zero dead air. If optional playlist
 *        crossfade (`2s`–`6s`) is turned on, `isContiguousAlbumOrOperaPair()`
 *        automatically bypasses crossfade inside sequential album / Rock Opera
 *        blocks so narrative transitions stay razor-sharp!
 *     3. Consumer-Friendly Web Audio Sound Presets & Stage Visualizer:
 *        Uses a lazy Web Audio API chain (`BiquadFilterNode` Low/Mid/High bands
 *        + soft `DynamicsCompressorNode` + `AnalyserNode`) to offer four warm,
 *        jargon-free sound shapes (*Studio Original*, *Warm Vinyl*, *Clear
 *        Vocals*, *Late-Night Soft*) and feed frequency bars into the
 *        Full-Screen **Listening Stage**!
 * ============================================================================
 */

import { dspManager } from './dspPreference.svelte.js';
import { listenerVault } from './listenerVault.svelte.js';

const AUDIO_PREFS_STORAGE_KEY = 'engine_room_audio_prefs_v1';

/**
 * Everyday, zero-jargon consumer sound presets shared 1:1:1 across
 * the PWA, macOS (`ListeningRoom`), and Windows (`ListeningRoom.exe`).
 */
export const SOUND_PRESETS = [
	{
		id: 'studio',
		label: 'Studio Original',
		shortLabel: 'Original',
		description: 'Balanced, untouched album master exactly as mixed.',
		lowGainDb: 0,
		midGainDb: 0,
		highGainDb: 0,
		compress: false
	},
	{
		id: 'vinyl',
		label: 'Warm Vinyl',
		shortLabel: 'Warm Vinyl',
		description: 'Rich low-end warmth with gently rounded treble.',
		lowGainDb: 3.5,
		midGainDb: 0.5,
		highGainDb: -2.2,
		compress: false
	},
	{
		id: 'vocals',
		label: 'Clear Vocals',
		shortLabel: 'Clear Vocals',
		description: 'Brings lead singing and story lyrics forward cleanly.',
		lowGainDb: -1.5,
		midGainDb: 3.8,
		highGainDb: 1.2,
		compress: false
	},
	{
		id: 'night',
		label: 'Late-Night Soft',
		shortLabel: 'Late-Night',
		description: 'Smooths sudden loud drum and guitar peaks for quiet rooms.',
		lowGainDb: -2.0,
		midGainDb: 1.8,
		highGainDb: -1.5,
		compress: true
	}
];

/**
 * Optional playlist transition crossfade choices (automatically bypassed inside
 * sequential album runs and Rock Opera blocks!).
 */
export const CROSSFADE_OPTIONS = [
	{ seconds: 0, label: 'Off (Pure Gapless)' },
	{ seconds: 2, label: 'Gentle (2 Seconds)' },
	{ seconds: 4, label: 'Smooth (4 Seconds)' },
	{ seconds: 6, label: 'Radio Blend (6 Seconds)' }
];

export class AudioPlayer {
	// Primary reactive playback state
	isPlaying = $state(false);
	currentTime = $state(0);
	duration = $state(0);
	volume = $state(1);
	isMuted = $state(false);
	isLoading = $state(false);
	error = $state(/** @type {string | null} */ (null));

	// Bottom-sheet drawer state (`Player.svelte`)
	isExpanded = $state(false);
	drawerTab = $state(
		/** @type {'lyrics-lore' | 'versions' | 'queue' | 'credits'} */ ('lyrics-lore')
	);

	// Global lockstep workspace modals & immersive views
	isStageOpen = $state(false);
	isOfflineModalOpen = $state(false);
	isVaultModalOpen = $state(false);
	vaultModalInitialTab = $state(/** @type {'backup' | 'addons' | 'favorites'} */ ('backup'));
	bookletAlbum = $state(/** @type {any | null} */ (null));

	// Playback speed (`0.5` to `2.0`), sound shaping preset, crossfade, & sleep timer
	playbackRate = $state(1);
	soundPreset = $state(/** @type {'studio' | 'vinyl' | 'vocals' | 'night'} */ ('studio'));
	crossfadeSeconds = $state(0);
	corsSafeMode = $state(false);

	sleepTimerMinutes = $state(/** @type {number | null} */ (null));
	sleepTimerEnd = $state(/** @type {number | null} */ (null));
	_sleepTimeout = /** @type {any} */ (null);

	// Direct DOM `<audio>` element reference & synchronous gesture play counter
	_audioElement = /** @type {HTMLAudioElement | null} */ (null);
	_playTrigger = $state(0);

	// Off-DOM next-track prebuffer + active crossfade envelope multiplier (`0.0`..`1.0`)
	_preloadAudio = /** @type {HTMLAudioElement | null} */ (null);
	_prebufferedUrl = '';
	_fadeGainMultiplier = $state(1);
	_fadeInterval = /** @type {any} */ (null);
	_lastSessionSaveMs = 0;
	_lastBroadcastKey = '';

	// Optional Web Audio API EQ, soft compressor, & frequency analyser nodes
	_audioCtx = /** @type {AudioContext | null} */ (null);
	_sourceNode = /** @type {MediaElementAudioSourceNode | null} */ (null);
	_boundElement = /** @type {HTMLAudioElement | null} */ (null);
	_lowFilter = /** @type {BiquadFilterNode | null} */ (null);
	_midFilter = /** @type {BiquadFilterNode | null} */ (null);
	_highFilter = /** @type {BiquadFilterNode | null} */ (null);
	_compressor = /** @type {DynamicsCompressorNode | null} */ (null);
	_masterGain = /** @type {GainNode | null} */ (null);
	_analyser = /** @type {AnalyserNode | null} */ (null);

	// Queue playback modes: Shuffle toggle and 3-way Repeat cycle (`'none'` -> `'all'` -> `'one'`)
	isShuffle = $state(false);
	repeatMode = $state(/** @type {'none' | 'all' | 'one'} */ ('none'));

	// Local session persistence flag
	hasSavedSession = $state(false);

	// Gentle notice when switching albums on the identical song (matched by ISRC)
	isrcNotice = $state(
		/** @type {{ message: string, title: string, album: string, isrc: string } | null} */ (null)
	);
	_isrcNoticeTimeout = /** @type {any} */ (null);

	// Gentle Option-B DSP / Storefront Nudge Banner
	showDspNudgeBanner = $state(false);

	// Active track entity
	currentTrack = $state({
		id: '',
		slug: '',
		fileName: '',
		title: '',
		version: '',
		artist: '',
		artistSlug: '',
		artistLogo: '',
		artistLoreUrl: '',
		album: '',
		albumSlug: '',
		loreUrl: '',
		artwork: '',
		socialPreview: '',
		audioUrl: '',
		vttUrl: '',
		loreNote: '',
		loreNoteHtml: '',
		lyrics: '',
		lyricsHtml: '',
		year: '',
		temporalCoverage: '',
		disc: 1,
		track: 1,
		duration: '',
		isrc: '',
		legacyTier: '',
		spotifyId: '',
		appleId: '',
		amazonId: '',
		youtubeId: '',
		storeStandardUrl: '',
		storeAudiophileUrl: '',
		dspExempt: false,
		dspNotice: '',
		radioBlockTitle: '',
		isRockOpera: false,
		rockOperaSetId: '',
		publisherBadge: '',
		hasCustomStageProduction: false,
		stageMedia: /** @type {Array<any>} */ ([])
	});

	// Active playback queue & current track index
	queue = $state(/** @type {Array<any>} */ ([]));
	currentIndex = $state(-1);

	// Synchronized WebVTT cues: `[{ start: number, end: number, text: string }]`
	cues = $state(/** @type {Array<{ start: number, end: number, text: string }>} */ ([]));

	// Reactive derived values
	hasPrevious = $derived(this.currentIndex > 0);
	hasNext = $derived(this.currentIndex >= 0 && this.currentIndex < this.queue.length - 1);

	activeCue = $derived(
		this.cues.find((c) => this.currentTime >= c.start && this.currentTime <= c.end) || null
	);

	activeCueIndex = $derived(
		this.activeCue ? this.cues.indexOf(this.activeCue) : -1
	);

	formattedCurrentTime = $derived(this.formatTime(this.currentTime));
	formattedDuration = $derived(this.formatTime(this.duration));

	progressPercent = $derived(
		this.duration > 0 ? Math.min(100, (this.currentTime / this.duration) * 100) : 0
	);

	effectiveElementVolume = $derived(
		Math.max(0, Math.min(1, this.volume * this._fadeGainMultiplier))
	);

	activeSoundPresetMeta = $derived(
		SOUND_PRESETS.find((p) => p.id === this.soundPreset) || SOUND_PRESETS[0]
	);

	/**
	 * Determines whether `<audio>` can safely attach `crossorigin="anonymous"`
	 * for Web Audio EQ & Stage visualization (`assets.raggiesoft.com` and same-origin
	 * paths support CORS; `corsSafeMode` automatically drops `crossorigin` if any
	 * custom imported third-party URL lacks CORS headers!).
	 */
	useCorsAnonymous = $derived.by(() => {
		if (this.corsSafeMode) return false;
		const u = this.currentTrack.audioUrl || '';
		if (!u) return true;
		if (u.startsWith('/') || u.startsWith('blob:')) return true;
		return u.includes('raggiesoft.com') || u.includes('raggiesoft.app');
	});

	/**
	 * Hydrates saved audio shaping preferences & last-played session on client mount.
	 */
	initPreferences() {
		if (typeof window === 'undefined') return;
		try {
			const raw = localStorage.getItem(AUDIO_PREFS_STORAGE_KEY);
			if (raw) {
				const parsed = JSON.parse(raw);
				if (SOUND_PRESETS.some((p) => p.id === parsed?.soundPreset)) {
					this.soundPreset = parsed.soundPreset;
				}
				if (typeof parsed?.crossfadeSeconds === 'number') {
					this.crossfadeSeconds = Math.max(0, Math.min(6, parsed.crossfadeSeconds));
				}
				if (typeof parsed?.volume === 'number') {
					this.volume = Math.max(0, Math.min(1, parsed.volume));
				}
			}
		} catch {
			// Ignore storage restrictions
		}
		this.checkSavedSession();
	}

	persistAudioPrefs() {
		if (typeof window === 'undefined') return;
		try {
			localStorage.setItem(
				AUDIO_PREFS_STORAGE_KEY,
				JSON.stringify({
					soundPreset: this.soundPreset,
					crossfadeSeconds: this.crossfadeSeconds,
					volume: this.volume
				})
			);
		} catch {
			// Ignore
		}
	}

	/**
	 * Registers the underlying `HTMLAudioElement` from `Player.svelte`.
	 * @param {HTMLAudioElement | null} el
	 */
	setAudioElement(el) {
		this._audioElement = el;
		if (el && this.soundPreset !== 'studio' && this.useCorsAnonymous) {
			this.ensureWebAudioGraph();
		}
	}

	/**
	 * Lazily wires the HTML5 `<audio>` element into a 3-band Web Audio API
	 * filter + soft night-compressor + frequency analyser graph.
	 *
	 * Plain-English Signal Flow:
	 *   `<audio>` -> Low Shelf (110 Hz) -> Vocal Presence Peak (1.8 kHz)
	 *             -> High Shelf (7.5 kHz) -> Optional Soft Compressor / Bypass
	 *             -> Frequency Analyser -> Speakers (`audioCtx.destination`)
	 */
	ensureWebAudioGraph() {
		if (
			typeof window === 'undefined' ||
			!this._audioElement ||
			!this.useCorsAnonymous
		) {
			return false;
		}
		if (this._sourceNode && this._boundElement === this._audioElement) {
			this.applySoundPresetNodes();
			if (this._audioCtx && this._audioCtx.state === 'suspended') {
				this._audioCtx.resume().catch(() => {});
			}
			return true;
		}

		const AudioCtx =
			window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
		if (!AudioCtx) return false;

		try {
			if (!this._audioCtx) {
				this._audioCtx = new AudioCtx();
			}
			this._sourceNode = this._audioCtx.createMediaElementSource(this._audioElement);
			this._boundElement = this._audioElement;

			this._lowFilter = this._audioCtx.createBiquadFilter();
			this._lowFilter.type = 'lowshelf';
			this._lowFilter.frequency.value = 110;

			this._midFilter = this._audioCtx.createBiquadFilter();
			this._midFilter.type = 'peaking';
			this._midFilter.frequency.value = 1800;
			this._midFilter.Q.value = 0.95;

			this._highFilter = this._audioCtx.createBiquadFilter();
			this._highFilter.type = 'highshelf';
			this._highFilter.frequency.value = 7500;

			this._compressor = this._audioCtx.createDynamicsCompressor();
			this._compressor.threshold.value = -24;
			this._compressor.knee.value = 24;
			this._compressor.ratio.value = 3.5;
			this._compressor.attack.value = 0.015;
			this._compressor.release.value = 0.25;

			this._masterGain = this._audioCtx.createGain();
			this._masterGain.gain.value = 1.0;

			this._analyser = this._audioCtx.createAnalyser();
			this._analyser.fftSize = 256;
			this._analyser.smoothingTimeConstant = 0.8;

			this._sourceNode.connect(this._lowFilter);
			this._lowFilter.connect(this._midFilter);
			this._midFilter.connect(this._highFilter);
			this.applySoundPresetNodes();

			if (this._audioCtx.state === 'suspended') {
				this._audioCtx.resume().catch(() => {});
			}
			return true;
		} catch (err) {
			console.warn('Web Audio preset chain skipped (using direct output):', err);
			return false;
		}
	}

	/**
	 * Updates Biquad filter decibel gains and soft-compressor routing to match `this.soundPreset`.
	 */
	applySoundPresetNodes() {
		if (
			!this._audioCtx ||
			!this._lowFilter ||
			!this._midFilter ||
			!this._highFilter ||
			!this._compressor ||
			!this._masterGain ||
			!this._analyser
		) {
			return;
		}

		const preset =
			SOUND_PRESETS.find((p) => p.id === this.soundPreset) || SOUND_PRESETS[0];
		const now = this._audioCtx.currentTime;

		this._lowFilter.gain.setTargetAtTime(preset.lowGainDb, now, 0.04);
		this._midFilter.gain.setTargetAtTime(preset.midGainDb, now, 0.04);
		this._highFilter.gain.setTargetAtTime(preset.highGainDb, now, 0.04);

		try {
			this._highFilter.disconnect();
			this._compressor.disconnect();
			this._masterGain.disconnect();
			this._analyser.disconnect();
		} catch {
			// Safe re-wire
		}

		if (preset.compress) {
			this._masterGain.gain.setTargetAtTime(1.12, now, 0.04);
			this._highFilter.connect(this._compressor);
			this._compressor.connect(this._masterGain);
		} else {
			this._masterGain.gain.setTargetAtTime(1.0, now, 0.04);
			this._highFilter.connect(this._masterGain);
		}

		this._masterGain.connect(this._analyser);
		this._analyser.connect(this._audioCtx.destination);
	}

	/**
	 * Selects one of the 4 consumer sound presets (`studio` | `vinyl` | `vocals` | `night`).
	 * @param {string} presetId
	 */
	setSoundPreset(presetId) {
		const valid = SOUND_PRESETS.find((p) => p.id === presetId);
		if (!valid) return;
		this.soundPreset = /** @type {any} */ (valid.id);
		this.persistAudioPrefs();
		if (this.soundPreset !== 'studio' || this._sourceNode) {
			if (this.ensureWebAudioGraph()) {
				this.applySoundPresetNodes();
			}
		}
	}

	/**
	 * Cycles to the next sound preset from toolbar / stage pill buttons.
	 */
	cycleSoundPreset() {
		const idx = SOUND_PRESETS.findIndex((p) => p.id === this.soundPreset);
		const next = SOUND_PRESETS[(idx + 1) % SOUND_PRESETS.length];
		this.setSoundPreset(next.id);
	}

	/**
	 * Sets playlist crossfade duration (`0`, `2`, `4`, or `6` seconds).
	 * Automatically bypassed inside sequential album runs and Rock Operas!
	 * @param {number} seconds
	 */
	setCrossfadeSeconds(seconds) {
		const clamped = [0, 2, 4, 6].includes(Number(seconds)) ? Number(seconds) : 0;
		this.crossfadeSeconds = clamped;
		this.persistAudioPrefs();
	}

	/**
	 * Fills `targetBins` (`Uint8Array`) with live `0..255` musical frequency-band
	 * magnitudes (`~55 Hz` bass through `~14.5 kHz` air) from the active song's
	 * Web Audio `AnalyserNode` (`returns false` only when Web Audio isn't active
	 * or if all bins are silent before CORS audio frames arrive).
	 * @param {Uint8Array} targetBins
	 * @returns {boolean}
	 */
	sampleVisualizerBins(targetBins) {
		if (!this._analyser || !this.isPlaying) return false;
		try {
			const freqCount = this._analyser.frequencyBinCount;
			const rawBins = new Uint8Array(freqCount);
			this._analyser.getByteFrequencyData(rawBins);

			const outCount = targetBins.length;
			const maxUsefulBin = Math.max(8, Math.floor(freqCount * 0.64)); // ~15 kHz ceiling
			let anyEnergy = false;
			for (let i = 0; i < outCount; i++) {
				// Logarithmic musical mapping so bass, mids, vocals, guitars, and hi-hats span all bars
				const t0 = i / outCount;
				const t1 = (i + 1) / outCount;
				const bStart = Math.max(1, Math.floor(Math.pow(maxUsefulBin, t0)));
				const bEnd = Math.max(bStart, Math.min(maxUsefulBin - 1, Math.floor(Math.pow(maxUsefulBin, t1))));
				let peak = 0;
				for (let b = bStart; b <= bEnd; b++) {
					if (rawBins[b] > peak) peak = rawBins[b];
				}
				targetBins[i] = peak;
				if (peak > 0) anyEnergy = true;
			}
			return anyEnergy;
		} catch {
			return false;
		}
	}

	/**
	 * Formats a numeric second value into an accessible `mm:ss` string.
	 * @param {number} totalSeconds
	 * @returns {string}
	 */
	formatTime(totalSeconds) {
		if (isNaN(totalSeconds) || totalSeconds < 0) return '0:00';
		const minutes = Math.floor(totalSeconds / 60);
		const seconds = Math.floor(totalSeconds % 60);
		return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
	}

	/**
	 * Initiates playback of the currently loaded track.
	 */
	play() {
		if (this.currentTrack.audioUrl) {
			this.isPlaying = true;
			this._playTrigger += 1;
			if (this.isStageOpen && this.useCorsAnonymous) {
				this.ensureWebAudioGraph();
			} else if (this._audioCtx && this._audioCtx.state === 'suspended') {
				this._audioCtx.resume().catch(() => {});
			}
			if (this.soundPreset !== 'studio' && this.useCorsAnonymous) {
				this.ensureWebAudioGraph();
			}
			if (this._audioElement) {
				if (this._audioElement.ended) {
					this._audioElement.currentTime = 0;
					this.currentTime = 0;
				}
				const playPromise = this._audioElement.play();
				if (playPromise !== undefined) {
					playPromise.catch((err) => {
						console.warn('Playback intercepted by browser autoplay policy:', err);
						this.isPlaying = false;
					});
				}
			}
			this.broadcastCompanionState();
		}
	}

	/**
	 * Pauses playback and saves exact resume position.
	 */
	pause() {
		this.isPlaying = false;
		if (this._audioElement && !this._audioElement.paused) {
			this._audioElement.pause();
		}
		this.saveSession();
		this.broadcastCompanionState();
	}

	/**
	 * Toggles between playing and paused states.
	 */
	togglePlay() {
		if (this.isPlaying && this._audioElement && !this._audioElement.paused) {
			this.pause();
		} else {
			this.play();
		}
	}

	/**
	 * Seeks directly to an absolute timestamp in seconds.
	 * @param {number} time
	 */
	seek(time) {
		const maxDur =
			this.duration ||
			(this._audioElement && !isNaN(this._audioElement.duration)
				? this._audioElement.duration
				: 0);
		const targetTime = maxDur > 0 ? Math.max(0, Math.min(maxDur, time)) : Math.max(0, time);
		this.currentTime = targetTime;
		if (this._audioElement) {
			this._audioElement.currentTime = targetTime;
		}
		this.saveSession();
	}

	/**
	 * Seeks forward or backward relative to the current timestamp.
	 * @param {number} offsetSeconds
	 */
	seekRelative(offsetSeconds) {
		this.seek(this.currentTime + offsetSeconds);
	}

	/**
	 * Sets the audio volume level (`0.0` to `1.0`).
	 * @param {number} level
	 */
	setVolume(level) {
		this.volume = Math.max(0, Math.min(1, level));
		if (this.volume > 0 && this.isMuted) {
			this.isMuted = false;
		}
		this.persistAudioPrefs();
	}

	/**
	 * Toggles audio mute state.
	 */
	toggleMute() {
		this.isMuted = !this.isMuted;
	}

	/**
	 * Toggles the expanded now-playing drawer (lore, lyrics, versions & queue).
	 */
	toggleExpanded() {
		this.isExpanded = !this.isExpanded;
	}

	/**
	 * Opens or closes the Full-Screen **Listening Stage** (`F11` / Stage pill).
	 * @param {boolean} [forceState]
	 */
	toggleStage(forceState) {
		this.isStageOpen = typeof forceState === 'boolean' ? forceState : !this.isStageOpen;
		if (this.isStageOpen && this.isPlaying && this.useCorsAnonymous) {
			this.ensureWebAudioGraph();
		}
	}

	/**
	 * Opens the Digital Liner-Notes Booklet modal for a given album (or current track's album).
	 * @param {any} albumData
	 */
	openBooklet(albumData) {
		this.bookletAlbum = albumData || null;
	}

	/**
	 * Called ~4x/sec from `Player.svelte`'s `ontimeupdate` handler:
	 *   1. Pre-buffers the upcoming song in the final 25 seconds for gapless transitions.
	 *   2. Applies smooth end-of-song fade-out ONLY when playlist crossfade is enabled
	 *      AND the upcoming song is NOT part of a sequential album or Rock Opera block!
	 *   3. Throttles `localStorage` session checkpoints every 5 seconds and broadcasts
	 *      synchronized lyric changes to RaggieSoft Book Reader!
	 *
	 * @param {number} newTime
	 */
	handleTimeTick(newTime) {
		this.currentTime = newTime;

		const remaining = this.duration > 0 ? this.duration - newTime : Infinity;
		const upcoming = this.peekUpcomingTrack();

		// 1. Pre-buffer upcoming audio stream in background so transition is instant
		if (upcoming?.audioUrl && remaining <= 25 && remaining > 0) {
			this.prebufferAudioUrl(upcoming.audioUrl);
		}

		// 2. Optional Playlist Crossfade ramp (strictly bypassed inside Rock Operas & contiguous album tracks!)
		if (
			this.crossfadeSeconds > 0 &&
			upcoming &&
			!this.isContiguousAlbumOrOperaPair(this.currentTrack, upcoming) &&
			this.duration > this.crossfadeSeconds * 2 &&
			remaining <= this.crossfadeSeconds &&
			remaining > 0.15
		) {
			this._fadeGainMultiplier = Math.max(0.08, remaining / this.crossfadeSeconds);
		} else if (!this._fadeInterval && this._fadeGainMultiplier !== 1) {
			this._fadeGainMultiplier = 1;
		}

		// 3. Throttled Continue-Listening checkpoint (every 5 seconds)
		const nowMs = Date.now();
		if (nowMs - this._lastSessionSaveMs >= 5000) {
			this._lastSessionSaveMs = nowMs;
			this.saveSession();
		}

		// 4. Broadcast live Now-Playing + active lyric line to Book Reader whenever cue changes
		this.broadcastCompanionState();
	}

	/**
	 * Returns `true` when `curr` and `next` belong to a contiguous album sequence
	 * or Rock Opera block where crossfading must be bypassed in favor of pure gapless flow.
	 * @param {any} curr
	 * @param {any} next
	 */
	isContiguousAlbumOrOperaPair(curr, next) {
		if (!curr || !next) return false;
		if (curr.isRockOpera || next.isRockOpera) return true;
		if (curr.rockOperaSetId && curr.rockOperaSetId === next.rockOperaSetId) return true;
		if (curr.radioBlockTitle && curr.radioBlockTitle === next.radioBlockTitle) return true;
		if (
			curr.albumSlug &&
			curr.albumSlug === next.albumSlug &&
			Number(curr.disc || 1) === Number(next.disc || 1) &&
			Number(next.track) === Number(curr.track) + 1 &&
			!this.isShuffle
		) {
			return true;
		}
		return false;
	}

	/**
	 * Peeks at the next sequential track in `queue` without mutating playback state.
	 */
	peekUpcomingTrack() {
		if (this.repeatMode === 'one' || this.isShuffle) return null;
		if (this.hasNext) {
			return this.queue[this.currentIndex + 1] || null;
		}
		if (this.repeatMode === 'all' && this.queue.length > 0) {
			return this.queue[0] || null;
		}
		return null;
	}

	/**
	 * Warms the browser's HTTP / Service Worker cache for `nextUrl` in an off-DOM
	 * `Audio` element (strictly client-side so SSR HTML keeps `<audio preload="none">`).
	 * @param {string} nextUrl
	 */
	prebufferAudioUrl(nextUrl) {
		if (typeof window === 'undefined' || !nextUrl || this._prebufferedUrl === nextUrl) {
			return;
		}
		this._prebufferedUrl = nextUrl;
		try {
			if (!this._preloadAudio) {
				this._preloadAudio = new Audio();
				this._preloadAudio.preload = 'auto';
				this._preloadAudio.volume = 0;
			}
			this._preloadAudio.src = nextUrl;
			this._preloadAudio.load();
		} catch {
			// Non-fatal
		}
	}

	/**
	 * Gently ramps `_fadeGainMultiplier` back to `1.0` at the start of a crossfaded playlist track.
	 * @param {any} prevTrack
	 * @param {any} nextTrack
	 */
	startCrossfadeInIfNeeded(prevTrack, nextTrack) {
		if (this._fadeInterval) {
			clearInterval(this._fadeInterval);
			this._fadeInterval = null;
		}
		if (
			this.crossfadeSeconds <= 0 ||
			!prevTrack?.id ||
			this.isContiguousAlbumOrOperaPair(prevTrack, nextTrack)
		) {
			this._fadeGainMultiplier = 1;
			return;
		}

		this._fadeGainMultiplier = 0.15;
		const steps = Math.max(8, this.crossfadeSeconds * 10);
		const stepMs = (this.crossfadeSeconds * 1000) / steps;
		let count = 0;
		this._fadeInterval = setInterval(() => {
			count += 1;
			this._fadeGainMultiplier = Math.min(1, 0.15 + (0.85 * count) / steps);
			if (count >= steps) {
				this._fadeGainMultiplier = 1;
				clearInterval(this._fadeInterval);
				this._fadeInterval = null;
			}
		}, stepMs);
	}

	/**
	 * Sends deduplicated Now-Playing + lyric cue updates to Book Reader (`BroadcastChannel` + `WebView2`).
	 */
	broadcastCompanionState() {
		if (!this.currentTrack?.title) return;
		const lyricText = this.activeCue?.text ? this.activeCue.text.replace(/\s+/g, ' ').trim() : '';
		const key = `${this.currentTrack.id}|${this.isPlaying}|${lyricText}`;
		if (key === this._lastBroadcastKey) return;
		this._lastBroadcastKey = key;

		listenerVault.broadcastNowPlayingTelemetry({
			title: this.currentTrack.title,
			artist: this.currentTrack.artist,
			album: this.currentTrack.album,
			artistSlug: this.currentTrack.artistSlug,
			albumSlug: this.currentTrack.albumSlug,
			lyric: lyricText,
			positionLabel: `${this.formattedCurrentTime} / ${this.formattedDuration}`,
			isPlaying: this.isPlaying
		});
	}

	/**
	 * Displays a gentle notice when a song continues playing across album boundaries by matching ISRC.
	 * @param {any} track
	 */
	notifySameSong(track) {
		if (this._isrcNoticeTimeout) {
			clearTimeout(this._isrcNoticeTimeout);
		}
		this.isrcNotice = {
			message: `Same recording • Continuing playback on "${track.album || 'new album'}"`,
			title: track.title,
			album: track.album || '',
			isrc: track.isrc
		};
		this._isrcNoticeTimeout = setTimeout(() => {
			this.isrcNotice = null;
			this._isrcNoticeTimeout = null;
		}, 4500);
	}

	dismissIsrcNotice() {
		this.isrcNotice = null;
		if (this._isrcNoticeTimeout) {
			clearTimeout(this._isrcNoticeTimeout);
			this._isrcNoticeTimeout = null;
		}
	}

	/**
	 * Pins decoded `HTMLImageElement` instances for the active song's `stageMedia`
	 * Story Cinema plates in memory (`Map<url, HTMLImageElement>`, capped at 32 items)
	 * so every scene transition during playback is 100% instantaneous with zero
	 * network fetch delay or mid-song bitmap cache eviction!
	 *
	 * @type {Map<string, HTMLImageElement>}
	 */
	_stageImageCache = new Map();

	/**
	 * Eagerly downloads and decodes every Story Cinema image/poster URL up front.
	 * @param {Array<{ kind?: string, src?: string, poster?: string }> | null | undefined} cues
	 */
	precacheStageMedia(cues) {
		if (typeof window === 'undefined' || !Array.isArray(cues) || cues.length === 0) return;
		for (const cue of cues) {
			const urls = [];
			if (cue?.kind !== 'video' && cue?.src) urls.push(cue.src);
			if (cue?.poster) urls.push(cue.poster);
			for (const url of urls) {
				if (!url || this._stageImageCache.has(url)) continue;
				if (this._stageImageCache.size >= 64) {
					const oldestKey = this._stageImageCache.keys().next().value;
					if (oldestKey) this._stageImageCache.delete(oldestKey);
				}
				const img = new Image();
				img.decoding = 'async';
				img.src = url;
				this._stageImageCache.set(url, img);
				if (typeof img.decode === 'function') {
					img.decode().catch(() => {});
				}
			}
		}
	}

	/**
	 * Loads an individual track and optionally begins playback (preserving ISRC continuity!).
	 * @param {any} track
	 * @param {boolean} [autoPlay=true]
	 * @param {boolean} [forceRestart=false]
	 */
	loadTrack(track, autoPlay = true, forceRestart = false) {
		const previousSnapshot = this.currentTrack?.id ? { ...this.currentTrack } : null;
		const currentIsrc = (this.currentTrack.isrc || '').trim().toUpperCase();
		const targetIsrc = (track.isrc || '').trim().toUpperCase();
		const isSameAudioUrl = Boolean(
			this.currentTrack.audioUrl && track.audioUrl && this.currentTrack.audioUrl === track.audioUrl
		);

		const isSameSongByIsrc = Boolean(
			!forceRestart &&
				currentIsrc &&
				targetIsrc &&
				currentIsrc === targetIsrc &&
				(this.currentTrack.audioUrl || this.currentTime > 0) &&
				!(this._audioElement && this._audioElement.ended)
		);

		if (isSameSongByIsrc) {
			const previousAlbum = this.currentTrack.album;
			const isDifferentAlbum = track.album && track.album !== previousAlbum;

			this.currentTrack.id = track.id || this.currentTrack.id;
			this.currentTrack.fileName = track.fileName || this.currentTrack.fileName || '';
			this.currentTrack.title = track.title || this.currentTrack.title;
			this.currentTrack.slug = track.slug || this.currentTrack.slug || '';
			this.currentTrack.version = track.version ?? this.currentTrack.version ?? '';
			this.currentTrack.artist = track.artist || this.currentTrack.artist;
			this.currentTrack.artistSlug = track.artistSlug || this.currentTrack.artistSlug;
			this.currentTrack.artistLogo = track.artistLogo || this.currentTrack.artistLogo || '';
			this.currentTrack.artistLoreUrl =
				track.artistLoreUrl ?? this.currentTrack.artistLoreUrl ?? '';
			this.currentTrack.album = track.album || this.currentTrack.album;
			this.currentTrack.albumSlug = track.albumSlug || this.currentTrack.albumSlug;
			this.currentTrack.loreUrl = track.loreUrl ?? '';
			this.currentTrack.artwork = track.artwork || this.currentTrack.artwork;
			this.currentTrack.socialPreview = track.socialPreview || this.currentTrack.socialPreview;
			this.currentTrack.disc = track.disc || 1;
			this.currentTrack.track = track.track || 1;
			this.currentTrack.year = track.year || this.currentTrack.year;
			this.currentTrack.temporalCoverage =
				track.temporalCoverage || this.currentTrack.temporalCoverage;
			this.currentTrack.loreNote = track.loreNote || this.currentTrack.loreNote;
			this.currentTrack.loreNoteHtml = track.loreNoteHtml || this.currentTrack.loreNoteHtml || '';
			this.currentTrack.lyrics = track.lyrics || this.currentTrack.lyrics;
			this.currentTrack.lyricsHtml = track.lyricsHtml || this.currentTrack.lyricsHtml || '';
			this.currentTrack.isrc = targetIsrc;
			this.currentTrack.legacyTier = track.legacyTier || this.currentTrack.legacyTier;
			this.currentTrack.spotifyId = track.spotifyId || '';
			this.currentTrack.appleId = track.appleId || '';
			this.currentTrack.amazonId = track.amazonId || '';
			this.currentTrack.youtubeId = track.youtubeId || '';
			this.currentTrack.storeStandardUrl = track.storeStandardUrl || '';
			this.currentTrack.storeAudiophileUrl = track.storeAudiophileUrl || '';
			this.currentTrack.dspExempt = Boolean(track.dspExempt);
			this.currentTrack.dspNotice = track.dspNotice || '';
			this.currentTrack.publisherBadge = track.publisherBadge || '';
			this.currentTrack.hasCustomStageProduction = Boolean(track.hasCustomStageProduction);
			if (Array.isArray(track.stageMedia) && track.stageMedia.length > 0) {
				this.currentTrack.stageMedia = track.stageMedia;
				this.precacheStageMedia(track.stageMedia);
			}

			if (!this.hasActiveExternalSupportLinks(this.currentTrack)) {
				this.showDspNudgeBanner = false;
			}
			if (!this.currentTrack.audioUrl && track.audioUrl) {
				this.currentTrack.audioUrl = track.audioUrl;
			}
			if (track.vttUrl && track.vttUrl !== this.currentTrack.vttUrl) {
				this.currentTrack.vttUrl = track.vttUrl;
				this.fetchVttCues(track.vttUrl);
			}
			if (autoPlay) {
				this.play();
			}
			if (isDifferentAlbum) {
				this.notifySameSong(track);
			}
			this.saveSession();
			this.broadcastCompanionState();
			return;
		}

		// Reset CORS fallback flag on fresh track load
		this.corsSafeMode = false;

		this.currentTrack = {
			id: track.id || '',
			slug: track.slug || '',
			fileName: track.fileName || '',
			title: track.title || 'Unknown Title',
			version: track.version || '',
			artist: track.artist || 'Unknown Artist',
			artistSlug: track.artistSlug || '',
			artistLogo: track.artistLogo || '',
			artistLoreUrl: track.artistLoreUrl || '',
			album: track.album || 'Unknown Album',
			albumSlug: track.albumSlug || '',
			loreUrl: track.loreUrl || '',
			artwork: track.artwork || '',
			socialPreview: track.socialPreview || '',
			audioUrl: track.audioUrl || '',
			vttUrl: track.vttUrl || '',
			loreNote: track.loreNote || '',
			loreNoteHtml: track.loreNoteHtml || '',
			lyrics: track.lyrics || '',
			lyricsHtml: track.lyricsHtml || '',
			year: track.year || '',
			temporalCoverage: track.temporalCoverage || '',
			disc: track.disc || 1,
			track: track.track || 1,
			duration: track.duration || '',
			isrc: track.isrc || '',
			legacyTier: track.legacyTier || '',
			spotifyId: track.spotifyId || '',
			appleId: track.appleId || '',
			amazonId: track.amazonId || '',
			youtubeId: track.youtubeId || '',
			storeStandardUrl: track.storeStandardUrl || '',
			storeAudiophileUrl: track.storeAudiophileUrl || '',
			dspExempt: Boolean(track.dspExempt),
			dspNotice: track.dspNotice || '',
			radioBlockTitle: track.radioBlockTitle || '',
			isRockOpera: Boolean(track.isRockOpera),
			rockOperaSetId: track.rockOperaSetId || '',
			publisherBadge: track.publisherBadge || '',
			hasCustomStageProduction: Boolean(track.hasCustomStageProduction),
			stageMedia: Array.isArray(track.stageMedia) ? track.stageMedia : []
		};

		if (!this.hasActiveExternalSupportLinks(this.currentTrack)) {
			this.showDspNudgeBanner = false;
		}

		this.currentTime = 0;
		if (!isSameAudioUrl) {
			this.duration = 0;
		}
		this.error = null;
		this.cues = [];

		if (this._audioElement && isSameAudioUrl) {
			this._audioElement.currentTime = 0;
		}

		if (this.currentTrack.stageMedia.length > 0) {
			this.precacheStageMedia(this.currentTrack.stageMedia);
		}

		if (track.vttUrl) {
			this.fetchVttCues(track.vttUrl);
		}

		if (autoPlay) {
			if (this.isStageOpen && this.useCorsAnonymous) {
				this.ensureWebAudioGraph();
			}
			this.startCrossfadeInIfNeeded(previousSnapshot, this.currentTrack);
			this.isPlaying = true;
			this._playTrigger += 1;
			if (this._audioElement && isSameAudioUrl) {
				const playPromise = this._audioElement.play();
				if (playPromise !== undefined) {
					playPromise.catch((err) => {
						console.warn('Playback intercepted by browser autoplay policy:', err);
						this.isPlaying = false;
					});
				}
			}
		} else {
			this._fadeGainMultiplier = 1;
		}

		this.saveSession();
		this.broadcastCompanionState();
	}

	/**
	 * Checks whether a track's parent album has active DSP streaming links or store links.
	 * @param {any} track
	 * @returns {boolean}
	 */
	hasActiveExternalSupportLinks(track = this.currentTrack) {
		if (!track) return false;
		const hasDsp =
			!track.dspExempt &&
			Boolean(
				(track.spotifyId && track.spotifyId.trim()) ||
					(track.appleId && track.appleId.trim()) ||
					(track.amazonId && track.amazonId.trim()) ||
					(track.youtubeId && track.youtubeId.trim())
			);
		const hasStore = Boolean(
			(track.storeStandardUrl && track.storeStandardUrl.trim()) ||
				(track.storeAudiophileUrl && track.storeAudiophileUrl.trim())
		);
		return hasDsp || hasStore;
	}

	dismissDspNudge(permanent = false) {
		this.showDspNudgeBanner = false;
		dspManager.dismissPlayerNudge(permanent);
	}

	/**
	 * Loads a sequence of tracks into `queue` and starts at `startIndex`.
	 * @param {Array<any>} trackList
	 * @param {number} [startIndex=0]
	 * @param {boolean} [autoPlay=true]
	 */
	loadQueue(trackList, startIndex = 0, autoPlay = true) {
		this.queue = [...trackList];
		this.currentIndex = startIndex;
		if (trackList[startIndex]) {
			this.loadTrack(trackList[startIndex], autoPlay);
		}
	}

	/**
	 * Inserts `track` immediately after the currently playing track ("Play Next").
	 * @param {any} track
	 */
	playNextInQueue(track) {
		if (!track) return;
		if (this.queue.length === 0 || this.currentIndex < 0) {
			this.loadQueue([track], 0, false);
			return;
		}
		const insertAt = this.currentIndex + 1;
		this.queue = [
			...this.queue.slice(0, insertAt),
			track,
			...this.queue.slice(insertAt)
		];
	}

	/**
	 * Appends `track` to the end of the active playback queue.
	 * @param {any} track
	 */
	appendToQueue(track) {
		if (!track) return;
		if (this.queue.length === 0 || this.currentIndex < 0) {
			this.loadQueue([track], 0, false);
			return;
		}
		this.queue = [...this.queue, track];
	}

	/**
	 * Removes a track at `index` from the active queue while keeping `currentIndex` aligned.
	 * @param {number} index
	 */
	removeFromQueue(index) {
		if (index < 0 || index >= this.queue.length || index === this.currentIndex) return;
		const nextQueue = this.queue.filter((_, idx) => idx !== index);
		if (index < this.currentIndex) {
			this.currentIndex -= 1;
		}
		this.queue = nextQueue;
		this.saveSession();
	}

	/**
	 * Moves a queued song up or down inside the Queue Drawer.
	 * @param {number} fromIndex
	 * @param {number} toIndex
	 */
	moveQueueItem(fromIndex, toIndex) {
		if (
			fromIndex < 0 ||
			toIndex < 0 ||
			fromIndex >= this.queue.length ||
			toIndex >= this.queue.length ||
			fromIndex === toIndex
		) {
			return;
		}
		const copy = [...this.queue];
		const [moved] = copy.splice(fromIndex, 1);
		copy.splice(toIndex, 0, moved);

		if (this.currentIndex === fromIndex) {
			this.currentIndex = toIndex;
		} else if (fromIndex < this.currentIndex && toIndex >= this.currentIndex) {
			this.currentIndex -= 1;
		} else if (fromIndex > this.currentIndex && toIndex <= this.currentIndex) {
			this.currentIndex += 1;
		}
		this.queue = copy;
		this.saveSession();
	}

	/**
	 * Advances playback to the next track in the queue.
	 */
	next() {
		if (this.isShuffle && this.queue.length > 1) {
			let nextIdx = Math.floor(Math.random() * this.queue.length);
			if (nextIdx === this.currentIndex) {
				nextIdx = (this.currentIndex + 1) % this.queue.length;
			}
			this.currentIndex = nextIdx;
			this.loadTrack(this.queue[this.currentIndex], true, true);
		} else if (this.hasNext) {
			this.currentIndex += 1;
			this.loadTrack(this.queue[this.currentIndex], true, true);
		} else if (this.repeatMode === 'all' && this.queue.length > 0) {
			this.currentIndex = 0;
			this.loadTrack(this.queue[0], true, true);
		} else if (this.repeatMode === 'one' && this.currentTrack.audioUrl) {
			this.seek(0);
			this.play();
		}
	}

	/**
	 * Steps back to the previous track, or restarts the current track if > 3 seconds in.
	 */
	prev() {
		if (this.currentTime > 3) {
			this.seek(0);
			if (this.isPlaying) {
				this.play();
			}
		} else if (this.hasPrevious) {
			this.currentIndex -= 1;
			this.loadTrack(this.queue[this.currentIndex], true, true);
		} else {
			this.seek(0);
			if (this.isPlaying) {
				this.play();
			}
		}
	}

	/**
	 * Called automatically when the HTML5 `<audio>` element finishes a song.
	 */
	onTrackEnded() {
		this._fadeGainMultiplier = 1;
		if (this.hasActiveExternalSupportLinks(this.currentTrack) && dspManager.canShowPlayerNudge) {
			this.showDspNudgeBanner = true;
		}

		if (this.repeatMode === 'one') {
			this.seek(0);
			this.play();
		} else if (this.hasNext || (this.isShuffle && this.queue.length > 1)) {
			this.next();
		} else if (this.repeatMode === 'all' && this.queue.length > 0) {
			this.currentIndex = 0;
			this.loadTrack(this.queue[0], true, true);
		} else if (this.repeatMode === 'all' && this.currentTrack.audioUrl) {
			this.seek(0);
			this.play();
		} else {
			this.isPlaying = false;
			this.seek(0);
			this.broadcastCompanionState();
		}
	}

	/**
	 * Politely releases active audio playback when an Album Micro-Installer updates files on Windows.
	 * @param {string} [artistSlug]
	 * @param {string} [albumSlug]
	 */
	releaseAudioLock(artistSlug = '', albumSlug = '') {
		if (
			artistSlug &&
			albumSlug &&
			(this.currentTrack.artistSlug !== artistSlug || this.currentTrack.albumSlug !== albumSlug)
		) {
			return;
		}
		this.pause();
		if (this._audioElement) {
			this._audioElement.removeAttribute('src');
			this._audioElement.load();
		}
	}

	toggleShuffle() {
		this.isShuffle = !this.isShuffle;
	}

	toggleRepeat() {
		if (this.repeatMode === 'none') this.repeatMode = 'all';
		else if (this.repeatMode === 'all') this.repeatMode = 'one';
		else this.repeatMode = 'none';

		if (
			this.repeatMode !== 'none' &&
			this.currentTrack.audioUrl &&
			this._audioElement &&
			(this._audioElement.ended || (this.isPlaying && this._audioElement.paused))
		) {
			this.seek(0);
			this.play();
		}
	}

	/**
	 * Adjusts playback speed (`0.5x` to `2.0x`).
	 * @param {number} rate
	 */
	setPlaybackRate(rate) {
		this.playbackRate = Math.max(0.5, Math.min(2.0, rate));
	}

	/**
	 * Sets an in-app sleep timer in minutes (`null` to turn off).
	 * @param {number | null} minutes
	 */
	setSleepTimer(minutes) {
		if (this._sleepTimeout) {
			clearTimeout(this._sleepTimeout);
			this._sleepTimeout = null;
		}
		if (!minutes || minutes <= 0) {
			this.sleepTimerMinutes = null;
			this.sleepTimerEnd = null;
			return;
		}
		this.sleepTimerMinutes = minutes;
		this.sleepTimerEnd = Date.now() + minutes * 60 * 1000;
		this._sleepTimeout = setTimeout(
			() => {
				this.pause();
				this.sleepTimerMinutes = null;
				this.sleepTimerEnd = null;
			},
			minutes * 60 * 1000
		);
	}

	/**
	 * Cycles cozy Sleep Timer presets (`Off -> 15m -> 30m -> 45m -> 60m -> Off`).
	 */
	cycleSleepTimer() {
		const steps = [null, 15, 30, 45, 60];
		const idx = steps.indexOf(this.sleepTimerMinutes);
		const nextVal = steps[(idx + 1) % steps.length];
		this.setSleepTimer(nextVal);
	}

	saveSession() {
		if (typeof window === 'undefined' || !this.currentTrack.id) return;
		try {
			const session = {
				track: this.currentTrack,
				time: this.currentTime,
				queue: this.queue.slice(0, 120),
				currentIndex: this.currentIndex,
				volume: this.volume,
				updatedAt: Date.now()
			};
			localStorage.setItem('raggiesoft-music-last-session', JSON.stringify(session));
			this.hasSavedSession = true;
		} catch {
			// localStorage full or restricted
		}
	}

	getSavedSession() {
		if (typeof window === 'undefined') return null;
		try {
			const raw = localStorage.getItem('raggiesoft-music-last-session');
			return raw ? JSON.parse(raw) : null;
		} catch {
			return null;
		}
	}

	/**
	 * Resumes playback from the saved session ("Continue Listening").
	 * @param {boolean} [autoStart=true]
	 * @returns {boolean}
	 */
	resumeLastSession(autoStart = true) {
		const session = this.getSavedSession();
		if (!session || !session.track || !session.track.audioUrl) return false;
		if (Array.isArray(session.queue) && session.queue.length > 0) {
			this.queue = session.queue;
			this.currentIndex = session.currentIndex >= 0 ? session.currentIndex : 0;
		}
		this.loadTrack(session.track, autoStart);
		if (session.time > 0) {
			setTimeout(() => this.seek(session.time), 80);
		}
		return true;
	}

	checkSavedSession() {
		const session = this.getSavedSession();
		this.hasSavedSession = Boolean(session && session.track && session.track.audioUrl);
		return session;
	}

	/**
	 * Fetches and parses synchronized lyric cues from a `.vtt` URL.
	 * @param {string} url
	 */
	async fetchVttCues(url) {
		try {
			const res = await fetch(url);
			if (!res.ok) return;
			const text = await res.text();
			this.cues = this.parseVtt(text);
		} catch (e) {
			console.warn('Could not load synchronized lyrics:', e);
		}
	}

	/**
	 * Parses synchronized lyric timing cues into `[{ start, end, text }]`.
	 * @param {string} vttText
	 * @returns {Array<{ start: number, end: number, text: string }>}
	 */
	parseVtt(vttText) {
		const lines = vttText.split(/\r?\n/);
		const cues = [];
		const timeRegex =
			/(?:(\d+):)?(\d{2}):(\d{2})\.(\d{3})\s*-->\s*(?:(\d+):)?(\d{2}):(\d{2})\.(\d{3})/;

		for (let i = 0; i < lines.length; i++) {
			const match = lines[i].match(timeRegex);
			if (match) {
				const startHours = parseInt(match[1] || '0', 10);
				const startMins = parseInt(match[2], 10);
				const startSecs = parseInt(match[3], 10);
				const startMs = parseInt(match[4], 10);
				const start = startHours * 3600 + startMins * 60 + startSecs + startMs / 1000;

				const endHours = parseInt(match[5] || '0', 10);
				const endMins = parseInt(match[6], 10);
				const endSecs = parseInt(match[7], 10);
				const endMs = parseInt(match[8], 10);
				const end = endHours * 3600 + endMins * 60 + endSecs + endMs / 1000;

				let text = '';
				i++;
				while (i < lines.length && lines[i].trim() !== '') {
					text += (text ? '\n' : '') + lines[i].trim();
					i++;
				}
				cues.push({ start, end, text });
			}
		}
		return cues;
	}
}

export const player = new AudioPlayer();
