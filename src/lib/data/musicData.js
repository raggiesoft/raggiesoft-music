/**
 * @license MIT
 * ============================================================================
 * src/lib/data/musicData.js — Hand-Authored Catalog Query, Radio & Song-Family Engine
 * ============================================================================
 * Plain-English Overview (100-Level JavaScript Guide):
 *   How do `musicCatalog.json` and `musicData.js` work together?
 *     1. `scripts/build-catalog.js` automatically generates `musicCatalog.json`
 *        (the raw array of every album and track on disk).
 *     2. THIS file (`musicData.js`) is hand-authored JavaScript that imports
 *        `rawCatalog` from `./musicCatalog.json` and turns it into rich,
 *        ready-to-use helper functions and derived collections for every page
 *        and component in RaggieSoft Engine Room:
 *          - `allAlbums`, `allArtists`, `getArtistBySlug()`, `catalogStats`
 *          - `formatAlbumQueue()` & `formatSingleTrackForPlayer()`: Flattens
 *            album artwork, artist name, and DSP links onto each playable track
 *            using the JavaScript object spread operator (`{ ...t, album: album.title }`).
 *          - `buildRadioBroadcast()`: Builds *Engine Room Radio* (`/radio`) using
 *            ISRC deduplication and a block-level Fisher-Yates shuffle so multi-album
 *            Rock Opera Series play in unbroken story order!
 *          - `formatReleaseDate()`: Formats `YYYY-MM-DD` dates using local calendar
 *            integers (`new Date(year, monthIndex, day)`) + `Intl.DateTimeFormat`
 *            so UTC midnight timezone shifts never subtract a day!
 *          - `getSongFamilyKey()`, `getRelatedSongs()`, & `buildSongFamilyComparisonQueue()`:
 *            Groups studio originals, early demos, live concert versions, and
 *            Cosmic Tidal Lock Mixes of the same song so listeners can compare
 *            versions side-by-side!
 *
 * Architecture & Design Decisions:
 * 1. Data-Driven Architecture: Ingests the unified `musicCatalog.json` generated
 *    directly from `raggiesoft-assets/engine-room-records/artists/` by `build-catalog.js`.
 *    Zero manual copying or hardcoded boilerplate required when adding new albums.
 * 2. Discovery Hub & DSP Routing: Propagates album-level and artist-level DSP
 *    identifiers (`spotifyId`, `appleId`, `amazonId`, `youtubeId`), Fourthwall
 *    direct-to-fan digital storefront links (`storeStandardUrl` for V0 MP3/OGG,
 *    `storeAudiophileUrl` for Studio Master WAV/FLAC), and `dspExempt` flags.
 * 3. Canonical Artist Lore & Metadata: Enriches dynamically derived artist entries
 *    with in-universe biographies, primary genres, years active, and dedicated 16:9
 *    OpenGraph social preview images (`social-preview.jpg`) for `/[artist]` routes.
 * 4. Dual-Tier Adaptive Audio Streaming (320 kbps High Quality & 128 kbps Data Saver):
 *    Web audio streams are served via CDN edge points at `https://assets.raggiesoft.com/`
 *    with both `hqAudioUrl` (`hq-mp3/*.mp3`, 320 kbps CBR) and `audioUrl` (`web-mp3/*.mp3`,
 *    128 kbps CBR) alongside synchronized WebVTT lyrics and track lore notes.
 * ============================================================================
 */

// Vite natively supports importing `.json` files directly as parsed JavaScript arrays/objects!
import rawCatalog from './musicCatalog.json';

/**
 * @typedef {Object} Track
 * @property {string} id
 * @property {string} slug
 * @property {string} [fileName]
 * @property {number} disc
 * @property {string} [discName]
 * @property {number} track
 * @property {string} title
 * @property {string} [rawTitle]
 * @property {string} [featuredArtist]
 * @property {string} [featuredArtistSlug]
 * @property {string} [version]
 * @property {string} duration
 * @property {string} [isrc]
 * @property {string} [legacyTier]
 * @property {string} [stylePrompt]
 * @property {string} [loreNote]
 * @property {string} [loreNoteHtml]
 * @property {string} [lyrics]
 * @property {string} [lyricsHtml]
 * @property {string} audioUrl
 * @property {string} [hqAudioUrl]
 * @property {string} [alacAudioUrl]
 * @property {string} [vttUrl]
 * @property {boolean} [vttVerified]
 * @property {string} [socialPreview]
 * @property {boolean} [hasCustomStageProduction]
 * @property {boolean} [isPlayable]
 * @property {string} [datePublished]
 * @property {string} [lastmod]
 * @property {Array<{ start: number, end?: number | null, kind: string, src: string, poster?: string, alt: string, kicker: string, caption: string, motion?: string, phaseGroup?: string, aspect?: string, sourceAspect?: string, bookUrl?: string, bookSlug?: string }>} [stageMedia]
 * @property {Array<{ id: string, label: string, shortLabel?: string, description?: string, aspect?: string, sourceAspect?: string, socialPreview?: string, media: Array<{ start: number, end?: number | null, kind: string, src: string, poster?: string, alt: string, kicker: string, caption: string, motion?: string, phaseGroup?: string, aspect?: string, sourceAspect?: string, bookUrl?: string, bookSlug?: string }> }>} [stageShows]
 * @property {string} [stageAspect]
 * @property {string} [activeStageShowId]
 * @property {boolean} [storyCinemaWip]
 * @property {string} [storyCinemaFormat]
 * @property {string} [storyCinemaSubtitle]
 * @property {string} [storyCinemaDescription]
 * @property {string} [ogBadge]
 * @property {string} [domeProjectionScene]
 * @property {string} [domeProjectionCaption]
 */

/**
 * @typedef {Object} Album
 * @property {string} id
 * @property {string} slug
 * @property {string} title
 * @property {string} [subtitle]
 * @property {string} artist
 * @property {string} artistSlug
 * @property {string | null} [artistLogo]
 * @property {string | null} [artistWatermarkLogo]
 * @property {string | null} [artistSocialPreview]
 * @property {string} [artistLoreUrl]
 * @property {string} [loreUrl]
 * @property {string} year
 * @property {string} [temporalCoverage]
 * @property {string} [datePublished]
 * @property {string} [lastmod]
 * @property {string} [upc]
 * @property {string} genre
 * @property {boolean} isRockOpera
 * @property {string} [rockOperaSetId]
 * @property {string} [albumType]
 * @property {string} [albumTypeLabel]
 * @property {string} [albumFamilyId]
 * @property {string} [editionLabel]
 * @property {string} status
 * @property {string} statusLabel
 * @property {number} playableTrackCount
 * @property {number} [hqTrackCount]
 * @property {boolean} [hasHqAudio]
 * @property {number} [alacTrackCount]
 * @property {boolean} [hasAlacAudio]
 * @property {number} totalTracksCount
 * @property {string} artwork
 * @property {string} socialPreview
 * @property {string} description
 * @property {string[]} [linerNotes]
 * @property {Array<{ title: string, icon?: string, variant?: string, content: string, link?: { label: string, url: string } }>} [studioArchives]
 * @property {{ title?: string, venue?: string, paragraphs?: string[], quote?: string, attribution?: string } | null} [liveTranscript]
 * @property {Array<{ label: string, url: string, description?: string }>} [loreLinks]
 * @property {string} [spotifyId]
 * @property {string} [appleId]
 * @property {string} [amazonId]
 * @property {string} [youtubeId]
 * @property {string} [storeStandardUrl]
 * @property {string} [storeAudiophileUrl]
 * @property {string} [freeArchiveUrl]
 * @property {boolean} [dspExempt]
 * @property {string} [dspNotice]
 * @property {Track[]} tracks
 */

/**
 * @typedef {Object} ArtistSummary
 * @property {string} slug
 * @property {string} name
 * @property {string|null} [logo]
 * @property {string} [loreUrl]
 * @property {number} albumCount
 * @property {number} trackCount
 * @property {number} playableTrackCount
 * @property {string} description
 * @property {string[]} genres
 * @property {string} yearsActive
 * @property {string} socialPreview
 * @property {string} [spotifyId]
 * @property {string} [appleId]
 * @property {string} [amazonId]
 * @property {string} [youtubeId]
 * @property {string} [storefrontUrl]
 * @property {'artist' | 'album'} [dspTargetType]
 */

/**
 * Canonical definitions for grouping album releases by production category.
 * Used across `/discography`, `/[artist]`, and search filter drawers.
 */
export const albumTypeDefinitions = [
	{
		id: 'studio',
		title: 'Studio Albums',
		icon: '🎙️',
		badgeClass: 'border-blue-700/50 bg-blue-950/80 text-blue-300',
		description: 'Original studio concept albums, rock operas, and narrative audio journeys.'
	},
	{
		id: 'live',
		title: 'Live Concert Recordings',
		icon: '⚡',
		badgeClass: 'border-rose-600/50 bg-rose-950/80 text-rose-300',
		description: 'High-energy live performances captured in concert arenas and legendary venues.'
	},
	{
		id: 'compilation',
		title: 'Compilations & Anthologies',
		icon: '💿',
		badgeClass: 'border-purple-600/50 bg-purple-950/80 text-purple-300',
		description: 'Curated war chests, greatest hits collections, and archival anthologies.'
	},
	{
		id: 'box-set',
		title: 'Box Sets & Archival Collections',
		icon: '📦',
		badgeClass: 'border-amber-500/50 bg-amber-950/80 text-amber-300',
		description: 'Multi-disc archival box sets, complete era collections, and vault retrospectives.'
	},
	{
		id: 'soundtrack',
		title: 'Soundtracks & Cinematic Scores',
		icon: '🎬',
		badgeClass: 'border-teal-600/50 bg-teal-950/80 text-teal-300',
		description: 'Original motion picture and video game soundtracks produced across the label.'
	}
];

/**
 * Canonical lore biographies, DSP artist identifiers, and storefront links
 * for each band on the Engine Room Records roster.
 * @type {Record<string, { description: string, genres: string[], yearsActive: string, flagshipAlbumSlug?: string, socialPreview?: string, spotifyId?: string, appleId?: string, amazonId?: string, youtubeId?: string, storefrontUrl?: string }>}
 */
export const artistLoreMetadata = {
	'the-stardust-engine': {
		description:
			'Founded by siblings Ryan, Cassidy, and Holly O’Connell alongside twin cousins Evan and Tyler Wright, The Stardust Engine evolved from early-1980s Blacksburg synth-rock into one of independent music’s most resilient acts—reclaiming their masters, pioneering accessible touring infrastructure, and documenting four decades of family, survival, and triumph.',
		genres: ['Synth-Rock', 'Alternative Rock', 'Indie Arena Rock', '80s Revival'],
		yearsActive: '1985–Present',
		flagshipAlbumSlug: '2007-lost-sounds',
		socialPreview:
			'https://assets.raggiesoft.com/engine-room-records/artists/the-stardust-engine/social-preview.jpg',
		spotifyId: '7Lr6o5qOo1OgVQGumUjFFT',
		appleId: '1889194363',
		amazonId: 'B0GVGL5RS7',
		youtubeId: 'UCqtJNbYErxJ7ivveQXVS2mg',
		storefrontUrl: 'https://store.raggiesoft.com/pages/the-stardust-engine'
	},
	'the-paper-wall': {
		description:
			'Known across the Engine Room roster as "The Literary Rock Storytellers," The Paper Wall crafts sprawling multi-act concept rock operas like an author writes anthology novels. Each album explores a distinct human narrative—from post-punk London solidarity to childhood sanctuary and the quiet courage of growing up.',
		genres: ['Concept Rock Opera', 'Progressive Rock', 'Post-Punk', 'Theatrical Rock'],
		yearsActive: '1983–Present',
		flagshipAlbumSlug: '2001-static-and-silence-book-1',
		socialPreview:
			'https://assets.raggiesoft.com/engine-room-records/artists/the-paper-wall/social-preview.jpg',
		storefrontUrl: 'https://store.raggiesoft.com'
	},
	'mana-canvas': {
		description:
			'Blending authentic 16-bit console JRPG chiptune synthesis with sweeping live symphonic rock and progressive metal, Mana Canvas bridges the worlds of classic fantasy video game soundtracks and high-voltage arena concerts.',
		genres: ['16-Bit Symphonic Prog', 'JRPG Soundtrack', 'Fantasy Rock Opera'],
		yearsActive: '1992–Present',
		flagshipAlbumSlug: '1992-runebreaker-ost',
		socialPreview:
			'https://assets.raggiesoft.com/engine-room-records/artists/mana-canvas/social-preview.jpg'
	},
	'fractured-prisms': {
		description:
			'Masters of atmospheric progressive rock and geometric sonic architecture, Fractured Prisms weaves intricate odd-time polyrhythms, analog synthesizers, and soaring vocal harmonies into deeply introspective concept albums.',
		genres: ['Progressive Rock', 'Art Rock', 'Atmospheric Synth-Prog'],
		yearsActive: '1983–Present',
		flagshipAlbumSlug: '1983-carnaby-street',
		socialPreview:
			'https://assets.raggiesoft.com/engine-room-records/artists/fractured-prisms/social-preview.jpg',
		storefrontUrl: 'https://store.raggiesoft.com'
	},
	'crimson-node': {
		description:
			'Operating at the intersection of cyberpunk electronics, industrial synth-prog, and high-gain stadium rock, Crimson Node translates the rigid safety protocols and camaraderie of the Albemarle County compound into explosive arena anthems.',
		genres: ['Cyber-Prog', 'Electronic Rock', 'Synthwave', 'Arena Rock'],
		yearsActive: '2000–Present',
		flagshipAlbumSlug: '2002-crimson-node',
		socialPreview:
			'https://assets.raggiesoft.com/engine-room-records/artists/crimson-node/social-preview.jpg',
		storefrontUrl: 'https://store.raggiesoft.com'
	},
	firelight: {
		description:
			'The official 1980s motion picture soundtrack ensemble behind The Silver Gauntlet of Aethel—Michael P. Ragsdale\'s love letter to 1980s fantasy-adventure cinema. Anchored by its flagship main theme "A Sister\'s Love" (inspired by classic mid-1980s fantasy cinema title anthems), Firelight fuses shimmering 1980s synth-pop arpeggios and soaring melodic hooks with widescreen fantasy orchestration.',
		genres: [
			'80s Movie Soundtracks',
			'80s Synth-Pop',
			'Fantasy-Adventure Score',
			'Orchestral Rock'
		],
		yearsActive: '1987–Present',
		flagshipAlbumSlug: '2017-silver-gauntlet-of-aethel-book-i',
		socialPreview:
			'https://assets.raggiesoft.com/engine-room-records/artists/firelight/1987-silver-gauntlet-of-aethel/social-preview.jpg'
	},
	'the-arctic-symphony-project': {
		description:
			'A grand holiday symphonic-rock ensemble uniting driving electric guitars, thundering rock drums, solo cello, and a full classical orchestra and choir. Their music serves as a warm, theatrical beacon through the deepest winter nights.',
		genres: ['Holiday Symphonic Rock', 'Theatrical Rock Opera', 'Orchestral Rock'],
		yearsActive: '1996–Present',
		flagshipAlbumSlug: '2007-tales-from-the-solstice',
		socialPreview:
			'https://assets.raggiesoft.com/engine-room-records/artists/the-arctic-symphony-project/social-preview.jpg'
	},
	'the-hoshizora-ensemble': {
		description:
			'Originally recorded in Osaka in 1978 as the official shipboard acoustic-pop soundtrack for the overnight Seto Inland Sea car ferry Ferry Hoshizora, The Hoshizora Ensemble pairs gentle maritime folk-pop with warm 1970s Japanese studio arrangements—later licensed for U.S. release by Engine Room Records after inspiring The Stardust Engine during their 2001–2002 Japanese tour.',
		genres: ['70s Japanese Folk-Pop', 'City Pop', 'Maritime Acoustic'],
		yearsActive: '1978–2002',
		flagshipAlbumSlug: '1978-voyages-on-the-seto-inland-sea',
		socialPreview:
			'https://assets.raggiesoft.com/engine-room-records/artists/the-hoshizora-ensemble/social-preview.jpg'
	}
};

