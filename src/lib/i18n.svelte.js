/**
 * @license MIT
 * ============================================================================
 * FILE: src/lib/i18n.svelte.js
 * APP:  The Listening Room (https://music.raggiesoft.com)
 * ============================================================================
 * PLAIN-ENGLISH OVERVIEW (100-LEVEL SVELTE 5 & MULTILINGUAL WEB GUIDE):
 *   What does this module do?
 *     Implements complete, instant 9-language UI Chrome Localization (`en-us`,
 *     `x-valdauran`, `fr-ca`, `en-gb`, `en-ca`, `de`, `fr`, `cs`, `la`) across
 *     every screen, modal, player bar, and Full-Screen Stage View of The
 *     Listening Room—all from clean, slug-free URLs synced automatically with
 *     the shared `.raggiesoft.com` network language cookie (`rs_valdaura_locale`)
 *     and the `rs:locale-change` browser event!
 *
 *   Phase 1 vs. Phase 2 Catalog Translation Roadmap:
 *     - Phase 1 (Live Now): UI chrome buttons ("Play", "Queue", "Lyrics", "Radio")
 *       speak all 9 languages while song titles, band names, and lyrics remain
 *       untouched (`[id^="stage-timeline-"]`, `[id^="drawer-timeline-"]`,
 *       `[data-page-timeline-id]`, `.er-lyrics-prose`, `.er-lore-prose`).
 *     - Phase 2 Roadmap TODO: All songs across all Engine Room Records bands get
 *       official 9-language translations of their song titles/names and lyrics
 *       (`en-us`, `x-valdauran`, `fr-ca`, `en-gb`, `en-ca`, `de`, `fr`, `cs`, `la`),
 *       while Suno audio remains rendered in `en-US` (unless a specific track
 *       calls for another sung language, such as Japanese songs).
 *
 *   How Static Phrases + Dynamic Pattern Rules Work Together:
 *     1. `MUSIC_UI_PHRASES` translates exact labels, headings, buttons, tooltips,
 *        and ARIA labels across all 8 non-`en-us` languages (including British &
 *        Canadian English regional orthography, authentic Occitan-Catalan-rooted
 *        Valdauràn with `notranslate` protection, Québécois & European French,
 *        German, Czech, and Classical Roman Latin).
 *     2. `translateDynamicMusicPattern()` translates live Svelte interpolated
 *        badges and counters (`Scene 12 of 20`, `20 Synchronized Story Scenes`,
 *        `Quality: Auto • 320k HQ`, `Sound: Original`, `Sleep: 15m`, `Queue (15)`,
 *        `Disc 1 • Track 4`, `15 Songs`, `40 Releases`, etc.) on the fly!
 * ============================================================================
 */

import { SvelteURLSearchParams } from 'svelte/reactivity';
import { formatStardustMarkdown } from './data/musicData.js';
import {
	applyRegionalEnglishClient,
	formatLocalizedReleaseDate,
	MUSIC_UI_EXTRA_PHRASES,
	translateExtraDynamicMusicPattern
} from './i18nExtraPhrases.js';

/**
 * Canonical 9-language catalog in official RaggieSoft Network order.
 */
export const MUSIC_LOCALE_OPTIONS = [
	{ code: 'en-us', label: 'English (US)', shortBadge: 'EN-US', htmlLang: 'en-US' },
	{ code: 'x-valdauran', label: 'Valdauràn', shortBadge: 'VAL', htmlLang: 'x-valdauran' },
	{ code: 'fr-ca', label: 'Français (Canada)', shortBadge: 'FR-CA', htmlLang: 'fr-CA' },
	{ code: 'en-gb', label: 'English (UK)', shortBadge: 'EN-GB', htmlLang: 'en-GB' },
	{ code: 'en-ca', label: 'English (Canada)', shortBadge: 'EN-CA', htmlLang: 'en-CA' },
	{ code: 'de', label: 'Deutsch', shortBadge: 'DE', htmlLang: 'de-DE' },
	{ code: 'fr', label: 'Français', shortBadge: 'FR', htmlLang: 'fr-FR' },
	{ code: 'cs', label: 'Čeština', shortBadge: 'CS', htmlLang: 'cs-CZ' },
	{ code: 'la', label: 'Latina (Romana)', shortBadge: 'LA', htmlLang: 'la' }
];

const SUPPORTED_LOCALES = MUSIC_LOCALE_OPTIONS.map((o) => o.code);

const EXCLUDED_SELECTOR =
	'.er-lyrics-prose, [id^="lyric-cue-"], [id^="stage-timeline-"], [id^="drawer-timeline-"], [data-page-timeline-id], [data-no-ui-i18n], pre, code, script, style, textarea, svg, rs-settings-panel, rs-ui-shell, .rs-network-bar';

/**
 * Normalizes any raw locale code or query parameter into one of the 9 canonical codes.
 * @param {string | null | undefined} raw
 * @returns {string}
 */
export function normalizeMusicLocale(raw) {
	const c = String(raw || '')
		.trim()
		.toLowerCase()
		.replace(/_/g, '-');
	if (!c) return 'en-us';
	if (SUPPORTED_LOCALES.includes(c)) return c;
	if (c === 'valdauran') return 'x-valdauran';
	if (c.startsWith('fr-ca')) return 'fr-ca';
	if (c.startsWith('en-gb') || c.startsWith('en-uk')) return 'en-gb';
	if (c.startsWith('en-ca')) return 'en-ca';
	if (c.startsWith('de')) return 'de';
	if (c.startsWith('fr')) return 'fr';
	if (c.startsWith('cs')) return 'cs';
	if (c === 'la' || c.startsWith('la-')) return 'la';
	return 'en-us';
}

/**
 * Detects the visitor's active language from `window.RaggieSoftI18n`, `?lang=`,
 * the shared `.raggiesoft.com` `rs_valdaura_locale` cookie, or `localStorage`.
 * @returns {string}
 */
export function detectMusicLocale() {
	if (typeof window === 'undefined') return 'en-us';
	try {
		const qp = new SvelteURLSearchParams(window.location.search || '');
		const qLang = qp.get('lang') || qp.get('locale');
		if (qLang) return normalizeMusicLocale(qLang);
	} catch {
		// Ignore
	}
	try {
		const w = /** @type {any} */ (window);
		if (w.RaggieSoftI18n && typeof w.RaggieSoftI18n.getLocale === 'function') {
			const hubLoc = w.RaggieSoftI18n.getLocale();
			if (hubLoc) return normalizeMusicLocale(hubLoc);
		}
	} catch {
		// Ignore
	}
	try {
		const parts = (document.cookie || '').split(';');
		for (const raw of parts) {
			const kv = raw.trim();
			if (kv.startsWith('rs_valdaura_locale=')) {
				return normalizeMusicLocale(decodeURIComponent(kv.slice(19)));
			}
		}
	} catch {
		// Ignore
	}
	try {
		const ls = localStorage.getItem('rs_valdaura_locale');
		if (ls) return normalizeMusicLocale(ls);
	} catch {
		// Ignore
	}
	return 'en-us';
}

/**
 * Applies `<html lang="...">`, `data-site-locale`, and Valdauràn `notranslate` protection.
 * @param {string} locale
 */
function applyDocumentHtmlLang(locale) {
	if (typeof document === 'undefined' || !document.documentElement) return;
	const opt = MUSIC_LOCALE_OPTIONS.find((o) => o.code === locale) || MUSIC_LOCALE_OPTIONS[0];
	const root = document.documentElement;
	root.setAttribute('lang', opt.htmlLang);
	root.setAttribute('data-site-locale', opt.code);

	const existingMeta = document.head
		? document.head.querySelector('meta[name="google"][content="notranslate"]')
		: null;
	if (opt.code === 'x-valdauran') {
		root.setAttribute('translate', 'no');
		root.classList.add('notranslate');
		if (!existingMeta && document.head) {
			const m = document.createElement('meta');
			m.setAttribute('name', 'google');
			m.setAttribute('content', 'notranslate');
			document.head.appendChild(m);
		}
	} else {
		root.removeAttribute('translate');
		root.classList.remove('notranslate');
		if (existingMeta && existingMeta.parentNode) {
			existingMeta.parentNode.removeChild(existingMeta);
		}
	}
}

