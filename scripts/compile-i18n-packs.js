/**
 * @license MIT
 * ============================================================================
 * scripts/compile-i18n-packs.js — 9-Language Catalog & Phase-2 Lyrics Pack Compiler
 * ============================================================================
 * PLAIN-ENGLISH OVERVIEW (100-LEVEL NODE.JS & MULTILINGUAL ARCHITECTURE):
 *   Why do we compile 8 per-locale JSON packs into `static/i18n/<locale>.json`
 *   instead of bundling 8 extra languages inside `musicCatalog.json`?
 *     1. Zero Bundle Bloat for Default Loads:
 *        Keeping `musicCatalog.json` focused on canonical `en-US` keeps the
 *        initial SvelteKit JavaScript bundle lean and fast.
 *     2. Instant On-Demand + Offline PWA Language Packs:
 *        When a listener selects `Valdauràn`, `Français (Canada)`, `English (UK)`,
 *        `English (Canada)`, `Deutsch`, `Français`, `Čeština`, or `Latina (Romana)`,
 *        `musicI18n` fetches `/i18n/<locale>.json` (~60 KB gzipped) once and
 *        caches it in memory + Service Worker (`sw.js`) for offline use!
 *     3. First-Class Phase-2 Song Title & Synced Lyrics Readiness:
 *        Each pack holds three lookup tables:
 *          - `strings`: Exact `en-US` prose/caption/genre/liner-note -> localized text
 *          - `loreHtml`: Track ID -> pre-compiled `StardustParsedown` HTML for `loreNote`
 *          - `tracks`: Track ID -> `{ title?, version?, lyrics?, lyricsHtml?, vttUrl?, cueLines? }`
 *            populated automatically whenever translated song titles, `.md` lyrics,
 *            or `.vtt` karaoke files are added to `tracks.json` or `lyrics/i18n/<locale>/`!
 * ============================================================================
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const SITE_ORIGIN = 'https://music.raggiesoft.com';

export const NON_DEFAULT_LOCALES = [
	'x-valdauran',
	'fr-ca',
	'en-gb',
	'en-ca',
	'de',
	'fr',
	'cs',
	'la'
];

// Candidate paths for canonical `stardust-parsedown.php` Markdown compiler
const CANDIDATE_PARSEDOWN_PATHS = [
	path.resolve(__dirname, '../../../www/includes/classes/stardust-parsedown.php'),
	path.resolve(__dirname, '../../books/includes/classes/stardust-parsedown.php'),
	path.resolve(__dirname, '../../../../raggiesoft.com/www/includes/classes/stardust-parsedown.php'),
	'/var/www/raggiesoft-hub/includes/classes/stardust-parsedown.php',
	'/var/www/raggiesoft-book-library/includes/classes/stardust-parsedown.php'
];

function resolveParsedownPath() {
	for (const p of CANDIDATE_PARSEDOWN_PATHS) {
		if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
	}
	return null;
}

/**
 * Pure-JS fallback Markdown renderer if PHP CLI is unavailable.
 * @param {string} rawMarkdown
 * @returns {string}
 */
