/**
 * @license MIT
 * ============================================================================
 * FILE: src/routes/artists/+page.js
 * URL SERVED: https://music.raggiesoft.com/artists
 * ============================================================================
 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS (100-LEVEL GUIDE):
 *   What does `+page.js` do in SvelteKit?
 *     Exporting `prerender = true` instructs SvelteKit's static builder to
 *     compile `src/routes/artists/+page.svelte` into a fast, pre-rendered HTML
 *     document (`/artists.html` and `/artists/index.html`) at build time so
 *     first-time visitors and search engines receive complete HTML immediately,
 *     while in-app clicks navigate smoothly via client-side routing without
 *     ever interrupting active song playback.
 * ============================================================================
 */
export const prerender = true;