/** @type {Record<string, Record<string, string>>} */
const MUSIC_UI_PHRASES = {
	'en-gb': {
		Language: 'Language',
		'Choose Language': 'Choose Language',
		'💾 Backup & Favorites': '💾 Backup & Favourites',
		Favorites: 'Favourites',
		Favorite: 'Favourite',
		'♡ Favorite': '♡ Favourite',
		'♥ Saved': '♥ Saved',
		'Save to Favorites': 'Save to Favourites',
		'Save song to Favorites': 'Save song to Favourites',
		'Saved in Favorites': 'Saved in Favourites',
		'Remove from Favorites': 'Remove from Favourites',
		'Remove song from Favorites': 'Remove song from Favourites',
		'Favorite Albums': 'Favourite Albums',
		'Play All Favorites': 'Play All Favourites',
		'Synchronized Lyrics': 'Synchronised Lyrics',
		'Synchronized Sing-Along Lyrics': 'Synchronised Sing-Along Lyrics',
		'• Synced Lyrics': '• Synchronised Lyrics',
		'• Synced Lyrics (Sing Along)': '• Synchronised Lyrics (Sing Along)',
		'• ✓ Verified Synced Lyrics': '• ✓ Verified Synchronised Lyrics',
		'• ✓ Verified Synced Lyrics (Sing Along)': '• ✓ Verified Synchronised Lyrics (Sing Along)',
		'Official Catalog Registry ↗': 'Official Catalogue Registry ↗',
		'Official Music Catalog Registry': 'Official Music Catalogue Registry',
		'Catalog Explorer': 'Catalogue Explorer',
		'Filter Catalog': 'Filter Catalogue',
		'Search & Filter Catalog': 'Search & Filter Catalogue',
		'Search and Filter Catalog': 'Search and Filter Catalogue',
		'Color Theme & Preferences': 'Colour Theme & Preferences'
	},
	'en-ca': {
		Language: 'Language',
		'Choose Language': 'Choose Language',
		'💾 Backup & Favorites': '💾 Backup & Favourites',
		Favorites: 'Favourites',
		Favorite: 'Favourite',
		'♡ Favorite': '♡ Favourite',
		'Save to Favorites': 'Save to Favourites',
		'Save song to Favorites': 'Save song to Favourites',
		'Saved in Favorites': 'Saved in Favourites',
		'Remove from Favorites': 'Remove from Favourites',
		'Remove song from Favorites': 'Remove song from Favourites',
		'Favorite Albums': 'Favourite Albums',
		'Play All Favorites': 'Play All Favourites',
		'Official Catalog Registry ↗': 'Official Catalogue Registry ↗',
		'Official Music Catalog Registry': 'Official Music Catalogue Registry',
		'Catalog Explorer': 'Catalogue Explorer',
		'Filter Catalog': 'Filter Catalogue',
		'Search & Filter Catalog': 'Search & Filter Catalogue',
		'Search and Filter Catalog': 'Search and Filter Catalogue',
		'Color Theme & Preferences': 'Colour Theme & Preferences'
	},
	'x-valdauran': {
		Language: 'Lenga',
		'Choose Language': 'Causir la lenga',
		'by Engine Room Records': 'per Engine Room Records',
		'Install App': 'Installar l’aplicacion',
		Home: 'Acuèlh',
		Discography: 'Discografia',
		Albums: 'Albums',
		Playlists: 'Listas',
		Radio: 'Ràdio',
		Settings: 'Preferèncias',
		Share: 'Partatjar',
		Search: 'Cercar',
		Clear: 'Escafar',
		'Clear All': 'Escafar tot',
		'Reset All': 'Reïnicializar tot',
		'Reset Filters': 'Reïnicializar los filtres',
		'Reset All Filters': 'Reïnicializar totes los filtres',
		'Reset Search & Filters': 'Reïnicializar la recèrca e los filtres',
		Done: 'Acabat',
		Close: 'Tampar',
		Remove: 'Levar',
		Default: 'Per defaut',
		'Open ↗': 'Dobrir ↗',
		'Open →': 'Dobrir →',
		'Return Home': 'Tornar a l’acuèlh',
		'🏠 Home': '🏠 Acuèlh',
		'💿 Discography': '💿 Discografia',
		'🎶 Playlists': '🎶 Listas',
		'📻 Radio': '📻 Ràdio',
		'🎚️ Studio Workflow': '🎚️ Rèire la musica',
		'⚙️ Themes & Settings': '⚙️ Tèmas e preferèncias',
		'📥 Saved Offline': '📥 Gardat fòra linha',
		'💾 Backup & Favorites': '💾 Salvagarda e favorits',
		'🔗 Share Current Page or Stage View Link': '🔗 Partatjar lo ligam d’aquesta pagina o scèna',
		'⏱️ Dual Timelines Disclaimer (In-Universe Lore Era vs. 2026 Real-World Release)':
			'⏱️ Mencion de Dobla Cronologia (Epòca del Rècit vs. Sortida Reala 2026)',
		'Official Catalog Registry ↗': 'Registre oficial del catalòg ↗',
		'Behind the Scenes': 'Rèire-scèna',
		'Behind the Scenes →': 'Rèire-scèna →',
		'Behind the Scenes & Creative Process →': 'Rèire-scèna e creacion →',
		'Behind the Scenes (AI & Process)': 'Rèire-scèna (IA e creacion)',
		'A Division of RaggieSoft Media': 'Una division de RaggieSoft Media',
		'Code:': 'Còde :',
		'Creative Content & Music:': 'Contengut creatiu e musica :',
		'Fictitious Disclaimer:': 'Mencion d’òbra de ficcion :',
		'Work of Fiction Disclaimer:': 'Mencion d’òbra de ficcion :',
		'Terms & Licensing': 'Condicions e licéncias',
		'Privacy Policy': 'Politica de vida privada',
		'Network Privacy ↗': 'Vida privada de la ret ↗',
		'Network Terms ↗': 'Condicions de la ret ↗',
		'AI & Creative Process ↗': 'IA e creacion ↗',
		'AI Transparency Statement ↗': 'Declaracion de transparéncia IA ↗',
		'Commercial Licensing ↗': 'Licéncia comerciala ↗',
		// Stage View & Player Controls
		'Cinema Focus Stage': 'Scèna Cinèma en Primièr Plan',
		'Story Cinema Stage': 'Scèna Cinèma del Rècit',
		'Listening Stage': 'Scèna d’Escota',
		'High-Quality Studio Audio': 'Son d’Estúdio Nauta Qualitat',
		'★ High-Quality Studio Audio': '★ Son d’Estúdio Nauta Qualitat',
		'Cinema Focus': 'Cinèma en Primièr Plan',
		'Split Stage': 'Scèna Partatjada',
		'Album Cover': 'Cobèrta d’Album',
		'Sleep Timer': 'Minutador de sòm',
		'Sing-Along Lyrics': 'Paraulas sincronizadas',
		'Story & Booklet': 'Rècit e libret',
		'Copy Stage Link': 'Copiar lo ligam de scèna',
		'Copy Story Cinema Link': 'Copiar lo ligam Cinèma',
		'Share Stage Link': 'Partatjar lo ligam de scèna',
		'Stage Link': 'Ligam de scèna',
		'✓ Stage Link': '✓ Ligam copiat',
		'✓ Stage Link Copied': '✓ Ligam de scèna copiat',
		'✓ Stage Link Copied!': '✓ Ligam de scèna copiat !',
		'Exit Stage': 'Sortir de la scèna',
		'Exit Listening Stage': 'Sortir de la scèna d’escota',
		'Resume Story Cinema': 'Reprene lo Cinèma del Rècit',
		'Resume Auto-Sync': 'Reprene la sincronizacion',
		'Story Scene': 'Scèna del rècit',
		'Read Scene in Book Reader ↗': 'Legir la scèna dins lo Lector ↗',
		'Read in RaggieSoft Book Reader →': 'Legir dins RaggieSoft Book Reader →',
		'Behind the Song & Story Connection': 'Rèire la cançon e ligam amb lo rècit',
		'Companion Novel • Ocean View Archives': 'Roman companh • Ocean View Archives',
		'Choose a Song to Begin': 'Causissètz una cançon per començar',
		'Instrumental or lyrics sheet not available for this recording.':
			'Pèça instrumentala o fuèlh de paraulas pas disponible per aqueste enregistrament.',
		'Pick any album, playlist, or radio broadcast to light up the Listening Stage.':
			'Causissètz un album, una lista o la ràdio per esclairar la Scèna d’Escota.',
		Play: 'Legir',
		'▶ Play': '▶ Legir',
		'▶ Resume': '▶ Reprene',
		'▶ Play Rock Opera': '▶ Legir l’opèra ròck',
		'▶ Play Story Arc': '▶ Legir l’arc narratiu',
		'▶ Launch Full-Screen Story Cinema': '▶ Dobrir lo Cinèma en plen ecran',
		'Play Song': 'Legir la cançon',
		'Play Album': 'Legir l’album',
		'Play Full Album': 'Legir tot l’album',
		'Play Playlist': 'Legir la lista',
		'Play Complete Story Arc': 'Legir tot l’arc narratiu',
		'Play All Favorites': 'Legir totes los favorits',
		Pause: 'Pausa',
		'❚❚ Pause Track': '❚❚ Pausa',
		'❚❚ Pause Song': '❚❚ Pausa',
		'❚❚ Playing': '❚❚ En cors',
		Previous: 'Precedenta',
		'« Prev': '« Prec.',
		Next: 'Seguenta',
		'Next »': 'Seg. »',
		Shuffle: 'Aleatòri',
		'Shuffle: On': 'Aleatòri : Activat',
		'Repeat: Off': 'Repetir : Non',
		'Repeat: Queue': 'Repetir : Fila',
		'Repeat: 1 Song': 'Repetir : 1 cançon',
		Favorite: 'Favorit',
		Favorites: 'Favorits',
		'♡ Favorite': '♡ Favorit',
		'♥ Saved': '♥ Gardat',
		'Save to Favorites': 'Apondre als favorits',
		'Remove from Favorites': 'Levar dels favorits',
		'Sing Along': 'Cantar ensemble',
		'Synced Sing-Along': 'Cant sincronizat',
		'Full Lyric Sheet': 'Tèxte complet',
		'Full-Screen Stage': 'Scèna plen ecran',
		'Sing-Along Stage': 'Scèna de cant',
		'Story Cinema & Sing Along': 'Cinèma del rècit e cant',
		'Open Time-Synced Sing-Along': 'Dobrir lo cant sincronizat',
		'3-Line Sing-Along Focus': 'Fòcus de cant sus 3 linhas',
		'Click any line to sing along from that moment':
			'Clicatz sus quina linha que siá per cantar a partir d’aquel moment',
		'♪ Press Play or click any line below to start singing along':
			'♪ Quichatz Legir o clicatz sus una linha çai-jos per començar a cantar',
		'Short instrumental break before next lyrics':
			'Pausa instrumentala abans las paraulas seguentas',
		'Synchronized Sing-Along Lyrics': 'Paraulas sincronizadas',
		'Lyrics & Lore': 'Paraulas e rècit',
		'Lore & Lyrics': 'Rècit e paraulas',
		Lyrics: 'Paraulas',
		'Lyrics →': 'Paraulas →',
		'Official Lyrics': 'Paraulas oficialas',
		'Official Song Lyrics': 'Paraulas oficialas de la cançon',
		'Synchronized Lyrics': 'Paraulas sincronizadas',
		'Live Karaoke Sync': 'Sincronizacion en dirècte',
		'• Synced Lyrics': '• Paraulas sincronizadas',
		'• Story Cinema': '• Cinèma del rècit',
		Versions: 'Versions',
		Queue: 'Fila d’escota',
		Credits: 'Crèdits',
		'Liner Notes & Masters': 'Nòtas e masters',
		Stage: 'Scèna',
		Quality: 'Qualitat',
		Speed: 'Velocitat',
		Sleep: 'Sòm',
		Off: 'Non',
		'Continue Listening →': 'Reprene l’escota →',
		'Select any song or album to begin listening':
			'Causissètz una cançon o un album per començar l’escota',
		'Canonical Lore Note': 'Nòta canonica del rècit',
		'In-Universe Lore Note': 'Nòta del rècit',
		'Continuous Rock Opera Flow': 'Flux continú d’opèra ròck',
		'Release Information & Sound Architecture': 'Informacions de sortida e son',
		'In-Universe Release': 'Sortida dins lo rècit',
		'Earth Release Year': 'Annada de sortida reala',
		'ISRC Code': 'Còde ISRC',
		'Master Quality Tier': 'Qualitat del master',
		'External music apps:': 'Aplicacions musicalas extèrnas :',
		'128kbps Preview Stream': 'Flux d’apercébut 128 kbps',
		'High Quality': 'Nauta qualitat',
		'Data Saver': 'Economia de donadas',
		'In Studio': 'En estúdio',
		'In Production': 'En produccion',
		'Coming Soon': 'Lèu disponible',
		Released: 'Publicat',
		'Rock Opera': 'Opèra ròck',
		'Rock Operas': 'Opèras ròck',
		'Rock Opera ⚡': 'Opèra ròck ⚡',
		'Rock Operas ⚡': 'Opèras ròck ⚡',
		'Vault Exclusive': 'Exclusivitat d’archiu',
		'Song →': 'Cançon →',
		'Song Page →': 'Pagina de la cançon →',
		'Song Page': 'Pagina de la cançon',
		'Song & Storyboard →': 'Cançon e scènas →',
		'View Dedicated Album Page & Lore': 'Veire la pagina completa de l’album',
		// Home, Discography, Album, Track, Playlists, Radio & Modals
		'Find any song, lyric, or band to sing along':
			'Trobats quina cançon, paraula o grop que siá per cantar ensemble',
		'Launch Story Cinema & Sing Along': 'Avodar lo Cinèma del Rècit e cantar',
		'Read Crimson Node in Book Reader ↗': 'Legir Crimson Node dins lo Lector ↗',
		'Jump Back In': 'Reprene l’escota',
		'Featured Rock Opera & Story Playlist': 'Opèra ròck e lista narrativa en vedeta',
		'Open Playlist →': 'Dobrir la lista →',
		'All Story Playlists →': 'Totas las listas narrativas →',
		'Story Playlists': 'Listas narrativas',
		'Bands of Engine Room Records': 'Grops d’Engine Room Records',
		'Select any band for full discography, lyrics, and story history':
			'Causissètz un grop per veire tota sa discografia, sas paraulas e son istòria',
		'Full Discography →': 'Discografia completa →',
		'Browse Full Discography': 'Percórrer tota la discografia',
		'Chronological Album Timeline': 'Cronologia dels albums',
		'Companion RaggieSoft Story Experiences': 'Experiéncias narrativas RaggieSoft',
		'Read Details ↓': 'Legir los detalhs ↓',
		'Hide Details ↑': 'Amagar los detalhs ↑',
		'Filter Catalog': 'Filtrar lo catalòg',
		'Filter & Sort Menu': 'Menú de triada e filtres',
		'The Listening Room Archive': 'Archiu de la Sala d’Escota',
		'Active Filters:': 'Filtres actius :',
		'Official Artist Profile': 'Perfil oficial de l’artista',
		'Related Engine Room Records Artists': 'Autres artistas d’Engine Room Records',
		'Full Label Roster →': 'Totes los artistas →',
		'All Label Artists →': 'Totes los artistas →',
		'Share Profile': 'Partatjar lo perfil',
		'Share Album': 'Partatjar l’album',
		'Share Song': 'Partatjar la cançon',
		'Share Station': 'Partatjar l’estacion',
		'Album Booklet': 'Libret de l’album',
		'Close Booklet': 'Tampar lo libret',
		'Album Story & Session Notes': 'Istòria de l’album e nòtas de session',
		'Track-by-Track Liner Notes & Lyrics': 'Nòtas e paraulas pèça per pèça',
		'Read Printed Lyrics': 'Legir las paraulas',
		'Save Offline': 'Gardar fòra linha',
		'Save Album Offline': 'Gardar l’album fòra linha',
		'Save Playlist Offline': 'Gardar la lista fòra linha',
		'Saved Offline ✓': 'Gardat fòra linha ✓',
		'Saving Offline…': 'Salvagarda fòra linha…',
		'+ Playlist': '+ Lista',
		'+ Add to Playlist': '+ Apondre a una lista',
		'+ Add': '+ Apondre',
		'Hide Tracks': 'Amagar las pèças',
		'Watch the Story Unfold Alongside the Song':
			'Regardatz l’istòria se desplegar al ritme de la cançon',
		'Song Story & Lore Context': 'Istòria de la cançon e contèxte',
		'Connected Books & Lore Archives': 'Libres ligats e archius del rècit',
		'Featured in Story Playlists': 'Presenta dins las listas narrativas',
		'Featured in Curated Story Playlists': 'Presenta dins las listas narrativas',
		'From the Same Story Era': 'De la meteissa epòca del rècit',
		'Full Album Tracklist': 'Lista completa de l’album',
		'Full Label Timeline →': 'Cronologia completa →',
		'Credits & Registry': 'Crèdits e registre',
		'Tracklist, Lyrics & Canonical Lore': 'Pèças, paraulas e rècit canonic',
		'Studio Archives & Liner Notes': 'Archius d’estúdio e nòtas',
		'⬇ Free MP3 Download': '⬇ Telecargament MP3 a gratis',
		'Playlists & Story Suites': 'Listas d’escota e seguidas narrativas',
		'Official Story Arcs & Custom Mixes': 'Arcs narratius oficials e listas personalas',
		'Canonical Narrative Suites': 'Seguidas narrativas canonicas',
		'Official Story Playlists': 'Listas narrativas oficialas',
		'Build Your Own Custom Playlists': 'Creatz vòstras listas personalas',
		'Personal Queue Builder': 'Creator de listas personalas',
		'Create Custom Playlist': 'Crear una lista personala',
		'+ Create New Playlist': '+ Crear una lista novèla',
		'Create New Custom Playlist': 'Crear una lista personala novèla',
		'Add to Custom Playlist': 'Apondre a una lista personala',
		'Create & Add Track': 'Crear e apondre la cançon',
		'Playlist Title': 'Títol de la lista',
		'Playlist Name': 'Nom de la lista',
		'Your Custom Playlists': 'Vòstras listas personalas',
		'No custom playlists yet': 'Cap de lista personala pel moment',
		'Manage all playlists →': 'Gerir totas las listas →',
		'🔗 Copy Shareable Link': '🔗 Copiar lo ligam de partatge',
		'✓ Share Link Copied!': '✓ Ligam de partatge copiat !',
		'🔗 Share Story Playlist': '🔗 Partatjar la lista narrativa',
		'The Listening Room Radio': 'Ràdio de la Sala d’Escota',
		Live: 'En dirècte',
		'Tune In & Start Broadcast': 'Avodar l’emission en continú',
		'Pause Broadcast': 'Metre l’emission en pausa',
		'Resume Broadcast': 'Reprene l’emission',
		'Reshuffle Broadcast Blocks': 'Tornar mesclar los blòcs',
		'Rock Opera & Series Lock Enabled': ' òrdre dels opèras ròck protegit',
		'Protected Rock Opera & Multi-Album Series Blocks':
			'Opèras ròck e seguidas multi-albums protegits',
		'Jump to Start of Saga in Broadcast': 'Anar al començament de la saga',
		'Read Lyrics & Lore': 'Legir las paraulas e lo rècit',
		'Explore Full Album Page': 'Veire la pagina de l’album',
		'🎧 Now-Playing Album & Story Companion': '🎧 Album en cors e companh narratiu',
		'Estimated Full-Catalog Block Time': 'Durada estimada del catalòg complet',
		'Search & Filter Menu': 'Menú de recèrca e filtres',
		'Catalog Explorer': 'Explorador del catalòg',
		'Search Songs, Albums, Lyrics, Lore & ISRCs': 'Cercar cançons, albums, paraulas, rècits e ISRC',
		'Release Format': 'Format de sortida',
		'Streaming Availability': 'Disponibilitat d’escota',
		'All Statuses': 'Totes los estatuts',
		'Browse by Artist (Dedicated Pages)': 'Percórrer per artista',
		'Spread the Word': 'Partatjar a l’entorn',
		'Where should this song link open?': 'Ont deu dobrir aqueste ligam ?',
		'More Options...': 'Mai d’opcions...',
		'My Music Collection, Offline Library & Backup':
			'Ma colleccion musicala, bibliotèca fòra linha e salvagarda',
		'Backup & Restore': 'Salvagarda e restauracion',
		'Download Backup File': 'Telecargar lo fichièr de salvagarda',
		'Restore From Backup File…': 'Restaurar dempuèi un fichièr…',
		'Remove All Saved Music': 'Levar tota la musica fòra linha',
		'RaggieSoft & Listening Room Preferences': 'Preferèncias RaggieSoft e Sala d’escota',
		'Audio, Themes & Network Settings': 'Son, tèmas e preferèncias de la ret',
		'← Back to The Listening Room': '← Tornar a The Listening Room',
		'Offline Music Vault, Collection Backup & Playback Session':
			'Musica fòra linha, salvagarda de colleccion e session',
		'Download Collection Backup': 'Telecargar la salvagarda',
		'Restore Backup or Manage Add-Ons…': 'Restaurar o gerir los suplements…',
		'Clear Saved "Jump Back In" Session': 'Escafar la session en cors',
		'Restore Transparency Notice Banner': 'Restablir lo bandèl d’informacion',
		'Restore Streaming Support Reminders': 'Restablir los rapèls d’escota',
		'Open navigation menu': 'Dobrir lo menú de navigacion',
		'Close navigation menu': 'Tampar lo menú de navigacion'
	},
	'fr-ca': {
		Language: 'Langue',
		'Choose Language': 'Choisir la langue',
		'by Engine Room Records': 'par Engine Room Records',
		'Install App': 'Installer l’appli',
		Home: 'Accueil',
		Discography: 'Discographie',
		Albums: 'Albums',
		Playlists: 'Listes d’écoute',
		Radio: 'Radio',
		Settings: 'Paramètres',
		Share: 'Partager',
		Search: 'Recherche',
		Clear: 'Effacer',
		'Clear All': 'Tout effacer',
		'Reset All': 'Tout réinitialiser',
		'Reset Filters': 'Réinitialiser les filtres',
		'Reset All Filters': 'Réinitialiser tous les filtres',
		'Reset Search & Filters': 'Réinitialiser la recherche et les filtres',
		Done: 'Terminé',
		Close: 'Fermer',
		Remove: 'Retirer',
		Default: 'Par défaut',
		'Open ↗': 'Ouvrir ↗',
		'Open →': 'Ouvrir →',
		'Return Home': 'Retour à l’accueil',
		'🏠 Home': '🏠 Accueil',
		'💿 Discography': '💿 Discographie',
		'🎶 Playlists': '🎶 Listes d’écoute',
		'📻 Radio': '📻 Radio',
		'🎚️ Studio Workflow': '🎚️ Coulisses studio',
		'⚙️ Themes & Settings': '⚙️ Thèmes et paramètres',
		'📥 Saved Offline': '📥 Musique hors ligne',
		'💾 Backup & Favorites': '💾 Sauvegarde et favoris',
		'🔗 Share Current Page or Stage View Link': '🔗 Partager cette page ou la scène d’écoute',
		'⏱️ Dual Timelines Disclaimer (In-Universe Lore Era vs. 2026 Real-World Release)':
			'⏱️ Avis de double chronologie (époque du récit c. parution réelle 2026)',
		'Official Catalog Registry ↗': 'Registre officiel du catalogue ↗',
		'Behind the Scenes': 'Dans les coulisses',
		'Behind the Scenes →': 'Dans les coulisses →',
		'Behind the Scenes & Creative Process →': 'Coulisses et démarche créative →',
		'Behind the Scenes (AI & Process)': 'Coulisses (IA et création)',
		'A Division of RaggieSoft Media': 'Une division de RaggieSoft Media',
		'Code:': 'Code :',
		'Creative Content & Music:': 'Contenu créatif et musique :',
		'Fictitious Disclaimer:': 'Avis d’œuvre de fiction :',
		'Work of Fiction Disclaimer:': 'Avis d’œuvre de fiction :',
		'Terms & Licensing': 'Conditions et licences',
		'Privacy Policy': 'Politique de confidentialité',
		'Network Privacy ↗': 'Confidentialité réseau ↗',
		'Network Terms ↗': 'Conditions réseau ↗',
		'AI & Creative Process ↗': 'IA et démarche créative ↗',
		'AI Transparency Statement ↗': 'Déclaration de transparence IA ↗',
		'Commercial Licensing ↗': 'Licence commerciale ↗',
		// Stage View & Player Controls
		'Cinema Focus Stage': 'Scène Cinéma au premier plan',
		'Story Cinema Stage': 'Scène Cinéma narratif',
		'Listening Stage': 'Scène d’écoute',
		'High-Quality Studio Audio': 'Audio studio haute qualité',
		'★ High-Quality Studio Audio': '★ Audio studio haute qualité',
		'Cinema Focus': 'Cinéma plein cadre',
		'Split Stage': 'Scène partagée',
		'Album Cover': 'Pochette d’album',
		'Sleep Timer': 'Minuterie de veille',
		'Sing-Along Lyrics': 'Paroles synchronisées',
		'Story & Booklet': 'Histoire et livret',
		'Copy Stage Link': 'Copier le lien de scène',
		'Copy Story Cinema Link': 'Copier le lien Cinéma',
		'Share Stage Link': 'Partager le lien de scène',
		'Stage Link': 'Lien de scène',
		'✓ Stage Link': '✓ Lien copié',
		'✓ Stage Link Copied': '✓ Lien de scène copié',
		'✓ Stage Link Copied!': '✓ Lien de scène copié !',
		'Exit Stage': 'Quitter la scène',
		'Exit Listening Stage': 'Quitter la scène d’écoute',
		'Resume Story Cinema': 'Reprendre le Cinéma narratif',
		'Resume Auto-Sync': 'Reprendre la synchro auto',
		'Story Scene': 'Scène du récit',
		'Read Scene in Book Reader ↗': 'Lire la scène dans le Lecteur ↗',
		'Read in RaggieSoft Book Reader →': 'Lire dans RaggieSoft Book Reader →',
		'Behind the Song & Story Connection': 'Histoire de la chanson et lien narratif',
		'Companion Novel • Ocean View Archives': 'Roman compagnon • Ocean View Archives',
		'Choose a Song to Begin': 'Choisissez une chanson pour commencer',
		'Instrumental or lyrics sheet not available for this recording.':
			'Pièce instrumentale ou feuillet de paroles non disponible pour cet enregistrement.',
		'Pick any album, playlist, or radio broadcast to light up the Listening Stage.':
			'Choisissez un album, une liste d’écoute ou la radio pour illuminer la Scène d’écoute.',
		Play: 'Lecture',
		'▶ Play': '▶ Lecture',
		'▶ Resume': '▶ Reprendre',
		'▶ Play Rock Opera': '▶ Écouter l’opéra rock',
		'▶ Play Story Arc': '▶ Écouter l’arc narratif',
		'▶ Launch Full-Screen Story Cinema': '▶ Lancer le Cinéma plein écran',
		'Play Song': 'Écouter la chanson',
		'Play Album': 'Écouter l’album',
		'Play Full Album': 'Écouter tout l’album',
		'Play Playlist': 'Écouter la liste',
		'Play Complete Story Arc': 'Écouter tout l’arc narratif',
		'Play All Favorites': 'Écouter tous les favoris',
		Pause: 'Pause',
		'❚❚ Pause Track': '❚❚ Pause',
		'❚❚ Pause Song': '❚❚ Pause',
		'❚❚ Playing': '❚❚ En lecture',
		Previous: 'Précédente',
		'« Prev': '« Préc.',
		Next: 'Suivante',
		'Next »': 'Suiv. »',
		Shuffle: 'Aléatoire',
		'Shuffle: On': 'Aléatoire : Activé',
		'Repeat: Off': 'Répéter : Non',
		'Repeat: Queue': 'Répéter : File',
		'Repeat: 1 Song': 'Répéter : 1 chanson',
		Favorite: 'Favori',
		Favorites: 'Favoris',
		'♡ Favorite': '♡ Favori',
		'♥ Saved': '♥ Enregistré',
		'Save to Favorites': 'Ajouter aux favoris',
		'Remove from Favorites': 'Retirer des favoris',
		'Sing Along': 'Chanter',
		'Synced Sing-Along': 'Paroles synchronisées',
		'Full Lyric Sheet': 'Paroles complètes',
		'Full-Screen Stage': 'Scène plein écran',
		'Sing-Along Stage': 'Scène karaoké',
		'Story Cinema & Sing Along': 'Cinéma narratif et paroles',
		'Open Time-Synced Sing-Along': 'Ouvrir les paroles synchronisées',
		'3-Line Sing-Along Focus': 'Suivi vocal sur 3 lignes',
		'Click any line to sing along from that moment':
			'Cliquez sur n’importe quelle ligne pour chanter à partir de ce passage',
		'♪ Press Play or click any line below to start singing along':
			'♪ Appuyez sur Lecture ou cliquez sur une ligne ci-dessous pour chanter',
		'Short instrumental break before next lyrics':
			'Pause instrumentale avant les prochaines paroles',
		'Synchronized Sing-Along Lyrics': 'Paroles synchronisées',
		'Lyrics & Lore': 'Paroles et histoire',
		'Lore & Lyrics': 'Histoire et paroles',
		Lyrics: 'Paroles',
		'Lyrics →': 'Paroles →',
		'Official Lyrics': 'Paroles officielles',
		'Official Song Lyrics': 'Paroles officielles de la chanson',
		'Synchronized Lyrics': 'Paroles synchronisées',
		'Live Karaoke Sync': 'Synchronisation en direct',
		'• Synced Lyrics': '• Paroles synchronisées',
		'• Story Cinema': '• Cinéma narratif',
		Versions: 'Versions',
		Queue: 'File d’attente',
		Credits: 'Crédits',
		'Liner Notes & Masters': 'Notes et masters',
		Stage: 'Scène',
		Quality: 'Qualité',
		Speed: 'Vitesse',
		Sleep: 'Veille',
		Off: 'Non',
		'Continue Listening →': 'Reprendre l’écoute →',
		'Select any song or album to begin listening':
			'Sélectionnez une chanson ou un album pour commencer l’écoute',
		'Canonical Lore Note': 'Note narrative officielle',
		'In-Universe Lore Note': 'Note du récit',
		'Continuous Rock Opera Flow': 'Enchaînement continu d’opéra rock',
		'Release Information & Sound Architecture': 'Détails de parution et architecture sonore',
		'In-Universe Release': 'Parution dans le récit',
		'Earth Release Year': 'Année de parution réelle',
		'ISRC Code': 'Code ISRC',
		'Master Quality Tier': 'Qualité du master',
		'External music apps:': 'Applications musicales externes :',
		'128kbps Preview Stream': 'Flux d’aperçu 128 kbps',
		'High Quality': 'Haute qualité',
		'Data Saver': 'Économie de données',
		'In Studio': 'En studio',
		'In Production': 'En production',
		'Coming Soon': 'À paraître',
		Released: 'Paru',
		'Rock Opera': 'Opéra rock',
		'Rock Operas': 'Opéras rock',
		'Rock Opera ⚡': 'Opéra rock ⚡',
		'Rock Operas ⚡': 'Opéras rock ⚡',
		'Vault Exclusive': 'Exclusivité des archives',
		'Song →': 'Chanson →',
		'Song Page →': 'Page de la chanson →',
		'Song Page': 'Page de la chanson',
		'Song & Storyboard →': 'Chanson et scènes →',
		'View Dedicated Album Page & Lore': 'Voir la page complète de l’album',
		'Find any song, lyric, or band to sing along':
			'Trouvez n’importe quelle chanson, parole ou groupe pour chanter',
		'Launch Story Cinema & Sing Along': 'Lancer le Cinéma narratif et chanter',
		'Read Crimson Node in Book Reader ↗': 'Lire Crimson Node dans le Lecteur ↗',
		'Jump Back In': 'Reprendre l’écoute',
		'Featured Rock Opera & Story Playlist': 'Opéra rock et liste narrative en vedette',
		'Open Playlist →': 'Ouvrir la liste →',
		'All Story Playlists →': 'Toutes les listes narratives →',
		'Story Playlists': 'Listes narratives',
		'Bands of Engine Room Records': 'Groupes d’Engine Room Records',
		'Select any band for full discography, lyrics, and story history':
			'Choisissez un groupe pour découvrir sa discographie, ses paroles et son histoire',
		'Full Discography →': 'Discographie complète →',
		'Browse Full Discography': 'Parcourir toute la discographie',
		'Chronological Album Timeline': 'Chronologie des albums',
		'Companion RaggieSoft Story Experiences': 'Expériences narratives RaggieSoft',
		'Read Details ↓': 'Voir les détails ↓',
		'Hide Details ↑': 'Masquer les détails ↑',
		'Filter Catalog': 'Filtrer le catalogue',
		'Filter & Sort Menu': 'Menu de tri et filtres',
		'The Listening Room Archive': 'Archives de la Salle d’écoute',
		'Active Filters:': 'Filtres actifs :',
		'Official Artist Profile': 'Profil officiel de l’artiste',
		'Related Engine Room Records Artists': 'Autres artistes d’Engine Room Records',
		'Full Label Roster →': 'Tous les artistes →',
		'All Label Artists →': 'Tous les artistes →',
		'Share Profile': 'Partager le profil',
		'Share Album': 'Partager l’album',
		'Share Song': 'Partager la chanson',
		'Share Station': 'Partager la station',
		'Album Booklet': 'Livret de l’album',
		'Close Booklet': 'Fermer le livret',
		'Album Story & Session Notes': 'Histoire de l’album et notes de studio',
		'Track-by-Track Liner Notes & Lyrics': 'Notes et paroles piste par piste',
		'Read Printed Lyrics': 'Lire les paroles',
		'Save Offline': 'Garder hors ligne',
		'Save Album Offline': 'Garder l’album hors ligne',
		'Save Playlist Offline': 'Garder la liste hors ligne',
		'Saved Offline ✓': 'Hors ligne ✓',
		'Saving Offline…': 'Enregistrement hors ligne…',
		'+ Playlist': '+ Liste',
		'+ Add to Playlist': '+ Ajouter à une liste',
		'+ Add': '+ Ajouter',
		'Hide Tracks': 'Masquer les pistes',
		'Watch the Story Unfold Alongside the Song':
			'Regardez l’histoire se dérouler au fil de la chanson',
		'Song Story & Lore Context': 'Histoire de la chanson et contexte',
		'Connected Books & Lore Archives': 'Livres liés et archives narratives',
		'Featured in Story Playlists': 'Présente dans les listes narratives',
		'Featured in Curated Story Playlists': 'Présente dans les listes narratives',
		'From the Same Story Era': 'De la même époque narrative',
		'Full Album Tracklist': 'Liste complète des pistes',
		'Full Label Timeline →': 'Chronologie complète →',
		'Credits & Registry': 'Crédits et registre',
		'Tracklist, Lyrics & Canonical Lore': 'Pistes, paroles et récit officiel',
		'Studio Archives & Liner Notes': 'Archives studio et notes de pochette',
		'⬇ Free MP3 Download': '⬇ Téléchargement MP3 gratuit',
		'Playlists & Story Suites': 'Listes d’écoute et suites narratives',
		'Official Story Arcs & Custom Mixes': 'Arcs narratifs officiels et listes personnelles',
		'Canonical Narrative Suites': 'Suites narratives officielles',
		'Official Story Playlists': 'Listes d’écoute narratives',
		'Build Your Own Custom Playlists': 'Créez vos propres listes d’écoute',
		'Personal Queue Builder': 'Créateur de listes personnelles',
		'Create Custom Playlist': 'Créer une liste personnelle',
		'+ Create New Playlist': '+ Créer une nouvelle liste',
		'Create New Custom Playlist': 'Créer une nouvelle liste personnelle',
		'Add to Custom Playlist': 'Ajouter à une liste personnelle',
		'Create & Add Track': 'Créer et ajouter la chanson',
		'Playlist Title': 'Titre de la liste',
		'Playlist Name': 'Nom de la liste',
		'Your Custom Playlists': 'Vos listes personnelles',
		'No custom playlists yet': 'Aucune liste personnelle pour le moment',
		'Manage all playlists →': 'Gérer toutes les listes →',
		'🔗 Copy Shareable Link': '🔗 Copier le lien partageable',
		'✓ Share Link Copied!': '✓ Lien copié !',
		'🔗 Share Story Playlist': '🔗 Partager la liste narrative',
		'The Listening Room Radio': 'Radio de la Salle d’écoute',
		Live: 'En direct',
		'Tune In & Start Broadcast': 'Syntoniser et lancer la diffusion',
		'Pause Broadcast': 'Mettre la radio en pause',
		'Resume Broadcast': 'Reprendre la radio',
		'Reshuffle Broadcast Blocks': 'Remélanger les blocs',
		'Rock Opera & Series Lock Enabled': 'Ordre des opéras rock verrouillé',
		'Protected Rock Opera & Multi-Album Series Blocks':
			'Opéras rock et séries multi-albums protégés',
		'Jump to Start of Saga in Broadcast': 'Aller au début de la saga',
		'Read Lyrics & Lore': 'Lire les paroles et l’histoire',
		'Explore Full Album Page': 'Explorer la page de l’album',
		'🎧 Now-Playing Album & Story Companion': '🎧 Album en cours et compagnon narratif',
		'Estimated Full-Catalog Block Time': 'Durée totale estimée du catalogue',
		'Search & Filter Menu': 'Menu de recherche et filtres',
		'Catalog Explorer': 'Explorateur du catalogue',
		'Search Songs, Albums, Lyrics, Lore & ISRCs':
			'Rechercher chansons, albums, paroles, récits et ISRC',
		'Release Format': 'Format de parution',
		'Streaming Availability': 'Disponibilité d’écoute',
		'All Statuses': 'Tous les statuts',
		'Browse by Artist (Dedicated Pages)': 'Parcourir par artiste',
		'Spread the Word': 'Faire découvrir',
		'Where should this song link open?': 'Où ce lien doit-il s’ouvrir ?',
		'More Options...': 'Plus d’options...',
		'My Music Collection, Offline Library & Backup':
			'Ma collection musicale, bibliothèque hors ligne et sauvegarde',
		'Backup & Restore': 'Sauvegarde et restauration',
		'Download Backup File': 'Télécharger la sauvegarde',
		'Restore From Backup File…': 'Restaurer depuis un fichier…',
		'Remove All Saved Music': 'Supprimer toute la musique hors ligne',
		'RaggieSoft & Listening Room Preferences': 'Préférences RaggieSoft et Salle d’écoute',
		'Audio, Themes & Network Settings': 'Audio, thèmes et paramètres réseau',
		'← Back to The Listening Room': '← Retour à la Salle d’écoute',
		'Offline Music Vault, Collection Backup & Playback Session':
			'Musique hors ligne, sauvegarde de collection et session',
		'Download Collection Backup': 'Télécharger la sauvegarde',
		'Restore Backup or Manage Add-Ons…': 'Restaurer une sauvegarde ou gérer les suppléments…',
		'Clear Saved "Jump Back In" Session': 'Effacer la session « Reprendre l’écoute »',
		'Restore Transparency Notice Banner': 'Rétablir la bannière de transparence',
		'Restore Streaming Support Reminders': 'Rétablir les rappels de plateformes musicales',
		'Open navigation menu': 'Ouvrir le menu de navigation',
		'Close navigation menu': 'Fermer le menu de navigation'
	},
	de: {
		Language: 'Sprache',
		'Choose Language': 'Sprache wählen',
		'by Engine Room Records': 'von Engine Room Records',
		'Install App': 'App installieren',
		Home: 'Start',
		Discography: 'Diskografie',
		Albums: 'Alben',
		Playlists: 'Wiedergabelisten',
		Radio: 'Radio',
		Settings: 'Einstellungen',
		Share: 'Teilen',
		Search: 'Suche',
		Clear: 'Leeren',
		'Clear All': 'Alles löschen',
		'Reset All': 'Alles zurücksetzen',
		'Reset Filters': 'Filter zurücksetzen',
		'Reset All Filters': 'Alle Filter zurücksetzen',
		'Reset Search & Filters': 'Suche & Filter zurücksetzen',
		Done: 'Fertig',
		Close: 'Schließen',
		Remove: 'Entfernen',
		Default: 'Standard',
		'Open ↗': 'Öffnen ↗',
		'Open →': 'Öffnen →',
		'Return Home': 'Zur Startseite',
		'🏠 Home': '🏠 Start',
		'💿 Discography': '💿 Diskografie',
		'🎶 Playlists': '🎶 Wiedergabelisten',
		'📻 Radio': '📻 Radio',
		'🎚️ Studio Workflow': '🎚️ Hinter den Kulissen',
		'⚙️ Themes & Settings': '⚙️ Themen & Einstellungen',
		'📥 Saved Offline': '📥 Offline-Musik',
		'💾 Backup & Favorites': '💾 Sicherung & Favoriten',
		'🔗 Share Current Page or Stage View Link': '🔗 Aktuelle Seite oder Hörbühne teilen',
		'⏱️ Dual Timelines Disclaimer (In-Universe Lore Era vs. 2026 Real-World Release)':
			'⏱️ Hinweis zu doppelten Zeitlinien (Erzählzeit im Roman vs. reale Veröffentlichung 2026)',
		'Official Catalog Registry ↗': 'Offizielles Katalogregister ↗',
		'Behind the Scenes': 'Hinter den Kulissen',
		'Behind the Scenes →': 'Hinter den Kulissen →',
		'Behind the Scenes & Creative Process →': 'Hinter den Kulissen & Entstehung →',
		'Behind the Scenes (AI & Process)': 'Hinter den Kulissen (KI & Prozess)',
		'A Division of RaggieSoft Media': 'Ein Bereich von RaggieSoft Media',
		'Code:': 'Quellcode:',
		'Creative Content & Music:': 'Kreative Inhalte & Musik:',
		'Fictitious Disclaimer:': 'Hinweis zu fiktiven Werken:',
		'Work of Fiction Disclaimer:': 'Hinweis zu fiktiven Werken:',
		'Terms & Licensing': 'Nutzungsbedingungen & Lizenzen',
		'Privacy Policy': 'Datenschutzerklärung',
		'Network Privacy ↗': 'Netzwerk-Datenschutz ↗',
		'Network Terms ↗': 'Netzwerk-Bedingungen ↗',
		'AI & Creative Process ↗': 'KI & kreativer Prozess ↗',
		'AI Transparency Statement ↗': 'KI-Transparenzerklärung ↗',
		'Commercial Licensing ↗': 'Kommerzielle Lizenzierung ↗',
		// Stage View & Player Controls
		'Cinema Focus Stage': 'Kino-Fokus-Hörbühne',
		'Story Cinema Stage': 'Story-Kino-Hörbühne',
		'Listening Stage': 'Hörbühne',
		'High-Quality Studio Audio': 'Studio-Audio in hoher Qualität',
		'★ High-Quality Studio Audio': '★ Studio-Audio in hoher Qualität',
		'Cinema Focus': 'Kino-Fokus',
		'Split Stage': 'Geteilte Bühne',
		'Album Cover': 'Albumcover',
		'Sleep Timer': 'Schlummer-Timer',
		'Sing-Along Lyrics': 'Mitsing-Liedtexte',
		'Story & Booklet': 'Hintergrund & Booklet',
		'Copy Stage Link': 'Bühnen-Link kopieren',
		'Copy Story Cinema Link': 'Story-Kino-Link kopieren',
		'Share Stage Link': 'Bühnen-Link teilen',
		'Stage Link': 'Bühnen-Link',
		'✓ Stage Link': '✓ Link kopiert',
		'✓ Stage Link Copied': '✓ Bühnen-Link kopiert',
		'✓ Stage Link Copied!': '✓ Bühnen-Link kopiert!',
		'Exit Stage': 'Bühne verlassen',
		'Exit Listening Stage': 'Hörbühne verlassen',
		'Resume Story Cinema': 'Story-Kino fortsetzen',
		'Resume Auto-Sync': 'Auto-Sync fortsetzen',
		'Story Scene': 'Story-Szene',
		'Read Scene in Book Reader ↗': 'Szene im Book Reader lesen ↗',
		'Read in RaggieSoft Book Reader →': 'Im RaggieSoft Book Reader lesen →',
		'Behind the Song & Story Connection': 'Hintergrund zum Lied & Romanverbindung',
		'Companion Novel • Ocean View Archives': 'Begleitroman • Ocean View Archives',
		'Choose a Song to Begin': 'Wähle ein Lied zum Starten',
		'Instrumental or lyrics sheet not available for this recording.':
			'Instrumentalstück oder Liedtextblatt für diese Aufnahme nicht verfügbar.',
		'Pick any album, playlist, or radio broadcast to light up the Listening Stage.':
			'Wähle ein Album, eine Wiedergabeliste oder das Radio, um die Hörbühne zu starten.',
		Play: 'Abspielen',
		'▶ Play': '▶ Abspielen',
		'▶ Resume': '▶ Fortsetzen',
		'▶ Play Rock Opera': '▶ Rockoper abspielen',
		'▶ Play Story Arc': '▶ Story-Bogen abspielen',
		'▶ Launch Full-Screen Story Cinema': '▶ Vollbild-Story-Kino starten',
		'Play Song': 'Lied abspielen',
		'Play Album': 'Album abspielen',
		'Play Full Album': 'Ganzes Album abspielen',
		'Play Playlist': 'Wiedergabeliste abspielen',
		'Play Complete Story Arc': 'Ganzen Story-Bogen abspielen',
		'Play All Favorites': 'Alle Favoriten abspielen',
		Pause: 'Pause',
		'❚❚ Pause Track': '❚❚ Pause',
		'❚❚ Pause Song': '❚❚ Pause',
		'❚❚ Playing': '❚❚ Läuft',
		Previous: 'Zurück',
		'« Prev': '« Zurück',
		Next: 'Weiter',
		'Next »': 'Weiter »',
		Shuffle: 'Zufall',
		'Shuffle: On': 'Zufall: An',
		'Repeat: Off': 'Wiederholen: Aus',
		'Repeat: Queue': 'Wiederholen: Liste',
		'Repeat: 1 Song': 'Wiederholen: 1 Lied',
		Favorite: 'Favorit',
		Favorites: 'Favoriten',
		'♡ Favorite': '♡ Favorit',
		'♥ Saved': '♥ Gespeichert',
		'Save to Favorites': 'Zu Favoriten speichern',
		'Remove from Favorites': 'Aus Favoriten entfernen',
		'Sing Along': 'Mitsingen',
		'Synced Sing-Along': 'Synchrones Mitsingen',
		'Full Lyric Sheet': 'Vollständiger Liedtext',
		'Full-Screen Stage': 'Vollbild-Bühne',
		'Sing-Along Stage': 'Mitsing-Bühne',
		'Story Cinema & Sing Along': 'Story-Kino & Mitsingen',
		'Open Time-Synced Sing-Along': 'Synchronen Liedtext öffnen',
		'3-Line Sing-Along Focus': '3-Zeilen-Mitsing-Fokus',
		'Click any line to sing along from that moment':
			'Klicke auf eine beliebige Zeile, um ab dieser Stelle mitzusingen',
		'♪ Press Play or click any line below to start singing along':
			'♪ Drücke Abspielen oder klicke unten auf eine Zeile, um mitzusingen',
		'Short instrumental break before next lyrics':
			'Kurze Instrumentalpause vor der nächsten Textzeile',
		'Synchronized Sing-Along Lyrics': 'Synchronisierte Mitsing-Liedtexte',
		'Lyrics & Lore': 'Liedtexte & Hintergrund',
		'Lore & Lyrics': 'Hintergrund & Liedtexte',
		Lyrics: 'Liedtexte',
		'Lyrics →': 'Liedtexte →',
		'Official Lyrics': 'Offizieller Liedtext',
		'Official Song Lyrics': 'Offizieller Liedtext',
		'Synchronized Lyrics': 'Synchronisierter Liedtext',
		'Live Karaoke Sync': 'Live-Synchronisierung',
		'• Synced Lyrics': '• Synchrone Liedtexte',
		'• Story Cinema': '• Story-Kino',
		Versions: 'Versionen',
		Queue: 'Warteschlange',
		Credits: 'Mitwirkende',
		'Liner Notes & Masters': 'Booklet-Notizen & Master',
		Stage: 'Hörbühne',
		Quality: 'Qualität',
		Speed: 'Tempo',
		Sleep: 'Schlummer',
		Off: 'Aus',
		'Continue Listening →': 'Weiterhören →',
		'Select any song or album to begin listening':
			'Wähle ein Lied oder Album, um mit dem Hören zu beginnen',
		'Canonical Lore Note': 'Hintergrund zur Geschichte',
		'In-Universe Lore Note': 'Geschichte zum Lied',
		'Continuous Rock Opera Flow': 'Lückenloser Rockoper-Übergang',
		'Release Information & Sound Architecture': 'Veröffentlichungs- & Klangdetails',
		'In-Universe Release': 'Erzählzeit-Veröffentlichung',
		'Earth Release Year': 'Reales Erscheinungsjahr',
		'ISRC Code': 'ISRC-Code',
		'Master Quality Tier': 'Master-Qualitätsstufe',
		'External music apps:': 'Externe Musik-Apps:',
		'128kbps Preview Stream': '128-kbps-Vorschaustream',
		'High Quality': 'Hohe Qualität',
		'Data Saver': 'Datensparmodus',
		'In Studio': 'Im Studio',
		'In Production': 'In Produktion',
		'Coming Soon': 'Demnächst',
		Released: 'Veröffentlicht',
		'Rock Opera': 'Rockoper',
		'Rock Operas': 'Rockopern',
		'Rock Opera ⚡': 'Rockoper ⚡',
		'Rock Operas ⚡': 'Rockopern ⚡',
		'Vault Exclusive': 'Archiv-Exklusiv',
		'Song →': 'Lied →',
		'Song Page →': 'Liedseite →',
		'Song Page': 'Liedseite',
		'Song & Storyboard →': 'Lied & Szenen →',
		'View Dedicated Album Page & Lore': 'Zur vollständigen Albumseite',
		'Find any song, lyric, or band to sing along':
			'Finde jedes Lied, jede Textzeile oder jede Band zum Mitsingen',
		'Launch Story Cinema & Sing Along': 'Story-Kino starten & mitsingen',
		'Read Crimson Node in Book Reader ↗': 'Crimson Node im Book Reader lesen ↗',
		'Jump Back In': 'Weiterhören',
		'Featured Rock Opera & Story Playlist': 'Empfohlene Rockoper & Story-Liste',
		'Open Playlist →': 'Liste öffnen →',
		'All Story Playlists →': 'Alle Story-Wiedergabelisten →',
		'Story Playlists': 'Story-Wiedergabelisten',
		'Bands of Engine Room Records': 'Bands von Engine Room Records',
		'Select any band for full discography, lyrics, and story history':
			'Wähle eine Band für Diskografie, Liedtexte und Hintergrundgeschichte',
		'Full Discography →': 'Gesamte Diskografie →',
		'Browse Full Discography': 'Gesamte Diskografie durchsuchen',
		'Chronological Album Timeline': 'Chronologische Album-Zeitleiste',
		'Companion RaggieSoft Story Experiences': 'Begleitende RaggieSoft-Geschichten',
		'Read Details ↓': 'Details anzeigen ↓',
		'Hide Details ↑': 'Details ausblenden ↑',
		'Filter Catalog': 'Katalog filtern',
		'Filter & Sort Menu': 'Filter- & Sortiermenü',
		'The Listening Room Archive': 'Archiv von The Listening Room',
		'Active Filters:': 'Aktive Filter:',
		'Official Artist Profile': 'Offizielles Künstlerprofil',
		'Related Engine Room Records Artists': 'Weitere Künstler bei Engine Room Records',
		'Full Label Roster →': 'Alle Künstler →',
		'All Label Artists →': 'Alle Künstler →',
		'Share Profile': 'Profil teilen',
		'Share Album': 'Album teilen',
		'Share Song': 'Lied teilen',
		'Share Station': 'Sender teilen',
		'Album Booklet': 'Album-Booklet',
		'Close Booklet': 'Booklet schließen',
		'Album Story & Session Notes': 'Albumgeschichte & Studio-Notizen',
		'Track-by-Track Liner Notes & Lyrics': 'Hintergründe & Texte Lied für Lied',
		'Read Printed Lyrics': 'Liedtext lesen',
		'Save Offline': 'Offline speichern',
		'Save Album Offline': 'Album offline speichern',
		'Save Playlist Offline': 'Wiedergabeliste offline speichern',
		'Saved Offline ✓': 'Offline gespeichert ✓',
		'Saving Offline…': 'Wird offline gespeichert…',
		'+ Playlist': '+ Liste',
		'+ Add to Playlist': '+ Zur Liste hinzufügen',
		'+ Add': '+ Hinzufügen',
		'Hide Tracks': 'Titel ausblenden',
		'Watch the Story Unfold Alongside the Song':
			'Erlebe die Geschichte Bild für Bild passend zum Lied',
		'Song Story & Lore Context': 'Hintergrundgeschichte zum Lied',
		'Connected Books & Lore Archives': 'Verbundene Bücher & Geschichtenarchive',
		'Featured in Story Playlists': 'Enthalten in Story-Wiedergabelisten',
		'Featured in Curated Story Playlists': 'Enthalten in Story-Wiedergabelisten',
		'From the Same Story Era': 'Aus derselben Erzählzeit',
		'Full Album Tracklist': 'Vollständige Titelliste',
		'Full Label Timeline →': 'Gesamte Zeitleiste →',
		'Credits & Registry': 'Mitwirkende & Register',
		'Tracklist, Lyrics & Canonical Lore': 'Titelliste, Liedtexte & Geschichte',
		'Studio Archives & Liner Notes': 'Studioarchiv & Booklet-Notizen',
		'⬇ Free MP3 Download': '⬇ Kostenloser MP3-Download',
		'Playlists & Story Suites': 'Wiedergabelisten & Story-Reihen',
		'Official Story Arcs & Custom Mixes': 'Offizielle Story-Bögen & eigene Mixe',
		'Canonical Narrative Suites': 'Offizielle Story-Reihen',
		'Official Story Playlists': 'Offizielle Story-Wiedergabelisten',
		'Build Your Own Custom Playlists': 'Eigene Wiedergabelisten erstellen',
		'Personal Queue Builder': 'Eigene Wiedergabeliste zusammenstellen',
		'Create Custom Playlist': 'Eigene Liste erstellen',
		'+ Create New Playlist': '+ Neue Liste erstellen',
		'Create New Custom Playlist': 'Neue eigene Wiedergabeliste erstellen',
		'Add to Custom Playlist': 'Zu eigener Wiedergabeliste hinzufügen',
		'Create & Add Track': 'Erstellen & Lied hinzufügen',
		'Playlist Title': 'Titel der Liste',
		'Playlist Name': 'Name der Liste',
		'Your Custom Playlists': 'Deine eigenen Wiedergabelisten',
		'No custom playlists yet': 'Noch keine eigenen Wiedergabelisten',
		'Manage all playlists →': 'Alle Listen verwalten →',
		'🔗 Copy Shareable Link': '🔗 Teilbaren Link kopieren',
		'✓ Share Link Copied!': '✓ Link kopiert!',
		'🔗 Share Story Playlist': '🔗 Story-Wiedergabeliste teilen',
		'The Listening Room Radio': 'The Listening Room Radio',
		Live: 'Live',
		'Tune In & Start Broadcast': 'Einschalten & Sendung starten',
		'Pause Broadcast': 'Sendung pausieren',
		'Resume Broadcast': 'Sendung fortsetzen',
		'Reshuffle Broadcast Blocks': 'Sendeblöcke neu mischen',
		'Rock Opera & Series Lock Enabled': 'Rockoper- & Reihenfolge geschützt',
		'Protected Rock Opera & Multi-Album Series Blocks':
			'Geschützte Rockopern & mehrteilige Albumreihen',
		'Jump to Start of Saga in Broadcast': 'Zum Beginn der Saga springen',
		'Read Lyrics & Lore': 'Liedtext & Geschichte lesen',
		'Explore Full Album Page': 'Zur Albumseite',
		'🎧 Now-Playing Album & Story Companion': '🎧 Aktuelles Album & Story-Begleiter',
		'Estimated Full-Catalog Block Time': 'Geschätzte Gesamtlaufzeit des Katalogs',
		'Search & Filter Menu': 'Such- & Filtermenü',
		'Catalog Explorer': 'Katalog-Explorer',
		'Search Songs, Albums, Lyrics, Lore & ISRCs':
			'Lieder, Alben, Liedtexte, Geschichten & ISRCs durchsuchen',
		'Release Format': 'Veröffentlichungsformat',
		'Streaming Availability': 'Streaming-Verfügbarkeit',
		'All Statuses': 'Alle Status',
		'Browse by Artist (Dedicated Pages)': 'Nach Künstler durchsuchen',
		'Spread the Word': 'Weitersagen',
		'Where should this song link open?': 'Wo soll dieser Lied-Link geöffnet werden?',
		'More Options...': 'Weitere Optionen...',
		'My Music Collection, Offline Library & Backup':
			'Meine Musiksammlung, Offline-Bibliothek & Sicherung',
		'Backup & Restore': 'Sichern & Wiederherstellen',
		'Download Backup File': 'Sicherungsdatei herunterladen',
		'Restore From Backup File…': 'Aus Sicherungsdatei wiederherstellen…',
		'Remove All Saved Music': 'Gesamte Offline-Musik entfernen',
		'RaggieSoft & Listening Room Preferences': 'RaggieSoft & Listening Room Einstellungen',
		'Audio, Themes & Network Settings': 'Audio-, Themen- & Netzwerkeinstellungen',
		'← Back to The Listening Room': '← Zurück zu The Listening Room',
		'Offline Music Vault, Collection Backup & Playback Session':
			'Offline-Musik, Sammlungssicherung & Hörsitzung',
		'Download Collection Backup': 'Sammlungssicherung speichern',
		'Restore Backup or Manage Add-Ons…': 'Sicherung laden oder Erweiterungen verwalten…',
		'Clear Saved "Jump Back In" Session': 'Gespeicherte Hörsitzung löschen',
		'Restore Transparency Notice Banner': 'Transparenzbanner wieder einblenden',
		'Restore Streaming Support Reminders': 'Streaming-Hinweise wiederherstellen',
		'Open navigation menu': 'Navigationsmenü öffnen',
		'Close navigation menu': 'Navigationsmenü schließen'
	},
	cs: {
		Language: 'Jazyk',
		'Choose Language': 'Vybrat jazyk',
		'by Engine Room Records': 'od Engine Room Records',
		'Install App': 'Nainstalovat aplikaci',
		Home: 'Domů',
		Discography: 'Diskografie',
		Albums: 'Alba',
		Playlists: 'Seznamy skladeb',
		Radio: 'Rádio',
		Settings: 'Nastavení',
		Share: 'Sdílet',
		Search: 'Hledat',
		Clear: 'Vymazat',
		'Clear All': 'Vymazat vše',
		'Reset All': 'Obnovit vše',
		'Reset Filters': 'Obnovit filtry',
		'Reset All Filters': 'Obnovit všechny filtry',
		'Reset Search & Filters': 'Obnovit hledání a filtry',
		Done: 'Hotovo',
		Close: 'Zavřít',
		Remove: 'Odebrat',
		Default: 'Výchozí',
		'Open ↗': 'Otevřít ↗',
		'Open →': 'Otevřít →',
		'Return Home': 'Zpět domů',
		'🏠 Home': '🏠 Domů',
		'💿 Discography': '💿 Diskografie',
		'🎶 Playlists': '🎶 Seznamy skladeb',
		'📻 Radio': '📻 Rádio',
		'🎚️ Studio Workflow': '🎚️ Zákulisí tvorby',
		'⚙️ Themes & Settings': '⚙️ Motivy a nastavení',
		'📥 Saved Offline': '📥 Uloženo offline',
		'💾 Backup & Favorites': '💾 Záloha a oblíbené',
		'🔗 Share Current Page or Stage View Link': '🔗 Sdílet odkaz na stránku nebo poslechovou scénu',
		'⏱️ Dual Timelines Disclaimer (In-Universe Lore Era vs. 2026 Real-World Release)':
			'⏱️ Upozornění na dvojí časovou osu (doba příběhu vs. skutečné vydání 2026)',
		'Official Catalog Registry ↗': 'Oficiální registr katalogu ↗',
		'Behind the Scenes': 'Zákulisí',
		'Behind the Scenes →': 'Zákulisí →',
		'Behind the Scenes & Creative Process →': 'Zákulisí a tvůrčí proces →',
		'Behind the Scenes (AI & Process)': 'Zákulisí (AI a proces)',
		'A Division of RaggieSoft Media': 'Součást RaggieSoft Media',
		'Code:': 'Kód:',
		'Creative Content & Music:': 'Tvůrčí obsah a hudba:',
		'Fictitious Disclaimer:': 'Upozornění na fiktivní dílo:',
		'Work of Fiction Disclaimer:': 'Upozornění na fiktivní dílo:',
		'Terms & Licensing': 'Podmínky a licence',
		'Privacy Policy': 'Ochrana soukromí',
		'Network Privacy ↗': 'Soukromí v síti ↗',
		'Network Terms ↗': 'Podmínky sítě ↗',
		'AI & Creative Process ↗': 'AI a tvůrčí proces ↗',
		'AI Transparency Statement ↗': 'Prohlášení o transparentnosti AI ↗',
		'Commercial Licensing ↗': 'Komerční licence ↗',
		// Stage View & Player Controls
		'Cinema Focus Stage': 'Poslechová scéna • Kino v popředí',
		'Story Cinema Stage': 'Příběhová poslechová scéna',
		'Listening Stage': 'Poslechová scéna',
		'High-Quality Studio Audio': 'Studiový zvuk ve vysoké kvalitě',
		'★ High-Quality Studio Audio': '★ Studiový zvuk ve vysoké kvalitě',
		'Cinema Focus': 'Kino v popředí',
		'Split Stage': 'Rozdělená scéna',
		'Album Cover': 'Obal alba',
		'Sleep Timer': 'Časovač vypnutí',
		'Sing-Along Lyrics': 'Synchronizované texty',
		'Story & Booklet': 'Příběh a booklet',
		'Copy Stage Link': 'Kopírovat odkaz na scénu',
		'Copy Story Cinema Link': 'Kopírovat odkaz na příběhové kino',
		'Share Stage Link': 'Sdílet odkaz na scénu',
		'Stage Link': 'Odkaz na scénu',
		'✓ Stage Link': '✓ Odkaz zkopírován',
		'✓ Stage Link Copied': '✓ Odkaz na scénu zkopírován',
		'✓ Stage Link Copied!': '✓ Odkaz na scénu zkopírován!',
		'Exit Stage': 'Opustit scénu',
		'Exit Listening Stage': 'Opustit poslechovou scénu',
		'Resume Story Cinema': 'Pokračovat v příběhovém kině',
		'Resume Auto-Sync': 'Obnovit automatickou synchronizaci',
		'Story Scene': 'Scéna příběhu',
		'Read Scene in Book Reader ↗': 'Číst scénu v Book Readeru ↗',
		'Read in RaggieSoft Book Reader →': 'Číst v RaggieSoft Book Readeru →',
		'Behind the Song & Story Connection': 'Pozadí písně a propojení s příběhem',
		'Companion Novel • Ocean View Archives': 'Doprovodný román • Ocean View Archives',
		'Choose a Song to Begin': 'Vyberte skladbu pro spuštění',
		'Instrumental or lyrics sheet not available for this recording.':
			'Instrumentální skladba nebo text písně není pro tuto nahrávku k dispozici.',
		'Pick any album, playlist, or radio broadcast to light up the Listening Stage.':
			'Vyberte libovolné album, seznam skladeb nebo rádio a rozsviťte poslechovou scénu.',
		Play: 'Přehrát',
		'▶ Play': '▶ Přehrát',
		'▶ Resume': '▶ Pokračovat',
		'▶ Play Rock Opera': '▶ Přehrát rockovou operu',
		'▶ Play Story Arc': '▶ Přehrát příběhový oblouk',
		'▶ Launch Full-Screen Story Cinema': '▶ Spustit příběhové kino na celou obrazovku',
		'Play Song': 'Přehrát skladbu',
		'Play Album': 'Přehrát album',
		'Play Full Album': 'Přehrát celé album',
		'Play Playlist': 'Přehrát seznam',
		'Play Complete Story Arc': 'Přehrát celý příběh',
		'Play All Favorites': 'Přehrát všechny oblíbené',
		Pause: 'Pozastavit',
		'❚❚ Pause Track': '❚❚ Pozastavit',
		'❚❚ Pause Song': '❚❚ Pozastavit',
		'❚❚ Playing': '❚❚ Přehrává se',
		Previous: 'Předchozí',
		'« Prev': '« Předch.',
		Next: 'Další',
		'Next »': 'Další »',
		Shuffle: 'Náhodně',
		'Shuffle: On': 'Náhodně: Zap',
		'Repeat: Off': 'Opakování: Vyp',
		'Repeat: Queue': 'Opakování: Fronta',
		'Repeat: 1 Song': 'Opakování: 1 skladba',
		Favorite: 'Oblíbené',
		Favorites: 'Oblíbené',
		'♡ Favorite': '♡ Oblíbené',
		'♥ Saved': '♥ Uloženo',
		'Save to Favorites': 'Uložit do oblíbených',
		'Remove from Favorites': 'Odebrat z oblíbených',
		'Sing Along': 'Zpívat s hudbou',
		'Synced Sing-Along': 'Synchronizovaný zpěv',
		'Full Lyric Sheet': 'Celý text písně',
		'Full-Screen Stage': 'Scéna na celou obrazovku',
		'Sing-Along Stage': 'Zpěvová scéna',
		'Story Cinema & Sing Along': 'Příběhové kino a zpěv',
		'Open Time-Synced Sing-Along': 'Otevřít synchronizovaný text',
		'3-Line Sing-Along Focus': 'Třířádkový přehled zpěvu',
		'Click any line to sing along from that moment':
			'Kliknutím na libovolný řádek začnete zpívat od daného místa',
		'♪ Press Play or click any line below to start singing along':
			'♪ Stiskněte Přehrát nebo klikněte na řádek níže a zpívejte s hudbou',
		'Short instrumental break before next lyrics':
			'Krátká instrumentální pauza před dalšími slovy písně',
		'Synchronized Sing-Along Lyrics': 'Synchronizované texty písní',
		'Lyrics & Lore': 'Texty a příběh',
		'Lore & Lyrics': 'Příběh a texty',
		Lyrics: 'Texty',
		'Lyrics →': 'Texty →',
		'Official Lyrics': 'Oficiální text',
		'Official Song Lyrics': 'Oficiální text písně',
		'Synchronized Lyrics': 'Synchronizovaný text',
		'Live Karaoke Sync': 'Živá synchronizace',
		'• Synced Lyrics': '• Synchronizovaný text',
		'• Story Cinema': '• Příběhové kino',
		Versions: 'Verze',
		Queue: 'Fronta',
		Credits: 'Informace',
		'Liner Notes & Masters': 'Poznámky a mastery',
		Stage: 'Scéna',
		Quality: 'Kvalita',
		Speed: 'Rychlost',
		Sleep: 'Časovač',
		Off: 'Vyp',
		'Continue Listening →': 'Pokračovat v poslechu →',
		'Select any song or album to begin listening':
			'Vyberte libovolnou skladbu nebo album a začněte poslouchat',
		'Canonical Lore Note': 'Poznámka k příběhu',
		'In-Universe Lore Note': 'Příběhová poznámka',
		'Continuous Rock Opera Flow': 'Plynulý tok rockové opery',
		'Release Information & Sound Architecture': 'Informace o vydání a zvuku',
		'In-Universe Release': 'Datum v příběhu',
		'Earth Release Year': 'Skutečný rok vydání',
		'ISRC Code': 'Kód ISRC',
		'Master Quality Tier': 'Úroveň masteru',
		'External music apps:': 'Externí hudební aplikace:',
		'128kbps Preview Stream': 'Ukázkový proud 128 kbps',
		'High Quality': 'Vysoká kvalita',
		'Data Saver': 'Úspora dat',
		'In Studio': 'Ve studiu',
		'In Production': 'Ve výrobě',
		'Coming Soon': 'Již brzy',
		Released: 'Vydáno',
		'Rock Opera': 'Rocková opera',
		'Rock Operas': 'Rockové opery',
		'Rock Opera ⚡': 'Rocková opera ⚡',
		'Rock Operas ⚡': 'Rockové opery ⚡',
		'Vault Exclusive': 'Archivní exkluzivita',
		'Song →': 'Skladba →',
		'Song Page →': 'Stránka skladby →',
		'Song Page': 'Stránka skladby',
		'Song & Storyboard →': 'Skladba a scény →',
		'View Dedicated Album Page & Lore': 'Zobrazit stránku alba a příběh',
		'Find any song, lyric, or band to sing along':
			'Najděte libovolnou skladbu, text nebo kapelu ke společnému zpěvu',
		'Launch Story Cinema & Sing Along': 'Spustit příběhové kino a zpívat',
		'Read Crimson Node in Book Reader ↗': 'Číst Crimson Node v Book Readeru ↗',
		'Jump Back In': 'Navázat na poslech',
		'Featured Rock Opera & Story Playlist': 'Vybraná rocková opera a příběhový seznam',
		'Open Playlist →': 'Otevřít seznam →',
		'All Story Playlists →': 'Všechny příběhové seznamy →',
		'Story Playlists': 'Příběhové seznamy',
		'Bands of Engine Room Records': 'Kapely vydavatelství Engine Room Records',
		'Select any band for full discography, lyrics, and story history':
			'Vyberte kapelu pro kompletní diskografii, texty a historii příběhu',
		'Full Discography →': 'Celá diskografie →',
		'Browse Full Discography': 'Procházet celou diskografii',
		'Chronological Album Timeline': 'Chronologická osa alb',
		'Companion RaggieSoft Story Experiences': 'Doprovodné příběhy RaggieSoft',
		'Read Details ↓': 'Zobrazit podrobnosti ↓',
		'Hide Details ↑': 'Skrýt podrobnosti ↑',
		'Filter Catalog': 'Filtrovat katalog',
		'Filter & Sort Menu': 'Filtrování a řazení',
		'The Listening Room Archive': 'Archiv Poslechové místnosti',
		'Active Filters:': 'Aktivní filtry:',
		'Official Artist Profile': 'Oficiální profil interpreta',
		'Related Engine Room Records Artists': 'Další interpreti Engine Room Records',
		'Full Label Roster →': 'Všichni interpreti →',
		'All Label Artists →': 'Všichni interpreti →',
		'Share Profile': 'Sdílet profil',
		'Share Album': 'Sdílet album',
		'Share Song': 'Sdílet skladbu',
		'Share Station': 'Sdílet stanici',
		'Album Booklet': 'Booklet alba',
		'Close Booklet': 'Zavřít booklet',
		'Album Story & Session Notes': 'Příběh alba a studiové poznámky',
		'Track-by-Track Liner Notes & Lyrics': 'Poznámky a texty k jednotlivým skladbám',
		'Read Printed Lyrics': 'Číst text písně',
		'Save Offline': 'Uložit offline',
		'Save Album Offline': 'Uložit album offline',
		'Save Playlist Offline': 'Uložit seznam offline',
		'Saved Offline ✓': 'Uloženo offline ✓',
		'Saving Offline…': 'Ukládání offline…',
		'+ Playlist': '+ Seznam',
		'+ Add to Playlist': '+ Přidat do seznamu',
		'+ Add': '+ Přidat',
		'Hide Tracks': 'Skrýt skladby',
		'Watch the Story Unfold Alongside the Song': 'Sledujte příběh obraz po obraze v rytmu skladby',
		'Song Story & Lore Context': 'Příběh písně a souvislosti',
		'Connected Books & Lore Archives': 'Propojené knihy a archivy příběhů',
		'Featured in Story Playlists': 'Zařazeno v příběhových seznamech',
		'Featured in Curated Story Playlists': 'Zařazeno v příběhových seznamech',
		'From the Same Story Era': 'Ze stejného období příběhu',
		'Full Album Tracklist': 'Celý seznam skladeb alba',
		'Full Label Timeline →': 'Celá časová osa →',
		'Credits & Registry': 'Autoři a registr',
		'Tracklist, Lyrics & Canonical Lore': 'Seznam skladeb, texty a příběh',
		'Studio Archives & Liner Notes': 'Studiový archiv a poznámky',
		'⬇ Free MP3 Download': '⬇ Stáhnout MP3 zdarma',
		'Playlists & Story Suites': 'Seznamy skladeb a příběhové sady',
		'Official Story Arcs & Custom Mixes': 'Oficiální příběhové oblouky a vlastní výběry',
		'Canonical Narrative Suites': 'Oficiální příběhové sady',
		'Official Story Playlists': 'Oficiální příběhové seznamy',
		'Build Your Own Custom Playlists': 'Sestavte si vlastní seznamy skladeb',
		'Personal Queue Builder': 'Tvorba vlastního seznamu',
		'Create Custom Playlist': 'Vytvořit vlastní seznam',
		'+ Create New Playlist': '+ Vytvořit nový seznam',
		'Create New Custom Playlist': 'Vytvořit nový vlastní seznam',
		'Add to Custom Playlist': 'Přidat do vlastního seznamu',
		'Create & Add Track': 'Vytvořit a přidat skladbu',
		'Playlist Title': 'Název seznamu',
		'Playlist Name': 'Název seznamu',
		'Your Custom Playlists': 'Vaše vlastní seznamy',
		'No custom playlists yet': 'Zatím žádné vlastní seznamy',
		'Manage all playlists →': 'Spravovat všechny seznamy →',
		'🔗 Copy Shareable Link': '🔗 Kopírovat odkaz ke sdílení',
		'✓ Share Link Copied!': '✓ Odkaz zkopírován!',
		'🔗 Share Story Playlist': '🔗 Sdílet příběhový seznam',
		'The Listening Room Radio': 'Rádio Poslechové místnosti',
		Live: 'Živě',
		'Tune In & Start Broadcast': 'Naladit a spustit vysílání',
		'Pause Broadcast': 'Pozastavit vysílání',
		'Resume Broadcast': 'Pokračovat ve vysílání',
		'Reshuffle Broadcast Blocks': 'Znovu promíchat bloky',
		'Rock Opera & Series Lock Enabled': 'Pořadí rockových oper uzamčeno',
		'Protected Rock Opera & Multi-Album Series Blocks':
			'Chráněné rockové opery a vícedílné série alb',
		'Jump to Start of Saga in Broadcast': 'Přejít na začátek ságy',
		'Read Lyrics & Lore': 'Číst texty a příběh',
		'Explore Full Album Page': 'Zobrazit stránku alba',
		'🎧 Now-Playing Album & Story Companion': '🎧 Právě hrající album a průvodce příběhem',
		'Estimated Full-Catalog Block Time': 'Odhadovaná délka celého katalogu',
		'Search & Filter Menu': 'Hledání a filtrování',
		'Catalog Explorer': 'Průzkumník katalogu',
		'Search Songs, Albums, Lyrics, Lore & ISRCs':
			'Hledat skladby, alba, texty, příběhy a kódy ISRC',
		'Release Format': 'Formát vydání',
		'Streaming Availability': 'Dostupnost poslechu',
		'All Statuses': 'Všechny stavy',
		'Browse by Artist (Dedicated Pages)': 'Procházet podle interpreta',
		'Spread the Word': 'Doporučit dál',
		'Where should this song link open?': 'Kde se má tento odkaz otevřít?',
		'More Options...': 'Další možnosti...',
		'My Music Collection, Offline Library & Backup':
			'Moje hudební sbírka, offline knihovna a záloha',
		'Backup & Restore': 'Záloha a obnovení',
		'Download Backup File': 'Stáhnout záložní soubor',
		'Restore From Backup File…': 'Obnovit ze záložního souboru…',
		'Remove All Saved Music': 'Odebrat všechnu offline hudbu',
		'RaggieSoft & Listening Room Preferences': 'Nastavení RaggieSoft a Poslechové místnosti',
		'Audio, Themes & Network Settings': 'Zvuk, motivy a nastavení sítě',
		'← Back to The Listening Room': '← Zpět do Poslechové místnosti',
		'Offline Music Vault, Collection Backup & Playback Session':
			'Hudba offline, záloha sbírky a relace přehrávání',
		'Download Collection Backup': 'Stáhnout zálohu sbírky',
		'Restore Backup or Manage Add-Ons…': 'Obnovit zálohu nebo spravovat doplňky…',
		'Clear Saved "Jump Back In" Session': 'Vymazat uloženou relaci poslechu',
		'Restore Transparency Notice Banner': 'Obnovit informační lištu',
		'Restore Streaming Support Reminders': 'Obnovit připomínky streamovacích služeb',
		'Open navigation menu': 'Otevřít navigační nabídku',
		'Close navigation menu': 'Zavřít navigační nabídku'
	},
	la: {
		Language: 'Lingua',
		'Choose Language': 'Elige linguam',
		'by Engine Room Records': 'ab Engine Room Records',
		'Install App': 'Institue instrumentum',
		Home: 'Domus',
		Discography: 'Index alborum',
		Albums: 'Alba',
		Playlists: 'Ordines carminum',
		Radio: 'Radiophonia',
		Settings: 'Temperamenta',
		Share: 'Partiri',
		Search: 'Quaerere',
		Clear: 'Purgare',
		'Clear All': 'Omnia purgare',
		'Reset All': 'Omnia restituere',
		'Reset Filters': 'Cola restituere',
		'Reset All Filters': 'Omnia cola restituere',
		'Reset Search & Filters': 'Inquisitionem et cola restituere',
		Done: 'Perfectum',
		Close: 'Claudere',
		Remove: 'Removere',
		Default: 'Solitum',
		'Open ↗': 'Aperire ↗',
		'Open →': 'Aperire →',
		'Return Home': 'Redire domum',
		'🏠 Home': '🏠 Domus',
		'💿 Discography': '💿 Index alborum',
		'🎶 Playlists': '🎶 Ordines',
		'📻 Radio': '📻 Radiophonia',
		'🎚️ Studio Workflow': '🎚️ Post scaenam',
		'⚙️ Themes & Settings': '⚙️ Colores et temperamenta',
		'📥 Saved Offline': '📥 Sine nexu servata',
		'💾 Backup & Favorites': '💾 Tutela et dilecta',
		'🔗 Share Current Page or Stage View Link': '🔗 Partire vinculum huius paginae aut scaenae',
		'⏱️ Dual Timelines Disclaimer (In-Universe Lore Era vs. 2026 Real-World Release)':
			'⏱️ Nota Duplicis Temporis (Aetas Fabulae vs. Editio Vera MMXXVI)',
		'Official Catalog Registry ↗': 'Index Publicus Carminum ↗',
		'Behind the Scenes': 'Post Scaenam',
		'Behind the Scenes →': 'Post Scaenam →',
		'Behind the Scenes & Creative Process →': 'Post Scaenam et Ratio Fingendi →',
		'Behind the Scenes (AI & Process)': 'Post Scaenam (Ratio Fingendi)',
		'A Division of RaggieSoft Media': 'Pars Domus RaggieSoft Media',
		'Code:': 'Codex:',
		'Creative Content & Music:': 'Opera Creativa et Musica:',
		'Fictitious Disclaimer:': 'Monitum de Opere Ficto:',
		'Work of Fiction Disclaimer:': 'Monitum de Opere Ficto:',
		'Terms & Licensing': 'Leges et Licentiae',
		'Privacy Policy': 'Lex Secreti',
		'Network Privacy ↗': 'Secretum Retis ↗',
		'Network Terms ↗': 'Leges Retis ↗',
		'AI & Creative Process ↗': 'Ratio Fingendi ↗',
		'AI Transparency Statement ↗': 'Declaratio Perspicuitatis ↗',
		'Commercial Licensing ↗': 'Licentia Mercatoria ↗',
		// Stage View & Player Controls
		'Cinema Focus Stage': 'Scaena Picturarum Prima',
		'Story Cinema Stage': 'Scaena Fabulae Pictae',
		'Listening Stage': 'Scaena Auditionis',
		'High-Quality Studio Audio': 'Sonus Exquisitus Officinae',
		'★ High-Quality Studio Audio': '★ Sonus Exquisitus Officinae',
		'Cinema Focus': 'Pictura Prima',
		'Split Stage': 'Scaena Divisa',
		'Album Cover': 'Tegmen Albi',
		'Sleep Timer': 'Horologium Quietis',
		'Sing-Along Lyrics': 'Verba Ad Modum',
		'Story & Booklet': 'Fabula et Libellus',
		'Copy Stage Link': 'Exscribe Vinculum Scaenae',
		'Copy Story Cinema Link': 'Exscribe Vinculum Fabulae',
		'Share Stage Link': 'Partire Vinculum Scaenae',
		'Stage Link': 'Vinculum Scaenae',
		'✓ Stage Link': '✓ Vinculum Exscriptum',
		'✓ Stage Link Copied': '✓ Vinculum Scaenae Exscriptum',
		'✓ Stage Link Copied!': '✓ Vinculum Scaenae Exscriptum!',
		'Exit Stage': 'Exi e Scaena',
		'Exit Listening Stage': 'Exi e Scaena Auditionis',
		'Resume Story Cinema': 'Perge Fabulam Pictam',
		'Resume Auto-Sync': 'Restitue Concordiam Temporis',
		'Story Scene': 'Scaena Fabulae',
		'Read Scene in Book Reader ↗': 'Lege Scaenam in Lectore Librorum ↗',
		'Read in RaggieSoft Book Reader →': 'Lege in RaggieSoft Book Reader →',
		'Behind the Song & Story Connection': 'De Carmine et Nexu Fabulae',
		'Companion Novel • Ocean View Archives': 'Liber Socius • Ocean View Archives',
		'Choose a Song to Begin': 'Elige Carmen ut Incipias',
		'Instrumental or lyrics sheet not available for this recording.':
			'Opus sine voce aut tabula verborum huic carmini deest.',
		'Pick any album, playlist, or radio broadcast to light up the Listening Stage.':
			'Elige album, ordinem carminum, aut radiophoniam ad Scaenam Auditionis illustrandam.',
		Play: 'Canere',
		'▶ Play': '▶ Canere',
		'▶ Resume': '▶ Pergere',
		'▶ Play Rock Opera': '▶ Cane Opus Musicum',
		'▶ Play Story Arc': '▶ Cane Cursum Fabulae',
		'▶ Launch Full-Screen Story Cinema': '▶ Aperi Scaenam Fabulae Plenam',
		'Play Song': 'Cane Carmen',
		'Play Album': 'Cane Album',
		'Play Full Album': 'Cane Totum Album',
		'Play Playlist': 'Cane Ordinem',
		'Play Complete Story Arc': 'Cane Totam Fabulam',
		'Play All Favorites': 'Cane Omnia Dilecta',
		Pause: 'Sistere',
		'❚❚ Pause Track': '❚❚ Sistere',
		'❚❚ Pause Song': '❚❚ Sistere',
		'❚❚ Playing': '❚❚ Canitur',
		Previous: 'Prius',
		'« Prev': '« Prius',
		Next: 'Proximum',
		'Next »': 'Prox. »',
		Shuffle: 'Fortuito',
		'Shuffle: On': 'Fortuito: Ita',
		'Repeat: Off': 'Iteratio: Abest',
		'Repeat: Queue': 'Iteratio: Ordo',
		'Repeat: 1 Song': 'Iteratio: I Carmen',
		Favorite: 'Dilectum',
		Favorites: 'Dilecta',
		'♡ Favorite': '♡ Dilectum',
		'♥ Saved': '♥ Servatum',
		'Save to Favorites': 'Serva inter dilecta',
		'Remove from Favorites': 'Remove ex dilectis',
		'Sing Along': 'Concini',
		'Synced Sing-Along': ' Verba Concordata',
		'Full Lyric Sheet': 'Omnia Verba',
		'Full-Screen Stage': 'Scaena Plena',
		'Sing-Along Stage': 'Scaena Concinendi',
		'Story Cinema & Sing Along': 'Fabula Picta et Verba',
		'Open Time-Synced Sing-Along': 'Aperi Verba Concordata',
		'3-Line Sing-Along Focus': 'Conspectus Trium Versuum',
		'Click any line to sing along from that moment':
			'Preme quemlibet versum ut ab illo puncto concinas',
		'♪ Press Play or click any line below to start singing along':
			'♪ Preme Canere aut versum infra elige ut concinere incipias',
		'Short instrumental break before next lyrics':
			'Brevis mora instrumentorum ante versus proximos',
		'Synchronized Sing-Along Lyrics': 'Verba Tempori Concordata',
		'Lyrics & Lore': 'Verba et Fabula',
		'Lore & Lyrics': 'Fabula et Verba',
		Lyrics: 'Verba',
		'Lyrics →': 'Verba →',
		'Official Lyrics': 'Verba Publica',
		'Official Song Lyrics': 'Verba Carminis Publica',
		'Synchronized Lyrics': 'Verba Concordata',
		'Live Karaoke Sync': 'Concordia Viva',
		'• Synced Lyrics': '• Verba Concordata',
		'• Story Cinema': '• Fabula Picta',
		Versions: 'Exemplaria',
		Queue: 'Ordo',
		Credits: 'Auctores',
		'Liner Notes & Masters': 'Adnotationes et Archetypi',
		Stage: 'Scaena',
		Quality: 'Gradus',
		Speed: 'Celeritas',
		Sleep: 'Quies',
		Off: 'Abest',
		'Continue Listening →': 'Perge Audire →',
		'Select any song or album to begin listening': 'Elige carmen aut album ut audire incipias',
		'Canonical Lore Note': 'Adnotatio Fabulae',
		'In-Universe Lore Note': 'Nota Fabulae',
		'Continuous Rock Opera Flow': 'Cursus Continuus Operis Musici',
		'Release Information & Sound Architecture': 'Notitia Editionis et Soni',
		'In-Universe Release': 'Tempus in Fabula',
		'Earth Release Year': 'Annus Editionis Verus',
		'ISRC Code': 'Signum ISRC',
		'Master Quality Tier': 'Gradus Archetypi',
		'External music apps:': 'Instrumenta musica externa:',
		'128kbps Preview Stream': 'Fluxus Speciminis 128 kbps',
		'High Quality': 'Summus Gradus',
		'Data Saver': 'Parcimonia Datorum',
		'In Studio': 'In Officina',
		'In Production': 'Paratur',
		'Coming Soon': 'Mox Adest',
		Released: 'Editum',
		'Rock Opera': 'Opus Musicum',
		'Rock Operas': 'Opera Musica',
		'Rock Opera ⚡': 'Opus Musicum ⚡',
		'Rock Operas ⚡': 'Opera Musica ⚡',
		'Vault Exclusive': 'Proprium Thesauri',
		'Song →': 'Carmen →',
		'Song Page →': 'Pagina Carminis →',
		'Song Page': 'Pagina Carminis',
		'Song & Storyboard →': 'Carmen et Tabulae →',
		'View Dedicated Album Page & Lore': 'Vide Paginam Albi et Fabulam',
		'Find any song, lyric, or band to sing along':
			'Inveni quodlibet carmen, versum, aut gregem ad concinendum',
		'Launch Story Cinema & Sing Along': 'Incipe Fabulam Pictam et Concine',
		'Read Crimson Node in Book Reader ↗': 'Lege Crimson Node in Lectore Librorum ↗',
		'Jump Back In': 'Redi ad Auditionem',
		'Featured Rock Opera & Story Playlist': 'Opus Musicum et Ordo Fabulae Insignis',
		'Open Playlist →': 'Aperi Ordinem →',
		'All Story Playlists →': 'Omnes Ordines Fabularum →',
		'Story Playlists': 'Ordines Fabularum',
		'Bands of Engine Room Records': 'Greges Musici Engine Room Records',
		'Select any band for full discography, lyrics, and story history':
			'Elige gregem ad indicem alborum, verba, et historiam legendam',
		'Full Discography →': 'Omnia Alba →',
		'Browse Full Discography': ' Lustra Omnia Alba',
		'Chronological Album Timeline': 'Series Temporum Alborum',
		'Companion RaggieSoft Story Experiences': 'Opera Fabularum RaggieSoft Socia',
		'Read Details ↓': 'Lege Singula ↓',
		'Hide Details ↑': 'Cela Singula ↑',
		'Filter Catalog': ' Secerne Indicem',
		'Filter & Sort Menu': 'Index Colandi et Ordinandi',
		'The Listening Room Archive': 'Thesaurus Conclavis Auditionis',
		'Active Filters:': 'Cola Activa:',
		'Official Artist Profile': 'Tabula Publica Artificis',
		'Related Engine Room Records Artists': 'Alii Greges Engine Room Records',
		'Full Label Roster →': 'Omnes Artifices →',
		'All Label Artists →': 'Omnes Artifices →',
		'Share Profile': 'Partire Tabulam',
		'Share Album': 'Partire Album',
		'Share Song': 'Partire Carmen',
		'Share Station': 'Partire Radiophoniam',
		'Album Booklet': 'Libellus Albi',
		'Close Booklet': 'Claude Libellum',
		'Album Story & Session Notes': 'Fabula Albi et Adnotationes',
		'Track-by-Track Liner Notes & Lyrics': 'Adnotationes et Verba Singulorum Carminum',
		'Read Printed Lyrics': 'Lege Verba Scripta',
		'Save Offline': 'Serva Sine Nexu',
		'Save Album Offline': 'Serva Album Sine Nexu',
		'Save Playlist Offline': 'Serva Ordinem Sine Nexu',
		'Saved Offline ✓': 'Sine Nexu Servatum ✓',
		'Saving Offline…': 'Servatur Sine Nexu…',
		'+ Playlist': '+ Ordo',
		'+ Add to Playlist': '+ Adde ad Ordinem',
		'+ Add': '+ Adde',
		'Hide Tracks': 'Cela Carmina',
		'Watch the Story Unfold Alongside the Song':
			'Specta Fabulam Tabulis Pictis cum Carmine Procedentem',
		'Song Story & Lore Context': 'Fabula Carminis et Argumentum',
		'Connected Books & Lore Archives': 'Libri Nexi et Thesauri Fabularum',
		'Featured in Story Playlists': 'In Ordinibus Fabularum Inclusum',
		'Featured in Curated Story Playlists': 'In Ordinibus Fabularum Inclusum',
		'From the Same Story Era': 'Ex Eadem Aetate Fabulae',
		'Full Album Tracklist': 'Index Omnium Carminum Albi',
		'Full Label Timeline →': 'Tota Series Temporum →',
		'Credits & Registry': 'Auctores et Regestum',
		'Tracklist, Lyrics & Canonical Lore': 'Index Carminum, Verba et Fabula',
		'Studio Archives & Liner Notes': 'Tabularium Officinae et Libellus',
		'⬇ Free MP3 Download': '⬇ Sume MP3 Gratis',
		'Playlists & Story Suites': 'Ordines Carminum et Series Fabularum',
		'Official Story Arcs & Custom Mixes': 'Series Fabularum et Ordines Proprii',
		'Canonical Narrative Suites': 'Series Fabularum Publicae',
		'Official Story Playlists': 'Ordines Fabularum Publici',
		'Build Your Own Custom Playlists': 'Compone Ordines Carminum Proprios',
		'Personal Queue Builder': 'Faber Ordinis Proprii',
		'Create Custom Playlist': 'Crea Ordinem Proprium',
		'+ Create New Playlist': '+ Crea Novum Ordinem',
		'Create New Custom Playlist': 'Crea Novum Ordinem Proprium',
		'Add to Custom Playlist': 'Adde ad Ordinem Proprium',
		'Create & Add Track': 'Crea et Adde Carmen',
		'Playlist Title': 'Titulus Ordinis',
		'Playlist Name': 'Nomen Ordinis',
		'Your Custom Playlists': 'Ordines Tui Proprii',
		'No custom playlists yet': 'Nulli ordines proprii adhuc',
		'Manage all playlists →': 'Rege omnes ordines →',
		'🔗 Copy Shareable Link': '🔗 Exscribe Vinculum',
		'✓ Share Link Copied!': '✓ Vinculum Exscriptum!',
		'🔗 Share Story Playlist': '🔗 Partire Ordinem Fabulae',
		'The Listening Room Radio': 'Radiophonia Conclavis Auditionis',
		Live: 'Vivum',
		'Tune In & Start Broadcast': ' Coniunge et Incipe Emissionem',
		'Pause Broadcast': 'Siste Emissionem',
		'Resume Broadcast': 'Perge Emissionem',
		'Reshuffle Broadcast Blocks': 'Permisce Partes Denuo',
		'Rock Opera & Series Lock Enabled': 'Ordo Operum Musicorum Servatus',
		'Protected Rock Opera & Multi-Album Series Blocks': 'Opera Musica et Series Alborum Continuae',
		'Jump to Start of Saga in Broadcast': 'Salta ad Initium Historiae',
		'Read Lyrics & Lore': 'Lege Verba et Fabulam',
		'Explore Full Album Page': 'Vide Paginam Albi',
		'🎧 Now-Playing Album & Story Companion': '🎧 Album Praesens et Comes Fabulae',
		'Estimated Full-Catalog Block Time': 'Tempus Totius Indicis Aestimatum',
		'Search & Filter Menu': 'Index Quaerendi et Secernendi',
		'Catalog Explorer': 'Explorator Indicis',
		'Search Songs, Albums, Lyrics, Lore & ISRCs': 'Quaere Carmina, Alba, Verba, Fabulas et ISRC',
		'Release Format': 'Forma Editionis',
		'Streaming Availability': 'Potestas Audiendi',
		'All Statuses': 'Omnes Status',
		'Browse by Artist (Dedicated Pages)': 'Lustra per Artificem',
		'Spread the Word': 'Divulga',
		'Where should this song link open?': 'Ubi hoc vinculum aperiatur?',
		'More Options...': 'Plura...',
		'My Music Collection, Offline Library & Backup':
			'Collectio Mea, Bibliotheca Sine Nexu et Tutela',
		'Backup & Restore': 'Tutela et Restitutio',
		'Download Backup File': 'Sume Scapus Tutelae',
		'Restore From Backup File…': 'Restitue ex Scapo Tutelae…',
		'Remove All Saved Music': 'Remove Omnem Musicam Sine Nexu',
		'RaggieSoft & Listening Room Preferences': 'Temperamenta RaggieSoft et Conclavis Auditionis',
		'Audio, Themes & Network Settings': 'Sonus, Colores et Temperamenta Retis',
		'← Back to The Listening Room': '← Redi ad Conclave Auditionis',
		'Offline Music Vault, Collection Backup & Playback Session':
			'Musica Sine Nexu, Tutela Collectionis et Sessio',
		'Download Collection Backup': 'Serva Tutelam Collectionis',
		'Restore Backup or Manage Add-Ons…': 'Restitue Tutelam aut Additamenta…',
		'Clear Saved "Jump Back In" Session': 'Dele Sessionem Servatam',
		'Restore Transparency Notice Banner': 'Restitue Titulum Moniti',
		'Restore Streaming Support Reminders': 'Restitue Monita Auditionis',
		'Open navigation menu': 'Aperi indicem navigationis',
		'Close navigation menu': 'Claude indicem navigationis'
	}
};

