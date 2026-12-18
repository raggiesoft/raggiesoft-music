/**
 * @license MIT
 * ============================================================================
 * FILE: src/routes/embed/[artist]/[album]/[track]/+page.js
 * URL SERVED: https://music.raggiesoft.com/embed/[artist]/[album]/[track]
 * ============================================================================
 * PLAIN-ENGLISH OVERVIEW (100-LEVEL SVELTEKIT STATIC ROUTING GUIDE):
 *   Pre-renders a chromeless, fluid Story Cinema™ embed page for every song in
 *   the catalog that has synchronized `stageMedia` frames—eliminating fixed
 *   `width="560" height="315"` iframe limits while keeping `<meta name="robots"
 *   content="noindex, follow">` pointed at the canonical 3-segment Song Page.
 * ============================================================================
 */

import { error } from '@sveltejs/kit';
import { allAlbums, formatSingleTrackForPlayer } from '#lib/data/musicData.js';

export const prerender = true;

/**
 * Emits `{ artist, album, track }` parameters for every track with `stageMedia`.
 * @type {import('./$types').EntryGenerator}
 */
export function entries() {
	/** @type {Array<{ artist: string, album: string, track: string }>} */
	const list = [];
	for (const album of allAlbums) {
		for (const track of album.tracks || []) {
			if (!track.slug || !Array.isArray(track.stageMedia) || track.stageMedia.length === 0) {
				continue;
			}
			list.push({
				artist: album.artistSlug,
				album: album.slug,
				track: track.slug
			});
		}
	}
	return list;
}

/**
 * Resolves the requested Story Cinema™ track and parent album for embedding.
 * @param {{ artist: string, album: string, track: string }} params
 */
export function _resolveEmbedTrackData(params) {
	const album = allAlbums.find((a) => a.artistSlug === params.artist && a.slug === params.album);
	if (!album) {
		throw error(404, `Album "${params.artist}/${params.album}" not found.`);
	}
	const track = (album.tracks || []).find((t) => t.slug === params.track);
	if (!track || !Array.isArray(track.stageMedia) || track.stageMedia.length === 0) {
		throw error(404, `Story Cinema™ presentation "${params.track}" not found.`);
	}
	const playerTrack = formatSingleTrackForPlayer(track, album);
	return {
		album,
		track: playerTrack,
		canonicalUrl: `https://music.raggiesoft.com/${album.artistSlug}/${album.slug}/${track.slug}`
	};
}

/** @type {import('./$types').PageLoad} */
export function load({ params }) {
	return _resolveEmbedTrackData(params);
}
