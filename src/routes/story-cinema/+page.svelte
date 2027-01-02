<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/story-cinema/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/story-cinema (Official Story Cinema Hub)
	 *             • Level 1 (`/story-cinema`): Story Cinema Artists Roster
	 *             • Level 2 (`/story-cinema?artist=<slug>`): Artist's Story Cinema Albums & Features
	 *             • Level 3 (`/story-cinema?artist=<slug>&album=<slug>`): Album's Filtered Story Cinema Songs
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS (100-LEVEL GUIDE):
	 *   What is this file?
	 *     In SvelteKit's file-based routing system, `src/routes/story-cinema/+page.svelte`
	 *     renders the canonical `/story-cinema` destination across both the public web
	 *     application (`https://music.raggiesoft.com/story-cinema`) and the Windows 11
	 *     desktop app (`ListeningRoom.exe`), kept in 1:1:1 structural lockstep with
	 *     our native iOS, iPadOS, macOS, and tvOS SwiftUI app (`EngineRoomContentView.swift`).
	 *
	 *   Why is it organized as a 3-level `Artist -> Album -> Story Cinema` hierarchy?
	 *     Instead of dumping dozens of Story Cinema cards across every band and album
	 *     onto one overwhelming scrolling page, `/story-cinema` works just like the
	 *     familiar `Artists -> Album -> Tracklist` catalog browser—filtered strictly
	 *     to releases and songs that have **Story Cinema™** presentations:
	 *       1. **Level 1 — Story Cinema Artists**:
	 *          Shows a clean roster of only the Engine Room Records bands that have
	 *          Story Cinema™ releases, with each band's emblem, widescreen scene preview,
	 *          Story Cinema album & presentation counts, and instant text search.
	 *       2. **Level 2 — Selected Artist's Story Cinema Albums & Feature Shows**:
	 *          Clicking an artist opens that band's Story Cinema albums (grouped cleanly
	 *          into Studio Albums, Live Albums, and Compilations & Box Sets, respecting
	 *          Newest First vs. Narrative Order) plus any multi-chapter Feature Shows
	 *          by that band (such as *U.S.S. Ad Astra* or *Twin Moons Planetarium*).
	 *       3. **Level 3 — Selected Album's Story Cinema Songs**:
	 *          Clicking an album opens that album filtered strictly to its Story Cinema™
	 *          tracks in album sequence—complete with widescreen `16:9` scene thumbnails,
	 *          multi-edition switchers (`16:9 Cinema`, `1987 4:3 VHS`, `1990s 35mm Film`,
	 *          `Behind the Scenes`), Share & Embed tools, and a 1-click link to the full
	 *          audio album whenever additional non-cinema tracks exist on that release.
	 *
	 *   How URL History & Prerender Safety Work Together:
	 *     During static build-time prerendering (`vite build`), SvelteKit does not have
	 *     live browser query parameters, so reading `page.url.searchParams` synchronously
	 *     at the top level would throw a build error. Instead, we keep `selectedArtistSlug`
	 *     and `selectedAlbumSlug` in reactive `$state('')` variables synchronized with
	 *     `page.url.searchParams` inside a browser-only `$effect(...)`, and navigate via
	 *     SvelteKit's `goto(...)` so Browser Back/Forward buttons, bookmarks, mobile
	 *     `< Back` headers, and shared deep links all work natively!
	 * ============================================================================
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { player } from '#lib/player.svelte.js';
	import {
		albumTypeDefinitions,
		allAlbums,
		allArtists,
		buildMusicVideoQueueItem,
		cleanVideoEditionPillLabel,
		describeTrackVersion,
		fetchFreshCatalog,
		formatSingleTrackForPlayer,
		getAlbumFamilyKey,
		getMusicVideos,
		isExpandedEditionAlbum,
		parseDurationToSeconds
	} from '#lib/data/musicData.js';
	import { getAllCuratedPlaylists } from '#lib/playlists.svelte.js';
	import { shareManager } from '#lib/share.svelte.js';
	import BrowseSectionTabs from '#lib/components/BrowseSectionTabs.svelte';

	// Reactive catalog snapshot: starts with build-time `allAlbums` for instant static
	// HTML rendering and refreshes live from `catalog.json` on browser mount.
	let currentCatalog = $state(allAlbums);

	// 3-level drill-down state synced bidirectionally with `?artist=<slug>&album=<slug>`:
	//   • `selectedArtistSlug === ''`                       -> Level 1 (Story Cinema Artists)
	//   • `selectedArtistSlug !== '' && !selectedAlbumSlug` -> Level 2 (Artist's Story Cinema Albums)
	//   • `selectedArtistSlug !== '' && selectedAlbumSlug`  -> Level 3 (Album's Story Cinema Songs)
	let selectedArtistSlug = $state('');
	let selectedAlbumSlug = $state('');

	// User-configurable album release ordering (`'newest'` default vs. `'narrative'` story order),
	// persisted in `localStorage['er_album_sort_order']` in lockstep with Artist & Discography pages.
	let albumSortOrder = $state(/** @type {'newest' | 'narrative'} */ ('newest'));

	// Optional instant search input on Level 1 to jump directly to any Story Cinema artist, album, or song
	let searchQuery = $state('');

	// Per-card active edition lookup (`cardKey` -> `edition.id`) for multi-edition Story Cinema tracks
	let selectedEditionByKey = $state(/** @type {Record<string, string>} */ ({}));

	// Collapsible Format & Terminology glossary toggle (`#terminology`)
	let showTerminologyGuide = $state(false);

	// Synchronize `selectedArtistSlug` & `selectedAlbumSlug` whenever the browser URL changes
	// (including Back/Forward hardware buttons, mobile header `< Back`, or incoming links!).
	$effect(() => {
		if (typeof window === 'undefined' || !page.url) return;
		const aParam = (page.url.searchParams.get('artist') || '').trim().toLowerCase();
		const bParam = (page.url.searchParams.get('album') || '').trim().toLowerCase();
		selectedArtistSlug = aParam === 'all' ? '' : aParam;
		selectedAlbumSlug = selectedArtistSlug ? bParam : '';
	});

	/**
	 * Navigates within `/story-cinema` using SvelteKit client-side history (`goto`)
	 * so Browser Back/Forward and shareable URLs stay 100% synchronized.
	 *
	 * @param {string} [artistSlug='']
	 * @param {string} [albumSlug='']
	 */
	function navigateStoryCinema(artistSlug = '', albumSlug = '') {
		const cleanArtist = artistSlug.trim().toLowerCase();
		const cleanAlbum = cleanArtist ? albumSlug.trim().toLowerCase() : '';
		selectedArtistSlug = cleanArtist;
		selectedAlbumSlug = cleanAlbum;

		const base = resolve('/story-cinema');
		let targetUrl = base;
		if (cleanArtist && cleanAlbum) {
			targetUrl = `${base}?artist=${encodeURIComponent(cleanArtist)}&album=${encodeURIComponent(cleanAlbum)}`;
		} else if (cleanArtist) {
			targetUrl = `${base}?artist=${encodeURIComponent(cleanArtist)}`;
		}
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(targetUrl);
	}

	/**
	 * Updates and persists the listener's preferred album sort order (`Newest First` vs `Narrative Order`).
	 * @param {'newest' | 'narrative'} nextOrder
	 */
	function setAlbumSortOrder(nextOrder) {
		albumSortOrder = nextOrder;
		if (typeof window !== 'undefined') {
			try {
				window.localStorage.setItem('er_album_sort_order', nextOrder);
			} catch {
				// Ignore private-browsing storage restrictions
			}
		}
	}

	/**
	 * Picks a representative 16:9 scene frame (`ogHero: true` first, skipping studio intro cards
	 * when scene 2 exists) for any Story Cinema `media` array.
	 *
	 * @param {Array<any>} media
	 * @param {any} track
	 * @param {any} album
	 * @returns {string}
	 */
	function pickSceneThumbnail(media, track, album) {
		const normalize = (/** @type {string | undefined | null} */ raw) => {
			const s = String(raw || '').trim();
			if (!s) return '';
			if (s.startsWith('/raggiesoft-books/') || s.startsWith('/engine-room-records/')) {
				return `https://assets.raggiesoft.com${s}`;
			}
			return s;
		};
		if (Array.isArray(media) && media.length > 0) {
			const hero = media.find((m) => m && m.ogHero && (m.poster || m.src));
			if (hero) return normalize(hero.poster || hero.src);
			if (
				media.length > 1 &&
				String(media[0]?.src || '').includes('studio-intro') &&
				(media[1]?.poster || media[1]?.src)
			) {
				return normalize(media[1].poster || media[1].src);
			}
			const first = media[0];
			if (first && (first.poster || first.src)) return normalize(first.poster || first.src);
		}
		return normalize(track?.socialPreview || album?.socialPreview || album?.artwork || '');
	}

	/**
	 * Builds a structured Story Cinema track presentation item for a specific `(track, album)` pair
	 * without collapsing album-specific track placements across different albums.
	 *
	 * @param {any} track
	 * @param {any} album
	 */
	function buildAlbumCinemaTrackItem(track, album) {
		const songPath = `/${album.artistSlug}/${album.slug}/${track.slug}`;
		const rawVersion = describeTrackVersion(track, album);
		const genericLabels = new Set([
			'Studio Recording',
			'Live Concert Recording',
			'Box Set Collection',
			'Anthology / Compilation',
			'Soundtrack Recording'
		]);
		const versionLabel =
			track.version || (!genericLabels.has(rawVersion) ? rawVersion : '');
		const isBehindTheScenes = Boolean(track.storyCinemaFormat === 'behind-the-scenes');

		const editions =
			Array.isArray(track.stageShows) && track.stageShows.length > 1
				? track.stageShows.map((/** @type {any} */ show) => ({
						id: show.id,
						label: show.label || show.shortLabel || 'Story Cinema',
						shortLabel: show.shortLabel || show.label || 'Story Cinema',
						pillLabel: cleanVideoEditionPillLabel(show.shortLabel || show.label),
						description: show.description || '',
						aspect: String(show.aspect || track.stageAspect || '16:9').trim(),
						sceneCount: Array.isArray(show.media) ? show.media.length : 0,
						thumbnailUrl: show.socialPreview || pickSceneThumbnail(show.media, track, album),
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
							sceneCount: Array.isArray(track.stageMedia) ? track.stageMedia.length : 0,
							thumbnailUrl:
								track.socialPreview || pickSceneThumbnail(track.stageMedia, track, album),
							stagePath: `${songPath}?stage=1`,
							media: track.stageMedia || []
						}
					];

		return {
			key: `${album.artistSlug}/${album.slug}/${track.id || track.fileName}`,
			track,
			album,
			artist: album.artist,
			artistSlug: album.artistSlug,
			artistLogo: album.artistLogo || null,
			title: track.title,
			discNumber: Number(track.disc || 1),
			trackNumber: Number(track.track || 1),
			versionLabel,
			year: String(album.temporalCoverage || album.year || '').slice(0, 4) || album.year || '',
			duration: track.duration || '0:00',
			durationSeconds: parseDurationToSeconds(track.duration),
			hasSyncedLyrics: Boolean(track.vttUrl),
			isBehindTheScenes,
			isWorkInProgress: Boolean(track.storyCinemaWip),
			storyCinemaSubtitle: track.storyCinemaSubtitle || '',
			storyCinemaDescription: track.storyCinemaDescription || '',
			songPath,
			editions,
			playerTrack: formatSingleTrackForPlayer(track, album)
		};
	}

	// Deduplicated global Story Cinema list (used for ISRC-deduplicated artist marathons & JSON-LD)
	let allStoryCinema = $derived(getMusicVideos(currentCatalog));

	// Multi-chapter continuous Story Cinema™ Feature Movies (e.g., U.S.S. Ad Astra, Planetarium Shows 1 & 2, Live in Chicago)
	let featureStoryCinemaMovies = $derived(
		getAllCuratedPlaylists(currentCatalog).filter(
			(pl) => pl.isStoryCinemaMovie && pl.tracks.length > 0
		)
	);

	/**
	 * All albums in `currentCatalog` that contain at least 1 playable Story Cinema™ song
	 * (excluding single-disc concert sub-breakouts like `Disc 1`–`Disc 6` of `Live at the Crucible`,
	 * whose Story Cinema tracks already appear inside the unified parent concert album).
	 */
	let allCinemaAlbumRecords = $derived.by(() => {
		/**
		 * @type {Array<{
		 *   album: any,
		 *   artistSlug: string,
		 *   artistName: string,
		 *   cinemaItems: Array<ReturnType<typeof buildAlbumCinemaTrackItem>>,
		 *   playableTrackCount: number,
		 *   totalScenes: number,
		 *   heroBannerUrl: string,
		 *   familyKey: string,
		 *   isExpanded: boolean
		 * }>}
		 */
		const records = [];

		for (const alb of currentCatalog) {
			if (!alb || alb.status === 'coming-soon') continue;
			// Skip single-disc concert breakouts (`Live at the Crucible: Operation Anvil`, etc.)
			if (alb.albumFamilyId && /^disc\s/i.test(String(alb.editionLabel || '').trim())) {
				continue;
			}
			const playableTracks = (alb.tracks || []).filter((t) => Boolean(t && t.isPlayable && t.audioUrl));
			const cinemaTracks = playableTracks.filter(
				(t) => Array.isArray(t.stageMedia) && t.stageMedia.length > 0
			);
			if (cinemaTracks.length === 0) continue;

			const cinemaItems = cinemaTracks.map((t) => buildAlbumCinemaTrackItem(t, alb));
			const totalScenes = cinemaItems.reduce(
				(sum, item) => sum + (item.editions[0]?.sceneCount || 0),
				0
			);
			const heroBannerUrl =
				cinemaItems[0]?.editions[0]?.thumbnailUrl || alb.socialPreview || alb.artwork || '';

			records.push({
				album: alb,
				artistSlug: alb.artistSlug,
				artistName: alb.artist,
				cinemaItems,
				playableTrackCount: playableTracks.length,
				totalScenes,
				heroBannerUrl,
				familyKey: getAlbumFamilyKey(alb),
				isExpanded: isExpandedEditionAlbum(alb)
			});
		}
		return records;
	});

	/**
	 * Primary Story Cinema albums (hiding secondary Deluxe/Expanded reissues from the main grid
	 * whenever their canonical original release also has Story Cinema—while still exposing
	 * alternate Deluxe Story Cinema cuts like `Electric Color (Deluxe Edition)` via a 1-click
	 * Edition Switcher on the Album Story Cinema screen!).
	 */
	let primaryCinemaAlbumRecords = $derived.by(() => {
		return allCinemaAlbumRecords.filter((rec) => {
			if (!rec.isExpanded || !rec.familyKey) return true;
			const hasNonExpandedSibling = allCinemaAlbumRecords.some(
				(other) =>
					other.album.slug !== rec.album.slug &&
					other.artistSlug === rec.artistSlug &&
					!other.isExpanded &&
					other.familyKey === rec.familyKey
			);
			return !hasNonExpandedSibling;
		});
	});

	/**
	 * Sorts Story Cinema album records in either `Newest First` or `Narrative Order`
	 * (keeping Twin Moons Moon 1 `sanctuary-zero-g` before Moon 2 `mile-marker-98`).
	 *
	 * @param {typeof allCinemaAlbumRecords} list
	 * @param {'newest' | 'narrative'} order
	 */
	function sortCinemaAlbumRecords(list, order) {
		return [...list].sort((a, b) => {
			const dateA = a.album.temporalCoverage || a.album.year || '';
			const dateB = b.album.temporalCoverage || b.album.year || '';
			if (dateA !== dateB) {
				return order === 'newest' ? dateB.localeCompare(dateA) : dateA.localeCompare(dateB);
			}
			const aMoon1 = a.album.slug.includes('sanctuary-zero-g');
			const bMoon1 = b.album.slug.includes('sanctuary-zero-g');
			if (aMoon1 !== bMoon1) {
				return order === 'newest' ? (aMoon1 ? 1 : -1) : aMoon1 ? -1 : 1;
			}
			return order === 'newest'
				? b.album.slug.localeCompare(a.album.slug)
				: a.album.slug.localeCompare(b.album.slug);
		});
	}

	/**
	 * Level 1 Roster: Artists who have at least 1 Story Cinema™ album or Feature Show.
	 */
	let cinemaArtists = $derived.by(() => {
		/** @type {Map<string, { slug: string, name: string, logo: string | null, description: string, yearsActive: string, bannerUrl: string, primaryAlbums: typeof allCinemaAlbumRecords, allAlbums: typeof allCinemaAlbumRecords, videos: typeof allStoryCinema, featureMovies: typeof featureStoryCinemaMovies }>} */
		const map = new Map();

		for (const rec of allCinemaAlbumRecords) {
			let entry = map.get(rec.artistSlug);
			if (!entry) {
				const rosterMeta = allArtists.find((a) => a.slug === rec.artistSlug);
				entry = {
					slug: rec.artistSlug,
					name: rosterMeta?.name || rec.artistName,
					logo: rosterMeta?.logo || rec.album.artistLogo || null,
					description: rosterMeta?.description || '',
					yearsActive: rosterMeta?.yearsActive || '',
					bannerUrl: rec.heroBannerUrl || rosterMeta?.socialPreview || rec.album.artwork || '',
					primaryAlbums: [],
					allAlbums: [],
					videos: [],
					featureMovies: []
				};
				map.set(rec.artistSlug, entry);
			}
			entry.allAlbums.push(rec);
		}

		for (const rec of primaryCinemaAlbumRecords) {
			const entry = map.get(rec.artistSlug);
			if (entry) entry.primaryAlbums.push(rec);
		}

		for (const vid of allStoryCinema) {
			const entry = map.get(vid.artistSlug);
			if (entry) {
				entry.videos.push(vid);
				if (!entry.bannerUrl && vid.editions[0]?.thumbnailUrl) {
					entry.bannerUrl = vid.editions[0].thumbnailUrl;
				}
			}
		}

		for (const mv of featureStoryCinemaMovies) {
			const entry = map.get(mv.artistSlug);
			if (entry) entry.featureMovies.push(mv);
		}

		return Array.from(map.values()).sort((a, b) => {
			if (b.primaryAlbums.length !== a.primaryAlbums.length) {
				return b.primaryAlbums.length - a.primaryAlbums.length;
			}
			if (b.videos.length !== a.videos.length) {
				return b.videos.length - a.videos.length;
			}
			return a.name.localeCompare(b.name);
		});
	});

	// Resolved Level 2 Artist (`null` when at Level 1 root)
	let activeArtistGroup = $derived(
		selectedArtistSlug
			? cinemaArtists.find((a) => a.slug.toLowerCase() === selectedArtistSlug) || null
			: null
	);

	// Sorted & categorized Level 2 Story Cinema albums for `activeArtistGroup`
	let sortedActiveArtistAlbums = $derived(
		activeArtistGroup
			? sortCinemaAlbumRecords(activeArtistGroup.primaryAlbums, albumSortOrder)
			: []
	);

	let categorizedActiveArtistAlbums = $derived.by(() => {
		if (!activeArtistGroup) return [];
		return albumTypeDefinitions
			.map((def) => ({
				...def,
				records: sortedActiveArtistAlbums.filter((r) => (r.album.albumType || 'studio') === def.id)
			}))
			.filter((sec) => sec.records.length > 0);
	});

	// Resolved Level 3 Album (`null` when at Level 1 or Level 2)
	let activeAlbumRecord = $derived(
		activeArtistGroup && selectedAlbumSlug
			? activeArtistGroup.allAlbums.find(
					(r) => r.album.slug.toLowerCase() === selectedAlbumSlug
				) || null
			: null
	);

	// Sibling Story Cinema Album Editions for Level 3 (e.g., `Electric Color` <-> `Electric Color (Deluxe Edition)`)
	let siblingCinemaAlbumEditions = $derived.by(() => {
		if (!activeArtistGroup || !activeAlbumRecord || !activeAlbumRecord.familyKey) return [];
		const siblings = activeArtistGroup.allAlbums.filter(
			(r) => r.familyKey === activeAlbumRecord.familyKey
		);
		return siblings.length > 1 ? siblings : [];
	});

	// Instant search results when typing in the Level 1 search box
	let searchResults = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return null;
		const matchingArtists = cinemaArtists.filter(
			(a) =>
				a.name.toLowerCase().includes(q) ||
				a.description.toLowerCase().includes(q) ||
				a.yearsActive.toLowerCase().includes(q)
		);
		const matchingAlbums = primaryCinemaAlbumRecords.filter(
			(r) =>
				r.album.title.toLowerCase().includes(q) ||
				r.artistName.toLowerCase().includes(q) ||
				String(r.album.year || '').includes(q)
		);
		const matchingSongs = allStoryCinema.filter((item) => {
			const hay = [
				item.title,
				item.versionLabel,
				item.artist,
				item.album.title,
				item.year,
				...item.editions.map((e) => `${e.label} ${e.description}`)
			]
				.join(' ')
				.toLowerCase();
			return hay.includes(q);
		});
		return { matchingArtists, matchingAlbums, matchingSongs };
	});

	/**
	 * Resolves which edition is currently selected on a multi-edition Story Cinema track card.
	 * @param {{ key: string, editions: Array<any> }} item
	 */
	function getActiveEdition(item) {
		const explicitId = selectedEditionByKey[item.key];
		if (explicitId) {
			const matched = item.editions.find((e) => e.id === explicitId);
			if (matched) return matched;
		}
		return item.editions[0];
	}

	/**
	 * Switches the active edition pill on a multi-edition Story Cinema card.
	 * @param {string} itemKey
	 * @param {string} editionId
	 */
	function selectCinemaEdition(itemKey, editionId) {
		selectedEditionByKey = {
			...selectedEditionByKey,
			[itemKey]: editionId
		};
	}

	/**
	 * Hydrates a single Story Cinema card item (`buildAlbumCinemaTrackItem` or `MusicVideoEntry`)
	 * into a player queue object pinned to its currently selected `stageShows` edition.
	 * @param {any} entry
	 */
	function hydrateCinemaQueueTrack(entry) {
		const ed = getActiveEdition(entry);
		return buildMusicVideoQueueItem(entry, ed?.id || '');
	}

	/**
	 * Launches Story Cinema starting at `targetItem` inside `contextList`.
	 * @param {any} targetItem
	 * @param {Array<any>} [contextList]
	 */
	function watchCinemaItem(targetItem, contextList = []) {
		const list = Array.isArray(contextList) && contextList.length > 0 ? contextList : [targetItem];
		const queue = list.map((entry) => hydrateCinemaQueueTrack(entry));
		const startIdx = Math.max(
			0,
			list.findIndex((entry) => entry.key === targetItem.key)
		);
		player.launchStoryCinemaQueue(queue, startIdx, 0, true);
	}

	/**
	 * Plays an entire list of Story Cinema entries sequentially from Track 1 in full-screen Stage View.
	 * @param {Array<any>} list
	 */
	function watchCinemaList(list) {
		if (!Array.isArray(list) || list.length === 0) return;
		watchCinemaItem(list[0], list);
	}

	/**
	 * Launches a multi-chapter Story Cinema™ Feature Show from `chapterIdx` (default Chapter 1).
	 * @param {any} moviePlaylist
	 * @param {number} [chapterIdx=0]
	 */
	function watchFeatureMovie(moviePlaylist, chapterIdx = 0) {
		if (!moviePlaylist?.tracks?.length) return;
		player.launchStoryCinemaQueue(moviePlaylist.tracks, chapterIdx, 0, true);
	}

	// Format total runtime across all deduplicated Story Cinema presentations
	let totalCatalogCinemaRuntime = $derived.by(() => {
		const totalSec = allStoryCinema.reduce(
			(sum, item) => sum + (item.durationSeconds || parseDurationToSeconds(item.duration)),
			0
		);
		const hrs = Math.floor(totalSec / 3600);
		const mins = Math.floor((totalSec % 3600) / 60);
		return hrs > 0 ? `${hrs} hr ${mins} min` : `${mins} min`;
	});

	// Schema.org `CollectionPage` + `ItemList` + `BreadcrumbList` JSON-LD (`@graph`)
	let jsonLdScript = $derived.by(() => {
		const payload = {
			'@context': 'https://schema.org',
			'@graph': [
				{
					'@type': 'CollectionPage',
					'@id': 'https://music.raggiesoft.com/story-cinema#collection',
					name: 'Story Cinema — RaggieSoft Engine Room',
					url: 'https://music.raggiesoft.com/story-cinema',
					description:
						'Browse Story Cinema by artist and album across Engine Room Records, featuring multi-chapter feature shows, widescreen and 4:3 VHS editions, and synced sing-along lyrics.',
					mainEntity: {
						'@type': 'ItemList',
						numberOfItems: cinemaArtists.length,
						itemListElement: cinemaArtists.map((band, idx) => ({
							'@type': 'ListItem',
							position: idx + 1,
							url: `https://music.raggiesoft.com/story-cinema?artist=${encodeURIComponent(band.slug)}`,
							name: `${band.name} — Story Cinema (${band.primaryAlbums.length} ${band.primaryAlbums.length === 1 ? 'Album' : 'Albums'})`
						}))
					}
				},
				{
					'@type': 'BreadcrumbList',
					'@id': 'https://music.raggiesoft.com/story-cinema#breadcrumb',
					itemListElement: [
						{
							'@type': 'ListItem',
							position: 1,
							name: 'Home',
							item: 'https://music.raggiesoft.com/'
						},
						{
							'@type': 'ListItem',
							position: 2,
							name: 'Story Cinema',
							item: 'https://music.raggiesoft.com/story-cinema'
						}
					]
				}
			]
		};
		const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
		return `<script type="application/ld+json">${safeJson}</` + `script>`;
	});

	onMount(() => {
		if (typeof window !== 'undefined') {
			if (window.location.hash === '#terminology') {
				showTerminologyGuide = true;
			}
			try {
				const savedSort = window.localStorage.getItem('er_album_sort_order');
				if (savedSort === 'newest' || savedSort === 'narrative') {
					albumSortOrder = savedSort;
				}
			} catch {
				// Ignore storage restrictions
			}
			const params = new URLSearchParams(window.location.search);
			const aParam = (params.get('artist') || '').trim().toLowerCase();
			const bParam = (params.get('album') || '').trim().toLowerCase();
			if (aParam && aParam !== 'all') {
				selectedArtistSlug = aParam;
				if (bParam) selectedAlbumSlug = bParam;
			}
		}

		// Background-fetch live `catalog.json` so newly added Story Cinema scenes appear immediately
		fetchFreshCatalog().then((remoteData) => {
			if (remoteData) {
				currentCatalog = remoteData;
			}
		});
	});
