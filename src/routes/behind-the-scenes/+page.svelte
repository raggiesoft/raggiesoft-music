<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/behind-the-scenes/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/behind-the-scenes
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * Renders `/behind-the-scenes` (Three Studio Pillars, Six Production & Prompt
	 * Engineering Principles, Work of Fiction Disclaimer, and Hybrid Open/Commercial
	 * Licensing Callout) via `getBehindTheScenesCopy()` in canonical `en-US`.
	 * ============================================================================
	 */
	import { resolve } from '$app/paths';
	import { buildBreadcrumbJsonLdScript } from '#lib/seo.js';
	import { getBehindTheScenesCopy } from '#lib/i18nEditorialPages.js';
	import ShareSection from '#lib/components/ShareSection.svelte';

	const btsDescription =
		'Go behind the scenes of RaggieSoft Engine Room and Engine Room Records to see how Michael P. Ragsdale crafts concept albums, rock operas, lyrics, and lore.';

	const btsBreadcrumbJsonLd = buildBreadcrumbJsonLdScript([
		{ name: 'Home', url: 'https://music.raggiesoft.com/' },
		{ name: 'Behind the Scenes', url: 'https://music.raggiesoft.com/behind-the-scenes' }
	]);

	let copy = getBehindTheScenesCopy();

	const pillarStyles = [
		{
			articleBorder: 'border-emerald-500/40',
			headerBorder: 'border-emerald-500/20 text-emerald-400',
			badgeBox: 'border-emerald-500/40 bg-emerald-950/70',
			subText: 'text-emerald-300',
			kickerText: 'text-emerald-400'
		},
		{
			articleBorder: 'border-blue-500/40',
			headerBorder: 'border-blue-500/20 text-blue-400',
			badgeBox: 'border-blue-500/40 bg-blue-950/70',
			subText: 'text-blue-300',
			kickerText: 'text-blue-400'
		},
		{
			articleBorder: 'border-amber-500/40',
			headerBorder: 'border-amber-500/20 text-amber-400',
			badgeBox: 'border-amber-500/40 bg-amber-950/70',
			subText: 'text-amber-300',
			kickerText: 'text-amber-400'
		}
	];
</script>

<svelte:head>
	<title>Behind the Scenes: AI &amp; The Creative Process | RaggieSoft Engine Room</title>
	<meta name="description" content={btsDescription} />
	<link rel="canonical" href="https://music.raggiesoft.com/behind-the-scenes" />

	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="RaggieSoft Engine Room — Engine Room Records" />
	<meta property="og:url" content="https://music.raggiesoft.com/behind-the-scenes" />
	<meta property="og:title" content="Behind the Scenes: Creative Process | RaggieSoft Engine Room" />
	<meta property="og:description" content={btsDescription} />
	<meta property="og:image" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta property="og:image:secure_url" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta
		property="og:image:alt"
		content="Behind the Scenes: Creative Process — RaggieSoft Engine Room"
	/>

	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:site" content="@RaggieSoft" />
	<meta name="twitter:title" content="Behind the Scenes: Creative Process | RaggieSoft Engine Room" />
	<meta name="twitter:description" content={btsDescription} />
	<meta name="twitter:image" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta
		name="twitter:image:alt"
		content="Behind the Scenes: Creative Process — RaggieSoft Engine Room"
	/>

	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html btsBreadcrumbJsonLd}
</svelte:head>

