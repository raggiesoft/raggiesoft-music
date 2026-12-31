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
