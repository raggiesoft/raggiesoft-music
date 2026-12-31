<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/app/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/app
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS (100-LEVEL GUIDE):
	 *   What is this file?
	 *     This SvelteKit route renders the official app landing hub for
	 *     **RaggieSoft Engine Room** (`https://music.raggiesoft.com/app`) across
	 *     iPhone, iPad, Mac, desktop computers, and instant web streaming.
	 *
	 *   Why does this page exist?
	 *     1. Gives listeners one clean, memorable address (`music.raggiesoft.com/app`)
	 *        to open or download **RaggieSoft Engine Room** on their device.
	 *     2. Keeps the live Apple App Store download button wired to a single
	 *        top-of-file `APP_STORE_URL` constant—so while the native iPhone and
	 *        iPad build completes TestFlight and App Store review, visitors can
	 *        stream immediately in Safari or add **Engine Room** to their Home
	 *        Screen, and the moment the App Store listing goes live, setting
	 *        `APP_STORE_URL` lights up the direct App Store button automatically!
	 *     3. Connects parents, guardians, and listeners directly to the companion
	 *        `13+` Age Suitability & Content Guide (`/app/age-suitability`),
	 *        Privacy Policy (`/privacy`), and Terms & Licensing (`/terms`).
	 *
	 *   Inputs & Outputs:
	 *     - Inputs: `catalogStats` from `#lib/data/musicData.js` and
	 *       `buildBreadcrumbJsonLdScript` from `#lib/seo.js`.
	 *     - Outputs: Semantic accessible HTML5 sections (`<section aria-labelledby>`),
	 *       single `<h1>`, complete OpenGraph (`<= 60` char title, `<= 155` char
	 *       description) + Twitter Card tags, and Schema.org `BreadcrumbList` JSON-LD.
	 * ============================================================================
	 */
	import { resolve } from '$app/paths';
	import { catalogStats } from '#lib/data/musicData.js';
	import { buildBreadcrumbJsonLdScript } from '#lib/seo.js';

	// Set `APP_STORE_URL` to the public `https://apps.apple.com/us/app/...` link
	// once Apple approves the public App Store listing for `com.raggiesoft.EngineRoom`.
	const APP_STORE_URL = '';

	const pageTitle = 'Get the App | RaggieSoft Engine Room';
	const pageDescription =
		'Download or launch RaggieSoft Engine Room across iPhone, iPad, Mac, Windows, and Web for 53 original concept albums, Story Cinema, and offline listening.';

	// Breadcrumb JSON-LD helps search engines display `Home > Get the App` in search results.
	const appBreadcrumbJsonLd = buildBreadcrumbJsonLdScript([
		{ name: 'Home', url: 'https://music.raggiesoft.com/' },
		{ name: 'Get the App', url: 'https://music.raggiesoft.com/app' }
	]);

	// Consumer-friendly highlight cards explaining what makes RaggieSoft Engine Room special.
	const APP_FEATURES = [
		{
			badge: 'Chronological Marathons',
			title: 'Studio Albums by Artist in Story Order',
			body: 'Queue any Engine Room Records band from their debut studio album through their latest release in chronological narrative order—automatically skipping live concerts and compilations for an unbroken studio marathon.'
		},
		{
			badge: 'Widescreen Visuals & Lyrics',
			title: 'Story Cinema™ & Sing-Along Lyrics',
			body: 'Watch illustrated widescreen scenes unfold in lockstep with signature tracks, follow real-time vocal lines, or read chapter backstory and album liner notes right inside Now Playing.'
		},
		{
			badge: 'Road Trips & Flights',
			title: 'Offline Downloads & Quality Choice',
			body: 'Save individual songs, favorite albums, full band discographies, or custom playlists to your device for highway stretches and flights without cell reception, and switch freely between data-saving Standard (128 kbps) and rich High-Quality (320 kbps) audio.'
		},
		{
			badge: 'Private by Design',
			title: 'Zero Ads, Zero Accounts, iCloud Sync',
			body: 'Start listening on cold launch with no sign-up wall and zero advertisements. On iPhone and iPad, your favorite songs, playlists, and playback spot stay in sync privately through your personal iCloud account—plus hands-free Siri voice requests.'
		}
	];
</script>

