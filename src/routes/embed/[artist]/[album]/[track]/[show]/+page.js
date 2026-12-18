/**
 * @license MIT
 * ============================================================================
 * FILE: src/routes/embed/[artist]/[album]/[track]/[show]/+page.js
 * URL SERVED: https://music.raggiesoft.com/embed/[artist]/[album]/[track]/[show]
 * ============================================================================
 * PLAIN-ENGLISH OVERVIEW (100-LEVEL SVELTEKIT STATIC ROUTING GUIDE):
 *   Pre-renders a dedicated chromeless embed page for each individual edition
 *   of a multi-edition Story Cinema™ presentation (for example, `1987 4:3
 *   Broadcast VHS` vs. `1987 Studio Widescreen`, or `1990s 35mm Film` vs.
 *   `Widescreen Cinema Edition`), so even zero-JavaScript Mode 1 embeds open
 *   straight into the chosen edition without relying on query strings!
 * ============================================================================
 */

import { error } from '@sveltejs/kit';
import { allAlbums } from '#lib/data/musicData.js';
import { _resolveEmbedTrackData } from '../+page.js';

export const prerender = true;

/** @type {import('./$types').EntryGenerator} */
export function entries() {
	/** @type {Array<{ artist: string, album: string, track: string, show: string }>} */
	const list = [];
	for (const album of allAlbums) {
		for (const track of album.tracks || []) {
			if (!track.slug || !Array.isArray(track.stageShows) || track.stageShows.length <= 1) {
				continue;
			}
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

/** @type {import('./$types').PageLoad} */
export function load({ params }) {
	const parent = _resolveEmbedTrackData(params);
	const shows = Array.isArray(parent.track.stageShows) ? parent.track.stageShows : [];
	const pinnedShow = shows.find((/** @type {any} */ s) => s && s.id === params.show) || null;
	if (!pinnedShow) {
		throw error(404, `Story Cinema™ edition "${params.show}" not found.`);
	}
	return {
		...parent,
		pinnedShow,
		editionWatchUrl: `${parent.canonicalUrl}/${pinnedShow.id}`
	};
}