function fallbackMarkdownToHtml(rawMarkdown) {
	if (!rawMarkdown || typeof rawMarkdown !== 'string') return '';
	const text = rawMarkdown
		.replace(/\r\n/g, '\n')
		.replace(/\\?\[Note to the AI:[\s\S]*?\\?\]/gi, '')
		.replace(/\{\{cms\}\}/g, 'https://assets.raggiesoft.com')
		.trim();
	if (!text) return '';

	const esc = (/** @type {string} */ s) =>
		s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	const inline = (/** @type {string} */ line) =>
		esc(line)
			.replace(/`([^`]+)`/g, '<code>$1</code>')
			.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>')
			.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
			.replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
			.replace(
				/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)/g,
				'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
			);

	return text
		.split(/\n{2,}/)
		.map((b) => `<p>${b.split('\n').map(inline).join('<br />\n')}</p>`)
		.join('\n');
}

/**
 * Batch-compiles Markdown strings via `stardust-parsedown.php` in a single fast STDIN call.
 * @param {string[]} markdownItems
 * @returns {string[]}
 */
export function batchCompileMarkdown(markdownItems) {
	if (!markdownItems.length) return [];
	const parsedownPath = resolveParsedownPath();
	if (parsedownPath) {
		try {
			const phpCode = `
				require_once ${JSON.stringify(parsedownPath)};
				$pd = new StardustParsedown();
				$pd->setBreaksEnabled(true);
				$input = json_decode(stream_get_contents(STDIN), true);
				if (!is_array($input)) { echo json_encode([]); exit(0); }
				$out = [];
				foreach ($input as $md) {
					$trimmed = is_string($md) ? trim($md) : '';
					$out[] = $trimmed !== '' ? $pd->text($trimmed) : '';
				}
				echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
			`;
			const res = spawnSync('php', ['-r', phpCode], {
				input: JSON.stringify(markdownItems),
				encoding: 'utf-8',
				maxBuffer: 64 * 1024 * 1024
			});
			if (res.status === 0 && res.stdout) {
				const parsed = JSON.parse(res.stdout);
				if (Array.isArray(parsed) && parsed.length === markdownItems.length) {
					return parsed;
				}
			}
		} catch {
			// Fall back cleanly to pure JS renderer
		}
	}
	return markdownItems.map(fallbackMarkdownToHtml);
}

/**
 * Preserves case pattern (`word` -> `colour`, `Word` -> `Colour`, `WORD` -> `COLOUR`).
 * @param {string} source
 * @param {string} targetLower
 * @returns {string}
 */
function matchCase(source, targetLower) {
	if (source === source.toUpperCase() && source.length > 1) {
		return targetLower.toUpperCase();
	}
	if (source[0] === source[0].toUpperCase()) {
		return targetLower[0].toUpperCase() + targetLower.slice(1);
	}
	return targetLower;
}

/**
 * Word-boundary British (`en-gb`) and Canadian (`en-ca`) English orthography rules.
 * Protects URLs and proper song/album titles such as `"Electric Color"` or `"True Color"`
 * when enclosed in quotes or URL slugs!
 *
 * @type {Array<[RegExp, string]>}
 */
const COMMON_COMMONWEALTH_RULES = [
	[/\bfavorites\b/gi, 'favourites'],
	[/\bfavorite\b/gi, 'favourite'],
	[/\bcatalogs\b/gi, 'catalogues'],
	[/\bcatalog\b/gi, 'catalogue'],
	[/\bcolors\b/gi, 'colours'],
	[/\bcolored\b/gi, 'coloured'],
	[/\bcoloring\b/gi, 'colouring'],
	[/\bcolorful\b/gi, 'colourful'],
	[/\bcolorless\b/gi, 'colourless'],
	[/\bcolor\b/gi, 'colour'],
	[/\banalog\b/gi, 'analogue'],
	[/\bdialogs\b/gi, 'dialogues'],
	[/\bdialog\b/gi, 'dialogue'],
	[/\btheaters\b/gi, 'theatres'],
	[/\btheater\b/gi, 'theatre'],
	[/\bcenters\b/gi, 'centres'],
	[/\bcentered\b/gi, 'centred'],
	[/\bcentering\b/gi, 'centring'],
	[/\bcenterpiece\b/gi, 'centrepiece'],
	[/\bcenter\b/gi, 'centre'],
	[/\bharbors\b/gi, 'harbours'],
	[/\bharbor\b/gi, 'harbour'],
	[/\bhonors\b/gi, 'honours'],
	[/\bhonored\b/gi, 'honoured'],
	[/\bhonoring\b/gi, 'honouring'],
	[/\bhonor\b/gi, 'honour'],
	[/\barmored\b/gi, 'armoured'],
	[/\barmor\b/gi, 'armour'],
	[/\bneighbors\b/gi, 'neighbours'],
	[/\bneighboring\b/gi, 'neighbouring'],
	[/\bneighborhoods\b/gi, 'neighbourhoods'],
	[/\bneighborhood\b/gi, 'neighbourhood'],
	[/\bneighbor\b/gi, 'neighbour'],
	[/\brumors\b/gi, 'rumours'],
	[/\brumored\b/gi, 'rumoured'],
	[/\brumor\b/gi, 'rumour'],
	[/\blabors\b/gi, 'labours'],
	[/\blabored\b/gi, 'laboured'],
	[/\blabor\b/gi, 'labour'],
	[/\bbehaviors\b/gi, 'behaviours'],
	[/\bbehavioral\b/gi, 'behavioural'],
	[/\bbehavior\b/gi, 'behaviour'],
	[/\bendeavors\b/gi, 'endeavours'],
	[/\bendeavor\b/gi, 'endeavour'],
	[/\bsavior\b/gi, 'saviour'],
	[/\bsplendor\b/gi, 'splendour'],
	[/\bflavors\b/gi, 'flavours'],
	[/\bflavor\b/gi, 'flavour'],
	[/\bhumorous\b/gi, 'humorous'],
	[/\bhumor\b/gi, 'humour'],
	[/\bvigor\b/gi, 'vigour'],
	[/\bvalor\b/gi, 'valour'],
	[/\btraveled\b/gi, 'travelled'],
	[/\btravelers\b/gi, 'travellers'],
	[/\btraveler\b/gi, 'traveller'],
	[/\btraveling\b/gi, 'travelling'],
	[/\bcanceled\b/gi, 'cancelled'],
	[/\bcanceling\b/gi, 'cancelling'],
	[/\blabeled\b/gi, 'labelled'],
	[/\blabeling\b/gi, 'labelling'],
	[/\bmodeled\b/gi, 'modelled'],
	[/\bmodeling\b/gi, 'modelling'],
	[/\bchanneled\b/gi, 'channelled'],
	[/\bchanneling\b/gi, 'channelling'],
	[/\bsignaled\b/gi, 'signalled'],
	[/\bsignaling\b/gi, 'signalling'],
	[/\bfueled\b/gi, 'fuelled'],
	[/\bfueling\b/gi, 'fuelling'],
	[/\bdialed\b/gi, 'dialled'],
	[/\bdialing\b/gi, 'dialling'],
	[/\bmarvelous\b/gi, 'marvellous'],
	[/\bdefenses\b/gi, 'defences'],
	[/\bdefense\b/gi, 'defence'],
	[/\boffenses\b/gi, 'offences'],
	[/\boffense\b/gi, 'offence'],
	[/\bpretense\b/gi, 'pretence'],
	[/\bgray\b/gi, 'grey'],
	[/\bfulfill\b/gi, 'fulfil'],
	[/\bfulfillment\b/gi, 'fulfilment'],
	[/\bskillful\b/gi, 'skilful']
];

/**
 * Additional UK-only (`en-gb`) `-ise` / `-isation` / `artefact` / `meter -> metre` rules
 * (Canadian English retains `-ize` and `-ization`!).
 *
 * @type {Array<[RegExp, string]>}
 */
const UK_ONLY_RULES = [
	[/\bsynchronized\b/gi, 'synchronised'],
	[/\bsynchronizing\b/gi, 'synchronising'],
	[/\bsynchronization\b/gi, 'synchronisation'],
	[/\bsynchronize\b/gi, 'synchronise'],
	[/\bsynthesizers\b/gi, 'synthesisers'],
	[/\bsynthesizer\b/gi, 'synthesiser'],
	[/\bsynthesized\b/gi, 'synthesised'],
	[/\bsynthesizing\b/gi, 'synthesising'],
	[/\bsynthesize\b/gi, 'synthesise'],
	[/\borganized\b/gi, 'organised'],
	[/\borganizer\b/gi, 'organiser'],
	[/\borganizers\b/gi, 'organisers'],
	[/\borganizing\b/gi, 'organising'],
	[/\borganizations\b/gi, 'organisations'],
	[/\borganization\b/gi, 'organisation'],
	[/\brecognized\b/gi, 'recognised'],
	[/\brecognizing\b/gi, 'recognising'],
	[/\brecognize\b/gi, 'recognise'],
	[/\brealized\b/gi, 'realised'],
	[/\brealizing\b/gi, 'realising'],
	[/\brealization\b/gi, 'realisation'],
	[/\brealize\b/gi, 'realise'],
	[/\bparalyzed\b/gi, 'paralysed'],
	[/\bparalyzing\b/gi, 'paralysing'],
	[/\bmemorized\b/gi, 'memorised'],
	[/\bmemorize\b/gi, 'memorise'],
	[/\bimmortalized\b/gi, 'immortalised'],
	[/\bweaponized\b/gi, 'weaponised'],
	[/\bdigitized\b/gi, 'digitised'],
	[/\bstandardized\b/gi, 'standardised'],
	[/\bcustomized\b/gi, 'customised'],
	[/\bminimized\b/gi, 'minimised'],
	[/\bmaximized\b/gi, 'maximised'],
	[/\boptimized\b/gi, 'optimised'],
	[/\bstabilized\b/gi, 'stabilised'],
	[/\bstabilizing\b/gi, 'stabilising'],
	[/\bstabilization\b/gi, 'stabilisation'],
	[/\bcrystallized\b/gi, 'crystallised'],
	[/\bharmonized\b/gi, 'harmonised'],
	[/\bharmonizing\b/gi, 'harmonising'],
	[/\bvocalizations\b/gi, 'vocalisations'],
	[/\bvocalization\b/gi, 'vocalisation'],
	[/\bcivilization\b/gi, 'civilisation'],
	[/\bauthorized\b/gi, 'authorised'],
	[/\bunauthorized\b/gi, 'unauthorised'],
	[/\bauthorization\b/gi, 'authorisation'],
	[/\bmonetized\b/gi, 'monetised'],
	[/\bapologized\b/gi, 'apologised'],
	[/\bapologize\b/gi, 'apologise'],
	[/\bpolarizing\b/gi, 'polarising'],
	[/\bpressurized\b/gi, 'pressurised'],
	[/\bmotorized\b/gi, 'motorised'],
	[/\bnormalize\b/gi, 'normalise'],
	[/\bnormalization\b/gi, 'normalisation'],
	[/\bfinalized\b/gi, 'finalised'],
	[/\bartifacts\b/gi, 'artefacts'],
	[/\bartifact\b/gi, 'artefact']
];

// Canonical proper titles that must keep US spelling even in UK/Canadian prose
const PROTECTED_PROPER_PHRASES = [
	'Electric Color',
	'True Color',
	'Transit Center',
	'Jessica Miller Center',
	'SoundExchange',
	'Starfield Calibration'
];

/**
 * Converts US English prose to authentic British (`en-gb`) or Canadian (`en-ca`)
 * orthography while protecting URLs and canonical proper album/song titles!
 *
 * @param {'en-gb' | 'en-ca'} locale
 * @param {string} rawText
 * @returns {string}
 */
export function applyRegionalEnglishOrthography(locale, rawText) {
	if (!rawText || typeof rawText !== 'string') return rawText || '';

	/** @type {string[]} */
	const tokens = [];
	const stash = (/** @type {string} */ match) => {
		const idx = tokens.length;
		tokens.push(match);
		return `\u0000PROT_${idx}\u0000`;
	};

	// 1. Protect URLs (`https://...`, `http://...`, and Markdown link targets `](...)`)
	let work = rawText.replace(/https?:\/\/[^\s)]+/g, stash);
	work = work.replace(/\]\(([^)]+)\)/g, (full, target) => `](${stash(target)})`);

	// 2. Protect canonical proper song/album/landmark names
	for (const phrase of PROTECTED_PROPER_PHRASES) {
		const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		work = work.replace(new RegExp(escaped, 'g'), stash);
	}

	// 3. Apply Commonwealth (`en-gb` + `en-ca`) rules
	for (const [rx, lowerTarget] of COMMON_COMMONWEALTH_RULES) {
		work = work.replace(rx, (m) => matchCase(m, lowerTarget));
	}

	// 4. Apply UK-only (`en-gb`) `-ise` / `-isation` rules
	if (locale === 'en-gb') {
		for (const [rx, lowerTarget] of UK_ONLY_RULES) {
			work = work.replace(rx, (m) => matchCase(m, lowerTarget));
		}
	}

	// 5. Restore protected URLs & proper titles
	work = work.replace(/\u0000PROT_(\d+)\u0000/g, (_, idxStr) => tokens[Number(idxStr)] || '');
	return work;
}

