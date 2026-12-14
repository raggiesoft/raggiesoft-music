<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/terms/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/terms
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * Renders the complete Terms of Service & Hybrid Licensing Matrix across all
	 * 9 supported languages via `getTermsPageCopy(musicI18n.locale, resolve('/behind-the-scenes'))`
	 * while preserving canonical `en-US` `<svelte:head>` metadata at static build time.
	 * ============================================================================
	 */
	import { resolve } from '$app/paths';
	import { buildBreadcrumbJsonLdScript } from '#lib/seo.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import { getTermsPageCopy } from '#lib/i18nEditorialPages.js';

	const termsBreadcrumbJsonLd = buildBreadcrumbJsonLdScript([
		{ name: 'Home', url: 'https://music.raggiesoft.com/' },
		{ name: 'Terms & Licensing', url: 'https://music.raggiesoft.com/terms' }
	]);

	let copy = $derived(getTermsPageCopy(musicI18n.locale, resolve('/behind-the-scenes')));
</script>

<svelte:head>
	<title>
		{musicI18n.locale === 'en-us' ? 'Terms & Licensing | The Listening Room' : copy.tabTitle}
	</title>
	<meta
		name="description"
		content="Terms of Service and Licensing for The Listening Room (music.raggiesoft.com), operated by Michael P. Ragsdale. Code: MIT; Music & Lore: CC BY-SA 4.0."
	/>
	<link rel="canonical" href="https://music.raggiesoft.com/terms" />

	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="The Listening Room — Engine Room Records" />
	<meta property="og:url" content="https://music.raggiesoft.com/terms" />
	<meta property="og:title" content="Terms & Licensing | The Listening Room" />
	<meta
		property="og:description"
		content="Terms of Service and Licensing for The Listening Room (music.raggiesoft.com), operated by Michael P. Ragsdale. Code: MIT; Music & Lore: CC BY-SA 4.0."
	/>
	<meta property="og:image" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta property="og:image:secure_url" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="Terms &amp; Licensing — The Listening Room" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content="Terms & Licensing | The Listening Room" />
	<meta
		name="twitter:description"
		content="Terms of Service and Licensing for The Listening Room (music.raggiesoft.com), operated by Michael P. Ragsdale. Code: MIT; Music & Lore: CC BY-SA 4.0."
	/>
	<meta name="twitter:image" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta name="twitter:image:alt" content="Terms &amp; Licensing — The Listening Room" />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html termsBreadcrumbJsonLd}
</svelte:head>

