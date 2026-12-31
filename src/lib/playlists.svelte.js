/**
 * @license MIT
 * ============================================================================
 * src/lib/playlists.svelte.js — Official Story Playlists & Custom User Playlist Store
 * ============================================================================
 * Plain-English Overview (100-Level JavaScript & Svelte 5 Runes Guide):
 *   This `.svelte.js` module powers BOTH kinds of playlists in RaggieSoft Engine Room:
 *     1. Official Curated Story Playlists (`curatedPlaylists` array):
 *        Hand-crafted multi-album story arcs (like *Before the Distance: The Story
 *        of John & Erin* and *The Cosmic Tidal Lock Sound™*) that pair lightweight
 *        track pointers (`artistSlug`, `albumSlug`, `trackId`) with book chapter
 *        links and point-of-view story summaries. `resolvePlaylistTracks()` joins
 *        those pointers with `allAlbums` from `musicData.js` (just like a relational
 *        join, but in pure in-memory JavaScript!).
 *     2. Custom Listener Playlists (`UserPlaylistManager` class -> `playlistManager`):
 *        Uses Svelte 5 `$state([])` + browser `localStorage` (`engine_room_user_playlists_v1`)
 *        so any visitor can build their own playlists, reorder songs, and even share
 *        a playlist with friends—without needing user accounts or a backend database!
 *        How does serverless sharing work? `buildShareUrl()` packs the playlist's
 *        title and track IDs into a compact JSON string, Base64-encodes it with
 *        `btoa(...)` into `?import=...`, and `importFromEncoded()` decodes it with
 *        `atob(...)` on the recipient's device!
 *
 * Architectural Responsibilities:
 * 1. Official Curated Story Playlists (`curatedPlaylists`):
 *    - Defines multi-album narrative arcs and thematic suites curated by the
 *      artists of Engine Room Records.
 *    - Flagship Story Playlist: "Before the Distance: The Story of John & Erin"
 *      (`/playlists/john-and-erin`), which unifies the five-song twin narrative
 *      across The Stardust Engine's `2004-progress-street` and `2007-lost-sounds`
 *      and links directly to both the Ocean View Archives novel (`books.raggiesoft.com/erin`
 *      and `raggiesoft.com/raggiesoft-books/books/erin`) and the official Stardust
 *      Engine lore page (`raggiesoft.com/engine-room/artists/stardust-engine/story/john-and-erin`).
 * 2. Track Resolution Engine (`resolvePlaylistQueue`):
 *    - Resolves lightweight `(artistSlug, albumSlug, trackId)` references against
 *      `allAlbums` / `formatAlbumQueue` so every playlist track inherits full
 *      128kbps CDN audio URLs, synchronized WebVTT lyrics, ISRC codes, DSP links,
 *      and Fourthwall storefront links—plus playlist-specific narrative chapter notes.
 * 3. Reactive User Playlist Store (`playlistManager`):
 *    - Built with Svelte 5 Runes (`$state`) and persisted in `localStorage`
 *      under `engine_room_user_playlists`.
 *    - Allows listeners to create custom playlists, add tracks from any album
 *      page or the `/playlists` catalog browser, reorder tracks, delete playlists,
 *      and share custom playlists via encoded URL query parameters.
 * ============================================================================
 */

import {
	allAlbums,
	artistLoreMetadata,
	formatAlbumQueue,
	getArtistBySlug,
	isSecondaryAlbumEdition,
	parseDurationToSeconds
} from '#lib/data/musicData.js';

/**
 * URL slug prefix reserved for dynamic per-artist complete studio album marathons
 * (e.g., `studio-albums-the-stardust-engine` -> `/playlists/studio-albums-the-stardust-engine`).
 */
export const STUDIO_PLAYLIST_PREFIX = 'studio-albums-';

const STORAGE_KEY = 'engine_room_user_playlists_v1';

/**
 * @typedef {Object} PlaylistTrackSpec
 * @property {string} artistSlug - Canonical artist slug (e.g., `'the-stardust-engine'`).
 * @property {string} albumSlug - Canonical album slug (e.g., `'2004-progress-street'`).
 * @property {string} trackId - Track identifier within the album (e.g., `'1-03'`).
 * @property {string} [actLabel] - Narrative act or chapter badge (e.g., `'Act I • Chapter 1, Scene 1'`).
 * @property {string} [chapterShortTitle] - Concise pill label for the Story Cinema Stage Chapter Strip (e.g., `'Blueprints (1986)'`).
 * @property {string} [chapterTitle] - Corresponding book chapter/scene title.
 * @property {string} [chapterUrl] - Direct deep link to the corresponding book chapter on `books.raggiesoft.com`.
 * @property {string} [storySummary] - Narrative context explaining what happens in this song within the playlist arc.
 * @property {string} [pov] - Point-of-view character(s) for this track in the story.
 * @property {string} [stageShowId] - Optional named Story Cinema slideshow ID (`track.stageShows[].id`) pinned when playing inside this playlist.
 */

/**
 * @typedef {Object} CuratedPlaylist
 * @property {string} slug - URL-safe route identifier for `/playlists/[slug]`.
 * @property {string} title - Display title of the playlist.
 * @property {string} [ogTitle] - Concise OpenGraph/SEO title (<= 60 characters).
 * @property {string} [ogDescription] - Concise OpenGraph/SEO description (<= 155 characters).
 * @property {string} subtitle - Secondary tagline or narrative subtitle.
 * @property {string} curator - Band or in-universe author who published the playlist.
 * @property {string} artistSlug - Primary artist slug for navigation.
 * @property {string} [artistName] - Human-readable artist display name.
 * @property {string | null} [artistLogo] - Optional band emblem URL on `assets.raggiesoft.com`.
 * @property {string} year - In-universe publication / timeline coverage.
 * @property {string} badge - Category badge label.
 * @property {boolean} [isDynamicStudioDiscography] - `true` when dynamically assembled from an artist's chronological studio albums.
 * @property {boolean} [isStoryCinemaMovie] - `true` when every track in this playlist is a sequential chapter in a continuous Story Cinema slideshow movie.
 * @property {boolean} [isWorkInProgress] - `true` when this Story Cinema™ Feature is an active Work in Progress screening with Dome Theater previews on chapters still being built.
 * @property {Array<{ slug: string, title: string, year: string, temporalCoverage: string, artwork: string, trackCount: number, startTrackIndex: number, formattedDuration: string }>} [includedAlbums] - Chronological studio albums included in a dynamic artist discography playlist.
 * @property {string} artwork - 1:1 square cover image URL on `assets.raggiesoft.com`.
 * @property {string} socialPreview - 16:9 OpenGraph banner image URL on `assets.raggiesoft.com`.
 * @property {string} description - Short summary for cards and OpenGraph tags.
 * @property {string[]} storyParagraphs - Detailed narrative overview paragraphs.
 * @property {string} loreUrl - Direct link to the official lore page on `raggiesoft.com`.
 * @property {string} bookUrl - Direct link to the standalone novel on `books.raggiesoft.com`.
 * @property {string} hubBookUrl - Direct link to the novel reader on `raggiesoft.com/raggiesoft-books`.
 * @property {Array<{ label: string, title: string, description: string, url: string }>} [crossUniverseLinks] - Cross-references to other RaggieSoft narratives that reference this playlist.
 * @property {PlaylistTrackSpec[]} trackSpecs - Ordered sequence of tracks in the playlist.
 */

/**
 * Official curated narrative and thematic playlists published by Engine Room Records.
 * @type {CuratedPlaylist[]}
 */
