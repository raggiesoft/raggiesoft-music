<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/privacy/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/privacy
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * Placed inside `src/routes/privacy/`, this static Svelte component renders
	 * the `/privacy` route (inheriting `prerender = true` from `src/routes/+layout.js`
	 * so SvelteKit compiles `build/privacy.html` at build time).
	 *
	 * WHAT THE USER SEES ON THIS SCREEN:
	 * A clear, readable Privacy Policy explaining how The Listening Room works
	 * without user accounts, login walls, or server-side customer databases:
	 * 1. Natural-Person Operator Identity (Michael P. Ragsdale vs. fictional
	 *    in-universe "LLC" entities).
	 * 2. On-Device Browser Preferences (`localStorage` & Service Worker cache),
	 *    which stay 100% on the listener's own device and can be reset in `/settings`.
	 * 3. Standard Web Server Logs (DigitalOcean), Cloudflare edge protection,
	 *    anonymous aggregate Google Analytics 4 (`G-P9RG9JVYB6`), voluntary
	 *    Microsoft 365 / Bookings correspondence, and Fourthwall Merchant-of-Record
	 *    separation (`store.raggiesoft.com`).
	 * 4. VCDPA / CCPA / GDPR no-sale rights and a git-auditable revision ledger.
	 * ============================================================================
	 */

	// `resolve('/settings')` generates a safe internal link to the Settings page
	// where listeners can clear their locally stored browser preferences.
	import { resolve } from '$app/paths';

	// Generates Schema.org `BreadcrumbList` JSON-LD (`Home -> Privacy Policy`).
	import { buildBreadcrumbJsonLdScript } from '#lib/seo.js';

	// Concise <= 155-char description reused across standard, OpenGraph, and Twitter tags.
	const privacyDescription =
		'Privacy Policy for The Listening Room (music.raggiesoft.com) by Michael P. Ragsdale: zero user accounts, no customer databases, and private settings.';

	const privacyBreadcrumbJsonLd = buildBreadcrumbJsonLdScript([
		{ name: 'Home', url: 'https://music.raggiesoft.com/' },
		{ name: 'Privacy Policy', url: 'https://music.raggiesoft.com/privacy' }
	]);
</script>

<!-- Document `<head>` metadata: title, canonical URL, OpenGraph/Twitter social cards, and JSON-LD -->
<svelte:head>
	<title>Privacy Policy | The Listening Room</title>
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

