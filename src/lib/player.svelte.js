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
 *     4. Adaptive 320 kbps High-Quality & 128 kbps Data-Saver Streaming:
 *        Streams 320 kbps CBR (`hq-mp3/`) by default on Wi-Fi and desktop,
 *        automatically steps down to 128 kbps (`web-mp3/`) on cellular, metered,
 *        hotspot, or stalling connections in `Auto` mode, supports instant
 *        millisecond-accurate mid-song quality switching, and falls back
 *        transparently to `web-mp3/` if any `hq-mp3/` file is unavailable!
 * ============================================================================
 */

import { dspManager } from './dspPreference.svelte.js';
import { musicI18n } from './i18n.svelte.js';
import { listenerVault } from './listenerVault.svelte.js';
import { offlineAudioManager } from './offlineAudio.svelte.js';
import {
	playlistManager,
	getCuratedPlaylistBySlug,
	getArtistStudioPlaylist,
	getNovelSoundtracks,
	STUDIO_PLAYLIST_PREFIX
} from './playlists.svelte.js';
import { allAlbums, formatAlbumQueue } from './data/musicData.js';

const AUDIO_PREFS_STORAGE_KEY = 'engine_room_audio_prefs_v1';
const QUEUE_BOOKMARKS_STORAGE_KEY = 'engine_room_queue_bookmarks_v1';
const LISTENING_HISTORY_STORAGE_KEY = 'engine_room_listening_history_v1';

/**
 * Consumer-friendly 4-mode audio streaming quality choices shared in lockstep across
 * Apple (`Engine Room v0.2`), Web PWA (`music.raggiesoft.com`), and Windows (`ListeningRoom.exe`):
 *   - Base Free Tier (`saver`): 128 kbps MP3 (`web-mp3/`) — always free to stream & download (.zip) under CC BY-SA 4.0.
 *   - Unlocked Studio Tiers (`auto`, `high`, `lossless`): 320 kbps MP3 (`hq-mp3/`) and Apple Lossless (`alac-m4a/`),
 *     unlocked per album (via Album Vault purchase) or catalog-wide (via Studio Pass).
 */
export const STREAMING_QUALITY_MODES = [
	{
		id: 'saver',
		label: 'Standard Free (128 kbps MP3)',
		shortLabel: '128k Free',
		badgeLabel: '128 kbps',
		requiresUnlock: false,
		description:
			'Free full-length 128 kbps MP3 streaming (~1 MB per minute) across every finished song under CC BY-SA 4.0.'
	},
	{
		id: 'auto',
		label: 'Auto Studio (320 kbps Wi-Fi / 128 kbps Cellular)',
		shortLabel: 'Auto 320k',
		badgeLabel: 'Auto 320k',
		requiresUnlock: true,
		description:
			'Streams 320 kbps High Quality on Wi-Fi and desktop for unlocked albums, stepping down to 128 kbps on metered cellular links.'
	},
	{
		id: 'high',
		label: 'High Quality (320 kbps MP3)',
		shortLabel: '320k HQ',
		badgeLabel: '320 kbps',
		requiresUnlock: true,
		description:
			'Full 320 kbps studio MP3 detail (~2.4 MB per minute) on unlocked albums and Studio Pass releases.'
	},
	{
		id: 'lossless',
		label: 'Apple Lossless (ALAC)',
		shortLabel: 'Lossless',
		badgeLabel: 'Lossless',
		requiresUnlock: true,
		description:
			'Bit-for-bit Apple Lossless (.m4a) studio master audio on unlocked albums and Studio Pass releases (falls back to 320 kbps MP3 if unsupported by browser).'
	}
];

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

/**
 * User-configurable Story Cinema launch behavior shared across Web, Installed PWA,
 * Windows Desktop, and Apple apps (`'auto'` = Full Screen on iPad/Tablet, Mac & Desktop;
 * `'fullscreen'` = Always Full Screen including iPhone & mobile; `'docked'` = Split View).
 */
export const STORY_CINEMA_LAUNCH_MODES = [
	{
		id: 'auto',
		label: 'Full Screen on iPad, Tablet & Desktop (Default)',
		shortLabel: 'Tablet & Desktop',
		description:
			'Opens Story Cinema straight into edge-to-edge Full-Screen Theater on iPad, tablets, Mac, and Windows, and opens in Portrait on phones until rotated sideways.'
	},
	{
		id: 'fullscreen',
		label: 'Always Open in Full Screen (Including iPhone & Mobile)',
		shortLabel: 'Always Full Screen',
		description:
			'Opens every Story Cinema song and multi-chapter feature straight into Full-Screen Theater with Closed Captions on all devices, including iPhone and mobile.'
	},
	{
		id: 'docked',
		label: 'Open in Split View with Sing-Along Lyrics',
		shortLabel: 'Split View',
		description:
			'Opens Story Cinema alongside live Sing-Along Lyrics first so you can expand to Full Screen manually whenever you choose.'
	}
];

/**
 * Minimum silent / instrumental gap (in seconds) before an upcoming sung line
 * that triggers Apple Music-style `. .. ...` vocal-pause countdown dots.
 * Brief `< 3.0s` natural breaths between consecutive lines hold the just-sung
 * line steady instead so sing-along focus never flickers off mid-verse!
 */
export const VOCAL_PAUSE_GAP_THRESHOLD_SEC = 3.0;

/**
 * @typedef {Object} SyncedLyricTimelineItem
 * @property {string} id - Stable DOM-safe row ID (`'cue-1'`, `'pause-intro'`, `'pause-before-35'`)
 * @property {'lyric' | 'pause'} kind - `'lyric'` = sung/spoken line, `'pause'` = active-only `. .. ...` break before upcoming vocals
 * @property {number} cueIndex - Index in raw `cues` (`-1` for vocal-pause rows)
 * @property {number} start - Active slice start timestamp in seconds
 * @property {number} end - Active slice end timestamp in seconds
 * @property {number} seekTime - Exact timestamp jumped to when the listener clicks this row
 * @property {number} pauseWindowStart - Start of the full contiguous non-vocal break (`0%` of `. .. ...`)
 * @property {number} pauseWindowEnd - Exact timestamp when the next vocal line begins (`100%` of `. .. ...`)
 * @property {string} text - Raw lyric text (`''` on vocal-pause rows)
 */

/**
 * @typedef {Object} SyncedLyricPlaybackState
 * @property {number} activeIndex - Active index inside `timeline` (`-1` when idle)
 * @property {SyncedLyricTimelineItem | null} activeItem - Active timeline entry (`null` when idle)
 * @property {number} upcomingVocalIndex - Next `'lyric'` index inside `timeline` (`-1` if none remain)
 * @property {SyncedLyricTimelineItem | null} upcomingVocalItem - Next `'lyric'` entry (`null` if none remain)
 * @property {boolean} isVocalPause - `true` whenever playback sits inside an instrumental break before vocals
 * @property {number} pauseProgress - Normalized `0..1` progress across the entire vocal break
 * @property {number} activeDotCount - Discrete Apple Music dot stage (`1` = `.`, `2` = `..`, `3` = `...`, `0` when inactive)
 * @property {number} activeDotIndex - Currently counting dot index (`0`, `1`, or `2`; `-1` when inactive)
 * @property {[number, number, number]} dotFills - Smooth `0..1` fill ratios for each of the 3 dots
 * @property {boolean} isImminentVocalEntry - `true` during the final `1.5s` right before vocals resume
 * @property {number} remainingPauseSeconds - Seconds remaining until the next vocal line starts
 */

/**
 * Returns `true` when a timed cue is a pure `[Bracketed]` instrumental/musical marker
 * (such as `[Guitar Solo]` or `[Instrumental Intro: ...]`) rather than sung or spoken words.
 *
 * Plain-English Guardrails:
 *   - Must start with `[` and end with `]` with no unbracketed words outside.
 *   - Excludes spoken dialogue samples, quoted lyrics (`"..."`), vocal ad-libs, and
 *     wordless vocalizations so singers never miss real vocal moments!
 *
 * @param {string} rawText
 * @returns {boolean}
 */