export const curatedPlaylists = [
	{
		slug: 'ad-astra-evolution',
		title: 'From Blueprints to the Stars: The U.S.S. Ad Astra Story Cinema™',
		ogTitle: 'U.S.S. Ad Astra Story Cinema™ Feature — The Stardust Engine',
		ogDescription:
			'Watch the 5-chapter Story Cinema™ feature tracing U.S.S. Ad Astra from 1986 basement blueprints to Caelum-IV.',
		subtitle: 'A Five-Chapter Continuous Story Cinema™ Feature (1986–2016)',
		curator: "The Stardust Engine (Ryan, Cassidy, Holly, Evan & Tyler)",
		artistSlug: 'the-stardust-engine',
		year: '1986–2016 (5 Chapters • 42 min 9 sec)',
		badge: 'Official 5-Chapter Story Cinema™ Feature',
		isStoryCinemaMovie: true,
		artwork:
			'https://assets.raggiesoft.com/engine-room-records/playlists/ad-astra-evolution/cover.jpg?v=0e50b262',
		socialPreview:
			'https://assets.raggiesoft.com/engine-room-records/playlists/ad-astra-evolution/social-preview.jpg?v=82966bc2',
		description:
			"Experience the complete five-chapter aerospace evolution of the U.S.S. Ad Astra and U.S.S. Aethelgard as one continuous 42-minute Story Cinema™ feature—beginning in autumn 1986 around the drafting table in Aunt Martha's Progress Street NE basement recording studio, rolling out the riveted-aluminum sub-orbital Draft 1 (X-1 Stardust), calibrating orbital zero-gravity resonance in Draft 2 (X-2 Stardust), retrofitting the production cruiser U.S.S. Ad Astra for Ryan's manual wheelchair in Escape Velocity, and welcoming 65,000 Forger Nation fans aboard the stadium-scale flagship U.S.S. Aethelgard.",
		storyParagraphs: [
			"Before a single bulkhead was riveted or a single thruster ignited beneath the Appalachian ridges, the dream of reaching Caelum-IV began on blue cyanotype paper down the wooden basement stairs of Aunt Martha's farmhouse on Progress Street NE. In autumn 1986—inside the family's original basement recording studio beside the upright piano, the humming dehumidifier, Tyler's drum kit on the rug, and five ceramic mugs of hot chocolate—Ryan, Cassidy, Holly, Tyler, and Evan drew up their very first starship blueprints around Holly's one-dollar family partnership agreement ('The Stardust Engine [The Rejected Mix]').",
			"Across the next two chapters, those basement drawings take flight in two pre-1990 aerospace prototypes: first as the raw, riveted brushed-aluminum sub-orbital testbed Draft 1 ('X-1 Stardust' on 1987's 'The Stardust Engine'), punching past the 100 km Kármán line over Blacksburg; and then as the sleek two-tone swept-wing orbital testbed Draft 2 ('X-2 Stardust' on 'The Stardust Engine [Cosmic Tidal Lock Mix]'), where the five cousins experience weightless 0.00G cabin flight for the first time, test Cassidy's Mark I cyan Harmonic Continuum ring in cislunar tidal lock, and lock onto a distant signal from Vespera and Caelum-IV.",
			"After Ryan's December 1990 spinal cord injury, the family unbolts the prototype's center seat and retrofits the final five-person production survey cruiser—U.S.S. Ad Astra (Registry ERR-1996)—with four-point aerospace diamond-plate wheelchair tie-downs, a zero-lip aft boarding ramp, and 0.88G sanctuary calibration ('Escape Velocity [Ad Astra] [Full Suite]'). Twenty years later, on May 21, 2016, the five cousins return to Blacksburg aboard the stadium-scale glass-domed flagship U.S.S. Aethelgard (Registry ERR-2016) to carry sophomore Jordan Fuller, his family, and all 65,000 Forger Nation fans across the exact deep-space voyage they pioneered together ('Escape Velocity [Ad Astra] [Live at the Crucible]')."
		],
		loreUrl: 'https://stardust.raggiesoft.com/story/ad-astra',
		bookUrl: 'https://books.raggiesoft.com/ad-astra',
		hubBookUrl: 'https://books.raggiesoft.com/stardust-engine',
		crossUniverseLinks: [
			{
				label: 'Ocean View Archives • Cosmic Canon',
				title: 'Escape Velocity: Ad Astra (Full Companion Novel)',
				description:
					'Read the complete onboard narrative of Ryan, Cassidy, Holly, Evan, and Tyler aboard the wheelchair-accessible survey cruiser U.S.S. Ad Astra and on the 0.88G sanctuary world of Caelum-IV.',
				url: 'https://books.raggiesoft.com/ad-astra'
			},
			{
				label: 'The Eleventh Child • May 21, 2016',
				title: 'Jordan Fuller & Forger Nation Aboard U.S.S. Aethelgard',
				description:
					'Follow CPI sophomore Jordan Fuller in his manual wheelchair Shuttlecraft Galileo from Accessible Section 104 Row A into zero-gravity Sanctuary aboard the 2016 concert flagship.',
				url: 'https://books.raggiesoft.com/aubrie'
			}
		],
		trackSpecs: [
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2007-lost-sounds',
				trackId: '1-01',
				chapterShortTitle: '1986 Blueprints',
				actLabel: 'Chapter 1 of 5 • 1986 Progress Street Basement Blueprints',
				chapterTitle: 'Cyanotype Blueprints, Copper Coils & The $1.00 Family Pact',
				chapterUrl:
					'https://books.raggiesoft.com/stardust-engine/book-1-analog-heart-teenager-in-the-valley-1978-1989/chapter-3-ignition-the-1-00-cross-license-the-apex-years-1986-1989/ignition-the-1-00-cross-license-the-apex-years-1986-1989',
				pov: 'Ryan, Cassidy, Holly, Evan & Tyler (Autumn 1986)',
				storySummary:
					"Down the wooden stairs in Aunt Martha's Progress Street NE farmhouse basement—their original 1985–1990 recording studio—all five cousins unroll their very first cyanotype blueprints for the U.S.S. Ad Astra, wire Cassidy's analog synthesizer into a glowing copper test core, draft thruster geometry beside Holly's $1.00 partnership contract, and chalk out the full-scale hull outline inside their Appalachian barn-hangar."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1987-electric-color',
				trackId: '1-13',
				stageShowId: 'ad-astra-draft-1',
				chapterShortTitle: 'X-1 Stardust Prototype',
				actLabel: 'Chapter 2 of 5 • X-1 Stardust Sub-Orbital Prototype',
				chapterTitle: 'Riveted Aluminum, Analog CRTs & Crossing the 100 km Kármán Line',
				chapterUrl:
					'https://books.raggiesoft.com/stardust-engine/book-1-analog-heart-teenager-in-the-valley-1978-1989/chapter-3-ignition-the-1-00-cross-license-the-apex-years-1986-1989/ignition-the-1-00-cross-license-the-apex-years-1986-1989',
				pov: 'The Five-Cousin Flight Crew (1987)',
				storySummary:
					"Picking up directly at the barn-hangar threshold where Chapter 1 chalked the keel, the unpainted riveted-aluminum Draft 1 prototype X-1 Stardust rolls out on launch skids, powers up its hand-wired octagonal analog cockpit, blasts off over the pine ridge at night, punches past 100 km into black space, and coasts along Earth's sapphire sunrise."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2011-starfield-calibration',
				trackId: '1-01',
				stageShowId: 'ad-astra-draft-2',
				chapterShortTitle: 'X-2 Orbital Prototype',
				actLabel: 'Chapter 3 of 5 • X-2 Stardust Orbital & Zero-G Calibration',
				chapterTitle: 'Two-Tone Hull, First 0.00G Cabin Test & Locking Onto Caelum-IV',
				chapterUrl:
					'https://books.raggiesoft.com/ad-astra/book-1-sanctuary-on-caelum-iv-movement-iv-stardate-49601/chapter-9-the-mother-grove-amphitheater-the-unburied-leitmotif-the-starfield-calibration-sessions-stardate-49603-5/the-mother-grove-amphitheater-the-unburied-leitmotif-the-starfield-calibration-sessions',
				pov: 'Cassidy & Ryan O’Connell with Holly, Evan & Tyler',
				storySummary:
					"Evolving X-1's raw riveted skin into sleek two-tone titanium-and-slate panels and a glowing cyan Mark I Harmonic Continuum nosecone ring, Draft 2 (X-2 Stardust) climbs to 340 km orbit, gives all five cousins their first weightless 0.00G cabin flight, glides in cislunar tidal-lock equilibrium between the Moon and Earth, and touches down in newly carved Subterranean Launch Silo Alpha with a locked deep-space signal from Vespera."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1996-ad-astra-single',
				trackId: '1-01',
				chapterShortTitle: 'U.S.S. Ad Astra',
				actLabel: 'Chapter 4 of 5 • Production Cruiser U.S.S. Ad Astra (ERR-1996)',
				chapterTitle: 'Wheelchair Tie-Down Retrofit, MECO & First Footsteps on Caelum-IV',
				chapterUrl:
					'https://books.raggiesoft.com/ad-astra/prologue-escape-velocity-movements-i-iii-earth-to-the-stars/movement-i-the-cage-industrial-park-road-subterranean-silo-alpha/industrial-park-road-subterranean-silo-alpha',
				pov: "Cassidy & Ryan O'Connell (1996 Production Cruiser)",
				storySummary:
					"Retrofitted after Ryan's spinal cord injury with four-point diamond-plate wheelchair tie-downs in place of the bolted center seat and a zero-lip aft ramp where Cassidy steadies her gait on Ryan's rear push-handles, the completed five-person survey cruiser U.S.S. Ad Astra blasts out of Subterranean Launch Silo Alpha, pulls the plug at Main Engine Cutoff, crosses the Harmonic Continuum, and lands the five cousins on bioluminescent Caelum-IV."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2016-live-at-the-crucible',
				trackId: '2-01',
				chapterShortTitle: 'U.S.S. Aethelgard Live',
				actLabel: 'Chapter 5 of 5 • Stadium Concert Flagship U.S.S. Aethelgard (ERR-2016)',
				chapterTitle: 'Bringing Jordan Fuller & 65,000 Forger Nation Fans to Sanctuary',
				chapterUrl:
					'https://books.raggiesoft.com/aubrie/era-8-college-freshman-sophomore-years-2014-2016/chapter-4-reignition-at-the-crucible-may-21-2016/part-4-act-iii-cosmic-tidal-lock-escape-velocity-ad-astra-moon-1',
				pov: 'Jordan Fuller, The O’Connell-Wright Family & 65,000 Fans (May 21, 2016)',
				storySummary:
					"Twenty years after their five-person maiden flight, the band and Orbital Crew open the boarding ramps of the stadium-scale glass-domed flagship U.S.S. Aethelgard at The Crucible—welcoming sophomore Jordan Fuller, his fifteen family members, and 65,000 glowing-wristband passengers into weightless 0.00G Sanctuary and onto the purple-basalt shore of Caelum-IV."
			}
		]
	},
	{
		slug: 'planetarium-sanctuary-zero-g',
		title: 'Sanctuary (Zero-G) — Engine Room Records Planetarium [Show 1]',
		ogTitle: 'Sanctuary (Zero-G) Planetarium Feature — Story Cinema™',
		ogDescription:
			"Watch Show 1 of The Stardust Engine's 10-chapter Planetarium Story Cinema™ double feature inside our online story dome.",
		subtitle: 'Official Ten-Chapter Planetarium Story Cinema™ Feature (Watch First)',
		curator: "The Stardust Engine (Cassidy O'Connell • Moon 1)",
		artistSlug: 'the-stardust-engine',
		year: '2003 (10 Chapters • Twin Moons Show 1 of 2)',
		badge: 'Official 10-Chapter Planetarium Story Cinema™ Feature (Show 1)',
		isStoryCinemaMovie: true,
		artwork:
			'https://assets.raggiesoft.com/engine-room-records/playlists/planetarium-sanctuary-zero-g/cover.jpg?v=914e9048',
		socialPreview:
			'https://assets.raggiesoft.com/engine-room-records/playlists/planetarium-sanctuary-zero-g/social-preview.jpg?v=b32b2185',
		description:
			"Take a seat inside the fictional copper-domed Engine Room Records Planetarium on Industrial Park Road (experienced online here in RaggieSoft Engine Room) for Show 1 of the 2003 Twin Moons double feature. Across ten continuous chapters, Cassidy O'Connell's weightless orbit carries viewers from twilight arrival and 1:1 synchronous tidal lock through the freezing Penumbra eclipse, golden Goldilocks sunrise, dual-orbit Telemetry, and a thirty-two-voice theater-company choir before intercepting Ryan's distress call from Moon 2 and raising the warm house lights.",
		storyParagraphs: [
			"In the story world of The Stardust Engine, October 10, 2003 marked the premiere of two companion albums inside the band's fictional copper-domed Engine Room Records Planetarium: Cassidy O'Connell's tranquil space-synth sanctuary Sanctuary (Zero-G) ('Moon 1', watched first) and Ryan O'Connell's hard-rock rescue epic Mile Marker 98 ('Moon 2', watched second).",
			"Show 1 opens at twilight as guests roll through the zero-step plaza into the circular theater and the warm cove house lights dim beneath the central brass Star Projector. Across ten sequential chapters, Cassidy guides the dome from 1:1 synchronous tidal lock and a high-speed periapsis slingshot over Vespera's cloudtops into weightless piano calm, Mare Tranquillitatis stillness, and the deep-pressure warmth of an orbital stateroom.",
			"At Chapter 7 ('The Penumbra'), the dome slips behind the ringed giant into the exact same golden-rimmed eclipse shadow that Show 2 crosses from the opposite orbit—and in Chapter 10 ('Sanctuary: Zero G'), as a theater-company choir fills the rear wooden gallery, a distorted distress transmission from Ryan's parallel orbit breaks across Cassidy's console to set Show 2 directly in motion."
		],
		loreUrl: 'https://planetarium.raggiesoft.com/shows/sanctuary-zero-g',
		bookUrl: 'https://books.raggiesoft.com/ad-astra',
		hubBookUrl: 'https://planetarium.raggiesoft.com/dome/sanctuary-zero-g',
		crossUniverseLinks: [
			{
				label: 'Engine Room Records Planetarium • Show 1 Dome',
				title: 'Watch Show 1 Inside the Interactive Planetarium Dome Theater',
				description:
					'Experience Sanctuary (Zero-G) inside the dedicated Engine Room Records Planetarium web dome with Comfort House Lights and space-science notes.',
				url: 'https://planetarium.raggiesoft.com/dome/sanctuary-zero-g'
			},
			{
				label: 'Twin Moons Double Feature • Watch Second',
				title: 'Continue to Show 2: Mile Marker 98 (Moon 2)',
				description:
					"Follow the distress call Cassidy intercepts at the end of Chapter 10 straight into Ryan O'Connell's companion ten-chapter Planetarium feature.",
				url: 'https://music.raggiesoft.com/playlists/planetarium-mile-marker-98'
			}
		],
		trackSpecs: [
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-sanctuary-zero-g',
				trackId: '1-01',
				stageShowId: 'planetarium-2003',
				chapterShortTitle: 'Moon 1 (Tidal Lock)',
				actLabel: 'Show 1 • Chapter 1 of 10',
				chapterTitle: 'Dusk Arrival, Dimming Cove Lights & 1:1 Synchronous Orbit',
				pov: "Cassidy O'Connell",
				storySummary:
					'Twilight settles over the fictional copper dome as the house lights dim around front-row wheelchair bays and Cassidy establishes her foundational 1:1 tidal-lock orbit.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-sanctuary-zero-g',
				trackId: '1-02',
				chapterShortTitle: 'Periapsis',
				actLabel: 'Show 1 • Chapter 2 of 10',
				chapterTitle: "The Narrator's Slingshot Diagram & Skimming Vespera's Cloudtops",
				pov: "Cassidy O'Connell & Planetarium Narrator",
				storySummary:
					'The Star Projector traces an orbital slingshot arc overhead before banking the cruiser across Vespera’s glowing upper cloud bands at maximum velocity.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-sanctuary-zero-g',
				trackId: '1-03',
				chapterShortTitle: "Anchor's Weight",
				actLabel: 'Show 1 • Chapter 3 of 10',
				chapterTitle: 'Weightless Piano Sanctuary Above Four-Point Deck Tie-Downs',
				pov: "Cassidy & Ryan O'Connell",
				storySummary:
					'Floating hand in hand in 0.00G beside Cassidy’s shock-mounted piano console above Ryan’s anchored manual chair, phantom terrestrial gravity finally lets go.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-sanctuary-zero-g',
				trackId: '1-04',
				chapterShortTitle: 'Silent Ocean',
				actLabel: 'Show 1 • Chapter 4 of 10',
				chapterTitle: 'Hovering Above the Ancient Lava Plain of Mare Tranquillitatis',
				pov: "Cassidy O'Connell",
				storySummary:
					'A sparse vacuum ballad hovering motionless above the silver basalt plain of the Sea of Tranquility under a quiet canopy of stars.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-sanctuary-zero-g',
				trackId: '1-05',
				chapterShortTitle: 'Deep Pressure',
				actLabel: 'Show 1 • Chapter 5 of 10',
				chapterTitle: 'Weighted-Blanket Calm Inside the Warm Orbital Stateroom',
				pov: "Cassidy O'Connell",
				storySummary:
					'Warm amber stateroom light and dense, low-end analog synth harmonies wrap around the listener like a protective sensory safe harbor.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-sanctuary-zero-g',
				trackId: '1-06',
				chapterShortTitle: 'Synchronous',
				actLabel: 'Show 1 • Chapter 6 of 10',
				chapterTitle: '1:1 Lissajous Resonance Rings & Progressive Piano-Synth Geometry',
				pov: 'Cassidy, Holly & Ryan O’Connell',
				storySummary:
					'Interlocking golden and cyan 1:1 orbital resonance rings glow overhead as Cassidy’s classical piano training drives an intricate progressive instrumental suite.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-sanctuary-zero-g',
				trackId: '1-07',
				chapterShortTitle: 'The Penumbra',
				actLabel: 'Show 1 • Chapter 7 of 10 • Eclipse Mirror',
				chapterTitle: 'Drifting Behind the Planet on Ruby Reserve Battery Power',
				pov: "Cassidy O'Connell & Planetarium Narrator",
				storySummary:
					'Halfway through Show 1, the parent planet blocks its star in a golden-rimmed eclipse while delicate frost crystals trace the outer hull.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-sanctuary-zero-g',
				trackId: '1-08',
				chapterShortTitle: 'Goldilocks Zone',
				actLabel: 'Show 1 • Chapter 8 of 10',
				chapterTitle: 'Breaking Out of Eclipse Into Warm Habitable Sunrise',
				pov: "Cassidy & Ryan O'Connell",
				storySummary:
					'Golden Solis-V sunrise breaks across the frosted bridge canopy, sublimating the eclipse ice as Ryan and Cassidy hold hands in habitable equilibrium.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-sanctuary-zero-g',
				trackId: '1-09',
				chapterShortTitle: 'Telemetry',
				actLabel: 'Show 1 • Chapter 9 of 10',
				chapterTitle: 'Sending a Steady Dual-Orbit Radar Heartbeat Across to Moon 2',
				pov: "Cassidy & Holly O'Connell",
				storySummary:
					'Patched into her analog synthesizer beside an emerald dual-orbit radar scope, Cassidy transmits a steady coordinate stream out toward Moon 2.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-sanctuary-zero-g',
				trackId: '1-10',
				chapterShortTitle: 'Sanctuary: Zero G',
				actLabel: 'Show 1 • Chapter 10 of 10 • Choral Finale',
				chapterTitle: "Choral Gallery Swell, Intercepted Mayday & Narrator's Curtain Call",
				pov: "Cassidy & Ryan O'Connell",
				storySummary:
					'Voices rise from the choral gallery as Ryan’s distorted distress call crosses from Moon 2, leading straight into Show 2 as the Planetarium Narrator warms the house lights.'
			}
		]
	},
	{
		slug: 'planetarium-mile-marker-98',
		title: 'Mile Marker 98 — Engine Room Records Planetarium [Show 2]',
		ogTitle: 'Mile Marker 98 Planetarium Feature — Story Cinema™',
		ogDescription:
			"Watch Show 2 of The Stardust Engine's 10-chapter Planetarium Story Cinema™ double feature inside our online story dome.",
		subtitle: 'Official Ten-Chapter Planetarium Story Cinema™ Feature (Watch Second)',
		curator: "The Stardust Engine (Ryan O'Connell • Moon 2)",
		artistSlug: 'the-stardust-engine',
		year: '2003 (10 Chapters • Twin Moons Show 2 of 2)',
		badge: 'Official 10-Chapter Planetarium Story Cinema™ Feature (Show 2)',
		isStoryCinemaMovie: true,
		artwork:
			'https://assets.raggiesoft.com/engine-room-records/playlists/planetarium-mile-marker-98/cover.jpg?v=a71f0591',
		socialPreview:
			'https://assets.raggiesoft.com/engine-room-records/playlists/planetarium-mile-marker-98/social-preview.jpg?v=58389b37',
		description:
			"Return under the fictional Engine Room Records Planetarium dome on Industrial Park Road (experienced online here in RaggieSoft Engine Room) for Show 2 of the 2003 Twin Moons double feature. Across ten continuous chapters, Ryan O'Connell dramatizes the December 1990 Interstate 81 crash, his Star City: Orbital Ward recovery beside Cassidy's sleeper-sofa, their shared Penumbra eclipse transit, the fiery 1992 Friction atmospheric purge, and a golden-hour Twin Moons touchdown behind Aunt Martha's Progress Street NE farmhouse before the Planetarium Narrator raises the house lights.",
		storyParagraphs: [
			"Designed to be watched immediately after Show 1 (Sanctuary [Zero-G]), Mile Marker 98 is Ryan O'Connell's half of the October 10, 2003 Twin Moons double feature inside the band's fictional Blacksburg dome theater. Trading floating space-synth calm for driving arena-rock guitars, Ryan translates the night of December 10, 1990 on Interstate 81—and his inpatient spinal cord recovery afterward—into deep-space orbital mechanics without ever depicting graphic injury.",
			"Crossing the gravitational Roche limit in Chapter 1, Ryan's vessel enters an icy debris ring, endures a sudden non-strobing collision alert ('Impact'), and broadcasts the exact 'Mayday: The Intercept' signal that Cassidy picked up at the end of Show 1. Rescued by Cassidy, Holly, Evan, and Tyler into 'Star City: Orbital Ward' (Chapter 5), Ryan and his family run the fifteen-minute timers and four-spotter teamwork of Protocol T-10 while Cassidy holds the Anchor's line ('The Anchor's Hold').",
			"At Chapter 7 ('The Penumbra: Transit'), both siblings cross the exact same eclipse shadow from Show 1—this time together on the homeward voyage—before spinning up new equilibrium in 'Artificial Gravity', burning clean of 1992 corporate venom in 'Friction: Reentry', and touching down safely in 'Twin Moons: Touchdown' as the Planetarium Narrator raises the house lights and reminds visitors not to forget their personal belongings."
		],
		loreUrl: 'https://planetarium.raggiesoft.com/shows/mile-marker-98',
		bookUrl: 'https://books.raggiesoft.com/stardust-engine',
		hubBookUrl: 'https://planetarium.raggiesoft.com/dome/mile-marker-98',
		crossUniverseLinks: [
			{
				label: 'Engine Room Records Planetarium • Show 2 Dome',
				title: 'Watch Show 2 Inside the Interactive Planetarium Dome Theater',
				description:
					'Experience Mile Marker 98 inside the dedicated Engine Room Records Planetarium web dome with Comfort House Lights and Chapter 7 Penumbra comparisons.',
				url: 'https://planetarium.raggiesoft.com/dome/mile-marker-98'
			},
			{
				label: 'Twin Moons Double Feature • Watch First',
				title: 'Start With Show 1: Sanctuary (Zero-G) (Moon 1)',
				description:
					"New to the Twin Moons double feature? Start with Cassidy O'Connell's weightless Show 1 orbit before watching Show 2.",
				url: 'https://music.raggiesoft.com/playlists/planetarium-sanctuary-zero-g'
			}
		],
		trackSpecs: [
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-mile-marker-98',
				trackId: '1-01',
				chapterShortTitle: 'Moon 2 (Roche Limit)',
				actLabel: 'Show 2 • Chapter 1 of 10',
				chapterTitle: 'Returning Under the Story Dome & Skimming the Gravitational Roche Limit',
				pov: "Ryan O'Connell",
				storySummary:
					'Show 2 ignites inside the fictional dome theater with heavy electric guitars as Ryan’s orbit edges past the closest safe gravitational boundary.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-mile-marker-98',
				trackId: '1-02',
				chapterShortTitle: 'Debris Field',
				actLabel: 'Show 2 • Chapter 2 of 10',
				chapterTitle: 'Terminal Fragmentation Across the Sixty-Foot Story Dome',
				pov: "Ryan O'Connell & Planetarium Narrator",
				storySummary:
					'The calm voice of the Planetarium Narrator introduces a shattered Roche Limit ring of black water-ice and basalt boulders hurtling overhead across the dome.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-mile-marker-98',
				trackId: '1-03',
				chapterShortTitle: 'Impact',
				actLabel: 'Show 2 • Chapter 3 of 10',
				chapterTitle: 'December 10, 1990 Retold Among the Stars (Quarter-Panel Conduit Strike)',
				pov: "Ryan O'Connell & Evan Wright",
				storySummary:
					'A rogue ice fragment clips the pod’s aft thruster quarter-panel in a shower of conduit sparks and propellant vapor while Ryan and Evan hold the ruby-lit cabin steady.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-mile-marker-98',
				trackId: '1-04',
				chapterShortTitle: 'Mayday: Intercept',
				actLabel: 'Show 2 • Chapter 4 of 10',
				chapterTitle: 'Sudden Bright Green Radar & U.S.S. Ad Astra Arriving Head-On',
				pov: 'Ryan & Cassidy O’Connell with Holly, Evan & Tyler',
				storySummary:
					'Locking onto Cassidy’s bright emerald Telemetry wave, Ryan keys his Mayday beacon just as U.S.S. Ad Astra parts the ice ring with her glowing cyan Harmonic Bow Deflector.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-mile-marker-98',
				trackId: '1-05',
				chapterShortTitle: 'Star City Ward',
				actLabel: 'Show 2 • Chapter 5 of 10',
				chapterTitle: 'Star City: Orbital Ward & The Four-Spotter Protocol T-10 Circle',
				chapterUrl:
					'https://books.raggiesoft.com/stardust-engine/book-2-live-in-chicago-mile-marker-98-1989-1990/chapter-2-mile-marker-98-protocol-t-10-december-10-1990/part-1-mile-marker-98-protocol-t-10-1990',
				pov: "Ryan O'Connell",
				storySummary:
					'Star City General Hospital becomes an orbital medical ring where Cassidy, Holly, Evan, and Tyler master the navy Protocol T-10 binder and Ryan reclaims center stage on his own push-rims.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-mile-marker-98',
				trackId: '1-06',
				chapterShortTitle: "Anchor's Hold",
				actLabel: 'Show 2 • Chapter 6 of 10',
				chapterTitle: 'Two Hulls, One Anchor & The Three-Sibling Guardrail',
				chapterUrl:
					'https://books.raggiesoft.com/stardust-engine/book-2-live-in-chicago-mile-marker-98-1989-1990/chapter-2-mile-marker-98-protocol-t-10-december-10-1990/part-1-mile-marker-98-protocol-t-10-1990',
				pov: "Ryan O'Connell",
				storySummary:
					'A soaring power-ballad tribute to Cassidy and Holly flanking Ryan on left and right—two survivors moving forward together as one.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-mile-marker-98',
				trackId: '1-07',
				chapterShortTitle: 'Penumbra: Transit',
				actLabel: 'Show 2 • Chapter 7 of 10 • Eclipse Mirror',
				chapterTitle: 'Crossing the Exact Same Eclipse Shadow Together on the Way Home',
				pov: "Ryan & Cassidy O'Connell",
				storySummary:
					'Chapter seven again, and the same golden-rimmed planetary shadow from Show 1—only this time Ryan is not alone in the dark, with Cassidy at the helm beside him.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-mile-marker-98',
				trackId: '1-08',
				chapterShortTitle: 'Artificial Gravity',
				actLabel: 'Show 2 • Chapter 8 of 10',
				chapterTitle: 'Unbolted Right Armrest & Six Strings in the 0.88G Skylight Lounge',
				pov: "Ryan & Cassidy O'Connell",
				storySummary:
					'Mirroring Cassidy’s Goldilocks Zone, Ryan unbolts his wheelchair’s right armrest for clean strumming clearance and reclaims his acoustic guitar beside Cassidy in the warm teak skylight lounge.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-mile-marker-98',
				trackId: '1-09',
				chapterShortTitle: 'Friction: Reentry',
				actLabel: 'Show 2 • Chapter 9 of 10',
				chapterTitle: '"SHE’S! MY! SISTER!" & Burning the Contract in Reentry Plasma',
				chapterUrl:
					'https://books.raggiesoft.com/stardust-engine/book-3-friction-hard-reset-1991-1997/chapter-1-the-beverly-hills-trap-shes-my-sister-september-1992/the-beverly-hills-trap-shes-my-sister-september-1992',
				pov: "Ryan & Cassidy O'Connell with Holly, Evan & Tyler",
				storySummary:
					'Bringing Cassidy’s 1992 Friction shuttle painting to life in blazing atmospheric reentry, Ryan holds his sister’s hand and roars into the open transponder as the corporate clipboard and contract burn to harmless embers outside.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2003-mile-marker-98',
				trackId: '1-10',
				chapterShortTitle: 'Twin Moons: Touchdown',
				actLabel: 'Show 2 • Chapter 10 of 10 • Grand Finale',
				chapterTitle: 'Wheels Down on Solid Ground & The Narrator Raises the House Lights',
				chapterUrl:
					'https://books.raggiesoft.com/stardust-engine/book-6-reignition-live-at-the-crucible-2015-2016/chapter-1-live-at-the-crucible-may-21-2016/part-4-acts-iii-iv-ad-astra-cosmic-tidal-lock-mile-marker-98',
				pov: "Ryan & Cassidy O'Connell",
				storySummary:
					'Arena-rock guitar and cosmic analog synths lock into equal gravity as both moons touch down safely at home and the Planetarium Narrator bids every viewer goodnight.'
			}
		]
	},
	{
		slug: 'live-in-chicago-true-concert',
		title: 'Live in Chicago — The True Concert & Dressing Room 3 [Show 1]',
		ogTitle: 'Live in Chicago (1989 True Concert) — Story Cinema™',
		ogDescription:
			"Watch Show 1 of The Stardust Engine's 7-chapter Live in Chicago Story Cinema™: the real 1989 opening slot and Dressing Room 3.",
		subtitle: 'Official Seven-Chapter 1989 Archival Reconstruction Story Cinema™ Feature',
		curator: 'Engine Room Records Archive (Holly, Ryan, Cassidy, Evan & Tyler)',
		artistSlug: 'the-stardust-engine',
		year: 'Recorded Oct 14, 1989 • Released 1990 (7 Chapters • 25 min 38 sec)',
		badge: 'Official 7-Chapter Story Cinema™ Feature (Show 1)',
		isStoryCinemaMovie: true,
		artwork:
			'https://assets.raggiesoft.com/engine-room-records/playlists/live-in-chicago-true-concert/cover.jpg?v=23fced0e',
		socialPreview:
			'https://assets.raggiesoft.com/engine-room-records/playlists/live-in-chicago-true-concert/social-preview.jpg?v=9fcb24d8',
		description:
			"Experience what actually happened on October 14, 1989 at The Midwest Horizon Arena outside Chicago when The Stardust Engine walked onto a cramped twelve-foot plywood opening-act apron ahead of lifelong Blacksburg family friends Ray Dalton and Iron Ridge—from scattered early arrivals under half-dimmed work lights and a sabotaged Front-of-House synthesizer mix to Ryan anchoring Cassidy spine-to-spine on stage and Holly's post-reclamation backstage reconstructions of Dressing Room 3 and attorney David Gideon on speakerphone.",
		storyParagraphs: [
			"Recorded on October 14, 1989 and released by Apex Records in 1990, Live in Chicago captures The Stardust Engine locked inside a strict thirty-minute support-act box (7:30 to 8:00 PM) opening for family friends Ray Dalton and Iron Ridge. Up until this exact night, nobody in the general public knew Ryan and Cassidy O'Connell were siblings at all—because they shared a surname, Apex had marketed them since 1987 as a husband-and-wife team, wanting only Cassidy singing out front with Ryan at her side as her guitar-playing husband. Stepping out in plain Blacksburg autumn flannels and knits—with zero CPI shirts permitted on stage because Apex held no collegiate licensing agreement—twenty-five-year-old Ryan steps up to his microphone and introduces twenty-two-year-old Cassidy as his sister without clearing a word with Los Angeles.",
			"Across seven sequential chapters, the cavernous arena bowl gradually fills from scattered pockets of early arrivals into a packed, roaring changeover crowd while twenty-year-old Holly audits the sabotaged Front-of-House faders with her stopwatch. When singing 'If You Walked Away' (Track 4) plunges Cassidy into visceral abandonment terror and label rep Arthur Pembrook lunges out of the wing shouting 'THREE MORE!', Ryan pulls every eye onto himself on 'Light Up the Night' before pressing his spine flush against Cassidy's back through the guitar solo of 'My Anchor Holds'.",
			"Added after the fact by Holly O'Connell for the Engine Room Records archival re-release—because neither moment was ever part of any 1990 broadcast—the closing frames of Track 7 follow the family behind the Stage-Left curtain into dimly lit Dressing Room 3, where Cassidy sobs in Ryan's arms under his wool coat while Evan and Tyler stand sentry at the bolted door, and into Ray Dalton's production office at 10:45 PM, where Ray puts entertainment attorney David Gideon on speakerphone to crush Apex's retaliation cold."
		],
		loreUrl: 'https://stardust.raggiesoft.com/story/crash-of-90',
		bookUrl:
			'https://books.raggiesoft.com/stardust-engine/book-2-live-in-chicago-mile-marker-98-1989-1990/chapter-1-live-in-chicago-the-thirty-minute-box-the-backstage-vow-october-14-1989/part-2-the-thirty-minute-box-the-onstage-anchor-the-backstage-vow',
		hubBookUrl: 'https://books.raggiesoft.com/stardust-engine',
		crossUniverseLinks: [
			{
				label: 'Behind-the-Scenes Documentary • Watch Afternoon Prequel',
				title: 'Behind the Scenes: "If You Walked Away" (October 14, 1989 Daytime Chicago Shoot)',
				description:
					'Go inside the blacked-out Chicago brick loft hours ahead of the concert—preserved in the archive at Cassidy’s insistence—to see how Apex’s afternoon camera shoot rewired an ordinary breakup song into raw abandonment terror.',
				url: 'https://music.raggiesoft.com/the-stardust-engine/1989-neon-hearts/if-you-walked-away'
			},
			{
				label: 'Dual-Show Contrast • Watch Companion Cut',
				title: 'Compare With Show 2: 1990 Apex Records Airbrushed Promo Cut',
				description:
					'Watch the exact same live master tape through the sugary hand-airbrushed pastel-pink and cyan neon-heart fantasy Apex Records tried to market in 1990.',
				url: 'https://music.raggiesoft.com/playlists/live-in-chicago-apex-promo'
			}
		],
		trackSpecs: [
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1990-live-in-chicago',
				trackId: '1-01',
				stageShowId: 'chicago-1989-true-concert',
				chapterShortTitle: 'The Stardust Engine',
				actLabel: 'Show 1 • Chapter 1 of 7 • 7:30 PM Downbeat',
				chapterTitle: '"And This Is My Sister, Cassidy!" & The Buried Chorus Leitmotif',
				chapterUrl:
					'https://books.raggiesoft.com/stardust-engine/book-2-live-in-chicago-mile-marker-98-1989-1990/chapter-1-live-in-chicago-the-thirty-minute-box-the-backstage-vow-october-14-1989/part-2-the-thirty-minute-box-the-onstage-anchor-the-backstage-vow',
				pov: "Ryan & Holly O'Connell",
				storySummary:
					'Before scattered pockets of early arrivals under half-dimmed work lights, Ryan reveals on tape that Cassidy is his sister while Holly logs the Front-of-House engineer muting Cassidy’s cherished synthesizer response.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1990-live-in-chicago',
				trackId: '1-02',
				stageShowId: 'chicago-1989-true-concert',
				chapterShortTitle: 'Neon Hearts',
				actLabel: 'Show 1 • Chapter 2 of 7',
				chapterTitle: "Pembrook's Gold Watch & Fifteen Beats Faster",
				chapterUrl:
					'https://books.raggiesoft.com/stardust-engine/book-2-live-in-chicago-mile-marker-98-1989-1990/chapter-1-live-in-chicago-the-thirty-minute-box-the-backstage-vow-october-14-1989/part-2-the-thirty-minute-box-the-onstage-anchor-the-backstage-vow',
				pov: 'Evan, Tyler & Ryan',
				storySummary:
					'As Arthur Pembrook taps his gold watch in the Stage-Right wing, furious twins Evan and Tyler drive the rhythm section fifteen beats per minute faster across the bare plywood apron.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1990-live-in-chicago',
				trackId: '1-03',
				stageShowId: 'chicago-1989-true-concert',
				chapterShortTitle: 'Dancing in the Neon',
				actLabel: 'Show 1 • Chapter 3 of 7',
				chapterTitle: 'Stopping Mid-Step on the Concourse Aisle Stairs',
				chapterUrl:
					'https://books.raggiesoft.com/stardust-engine/book-2-live-in-chicago-mile-marker-98-1989-1990/chapter-1-live-in-chicago-the-thirty-minute-box-the-backstage-vow-october-14-1989/part-2-the-thirty-minute-box-the-onstage-anchor-the-backstage-vow',
				pov: "Cassidy & Ryan O'Connell",
				storySummary:
					'Headliner fans walking down the lower-bowl aisle stairs with sodas and popcorn stop mid-step to watch Cassidy and Ryan trade urgent synth-rock hooks.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1990-live-in-chicago',
				trackId: '1-04',
				stageShowId: 'chicago-1989-true-concert',
				chapterShortTitle: 'If You Walked Away',
				actLabel: 'Show 1 • Chapter 4 of 7 • The Trigger',
				chapterTitle: 'Cold Blue Spotlights & The Three-Finger Ambush',
				chapterUrl:
					'https://books.raggiesoft.com/stardust-engine/book-2-live-in-chicago-mile-marker-98-1989-1990/chapter-1-live-in-chicago-the-thirty-minute-box-the-backstage-vow-october-14-1989/part-2-the-thirty-minute-box-the-onstage-anchor-the-backstage-vow',
				pov: "Cassidy & Ryan O'Connell",
				storySummary:
					'Cold blue spotlights plunge Cassidy into literal abandonment terror; when her voice cracks and Ryan grabs his volume knob to stop, Pembrook lunges onto the apron shouting "THREE MORE!"'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1990-live-in-chicago',
				trackId: '1-05',
				stageShowId: 'chicago-1989-true-concert',
				chapterShortTitle: 'Light Up the Night',
				actLabel: 'Show 1 • Chapter 5 of 7 • Triage',
				chapterTitle: 'Front-Lip Distraction & Monitor World Mobilizes',
				chapterUrl:
					'https://books.raggiesoft.com/stardust-engine/book-2-live-in-chicago-mile-marker-98-1989-1990/chapter-1-live-in-chicago-the-thirty-minute-box-the-backstage-vow-october-14-1989/part-2-the-thirty-minute-box-the-onstage-anchor-the-backstage-vow',
				pov: 'Ryan, Gordy & Ray Dalton',
				storySummary:
					'Ryan charges the front lip to pull every eye off Cassidy while Stage-Left engineer Gordy hears her pre-fader breathing, alerts Holly, and Ray Dalton sends Mac Kowalski to clear Dressing Room 3.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1990-live-in-chicago',
				trackId: '1-06',
				stageShowId: 'chicago-1989-true-concert',
				chapterShortTitle: 'My Anchor Holds',
				actLabel: 'Show 1 • Chapter 6 of 7 • The Onstage Anchor',
				chapterTitle: 'Spine-to-Spine Deep-Pressure Grounding on Cassidy’s Riser',
				chapterUrl:
					'https://books.raggiesoft.com/stardust-engine/book-2-live-in-chicago-mile-marker-98-1989-1990/chapter-1-live-in-chicago-the-thirty-minute-box-the-backstage-vow-october-14-1989/part-2-the-thirty-minute-box-the-onstage-anchor-the-backstage-vow',
				pov: "Ryan & Cassidy O'Connell",
				storySummary:
					'Abandoning center stage, Ryan moves beside Cassidy’s keyboard rig and pivots flush back-to-back during the guitar solo so his spine physically anchors hers in front of the swelling arena.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1990-live-in-chicago',
				trackId: '1-07',
				stageShowId: 'chicago-1989-true-concert',
				chapterShortTitle: 'Electric Color & Dressing Room 3',
				actLabel: 'Show 1 • Chapter 7 of 7 • Archival Epilogue',
				chapterTitle: 'The Packed-Bowl Sprint, Dressing Room 3 & David Gideon on Speakerphone',
				chapterUrl:
					'https://books.raggiesoft.com/stardust-engine/book-2-live-in-chicago-mile-marker-98-1989-1990/chapter-1-live-in-chicago-the-thirty-minute-box-the-backstage-vow-october-14-1989/part-3-the-headliner-s-nuclear-option-attorney-david-gideon-on-the-line',
				pov: 'The Five Cousins & Ray Dalton',
				storySummary:
					'After racing to the final chord before the now-packed bowl, Holly’s archival reconstructions show Cassidy sobbing in Ryan’s arms inside Dressing Room 3 and Ray Dalton putting attorney David Gideon on speakerphone.'
			}
		]
	},
	{
		slug: 'live-in-chicago-apex-promo',
		title: 'Live in Chicago — 1990 Apex Records Airbrushed Promo Cut [Show 2]',
		ogTitle: 'Live in Chicago (1990 Apex Promo Cut) — Story Cinema™',
		ogDescription:
			"Watch Show 2 of Live in Chicago: Apex Records' hand-airbrushed 1990 neon-heart fantasy preserved with Holly's archival stamp.",
		subtitle: 'The Fabricated Pastel Neon-Heart Fantasy Preserved for Historical Record',
		curator: "Apex Records Creative Services (1990) • Archived by Holly O'Connell",
		artistSlug: 'the-stardust-engine',
		year: '1990 Promotional Cut (7 Chapters • 25 min 38 sec)',
		badge: 'Official 7-Chapter Historical Archive Feature (Show 2)',
		isStoryCinemaMovie: true,
		artwork:
			'https://assets.raggiesoft.com/engine-room-records/playlists/live-in-chicago-apex-promo/cover.jpg?v=23fced0e',
		socialPreview:
			'https://assets.raggiesoft.com/engine-room-records/playlists/live-in-chicago-apex-promo/social-preview.jpg?v=458a0238',
		description:
			"Preserved intact in the Engine Room Records historical vault after the September 1992 master reclamation—with Holly O'Connell's archival and fictional Story Cinema™ disclaimer stamped across its opening and closing cards—Show 2 presents the hand-airbrushed pastel-pink and electric-cyan fantasy Apex Records tried to manufacture out of October 14, 1989.",
		storyParagraphs: [
			"When Ray Dalton and attorney David Gideon blocked Apex Records from punishing The Stardust Engine over Ryan's unauthorized 'my sister' introduction in Chicago, Los Angeles retaliated the only petty way left: burying radio promotion while commissioning a glossy hand-airbrushed pastel-pink and electric-cyan sleeve to pitch the band for a suburban shopping-mall atrium tour.",
			"Show 2 recreates that despised 1990 corporate art direction across all seven chapters: papering over the first fourteen seconds of Track 1 with a flashy broadcast title slate, dressing Cassidy in heavy glam makeup, hoop earrings, and acid-wash denim alongside Ryan in a pastel color-block windbreaker (while reluctantly leaving their prescription glasses on), giving only Cassidy a vocal microphone while omitting Ryan's mic altogether (because Apex didn't know what to do with the band and only wanted Cassidy to sing with Ryan standing beside her as her guitar-playing husband), pushing Evan and Tyler into anonymous dark silhouettes in pink dry-ice fog beneath three giant neon hearts, and erasing Holly entirely.",
			"Watched side by side with Show 1, the contrast makes clear why seeing that finished 1990 sleeve in the back of the Holt Freighter touring van broke Cassidy's heart—and why Holly insisted on keeping the corporate promo cut in the archive with her two-line historical disclaimer stamped permanently across the bottom."
		],
		loreUrl: 'https://stardust.raggiesoft.com/story/crash-of-90',
		bookUrl:
			'https://books.raggiesoft.com/stardust-engine/book-2-live-in-chicago-mile-marker-98-1989-1990/chapter-2-mile-marker-98-protocol-t-10-brothers-keeper-1990-1991/part-1-mile-marker-98-protocol-t-10-1990',
		hubBookUrl: 'https://books.raggiesoft.com/stardust-engine',
		crossUniverseLinks: [
			{
				label: 'Dual-Show Contrast • Watch Real Concert First',
				title: 'Compare With Show 1: The True Concert & Dressing Room 3 (1989)',
				description:
					'Switch to the photorealistic 1989 reconstruction to see what actually happened on the bare twelve-foot plywood apron and behind the bolted door of Dressing Room 3.',
				url: 'https://music.raggiesoft.com/playlists/live-in-chicago-true-concert'
			},
			{
				label: 'Behind-the-Scenes Documentary • Preserved at Cassidy’s Request',
				title: 'Behind the Scenes: "If You Walked Away" (October 14, 1989 Daytime Chicago Shoot)',
				description:
					'Watch the archival behind-the-scenes documentary reconstruction of the afternoon Chicago loft shoot that Cassidy hated—yet begged Holly to keep on the record as proof of how Apex mishandled the band.',
				url: 'https://music.raggiesoft.com/the-stardust-engine/1989-neon-hearts/if-you-walked-away'
			}
		],
		trackSpecs: [
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1990-live-in-chicago',
				trackId: '1-01',
				stageShowId: 'apex-1990-neon-hearts-fantasy',
				chapterShortTitle: 'Apex Title Slate & Dream Stage',
				actLabel: 'Show 2 • Chapter 1 of 7 • Corporate Cover-Up',
				chapterTitle: 'Papering Over "My Sister" With Pastel Neon Hearts',
				pov: 'Apex Records Creative Services (1990)',
				storySummary:
					'A flashy 1990 broadcast slate covers up Ryan’s spoken sibling introduction before cutting into an airbrushed pink-and-cyan mega-stage where Evan and Tyler are reduced to dark silhouettes.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1990-live-in-chicago',
				trackId: '1-02',
				stageShowId: 'apex-1990-neon-hearts-fantasy',
				chapterShortTitle: 'Neon Hearts (Promo)',
				actLabel: 'Show 2 • Chapter 2 of 7',
				chapterTitle: 'Airbrushed Neon Rain & Checkerboard Pop Gloss',
				pov: 'Apex Records Creative Services (1990)',
				storySummary:
					'Glowing pastel rain streaks and an illuminated pink-and-cyan checkerboard floor paint the sophomore title track as carefree teen mall-pop.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1990-live-in-chicago',
				trackId: '1-03',
				stageShowId: 'apex-1990-neon-hearts-fantasy',
				chapterShortTitle: 'Dancing in the Neon (Promo)',
				actLabel: 'Show 2 • Chapter 3 of 7',
				chapterTitle: 'Laser-Club Silhouettes & Swirling Neon Rings',
				pov: 'Apex Records Creative Services (1990)',
				storySummary:
					'Sweeping laser fans and neon light rings invent a packed dance-club crowd and pasted-on teen-magazine clapping poses.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1990-live-in-chicago',
				trackId: '1-04',
				stageShowId: 'apex-1990-neon-hearts-fantasy',
				chapterShortTitle: 'If You Walked Away (Promo)',
				actLabel: 'Show 2 • Chapter 4 of 7',
				chapterTitle: 'The Split Neon Heart & Soap-Opera Melodrama',
				pov: 'Apex Records Creative Services (1990)',
				storySummary:
					'Unaware of Cassidy’s literal abandonment panic, Los Angeles illustrates the ballad under a zig-zag broken neon heart with Ryan posed half-turned away in the mist.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1990-live-in-chicago',
				trackId: '1-05',
				stageShowId: 'apex-1990-neon-hearts-fantasy',
				chapterShortTitle: 'Light Up the Night (Promo)',
				actLabel: 'Show 2 • Chapter 5 of 7',
				chapterTitle: 'Stadium Lasers Over an Invisible Crisis',
				pov: 'Apex Records Creative Services (1990)',
				storySummary:
					'Wall-to-wall pink-and-cyan stadium lasers and guitar-hero grins mask the exact three minutes where Cassidy was crying silently on classical autopilot.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1990-live-in-chicago',
				trackId: '1-06',
				stageShowId: 'apex-1990-neon-hearts-fantasy',
				chapterShortTitle: 'My Anchor Holds (Promo)',
				actLabel: 'Show 2 • Chapter 6 of 7',
				chapterTitle: 'Selling a Sibling Rescue as a Couple’s Power Ballad',
				pov: 'Apex Records Creative Services (1990)',
				storySummary:
					'Where the real Ryan pressed his spine against Cassidy’s back to keep her upright, Show 2 frames them gazing dreamily across a single giant glowing neon heart.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1990-live-in-chicago',
				trackId: '1-07',
				stageShowId: 'apex-1990-neon-hearts-fantasy',
				chapterShortTitle: 'Fake Curtain Call & Archival Stamp',
				actLabel: 'Show 2 • Chapter 7 of 7 • Closing Slate',
				chapterTitle: 'Pastel Confetti Bow & "Thank You for Watching" With Holly’s Disclaimer',
				pov: "Apex Records (1990) & Holly O'Connell (Archival Stamp)",
				storySummary:
					'A fabricated confetti bow fades into Apex’s "Thank You for Watching" card—permanently stamped at the bottom with Holly O’Connell’s Engine Room Records archival and fictional Story Cinema™ disclaimer.'
			}
		]
	},
	{
		slug: 'john-and-erin',
		title: 'Before the Distance: The Story of John & Erin',
		ogTitle: 'Before the Distance: The Story of John & Erin',
		ogDescription:
			"Stream the 5-song narrative playlist of fraternal twins John & Erin (Ryan & Cassidy O'Connell) by The Stardust Engine.",
		subtitle: 'A Five-Song Twin Narrative by The Stardust Engine',
		curator: "The Stardust Engine (Ryan & Cassidy O'Connell)",
		artistSlug: 'the-stardust-engine',
		year: '2004–2007 (Set at CPI, 2004–2005)',
		badge: 'Official Story Playlist & Book Soundtrack',
		artwork: 'https://assets.raggiesoft.com/engine-room-records/playlists/john-and-erin/cover.jpg?v=73bcdc6e',
		socialPreview:
			'https://assets.raggiesoft.com/engine-room-records/playlists/john-and-erin/social-preview.jpg?v=14b39c20',
		description:
			"Follow the complete five-song story of fraternal twins John and Erin (portrayed by Ryan and Cassidy O'Connell) across Commonwealth Polytechnic Institute's hilly Blacksburg campus—from a fatal CD track skip at a Kincaid Hall speed-dating event and an executive rescue in the chaotic bus lineup along Commonwealth Mall to finding sanctuary and completing the circle of sibling protection.",
		storyParagraphs: [
			"Originally published by Ryan and Cassidy O'Connell in the liner booklet of 2004's Progress Street and completed on 2007's archival compilation Lost Sounds, 'Before the Distance: The Story of John & Erin' is one of The Stardust Engine's most iconic pieces of in-universe fiction. Portrayed visually by Ryan and Cassidy themselves, fraternal twins John and Erin both use heavy-duty motorized power wheelchairs to navigate the steep, five-percent Ironstone grades of Commonwealth Polytechnic Institute (CPI) in Blacksburg, Virginia.",
			"The five-song arc traces how a simple accident—a student organizer fat-fingering the skip button at a campus speed-dating mixer in Kincaid Hall, bypassing the gentle three-minute ballad 'Seconds Into Forever' and blasting the 150-BPM warning anthem 'Thunder in the Rain'—leads quiet, analytical John into the orbit of a manipulative abuser named Valerie.",
			"When Erin meets a hollowed-out John in the freezing November 2004 rain along Commonwealth Mall beneath The Keystone Bridge—back before the CPI Transit Center was built, when every Blue Ridge Transit bus lined up bumper-to-bumper along the curb in a chaotic, diesel-choked gauntlet ('Before the Distance')—she refuses to let the steel bus doors close between them, reversing her power wheelchair straight down the wet aluminum front-door ramp to pull her brother aboard. After healing inside the locked perimeter of Erin's Progress Street apartment ('Sanctuary in the Storm'), John completes the circle the following spring ('Not Her'), recognizing a slick predator boxing Erin's wheelchair into a Kincaid Hall alcove and wedging his own chair between them."
		],
		loreUrl: 'https://stardust.raggiesoft.com/story/john-and-erin',
		bookUrl: 'https://books.raggiesoft.com/erin',
		hubBookUrl: 'https://books.raggiesoft.com/library',
		crossUniverseLinks: [
			{
				label: 'The Rachel Narrative • Nov 2006',
				title: "Jessica's Train Ride (Kent Station vs. Commonwealth Mall)",
				description:
					"When Jessica leaves her brother Michael on the platform at Kent Station and hears 'Before the Distance' on shuffle, she remembers reading The Stardust Engine's story of John and Erin—realizing in horror that unlike Erin along Commonwealth Mall, she let the steel doors close without pulling her brother aboard.",
				url: 'https://books.raggiesoft.com/rachel/a-few-small-repairs/the-weekend-shift/part-3-the-pantry-algorithm'
			},
			{
				label: 'CPI Campus Lore • Freddie & Paige',
				title: 'Why Freddie & Paige Recognize "Thunder in the Rain"',
				description:
					"Having read the Progress Street liner notes as CPI freshmen after seeing The Stardust Engine at Kincaid Hall, Freddie and Paige wonder why they've heard 'Thunder in the Rain' before—until they connect the 150-BPM stadium anthem to John's speed-dating ambush.",
				url: 'https://stardust.raggiesoft.com/story/crucible'
			}
		],
		trackSpecs: [
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2004-progress-street',
				trackId: 'the-stardust-engine-2004-progress-street-1-3',
				actLabel: 'Act I • Chapter 1, Scene 1',
				chapterTitle: 'The Three-Minute Bell',
				chapterUrl:
					'https://books.raggiesoft.com/erin/before-the-distance-the-story-of-john-erin/seconds-into-thunder/part-1-the-three-minute-bell',
				pov: "John (Ryan O'Connell)",
				storySummary:
					'At the Kincaid Hall speed-dating mixer on CPI\'s hilly campus, Erin convinces her twin brother John to take a chance. The organizer cues up this 85-BPM romantic ballad ("It only takes three minutes to believe") to time the rotations—before a clumsy finger changes everything.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2004-progress-street',
				trackId: 'the-stardust-engine-2004-progress-street-1-4',
				actLabel: 'Act II • Chapter 1, Scene 2',
				chapterTitle: 'Table Four',
				chapterUrl:
					'https://books.raggiesoft.com/erin/before-the-distance-the-story-of-john-erin/seconds-into-thunder/part-2-table-four',
				pov: "John (Ryan O'Connell)",
				storySummary:
					'Just as Valerie sits down at Table 4 across from John\'s power wheelchair in Kincaid Hall, the DJ accidentally skips Track 3 and blasts "Thunder in the Rain" at 150 BPM. Blinded by the adrenaline and Valerie\'s intense love-bombing, John doesn\'t realize he has just met his abuser—even as the chorus literally flashes "Danger" in red.'
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2004-progress-street',
				trackId: 'the-stardust-engine-2004-progress-street-1-8',
				actLabel: 'Act III • Chapter 2, Scenes 1–2',
				chapterTitle: 'The Frayed Mask / When the Steel Doors Close',
				chapterUrl:
					'https://books.raggiesoft.com/erin/before-the-distance-the-story-of-john-erin/before-the-distance/part-1-the-frayed-mask',
				pov: "Erin (Cassidy O'Connell)",
				storySummary:
					"Two months later in the chaotic pre-Transit-Center curbside bus lineup along Commonwealth Mall beneath The Keystone Bridge, Erin sees the frayed mask on John's face while Valerie grips his sleeve. Refusing to let the steel doors close between them, Erin reverses her power wheelchair down the front boarding ramp of the Blue Ridge Transit bus, takes John's hand, and pulls him aboard with her."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2007-lost-sounds',
				trackId: 'the-stardust-engine-2007-lost-sounds-1-13',
				actLabel: 'Act IV • Chapter 3, Scene 1',
				chapterTitle: 'The Locked Perimeter',
				chapterUrl:
					'https://books.raggiesoft.com/erin/before-the-distance-the-story-of-john-erin/sanctuary-in-the-storm/the-locked-perimeter',
				pov: 'John & Erin Duet',
				storySummary:
					"Twenty-four hours after their escape on the Blue Ridge Transit bus from Commonwealth Mall, with their two power wheelchairs charging side by side and the deadbolt locked against the November storm, John finds his safe harbor in his twin sister Erin's ground-floor apartment on Progress Street."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2007-lost-sounds',
				trackId: 'the-stardust-engine-2007-lost-sounds-1-14',
				actLabel: 'Act V • Chapter 4, Scene 1',
				chapterTitle: 'The Practiced Smile',
				chapterUrl:
					'https://books.raggiesoft.com/erin/before-the-distance-the-story-of-john-erin/not-her/the-practiced-smile',
				pov: 'John & Erin Duet',
				storySummary:
					"The following spring, John spots a slick predator boxing Erin's power wheelchair into a recessed Ironstone alcove outside Kincaid Hall Auditorium. Recognizing the isolating script immediately, John shifts his chair into high gear, wedges his steel frame between them, and rescues his sister just as she rescued him."
			}
		]
	},
	{
		slug: 'cosmic-tidal-lock-sound',
		title: 'The Cosmic Tidal Lock Sound™',
		ogTitle: 'The Cosmic Tidal Lock Sound™ — The Stardust Engine',
		ogDescription:
			"Stream the 20-track evolution of Cassidy O'Connell's Cosmic Tidal Lock Sound™, from Moon 1 and Escape Velocity to Starfield Calibration.",
		subtitle:
			"Cassidy O'Connell's Signature Space-Synth Architecture (1997–2011 • Thematic 1986 Origin)",
		curator: "Cassidy O'Connell (with her Safe Person, Ryan O'Connell)",
		artistSlug: 'the-stardust-engine',
		year: '1997–2011 (1997 Hard Reset • 2001 Midnight Drivers • 2011 Starfield Calibration)',
		badge: 'Official Sonic Architecture & Lore Playlist',
		artwork:
			'https://assets.raggiesoft.com/engine-room-records/playlists/cosmic-tidal-lock-sound/cover.jpg?v=32bd7e1f',
		socialPreview:
			'https://assets.raggiesoft.com/engine-room-records/playlists/cosmic-tidal-lock-sound/social-preview.jpg?v=2c02b0f9',
		description:
			"Experience the 20-track evolution of Cassidy O'Connell's signature 'Cosmic Tidal Lock Sound™'—anchored by her brother and safe person Ryan O'Connell. Opening with 1997's catalyst track 'Moon 1 (Tidal Lock)', visiting 2001's retro-engineered 'Terminal Velvet' (created in 2001 to thematically represent a 1986 song Apex Records would have cut before Cassidy had a name for the style), ascending through the three-part 'Apoapsis Suite' and her 15-minute autobiographical resume masterpiece 'Escape Velocity (Ad Astra)', and culminating in all 14 tracks of 2011's 'Starfield Calibration'.",
		storyParagraphs: [
			"During The Stardust Engine's corporate era under Apex Records (1987–1992), keyboardist and Chief Audio Architect Cassidy O'Connell was forced to suppress her sprawling, zero-gravity analog synthesizer landscapes in favor of radio-friendly pop sheen. That corporate captivity ended abruptly in September 1992 with the 'Friction Catastrophe'—when rogue executive Julian Vance, unaware of Ryan's paralysis and falsely assuming Ryan and Cassidy were a married couple, demanded the explicit 'Shot 12' at a Los Angeles warehouse photo shoot. After Ryan's furious outcry ('SHE'S MY SISTER!'), younger sister Holly O'Connell used Vance's misconduct to force Apex Records to void their contract in 1992 and founded Engine Room Records.",
			"After purging the raw trauma of 1992 on 1995's The Warehouse Tapes, Cassidy built Disc 2 of 1997's Hard Reset ('The Engine Room') as a weightless orbital sanctuary for herself and her brother Ryan—whom Cassidy considers her safe person. It was while engineering 'Moon 1 (Tidal Lock)' in 1997 that Cassidy officially named her phase-locked, zero-gravity style 'The Cosmic Tidal Lock Sound™' (protected by Holly as an Engine Room Records trademark). Four years later, when the band recorded 2001's Midnight Drivers—a retro-engineered concept album built around the lone surviving 1987 title track to represent a 'lost' album Apex would have shelved—Cassidy composed 'Terminal Velvet' in 2001 as a fictional chronological paradox: a song written in 2001 using The Cosmic Tidal Lock Sound™, but thematically representing a 1986 cutting-room-floor track from before Cassidy had ever named the style.",
			"At the heart of this playlist sits the three-song 'Apoapsis Suite' ('Apoapsis', 'Second Apoapsis', and 'The Spectrum (True Color)') followed by the 15-minute-and-33-second magnum opus 'Escape Velocity (Ad Astra)'—Cassidy's most important piece of work and the #1 achievement she would list on her resume. It is her musical autobiography: she wrote the lyrics, she wrote the notes, and she directed the band (her family). The playlist concludes with all 14 tracks of 2011's Starfield Calibration, a silver-anniversary celebration of The Cosmic Tidal Lock Sound™ where Cassidy and Ryan intentionally tweaked the lyrics of their early songs for two reasons: first, to celebrate being free from Apex Records (rewriting lines born in 1980s corporate captivity from the perspective of open-orbit freedom), and second, for acoustic and phonetic vowel extension—replacing clipped, percussive rock consonants with open, sustained vowels and liquid consonants ('gliding,' 'velvet,' 'alignment,' 'starlight,' 'zero-G,' 'tidal lock,' 'sanctuary') designed to bloom and hang weightlessly inside the wide planetarium reverb tail."
		],
		loreUrl: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound',
		bookUrl: '',
		hubBookUrl: 'https://stardust.raggiesoft.com/story/ad-astra',
		crossUniverseLinks: [
			{
				label: 'The 1992 Emancipation • Friction Catastrophe',
				title: 'How the 1992 Warehouse Incident Ended Apex Records’ Control',
				description:
					"Read the archival dossier on the September 1992 'Shot 12' confrontation that ended the band's contract with Apex Records and led Holly O'Connell to found Engine Room Records.",
				url: 'https://stardust.raggiesoft.com/story/friction'
			},
			{
				label: 'Audio Engineering Dossier • 1997–2011',
				title: 'What Is "The Cosmic Tidal Lock Sound™"?',
				description:
					"Explore how Cassidy O'Connell engineered her zero-gravity synthesizer sanctuary with her brother and safe person Ryan O'Connell.",
				url: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound'
			}
		],
		trackSpecs: [
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1997-hard-reset',
				trackId: '2-04',
				actLabel: 'I. The Catalyst Track • Hard Reset (Disc 2, 1997)',
				chapterTitle: 'The First Song Created After Naming "The Cosmic Tidal Lock Sound™"',
				chapterUrl: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound',
				pov: "Cassidy O'Connell (Chief Audio Architect)",
				storySummary:
					"Five years after the 1992 Friction catastrophe freed the family from Apex Records, Cassidy created 'Moon 1 (Tidal Lock)' for Disc 2 of 1997's Hard Reset—the very first song she created after officially deciding that this zero-gravity style of music is called 'The Cosmic Tidal Lock Sound™.'"
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2001-midnight-drivers',
				trackId: '1-08',
				actLabel: 'II. The 2001 Retro-Engineered "1986" Paradox • Midnight Drivers (2001)',
				chapterTitle: 'Created in 2001 to Represent a 1986 Song Apex Would Have Cut',
				chapterUrl: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound',
				pov: "Cassidy O'Connell",
				storySummary:
					"Because only the title track of Midnight Drivers was actually recorded in 1987, Cassidy wrote and recorded 'Terminal Velvet' from scratch in 2001 (four years after 1997's Hard Reset) to build out the 'lost' album. Thematically, it was crafted to represent a 1986 song that Apex Records would have left on the cutting-room floor—meaning that within the story's thematic timeline, it represents the first song with this sound, before Cassidy had ever called it 'The Cosmic Tidal Lock Sound™.'"
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1997-hard-reset',
				trackId: '2-01',
				actLabel: 'III. The Apoapsis Suite (Part 1 of 3) • Hard Reset (1997)',
				chapterTitle: 'Movement I: The Farthest Point of the Orbit',
				chapterUrl: 'https://stardust.raggiesoft.com/story/hard-reset',
				pov: "Cassidy O'Connell",
				storySummary:
					"Opening The Apoapsis Suite—the three-song suite that launches Disc 2 of Hard Reset ('The Engine Room')—'Apoapsis' captures the exact orbital moment where a spacecraft reaches its farthest distance from gravity's pull and hangs in silent, weightless equilibrium."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1997-hard-reset',
				trackId: '2-02',
				actLabel: 'III. The Apoapsis Suite (Part 2 of 3) • Hard Reset (1997)',
				chapterTitle: 'Movement II: Stabilizing the Deep-Space Trajectory',
				chapterUrl: 'https://stardust.raggiesoft.com/story/hard-reset',
				pov: "Cassidy O'Connell",
				storySummary:
					"The second movement of The Apoapsis Suite deepens the harmonic lock. Instead of falling back toward the planet below, Cassidy's layered modular sequencers fire a secondary stabilization burn, locking the band into a permanent high-altitude orbit."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1997-hard-reset',
				trackId: '2-03',
				actLabel: 'III. The Apoapsis Suite (Part 3 of 3) • Hard Reset (1997)',
				chapterTitle: 'Movement III: Reclaiming 1987’s "Electric Color" in Unfiltered Light',
				chapterUrl: 'https://stardust.raggiesoft.com/story/hard-reset',
				pov: "Cassidy & Ryan O'Connell",
				storySummary:
					"Concluding The Apoapsis Suite, 'The Spectrum (True Color)' directly answers the band's 1987 Apex Records album Electric Color. Free from corporate neon and studio tampering, Cassidy refracts the full analog frequency spectrum across the void."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '1997-hard-reset',
				trackId: '2-06',
				actLabel: 'IV. The Resume Masterpiece (15:33) • Hard Reset (1997)',
				chapterTitle: 'Cassidy’s Musical Autobiography: Writer, Composer & Band Director',
				chapterUrl: 'https://stardust.raggiesoft.com/story/ad-astra',
				pov: "Cassidy O'Connell (Lyrics, Composition & Direction)",
				storySummary:
					"The 15-minute-and-33-second crown jewel of Cassidy O'Connell's career—her most important piece of work and the #1 composition she would list on her resume. 'Escape Velocity (Ad Astra)' is Cassidy's autobiography: she wrote the lyrics, she wrote every note of the score, and she directed the band (her family: brother Ryan and twin cousins Evan and Tyler) through its four sweeping movements."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2011-starfield-calibration',
				trackId: '1-01',
				actLabel: 'V. The 2011 Celebration • Starfield Calibration (Track 1)',
				chapterTitle:
					'Written in 1986 When Evan & Tyler Joined • Released on 1987’s Electric Color',
				chapterUrl: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound',
				pov: "Cassidy & Ryan O'Connell",
				storySummary:
					"Like the rest of Electric Color, 'The Stardust Engine' was officially released in 1987 (buried by Apex Records at the end of the album as Track 13). However, it was the very first song Cassidy and Ryan O'Connell came up with in 1986 when their twin cousins Evan and Tyler Wright joined them at CPI. Too scared at the time to shop the song around, the four of them kept it to themselves and decided to use that first song to name their band. Launching 2011's Starfield Calibration, Cassidy re-engineers their 1986 origin anthem in The Cosmic Tidal Lock Sound™."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2011-starfield-calibration',
				trackId: '1-02',
				actLabel: 'V. The 2011 Celebration • Starfield Calibration (Track 2)',
				chapterTitle: '1987’s Title Track Refracted Through The Engine Room',
				chapterUrl: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound',
				pov: "Cassidy & Ryan O'Connell",
				storySummary:
					"Once symbol of Apex Records' 1987 commercial sheen, 'Electric Color' is reclaimed in a lush Cosmic Tidal Lock Mix where Cassidy's analog pads and Ryan's soaring guitar lines shimmer in synchronous orbit."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2011-starfield-calibration',
				trackId: '1-03',
				actLabel: 'V. The 2011 Celebration • Starfield Calibration (Track 3)',
				chapterTitle: 'Shattering the Artificial Dome',
				chapterUrl: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound',
				pov: "Cassidy O'Connell",
				storySummary:
					"Originally an indictment of corporate artifice, 'Plastic Sky' expands into a widescreen space-synth meditation as the artificial ceiling gives way to real starlight."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2011-starfield-calibration',
				trackId: '1-04',
				actLabel: 'V. The 2011 Celebration • Starfield Calibration (Track 4)',
				chapterTitle: 'Bridging the Orbital Distance',
				chapterUrl: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound',
				pov: "Cassidy & Ryan O'Connell",
				storySummary:
					"In this Cosmic Tidal Lock Mix, the emotional distance of 'Worlds Apart' becomes literal astrophysics—two bodies separated by vacuum yet bound together by unbreakable gravitational resonance."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2011-starfield-calibration',
				trackId: '1-05',
				actLabel: 'V. The 2011 Celebration • Starfield Calibration (Track 5)',
				chapterTitle: 'The Tether That Never Snaps',
				chapterUrl: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound',
				pov: "Ryan & Cassidy O'Connell",
				storySummary:
					"Re-envisioned with deep sub-octave analog bass pedals and crystalline bell arpeggios, 'My Anchor Holds' celebrates the family bond that kept Ryan and Cassidy grounded through every storm."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2011-starfield-calibration',
				trackId: '1-06',
				actLabel: 'V. The 2011 Celebration • Starfield Calibration (Track 6)',
				chapterTitle: 'Warm Vacuum Tubes in the Cold Void',
				chapterUrl: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound',
				pov: "Cassidy O'Connell",
				storySummary:
					"Cassidy strips away the 1980s gated snare and replaces it with a hypnotic, pulse-locked analog heartbeat, turning 'Neon Hearts' into an intimate nocturnal transmission."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2011-starfield-calibration',
				trackId: '1-07',
				actLabel: 'V. The 2011 Celebration • Starfield Calibration (Track 7)',
				chapterTitle: 'Looking Back at Earth from High Orbit',
				chapterUrl: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound',
				pov: "Ryan & Cassidy O'Connell",
				storySummary:
					"Stretching past five and a half minutes, 'Rearview Mirror (Cosmic Tidal Lock Mix)' transforms a highway reflection into an orbital look back at the decades the family traveled together."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2011-starfield-calibration',
				trackId: '1-08',
				actLabel: 'V. The 2011 Celebration • Starfield Calibration (Track 8)',
				chapterTitle: 'Breathing Inside the Pressurized Sanctuary',
				chapterUrl: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound',
				pov: "Cassidy O'Connell",
				storySummary:
					"A showcase for Cassidy's custom filter-bank modulation, 'Atmosphere (Cosmic Tidal Lock Mix)' surrounds the listener in shimmering, headphone-calibrated harmonic air."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2011-starfield-calibration',
				trackId: '1-09',
				actLabel: 'V. The 2011 Celebration • Starfield Calibration (Track 9)',
				chapterTitle: 'Zero Corporate Strings Attached',
				chapterUrl: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound',
				pov: "Cassidy & Ryan O'Connell",
				storySummary:
					"Originally a defiant statement of independence on 1997's Hard Reset, 'No Hidden Gravity' returns in a celebratory Cosmic Tidal Lock Mix where every frequency moves in transparent, uncoerced freedom."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2011-starfield-calibration',
				trackId: '1-10',
				actLabel: 'V. The 2011 Celebration • Starfield Calibration (Track 10)',
				chapterTitle: 'Newton’s First Law in Pure Analog Motion',
				chapterUrl: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound',
				pov: "Evan & Tyler Wright with Cassidy O'Connell",
				storySummary:
					"Twin cousins Evan and Tyler Wright lock their bass and drum pocket directly to Cassidy's master clock, proving that an object in motion stays in motion when no corporate friction slows it down."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2011-starfield-calibration',
				trackId: '1-11',
				actLabel: 'V. The 2011 Celebration • Starfield Calibration (Track 11)',
				chapterTitle: 'Replacing "If You Walked Away" • Safe in Ryan’s Tight Embrace',
				chapterUrl: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound',
				pov: "Cassidy O'Connell (Grounded by Her Safe Person, Ryan)",
				storySummary:
					"Originally written for 1997's Hard Reset to permanently replace 1989's 'If You Walked Away'—the forced Apex Records abandonment ballad that left Cassidy in tears backstage after every show—'Echoes in the Wire' is the story of Cassidy finding comfort, quiet, and safety when her brother and safe person Ryan is hugging her tightly. In this Cosmic Tidal Lock Mix, Cassidy wraps that deep-pressure grounding embrace in warm, zero-gravity analog pads."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2011-starfield-calibration',
				trackId: '1-12',
				actLabel: 'V. The 2011 Celebration • Starfield Calibration (Track 12)',
				chapterTitle: 'The 1986–2001 Nocturnal Highway Meets Deep Space',
				chapterUrl: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound',
				pov: "Ryan & Cassidy O'Connell",
				storySummary:
					"The title track of 2001's Midnight Drivers receives the full Cosmic Tidal Lock treatment—uniting the 1986 rejected-floor nocturnal synthwave aesthetic with the expansive starfield dome of 2011."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2011-starfield-calibration',
				trackId: '1-13',
				actLabel: 'V. The 2011 Celebration • Starfield Calibration (Track 13)',
				chapterTitle: 'Where the Blue Ridge Meets the Exosphere',
				chapterUrl: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound',
				pov: "Cassidy & Ryan O'Connell",
				storySummary:
					"As the calibration sequence approaches daybreak, 'The Horizon Line (Cosmic Tidal Lock Mix)' blends warm acoustic guitar textures with sweeping golden-amber synthesizer horizons."
			},
			{
				artistSlug: 'the-stardust-engine',
				albumSlug: '2011-starfield-calibration',
				trackId: '1-14',
				actLabel: 'V. The 2011 Celebration • Starfield Calibration (Track 14 • Finale)',
				chapterTitle: 'Sunrise Over the Orbital Observatory',
				chapterUrl: 'https://stardust.raggiesoft.com/story/cosmic-tidal-lock-sound',
				pov: 'The Stardust Engine',
				storySummary:
					"Closing both Starfield Calibration and this 20-track journey through The Cosmic Tidal Lock Sound™, 'Fade to Dawn (Cosmic Tidal Lock Mix)' brings the orbital observatory gently into the light of a new morning."
			}
		]
	},
	{
		slug: "luna-and-leo-complete-story",
		title: "Luna & Leo: The Complete Guiding Stars & Static & Silence Saga",
		ogTitle: "Luna & Leo Complete Musical Saga — The Paper Wall",
		ogDescription: "Stream all 39 story songs of Luna & Leo in narrative order: Guiding Stars (2000) plus Static & Silence Book 1 and Book 2 (2001).",
		subtitle: "Guiding Stars (2000) • Static & Silence, Book 1: The Long Road West • Book 2: The Journey Home (39 Songs)",
		curator: "The Paper Wall (Julian \"Leo\" Croft, Izzy \"Luna\" Croft & Bea \"Stella\" Croft)",
		artistSlug: "the-paper-wall",
		year: "2000–2001 (3-Album Narrative Saga • 39 Songs)",
		badge: "Complete 3-Album Book Soundtrack",
		artwork: "https://assets.raggiesoft.com/engine-room-records/playlists/luna-and-leo-complete-story/cover.jpg?v=91293d5c",
		socialPreview: "https://assets.raggiesoft.com/engine-room-records/playlists/luna-and-leo-complete-story/social-preview.jpg?v=3fbacc0c",
		description: "Hear the entire musical chronicle of Luna & Leo from start to finish in uninterrupted story order—opening with the warm 1980s found-family origin of Guiding Stars (2000) before moving directly through all 16 chapters of Static & Silence, Book 1: The Long Road West and all 15 chapters of Static & Silence, Book 2: The Journey Home.",
		storyParagraphs: [
			"Before the cross-country storm of Static & Silence, there was the safe harbor of Lisa Court and the private flute-and-synth check-in signal shared between Julian Croft (\"Leo\"), his twin sister Izzy (\"Luna\"), their older sister Bea (\"Stella\"), and his best friend Olivia. Opening this 39-song saga with the eight canonical narrative tracks of 2000’s Guiding Stars anchors the listener in everything Leo stood to lose—and everything waiting to pull him home.",
			"From the final chord of \"Two-Part Time\", the playlist steps straight onto the westward Prairie Coachworks intercity bus of 2001’s Static & Silence, Book 1: The Long Road West (\"Nineteen and Invincible\" through \"Shattered Voice, Silent Explosion\"), and continues without a break into 4:00 AM rain on the curbstone of Book 2: The Journey Home—following Route 165 to Burien, the TTY lifeline, the airport reunion of \"The Anchor Holds\", Flight 1138 back to Norfolk, and the triumphant family vow of \"This House Stands\"."
		],
		loreUrl: "https://engineroom.raggiesoft.com/artists/the-paper-wall",
		bookUrl: "https://books.raggiesoft.com/luna-leo",
		hubBookUrl: "https://books.raggiesoft.com/luna-leo",
		crossUniverseLinks: [
			{
				label: "Ocean View Archives • Complete Novel",
				title: "Read Luna & Leo in RaggieSoft Book Reader",
				description: "Experience the full literary chronicle of Leo, Luna, Stella, and Olivia alongside this 39-song trilogy soundtrack.",
				url: "https://books.raggiesoft.com/luna-leo"
			},
			{
				label: "Two-Book Rock Opera Edition",
				title: "Static & Silence: Complete Two-Book Rock Opera (Books 1 & 2 Only)",
				description: "Jump straight into the 31-song 2001 double rock opera joining Book 1: The Long Road West and Book 2: The Journey Home.",
				url: "https://music.raggiesoft.com/playlists/static-and-silence-complete"
			}
		],
		trackSpecs: [
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2000-guiding-stars",
				trackId: "1-01",
				actLabel: "Prologue • Guiding Stars • Track 1",
				chapterTitle: "Chasing the Sun",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "This track serves as an upbeat, triumphant 80s heartland rock anthem that establishes the foundation of Leo's \"found family\". Driven by bright synthesizers and soaring electric guitars, the song captures the pure, unfiltered optimism of a carefree summer road trip shared by Leo, his twin sister Luna, his older sister Stella, and his best friend Olivia. It highlights their profound bond and youthful energy, setting a joyful and hopeful baseline before the darker events of their future unfold."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2000-guiding-stars",
				trackId: "1-02",
				actLabel: "Prologue • Guiding Stars • Track 2",
				chapterTitle: "My Anchor",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A heartfelt 80s power ballad reflecting Leo's profound platonic love and trust for his best friend, Olivia."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2000-guiding-stars",
				trackId: "1-03",
				actLabel: "Prologue • Guiding Stars • Track 3",
				chapterTitle: "The Boy Inside",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A fierce, protective power ballad from Olivia's perspective, seeing Leo's true brilliance beyond his disability."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2000-guiding-stars",
				trackId: "1-04",
				actLabel: "Prologue • Guiding Stars • Track 4",
				chapterTitle: "The DeMarco Decree",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A high school rock anthem featuring a poignant flute interlude that represents Leo and Luna's private check-in signal."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2000-guiding-stars",
				trackId: "1-05",
				actLabel: "Prologue • Guiding Stars • Track 5",
				chapterTitle: "Radio Waves",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A high-energy, classic 80s FM radio hit celebrating late-night mixtape creation and youthful optimism."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2000-guiding-stars",
				trackId: "1-06",
				actLabel: "Prologue • Guiding Stars • Track 6",
				chapterTitle: "Guiding Stars",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The massive, triumphant 80s arena rock title track celebrating family, friendship, and unadulterated joy."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2000-guiding-stars",
				trackId: "1-07",
				actLabel: "Prologue • Guiding Stars • Track 7",
				chapterTitle: "The House on Lisa Court",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A New Wave-influenced rock anthem expressing profound gratitude for the safe home Stella built."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2000-guiding-stars",
				trackId: "1-08",
				actLabel: "Prologue • Guiding Stars • Track 8",
				chapterTitle: "Two-Part Time",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "An observational New Wave track highlighting the perfect, unspoken communication between Leo, Luna, and Stella."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-01",
				actLabel: "Book 1 • The Long Road West • Track 1",
				chapterTitle: "Nineteen and Invincible",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The album's powerful \"before\" picture. This two-part anthem opens with a heartfelt 80s power ballad capturing Leo's profound sense of safety and contentment with his \"three guiding stars\"—his sisters, Stella and Luna, and his best friend, Olivia. The song then explodes into a triumphant rock track, representing his boundless, naive optimism for the future. This is the sound of his complete, happy, and authentic self—the world that is about to be shattered by the events to come."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-02",
				actLabel: "Book 1 • The Long Road West • Track 2",
				chapterTitle: "A New Light",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "An upbeat 80s rock anthem capturing Leo's naive excitement at meeting Clarissa. He is still reeling from his best friend Olivia moving away, and Clarissa feels like a hopeful new beginning. However, a prominent, worried flute melody plays throughout the entire track, a stark contrast to the song's otherwise optimistic tone. This is Luna's \"Playing the Flute\" signal—her desperate, unheard warning to her brother that this new light is casting a very dark shadow."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-03",
				actLabel: "Book 1 • The Long Road West • Track 3",
				chapterTitle: "Painted Smile",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A multi-part epic that musically depicts Leo's primary survival mechanism: the \"Painted Smile.\" 1. The Mask: The \"Painted Smile\" is defined as a \"hollow mask of endurance.\" It is not a genuine expression of happiness; it is a rigid, forced facade of compliance that Leo locks into place to hide his fear from Clarissa. It serves as a survival shield, protecting his \"broken parts\" from a predator who feeds on his emotional reactions. 2. The Sonic Shift: The song begins as a gentle 80s power ballad, representing his authentic, safe self when he is with his sisters. As Clarissa's presence looms over the \"Sibling Weekend,\" the track transitions into a tense, driving rock bridge. Finally, in the closing moments, the music violently shatters into a cold, heavy industrial sound. This sonic shift mimics the dissociation Leo experiences—becoming mechanical and silent to endure the trauma. 3. The Narrative Arc: This track marks the moment the trap snaps shut. It establishes the psychological barrier Leo will live behind for the entirety of Disc 1. The mask will not fall until the track \"Sanctuary\" on Disc 2, when he is finally safe on his native ground."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-04",
				actLabel: "Book 1 • The Long Road West • Track 4",
				chapterTitle: "The Unspoken Word",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "Luna sees Clarissa for exactly who she is—a predator isolating her prey. This song represents Luna's last, desperate attempt to warn Leo before he gets on the bus. Throughout the track, a prominent, searching flute melody weaves through the mix. This is Luna frantically \"Playing the Flute\"—broadcasting their shared \"Safe Harbor\" code in a plea for him to wake up. The tragedy of the song is that while the signal is clear to the listener, it goes unheeded by Leo, who is already too deep in Clarissa's web to hear it."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-05",
				actLabel: "Book 1 • The Long Road West • Track 5",
				chapterTitle: "Westward, Broken",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "An anxious, hypnotic instrumental that marks the beginning of the four-day bus trip from Norfolk, Virginia. The music covers the initial, exhausting leg of the journey: the bus change in Richmond, the long haul through Charlottesville and Roanoke, and the crossing into Tennessee via Bristol and Knoxville. The monotonous, driving beat and repetitive synth-bass mimic the endless highway and the vibration of the bus floor. This is the sound of the journey before Leo is consciously aware of the danger; he feels that something is fundamentally wrong with this \"adventure,\" but he can't yet articulate the fear that is slowly building with every mile he travels further from home."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-06",
				actLabel: "Book 1 • The Long Road West • Track 6",
				chapterTitle: "Nashville",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The journey's ambient dread becomes a conscious, painful thought in the heart of Nashville. Surrounded by the sounds and dreams of Music City, Leo's internal monologue is one of pure regret and dawning horror. He realizes the trip is a terrible mistake and he is trapped. He desperately wishes he could turn the bus around, but he lacks the strength to confront Clarissa. Crucial Context: At any point during this trip, if Leo had contacted Stella or Luna in Virginia, or Olivia in Washington, they would have immediately worked together to extract him and bring him home. His isolation is self-imposed by fear, not by a lack of support."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-07",
				actLabel: "Book 1 • The Long Road West • Track 7",
				chapterTitle: "The Colby Turn",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A bleak and atmospheric industrial instrumental. The music captures the vast, empty landscape of the Great Plains and the desolate feeling of a windswept truck stop in Colby, Kansas. This track represents a pivotal, silent moment during a daytime meal and restroom break. Leo watches Clarissa step away from the bus. She stands alone in the lot, facing East—back toward Virginia, back toward safety. For a fleeting second, her posture slumps, and her face shows a crack of genuine uncertainty. Is she having second thoughts? Is she realizing the magnitude of what she has done? But as the music shifts from a lonesome drone to a harder, more rigid beat, her expression hardens. She turns her back on the East. She decides NO. They must press on. The moment of mercy passes, and she drags him back onto the bus, heading West."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-08",
				actLabel: "Book 1 • The Long Road West • Track 8",
				chapterTitle: "Mile High",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The journey's physical toll begins in earnest in Denver, Colorado. The industrial sound is now blended with a sparse, lonely acoustic guitar, reflecting the vast, cold emptiness of the mountains. The lyrics capture Leo's multiple layers of physical distress: 1. Altitude: Already struggling with respiratory issues at sea level due to his disability, the thin air of the \"Mile High City\" leaves him gasping and dizzy. 2. The Sore: A \"secret fire\" begins to burn—the first whisper of the pressure sore developing on his hip. 3. The Silence: He is hungry, thirsty, and in pain, but he is too terrified to use his AAC device to tell Clarissa. He suffers in absolute silence, afraid that \"making a fuss\" will only make her angrier."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-09",
				actLabel: "Book 1 • The Long Road West • Track 9",
				chapterTitle: "Pressure & Lies",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The physical and emotional horror deepens at the midnight bus change in Salt Lake City, Utah (Elevation: 4,265 ft). The bus took the northern route (I-25 to US-287 to I-80), dragging them through the endless, high-altitude wind tunnels of Wyoming. While less steep than the Rockies, the relentless vibration of the bus across the Red Desert has wreaked havoc on Leo’s body. The \"secret fire\" is now a confirmed reality: a Stage I pressure sore is burning on his hip. The tragedy of this moment is legal and personal. Under federal regulations, the bus operator would have waited for Leo to use the terminal restroom, as the onboard lavatory was inaccessible. But Clarissa convinces him there is \"no time.\" She weaponizes his fear of being a burden, silencing him before he can advocate for himself, and rushes him onto the next coach like luggage."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-10",
				actLabel: "Book 1 • The Long Road West • Track 10",
				chapterTitle: "The Idaho Line",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "As the bus crosses into Idaho, the landscape shifts again, and Leo crosses an invisible line into the Pacific Northwest. The journey stops briefly in Boise for a restroom break, then continues to Nampa for a quick passenger exchange. But for Leo, the geography is irrelevant compared to the psychological cage he is in. The lyrics capture his deepening paranoia. As his pressure sore worsens and his isolation grows, he begins to see Clarissa not as his lover, but as his guard in a prison yard on wheels. He realizes she holds all the power—his wallet, his means of communication, his physical well-being."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-11",
				actLabel: "Book 1 • The Long Road West • Track 11",
				chapterTitle: "The High Desert",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A bleak, oppressive industrial instrumental for the final leg of the bus journey from Idaho to Washington. The track is built on a slow, heavy, and relentless drum machine beat—like a funeral march—underscoring a dark, droning synthesizer. This sonic landscape represents the vast, empty desert outside the window and Leo's sense of impending doom. He now knows the trip is a complete disaster. He wants to go home, but he is trapped in the psychological prison Clarissa has built around him. Over the heavy industrial drone, a high, thin, mournful synth melody plays—the sound of his fragile, fading hope as he braces himself for the nightmare he knows is coming."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-12",
				actLabel: "Book 1 • The Long Road West • Track 12",
				chapterTitle: "The Pasco Lock",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A harsh and claustrophobic industrial rock track set in a locked family restroom in Pasco, Washington. Leo, weakened by days of travel and the lack of medication, is physically unable to manage his own toileting needs. He is forced to rely on Clarissa for help. Instead of care, she gives him rage. The lyrics document his internal monologue as he endures her furious, screaming tirade while trapped in the small, tiled room. The music is frantic and anxious, featuring a noisy, chaotic instrumental break that reflects his desperate desire to simply cease to exist—to be invisible, to crawl under a stone, to be anywhere but here. He is hungry, thirsty, humiliated, and utterly alone with her fury."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-13",
				actLabel: "Book 1 • The Long Road West • Track 13",
				chapterTitle: "The Ellensburg Burn",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A tense, simmering industrial instrumental set on the highway between Pasco and Seattle. Following the verbal assault in \"The Pasco Lock,\" Leo's internal state shifts. He no longer just fears Clarissa; he hates her. The trip, which she sold as a romantic reset, is revealed as a psychological prison he cannot escape. The music is built on a tight, repetitive, militaristic drum loop representing Leo's forced, frantic attempt at self-regulation. A high-pitched, hissing synthesizer drone slowly builds in volume throughout the track—the sound of his anger burning like a fuse. With his trusted anchors (Stella and Luna) a continent away, his fear curdles into a cold, contained rage."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-14",
				actLabel: "Book 1 • The Long Road West • Track 14",
				chapterTitle: "Stewart Street",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A slow, heavy, and oppressive industrial track with a Grunge influence, capturing Leo's cold dread upon arriving at the Seattle bus terminal (811 Stewart Street). For Leo, Seattle isn't just a destination; it is a graveyard. The last time he was in this city (at King Street Station), he suffered the most severe autistic meltdown of his life—a catastrophic system crash triggered by saying goodbye to Olivia. Being back in this zip code reactivates that trauma instantly. But the horror deepens. Standing in the cold rain with dead electronics, Leo overhears Clarissa on a payphone. He hears the \"fake surprise\" in her voice as she calls her aunt. He realizes the entire trip was a lie. He wasn't invited. He isn't an adventurer. He is a piece of luggage she dragged across the country to use as a prop. He is trapped, silenced, and thousands of miles from safety."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-15",
				actLabel: "Book 1 • The Long Road West • Track 15",
				chapterTitle: "A Night in Kent",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A dark, claustrophobic, and beatless industrial ambient track set in Kent, Washington. The title comes from Clarissa's aunt, Maureen Pritchard, who cheerfully welcomes them to her home, calling it \"A Slice of Heaven.\" To Leo, trapped in the guest room with no way to communicate his location to the outside world, it is \"A Slice of Hell.\" The music represents the oppressive, suffocating silence of the house. However, buried deep in the mix is a subtle, warmer texture—a shift in the drone. This represents Maureen's quiet observation. Unlike Clarissa, she notices Leo's physical pain (the pressure sores) and his fear. She silently sides with him, sensing that her niece's story doesn't add up, though she does not yet speak out."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-16",
				actLabel: "Book 1 • The Long Road West • Track 16",
				chapterTitle: "Shattered Voice, Silent Explosion",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A short, violent, and jarring industrial instrumental that serves as the album's harrowing climax and the end of Disc 1. It depicts the final confrontation in the guest room in Kent, Washington. Clarissa, enraged by Leo's silent request to go home (typed on his device), screams at him and physically rips the AAC machine from his hands. The track builds to a single, massive, distorted metallic CRASH—the sound of the device hitting the linoleum floor and shattering. This is the \"Death of the Voice.\" The crash is followed by a long, dead silence, the sound of freezing rain, and finally, the cold, mechanical click of the front door locking him out. Production Note: The \"Crash\" sound effect was created by Julian Croft recording the sound of a vintage 1999 Quantum Communicator being dropped from a ladder in the studio."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-01",
				actLabel: "Book 2 • The Journey Home • Track 1",
				chapterTitle: "Curbstone, 4 AM",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The centerpiece of the album and the start of Disc 2: The Journey Home. This is Leo's raw, unfiltered internal monologue immediately after Clarissa locks him out of the house in Kent, Washington. He is sitting in his wheelchair on a wet concrete curb at 4:00 AM. The rain is driving, soaking through his favorite navy blue sweatshirt, his jeans, his shoes, and his socks. He is physically shattered—shivering violently, suffering from medication withdrawal cramps, and starving. His backpack is strapped to the back of his chair, containing the shards of his destroyed AAC device. He has no voice and no plan, except for a couple of crumpled dollar bills in his wallet—money meant for vending machines that is now his only hope for fare on the TAPS (Transit Authority of the Puget Sound) bus to the airport. The \"Rootkit Key\": This song captures the trauma so perfectly that it becomes a permanent, override-proof trigger for Leo. In later years, hearing just the opening notes will bypass his logic centers and cause an immediate autistic meltdown. This reaction is absolute: even if he is actively being grounded by all three women (Luna, Olivia, and Stella) and even if they warn him the song is about to play, the trigger cannot be stopped."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-02",
				actLabel: "Book 2 • The Journey Home • Track 2",
				chapterTitle: "165 to Burien",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A tense but driving instrumental that bridges the gap between the \"Curbstone\" and the \"Airport.\" This track covers the logistical nightmare of Leo's escape: navigating the TAPS (Transit Authority of the Puget Sound) bus network with no voice, no map, and a shattered communication device. Leg 1: The 165 from the Kent neighborhood to the Kent Train Station. A terrifying moment of vulnerability where Leo has to communicate his needs to strangers without words. The Transfer: The kindness of strangers: the Route 164 bus operator explained Leo's situation to their dispatcher over the radio, who then radioed ahead to the Route 161 bus to have them be prepared for Leo's arrival. Leg 2: The 161 from the station to SEA-TAC Airport. The core emotional beat of this track is the kindness of strangers. Unlike Clarissa, the bus operators don't scream at him. They see a young man in a wheelchair, soaking wet, holding a broken screen, and terrified. They take the time to read his desperate, hand-signed gestures. They secure his chair. They get him to the right stop. It is the first humanity he has experienced in weeks."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-03",
				actLabel: "Book 2 • The Journey Home • Track 3",
				chapterTitle: "A TTY Lifeline",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A tense, minimalist instrumental track built around the unique sonic texture of Baudot tones (the screeching data sounds of a TTY machine). Leo has made it to SEA-TAC Airport, but his journey isn't over; he has no ticket and no money. He finds a TTY payphone bank. Having only ever used modern AAC devices, the archaic teletypewriter is alien to him. He doesn't know the protocols—\"GA\" (Go Ahead) or \"SK\" (Stop Keying). Desperate, he dials `0` and types a clumsy request for an emergency collect call to the one number burned into his memory since age 14: his home. The track captures the agonizing wait as the Relay Operator connects the line. The emotional climax hits not with a musical crescendo, but with a single spoken word sampled from the \"Black Box\" recording of the call: Stella accepting the charges."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-04",
				actLabel: "Book 2 • The Journey Home • Track 4",
				chapterTitle: "The Anchor Holds (Part 1: The Longest Hour / Part 2: My Anchor (Reunion))",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The emotional climax of the saga, but not the instant relief one might expect. Part 1: The Longest Hour (Instrumental) Leo has made the TTY call. He knows Olivia is coming. But she is in Lynnwood, a 45-minute taxi ride away. This instrumental captures the agonizing wait. Built on a nervous, pulsing synth-bass, it is layered with the distant sounds of a busy terminal. Leo is terrified that Clarissa might find him before Olivia does. Part 2: My Anchor (Reunion) The perspective shifts to Olivia (Maya). She tears through the terminal and spots him—shivering in his soaked sweatshirt, alone in the crowd. The Sonic Conflict: Crucially, the \"Industrial\" static of Disc 1 does not instantly vanish. The \"Painted Smile\" mask is still locked tight on Leo's face; his defenses are on red alert, fearing this is another one of Clarissa's tricks. The Sound: You hear the warm, soaring 80s Power Ballad melody (Olivia/Safety) desperately trying to break through the mix, but it is constantly battered and suppressed by the grinding Industrial beat (Trauma/Clarissa). The Experience: It sounds like a radio signal fighting through jamming frequency. Leo sees her, but he can't let the wall down yet. The \"80s\" sound only fully conquers the \"Industrial\" noise in the final, soaring guitar solo—the moment he finally allows himself to be held."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-05",
				actLabel: "Book 2 • The Journey Home • Track 5",
				chapterTitle: "Airside Sanctuary",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A gentle, shimmering synth-pop ballad set in the secure zone of SEA-TAC Airport. The \"Airside\" represents the first true safe soil. Leo has made it through TSA. The threat of Clarissa is physically behind the security checkpoint. Now, the healing begins. 1. The Restoration: Olivia takes Leo to a family restroom—not to scream at him, but to restore his dignity. She helps him change out of his soaked, filthy clothes into a brand new, dry sweatshirt and sweatpants she bought at a terminal shop. The sensory relief of dry cotton on his skin is treated as a religious experience in the lyrics. 2. The \"Anti-Pasco\" Moment: The pivotal scene occurs when Olivia needs to use the restroom herself. Knowing Leo is too terrified to be left alone, she asks him a question Clarissa never did: \"Is this okay?\" She asks for his permission. It is a small act that returns a massive amount of agency to him. 3. The View: The track ends with them sitting by the window, Leo’s wheelchair positioned so he can watch the planes take off. He is clean, he is fed, he is held, and for the first time in weeks, he is watching the world move without fear."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-06",
				actLabel: "Book 2 • The Journey Home • Track 6",
				chapterTitle: "Homeward on This Day",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The album's great irony. Most of the world knows this song as the massive holiday hit by The Arctic Symphony Project (a pseudonym Mirage used for their 2002 album Northern Star Requiem). That version—soaring, orchestral, and festive—was the soundtrack to the winter of 2002 and was still in heavy rotation when Leo sat in SEA-TAC Airport in November 2003. Hearing that bright, hopeful version over the terminal PA is what gave him the strength to believe he might actually make it home. But on this album (released 2001), we hear the original: dark, moody, and desperate. This is the song as it was written in the midst of the trauma—a heavy, industrial prayer for rescue. Label Note: Engine Room Records did not mandate the holiday album. Julian and Maya chose to re-record the song in 2002 as an act of reclamation—transforming their darkest moment into a source of pure, commercial joy."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-07",
				actLabel: "Book 2 • The Journey Home • Track 7",
				chapterTitle: "A Song of Homecoming",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A driving, mid-tempo rock anthem that balances anxiety with ascending hope. The setting is the Gate Area at SEA-TAC. Leo and Olivia are waiting for Gateway Airlines. Because the airline has no assigned seating, a chaotic, aggressive queue is forming, triggering Leo's sensory overload. He braces himself to be crushed in the rush, terrified he will be separated from Olivia. The Pre-Boarding Revelation: Leo doesn't know that his disability gives him the right to pre-board. He expects a fight. Instead, Olivia calmly guides him past the line. The Gate Agent doesn't stop them; she smiles and waves them through before anyone else. The realization that he has rights—that he isn't just cargo—is the spark that finally ignites the \"Homecoming\" chorus. The Internal Conflict: Leo holds his boarding pass with a death grip. His \"Painted Smile\" mask is still partially engaged; his eyes dart around the terminal, half-expecting Clarissa to burst through security and drag him back. He cannot fully believe he is leaving until the wheels actually leave the ground. The Sound: The track features a nervous, staccato guitar riff (the anxiety of the crowd) that slowly opens up into a wide, majestic chorus (the quiet safety of the jetway). The \"Industrial\" noise of the city is still present in the verses—hissing steam, mechanical clatter—but the chorus is pure, sweeping 80s optimism, representing Olivia's steady presence guiding him home."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-08",
				actLabel: "Book 2 • The Journey Home • Track 8",
				chapterTitle: "Flight 1138",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The \"exhale\" after four days of holding his breath. A soaring, weightless synth-pop anthem that captures the pure euphoria of escape. The setting is Gateway Airlines Flight 1138, climbing out of Seattle en route to Chicago (MDW). Leo and Olivia are in Row 2. Leo watched the boarding door like a hawk until it thudded shut, confirming Clarissa was not on board. The \"Safety\" Beat: For the takeoff, Leo is rigid, following every FAA rule out of fear. It isn't until the plane breaks through the cloud layer and the 10,000-foot chime rings that he finally breaks. The \"ding\" is his permission to let go. He reclines his seat, lowers the tray table, and curls into Olivia's shoulder. Today is the first time he has been touched with genuine, non-transactional love since the nightmare began."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-09",
				actLabel: "Book 2 • The Journey Home • Track 9",
				chapterTitle: "Midway to Norfolk",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "An upbeat, kinetic electronic instrumental that chronicles the final leg of the journey: Flight 492 from Chicago Midway (MDW) to Norfolk (ORF). After the terror of the bus stations and the white-knuckle tension of Sea-Tac, the transfer at Midway was miraculously simple. No screaming, no running, no \"Pasco Lock\" moments. Just Olivia guiding him calmly to the next gate, buying him a magazine, and boarding the plane. The music reflects this new reality. The \"Industrial\" grit of Disc 1 is completely purged from the mix, replaced by clean, arpeggiated synthesizers and a steady, propulsive 125 BPM beat. It is the sound of a plane cutting through the night sky, carrying Leo back to the only people who truly know him. The mood is no longer about escaping; it is about arriving."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-10",
				actLabel: "Book 2 • The Journey Home • Track 10",
				chapterTitle: "Sanctuary",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The album's emotional climax. The setting is the arrival gate at Norfolk International Airport (ORF). When Leo rolls off the jetway and sees Stella and Luna waiting for him, the overwhelming relief triggers the most severe autistic meltdown of his life. It is a \"System Crash\" born of the unbearable reality that he is actually safe. The Promise: The most critical moment of the entire rock opera occurs in the second verse. Luna (Isabella Croft) delivers the line that finally breaks the trauma loop: \"Your broken heart will mend with time.\" This isn't a platitude. It is a binding vow from sister to brother. It is Luna using her voice to overwrite the damage Clarissa did, promising him that his current pain is temporary, but his family is permanent. When she sings this line, the \"Painted Smile\" mask doesn't just fall; it shatters, and Leo finally allows himself to be held."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-11",
				actLabel: "Book 2 • The Journey Home • Track 11",
				chapterTitle: "Haven City",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "After the quiet, personal resolution of \"Sanctuary,\" this track is the sound of pure, explosive, cathartic release. The Scene: Leo is in the backseat of Stella's car, sandwiched between Olivia and Luna. They are leaving the airport. Stella turns on the radio. The commercials end, and this song kicks in. The Sonic Shift: To represent Leo's internal state, the album version of this track begins with a \"Fake-Out.\" 0:00 - 0:45: It starts as a dark, heavy Industrial track—the lingering static of Clarissa's world. The Break: Suddenly, a clean, arpeggiated electric guitar riff cuts through the noise like a knife. The Explosion: The song erupts into a triumphant, unironic Late-80s Hard Rock Anthem. The industrial gloom vanishes, replaced by \"Hair Metal\" drums, soaring vocals, and the joy of a open highway. For Leo, this isn't just a song; it is the sound of his authentic self returning. He is 19, he is safe, and he is finally, truly home."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-12",
				actLabel: "Book 2 • The Journey Home • Track 12",
				chapterTitle: "Guiding Stars (Reprise)",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The thematic epilogue of Static & Silence. This track serves as a direct response to the album opener, \"Nineteen and Invincible.\" In that first song, a naive Leo sang about his \"three guiding stars\" (Stella, Luna, and Olivia) with innocent optimism. Now, after surviving the industrial nightmare of Disc 1, he returns to that melody with a profound, weary gratitude. He realizes that his sisters and best friend weren't just \"guiding\" him; they were the only things that kept him alive. The lyrics explicitly reference the trauma mechanisms he developed (\"I learned to wear a painted smile / And walk a cold and lonely mile\"), acknowledging the scars that will remain. But the music—a calm, sophisticated 80s pop arrangement featuring a soulful saxophone—signals that while the innocence is gone, the safety is permanent. He vows never to leave the Fortress again."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-13",
				actLabel: "Book 2 • The Journey Home • Track 13",
				chapterTitle: "I'll Drag You Back",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A fierce, protective power ballad sung entirely by Luna (Isabella Croft). This is the \"Warrior Sister\" anthem. Having nearly lost her twin brother to the silence of Clarissa, Luna makes a binding vow: she will never let him drift away again. The lyrics are not just a comfort; they are a declaration of intent. If the darkness comes back, she won't just call his name—she will physically drag him back to safety. The Sonic Duel: In a unique production choice, the track features a duel between a heavy, distorted electric guitar (representing the threat/trauma) and a piercing, aggressive Flute (representing Luna). The guitar tries to dominate the mix, but the flute weaves through the distortion, matching it note-for-note in intensity and volume. It is a sonic metaphor for Luna's promise: she isn't afraid of the noise anymore. She will cut through any static to find him."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-14",
				actLabel: "Book 2 • The Journey Home • Track 14",
				chapterTitle: "The Scar Remains",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A mature, reflective rock track that serves as the thematic resolution of the album. If \"Sanctuary\" was the relief of rescue, \"The Scar Remains\" is the hard work of recovery. Leo acknowledges that he cannot simply \"reset\" to the boy he was in Track 1 (\"Nineteen and Invincible\"). That version of him is gone, lost to the \"Long Road West.\" Instead of fighting this loss, he accepts it. The lyrics describe the slow, non-linear process of learning to trust again—not just his family, but his own judgment. The Sonic Synthesis: Musically, this track represents the complete integration of the band's sound. It features Luna's Flute (representing her emotional promise) weaving seamlessly with Stella's New Wave Synthesizer (representing her structural protection), both grounded by a steady, classic 80s rock beat. It is the sound of his support system becoming part of his own internal rhythm."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-15",
				actLabel: "Book 2 • The Journey Home • Track 15",
				chapterTitle: "This House Stands",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The album's finale. A powerful, reassuring vow sung by Stella (Beatrice Croft). Throughout the album, Leo has been the one searching for safety. In this final track, Stella confirms that the search is over. She directly addresses the specific traumas Clarissa inflicted—the \"shifting sands\" of gaslighting, the \"slamming doors\" of isolation, and the \"cage\" of non-consensual touch. She counters each trauma with a permanent architectural promise: \"This House Stands.\" It is a declaration that their family unit is a fortress that will never break. She swears that he will never face abuse again, not because the world is safe, but because she is standing between him and the world."
			}
		]
	},
	{
		slug: "static-and-silence-complete",
		title: "Static & Silence: Complete Two-Book Rock Opera",
		ogTitle: "Static & Silence Complete Rock Opera — The Paper Wall",
		ogDescription: "Stream The Paper Wall’s complete 31-song Static & Silence rock opera uninterrupted from Book 1: The Long Road West through Book 2: The Journey Home.",
		subtitle: "Book 1: The Long Road West & Book 2: The Journey Home Joined End-to-End (31 Songs)",
		curator: "The Paper Wall",
		artistSlug: "the-paper-wall",
		year: "2001 (Complete 2-Book Rock Opera • 31 Songs)",
		badge: "Complete Two-Part Rock Opera",
		artwork: "https://assets.raggiesoft.com/engine-room-records/playlists/static-and-silence-complete/cover.jpg?v=5fe240c8",
		socialPreview: "https://assets.raggiesoft.com/engine-room-records/playlists/static-and-silence-complete/social-preview.jpg?v=6ef5e7d1",
		description: "Joins both halves of The Paper Wall’s defining 2001 rock opera—Book 1: The Long Road West (16 songs) and Book 2: The Journey Home (15 songs)—into one seamless 31-song album experience, flowing directly from \"Shattered Voice, Silent Explosion\" into \"Curbstone, 4 AM\" and home to Norfolk.",
		storyParagraphs: [
			"Released on November 20, 2001 across two companion volumes so neither half had to sacrifice a single chapter to single-disc time limits, Static & Silence was always written by The Paper Wall as one continuous 31-song survival rock opera.",
			"This official joined edition bridges Book 1: The Long Road West directly into Book 2: The Journey Home without interruption—carrying the listener from the four-day westward Prairie Coachworks bus journey through the 4:00 AM escape onto King County Metro Route 165, Luna’s non-verbal flute lifeline, the Sea-Tac airport reunion, and Leo’s return to the Safe Harbor of his sisters and Olivia."
		],
		loreUrl: "https://engineroom.raggiesoft.com/artists/the-paper-wall",
		bookUrl: "https://books.raggiesoft.com/luna-leo",
		hubBookUrl: "https://books.raggiesoft.com/luna-leo",
		crossUniverseLinks: [
			{
				label: "Full 3-Album Narrative With Prequel",
				title: "Luna & Leo: The Complete Guiding Stars & Static & Silence Saga",
				description: "Begin with 2000’s 8-song prequel album Guiding Stars before entering Book 1 and Book 2 of Static & Silence.",
				url: "https://music.raggiesoft.com/playlists/luna-and-leo-complete-story"
			},
			{
				label: "Ocean View Archives • Companion Novel",
				title: "Read Luna & Leo in RaggieSoft Book Reader",
				description: "Read the novel behind Static & Silence at books.raggiesoft.com.",
				url: "https://books.raggiesoft.com/luna-leo"
			}
		],
		trackSpecs: [
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-01",
				actLabel: "Book 1 • The Long Road West • Track 1",
				chapterTitle: "Nineteen and Invincible",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The album's powerful \"before\" picture. This two-part anthem opens with a heartfelt 80s power ballad capturing Leo's profound sense of safety and contentment with his \"three guiding stars\"—his sisters, Stella and Luna, and his best friend, Olivia. The song then explodes into a triumphant rock track, representing his boundless, naive optimism for the future. This is the sound of his complete, happy, and authentic self—the world that is about to be shattered by the events to come."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-02",
				actLabel: "Book 1 • The Long Road West • Track 2",
				chapterTitle: "A New Light",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "An upbeat 80s rock anthem capturing Leo's naive excitement at meeting Clarissa. He is still reeling from his best friend Olivia moving away, and Clarissa feels like a hopeful new beginning. However, a prominent, worried flute melody plays throughout the entire track, a stark contrast to the song's otherwise optimistic tone. This is Luna's \"Playing the Flute\" signal—her desperate, unheard warning to her brother that this new light is casting a very dark shadow."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-03",
				actLabel: "Book 1 • The Long Road West • Track 3",
				chapterTitle: "Painted Smile",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A multi-part epic that musically depicts Leo's primary survival mechanism: the \"Painted Smile.\" 1. The Mask: The \"Painted Smile\" is defined as a \"hollow mask of endurance.\" It is not a genuine expression of happiness; it is a rigid, forced facade of compliance that Leo locks into place to hide his fear from Clarissa. It serves as a survival shield, protecting his \"broken parts\" from a predator who feeds on his emotional reactions. 2. The Sonic Shift: The song begins as a gentle 80s power ballad, representing his authentic, safe self when he is with his sisters. As Clarissa's presence looms over the \"Sibling Weekend,\" the track transitions into a tense, driving rock bridge. Finally, in the closing moments, the music violently shatters into a cold, heavy industrial sound. This sonic shift mimics the dissociation Leo experiences—becoming mechanical and silent to endure the trauma. 3. The Narrative Arc: This track marks the moment the trap snaps shut. It establishes the psychological barrier Leo will live behind for the entirety of Disc 1. The mask will not fall until the track \"Sanctuary\" on Disc 2, when he is finally safe on his native ground."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-04",
				actLabel: "Book 1 • The Long Road West • Track 4",
				chapterTitle: "The Unspoken Word",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "Luna sees Clarissa for exactly who she is—a predator isolating her prey. This song represents Luna's last, desperate attempt to warn Leo before he gets on the bus. Throughout the track, a prominent, searching flute melody weaves through the mix. This is Luna frantically \"Playing the Flute\"—broadcasting their shared \"Safe Harbor\" code in a plea for him to wake up. The tragedy of the song is that while the signal is clear to the listener, it goes unheeded by Leo, who is already too deep in Clarissa's web to hear it."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-05",
				actLabel: "Book 1 • The Long Road West • Track 5",
				chapterTitle: "Westward, Broken",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "An anxious, hypnotic instrumental that marks the beginning of the four-day bus trip from Norfolk, Virginia. The music covers the initial, exhausting leg of the journey: the bus change in Richmond, the long haul through Charlottesville and Roanoke, and the crossing into Tennessee via Bristol and Knoxville. The monotonous, driving beat and repetitive synth-bass mimic the endless highway and the vibration of the bus floor. This is the sound of the journey before Leo is consciously aware of the danger; he feels that something is fundamentally wrong with this \"adventure,\" but he can't yet articulate the fear that is slowly building with every mile he travels further from home."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-06",
				actLabel: "Book 1 • The Long Road West • Track 6",
				chapterTitle: "Nashville",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The journey's ambient dread becomes a conscious, painful thought in the heart of Nashville. Surrounded by the sounds and dreams of Music City, Leo's internal monologue is one of pure regret and dawning horror. He realizes the trip is a terrible mistake and he is trapped. He desperately wishes he could turn the bus around, but he lacks the strength to confront Clarissa. Crucial Context: At any point during this trip, if Leo had contacted Stella or Luna in Virginia, or Olivia in Washington, they would have immediately worked together to extract him and bring him home. His isolation is self-imposed by fear, not by a lack of support."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-07",
				actLabel: "Book 1 • The Long Road West • Track 7",
				chapterTitle: "The Colby Turn",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A bleak and atmospheric industrial instrumental. The music captures the vast, empty landscape of the Great Plains and the desolate feeling of a windswept truck stop in Colby, Kansas. This track represents a pivotal, silent moment during a daytime meal and restroom break. Leo watches Clarissa step away from the bus. She stands alone in the lot, facing East—back toward Virginia, back toward safety. For a fleeting second, her posture slumps, and her face shows a crack of genuine uncertainty. Is she having second thoughts? Is she realizing the magnitude of what she has done? But as the music shifts from a lonesome drone to a harder, more rigid beat, her expression hardens. She turns her back on the East. She decides NO. They must press on. The moment of mercy passes, and she drags him back onto the bus, heading West."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-08",
				actLabel: "Book 1 • The Long Road West • Track 8",
				chapterTitle: "Mile High",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The journey's physical toll begins in earnest in Denver, Colorado. The industrial sound is now blended with a sparse, lonely acoustic guitar, reflecting the vast, cold emptiness of the mountains. The lyrics capture Leo's multiple layers of physical distress: 1. Altitude: Already struggling with respiratory issues at sea level due to his disability, the thin air of the \"Mile High City\" leaves him gasping and dizzy. 2. The Sore: A \"secret fire\" begins to burn—the first whisper of the pressure sore developing on his hip. 3. The Silence: He is hungry, thirsty, and in pain, but he is too terrified to use his AAC device to tell Clarissa. He suffers in absolute silence, afraid that \"making a fuss\" will only make her angrier."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-09",
				actLabel: "Book 1 • The Long Road West • Track 9",
				chapterTitle: "Pressure & Lies",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The physical and emotional horror deepens at the midnight bus change in Salt Lake City, Utah (Elevation: 4,265 ft). The bus took the northern route (I-25 to US-287 to I-80), dragging them through the endless, high-altitude wind tunnels of Wyoming. While less steep than the Rockies, the relentless vibration of the bus across the Red Desert has wreaked havoc on Leo’s body. The \"secret fire\" is now a confirmed reality: a Stage I pressure sore is burning on his hip. The tragedy of this moment is legal and personal. Under federal regulations, the bus operator would have waited for Leo to use the terminal restroom, as the onboard lavatory was inaccessible. But Clarissa convinces him there is \"no time.\" She weaponizes his fear of being a burden, silencing him before he can advocate for himself, and rushes him onto the next coach like luggage."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-10",
				actLabel: "Book 1 • The Long Road West • Track 10",
				chapterTitle: "The Idaho Line",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "As the bus crosses into Idaho, the landscape shifts again, and Leo crosses an invisible line into the Pacific Northwest. The journey stops briefly in Boise for a restroom break, then continues to Nampa for a quick passenger exchange. But for Leo, the geography is irrelevant compared to the psychological cage he is in. The lyrics capture his deepening paranoia. As his pressure sore worsens and his isolation grows, he begins to see Clarissa not as his lover, but as his guard in a prison yard on wheels. He realizes she holds all the power—his wallet, his means of communication, his physical well-being."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-11",
				actLabel: "Book 1 • The Long Road West • Track 11",
				chapterTitle: "The High Desert",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A bleak, oppressive industrial instrumental for the final leg of the bus journey from Idaho to Washington. The track is built on a slow, heavy, and relentless drum machine beat—like a funeral march—underscoring a dark, droning synthesizer. This sonic landscape represents the vast, empty desert outside the window and Leo's sense of impending doom. He now knows the trip is a complete disaster. He wants to go home, but he is trapped in the psychological prison Clarissa has built around him. Over the heavy industrial drone, a high, thin, mournful synth melody plays—the sound of his fragile, fading hope as he braces himself for the nightmare he knows is coming."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-12",
				actLabel: "Book 1 • The Long Road West • Track 12",
				chapterTitle: "The Pasco Lock",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A harsh and claustrophobic industrial rock track set in a locked family restroom in Pasco, Washington. Leo, weakened by days of travel and the lack of medication, is physically unable to manage his own toileting needs. He is forced to rely on Clarissa for help. Instead of care, she gives him rage. The lyrics document his internal monologue as he endures her furious, screaming tirade while trapped in the small, tiled room. The music is frantic and anxious, featuring a noisy, chaotic instrumental break that reflects his desperate desire to simply cease to exist—to be invisible, to crawl under a stone, to be anywhere but here. He is hungry, thirsty, humiliated, and utterly alone with her fury."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-13",
				actLabel: "Book 1 • The Long Road West • Track 13",
				chapterTitle: "The Ellensburg Burn",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A tense, simmering industrial instrumental set on the highway between Pasco and Seattle. Following the verbal assault in \"The Pasco Lock,\" Leo's internal state shifts. He no longer just fears Clarissa; he hates her. The trip, which she sold as a romantic reset, is revealed as a psychological prison he cannot escape. The music is built on a tight, repetitive, militaristic drum loop representing Leo's forced, frantic attempt at self-regulation. A high-pitched, hissing synthesizer drone slowly builds in volume throughout the track—the sound of his anger burning like a fuse. With his trusted anchors (Stella and Luna) a continent away, his fear curdles into a cold, contained rage."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-14",
				actLabel: "Book 1 • The Long Road West • Track 14",
				chapterTitle: "Stewart Street",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A slow, heavy, and oppressive industrial track with a Grunge influence, capturing Leo's cold dread upon arriving at the Seattle bus terminal (811 Stewart Street). For Leo, Seattle isn't just a destination; it is a graveyard. The last time he was in this city (at King Street Station), he suffered the most severe autistic meltdown of his life—a catastrophic system crash triggered by saying goodbye to Olivia. Being back in this zip code reactivates that trauma instantly. But the horror deepens. Standing in the cold rain with dead electronics, Leo overhears Clarissa on a payphone. He hears the \"fake surprise\" in her voice as she calls her aunt. He realizes the entire trip was a lie. He wasn't invited. He isn't an adventurer. He is a piece of luggage she dragged across the country to use as a prop. He is trapped, silenced, and thousands of miles from safety."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-15",
				actLabel: "Book 1 • The Long Road West • Track 15",
				chapterTitle: "A Night in Kent",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A dark, claustrophobic, and beatless industrial ambient track set in Kent, Washington. The title comes from Clarissa's aunt, Maureen Pritchard, who cheerfully welcomes them to her home, calling it \"A Slice of Heaven.\" To Leo, trapped in the guest room with no way to communicate his location to the outside world, it is \"A Slice of Hell.\" The music represents the oppressive, suffocating silence of the house. However, buried deep in the mix is a subtle, warmer texture—a shift in the drone. This represents Maureen's quiet observation. Unlike Clarissa, she notices Leo's physical pain (the pressure sores) and his fear. She silently sides with him, sensing that her niece's story doesn't add up, though she does not yet speak out."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-1",
				trackId: "1-16",
				actLabel: "Book 1 • The Long Road West • Track 16",
				chapterTitle: "Shattered Voice, Silent Explosion",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A short, violent, and jarring industrial instrumental that serves as the album's harrowing climax and the end of Disc 1. It depicts the final confrontation in the guest room in Kent, Washington. Clarissa, enraged by Leo's silent request to go home (typed on his device), screams at him and physically rips the AAC machine from his hands. The track builds to a single, massive, distorted metallic CRASH—the sound of the device hitting the linoleum floor and shattering. This is the \"Death of the Voice.\" The crash is followed by a long, dead silence, the sound of freezing rain, and finally, the cold, mechanical click of the front door locking him out. Production Note: The \"Crash\" sound effect was created by Julian Croft recording the sound of a vintage 1999 Quantum Communicator being dropped from a ladder in the studio."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-01",
				actLabel: "Book 2 • The Journey Home • Track 1",
				chapterTitle: "Curbstone, 4 AM",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The centerpiece of the album and the start of Disc 2: The Journey Home. This is Leo's raw, unfiltered internal monologue immediately after Clarissa locks him out of the house in Kent, Washington. He is sitting in his wheelchair on a wet concrete curb at 4:00 AM. The rain is driving, soaking through his favorite navy blue sweatshirt, his jeans, his shoes, and his socks. He is physically shattered—shivering violently, suffering from medication withdrawal cramps, and starving. His backpack is strapped to the back of his chair, containing the shards of his destroyed AAC device. He has no voice and no plan, except for a couple of crumpled dollar bills in his wallet—money meant for vending machines that is now his only hope for fare on the TAPS (Transit Authority of the Puget Sound) bus to the airport. The \"Rootkit Key\": This song captures the trauma so perfectly that it becomes a permanent, override-proof trigger for Leo. In later years, hearing just the opening notes will bypass his logic centers and cause an immediate autistic meltdown. This reaction is absolute: even if he is actively being grounded by all three women (Luna, Olivia, and Stella) and even if they warn him the song is about to play, the trigger cannot be stopped."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-02",
				actLabel: "Book 2 • The Journey Home • Track 2",
				chapterTitle: "165 to Burien",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A tense but driving instrumental that bridges the gap between the \"Curbstone\" and the \"Airport.\" This track covers the logistical nightmare of Leo's escape: navigating the TAPS (Transit Authority of the Puget Sound) bus network with no voice, no map, and a shattered communication device. Leg 1: The 165 from the Kent neighborhood to the Kent Train Station. A terrifying moment of vulnerability where Leo has to communicate his needs to strangers without words. The Transfer: The kindness of strangers: the Route 164 bus operator explained Leo's situation to their dispatcher over the radio, who then radioed ahead to the Route 161 bus to have them be prepared for Leo's arrival. Leg 2: The 161 from the station to SEA-TAC Airport. The core emotional beat of this track is the kindness of strangers. Unlike Clarissa, the bus operators don't scream at him. They see a young man in a wheelchair, soaking wet, holding a broken screen, and terrified. They take the time to read his desperate, hand-signed gestures. They secure his chair. They get him to the right stop. It is the first humanity he has experienced in weeks."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-03",
				actLabel: "Book 2 • The Journey Home • Track 3",
				chapterTitle: "A TTY Lifeline",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A tense, minimalist instrumental track built around the unique sonic texture of Baudot tones (the screeching data sounds of a TTY machine). Leo has made it to SEA-TAC Airport, but his journey isn't over; he has no ticket and no money. He finds a TTY payphone bank. Having only ever used modern AAC devices, the archaic teletypewriter is alien to him. He doesn't know the protocols—\"GA\" (Go Ahead) or \"SK\" (Stop Keying). Desperate, he dials `0` and types a clumsy request for an emergency collect call to the one number burned into his memory since age 14: his home. The track captures the agonizing wait as the Relay Operator connects the line. The emotional climax hits not with a musical crescendo, but with a single spoken word sampled from the \"Black Box\" recording of the call: Stella accepting the charges."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-04",
				actLabel: "Book 2 • The Journey Home • Track 4",
				chapterTitle: "The Anchor Holds (Part 1: The Longest Hour / Part 2: My Anchor (Reunion))",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The emotional climax of the saga, but not the instant relief one might expect. Part 1: The Longest Hour (Instrumental) Leo has made the TTY call. He knows Olivia is coming. But she is in Lynnwood, a 45-minute taxi ride away. This instrumental captures the agonizing wait. Built on a nervous, pulsing synth-bass, it is layered with the distant sounds of a busy terminal. Leo is terrified that Clarissa might find him before Olivia does. Part 2: My Anchor (Reunion) The perspective shifts to Olivia (Maya). She tears through the terminal and spots him—shivering in his soaked sweatshirt, alone in the crowd. The Sonic Conflict: Crucially, the \"Industrial\" static of Disc 1 does not instantly vanish. The \"Painted Smile\" mask is still locked tight on Leo's face; his defenses are on red alert, fearing this is another one of Clarissa's tricks. The Sound: You hear the warm, soaring 80s Power Ballad melody (Olivia/Safety) desperately trying to break through the mix, but it is constantly battered and suppressed by the grinding Industrial beat (Trauma/Clarissa). The Experience: It sounds like a radio signal fighting through jamming frequency. Leo sees her, but he can't let the wall down yet. The \"80s\" sound only fully conquers the \"Industrial\" noise in the final, soaring guitar solo—the moment he finally allows himself to be held."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-05",
				actLabel: "Book 2 • The Journey Home • Track 5",
				chapterTitle: "Airside Sanctuary",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A gentle, shimmering synth-pop ballad set in the secure zone of SEA-TAC Airport. The \"Airside\" represents the first true safe soil. Leo has made it through TSA. The threat of Clarissa is physically behind the security checkpoint. Now, the healing begins. 1. The Restoration: Olivia takes Leo to a family restroom—not to scream at him, but to restore his dignity. She helps him change out of his soaked, filthy clothes into a brand new, dry sweatshirt and sweatpants she bought at a terminal shop. The sensory relief of dry cotton on his skin is treated as a religious experience in the lyrics. 2. The \"Anti-Pasco\" Moment: The pivotal scene occurs when Olivia needs to use the restroom herself. Knowing Leo is too terrified to be left alone, she asks him a question Clarissa never did: \"Is this okay?\" She asks for his permission. It is a small act that returns a massive amount of agency to him. 3. The View: The track ends with them sitting by the window, Leo’s wheelchair positioned so he can watch the planes take off. He is clean, he is fed, he is held, and for the first time in weeks, he is watching the world move without fear."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-06",
				actLabel: "Book 2 • The Journey Home • Track 6",
				chapterTitle: "Homeward on This Day",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The album's great irony. Most of the world knows this song as the massive holiday hit by The Arctic Symphony Project (a pseudonym Mirage used for their 2002 album Northern Star Requiem). That version—soaring, orchestral, and festive—was the soundtrack to the winter of 2002 and was still in heavy rotation when Leo sat in SEA-TAC Airport in November 2003. Hearing that bright, hopeful version over the terminal PA is what gave him the strength to believe he might actually make it home. But on this album (released 2001), we hear the original: dark, moody, and desperate. This is the song as it was written in the midst of the trauma—a heavy, industrial prayer for rescue. Label Note: Engine Room Records did not mandate the holiday album. Julian and Maya chose to re-record the song in 2002 as an act of reclamation—transforming their darkest moment into a source of pure, commercial joy."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-07",
				actLabel: "Book 2 • The Journey Home • Track 7",
				chapterTitle: "A Song of Homecoming",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A driving, mid-tempo rock anthem that balances anxiety with ascending hope. The setting is the Gate Area at SEA-TAC. Leo and Olivia are waiting for Gateway Airlines. Because the airline has no assigned seating, a chaotic, aggressive queue is forming, triggering Leo's sensory overload. He braces himself to be crushed in the rush, terrified he will be separated from Olivia. The Pre-Boarding Revelation: Leo doesn't know that his disability gives him the right to pre-board. He expects a fight. Instead, Olivia calmly guides him past the line. The Gate Agent doesn't stop them; she smiles and waves them through before anyone else. The realization that he has rights—that he isn't just cargo—is the spark that finally ignites the \"Homecoming\" chorus. The Internal Conflict: Leo holds his boarding pass with a death grip. His \"Painted Smile\" mask is still partially engaged; his eyes dart around the terminal, half-expecting Clarissa to burst through security and drag him back. He cannot fully believe he is leaving until the wheels actually leave the ground. The Sound: The track features a nervous, staccato guitar riff (the anxiety of the crowd) that slowly opens up into a wide, majestic chorus (the quiet safety of the jetway). The \"Industrial\" noise of the city is still present in the verses—hissing steam, mechanical clatter—but the chorus is pure, sweeping 80s optimism, representing Olivia's steady presence guiding him home."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-08",
				actLabel: "Book 2 • The Journey Home • Track 8",
				chapterTitle: "Flight 1138",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The \"exhale\" after four days of holding his breath. A soaring, weightless synth-pop anthem that captures the pure euphoria of escape. The setting is Gateway Airlines Flight 1138, climbing out of Seattle en route to Chicago (MDW). Leo and Olivia are in Row 2. Leo watched the boarding door like a hawk until it thudded shut, confirming Clarissa was not on board. The \"Safety\" Beat: For the takeoff, Leo is rigid, following every FAA rule out of fear. It isn't until the plane breaks through the cloud layer and the 10,000-foot chime rings that he finally breaks. The \"ding\" is his permission to let go. He reclines his seat, lowers the tray table, and curls into Olivia's shoulder. Today is the first time he has been touched with genuine, non-transactional love since the nightmare began."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-09",
				actLabel: "Book 2 • The Journey Home • Track 9",
				chapterTitle: "Midway to Norfolk",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "An upbeat, kinetic electronic instrumental that chronicles the final leg of the journey: Flight 492 from Chicago Midway (MDW) to Norfolk (ORF). After the terror of the bus stations and the white-knuckle tension of Sea-Tac, the transfer at Midway was miraculously simple. No screaming, no running, no \"Pasco Lock\" moments. Just Olivia guiding him calmly to the next gate, buying him a magazine, and boarding the plane. The music reflects this new reality. The \"Industrial\" grit of Disc 1 is completely purged from the mix, replaced by clean, arpeggiated synthesizers and a steady, propulsive 125 BPM beat. It is the sound of a plane cutting through the night sky, carrying Leo back to the only people who truly know him. The mood is no longer about escaping; it is about arriving."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-10",
				actLabel: "Book 2 • The Journey Home • Track 10",
				chapterTitle: "Sanctuary",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The album's emotional climax. The setting is the arrival gate at Norfolk International Airport (ORF). When Leo rolls off the jetway and sees Stella and Luna waiting for him, the overwhelming relief triggers the most severe autistic meltdown of his life. It is a \"System Crash\" born of the unbearable reality that he is actually safe. The Promise: The most critical moment of the entire rock opera occurs in the second verse. Luna (Isabella Croft) delivers the line that finally breaks the trauma loop: \"Your broken heart will mend with time.\" This isn't a platitude. It is a binding vow from sister to brother. It is Luna using her voice to overwrite the damage Clarissa did, promising him that his current pain is temporary, but his family is permanent. When she sings this line, the \"Painted Smile\" mask doesn't just fall; it shatters, and Leo finally allows himself to be held."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-11",
				actLabel: "Book 2 • The Journey Home • Track 11",
				chapterTitle: "Haven City",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "After the quiet, personal resolution of \"Sanctuary,\" this track is the sound of pure, explosive, cathartic release. The Scene: Leo is in the backseat of Stella's car, sandwiched between Olivia and Luna. They are leaving the airport. Stella turns on the radio. The commercials end, and this song kicks in. The Sonic Shift: To represent Leo's internal state, the album version of this track begins with a \"Fake-Out.\" 0:00 - 0:45: It starts as a dark, heavy Industrial track—the lingering static of Clarissa's world. The Break: Suddenly, a clean, arpeggiated electric guitar riff cuts through the noise like a knife. The Explosion: The song erupts into a triumphant, unironic Late-80s Hard Rock Anthem. The industrial gloom vanishes, replaced by \"Hair Metal\" drums, soaring vocals, and the joy of a open highway. For Leo, this isn't just a song; it is the sound of his authentic self returning. He is 19, he is safe, and he is finally, truly home."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-12",
				actLabel: "Book 2 • The Journey Home • Track 12",
				chapterTitle: "Guiding Stars (Reprise)",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The thematic epilogue of Static & Silence. This track serves as a direct response to the album opener, \"Nineteen and Invincible.\" In that first song, a naive Leo sang about his \"three guiding stars\" (Stella, Luna, and Olivia) with innocent optimism. Now, after surviving the industrial nightmare of Disc 1, he returns to that melody with a profound, weary gratitude. He realizes that his sisters and best friend weren't just \"guiding\" him; they were the only things that kept him alive. The lyrics explicitly reference the trauma mechanisms he developed (\"I learned to wear a painted smile / And walk a cold and lonely mile\"), acknowledging the scars that will remain. But the music—a calm, sophisticated 80s pop arrangement featuring a soulful saxophone—signals that while the innocence is gone, the safety is permanent. He vows never to leave the Fortress again."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-13",
				actLabel: "Book 2 • The Journey Home • Track 13",
				chapterTitle: "I'll Drag You Back",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A fierce, protective power ballad sung entirely by Luna (Isabella Croft). This is the \"Warrior Sister\" anthem. Having nearly lost her twin brother to the silence of Clarissa, Luna makes a binding vow: she will never let him drift away again. The lyrics are not just a comfort; they are a declaration of intent. If the darkness comes back, she won't just call his name—she will physically drag him back to safety. The Sonic Duel: In a unique production choice, the track features a duel between a heavy, distorted electric guitar (representing the threat/trauma) and a piercing, aggressive Flute (representing Luna). The guitar tries to dominate the mix, but the flute weaves through the distortion, matching it note-for-note in intensity and volume. It is a sonic metaphor for Luna's promise: she isn't afraid of the noise anymore. She will cut through any static to find him."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-14",
				actLabel: "Book 2 • The Journey Home • Track 14",
				chapterTitle: "The Scar Remains",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "A mature, reflective rock track that serves as the thematic resolution of the album. If \"Sanctuary\" was the relief of rescue, \"The Scar Remains\" is the hard work of recovery. Leo acknowledges that he cannot simply \"reset\" to the boy he was in Track 1 (\"Nineteen and Invincible\"). That version of him is gone, lost to the \"Long Road West.\" Instead of fighting this loss, he accepts it. The lyrics describe the slow, non-linear process of learning to trust again—not just his family, but his own judgment. The Sonic Synthesis: Musically, this track represents the complete integration of the band's sound. It features Luna's Flute (representing her emotional promise) weaving seamlessly with Stella's New Wave Synthesizer (representing her structural protection), both grounded by a steady, classic 80s rock beat. It is the sound of his support system becoming part of his own internal rhythm."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2001-static-and-silence-book-2",
				trackId: "1-15",
				actLabel: "Book 2 • The Journey Home • Track 15",
				chapterTitle: "This House Stands",
				chapterUrl: "https://books.raggiesoft.com/luna-leo",
				storySummary: "The album's finale. A powerful, reassuring vow sung by Stella (Beatrice Croft). Throughout the album, Leo has been the one searching for safety. In this final track, Stella confirms that the search is over. She directly addresses the specific traumas Clarissa inflicted—the \"shifting sands\" of gaslighting, the \"slamming doors\" of isolation, and the \"cage\" of non-consensual touch. She counters each trauma with a permanent architectural promise: \"This House Stands.\" It is a declaration that their family unit is a fortress that will never break. She swears that he will never face abuse again, not because the world is safe, but because she is standing between him and the world."
			}
		]
	},
	{
		slug: "the-eleventh-child-complete",
		title: "The Eleventh Child: Complete Two-Book Rock Opera",
		ogTitle: "The Eleventh Child Complete Rock Opera — The Paper Wall",
		ogDescription: "Stream The Paper Wall’s complete 32-song The Eleventh Child rock opera uninterrupted from Book 1: System.Crash through Book 2: System.Restore.",
		subtitle: "Book 1: System.Crash & Book 2: System.Restore Joined End-to-End (32 Songs)",
		curator: "The Paper Wall",
		artistSlug: "the-paper-wall",
		year: "2003 (Complete 2-Book Rock Opera • 32 Songs)",
		badge: "Complete Two-Part Rock Opera",
		artwork: "https://assets.raggiesoft.com/engine-room-records/playlists/the-eleventh-child-complete/cover.jpg?v=ca55dcd2",
		socialPreview: "https://assets.raggiesoft.com/engine-room-records/playlists/the-eleventh-child-complete/social-preview.jpg?v=c44c8159",
		description: "Joins both volumes of The Paper Wall’s 2003 double rock opera—Book 1: System.Crash (18 songs) and Book 2: System.Restore (14 songs)—into one unbroken 32-song narrative tracing Jordan, Aubrie, and the Bluewater Bunker found family from dorm-room crisis and courtroom triumph through CVICU survival and \"The Eleventh Child (A Gauntlet of Hearts)\".",
		storyParagraphs: [
			"Originally issued across August and December 2003 as Book 1: System.Crash and Book 2: System.Restore, The Eleventh Child chronicles the unbreakable found-family bond surrounding Jordan and Aubrie—from a stranded freshman crisis along Route 460 and the Thanksgiving Exodus to courtroom victory (\"Dismissed [With Prejudice]\").",
			"Joining Book 1 directly into Book 2 lets listeners hear \"Dismissed (With Prejudice)\" flow straight into \"The New Normal (6:00 AM)\", the I-64 gauntlet, the Pact of Six, the CVICU vigil, and the six-and-a-half-minute closing anthem \"The Eleventh Child (A Gauntlet of Hearts)\" as one continuous 32-song rock opera."
		],
		loreUrl: "https://engineroom.raggiesoft.com/artists/the-paper-wall",
		bookUrl: "https://books.raggiesoft.com/aubrie",
		hubBookUrl: "https://books.raggiesoft.com/aubrie",
		crossUniverseLinks: [
			{
				label: "Ocean View Archives • Companion Novel",
				title: "Read The Eleventh Child (/books/aubrie) in RaggieSoft Book Reader",
				description: "Follow Aubrie, Jordan, and the entire found family across the companion novel series.",
				url: "https://books.raggiesoft.com/aubrie"
			}
		],
		trackSpecs: [
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-01",
				actLabel: "Book 1 • System.Crash • Track 1",
				chapterTitle: "1996 (An Extension of Me)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "The song establishes the backstory of Jordan's birth year, 1996, and the origins of his mother's controlling nature. Aubrie Sinclair's worldview was entirely shaped by her one sexual encounter with David Fuller, which she falsely believed would lead to marriage. After he abandoned her, she developed a deep-seated bitterness and resentment toward the world. Consequently, she views her son, Aubrey \"Jordan\" Fuller, not as an individual, but as her property and a literal extension of herself. This mindset drives her to keep him isolated, treating the outside world as a threat to maintain his dependence on her."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-02",
				actLabel: "Book 1 • System.Crash • Track 2",
				chapterTitle: "The Dependency Loop",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "This track delves into the specific mechanics of Aubrie Sinclair's control over her son. She deliberately weaponized \"care\" by refusing to teach Jordan basic life skills, such as how to dress himself or tie his shoes, forcing him to rely entirely on her for survival. By framing the outside world as dangerous and positioning herself as his sole protector and provider, she created a suffocating \"cage of comfort.\" The song also touches upon her medical deception—keeping him unvaccinated and isolated from doctors—ensuring her absolute authority over his physical and mental well-being to guarantee he would never leave her."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-03",
				actLabel: "Book 1 • System.Crash • Track 3",
				chapterTitle: "Inappropriate (The Opt-Out)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "This track explores Aubrie Sinclair's deliberate strategy to keep Jordan ignorant about human anatomy, relationships, and sexuality. By repeatedly opting him out of mandatory school health and family life classes—labeling the curriculum \"inappropriate\" for him—she weaponized his innocence. Her goal was to ensure he remained isolated, dependent, and entirely under her control, shielding him from any knowledge that might lead to romantic connections, personal autonomy, or an understanding of his own body."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-04",
				actLabel: "Book 1 • System.Crash • Track 4",
				chapterTitle: "The Silly College Experiment (Astrophysics)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "This track explores Aubrie Sinclair's manipulative mindset regarding Jordan's enrollment at Commonwealth Polytechnic Institute. She views his desire for higher education as a \"silly college experiment\" and deliberately sets him up to fail by selecting Astrophysics—a highly complex and mathematically demanding major—as his degree path. Her intention is not for him to succeed, but to use this \"insurmountable mountain\" to prove his incompetence, shatter his confidence, and force him to return home, cementing his lifelong dependency on her."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-05",
				actLabel: "Book 1 • System.Crash • Track 5",
				chapterTitle: "Route Four-Sixty (The Seven-Hour Drive)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "This track captures the tense, seven-hour journey from the humid flatlands of Hampton Roads to the rolling mountains of the New River Valley for college move-in day. Traveling westward along U.S. Route 460, Jordan is trapped in the passenger seat, forced to endure a relentless stream of anxious instructions and oppressive rules from his mother, Aubrie Sinclair. Instead of feeling the excitement of a new beginning, he feels like a prisoner being transported to an academic jail, overwhelmed by panic and the suffocating fear that he is destined to fail her \"silly college experiment.\""
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-06",
				actLabel: "Book 1 • System.Crash • Track 6",
				chapterTitle: "Stranded (A Real College Kid)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "This track captures Jordan's profound isolation and despair during his first night alone in his dorm room at CPI. After his mother departs with the hollow praise of him being a \"real college kid\" and \"living on your own,\" the stark reality sets in: she deliberately never taught him fundamental life skills. Unable to reach a wall outlet, change his own clothes, or even tie his shoes, Jordan realizes he is completely stranded in his own space. The song reflects his crushing realization that her words weren't a genuine statement of pride, but rather a cruel confirmation that she had set him up to fail and was glad to be rid of the burden."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-07",
				actLabel: "Book 1 • System.Crash • Track 7",
				chapterTitle: "Clerical Error (A New Light)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "This track marks the pivotal turning point in Jordan's life. Due to a university housing crisis and a clerical error that mistook his legal name, \"Aubrey,\" for a female, he is assigned to a handicap-accessible suite with five young women. On official move-in day, the cacophony of the hallway and the sudden realization of the mix-up trigger a severe autistic meltdown. Rather than reacting with judgment or fear, his suitemate Aubrie Jean Kelly—who is also autistic—immediately recognizes his distress. She steps forward to ground him, wrapping him in a firm, protective embrace. This profound act of unconditional kindness is the very first he has ever experienced, sparking a \"new light\" in his dark world and laying the foundation for their extraordinary chosen family."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-08",
				actLabel: "Book 1 • System.Crash • Track 8",
				chapterTitle: "System.Crash(Meltdown_01)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "This track thrusts the listener directly into the chaotic sensory overload of Jordan's first major autistic meltdown in the story. Triggered by the deafening noise of freshman move-in day, the sudden presence of female strangers in his suite, and the terrifying realization of the housing mix-up over his legal name \"Aubrey,\" his mind experiences a complete system failure. Unable to process the compounding stressors or execute an escape, he is paralyzed by panic, rocking in his wheelchair and covering his ears as his world temporarily shatters around him."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-09",
				actLabel: "Book 1 • System.Crash • Track 9",
				chapterTitle: "The Anchor Holds (Aubrie's Theme)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "This track shifts the perspective to Aubrie Jean Kelly during the chaotic events of move-in day. Being autistic herself, Aubrie instantly recognizes that Jordan's frantic rocking and covering of his ears is not an act of aggression, but a severe sensory and emotional overload. Gently explaining to her parents that he is simply overwhelmed, she steps into the room and takes control of the situation. By calmly asking for his consent and providing a firm, grounding embrace, she acts as a living anchor for his crashing system. This profound, unconditional act of care marks the very first genuine hug Jordan has ever received in his life, cementing Aubrie's role as his primary safe harbor."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-10",
				actLabel: "Book 1 • System.Crash • Track 10",
				chapterTitle: "The Same Constellations",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "Following the chaotic events of move-in day and Jordan's subsequent meltdown, he and Aubrie share a quiet moment of connection. Jordan nervously reveals his assigned major, Astrophysics—a subject his mother deliberately chose as an insurmountable trap to ensure he would fail her \"silly college experiment.\" He fully expects Aubrie to pity him or confirm his inadequacy. Instead, her face lights up as she joyfully declares, \"Me too!\" For Aubrie, the cosmos and the laws of physics are a logical, predictable sanctuary from a confusing world. Her genuine excitement shatters his mother's manipulative trap, transforming his greatest academic fear into a shared passion and a fragile, dawning hope for the future."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-11",
				actLabel: "Book 1 • System.Crash • Track 11",
				chapterTitle: "The Naming (A Joke That Stuck)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "This track represents a crucial moment of empowerment and self-determination for the protagonist. During a quiet conversation with Aubrie Jean Kelly, he explains the origin of his legal first name, \"Aubrey.\" His abusive mother, whose name is Aubrie, gave him the gender-neutral name as a cruel joke that ultimately became permanent on his birth certificate. Recognizing the shared name as a source of his lifelong trauma, daily confusion, and the catalyst for the dorm room mix-up, he makes his first true act of defiance. He announces that he despises the name \"Aubrey\" and chooses to go by his middle name, \"Jordan,\" officially shedding his old identity and stepping into his new life."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-12",
				actLabel: "Book 1 • System.Crash • Track 12",
				chapterTitle: "A Different Kind of Constellation (The Pact)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "This track details the radical and beautiful formation of the group's poly-affectionate dynamic. After Lauren is publicly humiliated and cruelly dumped by her ex-boyfriend, Jordan steps in to comfort her, offering her unconditional tenderness and a safe embrace. Watching this, Aubrie Jean realizes she feels absolutely no jealousy—only a profound sense of rightness and protective care. She proposes an unconventional solution: rather than competing for Jordan and treating him like a prize to be won, the single women of the suite (Aubrie, Madison, Zoe, and Lauren) agree to share his romantic affection as co-equals. Hannah, devoted to her boyfriend Mark, lovingly opts out of the romantic aspect but cements her role as his platonic best friend and official hug-giver. They cease to be roommates and become a \"constellation\" of support, fundamentally defining the open-hearted terms of Jordan's new life."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-13",
				actLabel: "Book 1 • System.Crash • Track 13",
				chapterTitle: "The Cut Cord (No Service)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "This track depicts Aubrie Sinclair's vindictive retaliation after Jordan refuses to leave his new family and return home for Fall Break. Having been denied physical access to him at the dorm, she executes a calculated strike to isolate him by terminating his cell phone service. Her goal is to cut his digital cord to the outside world, punishing his independence and attempting to prove that he cannot survive without her financial control and authority. She believes this forced isolation will make him come crawling back."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-14",
				actLabel: "Book 1 • System.Crash • Track 14",
				chapterTitle: "[LOGISTICS] (The Buddy System)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "When Aubrie Sinclair cuts off Jordan's cellular service in a malicious attempt to isolate him, his chosen family immediately counters with a brilliant logistical defense. Zoe utilizes a VoIP app to secure a new, private phone number for Jordan that operates entirely over the university's WiFi, effectively bypassing his mother's financial control. To protect him when he is between buildings and off the network, Madison creates the \"Jordan Comms\" group chat and institutes a strict \"Buddy System,\" ensuring he is never without a trusted family member by his side. Musically, this track is a turning point: it introduces bright, hopeful 80s synth-rock elements that actively push back against the dark, industrial tones of his past, symbolizing his new family's network successfully defeating his mother's oppressive control."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-15",
				actLabel: "Book 1 • System.Crash • Track 15",
				chapterTitle: "Sanctuary (The Thanksgiving Exodus)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "When Aubrie Sinclair sends a Thanksgiving ultimatum demanding Jordan return to Hampton Roads, his chosen family orchestrates a swift escape. Utilizing the Maroon Express, the group travels to Christiansburg, Virginia, to seek refuge at the home of Zoe's family, the Brooks. Although it is just a short bus ride down the road, to Jordan, the journey feels like an exodus deep into the Appalachian mountains, far beyond his mother's oppressive grip. Upon arriving at the house on a hill, he is met with immediate, unconditional acceptance. Laura Brooks, Zoe's mother, doesn't see a burden or a broken child; she simply sees her daughter's friend—her \"daughter's boy.\" For the first time in his life, Jordan experiences the warmth and safety of a true family home, cementing the Brooks' residence as his ultimate sanctuary."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-16",
				actLabel: "Book 1 • System.Crash • Track 16",
				chapterTitle: "Guardianship (The Summons)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "Back at CPI for the Spring semester, Jordan's hard-won peace is violently interrupted when he receives an ominous email summoning him alone to Hall Director Kelsey's office at 3:00 PM. Waiting inside is a Montgomery County Sheriff's Deputy. When the uniformed officer formally addresses him by his full legal name, \"Aubrey Jordan Fuller,\" the trauma of his mother's abuse and the terrifying realization of her reach triggers a severe autistic meltdown. Kelsey expertly steps in to de-escalate the situation, but the damage is done. The envelope contains a court summons: Aubrie Sinclair has filed a petition in Norfolk to have Jordan declared legally incompetent and placed under her guardianship, launching a desperate, malicious legal war to drag him back under her control."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-17",
				actLabel: "Book 1 • System.Crash • Track 17",
				chapterTitle: "The Bluewater Bunker",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "This track details the group's frantic flight from Blacksburg to Bluewater, Virginia—a fictional town located near the real-world interchange of I-77 and US-58—after Aubrie Sinclair's private investigator discovers their location at the Hotel at Poly. Taking refuge in Madison Scott's childhood home, the group creates the \"Bluewater Bunker.\" While the house provides a necessary safe haven from the looming court case and the immediate threat of the PI, it presents a grueling physical challenge for Jordan. The inaccessible environment forces him to endure humiliating physical struggles just to navigate the space. However, anchored by the presence of his \"safe people,\" Aubrie and Madison, the temporary fortress becomes a place of profound emotional security despite the overwhelming physical hardships and anxiety."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-1",
				trackId: "1-18",
				actLabel: "Book 1 • System.Crash • Track 18",
				chapterTitle: "Dismissed (With Prejudice)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "This track serves as the triumphant climax to the first half of Jordan's journey, detailing his definitive victory in a Norfolk courtroom. Facing his abusive mother and her sleazebag lawyer, Jordan is backed by an unshakeable wall of sixteen family members filling the gallery. His lawyer, Ms. Gable, systematically dismantles the petition for guardianship and conservatorship not with emotion, but with undeniable facts: Jordan's Dean's List transcript, his independently filed tax returns, and his proactive healthcare decisions. After Jordan testifies to his own safety and independence, the furious judge reprimands his mother for wasting the court's time and dismisses the case \"with prejudice.\" The ruling permanently severs Aubrie Sinclair's legal reach, granting Jordan absolute freedom."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-2",
				trackId: "1-01",
				actLabel: "Book 2 • System.Restore • Track 1",
				chapterTitle: "The New Normal (6:00 AM)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "Following their move to the Brooks' family home in Christiansburg, Zoe initially devises a highly efficient but physically punishing commute schedule. By putting the group on the 5:45 AM Maroon Express, they beat the morning rush, but are left waiting 45 minutes in the freezing cold before the CPI campus library opens. Recognizing the severe health risk this environmental exposure poses to Jordan's medically vulnerable system, Zoe abandons her initial plan and recalculates. She determines that the 6:00 AM Blue Ridge Transit Route 1 local bus is the optimal, safe alternative—trading a longer, 45-minute ride for a vastly reduced 15-minute wait in the cold. The song is a fast, analytical, and triumphant track representing Zoe's logical system rightfully prioritizing Jordan's well-being over pure efficiency."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-2",
				trackId: "1-02",
				actLabel: "Book 2 • System.Restore • Track 2",
				chapterTitle: "The Paper Invasion (CP87A)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "Having lost her battle for legal guardianship, Aubrie Sinclair attempts a new tactic of financial control and harassment by fraudulently claiming Jordan as a dependent on her tax return. This prompts the IRS to issue a Notice CP87A to both of them. When Daniel Brooks hands Jordan the official treasury envelope addressed to his dead name, \"Aubrey J. Fuller,\" the trauma triggers a severe meltdown. However, the panic is short-lived. Anchored by the calm, strategic support of Daniel and Laura Brooks, Jordan channels his fear into resolve. They compile an impenetrable fortress of evidence—including his dorm lease, financial aid records, and bank statements—ready to prove his independence to the federal government, ensuring his mother is picking a fight she is destined to lose."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-2",
				trackId: "1-03",
				actLabel: "Book 2 • System.Restore • Track 3",
				chapterTitle: "I-64 (The Gauntlet)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "This track explores the visceral, geographic nature of trauma. In an attempt to conquer his demons and see the Blue Ridge Parkway at Rockfish Gap, Jordan agrees to a road trip. However, reaching the gap requires driving on Interstate 64 East. To Jordan, I-64 is not just a highway; it is a psychological \"rootkit virus,\" intrinsically tied to the route back to his abuser, Aubrie Sinclair, in Hampton Roads. The tension mounts during the agonizing 30-mile stretch starting in Lexington, where I-81 and I-64 merge. Despite his desire to be brave, the moment Mark actually takes Exit 221 to continue onto I-64 East in Staunton, Jordan's system catastrophically crashes. The sheer terror of being on the road heading toward his mother induces a severe meltdown, forcing Mark to immediately abort the mission and bail out at the very next ramp—Exit 91 (SR-285 towards Fishersville)—to break the virus's hold."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-2",
				trackId: "1-04",
				actLabel: "Book 2 • System.Restore • Track 4",
				chapterTitle: "99.8 (The Fever)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "This track highlights the lingering, practical consequences of Aubrie Sinclair's medical and emotional neglect. Jordan wakes up feeling unwell and discovers he has a low-grade temperature of 99.8°F. To a typical young adult, this is a minor inconvenience easily solved with over-the-counter medication. But because his mother deliberately weaponized his dependency by never teaching him basic self-care, health literacy, or how to handle minor illnesses, Jordan spirals into a panic. He views this slight fever as a catastrophic system failure. The \"very preventable problem\" is simply his lack of knowledge on how to take a Tylenol and drink fluids. The track resolves with his chosen family gently stepping in, not just to care for him, but to teach him the basic medical protocols he was maliciously denied."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-2",
				trackId: "1-05",
				actLabel: "Book 2 • System.Restore • Track 5",
				chapterTitle: "The Leviathan Cut (A Sister's Love)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "As Jordan recovers from his fever, his chosen family decides to cheer him up with the ultimate movie marathon. Cult-following devotees Jack, Sarah, Molly, and Clare sit him down to watch the legendary, 12-hour, 21-minute \"Leviathan Cut\" of The Silver Gauntlet of Aethel. The film is an absolute 1980s cheesy fantasy adventure bliss. As the movie opens with its epic, synthesizer-and-guitar-driven anthem, \"A Sister's Love (Main Theme),\" Jordan is instantly captivated. The song, performed by the band Fireflight and featuring the powerful female lead vocals of Alannah Shaw, acts as a musical awakening for him. Watching the protagonist Kaelan embark on a perilous quest to save his twin sister Kaela, Jordan realizes he wants his own life's soundtrack to sound exactly like this: full of vibrant 1980s synthesizer power, driving rock energy, and unapologetic hope."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-2",
				trackId: "1-06",
				actLabel: "Book 2 • System.Restore • Track 6",
				chapterTitle: "An 80s Education (The Brooks Mix)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "After witnessing Jordan's sheer delight at the soundtrack of The Silver Gauntlet of Aethel, Daniel Brooks makes it his personal mission to guide \"his daughter's boy\" through the greatest musical decade. Realizing that Jordan's abusive upbringing denied him the joy of popular culture, Daniel curates the ultimate, definitive mixtape: \"The Brooks Mix.\" This track is a joyous, high-energy explosion of gated snares, analog synthesizers, and stadium rock. It represents Jordan finally shedding the cold, oppressive industrial noise of his past and joyfully embracing the neon, unapologetic optimism of the 1980s."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-2",
				trackId: "1-07",
				actLabel: "Book 2 • System.Restore • Track 7",
				chapterTitle: "What If I'm Like Her? (Stork & Cradle)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "While enjoying a peaceful day out at the mall with his chosen family, the group walks past \"Stork & Cradle,\" a maternity clothing store. The sight of the pregnant mannequins and baby clothes abruptly shatters Jordan's calm, triggering a deep, existential panic. Having spent his entire life surviving Aubrie Sinclair's calculated cruelty, he is suddenly struck by a terrifying, intrusive thought about the future: what if the capacity for abuse is genetic? He becomes paralyzed by the fear that if he ever becomes a father, he might unwittingly perpetuate the cycle of generational trauma and become the very monster he escaped. The track captures this intense internal spiral, ending with his partners gently grounding him, reminding him that his profound empathy and fear of becoming her are the absolute proof that he never will."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-2",
				trackId: "1-08",
				actLabel: "Book 2 • System.Restore • Track 8",
				chapterTitle: "Logically Unfounded (The Pact of Six)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "After confronting his deepest fears, Jordan still struggles with a lingering, analytical anxiety planted by his mother: the cynical idea that the unconditional love of his chosen family is \"logically unfounded.\" Why would six people—Aubrie, Madison, Zoe, Lauren, Hannah, and Mark—dedicate themselves to his care, happiness, and protection without any ulterior motive or blood obligation? In response, the group gathers around him to formally declare \"The Pact of Six.\" They dismantle his anxiety by explaining that love isn't a transactional equation to be balanced. Their commitment to him is not a temporary charity project; it is a permanent, foundational truth. The promise they make to him is absolute, undeniable, and crystal clear."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-2",
				trackId: "1-09",
				actLabel: "Book 2 • System.Restore • Track 9",
				chapterTitle: "Friday, 9:32 AM (The Attack)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "Just as Jordan finally begins to accept the unconditional love of his chosen family, the years of extreme psychological terror, chronic stress, and profound medical neglect inflicted by Aubrie Sinclair culminate in a sudden, catastrophic physical failure. Despite being only nineteen years old, Jordan suffers a critical STEMI (ST-Elevation Myocardial Infarction)—a massive, full-blown heart attack. The event strikes out of nowhere on a routine Friday morning at exactly 9:32 AM. Musically, the album violently shifts gears: the bright, triumphant 80s pop-rock is abruptly severed, replaced by a chaotic, racing, irregular tempo that mirrors his failing heart. It is a terrifying reminder that while his mind is finally safe, his body still bears the lethal, physical toll of his abuser's reign."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-2",
				trackId: "1-10",
				actLabel: "Book 2 • System.Restore • Track 10",
				chapterTitle: "The Longest Night (NPO)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "Jordan survives the catastrophic STEMI, but the immediate aftermath introduces him to the grueling, unglamorous reality of inpatient cardiac recovery. This track captures his first night in the hospital. He is placed on strict \"NPO\" (nil per os / nothing by mouth) status in case he needs emergency surgery, leaving him intensely, frustratingly hungry and thirsty. To compound his misery, the nurses wake him every two hours for mandatory vitals checks, wrapping a cold blood pressure cuff around his arm just as he drifts off. Yet, amidst the sterile environment, the incessant beeping, and the gnawing hunger, there is a profound comfort: Aubrie Kelly refuses to leave his side. Sleeping in a terribly uncomfortable vinyl hospital chair, her presence transforms a night of physical misery into a quiet testament of enduring, unconditional love."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-2",
				trackId: "1-11",
				actLabel: "Book 2 • System.Restore • Track 11",
				chapterTitle: "A CVICU Romance (Intimacy v2)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "Following his massive heart attack, Jordan is transferred to Star City General Hospital in Roanoke, where he undergoes a major CABG (Coronary Artery Bypass Graft) surgery. To ensure he is never alone in the Cardiovascular Intensive Care Unit (CVICU), the single women of his pact institute a strict, rotating shift schedule. It is currently Zoe's turn when a severe blizzard strikes the Roanoke Valley, completely snowing her in. Zoe, who is also autistic, processes the world through a deeply logical, computational framework. For her, romance isn't about grand poetic gestures; it is about analyzing data, optimizing his comfort, and monitoring his telemetry. As the snow howls outside the sterile hospital window, Zoe redefines affection for Jordan. She demonstrates \"Intimacy v2\"—a love language built on unwavering stability, perfectly calculated care, and the beautiful logic of a system functioning exactly as it was programmed to: keeping him safe."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-2",
				trackId: "1-12",
				actLabel: "Book 2 • System.Restore • Track 12",
				chapterTitle: "Cardiac Rehab (The Breaking Point)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "Surviving the heart attack and the CABG surgery was only the beginning; now Jordan must face the grueling, agonizing marathon of Cardiac Rehab. At just nineteen years old, he finds himself on treadmills and lifting light weights alongside patients four times his age, battling the terrifying fragility of his healing sternum and the profound exhaustion of his traumatized body. This track captures the physical and psychological \"breaking point\" where the pain and frustration make him want to quit entirely. However, unlike his isolated past, he is surrounded by the unbreakable wall of his chosen family. Mark acts as his spotter, Hannah brings him water, and the entire Pact of Six anchors him. When his body screams to give up, their collective strength carries him across the finish line, proving that recovery is not a solo endeavor."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-2",
				trackId: "1-13",
				actLabel: "Book 2 • System.Restore • Track 13",
				chapterTitle: "The Accessibility Project",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "Now firmly in his recovery phase and back to his coursework, Jordan and his chosen family tackle a massive class assignment: mapping CPI's accessibility features. The group realistically acknowledges that they cannot physically fix the campus—they don't have the budget to pour concrete ramps or install new elevators. However, they realize that information is just as powerful as infrastructure. They set out to create comprehensive maps detailing every automatic door, hidden ramp, and accessible path across the rugged terrain. A major victory in their research is mapping the \"Hillside Pass-Throughs.\" They document the university's policy allowing disabled non-residents to get their student IDs specially encoded by the Office of Educational Accessibility. This grants 24/7 access to the 1st and 2nd-floor lobbies and the elevator of buildings built on inclines—like Jordan's old dorm, \"The Old Lady on the Hill\" (Eleanor Bennett Hall)—allowing students to safely bypass steep hills regardless of standard guest hours. Musically, this track is an upbeat, focused, and triumphant \"heist\" song, turning data collection into a grand adventure."
			},
			{
				artistSlug: "the-paper-wall",
				albumSlug: "2003-eleventh-child-book-2",
				trackId: "1-14",
				actLabel: "Book 2 • System.Restore • Track 14",
				chapterTitle: "The Eleventh Child (A Gauntlet of Hearts)",
				chapterUrl: "https://books.raggiesoft.com/aubrie",
				storySummary: "This is the grand finale. Jordan has survived the absolute worst his abuser, his own failing body, and the world could throw at him. He has crossed his own personal \"Silver Gauntlet.\" The title, \"The Eleventh Child,\" is a poetic metaphor to Jordan; he feels as though he was reborn and saved at the \"eleventh hour,\" adopted into a massive, sprawling network of love as a new child of the light. (The universe holds a deeper, biological irony to this title, but to Jordan, it simply means miraculous salvation). The \"Gauntlet of Hearts\" refers to the unbreakable wall formed by his chosen family—the Pact of Six, the Brooks, and everyone who stood by him. Musically, this track is the ultimate 1980s stadium-rock euphoric anthem. It is loud, unapologetically joyful, and exploding with triumphant synthesizers and soaring guitars. He is 100% safe, 100% secure, and entirely free."
			}
		]
	}
];

