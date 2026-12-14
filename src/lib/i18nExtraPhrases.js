/**
 * @license MIT
 * ============================================================================
 * FILE: src/lib/i18nExtraPhrases.js
 * APP:  The Listening Room (https://music.raggiesoft.com)
 * ============================================================================
 * PLAIN-ENGLISH OVERVIEW (100-LEVEL MULTILINGUAL WEB GUIDE):
 *   What is in this module?
 *     1. `MUSIC_UI_EXTRA_PHRASES`: Extends `MUSIC_UI_PHRASES` in `i18n.svelte.js`
 *        with every remaining static button, badge, heading, empty state, modal
 *        description, companion novel tagline, radio reality-check comparison,
 *        and discography category summary across all 8 non-`en-us` languages:
 *          `x-valdauran`, `fr-ca`, `en-gb`, `en-ca`, `de`, `fr`, `cs`, `la`.
 *     2. `translateExtraDynamicMusicPattern(loc, text)`: Translates interpolated
 *        dynamic counters, album/artist headings, Story Cinema badges, search
 *        result counters, and chronology cards across all 9 languages.
 *     3. `applyRegionalEnglishClient(loc, rawText)`: Deterministic client-side
 *        British (`en-gb`) and Canadian (`en-ca`) orthography converter that
 *        protects URLs and canonical album/song titles like *Electric Color*.
 *     4. `formatLocalizedReleaseDate(loc, rawDate, fallbackYear)`: Zero-timezone
 *        calendar date & active-years range formatter (`1985–Present`,
 *        `1987-06-15`, `2002-10`, `1996`) localized across all 9 languages,
 *        including native Valdauràn and Classical Latin month names!
 * ============================================================================
 */

const PROTECTED_CANONICAL_TITLES = [
	'Electric Color',
	'True Color',
	'True Colors',
	'Color Out of Space'
];

/** @type {Array<[RegExp, string]>} */
const COMMONWEALTH_SPELLING_RULES = [
	[/\bFavorites\b/g, 'Favourites'],
	[/\bfavorites\b/g, 'favourites'],
	[/\bFavorite\b/g, 'Favourite'],
	[/\bfavorite\b/g, 'favourite'],
	[/\bFavorited\b/g, 'Favourited'],
	[/\bfavorited\b/g, 'favourited'],
	[/\bColors\b/g, 'Colours'],
	[/\bcolors\b/g, 'colours'],
	[/\bColored\b/g, 'Coloured'],
	[/\bcolored\b/g, 'coloured'],
	[/\bColor\b/g, 'Colour'],
	[/\bcolor\b/g, 'colour'],
	[/\bHonors\b/g, 'Honours'],
	[/\bhonors\b/g, 'honours'],
	[/\bHonor\b/g, 'Honour'],
	[/\bhonor\b/g, 'honour'],
	[/\bHonoring\b/g, 'Honouring'],
	[/\bhonoring\b/g, 'honouring'],
	[/\bHonored\b/g, 'Honoured'],
	[/\bhonored\b/g, 'honoured'],
	[/\bArmors\b/g, 'Armours'],
	[/\barmors\b/g, 'armours'],
	[/\bArmor\b/g, 'Armour'],
	[/\barmor\b/g, 'armour'],
	[/\bNeighbors\b/g, 'Neighbours'],
	[/\bneighbors\b/g, 'neighbours'],
	[/\bNeighbor\b/g, 'Neighbour'],
	[/\bneighbor\b/g, 'neighbour'],
	[/\bNeighborhoods\b/g, 'Neighbourhoods'],
	[/\bneighborhoods\b/g, 'neighbourhoods'],
	[/\bNeighborhood\b/g, 'Neighbourhood'],
	[/\bneighborhood\b/g, 'neighbourhood'],
	[/\bHarbors\b/g, 'Harbours'],
	[/\bharbors\b/g, 'harbours'],
	[/\bHarbor\b/g, 'Harbour'],
	[/\bharbor\b/g, 'harbour'],
	[/\bLabor\b/g, 'Labour'],
	[/\blabor\b/g, 'labour'],
	[/\bRumors\b/g, 'Rumours'],
	[/\brumors\b/g, 'rumours'],
	[/\bRumor\b/g, 'Rumour'],
	[/\brumor\b/g, 'rumour'],
	[/\bBehavior\b/g, 'Behaviour'],
	[/\bbehavior\b/g, 'behaviour'],
	[/\bBehaviors\b/g, 'Behaviours'],
	[/\bbehaviors\b/g, 'behaviours'],
	[/\bCenters\b/g, 'Centres'],
	[/\bcenters\b/g, 'centres'],
	[/\bCentered\b/g, 'Centred'],
	[/\bcentered\b/g, 'centred'],
	[/\bCenter\b/g, 'Centre'],
	[/\bcenter\b/g, 'centre'],
	[/\bTheaters\b/g, 'Theatres'],
	[/\btheaters\b/g, 'theatres'],
	[/\bTheater\b/g, 'Theatre'],
	[/\btheater\b/g, 'theatre'],
	[/\bMeters\b/g, 'Metres'],
	[/\bmeters\b/g, 'metres'],
	[/\bMeter\b/g, 'Metre'],
	[/\bmeter\b/g, 'metre'],
	[/\bCatalogs\b/g, 'Catalogues'],
	[/\bcatalogs\b/g, 'catalogues'],
	[/\bCatalog\b/g, 'Catalogue'],
	[/\bcatalog\b/g, 'catalogue'],
	[/\bDialogs\b/g, 'Dialogues'],
	[/\bdialogs\b/g, 'dialogues'],
	[/\bDialog\b/g, 'Dialogue'],
	[/\bdialog\b/g, 'dialogue'],
	[/\bProlog\b/g, 'Prologue'],
	[/\bprolog\b/g, 'prologue'],
	[/\bEpilog\b/g, 'Epilogue'],
	[/\bepilog\b/g, 'epilogue'],
	[/\bTraveling\b/g, 'Travelling'],
	[/\btraveling\b/g, 'travelling'],
	[/\bTraveled\b/g, 'Travelled'],
	[/\btraveled\b/g, 'travelled'],
	[/\bTraveler\b/g, 'Traveller'],
	[/\btraveler\b/g, 'traveller'],
	[/\bTravelers\b/g, 'Travellers'],
	[/\btravelers\b/g, 'travellers'],
	[/\bCanceled\b/g, 'Cancelled'],
	[/\bcanceled\b/g, 'cancelled'],
	[/\bCanceling\b/g, 'Cancelling'],
	[/\bcanceling\b/g, 'cancelling'],
	[/\bLabeled\b/g, 'Labelled'],
	[/\blabeled\b/g, 'labelled'],
	[/\bModeling\b/g, 'Modelling'],
	[/\bmodeling\b/g, 'modelling'],
	[/\bModeled\b/g, 'Modelled'],
	[/\bmodeled\b/g, 'modelled'],
	[/\bSignaling\b/g, 'Signalling'],
	[/\bsignaling\b/g, 'signalling'],
	[/\bSignaled\b/g, 'Signalled'],
	[/\bsignaled\b/g, 'signalled'],
	[/\bDefense\b/g, 'Defence'],
	[/\bdefense\b/g, 'defence'],
	[/\bDefenses\b/g, 'Defences'],
	[/\bdefenses\b/g, 'defences'],
	[/\bGray\b/g, 'Grey'],
	[/\bgray\b/g, 'grey'],
	[/\bArtifact\b/g, 'Artefact'],
	[/\bartifact\b/g, 'artefact'],
	[/\bArtifacts\b/g, 'Artefacts'],
	[/\bartifacts\b/g, 'artefacts']
];

/** @type {Array<[RegExp, string]>} */
const UK_ONLY_SPELLING_RULES = [
	[/\bSynchronized\b/g, 'Synchronised'],
	[/\bsynchronized\b/g, 'synchronised'],
	[/\bSynchronizing\b/g, 'Synchronising'],
	[/\bsynchronizing\b/g, 'synchronising'],
	[/\bSynchronize\b/g, 'Synchronise'],
	[/\bsynchronize\b/g, 'synchronise'],
	[/\bSynthesizers\b/g, 'Synthesisers'],
	[/\bsynthesizers\b/g, 'synthesisers'],
	[/\bSynthesizer\b/g, 'Synthesiser'],
	[/\bsynthesizer\b/g, 'synthesiser'],
	[/\bOrganized\b/g, 'Organised'],
	[/\borganized\b/g, 'organised'],
	[/\bOrganize\b/g, 'Organise'],
	[/\borganize\b/g, 'organise'],
	[/\bRecognized\b/g, 'Recognised'],
	[/\brecognized\b/g, 'recognised'],
	[/\bRecognize\b/g, 'Recognise'],
	[/\brecognize\b/g, 'recognise'],
	[/\bRealized\b/g, 'Realised'],
	[/\brealized\b/g, 'realised'],
	[/\bRealize\b/g, 'Realise'],
	[/\brealize\b/g, 'realise'],
	[/\bOptimized\b/g, 'Optimised'],
	[/\boptimized\b/g, 'optimised'],
	[/\bUnauthorized\b/g, 'Unauthorised'],
	[/\bunauthorized\b/g, 'unauthorised'],
	[/\bAuthorized\b/g, 'Authorised'],
	[/\bauthorized\b/g, 'authorised'],
	[/\bLicense\b/g, 'Licence'],
	[/\blicense\b/g, 'licence'],
	[/\bProgram\b/g, 'Programme'],
	[/\bprogram\b/g, 'programme'],
	[/\bPrograms\b/g, 'Programmes'],
	[/\bprograms\b/g, 'programmes']
];

/**
 * Applies British (`en-gb`) or Canadian (`en-ca`) English spelling rules cleanly
 * on the client while preserving URLs and protected canonical song/album titles.
 *
 * @param {string} locale
 * @param {string} rawText
 * @returns {string}
 */
export function applyRegionalEnglishClient(locale, rawText) {
	if (!rawText || (locale !== 'en-gb' && locale !== 'en-ca')) return rawText;
	/** @type {string[]} */
	const tokens = [];
	let out = rawText.replace(/https?:\/\/[^\s)]+/g, (url) => {
		const idx = tokens.push(url) - 1;
		return `__RS_URL_${idx}__`;
	});
	for (const title of PROTECTED_CANONICAL_TITLES) {
		const esc = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		out = out.replace(new RegExp(esc, 'g'), (match) => {
			const idx = tokens.push(match) - 1;
			return `__RS_URL_${idx}__`;
		});
	}
	for (const [re, rep] of COMMONWEALTH_SPELLING_RULES) {
		out = out.replace(re, rep);
	}
	if (locale === 'en-gb') {
		for (const [re, rep] of UK_ONLY_SPELLING_RULES) {
			out = out.replace(re, rep);
		}
	}
	out = out.replace(/__RS_URL_(\d+)__/g, (_, n) => tokens[Number(n)] ?? '');
	return out;
}

const VALDAURAN_MONTHS = [
	'genièr',
	'febrièr',
	'març',
	'abril',
	'mai',
	'junh',
	'julhet',
	'agost',
	'setembre',
	'octòbre',
	'novembre',
	'decembre'
];

const LATIN_MONTHS_GENITIVE = [
	'Ianuarii',
	'Februarii',
	'Martii',
	'Aprilis',
	'Maii',
	'Iunii',
	'Iulii',
	'Augusti',
	'Septembris',
	'Octobris',
	'Novembris',
	'Decembris'
];

const LATIN_MONTHS_NOMINATIVE = [
	'Ianuarius',
	'Februarius',
	'Martius',
	'Aprilis',
	'Maius',
	'Iunius',
	'Iulius',
	'Augustus',
	'September',
	'October',
	'November',
	'December'
];

const INTL_LOCALE_BY_CODE = {
	'en-us': 'en-US',
	'en-gb': 'en-GB',
	'en-ca': 'en-CA',
	'fr-ca': 'fr-CA',
	fr: 'fr-FR',
	de: 'de-DE',
	cs: 'cs-CZ'
};

/**
 * Formats an ISO-8601 date (`YYYY-MM-DD`, `YYYY-MM`, `YYYY`), active-years range
 * (`1985–Present`), or fallback year into the listener's active language with
 * zero timezone shift!
 *
 * @param {string} loc
 * @param {string | number | undefined | null} rawDate
 * @param {string | number | undefined | null} [fallbackYear]
 * @returns {string}
 */
export function formatLocalizedReleaseDate(loc, rawDate, fallbackYear = '') {
	const raw = String(rawDate ?? fallbackYear ?? '').trim();
	if (!raw) return '';

	// Localize active-years ranges like `1985–Present` or `1998-Present`
	if (/\bPresent\b/i.test(raw)) {
		const presentWord =
			loc === 'x-valdauran'
				? 'Uèi'
				: loc === 'fr-ca' || loc === 'fr'
					? 'Présent'
					: loc === 'de'
						? 'Heute'
						: loc === 'cs'
							? 'Současnost'
							: loc === 'la'
								? 'Hodie'
								: 'Present';
		return raw.replace(/\bPresent\b/gi, presentWord);
	}

	if (/^\d{4}$/.test(raw)) return raw;

	const ymMatch = /^(\d{4})-(\d{2})$/.exec(raw);
	if (ymMatch) {
		const year = Number(ymMatch[1]);
		const monthIdx = Number(ymMatch[2]) - 1;
		if (monthIdx >= 0 && monthIdx <= 11) {
			if (loc === 'x-valdauran') {
				const mName = VALDAURAN_MONTHS[monthIdx];
				return `${mName.charAt(0).toUpperCase()}${mName.slice(1)} de ${year}`;
			}
			if (loc === 'la') {
				return `${LATIN_MONTHS_NOMINATIVE[monthIdx]} ${year}`;
			}
			const intlTag =
				INTL_LOCALE_BY_CODE[/** @type {keyof typeof INTL_LOCALE_BY_CODE} */ (loc)] || 'en-US';
			const dt = new Date(Date.UTC(year, monthIdx, 1));
			return new Intl.DateTimeFormat(intlTag, {
				month: 'long',
				year: 'numeric',
				timeZone: 'UTC'
			}).format(dt);
		}
	}

	const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
	if (ymdMatch) {
		const year = Number(ymdMatch[1]);
		const monthIdx = Number(ymdMatch[2]) - 1;
		const day = Number(ymdMatch[3]);
		if (monthIdx >= 0 && monthIdx <= 11 && day >= 1 && day <= 31) {
			if (loc === 'x-valdauran') {
				const dayStr = day === 1 ? '1èr' : String(day);
				return `${dayStr} de ${VALDAURAN_MONTHS[monthIdx]} de ${year}`;
			}
			if (loc === 'la') {
				return `${day} ${LATIN_MONTHS_GENITIVE[monthIdx]} ${year}`;
			}
			const intlTag =
				INTL_LOCALE_BY_CODE[/** @type {keyof typeof INTL_LOCALE_BY_CODE} */ (loc)] || 'en-US';
			const dt = new Date(Date.UTC(year, monthIdx, day));
			return new Intl.DateTimeFormat(intlTag, {
				month: 'long',
				day: 'numeric',
				year: 'numeric',
				timeZone: 'UTC'
			}).format(dt);
		}
	}

	return raw;
}

/**
 * Master phrase rows (`[english, valdauran, frCa, de, fr, cs, la]`) compiled into
 * per-locale lookup maps below (plus automatic `en-gb` and `en-ca` orthography!).
 * @type {Array<[string, string, string, string, string, string, string]>}
 */