/**
 * Checks whether an Album, ArtistSummary, or queued Track item has at least one active DSP link
 * and is not exempt from DSP distribution.
 *
 * @param {Partial<Album & ArtistSummary> | null | undefined} item
 * @returns {boolean}
 */
export function hasAnyDsp(item) {
	if (!item) return false;
	if ('dspExempt' in item && item.dspExempt) return false;
	return Boolean(
		(item.spotifyId && item.spotifyId.trim()) ||
		(item.appleId && item.appleId.trim()) ||
		(item.amazonId && item.amazonId.trim()) ||
		(item.youtubeId && item.youtubeId.trim())
	);
}

/**
 * Feature flag controlling whether direct Fourthwall (`store.raggiesoft.com`) purchase
 * links are displayed across RaggieSoft Engine Room UI. Set to `false` while the storefront
 * is parked in "Coming Soon" mode; all underlying `storeStandardUrl` and `storeAudiophileUrl`
 * fields remain intact in `albums.json` and `musicCatalog.json` for instant reactivation
 * or headless Storefront API use later.
 */
export const ENABLE_FOURTHWALL_STORE = false;

/**
 * Checks whether an Album or queued Track item has active direct-to-fan Fourthwall digital
 * archive links AND the Fourthwall storefront is currently enabled (`ENABLE_FOURTHWALL_STORE`).
 *
 * @param {Partial<Album> | null | undefined} item
 * @returns {boolean}
 */
export function hasFourthwallStore(item) {
	if (!ENABLE_FOURTHWALL_STORE || !item) return false;
	return Boolean(
		(item.storeStandardUrl && item.storeStandardUrl.trim()) ||
		(item.storeAudiophileUrl && item.storeAudiophileUrl.trim())
	);
}

/**
 * The complete canonical album catalog for Engine Room Records.
 * @type {Album[]}
 */
export const allAlbums = rawCatalog;

/**
 * Featured albums (all releases in the catalog).
 * Maintained as an alias for backwards compatibility with earlier components.
 * @type {Album[]}
 */
export const featuredAlbums = allAlbums;

/**
 * Dynamically derived list of all unique artists with album counts, song counts,
 * canonical bios, genres, active years, DSP links, and 16:9 social preview artwork.
 * @type {ArtistSummary[]}
 */
export const allArtists = (() => {
	/** @type {Map<string, ArtistSummary>} */
	const artistMap = new Map();

	for (const album of allAlbums) {
		const isSecondary = isSecondaryAlbumEdition(album, allAlbums);
		const existing = artistMap.get(album.artistSlug);
		if (existing) {
			if (!isSecondary) {
				existing.albumCount += 1;
				existing.trackCount += album.tracks.length;
				existing.playableTrackCount += album.playableTrackCount || 0;
			}
			if (!existing.logo && album.artistLogo) {
				existing.logo = album.artistLogo;
			}
			if (!existing.loreUrl && album.artistLoreUrl) {
				existing.loreUrl = album.artistLoreUrl;
			}
			if (album.artistSocialPreview) {
				existing.socialPreview = album.artistSocialPreview;
			}
			// If artist doesn't have direct artist-level DSP IDs yet, inherit from their first DSP-active album
			if (!hasAnyDsp(existing) && hasAnyDsp(album)) {
				existing.spotifyId = album.spotifyId || '';
				existing.appleId = album.appleId || '';
				existing.amazonId = album.amazonId || '';
				existing.youtubeId = album.youtubeId || '';
				existing.dspTargetType = 'album';
			}
		} else {
			const lore = artistLoreMetadata[album.artistSlug];
			const hasArtistLevelDsp = Boolean(
				lore?.spotifyId || lore?.appleId || lore?.amazonId || lore?.youtubeId
			);
			const fallbackAlbumDsp = !hasArtistLevelDsp && hasAnyDsp(album);

			artistMap.set(album.artistSlug, {
				slug: album.artistSlug,
				name: album.artist,
				logo: album.artistLogo || null,
				loreUrl: album.artistLoreUrl || '',
				albumCount: isSecondary ? 0 : 1,
				trackCount: isSecondary ? 0 : album.tracks.length,
				playableTrackCount: isSecondary ? 0 : album.playableTrackCount || 0,
				description:
					lore?.description ||
					`Official discography, studio recordings, and narrative lore for ${album.artist} on Engine Room Records.`,
				genres: lore?.genres || [album.genre],
				yearsActive: lore?.yearsActive || `${album.year}–Present`,
				socialPreview:
					album.artistSocialPreview ||
					lore?.socialPreview ||
					album.socialPreview ||
					'https://music.raggiesoft.com/og-image.jpg?v=20261231b',
				spotifyId: hasArtistLevelDsp
					? lore?.spotifyId || ''
					: fallbackAlbumDsp
						? album.spotifyId || ''
						: '',
				appleId: hasArtistLevelDsp
					? lore?.appleId || ''
					: fallbackAlbumDsp
						? album.appleId || ''
						: '',
				amazonId: hasArtistLevelDsp
					? lore?.amazonId || ''
					: fallbackAlbumDsp
						? album.amazonId || ''
						: '',
				youtubeId: hasArtistLevelDsp
					? lore?.youtubeId || ''
					: fallbackAlbumDsp
						? album.youtubeId || ''
						: '',
				storefrontUrl: lore?.storefrontUrl || '',
				dspTargetType: hasArtistLevelDsp ? 'artist' : 'album'
			});
		}
	}

	// Sort alphabetically by artist name
	return Array.from(artistMap.values()).sort((a, b) => a.name.localeCompare(b.name));
})();

/**
 * Helper to look up a canonical artist summary by slug from a catalog array.
 * @param {string} slug
 * @param {Album[]} [catalog]
 * @returns {ArtistSummary | undefined}
 */
export function getArtistBySlug(slug, catalog = allAlbums) {
	const artistAlbums = catalog.filter((a) => a.artistSlug === slug);
	if (artistAlbums.length === 0) return undefined;
	const first = artistAlbums[0];
	const lore = artistLoreMetadata[slug];
	const flagship = artistAlbums.find((a) => a.slug === lore?.flagshipAlbumSlug) || first;

	const hasArtistLevelDsp = Boolean(
		lore?.spotifyId || lore?.appleId || lore?.amazonId || lore?.youtubeId
	);
	const firstDspAlbum = artistAlbums.find((a) => hasAnyDsp(a));

	return {
		slug,
		name: first.artist,
		logo: first.artistLogo || null,
		loreUrl: first.artistLoreUrl || '',
		albumCount: artistAlbums.length,
		trackCount: artistAlbums.reduce((acc, a) => acc + a.tracks.length, 0),
		playableTrackCount: artistAlbums.reduce((acc, a) => acc + (a.playableTrackCount || 0), 0),
		description:
			lore?.description ||
			`Official discography, studio recordings, and narrative lore for ${first.artist} on Engine Room Records.`,
		genres: lore?.genres || Array.from(new Set(artistAlbums.map((a) => a.genre))),
		yearsActive: lore?.yearsActive || `${first.year}–Present`,
		socialPreview:
			first.artistSocialPreview ||
			lore?.socialPreview ||
			flagship.socialPreview ||
			'https://music.raggiesoft.com/og-image.jpg?v=20261231b',
		spotifyId: hasArtistLevelDsp ? lore?.spotifyId || '' : firstDspAlbum?.spotifyId || '',
		appleId: hasArtistLevelDsp ? lore?.appleId || '' : firstDspAlbum?.appleId || '',
		amazonId: hasArtistLevelDsp ? lore?.amazonId || '' : firstDspAlbum?.amazonId || '',
		youtubeId: hasArtistLevelDsp ? lore?.youtubeId || '' : firstDspAlbum?.youtubeId || '',
		storefrontUrl: lore?.storefrontUrl || '',
		dspTargetType: hasArtistLevelDsp ? 'artist' : 'album'
	};
}

const totalTracksCount = allAlbums.reduce((acc, curr) => acc + curr.tracks.length, 0);

/**
 * Aggregated discography statistics for the platform header and SEO templates.
 */
export const catalogStats = {
	totalArtists: allArtists.length,
	totalAlbums: allAlbums.length,
	totalTracks: totalTracksCount,
	playableTracks: allAlbums.reduce((acc, curr) => acc + (curr.playableTrackCount || 0), 0),
	hqTracks: allAlbums.reduce((acc, curr) => acc + (curr.hqTrackCount || 0), 0),
	artistCount: allArtists.length,
	albumCount: allAlbums.length,
	trackCount: totalTracksCount
};

/**
 * Consumer-friendly archival/evolutionary story subtitle explaining *why* multiple takes, worktapes,
 * demos, or emancipated restorations of a song appear on vault, deluxe, and blueprint releases—without
 * cluttering standard studio or concert albums with generic chart tiers.
 *
 * @param {string | undefined | null} legacyTier
 * @returns {string}
 */
export function getArchivalMilestoneSubtitle(legacyTier) {
	const tier = String(legacyTier || '').trim();
	switch (tier) {
		case 'First Draft':
			return 'Early 1979 Draper Rd • First Songwriting Draft';
		case 'Draper Rd Worktape':
			return 'May 1979 Draper Rd • Acoustic Worktape';
		case 'Pre-Synth Milestone':
			return 'July 1979 Draper Rd • Final Pre-Synth Take';
		case 'Aunt & Uncle Encore':
			return 'July 1979 Draper Rd • Parlor Encore for Aunt & Uncle';
		case 'Sibling Showcase':
			return 'Aug 1985 Progress St • Move-In Showcase for Twins';
		case 'First Band Jam':
			return 'Aug 1985 Progress St • First 4-Piece Band Jam';
		case 'Sonic Signature':
			return 'Dec 1985 Progress St • 1:15 AM Synth-Rock Breakthrough';
		case 'Glam-Rock Test':
			return 'Late 1986 Sunset Strip • Shelved Glam-Rock Test';
		case 'Rejected Cut':
			return '1986 Progress St • Shelved Pre-Production Rock Cut';
		case 'Rejected Duet':
			return '1986 Progress St • Shelved Sibling Duet';
		case 'Rejected Rock Duet':
			return '1986 Progress St • Shelved Rock Duet';
		case 'Stage-1 Blueprint':
			return 'Progress St • Stage-1 Piano & Acoustic Blueprint';
		case 'Sibling Duet Take':
			return 'Progress St • Companion Sibling Duet Run-Through';
		case 'Aborted Single':
			return 'Feb 1989 Studio A • Aborted Commercial Single';
		case 'Tritone Protest':
			return 'Feb 1989 Studio A • Blues-Tritone Studio Protest';
		case 'Acoustic Draft':
			return 'Progress St • Stage-1 Acoustic Songwriting Draft';
		case 'Post-Crash Demo':
			return '1990 Solo Recovery Demo';
		case 'Full-Band Redemption':
			return '1992 Full-Band Studio Master';
		case 'Band Restoration':
			return 'Uncensored Full-Band Master Restoration';
		case 'Confiscated Reel':
			return '1989 Confiscated Promo Reel';
		case 'Archival Vault Demo':
			return 'Oct 1986 Progress St Garage 4-Track';
		case 'Emancipation Punk':
			return '1992 Master-Reclamation Studio Cut';
		case 'Friction Outtake':
			return '1991 Warehouse Session Outtake';
		default:
			return '';
	}
}

/**
 * Computes album-aware per-track version labels (`albumVersionById` for inside the Album Detail view
 * and `playerVersionById` for Mini-Player / Now Playing / Lock Screen / Playlists):
 *   - Suppresses uniform album-wide venue/mix stamps inside that album's own page (e.g. 69x "Live at the Crucible").
 *   - Preserves every distinct take, demo, mix, edit, and language ("First Draft Take 1", "Upright Piano Take 4", "Corporate Demo", "Japanese Version").
 *   - Automatically labels unversioned original masters ("Full-Band Studio Master" / "Original Album Version")
 *     when the same album also contains an alternate demo/mix/take of that exact song!
 *
 * @param {Album | null | undefined} album
 * @returns {{ albumHasUniformVersion: boolean; albumVersionById: Record<string, string>; playerVersionById: Record<string, string> }}
 */
export function computeAlbumTrackVersionContext(album) {
	/** @type {Record<string, string>} */
	const albumVersionById = {};
	/** @type {Record<string, string>} */
	const playerVersionById = {};
	if (!album || !Array.isArray(album.tracks)) {
		return { albumHasUniformVersion: false, albumVersionById, playerVersionById };
	}

	const tracks = album.tracks;
	/** @type {Record<string, number>} */
	const titleCounts = {};
	const nonEmptyLowerVersions = new Set();
	let allHaveNonEmptyVersion = tracks.length > 0;

	for (const t of tracks) {
		const cleanTitle = String(t.title || '')
			.trim()
			.toLowerCase();
		titleCounts[cleanTitle] = (titleCounts[cleanTitle] || 0) + 1;
		const ver = String(t.version || '').trim();
		if (!ver) {
			allHaveNonEmptyVersion = false;
		} else {
			nonEmptyLowerVersions.add(ver.toLowerCase());
		}
	}

	const hasAnyDuplicateTitle = Object.values(titleCounts).some((c) => c > 1);
	const albumHasUniformVersion =
		allHaveNonEmptyVersion && nonEmptyLowerVersions.size === 1 && !hasAnyDuplicateTitle;
	const cleanAlbumTitleLower = String(album.title || '')
		.trim()
		.toLowerCase();

	for (const t of tracks) {
		const key = t.id || t.fileName || `${t.disc || 1}-${t.track || 1}`;
		let resolvedVer = String(t.version || '').trim();
		if (!resolvedVer) {
			const cleanTitle = String(t.title || '')
				.trim()
				.toLowerCase();
			if ((titleCounts[cleanTitle] || 0) > 1) {
				const tier = String(t.legacyTier || '').trim().toLowerCase();
				resolvedVer =
					tier === 'full-band redemption' ? 'Full-Band Studio Master' : 'Original Album Version';
			}
		}

		playerVersionById[key] = resolvedVer;

		if (
			!resolvedVer ||
			albumHasUniformVersion ||
			cleanAlbumTitleLower === resolvedVer.toLowerCase() ||
			cleanAlbumTitleLower.startsWith(resolvedVer.toLowerCase())
		) {
			albumVersionById[key] = '';
		} else {
			albumVersionById[key] = resolvedVer;
		}
	}

	return { albumHasUniformVersion, albumVersionById, playerVersionById };
}

