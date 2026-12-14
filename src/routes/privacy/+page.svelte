<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/privacy/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/privacy
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * Renders the complete Privacy Policy for The Listening Room across all 9
	 * supported languages via `getPrivacyPageCopy(musicI18n.locale, resolve('/settings'))`
	 * while keeping build-time `<svelte:head>` metadata in canonical `en-US`.
	 * ============================================================================
	 */
	import { resolve } from '$app/paths';
	import { buildBreadcrumbJsonLdScript } from '#lib/seo.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import { getPrivacyPageCopy } from '#lib/i18nEditorialPages.js';

	const privacyDescription =
		'Privacy Policy for The Listening Room (music.raggiesoft.com) by Michael P. Ragsdale: zero user accounts, no customer databases, and private settings.';

	const privacyBreadcrumbJsonLd = buildBreadcrumbJsonLdScript([
		{ name: 'Home', url: 'https://music.raggiesoft.com/' },
		{ name: 'Privacy Policy', url: 'https://music.raggiesoft.com/privacy' }
	]);

	let copy = $derived(getPrivacyPageCopy(musicI18n.locale, resolve('/settings')));
</script>

<svelte:head>
	<title>
		{musicI18n.locale === 'en-us' ? 'Privacy Policy | The Listening Room' : copy.tabTitle}
	</title>
	<meta name="description" content={privacyDescription} />
	<link rel="canonical" href="https://music.raggiesoft.com/privacy" />

	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="The Listening Room — Engine Room Records" />
	<meta property="og:url" content="https://music.raggiesoft.com/privacy" />
	<meta property="og:title" content="Privacy Policy | The Listening Room" />
	<meta property="og:description" content={privacyDescription} />
	<meta property="og:image" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta property="og:image:secure_url" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="Privacy Policy — The Listening Room" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content="Privacy Policy | The Listening Room" />
	<meta name="twitter:description" content={privacyDescription} />
	<meta name="twitter:image" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta name="twitter:image:alt" content="Privacy Policy — The Listening Room" />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html privacyBreadcrumbJsonLd}
</svelte:head>

<!-- eslint-disable svelte/no-at-html-tags -->
<div class="mx-auto max-w-4xl space-y-8">
	<section class="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl sm:p-10">
		<span
			class="inline-block rounded-full border border-blue-500/40 bg-blue-950/70 px-3 py-1 text-xs font-extrabold tracking-wider text-blue-300 uppercase"
		>
			{copy.badge}
		</span>
		<h1 class="mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">{copy.h1}</h1>
		<p class="mt-2 font-mono text-xs text-slate-300 sm:text-sm">
			{@html copy.datesHtml}
		</p>
		<p class="mt-1 text-xs text-slate-400 sm:text-sm">
			{@html copy.scopeHtml}
		</p>
	</section>

	<div class="space-y-6 rounded-3xl border border-slate-800 bg-slate-900/60 p-6 sm:p-10">
		<section class="space-y-2">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">{copy.s1Title}</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				{@html copy.s1P1Html}
			</p>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				{copy.s1P2}
			</p>
		</section>

		<hr class="border-slate-800" />

		<section class="space-y-4">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">{copy.s2Title}</h2>

			<div class="space-y-3 rounded-2xl border border-slate-800/90 bg-slate-950/70 p-5">
				<h3 class="text-sm font-bold text-blue-400">{copy.cardATitle}</h3>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					{copy.cardAIntro}
				</p>
				<ul class="ml-5 list-disc space-y-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
					{#each copy.cardABullets as bullet, bIdx (bIdx)}
						<li>{bullet}</li>
					{/each}
				</ul>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					{@html copy.cardAFooterHtml}
				</p>
			</div>

			<div class="space-y-2 rounded-2xl border border-slate-800/90 bg-slate-950/70 p-5">
				<h3 class="text-sm font-bold text-blue-400">{copy.cardBTitle}</h3>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					{@html copy.cardBBodyHtml}
				</p>
			</div>

			<div class="space-y-2 rounded-2xl border border-slate-800/90 bg-slate-950/70 p-5">
				<h3 class="text-sm font-bold text-blue-400">{copy.cardCTitle}</h3>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					{@html copy.cardCBodyHtml}
				</p>
			</div>

			<div class="space-y-2 rounded-2xl border border-slate-800/90 bg-slate-950/70 p-5">
				<h3 class="text-sm font-bold text-blue-400">{copy.cardDTitle}</h3>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					{@html copy.cardDBodyHtml}
				</p>
			</div>

			<div class="space-y-2 rounded-2xl border border-slate-800/90 bg-slate-950/70 p-5">
				<h3 class="text-sm font-bold text-blue-400">{copy.cardETitle}</h3>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					{@html copy.cardEBodyHtml}
				</p>
			</div>

			<div class="space-y-3 rounded-2xl border border-indigo-500/40 bg-indigo-950/20 p-5">
				<h3 class="text-sm font-bold text-indigo-300">{copy.cardFTitle}</h3>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					{@html copy.cardFP1Html}
				</p>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					{copy.cardFP2}
				</p>
				<div>
					<a
						href="https://fourthwall.com/privacy"
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/50 bg-indigo-950/70 px-3.5 py-2 text-xs font-bold text-indigo-200 transition-colors hover:border-indigo-400 hover:bg-indigo-900/70 hover:text-white"
					>
						<span>{copy.cardFBtn}</span>
						<span aria-hidden="true">↗</span>
					</a>
				</div>
			</div>
		</section>

		<hr class="border-slate-800" />

		<section class="space-y-2">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">{copy.s3Title}</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				{@html copy.s3BodyHtml}
			</p>
		</section>

		<hr class="border-slate-800" />

		<section class="space-y-2">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">{copy.s4Title}</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				{@html copy.s4BodyHtml}
			</p>
		</section>

		<hr class="border-slate-800" />

		<section class="space-y-3">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">{copy.s5Title}</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				{@html copy.s5BodyHtml}
			</p>

			<div class="rounded-2xl border border-slate-800/90 bg-slate-950/70 p-4">
				<h3 class="text-xs font-bold tracking-wider text-slate-400 uppercase">{copy.revHeading}</h3>
				<ul class="mt-2 space-y-2 text-xs leading-relaxed text-slate-300">
					{#each copy.revItemsHtml as revHtml, rIdx (rIdx)}
						<li>{@html revHtml}</li>
					{/each}
				</ul>
			</div>
		</section>
	</div>
</div>
<!-- eslint-enable svelte/no-at-html-tags -->
