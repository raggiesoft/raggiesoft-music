<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/terms/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/terms
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * Located at `src/routes/terms/+page.svelte`, this route serves the static
	 * `/terms` page (`build/terms.html`, inheriting `prerender = true` from
	 * `src/routes/+layout.js`).
	 *
	 * WHAT THE USER SEES ON THIS SCREEN:
	 * The complete Terms of Service and Hybrid Licensing Matrix for The Listening
	 * Room and Engine Room Records:
	 * 1. Natural-Person Operator Disclosure & Fictional Entity Separation:
	 *    Separates Michael P. Ragsdale's real-world unincorporated imprints from
	 *    fictional story-world entities (`Engine Room Records, LLC`, `OmniCorp`, etc.).
	 * 2. Hybrid Licensing + Anti-Hijacking / Content ID / ISRC Protection:
	 *    - Source Code: MIT License.
	 *    - Music, Lyrics, Artwork & Lore: CC BY-SA 4.0, Applicable DSP License, or
	 *      Direct Commercial Synchronization License (`corporate.raggiesoft.com`).
	 *    - Anti-Hijacking: Prohibits YouTube Content ID / audio fingerprinting claims,
	 *      unauthorized DSP uploads, PRO claims, and spoofing of US ISRC Prefix `QTAHP`.
	 * 3. Zero Consumer Billing ($0.00 public access) & Fourthwall Merchant-of-Record.
	 * 4. Closed-System Roster, Fictitious Entities Disclaimer, $0.00 Liability Cap,
	 *    Norfolk VA Venue, and git-tracked Public Revision Ledger.
	 * ============================================================================
	 */

	// `resolve('/behind-the-scenes')` builds a safe internal route link.
	import { resolve } from '$app/paths';

	// Builds Schema.org `BreadcrumbList` structured data (`Home -> Terms & Licensing`).
	import { buildBreadcrumbJsonLdScript } from '#lib/seo.js';

	const termsBreadcrumbJsonLd = buildBreadcrumbJsonLdScript([
		{ name: 'Home', url: 'https://music.raggiesoft.com/' },
		{ name: 'Terms & Licensing', url: 'https://music.raggiesoft.com/terms' }
	]);
</script>

<!-- Injects page title, canonical URL, OpenGraph/Twitter social preview cards, and JSON-LD -->
<svelte:head>
	<title>Terms &amp; Licensing | The Listening Room</title>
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