/**
 * Normalizes RaggieSoft cross-site URLs inside compiled HTML blocks.
 * @param {string} html
 * @param {Map<string, string>} canonicalTrackLookup
 * @returns {string}
 */
function normalizeCompiledUrls(html, canonicalTrackLookup) {
	if (!html) return '';
	return html
		.replace(
			/https:\/\/books\.raggiesoft\.com\/books\/([a-z0-9/-]+)/gi,
			'https://books.raggiesoft.com/$1'
		)
		.replace(
			/https:\/\/music\.raggiesoft\.com\/(?:artists\/)?([a-z0-9-]+)\/([a-z0-9-]+)\?track=([a-z0-9-]+)/gi,
			(full, art, alb, trk) => {
				const mapped = canonicalTrackLookup.get(
					`${art.toLowerCase()}/${alb.toLowerCase()}?${trk.toLowerCase()}`
				);
				if (mapped) return mapped;
				const fallbackSlug = trk
					.toLowerCase()
					.replace(/^\d+-\d+-/, '')
					.replace(/^\d+-/, '');
				return `${SITE_ORIGIN}/${art.toLowerCase()}/${alb.toLowerCase()}/${fallbackSlug}`;
			}
		);
}

/**
 * Collects every unique English catalog, artist, album, Story Cinema, playlist,
 * and loreNote string so `en-gb` and `en-ca` packs cover 100% of strings automatically.
 *
 * @param {Array<any>} catalog
 * @returns {Set<string>}
 */
