/**
 * @license MIT
 * ============================================================================
 * FILE: src/lib/i18n.svelte.js
 * APP:  The Listening Room (https://music.raggiesoft.com)
 * ============================================================================
 * PLAIN-ENGLISH OVERVIEW (100-LEVEL SVELTE 5 & MULTILINGUAL WEB GUIDE):
 *   What does this module do?
 *     Implements 9-language UI Chrome Localization (`en-us`, `x-valdauran`,
 *     `fr-ca`, `en-gb`, `en-ca`, `de`, `fr`, `cs`, `la`) for The Listening Room
 *     from clean, slug-free URLs synced automatically with the shared
 *     `.raggiesoft.com` network language cookie (`rs_valdaura_locale`) and the
 *     `rs:locale-change` browser event!
 *
 *   Why UI Chrome Only (Leaving Song Titles, Band Names & Lyrics Untouched)?
 *     Just as a record player's buttons ("Play", "Queue", "Lyrics", "Radio")
 *     speak the listener's preferred language while the songs themselves stay
 *     in the language they were sung in, this module strictly skips song lyrics
 *     (`[id^="lyric-cue-"]`), authored liner-note prose (`.er-lore-prose`),
 *     and self-localized Web Components (`rs-settings-panel`, `rs-ui-shell`,
 *     `.rs-network-bar`).
 *
 *   How Svelte 5 `$state` + Reversible DOM Memory Work Together:
 *     1. `musicI18n.locale` is a Svelte 5 `$state` rune so any component calling
 *        `musicI18n.t('...')` re-renders reactively with zero page reload.
 *     2. `musicI18n.applyDom()` walks visible UI chrome text nodes and `placeholder` /
 *        `title` / `aria-label` attributes, remembering each node's original
 *        `en-US` text (`__rsOrigText`) so switching between any of the 9
 *        languages (and back to `en-us`) is 100% instant and reversible!
 * ============================================================================
 */

const SUPPORTED_LOCALES = [
	'en-us',
	'x-valdauran',
	'fr-ca',
	'en-gb',
	'en-ca',
	'de',
	'fr',
	'cs',
	'la'
];

const EXCLUDED_SELECTOR =
	'.er-lore-prose, .prose, [id^="lyric-cue-"], [data-no-ui-i18n], pre, code, script, style, textarea, svg, rs-settings-panel, rs-ui-shell, .rs-network-bar';

/**
 * @param {string | null | undefined} raw
 * @returns {string}
 */