<!-- Main centered reading column (`max-w-4xl` keeps line lengths comfortable to read) -->
<div class="mx-auto max-w-4xl space-y-8">
	<!-- Header: Hardcoded Effective & Last Updated dates (never auto-generated with `new Date()`) -->
	<section class="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl sm:p-10">
		<span
			class="inline-block rounded-full border border-blue-500/40 bg-blue-950/70 px-3 py-1 text-xs font-extrabold tracking-wider text-blue-300 uppercase"
		>
			Legal &bull; Privacy-First Listening Experience
		</span>
		<h1 class="mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">Privacy Policy</h1>
		<p class="mt-2 font-mono text-xs text-slate-300 sm:text-sm">
			<strong>Effective Date:</strong> March 29, 2026 &bull; <strong>Last Updated:</strong> October 26,
			2026
		</p>
		<p class="mt-1 text-xs text-slate-400 sm:text-sm">
			Effective Across <strong class="text-slate-200">music.raggiesoft.com</strong> &amp; all
			<strong class="text-slate-200">*.raggiesoft.com</strong> Properties &bull; Operated by
			<strong class="text-slate-200">Michael P. Ragsdale</strong>
		</p>
	</section>

	<!-- Policy Sections -->
	<div class="space-y-6 rounded-3xl border border-slate-800 bg-slate-900/60 p-6 sm:p-10">
		<section class="space-y-2">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">
				1. Operator Identity &amp; Account-Free Privacy Design
			</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				Welcome to <strong class="text-white">The Listening Room</strong> (<strong
					class="text-blue-300">music.raggiesoft.com</strong
				>), part of the <strong class="text-white">RaggieSoft.com</strong> network. These web
				properties are owned and operated by
				<strong class="text-white">Michael P. Ragsdale</strong>, a natural person and individual
				creator residing in the
				<strong class="text-white">Commonwealth of Virginia</strong>, operating under the
				unincorporated creative imprints <strong class="text-white">RaggieSoft</strong>,
				<strong class="text-white">RaggieSoft Media</strong>,
				<strong class="text-white">Engine Room Records</strong> (music imprint), and
				<strong class="text-white">Ocean View Archives</strong> (literary/book publishing imprint)—each
				strictly without “LLC”, “Inc.”, or “Corp.” (any “LLC” or “Trust” names appearing in site lore
				are fictitious worldbuilding creations).
			</p>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				The Listening Room and the entire RaggieSoft network are designed to respect your privacy
				without requiring an account: there are no user logins, no registration forms, no password
				lists, no comment sections, and no customer tracking profiles hosted on our servers.
			</p>
		</section>

		<hr class="border-slate-800" />

		<section class="space-y-4">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">
				2. Information Processed &amp; Third-Party Services
			</h2>

			<div class="rounded-2xl border border-slate-800 bg-slate-950/70 p-5">
				<h3 class="text-sm font-bold text-blue-400">
					A. On-Device Preferences &amp; Offline Cache (100% On Your Device)
				</h3>
				<p class="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
					To provide a seamless listening experience without requiring an account, The Listening
					Room saves your preferences directly inside your browser on your own device to remember:
				</p>
				<ul class="mt-2.5 list-inside list-disc space-y-1 text-xs text-slate-300 sm:text-sm">
					<li>
						Your last played track, queue, and timestamp so you can resume where you left off.
					</li>
					<li>
						Your preferred default streaming service (Spotify, Apple Music, Amazon Music, or YouTube
						Music).
					</li>
					<li>Your visual theme, color mode, and accessibility settings.</li>
					<li>Dismissed notification banners so we don’t repeatedly interrupt your session.</li>
				</ul>
				<p class="mt-2 text-xs text-slate-400">
					This information stays strictly inside your own browser and is never transmitted to our
					servers. You can reset or clear it at any time from the <a
						href={resolve('/settings')}
						class="text-blue-400 underline hover:text-blue-300">Settings</a
					> page.
				</p>
			</div>

			<div class="rounded-2xl border border-slate-800 bg-slate-950/70 p-5">
				<h3 class="text-sm font-bold text-blue-400">
					B. Standard Web Server Logs &amp; Media Delivery
				</h3>
				<p class="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
					Our web server and media delivery network (hosted on <strong class="text-white"
						>DigitalOcean</strong
					>) automatically record standard web access log entries when your browser requests a page
					or audio file. These entries include the requesting IP address, requested page or media
					address, response status, referring website, browser type, and timestamp. Server logs are
					used solely for keeping the site running reliably and preventing abuse, are rotated
					automatically, and are never sold or shared with data brokers.
				</p>
			</div>

			<div class="rounded-2xl border border-slate-800 bg-slate-950/70 p-5">
				<h3 class="text-sm font-bold text-blue-400">
					C. Network Security &amp; Abuse Protection (Cloudflare)
				</h3>
				<p class="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
					All traffic to our websites passes through <strong class="text-white"
						>Cloudflare, Inc.</strong
					>
					for network security and reliable delivery. Cloudflare processes basic connection details (including
					IP addresses) to protect the site against automated attacks and malicious scraping, and may
					set strictly necessary security cookies to distinguish human visitors from automated bots.
				</p>
			</div>

			<div class="rounded-2xl border border-slate-800 bg-slate-950/70 p-5">
				<h3 class="text-sm font-bold text-blue-400">
					D. Anonymous Aggregate Traffic Telemetry (Google Analytics 4)
				</h3>
				<p class="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
					Select pages across the RaggieSoft network use
					<strong class="text-white">Google Analytics 4</strong> (Measurement ID:
					<code class="font-mono text-slate-200">G-P9RG9JVYB6</code>) to measure aggregate page
					views, referral sources, and general device categories so we can understand which albums,
					books, and technical articles are most useful to readers. Google Analytics 4 does not log
					or store individual IP addresses and is configured with advertising personalization and
					cross-site remarketing features disabled. You may block Google Analytics at any time using
					browser content blockers, script blockers, or the official Google Analytics Opt-Out
					Browser Add-on without affecting any functionality on our websites.
				</p>
			</div>

			<div class="rounded-2xl border border-slate-800 bg-slate-950/70 p-5">
				<h3 class="text-sm font-bold text-blue-400">
					E. Voluntary Scheduling &amp; Direct Correspondence (Microsoft 365 &amp; Bookings)
				</h3>
				<p class="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
					If you voluntarily send an email to an <code class="font-mono text-slate-200"
						>@raggiesoft.com</code
					>
					or <code class="font-mono text-slate-200">@engineroom-records.com</code> address, or if
					you book a consultation through our embedded
					<strong class="text-white">Microsoft Bookings</strong> page (hosted on
					<strong class="text-white">Microsoft 365</strong>), the contact details and message
					content you provide are processed via Microsoft Corporation’s enterprise cloud
					infrastructure solely to respond to your inquiry or conduct your scheduled meeting.
				</p>
			</div>

			<div class="rounded-2xl border border-blue-500/40 bg-blue-950/25 p-5">
				<h3 class="text-sm font-bold text-blue-300">
					F. E-Commerce &amp; Digital Album Storefront (Fourthwall Inc. — Merchant of Record)
				</h3>
				<p class="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
					Our official digital download and merchandise store at
					<code class="font-mono text-blue-200">store.raggiesoft.com</code> is hosted and operated
					by <strong class="text-white">Fourthwall Inc.</strong>, which acts as the independent
					legal <strong class="text-white">Merchant of Record</strong>. When you purchase a
					High-Quality MP3/OGG archive, Studio Master WAV/FLAC archive, or physical merchandise, you
					transact directly with Fourthwall Inc.
				</p>
				<p class="mt-2 text-xs font-semibold text-white sm:text-sm">
					Michael P. Ragsdale never collects, processes, or stores your credit card number, billing
					address, or payment instrument details on RaggieSoft servers.
				</p>
				<div class="mt-3">
					<a
						href="https://store.raggiesoft.com/pages/privacy-policy"
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/50 bg-blue-950/70 px-3.5 py-2 text-xs font-bold text-blue-200 transition-colors hover:bg-blue-900/80 hover:text-white"
					>
						<span>Read Fourthwall’s Privacy Policy</span>
						<span aria-hidden="true">↗</span>
					</a>
				</div>
			</div>
		</section>

		<hr class="border-slate-800" />

		<section class="space-y-2">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">
				3. External Streaming Services &amp; Third-Party Links
			</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				The Listening Room provides direct links to stream our catalog on external Digital Service
				Providers (Spotify, Apple Music, Amazon Music, and YouTube Music). Once you click an
				external streaming link and leave <code class="font-mono text-slate-200"
					>music.raggiesoft.com</code
				>, your activity on that platform is governed by the privacy policy of that respective
				streaming service.
			</p>
		</section>

		<hr class="border-slate-800" />

		<section class="space-y-2">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">
				4. No Sale of Personal Data &amp; Your Privacy Rights (VCDPA / CCPA / GDPR)
			</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				<strong class="text-white">We Do Not Sell or Share Personal Information:</strong> Michael P.
				Ragsdale does not sell, rent, lease, or trade personal information to third parties or data
				brokers, and does not engage in targeted cross-context behavioral advertising. Because we
				maintain no user account database on our servers, all browser preferences stay on your own
				device, which you can inspect or reset at any time via the
				<a href={resolve('/settings')} class="text-blue-400 underline hover:text-blue-300"
					>Settings</a
				>
				page. If you have voluntarily corresponded with us via email or Microsoft Bookings and wish to
				request access to or deletion of that correspondence under applicable privacy laws (including
				the Virginia Consumer Data Protection Act, CCPA/CPRA, or GDPR), please contact us via the link
				below. The Services are intended for general audiences and are not directed to children under
				the age of 13.
			</p>
		</section>

		<hr class="border-slate-800" />

		<section class="space-y-3">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">5. Contact &amp; Policy Updates</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				If you have questions regarding this Privacy Policy, please reach out to
				<strong class="text-white">Michael P. Ragsdale</strong> via the official channels listed at
				<a
					href="https://raggiesoft.com/contact"
					target="_blank"
					rel="noopener noreferrer"
					class="font-semibold text-blue-400 underline hover:text-blue-300"
					>raggiesoft.com/contact ↗</a
				>.
			</p>
			<div class="rounded-2xl border border-slate-800 bg-slate-950/80 p-4 text-xs text-slate-400">
				<h3 class="font-mono font-bold text-slate-200 uppercase">Policy Revision History</h3>
				<ul class="mt-2 list-inside list-disc space-y-1">
					<li>
						<strong class="text-slate-200">October 26, 2026:</strong> Added explicit natural-person operator
						disclosure (Michael P. Ragsdale vs. fictional in-universe LLCs), account-free privacy summary,
						disclosures for Google Analytics 4, Microsoft 365 / Microsoft Bookings, and VCDPA/CCPA/GDPR
						no-sale rights, and effective/revision dates.
					</li>
					<li>
						<strong class="text-slate-200">March 29, 2026:</strong> Initial publication of the RaggieSoft
						&amp; Engine Room Records Privacy Policy covering on-device preferences, standard server logs,
						Cloudflare security, and Fourthwall Merchant-of-Record separation.
					</li>
				</ul>
			</div>
		</section>
	</div>
</div>