<svelte:head>
	<title>{pageTitle}</title>
	<meta name="description" content={pageDescription} />
	<link rel="canonical" href="https://music.raggiesoft.com/app" />

	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="RaggieSoft Engine Room — Engine Room Records" />
	<meta property="og:url" content="https://music.raggiesoft.com/app" />
	<meta property="og:title" content={pageTitle} />
	<meta property="og:description" content={pageDescription} />
	<meta property="og:image" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta property="og:image:secure_url" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="RaggieSoft Engine Room — Concept Albums, Sing-Along Lyrics, and Story Cinema" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={pageTitle} />
	<meta name="twitter:description" content={pageDescription} />
	<meta name="twitter:image" content="https://music.raggiesoft.com/og-image.jpg?v=20261231b" />
	<meta name="twitter:image:alt" content="RaggieSoft Engine Room — Concept Albums, Sing-Along Lyrics, and Story Cinema" />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html appBreadcrumbJsonLd}
</svelte:head>

<div class="mx-auto max-w-5xl space-y-8">
	<!-- Breadcrumb Trail -->
	<nav aria-label="Breadcrumb" class="text-xs font-semibold text-slate-400">
		<ol class="flex flex-wrap items-center gap-2">
			<li>
				<a href={resolve('/')} class="transition-colors hover:text-white">Home</a>
			</li>
			<li aria-hidden="true" class="text-slate-600">/</li>
			<li aria-current="page" class="text-blue-300">Get the App</li>
		</ol>
	</nav>

	<!-- Hero Card -->
	<section
		aria-labelledby="app-hub-heading"
		class="rounded-3xl border border-slate-800 bg-slate-900/85 p-6 shadow-2xl sm:p-10"
	>
		<div class="flex flex-col gap-6 sm:flex-row sm:items-center">
			<div
				class="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 shadow-xl sm:h-24 sm:w-24"
			>
				<img
					src="/icons/icon-192.png?v=3"
					alt="RaggieSoft Engine Room App Icon"
					width="96"
					height="96"
					decoding="async"
					class="h-full w-full object-cover"
				/>
			</div>

			<div class="min-w-0 space-y-2.5">
				<div class="flex flex-wrap items-center gap-2">
					<span
						class="inline-block rounded-full border border-blue-500/40 bg-blue-950/70 px-3 py-1 text-xs font-extrabold tracking-wider text-blue-300 uppercase"
					>
						Official Music &amp; Story Cinema App
					</span>
					<a
						href={resolve('/app/age-suitability')}
						class="inline-block rounded-full border border-amber-500/40 bg-amber-950/60 px-3 py-1 text-xs font-extrabold tracking-wider text-amber-200 transition hover:border-amber-400 hover:text-white"
					>
						Rated 13+ &bull; Age Suitability Guide &rarr;
					</a>
				</div>

				<h1 id="app-hub-heading" class="text-3xl font-black tracking-tight text-white sm:text-4xl">
					RaggieSoft Engine Room
				</h1>

				<p class="max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-base">
					Stream all {catalogStats.totalAlbums} original Engine Room Records concept albums, rock operas,
					live stadium concerts, and commercial-free artist radio stations—with synchronized Sing-Along
					Lyrics, widescreen Story Cinema™, and offline road-trip downloads across iPhone, iPad, Mac,
					desktop computers, and the web.
				</p>
			</div>
		</div>

		<!-- Primary Action Row -->
		<div class="mt-7 flex flex-wrap items-center gap-3 border-t border-slate-800/90 pt-6">
			{#if APP_STORE_URL}
				<a
					href={APP_STORE_URL}
					target="_blank"
					rel="noopener noreferrer"
					class="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-blue-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg transition hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
				>
					<span>Download on the App Store</span>
					<span aria-hidden="true">↗</span>
				</a>
			{:else}
				<div
					class="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-blue-500/45 bg-blue-950/60 px-5 py-3 text-xs font-bold text-blue-200 sm:text-sm"
				>
					<span>iPhone &amp; iPad Universal App — TestFlight &amp; App Store Release in Review</span>
				</div>
			{/if}

			<a
				href={resolve('/')}
				class="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-slate-700 bg-slate-800/90 px-5 py-3 text-sm font-bold text-white transition hover:border-blue-400 hover:bg-slate-800"
			>
				<span>Listen Instantly on the Web</span>
				<span aria-hidden="true">&rarr;</span>
			</a>

			<a
				href={resolve('/story-cinema')}
				class="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-rose-500/40 bg-rose-950/40 px-5 py-3 text-sm font-bold text-rose-200 transition hover:border-rose-400 hover:text-white"
			>
				<span>Open Story Cinema™ Theater</span>
			</a>
		</div>
	</section>

	<!-- Platform Cards -->
	<section aria-labelledby="platforms-heading" class="space-y-4">
		<h2 id="platforms-heading" class="text-xl font-extrabold text-white sm:text-2xl">
			Where You Can Listen
		</h2>

		<div class="grid gap-4 md:grid-cols-3">
			<!-- Apple Universal App -->
			<article class="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-3">
				<span
					class="inline-block rounded-full border border-blue-500/35 bg-blue-950/60 px-2.5 py-0.5 text-[11px] font-bold text-blue-300 uppercase"
				>
					iPhone &bull; iPad &bull; Mac
				</span>
				<h3 class="text-lg font-extrabold text-white">Native Apple App (Engine Room)</h3>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					Designed natively for iPhone and iPad with adaptive split-screen iPad Story Cinema™, Lock
					Screen and Control Center audio controls, offline album downloads, private iCloud favorites
					sync, and hands-free Siri voice requests.
				</p>
				{#if APP_STORE_URL}
					<a
						href={APP_STORE_URL}
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex items-center gap-1.5 text-xs font-extrabold text-blue-300 underline hover:text-white sm:text-sm"
					>
						<span>View on the Apple App Store</span>
						<span aria-hidden="true">↗</span>
					</a>
				{:else}
					<p class="text-xs font-semibold text-blue-300">
						Direct App Store link will appear right here as soon as Apple App Review completes.
					</p>
				{/if}
			</article>

			<!-- Instant Web & Home Screen App -->
			<article class="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-3">
				<span
					class="inline-block rounded-full border border-emerald-500/35 bg-emerald-950/60 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 uppercase"
				>
					Available Right Now
				</span>
				<h3 class="text-lg font-extrabold text-white">Web Browser &amp; Home Screen Pin</h3>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					Listen on any phone, tablet, or computer directly at <strong>music.raggiesoft.com</strong>.
					In Safari on iPhone or iPad, tap <strong>Share &rarr; Add to Home Screen</strong> to pin
					<strong>Engine Room</strong> as a full-screen icon anytime.
				</p>
				<a
					href={resolve('/artists')}
					class="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-300 underline hover:text-white sm:text-sm"
				>
					<span>Browse All 8 Engine Room Records Bands &rarr;</span>
				</a>
			</article>

			<!-- Desktop Companion -->
			<article class="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-3">
				<span
					class="inline-block rounded-full border border-indigo-500/35 bg-indigo-950/60 px-2.5 py-0.5 text-[11px] font-bold text-indigo-300 uppercase"
				>
					Desktop Companion
				</span>
				<h3 class="text-lg font-extrabold text-white">RaggieSoft Launcher &amp; Desktop</h3>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					Pair <strong>RaggieSoft Engine Room</strong> with <strong>RaggieSoft Book Reader</strong>
					and <strong>RaggieSoft Backstage</strong> on your desktop computer with media-key controls
					and optional high-quality offline album packs.
				</p>
				<a
					href="https://launcher.raggiesoft.com"
					target="_blank"
					rel="noopener noreferrer"
					class="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-300 underline hover:text-white sm:text-sm"
				>
					<span>Explore RaggieSoft Launcher ↗</span>
				</a>
			</article>
		</div>
	</section>

	<!-- Feature Grid -->
	<section aria-labelledby="features-heading" class="space-y-4">
		<h2 id="features-heading" class="text-xl font-extrabold text-white sm:text-2xl">
			Built for Complete-Album Listeners
		</h2>

		<div class="grid gap-4 sm:grid-cols-2">
			{#each APP_FEATURES as feat (feat.title)}
				<article class="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-2">
					<span class="text-[11px] font-extrabold tracking-wider text-blue-400 uppercase">
						{feat.badge}
					</span>
					<h3 class="text-base font-extrabold text-white sm:text-lg">{feat.title}</h3>
					<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">{feat.body}</p>
				</article>
			{/each}
		</div>
	</section>

	<!-- Family Safety, Privacy & Legal Links -->
	<section
		aria-labelledby="app-trust-heading"
		class="rounded-3xl border border-slate-800 bg-slate-900/75 p-6 sm:p-8"
	>
		<div class="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
			<div class="space-y-1.5">
				<h2 id="app-trust-heading" class="text-lg font-extrabold text-white sm:text-xl">
					Age Suitability (13+), Privacy &amp; Support
				</h2>
				<p class="max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
					Review our transparent parent and listener breakdown of album story themes, zero-tracking
					privacy commitments, and direct contact information for creator Michael P. Ragsdale.
				</p>
			</div>

			<div class="flex flex-wrap gap-2.5">
				<a
					href={resolve('/app/age-suitability')}
					class="inline-flex min-h-10 items-center rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400"
				>
					Age Suitability Guide (13+)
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
					Contact Support ↗
				</a>
			</div>
		</div>
	</section>
</div>
