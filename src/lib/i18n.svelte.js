/**
 * @license MIT
 * ============================================================================
 * FILE: src/lib/i18n.svelte.js
 * APP:  RaggieSoft Engine Room (https://music.raggiesoft.com)
 * ============================================================================
 * PLAIN-ENGLISH OVERVIEW (100-LEVEL SVELTE 5 GUIDE):
 *   What does this module do?
 *     Provides the unified `en-US` text, UTC-safe release-date formatting,
 *     lyric/liner-note Markdown rendering, and Story Cinema scene field helpers
 *     (`musicI18n`) consumed across RaggieSoft Engine Room.
 *
 *   Why is it standardized strictly on `en-US`?
 *     Under the RaggieSoft Network `en-US` Language Standard (`GEMINI.md` &
 *     `llms/llms-stardust-engine-cms.txt` §12C), RaggieSoft Engine Room operates
 *     exclusively in English (US), while displaying a helpful vocal-language
 *     badge whenever an individual song's vocals are sung in Japanese
 *     (`track.sungLanguage === 'ja'`). On startup, `musicI18n.init()` enforces
 *     `<html lang="en-US">` and expires any legacy `rs_valdaura_locale` cookie.
 * ============================================================================
 */

import { formatStardustMarkdown } from './data/musicData.js';

const EN_US_MONTHS = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
];

/**
 * Formats an ISO-8601 calendar date (`YYYY-MM-DD`, `YYYY-MM`, `YYYY`), active-years
 * range (`1985–Present`), or fallback year into readable `en-US` prose with zero
 * timezone shift.
 *
 * @param {string | number | undefined | null} rawDate
 * @param {string | number | undefined | null} [fallbackYear]
 * @returns {string}
 */
export function formatReleaseDate(rawDate, fallbackYear = '') {
	const raw = String(rawDate ?? fallbackYear ?? '').trim();
	if (!raw) return '';

	// Preserve active-years ranges like `1985–Present` or bare 4-digit years (`1997`)
	if (/\bPresent\b/i.test(raw) || /^\d{4}$/.test(raw)) {
		return raw;
	}

	// Year + Month (`YYYY-MM`, e.g. `2002-10` -> `October 2002`)
	const ymMatch = /^(\d{4})-(\d{2})$/.exec(raw);
	if (ymMatch) {
		const year = Number(ymMatch[1]);
		const monthIdx = Number(ymMatch[2]) - 1;
		if (monthIdx >= 0 && monthIdx <= 11) {
			return `${EN_US_MONTHS[monthIdx]} ${year}`;
		}
	}

	// Full Calendar Date (`YYYY-MM-DD`, e.g. `1997-11-18` -> `November 18, 1997`)
	const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
	if (ymdMatch) {
		const year = Number(ymdMatch[1]);
		const monthIdx = Number(ymdMatch[2]) - 1;
		const day = Number(ymdMatch[3]);
		if (monthIdx >= 0 && monthIdx <= 11 && day >= 1 && day <= 31) {
			return `${EN_US_MONTHS[monthIdx]} ${day}, ${year}`;
		}
	}

	return raw;
}

/**
 * Stamps `<html lang="en-US">` and cleans up any stale `notranslate` attributes
 * or legacy `.raggiesoft.com` `rs_valdaura_locale` cookies from older sessions.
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
		document.cookie =
			'rs_valdaura_locale=; Path=/; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT';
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

class MusicUiTextHelpers {
	// Kept at `'en-us'` for deterministic compatibility across layout/page consumers.
	locale = 'en-us';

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
		return formatReleaseDate(rawDate, fallbackYear);
	}

	/** @param {any} track */
	trackTitle(track) {
		return track?.title || '';
	}

	/**
	 * @param {string | null | undefined} versionStr
	 * @param {any} [track]
	 */
	trackVersion(versionStr, track = null) {
		return String(versionStr || track?.version || '').trim();
	}

	/**
	 * Displays a helpful vocal-language badge when a track's vocals are sung in Japanese (`'ja'`).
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

	/** @param {any} album @returns {any[]} */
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

	scheduleApply() {
		enforceEnglishDocumentState();
	}

	init() {
		if (typeof window !== 'undefined') {
			enforceEnglishDocumentState();
		}
	}
}

export const musicI18n = new MusicUiTextHelpers();
