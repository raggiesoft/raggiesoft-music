/**
 * @license MIT
 * ============================================================================
 * FILE: src/lib/i18n.svelte.js
 * APP:  The Listening Room (https://music.raggiesoft.com)
 * ============================================================================
 * PLAIN-ENGLISH OVERVIEW (100-LEVEL SVELTE 5 GUIDE):
 *   What does this module do?
 *     Provides the unified `en-US` text, release-date, lyric, liner-note, and
 *     Story Cinema scene projection helpers (`musicI18n`) consumed across every
 *     route and modal of The Listening Room.
 *
 *   Why is it standardized on `en-US`?
 *     Under the RaggieSoft Network `en-US` Language Standard (`GEMINI.md` &
 *     `llms/llms-stardust-engine-cms.txt` §12C), The Listening Room and all
 *     consumer/studio properties operate strictly in English (US) (while
 *     preserving non-English sung-vocal notices such as Japanese tracks when
 *     `track.sungLanguage` is `'ja'`). On initialization, `musicI18n.init()`
 *     enforces `<html lang="en-US">` and expires any stale `rs_valdaura_locale`
 *     cookie left over from earlier sessions.
 * ============================================================================
 */

import { formatStardustMarkdown } from './data/musicData.js';
import { formatLocalizedReleaseDate } from './i18nExtraPhrases.js';

export const MUSIC_LOCALE_OPTIONS = [
	{ code: 'en-us', label: 'English (US)', shortBadge: 'EN-US', htmlLang: 'en-US' }
];

/**
 * Normalizes any raw locale string to `'en-us'`.
 * @param {string | null | undefined} _raw
 * @returns {string}
 */
export function normalizeMusicLocale(_raw) {
	return 'en-us';
}

/**
 * Returns the canonical `'en-us'` locale for The Listening Room.
 * @returns {string}
 */
export function detectMusicLocale() {
	return 'en-us';
}

/**
 * Stamps `<html lang="en-US">` and removes any stale `notranslate` attributes
 * or legacy `.raggiesoft.com` `rs_valdaura_locale` cookies.
 */
function enforceEnglishDocumentState() {
	if (typeof document === 'undefined' || !document.documentElement) return;
	const root = document.documentElement;
	root.setAttribute('lang', 'en-US');
	root.setAttribute('data-site-locale', 'en-us');
	root.removeAttribute('translate');
	root.classList.remove('notranslate');

	const existingMeta = document.head
		? document.head.querySelector('meta[name="google"][content="notranslate"]')
		: null;
	if (existingMeta && existingMeta.parentNode) {
		existingMeta.parentNode.removeChild(existingMeta);
	}

	try {
		document.cookie = 'rs_valdaura_locale=; Path=/; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT';
		const host = String(window.location.hostname || '').toLowerCase();
		if (host === 'raggiesoft.com' || host.endsWith('.raggiesoft.com')) {
			document.cookie =
				'rs_valdaura_locale=; Domain=.raggiesoft.com; Path=/; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; Secure';
		}
		localStorage.removeItem('rs_valdaura_locale');
	} catch {
		// Ignore storage/cookie restrictions in sandboxed WebViews
	}
}

class MusicUiI18nStore {
	// Svelte 5 reactive state property kept on `'en-us'` so existing `$derived(...)`
	// consumers across layouts and components stay 100% reactive and type-safe.
	locale = $state('en-us');

	/** @param {string} _rawLocale */
	async loadPack(_rawLocale) {
		// No external locale packs needed in `en-US` mode.
	}

	/**
	 * Pass-through UI phrase helper (`musicI18n.t('...')`).
	 * @param {string} englishPhrase
	 * @returns {string}
	 */
	t(englishPhrase) {
		return englishPhrase || '';
	}

	/**
	 * Pass-through catalog prose helper (`musicI18n.c('...')`).
	 * @param {string | null | undefined} englishText
	 * @returns {string}
	 */
	c(englishText) {
		return englishText ? String(englishText) : '';
	}

	/**
	 * Formats an ISO-8601 release date (`YYYY-MM-DD`, `YYYY-MM`, `YYYY`) in `en-US`.
	 * @param {string | number | null | undefined} rawDate
	 * @param {string | number | null | undefined} [fallbackYear]
	 * @returns {string}
	 */
	formatDate(rawDate, fallbackYear = '') {
		return formatLocalizedReleaseDate('en-us', rawDate, fallbackYear);
	}