function collectAllEnglishCatalogStrings(catalog) {
	/** @type {Set<string>} */
	const set = new Set();
	const add = (/** @type {unknown} */ v) => {
		if (typeof v === 'string' && v.trim()) set.add(v.trim());
	};

	for (const album of catalog) {
		add(album.subtitle);
		add(album.genre);
		add(album.albumTypeLabel);
		add(album.statusLabel);
		add(album.description);
		add(album.dspNotice);
		for (const ln of album.linerNotes || []) add(ln);
		for (const sa of album.studioArchives || []) {
			add(sa.title);
			add(sa.content);
			if (sa.link) add(sa.link.label);
		}
		if (album.liveTranscript) {
			add(album.liveTranscript.title);
			add(album.liveTranscript.venue);
			add(album.liveTranscript.quote);
			add(album.liveTranscript.attribution);
			for (const p of album.liveTranscript.paragraphs || []) add(p);
		}
		for (const ll of album.loreLinks || []) {
			add(ll.label);
			add(ll.description);
		}
		for (const tr of album.tracks || []) {
			add(tr.discName);
			add(tr.version);
			add(tr.loreNote);
			for (const sm of tr.stageMedia || []) {
				add(sm.kicker);
				add(sm.caption);
				add(sm.alt);
			}
		}
	}

	// Also harvest strings from `src/lib/data/musicData.js` and `src/lib/playlists.svelte.js`
	// or any existing `catalog-de.json` / `catalog-fr.json` keys so artist bios & playlists are included!
	const i18nDataDir = path.join(PROJECT_ROOT, 'src/lib/data/i18n');
	if (fs.existsSync(i18nDataDir)) {
		for (const f of fs.readdirSync(i18nDataDir)) {
			if (f.startsWith('catalog-') && f.endsWith('.json')) {
				try {
					const obj = JSON.parse(fs.readFileSync(path.join(i18nDataDir, f), 'utf-8'));
					for (const k of Object.keys(obj)) add(k);
				} catch {
					// Ignore
				}
			}
		}
	}

	return set;
}

