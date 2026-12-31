/**
 * @license MIT
 * ============================================================================
 * FILE: src/routes/[artist]/[album]/[track]/[show]/+page.js
 * URL SERVED: https://music.raggiesoft.com/[artist]/[album]/[track]/[show]
 *             (e.g., `/the-stardust-engine/1987-electric-color/the-stardust-engine/apex-1987-video`)
 * ============================================================================
 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS (100-LEVEL ROUTING & SEO GUIDE):
 *   Why do some songs in RaggieSoft Engine Room have a fourth `[show]` URL segment?
 *     Certain songs in the Engine Room Records catalog feature MORE than one
 *     complete Story Cinema slideshow! For example, 1987's "The Stardust Engine"
 *     (`QZTB52600731`) lets listeners choose between:
 *       1. `ad-astra-draft-1` — The 9-page U.S.S. Ad Astra Draft 1 (`X-1 Stardust`)
 *          sub-orbital prototype story, AND
 *       2. `apex-1987-video`  — The 5-page 1987 Apex Records neon chrome-V8
 *          broadcast music video!
 *
 *   Why couldn't we just use a query parameter like `?show=apex-1987-video`?
 *     Because `music.raggiesoft.com` is a pre-rendered static website served
 *     directly by Nginx, chat and social apps (iMessage, Discord, Slack,
 *     Bluesky, Facebook, LinkedIn, and X) do NOT run browser JavaScript when
 *     generating a link preview—they read the static `.html` file on disk!
 *     Pre-building a dedicated static HTML file for each slideshow inside
 *     `track.stageShows` gives EVERY individual slideshow:
 *       - Its own clean, memorable direct share URL (`.../[track]/[show]`) that
 *         opens straight into Full-Screen Story Cinema Stage View for that exact
 *         slideshow, AND
 *       - Its own custom `1200x630` OpenGraph card (`og/<track>--<show>-og.jpg`),
 *         `og:title`, and `og:description`, while `<meta name="robots" content="noindex,follow">`
 *         keeps search engines focused solely on the canonical 3-segment Song Page!
 * ============================================================================
 */

import { error } from '@sveltejs/kit';
import { allAlbums } from '#lib/data/musicData.js';
import { _resolveTrackPageData } from '../+page.js';

// Tell SvelteKit's static adapter to pre-build a physical `.html` page for every
// multi-slideshow option returned by `entries()` below.
export const prerender = true;

/**
 * Generates `{ artist, album, track, show }` route parameters strictly for tracks
 * that offer two or more distinct Story Cinema slideshows (`track.stageShows.length > 1`).
 *
 * @type {import('./$types').EntryGenerator}
 */
export function entries() {
	/** @type {Array<{ artist: string, album: string, track: string, show: string }>} */
	const list = [];

	// Walk every album and every track in the compiled catalog.
	for (const album of allAlbums) {
		for (const track of album.tracks || []) {
			// Skip tracks without a URL slug or tracks that only have 0 or 1 slideshow.
			if (!track.slug || !Array.isArray(track.stageShows) || track.stageShows.length <= 1) {
				continue;
			}
			// Emit one static child route per slideshow (`ad-astra-draft-1`, `apex-1987-video`, etc.).
			for (const show of track.stageShows) {
				if (!show || !show.id) continue;
				list.push({
					artist: album.artistSlug,
					album: album.slug,
					track: track.slug,
					show: show.id
				});
			}
		}
	}

	return list;
}

/**
 * Loads the parent Song Page graph via `../+page.js` and attaches the requested
 * `pinnedShow` slideshow object, throwing a genuine HTTP `404` if `params.show`
 * does not match an available slideshow on that track.
 *
 * @type {import('./$types').PageLoad}
 */
export function load({ params }) {
	// Step 1: Reuse the parent `[track]/+page.js` resolver so `artist`, `album`, `track`,
	// `prevTrack`, `nextTrack`, `relatedSongs`, and `connectedPlaylists` stay 100% identical.
	const parentData = _resolveTrackPageData(params);

	// Step 2: Verify this track actually has multiple `stageShows` and locate `params.show`.
	const shows = Array.isArray(parentData.track?.stageShows) ? parentData.track.stageShows : [];
	const pinnedShow =
		shows.length > 1
			? shows.find((/** @type {{ id: string }} */ s) => s && s.id === params.show) || null
			: null;

	if (!pinnedShow) {
		throw error(
			404,
			`Slideshow "${params.show}" not found on "${parentData.track?.title || params.track}".`
		);
	}

	// Step 3: Return everything to `+page.svelte` along with `pinnedShow` so `<svelte:head>`
	// emits this slideshow's dedicated `1200x630` OpenGraph card and launches it on arrival!
	return {
		...parentData,
		pinnedShow
	};
}