	/** @param {any} _track */
	trackEntry(_track) {
		return null;
	}

	/** @param {any} track */
	trackTitle(track) {
		return track?.title || '';
	}

	/** @param {any} _track */
	trackOriginalTitle(_track) {
		return '';
	}

	/**
	 * @param {string | null | undefined} versionStr
	 * @param {any} [track]
	 */
	trackVersion(versionStr, track = null) {
		return String(versionStr || track?.version || '').trim();
	}

	/**
	 * Displays a helpful vocal-language badge when a track is sung in Japanese (`'ja'`).
	 * @param {any} track
	 */
	trackSungLanguageNotice(track) {
		if (!track) return '';
		const sung = String(track.sungLanguage || 'en-US').toLowerCase();
		if (sung === 'ja' || sung.startsWith('ja-')) {
			return 'Vocals sung in Japanese';
		}
		return '';
	}

	/** @param {any} track */
	trackLoreHtml(track) {
		if (!track?.loreNote) return '';
		return track.loreNoteHtml || formatStardustMarkdown(track.loreNote);
	}

	/** @param {any} track */
	trackLoreText(track) {
		return track?.loreNote ? String(track.loreNote) : '';
	}

	/** @param {any} track */
	trackLyricsHtml(track) {
		if (!track) return '';
		return track.lyricsHtml || formatStardustMarkdown(track.lyrics || '');
	}

	/** @param {any} track */
	trackLyricsText(track) {
		return track?.lyrics || '';
	}

	/** @param {any} track */
	trackVttUrl(track) {
		return track?.vttUrl || '';
	}

	/**
	 * @param {any} _track
	 * @param {Array<{ start: number, end: number, text: string }>} baseCues
	 */
	localizeCues(_track, baseCues) {
		return Array.isArray(baseCues) ? baseCues : [];
	}

	/** @param {any} album */
	albumDescription(album) {
		return album?.description || '';
	}

	/** @param {any} album */
	albumSubtitle(album) {
		return album?.subtitle || '';
	}

	/** @param {string | null | undefined} genre */
	albumGenre(genre) {
		return genre || '';
	}

	/** @param {any} album @returns {string[]} */
	albumLinerNotes(album) {
		return Array.isArray(album?.linerNotes) ? album.linerNotes : [];
	}

	/** @param {any} album @returns {any[]} */
	albumStudioArchives(album) {
		return Array.isArray(album?.studioArchives) ? album.studioArchives : [];
	}

	/** @param {any} album */
	albumLiveTranscript(album) {
		return album?.liveTranscript || null;
	}

	/** @param {any} album */
	albumLoreLinks(album) {
		return Array.isArray(album?.loreLinks) ? album.loreLinks : [];
	}

	/** @param {any} album */
	albumDspNotice(album) {
		return album?.dspNotice || '';
	}

	/** @param {string | null | undefined} name */
	discName(name) {
		return name || '';
	}

	/** @param {any} artist */
	artistDescription(artist) {
		return artist?.description || '';
	}

	/** @param {any} artist @returns {string[]} */
	artistGenres(artist) {
		return Array.isArray(artist?.genres) ? artist.genres : [];
	}

	/** @param {any} artist */
	artistYearsActive(artist) {
		return this.formatDate(artist?.yearsActive || '');
	}

	/** @param {any} scene */
	sceneKicker(scene) {
		return scene?.kicker || '';
	}

	/** @param {any} scene */
	sceneCaption(scene) {
		return scene?.caption || '';
	}

	/** @param {any} scene */
	sceneAlt(scene) {
		return String(scene?.alt || '').trim();
	}

	/** @param {any} pl */
	playlist(pl) {
		return pl;
	}

	/**
	 * Keeps `this.locale = 'en-us'` if invoked by legacy WebView2 host messages.
	 * @param {string} _rawCode
	 * @param {{ notifyNativeHost?: boolean }} [_options]
	 */
	setLocale(_rawCode, _options = {}) {
		this.locale = 'en-us';
		enforceEnglishDocumentState();
	}

	applyDom() {
		enforceEnglishDocumentState();
	}

	scheduleApply() {
		enforceEnglishDocumentState();
	}

	init() {
		this.locale = 'en-us';
		if (typeof window !== 'undefined') {
			enforceEnglishDocumentState();
		}
	}
}

export const musicI18n = new MusicUiI18nStore();
