<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/lib/components/BrowseSectionTabs.svelte
	 * PURPOSE: Clean Segmented Pill Switcher Unifying the "Browse" Pillar Across
	 *          Albums (`/discography`), Artists (`/artists`), and Story Cinema (`/story-cinema`)
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR 100-LEVEL READERS:
	 *   In modern music streaming apps (Apple Music, Spotify, YouTube Music),
	 *   listeners browse the catalog from a single "Browse" tab and switch cleanly
	 *   between Albums, Artists, and Videos/Story Cinema without hunting across a
	 *   14-button toolbar.
	 *
	 *   Mounting this lightweight segmented pill bar at the top of `/discography`,
	 *   `/artists`, and `/story-cinema` lets visitors hop between all three catalog
	 *   views in one tap on iPhone, iPad, Android, Windows, macOS, and the Web while
	 *   preserving real `<a href>` URLs for browser Back/Forward history and SEO!
	 * ============================================================================
	 */
	import { resolve } from '$app/paths';

	// `active` identifies which of the 3 Browse views is currently on screen
	// (`'albums' | 'artists' | 'story-cinema'`) so we highlight it and mark `aria-current="page"`.
	let { active = 'albums' } = $props();
</script>

<!--
	Accessible Navigation Landmark (`<nav aria-label="Browse Catalog Sections">`):
	Uses genuine `<a href>` links styled as segmented pills so keyboard `Tab`,
	middle-click open-in-new-tab, and search engine crawlers all work natively!
-->
<nav
	aria-label="Browse Catalog Sections"
	class="mb-6 inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-2xl border border-slate-800/90 bg-slate-900/80 p-1.5 shadow-sm"
>
	<a
		href={resolve('/discography')}
		aria-current={active === 'albums' ? 'page' : undefined}
		class="inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 sm:text-sm {active ===
		'albums'
			? 'bg-blue-600 text-white shadow-sm'
			: 'text-slate-300 hover:bg-slate-800 hover:text-white'}"
	>
		<svg class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
			<circle cx="12" cy="12" r="9" stroke-width="2" />
			<circle cx="12" cy="12" r="2.5" stroke-width="2" />
		</svg>
		<span>Albums</span>
	</a>

	<a
		href={resolve('/artists')}
		aria-current={active === 'artists' ? 'page' : undefined}
		class="inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 sm:text-sm {active ===
		'artists'
			? 'bg-blue-600 text-white shadow-sm'
			: 'text-slate-300 hover:bg-slate-800 hover:text-white'}"
	>
		<svg class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
			<path
				stroke-linecap="round"
				stroke-linejoin="round"
				stroke-width="2"
				d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
			/>
		</svg>
		<span>Artists</span>
	</a>

	<a
		href={resolve('/story-cinema')}
		aria-current={active === 'story-cinema' ? 'page' : undefined}
		class="inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 sm:text-sm {active ===
		'story-cinema'
			? 'bg-rose-600 text-white shadow-sm'
			: 'text-slate-300 hover:bg-slate-800 hover:text-white'}"
	>
		<svg class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
			<rect x="3" y="5" width="18" height="14" rx="2.5" stroke-width="2" />
			<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 9.5l5 2.5-5 2.5v-5z" />
		</svg>
		<span>Story Cinema</span>
	</a>
</nav>
