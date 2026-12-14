/**
 * @license MIT
 * ============================================================================
 * scripts/build-catalog.js — Automated Catalog Compiler & XML Sitemap Generator
 * ============================================================================
 * Plain-English Overview (100-Level JavaScript & Node.js Guide):
 *   What does this script do, and when does it run?
 *     In a traditional website, adding a new album or fixing a song lyric means
 *     logging into a database admin panel or hand-editing dozens of pages.
 *     Instead, The Listening Room (`music.raggiesoft.com`) uses a "Zero-Database
 *     Flat-File" build pipeline!
 *
 *     Whenever `npm run build` runs (or whenever the `/studio` editor saves a
 *     change), Node.js executes this script BEFORE SvelteKit builds the website:
 *       - Inputs: Walks every artist & album folder inside
 *         `raggiesoft-assets/engine-room-records/artists/` (`album.json`,
 *         `tracks.json`, `albums.json`, `lyrics/*.md`, `lyrics/*.vtt`,
 *         `web-mp3/*.mp3` [128 kbps Data Saver], and `hq-mp3/*.mp3` [320 kbps High Quality]).
 *       - Processing: Resolves CDN URLs, checks whether `.vtt` karaoke files are
 *         `HUMAN_VERIFIED`, enforces the Dual-Chronology rule (in-universe story
 *         dates like `1997` go in `temporalCoverage`, while real-world release
 *         dates `>= 2026` go in `datePublished`), and batch-compiles Markdown
 *         lore/lyrics into HTML via `stardust-parsedown.php`.
 *       - Outputs: Writes `src/lib/data/musicCatalog.json` (imported by
 *         `src/lib/data/musicData.js`), mirrors `catalog.json` to the CDN folder,
 *         and generates `static/sitemap.xml` + 5 category sitemaps in `static/sitemaps/`.
 *
 * Architecture & Design Decisions:
 * 1. Single Source of Truth: Scans `raggiesoft-assets/engine-room-records/artists`
 *    directly, eliminating tedious manual duplication of track/album metadata.
 * 2. Multi-Format Ingestion: Parses `album.json` (Schema.org), `tracks.json`,
 *    `albums.json` (eras/DSPs), and `metadata.json` (canonical lore & lyrics).
 * 3. CDN Audio Resolution: Formats dual-tier progressive streaming endpoints mapped to
 *    `https://assets.raggiesoft.com/engine-room-records/artists/.../{web-mp3,hq-mp3}/...`.
 * 4. Dual Target Output: Emits both a local bundled JSON file
 *    (`src/lib/data/musicCatalog.json`) for zero-latency offline PWA functionality,
 *    and a public CDN manifest (`catalog.json` in assets) for dynamic client sync.
 * 5. Canonical Track Slugs & Dual-Chronology Guardrails:
 *    - Generates collision-free URL slugs (`track.slug`) for all 501+ catalog songs
 *      so every track resolves to a static pre-rendered HTML route
 *      (`/[artist]/[album]/[track]`).
 *    - Enforces a strict real-world publication date guardrail (`year >= 2026`) on
 *      `datePublished`, guaranteeing fictional narrative dates (`temporalCoverage`)
 *      are never emitted as real-world phonogram release dates.
 * 6. Truthful `<lastmod>` & Multi-File XML Sitemap Hierarchy:
 *    - Computes truthful `YYYY-MM-DD` modification timestamps directly from physical
 *      source asset `mtime`s (`album.json`, `tracks.json`, `lyrics/*.md`, `*.vtt`)
 *      and generates `/sitemap.xml` + `/sitemaps/{editorial,artists,albums,tracks,playlists}.xml`.
 * ============================================================================
 */

// Node.js built-in modules:
// - `spawnSync`: Runs an external CLI program (here, `php`) synchronously and captures stdout
// - `fs`: Reads/writes files and inspects file modification timestamps (`statSync`)
// - `path` & `fileURLToPath`: Computes cross-platform folder paths in ES Modules (`import.meta.url`)
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileLocalePacks, NON_DEFAULT_LOCALES } from './compile-i18n-packs.js';

// Recreate classic CommonJS `__filename` and `__dirname` constants inside an ES Module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Base CDN domain for all hosted audio streams and album artwork
const CDN_BASE = 'https://assets.raggiesoft.com/engine-room-records/artists';
const HUB_BASE = 'https://raggiesoft.com';
const SITE_ORIGIN = 'https://music.raggiesoft.com';

/**
 * Converts an arbitrary string (like `"Ryan's Song (Live)!"`) into a clean
 * lowercase URL slug (`"ryans-song-live"`):
 *   1. `.toLowerCase().trim()` normalizes case and outer spaces
 *   2. `.replace(/[’‘']/g, '')` drops apostrophes cleanly (`"ryan's"` -> `"ryans"`)
 *   3. `.replace(/[^a-z0-9]+/g, '-')` turns runs of punctuation/spaces into single hyphens
 *   4. `.replace(/^-+|-+$/g, '')` trims any leftover leading/trailing hyphens
 * @param {string} raw
 * @returns {string}
 */