<div class="mx-auto max-w-4xl space-y-8">
	<!-- Header -->
	<section class="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl sm:p-10">
		<span
			class="inline-block rounded-full border border-blue-500/40 bg-blue-950/70 px-3 py-1 text-xs font-extrabold tracking-wider text-blue-300 uppercase"
		>
			Legal &bull; Hybrid Open &amp; Commercial Licensing
		</span>
		<h1 class="mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">
			Terms of Service &amp; Licensing
		</h1>
		<p class="mt-2 font-mono text-xs text-slate-300 sm:text-sm">
			<strong>Effective Date:</strong> March 29, 2026 &bull; <strong>Last Updated:</strong> October 26,
			2026
		</p>
		<p class="mt-1 text-xs text-slate-400 sm:text-sm">
			Governing <strong class="text-slate-200">The Listening Room (music.raggiesoft.com)</strong>
			and all <strong class="text-slate-200">*.raggiesoft.com</strong> properties &bull; Operated by
			<strong class="text-slate-200">Michael P. Ragsdale</strong>
		</p>
	</section>

	<div class="space-y-8 rounded-3xl border border-slate-800 bg-slate-900/60 p-6 sm:p-10">
		<!-- 1. Operator Identity, Unincorporated Imprints & Acceptance -->
		<section class="space-y-3">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">
				1. Operator Identity, Unincorporated Imprints &amp; Acceptance of Terms
			</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				By accessing or using <strong class="text-white">The Listening Room</strong> (<code
					class="font-mono text-blue-300">music.raggiesoft.com</code
				>), <code class="font-mono text-blue-300">raggiesoft.com</code>, any
				<code class="font-mono text-blue-300">*.raggiesoft.com</code> subdomain, or
				<code class="font-mono text-blue-300">michaelpragsdale.com</code> (collectively, the “<strong
					class="text-white">Services</strong
				>”), you agree to be bound by these Terms of Service and Licensing (“<strong
					class="text-white">Terms</strong
				>”). If you do not agree to these Terms, please discontinue use of the Services immediately.
			</p>
			<div
				class="rounded-2xl border border-blue-500/40 bg-slate-950/80 p-5 text-xs leading-relaxed text-slate-300 sm:text-sm"
			>
				<h3 class="text-sm font-extrabold text-blue-300 uppercase">
					Real-World Operator vs. Fictional Worldbuilding Entities
				</h3>
				<p class="mt-2">
					The Services are owned, authored, and operated in the real world by <strong
						class="text-white">Michael P. Ragsdale</strong
					>, a natural person and individual creator residing in the
					<strong class="text-white">Commonwealth of Virginia</strong>, operating under the
					unincorporated creative imprints <strong class="text-white">RaggieSoft</strong>,
					<strong class="text-white">RaggieSoft Media</strong>,
					<strong class="text-white">Engine Room Records</strong> (music imprint), and
					<strong class="text-white">Ocean View Archives</strong> (literary/book publishing imprint)—each
					strictly without “LLC”, “Inc.”, or “Corp.”
				</p>
				<p class="mt-2">
					<strong class="text-white">Important Distinction:</strong> Neither RaggieSoft, RaggieSoft
					Media, Engine Room Records, nor Ocean View Archives is a state-registered limited
					liability company or corporation. Any entity name containing
					<strong class="text-white">“LLC”</strong>,
					<strong class="text-white">“Trust”</strong>,
					<strong class="text-white">“Holdings”</strong>, or
					<strong class="text-white">“Corp”</strong> appearing in album liner notes, narrative
					archives, or corporate lore pages across the Services (including, without limitation,
					<em>Engine Room Records, LLC</em>, <em>The O’Connell Family, LLC</em>,
					<em>The O’Connell Family Revocable Trust</em>, <em>Artists First Management, LLC</em>,
					<em>Stardust Properties, LLC</em>, <em>Stardust Blacksburg, LLC</em>,
					<em>Stardust Strategic Assets, LLC</em>, <em>Pacific Rim Properties, LLC</em>,
					<em>Jessica Miller Center, LLC</em>, <em>Aethelgard Holdings, LLC</em>,
					<em>OmniCorp</em>, and <em>Apex Records</em>) is a
					<strong class="text-white">100% fictitious, in-universe narrative creation</strong> built for
					fictional worldbuilding and is not a real-world legal entity.
				</p>
			</div>
		</section>

		<hr class="border-slate-800" />

		<!-- 2. Intellectual Property, Hybrid Licensing & Anti-Hijacking Protections -->
		<section class="space-y-5" aria-labelledby="licensing-heading">
			<div>
				<h2 id="licensing-heading" class="text-lg font-extrabold text-white sm:text-xl">
					2. Intellectual Property, Hybrid Licensing &amp; Anti-Hijacking Protections
				</h2>
				<p class="mt-1 text-xs text-slate-400 sm:text-sm">
					Michael P. Ragsdale enforces open-source software and shared creative culture for
					community use, alongside direct commercial licensing for monetized productions and strict
					anti-hijacking safeguards for sound recordings and ISRC identifiers.
				</p>
			</div>

			<!-- A. Code: MIT License -->
			<div class="rounded-2xl border border-blue-500/40 bg-slate-950/80 p-5">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<span
						class="rounded-full border border-blue-500/40 bg-blue-950/80 px-2.5 py-0.5 font-mono text-[11px] font-bold text-blue-300 uppercase"
					>
						Code License: MIT
					</span>
					<span class="font-mono text-xs text-slate-400">Software &amp; Web Applications</span>
				</div>
				<h3 class="mt-2.5 text-base font-extrabold text-white">A. Source Code: MIT License</h3>
				<p class="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
					All software and web applications powering The Listening Room are released under the
					<strong class="text-white">MIT License</strong>. You are free to use, copy, modify, merge,
					publish, distribute, sublicense, and/or sell copies of the software, provided you include
					the original copyright notice (<code class="font-mono text-slate-200"
						>Copyright &copy; Michael P. Ragsdale / RaggieSoft Media</code
					>).
				</p>
			</div>

			<!-- B. Content: CC BY-SA 4.0 / DSP / RaggieSoft Media Commercial License -->
			<div class="rounded-2xl border border-emerald-500/40 bg-slate-950/80 p-5">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<span
						class="rounded-full border border-emerald-500/40 bg-emerald-950/80 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300 uppercase"
					>
						Content License: CC BY-SA 4.0 &bull; DSP &bull; Commercial
					</span>
					<span class="font-mono text-xs text-slate-400">Music, Lyrics, Artwork &amp; Lore</span>
				</div>
				<h3 class="mt-2.5 text-base font-extrabold text-white">
					B. Creative Content: CC BY-SA 4.0 (or DSP License / Commercial Clearance)
				</h3>
				<p class="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
					All creative writing, lyrics, liner notes, album artwork, fictional universes (<em
						>The Stardust Engine, Static &amp; Silence, Runebreaker, Knox, Aethel</em
					>), and music hosted on this site are made available under one of three licensing paths:
				</p>
				<ul class="mt-3 space-y-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
					<li class="flex items-start gap-2">
						<span class="mt-0.5 font-bold text-emerald-400">1.</span>
						<span>
							<strong class="text-white"
								>Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0):</strong
							>
							You may share, remix, and adapt the work, provided you give appropriate credit to
							<strong class="text-white"
								>Michael P. Ragsdale (RaggieSoft / Engine Room Records)</strong
							>, provide a link to the license, indicate if changes were made, and distribute any
							derivative works under the same CC BY-SA 4.0 license without adding any technical or
							legal restrictions (such as DRM or automated fingerprinting claims) that prevent
							others from exercising the rights granted by the license.
							<a
								href="https://creativecommons.org/licenses/by-sa/4.0/"
								target="_blank"
								rel="noopener noreferrer"
								class="ml-1 text-emerald-400 underline hover:text-emerald-300"
								>View CC BY-SA 4.0 Deed ↗</a
							>
						</span>
					</li>
					<li class="flex items-start gap-2">
						<span class="mt-0.5 font-bold text-emerald-400">2.</span>
						<span>
							<strong class="text-white">Applicable DSP License:</strong> When you stream or purchase
							Engine Room Records releases on external Digital Service Providers (Spotify, Apple Music,
							Amazon Music, YouTube Music, or Fourthwall), your playback and usage rights are governed
							by that platform’s standard consumer license.
						</span>
					</li>
					<li class="flex items-start gap-2">
						<span class="mt-0.5 font-bold text-emerald-400">3.</span>
						<span>
							<strong class="text-white">Commercial License Cleared by RaggieSoft Media:</strong> If
							you wish to use Engine Room Records music, lyrics, or narrative IP in a commercial
							film, television broadcast, video game, advertisement, or monetized product without CC
							BY-SA 4.0 ShareAlike restrictions, you may obtain a direct non-exclusive commercial
							license in writing from <strong class="text-white">Michael P. Ragsdale</strong>.
						</span>
					</li>
				</ul>
			</div>

			<!-- C. Anti-Hijacking, Content ID & Official ISRC Prefix Protection -->
			<div class="rounded-2xl border border-red-500/40 bg-red-950/20 p-5">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<span
						class="rounded-full border border-red-500/40 bg-red-950/80 px-2.5 py-0.5 font-mono text-[11px] font-bold text-red-300 uppercase"
					>
						Strict Prohibition &bull; ISRC Prefix QTAHP
					</span>
					<span class="font-mono text-xs text-slate-400"
						>Anti-Content-ID &amp; Anti-Fingerprinting</span
					>
				</div>
				<h3 class="mt-2.5 text-base font-extrabold text-white">
					C. Prohibition on Content ID Registration, Audio Fingerprinting &amp; ISRC Hijacking
				</h3>
				<p class="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
					In accordance with Section 3(a)(4) of the Creative Commons BY-SA 4.0 International Public
					License (“No downstream restrictions”), you are <strong class="text-white"
						>strictly prohibited</strong
					>
					from using any sound recording, stem, composition, lyric, or literary work from the Services
					to restrict or interfere with the rights of Michael P. Ragsdale or other licensees. Specifically,
					you <strong class="text-white">MAY NOT</strong>:
				</p>
				<ul
					class="mt-3 list-inside list-disc space-y-2 text-xs leading-relaxed text-slate-300 sm:text-sm"
				>
					<li>
						<strong class="text-white">No Content ID or Automated Rights Fingerprinting:</strong>
						Submit, upload, or register any original or unmodified sound recording (or any trivial re-encoding,
						pitch/tempo shift, loop, or compilation thereof) into
						<strong class="text-white"
							>YouTube Content ID, Meta Rights Manager, TikTok Commercial Music Library / Audible
							Magic, SoundCloud Content Protection, DistroKid / TuneCore / CD Baby audio
							fingerprinting systems</strong
						>, or any similar automated rights-enforcement system.
					</li>
					<li>
						<strong class="text-white">No Unauthorized DSP Distribution or Impersonation:</strong>
						Distribute unmodified recordings to commercial Digital Service Providers (Spotify, Apple Music,
						Amazon Music, Tidal, Deezer, etc.) or claim ownership of any artist profile or band name created
						by Michael P. Ragsdale (including <em>The Stardust Engine</em>,
						<em>Static &amp; Silence</em>, <em>Fractured Prisms</em>, <em>Sainte-Claire</em>,
						<em>Ironwood</em>, <em>Apex Ensemble</em>, or <em>Engine Room Records</em>).
						<strong class="text-white">DistroKid</strong> is the sole authorized commercial DSP distributor
						for Engine Room Records.
					</li>
					<li>
						<strong class="text-white">No PRO or Royalty Society Claims:</strong> Register any recording
						or composition from the Services with any Performing Rights Organization or mechanical/neighboring
						rights collection society (ASCAP, BMI, SESAC, The MLC, SoundExchange, PRS, SOCAN, etc.) as
						your own work.
					</li>
					<li>
						<strong class="text-white"
							>Protection of Official US ISRC Agency Registrant Prefix (<code
								class="font-mono text-red-200">QTAHP</code
							>):</strong
						>
						Registrant Prefix <code class="font-mono text-red-200">QTAHP</code> (<code
							class="font-mono text-red-200">QTAHP2600001</code
						>
						and sequential designations) is officially allocated by the
						<strong class="text-white">US ISRC Agency</strong> (<code
							class="font-mono text-slate-200">usisrc.org</code
						>) exclusively to <strong class="text-white">Michael Ragsdale</strong> (Registrant ID:
						<code class="font-mono text-slate-200">185611</code>). Any unauthorized use, spoofing,
						prepending of country codes (such as
						<code class="font-mono text-slate-200">USQTA...</code>), or re-registration of
						<code class="font-mono text-red-200">QTAHP</code> ISRCs is a material breach of these Terms
						and will be reported to the US ISRC Agency, IFPI, and applicable DSP fraud departments.
					</li>
				</ul>
			</div>

			<!-- D. Direct Link to Commercial Licensing Portal -->
			<div
				class="rounded-2xl border border-amber-500/40 bg-gradient-to-r from-amber-950/30 via-slate-950 to-slate-950 p-5"
			>
				<div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
					<div class="space-y-1">
						<h4 class="text-sm font-extrabold text-amber-300 uppercase">
							Need a Commercial Synchronization or IP License from Michael Ragsdale?
						</h4>
						<p class="text-xs leading-relaxed text-slate-300">
							Visit the official <strong class="text-white"
								>RaggieSoft Media Commercial Licensing Portal</strong
							> for details on written, flat-fee, non-exclusive synchronization clearances for Film &amp;
							TV, Interactive Media, and Broadcast Campaigns.
						</p>
					</div>
					<a
						href="https://corporate.raggiesoft.com/licensing.html"
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex shrink-0 items-center gap-2 rounded-xl border border-amber-500/60 bg-amber-500/20 px-4 py-2.5 text-xs font-extrabold whitespace-nowrap text-amber-200 shadow-md transition-all hover:bg-amber-500/30 hover:text-white"
					>
						<span>Commercial Licensing Portal</span>
						<span aria-hidden="true">↗</span>
					</a>
				</div>
			</div>
		</section>

		<hr class="border-slate-800" />

		<!-- 3. Zero Consumer Billing, E-Commerce (Fourthwall) & Written B2B Sync -->
		<section class="space-y-3">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">
				3. Zero Consumer Billing, E-Commerce (Fourthwall) &amp; Commercial Sync Agreements
			</h2>
			<ul class="list-inside list-disc space-y-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
				<li>
					<strong class="text-white"
						>100% Free Public Web Properties (No Consumer Subscriptions or Direct Billing):</strong
					>
					The Listening Room (<code class="font-mono text-slate-200">music.raggiesoft.com</code>)
					and all <code class="font-mono text-slate-200">*.raggiesoft.com</code> web applications
					are provided <strong class="text-white">100% free of charge ($0.00)</strong> to the public.
					We do not offer paid user accounts, recurring subscriptions, token packs, or direct consumer
					checkout on our servers, and we never collect or store payment card numbers.
				</li>
				<li>
					<strong class="text-white">Merchandise &amp; Digital Storefront (Fourthwall Inc.):</strong
					>
					All physical merchandise and optional direct digital album downloads purchased through
					<code class="font-mono text-slate-200">store.raggiesoft.com</code> are sold and fulfilled
					directly by <strong class="text-white">Fourthwall Inc.</strong>, acting as the independent
					legal <strong class="text-white">Merchant of Record</strong>. Any purchase on
					<code class="font-mono text-slate-200">store.raggiesoft.com</code> is a transaction between
					you and Fourthwall Inc. and is governed by Fourthwall’s Terms of Service, Returns &amp; Refund
					Policy, and Privacy Policy.
				</li>
				<li>
					<strong class="text-white">Written Commercial Synchronization Agreements:</strong>
					Custom B2B commercial synchronization or master-use licenses are negotiated and executed exclusively
					through individual written license agreements and invoices issued by Michael P. Ragsdale via
					<a
						href="https://corporate.raggiesoft.com/licensing.html"
						target="_blank"
						rel="noopener noreferrer"
						class="text-blue-400 underline hover:text-blue-300"
						>corporate.raggiesoft.com/licensing.html</a
					>
					and governed by the payment and refund terms stated in that written agreement.
				</li>
			</ul>
			<div class="flex flex-wrap gap-2.5 pt-2">
				<a
					href="https://store.raggiesoft.com/pages/terms-of-service"
					target="_blank"
					rel="noopener noreferrer"
					class="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700 hover:text-white"
				>
					Fourthwall Store Terms of Service ↗
				</a>
				<a
					href="https://store.raggiesoft.com/pages/returns-faq"
					target="_blank"
					rel="noopener noreferrer"
					class="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700 hover:text-white"
				>
					Fourthwall Returns &amp; FAQ ↗
				</a>
				<a
					href="https://store.raggiesoft.com/contact"
					target="_blank"
					rel="noopener noreferrer"
					class="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700 hover:text-white"
				>
					Fourthwall Store Support ↗
				</a>
			</div>
		</section>

		<hr class="border-slate-800" />

		<!-- 4. Closed-System Roster & Anti-Impersonation Scam Notice -->
		<section class="space-y-2">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">
				4. Closed-System Roster Policy &amp; Anti-Impersonation Notice
			</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				Engine Room Records is a strictly closed private creative imprint; every band and artist on
				the roster is an AI-assisted musical persona written, produced, and directed solely by
				Michael P. Ragsdale. We do not sign external artists, accept unsolicited demos or
				manuscripts, or recruit through unsolicited messages or telegram/chat apps. Any unsolicited
				submissions sent to our domains are automatically deleted unread at the mail transport rule
				level, and no confidential or fiduciary relationship is created by transmitting material to
				us. See <a
					href={resolve('/behind-the-scenes')}
					class="text-blue-400 underline hover:text-blue-300">Behind the Scenes</a
				> for full details on our creative workflow.
			</p>
		</section>

		<hr class="border-slate-800" />

		<!-- 5. Work of Fiction, Fictitious Entities & Dual Timelines Disclaimer -->
		<section class="space-y-2">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">
				5. Work of Fiction, Fictitious Entities &amp; Dual Timelines Disclaimer
			</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				All narrative characters, bands, biographies, universities (including
				<strong class="text-white">Commonwealth Polytechnic Institute / CPI</strong>,
				<strong class="text-white">The Forgers</strong>,
				<strong class="text-white">The Ironheads</strong>,
				<strong class="text-white">The Crucible</strong>,
				<strong class="text-white">Virginia Dominion University / VDU</strong>,
				<strong class="text-white">Piedmont Virginia University / PVU</strong>, and
				<strong class="text-white">Monongahela State University / MSU</strong>), corporations
				(including <strong class="text-white">Engine Room Records, LLC</strong>,
				<strong class="text-white">OmniCorp</strong>,
				<strong class="text-white">Apex Records</strong>,
				<strong class="text-white">Prairie Coachworks</strong>, and
				<strong class="text-white">Sainte-Claire</strong>), transit agencies (<strong
					class="text-white">Blue Ridge Transit</strong
				>), in-universe legal filings, trusts, and events presented across the Services are works of
				creative fiction. Any resemblance to actual persons (living or dead), businesses, academic
				institutions, or events is purely coincidental. Where historical release dates (e.g.,
				1986–2023) appear alongside real-world production dates (2026), the historical dates
				represent the in-universe story timeline, while the real-world production dates represent
				actual creation and publication by Michael P. Ragsdale.
			</p>
		</section>

		<hr class="border-slate-800" />

		<!-- 6. Disclaimer of Warranties, Personal Liability Cap & Indemnification -->
		<section class="space-y-3">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">
				6. Disclaimer of Warranties, Limitation of Personal Liability &amp; Indemnification
			</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				<strong class="text-white">A. “AS IS” AND “AS AVAILABLE” DISCLAIMER:</strong> THE SERVICES,
				SOFTWARE, AUDIO STREAMS, AND ALL CONTENT ARE PROVIDED
				<strong class="text-white">“AS IS”</strong>
				AND <strong class="text-white">“AS AVAILABLE”</strong> WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
				IMPLIED, INCLUDING BUT NOT LIMITED TO IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR
				PURPOSE, TITLE, AND NON-INFRINGEMENT.
			</p>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				<strong class="text-white">B. LIMITATION OF PERSONAL LIABILITY ($0.00 CAP):</strong> TO THE
				MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL
				<strong class="text-white">MICHAEL P. RAGSDALE</strong> (OR HIS UNINCORPORATED CREATIVE
				IMPRINTS <strong class="text-white">RAGGIESOFT</strong>,
				<strong class="text-white">RAGGIESOFT MEDIA</strong>,
				<strong class="text-white">ENGINE ROOM RECORDS</strong>, OR
				<strong class="text-white">OCEAN VIEW ARCHIVES</strong>) BE PERSONALLY LIABLE FOR ANY
				INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, EXEMPLARY, OR PUNITIVE DAMAGES, OR ANY LOSS OF
				PROFITS, REVENUE, DATA, OR GOODWILL, ARISING OUT OF OR RELATED TO YOUR ACCESS TO OR USE OF
				(OR INABILITY TO USE) THE SERVICES OR ANY CONTENT LICENSED UNDER MIT OR CC BY-SA 4.0.
				BECAUSE THE PUBLIC SERVICES ARE PROVIDED FREE OF CHARGE, MICHAEL P. RAGSDALE’S TOTAL
				AGGREGATE PERSONAL LIABILITY FOR ALL CLAIMS ARISING OUT OF OR RELATING TO THESE TERMS OR THE
				SERVICES SHALL NOT EXCEED THE GREATER OF <strong class="text-white">$0.00 USD</strong> OR THE
				ACTUAL AMOUNT OF DIRECT COMMERCIAL LICENSING FEES YOU PAID DIRECTLY TO MICHAEL P. RAGSDALE IN
				THE TWELVE (12) MONTHS IMMEDIATELY PRECEDING THE EVENT GIVING RISE TO THE CLAIM (EXCLUDING ANY
				AMOUNTS PAID TO THIRD-PARTY MERCHANTS OF RECORD SUCH AS FOURTHWALL INC. OR EXTERNAL DSPs).
			</p>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				<strong class="text-white">C. USER INDEMNIFICATION:</strong> You agree to defend, indemnify, and
				hold harmless Michael P. Ragsdale from and against any and all claims, liabilities, damages, losses,
				and expenses (including reasonable attorneys’ fees) arising out of or connected with your breach
				of these Terms, your violation of the CC BY-SA 4.0 or MIT licenses, or any unauthorized Content
				ID, audio fingerprinting, PRO, or ISRC claim submitted by you.
			</p>
		</section>

		<hr class="border-slate-800" />

		<!-- 7. Governing Law, Venue, Severability & Revision Ledger -->
		<section class="space-y-3">
			<h2 class="text-lg font-extrabold text-white sm:text-xl">
				7. Governing Law, Exclusive Venue, Severability &amp; Revision Ledger
			</h2>
			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				These Terms and any dispute or claim arising out of or in connection with them shall be
				governed by and construed in accordance with the laws of the
				<strong class="text-white">Commonwealth of Virginia</strong> and applicable federal laws of
				the United States of America, without regard to conflict-of-law principles. Any legal suit,
				action, or proceeding arising out of or related to these Terms or the Services shall be
				instituted exclusively in the
				<strong class="text-white">state courts located in the City of Norfolk, Virginia</strong>,
				or the
				<strong class="text-white"
					>United States District Court for the Eastern District of Virginia (Norfolk Division)</strong
				>, and you irrevocably submit to the personal jurisdiction and venue of such courts. If any
				provision of these Terms is held invalid or unenforceable, that provision shall be enforced
				to the maximum extent permissible and the remaining provisions shall remain in full force
				and effect.
			</p>
			<div class="rounded-2xl border border-slate-800 bg-slate-950/80 p-4 text-xs text-slate-400">
				<h3 class="font-mono font-bold text-slate-200 uppercase">
					Public Revision Ledger (Git-Tracked)
				</h3>
				<ul class="mt-2 list-inside list-disc space-y-1">
					<li>
						<strong class="text-slate-200">October 26, 2026:</strong> Added explicit natural-person
						operator disclosure (Michael P. Ragsdale vs. fictional in-universe LLCs), anti-hijacking
						prohibitions (Content ID, audio fingerprinting, PRO registration, and US ISRC Agency
						prefix <code class="font-mono text-slate-200">QTAHP</code> protection), zero consumer billing
						disclosure, explicit $0.00 personal liability cap, user indemnification, and hardcoded effective/revision
						dates.
					</li>
					<li>
						<strong class="text-slate-200">March 29, 2026:</strong> Initial publication of the RaggieSoft
						&amp; Engine Room Records Hybrid Licensing Framework (MIT Code License + CC BY-SA 4.0 / DSP
						/ Commercial Sync Content License).
					</li>
				</ul>
			</div>
		</section>
	</div>
</div>