const EXTRA_PHRASE_ROWS = [
	// Greetings & Home Hero / Search / Spotlights / Story Cinema / Companions
	[
		'Good morning, Listener.',
		'Bonjorn, Escotaire.',
		'Bonjour, cher auditeur.',
		'Guten Morgen, Hörer.',
		'Bonjour, cher auditeur.',
		'Dobré ráno, posluchači.',
		'Salve mane, Auditor.'
	],
	[
		'Good afternoon, Listener.',
		'Bòna vesprada, Escotaire.',
		'Bon après-midi, cher auditeur.',
		'Guten Tag, Hörer.',
		'Bon après-midi, cher auditeur.',
		'Dobré odpoledne, posluchači.',
		'Salve meridie, Auditor.'
	],
	[
		'Good evening, Listener.',
		'Bonser, Escotaire.',
		'Bonsoir, cher auditeur.',
		'Guten Abend, Hörer.',
		'Bonsoir, cher auditeur.',
		'Dobrý večer, posluchači.',
		'Salve vespere, Auditor.'
	],
	[
		'Stream full albums in High Quality, sing along with synchronized lyrics, and watch illustrated Story Cinema scenes across 40 Engine Room Records albums.',
		'Escotatz d’albums complets en Nauta Qualitat, cantatz amb las parolas sincronizadas e agachatz las scènas illustradas de Cinèma Narratiu a travèrs 40 albums d’Engine Room Records.',
		'Écoutez des albums complets en Haute Qualité, chantez avec les paroles synchronisées et regardez des scènes illustrées de Cinéma Narratif à travers 40 albums d’Engine Room Records.',
		'Streamen Sie vollständige Alben in Hoher Qualität, singen Sie mit synchronisierten Liedtexten mit und erleben Sie illustrierte Story-Kino-Szenen über 40 Alben von Engine Room Records.',
		'Écoutez des albums complets en Haute Qualité, chantez avec les paroles synchronisées et regardez des scènes illustrées de Cinéma Narratif à travers 40 albums d’Engine Room Records.',
		'Poslouchejte celá alba ve Vysoké kvalitě, zpívejte se synchronizovanými texty a sledujte ilustrované scény Příběhového kina napříč 40 alby Engine Room Records.',
		'Audi alba integra Summa Qualitate, concine cum verbis ad tempus aptatis, et specta scaenas depictas Theatri Fabularum per quadraginta alba Engine Room Records.'
	],
	[
		'Experience a full widescreen Story Cinema slideshow synchronized beat-for-beat to the lyrics—chronicling Matt’s late-night basement sessions, Courtney’s forged chatroom handle, and the May 1999 turning point at Charlottesville High.',
		'Vivètz un diaporama complet de Cinèma Narratiu en ecran larg sincronizat temps per temps amb las parolas — seguissent las sessions nocturnas de Matt al sossòl, lo pseudonim falsificat de Courtney e lo viratge de mai de 1999 al licèu de Charlottesville.',
		'Vivez un diaporama grand écran de Cinéma Narratif synchronisé mesure par mesure avec les paroles — retraçant les séances nocturnes de Matt au sous-sol, le pseudonyme falsifié de Courtney et le tournant de mai 1999 à l’école secondaire de Charlottesville.',
		'Erleben Sie eine bildschirmfüllende Story-Kino-Vorführung, Takt für Takt mit den Liedtexten synchronisiert — von Matts nächtlichen Studio-Sitzungen über Courtneys gefälschten Chatnamen bis zum Wendepunkt im Mai 1999 an der Charlottesville High.',
		'Vivez un diaporama grand écran de Cinéma Narratif synchronisé mesure par mesure avec les paroles — retraçant les séances nocturnes de Matt au sous-sol, le pseudonyme falsifié de Courtney et le tournant de mai 1999 au lycée de Charlottesville.',
		'Zažijte širokoúhlé Příběhové kino synchronizované do posledního taktu s textem písně — od Mattových nočních nahrávek přes falešnou přezdívku Courtney až po květnový zlom roku 1999 na střední škole v Charlottesville.',
		'Specta imagines latas Theatri Fabularum ad singulos modos verborum aptatas — vigilias Matthaei nocturnas, nomen falsum Cortneiae, et discrimen mensis Maii MCMXCIX apud scholam Charlottesville narrantes.'
	],
	[
		'Read Novel ↗',
		'Legir lo roman ↗',
		'Lire le roman ↗',
		'Roman lesen ↗',
		'Lire le roman ↗',
		'Číst román ↗',
		'Lege Librum ↗'
	],
	[
		'Read the connected novels & Story Crossroads books paired with every band',
		'Legissètz los romans ligats e los libres interactius Story Crossroads associats a cada grop',
		'Lisez les romans associés et les livres interactifs Story Crossroads jumelés à chaque groupe',
		'Lesen Sie die verbundenen Romane und interaktiven Story-Crossroads-Bücher zu jeder Band',
		'Lisez les romans associés et les livres interactifs Story Crossroads liés à chaque groupe',
		'Čtěte propojené romány a interaktivní knihy Story Crossroads spárované s každou kapelou',
		'Lege libros fabularum et volumina Story Crossroads cum unoquoque grege coniuncta'
	],
	[
		'Read the novels and interactive Story Crossroads books paired with every band',
		'Legissètz los romans e los libres interactius Story Crossroads associats a cada grop',
		'Lisez les romans et les livres interactifs Story Crossroads jumelés à chaque groupe',
		'Lesen Sie die Romane und interaktiven Story-Crossroads-Bücher zu jeder Band',
		'Lisez les romans et les livres interactifs Story Crossroads liés à chaque groupe',
		'Čtěte romány a interaktivní knihy Story Crossroads spárované s každou kapelou',
		'Lege libros fabularum et volumina interactiva Story Crossroads cum unoquoque grege coniuncta'
	],
	[
		'Explore illustrated bonus scenes, band origin dossiers, and Story Arc playlists',
		'Exploratz de scènas illustradas ineditas, de dorsièrs sus l’origina dels grops e de listas d’arcs narratius',
		'Explorez des scènes illustrées inédites, des dossiers sur l’origine des groupes et des listes de lecture narratives',
		'Entdecken Sie illustrierte Bonusszenen, Band-Dossiers und Story-Wiedergabelisten',
		'Explorez des scènes illustrées inédites, des dossiers sur l’origine des groupes et des listes narratives',
		'Prozkoumejte ilustrované bonusové scény, spisy o původu kapel a příběhové seznamy skladeb',
		'Inspice scaenas depictas additas, acta originis gregum et ordines fabularum'
	],
	[
		'Free Streaming • Synchronized Lyrics • Story Cinema',
		'Escota gratuita • Parolas sincronizadas • Cinèma Narratiu',
		'Écoute gratuite • Paroles synchronisées • Cinéma Narratif',
		'Kostenloses Streaming • Synchronisierte Texte • Story-Kino',
		'Écoute gratuite • Paroles synchronisées • Cinéma Narratif',
		'Bezplatný poslech • Synchronizované texty • Příběhové kino',
		'Auditio Gratuita • Verba Synchrona • Theatrum Fabularum'
	],
	[
		'Share The Listening Room with friends—every album and song link includes a widescreen preview card and optional one-click Stage View.',
		'Partatjatz La Sala d’Escota amb vòstres amics — cada ligam d’album o de cançon inclutz una carta d’apercebut grand ecran e la Vista Scèna en un clic.',
		'Partagez La Salle d’Écoute avec vos amis — chaque lien d’album ou de chanson inclut une carte d’aperçu grand écran et le Mode Scène en un clic.',
		'Teilen Sie den Hörraum mit Freunden — jeder Album- und Liedlink enthält eine Breitbild-Vorschaukarte und die optionale Bühnenansicht mit einem Klick.',
		'Partagez La Salle d’Écoute avec vos amis — chaque lien d’album ou de chanson inclut une carte d’aperçu grand écran et le Mode Scène en un clic.',
		'Sdílejte Poslechovou místnost s přáteli — každý odkaz na album či píseň obsahuje širokoúhlý náhled a volitelné Jevištní zobrazení jedním kliknutím.',
		'Partire Conclave Auditionis cum amicis — omnis nexus albi vel carminis imaginem praevisam et Conspectum Scaenae uno ictu praebet.'
	],

	// Discography & Artist Pages
	[
		'Complete Discography',
		'Discografia completa',
		'Discographie complète',
		'Gesamte Diskografie',
		'Discographie complète',
		'Kompletní diskografie',
		'Discographia Integra'
	],
	[
		'Rock Operas & Concept Albums',
		'Opèras Rock e albums conceptuals',
		'Opéras rock et albums-concepts',
		'Rockopern & Konzeptalben',
		'Opéras rock et albums-concepts',
		'Rockové opery a koncepční alba',
		'Operae Musicae et Alba Concepta'
	],
	[
		'Studio Albums',
		'Albums d’estúdio',
		'Albums studio',
		'Studioalben',
		'Albums studio',
		'Studiová alba',
		'Alba Officinae'
	],
	[
		'Original studio concept albums, rock operas, and narrative audio journeys.',
		'Albums conceptuals originals d’estúdio, opèras rock e viatges sonòrs narratius.',
		'Albums-concepts originaux en studio, opéras rock et voyages sonores narratifs.',
		'Originale Studio-Konzeptalben, Rockopern und erzählerische Klangreisen.',
		'Albums-concepts originaux en studio, opéras rock et voyages sonores narratifs.',
		'Původní studiová koncepční alba, rockové opery a příběhové hudební výpravy.',
		'Alba nova in officina composita, operae musicae et itinera sonora fabularum.'
	],
	[
		'Live Concert Recordings',
		'Enregistraments en concèrt',
		'Enregistrements en concert',
		'Live-Konzertaufnahmen',
		'Enregistrements en concert',
		'Živé koncertní nahrávky',
		'Acta Concentuum Vivorum'
	],
	[
		'High-energy live performances captured in concert arenas and legendary venues.',
		' concèrts vibrants captats dins d’arenas e de salas miticas.',
		'Prestations vibrantes captées en direct dans des arénas et des salles mythiques.',
		'Energiegeladene Live-Auftritte aus Konzertarenen und legendären Spielstätten.',
		'Prestations vibrantes captées en direct dans des arènes et des salles mythiques.',
		'Energická živá vystoupení zachycená v koncertních halách a legendárních sálech.',
		'Concentus vivi magna vi in theatris amplissimis et aulis claris excepti.'
	],
	[
		'Compilations & Anthologies',
		'Compilacions e antologias',
		'Compilations et anthologies',
		'Kompilationen & Anthologien',
		'Compilations et anthologies',
		'Kompilace a antologie',
		'Collectanea et Anthologiae'
	],
	[
		'Curated war chests, greatest hits collections, and archival anthologies.',
		'Cofrets d’archius, colleccions de grands succèsses e antologias istoricas.',
		'Coffrets d’archives, collections de grands succès et anthologies historiques.',
		'Kuratierte Schatzkammern, Best-of-Sammlungen und Archiv-Anthologien.',
		'Coffrets d’archives, collections de grands succès et anthologies historiques.',
		'Kurátorské pokladnice, výběry největších hitů a archivní antologie.',
		'Thesauri selecti, carmina clarissima et anthologiae tabularii.'
	],
	[
		'Soundtracks & Cinematic Scores',
		'Bandas originalas e partiticions cinematograficas',
		'Bandes originales et partitions cinématographiques',
		'Soundtracks & Filmmusik',
		'Bandes originales et partitions cinématographiques',
		'Soundtracky a filmová hudba',
		'Musica Scaenica et Cinematographica'
	],
	[
		'Original motion picture and video game soundtracks produced across the label.',
		'Bandas originalas de films e de videojòcs produchas pel labèl.',
		'Bandes originales de films et de jeux vidéo produites au sein de l’étiquette.',
		'Originale Film- und Videospiel-Soundtracks aus dem gesamten Label.',
		'Bandes originales de films et de jeux vidéo produites au sein du label.',
		'Původní filmové a herní soundtracky produkované napříč vydavatelstvím.',
		'Musica pellicularum et ludorum electronicorum per officinam composita.'
	],
	[
		'Lore Archive ↗',
		'Archiu del rècit ↗',
		'Archives du récit ↗',
		'Erzählarchiv ↗',
		'Archives du récit ↗',
		'Archiv příběhu ↗',
		'Tabularium Fabulae ↗'
	],
	[
		'Official Lore Archive (RaggieSoft.com)',
		'Archiu oficial del rècit (RaggieSoft.com)',
		'Archives officielles du récit (RaggieSoft.com)',
		'Offizielles Erzählarchiv (RaggieSoft.com)',
		'Archives officielles du récit (RaggieSoft.com)',
		'Oficiální archiv příběhů (RaggieSoft.com)',
		'Tabularium Publicum Fabularum (RaggieSoft.com)'
	],
	[
		'Album Lore Archive (RaggieSoft.com)',
		'Archiu narratiu de l’album (RaggieSoft.com)',
		'Archives narratives de l’album (RaggieSoft.com)',
		'Album-Erzählarchiv (RaggieSoft.com)',
		'Archives narratives de l’album (RaggieSoft.com)',
		'Příběhový archiv alba (RaggieSoft.com)',
		'Tabularium Fabulae Albi (RaggieSoft.com)'
	],
	[
		'Story Archive (RaggieSoft.com)',
		'Archiu de l’istòria (RaggieSoft.com)',
		'Archives de l’histoire (RaggieSoft.com)',
		'Geschichtsarchiv (RaggieSoft.com)',
		'Archives de l’histoire (RaggieSoft.com)',
		'Archiv příběhu (RaggieSoft.com)',
		'Tabularium Historiae (RaggieSoft.com)'
	],
	[
		'Artist Pages:',
		'Paginas dels artistas :',
		'Pages des artistes :',
		'Künstlerseiten:',
		'Pages des artistes :',
		'Stránky umělců:',
		'Paginae Artificum:'
	],
	[
		'Active Filters:',
		'Filtres actius :',
		'Filtres actifs :',
		'Aktive Filter:',
		'Filtres actifs :',
		'Aktivní filtry:',
		'Colatoria Activa:'
	],
	[
		'Jump into dedicated song pages with official lyrics, in-universe story lore, and 128 kbps previews',
		'Accedissètz a las paginas dedicadas de las cançons amb parolas oficialas, contèxte narratiu e escota gratuita',
		'Accédez aux pages dédiées des chansons avec paroles officielles, contexte narratif et écoute gratuite',
		'Öffnen Sie eigene Liedseiten mit offiziellen Liedtexten, Hintergrundgeschichten und kostenlosem Stream',
		'Accédez aux pages dédiées des chansons avec paroles officielles, contexte narratif et écoute gratuite',
		'Otevřete samostatné stránky písní s oficiálními texty, příběhovým pozadím a bezplatným poslechem',
		'Adi paginas singulorum carminum cum verbis, historia fabulae et auditione gratuita'
	],

	// Album & Song Pages
	[
		'Breadcrumb',
		'Fil d’Ariana',
		'Fil d’Ariane',
		'Brotkrumennavigation',
		'Fil d’Ariane',
		'Drobečková navigace',
		'Iter Paginae'
	],
	[
		'★ High-Quality Studio Audio',
		'★ Àudio d’estúdio Nauta Qualitat',
		'★ Audio studio Haute Qualité',
		'★ Studio-Audio in Hoher Qualität',
		'★ Audio studio Haute Qualité',
		'★ Studiový zvuk ve Vysoké kvalitě',
		'★ Sonus Officinae Summae Qualitatis'
	],
	[
		'Rock Opera ⚡',
		'Opèra Rock ⚡',
		'Opéra rock ⚡',
		'Rockoper ⚡',
		'Opéra rock ⚡',
		'Rocková opera ⚡',
		'Opera Musica ⚡'
	],
	[
		'Live Album ⚡',
		'Album en concèrt ⚡',
		'Album en concert ⚡',
		'Live-Album ⚡',
		'Album en concert ⚡',
		'Živé album ⚡',
		'Album Vivum ⚡'
	],
	[
		'Compilation 💿',
		'Compilacion 💿',
		'Compilation 💿',
		'Kompilation 💿',
		'Compilation 💿',
		'Kompilace 💿',
		'Collectanea 💿'
	],
	[
		'Soundtrack 🎬',
		'Banda originala 🎬',
		'Bande originale 🎬',
		'Soundtrack 🎬',
		'Bande originale 🎬',
		'Soundtrack 🎬',
		'Musica Scaenica 🎬'
	],
	[
		'Studio Album 🎙️',
		'Album d’estúdio 🎙️',
		'Album studio 🎙️',
		'Studioalbum 🎙️',
		'Album studio 🎙️',
		'Studiové album 🎙️',
		'Album Officinae 🎙️'
	],
	[
		'Coming Soon',
		'Lèu disponible',
		'À paraître',
		'Demnächst',
		'Prochainement',
		'Již brzy',
		'Mox Editur'
	],
	['Released', 'Publicat', 'Paru', 'Veröffentlicht', 'Paru', 'Vydáno', 'Editum'],
	['In Studio', 'En estúdio', 'En studio', 'Im Studio', 'En studio', 'Ve studiu', 'In Officina'],
	[
		'In Production / Studio',
		'En produccion / Estúdio',
		'En production / Studio',
		'In Produktion / Studio',
		'En production / Studio',
		'Ve výrobě / Ve studiu',
		'In Officina Componitur'
	],
	[
		'In Studio Production',
		'En produccion d’estúdio',
		'En production en studio',
		'In Studioproduktion',
		'En production en studio',
		'Ve studiové produkci',
		'In Officina Paratur'
	],
	[
		'Audio Master Currently in Studio Production',
		'Master àudio actualament en produccion d’estúdio',
		'Master audio actuellement en production en studio',
		'Audio-Master derzeit in Studioproduktion',
		'Master audio actuellement en production en studio',
		'Zvukový master se právě dokončuje ve studiu',
		'Exemplar Sonorum Nunc in Officina Paratur'
	],
	[
		'Narrative Release:',
		'Sortida narrativa :',
		'Parution narrative :',
		'Erzählveröffentlichung:',
		'Parution narrative :',
		'Příběhové vydání:',
		'Editio in Fabula:'
	],
	[
		'Narrative Release',
		'Sortida narrativa',
		'Parution narrative',
		'Erzählveröffentlichung',
		'Parution narrative',
		'Příběhové vydání',
		'Editio in Fabula'
	],
	[
		'Real-World DSP Release:',
		'Sortida reala DSP :',
		'Sortie réelle DSP :',
		'Reale DSP-Veröffentlichung:',
		'Sortie réelle DSP :',
		'Skutečné vydání na DSP:',
		'Editio Vera DSP:'
	],
	[
		'Real-World DSP Release',
		'Sortida reala DSP',
		'Sortie réelle DSP',
		'Reale DSP-Veröffentlichung',
		'Sortie réelle DSP',
		'Skutečné vydání na DSP',
		'Editio Vera DSP'
	],
	[
		'Recording Status',
		'Estat de l’enregistrament',
		'État de l’enregistrement',
		'Aufnahmestatus',
		'État de l’enregistrement',
		'Stav nahrávky',
		'Status Carminis'
	],
	[
		'In-universe story era',
		'Epòca intèrna del rècit',
		'Époque interne du récit',
		'Erzählinterne Handlungsära',
		'Époque interne du récit',
		'Dějové období příběhu',
		'Aetas intra fabulam'
	],
	[
		'Sound recording:',
		'Enregistrament sonòr :',
		'Enregistrement sonore :',
		'Tonaufnahme:',
		'Enregistrement sonore :',
		'Zvuková nahrávka:',
		'Opus sonorum:'
	],
	[
		'Sound recording: ℗ 2026 Engine Room Records',
		'Enregistrament sonòr : ℗ 2026 Engine Room Records',
		'Enregistrement sonore : ℗ 2026 Engine Room Records',
		'Tonaufnahme: ℗ 2026 Engine Room Records',
		'Enregistrement sonore : ℗ 2026 Engine Room Records',
		'Zvuková nahrávka: ℗ 2026 Engine Room Records',
		'Opus sonorum: ℗ 2026 Engine Room Records'
	],
	[
		'Story setlist entry • Audio master pending',
		'Pèça del repertòri narratiu • Master àudio en espèra',
		'Titre du répertoire narratif • Master audio à venir',
		'Eintrag der Erzähl-Setlist • Audio-Master in Arbeit',
		'Titre du répertoire narratif • Master audio à venir',
		'Položka příběhového repertoáru • Zvukový master se připravuje',
		'Carmen indicis fabulae • Sonus mox paratur'
	],
	[
		'Credits & Registry',
		'Crèdits e registre',
		'Crédits et registre',
		'Mitwirkende & Register',
		'Crédits et registre',
		'Autoři a registr',
		'Auctores et Index'
	],
	[
		'Vault Exclusive:',
		'Exclusivitat de la Vòuta :',
		'Exclusivité des archives :',
		'Archiv-Exklusivität:',
		'Exclusivité des archives :',
		'Exkluzivně v archivu:',
		'Proprium Tabularii:'
	],
	[
		'Free 128kbps MP3 (.zip)',
		'MP3 128 kbps gratuit (.zip)',
		'MP3 128 kbps gratuit (.zip)',
		'Kostenloses 128-kbps-MP3 (.zip)',
		'MP3 128 kbps gratuit (.zip)',
		'MP3 128 kbps zdarma (.zip)',
		'MP3 128 kbps Gratuitum (.zip)'
	],
	[
		'⬇ Download Album 128kbps MP3 (.zip)',
		'⬇ Telecargar l’album MP3 128 kbps (.zip)',
		'⬇ Télécharger l’album MP3 128 kbps (.zip)',
		'⬇ Album als 128-kbps-MP3 herunterladen (.zip)',
		'⬇ Télécharger l’album MP3 128 kbps (.zip)',
		'⬇ Stáhnout album v MP3 128 kbps (.zip)',
		'⬇ Recipe Album MP3 128 kbps (.zip)'
	],
	[
		'⬇ Free MP3 Download',
		'⬇ Telecargament MP3 gratuit',
		'⬇ Téléchargement MP3 gratuit',
		'⬇ Kostenloser MP3-Download',
		'⬇ Téléchargement MP3 gratuit',
		'⬇ Stáhnout MP3 zdarma',
		'⬇ Recipe MP3 Gratuito'
	],
	[
		'⬇ 128kbps MP3',
		'⬇ MP3 128 kbps',
		'⬇ MP3 128 kbps',
		'⬇ 128-kbps-MP3',
		'⬇ MP3 128 kbps',
		'⬇ MP3 128 kbps',
		'⬇ MP3 128 kbps'
	],
	['⬇ MP3', '⬇ MP3', '⬇ MP3', '⬇ MP3', '⬇ MP3', '⬇ MP3', '⬇ MP3'],
	[
		'Saving Offline…',
		'Enregistrament fòra linha…',
		'Enregistrement hors ligne…',
		'Offline-Speicherung…',
		'Enregistrement hors ligne…',
		'Ukládání offline…',
		'Sine nexu servatur…'
	],
	[
		'Saved Offline ✓',
		'Gardat fòra linha ✓',
		'Enregistré hors ligne ✓',
		'Offline gespeichert ✓',
		'Enregistré hors ligne ✓',
		'Uloženo offline ✓',
		'Sine nexu servatum ✓'
	],
	[
		'Save Offline',
		'Gardar fòra linha',
		'Enregistrer hors ligne',
		'Offline speichern',
		'Enregistrer hors ligne',
		'Uložit offline',
		'Serva Sine Nexu'
	],
	[
		'Album Booklet',
		'Libret de l’album',
		'Livret de l’album',
		'Album-Booklet',
		'Livret de l’album',
		'Booklet alba',
		'Libellus Albi'
	],
	['♥ Favorite', '♥ Favorit', '♥ Favori', '♥ Favorit', '♥ Favori', '♥ Oblíbené', '♥ Dilectum'],
	['♡ Favorite', '♡ Favorit', '♡ Favori', '♡ Favorit', '♡ Favori', '♡ Oblíbené', '♡ Dilectum'],
	[
		'Share Album',
		'Partatjar l’album',
		'Partager l’album',
		'Album teilen',
		'Partager l’album',
		'Sdílet album',
		'Partire Album'
	],
	[
		'Share Song',
		'Partatjar la cançon',
		'Partager la chanson',
		'Lied teilen',
		'Partager la chanson',
		'Sdílet píseň',
		'Partire Carmen'
	],
	[
		'Share Song / Stage Link',
		'Partatjar cançon / ligam Scèna',
		'Partager chanson / lien Scène',
		'Lied / Bühnenlink teilen',
		'Partager chanson / lien Scène',
		'Sdílet píseň / odkaz na Jeviště',
		'Partire Carmen / Nexum Scaenae'
	],
	[
		'Studio Archives & Liner Notes',
		'Archius d’estúdio e nòtas de libret',
		'Archives studio et notes de livret',
		'Studioarchive & Begleittexte',
		'Archives studio et notes de livret',
		'Studiové archivy a poznámky bookletu',
		'Tabularia Officinae et Commentarii'
	],
	[
		'Behind-the-scenes production logs, engineering notes, and historical context from the Engine Room Records vault',
		'Jornals de produccion en rèire-scèna, nòtas d’engenhariá e contèxte istoric tirats de la vòuta d’Engine Room Records',
		'Journaux de production en coulisses, notes d’ingénierie et contexte historique tirés des archives d’Engine Room Records',
		'Produktionsprotokolle hinter den Kulissen, Techniknotizen und historischer Kontext aus dem Archiv von Engine Room Records',
		'Journaux de production en coulisses, notes d’ingénierie et contexte historique tirés des archives d’Engine Room Records',
		'Zákulisní produkční záznamy, zvukové poznámky a historický kontext z archivu Engine Room Records',
		'Commentarii officinae, notae artis et memoriae historicae ex tabulario Engine Room Records'
	],
	[
		'Tracklist, Lyrics & Canonical Lore',
		' Lista de las pèças, parolas e rècit canonic',
		'Liste des pistes, paroles et récit officiel',
		'Titelliste, Liedtexte & Kanon-Hintergrund',
		'Liste des pistes, paroles et récit officiel',
		'Seznam skladeb, texty a příběhové pozadí',
		'Index Carminum, Verba et Fabula'
	],
	[
		'Autoplay on Deep-Links:',
		'Lectura automatica suls ligams dirèctes :',
		'Lecture automatique sur liens directs :',
		'Automatische Wiedergabe bei Direktlinks:',
		'Lecture automatique sur liens directs :',
		'Automatické přehrávání u přímých odkazů:',
		'Sponte Canere ex Nexu:'
	],
	[
		'Off (Default)',
		'Desactivat (Per defaut)',
		'Désactivé (Par défaut)',
		'Aus (Standard)',
		'Désactivé (Par défaut)',
		'Vypnuto (Výchozí)',
		'Remotum (Solitum)'
	],
	[
		'Configure in Settings',
		'Configurar dins los paramètres',
		'Configurer dans les paramètres',
		'In den Einstellungen anpassen',
		'Configurer dans les paramètres',
		'Upravit v nastavení',
		' Tempera in Optionibus'
	],
	[
		'❚❚ Pause Track',
		'❚❚ Pausa',
		'❚❚ Mettre en pause',
		'❚❚ Titel pausieren',
		'❚❚ Mettre en pause',
		'❚❚ Pozastavit skladbu',
		'❚❚ Siste Carmen'
	],
	[
		'❚❚ Pause Song',
		'❚❚ Pausa',
		'❚❚ Mettre en pause',
		'❚❚ Lied pausieren',
		'❚❚ Mettre en pause',
		'❚❚ Pozastavit píseň',
		'❚❚ Siste Carmen'
	],
	[
		'Play Song',
		'Escotar la cançon',
		'Écouter la chanson',
		'Lied abspielen',
		'Écouter la chanson',
		'Přehrát píseň',
		'Cane Carmen'
	],
	[
		'Story Cinema & Sing Along',
		'Cinèma Narratiu e Cant sincronizat',
		'Cinéma Narratif et Karaoké',
		'Story-Kino & Mitsingen',
		'Cinéma Narratif et Karaoké',
		'Příběhové kino a zpěv s textem',
		'Theatrum Fabularum et Concentus'
	],
	[
		'Sing-Along Stage',
		'Scèna de cant sincronizat',
		'Scène de chant synchronisé',
		'Mitsing-Bühne',
		'Scène de chant synchronisé',
		'Jeviště se synchronizovaným textem',
		'Scaena Verborum'
	],
	[
		'+ Add to Playlist',
		'+ Apondre a una lista',
		'+ Ajouter à une liste',
		'+ Zur Wiedergabeliste',
		'+ Ajouter à une liste',
		'+ Přidat do seznamu',
		'+ Adde Ordini'
	],
	['+ Playlist', '+ Lista', '+ Liste', '+ Liste', '+ Liste', '+ Seznam', '+ Ordo'],
	[
		'✓ Stage Link Copied!',
		'✓ Ligam Scèna copiat !',
		'✓ Lien Scène copié !',
		'✓ Bühnenlink kopiert!',
		'✓ Lien Scène copié !',
		'✓ Odkaz na Jeviště zkopírován!',
		'✓ Nexus Scaenae Descriptus!'
	],
	[
		'✓ Stage Link',
		'✓ Ligam Scèna',
		'✓ Lien Scène',
		'✓ Bühnenlink',
		'✓ Lien Scène',
		'✓ Odkaz na Jeviště',
		'✓ Nexus Scaenae'
	],
	[
		'Stage Link',
		'Ligam Scèna',
		'Lien Scène',
		'Bühnenlink',
		'Lien Scène',
		'Odkaz na Jeviště',
		'Nexus Scaenae'
	],
	[
		'Share Stage Link',
		'Partatjar lo ligam Scèna',
		'Partager le lien Scène',
		'Bühnenlink teilen',
		'Partager le lien Scène',
		'Sdílet odkaz na Jeviště',
		'Partire Nexum Scaenae'
	],
	[
		'Copy Story Cinema Link',
		'Copiar lo ligam Cinèma Narratiu',
		'Copier le lien Cinéma Narratif',
		'Story-Kino-Link kopieren',
		'Copier le lien Cinéma Narratif',
		'Kopírovat odkaz na Příběhové kino',
		'Describe Nexum Theatri'
	],
	[
		'Copy Stage Link',
		'Copiar lo ligam Scèna',
		'Copier le lien Scène',
		'Bühnenlink kopieren',
		'Copier le lien Scène',
		'Kopírovat odkaz na Jeviště',
		'Describe Nexum Scaenae'
	],
	[
		'Real-World DSP Verification ↗',
		'Verificacion reala DSP ↗',
		'Vérification réelle DSP ↗',
		'Reale DSP-Verifizierung ↗',
		'Vérification réelle DSP ↗',
		'Ověření skutečného vydání DSP ↗',
		'Probatio Vera DSP ↗'
	],
	[
		'Official Release & Rights Verification ↗',
		'Verificacion oficiala de sortida e dels dreches ↗',
		'Vérification officielle des droits et parutions ↗',
		'Offizielle Veröffentlichungs- & Rechteprüfung ↗',
		'Vérification officielle des droits et parutions ↗',
		'Oficiální ověření vydání a práv ↗',
		'Probatio Publica Iurium et Editionis ↗'
	],
	[
		'• ✓ Verified Synced Lyrics (Sing Along)',
		'• ✓ Parolas sincronizadas verificadas (Cantar)',
		'• ✓ Paroles synchronisées vérifiées (Chanter)',
		'• ✓ Geprüfter synchronisierter Text (Mitsingen)',
		'• ✓ Paroles synchronisées vérifiées (Chanter)',
		'• ✓ Ověřený synchronizovaný text (Zpívat)',
		'• ✓ Verba Synchrona Probata (Concinere)'
	],
	[
		'• ✓ Verified Synced Lyrics',
		'• ✓ Parolas sincronizadas verificadas',
		'• ✓ Paroles synchronisées vérifiées',
		'• ✓ Geprüfter synchronisierter Text',
		'• ✓ Paroles synchronisées vérifiées',
		'• ✓ Ověřený synchronizovaný text',
		'• ✓ Verba Synchrona Probata'
	],
	[
		'• Synced Lyrics (Sing Along)',
		'• Parolas sincronizadas (Cantar)',
		'• Paroles synchronisées (Chanter)',
		'• Synchronisierter Text (Mitsingen)',
		'• Paroles synchronisées (Chanter)',
		'• Synchronizovaný text (Zpívat)',
		'• Verba Synchrona (Concinere)'
	],
	[
		'• Synced Lyrics',
		'• Parolas sincronizadas',
		'• Paroles synchronisées',
		'• Synchronisierter Text',
		'• Paroles synchronisées',
		'• Synchronizovaný text',
		'• Verba Synchrona'
	],
	['Sing Along', 'Cantar', 'Chanter', 'Mitsingen', 'Chanter', 'Zpívat', 'Concinere'],
	['Stage', 'Scèna', 'Scène', 'Bühne', 'Scène', 'Jeviště', 'Scaena'],
	[
		'Song Page →',
		'Pagina cançon →',
		'Page chanson →',
		'Liedseite →',
		'Page chanson →',
		'Stránka písně →',
		'Pagina Carminis →'
	],
	['Song →', 'Cançon →', 'Chanson →', 'Lied →', 'Chanson →', 'Píseň →', 'Carmen →'],
	[
		'Hide Details',
		'Amagar los detalhs',
		'Masquer les détails',
		'Details ausblenden',
		'Masquer les détails',
		'Skrýt podrobnosti',
		'Cela Singula'
	],
	[
		'Lore & Lyrics',
		'Rècit e parolas',
		'Récit et paroles',
		'Hintergrund & Text',
		'Récit et paroles',
		'Příběh a text',
		'Fabula et Verba'
	],
	[
		'Lyrics & Lore',
		'Parolas e rècit',
		'Paroles et récit',
		'Text & Hintergrund',
		'Paroles et récit',
		'Text a příběh',
		'Verba et Fabula'
	],
	[
		'Hide Lyrics & Lore',
		'Amagar parolas e rècit',
		'Masquer paroles et récit',
		'Text & Hintergrund ausblenden',
		'Masquer paroles et récit',
		'Skrýt text a příběh',
		'Cela Verba et Fabulam'
	],
	[
		'In-Universe Lore Note',
		'Nòta narrativa de l’univèrs',
		'Note narrative de l’univers',
		'Erzählnotiz aus dem Universum',
		'Note narrative de l’univers',
		'Příběhová poznámka ze světa',
		'Nota Fabulae'
	],
	[
		'Canonical Lore Note',
		'Nòta narrativa canonica',
		'Note narrative officielle',
		'Kanonische Erzählnotiz',
		'Note narrative officielle',
		'Kanonická příběhová poznámka',
		'Nota Canonica Fabulae'
	],
	[
		'Archival Liner Note',
		'Nòta d’archiu del libret',
		'Note d’archive du livret',
		'Archiv-Begleitnotiz',
		'Note d’archive du livret',
		'Archivní poznámka bookletu',
		'Nota Tabularii'
	],
	[
		'Explore studio originals, early demos, alternate mixes, and live concert recordings of this song across the catalog.',
		'Exploratz las versions originalas d’estúdio, las primièras maquetas, los mesclatges alternatius e los enregistraments en concèrt d’aquesta cançon dins tot lo catalòg.',
		'Explorez les originaux studio, les premières maquettes, les mixages alternatifs et les enregistrements en concert de cette chanson à travers le catalogue.',
		'Entdecken Sie Studio-Originale, frühe Demos, alternative Abmischungen und Live-Konzertaufnahmen dieses Liedes im gesamten Katalog.',
		'Explorez les originaux studio, les premières maquettes, les mixages alternatifs et les enregistrements en concert de cette chanson à travers le catalogue.',
		'Prozkoumejte studiové originály, raná dema, alternativní mixy a živé koncertní nahrávky této písně napříč katalogem.',
		'Inspice exemplaria prima, rudimenta, mixturas varias et acta concentuum huius carminis per totum indicem.'
	],
	[
		'Compare studio masters, demos, remixes, and live concert performances of this song across the Engine Room Records catalog.',
		'Comparatz los masters d’estúdio, las maquetas, los remesclatges e las interpretacions en concèrt d’aquesta cançon dins lo catalòg d’Engine Room Records.',
		'Comparez les masters studio, maquettes, remix et prestations en concert de cette chanson dans le catalogue d’Engine Room Records.',
		'Vergleichen Sie Studio-Master, Demos, Remixe und Live-Auftritte dieses Liedes im gesamten Katalog von Engine Room Records.',
		'Comparez les masters studio, maquettes, remix et prestations en concert de cette chanson dans le catalogue d’Engine Room Records.',
		'Porovnejte studiové mastery, dema, remixy a živá koncertní vystoupení této písně v katalogu Engine Room Records.',
		'Confer exemplaria officinae, rudimenta et concentus vivos huius carminis per indicem Engine Room Records.'
	],
	[
		'Compare studio masters, early demos, alternate mixes, and live concert performances.',
		'Comparatz los masters d’estúdio, las primièras maquetas, los mesclatges alternatius e los concèrts.',
		'Comparez les masters studio, les premières maquettes, les mixages alternatifs et les concerts.',
		'Vergleichen Sie Studio-Master, frühe Demos, alternative Mixe und Live-Konzerte.',
		'Comparez les masters studio, les premières maquettes, les mixages alternatifs et les concerts.',
		'Porovnejte studiové mastery, raná dema, alternativní mixy a živé koncerty.',
		'Confer exemplaria officinae, rudimenta, mixturas et concentus vivos.'
	],
	[
		'❚❚ Playing',
		'❚❚ En lectura',
		'❚❚ En lecture',
		'❚❚ Läuft',
		'❚❚ En lecture',
		'❚❚ Hraje',
		'❚❚ Canit'
	],
	[
		'🔗 Same Audio Playing',
		'🔗 Meteissa pista en lectura',
		'🔗 Même audio en lecture',
		'🔗 Gleiche Aufnahme läuft',
		'🔗 Même audio en lecture',
		'🔗 Stejná nahrávka hraje',
		'🔗 Idem Sonus Canit'
	],
	['▶ Play', '▶ Escotar', '▶ Écouter', '▶ Abspielen', '▶ Écouter', '▶ Přehrát', '▶ Cane'],
	[
		'Official Lyrics',
		'Parolas oficialas',
		'Paroles officielles',
		'Offizieller Liedtext',
		'Paroles officielles',
		'Oficiální text písně',
		'Verba Publica'
	],
	[
		'Official Song Lyrics',
		'Parolas oficialas de la cançon',
		'Paroles officielles de la chanson',
		'Offizieller Liedtext',
		'Paroles officielles de la chanson',
		'Oficiální text písně',
		'Verba Publica Carminis'
	],
	[
		'Synchronized Lyrics',
		'Parolas sincronizadas',
		'Paroles synchronisées',
		'Synchronisierter Liedtext',
		'Paroles synchronisées',
		'Synchronizovaný text',
		'Verba Synchrona'
	],
	[
		'Live Karaoke Sync',
		'Sincronizacion en dirècte',
		'Synchronisation en direct',
		'Live-Textsynchronisation',
		'Synchronisation en direct',
		'Živá synchronizace textu',
		'Concentus Vivus'
	],
	[
		'No lyrics manifest filed for this recording. Enjoy the music!',
		'Cap de tèxte de parolas enregistrat per aquesta pèça. Bona escota !',
		' Aucune parole consignée pour cet enregistrement. Bonne écoute !',
		'Für diese Aufnahme liegt kein Liedtext vor. Viel Freude beim Hören!',
		'Aucune parole consignée pour cet enregistrement. Bonne écoute !',
		'Pro tuto nahrávku není evidován žádný text. Příjemný poslech!',
		'Nulla verba huic carmini adscripta sunt. Fruere musica!'
	],
	[
		'Written by Michael P. Ragsdale • Licensed under CC BY-SA 4.0',
		'Escrich per Michael P. Ragsdale • Jos licéncia CC BY-SA 4.0',
		'Écrit par Michael P. Ragsdale • Sous licence CC BY-SA 4.0',
		'Geschrieben von Michael P. Ragsdale • Lizenziert unter CC BY-SA 4.0',
		'Écrit par Michael P. Ragsdale • Sous licence CC BY-SA 4.0',
		'Napsal Michael P. Ragsdale • Licencováno pod CC BY-SA 4.0',
		'Scriptum a Michael P. Ragsdale • Sub licentia CC BY-SA 4.0'
	],
	[
		'Synced Sing-Along',
		'Cant sincronizat',
		'Chant synchronisé',
		'Synchron-Mitsingen',
		'Chant synchronisé',
		'Synchronizovaný zpěv',
		'Verba Synchrona'
	],
	[
		'Full Lyric Sheet',
		'Fuèlh complet de parolas',
		'Feuille complète des paroles',
		'Vollständiger Liedtext',
		'Feuille complète des paroles',
		'Celý text písně',
		'Pagina Integra Verborum'
	],
	[
		'Full-Screen Stage',
		'Scèna plen ecran',
		'Scène plein écran',
		'Vollbild-Bühne',
		'Scène plein écran',
		'Celá obrazovka (Jeviště)',
		'Scaena Plena'
	],
	[
		'Open Time-Synced Sing-Along',
		'Dobrir lo cant sincronizat',
		'Ouvrir le chant synchronisé',
		'Synchronisiertes Mitsingen öffnen',
		'Ouvrir le chant synchronisé',
		'Otevřít synchronizovaný text',
		'Aperi Verba Synchrona'
	],
	[
		'▶ Play Free Sample & Read Official Studio Lyrics',
		'▶ Escotar l’extrach gratuit e legir las parolas oficialas d’estúdio',
		'▶ Écouter l’extrait gratuit et lire les paroles studio officielles',
		'▶ Kostenlos anhören & offiziellen Studio-Liedtext lesen',
		'▶ Écouter l’extrait gratuit et lire les paroles studio officielles',
		'▶ Přehrát ukázku zdarma a číst oficiální studiový text',
		'▶ Audi Exemplar Gratuitum et Lege Verba Officinae'
	],
	[
		'3-Line Sing-Along Focus',
		'Fòcus de cant sus 3 linhas',
		'Aperçu chant sur 3 lignes',
		'3-Zeilen-Mitsingfokus',
		'Aperçu chant sur 3 lignes',
		'Třířádkový přehled zpěvu',
		'Conspectus Trium Versuum'
	],
	[
		'Click any line to sing along from that moment',
		'Clicatz sus una linha per cantar a partir d’aquel moment',
		'Cliquez sur une ligne pour chanter à partir de ce moment',
		'Klicken Sie auf eine Zeile, um ab dieser Stelle mitzusingen',
		'Cliquez sur une ligne pour chanter à partir de ce moment',
		'Kliknutím na libovolný řádek spustíte zpěv od daného místa',
		'Preme quemlibet versum ut ab illo puncto concinas'
	],
	[
		'♪ Press Play or click any line below to start singing along',
		'♪ Quichatz Lectura o clicatz sus una linha çai-jos per començar a cantar',
		'♪ Appuyez sur Lecture ou cliquez sur une ligne ci-dessous pour commencer à chanter',
		'♪ Drücken Sie Abspielen oder klicken Sie unten auf eine Zeile, um mitzusingen',
		'♪ Appuyez sur Lecture ou cliquez sur une ligne ci-dessous pour commencer à chanter',
		'♪ Stiskněte Přehrát nebo klikněte na řádek níže a začněte zpívat',
		'♪ Preme Cane aut quemlibet versum infra ut concinere incipias'
	],
	[
		'Full Album Tracklist',
		'Lista completa de l’album',
		'Liste complète de l’album',
		'Vollständige Album-Titelliste',
		'Liste complète de l’album',
		'Celý seznam skladeb alba',
		'Index Integer Albi'
	],
	[
		'Watch the Story Unfold Alongside the Song',
		'Agachatz l’istòria se desplegar al ritme de la cançon',
		'Regardez l’histoire se déployer au fil de la chanson',
		'Erleben Sie die Geschichte Bild für Bild zum Lied',
		'Regardez l’histoire se déployer au fil de la chanson',
		'Sledujte příběh rozvíjející se v rytmu písně',
		'Specta Fabulam cum Carmine Procedentem'
	],
	[
		'Click any scene below to launch the full-screen Story Cinema Stage at that exact musical turning point, complete with synchronized sing-along lyrics.',
		'Clicatz sus quina scèna que siá çai-jos per dobrir lo Cinèma Narratiu en plen ecran a aquel moment musical exacte, amb las parolas sincronizadas.',
		'Cliquez sur n’importe quelle scène ci-dessous pour lancer le Cinéma Narratif plein écran à ce moment musical précis, avec paroles synchronisées.',
		'Klicken Sie unten auf eine beliebige Szene, um die Vollbild-Bühne des Story-Kinos genau an diesem musikalischen Wendepunkt samt synchronisiertem Liedtext zu starten.',
		'Cliquez sur n’importe quelle scène ci-dessous pour lancer le Cinéma Narratif plein écran à ce moment musical précis, avec paroles synchronisées.',
		'Kliknutím na libovolnou scénu níže otevřete celoobrazovkové Příběhové kino přesně v daném hudebním okamžiku včetně synchronizovaného textu.',
		'Preme quamlibet scaenam infra ut Theatrum Fabularum plenum ab illo ipso momento musico cum verbis synchronis aperias.'
	],
	[
		'▶ Launch Full-Screen Story Cinema',
		'▶ Lançar lo Cinèma Narratiu en plen ecran',
		'▶ Lancer le Cinéma Narratif plein écran',
		'▶ Vollbild-Story-Kino starten',
		'▶ Lancer le Cinéma Narratif plein écran',
		'▶ Spustit Příběhové kino na celou obrazovku',
		'▶ Aperi Theatrum Fabularum Plenum'
	],
	[
		'Song Story & Lore Context',
		'Istòria de la cançon e contèxte narratiu',
		'Histoire de la chanson et contexte narratif',
		'Liedgeschichte & Erzählkontext',
		'Histoire de la chanson et contexte narratif',
		'Příběh písně a dějové souvislosti',
		'Historia Carminis et Contextus Fabulae'
	],
	[
		'Connected Books & Lore Archives',
		'Libres ligats e archius narratius',
		'Livres associés et archives narratives',
		'Verbundene Bücher & Erzählarchive',
		'Livres associés et archives narratives',
		'Propojené knihy a příběhové archivy',
		'Libri Coniuncti et Tabularia Fabularum'
	],
	[
		'Featured in Story Playlists',
		'Presenta dins las listas narrativas',
		'Présente dans les listes narratives',
		'Enthalten in Story-Wiedergabelisten',
		'Présente dans les listes narratives',
		'Zařazeno v příběhových seznamech',
		'In Ordinibus Fabularum Inclusum'
	],
	[
		'Featured in Curated Story Playlists',
		'Present dins las listas narrativas',
		'Présent dans les listes narratives',
		'Enthalten in kuratierten Story-Wiedergabelisten',
		'Présent dans les listes narratives',
		'Zařazeno v kurátorských příběhových seznamech',
		'In Ordinibus Fabularum Selectis'
	],
	[
		'All Playlists →',
		'Totas las listas →',
		'Toutes les listes →',
		'Alle Wiedergabelisten →',
		'Toutes les listes →',
		'Všechny seznamy →',
		'Omnes Ordines →'
	],
	[
		'From the Same Story Era',
		'De la meteissa epòca narrativa',
		'De la même époque narrative',
		'Aus derselben Handlungsära',
		'De la même époque narrative',
		'Ze stejného příběhového období',
		'Ex Eadem Aetate Fabulae'
	],
	[
		'Contemporary releases from fellow bands across the RaggieSoft timeline',
		'Sortidas contemporanèas d’autres grops a travèrs la cronologia RaggieSoft',
		'Parutions contemporaines d’autres groupes à travers la chronologie RaggieSoft',
		'Zeitgenössische Veröffentlichungen befreundeter Bands auf der RaggieSoft-Zeitlinie',
		'Parutions contemporaines d’autres groupes à travers la chronologie RaggieSoft',
		'Současná vydání spřízněných kapel napříč časovou osou RaggieSoft',
		'Alba eiusdem temporis ab aliis gregibus per seriem RaggieSoft edita'
	],
	[
		'Explore Timeline →',
		'Explorar la cronologia →',
		'Explorer la chronologie →',
		'Zeitlinie entdecken →',
		'Explorer la chronologie →',
		'Prozkoumat časovou osu →',
		'Percurre Temporum Ordinem →'
	],
	[
		'Explore contemporary releases across the Engine Room Records story timeline',
		'Exploratz las sortidas contemporanèas a travèrs la cronologia narrativa d’Engine Room Records',
		'Explorez les parutions contemporaines à travers la chronologie narrative d’Engine Room Records',
		'Entdecken Sie zeitgenössische Veröffentlichungen auf der Erzählzeitlinie von Engine Room Records',
		'Explorez les parutions contemporaines à travers la chronologie narrative d’Engine Room Records',
		'Prozkoumejte dobová vydání napříč příběhovou časovou osou Engine Room Records',
		'Inspice editiones coaevas per ordinem temporum Engine Room Records'
	],
	[
		'Full Label Timeline →',
		'Cronologia completa del labèl →',
		'Chronologie complète de l’étiquette →',
		'Gesamte Label-Zeitlinie →',
		'Chronologie complète du label →',
		'Celá časová osa vydavatelství →',
		'Ordo Integer Officinae →'
	],
	[
		'Explore Fellow Label Artists',
		'Descobrir los autres artistas del labèl',
		'Découvrir les autres artistes de l’étiquette',
		'Weitere Künstler des Labels entdecken',
		'Découvrir les autres artistes du label',
		'Další kapely vydavatelství',
		'Inspice Ceteros Greges Officinae'
	],
	[
		'Share this direct album link with friends, including full lyrics, story notes, and social preview artwork.',
		'Partatjatz aqueste ligam dirècte d’album amb vòstres amics, amb parolas completas, nòtas narrativas e illustracion d’apercebut.',
		'Partagez ce lien direct d’album avec vos amis, incluant paroles complètes, notes narratives et visuel d’aperçu.',
		'Teilen Sie diesen direkten Albumlink mit Freunden — inklusive vollständiger Liedtexte, Hintergrundnotizen und Vorschaubild.',
		'Partagez ce lien direct d’album avec vos amis, incluant paroles complètes, notes narratives et visuel d’aperçu.',
		'Sdílejte tento přímý odkaz na album s přáteli — včetně všech textů, příběhových poznámek a náhledového obalu.',
		'Partire hunc nexum albi cum amicis, cum verbis integris, notis fabulae et imagine praevisa.'
	],
	[
		"Share this song's page or send a Direct Stage View link that opens straight into the full-screen Story Cinema slideshow & sing-along lyrics.",
		'Partatjatz la pagina d’aquesta cançon o mandatz un ligam dirècte en Vista Scèna que dobrís lo diaporama Cinèma Narratiu e las parolas sincronizadas en plen ecran.',
		'Partagez la page de cette chanson ou envoyez un lien direct en Mode Scène qui ouvre immédiatement le diaporama Cinéma Narratif et les paroles synchronisées en plein écran.',
		'Teilen Sie diese Liedseite oder senden Sie einen direkten Bühnenansicht-Link, der sofort das Vollbild-Story-Kino mit synchronisiertem Liedtext öffnet.',
		'Partagez la page de cette chanson ou envoyez un lien direct en Mode Scène qui ouvre immédiatement le diaporama Cinéma Narratif et les paroles synchronisées en plein écran.',
		'Sdílejte stránku této písně nebo pošlete přímý odkaz do Jevištního zobrazení, který rovnou otevře celoobrazovkové Příběhové kino se synchronizovaným textem.',
		'Partire paginam huius carminis aut mitte nexum Scaenae Directae qui statim Theatrum Fabularum plenum et verba synchrona aperit.'
	],

	// Playlists Index & Playlist Detail Pages
	[
		'Connected to The Ocean View Archives',
		'Ligat a Ocean View Archives',
		'Relié à Ocean View Archives',
		'Verbunden mit den Ocean View Archives',
		'Relié à Ocean View Archives',
		'Propojeno s Ocean View Archives',
		'Coniunctum cum Ocean View Archives'
	],
	[
		'Curated by the bands of Engine Room Records • Linked directly to novels & lore',
		' Concebut pels grops d’Engine Room Records • Ligat dirèctament als romans e al rècit',
		'Conçu par les groupes d’Engine Room Records • Relié directement aux romans et au récit',
		'Kuratiert von den Bands von Engine Room Records • Direkt mit Romanen & Hintergrundgeschichten verknüpft',
		'Conçu par les groupes d’Engine Room Records • Relié directement aux romans et au récit',
		'Sestaveno kapelami Engine Room Records • Přímo propojeno s romány a příběhy',
		'Ordinatum a gregibus Engine Room Records • Cum libris et fabulis coniunctum'
	],
	[
		'Open Story Page →',
		'Dobrir la pagina de l’istòria →',
		'Ouvrir la page du récit →',
		'Geschichtsseite öffnen →',
		'Ouvrir la page du récit →',
		'Otevřít stránku příběhu →',
		'Aperi Paginam Fabulae →'
	],
	[
		'View Chapter-by-Chapter Breakdown',
		'Veire lo detalh capítol per capítol',
		'Voir le détail chapitre par chapitre',
		'Kapitelweise Aufschlüsselung ansehen',
		'Voir le détail chapitre par chapitre',
		'Zobrazit rozpis po kapitolách',
		'Vide Ordinem per Capita'
	],
	[
		'Read the Companion Novel & Band Lore',
		'Legir lo roman ligat e l’istòria del grop',
		'Lire le roman associé et l’histoire du groupe',
		'Begleitroman & Bandgeschichte lesen',
		'Lire le roman associé et l’histoire du groupe',
		'Číst doprovodný román a historii kapely',
		'Lege Librum Comitem et Historiam Gregis'
	],
	[
		'Explore Official Sonic Architecture & Band Lore',
		'Explorar l’arquitectura sonòra oficiala e l’istòria del grop',
		'Explorer l’architecture sonore officielle et l’histoire du groupe',
		'Offizielle Klangarchitektur & Bandgeschichte entdecken',
		'Explorer l’architecture sonore officielle et l’histoire du groupe',
		'Prozkoumat oficiální zvukovou architekturu a historii kapely',
		'Inspice Architecturam Sonoram et Historiam Gregis'
	],
	[
		'Official Companion Novel & Band Lore Archive',
		'Roman oficial ligat e archiu istoric del grop',
		'Roman officiel associé et archives du groupe',
		'Offizieller Begleitroman & Band-Archiv',
		'Roman officiel associé et archives du groupe',
		'Oficiální doprovodný román a archiv kapely',
		'Liber Comes Publicus et Tabularium Gregis'
	],
	[
		'📚 Read Book on Ocean View Archives',
		'📚 Legir lo libre sus Ocean View Archives',
		'📚 Lire le livre sur Ocean View Archives',
		'📚 Buch in den Ocean View Archives lesen',
		'📚 Lire le livre sur Ocean View Archives',
		'📚 Číst knihu na Ocean View Archives',
		'📚 Lege Librum in Ocean View Archives'
	],
	[
		'🎸 Official Stardust Engine Lore Page',
		'🎸 Pagina oficiala de The Stardust Engine',
		'🎸 Page officielle de The Stardust Engine',
		'🎸 Offizielle Archivseite von The Stardust Engine',
		'🎸 Page officielle de The Stardust Engine',
		'🎸 Oficiální stránka příběhu The Stardust Engine',
		'🎸 Pagina Publica The Stardust Engine'
	],
	[
		'RaggieSoft Hub Reader',
		'Lector RaggieSoft',
		'Lecteur RaggieSoft',
		'RaggieSoft-Leser',
		'Lecteur RaggieSoft',
		'Čtečka RaggieSoft',
		'Lector RaggieSoft'
	],
	[
		'Ad Astra Lore Archive',
		'Archiu narratiu Ad Astra',
		'Archives narratives Ad Astra',
		'Ad-Astra-Erzählarchiv',
		'Archives narratives Ad Astra',
		'Příběhový archiv Ad Astra',
		'Tabularium Fabulae Ad Astra'
	],
	[
		'📖 Read Scene ↗',
		'📖 Legir la scèna ↗',
		'📖 Lire la scène ↗',
		'📖 Szene lesen ↗',
		'📖 Lire la scène ↗',
		'📖 Číst scénu ↗',
		'📖 Lege Scaenam ↗'
	],
	[
		'Saved automatically in your browser • Add songs from any album or search below',
		'Gardat automaticament dins vòstre navigador • Apondètz de cançons dempuèi quin album que siá o cercatz çai-jos',
		'Enregistré automatiquement dans votre navigateur • Ajoutez des chansons depuis n’importe quel album ou cherchez ci-dessous',
		'Automatisch in Ihrem Browser gespeichert • Fügen Sie Lieder von jedem Album hinzu oder suchen Sie unten',
		'Enregistré automatiquement dans votre navigateur • Ajoutez des chansons depuis n’importe quel album ou cherchez ci-dessous',
		'Automaticky uloženo ve vašem prohlížeči • Přidejte písně z libovolného alba nebo vyhledejte níže',
		'Sponte in navigatro servatum • Adde carmina ex quolibet albo aut quaere infra'
	],
	[
		'Description / Liner Notes (Optional)',
		'Descripcion / Nòtas de libret (Opcional)',
		'Description / Notes de livret (Facultatif)',
		'Beschreibung / Begleitnotizen (Optional)',
		'Description / Notes de livret (Facultatif)',
		'Popis / Poznámky (Volitelné)',
		'Descriptio / Commentarii (Libere)'
	],
	[
		'Notes / Description (Optional)',
		'Nòtas / Descripcion (Opcional)',
		'Notes / Description (Facultatif)',
		'Notizen / Beschreibung (Optional)',
		'Notes / Description (Facultatif)',
		'Poznámky / Popis (Volitelné)',
		'Notae / Descriptio (Libere)'
	],
	[
		'Custom Playlist',
		'Lista personalizada',
		'Liste personnalisée',
		'Eigene Wiedergabeliste',
		'Liste personnalisée',
		'Vlastní seznam skladeb',
		'Ordo Proprius'
	],
	[
		'This playlist is empty. Search the catalog below to add songs!',
		'Aquesta lista es voida. Cercatz dins lo catalòg çai-jos per i apondre de cançons !',
		'Cette liste est vide. Cherchez dans le catalogue ci-dessous pour y ajouter des chansons !',
		'Diese Wiedergabeliste ist noch leer. Durchsuchen Sie unten den Katalog, um Lieder hinzuzufügen!',
		'Cette liste est vide. Cherchez dans le catalogue ci-dessous pour y ajouter des chansons !',
		'Tento seznam je prázdný. Vyhledejte písně v katalogu níže a přidejte je!',
		'Hic ordo vacuus est. Quaere carmina in indice infra ut addas!'
	],
	[
		'Chapter-by-Chapter Soundtrack',
		'Banda sonòra capítol per capítol',
		'Bande sonore chapitre par chapitre',
		'Kapitelweiser Soundtrack',
		'Bande sonore chapitre par chapitre',
		'Soundtrack kapitolu po kapitole',
		'Concentus per Singula Capita'
	],
	[
		'Track-by-Track Evolution & Lore',
		'Evolucion e rècit cançon per cançon',
		'Évolution et récit piste par piste',
		'Entwicklung & Hintergrund Lied für Lied',
		'Évolution et récit piste par piste',
		'Vývoj a příběh skladbu po skladbě',
		'Progressus et Fabula per Singula Carmina'
	],
	[
		'Interconnected RaggieSoft Universe',
		'Univèrs interconnectat RaggieSoft',
		'Univers interconnecté RaggieSoft',
		'Vernetztes RaggieSoft-Universum',
		'Univers interconnecté RaggieSoft',
		'Propojený svět RaggieSoft',
		'Orbis Coniunctus RaggieSoft'
	],
	[
		'Where Characters Encounter This Story',
		'Ont los personatges crosan aquesta istòria',
		'Où les personnages croisent ce récit',
		'Wo Figuren dieser Geschichte begegnen',
		'Où les personnages croisent ce récit',
		'Kde se postavy setkávají s tímto příběhem',
		'Ubi Personae Huic Fabulae Occurrunt'
	],
	[
		'Explore Connected Story',
		'Explorar l’istòria ligada',
		'Explorer le récit associé',
		'Verbundene Geschichte entdecken',
		'Explorer le récit associé',
		'Prozkoumat propojený příběh',
		'Inspice Fabulam Coniunctam'
	],

	// Radio Page & Broadcast Reality Checks
	[
		'On Air • Broadcasting',
		'En onda • En difusion',
		'En ondes • En diffusion',
		'Auf Sendung • Übertragung läuft',
		'À l’antenne • En diffusion',
		'Ve vysílání • Živý proud',
		'In Aere • Emittitur'
	],
	[
		'Station Ready',
		'Estacion prèsta',
		'Station prête',
		'Sender bereit',
		'Station prête',
		'Stanice připravena',
		'Statio Parata'
	],
	['Day', 'Jorn', 'Jour', 'Tag', 'Jour', 'Den', 'Dies'],
	['Days', 'Jorns', 'Jours', 'Tage', 'Jours', 'Dny', 'Dies'],
	['Hour', 'Ora', 'Heure', 'Stunde', 'Heure', 'Hodina', 'Hora'],
	['Hours', 'Oras', 'Heures', 'Stunden', 'Heures', 'Hodiny', 'Horae'],
	['Minute', 'Minuta', 'Minute', 'Minute', 'Minute', 'Minuta', 'Minutum'],
	['Minutes', 'Minutas', 'Minutes', 'Minuten', 'Minutes', 'Minuty', 'Minuta'],
	[
		'Reality Check:',
		'Punt de repèri :',
		'Ordre de grandeur :',
		'Zum Vergleich:',
		'Ordre de grandeur :',
		'Pro představu:',
		'Comparatio:'
	],
	[
		'Shorter than a typical band rehearsal in the Blacksburg warehouse.',
		'Mai cort qu’una repeticion tipica del grop dins l’entrepaus de Blacksburg.',
		'Plus court qu’une répétition habituelle du groupe dans l’entrepôt de Blacksburg.',
		'Kürzer als eine typische Bandprobe im Lagerhaus von Blacksburg.',
		'Plus court qu’une répétition habituelle du groupe dans l’entrepôt de Blacksburg.',
		'Kratší než běžná zkouška kapely ve skladu v Blacksburgu.',
		'Brevius quam solita exercitatio gregis in horreo Blacksburgensi.'
	],
	[
		'Roughly the time it takes to drive the classic tour van from Blacksburg to Richmond.',
		'A pauc près lo temps que cal per menar lo fourgon de virada de Blacksburg a Richmond.',
		'À peu près le temps qu’il faut pour conduire la fourgonnette de tournée de Blacksburg à Richmond.',
		'Ungefähr die Fahrzeit mit dem klassischen Tourbus von Blacksburg nach Richmond.',
		'À peu près le temps qu’il faut pour conduire le van de tournée de Blacksburg à Richmond.',
		'Zhruba doba jízdy klasickou koncertní dodávkou z Blacksburgu do Richmondu.',
		'Fere idem tempus ac iter vehiculo gregis a Blacksburg usque ad Richmond.'
	],
	[
		'Long enough to survive a grueling, non-stop overnight haul from Virginia to Chicago.',
		'Prou long per acompanhar un viatge de nuèch sens pausa de Virgínia fins a Chicago.',
		'Assez long pour tenir toute une route de nuit sans escale de la Virginie jusqu’à Chicago.',
		'Lang genug für eine durchgehende Nachtfahrt auf Tour von Virginia nach Chicago.',
		'Assez long pour tenir toute une route de nuit sans escale de la Virginie jusqu’à Chicago.',
		'Dost dlouhé na noční přejezd bez zastávky z Virginie až do Chicaga.',
		'Satis longum ad iter nocturnum perpetuum a Virginia usque ad Chicagiam.'
	],
	[
		"Longer than the world's longest commercial non-stop flight from New York to Singapore (18 hours and 40 minutes).",
		'Mai long que lo vòl comercial sens escala mai long del mond, de Nòva York a Singapor (18 oras e 40 minutas).',
		'Plus long que le plus long vol commercial sans escale au monde, de New York à Singapour (18 heures et 40 minutes).',
		'Länger als der längste Nonstop-Linienflug der Welt von New York nach Singapur (18 Stunden und 40 Minuten).',
		'Plus long que le plus long vol commercial sans escale au monde, de New York à Singapour (18 heures et 40 minutes).',
		'Delší než nejdelší přímý komerční let na světě z New Yorku do Singapuru (18 hodin a 40 minut).',
		'Longius quam longissimus volatus sine mora ab urbe Novo Eboraco ad Singapuram (XVIII horae et XL minuta).'
	],
	[
		'Longer than the Apollo 11 astronauts spent in lunar orbit during the 1969 moon landing.',
		'Mai long que lo temps passat en orbita lunara pels astronautas d’Apollo 11 en 1969.',
		'Plus long que le séjour en orbite lunaire des astronautes d’Apollo 11 lors de l’alunissage de 1969.',
		'Länger als die Zeit der Apollo-11-Astronauten in der Mondumlaufbahn bei der Mondlandung 1969.',
		'Plus long que le séjour en orbite lunaire des astronautes d’Apollo 11 lors de l’alunissage de 1969.',
		'Delší než doba, kterou astronauti Apolla 11 strávili na oběžné dráze Měsíce v roce 1969.',
		'Longius quam tempus quod nautae siderales Apollinis XI anno MCMLXIX circum Lunam egerunt.'
	],
	[
		'A continuous transmission rivaling a deep-space orbital deployment.',
		'Una transmission continua digna d’una mission orbitala dins l’espaci prigond.',
		'Une transmission continue digne d’un déploiement orbital dans l’espace lointain.',
		'Eine durchgehende Übertragung wie auf einer Langzeitmission im tiefen Weltraum.',
		'Une transmission continue digne d’un déploiement orbital dans l’espace lointain.',
		'Nepřetržité vysílání srovnatelné s výpravou do hlubokého vesmíru.',
		'Emissio perpetua navigationi per altum caelum par.'
	],
	[
		'Curated across all studio albums, rock operas, live arena concerts & soundtracks',
		'Seleccionat a travèrs totes los albums d’estúdio, opèras rock, concèrts e bandas originalas',
		'Sélectionné à travers tous les albums studio, opéras rock, concerts et bandes originales',
		'Kuratiert aus allen Studioalben, Rockopern, Live-Konzerten & Soundtracks',
		'Sélectionné à travers tous les albums studio, opéras rock, concerts et bandes originales',
		'Vybráno ze všech studiových alb, rockových oper, živých koncertů a soundtracků',
		'Selectum ex omnibus albis officinae, operis musicis, concentibus vivis et musica scaenica'
	],
	[
		'Now Playing on Radio',
		'En lectura sus la ràdio',
		'En cours sur la radio',
		'Läuft gerade im Radio',
		'En cours sur la radio',
		'Právě hraje v rádiu',
		'Nunc in Radio Canit'
	],
	[
		'Queued First on Radio',
		'Primièr dins la fila ràdio',
		'Premier dans la file radio',
		'Als Erstes im Radio eingereiht',
		'Premier dans la file radio',
		'Připraveno jako první v rádiu',
		'Primum in Ordine Radiophonico'
	],
	[
		'Whenever the radio shuffler lands on one of these narrative works, it locks in the entire rock opera from Track 1 to the finale so the story is never broken apart.',
		'Cada còp que la mescla ràdio tomba sus una d’aquestas òbras narrativas, manten l’opèra rock entièr de la pèça 1 fins al final per que l’istòria siá pas jamai copada.',
		'Chaque fois que le mélangeur radio tombe sur l’une de ces œuvres narratives, il verrouille l’opéra rock complet de la piste 1 jusqu’au final afin que l’histoire ne soit jamais fragmentée.',
		'Sobald die Zufallswiedergabe auf eines dieser Erzählwerke trifft, spielt das Radio die gesamte Rockoper lückenlos von Titel 1 bis zum Finale, damit die Geschichte niemals zerrissen wird.',
		'Chaque fois que le mélangeur radio tombe sur l’une de ces œuvres narratives, il verrouille l’opéra rock complet de la piste 1 jusqu’au final afin que l’histoire ne soit jamais fragmentée.',
		'Kdykoli náhodný výběr rádia narazí na některé z těchto příběhových děl, uzamkne celou rockovou operu od první skladby až do finále, aby se příběh nikdy nepřerušil.',
		'Quotiens sors radiophonica in unum ex his operibus incidit, totam operam a primo carmine usque ad finem continet ne fabula umquam rumpatur.'
	],
	[
		'Multi-Album Rock Opera Series',
		'Sèria d’opèras rock multi-albums',
		'Série d’opéras rock multi-albums',
		'Mehrteilige Rockopern-Reihe',
		'Série d’opéras rock multi-albums',
		'Vícedílná série rockových oper',
		'Series Operarum Plurium Alborum'
	],
	[
		'Full Rock Opera',
		'Opèra Rock complet',
		'Opéra rock complet',
		'Vollständige Rockoper',
		'Opéra rock complet',
		'Celá rocková opera',
		'Opera Musica Integra'
	],
	[
		'Unbroken Playback Order:',
		'Òrdre de lectura continú :',
		'Ordre de lecture continu :',
		'Ununterbrochene Reihenfolge:',
		'Ordre de lecture continu :',
		'Nepřerušené pořadí přehrávání:',
		'Ordo Perpetuus:'
	],
	[
		'Click any track below to tune the broadcast directly to that moment in the shuffled schedule',
		'Clicatz sus quina pèça que siá çai-jos per sintonizar l’emission dirèctament a aquel moment del programa',
		'Cliquez sur n’importe quelle piste ci-dessous pour syntoniser la diffusion directement à ce moment du programme',
		'Klicken Sie unten auf einen beliebigen Titel, um die Sendung direkt an diese Stelle des Programms zu schalten',
		'Cliquez sur n’importe quelle piste ci-dessous pour caler la diffusion directement à ce moment du programme',
		'Kliknutím na libovolnou skladbu níže přeladíte vysílání přímo na dané místo v programu',
		'Preme quodlibet carmen infra ut emissionem recta ad illum locum convertas'
	],

	// Player Drawer & Persistent Bar
	[
		'Liner Notes & Masters',
		'Libret e masters',
		'Livret et masters',
		'Begleittexte & Master',
		'Livret et masters',
		'Booklet a mastery',
		'Libellus et Exemplaria'
	],
	[
		'128kbps Preview Stream',
		'Flus d’escota 128 kbps',
		'Flux d’écoute 128 kbps',
		'128-kbps-Hörstream',
		'Flux d’écoute 128 kbps',
		'Poslechový proud 128 kbps',
		'Flumen Auditionis 128 kbps'
	],
	[
		'320kbps High-Quality Stream',
		'Flus Nauta Qualitat 320 kbps',
		'Flux Haute Qualité 320 kbps',
		'320-kbps-Hochqualitätsstream',
		'Flux Haute Qualité 320 kbps',
		'Vysoká kvalita 320 kbps',
		'Flumen Summae Qualitatis 320 kbps'
	],
	[
		'External music apps:',
		'Aplicacions musicalas extèrnas :',
		'Applications musicales externes :',
		'Externe Musik-Apps:',
		'Applications musicales externes :',
		'Externí hudební aplikace:',
		'Programmata Musica Externa:'
	],
	[
		'Shuffle: On',
		'Aleatòri : Actiu',
		'Aléatoire : Activé',
		'Zufall: Ein',
		'Aléatoire : Activé',
		'Náhodně: Zap.',
		'Sors: Activa'
	],
	['Shuffle', 'Aleatòri', 'Aléatoire', 'Zufall', 'Aléatoire', 'Náhodně', 'Sors'],
	[
		'Repeat: Off',
		'Repeticion : Non',
		'Répéter : Non',
		'Wiederholen: Aus',
		'Répéter : Non',
		'Opakovat: Vyp.',
		'Iteratio: Remota'
	],
	[
		'Repeat: Queue',
		'Repeticion : Fila',
		'Répéter : File',
		'Wiederholen: Liste',
		'Répéter : File',
		'Opakovat: Fronta',
		'Iteratio: Ordo'
	],
	[
		'Repeat: 1 Song',
		'Repeticion : 1 cançon',
		'Répéter : 1 chanson',
		'Wiederholen: 1 Lied',
		'Répéter : 1 chanson',
		'Opakovat: 1 píseň',
		'Iteratio: Unum'
	],
	['Quality', 'Qualitat', 'Qualité', 'Qualität', 'Qualité', 'Kvalita', 'Qualitas'],
	['Speed', 'Velocitat', 'Vitesse', 'Tempo', 'Vitesse', 'Rychlost', 'Celeritas'],
	['Sleep', 'Velha', 'Veille', 'Schlummer', 'Veille', 'Časovač', 'Somnus'],
	['Off', 'Non', 'Non', 'Aus', 'Non', 'Vyp.', 'Non'],
	[
		'Continuous Rock Opera Flow',
		'Flus continú d’opèra rock',
		'Flux continu d’opéra rock',
		'Nahtloser Rockopern-Fluss',
		'Flux continu d’opéra rock',
		'Plynulý tok rockové opery',
		'Cursus Perpetuus Operae'
	],
	[
		'Release Information & Sound Architecture',
		'Informacions de sortida e arquitectura sonòra',
		'Informations de parution et architecture sonore',
		'Veröffentlichungsdaten & Klangarchitektur',
		'Informations de parution et architecture sonore',
		'Informace o vydání a zvuková architektura',
		'Notitia Editionis et Architectura Soni'
	],
	[
		'In-Universe Release',
		'Sortida dins lo rècit',
		'Parution dans le récit',
		'Erzählinterne Veröffentlichung',
		'Parution dans le récit',
		'Vydání v příběhu',
		'Editio in Fabula'
	],
	[
		'Earth Release Year',
		'Annada de sortida',
		'Année de parution',
		'Erscheinungsjahr',
		'Année de parution',
		'Rok vydání',
		'Annus Editionis'
	],
	[
		'Standard Catalog',
		'Catalòg general',
		'Catalogue général',
		'Standardkatalog',
		'Catalogue général',
		'Základní katalog',
		'Index Communis'
	],
	['ISRC Code', 'Còde ISRC', 'Code ISRC', 'ISRC-Code', 'Code ISRC', 'Kód ISRC', 'Nota ISRC'],
	[
		'Pending Registration',
		'En espèra d’enregistrament',
		'En attente d’inscription',
		'Registrierung ausstehend',
		'En attente d’inscription',
		'Čeká na registraci',
		'Mox Inscribitur'
	],
	[
		'Master Quality Tier',
		'Nivèl del master',
		'Niveau du master',
		'Master-Qualitätsstufe',
		'Niveau du master',
		'Úroveň masteru',
		'Gradus Exemplaris'
	],
	[
		'Lossless Vault Master',
		'Master sens pèrda de la Vòuta',
		'Master sans perte des archives',
		'Verlustfreies Archiv-Master',
		'Master sans perte des archives',
		'Bezztrátový archivní master',
		'Exemplar Integrum Tabularii'
	],
	[
		'View Dedicated Album Page & Lore',
		'Veire la pagina dedicada de l’album e son rècit',
		'Voir la page dédiée de l’album et son récit',
		'Zur Albumseite mit Hintergrundgeschichte',
		'Voir la page dédiée de l’album et son récit',
		'Zobrazit stránku alba a příběh',
		'Vide Paginam Albi et Fabulam'
	],
	[
		'Support the Artist',
		'Sosténer l’artista',
		'Soutenir l’artiste',
		'Künstler unterstützen',
		'Soutenir l’artiste',
		'Podpořit autora',
		'Adiuva Artificem'
	],
	[
		'Keep Previewing',
		'Contunhar l’escota',
		'Continuer l’écoute',
		'Weiterhören',
		'Continuer l’écoute',
		'Pokračovat v poslechu',
		'Perge Audire'
	],
	[
		'Don’t remind me',
		'Me o remembrar pas mai',
		'Ne plus me le rappeler',
		'Nicht mehr erinnern',
		'Ne plus me le rappeler',
		'Už nepřipomínat',
		'Noli Iterum Monere'
	],
	[
		'Select any song or album to begin listening',
		'Causissètz quina cançon o quin album que siá per començar l’escota',
		'Sélectionnez une chanson ou un album pour commencer l’écoute',
		'Wählen Sie ein Lied oder Album, um mit dem Hören zu beginnen',
		'Sélectionnez une chanson ou un album pour commencer l’écoute',
		'Vyberte libovolnou píseň nebo album a začněte poslouchat',
		'Elige carmen aut album ut audire incipias'
	],
	[
		'Select a track',
		'Causissètz una pèça',
		'Sélectionnez une piste',
		'Titel auswählen',
		'Sélectionnez une piste',
		'Vyberte skladbu',
		'Elige Carmen'
	],
	[
		'Continue Listening →',
		'Reprene l’escota →',
		'Reprendre l’écoute →',
		'Weiterhören →',
		'Reprendre l’écoute →',
		'Pokračovat v poslechu →',
		'Perge Audire →'
	],
	[
		'Same Recording',
		'Meteis enregistrament',
		'Même enregistrement',
		'Gleiche Aufnahme',
		'Même enregistrement',
		'Stejná nahrávka',
		'Idem Sonus'
	],

	// Modals (`StoreButton`, `ShareSection`, `SearchFilterModal`, `OfflineAndVaultModal`, `LinerBookletModal`, `ListeningStageModal`, `settings`)
	[
		'Set Global Default',
		'Definir per defaut',
		'Définir par défaut',
		'Als Standard festlegen',
		'Définir par défaut',
		'Nastavit jako výchozí',
		'Constitue Solitum'
	],
	[
		'Select your preferred streaming app. We’ll remember it across all albums.',
		'Causissètz vòstra aplicacion d’escota preferida. La memorizarem sus totes los albums.',
		'Choisissez votre application d’écoute préférée. Nous la retiendrons sur tous les albums.',
		'Wählen Sie Ihre bevorzugte Musik-App. Wir merken sie uns für alle Alben.',
		'Choisissez votre application d’écoute préférée. Nous la retiendrons sur tous les albums.',
		'Vyberte svou oblíbenou hudební aplikaci. Zapamatujeme si ji pro všechna alba.',
		'Elige programma musicum dilectum. Per omnia alba memoria tenebitur.'
	],
	[
		'Share this release with friends and fellow listeners.',
		'Partatjatz aquesta sortida amb vòstres amics e d’autres escotaires.',
		'Partagez cette parution avec vos amis et d’autres auditeurs.',
		'Teilen Sie diese Veröffentlichung mit Freunden und Mithörern.',
		'Partagez cette parution avec vos amis et d’autres auditeurs.',
		'Sdílejte tuto nahrávku s přáteli a dalšími posluchači.',
		'Partire hoc opus cum amicis et auditoribus.'
	],
	[
		'Every link includes a widescreen social preview card, cover artwork, and one-click listening.',
		'Cada ligam inclutz una carta d’apercebut grand ecran, la pochette e l’escota en un clic.',
		'Chaque lien inclut une carte d’aperçu grand écran, la pochette et l’écoute en un clic.',
		'Jeder Link enthält eine Breitbild-Vorschaukarte, das Coverbild und Sofortwiedergabe mit einem Klick.',
		'Chaque lien inclut une carte d’aperçu grand écran, la pochette et l’écoute en un clic.',
		'Každý odkaz obsahuje širokoúhlou náhledovou kartu, obal alba a poslech jedním kliknutím.',
		'Omnis nexus tabulam praevisam latam, imaginem tegminis et auditionem uno ictu continet.'
	],
	[
		'Lyrics, story notes, credits & streaming apps',
		'Parolas, nòtas narrativas, crèdits e aplicacions musicalas',
		'Paroles, notes narratives, crédits et applications musicales',
		'Liedtexte, Hintergrundnotizen, Mitwirkende & Musik-Apps',
		'Paroles, notes narratives, crédits et applications musicales',
		'Texty, příběhové poznámky, autoři a hudební aplikace',
		'Verba, notae fabulae, auctores et programmata musica'
	],
	[
		'Direct Stage View (Story Cinema)',
		'Vista Scèna dirècta (Cinèma Narratiu)',
		'Mode Scène direct (Cinéma Narratif)',
		'Direkte Bühnenansicht (Story-Kino)',
		'Mode Scène direct (Cinéma Narratif)',
		'Přímé Jeviště (Příběhové kino)',
		'Conspectus Scaenae Directus (Theatrum)'
	],
	[
		'Direct Stage View',
		'Vista Scèna dirècta',
		'Mode Scène direct',
		'Direkte Bühnenansicht',
		'Mode Scène direct',
		'Přímé Jevištní zobrazení',
		'Conspectus Scaenae Directus'
	],
	[
		'Opens straight into the full-screen slideshow & lyrics',
		'Dobrís dirèctament lo diaporama e las parolas en plen ecran',
		'Ouvre directement le diaporama et les paroles en plein écran',
		'Öffnet direkt die Vollbild-Szenenschau & Liedtexte',
		'Ouvre directement le diaporama et les paroles en plein écran',
		'Otevře přímo celoobrazovkovou prezentaci scén a texty',
		'Recta in imagines plenas et verba aperit'
	],
	[
		'Opens straight into full-screen sing-along lyrics',
		'Dobrís dirèctament las parolas sincronizadas en plen ecran',
		'Ouvre directement les paroles synchronisées en plein écran',
		'Öffnet direkt den synchronisierten Vollbild-Liedtext',
		'Ouvre directement les paroles synchronisées en plein écran',
		'Otevře přímo synchronizované texty na celou obrazovku',
		'Recta in verba synchrona plena aperit'
	],
	[
		'✓ Copied!',
		'✓ Copiat !',
		'✓ Copié !',
		'✓ Kopiert!',
		'✓ Copié !',
		'✓ Zkopírováno!',
		'✓ Descriptum!'
	],
	[
		'Copy Stage URL',
		'Copiar l’URL Scèna',
		'Copier l’URL Scène',
		'Bühnen-URL kopieren',
		'Copier l’URL Scène',
		'Kopírovat URL Jeviště',
		'Describe Inscriptionem Scaenae'
	],
	[
		'Copy URL',
		'Copiar l’URL',
		'Copier l’URL',
		'URL kopieren',
		'Copier l’URL',
		'Kopírovat URL',
		'Describe Inscriptionem'
	],
	[
		'Copy Story Cinema Stage Link',
		'Copiar lo ligam Scèna Cinèma Narratiu',
		'Copier le lien Scène Cinéma Narratif',
		'Story-Kino-Bühnenlink kopieren',
		'Copier le lien Scène Cinéma Narratif',
		'Kopírovat odkaz na Jeviště Příběhového kina',
		'Describe Nexum Scaenae Theatri'
	],
	[
		'Copy Stage View Link',
		'Copiar lo ligam Vista Scèna',
		'Copier le lien Mode Scène',
		'Bühnenansicht-Link kopieren',
		'Copier le lien Mode Scène',
		'Kopírovat odkaz na Jevištní zobrazení',
		'Describe Nexum Conspectus Scaenae'
	],
	[
		'Link Copied!',
		'Ligam copiat !',
		'Lien copié !',
		'Link kopiert!',
		'Lien copié !',
		'Odkaz zkopírován!',
		'Nexus Descriptus!'
	],
	[
		'Copy Link',
		'Copiar lo ligam',
		'Copier le lien',
		'Link kopieren',
		'Copier le lien',
		'Kopírovat odkaz',
		'Describe Nexum'
	],
	[
		'Opens in Stage View',
		'Se dobrís en Vista Scèna',
		'S’ouvre en Mode Scène',
		'Öffnet in der Bühnenansicht',
		'S’ouvre en Mode Scène',
		'Otevře se v Jevištním zobrazení',
		'Aperitur in Scaena'
	],
	[
		'Social Preview',
		'Apercebut de partatge',
		'Aperçu de partage',
		'Vorschaukarte',
		'Aperçu de partage',
		'Náhled pro sdílení',
		'Imago Praevisa'
	],
	[
		'Opens full artist discography',
		'Dobrís la discografia completa de l’artista',
		'Ouvre la discographie complète de l’artiste',
		'Öffnet die gesamte Diskografie des Künstlers',
		'Ouvre la discographie complète de l’artiste',
		'Otevře kompletní diskografii interpreta',
		'Aperit totam discographiam artificis'
	],
	[
		'Discography View Filter',
		'Filtre d’afichatge de la discografia',
		'Filtre d’affichage de la discographie',
		'Diskografie-Ansichtsfilter',
		'Filtre d’affichage de la discographie',
		'Filtr zobrazení diskografie',
		'Colatorium Discographiae'
	],
	[
		'View Matching Releases →',
		'Veire las sortidas correspondentas →',
		'Voir les parutions correspondantes →',
		'Passende Veröffentlichungen anzeigen →',
		'Voir les parutions correspondantes →',
		'Zobrazit odpovídající vydání →',
		'Vide Editiones Congruentes →'
	],
	[
		'Apply & Show Results',
		'Aplicar e afichar los resultats',
		'Appliquer et afficher les résultats',
		'Anwenden & Ergebnisse zeigen',
		'Appliquer et afficher les résultats',
		'Použít a zobrazit výsledky',
		'Adhibe et Ostende'
	],
	[
		'Saved Music Space:',
		'Espaci de musica gardada :',
		'Espace de musique enregistrée :',
		'Gespeicherter Musikspeicher:',
		'Espace de musique enregistrée :',
		'Využité místo uložené hudby:',
		'Spatium Musicae Servatae:'
	],
	[
		'Move Your Listening Room Between Web, Mac & Windows (No Account Needed)',
		'Transferissètz Vòstra Sala d’Escota entre Web, Mac e Windows (Sens cap de compte)',
		'Transférez votre Salle d’Écoute entre Web, Mac et Windows (Aucun compte requis)',
		'Nehmen Sie Ihren Hörraum zwischen Web, Mac & Windows mit (Kein Konto erforderlich)',
		'Transférez votre Salle d’Écoute entre Web, Mac et Windows (Aucun compte requis)',
		'Přeneste si Poslechovou místnost mezi webem, Macem a Windows (Bez účtu)',
		'Transfer Conclave Tuum inter Telam, Mac et Windows (Sine Ratione)'
	],
	[
		'High-Quality & Independent Album Add-Ons',
		'Extensions d’albums Nauta Qualitat e independentas',
		'Modules d’albums Haute Qualité et indépendants',
		'Hochqualitative & unabhängige Album-Erweiterungen',
		'Modules d’albums Haute Qualité et indépendants',
		'Rozšíření alb ve Vysoké kvalitě a od nezávislých tvůrců',
		'Additamenta Alborum Summae Qualitatis'
	],
	[
		'Import Album Add-On…',
		'Importar un album addicional…',
		'Importer un module d’album…',
		'Album-Erweiterung importieren…',
		'Importer un module d’album…',
		'Importovat rozšíření alba…',
		'Importa Additamentum Albi…'
	],
	[
		'No independent Album Add-Ons imported yet.',
		'Cap d’extension d’album independenta es pas encara estada importada.',
		'Aucun module d’album indépendant importé pour le moment.',
		'Noch keine unabhängigen Album-Erweiterungen importiert.',
		'Aucun module d’album indépendant importé pour le moment.',
		'Zatím nebyla importována žádná nezávislá rozšíření alb.',
		'Nulla additamenta alborum adhuc importata sunt.'
	],
	[
		'Digital Album Booklet • Engine Room Records',
		'Libret numeric de l’album • Engine Room Records',
		'Livret numérique de l’album • Engine Room Records',
		'Digitales Album-Booklet • Engine Room Records',
		'Livret numérique de l’album • Engine Room Records',
		'Digitální booklet alba • Engine Room Records',
		'Libellus Digitalis Albi • Engine Room Records'
	],
	[
		'Manage albums saved on this device for offline listening, export or restore your personal favorites & playlists, or import purchased High-Quality Album Add-Ons.',
		'Gerissètz los albums gardats sus aqueste aparelh per l’escota fòra linha, exportatz o restauratz vòstres favorits e listas, o importatz d’extensions d’albums Nauta Qualitat.',
		'Gérez les albums enregistrés sur cet appareil pour l’écoute hors ligne, exportez ou restaurez vos favoris et listes de lecture, ou importez des modules d’albums Haute Qualité.',
		'Verwalten Sie auf diesem Gerät für Offline-Hören gespeicherte Alben, sichern oder übertragen Sie Ihre Favoriten & Wiedergabelisten oder importieren Sie erworbene Hochqualitäts-Alben.',
		'Gérez les albums enregistrés sur cet appareil pour l’écoute hors ligne, exportez ou restaurez vos favoris et listes, ou importez des modules d’albums Haute Qualité.',
		'Spravujte alba uložená v tomto zařízení pro poslech offline, zálohujte či obnovte své oblíbené položky a seznamy skladeb nebo importujte zakoupená rozšíření alb ve Vysoké kvalitě.',
		'Rege alba in hoc instrumento sine nexu servata, exporta vel restitue dilecta et ordines tuos, aut importa additamenta alborum Summae Qualitatis.'
	],
	[
		'Choose how songs stream inside The Listening Room, manage offline storage and portable backups, and set your preferred external music service. Every setting is saved privately in your browser with zero tracking.',
		'Causissètz cossí las cançons son difusadas dins La Sala d’Escota, gerissètz l’espaci fòra linha e las salvagardas portablas, e definissètz vòstre servici musical extèrne preferit. Cada paramètre es gardat en privat dins vòstre navigador sens cap de seguiment.',
		'Choisissez la façon dont les chansons sont diffusées dans La Salle d’Écoute, gérez le stockage hors ligne et les sauvegardes portables, et définissez votre service musical externe préféré. Chaque réglage est enregistré en privé sur votre appareil sans aucun pistage.',
		'Legen Sie fest, wie Lieder im Hörraum gestreamt werden, verwalten Sie Offline-Speicher sowie tragbare Sicherungen und wählen Sie Ihren bevorzugten externen Musikdienst. Alle Einstellungen bleiben privat auf Ihrem Gerät — ganz ohne Tracking.',
		'Choisissez la façon dont les chansons sont diffusées dans La Salle d’Écoute, gérez le stockage hors ligne et les sauvegardes portables, et définissez votre service musical externe préféré. Chaque réglage est enregistré en privé sur votre appareil sans aucun pistage.',
		'Zvolte způsob přehrávání v Poslechové místnosti, spravujte offline úložiště i přenosné zálohy a nastavte si preferovanou externí hudební službu. Všechna nastavení se ukládají soukromě ve vašem prohlížeči bez jakéhokoli sledování.',
		'Elige quomodo carmina in Conclavi Auditionis canant, rege memoriam sine nexu et exemplaria portabilia, atque constitue ministerium musicum externum. Omnia secreto in navigatro tuo sine vestigatione servantur.'
	],

	// Companion Novel Taglines (`listenerVault.svelte.js`)
	[
		"Follow Ryan, Cassidy, Holly, Evan & Tyler O'Connell from Blacksburg to the arena stage.",
		'Seguissètz Ryan, Cassidy, Holly, Evan e Tyler dempuèi Blacksburg fins als grands estadis.',
		'Suivez Ryan, Cassidy, Holly, Evan et Tyler de Blacksburg jusqu’aux grandes scènes d’aréna.',
		'Begleiten Sie Ryan, Cassidy, Holly, Evan & Tyler von Blacksburg bis auf die großen Arenabühnen.',
		'Suivez Ryan, Cassidy, Holly, Evan et Tyler de Blacksburg jusqu’aux grandes scènes d’arène.',
		'Sledujte Ryana, Cassidy, Holly, Evana a Tylera z Blacksburgu až na velká koncertní pódia.',
		'Sequere Ryan, Cassidy, Holly, Evan et Tyler a Blacksburg usque ad magna theatra.'
	],
	[
		'Explore the Ocean View Archives storyline connected to Fractured Prisms.',
		'Exploratz l’arc narratiu d’Ocean View Archives ligat a Fractured Prisms.',
		'Explorez la trame narrative d’Ocean View Archives reliée à Fractured Prisms.',
		'Entdecken Sie die mit Fractured Prisms verbundene Geschichte in den Ocean View Archives.',
		'Explorez la trame narrative d’Ocean View Archives reliée à Fractured Prisms.',
		'Prozkoumejte příběhovou linii Ocean View Archives propojenou s Fractured Prisms.',
		'Inspice seriem fabularum Ocean View Archives cum Fractured Prisms coniunctam.'
	],
	[
		'Read the companion novel chapters woven around The Paper Wall rock operas.',
		'Legissètz los capítols del roman ligat teissuts a l’entorn dels opèras rock de The Paper Wall.',
		'Lisez les chapitres du roman associé tissés autour des opéras rock de The Paper Wall.',
		'Lesen Sie die Begleitroman-Kapitel rund um die Rockopern von The Paper Wall.',
		'Lisez les chapitres du roman associé tissés autour des opéras rock de The Paper Wall.',
		'Čtěte kapitoly doprovodného románu protkané rockovými operami The Paper Wall.',
		'Lege capita libri comitis circa operas musicas The Paper Wall contexta.'
	],
	[
		'Step inside the story world behind Firelight.',
		'Intratz dins l’univèrs narratiu darrièr Firelight.',
		'Entrez dans l’univers narratif derrière Firelight.',
		'Treten Sie ein in die Geschichtenwelt hinter Firelight.',
		'Entrez dans l’univers narratif derrière Firelight.',
		'Vstupte do příběhového světa za kapelou Firelight.',
		'Ingredere orbem fabularum post Firelight.'
	],
	[
		'Discover the sci-fi narrative companion to Crimson Node.',
		'Descobrissètz lo rècit de sciéncia-ficcion ligat a Crimson Node.',
		'Découvrez le récit de science-fiction associé à Crimson Node.',
		'Entdecken Sie die Science-Fiction-Erzählung rund um Crimson Node.',
		'Découvrez le récit de science-fiction associé à Crimson Node.',
		'Objevte sci-fi příběh propojený s kapelou Crimson Node.',
		'Cognosce fabulam futuram cum Crimson Node coniunctam.'
	],
	[
		'Explore the Ocean View Archives chapters paired with Mana Canvas.',
		'Exploratz los capítols d’Ocean View Archives associats a Mana Canvas.',
		'Explorez les chapitres d’Ocean View Archives jumelés à Mana Canvas.',
		'Entdecken Sie die mit Mana Canvas verbundenen Kapitel der Ocean View Archives.',
		'Explorez les chapitres d’Ocean View Archives associés à Mana Canvas.',
		'Prozkoumejte kapitoly Ocean View Archives spárované s Mana Canvas.',
		'Inspice capita Ocean View Archives cum Mana Canvas sociata.'
	],
	[
		'Journey aboard USCSS Ad Astra alongside orchestral & synth soundscapes.',
		'Viatjatz a bòrd de l’USCSS Ad Astra al ritme de frescas orquestralas e sinteticas.',
		'Voyagez à bord de l’USCSS Ad Astra au fil de paysages orchestraux et synthétiques.',
		'Reisen Sie an Bord der USCSS Ad Astra zu orchestralen und elektronischen Klanglandschaften.',
		'Voyagez à bord de l’USCSS Ad Astra au fil de paysages orchestraux et synthétiques.',
		'Vydejte se na palubu USCSS Ad Astra za doprovodu orchestrálních a syntezátorových ploch.',
		'Naviga in nave USCSS Ad Astra inter concentus symphonicos.'
	],
	[
		'Experience the full shipboard narrative aboard USCSS Ad Astra.',
		'Vivètz lo rècit complet a bòrd del vaissèl USCSS Ad Astra.',
		'Vivez le récit complet à bord du vaisseau USCSS Ad Astra.',
		'Erleben Sie die vollständige Bordgeschichte auf der USCSS Ad Astra.',
		'Vivez le récit complet à bord du vaisseau USCSS Ad Astra.',
		'Prožijte celý palubní příběh na lodi USCSS Ad Astra.',
		'Experire totam narrationem in nave USCSS Ad Astra.'
	],
	[
		'Read the five-part CPI campus novel directly inspired by these songs.',
		'Legissètz lo roman en cinc partidas sul campus de CPI dirèctament inspirat per aquestas cançons.',
		'Lisez le roman en cinq parties sur le campus de CPI directement inspiré par ces chansons.',
		'Lesen Sie den fünfteiligen CPI-Campusroman, der direkt von diesen Liedern inspiriert wurde.',
		'Lisez le roman en cinq parties sur le campus de CPI directement inspiré par ces chansons.',
		'Přečtěte si pětidílný univerzitní román z kampusu CPI přímo inspirovaný těmito písněmi.',
		'Lege narrationem quinque partium academiae CPI his carminibus inspiratam.'
	],
	[
		'Every link includes a widescreen social preview card for Facebook, Bluesky, Discord, Slack, and iMessage.',
		'Cada ligam inclutz una carta d’apercebut grand ecran per Facebook, Bluesky, Discord, Slack e iMessage.',
		'Chaque lien inclut une carte d’aperçu grand écran pour Facebook, Bluesky, Discord, Slack et iMessage.',
		'Jeder Link enthält eine Breitbild-Vorschaukarte für Facebook, Bluesky, Discord, Slack und iMessage.',
		'Chaque lien inclut une carte d’aperçu grand écran pour Facebook, Bluesky, Discord, Slack et iMessage.',
		'Každý odkaz obsahuje širokoúhlou náhledovou kartu pro Facebook, Bluesky, Discord, Slack a iMessage.',
		'Omnis nexus tabulam praevisam latam pro Facebook, Bluesky, Discord, Slack et iMessage praebet.'
	],
	[
		'music.raggiesoft.com • Direct Stage View',
		'music.raggiesoft.com • Vista Scèna dirècta',
		'music.raggiesoft.com • Mode Scène direct',
		'music.raggiesoft.com • Direkte Bühnenansicht',
		'music.raggiesoft.com • Mode Scène direct',
		'music.raggiesoft.com • Přímé Jevištní zobrazení',
		'music.raggiesoft.com • Conspectus Scaenae Directus'
	],
	[
		'Saved Music Space:',
		'Espaci musical gardat :',
		'Espace musical enregistré :',
		'Gespeicherter Musikspeicher:',
		'Espace musical enregistré :',
		'Využité místo uložené hudby:',
		'Spatium Musicae Servatae:'
	],
	[
		'No albums or playlists are saved offline yet. Open any Album or Playlist and tap Save Offline for uninterrupted airplane and commute listening!',
		'Cap d’album o de lista es pas encara gardat fòra linha. Dobrissètz quin album o lista que siá e tocatz Gardar fòra linha per escotar sens interrupcion en avion o en camin !',
		'Aucun album ni aucune liste de lecture n’est encore enregistré hors ligne. Ouvrez n’importe quel album ou liste et touchez Enregistrer hors ligne pour une écoute continue en avion ou en déplacement !',
		'Noch sind keine Alben oder Wiedergabelisten offline gespeichert. Öffnen Sie ein beliebiges Album oder eine Wiedergabeliste und tippen Sie auf Offline speichern für unterbrechungsfreies Hören unterwegs!',
		'Aucun album ni aucune liste n’est encore enregistré hors ligne. Ouvrez n’importe quel album ou liste et touchez Enregistrer hors ligne pour une écoute continue en avion ou en déplacement !',
		'Zatím nejsou offline uložena žádná alba ani seznamy skladeb. Otevřete libovolné album či seznam a klepněte na Uložit offline pro nerušený poslech v letadle i na cestách!',
		'Nullum album neque ordo adhuc sine nexu servatur. Aperi quodlibet album vel ordinem et preme Serva Sine Nexu ad continuam auditionem in itinere!'
	],
	[
		'Tap Favorite on any album or song to build your personal quick-access shelf.',
		'Tocatz Favorit sus quin album o cançon que siá per bastir vòstra estagièra personala d’accès rapid.',
		'Touchez Favori sur n’importe quel album ou chanson pour bâtir votre étagère personnelle d’accès rapide.',
		'Tippen Sie bei einem beliebigen Album oder Lied auf Favorit, um Ihr persönliches Schnellzugriffsregal aufzubauen.',
		'Touchez Favori sur n’importe quel album ou chanson pour constituer votre étagère personnelle d’accès rapide.',
		'Klepněte na Oblíbené u libovolného alba nebo písně a vytvořte si osobní poličku pro rychlý přístup.',
		'Preme Dilectum in quolibet albo vel carmine ut pluteum proprium celeris aditus aedifices.'
	],
	[
		'Downloaded your Listening Room backup file.',
		'Vòstre fichièr de salvagarda de La Sala d’Escota es estat telecargat.',
		'Votre fichier de sauvegarde de La Salle d’Écoute a été téléchargé.',
		'Ihre Hörraum-Sicherungsdatei wurde heruntergeladen.',
		'Votre fichier de sauvegarde de La Salle d’Écoute a été téléchargé.',
		'Soubor se zálohou Poslechové místnosti byl stažen.',
		'Fasciculus exemplaris Conclavis Auditionis demissus est.'
	],
	[
		'This Album Add-On includes liner metadata only (no playable audio URLs).',
		'Aqueste album addicional inclutz solament las nòtas del quasernet (sens fichièrs àudio).',
		'Ce module d’album contient uniquement les notes du livret (aucun flux audio écoutable).',
		'Diese Album-Erweiterung enthält nur Begleittext-Metadaten (keine abspielbaren Audiodateien).',
		'Ce module d’album contient uniquement les notes du livret (aucun flux audio écoutable).',
		'Toto rozšíření alba obsahuje pouze doprovodná metadata (žádné přehratelné zvukové soubory).',
		'Hoc additamentum albi solas notas libelli continet (sine nexibus sonoris).'
	],
	[
		'Albums installed in your local Music folder or packaged with RaggieSoft Audio Studio appear automatically here with their publisher badge, liner notes, and synchronized lyrics.',
		'Los albums installats dins vòstre dorsièr Musica local o empaquetats amb RaggieSoft Audio Studio apareisson automaticament aicí amb lor insigne d’editor, lors nòtas de quasernet e lors parolas sincronizadas.',
		'Les albums installés dans votre dossier Musique local ou préparés avec RaggieSoft Audio Studio apparaissent automatiquement ici avec leur insigne d’éditeur, leurs notes de livret et leurs paroles synchronisées.',
		'Alben aus Ihrem lokalen Musikordner oder Pakete aus RaggieSoft Audio Studio erscheinen hier automatisch mit Herausgeber-Abzeichen, Begleittexten und synchronisierten Liedtexten.',
		'Les albums installés dans votre dossier Musique local ou préparés avec RaggieSoft Audio Studio apparaissent automatiquement ici avec leur insigne d’éditeur, leurs notes de livret et leurs paroles synchronisées.',
		'Alba nainstalovaná ve vaší místní složce Hudba nebo připravená v RaggieSoft Audio Studio se zde zobrazí automaticky včetně štítku vydavatele, poznámek v bookletu a synchronizovaných textů.',
		'Alba in capsa Musica locali imposita vel per RaggieSoft Audio Studio composita hic ultro cum insigni editoris, notis libelli et verbis synchronis apparent.'
	],
	[
		'320 kbps HQ',
		'320 kbps NQ',
		'320 kbps HQ',
		'320 kbps HQ',
		'320 kbps HQ',
		'320 kbps VK',
		'320 kbps SQ'
	],
	[
		'128 kbps Data Saver',
		'128 kbps Estalvi de donadas',
		'128 kbps Économie de données',
		'128 kbps Datensparmodus',
		'128 kbps Économie de données',
		'128 kbps Úspora dat',
		'128 kbps Parsimonia Datorum'
	],
	[
		'Read the connected novels and behind-the-scenes bonus archives',
		'Legissètz los romans ligats e los archius inedits dels coulisses',
		'Lisez les romans associés et les archives inédites des coulisses',
		'Lesen Sie die verbundenen Romane und unveröffentlichten Hintergrundarchive',
		'Lisez les romans associés et les archives inédites des coulisses',
		'Čtěte propojené romány a bonusové archivy ze zákulisí',
		'Lege libros fabularum coniunctos et acta arcana post scaenam'
	],
	[
		'The Listening Room — Free Streaming • Synchronized Lyrics • Story Cinema',
		'La Sala d’Escota — Escota gratuita • Parolas sincronizadas • Cinèma Narratiu',
		'La Salle d’Écoute — Écoute gratuite • Paroles synchronisées • Cinéma Narratif',
		'Der Hörraum — Kostenloses Streaming • Synchronisierte Texte • Story-Kino',
		'La Salle d’Écoute — Écoute gratuite • Paroles synchronisées • Cinéma Narratif',
		'Poslechová místnost — Bezplatný poslech • Synchronizované texty • Příběhové kino',
		'Conclave Auditionis — Auditio Gratuita • Verba Synchrona • Theatrum Fabularum'
	],
	[
		'Complete Discography — The Listening Room — Engine Room Records',
		'Discografia completa — La Sala d’Escota — Engine Room Records',
		'Discographie complète — La Salle d’Écoute — Engine Room Records',
		'Gesamte Diskografie — Der Hörraum — Engine Room Records',
		'Discographie complète — La Salle d’Écoute — Engine Room Records',
		'Kompletní diskografie — Poslechová místnost — Engine Room Records',
		'Discographia Integra — Conclave Auditionis — Engine Room Records'
	],
	[
		'Explore the complete narrative discography, lyrics, and lore of Engine Room Records across all 8 bands.',
		'Exploratz la discografia narrativa completa, las parolas e las istòrias d’Engine Room Records a travèrs los 8 grops.',
		'Explorez la discographie narrative complète, les paroles et les récits d’Engine Room Records à travers les 8 groupes.',
		'Entdecken Sie die vollständige erzählerische Diskografie, Liedtexte und Hintergrundgeschichten aller 8 Bands von Engine Room Records.',
		'Explorez la discographie narrative complète, les paroles et les récits d’Engine Room Records à travers les 8 groupes.',
		'Prozkoumejte kompletní příběhovou diskografii, texty a historii všech 8 kapel Engine Room Records.',
		'Inspice integram discographiam, verba et fabulas Engine Room Records per omnes octo greges.'
	],
	[
		'Search & Filter Catalog',
		'Cercar e filtrar lo catalòg',
		'Rechercher et filtrer le catalogue',
		'Katalog durchsuchen & filtern',
		'Rechercher et filtrer le catalogue',
		'Hledat a filtrovat katalog',
		'Quaere et Cola Catalogum'
	],
	[
		'Explore sister bands and fellow touring artists from the RaggieSoft story universe',
		'Exploratz los grops fraires e artistas en virada de l’univèrs narratiu RaggieSoft',
		'Explorez les groupes frères et artistes de tournée de l’univers narratif RaggieSoft',
		'Entdecken Sie Schwesterbands und befreundete Tour-Künstler aus dem RaggieSoft-Erzähluniversum',
		'Explorez les groupes frères et artistes de tournée de l’univers narratif RaggieSoft',
		'Prozkoumejte sesterské kapely a spřátelené koncertní umělce z příběhového světa RaggieSoft',
		'Inspice greges cognatos et artifices ex universo fabularum RaggieSoft'
	],
	[
		'📖 Read the Companion Novel & Band Lore',
		'📖 Legir lo roman ligat e l’istòria del grop',
		'📖 Lire le roman associé et l’histoire du groupe',
		'📖 Begleitroman & Bandgeschichte lesen',
		'📖 Lire le roman associé et l’histoire du groupe',
		'📖 Číst doprovodný román a příběh kapely',
		'📖 Lege Librum Comitem et Historiam Gregis'
	],
	[
		'📖 Read Novel on Ocean View Archives',
		'📖 Legir lo roman sus Ocean View Archives',
		'📖 Lire le roman sur Ocean View Archives',
		'📖 Roman in den Ocean View Archives lesen',
		'📖 Lire le roman sur Ocean View Archives',
		'📖 Číst román v Ocean View Archives',
		'📖 Lege Librum in Ocean View Archives'
	],
	[
		'Click any track to stream in 320 kbps High Quality or expand full lyrics & liner notes',
		'Clicatz sus quina pèça que siá per l’escotar en Nauta Qualitat 320 kbps o dobrir las parolas completas e las nòtas',
		'Cliquez sur n’importe quelle piste pour l’écouter en Haute Qualité 320 kbps ou afficher les paroles complètes et les notes',
		'Klicken Sie auf ein Lied, um es in 320 kbps Hoher Qualität abzuspielen oder Liedtexte und Begleitnotizen zu öffnen',
		'Cliquez sur une piste pour l’écouter en Haute Qualité 320 kbps ou dérouler les paroles complètes et les notes',
		'Kliknutím na libovolnou skladbu spustíte poslech ve Vysoké kvalitě 320 kbps nebo zobrazíte celý text a poznámky',
		'Preme quodlibet carmen ad audiendum in Summa Qualitate 320 kbps vel ad verba et notas aperiendas'
	],
	[
		'Use the form above to create your first playlist, or click',
		'Utilizatz lo formulari çai sus per crear vòstra primièra lista, o clicatz sus',
		'Utilisez le formulaire ci-dessus pour créer votre première liste, ou cliquez sur',
		'Nutzen Sie das Formular oben für Ihre erste Wiedergabeliste oder klicken Sie auf',
		'Utilisez le formulaire ci-dessus pour créer votre première liste, ou cliquez sur',
		'Pomocí formuláře výše vytvořte svůj první seznam skladeb, nebo klikněte na',
		'Utere forma supra ad primum ordinem creandum, aut preme'
	],
	[
		'on any track across the catalog.',
		'sus quina cançon que siá del catalòg.',
		'sur n’importe quelle chanson du catalogue.',
		'bei einem beliebigen Lied im Katalog.',
		'sur n’importe quelle chanson du catalogue.',
		'u libovolné skladby v katalogu.',
		'in quolibet carmine catalogi.'
	],
	[
		'Create a playlist on the left to start combining songs across all 8 Engine Room Records bands—or click',
		'Creatz una lista a esquèrra per combinar de cançons dels 8 grops d’Engine Room Records — o clicatz sus',
		'Créez une liste à gauche pour combiner des chansons des 8 groupes d’Engine Room Records — ou cliquez sur',
		'Erstellen Sie links eine Wiedergabeliste, um Lieder aller 8 Bands von Engine Room Records zu kombinieren — oder klicken Sie auf',
		'Créez une liste à gauche pour combiner des chansons des 8 groupes d’Engine Room Records — ou cliquez sur',
		'Vytvořte vlevo seznam skladeb a zkombinujte písně všech 8 kapel Engine Room Records — nebo klikněte na',
		'Crea ordinem a sinistra ad carmina omnium octo gregum Engine Room Records iungenda — aut preme'
	],
	[
		'The Listening Room Radio — Engine Room Records',
		'Ràdio La Sala d’Escota — Engine Room Records',
		'Radio La Salle d’Écoute — Engine Room Records',
		'Hörraum-Radio — Engine Room Records',
		'Radio La Salle d’Écoute — Engine Room Records',
		'Rádio Poslechové místnosti — Engine Room Records',
		'Radiophonia Conclavis Auditionis — Engine Room Records'
	],
	[
		'The Eleventh Child Book 1 & Book 2',
		'The Eleventh Child Libre 1 e Libre 2',
		'The Eleventh Child Livre 1 et Livre 2',
		'The Eleventh Child Buch 1 & Buch 2',
		'The Eleventh Child Livre 1 et Livre 2',
		'The Eleventh Child Kniha 1 a Kniha 2',
		'The Eleventh Child Liber I et Liber II'
	],
	[
		'The Eleventh Child Saga (Book 1: System.Crash → Book 2: System.Restore)',
		'La Saga The Eleventh Child (Libre 1 : System.Crash → Libre 2 : System.Restore)',
		'La saga The Eleventh Child (Livre 1 : System.Crash → Livre 2 : System.Restore)',
		'Die The-Eleventh-Child-Saga (Buch 1: System.Crash → Buch 2: System.Restore)',
		'La saga The Eleventh Child (Livre 1 : System.Crash → Livre 2 : System.Restore)',
		'Sága The Eleventh Child (Kniha 1: System.Crash → Kniha 2: System.Restore)',
		'Series The Eleventh Child (Liber I: System.Crash → Liber II: System.Restore)'
	],
	// Accessibility aria-labels, placeholders & tooltips
	[
		'Return to The Listening Room Home (music.raggiesoft.com)',
		'Tornar a l’acuèlh de La Sala d’Escota (music.raggiesoft.com)',
		'Retour à l’accueil de La Salle d’Écoute (music.raggiesoft.com)',
		'Zurück zur Startseite des Hörraums (music.raggiesoft.com)',
		'Retour à l’accueil de La Salle d’Écoute (music.raggiesoft.com)',
		'Zpět na úvod Poslechové místnosti (music.raggiesoft.com)',
		'Redi ad Domum Conclavis Auditionis (music.raggiesoft.com)'
	],
	[
		'The Listening Room by Engine Room Records — Home',
		'La Sala d’Escota per Engine Room Records — Acuèlh',
		'La Salle d’Écoute par Engine Room Records — Accueil',
		'Der Hörraum von Engine Room Records — Startseite',
		'La Salle d’Écoute par Engine Room Records — Accueil',
		'Poslechová místnost od Engine Room Records — Domů',
		'Conclave Auditionis ab Engine Room Records — Domus'
	],
	[
		'Theme and Preferences Settings',
		'Paramètres de tèma e de preferéncias',
		'Paramètres de thème et de préférences',
		'Design- und Wiedergabeeinstellungen',
		'Paramètres de thème et de préférences',
		'Nastavení motivu a předvoleb',
		' Optiones Speciei et Praeferentiarum'
	],
	[
		'Themes & Settings',
		'Tèmas e paramètres',
		'Thèmes et paramètres',
		'Designs & Einstellungen',
		'Thèmes et paramètres',
		'Motivy a nastavení',
		'Species et Optiones'
	],
	[
		'Share current page or song link',
		'Partatjar la pagina actuala o lo ligam de la cançon',
		'Partager la page actuelle ou le lien de la chanson',
		'Aktuelle Seite oder Liedlink teilen',
		'Partager la page actuelle ou le lien de la chanson',
		'Sdílet aktuální stránku nebo odkaz na píseň',
		'Partire hanc paginam vel nexum carminis'
	],
	[
		'Share Link or Direct Stage View',
		'Partatjar lo ligam o la Vista Scèna dirècta',
		'Partager le lien ou le Mode Scène direct',
		'Link oder direkte Bühnenansicht teilen',
		'Partager le lien ou le Mode Scène direct',
		'Sdílet odkaz nebo přímé Jevištní zobrazení',
		'Partire Nexum vel Conspectum Scaenae'
	],
	[
		'Open Search and Filter Menu',
		'Dobrir lo menú de recèrca e de filtres',
		'Ouvrir le menu de recherche et de filtres',
		'Such- und Filtermenü öffnen',
		'Ouvrir le menu de recherche et de filtres',
		'Otevřít nabídku hledání a filtrů',
		'Aperi Indicem Quaerendi et Colandi'
	],
	[
		'Dual Timelines and DSP Copyright Verification Disclaimer',
		'Avís sus las doas linhas temporalas e la verificacion dels dreches d’autor',
		'Avis sur la double chronologie et la vérification des droits d’auteur',
		'Hinweis zu den zwei Zeitebenen und zur Urheberrechtsprüfung',
		'Avis sur la double chronologie et la vérification des droits d’auteur',
		'Upozornění na dvojí časovou osu a ověření autorských práv',
		'Monitum de Duplici Temporum Ordine et Iure Auctoris'
	],
	[
		'Featured Story Cinema Songs',
		'Cançons en vedeta del Cinèma Narratiu',
		'Chansons phares du Cinéma Narratif',
		'Ausgewählte Story-Kino-Lieder',
		'Chansons phares du Cinéma Narratif',
		'Vybrané písně Příběhového kina',
		'Carmina Selecta Theatri Fabularum'
	],
	[
		'Choose preferred external music app',
		'Causir l’aplicacion musicala extèrna preferida',
		'Choisir l’application musicale externe préférée',
		'Bevorzugte externe Musik-App auswählen',
		'Choisir l’application musicale externe préférée',
		'Vybrat preferovanou externí hudební aplikaci',
		'Elige applicationem musicam externam'
	],
	[
		'Choose which music app opens when clicking external links',
		'Causissètz quina aplicacion musicala se dobrís quand clicatz suls ligams extèrnes',
		'Choisissez quelle application musicale s’ouvre lors d’un clic sur les liens externes',
		'Wählen Sie aus, welche Musik-App sich beim Klicken auf externe Links öffnet',
		'Choisissez quelle application musicale s’ouvre lors d’un clic sur les liens externes',
		'Vyberte, která hudební aplikace se otevře po kliknutí na externí odkazy',
		'Elige quae applicatio musica aperiatur cum nexus externos premis'
	],
	[
		'Share on Facebook (opens in new tab)',
		'Partatjar sus Facebook (se dobrís dins un onglet nòu)',
		'Partager sur Facebook (s’ouvre dans un nouvel onglet)',
		'Auf Facebook teilen (öffnet neuen Tab)',
		'Partager sur Facebook (s’ouvre dans un nouvel onglet)',
		'Sdílet na Facebooku (otevře se na nové kartě)',
		'Partire in Facebook (in nova scheda aperitur)'
	],
	[
		'Share on Bluesky (opens in new tab)',
		'Partatjar sus Bluesky (se dobrís dins un onglet nòu)',
		'Partager sur Bluesky (s’ouvre dans un nouvel onglet)',
		'Auf Bluesky teilen (öffnet neuen Tab)',
		'Partager sur Bluesky (s’ouvre dans un nouvel onglet)',
		'Sdílet na Bluesky (otevře se na nové kartě)',
		'Partire in Bluesky (in nova scheda aperitur)'
	],
	[
		'Footer Legal and Behind the Scenes Links',
		'Ligams legals e dels coulisses en pè de pagina',
		'Liens juridiques et des coulisses en pied de page',
		'Rechtliche Hinweise und Hintergrund-Links im Fußbereich',
		'Liens juridiques et des coulisses en pied de page',
		'Právní odkazy a odkazy do zákulisí v zápatí',
		'Nexus Iuridici et Arcani in Ima Pagina'
	],
	[
		'View album artwork and canonical lore',
		'Veire la pochette de l’album e lo rècit canonic',
		'Voir la pochette de l’album et le récit canonique',
		'Albumcover und Hintergrundgeschichte anzeigen',
		'Voir la pochette de l’album et le récit canonique',
		'Zobrazit obal alba a příběhové pozadí',
		'Vide imaginem albi et historiam fabulae'
	],
	[
		'Shuffle is OFF: Playing queue in track order (Click to shuffle)',
		'Lectura aleatòria DESACTIVADA : lectura dins l’òrdre (clicatz per mesclar)',
		'Lecture aléatoire DÉSACTIVÉE : lecture dans l’ordre (cliquer pour mélanger)',
		'Zufallswiedergabe AUS: Wiedergabe in Titelreihenfolge (Klicken zum Mischen)',
		'Lecture aléatoire DÉSACTIVÉE : lecture dans l’ordre (cliquer pour mélanger)',
		'Náhodné přehrávání VYPNUTO: hraje podle pořadí (kliknutím zamícháte)',
		'Ordo Fortuitus INERS: ordine carminum canit (preme ad miscendum)'
	],
	[
		'Shuffle is ON: Playing queue in random order (Click to turn off)',
		'Lectura aleatòria ACTIVADA : lectura mesclada (clicatz per desactivar)',
		'Lecture aléatoire ACTIVÉE : lecture mélangée (cliquer pour désactiver)',
		'Zufallswiedergabe AN: Wiedergabe in zufälliger Reihenfolge (Klicken zum Ausschalten)',
		'Lecture aléatoire ACTIVÉE : lecture mélangée (cliquer pour désactiver)',
		'Náhodné přehrávání ZAPNUTO: hraje v náhodném pořadí (kliknutím vypnete)',
		'Ordo Fortuitus ACTIVUS: fortuito ordine canit (preme ad sistendum)'
	],
	[
		'Repeat is OFF: Play queue once and stop (Click to Repeat Entire Queue)',
		'Repeticion DESACTIVADA : legir la fila un còp (clicatz per repetir tota la fila)',
		'Répétition DÉSACTIVÉE : lire la file une fois (cliquer pour répéter toute la file)',
		'Wiederholung AUS: Warteschlange einmal abspielen (Klicken zum Wiederholen der Liste)',
		'Répétition DÉSACTIVÉE : lire la file une fois (cliquer pour répéter toute la file)',
		'Opakování VYPNUTO: přehraje frontu jednou (kliknutím zopakujete celou frontu)',
		'Iteratio INERS: semel ordinem canit (preme ad totum ordinem iterandum)'
	],
	[
		'Repeat is OFF: Play queue once (Click to Repeat Entire Queue)',
		'Repeticion DESACTIVADA : legir la fila un còp (clicatz per repetir tota la fila)',
		'Répétition DÉSACTIVÉE : lire la file une fois (cliquer pour répéter toute la file)',
		'Wiederholung AUS: Warteschlange einmal abspielen (Klicken zum Wiederholen der Liste)',
		'Répétition DÉSACTIVÉE : lire la file une fois (cliquer pour répéter toute la file)',
		'Opakování VYPNUTO: přehraje frontu jednou (kliknutím zopakujete celou frontu)',
		'Iteratio INERS: semel ordinem canit (preme ad totum ordinem iterandum)'
	],
	[
		'Open Full-Screen Sing-Along Stage with large synchronized lyrics and ambient visualizer',
		'Dobrir la Scèna de Cant en ecran complet amb grandas parolas sincronizadas e visualizador',
		'Ouvrir la Scène plein écran avec grandes paroles synchronisées et visualiseur sonore',
		'Vollbild-Mitsing-Bühne mit großen synchronisierten Liedtexten und Klangvisualisierung öffnen',
		'Ouvrir la Scène plein écran avec grandes paroles synchronisées et visualiseur sonore',
		'Otevřít celoobrazovkovou Poslechovou scénu s velkými synchronizovanými texty a vizualizérem',
		'Aperi Scaenam Plenam cum magnis verbis synchronis et speculo sonoro'
	],
	[
		'Toggle canonical lore and lyrics',
		'Afichar o amagar lo rècit e las parolas',
		'Afficher ou masquer le récit et les paroles',
		'Hintergrundgeschichte und Liedtexte ein-/ausblenden',
		'Afficher ou masquer le récit et les paroles',
		'Zobrazit nebo skrýt příběh a texty',
		'Ostende vel cela fabulam et verba'
	],
	[
		'Quick search songs or lore...',
		'Recèrca rapida de cançons o de rècits...',
		'Recherche rapide de chansons ou de récits...',
		'Schnellsuche nach Liedern oder Geschichten ...',
		'Recherche rapide de chansons ou de récits...',
		'Rychlé hledání písní nebo příběhů...',
		'Celeriter quaere carmina vel fabulas...'
	],
	[
		'Quick search discography',
		'Recèrca rapida dins la discografia',
		'Recherche rapide dans la discographie',
		'Schnellsuche in der Diskografie',
		'Recherche rapide dans la discographie',
		'Rychlé hledání v diskografii',
		'Celeriter quaere in discographia'
	],
	[
		'Read the official in-universe album lore archive on RaggieSoft.com',
		'Legir l’archiu narratiu oficial de l’album sus RaggieSoft.com',
		'Lire les archives narratives officielles de l’album sur RaggieSoft.com',
		'Offizielles erzählinternes Albumarchiv auf RaggieSoft.com lesen',
		'Lire les archives narratives officielles de l’album sur RaggieSoft.com',
		'Číst oficiální příběhový archiv alba na RaggieSoft.com',
		'Lege tabularium publicum fabulae huius albi in RaggieSoft.com'
	],
	[
		'Stream full album free in The Listening Room (High Quality) while reading lyrics & lore',
		'Escotatz l’album complet gratuitament dins La Sala d’Escota (Nauta Qualitat) en legissent las parolas e lo rècit',
		'Écoutez l’album complet gratuitement dans La Salle d’Écoute (Haute Qualité) tout en lisant les paroles et le récit',
		'Vollständiges Album kostenlos im Hörraum (Hohe Qualität) hören und dabei Texte & Hintergrund lesen',
		'Écoutez l’album complet gratuitement dans La Salle d’Écoute (Haute Qualité) tout en lisant les paroles et le récit',
		'Poslouchejte celé album zdarma v Poslechové místnosti (Vysoká kvalita) při čtení textů a příběhu',
		'Audi totum album gratis in Conclavi Auditionis (Summa Qualitate) dum verba et fabulam legis'
	],
	[
		'Download Free 128kbps MP3 Album Archive (.zip) — Licensed under CC BY-SA 4.0',
		'Telecargar gratuitament l’archiu MP3 128 kbps de l’album (.zip) — Jos licéncia CC BY-SA 4.0',
		'Télécharger gratuitement l’archive MP3 128 kbps de l’album (.zip) — Sous licence CC BY-SA 4.0',
		'Kostenloses 128-kbps-MP3-Albumarchiv (.zip) herunterladen — Lizenziert unter CC BY-SA 4.0',
		'Télécharger gratuitement l’archive MP3 128 kbps de l’album (.zip) — Sous licence CC BY-SA 4.0',
		'Stáhnout zdarma MP3 archiv alba 128 kbps (.zip) — Pod licencí CC BY-SA 4.0',
		'Demitte gratis tabularium albi MP3 128 kbps (.zip) — Sub licentia CC BY-SA 4.0'
	],
	[
		'Download Full Album 128kbps MP3 Archive (.zip) under CC BY-SA 4.0',
		'Telecargar l’archiu MP3 128 kbps de l’album complet (.zip) jos CC BY-SA 4.0',
		'Télécharger l’archive MP3 128 kbps de l’album complet (.zip) sous CC BY-SA 4.0',
		'Vollständiges 128-kbps-MP3-Albumarchiv (.zip) unter CC BY-SA 4.0 herunterladen',
		'Télécharger l’archive MP3 128 kbps de l’album complet (.zip) sous CC BY-SA 4.0',
		'Stáhnout celý MP3 archiv alba 128 kbps (.zip) pod CC BY-SA 4.0',
		'Demitte totum album MP3 128 kbps (.zip) sub CC BY-SA 4.0'
	],
	[
		'Choose song link destination',
		'Causir la destinacion del ligam de la cançon',
		'Choisir la destination du lien de la chanson',
		'Ziel des Liedlinks auswählen',
		'Choisir la destination du lien de la chanson',
		'Zvolit cíl odkazu na píseň',
		'Elige quo nexus carminis ducat'
	],
	[
		'Generate a new block-level shuffle while keeping Rock Operas and Series intact',
		'Generar una novèla mescla per blòcs en gardant los Opèras Rock e las Sèrias intactes',
		'Générer un nouveau mélange par blocs tout en gardant les opéras rock et les séries intacts',
		'Neue Block-Zufallsfolge erzeugen und dabei Rockopern und Reihen zusammenhalten',
		'Générer un nouveau mélange par blocs tout en conservant l’ordre des opéras rock et séries',
		'Vygenerovat nové blokové zamíchání při zachování celistvosti rockových oper a sérií',
		'Crea novum ordinem fortuitum servata integritate Operarum et Serierum'
	]
];