export function isInstrumentalBreakCue(rawText) {
	const trimmed = String(rawText || '').trim();
	if (!/^\[[^[\]]+\]$/.test(trimmed)) return false;
	const inner = trimmed.slice(1, -1).trim();
	if (!inner) return false;
	if (/["“”]|(\b(spoken|vocal ad-libs?|vocalizations?|relay operator)\b)/i.test(inner)) {
		return false;
	}
	return true;
}

/**
 * Strips outer `[` and `]` brackets from an instrumental cue so UI labels read cleanly
 * (for example, `"[Guitar Solo]"` -> `"Guitar Solo"`).
 *
 * @param {string} rawText
 * @returns {string}
 */
export function cleanInstrumentalLabel(rawText) {
	return String(rawText || '')
		.trim()
		.replace(/^\[+/, '')
		.replace(/\]+$/, '')
		.trim();
}

/**
 * Transforms raw `.vtt` cues (`[{ start, end, text }]`) into a pure Apple Music-style
 * sing-along timeline:
 *   1. Keeps ONLY real sung/spoken vocal lines (`kind: 'lyric'`) — zero stage-direction
 *      text (`[Instrumental Intro]`, `[Guitar Solo]`, `[Outro]`, etc.) ever appears in
 *      the synced karaoke list!
 *   2. Inserts a single active-only, text-free `. .. ...` vocal-pause slot (`kind: 'pause'`)
 *      before any vocal line preceded by either one or more instrumental cues OR an
 *      untimed `>= 3.0s` instrumental break, spanning the full non-vocal window
 *      `[prevVocalEnd, nextVocalStart]`.
 *   3. Omits trailing `[Outro]` markers after the final vocal line (and returns `[]` on
 *      purely instrumental recordings so Stage View shows its clean instrumental state).
 *
 * @param {Array<{ start: number, end: number, text: string }>} cues
 * @returns {Array<SyncedLyricTimelineItem>}
 */
export function buildSyncedLyricTimeline(cues) {
	if (!Array.isArray(cues) || cues.length === 0) return [];

	/** @type {number[]} */
	const vocalIndices = [];
	for (let i = 0; i < cues.length; i++) {
		if (!isInstrumentalBreakCue(cues[i].text)) {
			vocalIndices.push(i);
		}
	}

	if (vocalIndices.length === 0) {
		return [];
	}

	/** @type {Array<SyncedLyricTimelineItem>} */
	const timeline = [];

	for (let k = 0; k < vocalIndices.length; k++) {
		const cueIdx = vocalIndices[k];
		const cue = cues[cueIdx];
		const prevVocalCueIdx = k > 0 ? vocalIndices[k - 1] : -1;
		const prevVocalEnd = prevVocalCueIdx >= 0 ? cues[prevVocalCueIdx].end : 0;
		const hasExplicitInstrumentalBetween = k === 0 ? cueIdx > 0 : cueIdx > prevVocalCueIdx + 1;
		const gapDuration = cue.start - prevVocalEnd;

		if (
			gapDuration > 0.1 &&
			(hasExplicitInstrumentalBetween || gapDuration >= VOCAL_PAUSE_GAP_THRESHOLD_SEC)
		) {
			timeline.push({
				id: k === 0 ? 'pause-intro' : `pause-before-${cueIdx}`,
				kind: 'pause',
				cueIndex: -1,
				start: prevVocalEnd,
				end: cue.start,
				seekTime: prevVocalEnd,
				pauseWindowStart: prevVocalEnd,
				pauseWindowEnd: cue.start,
				text: ''
			});
		}

		timeline.push({
			id: `cue-${cueIdx}`,
			kind: 'lyric',
			cueIndex: cueIdx,
			start: cue.start,
			end: cue.end,
			seekTime: cue.start,
			pauseWindowStart: cue.start,
			pauseWindowEnd: cue.end,
			text: cue.text
		});
	}

	return timeline;
}

/**
 * Evaluates the live sing-along playback state at `currentTime`, including:
 *   - Active lyric or vocal-pause entry (with `< 3.0s` breath hold between consecutive lyrics),
 *   - Next upcoming vocal line (for "Up Next" readiness brightening), and
 *   - Apple Music `. .. ...` 3-dot fill ratios (`dotFills`), active dot stage (`1..3`),
 *     and final-1.5s vocal-entry readiness glow (`isImminentVocalEntry`).
 *
 * @param {Array<SyncedLyricTimelineItem>} timeline
 * @param {number} currentTime
 * @param {boolean} [isPlaying=false]
 * @returns {SyncedLyricPlaybackState}
 */
export function resolveSyncedLyricState(timeline, currentTime, isPlaying = false) {
	/** @type {SyncedLyricPlaybackState} */
	const empty = {
		activeIndex: -1,
		activeItem: null,
		upcomingVocalIndex: -1,
		upcomingVocalItem: null,
		isVocalPause: false,
		pauseProgress: 0,
		activeDotCount: 0,
		activeDotIndex: -1,
		dotFills: [0, 0, 0],
		isImminentVocalEntry: false,
		remainingPauseSeconds: 0
	};

	if (!Array.isArray(timeline) || timeline.length === 0) return empty;

	const t = Number(currentTime || 0);

	// Before the listener starts playback (`t <= 0.05` and paused), keep synthetic intro dots
	// tucked away and point `upcomingVocalIndex` cleanly at the opening lyric line.
	if (!isPlaying && t <= 0.05) {
		const firstVocal = timeline.findIndex((item) => item.kind === 'lyric');
		return {
			...empty,
			upcomingVocalIndex: firstVocal,
			upcomingVocalItem: firstVocal >= 0 ? timeline[firstVocal] : null
		};
	}

	let activeIndex = -1;
	for (let i = timeline.length - 1; i >= 0; i--) {
		const item = timeline[i];
		const nextStartsAtOrBeforeEnd = i + 1 < timeline.length && timeline[i + 1].start <= item.end;
		const withinEnd = nextStartsAtOrBeforeEnd ? t < item.end : t <= item.end;
		if (t >= item.start && withinEnd) {
			activeIndex = i;
			break;
		}
	}

	// Hold the just-sung lyric across brief `< 3.0s` natural breaths so karaoke highlighting
	// transitions smoothly from line to line without blinking gray in between!
	if (activeIndex === -1) {
		const nextIdx = timeline.findIndex((item) => item.start > t);
		if (nextIdx > 0) {
			const prev = timeline[nextIdx - 1];
			if (prev.kind === 'lyric' && t >= prev.end && t - prev.end < VOCAL_PAUSE_GAP_THRESHOLD_SEC) {
				activeIndex = nextIdx - 1;
			}
		}
	}

	const activeItem = activeIndex >= 0 ? timeline[activeIndex] : null;

	// Find the next upcoming sung lyric line after the current position
	let upcomingVocalIndex = -1;
	const searchStart = activeIndex >= 0 ? activeIndex + 1 : 0;
	for (let j = searchStart; j < timeline.length; j++) {
		if (timeline[j].kind === 'lyric' && (activeIndex >= 0 || timeline[j].start > t)) {
			upcomingVocalIndex = j;
			break;
		}
	}

	if (!activeItem || activeItem.kind !== 'pause') {
		return {
			...empty,
			activeIndex,
			activeItem,
			upcomingVocalIndex,
			upcomingVocalItem: upcomingVocalIndex >= 0 ? timeline[upcomingVocalIndex] : null
		};
	}

	const span = Math.max(0.25, activeItem.pauseWindowEnd - activeItem.pauseWindowStart);
	const pauseProgress = Math.max(0, Math.min(1, (t - activeItem.pauseWindowStart) / span));
	const remainingPauseSeconds = Math.max(0, activeItem.pauseWindowEnd - t);
	const activeDotIndex = pauseProgress < 1 / 3 ? 0 : pauseProgress < 2 / 3 ? 1 : 2;
	const activeDotCount = activeDotIndex + 1;

	/** @type {[number, number, number]} */
	const dotFills = [0, 0, 0];
	for (let d = 0; d < 3; d++) {
		const stagePos = pauseProgress * 3 - d;
		if (stagePos >= 1) {
			dotFills[d] = 1;
		} else if (d === activeDotIndex) {
			// Ensure the active counting dot is visibly lit (`.`, `..`, `...`) from the first beat
			dotFills[d] = 0.42 + 0.58 * Math.max(0, Math.min(1, stagePos));
		} else {
			dotFills[d] = 0;
		}
	}

	return {
		activeIndex,
		activeItem,
		upcomingVocalIndex,
		upcomingVocalItem: upcomingVocalIndex >= 0 ? timeline[upcomingVocalIndex] : null,
		isVocalPause: true,
		pauseProgress,
		activeDotCount,
		activeDotIndex,
		dotFills,
		isImminentVocalEntry: remainingPauseSeconds <= 1.5 && remainingPauseSeconds > 0,
		remainingPauseSeconds
	};
}

export class AudioPlayer {
	// Primary reactive playback state
	isPlaying = $state(false);
	currentTime = $state(0);
	duration = $state(0);
	volume = $state(1);
	isMuted = $state(false);
	isLoading = $state(false);
	error = $state(/** @type {string | null} */ (null));

	// Unified Full-Screen Now Playing sheet state (`Cover | Story Cinema | Lyrics`, plus Versions/Queue/Story panels)
	isExpanded = $state(false);
	drawerTab = $state(
		/** @type {'lyrics-lore' | 'versions' | 'queue' | 'credits'} */ ('lyrics-lore')
	);
	nowPlayingMode = $state(
		/** @type {'cover' | 'cinema' | 'lyrics' | 'versions' | 'queue' | 'story'} */ ('cover')
	);
	isAmbientStage = $state(false);
	storyCinemaLaunchMode = $state(/** @type {'auto' | 'fullscreen' | 'docked'} */ ('auto'));
	cinemaFullscreenRequestTick = $state(0);

	// Global lockstep workspace modals & Unified Now Playing (`isStageOpen` backs Now Playing for full deep-link compatibility)
	isStageOpen = $state(false);
	isOfflineModalOpen = $state(false);
	isVaultModalOpen = $state(false);
	vaultModalInitialTab = $state(/** @type {'backup' | 'addons' | 'favorites'} */ ('backup'));
	bookletAlbum = $state(/** @type {any | null} */ (null));
	upgradePrompt = $state(
		/** @type {{ reason: 'cinema' | 'audio', title: string, artist: string, artistSlug: string, album: string, albumSlug: string, storeUrl: string } | null} */ (
			null
		)
	);

	// Playback speed (`0.5` to `2.0`), streaming quality tier (lockstep default `'saver'` = 128 kbps Free), sound shaping preset, crossfade, & sleep timer
	playbackRate = $state(1);
	streamingQuality = $state(/** @type {'saver' | 'auto' | 'high' | 'lossless'} */ ('saver'));
	isNetworkMetered = $state(false);
	isHostNetworkMetered = $state(false);
	isBufferStallDowngraded = $state(false);
	activeStreamUrl = $state('');
	_hqUnavailableTrackIds = $state(/** @type {string[]} */ ([]));
	_alacUnavailableTrackIds = $state(/** @type {string[]} */ ([]));
	_pendingQualitySeekTime = $state(/** @type {number | null} */ (null));
	_pendingQualityAutoPlay = $state(false);
	_recentWaitingTimestamps = /** @type {number[]} */ ([]);
	_networkListenerBound = false;
	soundPreset = $state(/** @type {'studio' | 'vinyl' | 'vocals' | 'night'} */ ('studio'));
	crossfadeSeconds = $state(0);
	corsSafeMode = $state(false);

	sleepTimerMinutes = $state(/** @type {number | null} */ (null));
	sleepTimerEnd = $state(/** @type {number | null} */ (null));
	sleepTimerStopAtEndOfSong = $state(false);
	_sleepTimeout = /** @type {any} */ (null);
	_sleepFadeInterval = /** @type {any} */ (null);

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

	// 1-Tap Downloaded-Only Commute Mode (`true` restricts Radio & Smart Mixes to offline-saved music)
	offlineOnlyMode = $state(false);

	// Windows 11 Compact Mini-Player Window mode state (`410x640` toggle via `Ctrl+Shift+M`)
	isCompactMiniWindow = $state(false);

	// Independent multi-slot resume bookmarks across Studio Marathons, Story Shows, & Novel Soundtracks
	activeQueueKind = $state(
		/** @type {'album' | 'studioMarathon' | 'storyPlaylist' | 'novelSoundtrack' | 'smartMix' | 'radio' | 'customPlaylist'} */ (
			'album'
		)
	);
	activeQueueSourceSlug = $state('');
	activeCollectionTitle = $state('');
	queueBookmarks = $state(/** @type {Record<string, any>} */ ({}));

	// Private on-device listening history (`<= 30` recent song keys + local play counts, zero tracking)
	recentTrackIds = $state(/** @type {string[]} */ ([]));
	playCountsById = $state(/** @type {Record<string, number>} */ ({}));

	sortedQueueBookmarks = $derived(
		Object.values(this.queueBookmarks).sort(
			(/** @type {any} */ a, /** @type {any} */ b) => Number(b?.updatedAt || 0) - Number(a?.updatedAt || 0)
		)
	);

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
		featuredArtist: '',
		featuredArtistSlug: '',
		artist: '',
		artistSlug: '',
		artistLogo: '',
		artistWatermarkLogo: '',
		artistLoreUrl: '',
		album: '',
		albumSlug: '',
		loreUrl: '',
		artwork: '',
		socialPreview: '',
		audioUrl: '',
		hqAudioUrl: '',
		alacAudioUrl: '',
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
		sungLanguage: 'en-US',
		i18n: /** @type {Record<string, any> | undefined} */ (undefined),
		hasCustomStageProduction: false,
		storyCinemaWip: false,
		domeProjectionScene: '',
		domeProjectionCaption: '',
		stageAspect: '',
		stageMedia: /** @type {Array<any>} */ ([]),
		stageShows: /** @type {Array<any>} */ ([]),
		activeStageShowId: '',
		playlistSlug: '',
		playlistTitle: '',
		isStoryCinemaMovie: false,
		isWorkInProgressMovie: false,
		chapterNumber: 0,
		totalChapters: 0,
		chapterShortTitle: '',
		actLabel: '',
		chapterTitle: '',
		chapterUrl: '',
		storySummary: '',
		pov: '',
		novelBookSlug: '',
		novelBookTitle: ''
	});

	// Active playback queue & current track index
	queue = $state(/** @type {Array<any>} */ ([]));
	currentIndex = $state(-1);

	// Synchronized lyric timing cues parsed from `track.vttUrl`
	baseCues = $state(/** @type {Array<{ start: number, end: number, text: string }>} */ ([]));
	cues = $derived(this.baseCues);

	// Reactive derived values
	hasPrevious = $derived(this.currentIndex > 0);
	hasNext = $derived(this.currentIndex >= 0 && this.currentIndex < this.queue.length - 1);

	// Apple Music-style synced lyric timeline (including `. .. ...` vocal-pause slots)
	lyricTimeline = $derived(buildSyncedLyricTimeline(this.cues));

	lyricPlaybackState = $derived(
		resolveSyncedLyricState(this.lyricTimeline, this.currentTime, this.isPlaying)
	);

	activeCueIndex = $derived.by(() => {
		const item = this.lyricPlaybackState.activeItem;
		if (item && item.kind === 'lyric' && item.cueIndex >= 0 && item.cueIndex < this.cues.length) {
			return item.cueIndex;
		}
		return -1;
	});

	activeCue = $derived(
		this.activeCueIndex >= 0 && this.activeCueIndex < this.cues.length
			? this.cues[this.activeCueIndex]
			: null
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

	activeStreamingQualityMeta = $derived(
		STREAMING_QUALITY_MODES.find((m) => m.id === this.streamingQuality) ||
			STREAMING_QUALITY_MODES[0]
	);

	// True whenever the browser Network Information API, native Windows/macOS host,
	// or Safari/Firefox buffer-stall detector signals a metered or weak connection.
	effectiveMeteredConnection = $derived(
		this.isNetworkMetered || this.isHostNetworkMetered || this.isBufferStallDowngraded
	);

	// True when the active track's album is unlocked for 320 kbps MP3, Apple Lossless, & Story Cinema™.
	isCurrentTrackEntitled = $derived(
		listenerVault.hasHighQualityEntitlement(
			this.currentTrack?.artistSlug,
			this.currentTrack?.albumSlug
		)
	);

	// Target quality tier (`'lossless'` = ALAC `.m4a`, `'high'` = 320 kbps `hq-mp3/`, `'saver'` = 128 kbps `web-mp3/`).
	// Base free apps strictly resolve to `'saver'` (128 kbps MP3) unless the release is unlocked!
	preferredQualityTier = $derived(
		!this.isCurrentTrackEntitled
			? 'saver'
			: this.streamingQuality === 'lossless'
				? 'lossless'
				: this.streamingQuality === 'high'
					? 'high'
					: this.streamingQuality === 'saver'
						? 'saver'
						: this.effectiveMeteredConnection
							? 'saver'
							: 'high'
	);

	// Reflects whether the currently loaded `<audio src>` is actively streaming Apple Lossless (`.m4a`).
	isPlayingLossless = $derived(
		Boolean(
			this.activeStreamUrl &&
			(this.activeStreamUrl.includes('/alac-m4a/') ||
				(this.currentTrack.alacAudioUrl &&
					this.activeStreamUrl === this.currentTrack.alacAudioUrl))
		)
	);

	// Reflects whether the currently loaded `<audio src>` is actively streaming 320 kbps `hq-mp3` OR Apple Lossless.
	isPlayingHighQuality = $derived(
		this.isPlayingLossless ||
			Boolean(
				this.activeStreamUrl &&
					(this.activeStreamUrl.includes('/hq-mp3/') ||
						(this.currentTrack.hqAudioUrl &&
							this.activeStreamUrl === this.currentTrack.hqAudioUrl))
			)
	);

	// Concise pill label shown in the persistent bottom player bar, sidebar, and expanded Now Playing sheet.
	activeStreamQualityBadge = $derived(
		this.isPlayingLossless
			? 'Lossless'
			: this.isPlayingHighQuality
				? this.streamingQuality === 'auto'
					? 'Auto • 320k'
					: '320k HQ'
				: '128k MP3'
	);

	/**
	 * Detects iOS and iPadOS WebKit browsers (Safari, Home-Screen Web Apps, and iOS third-party browsers).
	 *
	 * Plain-English Why This Matters for Background Lock-Screen Audio on iPhone & iPad:
	 *   On iOS WebKit, attaching an `<audio>` element to a Web Audio API `AudioContext` via
	 *   `createMediaElementSource()` permanently moves audio rendering off Apple's native
	 *   `CoreMedia` (`AVPlayer` / `AVAudioSessionCategoryPlayback`) pipeline onto WebKit's
	 *   foreground-only Web Audio render thread. The moment a listener locks their iPhone
	 *   screen, iOS suspends `AudioContext`—cutting off the music and preventing the iOS Lock
	 *   Screen / Dynamic Island (`MPNowPlayingInfoCenter`) from owning background playback!
	 *   Keeping iOS/iPadOS on direct native `<audio>` output guarantees rock-solid locked-screen
	 *   playback, Control Center / AirPods / CarPlay controls, and zero dropouts!
	 *
	 * @returns {boolean}
	 */
	isAppleMobileWebKit() {
		if (typeof navigator === 'undefined') return false;
		const ua = navigator.userAgent || '';
		if (/iPhone|iPad|iPod/i.test(ua)) return true;
		// iPadOS 13+ desktop-class UA reports `Macintosh` alongside multi-touch hardware
		return /Macintosh/i.test(ua) && Number(navigator.maxTouchPoints || 0) > 1;
	}

	/**
	 * Determines whether `<audio>` should attach `crossorigin="anonymous"`
	 * for desktop Web Audio EQ & Stage visualization (`assets.raggiesoft.com` and same-origin
	 * paths support CORS; omitted on iOS/iPadOS where `<audio>` stays on native `CoreMedia`
	 * direct output for uninterrupted lock-screen playback, and dropped if `corsSafeMode` activates).
	 */
	useCorsAnonymous = $derived.by(() => {
		if (this.corsSafeMode || this.isAppleMobileWebKit()) return false;
		const u = this.activeStreamUrl || this.currentTrack.audioUrl || '';
		if (!u) return true;
		if (u.startsWith('/') || u.startsWith('blob:')) return true;
		return u.includes('raggiesoft.com') || u.includes('raggiesoft.app');
	});

	/**
	 * Hydrates saved audio shaping preferences, streaming quality mode, metered
	 * connection listeners, and last-played session on client mount.
	 */
	initPreferences() {
		if (typeof window === 'undefined') return;
		try {
			const raw = localStorage.getItem(AUDIO_PREFS_STORAGE_KEY);
			if (raw) {
				const parsed = JSON.parse(raw);
				if (STREAMING_QUALITY_MODES.some((m) => m.id === parsed?.streamingQuality)) {
					this.streamingQuality = parsed.streamingQuality;
				}
				if (SOUND_PRESETS.some((p) => p.id === parsed?.soundPreset)) {
					this.soundPreset = parsed.soundPreset;
				}
				if (typeof parsed?.crossfadeSeconds === 'number') {
					this.crossfadeSeconds = Math.max(0, Math.min(6, parsed.crossfadeSeconds));
				}
				if (typeof parsed?.volume === 'number') {
					this.volume = Math.max(0, Math.min(1, parsed.volume));
				}
				if (STORY_CINEMA_LAUNCH_MODES.some((m) => m.id === parsed?.storyCinemaLaunchMode)) {
					this.storyCinemaLaunchMode = parsed.storyCinemaLaunchMode;
				}
				if (typeof parsed?.offlineOnlyMode === 'boolean') {
					this.offlineOnlyMode = parsed.offlineOnlyMode;
				}
			}
		} catch {
			// Ignore storage restrictions
		}
		try {
			const rawBms = localStorage.getItem(QUEUE_BOOKMARKS_STORAGE_KEY);
			if (rawBms) {
				const parsedBms = JSON.parse(rawBms);
				if (parsedBms && typeof parsedBms === 'object' && !Array.isArray(parsedBms)) {
					this.queueBookmarks = parsedBms;
				}
			}
		} catch {
			// Ignore storage restrictions
		}
		try {
			const rawHist = localStorage.getItem(LISTENING_HISTORY_STORAGE_KEY);
			if (rawHist) {
				const parsedHist = JSON.parse(rawHist);
				if (Array.isArray(parsedHist?.recentTrackIds)) {
					this.recentTrackIds = parsedHist.recentTrackIds.slice(0, 30);
				}
				if (parsedHist?.playCountsById && typeof parsedHist.playCountsById === 'object') {
					this.playCountsById = parsedHist.playCountsById;
				}
			}
		} catch {
			// Ignore storage restrictions
		}
		offlineAudioManager.init();
		this.bindNetworkQualityMonitor();
		this.checkSavedSession();

		window.addEventListener('rs:preferences-change', (/** @type {any} */ ev) => {
			const m = ev?.detail?.music;
			if (!m) return;
			if (m.streamingQuality && m.streamingQuality !== this.streamingQuality) {
				this.setStreamingQuality(m.streamingQuality);
			}
			if (m.soundPreset && m.soundPreset !== this.soundPreset) {
				this.setSoundPreset(m.soundPreset);
			}
			if (typeof m.crossfadeSeconds === 'number' && m.crossfadeSeconds !== this.crossfadeSeconds) {
				this.crossfadeSeconds = m.crossfadeSeconds;
			}
		});
	}

	persistAudioPrefs() {
		if (typeof window === 'undefined') return;
		try {
			localStorage.setItem(
				AUDIO_PREFS_STORAGE_KEY,
				JSON.stringify({
					streamingQuality: this.streamingQuality,
					soundPreset: this.soundPreset,
					crossfadeSeconds: this.crossfadeSeconds,
					volume: this.volume,
					storyCinemaLaunchMode: this.storyCinemaLaunchMode,
					offlineOnlyMode: this.offlineOnlyMode
				})
			);
			const rsApi = /** @type {any} */ (window).RaggieSoftSettings;
			if (rsApi && typeof rsApi.get === 'function') {
				const cur = rsApi.get()?.music;
				if (
					cur &&
					(cur.streamingQuality !== this.streamingQuality ||
						cur.soundPreset !== this.soundPreset ||
						cur.crossfadeSeconds !== this.crossfadeSeconds)
				) {
					rsApi.set({
						music: {
							streamingQuality: this.streamingQuality,
							soundPreset: this.soundPreset,
							crossfadeSeconds: this.crossfadeSeconds
						}
					});
				}
			}
		} catch {
			// Ignore
		}
	}

	/**
	 * Inspects the W3C Network Information API (`navigator.connection`, available in
	 * Chrome, Edge, Brave, Opera, and Android PWAs) plus any native desktop host flag
	 * (`window.__RS_HOST_NETWORK_METERED__` injected by Windows `ListeningRoom.exe`)
	 * to detect cellular, Data Saver, tethered hotspot, or slow connections automatically.
	 *
	 * On Safari and Firefox (which omit `navigator.connection` for privacy), this
	 * leaves `isNetworkMetered = false` so `Auto` defaults cleanly to 320 kbps High Quality,
	 * paired with `handleAudioWaiting()`'s buffer-stall safety net on weak cellular links.
	 */
	bindNetworkQualityMonitor() {
		if (typeof window === 'undefined') return;
		const winAny = /** @type {any} */ (window);
		if (typeof winAny.__RS_HOST_NETWORK_METERED__ === 'boolean') {
			this.isHostNetworkMetered = winAny.__RS_HOST_NETWORK_METERED__;
		}

		const navAny = /** @type {any} */ (navigator);
		const conn = navAny?.connection || navAny?.mozConnection || navAny?.webkitConnection;
		const evaluateBrowserConnection = () => {
			if (!conn) {
				this.isNetworkMetered = false;
				return;
			}
			const saveData = Boolean(conn.saveData);
			const radioType = String(conn.type || '').toLowerCase();
			const effType = String(conn.effectiveType || '').toLowerCase();
			const downlink = typeof conn.downlink === 'number' ? conn.downlink : Infinity;

			const meteredOrSlow =
				saveData ||
				radioType === 'cellular' ||
				radioType === 'wimax' ||
				effType === 'slow-2g' ||
				effType === '2g' ||
				effType === '3g' ||
				(downlink > 0 && downlink < 1.5);

			if (this.isNetworkMetered !== meteredOrSlow) {
				this.isNetworkMetered = meteredOrSlow;
				if (!meteredOrSlow) {
					this.isBufferStallDowngraded = false;
				}
				// Clear next-track prebuffer so upcoming gapless tracks use the updated tier
				// without interrupting the song currently playing!
				this._prebufferedUrl = '';
			}
		};

		evaluateBrowserConnection();
		if (conn && !this._networkListenerBound && typeof conn.addEventListener === 'function') {
			conn.addEventListener('change', evaluateBrowserConnection);
			this._networkListenerBound = true;
		}
	}

	/**
	 * Receives live OS-level metered / Personal Hotspot connection updates from
	 * Windows `ListeningRoom.exe` (`INetworkCostManager::GetCost`).
	 * @param {boolean} metered
	 */
	setHostNetworkMetered(metered) {
		const next = Boolean(metered);
		if (this.isHostNetworkMetered !== next) {
			this.isHostNetworkMetered = next;
			if (!next) {
				this.isBufferStallDowngraded = false;
			}
			this._prebufferedUrl = '';
		}
	}

	/**
	 * Opens the friendly Studio Audio & Story Cinema™ unlock sheet for `trackOrAlbum`.
	 * @param {'cinema' | 'audio'} reason
	 * @param {any} [trackOrAlbum]
	 */
	openUpgradePrompt(reason, trackOrAlbum = null) {
		const src = trackOrAlbum || this.currentTrack || {};
		const artistSlug = String(src.artistSlug || this.currentTrack?.artistSlug || '').trim();
		const albumSlug = String(src.albumSlug || src.slug || this.currentTrack?.albumSlug || '').trim();
		const albumTitle = String(src.album || src.title || this.currentTrack?.album || 'This Album').trim();
		const artistName = String(src.artist || this.currentTrack?.artist || 'Engine Room Records').trim();
		const storeUrl =
			src.storeAudiophileUrl ||
			(albumSlug
				? `https://store.raggiesoft.com/products/${encodeURIComponent(albumSlug)}-lossless-flac-vault`
				: artistSlug
					? `https://store.raggiesoft.com/boutique/${encodeURIComponent(artistSlug)}`
					: 'https://store.raggiesoft.com');
		this.upgradePrompt = {
			reason,
			title: String(src.title || albumTitle),
			artist: artistName,
			artistSlug,
			album: albumTitle,
			albumSlug,
			storeUrl
		};
	}

	closeUpgradePrompt() {
		this.upgradePrompt = null;
	}

	/**
	 * Resolves the best playable stream URL (`Apple Lossless .m4a` vs. `320 kbps` `hq-mp3` vs.
	 * free `128 kbps` `web-mp3`) for any track object based on entitlement, quality setting, and network.
	 * Base free tier strictly serves `128 kbps` MP3 (`web-mp3/`).
	 *
	 * @param {any} track
	 * @param {'lossless' | 'high' | 'saver'} [tierOverride]
	 * @returns {string}
	 */
	resolveStreamUrlForTrack(track, tierOverride) {
		if (!track) return '';
		const stdUrl = String(track.audioUrl || '').trim();
		const isEntitled = listenerVault.hasHighQualityEntitlement(track.artistSlug, track.albumSlug);
		if (!isEntitled) {
			return stdUrl;
		}

		let hqUrl = String(track.hqAudioUrl || '').trim();
		let alacUrl = String(track.alacAudioUrl || '').trim();

		if (
			!hqUrl &&
			stdUrl.includes('/engine-room-records/artists/') &&
			stdUrl.includes('/web-mp3/')
		) {
			hqUrl = stdUrl.replace('/web-mp3/', '/hq-mp3/');
		}
		if (
			!alacUrl &&
			stdUrl.includes('/engine-room-records/artists/') &&
			stdUrl.includes('/web-mp3/')
		) {
			alacUrl = stdUrl.replace('/web-mp3/', '/alac-m4a/').replace(/\.mp3(\?|$)/i, '.m4a$1');
		}

		const trackId = String(track.id || '');
		const hqBlocked = Boolean(trackId && this._hqUnavailableTrackIds.includes(trackId));
		const alacBlocked = Boolean(trackId && this._alacUnavailableTrackIds.includes(trackId));
		const wantTier =
			tierOverride ||
			(this.streamingQuality === 'lossless'
				? 'lossless'
				: this.streamingQuality === 'high'
					? 'high'
					: this.streamingQuality === 'saver'
						? 'saver'
						: this.effectiveMeteredConnection
							? 'saver'
							: 'high');

		if (wantTier === 'lossless' && alacUrl && !alacBlocked) {
			return alacUrl;
		}
		if ((wantTier === 'lossless' || wantTier === 'high') && hqUrl && !hqBlocked) {
			return hqUrl;
		}
		return stdUrl || hqUrl || '';
	}

	/**
	 * Updates the listener's streaming quality preference (`'saver' | 'auto' | 'high' | 'lossless'`).
	 * If the user selects a studio quality tier (`320 kbps` or `Apple Lossless`) without owning
	 * the active album or any Studio unlock, prompts cleanly to unlock while keeping `128 kbps` playing!
	 *
	 * @param {'saver' | 'auto' | 'high' | 'lossless'} modeId
	 * @param {boolean} [silent=false]
	 */
	setStreamingQuality(modeId, silent = false) {
		const valid = STREAMING_QUALITY_MODES.find((m) => m.id === modeId);
		if (!valid) return;

		if (valid.requiresUnlock && !silent) {
			const hasCurrentUnlock = this.currentTrack?.albumSlug
				? listenerVault.hasHighQualityEntitlement(
						this.currentTrack.artistSlug,
						this.currentTrack.albumSlug
					)
				: listenerVault.hasAnyStudioEntitlement();
			if (!hasCurrentUnlock) {
				if (!listenerVault.hasAnyStudioEntitlement()) {
					this.streamingQuality = 'saver';
					this.persistAudioPrefs();
				} else {
					this.streamingQuality = /** @type {any} */ (valid.id);
					this.persistAudioPrefs();
				}
				this.openUpgradePrompt('audio', this.currentTrack);
				return;
			}
		}

		this.streamingQuality = /** @type {'saver' | 'auto' | 'high' | 'lossless'} */ (valid.id);
		this.isBufferStallDowngraded = false;
		this._recentWaitingTimestamps = [];
		this.persistAudioPrefs();
		this._prebufferedUrl = '';

		if (
			this.currentTrack?.audioUrl ||
			this.currentTrack?.hqAudioUrl ||
			this.currentTrack?.alacAudioUrl
		) {
			const nextUrl = this.resolveStreamUrlForTrack(this.currentTrack);
			if (nextUrl && nextUrl !== this.activeStreamUrl) {
				const resumeAt = this.currentTime;
				const wasPlaying = this.isPlaying;
				this._pendingQualitySeekTime = resumeAt > 0.25 ? resumeAt : null;
				this._pendingQualityAutoPlay = wasPlaying;
				this.activeStreamUrl = nextUrl;
			}
		}
	}

	/**
	 * Cycles through `128 kbps Free` -> `Auto 320k` -> `320 kbps HQ` -> `Apple Lossless`
	 * (or opens the Studio Audio unlock sheet when on the base 128 kbps free tier).
	 */
	cycleStreamingQuality() {
		const activeUnlocked = this.currentTrack?.albumSlug
			? listenerVault.hasHighQualityEntitlement(
					this.currentTrack.artistSlug,
					this.currentTrack.albumSlug
				)
			: listenerVault.hasAnyStudioEntitlement();
		if (!activeUnlocked) {
			this.openUpgradePrompt('audio', this.currentTrack);
			return;
		}
		const idx = STREAMING_QUALITY_MODES.findIndex((m) => m.id === this.streamingQuality);
		const next = STREAMING_QUALITY_MODES[(idx + 1) % STREAMING_QUALITY_MODES.length];
		this.setStreamingQuality(/** @type {'saver' | 'auto' | 'high' | 'lossless'} */ (next.id));
	}

	/**
	 * Adaptive Bitrate Safety Net for Safari & Firefox (where `navigator.connection` is blocked):
	 * If a listener in `Auto` mode experiences 2+ `<audio>` buffer stalls within 15 seconds on
	 * a weak 1-bar cellular connection while streaming `320 kbps`, step down smoothly to `128 kbps`
	 * at the exact current timestamp so the song plays without stuttering!
	 */
	handleAudioWaiting() {
		this.isLoading = true;
		if (this.streamingQuality !== 'auto' || !this.isPlayingHighQuality || this.currentTime <= 1.5) {
			return;
		}
		const now = Date.now();
		this._recentWaitingTimestamps = [
			...this._recentWaitingTimestamps.filter((t) => now - t < 15000),
			now
		];
		if (this._recentWaitingTimestamps.length >= 2) {
			const saverUrl = this.resolveStreamUrlForTrack(this.currentTrack, 'saver');
			if (saverUrl && saverUrl !== this.activeStreamUrl) {
				this.isBufferStallDowngraded = true;
				this._recentWaitingTimestamps = [];
				this._pendingQualitySeekTime = this.currentTime;
				this._pendingQualityAutoPlay = this.isPlaying;
				this._prebufferedUrl = '';
				this.activeStreamUrl = saverUrl;
			}
		}
	}

	/**
	 * Graceful Codec & CDN Fallback (`alac-m4a/*.m4a` -> `hq-mp3/*.mp3` -> `web-mp3/*.mp3`):
	 * If a browser lacks a native ALAC decoder (e.g., Linux Firefox) or encounters a network error
	 * on `alac-m4a/` or `hq-mp3/`, automatically steps down at the exact timestamp!
	 *
	 * @returns {boolean} `true` if handled via automatic lower-tier fallback.
	 */
	handleStreamErrorFallback() {
		const stdUrl = String(this.currentTrack?.audioUrl || '').trim();
		const hqUrl = String(this.currentTrack?.hqAudioUrl || '').trim();
		const id = this.currentTrack?.id || '';

		if (this.activeStreamUrl && this.activeStreamUrl.includes('/alac-m4a/')) {
			if (id && !this._alacUnavailableTrackIds.includes(id)) {
				this._alacUnavailableTrackIds = [...this._alacUnavailableTrackIds, id];
			}
			const fallbackTarget =
				hqUrl && !this._hqUnavailableTrackIds.includes(id) ? hqUrl : stdUrl;
			if (fallbackTarget && fallbackTarget !== this.activeStreamUrl) {
				this._pendingQualitySeekTime = this.currentTime > 0.25 ? this.currentTime : null;
				this._pendingQualityAutoPlay = this.isPlaying;
				this.activeStreamUrl = fallbackTarget;
				return true;
			}
		}

		if (
			this.activeStreamUrl &&
			stdUrl &&
			this.activeStreamUrl !== stdUrl &&
			this.activeStreamUrl.includes('/hq-mp3/')
		) {
			if (id && !this._hqUnavailableTrackIds.includes(id)) {
				this._hqUnavailableTrackIds = [...this._hqUnavailableTrackIds, id];
			}
			this._pendingQualitySeekTime = this.currentTime > 0.25 ? this.currentTime : null;
			this._pendingQualityAutoPlay = this.isPlaying;
			this.activeStreamUrl = stdUrl;
			return true;
		}
		return false;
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
			!this.useCorsAnonymous ||
			this.isAppleMobileWebKit()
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

		const AudioCtx = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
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

		const preset = SOUND_PRESETS.find((p) => p.id === this.soundPreset) || SOUND_PRESETS[0];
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
	 * Updates how Story Cinema opens when launched (`'auto' | 'fullscreen' | 'docked'`).
	 * @param {'auto' | 'fullscreen' | 'docked'} modeId
	 */
	setStoryCinemaLaunchMode(modeId) {
		if (!STORY_CINEMA_LAUNCH_MODES.some((m) => m.id === modeId)) return;
		this.storyCinemaLaunchMode = modeId;
		this.persistAudioPrefs();
	}

	/**
	 * Evaluates whether launching Story Cinema right now should go straight into
	 * edge-to-edge Full-Screen Theater based on `storyCinemaLaunchMode` and device class.
	 * @returns {boolean}
	 */
	shouldLaunchStoryCinemaFullscreen() {
		if (this.storyCinemaLaunchMode === 'fullscreen') return true;
		if (this.storyCinemaLaunchMode === 'docked') return false;
		if (typeof window === 'undefined') return false;
		const winAny = /** @type {any} */ (window);
		if (
			document.documentElement.classList.contains('is-raggiesoft-desktop') ||
			winAny.raggieSoftDesktop ||
			winAny.chrome?.webview
		) {
			return true;
		}
		return window.innerWidth >= 768;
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
				const bEnd = Math.max(
					bStart,
					Math.min(maxUsefulBin - 1, Math.floor(Math.pow(maxUsefulBin, t1)))
				);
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
		if (this.activeStreamUrl || this.currentTrack.audioUrl) {
			if (!this.activeStreamUrl && this.currentTrack.audioUrl) {
				this.activeStreamUrl = this.resolveStreamUrlForTrack(this.currentTrack);
			}
			this.isPlaying = true;
			this._playTrigger += 1;
			const wantsDesktopStageAnalyser =
				this.isStageOpen &&
				typeof window !== 'undefined' &&
				window.innerWidth >= 640 &&
				!this.isAppleMobileWebKit();
			if ((this.soundPreset !== 'studio' || wantsDesktopStageAnalyser) && this.useCorsAnonymous) {
				this.ensureWebAudioGraph();
			} else if (this._audioCtx && this._audioCtx.state === 'suspended') {
				this._audioCtx.resume().catch(() => {});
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
			(this._audioElement && !isNaN(this._audioElement.duration) ? this._audioElement.duration : 0);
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
	 * Requests switching Now Playing into Story Cinema™ mode, checking album/Studio Pass entitlement first.
	 */
	requestStoryCinemaMode() {
		const hasCinema =
			(Array.isArray(this.currentTrack?.stageMedia) && this.currentTrack.stageMedia.length > 0) ||
			Boolean(this.currentTrack?.domeProjectionScene);
		if (!hasCinema) return;
		if (
			!listenerVault.hasStoryCinemaEntitlement(
				this.currentTrack?.artistSlug,
				this.currentTrack?.albumSlug
			)
		) {
			this.openUpgradePrompt('cinema', this.currentTrack);
			return;
		}
		this.nowPlayingMode = 'cinema';
	}

	/**
	 * Opens the Unified Full-Screen Now Playing sheet (`Cover | Story Cinema | Lyrics | Versions | Queue | Story`).
	 * Automatically picks `'cinema'` if the track has Story Cinema plates AND is unlocked, `'lyrics'` if synced lyrics
	 * are loaded, or `'cover'` when `preferredMode` is omitted.
	 * @param {'auto' | 'cover' | 'cinema' | 'lyrics' | 'versions' | 'queue' | 'story'} [preferredMode='auto']
	 */
	openNowPlaying(preferredMode = 'auto') {
		const hasCinema =
			(Array.isArray(this.currentTrack?.stageMedia) && this.currentTrack.stageMedia.length > 0) ||
			Boolean(this.currentTrack?.domeProjectionScene);
		const cinemaEntitled = listenerVault.hasStoryCinemaEntitlement(
			this.currentTrack?.artistSlug,
			this.currentTrack?.albumSlug
		);
		if (preferredMode === 'cinema' && hasCinema && !cinemaEntitled) {
			this.nowPlayingMode =
				this.cues.length > 0 || Boolean(this.currentTrack?.vttUrl) ? 'lyrics' : 'cover';
			this.isExpanded = false;
			this.toggleStage(true);
			this.openUpgradePrompt('cinema', this.currentTrack);
			return;
		}
		if (preferredMode === 'auto') {
			if (hasCinema && cinemaEntitled) {
				this.nowPlayingMode = 'cinema';
			} else if (this.cues.length > 0 || Boolean(this.currentTrack?.vttUrl)) {
				this.nowPlayingMode = 'lyrics';
			} else {
				this.nowPlayingMode = 'cover';
			}
		} else if (preferredMode === 'cinema' && !hasCinema) {
			this.nowPlayingMode =
				this.cues.length > 0 || Boolean(this.currentTrack?.vttUrl) ? 'lyrics' : 'cover';
		} else {
			this.nowPlayingMode = preferredMode;
		}
		this.isExpanded = false;
		this.toggleStage(true);
		if (
			preferredMode === 'cinema' &&
			hasCinema &&
			cinemaEntitled &&
			this.shouldLaunchStoryCinemaFullscreen()
		) {
			this.cinemaFullscreenRequestTick += 1;
		}
	}

	/**
	 * Legacy alias routed cleanly into Unified Full-Screen Now Playing so every caller
	 * across the app opens one consistent Now Playing sheet instead of a competing drawer.
	 */
	toggleExpanded() {
		if (this.isStageOpen) {
			this.toggleStage(false);
		} else {
			const mapped =
				this.drawerTab === 'queue'
					? 'queue'
					: this.drawerTab === 'versions' || this.drawerTab === 'credits'
						? 'story'
						: 'auto';
			this.openNowPlaying(mapped);
		}
	}

	/**
	 * Opens or closes the Unified Full-Screen Now Playing sheet.
	 * @param {boolean} [forceState]
	 */
	toggleStage(forceState) {
		const next = typeof forceState === 'boolean' ? forceState : !this.isStageOpen;
		if (next && !this.isStageOpen) {
			const hasCinema =
				(Array.isArray(this.currentTrack?.stageMedia) && this.currentTrack.stageMedia.length > 0) ||
				Boolean(this.currentTrack?.domeProjectionScene);
			const cinemaEntitled = listenerVault.hasStoryCinemaEntitlement(
				this.currentTrack?.artistSlug,
				this.currentTrack?.albumSlug
			);
			if (this.nowPlayingMode === 'cinema' && (!hasCinema || !cinemaEntitled)) {
				this.nowPlayingMode =
					this.cues.length > 0 || Boolean(this.currentTrack?.vttUrl) ? 'lyrics' : 'cover';
			} else if (this.nowPlayingMode === 'cover' && hasCinema && cinemaEntitled) {
				this.nowPlayingMode = 'cinema';
			}
		}
		this.isExpanded = false;
		this.isStageOpen = next;
		if (
			this.isStageOpen &&
			this.isPlaying &&
			this.useCorsAnonymous &&
			!this.isAppleMobileWebKit() &&
			typeof window !== 'undefined' &&
			window.innerWidth >= 640
		) {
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

		// 1. Pre-buffer upcoming audio stream AND opening Story Cinema pages in the final 25s
		// so chapter-to-chapter movie transitions cut instantaneously with zero flicker!
		if (
			upcoming &&
			(upcoming.audioUrl || upcoming.hqAudioUrl) &&
			remaining <= 25 &&
			remaining > 0
		) {
			const upcomingStream = this.resolveStreamUrlForTrack(upcoming);
			if (upcomingStream) {
				this.prebufferAudioUrl(upcomingStream);
			}
			if (Array.isArray(upcoming.stageMedia) && upcoming.stageMedia.length > 0) {
				this.precacheStageMedia(upcoming.stageMedia.slice(0, 4));
			}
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
		if (curr.isStoryCinemaMovie || next.isStoryCinemaMovie) return true;
		if (
			(this.activeQueueKind === 'studioMarathon' ||
				this.activeQueueKind === 'storyPlaylist' ||
				this.activeQueueKind === 'novelSoundtrack') &&
			!this.isShuffle
		) {
			return true;
		}
		if (curr.playlistSlug && curr.playlistSlug === next.playlistSlug && !this.isShuffle) {
			return true;
		}
		if (curr.novelBookSlug && curr.novelBookSlug === next.novelBookSlug && !this.isShuffle) {
			return true;
		}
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
	 * Warms the browser's HTTP / Service Worker cache for `nextUrl` ahead of track transition.
	 * On iOS/iPadOS WebKit, we warm the opening 256 KB via a plain `fetch` byte-range request
	 * instead of creating a second `HTMLAudioElement` (`new Audio()`), because instantiating
	 * a second `HTMLAudioElement` while locked can steal WebKit's `PlatformMediaSession`
	 * away from the currently playing song!
	 * @param {string} nextUrl
	 */
	prebufferAudioUrl(nextUrl) {
		if (typeof window === 'undefined' || !nextUrl || this._prebufferedUrl === nextUrl) {
			return;
		}
		this._prebufferedUrl = nextUrl;
		if (this.isAppleMobileWebKit()) {
			fetch(nextUrl, {
				method: 'GET',
				headers: { Range: 'bytes=0-262143' }
			}).catch(() => {});
			return;
		}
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
		const alb = track.album || 'Engine Room Records';
		this.isrcNotice = {
			message: `Same recording • Continuing playback on "${alb}"`,
			title: musicI18n.trackTitle(track) || track.title,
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
	 * Switches the active Story Cinema slideshow version (`stageShows`) on a song
	 * that offers multiple slideshows (e.g., 1987 Apex Neon Video vs. U.S.S. Ad Astra Draft 1)
	 * without interrupting audio playback!
	 *
	 * @param {string} showId
	 * @returns {boolean}
	 */
	selectStageShow(showId) {
		const shows = Array.isArray(this.currentTrack?.stageShows) ? this.currentTrack.stageShows : [];
		const matched = shows.find((/** @type {any} */ s) => s.id === showId);
		if (!matched || !Array.isArray(matched.media) || matched.media.length === 0) return false;
		this.currentTrack.activeStageShowId = matched.id;
		this.currentTrack.stageMedia = matched.media;
		if (this.currentIndex >= 0 && this.queue[this.currentIndex]) {
			this.queue[this.currentIndex] = {
				...this.queue[this.currentIndex],
				activeStageShowId: matched.id,
				stageMedia: matched.media
			};
		}
		this.precacheStageMedia(matched.media);
		this.saveSession();
		return true;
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
		const nextResolvedUrl = this.resolveStreamUrlForTrack(track);
		const isSameAudioUrl = Boolean(
			this.activeStreamUrl && nextResolvedUrl && this.activeStreamUrl === nextResolvedUrl
		);

		const isSameSongByIsrc = Boolean(
			!forceRestart &&
			currentIsrc &&
			targetIsrc &&
			currentIsrc === targetIsrc &&
			(this.activeStreamUrl || this.currentTrack.audioUrl || this.currentTime > 0) &&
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
			this.currentTrack.featuredArtist =
				track.featuredArtist ?? this.currentTrack.featuredArtist ?? '';
			this.currentTrack.featuredArtistSlug =
				track.featuredArtistSlug ?? this.currentTrack.featuredArtistSlug ?? '';
			this.currentTrack.artist = track.artist || this.currentTrack.artist;
			this.currentTrack.artistSlug = track.artistSlug || this.currentTrack.artistSlug;
			this.currentTrack.artistLogo = track.artistLogo || this.currentTrack.artistLogo || '';
			this.currentTrack.artistWatermarkLogo =
				track.artistWatermarkLogo ?? this.currentTrack.artistWatermarkLogo ?? '';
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
			this.currentTrack.sungLanguage =
				track.sungLanguage || this.currentTrack.sungLanguage || 'en-US';
			this.currentTrack.i18n = track.i18n || this.currentTrack.i18n;
			this.currentTrack.hasCustomStageProduction = Boolean(track.hasCustomStageProduction);
			this.currentTrack.storyCinemaWip = Boolean(track.storyCinemaWip);
			this.currentTrack.domeProjectionScene = track.domeProjectionScene || '';
			this.currentTrack.domeProjectionCaption = track.domeProjectionCaption || '';
			this.currentTrack.playlistSlug = track.playlistSlug || '';
			this.currentTrack.playlistTitle = track.playlistTitle || '';
			this.currentTrack.isStoryCinemaMovie = Boolean(track.isStoryCinemaMovie);
			this.currentTrack.isWorkInProgressMovie = Boolean(track.isWorkInProgressMovie);
			this.currentTrack.chapterNumber = Number(track.chapterNumber || 0);
			this.currentTrack.totalChapters = Number(track.totalChapters || 0);
			this.currentTrack.chapterShortTitle = track.chapterShortTitle || '';
			this.currentTrack.actLabel = track.actLabel || '';
			this.currentTrack.chapterTitle = track.chapterTitle || '';
			this.currentTrack.chapterUrl = track.chapterUrl || '';
			this.currentTrack.storySummary = track.storySummary || '';
			this.currentTrack.pov = track.pov || '';
			this.currentTrack.stageAspect = track.stageAspect || '';
			this.currentTrack.stageShows = Array.isArray(track.stageShows) ? track.stageShows : [];
			this.currentTrack.activeStageShowId =
				track.activeStageShowId ||
				(Array.isArray(track.stageShows) && track.stageShows[0]?.id ? track.stageShows[0].id : '');
			if (Array.isArray(track.stageMedia) && track.stageMedia.length > 0) {
				this.currentTrack.stageMedia = track.stageMedia;
				this.precacheStageMedia(track.stageMedia);
			}

			this.activeStreamUrl = this.resolveStreamUrlForTrack(this.currentTrack);

			if (!this.hasActiveExternalSupportLinks(this.currentTrack)) {
				this.showDspNudgeBanner = false;
			}
			if (!this.currentTrack.audioUrl && track.audioUrl) {
				this.currentTrack.audioUrl = track.audioUrl;
			}
			if (track.hqAudioUrl) {
				this.currentTrack.hqAudioUrl = track.hqAudioUrl;
			}
			if (track.alacAudioUrl) {
				this.currentTrack.alacAudioUrl = track.alacAudioUrl;
			}
			if (!this.activeStreamUrl && nextResolvedUrl) {
				this.activeStreamUrl = nextResolvedUrl;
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

		// Reset CORS fallback & per-song stall state on fresh track load
		this.corsSafeMode = false;
		this._pendingQualitySeekTime = null;
		this._pendingQualityAutoPlay = false;
		this._recentWaitingTimestamps = [];

		this.currentTrack = {
			id: track.id || '',
			slug: track.slug || '',
			fileName: track.fileName || '',
			title: track.title || 'Unknown Title',
			version: track.version || '',
			featuredArtist: track.featuredArtist || '',
			featuredArtistSlug: track.featuredArtistSlug || '',
			artist: track.artist || 'Unknown Artist',
			artistSlug: track.artistSlug || '',
			artistLogo: track.artistLogo || '',
			artistWatermarkLogo: track.artistWatermarkLogo || '',
			artistLoreUrl: track.artistLoreUrl || '',
			album: track.album || 'Unknown Album',
			albumSlug: track.albumSlug || '',
			loreUrl: track.loreUrl || '',
			artwork: track.artwork || '',
			socialPreview: track.socialPreview || '',
			audioUrl: track.audioUrl || '',
			hqAudioUrl: track.hqAudioUrl || '',
			alacAudioUrl: track.alacAudioUrl || '',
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
			sungLanguage: track.sungLanguage || 'en-US',
			i18n: track.i18n || undefined,
			hasCustomStageProduction: Boolean(track.hasCustomStageProduction),
			storyCinemaWip: Boolean(track.storyCinemaWip),
			domeProjectionScene: track.domeProjectionScene || '',
			domeProjectionCaption: track.domeProjectionCaption || '',
			stageAspect: track.stageAspect || '',
			stageMedia: Array.isArray(track.stageMedia) ? track.stageMedia : [],
			stageShows: Array.isArray(track.stageShows) ? track.stageShows : [],
			activeStageShowId:
				track.activeStageShowId ||
				(Array.isArray(track.stageShows) && track.stageShows[0]?.id ? track.stageShows[0].id : ''),
			playlistSlug: track.playlistSlug || '',
			playlistTitle: track.playlistTitle || '',
			isStoryCinemaMovie: Boolean(track.isStoryCinemaMovie),
			isWorkInProgressMovie: Boolean(track.isWorkInProgressMovie),
			chapterNumber: Number(track.chapterNumber || 0),
			totalChapters: Number(track.totalChapters || 0),
			chapterShortTitle: track.chapterShortTitle || '',
			actLabel: track.actLabel || '',
			chapterTitle: track.chapterTitle || '',
			chapterUrl: track.chapterUrl || '',
			storySummary: track.storySummary || '',
			pov: track.pov || '',
			novelBookSlug: track.novelBookSlug || '',
			novelBookTitle: track.novelBookTitle || ''
		};

		this.activeStreamUrl = this.resolveStreamUrlForTrack(this.currentTrack);

		if (!this.hasActiveExternalSupportLinks(this.currentTrack)) {
			this.showDspNudgeBanner = false;
		}

		this.currentTime = 0;
		if (!isSameAudioUrl) {
			this.duration = 0;
		}
		this.error = null;
		this.baseCues = [];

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
			this.recordListeningHistory(this.currentTrack);
			if (
				(this.soundPreset !== 'studio' ||
					(this.isStageOpen && typeof window !== 'undefined' && window.innerWidth >= 640)) &&
				this.useCorsAnonymous &&
				!this.isAppleMobileWebKit()
			) {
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
	 * Automatically infers whether the queue is a Studio Marathon, Story Playlist,
	 * Novel Soundtrack, Radio Broadcast, Smart Mix, or Album so multi-slot bookmarks
	 * save independently without overwriting each other!
	 *
	 * @param {Array<any>} trackList
	 * @param {number} [startIndex=0]
	 * @param {boolean} [autoPlay=true]
	 * @param {{ queueKind?: 'album' | 'studioMarathon' | 'storyPlaylist' | 'novelSoundtrack' | 'smartMix' | 'radio' | 'customPlaylist', sourceSlug?: string, collectionTitle?: string } | null} [queueMeta=null]
	 */
	loadQueue(trackList, startIndex = 0, autoPlay = true, queueMeta = null) {
		this.queue = [...trackList];
		this.currentIndex = startIndex;

		const anchor = trackList[startIndex] || trackList[0] || null;
		if (queueMeta && queueMeta.queueKind) {
			this.activeQueueKind = queueMeta.queueKind;
			this.activeQueueSourceSlug = String(queueMeta.sourceSlug || '');
			this.activeCollectionTitle = String(queueMeta.collectionTitle || '');
		} else if (
			anchor?.playlistSlug &&
			String(anchor.playlistSlug).startsWith(STUDIO_PLAYLIST_PREFIX)
		) {
			this.activeQueueKind = 'studioMarathon';
			this.activeQueueSourceSlug = String(anchor.playlistSlug).slice(STUDIO_PLAYLIST_PREFIX.length);
			this.activeCollectionTitle = anchor.playlistTitle || `${anchor.artist} Studio Albums`;
		} else if (anchor?.playlistSlug) {
			this.activeQueueKind = 'storyPlaylist';
			this.activeQueueSourceSlug = String(anchor.playlistSlug);
			this.activeCollectionTitle = anchor.playlistTitle || anchor.album || '';
		} else if (anchor?.novelBookSlug) {
			this.activeQueueKind = 'novelSoundtrack';
			this.activeQueueSourceSlug = String(anchor.novelBookSlug);
			this.activeCollectionTitle = anchor.novelBookTitle || anchor.album || '';
		} else if (anchor?.radioBlockTitle && trackList.length > 20) {
			this.activeQueueKind = 'radio';
			this.activeQueueSourceSlug = '';
			this.activeCollectionTitle = 'Engine Room Radio';
		} else {
			this.activeQueueKind = 'album';
			this.activeQueueSourceSlug = String(anchor?.albumSlug || '');
			this.activeCollectionTitle = String(anchor?.album || '');
		}

		if (trackList[startIndex]) {
			this.loadTrack(trackList[startIndex], autoPlay);
		}
	}

	/**
	 * Launches a multi-chapter Story Cinema slideshow movie (or Story Cinema album/playlist)
	 * in strict sequential chapter order (`isShuffle = false`), starting at `startIndex`
	 * (defaults to `0` — the very beginning!) and opening the Full-Screen Story Cinema Stage.
	 *
	 * @param {Array<any>} trackList
	 * @param {number} [startIndex=0]
	 * @param {number | null} [seekSec=null]
	 * @param {boolean} [autoPlay=true]
	 */
	launchStoryCinemaQueue(trackList, startIndex = 0, seekSec = null, autoPlay = true) {
		if (!Array.isArray(trackList) || trackList.length === 0) return;
		const safeIdx = Math.max(0, Math.min(trackList.length - 1, startIndex));
		const targetTrack = trackList[safeIdx];
		const cinemaEntitled = listenerVault.hasStoryCinemaEntitlement(
			targetTrack?.artistSlug,
			targetTrack?.albumSlug
		);
		this.isShuffle = false;
		this.loadQueue(trackList, safeIdx, autoPlay);
		if (typeof seekSec === 'number' && seekSec > 0) {
			setTimeout(() => this.seek(seekSec), 80);
		}
		if (!cinemaEntitled) {
			this.nowPlayingMode =
				this.cues.length > 0 || Boolean(targetTrack?.vttUrl) ? 'lyrics' : 'cover';
			this.openUpgradePrompt('cinema', targetTrack);
			return;
		}
		this.nowPlayingMode = 'cinema';
		this.toggleStage(true);
		if (this.shouldLaunchStoryCinemaFullscreen()) {
			this.cinemaFullscreenRequestTick += 1;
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
		this.queue = [...this.queue.slice(0, insertAt), track, ...this.queue.slice(insertAt)];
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
	 * Toggles 10-Foot Ambient Stage Mode (auto-dimming Now Playing header & footer controls
	 * after 4.5s of idle playback while respecting OS Reduce Motion and keyboard focus).
	 */
	toggleAmbientStage() {
		this.isAmbientStage = !this.isAmbientStage;
	}

	/**
	 * Switches the currently playing song to `targetTrack` (an alternate era, studio master,
	 * acoustic blueprint, deluxe remix, or live recording) **in place** inside `queue[currentIndex]`
	 * without wiping out the rest of the listener's Album, Marathon, or Custom Queue!
	 *
	 * @param {any} targetTrack
	 */
	switchActiveTrackVersion(targetTrack) {
		if (!targetTrack) return;
		if (this.queue.length === 0 || this.currentIndex < 0 || this.currentIndex >= this.queue.length) {
			this.loadQueue([targetTrack], 0, true);
			return;
		}
		const updatedQueue = [...this.queue];
		updatedQueue[this.currentIndex] = targetTrack;
		this.queue = updatedQueue;
		this._prebufferedUrl = '';

		const targetHasCinema =
			((Array.isArray(targetTrack.stageMedia) && targetTrack.stageMedia.length > 0) ||
				Boolean(targetTrack.domeProjectionScene)) &&
			listenerVault.hasStoryCinemaEntitlement(targetTrack.artistSlug, targetTrack.albumSlug);
		if (this.nowPlayingMode === 'versions') {
			this.nowPlayingMode = targetHasCinema ? 'cinema' : 'lyrics';
		} else if (this.nowPlayingMode === 'cinema' && !targetHasCinema) {
			this.nowPlayingMode = 'lyrics';
		}

		this.loadTrack(targetTrack, true, true);
	}

	/**
	 * Removes a track at `index` from the active queue while keeping `currentIndex` aligned.
	 * @param {number} index
	 */
	removeFromQueue(index) {
		if (index < 0 || index >= this.queue.length) return;
		if (index === this.currentIndex) {
			const remaining = this.queue.filter((_, idx) => idx !== index);
			this.queue = remaining;
			if (remaining.length === 0) {
				this.pause();
				this.currentIndex = -1;
			} else {
				this.currentIndex = Math.min(index, remaining.length - 1);
				this.loadTrack(remaining[this.currentIndex], this.isPlaying, true);
			}
			this.saveSession();
			return;
		}
		const nextQueue = this.queue.filter((_, idx) => idx !== index);
		if (index < this.currentIndex) {
			this.currentIndex -= 1;
		}
		this.queue = nextQueue;
		this._prebufferedUrl = '';
		this.saveSession();
	}

	/**
	 * Clears all upcoming songs after `currentIndex` while letting the currently playing song finish.
	 */
	clearUpcomingQueue() {
		if (this.currentIndex < 0 || this.currentIndex + 1 >= this.queue.length) return;
		this.queue = this.queue.slice(0, this.currentIndex + 1);
		this._prebufferedUrl = '';
		this.saveSession();
	}

	/**
	 * Saves the entire active `Up Next` queue as a Custom Playlist in `playlistManager`.
	 * @param {string} name
	 * @returns {string | null}
	 */
	saveCurrentQueueAsPlaylist(name) {
		if (!Array.isArray(this.queue) || this.queue.length === 0) return null;
		const cleanName = String(name || '').trim() || `${this.currentTrack.artist || 'Engine Room'} Mix`;
		const specs = this.queue
			.filter((t) => Boolean(t?.artistSlug && t?.albumSlug && t?.id))
			.map((t) => ({
				artistSlug: t.artistSlug,
				albumSlug: t.albumSlug,
				trackId: t.id
			}));
		if (specs.length === 0) return null;
		return playlistManager.createPlaylist(
			cleanName,
			`Saved from Up Next (${specs.length} songs)`,
			specs
		);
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
		// Note: Because RaggieSoft Engine Room now streams full High Quality (320 kbps) audio
		// natively, we no longer pop up an end-of-song banner nudging listeners away to
		// external DSPs.
		this.showDspNudgeBanner = false;

		if (this.sleepTimerStopAtEndOfSong) {
			this.sleepTimerStopAtEndOfSong = false;
			this.pause();
			this.seek(0);
			this.broadcastCompanionState();
			return;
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
		this.activeStreamUrl = '';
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
	 * Sets an in-app sleep timer in minutes (`null` to turn off) with a gentle
	 * **10-second volume fade-out** right before pausing so music never cuts off abruptly,
	 * restoring `_fadeGainMultiplier = 1` afterward for normal listening next morning!
	 *
	 * @param {number | null} minutes
	 */
	setSleepTimer(minutes) {
		this.sleepTimerStopAtEndOfSong = false;
		if (this._sleepTimeout) {
			clearTimeout(this._sleepTimeout);
			this._sleepTimeout = null;
		}
		if (this._sleepFadeInterval) {
			clearInterval(this._sleepFadeInterval);
			this._sleepFadeInterval = null;
		}
		this._fadeGainMultiplier = 1;

		if (!minutes || minutes <= 0) {
			this.sleepTimerMinutes = null;
			this.sleepTimerEnd = null;
			return;
		}

		this.sleepTimerMinutes = minutes;
		const totalMs = minutes * 60 * 1000;
		const fadeDurationMs = Math.min(10_000, Math.floor(totalMs * 0.5));
		const preFadeWaitMs = Math.max(0, totalMs - fadeDurationMs);
		this.sleepTimerEnd = Date.now() + totalMs;

		this._sleepTimeout = setTimeout(() => {
			this._sleepTimeout = null;
			const steps = 20;
			let currentStep = 0;
			const stepMs = Math.max(100, Math.floor(fadeDurationMs / steps));
			this._sleepFadeInterval = setInterval(() => {
				currentStep += 1;
				this._fadeGainMultiplier = Math.max(0.02, (steps - currentStep) / steps);
				if (currentStep >= steps) {
					clearInterval(this._sleepFadeInterval);
					this._sleepFadeInterval = null;
					this.pause();
					// Restore full gain envelope so the next Play tap is back at normal volume!
					this._fadeGainMultiplier = 1;
					this.sleepTimerMinutes = null;
					this.sleepTimerEnd = null;
				}
			}, stepMs);
		}, preFadeWaitMs);
	}

	/**
	 * Schedules playback to pause cleanly as soon as the currently playing song finishes
	 * (`Controls -> Sleep Timer -> End of Current Song` in the Menu Bar).
	 */
	setSleepTimerEndOfCurrentSong() {
		this.setSleepTimer(null);
		this.sleepTimerStopAtEndOfSong = true;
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
				queueKind: this.activeQueueKind,
				queueSourceSlug: this.activeQueueSourceSlug,
				collectionTitle: this.activeCollectionTitle,
				volume: this.volume,
				updatedAt: Date.now()
			};
			localStorage.setItem('raggiesoft-music-last-session', JSON.stringify(session));
			this.hasSavedSession = true;
			this.upsertQueueBookmarkIfApplicable();
		} catch {
			// localStorage full or restricted
		}
	}

	// =========================================================================
	// MULTI-SLOT BOOKMARKS, PRIVATE LISTENING HISTORY, & COMMUTE OFFLINE FILTER
	// =========================================================================

	/**
	 * Enables or disables 1-tap Downloaded-Only Commute Mode (`offlineOnlyMode`).
	 * @param {boolean} enabled
	 */
	setOfflineOnlyMode(enabled) {
		this.offlineOnlyMode = Boolean(enabled);
		this.persistAudioPrefs();
	}

	toggleOfflineOnlyMode() {
		this.setOfflineOnlyMode(!this.offlineOnlyMode);
	}

	/**
	 * Returns `true` when `track` belongs to an offline-saved album/playlist or an installed
	 * desktop High-Quality Album Pack so it plays with zero mobile data usage.
	 * @param {any} track
	 * @returns {boolean}
	 */
	isTrackAvailableOffline(track) {
		if (!track) return false;
		if (
			track.artistSlug &&
			track.albumSlug &&
			(offlineAudioManager.isAlbumSaved(track.artistSlug, track.albumSlug) ||
				listenerVault.isHighQualityInstalled(track.artistSlug, track.albumSlug))
		) {
			return true;
		}
		if (track.playlistSlug && offlineAudioManager.isPlaylistSaved(track.playlistSlug)) {
			return true;
		}
		const cleanStd = String(track.audioUrl || '').split('?')[0];
		const cleanHq = String(track.hqAudioUrl || '').split('?')[0];
		for (const item of offlineAudioManager.items) {
			if (!Array.isArray(item?.cachedUrls)) continue;
			if (
				(cleanStd && item.cachedUrls.includes(cleanStd)) ||
				(cleanHq && item.cachedUrls.includes(cleanHq))
			) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Filters a candidate track array down to offline-available recordings whenever
	 * `this.offlineOnlyMode` is active.
	 * @param {Array<any>} tracks
	 * @returns {Array<any>}
	 */
	filterTracksForOfflineMode(tracks) {
		if (!Array.isArray(tracks)) return [];
		if (!this.offlineOnlyMode) return tracks;
		return tracks.filter((t) => this.isTrackAvailableOffline(t));
	}

	/**
	 * Looks up a saved multi-slot bookmark for `(queueKind, sourceSlug)`.
	 * @param {'studioMarathon' | 'storyPlaylist' | 'novelSoundtrack'} queueKind
	 * @param {string} sourceSlug
	 */
	getQueueBookmark(queueKind, sourceSlug) {
		const key = `${queueKind}:${String(sourceSlug || '').toLowerCase()}`;
		return this.queueBookmarks[key] || null;
	}

	/**
	 * Automatically records an independent multi-slot bookmark whenever the active
	 * queue is a Studio Marathon, Story Playlist / Story Cinema Show, or Novel Soundtrack.
	 */
	upsertQueueBookmarkIfApplicable() {
		if (typeof window === 'undefined' || !this.currentTrack?.id || this.queue.length === 0) return;
		if (
			this.activeQueueKind !== 'studioMarathon' &&
			this.activeQueueKind !== 'storyPlaylist' &&
			this.activeQueueKind !== 'novelSoundtrack'
		) {
			return;
		}
		const cleanSlug = String(this.activeQueueSourceSlug || '')
			.trim()
			.toLowerCase();
		if (!cleanSlug) return;
		const key = `${this.activeQueueKind}:${cleanSlug}`;
		const entry = {
			key,
			queueKind: this.activeQueueKind,
			sourceSlug: cleanSlug,
			collectionTitle:
				this.activeCollectionTitle ||
				this.currentTrack.playlistTitle ||
				this.currentTrack.novelBookTitle ||
				this.currentTrack.album ||
				'Saved Queue',
			trackId: this.currentTrack.id,
			fileName: this.currentTrack.fileName || '',
			trackTitle: this.currentTrack.title,
			artistName: this.currentTrack.artist,
			albumTitle: this.currentTrack.album,
			artwork: this.currentTrack.artwork || '',
			trackIndex: Math.max(0, this.currentIndex),
			totalTracks: this.queue.length,
			positionSeconds: Math.max(0, Math.floor(this.currentTime || 0)),
			isStoryCinemaMovie: Boolean(this.currentTrack.isStoryCinemaMovie),
			updatedAt: Date.now()
		};
		this.queueBookmarks = {
			...this.queueBookmarks,
			[key]: entry
		};
		try {
			localStorage.setItem(QUEUE_BOOKMARKS_STORAGE_KEY, JSON.stringify(this.queueBookmarks));
		} catch {
			// Ignore storage restrictions
		}
	}

	/**
	 * Resumes a saved Studio Marathon, Story Playlist / Story Cinema Show, or Novel Soundtrack
	 * right at its saved song and timestamp!
	 *
	 * @param {any} bookmarkOrKey
	 * @param {Array<any>} [catalog=allAlbums]
	 * @returns {boolean}
	 */
	resumeQueueBookmark(bookmarkOrKey, catalog = allAlbums) {
		const bm =
			typeof bookmarkOrKey === 'string' ? this.queueBookmarks[bookmarkOrKey] : bookmarkOrKey;
		if (!bm || !bm.queueKind || !bm.sourceSlug) return false;

		/** @type {Array<any>} */
		let resolvedTracks = [];
		let isMovie = Boolean(bm.isStoryCinemaMovie);
		let collectionTitle = bm.collectionTitle || '';

		if (bm.queueKind === 'studioMarathon') {
			const built = getArtistStudioPlaylist(bm.sourceSlug, catalog);
			if (built?.tracks?.length) {
				resolvedTracks = built.tracks;
				collectionTitle = built.title;
			}
		} else if (bm.queueKind === 'storyPlaylist') {
			const built = getCuratedPlaylistBySlug(bm.sourceSlug, catalog);
			if (built?.tracks?.length) {
				resolvedTracks = built.tracks;
				isMovie = Boolean(built.isStoryCinemaMovie);
				collectionTitle = built.title;
			}
		} else if (bm.queueKind === 'novelSoundtrack') {
			const allNovels = getNovelSoundtracks(catalog);
			const matched = allNovels.find(
				(n) => n.bookSlug.toLowerCase() === String(bm.sourceSlug).toLowerCase()
			);
			if (matched?.tracks?.length) {
				resolvedTracks = matched.tracks;
				collectionTitle = matched.bookTitle;
			}
		}

		if (resolvedTracks.length === 0) {
			return this.resumeLastSession(true);
		}

		let targetIdx = resolvedTracks.findIndex(
			(t) => (bm.fileName && t.fileName === bm.fileName) || (bm.trackId && t.id === bm.trackId)
		);
		if (targetIdx < 0) {
			targetIdx = Math.max(0, Math.min(resolvedTracks.length - 1, Number(bm.trackIndex || 0)));
		}

		this.isShuffle = false;
		if (isMovie) {
			this.launchStoryCinemaQueue(resolvedTracks, targetIdx, Number(bm.positionSeconds || 0), true);
			this.activeQueueKind = bm.queueKind;
			this.activeQueueSourceSlug = bm.sourceSlug;
			this.activeCollectionTitle = collectionTitle;
		} else {
			this.loadQueue(resolvedTracks, targetIdx, true, {
				queueKind: bm.queueKind,
				sourceSlug: bm.sourceSlug,
				collectionTitle
			});
			if (Number(bm.positionSeconds || 0) > 0) {
				setTimeout(() => this.seek(Number(bm.positionSeconds)), 85);
			}
		}
		return true;
	}

	/**
	 * Removes a single saved marathon/show bookmark key.
	 * @param {string} key
	 */
	removeQueueBookmark(key) {
		if (!key || !this.queueBookmarks[key]) return;
		const next = { ...this.queueBookmarks };
		delete next[key];
		this.queueBookmarks = next;
		try {
			localStorage.setItem(QUEUE_BOOKMARKS_STORAGE_KEY, JSON.stringify(this.queueBookmarks));
		} catch {
			// Ignore
		}
	}

	/**
	 * Clears all saved marathon, story show, and novel soundtrack bookmarks.
	 */
	clearQueueBookmarks() {
		this.queueBookmarks = {};
		if (typeof window !== 'undefined') {
			try {
				localStorage.removeItem(QUEUE_BOOKMARKS_STORAGE_KEY);
			} catch {
				// Ignore
			}
		}
	}

	/**
	 * Records a song play privately in `localStorage` (`<= 30` recent track keys + local play counts).
	 * Zero external analytics or network requests are ever sent.
	 * @param {any} track
	 */
	recordListeningHistory(track) {
		if (typeof window === 'undefined' || !track?.artistSlug || !track?.albumSlug || !track?.id) {
			return;
		}
		const canonicalKey = `${track.artistSlug}/${track.albumSlug}/${track.fileName || track.id}`;
		const filteredRecent = this.recentTrackIds.filter((k) => k !== canonicalKey);
		this.recentTrackIds = [canonicalKey, ...filteredRecent].slice(0, 30);
		this.playCountsById = {
			...this.playCountsById,
			[canonicalKey]: (this.playCountsById[canonicalKey] || 0) + 1
		};
		try {
			localStorage.setItem(
				LISTENING_HISTORY_STORAGE_KEY,
				JSON.stringify({
					recentTrackIds: this.recentTrackIds,
					playCountsById: this.playCountsById,
					updatedAt: Date.now()
				})
			);
		} catch {
			// Ignore
		}
	}

	/**
	 * Resolves canonical `${artistSlug}/${albumSlug}/${fileNameOrId}` history keys into live catalog tracks.
	 * @param {string[]} keys
	 * @param {Array<any>} [catalog=allAlbums]
	 * @returns {Array<any>}
	 */
	resolveHistoryTracks(keys, catalog = allAlbums) {
		if (!Array.isArray(keys) || keys.length === 0) return [];
		/** @type {Map<string, any>} */
		const lookup = new Map();
		for (const alb of catalog || []) {
			for (const tr of formatAlbumQueue(alb)) {
				if (tr.fileName) {
					lookup.set(`${alb.artistSlug}/${alb.slug}/${tr.fileName}`, tr);
				}
				lookup.set(`${alb.artistSlug}/${alb.slug}/${tr.id}`, tr);
			}
		}
		const resolved = [];
		for (const k of keys) {
			const match = lookup.get(k);
			if (match) resolved.push(match);
		}
		return this.filterTracksForOfflineMode(resolved);
	}

	/**
	 * Returns up to 20 recently played songs (respecting Downloaded-Only Commute Mode when active).
	 * @param {Array<any>} [catalog=allAlbums]
	 */
	getRecentlyPlayedTracks(catalog = allAlbums) {
		return this.resolveHistoryTracks(this.recentTrackIds, catalog).slice(0, 20);
	}

	/**
	 * Returns up to 20 most-played songs sorted by local play count descending.
	 * @param {Array<any>} [catalog=allAlbums]
	 */
	getMostPlayedTracks(catalog = allAlbums) {
		const entries = Object.entries(this.playCountsById);
		if (entries.length === 0) return [];
		const rankedKeys = entries
			.sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0].localeCompare(b[0])))
			.slice(0, 24)
			.map(([k]) => k);
		return this.resolveHistoryTracks(rankedKeys, catalog).slice(0, 20);
	}

	/**
	 * Clears private on-device listening history (`Recently Played` & `Most Played`).
	 */
	clearListeningHistory() {
		this.recentTrackIds = [];
		this.playCountsById = {};
		if (typeof window !== 'undefined') {
			try {
				localStorage.removeItem(LISTENING_HISTORY_STORAGE_KEY);
			} catch {
				// Ignore
			}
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
	 * Rehydrates a track object saved in `localStorage` against the latest compiled
	 * `allAlbums` catalog so updated `.vtt` cache-busting hashes (`?v=<sha8>`),
	 * refreshed Story Cinema `stageMedia` timestamps, and updated lyric sheets take
	 * effect immediately when a listener resumes a prior session.
	 *
	 * @param {any} savedTrack
	 * @returns {any}
	 */
	_rehydrateSavedTrack(savedTrack) {
		if (!savedTrack || typeof savedTrack !== 'object') return savedTrack;
		const targetArtist = String(savedTrack.artistSlug || '').trim();
		const targetAlbum = String(savedTrack.albumSlug || '').trim();
		const targetFile = String(savedTrack.fileName || '').trim();
		const targetId = String(savedTrack.id || '').trim();
		const targetSlug = String(savedTrack.slug || '').trim();
		const targetIsrc = String(savedTrack.isrc || '').trim().toUpperCase();

		const matchedAlbum =
			allAlbums.find((a) => a.artistSlug === targetArtist && a.slug === targetAlbum) ||
			allAlbums.find((a) =>
				(a.tracks || []).some(
					(t) =>
						(targetId && t.id === targetId) ||
						(targetIsrc && (t.isrc || '').trim().toUpperCase() === targetIsrc)
				)
			);
		if (!matchedAlbum) return savedTrack;

		const freshQueue = formatAlbumQueue(matchedAlbum);
		const freshTrack = freshQueue.find(
			(t) =>
				(targetFile && t.fileName === targetFile) ||
				(targetId && t.id === targetId) ||
				(targetSlug && t.slug === targetSlug) ||
				(targetIsrc && (t.isrc || '').trim().toUpperCase() === targetIsrc)
		);
		if (!freshTrack) return savedTrack;
		const merged = { ...savedTrack, ...freshTrack };
		if (savedTrack.activeStageShowId && Array.isArray(freshTrack.stageShows)) {
			const pinnedShow = freshTrack.stageShows.find(
				(/** @type {any} */ s) => s.id === savedTrack.activeStageShowId
			);
			if (pinnedShow && Array.isArray(pinnedShow.media) && pinnedShow.media.length > 0) {
				merged.stageMedia = pinnedShow.media;
				merged.activeStageShowId = pinnedShow.id;
			}
		}
		return merged;
	}

	/**
	 * Resumes playback from the saved session ("Continue Listening").
	 * @param {boolean} [autoStart=true]
	 * @returns {boolean}
	 */
	resumeLastSession(autoStart = true) {
		const session = this.getSavedSession();
		if (!session || !session.track || !session.track.audioUrl) return false;
		const freshTrack = this._rehydrateSavedTrack(session.track);
		if (Array.isArray(session.queue) && session.queue.length > 0) {
			this.queue = session.queue.map((/** @type {any} */ item) => this._rehydrateSavedTrack(item));
			this.currentIndex = session.currentIndex >= 0 ? session.currentIndex : 0;
		}
		if (session.queueKind) {
			this.activeQueueKind = session.queueKind;
			this.activeQueueSourceSlug = session.queueSourceSlug || '';
			this.activeCollectionTitle = session.collectionTitle || '';
		}
		this.loadTrack(freshTrack, autoStart);
		if (session.time > 0) {
			setTimeout(() => this.seek(session.time), 80);
		}
		return true;
	}

	checkSavedSession() {
		const session = this.getSavedSession();
		if (session && session.track) {
			session.track = this._rehydrateSavedTrack(session.track);
		}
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
			this.baseCues = this.parseVtt(text);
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
			/(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[.,](\d{2,3})\s*-->\s*(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[.,](\d{2,3})/;

		for (let i = 0; i < lines.length; i++) {
			const match = lines[i].match(timeRegex);
			if (match) {
				const startHours = parseInt(match[1] || '0', 10);
				const startMins = parseInt(match[2], 10);
				const startSecs = parseInt(match[3], 10);
				const startMsRaw = match[4].padEnd(3, '0');
				const startMs = parseInt(startMsRaw, 10);
				const start = startHours * 3600 + startMins * 60 + startSecs + startMs / 1000;

				const endHours = parseInt(match[5] || '0', 10);
				const endMins = parseInt(match[6], 10);
				const endSecs = parseInt(match[7], 10);
				const endMsRaw = match[8].padEnd(3, '0');
				const endMs = parseInt(endMsRaw, 10);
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