/**
 * Helper predicate that matches a catalog track against a `PlaylistTrackSpec.trackId`
 * whether `trackId` is a full catalog ID (`'the-stardust-engine-2004-progress-street-1-3'`),
 * an unpadded disc-track pair (`'1-3'`), or a zero-padded disc-track pair (`'1-03'`).
 *
 * @param {any} track
 * @param {string} targetTrackId
 * @param {any} album
 * @returns {boolean}
 */
function matchesPlaylistTrackId(track, targetTrackId, album) {
	if (!track || !targetTrackId) return false;
	if (track.id === targetTrackId) return true;

	const discNum = track.disc || 1;
	const trackNum = Number(track.track);
	const paddedTrack = String(track.track).padStart(2, '0');

	if (`${discNum}-${trackNum}` === targetTrackId) return true;
	if (`${discNum}-${paddedTrack}` === targetTrackId) return true;
	if (`${album.artistSlug}-${album.slug}-${discNum}-${trackNum}` === targetTrackId) return true;
	if (`${album.artistSlug}-${album.slug}-${discNum}-${paddedTrack}` === targetTrackId) return true;

	return false;
}

/**
 * Resolves an array of `PlaylistTrackSpec` items into fully hydrated player queue
 * objects ready for `player.loadQueue(queue, index, true)`.
 *
 * @param {PlaylistTrackSpec[]} trackSpecs
 * @param {import('#lib/data/musicData.js').Album[]} [catalog=allAlbums]
 * @param {{ slug?: string, title?: string, isStoryCinemaMovie?: boolean, isWorkInProgress?: boolean } | null} [playlistMeta=null]
 * @returns {Array<any>}
 */