/** @type {Record<string, Record<string, string>>} */
export const MUSIC_UI_EXTRA_PHRASES = {
	'x-valdauran': {},
	'fr-ca': {},
	'en-gb': {},
	'en-ca': {},
	de: {},
	fr: {},
	cs: {},
	la: {}
};

for (const [en, val, frCa, de, fr, cs, la] of EXTRA_PHRASE_ROWS) {
	MUSIC_UI_EXTRA_PHRASES['x-valdauran'][en] = val.trim();
	MUSIC_UI_EXTRA_PHRASES['fr-ca'][en] = frCa.trim();
	MUSIC_UI_EXTRA_PHRASES.de[en] = de.trim();
	MUSIC_UI_EXTRA_PHRASES.fr[en] = fr.trim();
	MUSIC_UI_EXTRA_PHRASES.cs[en] = cs.trim();
	MUSIC_UI_EXTRA_PHRASES.la[en] = la.trim();
	const gb = applyRegionalEnglishClient('en-gb', en);
	if (gb !== en) MUSIC_UI_EXTRA_PHRASES['en-gb'][en] = gb;
	const ca = applyRegionalEnglishClient('en-ca', en);
	if (ca !== en) MUSIC_UI_EXTRA_PHRASES['en-ca'][en] = ca;
}