/**
 * Transforms an album's track list into formatted player queue items.
 * Only includes playable tracks with valid audio streams.
 * Maps album-level metadata (including DSP and Fourthwall URLs) down to every individual track object.
 *
 * @param {Album} album
 * @returns {Array<Track & { album: string; albumSlug: string; artist: string; artistSlug: string; artistLogo: string | null; artistWatermarkLogo?: string | null; artistLoreUrl?: string; loreUrl?: string; artwork: string; socialPreview: string; year: string; temporalCoverage?: string; spotifyId?: string; appleId?: string; amazonId?: string; youtubeId?: string; storeStandardUrl?: string; storeAudiophileUrl?: string; dspExempt?: boolean; dspNotice?: string; distinctAlbumVersion?: string; archivalSubtitle?: string }>}
 */
export function formatAlbumQueue(album) {
	const verCtx = computeAlbumTrackVersionContext(album);
	return album.tracks
		.filter((t) => t.isPlayable && t.audioUrl)
		.map((t) => {
			const key = t.id || t.fileName || `${t.disc || 1}-${t.track || 1}`;
			const resolvedPlayerVer = verCtx.playerVersionById[key] || t.version || '';
			return {
				...t,
				version: resolvedPlayerVer,
				distinctAlbumVersion: verCtx.albumVersionById[key] || '',
				archivalSubtitle: getArchivalMilestoneSubtitle(t.legacyTier),
				hqAudioUrl: t.hqAudioUrl || '',
				alacAudioUrl: t.alacAudioUrl || '',
				album: album.title,
				albumSlug: album.slug,
				artist: album.artist,
				artistSlug: album.artistSlug,
				artistLogo: album.artistLogo || null,
				artistWatermarkLogo: album.artistWatermarkLogo || null,
				artistLoreUrl: album.artistLoreUrl || '',
				loreUrl: album.loreUrl || '',
				artwork: album.artwork,
				socialPreview: t.socialPreview || album.socialPreview,
				year: album.year,
				temporalCoverage: album.temporalCoverage,
				spotifyId: album.spotifyId || '',
				appleId: album.appleId || '',
				amazonId: album.amazonId || '',
				youtubeId: album.youtubeId || '',
				storeStandardUrl: album.storeStandardUrl || '',
				storeAudiophileUrl: album.storeAudiophileUrl || '',
				dspExempt: Boolean(album.dspExempt),
				dspNotice: album.dspNotice || '',
				isRockOpera: Boolean(album.isRockOpera),
				rockOperaSetId: album.rockOperaSetId || ''
			};
		});
}

/**
 * Friendly display titles for multi-album Rock Opera Series (`rockOperaSetId`).
 * Ensures listeners see the overarching narrative arc when a Rock Opera Series
 * block is queued on Engine Room Radio.
 * @type {Record<string, string>}
 */
export const rockOperaSeriesTitles = {
	'static-and-silence': 'Static & Silence Saga (Guiding Stars → Book 1 → Book 2)',
	'eleventh-child': 'The Eleventh Child Saga (Book 1: System.Crash → Book 2: System.Restore)',
	'silver-gauntlet-of-aethel': 'The Silver Gauntlet of Aethel Trilogy (Books I–III)'
};

/**
 * Parses a human-readable track duration string (`"mm:ss"` or `"hh:mm:ss"`) into integer seconds.
 * Returns 0 if the duration is unparsed or `"In Studio"`.
 *
 * @param {string | undefined | null} durationStr
 * @returns {number}
 */
export function parseDurationToSeconds(durationStr) {
	if (!durationStr || typeof durationStr !== 'string') return 0;
	const parts = durationStr
		.trim()
		.split(':')
		.map((n) => parseInt(n, 10));
	if (parts.some((n) => isNaN(n))) return 0;
	if (parts.length === 2) {
		return parts[0] * 60 + parts[1];
	}
	if (parts.length === 3) {
		return parts[0] * 3600 + parts[1] * 60 + parts[2];
	}
	return 0;
}

/**
 * Builds a Rock-Opera and Rock-Opera-Series-aware shuffled radio broadcast queue
 * across the entire Engine Room Records catalog.
 *
 * Architectural Guarantees (Ported & Enhanced from `raggiesoft-hub/pages/engine-room/radio.php`):
 * 1. ISRC Deduplication:
 *    - Every recording is deduplicated by its canonical ISRC code (`isrc.trim().toUpperCase()`).
 *    - Studio albums and Rock Operas are prioritized before compilation albums (`albumType === 'compilation'`)
 *      so original album context and artwork take precedence.
 * 2. Multi-Album Rock Opera Series Preservation (`rockOperaSetId`):
 *    - Albums sharing a `rockOperaSetId` (e.g., The Paper Wall's `static-and-silence` series:
 *      `2000-guiding-stars` -> `2001-static-and-silence-book-1` -> `2001-static-and-silence-book-2`,
 *      or `eleventh-child`: `Book 1` -> `Book 2`) are glued together in strict chronological
 *      and track sequence into a single unbreakable broadcast block.
 * 3. Single-Album Rock Opera Preservation (`isRockOpera === true`):
 *    - Standalone Rock Operas keep all of their tracks glued together in exact album sequence
 *      as a single unbreakable broadcast block.
 * 4. Fisher-Yates Block Shuffle:
 *    - Standard album tracks (1-track blocks), single-album Rock Opera blocks, and multi-album
 *      Rock Opera Series blocks are shuffled at the block level and flattened into a continuous
 *      playback queue.
 *
 * @param {Album[]} [catalog=allAlbums]
 * @returns {{
 *   tracks: Array<any>,
 *   operaBlocks: Array<{ id: string, title: string, artist: string, type: 'series' | 'opera', albums: string[], trackCount: number, durationSeconds: number }>,
 *   stats: {
 *     totalTracks: number,
 *     totalDurationSeconds: number,
 *     days: number,
 *     hours: number,
 *     minutes: number,
 *     realityCheck: string
 *   }
 * }}
 */
export function buildRadioBroadcast(catalog = allAlbums) {
	/** @type {Set<string>} */
	const seenIsrcs = new Set();

	/**
	 * Sort albums for ingestion so that:
	 * 1. Rock Operas come first (in chronological order by `temporalCoverage || year`, then `slug`),
	 *    ensuring multi-album series (`Guiding Stars` -> `Book 1` -> `Book 2`) are assembled in exact narrative order.
	 * 2. Standard Studio / Live / Soundtrack albums come second.
	 * 3. Compilations (`albumType === 'compilation'`) and Box Sets (`albumType === 'box-set'`)
	 *    come last so original studio and live masters win ISRC deduplication.
	 */
	const orderedAlbums = [...catalog].sort((a, b) => {
		const rankType = (/** @type {Album} */ alb) =>
			alb.isRockOpera
				? 0
				: alb.albumType === 'box-set'
					? 3
					: alb.albumType === 'compilation'
						? 2
						: 1;
		const rankA = rankType(a);
		const rankB = rankType(b);
		if (rankA !== rankB) return rankA - rankB;

		const dateA = a.temporalCoverage || a.year || '9999';
		const dateB = b.temporalCoverage || b.year || '9999';
		if (dateA !== dateB) return dateA.localeCompare(dateB);
		return a.slug.localeCompare(b.slug);
	});

	/**
	 * Map of Rock Opera / Rock Opera Series blocks keyed by `series:<setId>` or `opera:<albumId>`.
	 * @type {Map<string, { id: string, title: string, artist: string, type: 'series' | 'opera', albums: string[], tracks: Array<any>, durationSeconds: number }>}
	 */
	const operaBlockMap = new Map();

	/**
	 * Top-level shuffleable blocks (each entry is an array of 1 or more tracks).
	 * @type {Array<{ blockType: 'series' | 'opera' | 'single', blockTitle: string, tracks: Array<any> }>}
	 */
	const shuffleableBlocks = [];

	let totalDurationSeconds = 0;

	for (const album of orderedAlbums) {
		const playableQueue = formatAlbumQueue(album);
		if (playableQueue.length === 0) continue;

		// Filter out tracks whose ISRC has already been included in the broadcast
		const uniqueAlbumTracks = [];
		for (const track of playableQueue) {
			const cleanIsrc = (track.isrc || '').trim().toUpperCase();
			if (cleanIsrc) {
				if (seenIsrcs.has(cleanIsrc)) continue;
				seenIsrcs.add(cleanIsrc);
			}
			uniqueAlbumTracks.push(track);
		}

		if (uniqueAlbumTracks.length === 0) continue;

		if (album.isRockOpera) {
			const setId = (album.rockOperaSetId || '').trim();
			const blockKey = setId ? `series:${album.artistSlug}:${setId}` : `opera:${album.id}`;
			const blockType = setId ? 'series' : 'opera';
			const blockTitle = setId
				? rockOperaSeriesTitles[setId] || `${album.artist} — ${setId}`
				: `${album.title} (Full Rock Opera)`;

			let blockEntry = operaBlockMap.get(blockKey);
			if (!blockEntry) {
				blockEntry = {
					id: blockKey,
					title: blockTitle,
					artist: album.artist,
					type: blockType,
					albums: [],
					tracks: [],
					durationSeconds: 0
				};
				operaBlockMap.set(blockKey, blockEntry);
			}

			if (!blockEntry.albums.includes(album.title)) {
				blockEntry.albums.push(album.title);
			}

			for (const track of uniqueAlbumTracks) {
				const secs = parseDurationToSeconds(track.duration);
				totalDurationSeconds += secs;
				blockEntry.durationSeconds += secs;
				blockEntry.tracks.push(track);
			}
		} else {
			// Standard non-rock-opera album: each unique track is an independent shuffleable 1-track block
			for (const track of uniqueAlbumTracks) {
				const secs = parseDurationToSeconds(track.duration);
				totalDurationSeconds += secs;
				shuffleableBlocks.push({
					blockType: 'single',
					blockTitle: album.title,
					tracks: [
						{
							...track,
							radioBlockType: 'single',
							radioBlockTitle: '',
							radioBlockTrackIndex: 1,
							radioBlockTrackCount: 1
						}
					]
				});
			}
		}
	}

	// Annotate each track inside Rock Opera / Rock Opera Series blocks with its sequence position
	// and push each complete Rock Opera / Series into `shuffleableBlocks` as a single indivisible unit.
	/** @type {Array<{ id: string, title: string, artist: string, type: 'series' | 'opera', albums: string[], trackCount: number, durationSeconds: number }>} */
	const operaBlocksSummary = [];

	for (const block of operaBlockMap.values()) {
		const count = block.tracks.length;
		const annotatedTracks = block.tracks.map((t, idx) => ({
			...t,
			radioBlockType: block.type,
			radioBlockTitle: block.title,
			radioBlockAlbums: block.albums,
			radioBlockTrackIndex: idx + 1,
			radioBlockTrackCount: count
		}));

		shuffleableBlocks.push({
			blockType: block.type,
			blockTitle: block.title,
			tracks: annotatedTracks
		});

		operaBlocksSummary.push({
			id: block.id,
			title: block.title,
			artist: block.artist,
			type: block.type,
			albums: block.albums,
			trackCount: count,
			durationSeconds: block.durationSeconds
		});
	}

	// Fisher-Yates ("Knuth") Shuffle Algorithm at the block level:
	// Walks backward from the last index `i` down to `1`, picking a random index `0 <= j <= i`
	// and swapping `shuffleableBlocks[i]` with `shuffleableBlocks[j]`. Every possible ordering
	// is mathematically equally likely, while multi-track Rock Opera blocks stay intact inside!
	for (let i = shuffleableBlocks.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		const temp = shuffleableBlocks[i];
		shuffleableBlocks[i] = shuffleableBlocks[j];
		shuffleableBlocks[j] = temp;
	}

	// `.flatMap((b) => b.tracks)` unwraps all 1-track blocks and multi-track Rock Opera blocks
	// into one continuous 1D array of tracks ready for `player.loadQueue(...)`.
	const flattenedTracks = shuffleableBlocks.flatMap((b) => b.tracks);

	// Calculate days, hours, and minutes
	const days = Math.floor(totalDurationSeconds / 86400);
	const hours = Math.floor((totalDurationSeconds % 86400) / 3600);
	const minutes = Math.floor((totalDurationSeconds % 3600) / 60);

	// Thematic Engine Room Records reality-check comparison
	let realityCheck;
	if (totalDurationSeconds < 3600) {
		realityCheck = 'Shorter than a typical band rehearsal in the Blacksburg warehouse.';
	} else if (totalDurationSeconds < 10800) {
		realityCheck =
			'Roughly the time it takes to drive the classic tour van from Blacksburg to Richmond.';
	} else if (totalDurationSeconds < 28800) {
		realityCheck =
			'Long enough to survive a grueling, non-stop overnight haul from Virginia to Chicago.';
	} else if (totalDurationSeconds < 86400) {
		realityCheck =
			"Longer than the world's longest commercial non-stop flight from New York to Singapore (18 hours and 40 minutes).";
	} else if (totalDurationSeconds < 259200) {
		realityCheck =
			'Longer than the Apollo 11 astronauts spent in lunar orbit during the 1969 moon landing.';
	} else {
		realityCheck = 'A continuous transmission rivaling a deep-space orbital deployment.';
	}

	return {
		tracks: flattenedTracks,
		operaBlocks: operaBlocksSummary,
		stats: {
			totalTracks: flattenedTracks.length,
			totalDurationSeconds,
			days,
			hours,
			minutes,
			realityCheck
		}
	};
}