export function resolvePlaylistTracks(trackSpecs, catalog = allAlbums, playlistMeta = null) {
	if (!Array.isArray(trackSpecs)) return [];

	/** @type {Array<any>} */
	const resolved = [];

	for (let i = 0; i < trackSpecs.length; i++) {
		const spec = trackSpecs[i];
		const album = catalog.find(
			(a) =>
				(spec.artistSlug ? a.artistSlug === spec.artistSlug : true) && a.slug === spec.albumSlug
		);
		if (!album) continue;

		const formattedAlbumTracks = formatAlbumQueue(album);
		const matchedTrack =
			formattedAlbumTracks.find((t) => matchesPlaylistTrackId(t, spec.trackId, album)) ||
			album.tracks.find((t) => matchesPlaylistTrackId(t, spec.trackId, album));

		if (!matchedTrack) continue;

		// If this playlist pins a specific named Story Cinema slideshow (`spec.stageShowId`),
		// override `stageMedia` on the hydrated playlist track while preserving `stageShows`.
		const pinnedShow =
			spec.stageShowId && Array.isArray(matchedTrack.stageShows)
				? matchedTrack.stageShows.find((/** @type {any} */ s) => s.id === spec.stageShowId)
				: null;

		// Ensure album-level fields exist even if track wasn't in formatAlbumQueue
		const hydratedTrack = {
			...matchedTrack,
			...(pinnedShow && Array.isArray(pinnedShow.media) && pinnedShow.media.length > 0
				? { stageMedia: pinnedShow.media, activeStageShowId: pinnedShow.id }
				: {}),
			album: album.title,
			albumSlug: album.slug,
			artist: album.artist,
			artistSlug: album.artistSlug,
			artistLogo: album.artistLogo || null,
			artistLoreUrl: album.artistLoreUrl || '',
			loreUrl: album.loreUrl || '',
			artwork: album.artwork,
			socialPreview: album.socialPreview,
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
			// Attach playlist narrative & Story Cinema Movie chapter metadata
			playlistSlug: playlistMeta?.slug || '',
			playlistTitle: playlistMeta?.title || '',
			isStoryCinemaMovie: Boolean(playlistMeta?.isStoryCinemaMovie),
			isWorkInProgressMovie: Boolean(playlistMeta?.isWorkInProgress),
			chapterNumber: i + 1,
			totalChapters: trackSpecs.length,
			chapterShortTitle: spec.chapterShortTitle || spec.chapterTitle || matchedTrack.title,
			playlistIndex: i + 1,
			actLabel: spec.actLabel || `Track ${i + 1}`,
			chapterTitle: spec.chapterTitle || '',
			chapterUrl: spec.chapterUrl || '',
			storySummary: spec.storySummary || '',
			pov: spec.pov || ''
		};

		resolved.push(hydratedTrack);
	}

	return resolved;
}