function toUrlSlug(raw) {
	return String(raw || '')
		.toLowerCase()
		.trim()
		.replace(/[’‘']/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

/**
 * Derives a deterministic, human-readable canonical track slug from `fileName`
 * (stripping leading disc-track prefixes like `1-08-` or `08-`) with a fallback
 * to `title` + `version`, and disambiguates any within-album collision.
 *
 * @param {string} fileName
 * @param {string} title
 * @param {string} version
 * @param {number} discNum
 * @param {number} trackNum
 * @param {Set<string>} seenSlugs
 * @returns {string}
 */
function buildCanonicalTrackSlug(fileName, title, version, discNum, trackNum, seenSlugs) {
	let base = '';
	if (fileName) {
		const stripped = String(fileName)
			.replace(/\.mp3$/i, '')
			.replace(/^\d+-\d+-/, '')
			.replace(/^\d+-/, '');
		base = toUrlSlug(stripped);
	}
	if (!base) {
		base = toUrlSlug(version ? `${title}-${version}` : title);
	}
	if (!base) {
		base = `track-${discNum}-${trackNum}`;
	}

	let candidate = base;
	if (seenSlugs.has(candidate)) {
		const versionSlug = toUrlSlug(version);
		if (versionSlug && !candidate.endsWith(versionSlug)) {
			candidate = `${base}-${versionSlug}`;
		}
	}
	if (seenSlugs.has(candidate)) {
		candidate =
			discNum > 1 ? `${base}-disc-${discNum}-track-${trackNum}` : `${base}-track-${trackNum}`;
	}
	seenSlugs.add(candidate);
	return candidate;
}

/**
 * Computes the latest `YYYY-MM-DD` modification date across a set of candidate
 * file paths on disk. Never manufactures daily timestamps for unchanged files.
 *
 * @param {Array<string | null | undefined>} filePaths
 * @param {string} [fallbackDate='2026-04-01']
 * @returns {string}
 */
function getLatestMtimeDate(filePaths, fallbackDate = '2026-04-01') {
	let maxMs = 0;
	for (const p of filePaths) {
		if (!p) continue;
		try {
			if (fs.existsSync(p)) {
				const stat = fs.statSync(p);
				if (stat.mtimeMs > maxMs) {
					maxMs = stat.mtimeMs;
				}
			}
		} catch {
			// Ignore stat errors on optional files
		}
	}
	if (maxMs <= 0) return fallbackDate;
	return new Date(maxMs).toISOString().slice(0, 10);
}

/**
 * Validates whether a candidate date string represents a genuine real-world
 * Engine Room Records publication date (`year >= 2026`), rejecting all
 * in-universe narrative dates (`1978`–`2017`, etc.).
 *
 * @param {unknown} candidate
 * @returns {string} Clean ISO date string if valid real-world date, else `""`.
 */
function parseValidRealWorldReleaseDate(candidate) {
	const raw = String(candidate || '').trim();
	if (!raw) return '';
	const match = /^(\d{4})(?:-\d{2}(?:-\d{2})?)?$/.exec(raw);
	if (!match) return '';
	const yearNum = parseInt(match[1], 10);
	if (yearNum < 2026) return '';
	return raw;
}

/**
 * Resolves a guaranteed real-world `datePublished` (`>= 2026`) for an album.
 * Checks explicit `albumData` and `albums.json` fields first, then falls back
 * to the physical `album.json` / `tracks.json` modification date (clamped to
 * `>= 2026-03-29`), ensuring fictional dates are NEVER emitted as `datePublished`.
 *
 * @param {Record<string, any>} albumData
 * @param {Record<string, any>} matchedManifestAlbum
 * @param {string[]} fallbackFiles
 * @returns {string}
 */
function resolveRealWorldDatePublished(albumData, matchedManifestAlbum, fallbackFiles) {
	const candidates = [
		albumData?.datePublished,
		albumData?.realReleaseDate,
		matchedManifestAlbum?.datePublished,
		matchedManifestAlbum?.realReleaseDate,
		albumData?.albumRelease?.datePublished
	];
	for (const candidate of candidates) {
		const valid = parseValidRealWorldReleaseDate(candidate);
		if (valid) return valid;
	}
	const derivedMtime = getLatestMtimeDate(fallbackFiles, '2026-04-01');
	return derivedMtime < '2026-03-29' ? '2026-04-01' : derivedMtime;
}

/**
 * Escapes special XML characters inside `<loc>` and `<lastmod>` elements.
 * @param {string} value
 * @returns {string}
 */
function escapeXml(value) {
	return String(value || '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

/**
 * Formats an XML `<urlset>` document from an array of `{ loc, lastmod }` entries.
 * @param {Array<{ loc: string, lastmod: string }>} entries
 * @returns {string}
 */
function renderUrlSetXml(entries) {
	const body = entries
		.map(
			(item) =>
				`  <url>\n    <loc>${escapeXml(item.loc)}</loc>\n    <lastmod>${escapeXml(item.lastmod)}</lastmod>\n  </url>`
		)
		.join('\n');
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

/**
 * Generates `/static/sitemap.xml` as a single, self-contained `<urlset>` containing
 * all ~552 canonical URLs (`editorial` + `artists` + `albums` + `tracks` + `playlists`)
 * so Google Search Console discovers 100% of pages in a single atomic fetch without
 * `<sitemapindex>` child-fetch queue failures ("Couldn't fetch"), while ALSO keeping
 * `/static/sitemaps/{editorial,artists,albums,tracks,playlists}.xml` generated for
 * category diagnostics and `sarah-deploy.sh` IndexNow pings.
 *
 * Excludes non-indexable utility routes (`/settings`, `/studio`, `/404`),
 * query-string search URLs, API endpoints, and raw audio files.
 *
 * @param {Array<any>} catalog
 */
function writeXmlSitemaps(catalog) {
	const projectRoot = path.resolve(__dirname, '..');
	const staticDir = path.join(projectRoot, 'static');
	const sitemapsDir = path.join(staticDir, 'sitemaps');
	fs.mkdirSync(sitemapsDir, { recursive: true });

	// 1. Artists Sitemap (`/sitemaps/artists.xml`)
	/** @type {Map<string, string>} */
	const artistLastmodMap = new Map();
	for (const album of catalog) {
		const prev = artistLastmodMap.get(album.artistSlug) || '';
		const candidate = album.lastmod || album.datePublished || '2026-04-01';
		if (candidate > prev) {
			artistLastmodMap.set(album.artistSlug, candidate);
		}
	}
	const artistRouteFile = path.join(projectRoot, 'src/routes/[artist]/+page.svelte');
	const artistTemplateLastmod = getLatestMtimeDate([artistRouteFile], '2026-04-01');

	const artistEntries = Array.from(artistLastmodMap.entries())
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([artistSlug, catMod]) => ({
			loc: `${SITE_ORIGIN}/${artistSlug}`,
			lastmod: catMod > artistTemplateLastmod ? catMod : artistTemplateLastmod
		}));

	// 2. Albums Sitemap (`/sitemaps/albums.xml`)
	const albumRouteFile = path.join(projectRoot, 'src/routes/[artist]/[album]/+page.svelte');
	const albumTemplateLastmod = getLatestMtimeDate([albumRouteFile], '2026-04-01');
	const albumEntries = [...catalog]
		.sort((a, b) => `${a.artistSlug}/${a.slug}`.localeCompare(`${b.artistSlug}/${b.slug}`))
		.map((album) => {
			const baseMod = album.lastmod || album.datePublished || '2026-04-01';
			return {
				loc: `${SITE_ORIGIN}/${album.artistSlug}/${album.slug}`,
				lastmod: baseMod > albumTemplateLastmod ? baseMod : albumTemplateLastmod
			};
		});

	// 3. Tracks Sitemap (`/sitemaps/tracks.xml`)
	const trackRouteFile = path.join(projectRoot, 'src/routes/[artist]/[album]/[track]/+page.svelte');
	const trackTemplateLastmod = getLatestMtimeDate([trackRouteFile], '2026-04-01');
	/** @type {Array<{ loc: string, lastmod: string }>} */
	const trackEntries = [];
	for (const album of catalog) {
		for (const track of album.tracks || []) {
			if (!track.slug) continue;
			// Only include recorded or ISRC-registered songs in tracks.xml & sitemap.xml
			// (unrecorded lore-only concert setlist stubs are marked noindex,follow).
			if (!track.isPlayable && !track.isrc) continue;
			const baseMod = track.lastmod || album.lastmod || album.datePublished || '2026-04-01';
			trackEntries.push({
				loc: `${SITE_ORIGIN}/${album.artistSlug}/${album.slug}/${track.slug}`,
				lastmod: baseMod > trackTemplateLastmod ? baseMod : trackTemplateLastmod
			});
		}
	}
	trackEntries.sort((a, b) => a.loc.localeCompare(b.loc));

	// 4. Playlists Sitemap (`/sitemaps/playlists.xml`)
	const playlistsSourceFile = path.join(projectRoot, 'src/lib/playlists.svelte.js');
	const playlistRouteFile = path.join(projectRoot, 'src/routes/playlists/[slug]/+page.svelte');
	const playlistLastmod = getLatestMtimeDate(
		[playlistsSourceFile, playlistRouteFile],
		'2026-04-01'
	);
	/** @type {string[]} */
	const playlistSlugs = [];
	if (fs.existsSync(playlistsSourceFile)) {
		const rawPlaylists = fs.readFileSync(playlistsSourceFile, 'utf-8');
		const slugRegex = /^\s*slug:\s*['"]([^'"]+)['"]/gm;
		let m;
		while ((m = slugRegex.exec(rawPlaylists)) !== null) {
			if (m[1] && !playlistSlugs.includes(m[1])) {
				playlistSlugs.push(m[1]);
			}
		}
	}
	const playlistEntries = playlistSlugs.sort().map((slug) => ({
		loc: `${SITE_ORIGIN}/playlists/${slug}`,
		lastmod: playlistLastmod
	}));

	// 5. Editorial & Hub Sitemap (`/sitemaps/editorial.xml`)
	const maxCatalogLastmod = albumEntries.reduce(
		(acc, item) => (item.lastmod > acc ? item.lastmod : acc),
		'2026-04-01'
	);
	const editorialRoutes = [
		{
			loc: `${SITE_ORIGIN}/`,
			files: [path.join(projectRoot, 'src/routes/+page.svelte')],
			includeCatalogMod: true
		},
		{
			loc: `${SITE_ORIGIN}/discography`,
			files: [path.join(projectRoot, 'src/routes/discography/+page.svelte')],
			includeCatalogMod: true
		},
		{
			loc: `${SITE_ORIGIN}/playlists`,
			files: [path.join(projectRoot, 'src/routes/playlists/+page.svelte'), playlistsSourceFile],
			includeCatalogMod: false
		},
		{
			loc: `${SITE_ORIGIN}/radio`,
			files: [path.join(projectRoot, 'src/routes/radio/+page.svelte')],
			includeCatalogMod: true
		},
		{
			loc: `${SITE_ORIGIN}/behind-the-scenes`,
			files: [path.join(projectRoot, 'src/routes/behind-the-scenes/+page.svelte')],
			includeCatalogMod: false
		},
		{
			loc: `${SITE_ORIGIN}/privacy`,
			files: [path.join(projectRoot, 'src/routes/privacy/+page.svelte')],
			includeCatalogMod: false
		},
		{
			loc: `${SITE_ORIGIN}/terms`,
			files: [path.join(projectRoot, 'src/routes/terms/+page.svelte')],
			includeCatalogMod: false
		}
	];

	const editorialEntries = editorialRoutes.map((route) => {
		const fileMod = getLatestMtimeDate(route.files, '2026-04-01');
		const lastmod =
			route.includeCatalogMod && maxCatalogLastmod > fileMod ? maxCatalogLastmod : fileMod;
		return { loc: route.loc, lastmod };
	});

	const sitemapFiles = [
		{ name: 'editorial.xml', entries: editorialEntries },
		{ name: 'artists.xml', entries: artistEntries },
		{ name: 'albums.xml', entries: albumEntries },
		{ name: 'tracks.xml', entries: trackEntries },
		{ name: 'playlists.xml', entries: playlistEntries }
	];

	for (const sm of sitemapFiles) {
		fs.writeFileSync(path.join(sitemapsDir, sm.name), renderUrlSetXml(sm.entries), 'utf-8');
	}

	// Emit a unified, flat `<urlset>` directly at `/static/sitemap.xml` (well under the
	// 50,000-URL / 50MB Sitemaps protocol ceiling) so Google Search Console discovers all
	// canonical URLs immediately upon reading `/sitemap.xml` without deferred child-sitemap
	// "Couldn't fetch" errors.
	const unifiedEntries = [
		...editorialEntries,
		...artistEntries,
		...albumEntries,
		...trackEntries,
		...playlistEntries
	];
	fs.writeFileSync(path.join(staticDir, 'sitemap.xml'), renderUrlSetXml(unifiedEntries), 'utf-8');

	const totalUrls = unifiedEntries.length;
	console.log(
		`🗺️  Generated unified /sitemap.xml (<urlset>) + 5 category sitemaps (${totalUrls} canonical URLs: ${editorialEntries.length} editorial, ${artistEntries.length} artists, ${albumEntries.length} albums, ${trackEntries.length} tracks, ${playlistEntries.length} playlists).`
	);
}

// Potential candidate paths for the raggiesoft-assets repository
const candidateAssetPaths = [
	path.resolve(__dirname, '../../../../raggiesoft-assets/engine-room-records/artists'),
	path.resolve(__dirname, '../../raggiesoft-assets/engine-room-records/artists'),
	path.resolve(__dirname, '../../../raggiesoft-assets/engine-room-records/artists'),
	'/var/www/raggiesoft-assets/engine-room-records/artists'
];

// Potential candidate paths for the raggiesoft-hub repository (to verify live lore pages)
const candidateHubPaths = [
	path.resolve(__dirname, '../../../www'),
	path.resolve(__dirname, '../../www'),
	path.resolve(__dirname, '../../raggiesoft-hub'),
	path.resolve(__dirname, '../../../raggiesoft-hub'),
	'/var/www/raggiesoft-hub'
];

// Potential candidate paths for stardust-parsedown.php (canonical Markdown parser)
const candidateParsedownPaths = [
	path.resolve(__dirname, '../../../www/includes/classes/stardust-parsedown.php'),
	path.resolve(__dirname, '../../books/includes/classes/stardust-parsedown.php'),
	path.resolve(__dirname, '../../../../raggiesoft.com/www/includes/classes/stardust-parsedown.php'),
	path.resolve(
		__dirname,
		'../../../../raggiesoft.com/subdomains/books/includes/classes/stardust-parsedown.php'
	),
	'/var/www/raggiesoft-hub/includes/classes/stardust-parsedown.php',
	'/var/www/raggiesoft-book-library/includes/classes/stardust-parsedown.php'
];

/**
 * Resolves the canonical `stardust-parsedown.php` file on disk if available.
 * @returns {string | null}
 */
function resolveStardustParsedownPath() {
	for (const candidate of candidateParsedownPaths) {
		if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
			return candidate;
		}
	}
	return null;
}

/**
 * Pure-JavaScript fallback renderer mirroring `StardustParsedown` in case PHP CLI
 * is unavailable in a minimal build environment.
 *
 * @param {string} rawMarkdown
 * @returns {string}
 */
function fallbackStardustMarkdownToHtml(rawMarkdown) {
	if (!rawMarkdown || typeof rawMarkdown !== 'string') return '';
	let text = rawMarkdown
		.replace(/\r\n/g, '\n')
		.replace(/\\?\[Note to the AI:[\s\S]*?\\?\]/gi, '')
		.replace(/\{\{cms\}\}/g, 'https://assets.raggiesoft.com')
		.trim();
	if (!text) return '';

	const escapeHtml = (/** @type {string} */ s) =>
		s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

	const formatInline = (/** @type {string} */ line) => {
		let out = escapeHtml(line);
		out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
		out = out.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
		out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
		out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
		out = out.replace(
			/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)/g,
			'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
		);
		return out;
	};

	const blocks = text.split(/\n{2,}/);
	return blocks
		.map((block) => {
			const lines = block.split('\n').map((l) => formatInline(l));
			return `<p>${lines.join('<br />\n')}</p>`;
		})
		.join('\n');
}

/**
 * Batch-compiles an array of Markdown strings into formatted HTML using the canonical
 * PHP `StardustParsedown` engine (`stardust-parsedown.php` with `setBreaksEnabled(true)`).
 * Falls back cleanly to `fallbackStardustMarkdownToHtml` if PHP CLI is not available.
 *
 * @param {string[]} markdownItems
 * @returns {string[]}
 */
function batchCompileStardustParsedown(markdownItems) {
	const parsedownPath = resolveStardustParsedownPath();
	if (parsedownPath) {
		try {
			const phpCode = `
				require_once ${JSON.stringify(parsedownPath)};
				$pd = new StardustParsedown();
				$pd->setBreaksEnabled(true);
				$input = json_decode(stream_get_contents(STDIN), true);
				if (!is_array($input)) {
					echo json_encode([]);
					exit(0);
				}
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
				maxBuffer: 50 * 1024 * 1024
			});
			if (res.status === 0 && res.stdout) {
				const parsed = JSON.parse(res.stdout);
				if (Array.isArray(parsed) && parsed.length === markdownItems.length) {
					console.log(
						`✅ Compiled ${markdownItems.length} Markdown lore/lyric blocks via stardust-parsedown.php`
					);
					return parsed;
				}
			}
		} catch (err) {
			console.warn('⚠️  stardust-parsedown.php batch execution failed, using JS fallback:', err);
		}
	}
	return markdownItems.map((md) => fallbackStardustMarkdownToHtml(md));
}

/**
 * Resolves the active assets directory from candidate filesystem paths.
 * @returns {string | null}
 */
function resolveAssetsDirectory() {
	for (const candidate of candidateAssetPaths) {
		if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
			return candidate;
		}
	}
	return null;
}

/**
 * Resolves the active raggiesoft-hub directory from candidate filesystem paths.
 * @returns {string | null}
 */
function resolveHubDirectory() {
	for (const candidate of candidateHubPaths) {
		if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
			return candidate;
		}
	}
	return null;
}

/**
 * Recursively collects all `.json` files inside a directory.
 * @param {string} dir
 * @returns {string[]}
 */
function walkJsonFiles(dir) {
	if (!fs.existsSync(dir)) return [];
	/** @type {string[]} */
	const results = [];
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		if (entry.name.startsWith('.')) continue;
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			results.push(...walkJsonFiles(fullPath));
		} else if (entry.isFile() && entry.name.endsWith('.json')) {
			results.push(fullPath);
		}
	}
	return results;
}

/**
 * Scans `raggiesoft-hub/data/routes/**\/*.json` and verifies that each route's
 * backing `.php` view file physically exists on disk. Returns a Set of verified
 * route paths (e.g., `/engine-room/artists/stardust-engine/discography/2004-progress-street`).
 *
 * @returns {Set<string>}
 */
function loadVerifiedHubRoutes() {
	/** @type {Set<string>} */
	const verifiedRoutes = new Set();
	const hubDir = resolveHubDirectory();
	if (!hubDir) return verifiedRoutes;

	const routesRoot = path.join(hubDir, 'data', 'routes');
	const routeFiles = walkJsonFiles(routesRoot);

	for (const file of routeFiles) {
		try {
			const data = JSON.parse(fs.readFileSync(file, 'utf-8'));
			for (const [routeKey, routeConfig] of Object.entries(data)) {
				if (!routeKey.startsWith('/') || !routeConfig || typeof routeConfig !== 'object') {
					continue;
				}
				let viewRel = routeConfig.view || '';
				if (!viewRel) continue;
				if (!viewRel.endsWith('.php')) {
					viewRel += '.php';
				}
				const fullPhpPath = path.join(hubDir, viewRel.replace(/^\/+/, ''));
				if (fs.existsSync(fullPhpPath)) {
					verifiedRoutes.add(routeKey);
				}
			}
		} catch (err) {
			console.warn(`⚠️  Failed to parse hub route file ${file}:`, err);
		}
	}

	console.log(`🔗 Verified ${verifiedRoutes.size} live lore routes in raggiesoft-hub.`);
	return verifiedRoutes;
}

/**
 * Parses a human-readable `"MM:SS"` / `"HH:MM:SS"` string or numeric seconds into float seconds.
 * @param {string | number | undefined | null} raw
 * @returns {number}
 */
function parseStageTimestamp(raw) {
	if (typeof raw === 'number' && Number.isFinite(raw)) return Math.max(0, raw);
	const str = String(raw ?? '').trim();
	if (!str) return 0;
	if (/^\d+(\.\d+)?$/.test(str)) return Math.max(0, parseFloat(str));
	const parts = str.split(':').map((p) => parseFloat(p));
	if (parts.some((n) => Number.isNaN(n))) return 0;
	if (parts.length === 3) return Math.max(0, parts[0] * 3600 + parts[1] * 60 + parts[2]);
	if (parts.length === 2) return Math.max(0, parts[0] * 60 + parts[1]);
	return 0;
}

/**
 * Supported scene-aware Ken Burns camera motion presets for Story Cinema still plates.
 * Why define an explicit allowlist?
 *   Keeping motion names validated at build time guarantees every cue maps cleanly to
 *   a GPU-accelerated CSS `@keyframes` rule in `ListeningStageModal.svelte`:
 *     - `'push-in'`       : Steady theatrical dolly-in toward the focal subject
 *     - `'pull-out'`      : Wide reveal pullback expanding the scene horizon
 *     - `'climb'`         : Vertical rocket-ascent camera climb (`Ignition` / liftoff)
 *     - `'descend'`       : Atmospheric re-entry / planetary glide downward (`Re-entry`)
 *     - `'float'`         : Weightless `0.00G` orbital sway (`Sanctuary Zero-G`)
 *     - `'pan-left'`      : Smooth widescreen lateral pan right-to-left
 *     - `'pan-right'`     : Smooth widescreen lateral pan left-to-right
 *     - `'drift-up-right'`: Diagonal deep-space nebula glide
 */
const VALID_STAGE_MOTIONS = new Set([
	'push-in',
	'pull-out',
	'climb',
	'descend',
	'float',
	'pan-left',
	'pan-right',
	'drift-up-right'
]);

/**
 * Normalizes a `stageMedia` array (either hand-authored in `tracks.json` or auto-harvested
 * from connected Ocean View Archives novel chapters) into a sorted timeline of image/video cues.
 *
 * @param {Array<any> | undefined} rawList
 * @param {string} durationStr
 * @returns {Array<{ start: number, end?: number, kind: 'image' | 'video', motion?: string, src: string, poster?: string, alt: string, kicker: string, caption: string, bookUrl?: string, bookSlug?: string, ogHero?: boolean, ogFocusY?: number }>}
 */
function normalizeStageMediaCues(rawList, durationStr) {
	if (!Array.isArray(rawList) || rawList.length === 0) return [];
	const totalSec = parseStageTimestamp(durationStr) || 240;
	const stepSec = Math.max(12, Math.floor(totalSec / Math.max(1, rawList.length)));

	const cleaned = rawList
		.map((item, idx) => {
			if (!item || typeof item !== 'object' || !item.src) return null;
			let src = String(item.src).trim();
			if (!src) return null;
			if (src.startsWith('{{CDN}}')) {
				src = 'https://assets.raggiesoft.com' + src.slice('{{CDN}}'.length);
			} else if (src.startsWith('/')) {
				src = 'https://assets.raggiesoft.com' + src;
			}
			let poster = item.poster ? String(item.poster).trim() : '';
			if (poster.startsWith('/')) {
				poster = 'https://assets.raggiesoft.com' + poster;
			}
			let bookUrl = item.bookUrl ? String(item.bookUrl).trim() : '';
			if (bookUrl.startsWith('/')) {
				bookUrl = 'https://books.raggiesoft.com' + bookUrl;
			}
			const hasExplicitStart = item.at !== undefined || item.start !== undefined;
			const start = hasExplicitStart
				? parseStageTimestamp(item.at !== undefined ? item.at : item.start)
				: idx * stepSec;
			const end = item.end !== undefined ? parseStageTimestamp(item.end) : undefined;
			const kind = item.kind === 'video' ? 'video' : 'image';
			const rawMotion = item.motion ? String(item.motion).trim().toLowerCase() : '';
			const motion = VALID_STAGE_MOTIONS.has(rawMotion) ? rawMotion : '';
			const hasOgFocusY = typeof item.ogFocusY === 'number' && Number.isFinite(item.ogFocusY);
			return {
				start: Math.round(start * 100) / 100,
				...(end !== undefined && end > start ? { end: Math.round(end * 100) / 100 } : {}),
				kind,
				...(motion ? { motion } : {}),
				src,
				...(poster ? { poster } : {}),
				alt: String(item.alt || item.caption || 'Story scene illustration').trim(),
				kicker: String(item.kicker || '').trim(),
				caption: String(item.caption || '').trim(),
				...(bookUrl ? { bookUrl } : {}),
				...(item.bookSlug ? { bookSlug: String(item.bookSlug).trim() } : {}),
				...(item.ogHero === true ? { ogHero: true } : {}),
				...(hasOgFocusY ? { ogFocusY: item.ogFocusY } : {})
			};
		})
		.filter((x) => x !== null);

	cleaned.sort((a, b) => a.start - b.start);
	return cleaned;
}

/**
 * Enforces the Permanent Single-ISRC Story Cinema Lockstep Rule across all albums:
 *   - In the music industry, an ISRC (International Standard Recording Code) uniquely
 *     identifies a specific sound recording. When the exact same studio recording
 *     appears on multiple releases (e.g., a single, a studio album, and a compilation),
 *     those entries share the exact same ISRC—which means they ARE the exact same song
 *     and MUST display the exact same Story Cinema slideshow!
 *   - If two tracks sharing an ISRC both define non-empty `stageMedia` arrays that
 *     disagree with each other, this function throws a fatal build error so catalog
 *     drift can never ship silently.
 *   - If one track defines `stageMedia` and a sibling release sharing that ISRC omitted
 *     `stageMedia`, this function automatically propagates the canonical slideshow onto
 *     every sibling track sharing that ISRC.
 *
 * @param {Array<Record<string, any>>} catalog
 */
function enforceIsrcSlideshowLockstep(catalog) {
	/** @type {Map<string, Array<{ album: Record<string, any>, track: Record<string, any> }>>} */
	const tracksByIsrc = new Map();

	for (const album of catalog) {
		for (const track of album.tracks || []) {
			const normIsrc = String(track.isrc || '')
				.trim()
				.toUpperCase();
			if (!normIsrc) continue;
			if (!tracksByIsrc.has(normIsrc)) {
				tracksByIsrc.set(normIsrc, []);
			}
			tracksByIsrc.get(normIsrc)?.push({ album, track });
		}
	}

	/**
	 * Produces a deterministic JSON signature for comparing two normalized `stageMedia`
	 * arrays byte-for-byte across albums sharing an ISRC.
	 * @param {Array<Record<string, any>>} cues
	 * @returns {string}
	 */
	const buildSlideshowSignature = (cues) =>
		JSON.stringify(
			cues.map((c) => ({
				start: c.start,
				end: c.end ?? null,
				kind: c.kind,
				motion: c.motion || '',
				src: c.src,
				poster: c.poster || '',
				alt: c.alt,
				kicker: c.kicker,
				caption: c.caption,
				bookSlug: c.bookSlug || '',
				bookUrl: c.bookUrl || ''
			}))
		);

	let verifiedSharedGroups = 0;
	let propagatedSiblings = 0;

	for (const [isrc, entries] of tracksByIsrc.entries()) {
		if (entries.length < 2) continue;

		const withSlides = entries.filter(
			(e) => Array.isArray(e.track.stageMedia) && e.track.stageMedia.length > 0
		);
		if (withSlides.length === 0) continue;

		const canonicalEntry = withSlides[0];
		const canonicalSig = buildSlideshowSignature(canonicalEntry.track.stageMedia);

		// 1. Verify zero conflict across all entries that explicitly defined `stageMedia`
		for (let i = 1; i < withSlides.length; i++) {
			const otherEntry = withSlides[i];
			const otherSig = buildSlideshowSignature(otherEntry.track.stageMedia);
			if (otherSig !== canonicalSig) {
				const leftId = `${canonicalEntry.album.artistSlug}/${canonicalEntry.album.slug}/${canonicalEntry.track.fileName}`;
				const rightId = `${otherEntry.album.artistSlug}/${otherEntry.album.slug}/${otherEntry.track.fileName}`;
				throw new Error(
					`❌ ISRC SLIDESHOW LOCKSTEP VIOLATION for ISRC ${isrc}: "${leftId}" (${canonicalEntry.track.stageMedia.length} slides) and "${rightId}" (${otherEntry.track.stageMedia.length} slides) share the same ISRC and MUST use the exact same Story Cinema slideshow!`
				);
			}
		}

		// 2. Auto-propagate canonical `stageMedia` onto any sibling track sharing this ISRC
		for (const entry of entries) {
			if (!Array.isArray(entry.track.stageMedia) || entry.track.stageMedia.length === 0) {
				entry.track.stageMedia = JSON.parse(JSON.stringify(canonicalEntry.track.stageMedia));
				entry.track.hasCustomStageProduction = true;
				propagatedSiblings += 1;
				console.log(
					`🔗 Propagated ISRC ${isrc} Story Cinema slideshow (${canonicalEntry.track.stageMedia.length} scenes) -> ${entry.album.artistSlug}/${entry.album.slug}/${entry.track.fileName}`
				);
			}
		}

		verifiedSharedGroups += 1;
	}

	console.log(
		`🎬 Verified ISRC Story Cinema Lockstep across ${verifiedSharedGroups} multi-album recording group(s) (${propagatedSiblings} sibling release(s) auto-synced).`
	);
}

/**
 * Builds the canonical catalog of all artists, albums, and tracks.
 */
function buildCatalog() {
	const assetsDir = resolveAssetsDirectory();
	const verifiedHubRoutes = loadVerifiedHubRoutes();
	const outputPath = path.resolve(__dirname, '../src/lib/data/musicCatalog.json');

	if (!assetsDir) {
		console.warn('⚠️  Could not find local raggiesoft-assets directory.');
		if (fs.existsSync(outputPath)) {
			console.log('ℹ️  Retaining existing musicCatalog.json in src/lib/data.');
			const existingCatalog = JSON.parse(fs.readFileSync(outputPath, 'utf-8'));
			writeXmlSitemaps(existingCatalog);
			return;
		}
		throw new Error('Assets directory not found and no existing musicCatalog.json present.');
	}

	console.log(`🔍 Scanning Engine Room Records catalog in: ${assetsDir}`);
	// Explicit allowlist of songs with hand-crafted, human-approved Story Cinema slideshows.
	// IMPORTANT: Never auto-harvest novel chapter illustrations onto arbitrary songs—a song
	// only enters Story Cinema slideshow mode when an intentional beat-synced slideshow has
	// been authored and marked `storyCinemaApproved: true` (currently ONLY "The Illusion: Syntax Error").
	const APPROVED_STORY_CINEMA_TRACKS = new Set([
		'crimson-node/2002-crimson-node/1-04-the-illusion-syntax-error'
	]);

	// 1. Ingest narrative lore and lyrics from metadata.json if available
	/** @type {Map<string, string>} */
	const metadataMap = new Map();
	const metaFilePath = path.join(assetsDir, 'metadata.json');
	if (fs.existsSync(metaFilePath)) {
		try {
			const metaRaw = fs.readFileSync(metaFilePath, 'utf-8');
			const metaItems = JSON.parse(metaRaw);
			for (const item of metaItems) {
				if (item.artist && item.title) {
					const key = `${item.artist.trim().toLowerCase()}:::${item.title.trim().toLowerCase()}`;
					metadataMap.set(key, item.content || '');
				}
			}
			console.log(`📖 Ingested ${metadataMap.size} track narrative entries from metadata.json.`);
		} catch (err) {
			console.warn('⚠️  Failed to parse metadata.json:', err);
		}
	}

	// 2. Discover all artist subdirectories
	const artistSlugs = fs
		.readdirSync(assetsDir)
		.filter((name) => {
			const p = path.join(assetsDir, name);
			return fs.statSync(p).isDirectory() && !name.startsWith('.');
		})
		.sort();

	/** @type {Array<any>} */
	const catalog = [];
	/** @type {Record<string, Record<string, any>>} */
	const discoveredTrackI18n = Object.fromEntries(NON_DEFAULT_LOCALES.map((loc) => [loc, {}]));
	let totalTracks = 0;

	for (const artistSlug of artistSlugs) {
		const artistDir = path.join(assetsDir, artistSlug);

		// Determine human-readable artist display name
		let artistName = artistSlug
			.split('-')
			.map((w) => w.charAt(0).toUpperCase() + w.slice(1))
			.join(' ');

		if (artistSlug === 'the-stardust-engine') artistName = 'The Stardust Engine';
		else if (artistSlug === 'the-paper-wall') artistName = 'The Paper Wall';
		else if (artistSlug === 'fractured-prisms') artistName = 'Fractured Prisms';
		else if (artistSlug === 'mana-canvas') artistName = 'Mana Canvas';
		else if (artistSlug === 'crimson-node') artistName = 'Crimson Node';
		else if (artistSlug === 'the-winter-palace') artistName = 'The Winter Palace';
		else if (artistSlug === 'the-arctic-symphony-project')
			artistName = 'The Arctic Symphony Project';
		else if (artistSlug === 'firelight') artistName = 'Firelight';
		else if (artistSlug === 'steel-horizon') artistName = 'Steel Horizon';
		else if (artistSlug === 'the-hoshizora-ensemble') artistName = 'The Hoshizora Ensemble';

		// Resolve artist logo if band-logo.png or band-logo.jpg exists
		const artistLogo = fs.existsSync(path.join(artistDir, 'band-logo.png'))
			? `${CDN_BASE}/${artistSlug}/band-logo.png`
			: fs.existsSync(path.join(artistDir, 'band-logo.jpg'))
				? `${CDN_BASE}/${artistSlug}/band-logo.jpg`
				: null;

		// Resolve artist-level Open Graph 16:9 social preview banner if present
		const artistSocialPreview = fs.existsSync(path.join(artistDir, 'social-preview.jpg'))
			? `${CDN_BASE}/${artistSlug}/social-preview.jpg`
			: fs.existsSync(path.join(artistDir, 'discography-social-preview.jpg'))
				? `${CDN_BASE}/${artistSlug}/discography-social-preview.jpg`
				: null;

		// Resolve canonical artist-level lore URL on stardust.raggiesoft.com or engineroom.raggiesoft.com
		const artistLoreUrl =
			artistSlug === 'the-stardust-engine'
				? 'https://stardust.raggiesoft.com'
				: `https://engineroom.raggiesoft.com/artists/${artistSlug}`;

		// Parse artist-level albums.json for DSP IDs (Spotify, Apple, Amazon, YouTube)
		// and Fourthwall direct storefront URLs (Standard MP3/OGG & Audiophile WAV/FLAC)
		/** @type {Array<any>} */
		const artistAlbumsManifest = [];
		const artistAlbumsFile = path.join(artistDir, 'albums.json');
		if (fs.existsSync(artistAlbumsFile)) {
			try {
				const rawManifest = JSON.parse(fs.readFileSync(artistAlbumsFile, 'utf-8'));
				if (Array.isArray(rawManifest.eras)) {
					for (const era of rawManifest.eras) {
						if (Array.isArray(era.albums)) {
							artistAlbumsManifest.push(...era.albums);
						}
					}
				} else if (rawManifest && typeof rawManifest === 'object') {
					for (const era of Object.values(rawManifest)) {
						if (era && typeof era === 'object' && Array.isArray(era.albums)) {
							artistAlbumsManifest.push(...era.albums);
						}
					}
				}
			} catch (err) {
				console.warn(`⚠️  Failed to parse albums.json for ${artistSlug}:`, err);
			}
		}

		// Discover all potential album directories for this artist
		const albumFolders = fs
			.readdirSync(artistDir)
			.filter((name) => {
				const p = path.join(artistDir, name);
				if (!fs.statSync(p).isDirectory() || name.startsWith('.')) return false;
				// Skip non-album directories, legacy unsplit duplicates, and known typo folders
				if (
					[
						'master-wav',
						'story',
						'lyrics',
						'christmas-album',
						'2017-silver-gauntlet-of-aethel',
						'2025-silver-gauntlet-of-aethel'
					].includes(name)
				)
					return false;
				if (name.includes('gaultlet')) return false; // Ignore typo folder
				return true;
			})
			.sort();

		for (const albumSlug of albumFolders) {
			const albumDir = path.join(artistDir, albumSlug);
			const tracksFile = path.join(albumDir, 'tracks.json');
			const albumFile = path.join(albumDir, 'album.json');

			// Check for track manifest
			/** @type {Array<any>} */
			let rawTracks = [];
			if (fs.existsSync(tracksFile)) {
				try {
					const tracksContent = fs.readFileSync(tracksFile, 'utf-8');
					const tracksJson = JSON.parse(tracksContent);
					rawTracks = tracksJson.tracks || [];
				} catch (err) {
					console.warn(`⚠️  Failed to parse tracks.json in ${albumSlug}:`, err);
				}
			}

			// Exclude releases that do not have tracks (e.g. canceled or work-in-progress releases)
			if (!rawTracks || rawTracks.length === 0) {
				continue;
			}

			// Ingest album schema metadata if available
			let albumData = {};
			if (fs.existsSync(albumFile)) {
				try {
					const albumContent = fs.readFileSync(albumFile, 'utf-8');
					albumData = JSON.parse(albumContent);
				} catch (err) {
					console.warn(`⚠️  Failed to parse album.json in ${albumSlug}:`, err);
				}
			}

			// Resolve album title
			let albumTitle = albumData.name || albumData.albumName;
			if (!albumTitle) {
				// Derive title from directory slug (strip leading 4-digit year if present)
				const cleanSlug = albumSlug.replace(/^\d{4}-/, '');
				albumTitle = cleanSlug
					.split('-')
					.map((w) => w.charAt(0).toUpperCase() + w.slice(1))
					.join(' ');
			}

			// Match album against artist's albums.json manifest early so DSP & release metadata are available
			const matchedManifestAlbum =
				artistAlbumsManifest.find((entry) => {
					if (entry.folder && entry.folder === albumSlug) return true;
					if (entry.slug && entry.slug === albumSlug) return true;
					if (entry.url && path.basename(entry.url) === albumSlug) return true;
					if (entry.img && String(entry.img).includes(`/${albumSlug}/`)) return true;
					if (
						entry.title &&
						String(entry.title).trim().toLowerCase() === albumTitle.trim().toLowerCase()
					) {
						return true;
					}
					return false;
				}) || {};

			// Resolve temporalCoverage (in-universe narrative era) and datePublished (real-world >= 2026 release)
			const temporalCoverage = albumData.temporalCoverage
				? String(albumData.temporalCoverage).trim()
				: albumData.narrativeReleaseDate
					? String(albumData.narrativeReleaseDate).trim()
					: '';
			const usReleaseDate = albumData.usReleaseDate ? String(albumData.usReleaseDate).trim() : '';
			const datePublished = resolveRealWorldDatePublished(albumData, matchedManifestAlbum, [
				albumFile,
				tracksFile
			]);

			// Resolve narrative release year strictly from albumSlug or temporalCoverage
			let year = '';
			const yearMatch = albumSlug.match(/^(\d{4})/);
			if (yearMatch) {
				year = yearMatch[1];
			} else if (temporalCoverage) {
				year = temporalCoverage.substring(0, 4);
			}

			// Resolve genre and description
			const genre = albumData.genre || 'Rock';
			const description =
				albumData.description || `Studio release by ${artistName} on Engine Room Records.`;

			// Determine if release is an overarching rock opera
			const isRockOperaInitial = Boolean(
				albumData.isRockOpera ||
				genre.toLowerCase().includes('rock opera') ||
				description.toLowerCase().includes('rock opera') ||
				albumTitle.toLowerCase().includes('book 1') ||
				albumTitle.toLowerCase().includes('book 2') ||
				albumTitle.toLowerCase().includes('book 3')
			);

			// Resolve album production type (StudioAlbum, LiveAlbum, CompilationAlbum)
			const rawProdType = albumData.albumProductionType || 'StudioAlbum';
			let albumType = 'studio';
			let albumTypeLabel = 'Studio Album';

			if (rawProdType === 'LiveAlbum' || albumSlug.includes('live-in-chicago')) {
				albumType = 'live';
				albumTypeLabel = 'Live Album';
			} else if (rawProdType === 'CompilationAlbum' || albumSlug.includes('war-chest')) {
				albumType = 'compilation';
				albumTypeLabel = 'Compilation';
			} else if (rawProdType === 'SoundtrackAlbum') {
				albumType = 'soundtrack';
				albumTypeLabel = 'Soundtrack';
			}

			// Resolve cover artwork URL (1:1 square master)
			let artwork = `${CDN_BASE}/${artistSlug}/${albumSlug}/album-art.jpg`;
			if (fs.existsSync(path.join(albumDir, 'album-art.png'))) {
				artwork = `${CDN_BASE}/${artistSlug}/${albumSlug}/album-art.png`;
			}

			// Resolve Open Graph social preview banner URL (1200x630 landscape)
			// Checks for physical social-preview.jpg/png on disk; falls back to square artwork if absent.
			let socialPreview = `${CDN_BASE}/${artistSlug}/${albumSlug}/social-preview.jpg`;
			if (fs.existsSync(path.join(albumDir, 'social-preview.png'))) {
				socialPreview = `${CDN_BASE}/${artistSlug}/${albumSlug}/social-preview.png`;
			} else if (!fs.existsSync(path.join(albumDir, 'social-preview.jpg'))) {
				socialPreview = artwork;
			}

			// Web MP3 (128 kbps Data Saver) & High-Quality MP3 (320 kbps CBR) audio directory paths
			const webMp3Dir = path.join(albumDir, 'web-mp3');
			const hqMp3Dir = path.join(albumDir, 'hq-mp3');

			// Detect CC BY-SA 4.0 Free 128kbps MP3 ZIP Archive inside web-mp3/ if available on disk
			let freeArchiveUrl = '';
			if (fs.existsSync(webMp3Dir)) {
				try {
					const zipFiles = fs
						.readdirSync(webMp3Dir)
						.filter((f) => f.endsWith('-free-archive.zip') && !f.startsWith('--'))
						.sort();
					if (zipFiles.length > 0) {
						freeArchiveUrl = `${CDN_BASE}/${artistSlug}/${albumSlug}/web-mp3/${zipFiles[zipFiles.length - 1]}`;
					}
				} catch {
					// Ignore read errors
				}
			}

			/** @type {Set<string>} */
			const seenTrackSlugs = new Set();

			// Process individual tracks and check physical audio file presence
			const formattedTracks = rawTracks.map((t, idx) => {
				const trackNum = typeof t.track === 'number' ? t.track : idx + 1;
				const discNum = typeof t.disc === 'number' ? t.disc : 1;
				const trackTitle = t.title || `Track ${trackNum}`;
				const trackVersion = t.version ? String(t.version).trim() : '';
				const isrc = t.isrc || '';
				const legacyTier = t.legacyTier || '';

				// Resolve audio file name first so we can check per-track lyrics/*.md files
				let fileName = t.fileName || '';
				if (!fileName && t.masterWavPath) {
					fileName = path.basename(t.masterWavPath);
				}

				const trackSlug = buildCanonicalTrackSlug(
					fileName,
					trackTitle,
					trackVersion,
					discNum,
					trackNum,
					seenTrackSlugs
				);

				// Extract lore note and lyrics from direct track definitions, per-album lyrics/*.md, or metadata.json
				let loreNote = t.loreNote || '';
				let lyrics = t.lyrics || '';
				const trackMdPath = fileName ? path.join(albumDir, 'lyrics', `${fileName}.md`) : null;

				if ((!loreNote || !lyrics) && trackMdPath) {
					if (fs.existsSync(trackMdPath)) {
						try {
							const mdRaw = fs.readFileSync(trackMdPath, 'utf-8');
							if (mdRaw.includes('**LORE NOTE:**')) {
								const parts = mdRaw.split('**LORE NOTE:**');
								const loreSection = parts[1].split('**LYRICS:**')[0].trim();
								if (!loreNote) {
									loreNote = loreSection.replace(/\r\n/g, '\n');
								}
								if (parts[1].includes('**LYRICS:**') && !lyrics) {
									lyrics = parts[1].split('**LYRICS:**')[1].trim().replace(/\r\n/g, '\n');
								}
							} else if (mdRaw.includes('**LYRICS:**') && !lyrics) {
								lyrics = mdRaw.split('**LYRICS:**')[1].trim().replace(/\r\n/g, '\n');
							} else if (!lyrics) {
								lyrics = mdRaw.trim().replace(/\r\n/g, '\n');
							}
						} catch {
							// Ignore unreadable markdown file
						}
					}
				}

				const mp3Path = fileName ? path.join(webMp3Dir, `${fileName}.mp3`) : null;
				const hqMp3Path = fileName ? path.join(hqMp3Dir, `${fileName}.mp3`) : null;
				const hasPhysicalMp3 = Boolean(mp3Path && fs.existsSync(mp3Path));
				const hasPhysicalHqMp3 = Boolean(hqMp3Path && fs.existsSync(hqMp3Path));
				const hasRecordingOrIsrc = Boolean(hasPhysicalMp3 || hasPhysicalHqMp3 || isrc);

				if (!loreNote || (!lyrics && hasRecordingOrIsrc)) {
					const lookupKey = `${artistName.toLowerCase()}:::${trackTitle.toLowerCase()}`;
					const narrative = metadataMap.get(lookupKey) || '';
					if (narrative.includes('**LORE NOTE:**')) {
						const parts = narrative.split('**LORE NOTE:**');
						const loreSection = parts[1].split('**LYRICS:**')[0].trim();
						if (!loreNote) {
							loreNote = loreSection.replace(/\r\n/g, '\n');
						}
						if (parts[1].includes('**LYRICS:**') && !lyrics && hasRecordingOrIsrc) {
							lyrics = parts[1].split('**LYRICS:**')[1].trim().replace(/\r\n/g, '\n');
						}
					} else if (narrative.includes('**LYRICS:**') && !lyrics && hasRecordingOrIsrc) {
						lyrics = narrative.split('**LYRICS:**')[1].trim().replace(/\r\n/g, '\n');
					}
				}

				// Strip any accidental WebVTT header lines so human-facing lyrics remain clean
				if (lyrics) {
					lyrics = lyrics
						.replace(/^WEBVTT\b.*$/gim, '')
						.replace(/^NOTE\s+SYNC_TYPE:.*$/gim, '')
						.trim();
				}

				const audioUrl = hasPhysicalMp3
					? `${CDN_BASE}/${artistSlug}/${albumSlug}/web-mp3/${fileName}.mp3`
					: hasPhysicalHqMp3
						? `${CDN_BASE}/${artistSlug}/${albumSlug}/hq-mp3/${fileName}.mp3`
						: '';
				const hqAudioUrl = hasPhysicalHqMp3
					? `${CDN_BASE}/${artistSlug}/${albumSlug}/hq-mp3/${fileName}.mp3`
					: '';

				// Detect WebVTT synchronized lyrics if available on disk & check HUMAN_VERIFIED status
				let vttUrl = '';
				let vttVerified = false;
				const vttPath1 = fileName ? path.join(albumDir, 'lyrics', `${fileName}.vtt`) : null;
				const vttPath2 = fileName
					? path.join(albumDir, 'streaming-services', 'lyrics', `${fileName}.vtt`)
					: null;

				if (vttPath1 && fs.existsSync(vttPath1)) {
					vttUrl = `${CDN_BASE}/${artistSlug}/${albumSlug}/lyrics/${fileName}.vtt`;
					try {
						vttVerified = fs.readFileSync(vttPath1, 'utf-8').includes('SYNC_TYPE: HUMAN_VERIFIED');
					} catch {
						// Ignore read errors
					}
				} else if (vttPath2 && fs.existsSync(vttPath2)) {
					vttUrl = `${CDN_BASE}/${artistSlug}/${albumSlug}/streaming-services/lyrics/${fileName}.vtt`;
					try {
						vttVerified = fs.readFileSync(vttPath2, 'utf-8').includes('SYNC_TYPE: HUMAN_VERIFIED');
					} catch {
						// Ignore read errors
					}
				}

				// Format duration; if unrendered and duration is missing/zero, mark as In Studio
				let duration = t.duration || '0:00';
				if (!hasPhysicalMp3 && !hasPhysicalHqMp3 && (duration === '0:00' || !duration)) {
					duration = 'In Studio';
				}

				const trackLastmod = getLatestMtimeDate(
					[tracksFile, albumFile, trackMdPath, vttPath1, vttPath2, mp3Path],
					datePublished
				);

				// Resolve Story Cinema `stageMedia` cues strictly for hand-built, approved slideshows
				// (`APPROVED_STORY_CINEMA_TRACKS` or explicit `t.storyCinemaApproved === true`).
				// Never auto-populate slideshows on songs that have not had a slideshow built yet!
				const directTrackSceneKey = `${artistSlug}/${albumSlug}/${fileName}`;
				const isApprovedSlideshow =
					APPROVED_STORY_CINEMA_TRACKS.has(directTrackSceneKey) || t.storyCinemaApproved === true;
				const hasExplicitStageMedia =
					isApprovedSlideshow && Array.isArray(t.stageMedia) && t.stageMedia.length > 0;
				const rawStageMedia = hasExplicitStageMedia ? t.stageMedia : [];
				const stageMedia = normalizeStageMediaCues(rawStageMedia, duration);

				// Track-specific 16:9 OpenGraph social card (`socialPreview`):
				// Every song in The Listening Room resolves to its own deterministic 1200x630
				// Style A Story Cinema / Album-Sleeve OpenGraph card rendered locally by
				// `scripts/generate-song-og-cards.py` (`.../og/<trackSlug>-og.jpg`, 0 AI tokens),
				// unless an explicit `t.socialPreview` URL override is set in `tracks.json`.
				const trackSocialPreview = String(
					t.socialPreview || `${CDN_BASE}/${artistSlug}/${albumSlug}/og/${trackSlug}-og.jpg`
				).trim();

				// Resolve canonical sung audio language (`sungLanguage`):
				// Suno recordings are sung in `'en-US'` unless explicitly marked otherwise
				// (such as Japanese vocal recordings by The Hoshizora Ensemble -> `'ja'`).
				const isJapaneseVocalDefault =
					artistSlug === 'the-hoshizora-ensemble' &&
					!/\binstrumental\b/i.test(`${trackTitle} ${trackVersion}`);
				const hasJapaneseScriptInLyrics = /[\u3040-\u30ff\u4e00-\u9faf]/.test(lyrics || '');
				const sungLanguage = String(
					t.sungLanguage || (isJapaneseVocalDefault || hasJapaneseScriptInLyrics ? 'ja' : 'en-US')
				).trim();

				const trackId = `${artistSlug}-${albumSlug}-${discNum}-${trackNum}`;

				// Phase 2 Multilingual Song Title & Lyrics Discovery:
				// Ingests optional `t.i18n[locale]` from `tracks.json` AND auto-discovers
				// physical `lyrics/i18n/<locale>/<fileName>.{md,vtt}` or `lyrics/<fileName>.<locale>.{md,vtt}`
				// sidecar files into `static/i18n/<locale>.json` (`tracks[trackId]`)!
				for (const loc of NON_DEFAULT_LOCALES) {
					const inlineLoc =
						t.i18n && typeof t.i18n === 'object' && t.i18n[loc] && typeof t.i18n[loc] === 'object'
							? t.i18n[loc]
							: null;
					/** @type {Record<string, any>} */
					const locEntry = {};
					if (inlineLoc?.title && String(inlineLoc.title).trim()) {
						locEntry.title = String(inlineLoc.title).trim();
					}
					if (inlineLoc?.version && String(inlineLoc.version).trim()) {
						locEntry.version = String(inlineLoc.version).trim();
					}
					if (inlineLoc?.lyrics && String(inlineLoc.lyrics).trim()) {
						locEntry.lyrics = String(inlineLoc.lyrics).trim();
					}
					if (Array.isArray(inlineLoc?.cueLines) && inlineLoc.cueLines.length > 0) {
						locEntry.cueLines = inlineLoc.cueLines.map((c) => String(c || ''));
					}

					if (fileName) {
						const mdCand1 = path.join(albumDir, 'lyrics', 'i18n', loc, `${fileName}.md`);
						const mdCand2 = path.join(albumDir, 'lyrics', `${fileName}.${loc}.md`);
						const mdFound = fs.existsSync(mdCand1)
							? mdCand1
							: fs.existsSync(mdCand2)
								? mdCand2
								: null;
						if (mdFound && !locEntry.lyrics) {
							try {
								let rawLocMd = fs.readFileSync(mdFound, 'utf-8').replace(/\r\n/g, '\n');
								if (rawLocMd.includes('**LYRICS:**')) {
									rawLocMd = rawLocMd.split('**LYRICS:**')[1];
								}
								rawLocMd = rawLocMd
									.replace(/^WEBVTT\b.*$/gim, '')
									.replace(/^NOTE\s+SYNC_TYPE:.*$/gim, '')
									.trim();
								if (rawLocMd) locEntry.lyrics = rawLocMd;
							} catch {
								// Ignore unreadable sidecar
							}
						}

						const vttCand1 = path.join(albumDir, 'lyrics', 'i18n', loc, `${fileName}.vtt`);
						const vttCand2 = path.join(albumDir, 'lyrics', `${fileName}.${loc}.vtt`);
						const vttFound = fs.existsSync(vttCand1)
							? {
									disk: vttCand1,
									url: `${CDN_BASE}/${artistSlug}/${albumSlug}/lyrics/i18n/${loc}/${fileName}.vtt`
								}
							: fs.existsSync(vttCand2)
								? {
										disk: vttCand2,
										url: `${CDN_BASE}/${artistSlug}/${albumSlug}/lyrics/${fileName}.${loc}.vtt`
									}
								: null;
						if (vttFound) {
							locEntry.vttUrl = vttFound.url;
							if (!locEntry.cueLines) {
								try {
									const vttText = fs.readFileSync(vttFound.disk, 'utf-8');
									const parsedLines = parseVttCueLinesOnly(vttText);
									if (parsedLines.length > 0) {
										locEntry.cueLines = parsedLines;
									}
								} catch {
									// Ignore unreadable localized vtt
								}
							}
						}
					}

					if (Object.keys(locEntry).length > 0) {
						discoveredTrackI18n[loc][trackId] = locEntry;
					}
				}

				return {
					id: trackId,
					slug: trackSlug,
					fileName,
					disc: discNum,
					discName: t.discName || '',
					track: trackNum,
					title: trackTitle,
					version: trackVersion,
					sungLanguage,
					duration,
					isrc,
					...(t.spotifyTrackId ? { spotifyTrackId: String(t.spotifyTrackId).trim() } : {}),
					...(t.appleTrackId ? { appleTrackId: String(t.appleTrackId).trim() } : {}),
					...(t.amazonTrackId ? { amazonTrackId: String(t.amazonTrackId).trim() } : {}),
					...(t.youtubeVideoId ? { youtubeVideoId: String(t.youtubeVideoId).trim() } : {}),
					legacyTier,
					stylePrompt: t.stylePrompt || '',
					loreNote,
					loreNoteHtml: '',
					lyrics,
					lyricsHtml: '',
					audioUrl,
					...(hqAudioUrl ? { hqAudioUrl } : {}),
					vttUrl,
					vttVerified,
					...(trackSocialPreview ? { socialPreview: trackSocialPreview } : {}),
					...(hasExplicitStageMedia ? { hasCustomStageProduction: true } : {}),
					...(stageMedia.length > 0 ? { stageMedia } : {}),
					isPlayable: Boolean(hasPhysicalMp3 || hasPhysicalHqMp3),
					lastmod: trackLastmod
				};
			});

			totalTracks += formattedTracks.length;

			// Automated Album Status Determination based on physical MP3 availability
			const playableTracks = formattedTracks.filter((t) => t.isPlayable);
			const playableTrackCount = playableTracks.length;
			const hqTrackCount = formattedTracks.filter((t) => Boolean(t.hqAudioUrl)).length;
			const hasHqAudio = hqTrackCount > 0;
			const totalTracksCount = formattedTracks.length;

			let status = 'released';
			let statusLabel = 'Released';
			if (playableTrackCount === 0) {
				status = 'coming-soon';
				statusLabel = 'Coming Soon';
			} else if (playableTrackCount < totalTracksCount) {
				status = 'in-progress';
				statusLabel = 'In Production';
			}

			const spotifyId = String(matchedManifestAlbum.spotifyId || albumData.spotifyId || '').trim();
			const appleId = String(matchedManifestAlbum.appleId || albumData.appleId || '').trim();
			const amazonId = String(matchedManifestAlbum.amazonId || albumData.amazonId || '').trim();
			// Clean any accidental trailing '&' on youtubeId
			const youtubeId = String(matchedManifestAlbum.youtubeId || albumData.youtubeId || '')
				.trim()
				.replace(/&+$/, '');

			const storeStandardUrl = String(
				matchedManifestAlbum.storeStandardUrl || albumData.storeStandardUrl || ''
			).trim();
			const storeAudiophileUrl = String(
				matchedManifestAlbum.storeAudiophileUrl || albumData.storeAudiophileUrl || ''
			).trim();

			const dspExempt = Boolean(matchedManifestAlbum.dspExempt || albumData.dspExempt || false);
			const dspNotice = String(matchedManifestAlbum.dspNotice || albumData.dspNotice || '').trim();
			const rockOperaSetId = String(
				matchedManifestAlbum.rockOperaSetId || albumData.rockOperaSetId || ''
			).trim();
			const isRockOpera = Boolean(
				isRockOperaInitial || matchedManifestAlbum.isRockOpera || rockOperaSetId
			);

			// Extract migrated liner notes, studio archives, live transcripts, and lore links from album.json
			const subtitle = String(albumData.subtitle || '').trim();
			const upc = String(albumData.gtin12 || albumData.identifier || '').trim();
			const linerNotes = Array.isArray(albumData.linerNotes) ? albumData.linerNotes : [];
			const studioArchives = Array.isArray(albumData.studioArchives)
				? albumData.studioArchives
				: [];
			const liveTranscript = albumData.liveTranscript || null;
			const loreLinks = Array.isArray(albumData.loreLinks) ? albumData.loreLinks : [];

			// Resolve non-discography story lore URL on stardust.raggiesoft.com or engineroom.raggiesoft.com if present
			const rawManifestUrl = String(matchedManifestAlbum.url || albumData.loreUrl || '').trim();

			let loreUrl = '';
			if (rawManifestUrl && !rawManifestUrl.includes('/discography/')) {
				if (
					rawManifestUrl.startsWith('https://stardust.raggiesoft.com') ||
					rawManifestUrl.startsWith('https://engineroom.raggiesoft.com')
				) {
					loreUrl = rawManifestUrl;
				} else if (rawManifestUrl.startsWith(HUB_BASE)) {
					const route = rawManifestUrl.slice(HUB_BASE.length);
					if (verifiedHubRoutes.has(route)) {
						loreUrl = rawManifestUrl;
					}
				}
			}

			// Compute truthful album-level lastmod from album/tracks manifests and per-track lastmods
			const baseAlbumLastmod = getLatestMtimeDate(
				[albumFile, tracksFile, artistAlbumsFile],
				datePublished
			);
			const albumLastmod = formattedTracks.reduce(
				(maxDate, tr) => (tr.lastmod && tr.lastmod > maxDate ? tr.lastmod : maxDate),
				baseAlbumLastmod
			);

			catalog.push({
				id: `${artistSlug}-${albumSlug}`,
				slug: albumSlug,
				title: albumTitle,
				subtitle,
				upc,
				artist: artistName,
				artistSlug,
				artistLogo,
				artistSocialPreview,
				artistLoreUrl,
				loreUrl,
				year,
				temporalCoverage,
				usReleaseDate,
				datePublished,
				lastmod: albumLastmod,
				genre,
				isRockOpera,
				rockOperaSetId,
				albumType,
				albumTypeLabel,
				status,
				statusLabel,
				playableTrackCount,
				hqTrackCount,
				hasHqAudio,
				totalTracksCount,
				artwork,
				socialPreview,
				description,
				linerNotes,
				studioArchives,
				liveTranscript,
				loreLinks,
				spotifyId,
				appleId,
				amazonId,
				youtubeId,
				storeStandardUrl,
				storeAudiophileUrl,
				freeArchiveUrl,
				dspExempt,
				dspNotice,
				tracks: formattedTracks
			});
		}
	}

	// =========================================================================
	// Batch-compile track loreNote & lyrics Markdown via StardustParsedown
	// (stardust-parsedown.php) so The Listening Room renders formatted HTML
	// while retaining raw loreNote/lyrics for search and /studio editing.
	// Why batch in one array instead of calling `php` 1,000 separate times?
	// Spawning 1,000 child OS processes would take several seconds; sending one
	// JSON array over STDIN (`[lore0, lyrics0, lore1, lyrics1, ...]`) compiles
	// the entire discography in ~50 milliseconds!
	// =========================================================================
	const allTracksFlat = [];
	const markdownPayload = [];
	for (const album of catalog) {
		for (const track of album.tracks) {
			allTracksFlat.push(track);
			markdownPayload.push(track.loreNote || '');
			markdownPayload.push(track.lyrics || '');
		}
	}
	const compiledHtmlList = batchCompileStardustParsedown(markdownPayload);
	for (let i = 0; i < allTracksFlat.length; i++) {
		// Even indices (`i * 2`) hold compiled `loreNoteHtml`; odd indices (`i * 2 + 1`) hold `lyricsHtml`
		allTracksFlat[i].loreNoteHtml = compiledHtmlList[i * 2] || '';
		allTracksFlat[i].lyricsHtml = compiledHtmlList[i * 2 + 1] || '';
	}
	console.log(
		`📝 Compiled ${allTracksFlat.length} track loreNote & lyrics blocks via StardustParsedown (stardust-parsedown.php).`
	);

	// Sort catalog chronologically by ISO 8601 temporalCoverage/year, then title
	catalog.sort((a, b) => {
		const dateA = a.temporalCoverage || a.year || '9999';
		const dateB = b.temporalCoverage || b.year || '9999';
		if (dateA !== dateB) return dateA.localeCompare(dateB);
		return a.title.localeCompare(b.title);
	});

	// =========================================================================
	// Canonicalize Cross-Site RaggieSoft URLs across all string fields
	// (`loreUrl`, `artistLoreUrl`, `loreLinks`, `loreNoteHtml`, `description`, etc.)
	// so `books.raggiesoft.com/books/<slug>` -> `books.raggiesoft.com/<slug>` and
	// `music.raggiesoft.com/...?track=...` -> `music.raggiesoft.com/[artist]/[album]/[track]`.
	// =========================================================================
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

	const normalizeRaggieSoftUrls = (val) => {
		if (typeof val === 'string') {
			return val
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
		if (Array.isArray(val)) {
			return val.map(normalizeRaggieSoftUrls);
		}
		if (val && typeof val === 'object') {
			for (const k of Object.keys(val)) {
				// Preserve raw `loreNote` / `lyrics` markdown strings for /studio editing while normalizing all URL/HTML fields
				if (k === 'lyrics') continue;
				val[k] = normalizeRaggieSoftUrls(val[k]);
			}
			return val;
		}
		return val;
	};
	normalizeRaggieSoftUrls(catalog);

	// Enforce & synchronize Story Cinema slideshows across every album sharing an ISRC
	enforceIsrcSlideshowLockstep(catalog);

	// Write initial catalog so `generate-song-og-cards.py` can read compiled `stageMedia` & titles
	fs.mkdirSync(path.dirname(outputPath), { recursive: true });
	fs.writeFileSync(outputPath, JSON.stringify(catalog, null, 2), 'utf-8');

	// Render / incrementally verify deterministic 1200x630 Style A/B Song OpenGraph cards
	// (`artists/<artist>/<album>/og/<trackSlug>-og.jpg`) using zero AI tokens!
	runSongOgCardGenerator();

	// Stamp deterministic 8-char SHA-256 content-hash `?v=<hash>` cache-busters onto
	// every physical `socialPreview` file (`og/<trackSlug>-og.jpg` & album `social-preview.*`)
	// so browsers, PWA caches, Cloudflare edge nodes, and social link unfurlers
	// immediately fetch updated Album-Sleeve / Story Cinema cards instead of stale cached URLs!
	stampSocialPreviewContentHashes(catalog, assetsDir);

	// Write final hash-versioned catalog to `src/lib/data/musicCatalog.json`
	fs.writeFileSync(outputPath, JSON.stringify(catalog, null, 2), 'utf-8');
	console.log(`✅ Saved ${catalog.length} albums (${totalTracks} tracks) to: ${outputPath}`);

	// Also write to raggiesoft-assets if available so CDN can host it directly
	const assetsCatalogPath = path.resolve(assetsDir, '../catalog.json');
	try {
		fs.writeFileSync(assetsCatalogPath, JSON.stringify(catalog, null, 2), 'utf-8');
		console.log(`✅ Emitted CDN manifest to: ${assetsCatalogPath}`);
	} catch (err) {
		console.warn('⚠️  Could not write to assets catalog.json:', err);
	}

	// Generate XML sitemap index + category sitemaps with truthful <lastmod> dates
	writeXmlSitemaps(catalog);

	// Persist discovered per-track Phase-2 translations and compile `static/i18n/<locale>.json` packs
	const discoveredOutPath = path.resolve(__dirname, '../src/lib/data/i18n/discovered-tracks.json');
	fs.mkdirSync(path.dirname(discoveredOutPath), { recursive: true });
	fs.writeFileSync(discoveredOutPath, JSON.stringify(discoveredTrackI18n, null, 2), 'utf-8');
	compileLocalePacks(catalog, discoveredTrackI18n);
}

/**
 * Extracts ordered cue text strings from a localized `.vtt` file at build time so
 * `static/i18n/<locale>.json` can overlay translated karaoke lines onto the
 * `HUMAN_VERIFIED` `en-US` vocal timestamps with zero extra network round-trips!
 *
 * @param {string} vttText
 * @returns {string[]}
 */
function parseVttCueLinesOnly(vttText) {
	const lines = String(vttText || '').split(/\r?\n/);
	/** @type {string[]} */
	const cueTexts = [];
	const timeRegex =
		/(?:(\d+):)?(\d{2}):(\d{2})\.(\d{3})\s*-->\s*(?:(\d+):)?(\d{2}):(\d{2})\.(\d{3})/;
	for (let i = 0; i < lines.length; i++) {
		if (timeRegex.test(lines[i])) {
			let text = '';
			i++;
			while (i < lines.length && lines[i].trim() !== '') {
				text += (text ? '\n' : '') + lines[i].trim();
				i++;
			}
			cueTexts.push(text);
		}
	}
	return cueTexts;
}

/**
 * Computes an 8-character SHA-256 content digest for any `https://assets.raggiesoft.com/...`
 * image URL backed by a physical file on disk inside `raggiesoft-assets/`, appending
 * `?v=<8-hex>` so updated OpenGraph cards bust browser, CDN, and social scraper caches!
 *
 * @param {string} rawUrl
 * @param {string} assetsRootDir
 * @param {Map<string, string>} digestMemo
 * @returns {string}
 */
function withAssetContentHash(rawUrl, assetsRootDir, digestMemo) {
	const clean = String(rawUrl || '').trim();
	if (!clean) return clean;
	const baseUrl = clean.split('?')[0];
	const cdnOrigin = 'https://assets.raggiesoft.com/';
	if (!baseUrl.startsWith(cdnOrigin)) return clean;

	const relAssetPath = baseUrl.slice(cdnOrigin.length);
	const localAssetPath = path.join(assetsRootDir, relAssetPath);
	if (!fs.existsSync(localAssetPath)) return baseUrl;

	let hash8 = digestMemo.get(localAssetPath);
	if (!hash8) {
		hash8 = crypto
			.createHash('sha256')
			.update(fs.readFileSync(localAssetPath))
			.digest('hex')
			.slice(0, 8);
		digestMemo.set(localAssetPath, hash8);
	}
	return `${baseUrl}?v=${hash8}`;
}

/**
 * Walks all albums and tracks in `catalog` after `generate-song-og-cards.py` runs
 * and stamps `?v=<sha256_8>` onto every `album.socialPreview` and `track.socialPreview`.
 *
 * @param {Array<Record<string, any>>} catalog
 * @param {string} assetsArtistsDir
 */
function stampSocialPreviewContentHashes(catalog, assetsArtistsDir) {
	const assetsRootDir = path.resolve(assetsArtistsDir, '../..');
	/** @type {Map<string, string>} */
	const digestMemo = new Map();
	let versionedTracks = 0;

	for (const album of catalog) {
		if (album.socialPreview) {
			album.socialPreview = withAssetContentHash(album.socialPreview, assetsRootDir, digestMemo);
		}
		for (const track of album.tracks || []) {
			if (track.socialPreview) {
				track.socialPreview = withAssetContentHash(track.socialPreview, assetsRootDir, digestMemo);
				if (track.socialPreview.includes('?v=')) {
					versionedTracks += 1;
				}
			}
		}
	}
	console.log(
		`🔖 Stamped SHA-256 ?v= cache-busters onto ${versionedTracks} song OpenGraph card URLs.`
	);
}

/**
 * Invokes `scripts/generate-song-og-cards.py` using the active platform's Python 3
 * runtime (with Pillow installed) so every song's `1200x630` OpenGraph social card
 * stays automatically synchronized with `tracks.json`, Story Cinema scenes, and
 * artist emblems using zero AI credits and `< 0.15s` incremental SHA-256 caching.
 */
function runSongOgCardGenerator() {
	const ogScriptPath = path.join(__dirname, 'generate-song-og-cards.py');
	if (!fs.existsSync(ogScriptPath)) return;

	const workspaceRoot = path.resolve(__dirname, '../../../../..');
	const pythonCandidates = [
		path.join(workspaceRoot, '.venv', 'bin', 'python3'),
		path.join(workspaceRoot, 'raggiesoft-servers', '.venv', 'bin', 'python3'),
		path.join(workspaceRoot, 'raggiesoft-deployment-tools', '.venv', 'bin', 'python3'),
		'/opt/homebrew/bin/python3',
		'python3',
		'python'
	];

	for (const pyBin of pythonCandidates) {
		if (pyBin.includes(path.sep) && !fs.existsSync(pyBin)) continue;
		const probe = spawnSync(pyBin, ['-c', 'import PIL'], { stdio: 'ignore' });
		if (probe.status !== 0) continue;

		const res = spawnSync(pyBin, [ogScriptPath], { stdio: 'inherit' });
		if (res.status !== 0) {
			throw new Error(`generate-song-og-cards.py exited with status ${res.status}`);
		}
		return;
	}

	console.warn(
		'⚠️  Skipping generate-song-og-cards.py: No Python 3 runtime with Pillow (`PIL`) found.'
	);
}

// Execute compilation
buildCatalog();