/**
 * Formats an in-universe release date string (`YYYY-MM-DD`, `YYYY-MM`, or `YYYY`)
 * according to the user's operating system / browser locale (`Intl.DateTimeFormat(undefined, ...)`).
 *
 * CRITICAL ARCHITECTURAL RULE (ZERO TIMEZONE SHIFT):
 * Never pass a bare ISO date string (`"1987-08-25"`) directly to `new Date("1987-08-25")`,
 * because the ECMAScript specification parses date-only ISO strings as UTC midnight
 * (`1987-08-25T00:00:00Z`), which shifts backward by one day (`August 24, 1987`) in
 * Western Hemisphere timezones (e.g., EDT / EST / PDT).
 *
 * Instead, we split the integer year, month, and day components and construct a
 * local calendar date `new Date(year, month - 1, day)` so that `"1987-08-25"` is
 * unconditionally rendered as August 25, 1987 in the user's local OS date format.
 *
 * @param {string | undefined | null} rawDate - The raw `temporalCoverage` or `datePublished` string.
 * @param {string | undefined | null} [fallbackYear] - Fallback 4-digit year if `rawDate` is empty.
 * @param {'long' | 'medium' | 'short'} [style='long'] - Date formatting style (`'long'` -> "August 25, 1987" in en-US, "25 August 1987" in en-GB).
 * @returns {string} The OS-localized calendar date string.
 */
export function formatReleaseDate(rawDate, fallbackYear = '', style = 'long') {
	const value = (rawDate || fallbackYear || '').trim();
	if (!value) return 'Unspecified';

	// Match exact YYYY-MM-DD calendar date
	const fullMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
	if (fullMatch) {
		const year = parseInt(fullMatch[1], 10);
		const monthIndex = parseInt(fullMatch[2], 10) - 1;
		const day = parseInt(fullMatch[3], 10);
		const localDate = new Date(year, monthIndex, day);

		try {
			return new Intl.DateTimeFormat(undefined, {
				year: 'numeric',
				month: style === 'short' ? 'short' : 'long',
				day: 'numeric'
			}).format(localDate);
		} catch {
			return value;
		}
	}

	// Match YYYY-MM (Year and Month only)
	const monthMatch = /^(\d{4})-(\d{2})$/.exec(value);
	if (monthMatch) {
		const year = parseInt(monthMatch[1], 10);
		const monthIndex = parseInt(monthMatch[2], 10) - 1;
		const localDate = new Date(year, monthIndex, 1);

		try {
			return new Intl.DateTimeFormat(undefined, {
				year: 'numeric',
				month: style === 'short' ? 'short' : 'long'
			}).format(localDate);
		} catch {
			return value;
		}
	}

	// Year-only ("2004") or custom range string: return as-is
	return value;
}

/**
 * Cross-artist shared composition slugs where multiple bands on the Engine Room
 * Records roster perform the same canonical song (e.g., Crimson Node's studio
 * "The Flight Path" and The Stardust Engine's live concert performances of it).
 * @type {Set<string>}
 */
const CROSS_ARTIST_SHARED_SONG_SLUGS = new Set(['the-flight-path', 'homeward-on-this-day']);

/**
 * Canonical song family alias map unifying tracks whose titles evolved across eras
 * (e.g., "My Anchor (The Sail)" / "My Anchor: The Sail" reclaiming 1987's "My Anchor Holds",
 * or live concert medleys/subtitles referencing the studio original).
 * @type {Record<string, string>}
 */
const CANONICAL_SONG_FAMILY_ALIASES = {
	'my-anchor-the-sail': 'my-anchor-holds',
	'impact-mile-marker-98': 'impact',
	'the-penumbra-transit': 'the-penumbra'
};

/**
 * Normalizes a track title and artist slug into a canonical song family identifier
 * (`"<artistSlug|shared>::<baseSongSlug>"`).
 *
 * Strips parenthetical and bracketed version, demo, mix, edit, language, and live
 * venue descriptors while preserving core song titles (such as `Escape Velocity (Ad Astra)`).
 *
 * @param {string | undefined | null} title
 * @param {string | undefined | null} [artistSlug='']
 * @returns {string}
 */
export function getSongFamilyKey(title, artistSlug = '') {
	if (!title || typeof title !== 'string') return '';

	let cleaned = title
		.toLowerCase()
		.replace(/[’‘]/g, "'")
		// Strip bracketed version/suite/edit/language tags: [Full Suite], [Radio Edit], [Japanese Version], etc.
		.replace(
			/\[(?:full suite|radio edit|japanese version|english version|[^\]]*mix[^\]]*|[^\]]*demo[^\]]*|[^\]]*live[^\]]*)\]/gi,
			''
		)
		// Strip parenthetical live, guest, demo, sketch, mix, edit, and reprise suffixes
		.replace(
			/\((?:live[^)]*|feat\.[^)]*|ft\.[^)]*|corporate demo|sabotage demo|warehouse demo|1992 demo|basement demo|early demo|the rejected mix|acoustic[^)]*|rough mix|alternate[^)]*|12"[^)]*|extended[^)]*|club mix|instrumental[^)]*|b-side|the family mix[^)]*|cosmic tidal lock mix|radio edit|full suite|reprise|remaster[^)]*)\)/gi,
			''
		)
		.trim();

	let baseSlug = cleaned.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
	if (!baseSlug) return '';

	if (CANONICAL_SONG_FAMILY_ALIASES[baseSlug]) {
		baseSlug = CANONICAL_SONG_FAMILY_ALIASES[baseSlug];
	}

	const scope = CROSS_ARTIST_SHARED_SONG_SLUGS.has(baseSlug)
		? 'shared'
		: (artistSlug || 'unknown').toLowerCase().trim();

	return `${scope}::${baseSlug}`;
}

/**
 * Extracts a concise, human-readable version descriptor badge for a recording
 * (e.g., `"1987 Studio"`, `"Early Demo"`, `"Cosmic Tidal Lock Mix"`, `"Live in Norfolk"`,
 * `"Corporate Demo"`, `"Sabotage Demo"`, `"Full Suite"`, `"Radio Edit"`).
 *
 * @param {Track | any} track
 * @param {Album | any} album
 * @returns {string}
 */
export function describeTrackVersion(track, album) {
	// 0. Prefer explicit `version` key from `tracks.json` when present
	if (track?.version && String(track.version).trim()) {
		return String(track.version).trim();
	}

	const rawTitle = (track?.title || '').trim();

	// 1. Check bracketed descriptors first: [Full Suite], [Radio Edit], [Japanese Version]
	const bracketMatch = /\[([^\]]+)\]/.exec(rawTitle);
	if (bracketMatch && bracketMatch[1]) {
		return bracketMatch[1].trim();
	}

	// 2. Check parenthetical version/demo/mix/live descriptors (ignoring "(Ad Astra)" and "(The Sail)")
	const parenRegex = /\(([^)]+)\)/g;
	/** @type {string[]} */
	const matchedTags = [];
	let match;
	while ((match = parenRegex.exec(rawTitle)) !== null) {
		const inner = match[1].trim();
		const lower = inner.toLowerCase();
		if (lower === 'ad astra' || lower === 'the sail') continue;
		matchedTags.push(inner);
	}

	if (matchedTags.length > 0) {
		return matchedTags.join(' • ');
	}

	// 3. Fall back to album production category
	if (album?.albumType === 'live') {
		return 'Live Concert Recording';
	}
	if (album?.albumType === 'box-set') {
		return 'Box Set Collection';
	}
	if (album?.albumType === 'compilation') {
		return 'Anthology / Compilation';
	}
	if (album?.albumType === 'soundtrack') {
		return 'Soundtrack Recording';
	}
	return 'Studio Recording';
}

/**
 * Formats a single `(track, album)` pair into a complete player queue item compatible
 * with `player.loadTrack()` and `player.loadQueue()`.
 *
 * @param {Track | any} track
 * @param {Album} album
 * @returns {any}
 */
export function formatSingleTrackForPlayer(track, album) {
	return {
		...track,
		hqAudioUrl: track.hqAudioUrl || '',
		album: album.title,
		albumSlug: album.slug,
		artist: album.artist,
		artistSlug: album.artistSlug,
		artistLogo: album.artistLogo || null,
		artistWatermarkLogo: album.artistWatermarkLogo || null,
		artistLoreUrl: album.artistLoreUrl || '',
		loreUrl: album.loreUrl || '',
		artwork: album.artwork,
		socialPreview: track.socialPreview || album.socialPreview,
		year: album.year,
		temporalCoverage: album.temporalCoverage,
		spotifyId: album.spotifyId || '',
		appleId: album.appleId || '',
		amazonId: album.amazonId || '',
		youtubeId: album.youtubeId || '',
		storeStandardUrl: album.storeStandardUrl || '',
		storeAudiophileUrl: album.storeAudiophileUrl || '',
		dspExempt: Boolean(album.dspExempt),
		dspNotice: album.dspNotice || '',
		isRockOpera: Boolean(album.isRockOpera),
		rockOperaSetId: album.rockOperaSetId || ''
	};
}

/**
 * @typedef {Object} RelatedSongEntry
 * @property {string} key - Unique composite key (`${album.slug}::${track.id}`)
 * @property {Track} track - The related track object
 * @property {Album} album - The parent album containing the related track
 * @property {any} playerTrack - Pre-formatted queue object ready for `player.loadTrack()`
 * @property {string} versionLabel - Concise version descriptor (e.g. `"Early Demo"`, `"Live in Norfolk"`)
 * @property {string} releaseYear - 4-digit in-universe or release year for chronological sorting
 * @property {boolean} isSameAlbum - Whether this alternate version is on the same album (e.g. Full Suite vs. Radio Edit)
 * @property {boolean} isSameMasterIsrc - Whether this entry shares the exact same ISRC code as the source track
 * @property {string} sharedMasterLabel - Plain-English explanation when a compilation or re-issue shares the exact same audio recording as another album in the song family (e.g. `"Same Audio as 1987 Electric Color"`)
 * @property {string} deepLinkQuery - Query parameter value for `?track=...`
 */

/**
 * Finds all related recordings and alternate versions of a given song across the
 * Engine Room Records catalog (`allAlbums`), sorted in chronological order.
 *
 * Matches:
 * - Studio originals vs. Live concert performances (*Electric Color*, *Midnight Drivers*, *Our Own Frequency*, etc.)
 * - Early demos, acoustic sketches, warehouse tapes, and rejected mixes (*Neon Hearts*, *Empty Arenas*, *The Promise*, *Atmosphere*)
 * - Full Suites vs. Radio Edits (*Escape Velocity (Ad Astra)*)
 * - Cosmic Tidal Lock Mixes (*Starfield Calibration*) and Family Mixes (*Upon This Winter's Night*)
 * - Cross-band shared songs (*The Flight Path* across Crimson Node and The Stardust Engine)
 *
 * @param {Track | any} track - The reference track (from an Album page or `player.currentTrack`)
 * @param {Album | string | null | undefined} [currentAlbumOrSlug] - The parent album object or `albumSlug`
 * @param {Album[]} [catalog=allAlbums]
 * @returns {RelatedSongEntry[]}
 */
export function getRelatedSongs(track, currentAlbumOrSlug = null, catalog = allAlbums) {
	if (!track || !track.title) return [];

	const currentAlbumSlug =
		typeof currentAlbumOrSlug === 'string'
			? currentAlbumOrSlug
			: currentAlbumOrSlug?.slug || track.albumSlug || '';
	const currentArtistSlug =
		(typeof currentAlbumOrSlug === 'object' && currentAlbumOrSlug?.artistSlug) ||
		track.artistSlug ||
		'';

	const familyKey = getSongFamilyKey(track.title, currentArtistSlug);
	if (!familyKey) return [];

	const currentTrackId = track.id || '';
	const currentIsrc = (track.isrc || '').trim().toUpperCase();

	// First pass across the entire song family (including the reference track's album)
	// so we can identify the earliest canonical source album for any shared ISRC / recording.
	/** @type {Map<string, { albumSlug: string, albumTitle: string, releaseYear: string, trackId: string }>} */
	const canonicalSourceByIsrc = new Map();

	/** @type {Array<{ album: Album, candidate: Track, releaseYear: string, isComp: number, sortDate: string }>} */
	const allFamilyInstances = [];

	for (const album of catalog) {
		for (const candidate of album.tracks) {
			if (getSongFamilyKey(candidate.title, album.artistSlug) !== familyKey) continue;
			const rawYear = (album.temporalCoverage || album.year || '').slice(0, 4);
			allFamilyInstances.push({
				album,
				candidate,
				releaseYear: rawYear || album.year || '',
				isComp: album.albumType === 'box-set' ? 2 : album.albumType === 'compilation' ? 1 : 0,
				sortDate: album.temporalCoverage || album.year || '9999'
			});
		}
	}

	allFamilyInstances.sort((a, b) => {
		if (a.isComp !== b.isComp) return a.isComp - b.isComp;
		if (a.sortDate !== b.sortDate) return a.sortDate.localeCompare(b.sortDate);
		return a.album.slug.localeCompare(b.album.slug);
	});

	for (const inst of allFamilyInstances) {
		const isrc = (inst.candidate.isrc || '').trim().toUpperCase();
		if (isrc && !canonicalSourceByIsrc.has(isrc)) {
			canonicalSourceByIsrc.set(isrc, {
				albumSlug: inst.album.slug,
				albumTitle: inst.album.title,
				releaseYear: inst.releaseYear,
				trackId: inst.candidate.id
			});
		}
	}

	/** @type {RelatedSongEntry[]} */
	const results = [];

	for (const album of catalog) {
		for (const candidate of album.tracks) {
			// Skip the exact same track instance on the exact same album
			if (album.slug === currentAlbumSlug && candidate.id === currentTrackId) {
				continue;
			}

			const candidateFamilyKey = getSongFamilyKey(candidate.title, album.artistSlug);
			if (candidateFamilyKey !== familyKey) continue;

			const candidateIsrc = (candidate.isrc || '').trim().toUpperCase();
			const isSameMasterIsrc = Boolean(
				currentIsrc && candidateIsrc && currentIsrc === candidateIsrc
			);
			const isSameAlbum = Boolean(currentAlbumSlug && album.slug === currentAlbumSlug);
			const rawYear = (album.temporalCoverage || album.year || '').slice(0, 4);

			let sharedMasterLabel = '';
			if (candidateIsrc) {
				const canonical = canonicalSourceByIsrc.get(candidateIsrc);
				if (
					canonical &&
					(canonical.albumSlug !== album.slug || canonical.trackId !== candidate.id)
				) {
					sharedMasterLabel = `Same Audio as ${canonical.releaseYear} ${canonical.albumTitle}`;
				} else if (isSameMasterIsrc) {
					sharedMasterLabel = `Same Audio as This Album`;
				}
			}

			results.push({
				key: `${album.slug}::${candidate.id}`,
				track: candidate,
				album,
				playerTrack: formatSingleTrackForPlayer(candidate, album),
				versionLabel: describeTrackVersion(candidate, album),
				releaseYear: rawYear || album.year || '',
				isSameAlbum,
				isSameMasterIsrc,
				sharedMasterLabel,
				deepLinkQuery: candidate.fileName || candidate.id
			});
		}
	}

	// Sort chronologically by in-universe date (`temporalCoverage || year`), then album type, then disc/track
	results.sort((a, b) => {
		const dateA = a.album.temporalCoverage || a.album.year || '9999';
		const dateB = b.album.temporalCoverage || b.album.year || '9999';
		if (dateA !== dateB) return dateA.localeCompare(dateB);
		if (a.album.slug !== b.album.slug) return a.album.slug.localeCompare(b.album.slug);
		if ((a.track.disc || 1) !== (b.track.disc || 1)) {
			return (a.track.disc || 1) - (b.track.disc || 1);
		}
		return (a.track.track || 1) - (b.track.track || 1);
	});

	return results;
}