/**
 * Computes total formatted duration (e.g., `"21 min 14 sec"`) for a list of hydrated tracks.
 *
 * @param {Array<{ duration?: string }>} tracks
 * @returns {{ totalSeconds: number, formatted: string }}
 */
export function computePlaylistDuration(tracks) {
	const totalSeconds = (tracks || []).reduce(
		(acc, t) => acc + parseDurationToSeconds(t.duration),
		0
	);
	const hours = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;

	if (hours > 0) {
		return {
			totalSeconds,
			formatted: `${hours} hr ${minutes} min`
		};
	}
	return {
		totalSeconds,
		formatted: `${minutes} min ${seconds} sec`
	};
}

/**
 * Truncates text cleanly on a word boundary so dynamic OpenGraph titles (`<= 60`)
 * and meta descriptions (`<= 155`) always pass strict social-card length budgets.
 *
 * @param {string} text
 * @param {number} maxLen
 * @returns {string}
 */
function truncatePlaylistMeta(text, maxLen) {
	const clean = String(text || '')
		.replace(/\s+/g, ' ')
		.trim();
	if (clean.length <= maxLen) return clean;
	const sliced = clean.slice(0, maxLen - 1);
	const lastSpace = sliced.lastIndexOf(' ');
	if (lastSpace > Math.floor(maxLen * 0.6)) {
		return `${sliced.slice(0, lastSpace).replace(/[,;:\-–—]+$/, '')}…`;
	}
	return `${sliced.replace(/[,;:\-–—]+$/, '')}…`;
}

