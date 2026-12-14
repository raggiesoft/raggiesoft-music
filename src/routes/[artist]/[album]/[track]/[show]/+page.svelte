<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/[artist]/[album]/[track]/[show]/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/[artist]/[album]/[track]/[show]
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS (100-LEVEL SVELTE 5 GUIDE):
	 *   In SvelteKit, every `+page.svelte` file is just a standard Svelte 5
	 *   component that receives a `data` prop from its neighboring `+page.js`!
	 *   Instead of duplicating 1,600 lines of Song Page HTML, lyrics, and Story
	 *   Cinema gallery code, we import `CanonicalTrackPage` directly from
	 *   `../+page.svelte` and forward `{data}` (which now includes `data.pinnedShow`).
	 *
	 *   When `CanonicalTrackPage` sees `data.pinnedShow`:
	 *     1. `<svelte:head>` emits this specific slideshow's dedicated `1200x630`
	 *        OpenGraph card (`og:image`), `og:title`, `og:description`, and
	 *        `noindex,follow` robots tag so social previews unfurl the exact
	 *        slideshow you shared without creating duplicate Google search pages.
	 *     2. On client hydration, it pre-selects `data.pinnedShow.id` and opens
	 *        straight into the Full-Screen Story Cinema Stage on Scene 1!
	 * ============================================================================
	 */
	import CanonicalTrackPage from '../+page.svelte';

	// Receive `{ artist, album, track, ..., pinnedShow }` from `./+page.js` -> `load()`.
	let { data } = $props();
</script>

<!-- Render the unified Song & Story Cinema component with `data.pinnedShow` active -->
<CanonicalTrackPage {data} />
