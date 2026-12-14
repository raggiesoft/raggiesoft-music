<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/404/+page.svelte
	 * URL SERVED: music.raggiesoft.com/404 (and Nginx `error_page 404 /404.html`)
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * Prerendered static 404 document (`build/404.html`) served directly by Nginx
	 * (`error_page 404 /404.html;`) with genuine HTTP 404 status when an unknown
	 * catalog path is requested. Marked `noindex,follow` and excluded from sitemaps.
	 * Uses `getNotFoundCopy(musicI18n.locale)` so the recovery screen speaks all 9
	 * supported RaggieSoft languages!
	 * ============================================================================
	 */
	import { resolve } from '$app/paths';
	import { allArtists } from '#lib/data/musicData.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import { getNotFoundCopy } from '#lib/i18nEditorialPages.js';

	let copy = $derived(getNotFoundCopy(musicI18n.locale));
</script>

<svelte:head>
	<title>
		{musicI18n.locale === 'en-us'
			? 'Page Not Found (404) | The Listening Room'
			: copy.tabTitle(404)}
	</title>
	<meta
		name="description"
		content="The requested song, album, or artist page could not be found in The Listening Room catalog."
	/>
	<meta name="robots" content="noindex,follow" />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="The Listening Room — Engine Room Records" />
	<meta property="og:title" content="Page Not Found (404) | The Listening Room" />
	<meta
		property="og:description"
		content="The requested song, album, or artist page could not be found in The Listening Room catalog."
	/>
	<meta property="og:image" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta property="og:image:secure_url" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="The Listening Room — Engine Room Records" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content="Page Not Found (404) | The Listening Room" />
	<meta
		name="twitter:description"
		content="The requested song, album, or artist page could not be found in The Listening Room catalog."
	/>
	<meta name="twitter:image" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta name="twitter:image:alt" content="The Listening Room — Engine Room Records" />
</svelte:head>

<section
	class="mx-auto max-w-3xl rounded-3xl border border-slate-800 bg-slate-900/75 p-8 text-center shadow-2xl sm:p-12"
>
	<p class="font-mono text-xs font-extrabold tracking-widest text-amber-400 uppercase">
		{copy.eyebrow(404)}
	</p>

	<h1 class="mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">
		{copy.heading404}
	</h1>

	<p class="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
		{copy.body404}
	</p>

	<div class="mt-7 flex flex-wrap items-center justify-center gap-3">
		<a
			href={resolve('/')}
			class="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-600/30 transition-colors hover:bg-blue-500"
		>
			{copy.returnHome}
		</a>
		<a
			href={resolve('/discography')}
			class="rounded-xl border border-slate-700 bg-slate-800/90 px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
		>
			{copy.browseDiscography}
		</a>
		<a
			href={resolve('/playlists')}
			class="rounded-xl border border-slate-700 bg-slate-800/90 px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
		>
			{copy.storyPlaylists}
		</a>
		<a
			href={resolve('/radio')}
			class="rounded-xl border border-slate-700 bg-slate-800/90 px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
		>
			{copy.radioLink}
		</a>
	</div>

	<div class="mt-8 border-t border-slate-800 pt-6 text-left">
		<h2 class="text-center text-xs font-bold tracking-wider text-slate-400 uppercase">
			{copy.exploreArtists}
		</h2>
		<div class="mt-3 flex flex-wrap justify-center gap-2">
			{#each allArtists as artist (artist.slug)}
				<a
					href={resolve('/[artist]', { artist: artist.slug })}
					class="rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-blue-500/50 hover:text-blue-300"
				>
					{artist.name}
				</a>
			{/each}
		</div>
	</div>
</section>
