<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/+error.svelte
	 * ROUTE SCOPE: Global Client-Side & Dynamic Error Boundary for The Listening
	 *              Room (`https://music.raggiesoft.com/*`)
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * `+error.svelte` renders inside `+layout.svelte` whenever a client-side route
	 * transition throws an HTTP status error (keeping the persistent audio player
	 * uninterrupted) and translates cleanly across all 9 languages via
	 * `getNotFoundCopy(musicI18n.locale)`.
	 * ============================================================================
	 */
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { allArtists } from '#lib/data/musicData.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import { getNotFoundCopy } from '#lib/i18nEditorialPages.js';

	let statusCode = $derived(page.status || 404);
	let copy = $derived(getNotFoundCopy(musicI18n.locale));
	let errorMessage = $derived(
		statusCode === 404 || !page.error?.message ? copy.body404 : musicI18n.t(page.error.message)
	);
</script>

<svelte:head>
	<title>
		{musicI18n.locale === 'en-us'
			? `Page Not Found (${statusCode}) | The Listening Room`
			: copy.tabTitle(statusCode)}
	</title>
	<meta name="robots" content="noindex,follow" />
</svelte:head>

<section
	class="mx-auto max-w-3xl rounded-3xl border border-slate-800 bg-slate-900/75 p-8 text-center shadow-2xl sm:p-12"
>
	<p class="font-mono text-xs font-extrabold tracking-widest text-amber-400 uppercase">
		{copy.eyebrow(statusCode)}
	</p>

	<h1 class="mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">
		{statusCode === 404 ? copy.heading404 : copy.headingOther}
	</h1>

	<p class="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
		{errorMessage}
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
