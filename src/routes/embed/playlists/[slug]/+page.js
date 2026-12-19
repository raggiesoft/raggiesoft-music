/**
 * @license MIT
 * ============================================================================
 * FILE: src/routes/embed/playlists/[slug]/+page.js
 * URL SERVED: https://music.raggiesoft.com/embed/playlists/[slug]
 *             (e.g., `/embed/playlists/ad-astra-evolution`)
 * ============================================================================
 * PLAIN-ENGLISH OVERVIEW (100-LEVEL SVELTEKIT STATIC ROUTING GUIDE):
 *   Pre-renders a chromeless, fluid multi-chapter Story Cinema™ Feature embed
 *   for every curated Story Playlist containing Story Cinema™ chapters.
 * ============================================================================
 */

import { error } from '@sveltejs/kit';
import { getAllCuratedPlaylists, getCuratedPlaylistBySlug } from '#lib/playlists.svelte.js';

export const prerender = true;

/** @type {import('./$types').EntryGenerator} */
export function entries() {
	return getAllCuratedPlaylists()
		.filter((p) =>
			(p.tracks || []).some(
				(/** @type {any} */ t) =>
					(Array.isArray(t?.stageMedia) && t.stageMedia.length > 0) ||
					Boolean(t?.domeProjectionScene)
			)
		)
		.map((p) => ({ slug: p.slug }));
}

/** @type {import('./$types').PageLoad} */
export function load({ params }) {
	const playlist = getCuratedPlaylistBySlug(params.slug);
	const chapters = (playlist?.tracks || []).filter(
		(/** @type {any} */ t) =>
			(Array.isArray(t?.stageMedia) && t.stageMedia.length > 0) ||
			Boolean(t?.domeProjectionScene)
	);
	if (!playlist || chapters.length === 0) {
		throw error(404, `Story Cinema™ Feature "${params.slug}" was not found.`);
	}
	return {
		playlist,
		chapters,
		canonicalUrl: `https://music.raggiesoft.com/playlists/${playlist.slug}`
	};
}