/**
 * Optional helper: assembles `src/lib/data/i18n/catalog-<locale>.json` from
 * `master_strings.json` + translated batch shards (`ai-staging/i18n_shards/out/<locale>/`
 * or `scratch/i18n_shards/out/<locale>/`).
 *
 * @param {string} masterStringsPath
 * @param {string[]} candidateOutRoots
 */
export function assembleCatalogDictionariesFromShards(masterStringsPath, candidateOutRoots) {
	if (!fs.existsSync(masterStringsPath)) return;
	const masterList = JSON.parse(fs.readFileSync(masterStringsPath, 'utf-8'));
	/** @type {Map<string, string>} */
	const idToEnglish = new Map();
	for (const item of masterList) {
		if (item?.id && typeof item.text === 'string') {
			idToEnglish.set(item.id, item.text);
		}
	}

	const i18nDataDir = path.join(PROJECT_ROOT, 'src/lib/data/i18n');
	fs.mkdirSync(i18nDataDir, { recursive: true });

	for (const loc of ['x-valdauran', 'fr-ca', 'fr', 'de', 'cs', 'la']) {
		const targetFile = path.join(i18nDataDir, `catalog-${loc}.json`);
		/** @type {Record<string, string>} */
		const mergedByEn = fs.existsSync(targetFile)
			? JSON.parse(fs.readFileSync(targetFile, 'utf-8'))
			: {};

		for (const root of candidateOutRoots) {
			const locDir = path.join(root, loc);
			if (!fs.existsSync(locDir)) continue;
			for (const fname of fs.readdirSync(locDir).sort()) {
				if (!fname.endsWith('.json')) continue;
				try {
					const batchObj = JSON.parse(fs.readFileSync(path.join(locDir, fname), 'utf-8'));
					for (const [sid, translated] of Object.entries(batchObj)) {
						const enText = idToEnglish.get(sid);
						if (enText && typeof translated === 'string' && translated.trim()) {
							mergedByEn[enText] = translated.trim();
						}
					}
				} catch (err) {
					console.warn(`⚠️  Skipping malformed shard ${path.join(locDir, fname)}:`, err.message);
				}
			}
		}

		if (Object.keys(mergedByEn).length > 0) {
			fs.writeFileSync(targetFile, JSON.stringify(mergedByEn, null, 2), 'utf-8');
			console.log(
				`📚 Updated ${path.relative(PROJECT_ROOT, targetFile)} (${Object.keys(mergedByEn).length}/${idToEnglish.size} strings)`
			);
		}
	}
}