</script>

<!--
	Route SEO, Canonical URL, OpenGraph (`<= 60` char `og:title`, `<= 155` char `og:description`),
	Twitter Card, and Schema.org JSON-LD structured data.
-->
<svelte:head>
	<title>Story Cinema | RaggieSoft Engine Room — Engine Room Records</title>
	<meta
		name="description"
		content="Browse Story Cinema by artist and album across Engine Room Records, with multi-chapter features, 1980s VHS &amp; 35mm editions, and sing-along lyrics."
	/>
	<link rel="canonical" href="https://music.raggiesoft.com/story-cinema" />

	<!-- Open Graph / Facebook -->
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="RaggieSoft Engine Room — Engine Room Records" />
	<meta property="og:url" content="https://music.raggiesoft.com/story-cinema" />
	<meta property="og:title" content="Story Cinema — RaggieSoft Engine Room" />
	<meta
		property="og:description"
		content="Browse Story Cinema by artist and album across Engine Room Records, with multi-chapter features, 1980s VHS &amp; 35mm editions, and sing-along lyrics."
	/>
	<meta
		property="og:image"
		content="https://assets.raggiesoft.com/engine-room-records/images/og/story-cinema-og.jpg?v=72faf983"
	/>
	<meta
		property="og:image:secure_url"
		content="https://assets.raggiesoft.com/engine-room-records/images/og/story-cinema-og.jpg?v=72faf983"
	/>
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta
		property="og:image:alt"
		content="Story Cinema™ on RaggieSoft Engine Room — Engine Room Records"
	/>

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:site" content="@RaggieSoft" />
	<meta name="twitter:title" content="Story Cinema™ — RaggieSoft Engine Room" />
	<meta
		name="twitter:description"
		content="Browse Story Cinema by artist and album across Engine Room Records, with multi-chapter features, 1980s VHS &amp; 35mm editions, and sing-along lyrics."
	/>
	<meta
		name="twitter:image"
		content="https://assets.raggiesoft.com/engine-room-records/images/og/story-cinema-og.jpg?v=72faf983"
	/>
	<meta
		name="twitter:image:alt"
		content="Story Cinema on RaggieSoft Engine Room — Engine Room Records"
	/>

	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html jsonLdScript}