/**
 * Strips trailing parenthetical or bracketed reissue suffixes such as
 * `"(Deluxe Edition)"`, `"(20th Anniversary Edition)"`, or `"(Expanded Edition)"`
 * so we can detect when a later expanded reissue duplicates an artist's original
 * canonical studio album.
 *
 * @param {string | undefined | null} title
 * @returns {string}
 */
export function normalizeStudioAlbumBaseTitle(title) {
	return String(title || '')
		.replace(/\s*[\(\[](?:deluxe|anniversary|expanded|remastered|special)[^)\]]*[\)\]]\s*$/i, '')
		.trim()
		.toLowerCase();
}

/**
 * Determines whether an album belongs in an artist's canonical beginning-to-end
 * Studio Albums marathon playlist.
 *
 *Plain-English Filtering Rules (100-Level Data Modeling Guide):
 *   1. Strictly `albumType === 'studio'`:
 *      Excludes `'live'` concert recordings (*Live in Chicago*, *Live at the Crucible*,
 *      *Live in Minneapolis*, *Runebreaker Live*, *Live at Independence Stadium*),
 *      `'compilation'` anthologies (*Forger Nation War Chest*, *Lost Sounds*,
 *      *Draper & Progress Blueprints*, *Sunset Boulevard Neon*, *Without the Leash*,
 *      *The Forger's Call*), and `'box-set'` collections (*From Plastic Sky to Emancipation*).
 *   2. Expanded Deluxe / Anniversary Reissue Deduplication:
 *      Some 20th-anniversary reissues (such as 2012's *Electric Color (Deluxe Edition)*
 *      and *Neon Hearts (Deluxe Edition)*) carry `albumType: 'studio'` in the catalog,
 *      even though the band's original 1987 and 1989 studio albums are already present.
 *      If an album is marked as a Deluxe/Anniversary Edition AND an earlier studio
 *      album by the same band already has that base title, we skip the duplicate reissue
 *      so listeners hear each studio album once in true chronological story order!
 *
 * @param {import('#lib/data/musicData.js').Album} album
 * @param {import('#lib/data/musicData.js').Album[]} artistAlbums
 * @returns {boolean}
 */