<!-- eslint-disable svelte/no-at-html-tags -->
<div class="space-y-10">
	<!-- 1. HERO HEADER -->
	<section class="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl sm:p-10">
		<div class="max-w-3xl">
			<span
				class="inline-flex items-center gap-2 rounded-full border border-blue-500/40 bg-blue-950/70 px-3 py-1 text-xs font-extrabold tracking-wider text-blue-300 uppercase"
			>
				{copy.badge}
			</span>
			<h1 class="mt-3 text-3xl font-black tracking-tight text-white sm:text-5xl">
				{copy.h1}
			</h1>
			<p class="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
				{@html copy.heroHtml}
			</p>
		</div>
	</section>

	<!-- 2. THE THREE-PILLAR CREATIVE WORKFLOW -->
	<section aria-labelledby="pillars-heading">
		<div class="mb-5">
			<h2 id="pillars-heading" class="text-2xl font-extrabold tracking-tight text-white">
				{copy.pillarsHeading}
			</h2>
			<p class="mt-1 text-xs text-slate-400 sm:text-sm">
				{copy.pillarsSub}
			</p>
		</div>

		<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
			{#each copy.pillars as pillar, idx (pillar.num)}
				{@const st = pillarStyles[idx] || pillarStyles[0]}
				<article
					class="flex flex-col justify-between rounded-2xl border {st.articleBorder} bg-slate-900/75 p-6 shadow-xl"
				>
					<div>
						<div class="flex items-center gap-3.5 border-b {st.headerBorder} pb-4">
							<div
								class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border {st.badgeBox} text-xl font-black"
							>
								{pillar.num}
							</div>
							<div>
								<h3 class="text-lg font-extrabold text-white">{pillar.title}</h3>
								<p class="text-xs font-semibold {st.subText}">{pillar.sub}</p>
							</div>
						</div>

						<p class="mt-4 text-xs font-extrabold tracking-wider {st.kickerText} uppercase">
							{pillar.kicker}
						</p>
						<p class="mt-2 text-sm leading-relaxed text-slate-300">
							{pillar.body}
						</p>

						<ul class="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
							{#each pillar.bullets as bullet, bIdx (bIdx)}
								<li class="flex items-start gap-2">
									<span class="mt-0.5 font-bold {st.kickerText}">&#10003;</span>
									<span>{bullet}</span>
								</li>
							{/each}
						</ul>
					</div>
				</article>
			{/each}
		</div>
	</section>

	<!-- 3. PROMPT ENGINEERING & AUDIO MASTERING PHILOSOPHY -->
	<section
		aria-labelledby="philosophy-heading"
		class="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 sm:p-10"
	>
		<div class="max-w-3xl">
			<h2 id="philosophy-heading" class="text-2xl font-extrabold tracking-tight text-white">
				{copy.philHeading}
			</h2>
			<p class="mt-2 text-xs leading-relaxed text-slate-400 sm:text-sm">
				{copy.philSub}
			</p>
		</div>

		<div class="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
			{#each copy.philCards as card (card.title)}
				<div class="rounded-2xl border border-slate-800/90 bg-slate-950/70 p-5">
					<h3 class="text-sm font-bold text-blue-400">{card.title}</h3>
					<p class="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
						{@html card.bodyHtml}
					</p>
				</div>
			{/each}
		</div>

		<!-- Fictitious Universe & Entities Disclaimer Banner -->
		<div
			class="mt-6 rounded-2xl border border-amber-500/40 bg-amber-950/30 p-5 text-xs text-amber-100 sm:text-sm"
			role="note"
			aria-label={copy.fictionAria}
		>
			<h3 class="text-sm font-extrabold tracking-wide text-amber-300 uppercase">
				{copy.fictionHeading}
			</h3>
			<p class="mt-1.5 leading-relaxed text-amber-100">
				{@html copy.fictionHtml}
			</p>
		</div>
	</section>

	<!-- 3B. STORY CINEMA FORMAT & TERMINOLOGY GUIDE -->
	<section
		id="story-cinema-terminology"
		aria-labelledby="bts-story-cinema-terminology-heading"
		class="rounded-3xl border border-rose-500/35 bg-slate-900/80 p-6 shadow-xl sm:p-10"
	>
		<div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
			<div class="max-w-3xl">
				<span
					class="inline-block rounded-full border border-rose-500/45 bg-rose-950/75 px-3 py-0.5 text-[11px] font-extrabold tracking-wider text-rose-200 uppercase"
				>
					Story Cinema™ Format Glossary
				</span>
				<h2
					id="bts-story-cinema-terminology-heading"
					class="mt-2 text-2xl font-extrabold tracking-tight text-white"
				>
					Understanding Story Cinema™ Terminology
				</h2>
				<p class="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
					<strong>Story Cinema™</strong> bridges album storytelling and cinema by pairing
					director-composed artwork plates with expressive camera motion, original studio and live
					recordings, period film and tape finishes, and synchronized sing-along captions.
				</p>
			</div>

			<a
				href={resolve('/story-cinema')}
				class="inline-flex shrink-0 items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-rose-600/30 transition-colors hover:bg-rose-500 sm:text-sm"
			>
				<span>Open Story Cinema™ Theater</span>
				<span aria-hidden="true">&rarr;</span>
			</a>
		</div>

		<dl class="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
			<div class="rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
				<dt class="text-xs font-extrabold tracking-wide text-rose-300 uppercase">
					Presentation vs. Feature
				</dt>
				<dd class="mt-1.5 text-xs leading-relaxed text-slate-300">
					A <strong>Story Cinema™ Presentation</strong> tells the visual story of a single song,
					while a <strong>Story Cinema™ Feature</strong> chains multiple songs into one continuous,
					unbroken motion picture—such as a multi-era spaceflight epic, a full live concert, or an
					<em>Engine Room Records Planetarium</em> double-feature.
				</dd>
			</div>

			<div class="rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
				<dt class="text-xs font-extrabold tracking-wide text-amber-300 uppercase">
					Chapters, Scenes &amp; Editions
				</dt>
				<dd class="mt-1.5 text-xs leading-relaxed text-slate-300">
					Multi-song Features are organized like an illustrated book into musical
					<strong>Chapters</strong> and timed visual <strong>Scenes</strong>. Individual songs can
					also offer multiple <strong>Editions</strong>—including <strong>16:9 Widescreen</strong>,
					<strong>1980s 4:3 Broadcast VHS</strong>, <strong>1990s 35mm Film</strong>, or dual
					<strong>True Concert vs. Label Promo</strong> cuts.
				</dd>
			</div>

			<div class="rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
				<dt class="text-xs font-extrabold tracking-wide text-sky-300 uppercase">
					Stage View &amp; Fluid Website Embeds
				</dt>
				<dd class="mt-1.5 text-xs leading-relaxed text-slate-300">
					<strong>Stage View</strong> is our full-screen cinema and sing-along theater inside
					RaggieSoft Engine Room, while <strong>Fluid Frame</strong> and <strong>Auto-Sizing Frame</strong>
					embeds (under <strong>Share &amp; Embed</strong>) let anyone place a responsive
					Story Cinema™ player onto their own website without fixed width or height boxes.
				</dd>
			</div>
		</dl>
	</section>

	<!-- 3C. RAGGIESOFT BACKSTAGE ALBUM LINER VAULT & SONG STORIES CALLOUT -->
	<section
		id="backstage-liner-vault"
		aria-labelledby="bts-backstage-liner-heading"
		class="rounded-3xl border border-teal-500/35 bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950/35 p-6 shadow-xl sm:p-10"
	>
		<div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
			<div class="max-w-2xl space-y-2">
				<span
					class="inline-block rounded-full border border-teal-400/45 bg-teal-950/80 px-3 py-0.5 text-[11px] font-extrabold tracking-wider text-teal-200 uppercase"
				>
					RaggieSoft Backstage &bull; Album Liner Vault
				</span>
				<h2 id="bts-backstage-liner-heading" class="text-2xl font-extrabold text-white">
					Read All 40 Album Liner Booklets, Studio Console Notes &amp; Song Stories
				</h2>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					Want to dive deeper into the story behind every album and song? Visit the
					<strong>RaggieSoft Backstage Music Vault</strong> to browse all eight Engine Room Records
					bands with their full album artwork—complete with digital liner booklets, mixing console
					notes, live stage transcripts, and track-by-track song stories connected to our novels.
				</p>
			</div>

			<div class="flex shrink-0 flex-wrap items-center gap-3">
				<a
					href="https://backstage.raggiesoft.com/music"
					target="_blank"
					rel="noopener noreferrer"
					class="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-xs font-extrabold text-white shadow-lg shadow-teal-600/30 transition-all hover:bg-teal-500 sm:text-sm"
				>
					<span>Explore Album Liner Vault on Backstage</span>
					<span aria-hidden="true">&nearr;</span>
				</a>
			</div>
		</div>
	</section>

	<!-- 4. LICENSING & COMMERCIAL CLEARANCES CALLOUT -->
	<section
		aria-labelledby="licensing-overview-heading"
		class="rounded-3xl border border-indigo-500/30 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/40 p-6 shadow-xl sm:p-10"
	>
		<div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
			<div class="max-w-2xl space-y-2">
				<span
					class="inline-block rounded-full border border-indigo-400/40 bg-indigo-950/80 px-3 py-0.5 text-[11px] font-extrabold tracking-wider text-indigo-300 uppercase"
				>
					{copy.licBadge}
				</span>
				<h2 id="licensing-overview-heading" class="text-2xl font-extrabold text-white">
					{copy.licHeading}
				</h2>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					{@html copy.licBodyHtml}
				</p>
			</div>

			<div class="flex shrink-0 flex-wrap items-center gap-3">
				<a
					href="https://raggiesoft.com/raggiesoft-media/licensing/commercial"
					target="_blank"
					rel="noopener noreferrer"
					class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-xs font-extrabold text-white shadow-lg shadow-blue-600/30 transition-all hover:bg-blue-500 sm:text-sm"
				>
					<span>{copy.licPrimaryBtn}</span>
					<span aria-hidden="true">↗</span>
				</a>

				<a
					href={resolve('/terms')}
					class="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white sm:text-sm"
				>
					{copy.licSecondaryBtn}
				</a>
			</div>
		</div>
	</section>

	<!-- Share Section -->
	<ShareSection
		title={copy.shareTitle}
		subtitle={copy.shareSub}
		description={copy.shareDesc}
		url="https://music.raggiesoft.com/behind-the-scenes"
		socialPreview="https://music.raggiesoft.com/og-image.jpg?v=20261231b"
	/>
</div>
<!-- eslint-enable svelte/no-at-html-tags -->
