<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/app/age-suitability/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/app/age-suitability
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS (100-LEVEL GUIDE):
	 *   What is this file?
	 *     This SvelteKit route serves the official **Age Suitability & Content
	 *     Guide (13+)** for **RaggieSoft Engine Room**, linked directly from the
	 *     Apple App Store Connect `Age Suitability URL` field as well as `/app`
	 *     and the global site footer.
	 *
	 *   Why does this page exist?
	 *     Parents, guardians, teen and adult listeners, and App Store reviewers
	 *     benefit from a clear, honest, plain-English summary of why
	 *     **RaggieSoft Engine Room** carries a **13+** age rating—detailing both:
	 *       1. Which dramatic rock-opera storylines, emotional survival themes,
	 *          fantasy adventure battles, and rare mild lyrics appear across the
	 *          53-album catalog; and
	 *       2. What is **never** present in the app (zero sexual content or nudity,
	 *          zero graphic gore, zero ads, zero user-generated chat or social
	 *          feeds, zero gambling or loot boxes, and zero personal data tracking).
	 *
	 *   Inputs & Outputs:
	 *     - Inputs: `buildBreadcrumbJsonLdScript` from `#lib/seo.js`.
	 *     - Outputs: Semantic accessible HTML5 landmarks, single `<h1>`, complete
	 *       OpenGraph (`<= 60` char title, `<= 155` char description) + Twitter
	 *       Card tags, and 3-item `BreadcrumbList` JSON-LD (`Home > Get the App >
	 *       Age Suitability (13+)`).
	 * ============================================================================
	 */
	import { resolve } from '$app/paths';
	import { buildBreadcrumbJsonLdScript } from '#lib/seo.js';

	const pageTitle = 'Age Suitability (13+) | RaggieSoft Engine Room';
	const pageDescription =
		'Official 13+ Age Suitability and Content Guide for RaggieSoft Engine Room: parent and listener breakdown of album themes, zero ads, and family safety.';

	const ageBreadcrumbJsonLd = buildBreadcrumbJsonLdScript([
		{ name: 'Home', url: 'https://music.raggiesoft.com/' },
		{ name: 'Get the App', url: 'https://music.raggiesoft.com/app' },
		{ name: 'Age Suitability (13+)', url: 'https://music.raggiesoft.com/app/age-suitability' }
	]);

	// Honest category-by-category breakdown matching Apple App Store Connect's 7-step Age Rating disclosures.
	const CONTENT_DISCLOSURES = [
		{
			category: 'Mature, Emotional & Real-World Survival Themes',
			frequency: 'Infrequent',
			tone: 'amber',
			details:
				'Certain concept albums and liner notes—most notably The Paper Wall ("Static & Silence", including "Curbstone, 4 AM" and "Stewart Street") and Crimson Node—explore serious, emotionally intense fictional storylines about surviving domestic mistreatment, escaping unsafe homes, and finding refuge with supportive siblings and friends. These themes are presented with empathy and dignity, never glorifying harm.'
		},
		{
			category: 'Non-Graphic Realistic Conflict, Fantasy Battles & Weapon Mentions',
			frequency: 'Infrequent (Zero Graphic Gore)',
			tone: 'amber',
			details:
				'Across the 53-album catalog, dramatic lyrics and liner notes occasionally reference emotional or physical survival scars (The Paper Wall), fantastical adventure and spell battles (Mana Canvas — "Runebreaker" and The Arctic Symphony Project — "The Silver Gauntlet of Aethel"), or passing metaphorical lyrics mentioning a sword, blade, or bullet. Prolonged graphic violence, gore, and visual depictions of physical blows or injury are strictly absent from all artwork and Story Cinema™ scenes.'
		},
		{
			category: 'Suspense, Dread & Gothic Storytelling',
			frequency: 'Infrequent',
			tone: 'amber',
			details:
				'Select darkwave and rock-opera releases—such as Fractured Prisms ("1883") and dramatic cross-country escape chapters on The Paper Wall—evoke suspense, atmospheric tension, or emotional dread appropriate for teen and adult album listeners.'
		},
		{
			category: 'Mild Language & Passing Venue Imagery',
			frequency: 'Infrequent (Zero Strong Profanity)',
			tone: 'blue',
			details:
				'Strong profanity and slurs do not appear anywhere in the 777-track catalog. Fewer than twenty rock tracks include mild words such as "hell" or "damn" in lyrics, and a handful of songs or liner notes include brief passing mentions of a smoky music-club booth or celebratory toast without promoting substance abuse.'
		},
		{
			category: 'Sexual Content, Nudity & Dating Features',
			frequency: 'None',
			tone: 'emerald',
			details:
				'RaggieSoft Engine Room contains zero sexual content, zero nudity, zero dating features, and zero romantic virtual companions across every song lyric, album sleeve, liner booklet, and Story Cinema™ illustration.'
		},
		{
			category: 'Social Feeds, Chat, Gambling, Loot Boxes & Advertising',
			frequency: 'None',
			tone: 'emerald',
			details:
				'There are no user-generated content feeds, no public comments, no user-to-user chat or messaging, no real-world location sharing, no unrestricted in-app web browser, no simulated or real gambling, no contests or loot boxes, and zero third-party advertisements.'
		}
	];