export function isCanonicalStudioAlbumForPlaylist(album, artistAlbums) {
	if (!album || (album.albumType || 'studio') !== 'studio') {
		return false;
	}

	const isExpandedReissue =
		/\b(?:deluxe|anniversary)\s+edition\b/i.test(String(album.title || '')) ||
		/-(?:deluxe|anniversary)-edition$/i.test(String(album.slug || ''));

	if (!isExpandedReissue) {
		return true;
	}

	const baseTitle = normalizeStudioAlbumBaseTitle(album.title);
	if (!baseTitle) {
		return true;
	}

	const thisSortDate = String(album.temporalCoverage || album.year || '9999').trim();
	const hasEarlierOriginalStudioEdition = (artistAlbums || []).some((other) => {
		if (!other || other.slug === album.slug) return false;
		if ((other.albumType || 'studio') !== 'studio') return false;
		const otherIsExpanded =
			/\b(?:deluxe|anniversary)\s+edition\b/i.test(String(other.title || '')) ||
			/-(?:deluxe|anniversary)-edition$/i.test(String(other.slug || ''));
		if (otherIsExpanded) return false;
		if (normalizeStudioAlbumBaseTitle(other.title) !== baseTitle) return false;
		const otherSortDate = String(other.temporalCoverage || other.year || '9999').trim();
		return otherSortDate <= thisSortDate;
	});

	return !hasEarlierOriginalStudioEdition;
}

/**
 * Sorts an artist's canonical studio albums in ascending chronological story order
 * (`temporalCoverage || year`), with an explicit narrative tie-breaker placing
 * October 10, 2003's *Sanctuary (Zero-G)* [Moon 1] ahead of *Mile Marker 98* [Moon 2],
 * followed by deterministic slug ordering (`book-1` -> `book-2`, `book-i` -> `book-ii`).
 *
 * @param {import('#lib/data/musicData.js').Album} a
 * @param {import('#lib/data/musicData.js').Album} b
 * @returns {number}
 */
export function compareStudioAlbumsChronologically(a, b) {
	const dateA = String(a?.temporalCoverage || a?.year || '9999').trim();
	const dateB = String(b?.temporalCoverage || b?.year || '9999').trim();
	if (dateA !== dateB) {
		return dateA.localeCompare(dateB);
	}

	// Same-day Twin Moons double-album release (October 10, 2003):
	// Moon 1 (`2003-sanctuary-zero-g`) always plays before Moon 2 (`2003-mile-marker-98`).
	const isSanctuaryA = String(a?.slug || '').includes('sanctuary-zero-g');
	const isSanctuaryB = String(b?.slug || '').includes('sanctuary-zero-g');
	if (isSanctuaryA !== isSanctuaryB) {
		return isSanctuaryA ? -1 : 1;
	}

	return String(a?.slug || '').localeCompare(String(b?.slug || ''));
}

/**
 * Dynamically builds a complete beginning-to-end Studio Albums playlist for a single
 * Engine Room Records artist (`studio-albums-<artistSlug>`).
 *
 * Because this function derives everything directly from `catalog` (`allAlbums`),
 * dropping a new studio album or newly mastered songs onto an artist automatically
 * populates their studio marathon playlist with zero hardcoded track arrays!
 *
 * @param {string} artistSlug
 * @param {import('#lib/data/musicData.js').Album[]} [catalog=allAlbums]
 */
