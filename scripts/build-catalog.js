/**
 * @license MIT
 * ============================================================================
 * scripts/build-catalog.js — Automated Catalog Compiler & XML Sitemap Generator
 * ============================================================================
 * Plain-English Overview (100-Level JavaScript & Node.js Guide):
 *   What does this script do, and when does it run?
 *     In a traditional website, adding a new album or fixing a song lyric means
 *     logging into a database admin panel or hand-editing dozens of pages.
 *     Instead, RaggieSoft Engine Room (`music.raggiesoft.com`) uses a "Zero-Database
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
	// Includes both hand-curated narrative story suites in `src/lib/playlists.svelte.js`
	// AND dynamically derived per-artist Studio Albums marathons (`studio-albums-<artistSlug>`)
	// so `/sitemaps/playlists.xml` and `/sitemap.xml` maintain 100% 1-to-1 parity with
	// SvelteKit's prerendered `build/playlists/*.html` pages whenever albums are added!
	const playlistsSourceFile = path.join(projectRoot, 'src/lib/playlists.svelte.js');
	const playlistRouteFile = path.join(projectRoot, 'src/routes/playlists/[slug]/+page.svelte');
	const playlistLastmod = getLatestMtimeDate(
		[playlistsSourceFile, playlistRouteFile],
		'2026-04-01'
	);
	/** @type {Map<string, string>} slug -> lastmod */
	const playlistLastmodMap = new Map();
	if (fs.existsSync(playlistsSourceFile)) {
		const rawPlaylists = fs.readFileSync(playlistsSourceFile, 'utf-8');
		const slugRegex = /^\s*slug:\s*['"]([^'"]+)['"]/gm;
		let m;
		while ((m = slugRegex.exec(rawPlaylists)) !== null) {
			if (m[1] && !playlistLastmodMap.has(m[1])) {
				playlistLastmodMap.set(m[1], playlistLastmod);
			}
		}
	}

	// Derive dynamic `studio-albums-<artistSlug>` entries directly from `catalog`
	// using the exact same canonical studio filter as `getArtistStudioPlaylists()`.
	const normalizeBaseStudioTitle = (/** @type {string} */ rawTitle) =>
		String(rawTitle || '')
			.replace(/\s*[\(\[](?:deluxe|anniversary|expanded|remastered|special)[^)\]]*[\)\]]\s*$/i, '')
			.trim()
			.toLowerCase();

	/** @type {Map<string, Array<any>>} */
	const albumsByArtistSlug = new Map();
	for (const album of catalog) {
		if (!album?.artistSlug) continue;
		if (!albumsByArtistSlug.has(album.artistSlug)) {
			albumsByArtistSlug.set(album.artistSlug, []);
		}
		albumsByArtistSlug.get(album.artistSlug)?.push(album);
	}

	for (const [artistSlug, artistAlbums] of albumsByArtistSlug.entries()) {
		let hasPlayableStudioAlbum = false;
		let maxStudioMod = playlistLastmod;

		for (const album of artistAlbums) {
			if ((album.albumType || 'studio') !== 'studio') continue;
			const isExpandedReissue =
				/\b(?:deluxe|anniversary)\s+edition\b/i.test(String(album.title || '')) ||
				/-(?:deluxe|anniversary)-edition$/i.test(String(album.slug || ''));
			if (isExpandedReissue) {
				const baseTitle = normalizeBaseStudioTitle(album.title);
				const thisSortDate = String(album.temporalCoverage || album.year || '9999').trim();
				const hasEarlierOriginal = artistAlbums.some((other) => {
					if (!other || other.slug === album.slug) return false;
					if ((other.albumType || 'studio') !== 'studio') return false;
					const otherExpanded =
						/\b(?:deluxe|anniversary)\s+edition\b/i.test(String(other.title || '')) ||
						/-(?:deluxe|anniversary)-edition$/i.test(String(other.slug || ''));
					if (otherExpanded) return false;
					if (normalizeBaseStudioTitle(other.title) !== baseTitle) return false;
					const otherSortDate = String(other.temporalCoverage || other.year || '9999').trim();
					return otherSortDate <= thisSortDate;
				});
				if (hasEarlierOriginal) continue;
			}

			if ((album.playableTrackCount || 0) > 0) {
				hasPlayableStudioAlbum = true;
				const candidateMod = album.lastmod || album.datePublished || '2026-04-01';
				if (candidateMod > maxStudioMod) {
					maxStudioMod = candidateMod;
				}
			}
		}

		if (hasPlayableStudioAlbum) {
			playlistLastmodMap.set(`studio-albums-${artistSlug}`, maxStudioMod);
		}
	}

	const playlistEntries = Array.from(playlistLastmodMap.entries())
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([slug, lastmod]) => ({
			loc: `${SITE_ORIGIN}/playlists/${slug}`,
			lastmod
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
			loc: `${SITE_ORIGIN}/artists`,
			files: [path.join(projectRoot, 'src/routes/artists/+page.svelte')],
			includeCatalogMod: true
		},
		{
			loc: `${SITE_ORIGIN}/discography`,
			files: [path.join(projectRoot, 'src/routes/discography/+page.svelte')],
			includeCatalogMod: true
		},
		{
			loc: `${SITE_ORIGIN}/story-cinema`,
			files: [path.join(projectRoot, 'src/routes/story-cinema/+page.svelte')],
			includeCatalogMod: true
		},
		{
			loc: `${SITE_ORIGIN}/playlists`,
			files: [path.join(projectRoot, 'src/routes/playlists/+page.svelte'), playlistsSourceFile],
			includeCatalogMod: true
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
 * Normalizes a `stageMedia` array (either hand-authored in `tracks.json` or auto-harvested
 * from connected Ocean View Archives novel chapters) into a sorted timeline of image/video cues.
 *
 * @param {Array<any> | undefined} rawList
 * @param {string} durationStr
 * @returns {Array<{ start: number, end?: number, kind: 'image' | 'video', src: string, poster?: string, alt: string, kicker: string, caption: string, bookUrl?: string, bookSlug?: string }>}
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
			return {
				start: Math.round(start * 100) / 100,
				...(end !== undefined && end > start ? { end: Math.round(end * 100) / 100 } : {}),
				kind,
				src,
				...(poster ? { poster } : {}),
				alt: String(item.alt || item.caption || 'Story scene illustration').trim(),
				kicker: String(item.kicker || '').trim(),
				caption: String(item.caption || '').trim(),
				...(item.motion ? { motion: String(item.motion).trim() } : {}),
				...(item.phaseGroup ? { phaseGroup: String(item.phaseGroup).trim() } : {}),
				...(item.aspect ? { aspect: String(item.aspect).trim() } : {}),
				...(item.sourceAspect ? { sourceAspect: String(item.sourceAspect).trim() } : {}),
				...(bookUrl ? { bookUrl } : {}),
				...(item.bookSlug ? { bookSlug: String(item.bookSlug).trim() } : {})
			};
		})
		.filter((x) => x !== null);

	cleaned.sort((a, b) => a.start - b.start);
	return cleaned;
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
	let totalTracks = 0;

	/**
	 * Resolves the canonical human-readable display name for an artist folder slug.
	 * @param {string} slug
	 * @returns {string}
	 */
	function resolveArtistDisplayName(slug) {
		if (slug === 'the-stardust-engine') return 'The Stardust Engine';
		if (slug === 'the-paper-wall') return 'The Paper Wall';
		if (slug === 'fractured-prisms') return 'Fractured Prisms';
		if (slug === 'mana-canvas') return 'Mana Canvas';
		if (slug === 'crimson-node') return 'Crimson Node';
		if (slug === 'the-winter-palace') return 'The Winter Palace';
		if (slug === 'the-arctic-symphony-project') return 'The Arctic Symphony Project';
		if (slug === 'firelight') return 'Firelight';
		if (slug === 'steel-horizon') return 'Steel Horizon';
		if (slug === 'the-hoshizora-ensemble') return 'The Hoshizora Ensemble';
		return slug
			.split('-')
			.map((w) => w.charAt(0).toUpperCase() + w.slice(1))
			.join(' ');
	}

	// Build a case-insensitive lookup table mapping artist display names (with and without
	// leading "The ") and slugs to canonical `artistSlug` so any `(feat. <Artist Name>)`
	// credit on any song automatically links to that artist's page when on the roster!
	/** @type {Map<string, string>} */
	const artistSlugByLowerName = new Map();
	for (const s of artistSlugs) {
		const disp = resolveArtistDisplayName(s);
		artistSlugByLowerName.set(s.toLowerCase(), s);
		artistSlugByLowerName.set(disp.toLowerCase(), s);
		if (/^the\s+/i.test(disp)) {
			artistSlugByLowerName.set(disp.replace(/^the\s+/i, '').toLowerCase(), s);
		}
	}

	/**
	 * Extracts `(feat. <Artist Name>)` / `[feat. <Artist Name>]` (also `ft.` / `featuring`)
	 * out of a raw `tracks.json` title while keeping `tracks.json` intact on disk so
	 * `harper.sh` continues embedding `(feat. <Artist Name>)` into generated audio files
	 * and DistroKid upload sheets. Returns the stripped clean `title` for RaggieSoft Engine Room
	 * alongside `featuredArtist` and `featuredArtistSlug` for the Visiting Artist pill!
	 *
	 * @param {string} rawTitleInput
	 * @param {string} [explicitFeatured]
	 * @returns {{ cleanTitle: string, rawTitle: string, featuredArtist: string, featuredArtistSlug: string }}
	 */
	function extractFeaturedArtistFromTitle(rawTitleInput, explicitFeatured = '') {
		const rawTitle = String(rawTitleInput || '').trim();
		/** @type {string[]} */
		const extractedGuests = [];
		const featRegex =
			/\s*(?:\(\s*(?:feat\.?|ft\.?|featuring)\s+([^)]+?)\s*\)|\[\s*(?:feat\.?|ft\.?|featuring)\s+([^\]]+?)\s*\])/gi;

		const stripped = rawTitle
			.replace(featRegex, (_full, parenGuest, bracketGuest) => {
				const guest = String(parenGuest || bracketGuest || '').trim();
				if (guest) extractedGuests.push(guest);
				return '';
			})
			.replace(/\s{2,}/g, ' ')
			.trim();

		const cleanTitle = stripped || rawTitle;
		const featuredArtist =
			String(explicitFeatured || '').trim() || extractedGuests.join(', ').trim();

		let featuredArtistSlug = '';
		if (featuredArtist) {
			const direct = artistSlugByLowerName.get(featuredArtist.toLowerCase());
			if (direct) {
				featuredArtistSlug = direct;
			} else {
				const primaryGuest = featuredArtist
					.split(/\s*(?:,|&|\band\b)\s*/i)
					.map((p) => p.trim())
					.find(Boolean);
				if (primaryGuest) {
					featuredArtistSlug = artistSlugByLowerName.get(primaryGuest.toLowerCase()) || '';
				}
			}
		}

		return { cleanTitle, rawTitle, featuredArtist, featuredArtistSlug };
	}

	for (const artistSlug of artistSlugs) {
		const artistDir = path.join(assetsDir, artistSlug);

		// Determine human-readable artist display name
		const artistName = resolveArtistDisplayName(artistSlug);

		// Resolve artist logo if band-logo.png or band-logo.jpg exists, and check PNG IHDR
		// colorType (byte 25: 6 = RGBA, 4 = Gray+Alpha) so transparent cutouts like
		// `the-stardust-engine/band-logo.png` render as a clean YouTube-style sliding Story
		// Cinema corner bug without placing opaque RGB squares over other artists' slideshows!
		const pngLogoPath = path.join(artistDir, 'band-logo.png');
		const hasPngLogo = fs.existsSync(pngLogoPath);
		const artistLogo = hasPngLogo
			? `${CDN_BASE}/${artistSlug}/band-logo.png`
			: fs.existsSync(path.join(artistDir, 'band-logo.jpg'))
				? `${CDN_BASE}/${artistSlug}/band-logo.jpg`
				: null;
		let artistWatermarkLogo = null;
		if (hasPngLogo) {
			try {
				const hdr = Buffer.alloc(26);
				const fd = fs.openSync(pngLogoPath, 'r');
				const bytesRead = fs.readSync(fd, hdr, 0, 26, 0);
				fs.closeSync(fd);
				if (bytesRead === 26 && (hdr[25] === 6 || hdr[25] === 4)) {
					artistWatermarkLogo = `${CDN_BASE}/${artistSlug}/band-logo.png`;
				}
			} catch {
				// Leave artistWatermarkLogo null if unreadable
			}
		}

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

			// Resolve album production type (StudioAlbum, LiveAlbum, CompilationAlbum, BoxSetAlbum, SoundtrackAlbum).
			// Any artist across the catalog can mark a multi-disc retrospective as a Box Set via
			// `"albumProductionType": "BoxSetAlbum"`, `"albumCategory": "box-set"`, or `"Box Set"` in genre/title.
			const rawProdType = albumData.albumProductionType || 'StudioAlbum';
			const explicitCategory = String(
				albumData.albumCategory || albumData.albumType || matchedManifestAlbum.albumCategory || ''
			)
				.trim()
				.toLowerCase();
			const maxDiscInRawTracks = rawTracks.reduce(
				(maxD, tr) => Math.max(maxD, Number(tr?.disc || 1)),
				1
			);
			const mentionsBoxSet = /\bbox\s*set\b/i.test(
				`${genre} ${albumTitle} ${albumData.subtitle || ''} ${albumData.dspNotice || ''}`
			);

			let albumType = 'studio';
			let albumTypeLabel = 'Studio Album';

			// Explicit `albumCategory` ('live', 'box-set', 'compilation', 'soundtrack', 'studio')
			// or explicit `LiveAlbum` production type always wins so multi-disc live concert albums
			// (such as the 5-disc Live at the Crucible) remain in Live Concert Recordings rather than
			// being hijacked into Box Sets by multi-disc / subtitle heuristics.
			if (
				rawProdType === 'BoxSetAlbum' ||
				explicitCategory === 'box-set' ||
				(!explicitCategory &&
					rawProdType !== 'LiveAlbum' &&
					mentionsBoxSet &&
					maxDiscInRawTracks >= 3)
			) {
				albumType = 'box-set';
				albumTypeLabel = 'Box Set';
			} else if (
				explicitCategory === 'live' ||
				rawProdType === 'LiveAlbum' ||
				albumSlug.includes('live-in-chicago')
			) {
				albumType = 'live';
				albumTypeLabel = 'Live Album';
			} else if (
				explicitCategory === 'compilation' ||
				rawProdType === 'CompilationAlbum' ||
				albumSlug.includes('war-chest')
			) {
				albumType = 'compilation';
				albumTypeLabel = 'Compilation';
			} else if (explicitCategory === 'soundtrack' || rawProdType === 'SoundtrackAlbum') {
				albumType = 'soundtrack';
				albumTypeLabel = 'Soundtrack';
			}

			// Optional explicit album-edition family overrides (`albumFamilyId` & `editionLabel`)
			// for Apple Music-style "Other Versions" grouping across any artist's catalog.
			const albumFamilyId = String(
				albumData.albumFamilyId || matchedManifestAlbum.albumFamilyId || ''
			).trim();
			const editionLabel = String(
				albumData.editionLabel || matchedManifestAlbum.editionLabel || ''
			).trim();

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

			// Web MP3 (128 kbps Data Saver), High-Quality MP3 (320 kbps CBR), & Apple Lossless (`alac-m4a/*.m4a`) paths
			const webMp3Dir = path.join(albumDir, 'web-mp3');
			const hqMp3Dir = path.join(albumDir, 'hq-mp3');
			const alacM4aDir = path.join(albumDir, 'alac-m4a');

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
				const rawInputTitle = t.title || `Track ${trackNum}`;
				const {
					cleanTitle: trackTitle,
					rawTitle,
					featuredArtist,
					featuredArtistSlug
				} = extractFeaturedArtistFromTitle(rawInputTitle, t.featuredArtist || '');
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

				// Optional Zero-Duplicate Cross-Album Source Pointer (`sourceAlbum` & `sourceFileName`):
				// Multi-disc archival box sets (such as `2012-from-plastic-sky-to-emancipation`)
				// re-present canonical recordings from earlier studio, live, or vault releases
				// alongside brand-new bonus discs. Instead of duplicating `.mp3`, `.md`, and `.vtt`
				// files across multiple folders on disk and DigitalOcean Spaces CDN, a track in
				// `tracks.json` can point back to its canonical home folder:
				//   "sourceAlbum": "1987-electric-color",
				//   "sourceFileName": "1-01-electric-color"
				// Plain-English Fallback Order:
				//   1. Always check the current album's own folder (`albumDir`) first so local
				//      overrides or newly mastered box-set tracks win automatically.
				//   2. If no local file exists and `sourceAlbum` is declared, fall back cleanly
				//      to `sourceAlbumDir` and emit its canonical `https://assets.raggiesoft.com/...`
				//      audio and WebVTT URLs with zero duplicate CDN storage!
				const sourceAlbumSlug = t.sourceAlbum ? String(t.sourceAlbum).trim() : '';
				const sourceAlbumDir = sourceAlbumSlug ? path.join(artistDir, sourceAlbumSlug) : null;
				const sourceFileName = sourceAlbumSlug
					? String(t.sourceFileName || fileName).trim()
					: fileName;

				// Extract lore note and lyrics from direct track definitions, per-album lyrics/*.md
				// (or `sourceAlbum` lyrics/*.md when shared), or metadata.json
				let loreNote = t.loreNote || '';
				let lyrics = t.lyrics || '';
				const localTrackMdPath = fileName ? path.join(albumDir, 'lyrics', `${fileName}.md`) : null;
				const sourceTrackMdPath =
					sourceAlbumDir && sourceFileName
						? path.join(sourceAlbumDir, 'lyrics', `${sourceFileName}.md`)
						: null;
				const trackMdPath =
					localTrackMdPath && fs.existsSync(localTrackMdPath)
						? localTrackMdPath
						: sourceTrackMdPath && fs.existsSync(sourceTrackMdPath)
							? sourceTrackMdPath
							: localTrackMdPath;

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

				const localMp3Path = fileName ? path.join(webMp3Dir, `${fileName}.mp3`) : null;
				const localHqMp3Path = fileName ? path.join(hqMp3Dir, `${fileName}.mp3`) : null;
				const localAlacM4aPath = fileName ? path.join(alacM4aDir, `${fileName}.m4a`) : null;
				const hasLocalMp3 = Boolean(localMp3Path && fs.existsSync(localMp3Path));
				const hasLocalHqMp3 = Boolean(localHqMp3Path && fs.existsSync(localHqMp3Path));
				const hasLocalAlacM4a = Boolean(localAlacM4aPath && fs.existsSync(localAlacM4aPath));

				const sourceMp3Path =
					!hasLocalMp3 && !hasLocalHqMp3 && sourceAlbumDir && sourceFileName
						? path.join(sourceAlbumDir, 'web-mp3', `${sourceFileName}.mp3`)
						: null;
				const sourceHqMp3Path =
					!hasLocalMp3 && !hasLocalHqMp3 && sourceAlbumDir && sourceFileName
						? path.join(sourceAlbumDir, 'hq-mp3', `${sourceFileName}.mp3`)
						: null;
				const sourceAlacM4aPath =
					!hasLocalAlacM4a && sourceAlbumDir && sourceFileName
						? path.join(sourceAlbumDir, 'alac-m4a', `${sourceFileName}.m4a`)
						: null;
				const hasSourceMp3 = Boolean(sourceMp3Path && fs.existsSync(sourceMp3Path));
				const hasSourceHqMp3 = Boolean(sourceHqMp3Path && fs.existsSync(sourceHqMp3Path));
				const hasSourceAlacM4a = Boolean(sourceAlacM4aPath && fs.existsSync(sourceAlacM4aPath));

				const useSourceAudio = !hasLocalMp3 && !hasLocalHqMp3 && (hasSourceMp3 || hasSourceHqMp3);
				const audioOwnerAlbumSlug = useSourceAudio ? sourceAlbumSlug : albumSlug;
				const audioOwnerFileName = useSourceAudio ? sourceFileName : fileName;
				const alacOwnerAlbumSlug = hasLocalAlacM4a
					? albumSlug
					: hasSourceAlacM4a
						? sourceAlbumSlug
						: '';
				const alacOwnerFileName = hasLocalAlacM4a
					? fileName
					: hasSourceAlacM4a
						? sourceFileName
						: '';
				const mp3Path = useSourceAudio ? sourceMp3Path : localMp3Path;
				const hasPhysicalMp3 = useSourceAudio ? hasSourceMp3 : hasLocalMp3;
				const hasPhysicalHqMp3 = useSourceAudio ? hasSourceHqMp3 : hasLocalHqMp3;
				const hasPhysicalAlacM4a = Boolean(hasLocalAlacM4a || hasSourceAlacM4a);
				const hasRecordingOrIsrc = Boolean(hasPhysicalMp3 || hasPhysicalHqMp3 || isrc);

				if (!loreNote || (!lyrics && hasRecordingOrIsrc)) {
					const lookupKeyClean = `${artistName.toLowerCase()}:::${trackTitle.toLowerCase()}`;
					const lookupKeyRaw = `${artistName.toLowerCase()}:::${rawTitle.toLowerCase()}`;
					const narrative =
						metadataMap.get(lookupKeyClean) || metadataMap.get(lookupKeyRaw) || '';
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
					? `${CDN_BASE}/${artistSlug}/${audioOwnerAlbumSlug}/web-mp3/${audioOwnerFileName}.mp3`
					: hasPhysicalHqMp3
						? `${CDN_BASE}/${artistSlug}/${audioOwnerAlbumSlug}/hq-mp3/${audioOwnerFileName}.mp3`
						: '';
				const hqAudioUrl = hasPhysicalHqMp3
					? `${CDN_BASE}/${artistSlug}/${audioOwnerAlbumSlug}/hq-mp3/${audioOwnerFileName}.mp3`
					: '';
				const alacAudioUrl = hasPhysicalAlacM4a
					? `${CDN_BASE}/${artistSlug}/${alacOwnerAlbumSlug}/alac-m4a/${alacOwnerFileName}.m4a`
					: '';

				// Detect WebVTT synchronized lyrics if available on disk & check HUMAN_VERIFIED status
				// (checking local `albumDir` first, then falling back to `sourceAlbumDir` when shared).
				// We append a deterministic 8-character content fingerprint (`?v=<sha256_8>`) to `vttUrl`
				// so browser HTTP disk caches, PWA sessions, and CDN edge caches immediately fetch fresh
				// synchronized lyrics whenever any `.vtt` timing cue is updated, while `static/sw.js`
				// continues matching offline cached tracks cleanly via `{ ignoreSearch: true }`.
				let vttUrl = '';
				let vttVerified = false;
				const localVttPath1 = fileName ? path.join(albumDir, 'lyrics', `${fileName}.vtt`) : null;
				const localVttPath2 = fileName
					? path.join(albumDir, 'streaming-services', 'lyrics', `${fileName}.vtt`)
					: null;
				const sourceVttPath1 =
					sourceAlbumDir && sourceFileName
						? path.join(sourceAlbumDir, 'lyrics', `${sourceFileName}.vtt`)
						: null;
				const sourceVttPath2 =
					sourceAlbumDir && sourceFileName
						? path.join(sourceAlbumDir, 'streaming-services', 'lyrics', `${sourceFileName}.vtt`)
						: null;

				const hasLocalVtt = Boolean(
					(localVttPath1 && fs.existsSync(localVttPath1)) ||
					(localVttPath2 && fs.existsSync(localVttPath2))
				);
				const vttOwnerAlbumSlug = hasLocalVtt || !sourceAlbumSlug ? albumSlug : sourceAlbumSlug;
				const vttOwnerFileName = hasLocalVtt || !sourceAlbumSlug ? fileName : sourceFileName;
				const vttPath1 = hasLocalVtt || !sourceAlbumSlug ? localVttPath1 : sourceVttPath1;
				const vttPath2 = hasLocalVtt || !sourceAlbumSlug ? localVttPath2 : sourceVttPath2;

				if (vttPath1 && fs.existsSync(vttPath1)) {
					try {
						const vttRaw = fs.readFileSync(vttPath1, 'utf-8');
						vttVerified = vttRaw.includes('SYNC_TYPE: HUMAN_VERIFIED');
						const vttHash = crypto.createHash('sha256').update(vttRaw).digest('hex').slice(0, 8);
						vttUrl = `${CDN_BASE}/${artistSlug}/${vttOwnerAlbumSlug}/lyrics/${vttOwnerFileName}.vtt?v=${vttHash}`;
					} catch {
						vttUrl = `${CDN_BASE}/${artistSlug}/${vttOwnerAlbumSlug}/lyrics/${vttOwnerFileName}.vtt`;
					}
				} else if (vttPath2 && fs.existsSync(vttPath2)) {
					try {
						const vttRaw = fs.readFileSync(vttPath2, 'utf-8');
						vttVerified = vttRaw.includes('SYNC_TYPE: HUMAN_VERIFIED');
						const vttHash = crypto.createHash('sha256').update(vttRaw).digest('hex').slice(0, 8);
						vttUrl = `${CDN_BASE}/${artistSlug}/${vttOwnerAlbumSlug}/streaming-services/lyrics/${vttOwnerFileName}.vtt?v=${vttHash}`;
					} catch {
						vttUrl = `${CDN_BASE}/${artistSlug}/${vttOwnerAlbumSlug}/streaming-services/lyrics/${vttOwnerFileName}.vtt`;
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
				const stageShows =
					isApprovedSlideshow && Array.isArray(t.stageShows) && t.stageShows.length > 0
						? t.stageShows
								.map((s) => {
									if (!s || typeof s !== 'object' || !Array.isArray(s.media)) return null;
									const normalizedShowMedia = normalizeStageMediaCues(s.media, duration);
									if (normalizedShowMedia.length === 0) return null;
									const showId = String(s.id || '').trim();
									if (!showId) return null;
									return {
										id: showId,
										label: String(s.label || 'Story Cinema').trim(),
										shortLabel: String(s.shortLabel || s.label || 'Story Cinema').trim(),
										description: String(s.description || '').trim(),
										...(s.aspect ? { aspect: String(s.aspect).trim() } : {}),
										...(s.sourceAspect ? { sourceAspect: String(s.sourceAspect).trim() } : {}),
										socialPreview: String(
											s.socialPreview ||
												`${CDN_BASE}/${artistSlug}/${albumSlug}/og/${trackSlug}--${showId}-og.jpg`
										).trim(),
										media: normalizedShowMedia
									};
								})
								.filter((s) => s !== null && s.id.length > 0)
						: [];

				// Track-specific 16:9 OpenGraph social card (`socialPreview`):
				// Every song in RaggieSoft Engine Room resolves to its own deterministic 1200x630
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

				return {
					id: trackId,
					slug: trackSlug,
					fileName,
					disc: discNum,
					discName: t.discName || '',
					track: trackNum,
					title: trackTitle,
					...(rawTitle && rawTitle !== trackTitle ? { rawTitle } : {}),
					...(featuredArtist ? { featuredArtist } : {}),
					...(featuredArtistSlug ? { featuredArtistSlug } : {}),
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
					...(alacAudioUrl ? { alacAudioUrl } : {}),
					vttUrl,
					vttVerified,
					...(trackSocialPreview ? { socialPreview: trackSocialPreview } : {}),
					...(hasExplicitStageMedia ? { hasCustomStageProduction: true } : {}),
					...(t.storyCinemaWip === true ? { storyCinemaWip: true } : {}),
					...(t.storyCinemaFormat ? { storyCinemaFormat: String(t.storyCinemaFormat).trim() } : {}),
					...(t.storyCinemaSubtitle
						? { storyCinemaSubtitle: String(t.storyCinemaSubtitle).trim() }
						: {}),
					...(t.storyCinemaDescription || (stageShows.length === 1 && stageShows[0].description)
						? {
								storyCinemaDescription: String(
									t.storyCinemaDescription || stageShows[0].description
								).trim()
							}
						: {}),
					...(t.ogBadge ? { ogBadge: String(t.ogBadge).trim() } : {}),
					...(t.domeProjectionScene
						? { domeProjectionScene: String(t.domeProjectionScene).trim() }
						: {}),
					...(t.domeProjectionCaption
						? { domeProjectionCaption: String(t.domeProjectionCaption).trim() }
						: {}),
					...(t.stageAspect ? { stageAspect: String(t.stageAspect).trim() } : {}),
					...(stageMedia.length > 0 ? { stageMedia } : {}),
					...(stageShows.length > 1 ? { stageShows } : {}),
					isPlayable: Boolean(hasPhysicalMp3 || hasPhysicalHqMp3),
					lastmod: trackLastmod
				};
			});

			totalTracks += formattedTracks.length;

			// Automated + Explicit Album Completeness Determination:
			//   - `album.json` may declare `"isComplete": false`, `"status": "in-progress" | "coming-soon"`,
			//     `"creativeWorkStatus": "In Production"`, or `"plannedTrackCount": <N>` for partially built
			//     albums whose unwritten future tracks are not yet listed in `tracks.json` (such as *1883*,
			//     *Live at Independence Stadium*, *Runebreaker Live*, *A Symphony of Snow*, and *Voyages on
			//     the Seto Inland Sea*).
			//   - Incomplete albums stream their finished songs free at 128 kbps with a truthful partial-release
			//     banner, and are strictly excluded from standalone album sales on StoreKit 2 & Fourthwall.
			const playableTracks = formattedTracks.filter((t) => t.isPlayable);
			const playableTrackCount = playableTracks.length;
			const hqTrackCount = formattedTracks.filter((t) => Boolean(t.hqAudioUrl)).length;
			const hasHqAudio = hqTrackCount > 0;
			const alacTrackCount = formattedTracks.filter((t) => Boolean(t.alacAudioUrl)).length;
			const hasAlacAudio = alacTrackCount > 0;
			const explicitPlannedCount = Number(albumData.plannedTrackCount) || 0;
			const totalTracksCount = Math.max(formattedTracks.length, explicitPlannedCount);

			const explicitStatusLower = String(albumData.status || '').trim().toLowerCase();
			const creativeStatusLower = String(albumData.creativeWorkStatus || '').trim().toLowerCase();
			const explicitlyIncomplete =
				albumData.isComplete === false ||
				explicitStatusLower === 'in-progress' ||
				explicitStatusLower === 'coming-soon' ||
				creativeStatusLower === 'in production' ||
				(creativeStatusLower === 'upcoming release' && albumData.isComplete !== true);

			let status = 'released';
			let statusLabel = 'Released';
			if (playableTrackCount === 0 || explicitStatusLower === 'coming-soon') {
				status = 'coming-soon';
				statusLabel = 'Coming Soon';
			} else if (playableTrackCount < totalTracksCount || explicitlyIncomplete) {
				status = 'in-progress';
				statusLabel = 'In Production';
			}
			const isComplete = status === 'released';

			const spotifyId = String(matchedManifestAlbum.spotifyId || albumData.spotifyId || '').trim();
			const appleId = String(matchedManifestAlbum.appleId || albumData.appleId || '').trim();
			const amazonId = String(matchedManifestAlbum.amazonId || albumData.amazonId || '').trim();
			// Clean any accidental trailing '&' on youtubeId
			const youtubeId = String(matchedManifestAlbum.youtubeId || albumData.youtubeId || '')
				.trim()
				.replace(/&+$/, '');

			// Never expose external purchase URLs on partially completed or upcoming albums
			const storeStandardUrl = isComplete
				? String(matchedManifestAlbum.storeStandardUrl || albumData.storeStandardUrl || '').trim()
				: '';
			const storeAudiophileUrl = isComplete
				? String(
						matchedManifestAlbum.storeAudiophileUrl || albumData.storeAudiophileUrl || ''
					).trim()
				: '';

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
				...(artistWatermarkLogo ? { artistWatermarkLogo } : {}),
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
				...(albumFamilyId ? { albumFamilyId } : {}),
				...(editionLabel ? { editionLabel } : {}),
				status,
				statusLabel,
				isComplete,
				playableTrackCount,
				hqTrackCount,
				hasHqAudio,
				alacTrackCount,
				hasAlacAudio,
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
	// Permanent Single-ISRC Lockstep (`enforceIsrcSlideshowLockstep`):
	// Under Engine Room Records' Single-ISRC Rule, identical ISRCs across
	// different albums (for example, `1987-electric-color` Track 1 and Disc 1
	// Track 1 of `2012-from-plastic-sky-to-emancipation`) represent the exact
	// same sound recording!
	//   - If one appearance defines a rich Story Cinema™ `stageMedia` / `stageShows`
	//     presentation (or canonical `loreNote` / `lyrics`), every shared-ISRC
	//     sibling that omits its own local copy inherits those Story Cinema™
	//     presentations and fallback text automatically—without copying massive
	//     JSON arrays across multiple `tracks.json` files!
	// =========================================================================
	/** @type {Map<string, any>} */
	const canonicalIsrcDonorMap = new Map();
	for (const album of catalog) {
		for (const tr of album.tracks) {
			if (!tr.isrc) continue;
			const key = tr.isrc.trim().toUpperCase();
			const existing = canonicalIsrcDonorMap.get(key);
			const trStageScore =
				(Array.isArray(tr.stageShows) ? tr.stageShows.length * 100 : 0) +
				(Array.isArray(tr.stageMedia) ? tr.stageMedia.length : 0);
			const existingScore = existing
				? (Array.isArray(existing.stageShows) ? existing.stageShows.length * 100 : 0) +
					(Array.isArray(existing.stageMedia) ? existing.stageMedia.length : 0)
				: -1;
			if (!existing || trStageScore > existingScore) {
				canonicalIsrcDonorMap.set(key, tr);
			}
		}
	}
	for (const album of catalog) {
		for (const tr of album.tracks) {
			if (!tr.isrc) continue;
			const donor = canonicalIsrcDonorMap.get(tr.isrc.trim().toUpperCase());
			if (!donor || donor === tr) continue;
			if (
				(!tr.stageMedia || tr.stageMedia.length === 0) &&
				Array.isArray(donor.stageMedia) &&
				donor.stageMedia.length > 0
			) {
				tr.stageMedia = donor.stageMedia;
				tr.hasCustomStageProduction = true;
				if (!tr.stageAspect && donor.stageAspect) tr.stageAspect = donor.stageAspect;
				if (!tr.ogBadge && donor.ogBadge) tr.ogBadge = donor.ogBadge;
				if (!tr.storyCinemaFormat && donor.storyCinemaFormat)
					tr.storyCinemaFormat = donor.storyCinemaFormat;
				if (!tr.storyCinemaSubtitle && donor.storyCinemaSubtitle)
					tr.storyCinemaSubtitle = donor.storyCinemaSubtitle;
				if (!tr.storyCinemaDescription && donor.storyCinemaDescription)
					tr.storyCinemaDescription = donor.storyCinemaDescription;
			}
			if (
				(!tr.stageShows || tr.stageShows.length === 0) &&
				Array.isArray(donor.stageShows) &&
				donor.stageShows.length > 1
			) {
				tr.stageShows = donor.stageShows;
			}
			if (!tr.loreNote && donor.loreNote) {
				tr.loreNote = donor.loreNote;
			}
			if (!tr.lyrics && donor.lyrics) {
				tr.lyrics = donor.lyrics;
			}
		}
	}

	// =========================================================================
	// Batch-compile track loreNote & lyrics Markdown via StardustParsedown
	// (stardust-parsedown.php) so RaggieSoft Engine Room renders formatted HTML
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

	// Write initial catalog so `generate-song-og-cards.py` can read compiled `stageMedia` & titles
	fs.mkdirSync(path.dirname(outputPath), { recursive: true });
	fs.writeFileSync(outputPath, JSON.stringify(catalog, null, 2), 'utf-8');

	// Render / incrementally verify deterministic 1200x630 Style A/B Song OpenGraph cards
	// (`artists/<artist>/<album>/og/<trackSlug>-og.jpg`) using zero AI tokens!
	runSongOgCardGenerator();

	// Stamp deterministic 8-char SHA-256 content-hash `?v=<hash>` cache-busters onto
	// every physical album cover (`album-art.*`), band logo (`band-logo.*`), playlist
	// cover, Story Cinema scene plate (`stageMedia` / `stageShows`), `.vtt` lyric cue
	// file, and `socialPreview` card so installed PWAs, browsers, Cloudflare edge nodes,
	// and social unfurlers immediately fetch updated artwork instead of 30-day cached URLs!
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
}

/**
 * Computes an 8-character SHA-256 content digest for any `https://assets.raggiesoft.com/...`
 * visual, lyric, or `.mp3` audio URL backed by a physical file on disk inside `raggiesoft-assets/`,
 * appending `?v=<8-hex>` so updated OpenGraph cards, synchronized `.vtt` lyrics, and re-mastered
 * `.mp3` recordings immediately bust browser HTTP disk caches, DigitalOcean Spaces CDN, and
 * Cloudflare edge caches!
 *
 * Performance Note (Cross-Platform macOS NVMe & Windows 11 Pro SMB `Y:\`):
 *   - Files `<= 2 MB` (images, SVGs, `.vtt`) hash 100% of their bytes.
 *   - Large audio files (`> 2 MB`, e.g., 17 MB 320 kbps CBR `.mp3`s where re-encoded tracks of
 *     identical duration share the exact same byte length!) hash `stat.size` + three 64 KB chunks
 *     sampled at the beginning (ID3 tags + intro frames), exact midpoint, and tail of the file—
 *     producing a deterministic content fingerprint across 1,000+ MP3s in `< 0.1s`!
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
		const st = fs.statSync(localAssetPath);
		const hasher = crypto.createHash('sha256');
		if (st.size <= 2 * 1024 * 1024) {
			hasher.update(fs.readFileSync(localAssetPath));
		} else {
			const chunkLen = 65536;
			const buf = Buffer.allocUnsafe(chunkLen);
			const fd = fs.openSync(localAssetPath, 'r');
			try {
				hasher.update(`size:${st.size};`);
				for (const pos of [
					0,
					Math.max(0, Math.floor(st.size / 2) - Math.floor(chunkLen / 2)),
					Math.max(0, st.size - chunkLen)
				]) {
					const bytesRead = fs.readSync(fd, buf, 0, chunkLen, pos);
					if (bytesRead > 0) {
						hasher.update(buf.subarray(0, bytesRead));
					}
				}
			} finally {
				fs.closeSync(fd);
			}
		}
		hash8 = hasher.digest('hex').slice(0, 8);
		digestMemo.set(localAssetPath, hash8);
	}
	return `${baseUrl}?v=${hash8}`;
}

/**
 * Rewrites `https://assets.raggiesoft.com/.../*.{jpg,jpeg,png,webp,svg,vtt}` URLs
 * inside a local source or JSON manifest file in-place with deterministic `?v=<8-hex>`
 * SHA-256 content hashes (writing to disk only when at least one URL digest changed).
 *
 * @param {string} targetFilePath
 * @param {string} assetsRootDir
 * @param {Map<string, string>} digestMemo
 * @returns {boolean}
 */
function stampCdnUrlsInFile(targetFilePath, assetsRootDir, digestMemo) {
	if (!fs.existsSync(targetFilePath)) return false;
	const original = fs.readFileSync(targetFilePath, 'utf-8');
	const cdnUrlRegex =
		/https:\/\/assets\.raggiesoft\.com\/[A-Za-z0-9_./%-]+\.(?:jpg|jpeg|png|webp|svg|vtt)(?:\?v=[0-9a-fA-F]{6,16})?/g;
	const updated = original.replace(cdnUrlRegex, (matchedUrl) =>
		withAssetContentHash(matchedUrl, assetsRootDir, digestMemo)
	);
	if (updated !== original) {
		fs.writeFileSync(targetFilePath, updated, 'utf-8');
		return true;
	}
	return false;
}

/**
 * Walks all albums, tracks, Story Cinema slideshows, and playlist manifests after
 * `generate-song-og-cards.py` runs and stamps `?v=<sha256_8>` onto every physical
 * CDN visual/caption asset (`album.artwork`, `album.artistLogo`, `album.artistSocialPreview`,
 * `album.socialPreview`, `album.artistWatermarkLogo`, `track.socialPreview`, `track.vttUrl`,
 * `track.stageMedia`, `track.stageShows`, and playlist `cover.jpg` / `social-preview.jpg`).
 *
 * @param {Array<Record<string, any>>} catalog
 * @param {string} assetsArtistsDir
 */
function stampSocialPreviewContentHashes(catalog, assetsArtistsDir) {
	const assetsRootDir = path.resolve(assetsArtistsDir, '../..');
	/** @type {Map<string, string>} */
	const digestMemo = new Map();
	let versionedAlbums = 0;
	let versionedTracks = 0;
	let versionedAudio = 0;
	let versionedSlides = 0;

	/**
	 * Stamps `?v=<sha256_8>` onto every visual cue inside a `stageMedia` array.
	 * @param {Array<Record<string, any>> | undefined} mediaList
	 */
	const stampMediaCues = (mediaList) => {
		if (!Array.isArray(mediaList)) return;
		for (const cue of mediaList) {
			if (!cue || typeof cue !== 'object') continue;
			if (cue.src) {
				cue.src = withAssetContentHash(cue.src, assetsRootDir, digestMemo);
				if (String(cue.src).includes('?v=')) versionedSlides += 1;
			}
			if (cue.poster) {
				cue.poster = withAssetContentHash(cue.poster, assetsRootDir, digestMemo);
			}
		}
	};

	for (const album of catalog) {
		if (album.artwork) {
			album.artwork = withAssetContentHash(album.artwork, assetsRootDir, digestMemo);
			if (String(album.artwork).includes('?v=')) {
				versionedAlbums += 1;
			}
		}
		if (album.artistLogo) {
			album.artistLogo = withAssetContentHash(album.artistLogo, assetsRootDir, digestMemo);
		}
		if (album.artistSocialPreview) {
			album.artistSocialPreview = withAssetContentHash(
				album.artistSocialPreview,
				assetsRootDir,
				digestMemo
			);
		}
		if (album.socialPreview) {
			album.socialPreview = withAssetContentHash(album.socialPreview, assetsRootDir, digestMemo);
		}
		if (album.artistWatermarkLogo) {
			album.artistWatermarkLogo = withAssetContentHash(
				album.artistWatermarkLogo,
				assetsRootDir,
				digestMemo
			);
		}
		for (const track of album.tracks || []) {
			if (track.socialPreview) {
				track.socialPreview = withAssetContentHash(track.socialPreview, assetsRootDir, digestMemo);
				if (track.socialPreview.includes('?v=')) {
					versionedTracks += 1;
				}
			}
			if (track.audioUrl) {
				track.audioUrl = withAssetContentHash(track.audioUrl, assetsRootDir, digestMemo);
				if (track.audioUrl.includes('?v=')) {
					versionedAudio += 1;
				}
			}
			if (track.hqAudioUrl) {
				track.hqAudioUrl = withAssetContentHash(track.hqAudioUrl, assetsRootDir, digestMemo);
			}
			if (track.alacAudioUrl) {
				track.alacAudioUrl = withAssetContentHash(track.alacAudioUrl, assetsRootDir, digestMemo);
			}
			if (track.vttUrl) {
				track.vttUrl = withAssetContentHash(track.vttUrl, assetsRootDir, digestMemo);
			}
			stampMediaCues(track.stageMedia);
			// Stamp deterministic `?v=<sha256_8>` cache-busters onto per-slideshow OG cards & media cues too!
			if (Array.isArray(track.stageShows)) {
				for (const show of track.stageShows) {
					if (!show) continue;
					if (show.socialPreview) {
						show.socialPreview = withAssetContentHash(
							show.socialPreview,
							assetsRootDir,
							digestMemo
						);
					}
					stampMediaCues(show.media);
				}
			}
		}
	}

	// Keep curated playlist artwork, Home Hero Spotlight plates & Story Cinema Theater OG stamped in 1:1 SHA-256 lockstep
	const projectRoot = path.resolve(__dirname, '..');
	stampCdnUrlsInFile(
		path.join(projectRoot, 'src/lib/playlists.svelte.js'),
		assetsRootDir,
		digestMemo
	);
	stampCdnUrlsInFile(path.join(projectRoot, 'src/routes/+page.svelte'), assetsRootDir, digestMemo);
	stampCdnUrlsInFile(
		path.join(projectRoot, 'src/routes/story-cinema/+page.svelte'),
		assetsRootDir,
		digestMemo
	);
	stampCdnUrlsInFile(path.join(projectRoot, 'src/lib/share.svelte.js'), assetsRootDir, digestMemo);
	const playlistsAssetsDir = path.resolve(assetsArtistsDir, '../playlists');
	if (fs.existsSync(playlistsAssetsDir)) {
		stampCdnUrlsInFile(path.join(playlistsAssetsDir, 'playlists.json'), assetsRootDir, digestMemo);
		for (const entry of fs.readdirSync(playlistsAssetsDir, { withFileTypes: true })) {
			if (entry.isDirectory()) {
				stampCdnUrlsInFile(
					path.join(playlistsAssetsDir, entry.name, 'playlist.json'),
					assetsRootDir,
					digestMemo
				);
			}
		}
	}

	console.log(
		`🔖 Stamped SHA-256 ?v= cache-busters onto ${versionedAlbums} album covers, ${versionedTracks} song OG cards, ${versionedAudio} audio streams, and ${versionedSlides} Story Cinema frames.`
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