</script>

<svelte:head>
	<title>{pageTitle}</title>
	<meta name="description" content={pageDescription} />
	<link rel="canonical" href="https://music.raggiesoft.com/app/age-suitability" />

	<meta property="og:type" content="article" />
	<meta property="og:site_name" content="RaggieSoft Engine Room — Engine Room Records" />
	<meta property="og:url" content="https://music.raggiesoft.com/app/age-suitability" />
	<meta property="og:title" content={pageTitle} />
	<meta property="og:description" content={pageDescription} />
	<meta property="og:image" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta property="og:image:secure_url" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta
		property="og:image:alt"
		content="Age Suitability (13+) & Content Guide — RaggieSoft Engine Room"
	/>
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={pageTitle} />
	<meta name="twitter:description" content={pageDescription} />
	<meta name="twitter:image" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta
		name="twitter:image:alt"
		content="Age Suitability (13+) & Content Guide — RaggieSoft Engine Room"
	/>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html ageBreadcrumbJsonLd}
</svelte:head>

<div class="mx-auto max-w-4xl space-y-8">
	<!-- Breadcrumb Trail -->
	<nav aria-label="Breadcrumb" class="text-xs font-semibold text-slate-400">
		<ol class="flex flex-wrap items-center gap-2">
			<li>
				<a href={resolve('/')} class="transition-colors hover:text-white">Home</a>
			</li>
			<li aria-hidden="true" class="text-slate-600">/</li>
			<li>
				<a href={resolve('/app')} class="transition-colors hover:text-white">Get the App</a>
			</li>
			<li aria-hidden="true" class="text-slate-600">/</li>
			<li aria-current="page" class="text-amber-300">Age Suitability (13+)</li>
		</ol>
	</nav>

	<!-- Top Rating Banner -->
	<section
		aria-labelledby="age-suitability-heading"
		class="rounded-3xl border border-slate-800 bg-slate-900/85 p-6 shadow-2xl sm:p-10"
	>
		<div class="flex flex-col gap-5 sm:flex-row sm:items-center">
			<div
				class="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-amber-400/70 bg-amber-950/50 text-amber-200 shadow-lg"
				aria-label="Rated 13 and older"
			>
				<span class="text-2xl font-black leading-none text-white">13+</span>
				<span class="mt-1 text-[10px] font-extrabold tracking-wider uppercase">Teen+</span>
			</div>

			<div class="space-y-2">
				<span
					class="inline-block rounded-full border border-blue-500/40 bg-blue-950/70 px-3 py-1 text-xs font-extrabold tracking-wider text-blue-300 uppercase"
				>
					Parent, Guardian &amp; Listener Guide
				</span>
				<h1
					id="age-suitability-heading"
					class="text-2xl font-black tracking-tight text-white sm:text-4xl"
				>
					Age Suitability &amp; Content Guide (13+)
				</h1>
				<p class="text-xs text-slate-400 sm:text-sm">
					Applies to <strong>RaggieSoft Engine Room</strong> across iPhone, iPad, Mac, desktop computers,
					and <strong>music.raggiesoft.com</strong> &bull; Last Updated: December 30, 2026
				</p>
			</div>
		</div>

		<p class="mt-6 text-xs leading-relaxed text-slate-300 sm:text-sm">
			<strong>RaggieSoft Engine Room</strong> is a commercial-free music streaming, offline album player,
			and illustrated Story Cinema™ companion app created by <strong>Michael P. Ragsdale</strong>. It
			is rated <strong>13+</strong> for teen and adult listeners and is not directed to children under
			the age of 13. Most of the catalog consists of upbeat 1980s synth-rock, stadium marching-band concert
			recordings, orchestral space-opera suites, and peaceful nocturnal instrumentals, while select rock-opera
			releases explore serious fictional survival themes outlined transparently below.
		</p>
	</section>

	<!-- Category-by-Category Breakdown -->
	<section
		aria-labelledby="content-breakdown-heading"
		class="space-y-5 rounded-3xl border border-slate-800 bg-slate-900/60 p-6 sm:p-10"
	>
		<div class="space-y-1">
			<h2 id="content-breakdown-heading" class="text-lg font-extrabold text-white sm:text-xl">
				1. Content Category Breakdown Across All 53 Releases
			</h2>
			<p class="text-xs leading-relaxed text-slate-400 sm:text-sm">
				Every song lyric, album liner booklet, and Story Cinema™ frame in RaggieSoft Engine Room is
				created first-party under uniform editorial and visual safety standards.
			</p>
		</div>

		<div class="space-y-3.5">
			{#each CONTENT_DISCLOSURES as item (item.category)}
				<article class="rounded-2xl border border-slate-800/90 bg-slate-950/75 p-5 space-y-2">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<h3 class="text-sm font-extrabold text-white sm:text-base">{item.category}</h3>
						<span
							class="rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold uppercase {item.tone ===
							'emerald'
								? 'border-emerald-500/40 bg-emerald-950/70 text-emerald-300'
								: item.tone === 'blue'
									? 'border-blue-500/40 bg-blue-950/70 text-blue-300'
									: 'border-amber-500/40 bg-amber-950/70 text-amber-200'}"
						>
							{item.frequency}
						</span>
					</div>
					<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">{item.details}</p>
				</article>
			{/each}
		</div>
	</section>

	<!-- OS Parental Controls & Zero-Data Family Safety -->
	<section
		aria-labelledby="family-controls-heading"
		class="space-y-4 rounded-3xl border border-slate-800 bg-slate-900/60 p-6 sm:p-10"
	>
		<h2 id="family-controls-heading" class="text-lg font-extrabold text-white sm:text-xl">
			2. Device Parental Controls &amp; Privacy Protection for Teens
		</h2>

		<ul class="ml-5 list-disc space-y-2.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
			<li>
				<strong>Works with Apple Screen Time:</strong> Because RaggieSoft Engine Room declares an honest
				<strong>13+</strong> App Store age rating, parents and guardians using iOS, iPadOS, or macOS
				<strong>Settings &rarr; Screen Time &rarr; Content &amp; Privacy Restrictions</strong> can automatically
				manage access by age threshold across Family Sharing devices.
			</li>
			<li>
				<strong>Zero Accounts, Zero Chat &amp; Zero Tracking:</strong> Listeners are never asked to create
				an account, enter a name, share an email address, or enable location access. There are no strangers
				to message, no public profiles, and no advertising trackers.
			</li>
			<li>
				<strong>Work of Fiction Notice:</strong> All bands, characters, storylines, schools, companies,
				transit systems, and concert venues depicted in RaggieSoft Engine Room are original works of fiction
				created by Michael P. Ragsdale. RaggieSoft, Engine Room Records, and Story Cinema are personal
				brand names of Michael P. Ragsdale.
			</li>
		</ul>

		<div class="flex flex-wrap gap-3 border-t border-slate-800 pt-5">
			<a
				href={resolve('/app')}
				class="inline-flex min-h-10 items-center rounded-xl bg-blue-600 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-blue-500"
			>
				&larr; Back to RaggieSoft Engine Room App Hub
			</a>
			<a
				href={resolve('/privacy')}
				class="inline-flex min-h-10 items-center rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2 text-xs font-bold text-slate-200 transition hover:border-blue-400 hover:text-white"
			>
				Privacy Policy
			</a>
			<a
				href={resolve('/terms')}
				class="inline-flex min-h-10 items-center rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2 text-xs font-bold text-slate-200 transition hover:border-blue-400 hover:text-white"
			>
				Terms &amp; Licensing
			</a>
			<a
				href="https://raggiesoft.com/contact"
				target="_blank"
				rel="noopener noreferrer"
				class="inline-flex min-h-10 items-center rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2 text-xs font-bold text-slate-200 transition hover:border-blue-400 hover:text-white"
			>
				Questions? Contact Michael P. Ragsdale ↗
			</a>
		</div>
	</section>
</div>