export function getArtistStudioPlaylist(artistSlug, catalog = allAlbums) {
	const cleanArtistSlug = String(artistSlug || '').trim();
	if (!cleanArtistSlug) return null;

	const artistAlbums = (catalog || []).filter((a) => a.artistSlug === cleanArtistSlug);
	if (artistAlbums.length === 0) return null;

	const orderedStudioAlbums = artistAlbums
		.filter((alb) => isCanonicalStudioAlbumForPlaylist(alb, artistAlbums))
		.sort(compareStudioAlbumsChronologically);

	/**
	 * @type {Array<{
	 *   slug: string,
	 *   title: string,
	 *   year: string,
	 *   temporalCoverage: string,
	 *   artwork: string,
	 *   trackCount: number,
	 *   startTrackIndex: number,
	 *   formattedDuration: string
	 * }>}
	 */
	const includedAlbums = [];
	/** @type {Array<any>} */
	const rawStudioTracks = [];

	for (const album of orderedStudioAlbums) {
		const playableQueue = formatAlbumQueue(album);
		if (playableQueue.length === 0) continue;

		const startTrackIndex = rawStudioTracks.length;
		const albumDuration = computePlaylistDuration(playableQueue);
		includedAlbums.push({
			slug: album.slug,
			title: album.title,
			year: album.year,
			temporalCoverage: album.temporalCoverage || album.year,
			artwork: album.artwork,
			trackCount: playableQueue.length,
			startTrackIndex,
			formattedDuration: albumDuration.formatted
		});

		for (const track of playableQueue) {
			rawStudioTracks.push({
				track,
				album,
				albumNumber: includedAlbums.length
			});
		}
	}

	if (rawStudioTracks.length === 0 || includedAlbums.length === 0) {
		return null;
	}

	const artistSummary = getArtistBySlug(cleanArtistSlug, catalog);
	const loreMeta = artistLoreMetadata[cleanArtistSlug];
	const artistName = artistSummary?.name || orderedStudioAlbums[0].artist;
	const slug = `${STUDIO_PLAYLIST_PREFIX}${cleanArtistSlug}`;
	const title = `${artistName}: Complete Studio Albums`;

	const firstAlbum = includedAlbums[0];
	const lastAlbum = includedAlbums[includedAlbums.length - 1];
	const yearSpan =
		firstAlbum.year === lastAlbum.year
			? firstAlbum.year
			: `${firstAlbum.year}–${lastAlbum.year}`;

	const albumWord = includedAlbums.length === 1 ? 'Studio Album' : 'Studio Albums';
	const albumWordLower = includedAlbums.length === 1 ? 'studio album' : 'studio albums';
	const songWordLower = rawStudioTracks.length === 1 ? 'song' : 'songs';

	const tracks = rawStudioTracks.map(({ track, album, albumNumber }, idx) => {
		const posLabel =
			(track.disc || 1) > 1 ? `Disc ${track.disc}, Track ${track.track}` : `Track ${track.track}`;
		return {
			...track,
			playlistSlug: slug,
			playlistTitle: title,
			isStoryCinemaMovie: false,
			isWorkInProgressMovie: false,
			chapterNumber: idx + 1,
			totalChapters: rawStudioTracks.length,
			chapterShortTitle: `${album.title} (${album.year})`,
			playlistIndex: idx + 1,
			albumSequenceNumber: albumNumber,
			totalStudioAlbums: includedAlbums.length,
			actLabel:
				includedAlbums.length > 1
					? `Studio Album ${albumNumber} of ${includedAlbums.length} • ${album.title} (${album.year}) • ${posLabel}`
					: `${album.title} (${album.year}) • ${posLabel}`,
			chapterTitle: '',
			chapterUrl: '',
			storySummary: '',
			pov: ''
		};
	});

	const durationInfo = computePlaylistDuration(tracks);
	const flagshipStudioAlbum = orderedStudioAlbums.find(
		(a) => a.slug === loreMeta?.flagshipAlbumSlug && (a.playableTrackCount || 0) > 0
	);
	const coverArtwork = flagshipStudioAlbum?.artwork || firstAlbum.artwork;
	const socialPreview =
		artistSummary?.socialPreview ||
		orderedStudioAlbums[0]?.socialPreview ||
		coverArtwork;

	const albumTitleList = includedAlbums.map((a) => `${a.title} (${a.year})`).join(', ');
	const subtitle =
		includedAlbums.length > 1
			? `Beginning-to-End Chronological Studio Marathon (${yearSpan} • ${includedAlbums.length} ${albumWord})`
			: `Complete Studio Album Sequence (${firstAlbum.year} • ${firstAlbum.title})`;

	const description =
		includedAlbums.length > 1
			? `Play every official studio album by ${artistName} straight through from beginning to end in chronological release order—from ${firstAlbum.title} (${firstAlbum.year}) to ${lastAlbum.title} (${lastAlbum.year})—with live concert albums and compilation anthologies excluded.`
			: `Play the complete studio album ${firstAlbum.title} (${firstAlbum.year}) by ${artistName} straight through from Track 1 to the closing chord—automatically expanding whenever new ${artistName} studio recordings arrive.`;

	const storyParagraphs =
		includedAlbums.length > 1
			? [
					`Built for uninterrupted front-to-back album listening, this dynamic playlist queues all ${includedAlbums.length} studio albums by ${artistName} in chronological story order (${albumTitleList}). Every album plays from its opening downbeat through its closing track before rolling seamlessly into the band's next studio chapter.`,
					`Live concert recordings, compilation war chests, archival box sets, and duplicate anniversary reissues are intentionally left out so you hear each studio era once—and whenever new studio albums or newly finished studio songs are added for ${artistName}, they join this marathon automatically.`
				]
			: [
					`Built for uninterrupted front-to-back album listening, this dynamic studio playlist plays ${firstAlbum.title} (${firstAlbum.year}) by ${artistName} straight through in original album order from Track 1 to the finale.`,
					`Live concert albums and compilation anthologies are excluded, and as new studio albums or newly finished studio recordings by ${artistName} arrive in RaggieSoft Engine Room, this playlist grows automatically.`
				];

	const ogTitle = truncatePlaylistMeta(`${artistName} — Complete Studio Albums`, 60);
	const ogDescription = truncatePlaylistMeta(
		`Stream all ${includedAlbums.length} ${albumWordLower} by ${artistName} in chronological order (${tracks.length} ${songWordLower}, ${durationInfo.formatted})—no live or compilation releases.`,
		155
	);

	return {
		slug,
		isDynamicStudioDiscography: true,
		isStoryCinemaMovie: false,
		isWorkInProgress: false,
		title,
		ogTitle,
		ogDescription,
		subtitle,
		curator: `${artistName} • Engine Room Records`,
		artistSlug: cleanArtistSlug,
		artistName,
		artistLogo: artistSummary?.logo || orderedStudioAlbums[0]?.artistLogo || null,
		year: `${yearSpan} (${includedAlbums.length} ${albumWord})`,
		badge: `Dynamic Studio Albums (${includedAlbums.length})`,
		artwork: coverArtwork,
		socialPreview,
		description,
		storyParagraphs,
		loreUrl: artistSummary?.loreUrl || orderedStudioAlbums[0]?.loreUrl || '',
		bookUrl: '',
		hubBookUrl: '',
		crossUniverseLinks: [],
		includedAlbums,
		trackSpecs: tracks.map((t) => ({
			artistSlug: t.artistSlug,
			albumSlug: t.albumSlug,
			trackId: t.id
		})),
		tracks,
		totalDurationSeconds: durationInfo.totalSeconds,
		formattedDuration: durationInfo.formatted
	};
}

/**
 * Returns one dynamic Studio Albums marathon playlist for every artist on the
 * Engine Room Records roster that currently has at least one playable studio song,
 * sorted with the deepest multi-album studio discographies first.
 *
 * @param {import('#lib/data/musicData.js').Album[]} [catalog=allAlbums]
 */
export function getArtistStudioPlaylists(catalog = allAlbums) {
	/** @type {Set<string>} */
	const artistSlugs = new Set();
	for (const album of catalog || []) {
		if (album?.artistSlug) {
			artistSlugs.add(album.artistSlug);
		}
	}

	const playlists = [];
	for (const slug of artistSlugs) {
		const built = getArtistStudioPlaylist(slug, catalog);
		if (built) {
			playlists.push(built);
		}
	}

	return playlists.sort((a, b) => {
		if (b.tracks.length !== a.tracks.length) {
			return b.tracks.length - a.tracks.length;
		}
		if (b.includedAlbums.length !== a.includedAlbums.length) {
			return b.includedAlbums.length - a.includedAlbums.length;
		}
		return a.artistName.localeCompare(b.artistName);
	});
}

/**
 * Look up an official playlist (either a hand-curated narrative suite OR a dynamic
 * `studio-albums-<artistSlug>` artist marathon) by its route slug and hydrate its track list.
 *
 * @param {string} slug
 * @param {import('#lib/data/musicData.js').Album[]} [catalog=allAlbums]
 */
export function getCuratedPlaylistBySlug(slug, catalog = allAlbums) {
	const cleanSlug = String(slug || '').trim();
	if (cleanSlug.startsWith(STUDIO_PLAYLIST_PREFIX)) {
		const artistSlug = cleanSlug.slice(STUDIO_PLAYLIST_PREFIX.length);
		return getArtistStudioPlaylist(artistSlug, catalog);
	}

	const found = curatedPlaylists.find((p) => p.slug === cleanSlug);
	if (!found) return null;

	const tracks = resolvePlaylistTracks(found.trackSpecs, catalog, found);
	const durationInfo = computePlaylistDuration(tracks);

	return {
		...found,
		tracks,
		totalDurationSeconds: durationInfo.totalSeconds,
		formattedDuration: durationInfo.formatted
	};
}

/**
 * Returns all curated playlists with hydrated tracks and duration summaries.
 *
 * @param {import('#lib/data/musicData.js').Album[]} [catalog=allAlbums]
 */
export function getAllCuratedPlaylists(catalog = allAlbums) {
	return curatedPlaylists.map((p) => {
		const tracks = resolvePlaylistTracks(p.trackSpecs, catalog, p);
		const durationInfo = computePlaylistDuration(tracks);
		return {
			...p,
			tracks,
			totalDurationSeconds: durationInfo.totalSeconds,
			formattedDuration: durationInfo.formatted
		};
	});
}

/**
 * ============================================================================
 * REACTIVE USER CUSTOM PLAYLIST MANAGER (Svelte 5 Runes + localStorage)
 * ============================================================================
 * Allows listeners to create, edit, reorder, play, and share their own custom
 * playlists across all 344 tracks in the Engine Room Records catalog.
 */
class UserPlaylistManager {
	/**
	 * @type {Array<{
	 *   id: string,
	 *   name: string,
	 *   description: string,
	 *   createdAt: string,
	 *   updatedAt: string,
	 *   trackSpecs: Array<{ artistSlug: string, albumSlug: string, trackId: string }>
	 * }>}
	 */
	playlists = $state([]);
	initialized = $state(false);

	// Global modal state so any page (e.g., Album Tracklist) can open the "Add to Playlist" dialog
	addModalTrack = $state(
		/** @type {{ artistSlug: string, albumSlug: string, trackId: string, title: string, artist: string, album: string, artwork: string } | null} */ (
			null
		)
	);

	/**
	 * Hydrates custom user playlists from `localStorage`.
	 */
	init() {
		if (this.initialized || typeof window === 'undefined') return;
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (raw) {
				const parsed = JSON.parse(raw);
				if (Array.isArray(parsed)) {
					this.playlists = parsed;
				}
			}
		} catch (err) {
			console.warn('Failed to read user playlists from localStorage:', err);
		}
		this.initialized = true;
	}

	/**
	 * Persists current user playlists to `localStorage`.
	 */
	save() {
		if (typeof window === 'undefined') return;
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(this.playlists));
		} catch (err) {
			console.warn('Failed to persist user playlists to localStorage:', err);
		}
	}

	/**
	 * Creates a new custom user playlist and returns its generated ID.
	 *
	 * @param {string} name
	 * @param {string} [description='']
	 * @param {Array<{ artistSlug: string, albumSlug: string, trackId: string }>} [initialTracks=[]]
	 * @returns {string}
	 */
	createPlaylist(name, description = '', initialTracks = []) {
		this.init();
		const cleanName = (name || '').trim() || 'Untitled Playlist';
		const cleanDesc = (description || '').trim();
		const id = 'pl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
		const now = new Date().toISOString();

		const newPlaylist = {
			id,
			name: cleanName,
			description: cleanDesc,
			createdAt: now,
			updatedAt: now,
			trackSpecs: [...initialTracks]
		};

		this.playlists = [newPlaylist, ...this.playlists];
		this.save();
		return id;
	}

	/**
	 * Updates a custom playlist's title and description.
	 *
	 * @param {string} id
	 * @param {{ name?: string, description?: string }} updates
	 */
	updatePlaylist(id, updates) {
		this.init();
		this.playlists = this.playlists.map((pl) => {
			if (pl.id !== id) return pl;
			return {
				...pl,
				name: updates.name !== undefined ? updates.name.trim() || pl.name : pl.name,
				description:
					updates.description !== undefined ? updates.description.trim() : pl.description,
				updatedAt: new Date().toISOString()
			};
		});
		this.save();
	}

	/**
	 * Deletes a custom user playlist by ID.
	 *
	 * @param {string} id
	 */
	deletePlaylist(id) {
		this.init();
		this.playlists = this.playlists.filter((pl) => pl.id !== id);
		this.save();
	}

	/**
	 * Appends a track reference to a custom user playlist.
	 *
	 * @param {string} playlistId
	 * @param {{ artistSlug: string, albumSlug: string, trackId: string }} trackSpec
	 */
	addTrack(playlistId, trackSpec) {
		this.init();
		this.playlists = this.playlists.map((pl) => {
			if (pl.id !== playlistId) return pl;
			return {
				...pl,
				updatedAt: new Date().toISOString(),
				trackSpecs: [
					...pl.trackSpecs,
					{
						artistSlug: trackSpec.artistSlug,
						albumSlug: trackSpec.albumSlug,
						trackId: trackSpec.trackId
					}
				]
			};
		});
		this.save();
	}

	/**
	 * Removes a track at a specific index from a custom user playlist.
	 *
	 * @param {string} playlistId
	 * @param {number} index
	 */
	removeTrackAt(playlistId, index) {
		this.init();
		this.playlists = this.playlists.map((pl) => {
			if (pl.id !== playlistId) return pl;
			const updated = pl.trackSpecs.filter((_, idx) => idx !== index);
			return {
				...pl,
				updatedAt: new Date().toISOString(),
				trackSpecs: updated
			};
		});
		this.save();
	}

	/**
	 * Moves a track up or down within a custom user playlist using immutable array copying:
	 *   1. `const copy = [...pl.trackSpecs]` clones the array so we don't mutate in place
	 *   2. `const [moved] = copy.splice(fromIndex, 1)` removes 1 element at `fromIndex`
	 *   3. `copy.splice(toIndex, 0, moved)` inserts `moved` back at `toIndex`
	 *
	 * @param {string} playlistId
	 * @param {number} fromIndex
	 * @param {number} toIndex
	 */
	moveTrack(playlistId, fromIndex, toIndex) {
		this.init();
		this.playlists = this.playlists.map((pl) => {
			if (pl.id !== playlistId) return pl;
			if (
				fromIndex < 0 ||
				toIndex < 0 ||
				fromIndex >= pl.trackSpecs.length ||
				toIndex >= pl.trackSpecs.length
			) {
				return pl;
			}
			const copy = [...pl.trackSpecs];
			const [moved] = copy.splice(fromIndex, 1);
			copy.splice(toIndex, 0, moved);
			return {
				...pl,
				updatedAt: new Date().toISOString(),
				trackSpecs: copy
			};
		});
		this.save();
	}

	/**
	 * Opens the global "Add to Playlist" modal for a track from any page.
	 *
	 * @param {{ artistSlug: string, albumSlug: string, trackId: string, title: string, artist: string, album: string, artwork: string }} trackInfo
	 */
	openAddModal(trackInfo) {
		this.init();
		this.addModalTrack = trackInfo;
	}

	/**
	 * Closes the global "Add to Playlist" modal.
	 */
	closeAddModal() {
		this.addModalTrack = null;
	}

	/**
	 * Generates a shareable URL encoding the custom playlist's name, description, and track specs.
	 *
	 * @param {{ name: string, description: string, trackSpecs: Array<{ artistSlug: string, albumSlug: string, trackId: string }> }} playlist
	 * @returns {string}
	 */
	buildShareUrl(playlist) {
		const payload = {
			n: playlist.name,
			d: playlist.description || '',
			t: playlist.trackSpecs.map((s) => `${s.artistSlug}/${s.albumSlug}/${s.trackId}`)
		};
		const encoded =
			typeof window !== 'undefined' ? btoa(encodeURIComponent(JSON.stringify(payload))) : '';
		return `https://music.raggiesoft.com/playlists?import=${encodeURIComponent(encoded)}`;
	}

	/**
	 * Imports a shared custom playlist from the `?import=` query string parameter.
	 *
	 * @param {string} encodedParam
	 * @returns {string | null} Created playlist ID, or null if invalid.
	 */
	importFromEncoded(encodedParam) {
		this.init();
		try {
			const jsonStr = decodeURIComponent(atob(encodedParam));
			const parsed = JSON.parse(jsonStr);
			if (!parsed || typeof parsed.n !== 'string' || !Array.isArray(parsed.t)) return null;

			const specs = parsed.t
				.map((/** @type {string} */ item) => {
					const parts = String(item).split('/');
					if (parts.length !== 3) return null;
					return {
						artistSlug: parts[0],
						albumSlug: parts[1],
						trackId: parts[2]
					};
				})
				.filter(Boolean);

			return this.createPlaylist(
				parsed.n,
				parsed.d || 'Imported shared playlist',
				/** @type {any} */ (specs)
			);
		} catch (err) {
			console.warn('Failed to import shared playlist:', err);
			return null;
		}
	}
}

export const playlistManager = new UserPlaylistManager();

/**
 * Finds curated story playlists that feature one or more tracks from a given album.
 *
 * @param {string} artistSlug
 * @param {string} albumSlug
 * @returns {Array<{ slug: string, title: string, subtitle: string, description: string, badge: string, trackCount: number }>}
 */
export function getConnectedPlaylistsForAlbum(artistSlug, albumSlug) {
	return curatedPlaylists
		.filter((pl) =>
			pl.trackSpecs.some(
				(s) => (s.artistSlug ? s.artistSlug === artistSlug : true) && s.albumSlug === albumSlug
			)
		)
		.map((pl) => ({
			slug: pl.slug,
			title: pl.title,
			subtitle: pl.subtitle,
			description: pl.description,
			badge: pl.badge,
			trackCount: pl.trackSpecs.length,
			isStoryCinemaMovie: Boolean(pl.isStoryCinemaMovie)
		}));
}

/**
 * Finds curated story playlists that explicitly include a given catalog track.
 *
 * @param {string} artistSlug
 * @param {string} albumSlug
 * @param {import('#lib/data/musicData.js').Track} track
 * @param {import('#lib/data/musicData.js').Album} album
 * @returns {Array<{ slug: string, title: string, subtitle: string, actLabel: string, chapterTitle: string, isStoryCinemaMovie: boolean, chapterNumber: number }>}
 */
export function getConnectedPlaylistsForTrack(artistSlug, albumSlug, track, album) {
	/** @type {Array<{ slug: string, title: string, subtitle: string, actLabel: string, chapterTitle: string, isStoryCinemaMovie: boolean, chapterNumber: number }>} */
	const matches = [];
	for (const pl of curatedPlaylists) {
		for (let sIdx = 0; sIdx < pl.trackSpecs.length; sIdx++) {
			const spec = pl.trackSpecs[sIdx];
			if (
				(spec.artistSlug ? spec.artistSlug === artistSlug : true) &&
				spec.albumSlug === albumSlug &&
				matchesPlaylistTrackId(track, spec.trackId, album)
			) {
				matches.push({
					slug: pl.slug,
					title: pl.title,
					subtitle: pl.subtitle,
					actLabel: spec.actLabel || '',
					chapterTitle: spec.chapterTitle || '',
					isStoryCinemaMovie: Boolean(pl.isStoryCinemaMovie),
					chapterNumber: sIdx + 1
				});
				break;
			}
		}
	}
	return matches;
}

/**
 * ============================================================================
 * DYNAMIC SOUNDTRACKS BY NOVEL (2-WAY COMPANION INTEGRATION WITH BOOK READER)
 * ============================================================================
 * Plain-English 100-Level Explanation:
 *   Instead of duplicating static track arrays that go out of date when a new
 *   album or song arrives, `getNovelSoundtracks(catalog)` scans the live catalog
 *   in chronological story order (`temporalCoverage || year`), deduplicates shared
 *   recordings by their 12-character ISRC code, and builds 8 dynamic novel-paired
 *   soundtracks matching our native Apple apps 1:1!
 *   Each track is tagged with `novelBookSlug` and `novelBookTitle` so the audio
 *   player automatically keeps an independent multi-slot bookmark per novel.
 *
 * @param {import('#lib/data/musicData.js').Album[]} [catalog=allAlbums]
 */
export function getNovelSoundtracks(catalog = allAlbums) {
	const specs = [
		{
			bookSlug: 'stardust-engine',
			title: 'The Stardust Engine',
			tagline: 'Follow Ryan, Cassidy, Holly, Evan & Tyler from Progress Street to The Crucible.',
			/** @param {any} alb @param {any} _tr @param {boolean} isSecondary */
			matcher: (alb, _tr, isSecondary) =>
				alb.artistSlug === 'the-stardust-engine' &&
				!isSecondary &&
				!String(alb.slug || '').includes('ad-astra')
		},
		{
			bookSlug: 'ad-astra',
			title: 'Escape Velocity: Ad Astra',
			tagline: 'Orbital synth-rock and orchestral suites aboard U.S.S. Ad Astra.',
			/** @param {any} alb @param {any} tr @param {boolean} isSecondary */
			matcher: (alb, tr, isSecondary) =>
				!isSecondary &&
				(String(alb.slug || '').includes('ad-astra') ||
					String(alb.slug || '').includes('sanctuary-zero-g') ||
					String(alb.slug || '').includes('starfield-calibration') ||
					alb.artistSlug === 'the-arctic-symphony-project' ||
					String(tr.title || '')
						.toLowerCase()
						.includes('ad astra'))
		},
		{
			bookSlug: 'erin',
			title: 'Before the Distance: John & Erin',
			tagline: "The CPI campus songs woven through John and Erin's five-part story.",
			/** @param {any} alb @param {any} tr @param {boolean} isSecondary */
			matcher: (alb, tr, isSecondary) => {
				if (alb.artistSlug !== 'the-stardust-engine' || isSecondary) return false;
				const tl = String(tr.title || '').toLowerCase();
				return (
					tl.includes('before the distance') ||
					tl.includes('seconds into forever') ||
					tl.includes('thunder in the rain') ||
					tl.includes('sanctuary in the storm') ||
					tl === 'not her'
				);
			}
		},
		{
			bookSlug: 'luna-leo',
			title: 'Luna & Leo',
			tagline: "The Paper Wall's Guiding Stars and Static & Silence Books 1 & 2.",
			/** @param {any} alb */
			matcher: (alb) =>
				alb.artistSlug === 'the-paper-wall' && !String(alb.slug || '').includes('eleventh-child')
		},
		{
			bookSlug: 'aubrie',
			title: 'The Aubrie & Zoë Narrative',
			tagline: 'Firelight and The Eleventh Child two-book companion soundtrack.',
			/** @param {any} alb */
			matcher: (alb) =>
				alb.artistSlug === 'firelight' ||
				(alb.artistSlug === 'the-paper-wall' && String(alb.slug || '').includes('eleventh-child'))
		},
		{
			bookSlug: 'rachel',
			title: 'The Rachel Narrative',
			tagline: 'Fractured Prisms albums connected to the Ocean View Archives storyline.',
			/** @param {any} alb */
			matcher: (alb) => alb.artistSlug === 'fractured-prisms'
		},
		{
			bookSlug: 'crimson-node',
			title: 'Crimson Node',
			tagline: "Courtney, Emily, Rachel, and Matt's full-length concept release.",
			/** @param {any} alb */
			matcher: (alb) => alb.artistSlug === 'crimson-node'
		},
		{
			bookSlug: 'drew',
			title: 'The Drew Narrative & Runebreaker',
			tagline: 'Mana Canvas 16-bit chiptune rock and Sanctuary Stadium live anthems.',
			/** @param {any} alb */
			matcher: (alb) => alb.artistSlug === 'mana-canvas'
		}
	];

	const chronologicalAlbums = [...(catalog || [])].sort(compareStudioAlbumsChronologically);
	const secondaryById = new Set(
		chronologicalAlbums.filter((a) => isSecondaryAlbumEdition(a, catalog)).map((a) => a.id)
	);

	const results = [];
	for (const spec of specs) {
		/** @type {Set<string>} */
		const seenIsrcs = new Set();
		/** @type {Array<any>} */
		const collected = [];
		let leadArt = '';

		for (const alb of chronologicalAlbums) {
			const isSecondary = secondaryById.has(alb.id);
			const formattedTracks = formatAlbumQueue(alb);
			for (const tr of formattedTracks) {
				if (!spec.matcher(alb, tr, isSecondary)) continue;
				const dedupKey = tr.isrc ? String(tr.isrc).trim().toUpperCase() : `${alb.id}/${tr.id}`;
				if (seenIsrcs.has(dedupKey)) continue;
				seenIsrcs.add(dedupKey);
				if (!leadArt) {
					leadArt = alb.artwork || tr.artwork || '';
				}
				collected.push({
					...tr,
					novelBookSlug: spec.bookSlug,
					novelBookTitle: spec.title
				});
			}
		}

		if (collected.length === 0) continue;
		const durationInfo = computePlaylistDuration(collected);
		results.push({
			bookSlug: spec.bookSlug,
			bookTitle: spec.title,
			tagline: spec.tagline,
			artwork: leadArt,
			bookUrl: `https://books.raggiesoft.com/${spec.bookSlug}`,
			tracks: collected,
			totalDurationSeconds: durationInfo.totalSeconds,
			formattedDuration: durationInfo.formatted
		});
	}

	return results;
}

/**
 * ============================================================================
 * DYNAMIC ON-DEVICE SMART MOOD MIXES (ZERO TRACKING, DOMAIN PHOSPHOR ICONS)
 * ============================================================================
 * Plain-English 100-Level Explanation:
 *   Builds three dynamic mood mixes directly in the browser (`Acoustic & Quiet
 *   Nights`, `Stadium Anthems`, and `Instrumental & Focus`) across primary
 *   releases using concrete Phosphor musical icons (`ph-guitar`, `ph-speaker-high`,
 *   `ph-waveform`).
 *
 * @param {import('#lib/data/musicData.js').Album[]} [catalog=allAlbums]
 */
export function getSmartMoodMixes(catalog = allAlbums) {
	/** @type {Array<any>} */
	const basePool = [];
	/** @type {Set<string>} */
	const seenKeys = new Set();

	for (const alb of catalog || []) {
		if (isSecondaryAlbumEdition(alb, catalog)) continue;
		for (const tr of formatAlbumQueue(alb)) {
			const dedupKey = tr.isrc ? String(tr.isrc).trim().toUpperCase() : `${alb.id}/${tr.id}`;
			if (seenKeys.has(dedupKey)) continue;
			seenKeys.add(dedupKey);
			basePool.push(tr);
		}
	}

	const acousticTracks = basePool.filter((t) => {
		const alb = String(t.albumSlug || '').toLowerCase();
		const ti = String(t.title || '').toLowerCase();
		return (
			alb.includes('our-own-frequency') ||
			alb.includes('blueprints') ||
			alb.includes('guiding-stars') ||
			alb.includes('voyages') ||
			ti.includes('acoustic') ||
			ti.includes('unplugged') ||
			ti.includes('safe person') ||
			ti.includes('anchor') ||
			ti.includes('quiet') ||
			ti.includes('lullaby')
		);
	});

	const stadiumTracks = basePool.filter((t) => {
		const alb = String(t.albumSlug || '').toLowerCase();
		return (
			alb.includes('crucible') ||
			alb.includes('electric-color') ||
			alb.includes('neon-hearts') ||
			alb.includes('hard-reset') ||
			alb.includes('reignition') ||
			alb.includes('runebreaker-live') ||
			alb.includes('minneapolis') ||
			alb.includes('virginia-beach')
		);
	});

	const instrumentalTracks = basePool.filter((t) => {
		const ar = String(t.artistSlug || '').toLowerCase();
		const alb = String(t.albumSlug || '').toLowerCase();
		const ti = String(t.title || '').toLowerCase();
		return (
			ar === 'the-hoshizora-ensemble' ||
			ar === 'the-arctic-symphony-project' ||
			alb.includes('starfield-calibration') ||
			alb.includes('runebreaker-ost') ||
			ti.includes('overture') ||
			ti.includes('interlude') ||
			ti.includes('instrumental') ||
			ti.includes('cadence')
		);
	});

	return [
		{
			id: 'acoustic-quiet',
			title: 'Acoustic & Quiet Nights',
			subtitle: 'Intimate living-room guitars, upright piano, and late-night reflections',
			iconClass: 'ph-guitar',
			tracks: acousticTracks
		},
		{
			id: 'stadium-anthems',
			title: 'Stadium Anthems',
			subtitle: 'Full-throttle arena synth-rock, soaring solos, and sold-out concert energy',
			iconClass: 'ph-speaker-high',
			tracks: stadiumTracks
		},
		{
			id: 'instrumental-focus',
			title: 'Instrumental & Focus',
			subtitle: 'Orchestral voyages, 16-bit scores, and lyrics-free reading soundscapes',
			iconClass: 'ph-waveform',
			tracks: instrumentalTracks
		}
	].filter((mix) => mix.tracks.length > 0);
}