export function normalizeMusicLocale(raw) {
	const c = String(raw || '')
		.trim()
		.toLowerCase();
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
 * @returns {string}
 */
export function detectMusicLocale() {
	if (typeof window === 'undefined') return 'en-us';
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
		const qp = new URLSearchParams(window.location.search || '');
		const qLang = qp.get('lang') || qp.get('locale');
		if (qLang) return normalizeMusicLocale(qLang);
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

/** @type {Record<string, Record<string, string>>} */
const MUSIC_UI_PHRASES = {
	'en-gb': {
		'💾 Backup & Favorites': '💾 Backup & Favourites',
		'Favorites': 'Favourites',
		'Favorite': 'Favourite'
	},
	'en-ca': {
		'💾 Backup & Favorites': '💾 Backup & Favourites',
		'Favorites': 'Favourites',
		'Favorite': 'Favourite'
	},
	'x-valdauran': {
		'by Engine Room Records': 'per Engine Room Records',
		'Install App': 'Installar l’aplicacion',
		'Discography': 'Discografia',
		'Albums': 'Albums',
		'Playlists': 'Listas',
		'Radio': 'Ràdio',
		'Settings': 'Preferèncias',
		'Share': 'Partatjar',
		'Search': 'Cercar',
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
		'Behind the Scenes →': 'Rèire-scèna →',
		'A Division of RaggieSoft Media': 'Una division de RaggieSoft Media',
		'Code:': 'Còde :',
		'Creative Content & Music:': 'Contengut creatiu e musica :',
		'Fictitious Disclaimer:': 'Mencion d’òbra de ficcion :',
		'Behind the Scenes (AI & Process)': 'Rèire-scèna (IA e creacion)',
		'Terms & Licensing': 'Condicions e licéncias',
		'Privacy Policy': 'Politica de vida privada',
		'Network Privacy ↗': 'Vida privada de la ret ↗',
		'Network Terms ↗': 'Condicions de la ret ↗',
		'AI & Creative Process ↗': 'IA e creacion ↗',
		'Commercial Licensing ↗': 'Licéncia comerciala ↗',
		'Play': 'Legir',
		'Pause': 'Pausa',
		'Previous': 'Precedenta',
		'Next': 'Seguenta',
		'Lyrics & Lore': 'Paraulas e rècit',
		'Lyrics': 'Paraulas',
		'Versions': 'Versions',
		'Queue': 'Fila d’escota',
		'Credits': 'Crèdits',
		'Stage': 'Scèna',
		'Quality': 'Qualitat',
		'Speed': 'Velocitat',
		'Sleep': 'Sòm',
		'Off': 'Non',
		'Repeat: Off': 'Repetir : Non',
		'Repeat: Queue': 'Repetir : Fila',
		'Repeat: 1 Song': 'Repetir : 1 cançon',
		'Shuffle': 'Aleatòri',
		'Canonical Lore Note': 'Nòta canonica del rècit',
		'Continuous Rock Opera Flow': 'Flux continú d’opèra ròck',
		'Release Information & Sound Architecture': 'Informacions de sortida e son',
		'In-Universe Release': 'Sortida dins lo rècit',
		'Earth Release Year': 'Annada de sortida reala',
		'ISRC Code': 'Còde ISRC',
		'Master Quality Tier': 'Qualitat del master',
		'View Dedicated Album Page & Lore': 'Veire la pagina completa de l’album',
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
		'Close': 'Tampar',
		'Open navigation menu': 'Dobrir lo menú de navigacion',
		'Close navigation menu': 'Tampar lo menú de navigacion'
	},
	'fr-ca': {
		'by Engine Room Records': 'par Engine Room Records',
		'Install App': 'Installer l’appli',
		'Discography': 'Discographie',
		'Albums': 'Albums',
		'Playlists': 'Listes d’écoute',
		'Radio': 'Radio',
		'Settings': 'Paramètres',
		'Share': 'Partager',
		'Search': 'Recherche',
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
		'Behind the Scenes →': 'Dans les coulisses →',
		'A Division of RaggieSoft Media': 'Une division de RaggieSoft Media',
		'Code:': 'Code :',
		'Creative Content & Music:': 'Contenu créatif et musique :',
		'Fictitious Disclaimer:': 'Avis d’œuvre de fiction :',
		'Behind the Scenes (AI & Process)': 'Coulisses (IA et création)',
		'Terms & Licensing': 'Conditions et licences',
		'Privacy Policy': 'Politique de confidentialité',
		'Network Privacy ↗': 'Confidentialité réseau ↗',
		'Network Terms ↗': 'Conditions réseau ↗',
		'AI & Creative Process ↗': 'IA et démarche créative ↗',
		'Commercial Licensing ↗': 'Licence commerciale ↗',
		'Play': 'Lecture',
		'Pause': 'Pause',
		'Previous': 'Précédente',
		'Next': 'Suivante',
		'Lyrics & Lore': 'Paroles et histoire',
		'Lyrics': 'Paroles',
		'Versions': 'Versions',
		'Queue': 'File d’attente',
		'Credits': 'Crédits',
		'Stage': 'Scène',
		'Quality': 'Qualité',
		'Speed': 'Vitesse',
		'Sleep': 'Veille',
		'Off': 'Non',
		'Repeat: Off': 'Répéter : Non',
		'Repeat: Queue': 'Répéter : File',
		'Repeat: 1 Song': 'Répéter : 1 chanson',
		'Shuffle': 'Aléatoire',
		'Canonical Lore Note': 'Note narrative officielle',
		'Continuous Rock Opera Flow': 'Enchaînement continu d’opéra rock',
		'Release Information & Sound Architecture': 'Détails de parution et architecture sonore',
		'In-Universe Release': 'Parution dans le récit',
		'Earth Release Year': 'Année de parution réelle',
		'ISRC Code': 'Code ISRC',
		'Master Quality Tier': 'Qualité du master',
		'View Dedicated Album Page & Lore': 'Voir la page complète de l’album',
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
		'Close': 'Fermer',
		'Open navigation menu': 'Ouvrir le menu de navigation',
		'Close navigation menu': 'Fermer le menu de navigation'
	},
	'de': {
		'by Engine Room Records': 'von Engine Room Records',
		'Install App': 'App installieren',
		'Discography': 'Diskografie',
		'Albums': 'Alben',
		'Playlists': 'Wiedergabelisten',
		'Radio': 'Radio',
		'Settings': 'Einstellungen',
		'Share': 'Teilen',
		'Search': 'Suche',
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
		'Behind the Scenes →': 'Hinter den Kulissen →',
		'A Division of RaggieSoft Media': 'Ein Bereich von RaggieSoft Media',
		'Code:': 'Quellcode:',
		'Creative Content & Music:': 'Kreative Inhalte & Musik:',
		'Fictitious Disclaimer:': 'Hinweis zu fiktiven Werken:',
		'Behind the Scenes (AI & Process)': 'Hinter den Kulissen (KI & Prozess)',
		'Terms & Licensing': 'Nutzungsbedingungen & Lizenzen',
		'Privacy Policy': 'Datenschutzerklärung',
		'Network Privacy ↗': 'Netzwerk-Datenschutz ↗',
		'Network Terms ↗': 'Netzwerk-Bedingungen ↗',
		'AI & Creative Process ↗': 'KI & kreativer Prozess ↗',
		'Commercial Licensing ↗': 'Kommerzielle Lizenzierung ↗',
		'Play': 'Abspielen',
		'Pause': 'Pause',
		'Previous': 'Zurück',
		'Next': 'Weiter',
		'Lyrics & Lore': 'Liedtexte & Hintergrund',
		'Lyrics': 'Liedtexte',
		'Versions': 'Versionen',
		'Queue': 'Warteschlange',
		'Credits': 'Mitwirkende',
		'Stage': 'Hörbühne',
		'Quality': 'Qualität',
		'Speed': 'Tempo',
		'Sleep': 'Schlummer',
		'Off': 'Aus',
		'Repeat: Off': 'Wiederholen: Aus',
		'Repeat: Queue': 'Wiederholen: Liste',
		'Repeat: 1 Song': 'Wiederholen: 1 Lied',
		'Shuffle': 'Zufall',
		'Canonical Lore Note': 'Hintergrund zur Geschichte',
		'Continuous Rock Opera Flow': 'Lückenloser Rockoper-Übergang',
		'Release Information & Sound Architecture': 'Veröffentlichungs- & Klangdetails',
		'In-Universe Release': 'Erzählzeit-Veröffentlichung',
		'Earth Release Year': 'Reales Erscheinungsjahr',
		'ISRC Code': 'ISRC-Code',
		'Master Quality Tier': 'Master-Qualitätsstufe',
		'View Dedicated Album Page & Lore': 'Zur vollständigen Albumseite',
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
		'Close': 'Schließen',
		'Open navigation menu': 'Navigationsmenü öffnen',
		'Close navigation menu': 'Navigationsmenü schließen'
	},
	'cs': {
		'by Engine Room Records': 'od Engine Room Records',
		'Install App': 'Nainstalovat aplikaci',
		'Discography': 'Diskografie',
		'Albums': 'Alba',
		'Playlists': 'Seznamy skladeb',
		'Radio': 'Rádio',
		'Settings': 'Nastavení',
		'Share': 'Sdílet',
		'Search': 'Hledat',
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
		'Behind the Scenes →': 'Zákulisí →',
		'A Division of RaggieSoft Media': 'Součást RaggieSoft Media',
		'Code:': 'Kód:',
		'Creative Content & Music:': 'Tvůrčí obsah a hudba:',
		'Fictitious Disclaimer:': 'Upozornění na fiktivní dílo:',
		'Behind the Scenes (AI & Process)': 'Zákulisí (AI a proces)',
		'Terms & Licensing': 'Podmínky a licence',
		'Privacy Policy': 'Ochrana soukromí',
		'Network Privacy ↗': 'Soukromí v síti ↗',
		'Network Terms ↗': 'Podmínky sítě ↗',
		'AI & Creative Process ↗': 'AI a tvůrčí proces ↗',
		'Commercial Licensing ↗': 'Komerční licence ↗',
		'Play': 'Přehrát',
		'Pause': 'Pozastavit',
		'Previous': 'Předchozí',
		'Next': 'Další',
		'Lyrics & Lore': 'Texty a příběh',
		'Lyrics': 'Texty',
		'Versions': 'Verze',
		'Queue': 'Fronta',
		'Credits': 'Informace',
		'Stage': 'Scéna',
		'Quality': 'Kvalita',
		'Speed': 'Rychlost',
		'Sleep': 'Časovač',
		'Off': 'Vyp',
		'Repeat: Off': 'Opakování: Vyp',
		'Repeat: Queue': 'Opakování: Fronta',
		'Repeat: 1 Song': 'Opakování: 1 skladba',
		'Shuffle': 'Náhodně',
		'Canonical Lore Note': 'Poznámka k příběhu',
		'Continuous Rock Opera Flow': 'Plynulý tok rockové opery',
		'Release Information & Sound Architecture': 'Informace o vydání a zvuku',
		'In-Universe Release': 'Datum v příběhu',
		'Earth Release Year': 'Skutečný rok vydání',
		'ISRC Code': 'Kód ISRC',
		'Master Quality Tier': 'Úroveň masteru',
		'View Dedicated Album Page & Lore': 'Zobrazit stránku alba a příběh',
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
		'Close': 'Zavřít',
		'Open navigation menu': 'Otevřít navigační nabídku',
		'Close navigation menu': 'Zavřít navigační nabídku'
	},
	'la': {
		'by Engine Room Records': 'ab Engine Room Records',
		'Install App': 'Institue instrumentum',
		'Discography': 'Index alborum',
		'Albums': 'Alba',
		'Playlists': 'Ordines carminum',
		'Radio': 'Radiophonia',
		'Settings': 'Temperamenta',
		'Share': 'Partiri',
		'Search': 'Quaerere',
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
		'Behind the Scenes →': 'Post Scaenam →',
		'A Division of RaggieSoft Media': 'Pars Domus RaggieSoft Media',
		'Code:': 'Codex:',
		'Creative Content & Music:': 'Opera Creativa et Musica:',
		'Fictitious Disclaimer:': 'Monitum de Opere Ficto:',
		'Behind the Scenes (AI & Process)': 'Post Scaenam (Ratio Fingendi)',
		'Terms & Licensing': 'Leges et Licentiae',
		'Privacy Policy': 'Lex Secreti',
		'Network Privacy ↗': 'Secretum Retis ↗',
		'Network Terms ↗': 'Leges Retis ↗',
		'AI & Creative Process ↗': 'Ratio Fingendi ↗',
		'Commercial Licensing ↗': 'Licentia Mercatoria ↗',
		'Play': 'Canere',
		'Pause': 'Sistere',
		'Previous': 'Prius',
		'Next': 'Proximum',
		'Lyrics & Lore': 'Verba et Fabula',
		'Lyrics': 'Verba',
		'Versions': 'Exemplaria',
		'Queue': 'Ordo',
		'Credits': 'Auctores',
		'Stage': 'Scaena',
		'Quality': 'Gradus',
		'Speed': 'Celeritas',
		'Sleep': 'Quies',
		'Off': 'Abest',
		'Repeat: Off': 'Iteratio: Abest',
		'Repeat: Queue': 'Iteratio: Ordo',
		'Repeat: 1 Song': 'Iteratio: I Carmen',
		'Shuffle': 'Fortuito',
		'Canonical Lore Note': 'Adnotatio Fabulae',
		'Continuous Rock Opera Flow': 'Cursus Continuus Operis Musici',
		'Release Information & Sound Architecture': 'Notitia Editionis et Soni',
		'In-Universe Release': 'Tempus in Fabula',
		'Earth Release Year': 'Annus Editionis Verus',
		'ISRC Code': 'Signum ISRC',
		'Master Quality Tier': 'Gradus Archetypi',
		'View Dedicated Album Page & Lore': 'Vide Paginam Albi et Fabulam',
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
		'Close': 'Claudere',
		'Open navigation menu': 'Aperi indicem navigationis',
		'Close navigation menu': 'Claude indicem navigationis'
	}
};

MUSIC_UI_PHRASES['fr'] = {
	...MUSIC_UI_PHRASES['fr-ca'],
	'Install App': 'Installer l’application'
};

class MusicUiI18nStore {
	locale = $state('en-us');
	/** @type {boolean} */
	_bound = false;
	/** @type {boolean} */
	_applying = false;
	/** @type {ReturnType<typeof setTimeout> | null} */
	_timer = null;

	/**
	 * Translates a UI chrome phrase reactively in Svelte templates (`musicI18n.t('...')`).
	 * @param {string} englishPhrase
	 * @returns {string}
	 */
	t(englishPhrase) {
		const loc = this.locale;
		if (!englishPhrase || loc === 'en-us') return englishPhrase;
		const map = MUSIC_UI_PHRASES[loc];
		return (map && map[englishPhrase]) || englishPhrase;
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
					if (tNode.__rsOrigText && trimmed !== tNode.__rsOrigText) {
						const lead0 = (raw.match(/^\s*/) || [''])[0];
						const trail0 = (raw.match(/\s*$/) || [''])[0];
						tNode.nodeValue = lead0 + tNode.__rsOrigText + trail0;
						tNode.__rsLastApplied = tNode.__rsOrigText;
					}
					continue;
				}

				const map = MUSIC_UI_PHRASES[loc];
				const translated = map ? map[baseEng] : null;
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
					const origVal = el.getAttribute(origKey) || val.trim();
					if (loc === 'en-us') {
						if (el.hasAttribute(origKey) && val !== origVal) {
							el.setAttribute(attr, origVal);
						}
					} else {
						const map = MUSIC_UI_PHRASES[loc];
						const tr = map ? map[origVal] : null;
						if (tr) {
							if (!el.hasAttribute(origKey)) el.setAttribute(origKey, origVal);
							if (val !== tr) el.setAttribute(attr, tr);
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
		}, 45);
	}

	init() {
		if (typeof window === 'undefined') return;
		this.locale = detectMusicLocale();
		this.scheduleApply();
		if (this._bound) return;
		this._bound = true;

		window.addEventListener('rs:locale-change', (ev) => {
			const detail = /** @type {CustomEvent} */ (ev).detail;
			this.locale = detail?.locale ? normalizeMusicLocale(detail.locale) : detectMusicLocale();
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