/**
 * Builds a chronological playback queue of all distinct playable recordings in a
 * song's family (including the reference track and all playable alternate versions),
 * deduplicating identical audio streams/ISRCs so listeners can compare every
 * distinct version back-to-back.
 *
 * @param {Track | any} referenceTrack
 * @param {Album | string | null | undefined} [currentAlbumOrSlug]
 * @param {Album[]} [catalog=allAlbums]
 * @returns {{ queue: any[], startIndex: number }}
 */
export function buildSongFamilyComparisonQueue(
	referenceTrack,
	currentAlbumOrSlug = null,
	catalog = allAlbums
) {
	if (!referenceTrack || !referenceTrack.title) {
		return { queue: [], startIndex: 0 };
	}

	const currentAlbumSlug =
		typeof currentAlbumOrSlug === 'string'
			? currentAlbumOrSlug
			: currentAlbumOrSlug?.slug || referenceTrack.albumSlug || '';
	const currentArtistSlug =
		(typeof currentAlbumOrSlug === 'object' && currentAlbumOrSlug?.artistSlug) ||
		referenceTrack.artistSlug ||
		'';

	const familyKey = getSongFamilyKey(referenceTrack.title, currentArtistSlug);
	if (!familyKey) return { queue: [], startIndex: 0 };

	/** @type {Array<{ album: Album, track: Track, playerTrack: any }>} */
	const allPlayableMatches = [];

	for (const album of catalog) {
		for (const candidate of album.tracks) {
			if (!candidate.isPlayable || !candidate.audioUrl) continue;
			if (getSongFamilyKey(candidate.title, album.artistSlug) !== familyKey) continue;
			allPlayableMatches.push({
				album,
				track: candidate,
				playerTrack: formatSingleTrackForPlayer(candidate, album)
			});
		}
	}

	// Sort so studio/live albums take precedence over compilation re-inclusions for identical ISRCs,
	// then sort chronologically by release date.
	allPlayableMatches.sort((a, b) => {
		const dateA = a.album.temporalCoverage || a.album.year || '9999';
		const dateB = b.album.temporalCoverage || b.album.year || '9999';
		if (dateA !== dateB) return dateA.localeCompare(dateB);
		const compA = a.album.albumType === 'box-set' ? 2 : a.album.albumType === 'compilation' ? 1 : 0;
		const compB = b.album.albumType === 'box-set' ? 2 : b.album.albumType === 'compilation' ? 1 : 0;
		if (compA !== compB) return compA - compB;
		if ((a.track.disc || 1) !== (b.track.disc || 1)) {
			return (a.track.disc || 1) - (b.track.disc || 1);
		}
		return (a.track.track || 1) - (b.track.track || 1);
	});

	// Deduplicate by ISRC (or audioUrl if ISRC is empty), while respecting the exact album card the user clicked from
	/** @type {Map<string, number>} */
	const seenRecordingIndices = new Map();
	/** @type {any[]} */
	const deduplicatedQueue = [];

	for (const item of allPlayableMatches) {
		const isrcKey = (item.track.isrc || '').trim().toUpperCase();
		const dedupeKey = isrcKey || item.track.audioUrl;
		const isExactRequestedItem =
			item.album.slug === currentAlbumSlug && item.track.id === referenceTrack.id;

		if (dedupeKey && seenRecordingIndices.has(dedupeKey)) {
			// If the user explicitly clicked Play on this specific compilation/re-issue card,
			// swap its album metadata into that slot so the active card matches what they clicked.
			if (isExactRequestedItem) {
				const existingIdx = seenRecordingIndices.get(dedupeKey);
				if (existingIdx !== undefined) {
					deduplicatedQueue[existingIdx] = item.playerTrack;
				}
			}
			continue;
		}
		if (dedupeKey) seenRecordingIndices.set(dedupeKey, deduplicatedQueue.length);
		deduplicatedQueue.push(item.playerTrack);
	}

	const refIsrc = (referenceTrack.isrc || '').trim().toUpperCase();
	let startIndex = deduplicatedQueue.findIndex(
		(q) =>
			(q.albumSlug === currentAlbumSlug && q.id === referenceTrack.id) ||
			(refIsrc && (q.isrc || '').trim().toUpperCase() === refIsrc)
	);
	if (startIndex < 0) startIndex = 0;

	return {
		queue: deduplicatedQueue,
		startIndex
	};
}

/**
 * Client-side StardustParsedown fallback formatter for raw Markdown strings
 * (`loreNote` or `lyrics`) in case a track object was constructed or mutated
 * at runtime (e.g., in `/studio`) without a pre-compiled `loreNoteHtml` or
 * `lyricsHtml` from `stardust-parsedown.php`.
 *
 * @param {string | undefined | null} rawMarkdown
 * @returns {string}
 */
export function formatStardustMarkdown(rawMarkdown) {
	const raw = String(rawMarkdown || '').trim();
	if (!raw) return '';

	/** @param {string} str */
	const escapeHtml = (str) =>
		str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

	/** @param {string} text */
	const formatInline = (text) => {
		let s = escapeHtml(text);
		s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
		s = s.replace(
			/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g,
			'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
		);
		s = s.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
		s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
		s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
		s = s.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
		s = s.replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:;]|$)/g, '$1<em>$2</em>');
		return s;
	};

	const blocks = raw.replace(/\r\n/g, '\n').split(/\n{2,}/);
	const htmlBlocks = blocks.map((block) => {
		const lines = block.split('\n');
		if (lines.every((l) => /^\s*\d+\.\s+/.test(l))) {
			const items = lines
				.map((l) => `<li>${formatInline(l.replace(/^\s*\d+\.\s+/, ''))}</li>`)
				.join('\n');
			return `<ol>\n${items}\n</ol>`;
		}
		if (lines.every((l) => /^\s*[-*]\s+/.test(l))) {
			const items = lines
				.map((l) => `<li>${formatInline(l.replace(/^\s*[-*]\s+/, ''))}</li>`)
				.join('\n');
			return `<ul>\n${items}\n</ul>`;
		}
		return `<p>${lines.map(formatInline).join('<br />\n')}</p>`;
	});

	return htmlBlocks.join('\n');
}

/**
 * Selects up to `maxCount` representative featured songs for an Artist Hub
 * (`/[artist]`), prioritizing playable studio songs with rich lore/lyrics and
 * high legacy tiers (`Smash`, `Anthem`, `Classic`, `Masterpiece`) across the
 * artist's albums so crawlers and listeners get immediate entry points into
 * canonical track pages.
 *
 * @param {string} artistSlug
 * @param {Album[]} [catalog=allAlbums]
 * @param {number} [maxCount=8]
 * @returns {Array<{ track: Track, album: Album }>}
 */
export function getFeaturedTracksForArtist(artistSlug, catalog = allAlbums, maxCount = 8) {
	const artistAlbums = catalog.filter((a) => a.artistSlug === artistSlug);
	/** @type {Array<{ track: Track, album: Album, score: number }>} */
	const candidates = [];

	for (const album of artistAlbums) {
		for (const track of album.tracks || []) {
			if (!track.slug) continue;
			let score = 0;
			if (track.isPlayable) score += 50;
			if (album.albumType === 'studio' || album.albumType === 'soundtrack') score += 20;
			else if (album.albumType === 'live') score += 12;
			if (Array.isArray(track.stageMedia) && track.stageMedia.length > 0) score += 22;
			if (track.loreNote) score += 15;
			if (track.lyrics) score += 10;
			const tier = (track.legacyTier || '').toLowerCase();
			if (tier.includes('smash') || tier.includes('masterpiece') || tier.includes('magnum opus'))
				score += 25;
			else if (tier.includes('anthem') || tier.includes('classic') || tier.includes('favorite'))
				score += 15;
			if (track.track === 1) score += 5;
			candidates.push({ track, album, score });
		}
	}

	candidates.sort((a, b) => {
		if (b.score !== a.score) return b.score - a.score;
		return a.album.slug.localeCompare(b.album.slug);
	});

	// Spread featured tracks across distinct albums first before taking second picks
	/** @type {Array<{ track: Track, album: Album }>} */
	const selected = [];
	/** @type {Set<string>} */
	const usedAlbumSlugs = new Set();
	/** @type {Set<string>} */
	const usedTrackIds = new Set();

	for (const item of candidates) {
		if (selected.length >= maxCount) break;
		if (!usedAlbumSlugs.has(item.album.slug)) {
			usedAlbumSlugs.add(item.album.slug);
			usedTrackIds.add(item.track.id);
			selected.push({ track: item.track, album: item.album });
		}
	}
	for (const item of candidates) {
		if (selected.length >= maxCount) break;
		if (!usedTrackIds.has(item.track.id)) {
			usedTrackIds.add(item.track.id);
			selected.push({ track: item.track, album: item.album });
		}
	}

	return selected;
}

/**
 * Returns chronological previous and next releases within the same artist's
 * discography for contextual album-to-album navigation.
 *
 * @param {Album} album
 * @param {Album[]} [catalog=allAlbums]
 * @returns {{ prevAlbum: Album | null, nextAlbum: Album | null, previous: Album | null, next: Album | null }}
 */
export function getAdjacentArtistReleases(album, catalog = allAlbums) {
	const viewingSecondary = isSecondaryAlbumEdition(album, catalog);
	const artistAlbums = catalog
		.filter(
			(a) =>
				a.artistSlug === album.artistSlug &&
				(viewingSecondary || a.slug === album.slug || !isSecondaryAlbumEdition(a, catalog))
		)
		.sort((a, b) => {
			const da = a.temporalCoverage || a.year || '9999';
			const db = b.temporalCoverage || b.year || '9999';
			if (da !== db) return da.localeCompare(db);
			return a.slug.localeCompare(b.slug);
		});
	const idx = artistAlbums.findIndex((a) => a.slug === album.slug);
	if (idx === -1) {
		return { prevAlbum: null, nextAlbum: null, previous: null, next: null };
	}
	const prevAlbum = idx > 0 ? artistAlbums[idx - 1] : null;
	const nextAlbum = idx < artistAlbums.length - 1 ? artistAlbums[idx + 1] : null;
	return {
		prevAlbum,
		nextAlbum,
		previous: prevAlbum,
		next: nextAlbum
	};
}

/**
 * Finds other releases across the Engine Room Records catalog from the same or
 * closest narrative era (`year` within +/- 6 years, preferring cross-band peers)
 * for the "Appears in the Same Narrative Era" discovery module.
 *
 * @param {Album} album
 * @param {Album[] | number} [catalogOrMaxCount=allAlbums]
 * @param {number} [maxCount=4]
 * @returns {Album[]}
 */
export function getSameNarrativeEraAlbums(album, catalogOrMaxCount = allAlbums, maxCount = 4) {
	const catalog = Array.isArray(catalogOrMaxCount) ? catalogOrMaxCount : allAlbums;
	const limit = typeof catalogOrMaxCount === 'number' ? catalogOrMaxCount : maxCount;
	const targetYear = parseInt(album.year || '2000', 10) || 2000;
	return catalog
		.filter((a) => a.id !== album.id)
		.map((a) => {
			const yr = parseInt(a.year || '2000', 10) || 2000;
			const diff = Math.abs(yr - targetYear);
			const crossBandBonus = a.artistSlug !== album.artistSlug ? -0.5 : 0;
			return { album: a, distance: diff + crossBandBonus, rawDiff: diff };
		})
		.filter((item) => item.rawDiff <= 6)
		.sort((a, b) => {
			if (a.distance !== b.distance) return a.distance - b.distance;
			return a.album.title.localeCompare(b.album.title);
		})
		.slice(0, limit)
		.map((item) => item.album);
}

/**
 * Returns other Engine Room Records artists sorted by genre affinity for
 * cross-roster internal linking on Artist Hub and Album pages.
 *
 * @param {string} currentArtistSlug
 * @param {number} [maxCount=4]
 * @returns {ArtistSummary[]}
 */
export function getRelatedArtists(currentArtistSlug, maxCount = 4) {
	const current = allArtists.find((a) => a.slug === currentArtistSlug);
	const currentTokens = new Set(
		(current?.genres || [])
			.join(' ')
			.toLowerCase()
			.split(/[^a-z0-9]+/)
			.filter((w) => w.length > 2)
	);

	return allArtists
		.filter((a) => a.slug !== currentArtistSlug)
		.map((candidate) => {
			const tokens = candidate.genres
				.join(' ')
				.toLowerCase()
				.split(/[^a-z0-9]+/)
				.filter((w) => w.length > 2);
			let overlap = 0;
			for (const t of tokens) {
				if (currentTokens.has(t)) overlap += 1;
			}
			return { candidate, overlap };
		})
		.sort((a, b) => {
			if (b.overlap !== a.overlap) return b.overlap - a.overlap;
			return b.candidate.albumCount - a.candidate.albumCount;
		})
		.slice(0, maxCount)
		.map((x) => x.candidate);
}

/**
 * Canonical flagship Story Cinema showcase slideshows for each Story Cinema band
 * on Engine Room Records. Used across the Home centerpiece (`/`) and individual
 * Artist Hub pages (`/[artist]`) so each band's signature widescreen slideshow
 * is spotlighted consistently:
 *   - Crimson Node        -> "The Illusion: Syntax Error" (2002-crimson-node)
 *   - The Stardust Engine -> "From Blueprints to the Stars: The U.S.S. Ad Astra Story Cinema" (5-Chapter Movie)
 *   - The Paper Wall      -> "Airside Sanctuary" (2001-static-and-silence-book-2)
 *   - Mana Canvas         -> "Ocea's Theme" (1992-runebreaker-ost)
 *
 * @type {Record<string, {
 *   artistSlug: string,
 *   albumSlug: string,
 *   fileName: string,
 *   defaultSceneIdx: number,
 *   pillLabel: string,
 *   bookLabel: string,
 *   bookSlug: string,
 *   playlistSlug?: string,
 *   showcaseTitle?: string,
 *   showcaseBadge?: string,
 *   showcaseDescription?: string
 * }>}
 */