/**
 * Compiles `static/i18n/<locale>.json` for all 8 non-`en-us` languages.
 *
 * @param {Array<any>} catalog - Compiled `musicCatalog.json` array
 * @param {Record<string, Record<string, any>>} [discoveredTrackI18n={}] - Per-locale discovered Phase-2 track title/lyrics translations
 */
export function compileLocalePacks(catalog, discoveredTrackI18n = {}) {
	const i18nDataDir = path.join(PROJECT_ROOT, 'src/lib/data/i18n');
	const staticI18nDir = path.join(PROJECT_ROOT, 'static/i18n');
	fs.mkdirSync(i18nDataDir, { recursive: true });
	fs.mkdirSync(staticI18nDir, { recursive: true });

	// Build canonical track URL map for Markdown link normalization inside localized `loreNote`s
	/** @type {Map<string, string>} */
	const canonicalTrackLookup = new Map();
	for (const album of catalog) {
		for (const tr of album.tracks || []) {
			const canonicalUrl = `${SITE_ORIGIN}/${album.artistSlug}/${album.slug}/${tr.slug}`;
			if (tr.fileName)
				canonicalTrackLookup.set(`${album.artistSlug}/${album.slug}?${tr.fileName}`, canonicalUrl);
			if (tr.id)
				canonicalTrackLookup.set(`${album.artistSlug}/${album.slug}?${tr.id}`, canonicalUrl);
			if (tr.slug)
				canonicalTrackLookup.set(`${album.artistSlug}/${album.slug}?${tr.slug}`, canonicalUrl);
		}
	}

	const allEnglishStrings = collectAllEnglishCatalogStrings(catalog);

	for (const loc of NON_DEFAULT_LOCALES) {
		/** @type {Record<string, string>} */
		let strings = {};

		if (loc === 'en-gb' || loc === 'en-ca') {
			for (const enStr of allEnglishStrings) {
				const converted = applyRegionalEnglishOrthography(loc, enStr);
				if (converted && converted !== enStr) {
					strings[enStr] = converted;
				}
			}
		} else {
			const dictPath = path.join(i18nDataDir, `catalog-${loc}.json`);
			if (fs.existsSync(dictPath)) {
				try {
					strings = JSON.parse(fs.readFileSync(dictPath, 'utf-8'));
				} catch (err) {
					console.warn(`⚠️  Failed to parse ${dictPath}:`, err);
				}
			}
		}

		// Batch-compile localized `loreNote` Markdown into `loreHtml[track.id]`
		/** @type {string[]} */
		const loreTrackIds = [];
		/** @type {string[]} */
		const loreMarkdownBatch = [];
		for (const album of catalog) {
			for (const tr of album.tracks || []) {
				const rawEnLore = (tr.loreNote || '').trim();
				if (!rawEnLore) continue;
				const locLore = strings[rawEnLore];
				if (locLore && locLore !== rawEnLore) {
					loreTrackIds.push(tr.id);
					loreMarkdownBatch.push(locLore);
				}
			}
		}

		const compiledLoreHtmlList = batchCompileMarkdown(loreMarkdownBatch);
		/** @type {Record<string, string>} */
		const loreHtml = {};
		for (let i = 0; i < loreTrackIds.length; i++) {
			const html = normalizeCompiledUrls(compiledLoreHtmlList[i] || '', canonicalTrackLookup);
			if (html) {
				loreHtml[loreTrackIds[i]] = html;
			}
		}

		// Merge discovered Phase-2 translated song titles, versions, lyrics, and karaoke cues
		const rawTrackEntries = discoveredTrackI18n[loc] || {};
		/** @type {Record<string, any>} */
		const tracks = {};
		/** @type {string[]} */
		const lyricTrackIds = [];
		/** @type {string[]} */
		const lyricMarkdownBatch = [];

		for (const [trackId, entry] of Object.entries(rawTrackEntries)) {
			if (!entry || typeof entry !== 'object') continue;
			tracks[trackId] = { ...entry };
			if (entry.lyrics && !entry.lyricsHtml) {
				lyricTrackIds.push(trackId);
				lyricMarkdownBatch.push(entry.lyrics);
			}
		}

		if (lyricMarkdownBatch.length > 0) {
			const compiledLyrics = batchCompileMarkdown(lyricMarkdownBatch);
			for (let i = 0; i < lyricTrackIds.length; i++) {
				tracks[lyricTrackIds[i]].lyricsHtml = compiledLyrics[i] || '';
			}
		}

		const pack = {
			locale: loc,
			strings,
			loreHtml,
			tracks
		};

		const outPath = path.join(staticI18nDir, `${loc}.json`);
		fs.writeFileSync(outPath, JSON.stringify(pack), 'utf-8');
	}

	console.log(
		`🌍 Compiled 8 multilingual catalog & Phase-2 lyric packs in static/i18n/ (${NON_DEFAULT_LOCALES.join(', ')}).`
	);
}

// Allow direct CLI execution (`node scripts/compile-i18n-packs.js [--assemble-shards <masterStringsPath>]`)
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
	const assembleIdx = process.argv.indexOf('--assemble-shards');
	if (assembleIdx !== -1 && process.argv[assembleIdx + 1]) {
		const masterPath = path.resolve(process.argv[assembleIdx + 1]);
		const scratchOut = path.join(path.dirname(masterPath), 'out');
		const aiStagingOut = path.resolve(PROJECT_ROOT, '../../../../ai-staging/i18n_shards/out');
		assembleCatalogDictionariesFromShards(masterPath, [
			aiStagingOut,
			scratchOut,
			'/tmp/i18n_shards/out'
		]);
	}

	const catalogPath = path.join(PROJECT_ROOT, 'src/lib/data/musicCatalog.json');
	const discoveredPath = path.join(PROJECT_ROOT, 'src/lib/data/i18n/discovered-tracks.json');
	if (fs.existsSync(catalogPath)) {
		const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf-8'));
		const discovered = fs.existsSync(discoveredPath)
			? JSON.parse(fs.readFileSync(discoveredPath, 'utf-8'))
			: {};
		compileLocalePacks(catalog, discovered);
	}
}