// European French (`fr`) inherits Québécois French (`fr-ca`) with standard metropolitan phrasing overrides
MUSIC_UI_PHRASES['fr'] = {
	...MUSIC_UI_PHRASES['fr-ca'],
	'Install App': 'Installer l’application',
	Playlists: 'Playlists',
	'🎶 Playlists': '🎶 Playlists',
	'Tune In & Start Broadcast': 'Écouter la radio en direct'
};

/**
 * Translates sound preset & streaming quality badge tokens inside compound pills
 * (e.g., `Quality: Auto • 320k HQ` or `Sound: Warm Vinyl`).
 *
 * @param {string} loc
 * @param {string} badge
 * @returns {string}
 */
function translateAudioBadgeToken(loc, badge) {
	/** @type {Record<string, Record<string, string>>} */
	const tokens = {
		'x-valdauran': {
			Original: 'Original',
			'Warm Vinyl': 'Vinil caud',
			'Clear Vocals': 'Voses claras',
			'Late-Night': 'Nuèch doça',
			'Auto • 320k HQ': 'Auto • 320k HQ',
			'320k HQ': '320k HQ',
			'Auto • 128k Saver': 'Auto • 128k Eco',
			'128k Saver': '128k Eco'
		},
		'fr-ca': {
			Original: 'Original',
			'Warm Vinyl': 'Vinyle chaleureux',
			'Clear Vocals': 'Voix claires',
			'Late-Night': 'Écoute nocturne',
			'Auto • 320k HQ': 'Auto • 320k HQ',
			'320k HQ': '320k HQ',
			'Auto • 128k Saver': 'Auto • 128k Éco',
			'128k Saver': '128k Éco'
		},
		fr: {
			Original: 'Original',
			'Warm Vinyl': 'Vinyle chaleureux',
			'Clear Vocals': 'Voix claires',
			'Late-Night': 'Écoute nocturne',
			'Auto • 320k HQ': 'Auto • 320k HQ',
			'320k HQ': '320k HQ',
			'Auto • 128k Saver': 'Auto • 128k Éco',
			'128k Saver': '128k Éco'
		},
		de: {
			Original: 'Original',
			'Warm Vinyl': 'Warmes Vinyl',
			'Clear Vocals': 'Klare Stimmen',
			'Late-Night': 'Spätabend',
			'Auto • 320k HQ': 'Auto • 320k HQ',
			'320k HQ': '320k HQ',
			'Auto • 128k Saver': 'Auto • 128k Spar',
			'128k Saver': '128k Spar'
		},
		cs: {
			Original: 'Originál',
			'Warm Vinyl': 'Teplý vinyl',
			'Clear Vocals': 'Čisté vokály',
			'Late-Night': 'Noční poslech',
			'Auto • 320k HQ': 'Auto • 320k HQ',
			'320k HQ': '320k HQ',
			'Auto • 128k Saver': 'Auto • 128k Úspora',
			'128k Saver': '128k Úspora'
		},
		la: {
			Original: 'Nativus',
			'Warm Vinyl': 'Orbis Calidus',
			'Clear Vocals': 'Voces Clarae',
			'Late-Night': 'Vox Nocturna',
			'Auto • 320k HQ': 'Sponte • 320k HQ',
			'320k HQ': '320k HQ',
			'Auto • 128k Saver': 'Sponte • 128k Parcus',
			'128k Saver': '128k Parcus'
		}
	};
	return (tokens[loc] && tokens[loc][badge]) || badge;
}