export const ARTIST_STORY_CINEMA_SHOWCASES = {
	'crimson-node': {
		artistSlug: 'crimson-node',
		albumSlug: '2002-crimson-node',
		fileName: '1-04-the-illusion-syntax-error',
		defaultSceneIdx: 16,
		pillLabel: 'Crimson Node • Syntax Error',
		bookLabel: 'Crimson Node',
		bookSlug: 'crimson-node'
	},
	'the-stardust-engine': {
		artistSlug: 'the-stardust-engine',
		albumSlug: '2007-lost-sounds',
		fileName: '1-01-the-stardust-engine-alternate',
		defaultSceneIdx: 0,
		playlistSlug: 'ad-astra-evolution',
		showcaseTitle: 'From Blueprints to the Stars: The U.S.S. Ad Astra Story Cinema™',
		showcaseBadge: '5-Chapter Story Cinema™ Feature • 42:09',
		showcaseDescription:
			"Experience the complete five-chapter starship evolution as one continuous Story Cinema™ feature—starting at the very beginning in autumn 1986 around Aunt Martha's Progress Street basement blueprints, climbing through Draft 1 (X-1 Stardust) and Draft 2 (X-2 Stardust), retrofitting the final U.S.S. Ad Astra for Ryan's manual wheelchair in Escape Velocity, and welcoming 65,000 Forger Nation fans aboard the stadium flagship U.S.S. Aethelgard.",
		pillLabel: 'The Stardust Engine • U.S.S. Ad Astra (5 Chapters)',
		bookLabel: 'Escape Velocity: Ad Astra',
		bookSlug: 'ad-astra'
	}
};

/**
 * Resolves a band's flagship Story Cinema showcase album, track, and scene array
 * for rendering on `/[artist]` profile pages (or returns `null` if the band does
 * not yet have a Story Cinema showcase).
 *
 * @param {string} artistSlug
 * @param {Album[]} [catalog=allAlbums]
 * @returns {{
 *   definition: typeof ARTIST_STORY_CINEMA_SHOWCASES[string],
 *   album: Album,
 *   track: Track,
 *   defaultSceneIdx: number
 * } | null}
 */
export function getArtistShowcaseSlideshow(artistSlug, catalog = allAlbums) {
	const def = ARTIST_STORY_CINEMA_SHOWCASES[artistSlug];
	if (!def) return null;
	const album = catalog.find((a) => a.artistSlug === def.artistSlug && a.slug === def.albumSlug);
	if (!album) return null;
	const track = (album.tracks || []).find(
		(t) => t.fileName === def.fileName && Array.isArray(t.stageMedia) && t.stageMedia.length > 0
	);
	if (!track) return null;
	return {
		definition: def,
		album,
		track,
		defaultSceneIdx: Math.min(
			Math.max(0, def.defaultSceneIdx || 0),
			Math.max(0, (track.stageMedia || []).length - 1)
		)
	};
}

/**
 * @typedef {Object} MusicVideoEdition
 * @property {string} id - Edition slug (`''` for single-edition videos, or `track.stageShows[].id` such as `'apex-1987-vhs-4x3'`).
 * @property {string} label - Full display title of this video edition.
 * @property {string} shortLabel - Compact badge label from `tracks.json`.
 * @property {string} pillLabel - Crisp edition-switcher button label with trailing `(N Pages)` stripped.
 * @property {string} description - Plain-English summary of this video cut.
 * @property {string} aspect - Display aspect ratio (`'16:9'` or `'4:3'`).
 * @property {number} sceneCount - Number of illustrated scenes/frames in this video edition.
 * @property {string} thumbnailUrl - 16:9 scene still URL (preferring `ogHero: true`) for crisp video cards.
 * @property {string} stagePath - Relative Engine Room path opening straight into full-screen video playback.
 * @property {Array<any>} media - Normalized `stageMedia` scene array for this edition.
 */

/**
 * @typedef {Object} MusicVideoEntry
 * @property {string} key - Deduplicated recording key (uppercase ISRC, or `${album.slug}::${track.id}`).
 * @property {Track} track - Canonical track object.
 * @property {Album} album - Canonical parent album (studio/live/soundtrack prioritized over compilations).
 * @property {string} artist - Display artist name.
 * @property {string} artistSlug - URL-safe artist slug.
 * @property {string | null} artistLogo - Band emblem URL.
 * @property {string} title - Song title.
 * @property {string} versionLabel - Optional mix/live/demo subtitle (empty for standard studio tracks).
 * @property {string} year - 4-digit narrative release year.
 * @property {string} sortDate - Full `temporalCoverage || year` string for chronological sorting.
 * @property {string} duration - Formatted `m:ss` duration string.
 * @property {number} durationSeconds - Integer duration in seconds.
 * @property {boolean} hasSyncedLyrics - `true` when synchronized sing-along lyrics are attached.
 * @property {boolean} isLive - `true` when recorded on a live concert album or tagged as live.
 * @property {boolean} isBehindTheScenes - `true` when this entry is an archival Behind-the-Scenes Documentary Feature.
 * @property {string} [storyCinemaSubtitle] - Optional documentary or feature subtitle.
 * @property {string} [storyCinemaDescription] - Optional documentary or presentation summary.
 * @property {boolean} hasRetroVhs - `true` when at least one edition uses `4:3` VHS presentation.
 * @property {boolean} isWorkInProgress - `true` when the presentation is an active Work-in-Progress screening.
 * @property {string} songPath - Relative Song Page path (`/[artist]/[album]/[track]`).
 * @property {MusicVideoEdition[]} editions - All available Music Video editions (`1` or `2+` cuts).
 * @property {Array<{ albumTitle: string, albumSlug: string, year: string }>} alsoAppearsOn - Other albums sharing this exact recording ISRC.
 * @property {any} playerTrack - Pre-formatted player queue item ready for `player.launchStoryCinemaQueue(...)`.
 */

/**
 * Strips trailing page/scene count parentheticals (e.g., `" (7 Pages)"`) from an
 * edition's `shortLabel` so edition switcher pills stay concise and scannable.
 *
 * @param {string} rawLabel
 * @returns {string}
 */
export function cleanVideoEditionPillLabel(rawLabel) {
	return String(rawLabel || 'Story Cinema')
		.replace(/\s*\(\d+\s*(?:pages?|scenes?)\)\s*$/i, '')
		.trim();
}

/**
 * Selects the best representative 16:9 scene still from a video edition's `media`
 * array (preferring a frame marked `ogHero: true`, or frame 2 when frame 1 is a
 * studio introduction card, before falling back to frame 1 or album artwork).
 *
 * @param {Array<any>} media
 * @param {Track | any} track
 * @param {Album | any} album
 * @returns {string}
 */
function pickMusicVideoThumbnail(media, track, album) {
	const normalizeImg = (/** @type {string | undefined | null} */ raw) => {
		const s = String(raw || '').trim();
		if (!s) return '';
		if (s.startsWith('/raggiesoft-books/') || s.startsWith('/engine-room-records/')) {
			return `https://assets.raggiesoft.com${s}`;
		}
		return s;
	};

	if (Array.isArray(media) && media.length > 0) {
		const hero = media.find((m) => m && m.ogHero && (m.poster || m.src));
		if (hero) {
			return normalizeImg(hero.poster || hero.src);
		}
		// If frame 0 is a studio intro plate and frame 1 exists, frame 1 showcases the era artwork
		if (
			media.length > 1 &&
			String(media[0]?.src || '').includes('studio-intro') &&
			(media[1]?.poster || media[1]?.src)
		) {
			return normalizeImg(media[1].poster || media[1].src);
		}
		const first = media[0];
		if (first && (first.poster || first.src)) {
			return normalizeImg(first.poster || first.src);
		}
	}
	return normalizeImg(track?.socialPreview || album?.socialPreview || album?.artwork || '');
}

/**
 * Collects every playable Music Video across the Engine Room Records catalog,
 * deduplicating identical recording ISRCs across studio albums and compilations
 * while preserving every distinct Music Video edition (`track.stageShows`) on
 * multi-video songs (such as *"The Stardust Engine"*, *"Electric Color"*,
 * *"Light Up the Night"*, and *"Brother's Keeper"*).
 *
 * @param {Album[]} [catalog=allAlbums]
 * @returns {MusicVideoEntry[]}
 */
export function getMusicVideos(catalog = allAlbums) {
	// Rank releases so original studio/single/live albums win ISRC deduplication
	// ahead of compilation re-appearances (and 1996/1997 Ad Astra releases win ahead
	// of 1995's raw Warehouse Tapes demo archival album for QZTB62697616).
	const rankedAlbums = [...catalog].sort((a, b) => {
		const rankAlbum = (/** @type {Album} */ alb) => {
			if (alb.albumType === 'box-set') return 3;
			if (alb.albumType === 'compilation') return 2;
			if (alb.slug === '1995-the-warehouse-tapes') return 1;
			return 0;
		};
		const rA = rankAlbum(a);
		const rB = rankAlbum(b);
		if (rA !== rB) return rA - rB;
		const dA = a.temporalCoverage || a.year || '9999';
		const dB = b.temporalCoverage || b.year || '9999';
		if (dA !== dB) return dA.localeCompare(dB);
		return a.slug.localeCompare(b.slug);
	});

	/** @type {Map<string, MusicVideoEntry>} */
	const videoByKey = new Map();

	for (const album of rankedAlbums) {
		for (const track of album.tracks || []) {
			if (!track.isPlayable || !track.audioUrl) continue;
			if (!Array.isArray(track.stageMedia) || track.stageMedia.length === 0) continue;

			const cleanIsrc = String(track.isrc || '')
				.trim()
				.toUpperCase();
			const dedupeKey = cleanIsrc || `${album.slug}::${track.id}`;
			const albumYear = String(album.temporalCoverage || album.year || '').slice(0, 4);

			const existing = videoByKey.get(dedupeKey);
			if (existing) {
				if (
					existing.album.slug !== album.slug &&
					!existing.alsoAppearsOn.some((x) => x.albumSlug === album.slug)
				) {
					existing.alsoAppearsOn.push({
						albumTitle: album.title,
						albumSlug: album.slug,
						year: albumYear || album.year || ''
					});
				}
				// If a later album entry carries multi-show `stageShows` that the earlier one lacked, adopt them
				if (
					existing.editions.length <= 1 &&
					Array.isArray(track.stageShows) &&
					track.stageShows.length > 1
				) {
					existing.editions = track.stageShows.map((show) => ({
						id: show.id,
						label: show.label || show.shortLabel || 'Story Cinema',
						shortLabel: show.shortLabel || show.label || 'Story Cinema',
						pillLabel: cleanVideoEditionPillLabel(show.shortLabel || show.label),
						description: show.description || '',
						aspect: String(show.aspect || track.stageAspect || '16:9').trim(),
						sceneCount: Array.isArray(show.media) ? show.media.length : 0,
						thumbnailUrl:
							show.socialPreview || pickMusicVideoThumbnail(show.media, track, existing.album),
						stagePath: `/${existing.artistSlug}/${existing.album.slug}/${existing.track.slug}/${show.id}`,
						media: Array.isArray(show.media) ? show.media : existing.track.stageMedia || []
					}));
					existing.hasRetroVhs = existing.editions.some((e) => e.aspect === '4:3');
				}
				continue;
			}

			const songPath = `/${album.artistSlug}/${album.slug}/${track.slug}`;
			const rawVersion = describeTrackVersion(track, album);
			const genericVersionLabels = new Set([
				'Studio Recording',
				'Live Concert Recording',
				'Anthology / Compilation',
				'Soundtrack Recording'
			]);
			const versionLabel =
				track.version || (!genericVersionLabels.has(rawVersion) ? rawVersion : '');

			const isBehindTheScenes = Boolean(track.storyCinemaFormat === 'behind-the-scenes');

			/** @type {MusicVideoEdition[]} */
			const editions =
				Array.isArray(track.stageShows) && track.stageShows.length > 1
					? track.stageShows.map((show) => ({
							id: show.id,
							label: show.label || show.shortLabel || 'Story Cinema',
							shortLabel: show.shortLabel || show.label || 'Story Cinema',
							pillLabel: cleanVideoEditionPillLabel(show.shortLabel || show.label),
							description: show.description || '',
							aspect: String(show.aspect || track.stageAspect || '16:9').trim(),
							sceneCount: Array.isArray(show.media) ? show.media.length : 0,
							thumbnailUrl: show.socialPreview || pickMusicVideoThumbnail(show.media, track, album),
							stagePath: `${songPath}/${show.id}`,
							media: Array.isArray(show.media) ? show.media : track.stageMedia || []
						}))
					: [
							{
								id: '',
								label: isBehindTheScenes
									? track.storyCinemaSubtitle || 'Behind-the-Scenes Documentary Feature'
									: 'Official Story Cinema',
								shortLabel: isBehindTheScenes ? 'Behind the Scenes' : 'Story Cinema',
								pillLabel: isBehindTheScenes ? 'Behind the Scenes' : 'Story Cinema',
								description: track.storyCinemaDescription || '',
								aspect: String(track.stageAspect || '16:9').trim(),
								sceneCount: track.stageMedia.length,
								thumbnailUrl:
									track.socialPreview || pickMusicVideoThumbnail(track.stageMedia, track, album),
								stagePath: `${songPath}?stage=1`,
								media: track.stageMedia
							}
						];

			const isLive =
				album.albumType === 'live' ||
				/\blive\b/i.test(`${track.title || ''} ${track.version || ''}`);

			videoByKey.set(dedupeKey, {
				key: dedupeKey,
				track,
				album,
				artist: album.artist,
				artistSlug: album.artistSlug,
				artistLogo: album.artistLogo || null,
				title: track.title,
				versionLabel,
				year: albumYear || album.year || '',
				sortDate: album.temporalCoverage || album.year || '9999',
				duration: track.duration || '0:00',
				durationSeconds: parseDurationToSeconds(track.duration),
				hasSyncedLyrics: Boolean(track.vttUrl),
				isLive,
				isBehindTheScenes,
				storyCinemaSubtitle: track.storyCinemaSubtitle || '',
				storyCinemaDescription: track.storyCinemaDescription || '',
				hasRetroVhs: editions.some((e) => e.aspect === '4:3'),
				isWorkInProgress: Boolean(track.storyCinemaWip),
				songPath,
				editions,
				alsoAppearsOn: [],
				playerTrack: formatSingleTrackForPlayer(track, album)
			});
		}
	}

	// Return all unique Music Videos sorted chronologically in narrative timeline order
	return Array.from(videoByKey.values()).sort((a, b) => {
		if (a.sortDate !== b.sortDate) return a.sortDate.localeCompare(b.sortDate);
		if (a.album.slug !== b.album.slug) return a.album.slug.localeCompare(b.album.slug);
		if ((a.track.disc || 1) !== (b.track.disc || 1)) {
			return (a.track.disc || 1) - (b.track.disc || 1);
		}
		return (a.track.track || 1) - (b.track.track || 1);
	});
}