</svelte:head>

<div class="space-y-8">
	<BrowseSectionTabs active="story-cinema" />

	<!-- =================================================================== -->
	<!-- CONTEXTUAL BREADCRUMB (`Home / Story Cinema / [Artist] / [Album]`)  -->
	<!-- =================================================================== -->
	<nav
		class="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400 sm:text-sm"
		aria-label="Breadcrumb"
	>
		<a
			href={resolve('/')}
			class="transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
		>
			Home
		</a>
		<span class="text-slate-600">/</span>
		{#if activeArtistGroup}
			<button
				type="button"
				onclick={() => navigateStoryCinema('', '')}
				class="transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
			>
				Story Cinema
			</button>
			<span class="text-slate-600">/</span>
			{#if activeAlbumRecord}
				<button
					type="button"
					onclick={() => navigateStoryCinema(activeArtistGroup.slug, '')}
					class="transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
				>
					{activeArtistGroup.name}
				</button>
				<span class="text-slate-600">/</span>
				<span class="font-semibold text-slate-200">{activeAlbumRecord.album.title}</span>
			{:else}
				<span class="font-semibold text-slate-200">{activeArtistGroup.name}</span>
			{/if}
		{:else}
			<span class="font-semibold text-slate-200">Story Cinema</span>
		{/if}
	</nav>

	<!-- =================================================================== -->
	<!-- LEVEL 3: SELECTED ALBUM'S FILTERED STORY CINEMA TRACKLIST           -->
	<!-- =================================================================== -->
	{#if activeArtistGroup && activeAlbumRecord}
		{@const alb = activeAlbumRecord.album}
		{@const items = activeAlbumRecord.cinemaItems}
		{@const isCompleteCinemaAlbum = items.length >= activeAlbumRecord.playableTrackCount}
		<div class="space-y-8">
			<!-- Back to Artist's Story Cinema Albums Button -->
			<div>
				<button
					type="button"
					onclick={() => navigateStoryCinema(activeArtistGroup.slug, '')}
					class="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-700/90 bg-slate-900/85 px-4 py-2 text-xs font-bold text-slate-200 transition-colors hover:border-rose-400/70 hover:bg-slate-800 hover:text-white sm:text-sm"
				>
					<span>&larr; {activeArtistGroup.name} Story Cinema Albums</span>
				</button>
			</div>

			<!-- Album Story Cinema Hero Card -->
			<section
				aria-labelledby="story-cinema-album-heading"
				class="overflow-hidden rounded-3xl border border-rose-500/35 bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-rose-950/35 p-6 shadow-2xl sm:p-8"
			>
				<div class="flex flex-col gap-6 md:flex-row md:items-center">
					<img
						src={alb.artwork}
						alt="{alb.title} album cover"
						width="220"
						height="220"
						loading="eager"
						decoding="async"
						class="h-40 w-40 shrink-0 rounded-2xl border border-slate-700/80 bg-slate-950 object-cover shadow-2xl sm:h-48 sm:w-48"
					/>

					<div class="min-w-0 flex-1 space-y-3">
						<div class="flex flex-wrap items-center gap-2">
							<span
								class="rounded-full border border-rose-500/45 bg-rose-950/80 px-3 py-1 text-[11px] font-extrabold tracking-wider text-rose-200 uppercase"
							>
								Story Cinema™ Album
							</span>
							<span
								class="rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1 text-xs font-semibold text-slate-300"
							>
								{isCompleteCinemaAlbum
									? `All ${items.length} Songs in Story Cinema™`
									: `${items.length} of ${activeAlbumRecord.playableTrackCount} Songs in Story Cinema™`}
								&bull; {activeAlbumRecord.totalScenes} Scenes
							</span>
						</div>

						<div>
							<h1
								id="story-cinema-album-heading"
								class="text-2xl font-black tracking-tight text-white sm:text-4xl"
							>
								{alb.title}
							</h1>
							<p class="mt-1 text-sm font-semibold text-slate-300 sm:text-base">
								<button
									type="button"
									onclick={() => navigateStoryCinema(activeArtistGroup.slug, '')}
									class="font-bold text-rose-300 hover:underline"
								>
									{activeArtistGroup.name}
								</button>
								<span>&bull; {alb.year}</span>
							</p>
						</div>

						{#if alb.description}
							<p class="line-clamp-2 max-w-3xl text-xs leading-relaxed text-slate-300 sm:text-sm">
								{alb.description}
							</p>
						{/if}

						<!-- Sibling Album Edition Switcher (e.g., Electric Color <-> Electric Color Deluxe Edition) -->
						{#if siblingCinemaAlbumEditions.length > 1}
							<div class="flex flex-wrap items-center gap-2 pt-1">
								<span class="text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
									Album Edition:
								</span>
								{#each siblingCinemaAlbumEditions as edRec (edRec.album.slug)}
									{@const isCurEd = edRec.album.slug === alb.slug}
									<button
										type="button"
										aria-pressed={isCurEd}
										onclick={() => navigateStoryCinema(activeArtistGroup.slug, edRec.album.slug)}
										class="rounded-full border px-3 py-1 text-xs font-bold transition-colors {isCurEd
											? 'border-rose-400 bg-rose-600 text-white'
											: 'border-slate-700 bg-slate-950/80 text-slate-300 hover:border-rose-400/60 hover:text-white'}"
									>
										{edRec.album.title} ({edRec.cinemaItems.length})
									</button>
								{/each}
							</div>
						{/if}

						<div class="flex flex-wrap items-center gap-2.5 pt-1">
							<button
								type="button"
								onclick={() => watchCinemaList(items)}
								class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-rose-600/30 transition-all hover:bg-rose-500 sm:text-sm"
							>
								<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
									<path d="M8 5v14l11-7z" />
								</svg>
								<span>
									Watch {items.length === 1
										? 'Story Cinema Presentation'
										: `All ${items.length} Story Cinema Songs`}
								</span>
							</button>

							<a
								href={resolve('/[artist]/[album]', {
									artist: activeArtistGroup.slug,
									album: alb.slug
								})}
								class="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:border-blue-400 hover:text-white sm:text-sm"
							>
								<span>Open Full Audio Album ({activeAlbumRecord.playableTrackCount} Songs) &rarr;</span>
							</a>
						</div>
					</div>
				</div>
			</section>

			<!-- Filtered Story Cinema Songs on This Album (In Exact Disc & Track Order) -->
			<section aria-label="Story Cinema presentations on {alb.title}" class="space-y-4">
				<div>
					<h2 class="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
						Story Cinema™ Presentations ({items.length})
					</h2>
					<p class="text-xs text-slate-400 sm:text-sm">
						{#if isCompleteCinemaAlbum}
							Every track on {alb.title} includes a synchronized Story Cinema™ presentation.
						{:else}
							Showing the {items.length}
							{items.length === 1 ? 'song' : 'songs'} on {alb.title} with Story Cinema™ scenes.
						{/if}
					</p>
				</div>

				<div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
					{#each items as video (video.key)}
						{@const activeEdition = getActiveEdition(video)}
						{@const copyKey = `cinema-alb:${video.key}:${activeEdition.id || 'default'}`}
						<article
							class="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 shadow-xl transition-all hover:border-rose-500/45 hover:bg-slate-900"
						>
							<div>
								<div class="relative aspect-video w-full overflow-hidden bg-slate-950">
									<img
										src={activeEdition.thumbnailUrl}
										alt="Story Cinema™ scene for {video.title} by {video.artist}"
										width="1280"
										height="720"
										loading="lazy"
										decoding="async"
										class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
									/>
									<span
										class="pointer-events-none absolute top-2.5 left-2.5 rounded-full bg-slate-950/85 px-2.5 py-1 text-[11px] font-extrabold text-white"
									>
										{video.discNumber > 1
											? `Disc ${video.discNumber} • Track ${video.trackNumber}`
											: `Track ${video.trackNumber}`}
									</span>
									<span
										class="pointer-events-none absolute right-2.5 bottom-2.5 rounded-full bg-slate-950/85 px-2.5 py-1 text-[11px] font-bold text-rose-200"
									>
										{activeEdition.sceneCount}
										{activeEdition.sceneCount === 1 ? 'Scene' : 'Scenes'} &bull; {video.duration}
									</span>
									<button
										type="button"
										onclick={() => watchCinemaItem(video, items)}
										class="absolute inset-0 flex items-center justify-center bg-slate-950/0 transition-colors group-hover:bg-slate-950/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-inset"
										aria-label="Watch {video.title} Story Cinema"
									>
										<span
											class="flex h-12 w-12 items-center justify-center rounded-full bg-rose-600/95 text-white shadow-xl shadow-rose-600/40 transition-transform group-hover:scale-110"
										>
											<svg
												class="h-6 w-6 translate-x-0.5 fill-current"
												viewBox="0 0 24 24"
												aria-hidden="true"
											>
												<path d="M8 5v14l11-7z" />
											</svg>
										</span>
									</button>
								</div>

								{#if video.editions.length > 1}
									<div
										class="flex flex-wrap items-center gap-1.5 border-b border-slate-800/80 bg-slate-950/75 px-3.5 py-2.5"
										role="group"
										aria-label="Choose Story Cinema edition for {video.title}"
									>
										<span
											class="mr-0.5 text-[10px] font-extrabold tracking-wider text-indigo-300 uppercase"
										>
											Edition:
										</span>
										{#each video.editions as ed (ed.id)}
											{@const isSelected = activeEdition.id === ed.id}
											<button
												type="button"
												aria-pressed={isSelected}
												onclick={() => selectCinemaEdition(video.key, ed.id)}
												class="rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors {isSelected
													? 'border-indigo-400 bg-indigo-600 text-white'
													: 'border-slate-700/80 bg-slate-900 text-slate-300 hover:border-indigo-400/60 hover:text-white'}"
											>
												{ed.pillLabel}
											</button>
										{/each}
									</div>
								{/if}

								<div class="space-y-1.5 p-4">
									<h3 class="text-base leading-snug font-extrabold text-white">
										<a
											href={resolve('/[artist]/[album]/[track]', {
												artist: video.artistSlug,
												album: alb.slug,
												track: video.track.slug
											})}
											class="transition-colors hover:text-rose-300"
										>
											{video.title}
										</a>
										{#if video.versionLabel && !video.title
												.toLowerCase()
												.includes(video.versionLabel.toLowerCase())}
											<span class="ml-1 text-xs font-semibold text-rose-300">
												({video.versionLabel})
											</span>
										{/if}
									</h3>

									<div class="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
										{#if video.hasSyncedLyrics}
											<span
												class="rounded bg-emerald-950/85 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300"
											>
												Synced Lyrics
											</span>
										{/if}
										{#if video.isBehindTheScenes}
											<span
												class="rounded border border-teal-400/50 bg-teal-950/85 px-1.5 py-0.5 text-[10px] font-bold text-teal-200"
											>
												Behind the Scenes
											</span>
										{/if}
										{#if video.isWorkInProgress}
											<span
												class="rounded border border-dashed border-amber-400/70 bg-amber-950/85 px-1.5 py-0.5 text-[10px] font-bold text-amber-200"
											>
												Work in Progress
											</span>
										{/if}
									</div>

									{#if activeEdition.description}
										<p class="line-clamp-2 pt-0.5 text-xs leading-relaxed text-slate-400">
											{activeEdition.description}
										</p>
									{/if}
								</div>
							</div>

							<div
								class="flex flex-wrap items-center gap-2 border-t border-slate-800/80 px-4 py-3"
							>
								<button
									type="button"
									onclick={() => watchCinemaItem(video, items)}
									class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-rose-500"
								>
									<svg class="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
										<path d="M8 5v14l11-7z" />
									</svg>
									<span>
										{video.editions.length > 1
											? `Watch (${activeEdition.pillLabel})`
											: 'Watch Story Cinema'}
									</span>
								</button>

								<button
									type="button"
									onclick={() =>
										shareManager.copyTrackStageUrl(video.track, alb, copyKey, {
											showId: activeEdition.id || null
										})}
									class="rounded-xl border px-3 py-2 text-xs font-bold transition-colors {shareManager.quickCopiedKey ===
									copyKey
										? 'border-emerald-500 bg-emerald-600 text-white'
										: 'border-slate-700 bg-slate-800/90 text-slate-200 hover:border-rose-400/60 hover:text-white'}"
								>
									{shareManager.quickCopiedKey === copyKey ? '✓ Copied!' : 'Copy Link'}
								</button>

								<button
									type="button"
									onclick={() =>
										shareManager.openForTrack(video.track, alb, {
											preferStage: true,
											showId: activeEdition.id || null
										})}
									class="rounded-xl border border-slate-800 bg-slate-950/80 px-2.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-blue-400 hover:text-white"
								>
									Share &amp; Embed
								</button>
							</div>
						</article>
					{/each}
				</div>
			</section>
		</div>

	<!-- =================================================================== -->
	<!-- LEVEL 2: SELECTED ARTIST'S STORY CINEMA ALBUMS & FEATURE SHOWS      -->
	<!-- =================================================================== -->
	{:else if activeArtistGroup}
		<div class="space-y-8">
			<div>
				<button
					type="button"
					onclick={() => navigateStoryCinema('', '')}
					class="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-700/90 bg-slate-900/85 px-4 py-2 text-xs font-bold text-slate-200 transition-colors hover:border-rose-400/70 hover:bg-slate-800 hover:text-white sm:text-sm"
				>
					<span>&larr; All Story Cinema Artists</span>
				</button>
			</div>

			<!-- Artist Story Cinema Hero -->
			<section
				aria-labelledby="story-cinema-artist-heading"
				class="overflow-hidden rounded-3xl border border-rose-500/35 bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-rose-950/35 p-6 shadow-2xl sm:p-8"
			>
				<div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
					<div class="flex items-start gap-4 sm:items-center">
						{#if activeArtistGroup.logo}
							<div
								class="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 p-2 shadow-lg sm:h-20 sm:w-20"
							>
								<img
									src={activeArtistGroup.logo}
									alt="{activeArtistGroup.name} emblem"
									width="80"
									height="80"
									loading="eager"
									decoding="async"
									class="h-full w-full object-contain"
								/>
							</div>
						{/if}

						<div class="space-y-1.5">
							<div class="flex flex-wrap items-center gap-2">
								<span
									class="rounded-full border border-rose-500/45 bg-rose-950/80 px-3 py-0.5 text-[11px] font-extrabold tracking-wider text-rose-200 uppercase"
								>
									Story Cinema™ Artist
								</span>
								<span class="text-xs font-semibold text-slate-300">
									{activeArtistGroup.primaryAlbums.length}
									{activeArtistGroup.primaryAlbums.length === 1
										? 'Story Cinema Album'
										: 'Story Cinema Albums'}
									&bull; {activeArtistGroup.videos.length}
									{activeArtistGroup.videos.length === 1 ? 'Presentation' : 'Presentations'}
								</span>
							</div>

							<h1
								id="story-cinema-artist-heading"
								class="text-3xl font-black tracking-tight text-white sm:text-4xl"
							>
								{activeArtistGroup.name}
							</h1>

							{#if activeArtistGroup.description}
								<p class="line-clamp-2 max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
									{activeArtistGroup.description}
								</p>
							{/if}
						</div>
					</div>

					<div class="flex flex-wrap items-center gap-2.5">
						{#if activeArtistGroup.videos.length > 0}
							<button
								type="button"
								onclick={() => watchCinemaList(activeArtistGroup.videos)}
								class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-rose-600/30 transition-all hover:bg-rose-500 sm:text-sm"
							>
								<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
									<path d="M8 5v14l11-7z" />
								</svg>
								<span>Watch All {activeArtistGroup.name} Story Cinema</span>
							</button>
						{/if}

						<a
							href={resolve('/[artist]', { artist: activeArtistGroup.slug })}
							class="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:border-blue-400 hover:text-white sm:text-sm"
						>
							<span>Full Audio Discography &rarr;</span>
						</a>
					</div>
				</div>
			</section>

			<!-- Sort Order Toggle (`Newest First` vs. `Narrative Order`) -->
			{#if activeArtistGroup.primaryAlbums.length > 1}
				<div class="flex flex-wrap items-center justify-between gap-3">
					<p class="text-xs text-slate-400 sm:text-sm">
						Select an album below to view its Story Cinema™ presentations.
					</p>
					<div
						class="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/85 p-1"
						role="group"
						aria-label="Album Release Order"
					>
						<button
							type="button"
							aria-pressed={albumSortOrder === 'newest'}
							onclick={() => setAlbumSortOrder('newest')}
							class="rounded-lg px-3 py-1.5 text-xs font-bold transition-colors {albumSortOrder ===
							'newest'
								? 'bg-rose-600 text-white'
								: 'text-slate-300 hover:text-white'}"
						>
							Newest First
						</button>
						<button
							type="button"
							aria-pressed={albumSortOrder === 'narrative'}
							onclick={() => setAlbumSortOrder('narrative')}
							class="rounded-lg px-3 py-1.5 text-xs font-bold transition-colors {albumSortOrder ===
							'narrative'
								? 'bg-rose-600 text-white'
								: 'text-slate-300 hover:text-white'}"
						>
							Narrative Order
						</button>
					</div>
				</div>
			{/if}

			<!-- Categorized Story Cinema Albums Grid (`Studio`, `Live`, `Compilations & Box Sets`) -->
			<div class="space-y-10">
				{#each categorizedActiveArtistAlbums as sec (sec.id)}
					<section aria-labelledby="cinema-cat-{sec.id}" class="space-y-4">
						<div>
							<h2
								id="cinema-cat-{sec.id}"
								class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
							>
								{sec.title} ({sec.records.length})
							</h2>
							<p class="text-xs text-slate-400">{sec.description}</p>
						</div>

						<div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
							{#each sec.records as rec (rec.album.slug)}
								{@const isFullAlbumCinema = rec.cinemaItems.length >= rec.playableTrackCount}
								<article
									class="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 p-3 shadow-lg transition-all hover:border-rose-500/50 hover:bg-slate-900"
								>
									<button
										type="button"
										onclick={() => navigateStoryCinema(activeArtistGroup.slug, rec.album.slug)}
										class="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
									>
										<div
											class="relative aspect-square w-full overflow-hidden rounded-xl bg-slate-950"
										>
											<img
												src={rec.album.artwork}
												alt="{rec.album.title} cover art"
												width="360"
												height="360"
												loading="lazy"
												decoding="async"
												class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
											/>
											<span
												class="absolute right-2 bottom-2 rounded-full border border-rose-400/50 bg-slate-950/90 px-2.5 py-1 text-[11px] font-extrabold text-rose-200 shadow-md"
											>
												{isFullAlbumCinema
													? `All ${rec.cinemaItems.length} in Cinema`
													: `${rec.cinemaItems.length} Story Cinema`}
											</span>
										</div>

										<div class="mt-3 space-y-1">
											<h3
												class="line-clamp-2 text-sm leading-snug font-extrabold text-white transition-colors group-hover:text-rose-300 sm:text-base"
											>
												{rec.album.title}
											</h3>
											<p class="text-xs text-slate-400">
												{rec.album.year} &bull; {rec.totalScenes}
												{rec.totalScenes === 1 ? 'Scene' : 'Scenes'}
											</p>
										</div>
									</button>

									<div class="mt-3 flex items-center gap-1.5 border-t border-slate-800/80 pt-2.5">
										<button
											type="button"
											onclick={() => navigateStoryCinema(activeArtistGroup.slug, rec.album.slug)}
											class="flex-1 rounded-lg bg-slate-800/90 px-2.5 py-1.5 text-center text-xs font-bold text-slate-200 transition-colors hover:bg-rose-600 hover:text-white"
										>
											Open Album
										</button>
										<button
											type="button"
											onclick={() => watchCinemaList(rec.cinemaItems)}
											aria-label="Watch Story Cinema on {rec.album.title}"
											title="Watch Story Cinema on {rec.album.title}"
											class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-600 text-white transition-colors hover:bg-rose-500"
										>
											<svg class="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
												<path d="M8 5v14l11-7z" />
											</svg>
										</button>
									</div>
								</article>
							{/each}
						</div>
					</section>
				{/each}
			</div>

			<!-- Multi-Chapter Feature Shows for This Artist (When Present) -->
			{#if activeArtistGroup.featureMovies.length > 0}
				<section aria-labelledby="artist-feature-movies-heading" class="space-y-4 pt-2">
					<div>
						<h2
							id="artist-feature-movies-heading"
							class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
						>
							Multi-Chapter Story Cinema™ Features ({activeArtistGroup.featureMovies.length})
						</h2>
						<p class="text-xs text-slate-400 sm:text-sm">
							Continuous multi-song Story Cinema™ features curated across {activeArtistGroup.name}’s
							catalog
						</p>
					</div>

					<div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
						{#each activeArtistGroup.featureMovies as movie (movie.slug)}
							<article
								class="flex flex-col justify-between overflow-hidden rounded-2xl border border-amber-500/35 bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-amber-950/25 p-5 shadow-xl"
							>
								<div class="space-y-3">
									<div
										class="group relative aspect-[1200/630] w-full overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950"
									>
										<img
											src={movie.socialPreview || movie.artwork}
											alt={movie.title}
											width="1200"
											height="630"
											loading="lazy"
											decoding="async"
											class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
										/>
										<button
											type="button"
											onclick={() => watchFeatureMovie(movie, 0)}
											class="absolute inset-0 flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-inset"
											aria-label="Watch {movie.title} from Chapter 1"
										>
											<span
												class="flex h-12 w-12 items-center justify-center rounded-full bg-rose-600/95 text-white shadow-xl transition-transform group-hover:scale-110"
											>
												<svg
													class="h-6 w-6 translate-x-0.5 fill-current"
													viewBox="0 0 24 24"
													aria-hidden="true"
												>
													<path d="M8 5v14l11-7z" />
												</svg>
											</span>
										</button>
									</div>

									<div class="space-y-1.5">
										<span
											class="inline-block rounded-full border border-amber-500/45 bg-amber-950/75 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-200 uppercase"
										>
											{movie.badge}
										</span>
										<h3 class="text-lg font-black text-white sm:text-xl">{movie.title}</h3>
										<p class="line-clamp-2 text-xs leading-relaxed text-slate-300">
											{movie.description}
										</p>
									</div>

									<div class="flex flex-wrap items-center gap-1.5">
										{#each movie.tracks as chTrack, cIdx (chTrack.id + '-' + cIdx)}
											<button
												type="button"
												onclick={() => watchFeatureMovie(movie, cIdx)}
												class="rounded-full border border-slate-700/80 bg-slate-950/80 px-2.5 py-1 text-[11px] font-bold text-slate-200 transition-colors hover:border-amber-400/70 hover:text-amber-100"
											>
												▶ Ch. {cIdx + 1}: {chTrack.chapterShortTitle || chTrack.title}
											</button>
										{/each}
									</div>
								</div>

								<div class="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3">
									<button
										type="button"
										onclick={() => watchFeatureMovie(movie, 0)}
										class="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-rose-500"
									>
										<span>Watch Full Feature</span>
									</button>
									<a
										href={resolve('/playlists/[slug]', { slug: movie.slug })}
										class="rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2 text-xs font-bold text-slate-200 transition-colors hover:border-amber-400/60 hover:text-white"
									>
										Chapter Guide &rarr;
									</a>
								</div>
							</article>
						{/each}
					</div>
				</section>
			{/if}
		</div>

	<!-- =================================================================== -->
	<!-- LEVEL 1: STORY CINEMA ARTISTS ROSTER (CLEAN DEFAULT LANDING VIEW)   -->
	<!-- =================================================================== -->
	{:else}
		<section
			class="relative overflow-hidden rounded-3xl border border-rose-500/35 bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-rose-950/35 p-6 shadow-2xl sm:p-8"
		>
			<div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
				<div class="max-w-3xl space-y-2.5">
					<div class="flex flex-wrap items-center gap-2">
						<span
							class="rounded-full border border-rose-500/45 bg-rose-950/80 px-3 py-1 text-[11px] font-extrabold tracking-wider text-rose-200 uppercase"
						>
							Official Story Cinema™ Theater
						</span>
						<span
							class="rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1 text-xs font-semibold text-slate-300"
						>
							{cinemaArtists.length}
							{cinemaArtists.length === 1 ? 'Artist' : 'Artists'} &bull;
							{primaryCinemaAlbumRecords.length}
							{primaryCinemaAlbumRecords.length === 1 ? 'Album' : 'Albums'} &bull;
							{allStoryCinema.length} Presentations
						</span>
					</div>

					<h1 class="text-3xl font-black tracking-tight text-white sm:text-5xl">
						Story Cinema™
					</h1>

					<p class="text-sm leading-relaxed text-slate-300 sm:text-base">
						Choose an artist below to explore their Story Cinema™ albums and multi-chapter feature
						shows—pairing widescreen and vintage broadcast visual scenes beat-for-beat with live
						sing-along lyrics.
					</p>
				</div>

				<div class="flex flex-wrap items-center gap-2.5">
					{#if allStoryCinema.length > 0}
						<button
							type="button"
							onclick={() => watchCinemaList(allStoryCinema)}
							class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-rose-600/30 transition-all hover:bg-rose-500 sm:text-sm"
						>
							<svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
								<path d="M8 5v14l11-7z" />
							</svg>
							<span>Watch All Story Cinema ({totalCatalogCinemaRuntime})</span>
						</button>
					{/if}

					<button
						type="button"
						onclick={() => (showTerminologyGuide = !showTerminologyGuide)}
						aria-expanded={showTerminologyGuide}
						aria-controls="terminology"
						class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-500/45 bg-amber-950/45 px-4 py-2.5 text-xs font-bold text-amber-100 transition-colors hover:border-amber-400 hover:bg-amber-950/75 hover:text-white sm:text-sm"
					>
						<span>{showTerminologyGuide ? 'Hide Format Guide' : 'Format Guide'}</span>
					</button>

					<button
						type="button"
						onclick={() =>
							shareManager.openModal({
								title: 'Story Cinema — RaggieSoft Engine Room',
								subtitle: 'Engine Room Records',
								description:
									'Browse Story Cinema by artist and album across Engine Room Records with synchronized sing-along lyrics.',
								url: 'https://music.raggiesoft.com/story-cinema',
								socialPreview:
									'https://assets.raggiesoft.com/engine-room-records/images/og/story-cinema-og.jpg?v=72faf983',
								sharePrompt: 'Share the Engine Room Records Story Cinema™ theater with friends.'
							})}
						class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:border-blue-400 hover:bg-slate-800 hover:text-white sm:text-sm"
					>
						<span>Share Theater</span>
					</button>
				</div>
			</div>
		</section>

		{#if showTerminologyGuide}
			<section
				id="terminology"
				aria-labelledby="story-cinema-terminology-heading"
				class="rounded-3xl border border-slate-800/90 bg-slate-900/75 p-6 shadow-xl"
			>
				<h2
					id="story-cinema-terminology-heading"
					class="text-base font-extrabold text-white sm:text-lg"
				>
					How Story Cinema™ Works: Artists, Albums, Features &amp; Editions
				</h2>
				<dl class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
					<div class="rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
						<dt class="text-xs font-extrabold tracking-wide text-rose-300 uppercase">
							Artist &rarr; Album Flow
						</dt>
						<dd class="mt-1.5 text-xs leading-relaxed text-slate-300">
							Select any band to browse only their albums that include Story Cinema™ presentations,
							then open an album to watch its visual songs in album order.
						</dd>
					</div>
					<div class="rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
						<dt class="text-xs font-extrabold tracking-wide text-amber-300 uppercase">
							Multi-Chapter Features
						</dt>
						<dd class="mt-1.5 text-xs leading-relaxed text-slate-300">
							Continuous multi-song visual features—such as <em>U.S.S. Ad Astra</em> and the
							<em>Planetarium</em> double feature—appear right inside their band’s Story Cinema
							page.
						</dd>
					</div>
					<div class="rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
						<dt class="text-xs font-extrabold tracking-wide text-emerald-300 uppercase">
							Alternate Editions
						</dt>
						<dd class="mt-1.5 text-xs leading-relaxed text-slate-300">
							Songs with multiple visual cuts let you switch between 16:9 Widescreen Cinema, 1980s
							4:3 VHS, 1990s 35mm Film, or Behind-the-Scenes documentary editions.
						</dd>
					</div>
					<div class="rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
						<dt class="text-xs font-extrabold tracking-wide text-sky-300 uppercase">
							Sing-Along Captions
						</dt>
						<dd class="mt-1.5 text-xs leading-relaxed text-slate-300">
							Every presentation pairs camera motion (automatically honoring reduced-motion
							settings) with synchronized lyrics and Closed Captions.
						</dd>
					</div>
				</dl>
			</section>
		{/if}

		<!-- Quick Filter Input Across Story Cinema Artists, Albums & Songs -->
		<div class="max-w-xl">
			<label for="story-cinema-search-input" class="sr-only">
				Filter Story Cinema artists, albums, or songs
			</label>
			<div class="relative">
				<div
					class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400"
				>
					<svg
						class="h-4 w-4"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						aria-hidden="true"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
						/>
					</svg>
				</div>
				<input
					id="story-cinema-search-input"
					type="search"
					bind:value={searchQuery}
					placeholder="Filter Story Cinema by artist, album, or song..."
					class="w-full rounded-2xl border border-slate-800 bg-slate-900/80 py-2.5 pr-16 pl-11 text-sm text-white placeholder-slate-400 transition-colors focus:border-rose-500 focus:bg-slate-950 focus:ring-1 focus:ring-rose-500 focus:outline-none"
				/>
				{#if searchQuery}
					<button
						type="button"
						onclick={() => (searchQuery = '')}
						class="absolute inset-y-0 right-0 px-4 text-xs font-bold text-slate-400 hover:text-white"
					>
						Clear
					</button>
				{/if}
			</div>
		</div>

		{#if searchResults}
			<!-- Focused Search Results Across Story Cinema Artists, Albums, & Presentations -->
			<div class="space-y-8">
				{#if searchResults.matchingArtists.length === 0 && searchResults.matchingAlbums.length === 0 && searchResults.matchingSongs.length === 0}
					<div class="rounded-2xl border border-dashed border-slate-800 p-10 text-center">
						<p class="text-sm font-semibold text-slate-300">
							No Story Cinema artists, albums, or songs matched “{searchQuery.trim()}”.
						</p>
						<button
							type="button"
							onclick={() => (searchQuery = '')}
							class="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500"
						>
							Show All Story Cinema Artists
						</button>
					</div>
				{/if}

				{#if searchResults.matchingAlbums.length > 0}
					<section class="space-y-3">
						<h2 class="text-lg font-extrabold text-white">
							Matching Story Cinema Albums ({searchResults.matchingAlbums.length})
						</h2>
						<div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
							{#each searchResults.matchingAlbums as rec (rec.album.slug)}
								<button
									type="button"
									onclick={() => navigateStoryCinema(rec.artistSlug, rec.album.slug)}
									class="group overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 p-3 text-left transition-all hover:border-rose-500/50 hover:bg-slate-900"
								>
									<img
										src={rec.album.artwork}
										alt={rec.album.title}
										class="aspect-square w-full rounded-xl object-cover"
									/>
									<p class="mt-2 line-clamp-1 text-sm font-extrabold text-white group-hover:text-rose-300">
										{rec.album.title}
									</p>
									<p class="line-clamp-1 text-xs text-slate-400">
										{rec.artistName} &bull; {rec.cinemaItems.length} Story Cinema
									</p>
								</button>
							{/each}
						</div>
					</section>
				{/if}

				{#if searchResults.matchingSongs.length > 0}
					<section class="space-y-3">
						<h2 class="text-lg font-extrabold text-white">
							Matching Story Cinema Presentations ({searchResults.matchingSongs.length})
						</h2>
						<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
							{#each searchResults.matchingSongs as vid (vid.key)}
								{@const ed = getActiveEdition(vid)}
								<div
									class="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 p-3.5"
								>
									<button
										type="button"
										onclick={() => watchCinemaItem(vid, searchResults.matchingSongs)}
										class="text-left"
									>
										<img
											src={ed.thumbnailUrl}
											alt={vid.title}
											class="aspect-video w-full rounded-xl object-cover"
										/>
										<p class="mt-2.5 text-sm font-extrabold text-white">{vid.title}</p>
										<p class="text-xs text-slate-400">
											{vid.artist} &bull; {vid.album.title} ({vid.year})
										</p>
									</button>
									<div class="mt-3 flex items-center gap-2">
										<button
											type="button"
											onclick={() => watchCinemaItem(vid, searchResults.matchingSongs)}
											class="flex-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-rose-500"
										>
											Watch
										</button>
										<button
											type="button"
											onclick={() => navigateStoryCinema(vid.artistSlug, vid.album.slug)}
											class="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-rose-400"
										>
											Open Album
										</button>
									</div>
								</div>
							{/each}
						</div>
					</section>
				{/if}
			</div>
		{:else}
			<!-- Primary Level 1 View: Story Cinema Artists Roster Grid -->
			<section aria-labelledby="story-cinema-artists-heading" class="space-y-4">
				<div>
					<h2
						id="story-cinema-artists-heading"
						class="text-xl font-extrabold tracking-tight text-white sm:text-2xl"
					>
						Artists with Story Cinema™ ({cinemaArtists.length})
					</h2>
					<p class="text-xs text-slate-400 sm:text-sm">
						Select a band to browse their albums and feature shows filtered to Story Cinema™.
					</p>
				</div>

				<div class="grid grid-cols-1 gap-6 md:grid-cols-2">
					{#each cinemaArtists as band (band.slug)}
						<article
							class="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 shadow-lg transition-all hover:border-rose-500/50 hover:bg-slate-900"
						>
							<button
								type="button"
								onclick={() => navigateStoryCinema(band.slug, '')}
								class="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
							>
								<div class="relative aspect-video w-full overflow-hidden bg-slate-950">
									{#if band.bannerUrl}
										<img
											src={band.bannerUrl}
											alt="{band.name} Story Cinema preview"
											width="1280"
											height="720"
											loading="lazy"
											decoding="async"
											class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
										/>
									{/if}
									<div
										class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-transparent"
									></div>

									<div class="absolute right-4 bottom-3 left-4 flex items-end justify-between gap-3">
										<div class="flex items-center gap-3">
											{#if band.logo}
												<div
													class="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-slate-950/90 p-1.5 shadow-lg"
												>
													<img
														src={band.logo}
														alt="{band.name} emblem"
														width="48"
														height="48"
														loading="lazy"
														decoding="async"
														class="h-full w-full object-contain"
													/>
												</div>
											{/if}
											<div>
												<h3
													class="text-xl font-black tracking-tight text-white transition-colors group-hover:text-rose-200 sm:text-2xl"
												>
													{band.name}
												</h3>
												{#if band.yearsActive}
													<p class="text-xs font-semibold text-slate-300">{band.yearsActive}</p>
												{/if}
											</div>
										</div>

										<span
											class="shrink-0 rounded-full border border-rose-400/50 bg-rose-950/90 px-3 py-1 text-xs font-extrabold text-rose-100 shadow-md"
										>
											{band.primaryAlbums.length}
											{band.primaryAlbums.length === 1 ? 'Album' : 'Albums'} &bull;
											{band.videos.length}
											{band.videos.length === 1 ? 'Song' : 'Songs'}
										</span>
									</div>
								</div>

								<div class="space-y-2 p-5">
									{#if band.description}
										<p class="line-clamp-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
											{band.description}
										</p>
									{/if}

									{#if band.featureMovies.length > 0}
										<p class="text-xs font-semibold text-amber-300">
											Includes {band.featureMovies.length} Multi-Chapter Story Cinema™
											{band.featureMovies.length === 1 ? 'Feature' : 'Features'}
										</p>
									{/if}
								</div>
							</button>

							<div class="flex flex-wrap items-center gap-2 border-t border-slate-800/80 px-5 py-3.5">
								<button
									type="button"
									onclick={() => navigateStoryCinema(band.slug, '')}
									class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-rose-500 sm:text-sm"
								>
									<span>
										Browse {band.primaryAlbums.length} Story Cinema
										{band.primaryAlbums.length === 1 ? 'Album' : 'Albums'} &rarr;
									</span>
								</button>

								{#if band.videos.length > 0}
									<button
										type="button"
										onclick={() => watchCinemaList(band.videos)}
										class="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:border-rose-400/60 hover:text-white sm:text-sm"
									>
										<svg class="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
											<path d="M8 5v14l11-7z" />
										</svg>
										<span>Watch All ({band.videos.length})</span>
									</button>
								{/if}
							</div>
						</article>
					{/each}
				</div>
			</section>
		{/if}
	{/if}
</div>