<!-- eslint-disable svelte/no-at-html-tags -->
<div class="mx-auto max-w-4xl space-y-8">
	<!-- Header -->
	<section class="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl sm:p-10">
		<span
			class="inline-block rounded-full border border-blue-500/40 bg-blue-950/70 px-3 py-1 text-xs font-extrabold tracking-wider text-blue-300 uppercase"
		>
			{copy.badge}
		</span>
		<h1 class="mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">
			{copy.h1}
		</h1>
		<p class="mt-2 font-mono text-xs text-slate-300 sm:text-sm">
			{@html copy.datesHtml}
		</p>
		<p class="mt-1 text-xs text-slate-400 sm:text-sm">
			{@html copy.scopeHtml}
		</p>
	</section>

	<div class="space-y-8 rounded-3xl border border-slate-800 bg-slate-900/60 p-6 sm:p-10">
		<!-- 1. Operator Identity -->
		<section class="space-y-3">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">{copy.s1Title}</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				{@html copy.s1IntroHtml}
			</p>
			<div
				class="rounded-2xl border border-blue-500/40 bg-slate-950/80 p-5 text-xs leading-relaxed text-slate-300 sm:text-sm"
			>
				<h3 class="text-sm font-extrabold text-blue-300 uppercase">{copy.s1BoxTitle}</h3>
				<p class="mt-2">{@html copy.s1BoxP1Html}</p>
				<p class="mt-2.5">{@html copy.s1BoxP2Html}</p>
			</div>
		</section>

		<hr class="border-slate-800" />

		<!-- 2. Hybrid Licensing & Anti-Hijacking -->
		<section class="space-y-4">
			<div>
				<h2 class="text-lg font-extrabold text-white sm:text-xl">{copy.s2Title}</h2>
				<p class="mt-1 text-xs leading-relaxed text-slate-400 sm:text-sm">{copy.s2Sub}</p>
			</div>

			<!-- A. MIT Code License -->
			<div class="space-y-2 rounded-2xl border border-blue-500/35 bg-slate-950/75 p-5">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<span
						class="rounded-full border border-blue-500/40 bg-blue-950/70 px-2.5 py-0.5 text-[11px] font-bold text-blue-300 uppercase"
					>
						{copy.licABadge}
					</span>
					<span class="text-xs text-slate-400">{copy.licAScope}</span>
				</div>
				<h3 class="text-base font-extrabold text-white">{copy.licATitle}</h3>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					{@html copy.licABodyHtml}
				</p>
			</div>

			<!-- B. CC BY-SA 4.0 / DSP / Commercial -->
			<div class="space-y-3 rounded-2xl border border-emerald-500/35 bg-slate-950/75 p-5">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<span
						class="rounded-full border border-emerald-500/40 bg-emerald-950/70 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 uppercase"
					>
						{copy.licBBadge}
					</span>
					<span class="text-xs text-slate-400">{copy.licBScope}</span>
				</div>
				<h3 class="text-base font-extrabold text-white">{copy.licBTitle}</h3>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					{@html copy.licBIntroHtml}
				</p>
				<ol class="ml-5 list-decimal space-y-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
					{#each copy.licBItemsHtml as itemHtml, idx (idx)}
						<li>{@html itemHtml}</li>
					{/each}
				</ol>
			</div>

			<!-- C. Anti-Hijacking & QTAHP ISRC Protection -->
			<div class="space-y-3 rounded-2xl border border-rose-500/40 bg-rose-950/15 p-5">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<span
						class="rounded-full border border-rose-500/40 bg-rose-950/70 px-2.5 py-0.5 text-[11px] font-bold text-rose-300 uppercase"
					>
						{copy.licCBadge}
					</span>
					<span class="text-xs text-rose-200/80">{copy.licCScope}</span>
				</div>
				<h3 class="text-base font-extrabold text-white">{copy.licCTitle}</h3>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					{@html copy.licCIntroHtml}
				</p>
				<ul class="ml-5 list-disc space-y-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
					{#each copy.licCBulletsHtml as bHtml, bIdx (bIdx)}
						<li>{@html bHtml}</li>
					{/each}
				</ul>
			</div>

			<!-- D. Commercial Sync Portal Callout -->
			<div
				class="flex flex-col justify-between gap-4 rounded-2xl border border-amber-500/40 bg-amber-950/20 p-5 sm:flex-row sm:items-center"
			>
				<div class="space-y-1">
					<h3 class="text-sm font-extrabold text-amber-300">{copy.licDTitle}</h3>
					<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
						{@html copy.licDBodyHtml}
					</p>
				</div>
				<a
					href="https://raggiesoft.com/raggiesoft-media/licensing/commercial"
					target="_blank"
					rel="noopener noreferrer"
					class="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-md transition-colors hover:bg-amber-400"
				>
					<span>{copy.licDBtn}</span>
					<span aria-hidden="true">↗</span>
				</a>
			</div>
		</section>

		<hr class="border-slate-800" />

		<!-- 3. Zero Consumer Billing & Fourthwall -->
		<section class="space-y-3">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">{copy.s3Title}</h2>
			<ul class="ml-5 list-disc space-y-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
				{#each copy.s3BulletsHtml as sbHtml, sbIdx (sbIdx)}
					<li>{@html sbHtml}</li>
				{/each}
			</ul>
			<div class="flex flex-wrap gap-2.5 pt-1">
				<a
					href="https://fourthwall.com/terms"
					target="_blank"
					rel="noopener noreferrer"
					class="rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-blue-400 hover:text-white"
				>
					{copy.fwTermsBtn}
				</a>
				<a
					href="https://store.raggiesoft.com/pages/faq"
					target="_blank"
					rel="noopener noreferrer"
					class="rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-blue-400 hover:text-white"
				>
					{copy.fwReturnsBtn}
				</a>
				<a
					href="https://store.raggiesoft.com/pages/contact"
					target="_blank"
					rel="noopener noreferrer"
					class="rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-blue-400 hover:text-white"
				>
					{copy.fwSupportBtn}
				</a>
			</div>
		</section>

		<hr class="border-slate-800" />

		<!-- 4. Closed-System Roster Policy -->
		<section class="space-y-2">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">{copy.s4Title}</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				{@html copy.s4BodyHtml}
			</p>
		</section>

		<hr class="border-slate-800" />

		<!-- 5. Work of Fiction & Dual Timelines -->
		<section class="space-y-2">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">{copy.s5Title}</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				{@html copy.s5BodyHtml}
			</p>
		</section>

		<hr class="border-slate-800" />

		<!-- 6. Disclaimers & $0.00 Liability Cap -->
		<section class="space-y-2.5">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">{copy.s6Title}</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">{@html copy.s6P1Html}</p>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">{@html copy.s6P2Html}</p>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">{@html copy.s6P3Html}</p>
		</section>

		<hr class="border-slate-800" />

		<!-- 7. Governing Law & Revision Ledger -->
		<section class="space-y-3">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">{copy.s7Title}</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">{@html copy.s7BodyHtml}</p>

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