/**
 * Returns all playable Music Videos for a single band (`artistSlug`), sorted in
 * chronological story order, with a companion `featuredFirst` helper order
 * available to callers when highlighting multi-edition and signature longform videos.
 *
 * @param {string} artistSlug
 * @param {Album[]} [catalog=allAlbums]
 * @returns {MusicVideoEntry[]}
 */
export function getMusicVideosByArtist(artistSlug, catalog = allAlbums) {
	return getMusicVideos(catalog).filter((v) => v.artistSlug === artistSlug);
}

/**
 * Hydrates a `MusicVideoEntry` into a player queue track object pinned to a
 * specific video edition (`editionId`, e.g., `'apex-1987-vhs-4x3'`, `'1990-35mm-film'`,
 * or `'ad-astra-draft-1'`) so `player.launchStoryCinemaQueue(...)` opens full-screen
 * playback straight into that exact video cut and aspect ratio!
 *
 * @param {MusicVideoEntry} videoEntry
 * @param {string} [editionId='']
 * @returns {any}
 */
export function buildMusicVideoQueueItem(videoEntry, editionId = '') {
	const base = { ...videoEntry.playerTrack };
	const desiredId = String(editionId || '').trim();
	if (videoEntry.editions.length > 1) {
		const matched = videoEntry.editions.find((e) => e.id === desiredId) || videoEntry.editions[0];
		if (matched) {
			base.activeStageShowId = matched.id;
			base.stageMedia = matched.media;
			base.stageAspect = matched.aspect || base.stageAspect || '16:9';
		}
	}
	return base;
}

/**
 * Regular expression matching trailing album-edition qualifiers inside `(...)` or `[...]`
 * (for example, `"(Deluxe Edition)"`, `"(20th Anniversary Edition)"`, `"(Remastered)"`,
 * `"(Acoustic Edition)"`, `"(Expanded Edition)"`, `"(Super Deluxe)"`, `"(Director's Cut)"`).
 * Deliberately excludes `"Live"` and `"Book 1 / Book I / Vol. 1"` so standalone live
 * concert albums and multi-volume rock operas never falsely merge into one edition family!
 */
function getAlbumVariantParenRegex() {
	return /\s*(?:\(|\[)\s*(?:(?:\d+(?:st|nd|rd|th)\s+)?anniversary(?:\s+(?:deluxe|expanded|remastered|special))?(?:\s+(?:edition|version|reissue|remaster))?|super\s+deluxe(?:\s+(?:edition|version))?|deluxe(?:\s+(?:edition|version))?|expanded(?:\s+(?:edition|version))?|special\s+edition|collector'?s\s+edition|limited\s+edition|ultimate\s+edition|complete\s+edition|archival\s+edition|remaster(?:ed)?(?:\s+\d{4})?|\d{4}\s+remaster(?:ed)?|reissue|restored(?:\s+edition)?|acoustic(?:\s+(?:edition|version|sessions))?|piano\s*(?:&|and)\s*guitar(?:\s+(?:edition|version|sessions))?|unplugged(?:\s+(?:edition|version))?|instrumental(?:\s+(?:edition|version))?|commentary(?:\s+edition)?|director'?s\s+cut|tour\s+edition|bonus\s+track(?:s)?(?:\s+(?:edition|version))?|clean(?:\s+version)?|explicit(?:\s+version)?|mono(?:\s+edition)?|stereo(?:\s+edition)?|international\s+edition|japanese\s+edition|uk\s+edition|us\s+edition)\s*(?:\)|\])\s*$/i;
}

/**
 * Matches the same edition qualifiers when separated by a trailing hyphen, dash, or colon
 * (e.g., `"Electric Color - Deluxe Edition"` or `"Neon Hearts: 20th Anniversary Edition"`).
 */
function getAlbumVariantSeparatorRegex() {
	return /\s*(?:[-–—:]\s*)(?:(?:\d+(?:st|nd|rd|th)\s+)?anniversary(?:\s+(?:deluxe|expanded|remastered|special))?(?:\s+(?:edition|version|reissue|remaster))?|super\s+deluxe(?:\s+(?:edition|version))?|deluxe(?:\s+(?:edition|version))?|expanded(?:\s+(?:edition|version))?|special\s+edition|collector'?s\s+edition|limited\s+edition|ultimate\s+edition|complete\s+edition|archival\s+edition|remaster(?:ed)?(?:\s+\d{4})?|\d{4}\s+remaster(?:ed)?|acoustic(?:\s+(?:edition|version|sessions))?|piano\s*(?:&|and)\s*guitar(?:\s+(?:edition|version|sessions))?|unplugged(?:\s+(?:edition|version))?|instrumental(?:\s+(?:edition|version))?|director'?s\s+cut|tour\s+edition|bonus\s+track(?:s)?(?:\s+(?:edition|version))?)\s*$/i;
}

/**
 * Computes a deterministic, artist-scoped Album Family Key so different editions or
 * variants of the same album by ANY artist (e.g., `"Electric Color"` and
 * `"Electric Color (Deluxe Edition)"`, or any future Remastered / Expanded / Anniversary /
 * Acoustic edition across the catalog) automatically link to each other under
 * Apple Music-style `"Other Versions"`.
 *
 * Developers can also override grouping explicitly in `album.json` via `"albumFamilyId"`.
 *
 * @param {Partial<Album> | null | undefined} album
 * @returns {string}
 */
export function getAlbumFamilyKey(album) {
	if (!album || !album.artistSlug || !album.title) return '';
	const explicitFamily = String(album.albumFamilyId || '')
		.trim()
		.toLowerCase();
	if (explicitFamily) {
		return `${album.artistSlug}::${explicitFamily}`;
	}

	const parenRe = getAlbumVariantParenRegex();
	const sepRe = getAlbumVariantSeparatorRegex();

	// Strip up to 3 stacked trailing edition qualifiers (e.g., "Title (Remastered) (Deluxe Edition)")
	let cleaned = String(album.title).trim();
	for (let pass = 0; pass < 3; pass++) {
		const next = cleaned.replace(parenRe, '').replace(sepRe, '').trim();
		if (next === cleaned || !next) break;
		cleaned = next;
	}

	const slugBase = cleaned
		.toLowerCase()
		.replace(/[’‘']/g, '')
		.replace(/&/g, ' and ')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');

	return slugBase ? `${album.artistSlug}::${slugBase}` : '';
}

/**
 * Returns `true` when `album` carries an expanded-edition qualifier (`Deluxe Edition`,
 * `Super Deluxe`, `Anniversary Edition`, `Expanded Edition`, or `Remastered`) in its
 * title, slug, or `editionLabel`.
 *
 * @param {Partial<Album> | null | undefined} album
 * @returns {boolean}
 */
export function isExpandedEditionAlbum(album) {
	if (!album) return false;
	if (album.albumFamilyId && /^disc\s/i.test(String(album.editionLabel || '').trim())) {
		return false;
	}
	const combined = `${album.title || ''} ${album.editionLabel || ''}`;
	if (
		/\b(?:super\s+deluxe|deluxe|anniversary|expanded|remaster(?:ed)?|restored\s+edition|reissue|(?:acoustic|unplugged|instrumental|commentary)\s+(?:edition|version|sessions)|director'?s\s+cut|(?:special|collector'?s|limited|ultimate|complete|archival|tour)\s+edition|bonus\s+tracks?\s*(?:edition|version)?)\b/i.test(
			combined
		)
	) {
		return true;
	}
	return /-(?:super-deluxe|deluxe|anniversary|expanded|remastered|acoustic|unplugged|instrumental|directors-cut|special|collectors|limited|ultimate|tour)(?:-edition|-version)?$/i.test(
		String(album.slug || '')
	);
}

/**
 * Returns `true` when `album` is a secondary edition that should nest inside its parent
 * or original release's Edition Switcher / "Other Versions" shelf rather than cluttering
 * default Artist, Discography, and Featured album grids:
 *   1. Single-disc concert breakouts (`Disc 1`–`Disc 6` of `Live at the Crucible`).
 *   2. Expanded / Deluxe / Anniversary reissues (`Electric Color (Deluxe Edition)`,
 *      `Neon Hearts (Deluxe Edition)`) whenever the artist's canonical non-expanded
 *      original album exists in `catalog`.
 *
 * @param {Partial<Album> | null | undefined} album
 * @param {Album[]} [catalog=allAlbums]
 * @returns {boolean}
 */
export function isSecondaryAlbumEdition(album, catalog = allAlbums) {
	if (!album) return false;
	if (album.albumFamilyId && /^disc\s/i.test(String(album.editionLabel || '').trim())) {
		return true;
	}
	if (!isExpandedEditionAlbum(album)) {
		return false;
	}
	const famKey = getAlbumFamilyKey(album);
	if (!famKey) return false;
	return (catalog || []).some(
		(other) =>
			other &&
			other.slug !== album.slug &&
			other.artistSlug === album.artistSlug &&
			!(other.albumFamilyId && /^disc\s/i.test(String(other.editionLabel || '').trim())) &&
			!isExpandedEditionAlbum(other) &&
			getAlbumFamilyKey(other) === famKey
	);
}

/**
 * Counts how many distinct disc numbers (`track.disc || 1`) appear on an album's playable tracks
 * (falling back to all tracks only when zero playable tracks exist yet).
 *
 * @param {Partial<Album> | null | undefined} album
 * @returns {number}
 */
function countAlbumDiscs(album) {
	if (!album || !Array.isArray(album.tracks) || album.tracks.length === 0) return 1;
	const playable = album.tracks.filter((t) => Boolean(t && t.isPlayable));
	const source = playable.length > 0 ? playable : album.tracks;
	const discSet = new Set(source.map((t) => Number(t.disc || 1)));
	return Math.max(1, discSet.size);
}

// ============================================================================
// OPTION A PARTIAL-ALBUM PRESENTATION HELPERS (1:1 LOCKSTEP WITH SWIFT & WINDOWS)
// ============================================================================
// Plain-English Teaching Note:
//   In Engine Room Records, several multi-song albums and 6-disc stadium concerts
//   release finished recordings in waves (for example, 1 live single from a 14-song
//   concert, or 24 concert highlights from a planned 69-song box set).
//   To prevent listeners or store reviewers from seeing confusing gaps or unplayable
//   placeholder rows, every platform (Web PWA, iOS/iPadOS/macOS/tvOS/CarPlay/watchOS,
//   and Windows 11) shares these exact Option A helpers:
//     1. `isCompleteRelease(album)` -> `true` strictly when 100% of planned tracks
//        are recorded and streamable today.
//     2. `isPartialRelease(album)` -> `true` when at least 1 song is streamable today
//        while additional planned tracks are still finishing studio production.
//     3. `getReleaseFormatBadgeLabel(album)` -> `"Live Single"`, `"Single"`,
//        `"Live Highlights EP"`, `"Highlights EP"`, `"Concert Highlights"`, or
//        `"Album Preview"` (automatically disappearing once the final track lands!).

/**
 * Resolves the authoritative count of playable recordings on `album`.
 *
 * @param {Partial<Album> | null | undefined} album
 * @returns {number}
 */
export function getPlayableTrackCount(album) {
	if (!album) return 0;
	if (typeof album.playableTrackCount === 'number') return album.playableTrackCount;
	if (Array.isArray(album.tracks)) {
		return album.tracks.filter((t) => Boolean(t && t.isPlayable !== false && t.fileName)).length;
	}
	return 0;
}

/**
 * Defensive fallback guards for albums currently in studio production whose unwritten
 * future tracks are not yet listed in `tracks.json`, ensuring 100% consistency even
 * if an older cached `catalog.json` payload is still in browser storage.
 * @type {Record<string, { minCompleteTracks: number, plannedTracks?: number }>}
 */
const KNOWN_IN_PRODUCTION_ALBUM_GUARDS = {
	'fractured-prisms/1984-1883': { minCompleteTracks: 8 },
	'fractured-prisms/1985-live-at-independence-stadium': { minCompleteTracks: 8 },
	'mana-canvas/1993-runebreaker-live': { minCompleteTracks: 8 },
	'the-arctic-symphony-project/1996-a-symphony-of-snow': { minCompleteTracks: 8 },
	'the-hoshizora-ensemble/1978-voyages-on-the-seto-inland-sea': {
		minCompleteTracks: 8,
		plannedTracks: 8
	}
};

/**
 * Resolves the total planned track count on `album` (playable + upcoming studio tracks).
 *
 * @param {Partial<Album> | null | undefined} album
 * @returns {number}
 */
export function getPlannedTrackCount(album) {
	if (!album) return 0;
	const playable = getPlayableTrackCount(album);
	const key = `${String(album.artistSlug || '').toLowerCase()}/${String(album.slug || '').toLowerCase()}`;
	const guardPlanned = KNOWN_IN_PRODUCTION_ALBUM_GUARDS[key]?.plannedTracks || 0;
	if (typeof album.totalTracksCount === 'number' && album.totalTracksCount > 0) {
		return Math.max(album.totalTracksCount, playable, guardPlanned);
	}
	if (Array.isArray(album.tracks) && album.tracks.length > 0) {
		return Math.max(album.tracks.length, playable, guardPlanned);
	}
	return Math.max(playable, guardPlanned);
}

/**
 * Returns `true` strictly when 100% of planned tracks on `album` are recorded and playable
 * (`playableTrackCount >= totalTracksCount`), `isComplete` is not `false`, and `status` is
 * neither `'in-progress'` nor `'coming-soon'`.
 *
 * @param {Partial<Album> | null | undefined} album
 * @returns {boolean}
 */
export function isCompleteRelease(album) {
	if (!album) return false;
	if (/** @type {any} */ (album).isComplete === false) return false;
	const lowerStatus = String(album.status || '')
		.trim()
		.toLowerCase();
	if (lowerStatus === 'in-progress' || lowerStatus === 'coming-soon') {
		return false;
	}
	const playable = getPlayableTrackCount(album);
	if (playable <= 0) return false;
	const key = `${String(album.artistSlug || '').toLowerCase()}/${String(album.slug || '').toLowerCase()}`;
	const guard = KNOWN_IN_PRODUCTION_ALBUM_GUARDS[key];
	if (guard && /** @type {any} */ (album).isComplete !== true && playable < guard.minCompleteTracks) {
		return false;
	}
	const planned = getPlannedTrackCount(album);
	return planned > 0 ? playable >= planned : true;
}

/**
 * Returns `true` whenever at least 1 song on `album` is playable today while additional
 * planned songs are still finishing studio production (`0 < playable < planned`).
 *
 * @param {Partial<Album> | null | undefined} album
 * @returns {boolean}
 */
export function isPartialRelease(album) {
	return getPlayableTrackCount(album) > 0 && !isCompleteRelease(album);
}

/**
 * Truthful format badge for partially completed releases (`"Live Single"`, `"Single"`,
 * `"Live Highlights EP"`, `"Highlights EP"`, `"Concert Highlights"`, or `"Album Preview"`),
 * automatically clearing to `""` as soon as the final planned song lands on the CDN.
 *
 * @param {Partial<Album> | null | undefined} album
 * @returns {string}
 */
export function getReleaseFormatBadgeLabel(album) {
	if (!isPartialRelease(album)) return '';
	const playable = getPlayableTrackCount(album);
	const isLive = String(album?.albumType || '').toLowerCase() === 'live';
	if (playable === 1) {
		return isLive ? 'Live Single' : 'Single';
	}
	if (playable <= 6) {
		return isLive ? 'Live Highlights EP' : 'Highlights EP';
	}
	return isLive ? 'Concert Highlights' : 'Album Preview';
}

/**
 * Truthful song-count summary (`"13 Songs"` when complete, `"Highlights EP • 5 Songs"` /
 * `"Live Single • 1 Song"` / `"Concert Highlights • 24 Songs"` when partially completed,
 * or `"Upcoming Preview"` when `0` songs are recorded yet).
 *
 * @param {Partial<Album> | null | undefined} album
 * @returns {string}
 */
export function getSongCountSummaryText(album) {
	const playable = getPlayableTrackCount(album);
	if (playable <= 0) {
		return 'Upcoming Album Preview';
	}
	const word = playable === 1 ? 'Song' : 'Songs';
	if (!isPartialRelease(album)) {
		return `${playable} ${word}`;
	}
	return `${getReleaseFormatBadgeLabel(album)} • ${playable} ${word}`;
}

/**
 * Headline for the Option A partial-release notice card on Album Detail screens.
 *
 * @param {Partial<Album> | null | undefined} album
 * @returns {string}
 */
export function getPartialReleaseBannerTitle(album) {
	if (!isPartialRelease(album)) return '';
	const playable = getPlayableTrackCount(album);
	const planned = getPlannedTrackCount(album);
	const badge = getReleaseFormatBadgeLabel(album);
	if (planned > playable) {
		return `${badge} • ${playable} of ${planned} Planned Songs Available Now`;
	}
	const word = playable === 1 ? 'Song' : 'Songs';
	return `${badge} • ${playable} ${word} Available Now`;
}

/**
 * Plain-English consumer explanation shown on partially completed albums so listeners
 * immediately understand why only finished recordings appear in the playable tracklist.
 *
 * @param {Partial<Album> | null | undefined} album
 * @returns {string}
 */
export function getPartialReleaseConsumerNotice(album) {
	if (!isPartialRelease(album)) return '';
	const playable = getPlayableTrackCount(album);
	const planned = getPlannedTrackCount(album);
	const badge = getReleaseFormatBadgeLabel(album);
	if (planned > playable) {
		const remaining = planned - playable;
		if (playable === 1) {
			return `You are listening to an early-release single from a partially completed album. This finished recording is ready to stream today while the remaining ${remaining} ${remaining === 1 ? 'song completes' : 'songs complete'} studio production.`;
		}
		const formatPhrase =
			badge === 'Concert Highlights'
				? 'a concert highlights edition'
				: badge === 'Album Preview'
					? 'an album preview'
					: `a ${badge.toLowerCase()}`;
		return `You are listening to a partially completed album. All ${playable} finished songs listed below are ready to stream today as ${formatPhrase} while the remaining ${remaining} ${remaining === 1 ? 'recording completes' : 'recordings complete'} studio production.`;
	}
	return 'You are listening to an early-release preview of a partially completed album. Every song listed below is finished and ready to stream today while remaining tracks complete studio production.';
}

/**
 * Derives a clear, consumer-friendly edition badge for an `"Other Versions"` card
 * (e.g., `"2-Disc Deluxe Edition"`, `"Original 1987 Release"`, `"7-Disc Box Set"`).
 * When a non-sub-disc candidate is still partially completed (`isPartialRelease`),
 * replaces premature full-count labels like `"Complete 6-Disc Concert (69 Songs)"`
 * with its truthful active Option A format badge (`"Concert Highlights"`).
 *
 * @param {Album} candidate
 * @param {'edition' | 'box-set' | 'collected-album'} relationship
 * @returns {string}
 */
function describeAlbumEditionBadge(candidate, relationship) {
	const explicit = String(candidate.editionLabel || '').trim();
	const isSubDisc = Boolean(candidate.albumFamilyId && /^disc\s/i.test(explicit));
	if (isPartialRelease(candidate) && !isSubDisc) {
		return getReleaseFormatBadgeLabel(candidate);
	}
	if (explicit) {
		// Strip trailing "(69 Songs)" parentheticals on partial releases so song counts stay truthful
		return isPartialRelease(candidate)
			? explicit.replace(/\s*\([^)]*songs?[^)]*\)\s*$/i, '').trim()
			: explicit;
	}
	const discCount = countAlbumDiscs(candidate);
	const discPrefix = discCount > 1 ? `${discCount}-Disc ` : '';
	const combined = `${candidate.title || ''} ${candidate.subtitle || ''}`;

	if (relationship === 'box-set' || candidate.albumType === 'box-set') {
		return `${discPrefix}Box Set`;
	}
	if (/super\s+deluxe/i.test(combined)) return `${discPrefix}Super Deluxe Edition`;
	if (/\bdeluxe\b/i.test(combined)) return `${discPrefix}Deluxe Edition`;
	if (/\bexpanded\b/i.test(combined)) return `${discPrefix}Expanded Edition`;
	if (/\banniversary\b/i.test(combined)) return `${discPrefix}Anniversary Edition`;
	if (/\bremaster(?:ed)?\b/i.test(combined)) return `${discPrefix}Remastered Edition`;
	if (/\b(?:acoustic|piano\s*(?:&|and)\s*guitar|unplugged)\b/i.test(combined)) {
		return `${discPrefix}Acoustic Edition`;
	}
	if (/\binstrumental\b/i.test(combined)) return `${discPrefix}Instrumental Edition`;
	if (/\bdirector'?s\s+cut\b/i.test(combined)) return `${discPrefix}Director's Cut`;
	if (/\bcollector'?s\b/i.test(combined)) return `${discPrefix}Collector's Edition`;
	if (/\bspecial\s+edition\b/i.test(combined)) return `${discPrefix}Special Edition`;

	if (relationship === 'collected-album') {
		if (candidate.albumType === 'live') return 'Standalone Live Album';
		return `${discPrefix}Standalone Album`;
	}
	return candidate.year ? `Original ${candidate.year} Edition` : 'Standard Edition';
}