/**
 * Translates parameterized / counter UI strings rendered dynamically by Svelte
 * (such as `Scene 12 of 20`, `20 Synchronized Story Scenes`, `Quality: Auto • 320k HQ`,
 * `Queue (15)`, `Disc 1 • Track 4`, `15 Songs`, `40 Releases`, etc.).
 *
 * @param {string} loc
 * @param {string} text
 * @returns {string | null}
 */
function translateDynamicMusicPattern(loc, text) {
	if (loc === 'en-us') return null;

	let m;

	// British & Canadian English regional patterns
	if (loc === 'en-gb' || loc === 'en-ca') {
		if (loc === 'en-gb') {
			if ((m = /^(\d+)\s+Synchronized Story Scenes$/i.exec(text))) {
				return `${m[1]} Synchronised Story Scenes`;
			}
			if ((m = /^Story Cinema • (\d+)\s+Synchronized Scenes$/i.exec(text))) {
				return `Story Cinema • ${m[1]} Synchronised Scenes`;
			}
		}
		if ((m = /^Favorites\s*\((\d+)\)$/i.exec(text))) return `Favourites (${m[1]})`;
		if ((m = /^Favorite Songs\s*\((\d+)\)$/i.exec(text))) return `Favourite Songs (${m[1]})`;
		if ((m = /^Play Catalog\s*\((\d+)\s+Songs\)$/i.exec(text))) {
			return `Play Catalogue (${m[1]} Songs)`;
		}
		return null;
	}

	// 1. `Scene X of Y`
	if ((m = /^Scene\s+(\d+)\s+of\s+(\d+)$/.exec(text))) {
		const [, a, b] = m;
		if (loc === 'x-valdauran') return `Scèna ${a} sus ${b}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Scène ${a} sur ${b}`;
		if (loc === 'de') return `Szene ${a} von ${b}`;
		if (loc === 'cs') return `Scéna ${a} z ${b}`;
		if (loc === 'la') return `Scaena ${a} ex ${b}`;
	}

	// 2. `N Synchronized Story Scenes`
	if ((m = /^(\d+)\s+Synchronized Story Scenes$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `${n} Scènas sincronizadas del rècit`;
		if (loc === 'fr-ca' || loc === 'fr') return `${n} Scènes narratives synchronisées`;
		if (loc === 'de') return `${n} Synchronisierte Story-Szenen`;
		if (loc === 'cs') return `${n} Synchronizovaných scén příběhu`;
		if (loc === 'la') return `${n} Scaenae Fabulae Concordatae`;
	}

	// 3. `Play Story Cinema (N Scene/Scenes)`
	if ((m = /^Play Story Cinema\s*\((\d+)\s+Scenes?\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Legir lo Cinèma del Rècit (${n} scènas)`;
		if (loc === 'fr-ca' || loc === 'fr') return `Lancer le Cinéma narratif (${n} scènes)`;
		if (loc === 'de') return `Story-Kino abspielen (${n} Szenen)`;
		if (loc === 'cs') return `Spustit příběhové kino (${n} scén)`;
		if (loc === 'la') return `Incipe Fabulam Pictam (${n} scaenae)`;
	}

	// 4. `Story Cinema • N Synchronized Scenes` & `Story Cinema Showcase • N Scenes`
	if ((m = /^Story Cinema • (\d+)\s+Synchronized Scenes$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Cinèma del Rècit • ${n} scènas sincronizadas`;
		if (loc === 'fr-ca' || loc === 'fr') return `Cinéma narratif • ${n} scènes synchronisées`;
		if (loc === 'de') return `Story-Kino • ${n} synchronisierte Szenen`;
		if (loc === 'cs') return `Příběhové kino • ${n} synchronizovaných scén`;
		if (loc === 'la') return `Fabula Picta • ${n} scaenae concordatae`;
	}
	if ((m = /^Story Cinema Showcase • (\d+)\s+Scenes$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Veirina Cinèma del Rècit • ${n} scènas`;
		if (loc === 'fr-ca' || loc === 'fr') return `Vitrine Cinéma narratif • ${n} scènes`;
		if (loc === 'de') return `Story-Kino-Showcase • ${n} Szenen`;
		if (loc === 'cs') return `Ukázka příběhového kina • ${n} scén`;
		if (loc === 'la') return `Specimen Fabulae Pictae • ${n} scaenae`;
	}
	if ((m = /^(\d+)\s+Story Cinema Songs Live$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `${n} cançons en Cinèma del Rècit`;
		if (loc === 'fr-ca' || loc === 'fr') return `${n} chansons en Cinéma narratif`;
		if (loc === 'de') return `${n} Story-Kino-Lieder verfügbar`;
		if (loc === 'cs') return `${n} skladeb v příběhovém kině`;
		if (loc === 'la') return `${n} carmina Fabulae Pictae`;
	}
	if ((m = /^Read\s+(.+)\s+in Book Reader\s*↗$/.exec(text))) {
		const bk = m[1];
		if (loc === 'x-valdauran') return `Legir ${bk} dins Book Reader ↗`;
		if (loc === 'fr-ca' || loc === 'fr') return `Lire ${bk} dans Book Reader ↗`;
		if (loc === 'de') return `${bk} im Book Reader lesen ↗`;
		if (loc === 'cs') return `Číst ${bk} v Book Readeru ↗`;
		if (loc === 'la') return `Lege ${bk} in Book Reader ↗`;
	}

	// 5. `Quality: <badge>`, `Sound: <preset>`, `Sleep: <N>m`
	if ((m = /^Quality:\s*(.+)$/.exec(text))) {
		const b = translateAudioBadgeToken(loc, m[1]);
		if (loc === 'x-valdauran') return `Qualitat : ${b}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Qualité : ${b}`;
		if (loc === 'de') return `Qualität: ${b}`;
		if (loc === 'cs') return `Kvalita: ${b}`;
		if (loc === 'la') return `Gradus: ${b}`;
	}
	if ((m = /^Sound:\s*(.+)$/.exec(text))) {
		const b = translateAudioBadgeToken(loc, m[1]);
		if (loc === 'x-valdauran') return `Son : ${b}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Son : ${b}`;
		if (loc === 'de') return `Klang: ${b}`;
		if (loc === 'cs') return `Zvuk: ${b}`;
		if (loc === 'la') return `Sonus: ${b}`;
	}
	if ((m = /^Sleep:\s*(\d+)m$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Sòm : ${n}m`;
		if (loc === 'fr-ca' || loc === 'fr') return `Veille : ${n} min`;
		if (loc === 'de') return `Schlummer: ${n}m`;
		if (loc === 'cs') return `Časovač: ${n}m`;
		if (loc === 'la') return `Quies: ${n}m`;
	}

	// 6. `Queue (N)`, `Other Versions (N)`, `Album Sequence (N Tracks)`, `Disc X • Track Y`, `💿 Disc X of Y`
	if ((m = /^Queue\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Fila (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `File (${n})`;
		if (loc === 'de') return `Warteschlange (${n})`;
		if (loc === 'cs') return `Fronta (${n})`;
		if (loc === 'la') return `Ordo (${n})`;
	}
	if ((m = /^Other Versions\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Autras versions (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Autres versions (${n})`;
		if (loc === 'de') return `Andere Versionen (${n})`;
		if (loc === 'cs') return `Další verze (${n})`;
		if (loc === 'la') return `Alia exemplaria (${n})`;
	}
	if ((m = /^(\d+)\s+Versions$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `${n} versions`;
		if (loc === 'fr-ca' || loc === 'fr') return `${n} versions`;
		if (loc === 'de') return `${n} Versionen`;
		if (loc === 'cs') return `${n} verze`;
		if (loc === 'la') return `${n} exemplaria`;
	}
	if ((m = /^Album Sequence\s*\((\d+)\s+Tracks\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Sequéncia de l’album (${n} pèças)`;
		if (loc === 'fr-ca' || loc === 'fr') return `Séquence de l’album (${n} pistes)`;
		if (loc === 'de') return `Album-Reihenfolge (${n} Titel)`;
		if (loc === 'cs') return `Pořadí alba (${n} skladeb)`;
		if (loc === 'la') return `Series Albi (${n} carmina)`;
	}
	if ((m = /^Disc\s+(\d+)\s*•\s*Track\s+(\d+)$/.exec(text))) {
		const [, d, tr] = m;
		if (loc === 'x-valdauran') return `Disc ${d} • Pèça ${tr}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Disque ${d} • Piste ${tr}`;
		if (loc === 'de') return `CD ${d} • Titel ${tr}`;
		if (loc === 'cs') return `Disk ${d} • Skladba ${tr}`;
		if (loc === 'la') return `Orbis ${d} • Carmen ${tr}`;
	}
	if ((m = /^💿\s*Disc\s+(\d+)\s+of\s+(\d+)$/.exec(text))) {
		const [, d, tot] = m;
		if (loc === 'x-valdauran') return `💿 Disc ${d} sus ${tot}`;
		if (loc === 'fr-ca' || loc === 'fr') return `💿 Disque ${d} sur ${tot}`;
		if (loc === 'de') return `💿 CD ${d} von ${tot}`;
		if (loc === 'cs') return `💿 Disk ${d} z ${tot}`;
		if (loc === 'la') return `💿 Orbis ${d} ex ${tot}`;
	}

	// 7. `N Songs` / `N Tracks` / `N Releases` / `All Albums (N) →` / `Play Album (N Songs)` / `Tracks (N)`
	if ((m = /^(\d+)\s+Songs?$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `${n} ${n === '1' ? 'cançon' : 'cançons'}`;
		if (loc === 'fr-ca' || loc === 'fr') return `${n} ${n === '1' ? 'chanson' : 'chansons'}`;
		if (loc === 'de') return `${n} ${n === '1' ? 'Lied' : 'Lieder'}`;
		if (loc === 'cs') return `${n} skladeb`;
		if (loc === 'la') return `${n} ${n === '1' ? 'carmen' : 'carmina'}`;
	}
	if ((m = /^(\d+)\s+Tracks?$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `${n} ${n === '1' ? 'pèça' : 'pèças'}`;
		if (loc === 'fr-ca' || loc === 'fr') return `${n} ${n === '1' ? 'piste' : 'pistes'}`;
		if (loc === 'de') return `${n} Titel`;
		if (loc === 'cs') return `${n} skladeb`;
		if (loc === 'la') return `${n} ${n === '1' ? 'carmen' : 'carmina'}`;
	}
	if ((m = /^(\d+)\s+of\s+(\d+)\s+Releases$/.exec(text))) {
		const [, a, b] = m;
		if (loc === 'x-valdauran') return `${a} sus ${b} sortidas`;
		if (loc === 'fr-ca' || loc === 'fr') return `${a} sur ${b} parutions`;
		if (loc === 'de') return `${a} von ${b} Veröffentlichungen`;
		if (loc === 'cs') return `${a} z ${b} vydání`;
		if (loc === 'la') return `${a} ex ${b} editionibus`;
	}
	if ((m = /^All Albums\s*\((\d+)\)\s*→$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Totes los albums (${n}) →`;
		if (loc === 'fr-ca' || loc === 'fr') return `Tous les albums (${n}) →`;
		if (loc === 'de') return `Alle Alben (${n}) →`;
		if (loc === 'cs') return `Všechna alba (${n}) →`;
		if (loc === 'la') return `Omnia alba (${n}) →`;
	}
	if ((m = /^Tracklist & Lyrics\s*\((\d+)\)\s*→$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Pèças e paraulas (${n}) →`;
		if (loc === 'fr-ca' || loc === 'fr') return `Pistes et paroles (${n}) →`;
		if (loc === 'de') return `Titelliste & Texte (${n}) →`;
		if (loc === 'cs') return `Seznam skladeb a texty (${n}) →`;
		if (loc === 'la') return `Index et verba (${n}) →`;
	}
	if ((m = /^Play Album\s*\((\d+)\s+Songs\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Legir l’album (${n} cançons)`;
		if (loc === 'fr-ca' || loc === 'fr') return `Écouter l’album (${n} chansons)`;
		if (loc === 'de') return `Album abspielen (${n} Lieder)`;
		if (loc === 'cs') return `Přehrát album (${n} skladeb)`;
		if (loc === 'la') return `Cane album (${n} carmina)`;
	}
	if ((m = /^Play Catalog\s*\((\d+)\s+Songs\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Legir lo catalòg (${n} cançons)`;
		if (loc === 'fr-ca' || loc === 'fr') return `Écouter le catalogue (${n} chansons)`;
		if (loc === 'de') return `Katalog abspielen (${n} Lieder)`;
		if (loc === 'cs') return `Přehrát katalog (${n} skladeb)`;
		if (loc === 'la') return `Cane indicem (${n} carmina)`;
	}
	if ((m = /^Tracks\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Pèças (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Pistes (${n})`;
		if (loc === 'de') return `Titel (${n})`;
		if (loc === 'cs') return `Skladby (${n})`;
		if (loc === 'la') return `Carmina (${n})`;
	}
	if ((m = /^Saved Offline\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Gardat fòra linha (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Hors ligne (${n})`;
		if (loc === 'de') return `Offline gespeichert (${n})`;
		if (loc === 'cs') return `Uloženo offline (${n})`;
		if (loc === 'la') return `Sine nexu (${n})`;
	}
	if ((m = /^Favorites\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Favorits (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Favoris (${n})`;
		if (loc === 'de') return `Favoriten (${n})`;
		if (loc === 'cs') return `Oblíbené (${n})`;
		if (loc === 'la') return `Dilecta (${n})`;
	}
	if ((m = /^Manage Saved Offline Music\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Gerir la musica fòra linha (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Gérer la musique hors ligne (${n})`;
		if (loc === 'de') return `Offline-Musik verwalten (${n})`;
		if (loc === 'cs') return `Spravovat offline hudbu (${n})`;
		if (loc === 'la') return `Rege musicam sine nexu (${n})`;
	}
	if ((m = /^←\s*Previous Song\s*\(Track\s+(\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `← Cançon precedenta (Pèça ${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `← Chanson précédente (Piste ${n})`;
		if (loc === 'de') return `← Vorheriges Lied (Titel ${n})`;
		if (loc === 'cs') return `← Předchozí skladba (č. ${n})`;
		if (loc === 'la') return `← Carmen prius (${n})`;
	}
	if ((m = /^Next Song\s*\(Track\s+(\d+)\)\s*→$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Cançon seguenta (Pèça ${n}) →`;
		if (loc === 'fr-ca' || loc === 'fr') return `Chanson suivante (Piste ${n}) →`;
		if (loc === 'de') return `Nächstes Lied (Titel ${n}) →`;
		if (loc === 'cs') return `Další skladba (č. ${n}) →`;
		if (loc === 'la') return `Carmen proximum (${n}) →`;
	}
	if ((m = /^Play from\s+([0-9:]+)\s+in Story Cinema\s*→$/.exec(text))) {
		const ts = m[1];
		if (loc === 'x-valdauran') return `Legir a partir de ${ts} dins lo Cinèma →`;
		if (loc === 'fr-ca' || loc === 'fr') return `Lancer dès ${ts} dans le Cinéma →`;
		if (loc === 'de') return `Ab ${ts} im Story-Kino abspielen →`;
		if (loc === 'cs') return `Přehrát od ${ts} v příběhovém kině →`;
		if (loc === 'la') return `Cane ab ${ts} in Scaena →`;
	}
	if ((m = /^Scene\s+(\d+)\s*•\s*([0-9:]+)$/.exec(text))) {
		const [, sNum, ts] = m;
		if (loc === 'x-valdauran') return `Scèna ${sNum} • ${ts}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Scène ${sNum} • ${ts}`;
		if (loc === 'de') return `Szene ${sNum} • ${ts}`;
		if (loc === 'cs') return `Scéna ${sNum} • ${ts}`;
		if (loc === 'la') return `Scaena ${sNum} • ${ts}`;
	}
	if ((m = /^Active Broadcast Queue\s*\((\d+)\s+of\s+(\d+)\s+Tracks\)$/.exec(text))) {
		const [, a, b] = m;
		if (loc === 'x-valdauran') return `Fila d’emission activa (${a} sus ${b} pèças)`;
		if (loc === 'fr-ca' || loc === 'fr') return `File de diffusion active (${a} sur ${b} pistes)`;
		if (loc === 'de') return `Aktive Sendewarteschlange (${a} von ${b} Titeln)`;
		if (loc === 'cs') return `Aktivní fronta vysílání (${a} z ${b} skladeb)`;
		if (loc === 'la') return `Ordo Emissionis (${a} ex ${b} carminibus)`;
	}
	if ((m = /^(\d+)\s+Unique Songs$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `${n} cançons unicas`;
		if (loc === 'fr-ca' || loc === 'fr') return `${n} chansons uniques`;
		if (loc === 'de') return `${n} einzigartige Lieder`;
		if (loc === 'cs') return `${n} jedinečných skladeb`;
		if (loc === 'la') return `${n} carmina singula`;
	}

	return null;
}

/**
 * Resolves an exact UI dictionary match, a loaded catalog pack string, a dynamic
 * pattern translation, or regional British/Canadian English orthography.
 *
 * @param {string} loc
 * @param {string} baseEng
 * @param {Record<string, string> | null} [packStrings]
 * @returns {string | null}
 */
function translateMusicUiString(loc, baseEng, packStrings = null) {
	if (!baseEng || loc === 'en-us') return null;
	const map = MUSIC_UI_PHRASES[loc];
	if (map && map[baseEng]) return map[baseEng];
	const extraMap = MUSIC_UI_EXTRA_PHRASES[loc];
	if (extraMap && extraMap[baseEng]) return extraMap[baseEng];
	if (packStrings && packStrings[baseEng]) return packStrings[baseEng];
	const dyn =
		translateDynamicMusicPattern(loc, baseEng) || translateExtraDynamicMusicPattern(loc, baseEng);
	if (dyn) return dyn;
	if (loc === 'en-gb' || loc === 'en-ca') {
		const reg = applyRegionalEnglishClient(loc, baseEng);
		if (reg !== baseEng) return reg;
	}
	return null;
}

class MusicUiI18nStore {
	locale = $state('en-us');
	/** @type {{ locale: string, strings?: Record<string, string>, loreHtml?: Record<string, string>, tracks?: Record<string, any> } | null} */
	pack = $state(null);
	packLocale = $state('en-us');
	/** @type {Map<string, any>} */
	_packCache = new Map();
	/** @type {boolean} */
	_bound = false;
	/** @type {boolean} */
	_applying = false;
	/** @type {ReturnType<typeof setTimeout> | null} */
	_timer = null;

	/**
	 * Asynchronously loads `/i18n/<locale>.json` (catalog descriptions, liner notes,
	 * Story Cinema scenes, playlist narratives, pre-compiled `loreHtml`, and Phase-2
	 * translated song titles & lyrics) with in-memory caching and zero playback glitch!
	 *
	 * @param {string} rawLocale
	 */
	async loadPack(rawLocale) {
		const loc = normalizeMusicLocale(rawLocale);
		if (loc === 'en-us') {
			this.pack = null;
			this.packLocale = 'en-us';
			return;
		}
		if (this._packCache.has(loc)) {
			this.pack = this._packCache.get(loc);
			this.packLocale = loc;
			this.scheduleApply();
			return;
		}
		if (typeof fetch === 'undefined') return;
		try {
			const res = await fetch(`/i18n/${loc}.json`);
			if (!res.ok) return;
			const data = await res.json();
			this._packCache.set(loc, data);
			if (this.locale === loc) {
				this.pack = data;
				this.packLocale = loc;
				this.scheduleApply();
			}
		} catch {
			// Offline or pack unavailable; fallback dictionaries & regional rules still run
		}
	}

	/**
	 * Returns the active catalog string map when the loaded pack matches `this.locale`.
	 * @returns {Record<string, string> | null}
	 */
	get activePackStrings() {
		return this.pack && this.packLocale === this.locale ? this.pack.strings || null : null;
	}

	/**
	 * Translates a UI chrome phrase reactively in Svelte templates (`musicI18n.t('...')`).
	 * @param {string} englishPhrase
	 * @returns {string}
	 */
	t(englishPhrase) {
		const loc = this.locale;
		if (!englishPhrase || loc === 'en-us') return englishPhrase;
		return translateMusicUiString(loc, englishPhrase, this.activePackStrings) || englishPhrase;
	}

	/**
	 * Translates any catalog prose string (album descriptions, liner notes, genres,
	 * Story Cinema scene captions, playlist chapters, studio archives, etc.).
	 *
	 * @param {string | null | undefined} englishText
	 * @returns {string}
	 */
	c(englishText) {
		if (!englishText) return '';
		const raw = String(englishText);
		const loc = this.locale;
		if (loc === 'en-us') return raw;
		const trimmed = raw.trim();
		if (!trimmed) return raw;
		const packStrings = this.activePackStrings;
		if (packStrings && packStrings[trimmed]) {
			return packStrings[trimmed];
		}
		const uiHit = translateMusicUiString(loc, trimmed, packStrings);
		if (uiHit) return uiHit;
		return raw;
	}

	/**
	 * Formats an ISO-8601 release date (`YYYY-MM-DD`, `YYYY-MM`, `YYYY`) or active-years
	 * range (`1985–Present`) into the active language without UTC timezone day shifts.
	 *
	 * @param {string | number | null | undefined} rawDate
	 * @param {string | number | null | undefined} [fallbackYear]
	 * @returns {string}
	 */
	formatDate(rawDate, fallbackYear = '') {
		return formatLocalizedReleaseDate(this.locale, rawDate, fallbackYear);
	}

	// =========================================================================
	// PHASE 1 + PHASE 2 SONG TITLE, SUNG-LANGUAGE & LYRIC HELPERS
	// =========================================================================

	/**
	 * Resolves per-locale Phase-2 track translation metadata from inline `track.i18n[loc]`
	 * or `/i18n/<loc>.json` -> `tracks[track.id]`.
	 *
	 * @param {any} track
	 * @returns {any | null}
	 */
	trackEntry(track) {
		if (!track) return null;
		const loc = this.locale;
		if (loc === 'en-us') return null;
		const inlineEntry = track.i18n && typeof track.i18n === 'object' ? track.i18n[loc] : null;
		const packEntry =
			this.pack && this.packLocale === loc && this.pack.tracks && track.id
				? this.pack.tracks[track.id]
				: null;
		if (inlineEntry && packEntry) return { ...packEntry, ...inlineEntry };
		return inlineEntry || packEntry || null;
	}

	/**
	 * Returns the localized song title when a Phase-2 official translation exists for
	 * `this.locale`, falling back cleanly to the canonical `track.title`.
	 *
	 * @param {any} track
	 * @returns {string}
	 */
	trackTitle(track) {
		if (!track) return '';
		const entry = this.trackEntry(track);
		if (entry?.title && typeof entry.title === 'string' && entry.title.trim()) {
			return entry.title.trim();
		}
		return track.title || '';
	}

	/**
	 * Returns the canonical original `track.title` ONLY when `trackTitle(track)`
	 * differs from `track.title`, allowing UI headers to display a subtle original
	 * sung-title badge next to the localized title.
	 *
	 * @param {any} track
	 * @returns {string}
	 */
	trackOriginalTitle(track) {
		if (!track?.title) return '';
		const localized = this.trackTitle(track);
		return localized && localized !== track.title ? track.title : '';
	}

	/**
	 * Localizes a song version descriptor (`"Live at Red Rocks"`, `"1986 4-Track Demo"`,
	 * `"Radio Edit"`, etc.).
	 *
	 * @param {string | null | undefined} versionStr
	 * @param {any} [track]
	 * @returns {string}
	 */
	trackVersion(versionStr, track = null) {
		const raw = String(versionStr || track?.version || '').trim();
		if (!raw) return '';
		if (this.locale === 'en-us') return raw;
		const entry = track ? this.trackEntry(track) : null;
		if (entry?.version && typeof entry.version === 'string' && entry.version.trim()) {
			return entry.version.trim();
		}
		return this.c(raw);
	}

	/**
	 * Returns a helpful localized vocal-language badge when a song is sung in Japanese
	 * (`track.sungLanguage === 'ja'`) OR when translated lyrics are displayed while
	 * the Suno studio audio remains sung in `en-US`.
	 *
	 * @param {any} track
	 * @returns {string}
	 */
	trackSungLanguageNotice(track) {
		if (!track) return '';
		const loc = this.locale;
		const sung = String(track.sungLanguage || 'en-US').toLowerCase();
		if (sung === 'ja' || sung.startsWith('ja-')) {
			if (loc === 'x-valdauran') return 'Voses cantadas en japonés';
			if (loc === 'fr-ca' || loc === 'fr') return 'Chant interprété en japonais';
			if (loc === 'de') return 'Gesang auf Japanisch';
			if (loc === 'cs') return 'Zpíváno v japonštině';
			if (loc === 'la') return 'Vox Iaponice cantata';
			return 'Vocals sung in Japanese';
		}
		const entry = this.trackEntry(track);
		const hasTranslatedLyrics = Boolean(
			entry &&
			(entry.lyrics ||
				entry.lyricsHtml ||
				entry.vttUrl ||
				(Array.isArray(entry.cueLines) && entry.cueLines.length > 0))
		);
		if (hasTranslatedLyrics && !loc.startsWith('en')) {
			if (loc === 'x-valdauran') return 'Àudio original cantat en anglés • Parolas traduchas';
			if (loc === 'fr-ca' || loc === 'fr')
				return 'Audio original chanté en anglais • Paroles traduites';
			if (loc === 'de') return 'Originalgesang auf Englisch • Übersetzter Liedtext';
			if (loc === 'cs') return 'Původní zpěv v angličtině • Přeložený text';
			if (loc === 'la') return 'Vox Anglice cantata • Verba conversa';
		}
		return '';
	}

	/**
	 * Returns localized pre-compiled HTML for a song's in-universe story lore note.
	 *
	 * @param {any} track
	 * @returns {string}
	 */
	trackLoreHtml(track) {
		if (!track?.loreNote) return '';
		const loc = this.locale;
		if (loc === 'en-us') {
			return track.loreNoteHtml || formatStardustMarkdown(track.loreNote);
		}
		if (this.pack && this.packLocale === loc && this.pack.loreHtml && track.id) {
			const precompiled = this.pack.loreHtml[track.id];
			if (precompiled) return precompiled;
		}
		const translatedMd = this.c(track.loreNote);
		if (translatedMd && translatedMd !== track.loreNote) {
			return formatStardustMarkdown(translatedMd);
		}
		return track.loreNoteHtml || formatStardustMarkdown(track.loreNote);
	}

	/**
	 * Returns localized plain-text / Markdown lore note for queue previews.
	 *
	 * @param {any} track
	 * @returns {string}
	 */
	trackLoreText(track) {
		if (!track?.loreNote) return '';
		return this.c(track.loreNote);
	}

	/**
	 * Returns localized printed lyrics HTML when Phase-2 translated lyrics exist,
	 * falling back cleanly to the canonical `track.lyricsHtml`.
	 *
	 * @param {any} track
	 * @returns {string}
	 */
	trackLyricsHtml(track) {
		if (!track) return '';
		const entry = this.trackEntry(track);
		if (entry?.lyricsHtml) return entry.lyricsHtml;
		if (entry?.lyrics) return formatStardustMarkdown(entry.lyrics);
		return track.lyricsHtml || formatStardustMarkdown(track.lyrics || '');
	}

	/**
	 * Returns localized raw lyrics text when Phase-2 translated lyrics exist.
	 *
	 * @param {any} track
	 * @returns {string}
	 */
	trackLyricsText(track) {
		if (!track) return '';
		const entry = this.trackEntry(track);
		return entry?.lyrics || track.lyrics || '';
	}

	/**
	 * Returns an optional per-locale `.vtt` URL if a standalone localized WebVTT file
	 * was supplied on `trackEntry(track).vttUrl`, falling back to `track.vttUrl`.
	 *
	 * @param {any} track
	 * @returns {string}
	 */
	trackVttUrl(track) {
		if (!track) return '';
		const entry = this.trackEntry(track);
		if (entry?.vttUrl && typeof entry.vttUrl === 'string') return entry.vttUrl;
		return track.vttUrl || '';
	}

	/**
	 * Overlays Phase-2 translated karaoke `cueLines` onto the `HUMAN_VERIFIED` `en-US`
	 * vocal timestamps in `baseCues`, preserving `. .. ...` instrumental pause windows
	 * and live mid-song language switching with zero audio interruption!
	 *
	 * @param {any} track
	 * @param {Array<{ start: number, end: number, text: string }>} baseCues
	 * @returns {Array<{ start: number, end: number, text: string }>}
	 */
	localizeCues(track, baseCues) {
		if (!Array.isArray(baseCues) || baseCues.length === 0) return baseCues || [];
		if (this.locale === 'en-us') return baseCues;
		const entry = this.trackEntry(track);
		const cueLines = entry?.cueLines;
		if (!Array.isArray(cueLines) || cueLines.length === 0) return baseCues;
		return baseCues.map((cue, idx) => {
			const translatedLine = cueLines[idx];
			if (typeof translatedLine === 'string' && translatedLine.trim()) {
				return {
					start: cue.start,
					end: cue.end,
					text: translatedLine.trim()
				};
			}
			return cue;
		});
	}

	// =========================================================================
	// ALBUM, ARTIST, STORY CINEMA & PLAYLIST CATALOG HELPERS
	// =========================================================================

	/** @param {any} album */
	albumDescription(album) {
		return this.c(album?.description || '');
	}

	/** @param {any} album */
	albumSubtitle(album) {
		return this.c(album?.subtitle || '');
	}

	/** @param {string | null | undefined} genre */
	albumGenre(genre) {
		return this.c(genre || '');
	}

	/** @param {any} album @returns {string[]} */
	albumLinerNotes(album) {
		if (!Array.isArray(album?.linerNotes)) return [];
		return album.linerNotes.map((/** @type {string} */ p) => this.c(p));
	}

	/** @param {any} album @returns {any[]} */
	albumStudioArchives(album) {
		if (!Array.isArray(album?.studioArchives)) return [];
		return album.studioArchives.map((/** @type {any} */ item) => ({
			...item,
			title: this.c(item.title),
			content: this.c(item.content),
			link: item.link ? { ...item.link, label: this.c(item.link.label) } : undefined
		}));
	}

	/** @param {any} album */
	albumLiveTranscript(album) {
		const lt = album?.liveTranscript;
		if (!lt) return null;
		return {
			...lt,
			title: lt.title ? this.c(lt.title) : '',
			venue: lt.venue ? this.c(lt.venue) : '',
			paragraphs: Array.isArray(lt.paragraphs)
				? lt.paragraphs.map((/** @type {string} */ p) => this.c(p))
				: [],
			quote: lt.quote ? this.c(lt.quote) : '',
			attribution: lt.attribution ? this.c(lt.attribution) : ''
		};
	}

	/** @param {any} album @returns {Array<{ label: string, url: string, description?: string }>} */
	albumLoreLinks(album) {
		if (!Array.isArray(album?.loreLinks)) return [];
		return album.loreLinks.map((/** @type {any} */ lnk) => ({
			...lnk,
			label: this.c(lnk.label),
			description: lnk.description ? this.c(lnk.description) : undefined
		}));
	}

	/** @param {any} album */
	albumDspNotice(album) {
		return this.c(album?.dspNotice || '');
	}

	/** @param {string | null | undefined} name */
	discName(name) {
		return this.c(name || '');
	}

	/** @param {any} artist */
	artistDescription(artist) {
		return this.c(artist?.description || '');
	}

	/** @param {any} artist @returns {string[]} */
	artistGenres(artist) {
		if (!Array.isArray(artist?.genres)) return [];
		return artist.genres.map((/** @type {string} */ g) => this.c(g));
	}

	/** @param {any} artist */
	artistYearsActive(artist) {
		return this.formatDate(artist?.yearsActive || '');
	}

	/** @param {any} scene */
	sceneKicker(scene) {
		return this.c(scene?.kicker || '');
	}

	/** @param {any} scene */
	sceneCaption(scene) {
		return this.c(scene?.caption || '');
	}

	/** @param {any} scene */
	sceneAlt(scene) {
		const rawAlt = String(scene?.alt || '').trim();
		if (!rawAlt || this.locale === 'en-us') return rawAlt;
		const mapped = this.c(rawAlt);
		if (mapped && mapped !== rawAlt) return mapped;
		return this.sceneCaption(scene) || this.sceneKicker(scene) || rawAlt;
	}

	/**
	 * Returns a localized shallow projection of a curated Story Playlist (preserving
	 * canonical URLs and slugs while localizing title, subtitle, era, description,
	 * curator, novel links, chapter narratives, and crossover cards).
	 *
	 * @param {any} pl
	 */
	playlist(pl) {
		if (!pl) return pl;
		return {
			...pl,
			title: this.c(pl.title),
			subtitle: pl.subtitle ? this.c(pl.subtitle) : pl.subtitle,
			era: pl.era ? this.c(pl.era) : pl.era,
			curator: pl.curator ? this.c(pl.curator) : pl.curator,
			description: pl.description ? this.c(pl.description) : pl.description,
			actLabel: pl.actLabel ? this.c(pl.actLabel) : pl.actLabel,
			chapterTitle: pl.chapterTitle ? this.c(pl.chapterTitle) : pl.chapterTitle,
			novelLink: pl.novelLink
				? {
						...pl.novelLink,
						label: this.c(pl.novelLink.label),
						description: pl.novelLink.description
							? this.c(pl.novelLink.description)
							: pl.novelLink.description
					}
				: pl.novelLink,
			bandLoreLink: pl.bandLoreLink
				? {
						...pl.bandLoreLink,
						label: this.c(pl.bandLoreLink.label),
						description: pl.bandLoreLink.description
							? this.c(pl.bandLoreLink.description)
							: pl.bandLoreLink.description
					}
				: pl.bandLoreLink,
			chapters: Array.isArray(pl.chapters)
				? pl.chapters.map((/** @type {any} */ ch) => ({
						...ch,
						actLabel: ch.actLabel ? this.c(ch.actLabel) : ch.actLabel,
						chapterTitle: ch.chapterTitle ? this.c(ch.chapterTitle) : ch.chapterTitle,
						timeline: ch.timeline ? this.c(ch.timeline) : ch.timeline,
						pov: ch.pov ? this.c(ch.pov) : ch.pov,
						narrativeSummary: ch.narrativeSummary
							? this.c(ch.narrativeSummary)
							: ch.narrativeSummary,
						sceneLink: ch.sceneLink
							? { ...ch.sceneLink, label: this.c(ch.sceneLink.label) }
							: ch.sceneLink
					}))
				: pl.chapters,
			crossovers: Array.isArray(pl.crossovers)
				? pl.crossovers.map((/** @type {any} */ cx) => ({
						...cx,
						series: cx.series ? this.c(cx.series) : cx.series,
						moment: cx.moment ? this.c(cx.moment) : cx.moment,
						summary: cx.summary ? this.c(cx.summary) : cx.summary,
						linkLabel: cx.linkLabel ? this.c(cx.linkLabel) : cx.linkLabel
					}))
				: pl.crossovers
		};
	}

	/**
	 * Switches The Listening Room live to any of the 9 supported languages (`en-us`,
	 * `x-valdauran`, `fr-ca`, `en-gb`, `en-ca`, `de`, `fr`, `cs`, `la`), persisting
	 * `rs_valdaura_locale` across `.raggiesoft.com`, `localStorage`, and `RaggieSoftI18n`
	 * with zero page reload and zero audio playback interruption!
	 *
	 * @param {string} rawCode
	 * @param {{ notifyNativeHost?: boolean }} [options]
	 */
	setLocale(rawCode, options = {}) {
		const next = normalizeMusicLocale(rawCode);
		this.locale = next;

		if (typeof window !== 'undefined') {
			try {
				localStorage.setItem('rs_valdaura_locale', next);
			} catch {
				// Ignore storage restrictions
			}
			try {
				const host = String(window.location.hostname || '').toLowerCase();
				const domainAttr =
					host === 'raggiesoft.com' || host.endsWith('.raggiesoft.com')
						? '; Domain=.raggiesoft.com'
						: '';
				const secureAttr = window.location.protocol === 'https:' ? '; Secure' : '';
				document.cookie = `rs_valdaura_locale=${encodeURIComponent(next)}${domainAttr}; Path=/; Max-Age=31536000; SameSite=Lax${secureAttr}`;
			} catch {
				// Ignore cookie restrictions
			}

			const w = /** @type {any} */ (window);
			if (w.RaggieSoftI18n && typeof w.RaggieSoftI18n.setLocale === 'function') {
				try {
					w.RaggieSoftI18n.setLocale(next, { reloadIfSupported: false });
				} catch {
					applyDocumentHtmlLang(next);
				}
			} else {
				applyDocumentHtmlLang(next);
				try {
					window.dispatchEvent(new CustomEvent('rs:locale-change', { detail: { locale: next } }));
				} catch {
					// Ignore
				}
			}

			if (
				options.notifyNativeHost !== false &&
				w.chrome?.webview &&
				typeof w.chrome.webview.postMessage === 'function'
			) {
				try {
					w.chrome.webview.postMessage({
						type: 'rs-locale:changed',
						locale: next
					});
				} catch {
					// Safe no-op outside WebView2
				}
			}
		}

		void this.loadPack(next);
		this.applyDom();
	}

	/**
	 * Applies reversible 9-language translation across The Listening Room's DOM chrome
	 * while strictly excluding song lyrics and authored liner-note prose.
	 */
	applyDom() {
		if (this._applying || typeof document === 'undefined' || !document.body) return;
		this._applying = true;
		try {
			const loc = this.locale;
			const w = /** @type {any} */ (window);
			if (w.RaggieSoftI18n && typeof w.RaggieSoftI18n.applyHtmlLang === 'function') {
				w.RaggieSoftI18n.applyHtmlLang(loc);
			} else {
				applyDocumentHtmlLang(loc);
			}

			const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
			let node;
			while ((node = walker.nextNode())) {
				const tNode = /** @type {any} */ (node);
				const parent = tNode.parentElement;
				if (!parent || parent.closest(EXCLUDED_SELECTOR)) continue;
				const raw = tNode.nodeValue || '';
				const trimmed = raw.trim();
				if (!trimmed) continue;

				if (tNode.__rsOrigText && tNode.__rsLastApplied && trimmed !== tNode.__rsLastApplied) {
					tNode.__rsOrigText = trimmed;
				}
				const baseEng = tNode.__rsOrigText || trimmed;

				if (loc === 'en-us') {
					if (tNode.__rsOrigText) {
						if (trimmed !== tNode.__rsOrigText) {
							const lead0 = (raw.match(/^\s*/) || [''])[0];
							const trail0 = (raw.match(/\s*$/) || [''])[0];
							tNode.nodeValue = lead0 + tNode.__rsOrigText + trail0;
						}
						delete tNode.__rsOrigText;
						delete tNode.__rsLastApplied;
					}
					continue;
				}

				const translated = translateMusicUiString(loc, baseEng, this.activePackStrings);
				if (translated) {
					if (!tNode.__rsOrigText) tNode.__rsOrigText = baseEng;
					const lead = (raw.match(/^\s*/) || [''])[0];
					const trail = (raw.match(/\s*$/) || [''])[0];
					const nextVal = lead + translated + trail;
					if (tNode.nodeValue !== nextVal) tNode.nodeValue = nextVal;
					tNode.__rsLastApplied = translated;
				}
			}

			const attrNodes = document.body.querySelectorAll('[placeholder], [title], [aria-label]');
			for (const el of attrNodes) {
				if (el.closest(EXCLUDED_SELECTOR)) continue;
				for (const attr of ['placeholder', 'title', 'aria-label']) {
					const val = el.getAttribute(attr);
					if (!val) continue;
					const origKey = `data-rs-orig-${attr}`;
					const lastKey = `data-rs-last-${attr}`;
					const prevLast = el.getAttribute(lastKey);
					if (el.hasAttribute(origKey) && prevLast && val.trim() !== prevLast) {
						el.setAttribute(origKey, val.trim());
					}
					const origVal = el.getAttribute(origKey) || val.trim();

					if (loc === 'en-us') {
						if (el.hasAttribute(origKey)) {
							if (val !== origVal) {
								el.setAttribute(attr, origVal);
							}
							el.removeAttribute(origKey);
							el.removeAttribute(lastKey);
						}
					} else {
						const tr = translateMusicUiString(loc, origVal, this.activePackStrings);
						if (tr) {
							if (!el.hasAttribute(origKey)) el.setAttribute(origKey, origVal);
							if (val !== tr) el.setAttribute(attr, tr);
							el.setAttribute(lastKey, tr);
						}
					}
				}
			}
		} finally {
			this._applying = false;
		}
	}

	scheduleApply() {
		if (this._timer) clearTimeout(this._timer);
		this._timer = setTimeout(() => {
			this.applyDom();
		}, 40);
	}

	init() {
		if (typeof window === 'undefined') return;
		this.locale = detectMusicLocale();
		void this.loadPack(this.locale);
		this.scheduleApply();
		if (this._bound) return;
		this._bound = true;

		window.addEventListener('rs:locale-change', (ev) => {
			const detail = /** @type {CustomEvent} */ (ev).detail;
			const next = detail?.locale ? normalizeMusicLocale(detail.locale) : detectMusicLocale();
			if (this.locale !== next) {
				this.locale = next;
			}
			void this.loadPack(next);
			this.applyDom();
		});

		if (typeof MutationObserver !== 'undefined' && document.body) {
			const obs = new MutationObserver(() => {
				if (this._applying) return;
				this.scheduleApply();
			});
			obs.observe(document.body, { childList: true, subtree: true, characterData: true });
		}
	}
}

export const musicI18n = new MusicUiI18nStore();