/**
 * Translates additional dynamic UI patterns across all 9 languages.
 *
 * @param {string} loc
 * @param {string} text
 * @returns {string | null}
 */
export function translateExtraDynamicMusicPattern(loc, text) {
	if (!text || loc === 'en-us') return null;
	if (loc === 'en-gb' || loc === 'en-ca') {
		const conv = applyRegionalEnglishClient(loc, text);
		return conv !== text ? conv : null;
	}

	let m;

	// `No songs matched "..."`
	if ((m = /^No songs matched\s+[“"](.+)[”"]\.?$/.exec(text))) {
		const q = m[1];
		if (loc === 'x-valdauran') return `Cap de cançon correspond pas a « ${q} ».`;
		if (loc === 'fr-ca' || loc === 'fr') return `Aucune chanson ne correspond à « ${q} ».`;
		if (loc === 'de') return `Keine Lieder gefunden für „${q}“.`;
		if (loc === 'cs') return `Žádná píseň neodpovídá dotazu „${q}“.`;
		if (loc === 'la') return `Nullum carmen congruit cum « ${q} ».`;
	}

	// `Browse all N releases in historical story order`
	if ((m = /^Browse all\s+(\d+)\s+releases in historical story order$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Percórrer las ${n} sortidas dins l’òrdre istoric del rècit`;
		if (loc === 'fr-ca' || loc === 'fr')
			return `Parcourir les ${n} parutions dans l’ordre chronologique du récit`;
		if (loc === 'de')
			return `Alle ${n} Veröffentlichungen in chronologischer Erzählfolge durchstöbern`;
		if (loc === 'cs') return `Procházet všech ${n} vydání v chronologickém pořadí příběhu`;
		if (loc === 'la') return `Percurre omnes ${n} editiones ordine temporum fabulae`;
	}

	// `Featured Rock Opera • <date>`
	if ((m = /^Featured Rock Opera\s*•\s*(.+)$/.exec(text))) {
		const d = formatLocalizedReleaseDate(loc, m[1]);
		if (loc === 'x-valdauran') return `Opèra Rock en vedeta • ${d}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Opéra rock à la une • ${d}`;
		if (loc === 'de') return `Ausgewählte Rockoper • ${d}`;
		if (loc === 'cs') return `Vybraná rocková opera • ${d}`;
		if (loc === 'la') return `Opera Musica Selecta • ${d}`;
	}

	// `Story Playlist • N Songs (...)`
	if ((m = /^Story Playlist\s*•\s*(\d+)\s+Songs(?:\s*\((.+)\))?$/.exec(text))) {
		const [, n, sub] = m;
		const tail = sub ? ` (${sub})` : '';
		if (loc === 'x-valdauran') return `Lista narrativa • ${n} cançons${tail}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Liste narrative • ${n} chansons${tail}`;
		if (loc === 'de') return `Story-Wiedergabeliste • ${n} Lieder${tail}`;
		if (loc === 'cs') return `Příběhový seznam • ${n} skladeb${tail}`;
		if (loc === 'la') return `Ordo Fabulae • ${n} carmina${tail}`;
	}

	// `<Artist> — Discography`
	if ((m = /^(.+)\s+—\s+Discography$/.exec(text))) {
		const a = m[1];
		if (loc === 'x-valdauran') return `${a} — Discografia`;
		if (loc === 'fr-ca' || loc === 'fr') return `${a} — Discographie`;
		if (loc === 'de') return `${a} — Diskografie`;
		if (loc === 'cs') return `${a} — Diskografie`;
		if (loc === 'la') return `${a} — Discographia`;
	}

	// `In Production (X/Y Ready)`
	if ((m = /^In Production\s*\((\d+)\/(\d+)\s+Ready\)$/.exec(text))) {
		const [, a, b] = m;
		if (loc === 'x-valdauran') return `En produccion (${a}/${b} prèstas)`;
		if (loc === 'fr-ca' || loc === 'fr') return `En production (${a}/${b} prêtes)`;
		if (loc === 'de') return `In Produktion (${a}/${b} bereit)`;
		if (loc === 'cs') return `Ve výrobě (${a}/${b} hotovo)`;
		if (loc === 'la') return `In Officina (${a}/${b} parata)`;
	}

	// `Play (N)`
	if ((m = /^Play\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Escotar (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Écouter (${n})`;
		if (loc === 'de') return `Abspielen (${n})`;
		if (loc === 'cs') return `Přehrát (${n})`;
		if (loc === 'la') return `Cane (${n})`;
	}

	// `Active: <years>`
	if ((m = /^Active:\s*(.+)$/.exec(text))) {
		const yrs = formatLocalizedReleaseDate(loc, m[1]);
		if (loc === 'x-valdauran') return `Periòde d’activitat : ${yrs}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Période d’activité : ${yrs}`;
		if (loc === 'de') return `Aktiv: ${yrs}`;
		if (loc === 'cs') return `Aktivní: ${yrs}`;
		if (loc === 'la') return `Aetas: ${yrs}`;
	}

	// `X Releases • Y Songs (Z Streamable)`
	if ((m = /^(\d+)\s+Releases?\s*•\s*(\d+)\s+Songs?\s*\((\d+)\s+Streamable\)$/.exec(text))) {
		const [, r, s, p] = m;
		if (loc === 'x-valdauran') return `${r} sortidas • ${s} cançons (${p} en escota)`;
		if (loc === 'fr-ca' || loc === 'fr') return `${r} parutions • ${s} chansons (${p} écoutables)`;
		if (loc === 'de') return `${r} Veröffentlichungen • ${s} Lieder (${p} abspielbar)`;
		if (loc === 'cs') return `${r} vydání • ${s} skladeb (${p} k poslechu)`;
		if (loc === 'la') return `${r} editiones • ${s} carmina (${p} parata)`;
	}

	// `X Release(s) • Y Songs`
	if ((m = /^(\d+)\s+Releases?\s*•\s*(\d+)\s+Songs?$/.exec(text))) {
		const [, r, s] = m;
		if (loc === 'x-valdauran') return `${r} ${r === '1' ? 'sortida' : 'sortidas'} • ${s} cançons`;
		if (loc === 'fr-ca' || loc === 'fr')
			return `${r} ${r === '1' ? 'parution' : 'parutions'} • ${s} chansons`;
		if (loc === 'de')
			return `${r} ${r === '1' ? 'Veröffentlichung' : 'Veröffentlichungen'} • ${s} Lieder`;
		if (loc === 'cs') return `${r} vydání • ${s} skladeb`;
		if (loc === 'la') return `${r} ${r === '1' ? 'editio' : 'editiones'} • ${s} carmina`;
	}

	// `Featured Songs by <artist>`
	if ((m = /^Featured Songs by\s+(.+)$/.exec(text))) {
		const a = m[1];
		if (loc === 'x-valdauran') return `Cançons en vedeta de ${a}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Chansons phares de ${a}`;
		if (loc === 'de') return `Ausgewählte Lieder von ${a}`;
		if (loc === 'cs') return `Vybrané písně od ${a}`;
		if (loc === 'la') return `Carmina Selecta Gregis ${a}`;
	}

	// `Play Complete N-Song Story`
	if ((m = /^Play Complete\s+(\d+)-Song Story$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Escotar lo rècit complet (${n} cançons)`;
		if (loc === 'fr-ca' || loc === 'fr') return `Écouter le récit complet (${n} chansons)`;
		if (loc === 'de') return `Gesamte Geschichte abspielen (${n} Lieder)`;
		if (loc === 'cs') return `Přehrát celý příběh (${n} skladeb)`;
		if (loc === 'la') return `Cane Totam Fabulam (${n} carmina)`;
	}

	// `Story Sequence (N Songs)`
	if ((m = /^Story Sequence\s*\((\d+)\s+Songs?\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Sequéncia narrativa (${n} cançons)`;
		if (loc === 'fr-ca' || loc === 'fr') return `Séquence narrative (${n} chansons)`;
		if (loc === 'de') return `Erzählfolge (${n} Lieder)`;
		if (loc === 'cs') return `Dějové pořadí (${n} skladeb)`;
		if (loc === 'la') return `Ordo Fabulae (${n} carmina)`;
	}

	// `N-Song Curated Arc`
	if ((m = /^(\d+)-Song Curated Arc$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Arc narratiu en ${n} cançons`;
		if (loc === 'fr-ca' || loc === 'fr') return `Arc narratif en ${n} chansons`;
		if (loc === 'de') return `Kuratierter Erzählbogen (${n} Lieder)`;
		if (loc === 'cs') return `Kurátorský příběhový oblouk (${n} skladeb)`;
		if (loc === 'la') return `Cursus Fabulae ${n} Carminum`;
	}

	// `Curated by <curator>`
	if ((m = /^Curated by\s+(.+)$/.exec(text))) {
		const c = m[1];
		if (loc === 'x-valdauran') return `Seleccionat per ${c}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Sélectionné par ${c}`;
		if (loc === 'de') return `Kuratiert von ${c}`;
		if (loc === 'cs') return `Sestavil(a): ${c}`;
		if (loc === 'la') return `Curatum ab ${c}`;
	}

	// `Saved Custom Playlists (N)`
	if ((m = /^Saved Custom Playlists\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Listas personalizadas gardadas (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Listes personnalisées enregistrées (${n})`;
		if (loc === 'de') return `Gespeicherte eigene Wiedergabelisten (${n})`;
		if (loc === 'cs') return `Uložené vlastní seznamy skladeb (${n})`;
		if (loc === 'la') return `Ordines Proprii Servati (${n})`;
	}

	// `Add Songs to "..."`
	if ((m = /^Add Songs to\s+[“"](.+)[”"]$/.exec(text))) {
		const t = m[1];
		if (loc === 'x-valdauran') return `Apondre de cançons a « ${t} »`;
		if (loc === 'fr-ca' || loc === 'fr') return `Ajouter des chansons à « ${t} »`;
		if (loc === 'de') return `Lieder zu „${t}“ hinzufügen`;
		if (loc === 'cs') return `Přidat písně do „${t}“`;
		if (loc === 'la') return `Adde Carmina ad « ${t} »`;
	}

	// `Searching N playable tracks`
	if ((m = /^Searching\s+(\d+)\s+playable tracks$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Recèrca demest ${n} pèças disponiblas`;
		if (loc === 'fr-ca' || loc === 'fr') return `Recherche parmi ${n} pistes écoutables`;
		if (loc === 'de') return `Suche in ${n} abspielbaren Titeln`;
		if (loc === 'cs') return `Hledání v ${n} přehratelných skladbách`;
		if (loc === 'la') return `Quaeritur inter ${n} carmina parata`;
	}

	// `POV: <name>`
	if ((m = /^POV:\s*(.+)$/.exec(text))) {
		const p = m[1];
		if (loc === 'x-valdauran') return `Punt de vista : ${p}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Point de vue : ${p}`;
		if (loc === 'de') return `Perspektive: ${p}`;
		if (loc === 'cs') return `Pohled postavy: ${p}`;
		if (loc === 'la') return `Persona Narrans: ${p}`;
	}

	// `From <album> (<year>)`
	if ((m = /^From\s+(.+)\s+\((\d{4})\)$/.exec(text))) {
		const [, alb, yr] = m;
		if (loc === 'x-valdauran') return `Trach de ${alb} (${yr})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Tiré de ${alb} (${yr})`;
		if (loc === 'de') return `Aus ${alb} (${yr})`;
		if (loc === 'cs') return `Z alba ${alb} (${yr})`;
		if (loc === 'la') return `Ex albo ${alb} (${yr})`;
	}

	// `From <album> by <artist>.`
	if ((m = /^From\s+(.+)\s+by\s+(.+)\.$/.exec(text))) {
		const [, alb, art] = m;
		if (loc === 'x-valdauran') return `Trach de ${alb} per ${art}.`;
		if (loc === 'fr-ca' || loc === 'fr') return `Tiré de ${alb} par ${art}.`;
		if (loc === 'de') return `Aus ${alb} von ${art}.`;
		if (loc === 'cs') return `Z alba ${alb} od ${art}.`;
		if (loc === 'la') return `Ex albo ${alb} gregis ${art}.`;
	}

	// Radio Rock Opera badges
	if ((m = /^🎭\s*Rock Opera Series\s*\((\d+)\s+of\s+(\d+)\)$/.exec(text))) {
		const [, a, b] = m;
		if (loc === 'x-valdauran') return `🎭 Sèria d’Opèras Rock (${a} sus ${b})`;
		if (loc === 'fr-ca' || loc === 'fr') return `🎭 Série d’opéras rock (${a} sur ${b})`;
		if (loc === 'de') return `🎭 Rockopern-Reihe (${a} von ${b})`;
		if (loc === 'cs') return `🎭 Série rockových oper (${a} z ${b})`;
		if (loc === 'la') return `🎭 Series Operarum (${a} ex ${b})`;
	}
	if ((m = /^🎭\s*Full Rock Opera\s*\((\d+)\s+of\s+(\d+)\)$/.exec(text))) {
		const [, a, b] = m;
		if (loc === 'x-valdauran') return `🎭 Opèra Rock complet (${a} sus ${b})`;
		if (loc === 'fr-ca' || loc === 'fr') return `🎭 Opéra rock complet (${a} sur ${b})`;
		if (loc === 'de') return `🎭 Vollständige Rockoper (${a} von ${b})`;
		if (loc === 'cs') return `🎭 Celá rocková opera (${a} z ${b})`;
		if (loc === 'la') return `🎭 Opera Musica Integra (${a} ex ${b})`;
	}
	if ((m = /^🎭\s*Series\s+(\d+)\/(\d+)$/.exec(text))) {
		const [, a, b] = m;
		if (loc === 'x-valdauran') return `🎭 Sèria ${a}/${b}`;
		if (loc === 'fr-ca' || loc === 'fr') return `🎭 Série ${a}/${b}`;
		if (loc === 'de') return `🎭 Reihe ${a}/${b}`;
		if (loc === 'cs') return `🎭 Série ${a}/${b}`;
		if (loc === 'la') return `🎭 Series ${a}/${b}`;
	}
	if ((m = /^🎭\s*Opera\s+(\d+)\/(\d+)$/.exec(text))) {
		const [, a, b] = m;
		if (loc === 'x-valdauran') return `🎭 Opèra ${a}/${b}`;
		if (loc === 'fr-ca' || loc === 'fr') return `🎭 Opéra ${a}/${b}`;
		if (loc === 'de') return `🎭 Oper ${a}/${b}`;
		if (loc === 'cs') return `🎭 Opera ${a}/${b}`;
		if (loc === 'la') return `🎭 Opera ${a}/${b}`;
	}

	// `Also on <Service>`
	if ((m = /^Also on\s+(.+)$/.exec(text))) {
		const svc = m[1];
		if (loc === 'x-valdauran') return `Tanben sus ${svc}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Aussi sur ${svc}`;
		if (loc === 'de') return `Auch auf ${svc}`;
		if (loc === 'cs') return `Také na ${svc}`;
		if (loc === 'la') return `Etiam in ${svc}`;
	}

	// `Share "<title>"`
	if ((m = /^Share\s+[“"](.+)[”"]$/.exec(text))) {
		const t = m[1];
		if (loc === 'x-valdauran') return `Partatjar « ${t} »`;
		if (loc === 'fr-ca' || loc === 'fr') return `Partager « ${t} »`;
		if (loc === 'de') return `„${t}“ teilen`;
		if (loc === 'cs') return `Sdílet „${t}“`;
		if (loc === 'la') return `Partire « ${t} »`;
	}

	// `Start directly at Scene N` / `Start at current moment (M:SS)`
	if ((m = /^Start directly at Scene\s+(\d+)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Començar dirèctament a la scèna ${n}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Démarrer directement à la scène ${n}`;
		if (loc === 'de') return `Direkt bei Szene ${n} starten`;
		if (loc === 'cs') return `Spustit přímo od scény ${n}`;
		if (loc === 'la') return `Incipe recta a Scaena ${n}`;
	}
	if ((m = /^Start at current moment\s*\(([0-9:]+)\)$/.exec(text))) {
		const ts = m[1];
		if (loc === 'x-valdauran') return `Començar al moment actual (${ts})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Démarrer au moment actuel (${ts})`;
		if (loc === 'de') return `Ab aktuellem Zeitpunkt starten (${ts})`;
		if (loc === 'cs') return `Spustit od aktuálního času (${ts})`;
		if (loc === 'la') return `Incipe a puncto praesenti (${ts})`;
	}

	// SearchFilterModal counters
	if ((m = /^Direct Song & Sing-Along Matches\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Cançons e parolas sincronizadas (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Chansons et paroles synchronisées (${n})`;
		if (loc === 'de') return `Direkte Lied- & Mitsing-Treffer (${n})`;
		if (loc === 'cs') return `Nalezené písně a zpěv s textem (${n})`;
		if (loc === 'la') return `Carmina et Verba Congruentia (${n})`;
	}
	if ((m = /^Direct Album Matches\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Albums correspondents (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Albums correspondants (${n})`;
		if (loc === 'de') return `Direkte Album-Treffer (${n})`;
		if (loc === 'cs') return `Nalezená alba (${n})`;
		if (loc === 'la') return `Alba Congruentia (${n})`;
	}
	if ((m = /^All Releases\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Totas las sortidas (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Toutes les parutions (${n})`;
		if (loc === 'de') return `Alle Veröffentlichungen (${n})`;
		if (loc === 'cs') return `Všechna vydání (${n})`;
		if (loc === 'la') return `Omnes Editiones (${n})`;
	}
	if ((m = /^All\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Tot (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Tout (${n})`;
		if (loc === 'de') return `Alle (${n})`;
		if (loc === 'cs') return `Vše (${n})`;
		if (loc === 'la') return `Omnia (${n})`;
	}
	if ((m = /^Studio\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Estúdio (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Studio (${n})`;
		if (loc === 'de') return `Studio (${n})`;
		if (loc === 'cs') return `Studiová (${n})`;
		if (loc === 'la') return `Officina (${n})`;
	}
	if ((m = /^Live\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `En concèrt (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `En concert (${n})`;
		if (loc === 'de') return `Live (${n})`;
		if (loc === 'cs') return `Živě (${n})`;
		if (loc === 'la') return `Viva (${n})`;
	}
	if ((m = /^Compilations\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Compilacions (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Compilations (${n})`;
		if (loc === 'de') return `Kompilationen (${n})`;
		if (loc === 'cs') return `Kompilace (${n})`;
		if (loc === 'la') return `Collectanea (${n})`;
	}
	if ((m = /^Soundtracks\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Bandas originalas (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Bandes originales (${n})`;
		if (loc === 'de') return `Soundtracks (${n})`;
		if (loc === 'cs') return `Soundtracky (${n})`;
		if (loc === 'la') return `Musica Scaenica (${n})`;
	}
	if ((m = /^Released\s*\((\d+)\s+Songs?\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Publicat (${n} cançons)`;
		if (loc === 'fr-ca' || loc === 'fr') return `Paru (${n} chansons)`;
		if (loc === 'de') return `Veröffentlicht (${n} Lieder)`;
		if (loc === 'cs') return `Vydáno (${n} skladeb)`;
		if (loc === 'la') return `Editum (${n} carmina)`;
	}

	// Offline & Vault counters
	if ((m = /^Album Add-Ons\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Albums addicionals (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Modules d’albums (${n})`;
		if (loc === 'de') return `Album-Erweiterungen (${n})`;
		if (loc === 'cs') return `Rozšíření alb (${n})`;
		if (loc === 'la') return `Additamenta Alborum (${n})`;
	}
	if ((m = /^Installed High-Quality Studio Albums\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Albums d’estúdio Nauta Qualitat installats (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Albums studio Haute Qualité installés (${n})`;
		if (loc === 'de') return `Installierte Studioalben in Hoher Qualität (${n})`;
		if (loc === 'cs') return `Nainstalovaná studiová alba ve Vysoké kvalitě (${n})`;
		if (loc === 'la') return `Alba Summae Qualitatis Imposita (${n})`;
	}

	// Booklet & Album metadata labels
	if ((m = /^Story Era:\s*(.+)$/.exec(text))) {
		const d = formatLocalizedReleaseDate(loc, m[1]);
		if (loc === 'x-valdauran') return `Epòca del rècit : ${d}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Époque du récit : ${d}`;
		if (loc === 'de') return `Handlungsära: ${d}`;
		if (loc === 'cs') return `Dějová éra: ${d}`;
		if (loc === 'la') return `Aetas Fabulae: ${d}`;
	}
	if ((m = /^Published:\s*(.+)$/.exec(text))) {
		const d = formatLocalizedReleaseDate(loc, m[1]);
		if (loc === 'x-valdauran') return `Publicat : ${d}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Publié : ${d}`;
		if (loc === 'de') return `Veröffentlicht: ${d}`;
		if (loc === 'cs') return `Vydáno: ${d}`;
		if (loc === 'la') return `Editum: ${d}`;
	}
	if ((m = /^Companion (?:Book|Novel):\s*(.+)$/.exec(text))) {
		const b = m[1];
		if (loc === 'x-valdauran') return `Roman ligat : ${b}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Roman associé : ${b}`;
		if (loc === 'de') return `Begleitroman: ${b}`;
		if (loc === 'cs') return `Doprovodný román: ${b}`;
		if (loc === 'la') return `Liber Comes: ${b}`;
	}
	if ((m = /^Recording ID:\s*(.+)$/.exec(text))) {
		const id = m[1];
		if (loc === 'x-valdauran') return `Identificant d’enregistrament : ${id}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Identifiant d’enregistrement : ${id}`;
		if (loc === 'de') return `Aufnahme-ID: ${id}`;
		if (loc === 'cs') return `ID nahrávky: ${id}`;
		if (loc === 'la') return `Signum Sonorum: ${id}`;
	}

	// Album & Song structural badges & navigation
	if ((m = /^(\d+)-Disc CD Set\s*💿$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Cofret ${n} CD 💿`;
		if (loc === 'fr-ca' || loc === 'fr') return `Coffret ${n} CD 💿`;
		if (loc === 'de') return `${n}-CD-Set 💿`;
		if (loc === 'cs') return `Sada ${n} CD 💿`;
		if (loc === 'la') return `Collectio ${n} Orbium 💿`;
	}
	if ((m = /^Disc\s+(\d+),\s*Track\s+(\d+)$/.exec(text))) {
		const [, d, tr] = m;
		if (loc === 'x-valdauran') return `Disc ${d}, Pèça ${tr}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Disque ${d}, Piste ${tr}`;
		if (loc === 'de') return `CD ${d}, Titel ${tr}`;
		if (loc === 'cs') return `Disk ${d}, Skladba ${tr}`;
		if (loc === 'la') return `Orbis ${d}, Carmen ${tr}`;
	}
	if ((m = /^\(Disc\s+(\d+),\s*Track\s+(\d+)\)$/.exec(text))) {
		const [, d, tr] = m;
		if (loc === 'x-valdauran') return `(Disc ${d}, Pèça ${tr})`;
		if (loc === 'fr-ca' || loc === 'fr') return `(Disque ${d}, Piste ${tr})`;
		if (loc === 'de') return `(CD ${d}, Titel ${tr})`;
		if (loc === 'cs') return `(Disk ${d}, Skladba ${tr})`;
		if (loc === 'la') return `(Orbis ${d}, Carmen ${tr})`;
	}
	if ((m = /^Track\s+(\d+)\s+of\s+(\d+)$/.exec(text))) {
		const [, a, b] = m;
		if (loc === 'x-valdauran') return `Pèça ${a} sus ${b}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Piste ${a} sur ${b}`;
		if (loc === 'de') return `Titel ${a} von ${b}`;
		if (loc === 'cs') return `Skladba ${a} z ${b}`;
		if (loc === 'la') return `Carmen ${a} ex ${b}`;
	}
	if ((m = /^Featured Track Deep-Link\s*•\s*Disc\s+(\d+),\s*Track\s+(\d+)$/.exec(text))) {
		const [, d, tr] = m;
		if (loc === 'x-valdauran') return `Ligam dirècte • Disc ${d}, Pèça ${tr}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Lien direct • Disque ${d}, Piste ${tr}`;
		if (loc === 'de') return `Direktlink zum Lied • CD ${d}, Titel ${tr}`;
		if (loc === 'cs') return `Přímý odkaz na skladbu • Disk ${d}, Skladba ${tr}`;
		if (loc === 'la') return `Nexus Directus Carminis • Orbis ${d}, Carmen ${tr}`;
	}
	if ((m = /^(\d+)\s+Other Versions?$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `${n} ${n === '1' ? 'autra version' : 'autras versions'}`;
		if (loc === 'fr-ca' || loc === 'fr')
			return `${n} ${n === '1' ? 'autre version' : 'autres versions'}`;
		if (loc === 'de') return `${n} ${n === '1' ? 'weitere Version' : 'weitere Versionen'}`;
		if (loc === 'cs') return `${n} ${n === '1' ? 'další verze' : 'další verze'}`;
		if (loc === 'la') return `${n} ${n === '1' ? 'alia forma' : 'aliae formae'}`;
	}
	if ((m = /^(\d+)\s+Versions$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `${n} versions`;
		if (loc === 'fr-ca' || loc === 'fr') return `${n} versions`;
		if (loc === 'de') return `${n} Versionen`;
		if (loc === 'cs') return `${n} verze`;
		if (loc === 'la') return `${n} formae`;
	}
	if ((m = /^Other Versions\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Autras versions (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Autres versions (${n})`;
		if (loc === 'de') return `Weitere Versionen (${n})`;
		if (loc === 'cs') return `Další verze (${n})`;
		if (loc === 'la') return `Aliae Formae (${n})`;
	}
	if ((m = /^Other Versions & Recordings\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Autras versions e enregistraments (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Autres versions et enregistrements (${n})`;
		if (loc === 'de') return `Weitere Versionen & Aufnahmen (${n})`;
		if (loc === 'cs') return `Další verze a nahrávky (${n})`;
		if (loc === 'la') return `Aliae Formae et Acta (${n})`;
	}
	if ((m = /^Lore & Versions\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Rècit e versions (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Récit et versions (${n})`;
		if (loc === 'de') return `Hintergrund & Versionen (${n})`;
		if (loc === 'cs') return `Příběh a verze (${n})`;
		if (loc === 'la') return `Fabula et Formae (${n})`;
	}
	if (
		(m =
			/^(?:Related Recordings & Alternate Versions|Alternate Versions & Related Recordings)\s*\((\d+)\)$/.exec(
				text
			))
	) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Enregistraments ligats e versions alternativas (${n})`;
		if (loc === 'fr-ca' || loc === 'fr')
			return `Enregistrements associés et versions alternatives (${n})`;
		if (loc === 'de') return `Verwandte Aufnahmen & alternative Versionen (${n})`;
		if (loc === 'cs') return `Související nahrávky a alternativní verze (${n})`;
		if (loc === 'la') return `Aliae Formae et Cognata Acta (${n})`;
	}
	if ((m = /^▶\s*Compare All\s+(\d+)\s+Playable(?:\s+Versions)?$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `▶ Comparar las ${n} versions disponiblas`;
		if (loc === 'fr-ca' || loc === 'fr') return `▶ Comparer les ${n} versions écoutables`;
		if (loc === 'de') return `▶ Alle ${n} abspielbaren Versionen vergleichen`;
		if (loc === 'cs') return `▶ Porovnat všech ${n} přehratelných verzí`;
		if (loc === 'la') return `▶ Confer Omnes ${n} Formas`;
	}
	if ((m = /^←\s*Earlier Release\s*\((\d{4})\)$/.exec(text))) {
		const yr = m[1];
		if (loc === 'x-valdauran') return `← Sortida precedenta (${yr})`;
		if (loc === 'fr-ca' || loc === 'fr') return `← Parution précédente (${yr})`;
		if (loc === 'de') return `← Frühere Veröffentlichung (${yr})`;
		if (loc === 'cs') return `← Starší vydání (${yr})`;
		if (loc === 'la') return `← Editio Prior (${yr})`;
	}
	if ((m = /^Next Release\s*\((\d{4})\)\s*→$/.exec(text))) {
		const yr = m[1];
		if (loc === 'x-valdauran') return `Sortida seguenta (${yr}) →`;
		if (loc === 'fr-ca' || loc === 'fr') return `Parution suivante (${yr}) →`;
		if (loc === 'de') return `Nächste Veröffentlichung (${yr}) →`;
		if (loc === 'cs') return `Další vydání (${yr}) →`;
		if (loc === 'la') return `Editio Proxima (${yr}) →`;
	}
	if ((m = /^Opening track on\s+(.+)$/.exec(text))) {
		const alb = m[1];
		if (loc === 'x-valdauran') return `Pèça de dobertura sus ${alb}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Piste d’ouverture sur ${alb}`;
		if (loc === 'de') return `Eröffnungslied auf ${alb}`;
		if (loc === 'cs') return `Úvodní skladba alba ${alb}`;
		if (loc === 'la') return `Carmen primum in ${alb}`;
	}
	if ((m = /^Closing track on\s+(.+)$/.exec(text))) {
		const alb = m[1];
		if (loc === 'x-valdauran') return `Pèça finala sus ${alb}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Piste de clôture sur ${alb}`;
		if (loc === 'de') return `Abschlusslied auf ${alb}`;
		if (loc === 'cs') return `Závěrečná skladba alba ${alb}`;
		if (loc === 'la') return `Carmen ultimum in ${alb}`;
	}
	if ((m = /^Story Cinema\s*•\s*(\d+)\s+Synchronized Scenes$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Cinèma Narratiu • ${n} scènas sincronizadas`;
		if (loc === 'fr-ca' || loc === 'fr') return `Cinéma Narratif • ${n} scènes synchronisées`;
		if (loc === 'de') return `Story-Kino • ${n} synchronisierte Szenen`;
		if (loc === 'cs') return `Příběhové kino • ${n} synchronizovaných scén`;
		if (loc === 'la') return `Theatrum Fabularum • ${n} Scaenae Synchronae`;
	}
	if ((m = /^From the Same Narrative Era\s*\((\d{4})\)$/.exec(text))) {
		const yr = m[1];
		if (loc === 'x-valdauran') return `De la meteissa epòca narrativa (${yr})`;
		if (loc === 'fr-ca' || loc === 'fr') return `De la même époque narrative (${yr})`;
		if (loc === 'de') return `Aus derselben Handlungsära (${yr})`;
		if (loc === 'cs') return `Ze stejného příběhového období (${yr})`;
		if (loc === 'la') return `Ex Eadem Aetate Fabulae (${yr})`;
	}
	if ((m = /^More by\s+(.+)$/.exec(text))) {
		const a = m[1];
		if (loc === 'x-valdauran') return `Mai d’albums de ${a}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Plus de parutions par ${a}`;
		if (loc === 'de') return `Mehr von ${a}`;
		if (loc === 'cs') return `Další tvorba od ${a}`;
		if (loc === 'la') return `Plura ab ${a}`;
	}
	if ((m = /^Full\s+(.+)\s+Discography\s*→$/.exec(text))) {
		const a = m[1];
		if (loc === 'x-valdauran') return `Discografia completa de ${a} →`;
		if (loc === 'fr-ca' || loc === 'fr') return `Discographie complète de ${a} →`;
		if (loc === 'de') return `Gesamte Diskografie von ${a} →`;
		if (loc === 'cs') return `Celá diskografie ${a} →`;
		if (loc === 'la') return `Tota Discographia ${a} →`;
	}
	if ((m = /^Explore Official\s+(.+)\s+Story Archive$/.exec(text))) {
		const a = m[1];
		if (loc === 'x-valdauran') return `Explorar l’archiu narratiu oficial de ${a}`;
		if (loc === 'fr-ca' || loc === 'fr')
			return `Explorer les archives narratives officielles de ${a}`;
		if (loc === 'de') return `Offizielles Erzählarchiv von ${a} entdecken`;
		if (loc === 'cs') return `Prozkoumat oficiální příběhový archiv ${a}`;
		if (loc === 'la') return `Inspice Tabularium Publicum ${a}`;
	}
	if ((m = /^(.+)\s+Lore Archive \(RaggieSoft\.com\)$/.exec(text))) {
		const a = m[1];
		if (loc === 'x-valdauran') return `Archiu narratiu de ${a} (RaggieSoft.com)`;
		if (loc === 'fr-ca' || loc === 'fr') return `Archives narratives de ${a} (RaggieSoft.com)`;
		if (loc === 'de') return `Erzählarchiv von ${a} (RaggieSoft.com)`;
		if (loc === 'cs') return `Příběhový archiv ${a} (RaggieSoft.com)`;
		if (loc === 'la') return `Tabularium Fabulae ${a} (RaggieSoft.com)`;
	}
	if ((m = /^(.+)\s+Chronology$/.exec(text))) {
		const a = m[1];
		if (loc === 'x-valdauran') return `Cronologia de ${a}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Chronologie de ${a}`;
		if (loc === 'de') return `Chronologie von ${a}`;
		if (loc === 'cs') return `Chronologie ${a}`;
		if (loc === 'la') return `Ordo Temporum ${a}`;
	}
	if ((m = /^(.+)\s+Profile\s*→$/.exec(text))) {
		const a = m[1];
		if (loc === 'x-valdauran') return `Perfil de ${a} →`;
		if (loc === 'fr-ca' || loc === 'fr') return `Profil de ${a} →`;
		if (loc === 'de') return `Profil von ${a} →`;
		if (loc === 'cs') return `Profil ${a} →`;
		if (loc === 'la') return `Pagina ${a} →`;
	}
	if (
		(m = /^Songs from\s+(.+)\s+appear in these multi-era Engine Room Records playlists$/.exec(text))
	) {
		const alb = m[1];
		if (loc === 'x-valdauran')
			return `De cançons de ${alb} figuran dins aquestas listas multi-epòcas d’Engine Room Records`;
		if (loc === 'fr-ca' || loc === 'fr')
			return `Des chansons de ${alb} figurent dans ces listes multi-époques d’Engine Room Records`;
		if (loc === 'de')
			return `Lieder aus ${alb} erscheinen in diesen epochenübergreifenden Wiedergabelisten von Engine Room Records`;
		if (loc === 'cs')
			return `Písně z alba ${alb} se objevují v těchto průřezových seznamech skladeb Engine Room Records`;
		if (loc === 'la')
			return `Carmina ex ${alb} in his ordinibus plurium aetatum Engine Room Records inveniuntur`;
	}
	if ((m = /^▶\s*Play\s+[“"](.+)[”"]$/.exec(text))) {
		const t = m[1];
		if (loc === 'x-valdauran') return `▶ Escotar « ${t} »`;
		if (loc === 'fr-ca' || loc === 'fr') return `▶ Écouter « ${t} »`;
		if (loc === 'de') return `▶ „${t}“ abspielen`;
		if (loc === 'cs') return `▶ Přehrát „${t}“`;
		if (loc === 'la') return `▶ Cane « ${t} »`;
	}
	if ((m = /^Queue\s*\((\d+)\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Fila (${n})`;
		if (loc === 'fr-ca' || loc === 'fr') return `File (${n})`;
		if (loc === 'de') return `Warteschlange (${n})`;
		if (loc === 'cs') return `Fronta (${n})`;
		if (loc === 'la') return `Ordo (${n})`;
	}
	if ((m = /^Next:\s*(.+)$/.exec(text))) {
		const line = m[1];
		if (loc === 'x-valdauran') return `Seguent : ${line}`;
		if (loc === 'fr-ca' || loc === 'fr') return `À suivre : ${line}`;
		if (loc === 'de') return `Als Nächstes: ${line}`;
		if (loc === 'cs') return `Následuje: ${line}`;
		if (loc === 'la') return `Sequitur: ${line}`;
	}
	if ((m = /^Now playing\s+(.+)\s+by\s+(.+)\.$/.exec(text))) {
		const [, t, a] = m;
		if (loc === 'x-valdauran') return `En escota : ${t} per ${a}.`;
		if (loc === 'fr-ca' || loc === 'fr') return `Lecture en cours : ${t} par ${a}.`;
		if (loc === 'de') return `Es läuft ${t} von ${a}.`;
		if (loc === 'cs') return `Právě hraje ${t} od ${a}.`;
		if (loc === 'la') return `Nunc canit ${t} ab ${a}.`;
	}
	if (
		(m =
			/^Every known studio recording, early demo, alternate mix, and live concert performance of\s+(.+)\s+across the Engine Room Records catalog\.$/.exec(
				text
			))
	) {
		const t = m[1];
		if (loc === 'x-valdauran')
			return `Cada enregistrament d’estúdio conegut, maqueta primièra, mesclatge alternatiu e interpretacion en concèrt de ${t} dins lo catalòg d’Engine Room Records.`;
		if (loc === 'fr-ca' || loc === 'fr')
			return `Chaque enregistrement studio connu, première maquette, mixage alternatif et prestation en concert de ${t} à travers le catalogue d’Engine Room Records.`;
		if (loc === 'de')
			return `Jede bekannte Studioaufnahme, frühe Demo, alternative Abmischung und Live-Konzertfassung von ${t} im Katalog von Engine Room Records.`;
		if (loc === 'cs')
			return `Každá známá studiová nahrávka, rané demo, alternativní mix a živé koncertní provedení písně ${t} napříč katalogem Engine Room Records.`;
		if (loc === 'la')
			return `Omne exemplar officinae notum, rudimentum primum, mixtura alterna et actio viva carminis ${t} per catalogum Engine Room Records.`;
	}
	if ((m = /^Album Sequence\s*\((\d+)\s+Tracks?\)$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Sequéncia de l’album (${n} pèças)`;
		if (loc === 'fr-ca' || loc === 'fr') return `Séquence de l’album (${n} pistes)`;
		if (loc === 'de') return `Albumfolge (${n} Titel)`;
		if (loc === 'cs') return `Pořadí alba (${n} skladeb)`;
		if (loc === 'la') return `Ordo Albi (${n} carmina)`;
	}
	if ((m = /^Enjoying\s+(.+)\?$/.exec(text))) {
		const alb = m[1];
		if (loc === 'x-valdauran') return `Vos agrada ${alb} ?`;
		if (loc === 'fr-ca' || loc === 'fr') return `Vous appréciez ${alb} ?`;
		if (loc === 'de') return `Gefällt Ihnen ${alb}?`;
		if (loc === 'cs') return `Líbí se vám ${alb}?`;
		if (loc === 'la') return `Placetne tibi ${alb}?`;
	}
	if ((m = /^\(Device browser storage available:\s*(.+)\)$/.exec(text))) {
		const b = m[1];
		if (loc === 'x-valdauran') return `(Espaci disponible dins lo navigador : ${b})`;
		if (loc === 'fr-ca' || loc === 'fr')
			return `(Espace disponible dans le navigateur de l’appareil : ${b})`;
		if (loc === 'de') return `(Verfügbarer Browser-Speicher auf dem Gerät: ${b})`;
		if (loc === 'cs') return `(Dostupné úložiště prohlížeče v zařízení: ${b})`;
		if (loc === 'la') return `(Spatium navigatri in instrumento reliquum: ${b})`;
	}
	if ((m = /^Added\s+[“"](.+)[”"]\s+to\s+[“"](.+)[”"]!$/.exec(text))) {
		const [, t, pl] = m;
		if (loc === 'x-valdauran') return `« ${t} » es estada aponduda a « ${pl} » !`;
		if (loc === 'fr-ca' || loc === 'fr') return `« ${t} » a été ajoutée à « ${pl} » !`;
		if (loc === 'de') return `„${t}“ wurde zu „${pl}“ hinzugefügt!`;
		if (loc === 'cs') return `Skladba „${t}“ byla přidána do „${pl}“!`;
		if (loc === 'la') return `« ${t} » addita est ad « ${pl} »!`;
	}
	if ((m = /^Created playlist\s+[“"](.+)[”"]\s+with\s+[“"](.+)[”"]!$/.exec(text))) {
		const [, pl, t] = m;
		if (loc === 'x-valdauran') return `Lista « ${pl} » creada amb « ${t} » !`;
		if (loc === 'fr-ca' || loc === 'fr') return `Liste « ${pl} » créée avec « ${t} » !`;
		if (loc === 'de') return `Wiedergabeliste „${pl}“ mit „${t}“ erstellt!`;
		if (loc === 'cs') return `Seznam skladeb „${pl}“ byl vytvořen s písní „${t}“!`;
		if (loc === 'la') return `Ordo « ${pl} » creatus est cum « ${t} »!`;
	}
	if ((m = /^(\d+)\s+(?:tracks?|songs?)$/i.exec(text))) {
		const n = m[1];
		const one = n === '1';
		if (loc === 'x-valdauran') return `${n} ${one ? 'cançon' : 'cançons'}`;
		if (loc === 'fr-ca' || loc === 'fr') return `${n} ${one ? 'chanson' : 'chansons'}`;
		if (loc === 'de') return `${n} ${one ? 'Lied' : 'Lieder'}`;
		if (loc === 'cs')
			return `${n} ${one ? 'skladba' : Number(n) >= 2 && Number(n) <= 4 ? 'skladby' : 'skladeb'}`;
		if (loc === 'la') return `${n} ${one ? 'carmen' : 'carmina'}`;
	}
	if ((m = /^DSP Verification\s*\((.+)\)\s*↗$/.exec(text))) {
		const a = m[1];
		if (loc === 'x-valdauran') return `Verificacion DSP (${a}) ↗`;
		if (loc === 'fr-ca' || loc === 'fr') return `Vérification DSP (${a}) ↗`;
		if (loc === 'de') return `DSP-Verifizierung (${a}) ↗`;
		if (loc === 'cs') return `Ověření DSP (${a}) ↗`;
		if (loc === 'la') return `Probatio DSP (${a}) ↗`;
	}
	if ((m = /^Read the\s+(.+)\s+Novel at Ocean View Archives\s*↗$/.exec(text))) {
		const n = m[1];
		if (loc === 'x-valdauran') return `Legir lo roman ${n} sus Ocean View Archives ↗`;
		if (loc === 'fr-ca' || loc === 'fr') return `Lire le roman ${n} sur Ocean View Archives ↗`;
		if (loc === 'de') return `Den Roman ${n} in den Ocean View Archives lesen ↗`;
		if (loc === 'cs') return `Číst román ${n} v Ocean View Archives ↗`;
		if (loc === 'la') return `Lege librum ${n} in Ocean View Archives ↗`;
	}
	if ((m = /^(\d+)\s+Songs?\s*•\s*(\d+)\s*min\s*(\d+)\s*sec$/.exec(text))) {
		const [, n, mn, sc] = m;
		if (loc === 'x-valdauran') return `${n} cançons • ${mn} min ${sc} s`;
		if (loc === 'fr-ca' || loc === 'fr') return `${n} chansons • ${mn} min ${sc} s`;
		if (loc === 'de') return `${n} Lieder • ${mn} Min. ${sc} Sek.`;
		if (loc === 'cs') return `${n} skladeb • ${mn} min ${sc} s`;
		if (loc === 'la') return `${n} carmina • ${mn} min ${sc} s`;
	}
	if (
		(m =
			/^Manage albums saved on this device for offline listening, export or restore your personal favorites & playlists, or import purchased High-Quality Album Add-Ons\.\s*\((.+)\)$/.exec(
				text
			))
	) {
		const tail = m[1];
		const base =
			MUSIC_UI_EXTRA_PHRASES[loc]?.[
				'Manage albums saved on this device for offline listening, export or restore your personal favorites & playlists, or import purchased High-Quality Album Add-Ons.'
			];
		if (base) return `${base} (${tail})`;
	}
	if ((m = /^(.+)\s+\((\d+)\s+Songs?\)$/.exec(text))) {
		const [, alb, n] = m;
		if (loc === 'x-valdauran') return `${alb} (${n} cançons)`;
		if (loc === 'fr-ca' || loc === 'fr') return `${alb} (${n} chansons)`;
		if (loc === 'de') return `${alb} (${n} Lieder)`;
		if (loc === 'cs') return `${alb} (${n} skladeb)`;
		if (loc === 'la') return `${alb} (${n} carmina)`;
	}
	// Dynamic aria-labels & tooltips
	if ((m = /^Play\s+(.+)\s+in The Listening Room$/.exec(text))) {
		const t = m[1];
		if (loc === 'x-valdauran') return `Escotar ${t} dins La Sala d’Escota`;
		if (loc === 'fr-ca' || loc === 'fr') return `Écouter ${t} dans La Salle d’Écoute`;
		if (loc === 'de') return `${t} im Hörraum abspielen`;
		if (loc === 'cs') return `Přehrát ${t} v Poslechové místnosti`;
		if (loc === 'la') return `Cane ${t} in Conclavi Auditionis`;
	}
	if ((m = /^Play\s+(.+)\s+in full-screen Story Cinema from this scene$/.exec(text))) {
		const t = m[1];
		if (loc === 'x-valdauran')
			return `Escotar ${t} en Cinèma Narratiu plen ecran a partir d’aquesta scèna`;
		if (loc === 'fr-ca' || loc === 'fr')
			return `Écouter ${t} en Cinéma Narratif plein écran depuis cette scène`;
		if (loc === 'de') return `${t} ab dieser Szene im Vollbild-Story-Kino abspielen`;
		if (loc === 'cs') return `Přehrát ${t} v celoobrazovkovém Příběhovém kině od této scény`;
		if (loc === 'la') return `Cane ${t} in Theatro Fabularum ab hac scaena`;
	}
	if ((m = /^Preview Story Cinema scenes for\s+(.+)$/.exec(text))) {
		const t = m[1];
		if (loc === 'x-valdauran') return `Apercebut de las scènas de Cinèma Narratiu per ${t}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Aperçu des scènes de Cinéma Narratif pour ${t}`;
		if (loc === 'de') return `Vorschau der Story-Kino-Szenen für ${t}`;
		if (loc === 'cs') return `Náhled scén Příběhového kina pro ${t}`;
		if (loc === 'la') return `Praevisio scaenarum Theatri Fabularum pro ${t}`;
	}
	if ((m = /^Preview Scene\s+(\d+)\s*\(([^)]+)\)\s*—\s*(.+)$/.exec(text))) {
		const [, n, ts, rest] = m;
		if (loc === 'x-valdauran') return `Apercebut de la scèna ${n} (${ts}) — ${rest}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Aperçu de la scène ${n} (${ts}) — ${rest}`;
		if (loc === 'de') return `Vorschau Szene ${n} (${ts}) — ${rest}`;
		if (loc === 'cs') return `Náhled scény ${n} (${ts}) — ${rest}`;
		if (loc === 'la') return `Scaena ${n} (${ts}) — ${rest}`;
	}
	if (
		(m = /^Copy a direct link that opens\s+(.+)\s+straight into the Story Cinema Stage$/.exec(text))
	) {
		const t = m[1];
		if (loc === 'x-valdauran')
			return `Copiar un ligam dirècte que dobrís ${t} dins la Scèna de Cinèma Narratiu`;
		if (loc === 'fr-ca' || loc === 'fr')
			return `Copier un lien direct ouvrant ${t} dans la Scène de Cinéma Narratif`;
		if (loc === 'de')
			return `Direktlink kopieren, der ${t} unmittelbar in der Story-Kino-Bühne öffnet`;
		if (loc === 'cs') return `Zkopírovat přímý odkaz, který otevře ${t} rovnou v Příběhovém kině`;
		if (loc === 'la') return `exscribe nexum rectum qui ${t} in Theatro Fabularum aperit`;
	}
	if ((m = /^Share\s+(.+)\s+on Bluesky, Facebook, or clipboard$/.exec(text))) {
		const t = m[1];
		if (loc === 'x-valdauran')
			return `Partatjar ${t} sus Bluesky, Facebook o dins lo quichapapièrs`;
		if (loc === 'fr-ca' || loc === 'fr')
			return `Partager ${t} sur Bluesky, Facebook ou dans le presse-papiers`;
		if (loc === 'de') return `${t} auf Bluesky, Facebook oder per Zwischenablage teilen`;
		if (loc === 'cs') return `Sdílet ${t} na Bluesky, Facebooku nebo do schránky`;
		if (loc === 'la') return `Partire ${t} in Bluesky, Facebook vel tabula`;
	}
	if ((m = /^Preview\s+(.+)\s+\(128kbps stream\)$/.exec(text))) {
		const t = m[1];
		if (loc === 'x-valdauran') return `Escotar un apercebut de ${t} (flux 128 kbps)`;
		if (loc === 'fr-ca' || loc === 'fr') return `Écouter un extrait de ${t} (flux 128 kbps)`;
		if (loc === 'de') return `${t} anhören (128-kbps-Stream)`;
		if (loc === 'cs') return `Přehrát ukázku ${t} (128kbps stream)`;
		if (loc === 'la') return `Audi ${t} (128 kbps)`;
	}
	if ((m = /^Play\s+(.+)\s+by\s+(.+)$/.exec(text))) {
		const [, t, a] = m;
		if (loc === 'x-valdauran') return `Escotar ${t} per ${a}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Écouter ${t} par ${a}`;
		if (loc === 'de') return `${t} von ${a} abspielen`;
		if (loc === 'cs') return `Přehrát ${t} od ${a}`;
		if (loc === 'la') return `Cane ${t} ab ${a}`;
	}
	if ((m = /^Lyrics and lore for\s+(.+)$/.exec(text))) {
		const t = m[1];
		if (loc === 'x-valdauran') return `Parolas e rècit per ${t}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Paroles et récit pour ${t}`;
		if (loc === 'de') return `Liedtext und Hintergrund zu ${t}`;
		if (loc === 'cs') return `Text a příběh písně ${t}`;
		if (loc === 'la') return `Verba et historia carminis ${t}`;
	}
	if ((m = /^Toggle repeat mode \(currently\s+(.+)\)$/.exec(text))) {
		const mode = m[1];
		if (loc === 'x-valdauran') return `Cambiar lo mòde de repeticion (actualament : ${mode})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Changer le mode de répétition (actuel : ${mode})`;
		if (loc === 'de') return `Wiederholungsmodus wechseln (aktuell: ${mode})`;
		if (loc === 'cs') return `Přepnout režim opakování (nyní: ${mode})`;
		if (loc === 'la') return `Muta modum iterationis (nunc: ${mode})`;
	}
	if ((m = /^Switch Sound Preset \((.+)\)$/.exec(text))) {
		const p = m[1];
		if (loc === 'x-valdauran') return `Cambiar lo perfil sonòr (${p})`;
		if (loc === 'fr-ca' || loc === 'fr') return `Changer le profil sonore (${p})`;
		if (loc === 'de') return `Klangprofil wechseln (${p})`;
		if (loc === 'cs') return `Přepnout zvukový profil (${p})`;
		if (loc === 'la') return `Muta modum soni (${p})`;
	}
	if ((m = /^Share\s+(.+)$/.exec(text))) {
		const t = m[1];
		if (loc === 'x-valdauran') return `Partatjar ${t}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Partager ${t}`;
		if (loc === 'de') return `${t} teilen`;
		if (loc === 'cs') return `Sdílet ${t}`;
		if (loc === 'la') return `Partire ${t}`;
	}
	if (
		(m = /^Compare\s+(\d+)\s+other\s+versions?(?:\s+and\s+recordings)?\s+of\s+(.+)$/.exec(text))
	) {
		const [, n, t] = m;
		if (loc === 'x-valdauran') return `Comparar ${n} autras versions de ${t}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Comparer ${n} autres versions de ${t}`;
		if (loc === 'de') return `${n} weitere Versionen von ${t} vergleichen`;
		if (loc === 'cs') return `Porovnat ${n} další verze písně ${t}`;
		if (loc === 'la') return `Confer ${n} alias formas carminis ${t}`;
	}
	if (
		(m =
			/^Inspect ISRC\s+([A-Z0-9]+)\s+in the Official Engine Room Records ISRC Registry(?:\s*&\s*Decoder)?$/.exec(
				text
			))
	) {
		const code = m[1];
		if (loc === 'x-valdauran')
			return `Consultar l’ISRC ${code} dins lo Registre oficial ISRC d’Engine Room Records`;
		if (loc === 'fr-ca' || loc === 'fr')
			return `Consulter l’ISRC ${code} dans le Registre officiel ISRC d’Engine Room Records`;
		if (loc === 'de')
			return `ISRC ${code} im offiziellen ISRC-Register von Engine Room Records prüfen`;
		if (loc === 'cs') return `Zobrazit ISRC ${code} v oficiálním registru ISRC Engine Room Records`;
		if (loc === 'la') return `Inspice ISRC ${code} in Tabulario Publico Engine Room Records`;
	}
	if ((m = /^Play\s+(.+)\s+(?:and open|with)\s+full-screen synced Sing-Along lyrics$/.exec(text))) {
		const t = m[1];
		if (loc === 'x-valdauran') return `Escotar ${t} amb las parolas sincronizadas en ecran complet`;
		if (loc === 'fr-ca' || loc === 'fr')
			return `Écouter ${t} avec les paroles synchronisées plein écran`;
		if (loc === 'de') return `${t} mit synchronisierten Liedtexten im Vollbild abspielen`;
		if (loc === 'cs') return `Přehrát ${t} se synchronizovanými texty na celou obrazovku`;
		if (loc === 'la') return `Cane ${t} cum verbis synchronis in plena specula`;
	}
	if ((m = /^Download raw 128kbps MP3 \((.+)\)\s*—\s*CC BY-SA 4\.0$/.exec(text))) {
		const t = m[1];
		if (loc === 'x-valdauran') return `Telecargar lo MP3 128 kbps (${t}) — CC BY-SA 4.0`;
		if (loc === 'fr-ca' || loc === 'fr') return `Télécharger le MP3 128 kbps (${t}) — CC BY-SA 4.0`;
		if (loc === 'de') return `128-kbps-MP3 herunterladen (${t}) — CC BY-SA 4.0`;
		if (loc === 'cs') return `Stáhnout MP3 128 kbps (${t}) — CC BY-SA 4.0`;
		if (loc === 'la') return `Demitte MP3 128 kbps (${t}) — CC BY-SA 4.0`;
	}
	if ((m = /^Open full song page for\s+(.+)$/.exec(text))) {
		const t = m[1];
		if (loc === 'x-valdauran') return `Dobrir la pagina completa de la cançon ${t}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Ouvrir la page complète de la chanson ${t}`;
		if (loc === 'de') return `Vollständige Liedseite für ${t} öffnen`;
		if (loc === 'cs') return `Otevřít samostatnou stránku písně ${t}`;
		if (loc === 'la') return `Aperi paginam carminis ${t}`;
	}
	if (
		(m = /^Copy a direct link that opens\s+(.+)\s+straight into full-screen Stage View$/.exec(text))
	) {
		const t = m[1];
		if (loc === 'x-valdauran')
			return `Copiar un ligam dirècte que dobrís ${t} dins la Vista Scèna plen ecran`;
		if (loc === 'fr-ca' || loc === 'fr')
			return `Copier un lien direct ouvrant ${t} en Mode Scène plein écran`;
		if (loc === 'de') return `Direktlink kopieren, der ${t} in der Vollbild-Bühnenansicht öffnet`;
		if (loc === 'cs') return `Zkopírovat přímý odkaz otevírající ${t} v Jevištním zobrazení`;
		if (loc === 'la') return `Exscribe nexum rectum qui ${t} in Conspectu Scaenae aperit`;
	}
	if ((m = /^Add\s+(.+)\s+to a custom playlist$/.exec(text))) {
		const t = m[1];
		if (loc === 'x-valdauran') return `Apondre ${t} a una lista personalizada`;
		if (loc === 'fr-ca' || loc === 'fr') return `Ajouter ${t} à une liste personnalisée`;
		if (loc === 'de') return `${t} zu einer eigenen Wiedergabeliste hinzufügen`;
		if (loc === 'cs') return `Přidat ${t} do vlastního seznamu skladeb`;
		if (loc === 'la') return `Adde ${t} ad ordinem proprium`;
	}
	if ((m = /^Play\s+(.+)\s+\(320 kbps High Quality\)$/.exec(text))) {
		const t = m[1];
		if (loc === 'x-valdauran') return `Escotar ${t} (Nauta Qualitat 320 kbps)`;
		if (loc === 'fr-ca' || loc === 'fr') return `Écouter ${t} (Haute Qualité 320 kbps)`;
		if (loc === 'de') return `${t} abspielen (320 kbps Hohe Qualität)`;
		if (loc === 'cs') return `Přehrát ${t} (Vysoká kvalita 320 kbps)`;
		if (loc === 'la') return `Cane ${t} (Summa Qualitate 320 kbps)`;
	}
	if ((m = /^Play\s+(.+)$/.exec(text))) {
		const t = m[1];
		if (loc === 'x-valdauran') return `Escotar ${t}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Écouter ${t}`;
		if (loc === 'de') return `${t} abspielen`;
		if (loc === 'cs') return `Přehrát ${t}`;
		if (loc === 'la') return `Cane ${t}`;
	}
	if ((m = /^View full album\s+(.+)\s+by\s+(.+)$/.exec(text))) {
		const [, alb, art] = m;
		if (loc === 'x-valdauran') return `Veire l’album complet ${alb} de ${art}`;
		if (loc === 'fr-ca' || loc === 'fr') return `Voir l’album complet ${alb} par ${art}`;
		if (loc === 'de') return `Vollständiges Album ${alb} von ${art} ansehen`;
		if (loc === 'cs') return `Zobrazit celé album ${alb} od ${art}`;
		if (loc === 'la') return `Vide totum album ${alb} ab ${art}`;
	}
	if ((m = /^Download free MP3 of\s+(.+)\s+under CC BY-SA 4\.0$/.exec(text))) {
		const t = m[1];
		if (loc === 'x-valdauran') return `Telecargar lo MP3 gratuit de ${t} jos CC BY-SA 4.0`;
		if (loc === 'fr-ca' || loc === 'fr')
			return `Télécharger le MP3 gratuit de ${t} sous CC BY-SA 4.0`;
		if (loc === 'de') return `Kostenloses MP3 von ${t} unter CC BY-SA 4.0 herunterladen`;
		if (loc === 'cs') return `Stáhnout zdarma MP3 písně ${t} pod CC BY-SA 4.0`;
		if (loc === 'la') return `Demitte gratis MP3 carminis ${t} sub CC BY-SA 4.0`;
	}
	if (
		(m = /^Copy a direct link that opens\s+(.+)\s+straight into this Story Cinema slideshow$/.exec(
			text
		))
	) {
		const t = m[1];
		if (loc === 'x-valdauran')
			return `Copiar un ligam dirècte que dobrís ${t} dins aqueste diaporama de Cinèma Narratiu`;
		if (loc === 'fr-ca' || loc === 'fr')
			return `Copier un lien direct ouvrant ${t} dans ce diaporama de Cinéma Narratif`;
		if (loc === 'de')
			return `Direktlink kopieren, der ${t} unmittelbar in diesem Story-Kino öffnet`;
		if (loc === 'cs')
			return `Zkopírovat přímý odkaz otevírající ${t} přímo v tomto Příběhovém kině`;
		if (loc === 'la') return `Exscribe nexum rectum qui ${t} in hoc Theatro Fabularum aperit`;
	}
	if ((m = /^Read\s+(.+)\s+on Ocean View Archives$/.exec(text))) {
		const ch = m[1];
		if (loc === 'x-valdauran') return `Legir ${ch} sus Ocean View Archives`;
		if (loc === 'fr-ca' || loc === 'fr') return `Lire ${ch} sur Ocean View Archives`;
		if (loc === 'de') return `${ch} in den Ocean View Archives lesen`;
		if (loc === 'cs') return `Číst ${ch} v Ocean View Archives`;
		if (loc === 'la') return `Lege ${ch} in Ocean View Archives`;
	}

	return null;
}