/**
 * @typedef {Object} OtherAlbumVersionEntry
 * @property {Album} album - The alternate album edition or box set
 * @property {'edition' | 'box-set' | 'collected-album'} relationship - Direct album variant, containing box set, or standalone album collected inside a box set
 * @property {string} editionBadge - Consumer-friendly edition pill (e.g. `"2-Disc Deluxe Edition"`, `"Original 1987 Edition"`, `"7-Disc Box Set"`)
 * @property {number} discCount - Number of discs on the candidate release
 * @property {number} trackCount - Total tracks on the candidate release
 * @property {string} comparisonNote - Helpful delta description (e.g. `"+23 bonus tracks"`, `"Includes complete album"`)
 */

/**
 * Finds all Apple Music-style `"Other Versions"` for `album` across ANY artist in the catalog:
 *   1. Direct Album Editions (`relationship: 'edition'`): Same artist + identical
 *      `getAlbumFamilyKey(album)` (e.g., `Electric Color` <-> `Electric Color (Deluxe Edition)`,
 *      `Neon Hearts` <-> `Neon Hearts (Deluxe Edition)`, plus any future Deluxe, Remastered,
 *      Expanded, Anniversary, or Acoustic edition by any band!).
 *   2. Full-Album Box Set Inclusion (`relationship: 'box-set'`): Any `'box-set'` by the same
 *      artist that contains 100% of this album's ISRC-registered recordings (`>= 5` tracks),
 *      letting listeners jump straight from a standalone album into its complete box set.
 *   3. Standalone Albums Collected in a Box Set (`relationship: 'collected-album'`): When viewing
 *      a `'box-set'` page itself, lists every standalone album or Deluxe Edition (`>= 5` ISRCs)
 *      collected in full inside that box set so listeners can bounce effortlessly in both directions!
 *
 * @param {Album | null | undefined} album
 * @param {Album[]} [catalog=allAlbums]
 * @returns {OtherAlbumVersionEntry[]}
 */
export function getOtherAlbumVersions(album, catalog = allAlbums) {
	if (!album || !album.artistSlug) return [];

	const sourceFamilyKey = getAlbumFamilyKey(album);
	const sourcePlayableCount = getPlayableTrackCount(album);
	const sourceTrackCount =
		sourcePlayableCount > 0
			? sourcePlayableCount
			: Number(album.totalTracksCount || album.tracks?.length || 0);
	const sourceIsrcs = new Set(
		(album.tracks || [])
			.map((t) =>
				String(t.isrc || '')
					.trim()
					.toUpperCase()
			)
			.filter(Boolean)
	);

	/** @type {OtherAlbumVersionEntry[]} */
	const results = [];

	for (const candidate of catalog) {
		if (candidate.artistSlug !== album.artistSlug || candidate.slug === album.slug) continue;

		const candPlayableCount = getPlayableTrackCount(candidate);
		// Skip zero-audio upcoming placeholders inside "Other Versions" when viewing a playable release
		if (sourcePlayableCount > 0 && candPlayableCount <= 0) continue;

		const candFamilyKey = getAlbumFamilyKey(candidate);
		const candPlannedCount = getPlannedTrackCount(candidate);
		const candTrackCount = candPlayableCount > 0 ? candPlayableCount : candPlannedCount;
		const candDiscCount = countAlbumDiscs(candidate);
		const candIsrcs = new Set(
			(candidate.tracks || [])
				.map((t) =>
					String(t.isrc || '')
						.trim()
						.toUpperCase()
				)
				.filter(Boolean)
		);

		/** @type {'edition' | 'box-set' | 'collected-album' | null} */
		let relationship = null;

		if (sourceFamilyKey && candFamilyKey === sourceFamilyKey) {
			relationship = 'edition';
		} else if (
			candidate.albumType === 'box-set' &&
			sourceIsrcs.size >= 5 &&
			Array.from(sourceIsrcs).every((code) => candIsrcs.has(code))
		) {
			relationship = 'box-set';
		} else if (
			album.albumType === 'box-set' &&
			candidate.albumType !== 'box-set' &&
			candIsrcs.size >= 5 &&
			Array.from(candIsrcs).every((code) => sourceIsrcs.has(code))
		) {
			relationship = 'collected-album';
		}

		if (!relationship) continue;

		const editionBadge = describeAlbumEditionBadge(candidate, relationship);
		/** @type {string} */
		let comparisonNote;

		if (relationship === 'edition') {
			if (isPartialRelease(candidate)) {
				comparisonNote = `${candPlayableCount} of ${candPlannedCount} planned songs available to stream now`;
			} else {
				const delta = candTrackCount - sourceTrackCount;
				if (delta > 0) {
					comparisonNote = `Includes +${delta} bonus ${delta === 1 ? 'track' : 'tracks'}${candDiscCount > 1 ? ` across ${candDiscCount} discs` : ''}`;
				} else if (delta < 0) {
					comparisonNote = `Original ${candTrackCount}-track ${candidate.albumType === 'live' ? 'concert' : 'studio'} sequence`;
				} else {
					comparisonNote = `${candTrackCount}-track alternate edition`;
				}
			}
		} else if (relationship === 'box-set') {
			comparisonNote = isPartialRelease(candidate)
				? `${candPlayableCount} of ${candPlannedCount} planned songs available now`
				: `Includes this complete release across ${candDiscCount} discs (${candTrackCount} tracks)`;
		} else {
			comparisonNote = isPartialRelease(candidate)
				? `${getReleaseFormatBadgeLabel(candidate)} • ${candPlayableCount} of ${candPlannedCount} planned songs available now`
				: `Standalone ${candDiscCount > 1 ? `${candDiscCount}-disc, ` : ''}${candTrackCount}-track release included in this box set`;
		}

		results.push({
			album: candidate,
			relationship,
			editionBadge,
			discCount: candDiscCount,
			trackCount: candTrackCount,
			comparisonNote
		});
	}

	// Sort direct album variants (`'edition'`) first, then standalone collected albums,
	// then overarching box sets, ordered chronologically within each group—and for
	// multi-disc families sharing a release date (such as Live at the Crucible), put the
	// Complete multi-disc album first followed by Disc 1, Disc 2, Disc 3, Disc 4, Disc 5!
	const relOrder = { edition: 0, 'collected-album': 1, 'box-set': 2 };
	/** @param {OtherAlbumVersionEntry} entry */
	const extractDiscRank = (entry) => {
		if (/^complete\b/i.test(entry.editionBadge) || entry.discCount > 1) return 0;
		const m = /\bdisc\s+(\d+)\b/i.exec(entry.editionBadge);
		return m ? parseInt(m[1], 10) : 999;
	};
	results.sort((a, b) => {
		const rDiff = relOrder[a.relationship] - relOrder[b.relationship];
		if (rDiff !== 0) return rDiff;
		const dateA = a.album.temporalCoverage || a.album.year || '9999';
		const dateB = b.album.temporalCoverage || b.album.year || '9999';
		if (dateA !== dateB) return dateA.localeCompare(dateB);
		const dRankDiff = extractDiscRank(a) - extractDiscRank(b);
		if (dRankDiff !== 0) return dRankDiff;
		return a.album.slug.localeCompare(b.album.slug);
	});

	return results;
}

/**
 * Fetches the live CDN `catalog.json` manifest with a minute-bucketed `?cb=` query
 * parameter and `{ cache: 'no-store' }` so browser HTTP caches and Service Workers
 * never serve a stale `catalog.json`, while guarding against edge-cache downgrades
 * (never replacing `allAlbums` with an older payload that lacks `?v=` artwork hashes
 * or contains fewer releases).
 *
 * @returns {Promise<Album[] | null>}
 */
export async function fetchFreshCatalog() {
	try {
		const cacheBucket = Math.floor(Date.now() / 60000);
		const res = await fetch(
			`https://assets.raggiesoft.com/engine-room-records/catalog.json?cb=${cacheBucket}`,
			{ cache: 'no-store' }
		);
		if (!res.ok) return null;
		const remoteData = await res.json();
		if (!Array.isArray(remoteData) || remoteData.length < allAlbums.length) {
			return null;
		}
		// Never allow a pre-hash cached `catalog.json` to overwrite hash-busted `allAlbums` artwork!
		const bundledHasArtworkHash = allAlbums.some((a) => String(a?.artwork || '').includes('?v='));
		const remoteHasArtworkHash = remoteData.some((a) => String(a?.artwork || '').includes('?v='));
		if (bundledHasArtworkHash && !remoteHasArtworkHash) {
			return null;
		}
		return remoteData;
	} catch {
		return null;
	}
}
