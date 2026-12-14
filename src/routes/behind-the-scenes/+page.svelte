<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/behind-the-scenes/+page.svelte
	 * URL SERVED: https://music.raggiesoft.com/behind-the-scenes
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW FOR NEW WEB DEVELOPERS:
	 * Because this file is located at `src/routes/behind-the-scenes/+page.svelte`,
	 * SvelteKit automatically serves it at `/behind-the-scenes`! Since there is no
	 * dynamic URL parameter here (no `[brackets]` in the folder name), this page
	 * doesn't even need its own `+page.js`—it inherits `export const prerender = true`
	 * straight from `src/routes/+layout.js` and compiles into static HTML at
	 * `build/behind-the-scenes.html`.
	 *
	 * WHAT THE USER SEES ON THIS SCREEN:
	 * An open, consumer-friendly tour of how Engine Room Records albums are made:
	 * 1. Three-Pillar Creative Workflow:
	 *    - Pillar 01: Michael Ragsdale (Human Writer, Executive Producer & Curator)
	 *    - Pillar 02: Google Antigravity / Gemini (Co-Writer, Arranger & Engineer)
	 *    - Pillar 03: Suno v6 (Commercial-Tier Studio Booth & Vocal Synthesis)
	 * 2. Six-Point Production & Prompt Engineering Philosophy (zero copyrighted
	 *    triggers, phonetic pronunciation cues, diacritical precision like Uluṟu,
	 *    3-tier audio mastering, visual reference sheets, and closed-system policy).
	 * 3. Work of Fiction Disclaimer + MIT / CC BY-SA 4.0 / Commercial Licensing
	 *    callout and social `<ShareSection />`.
	 * ============================================================================
	 */

	// `resolve` generates verified internal links (e.g., `resolve('/terms')`).
	import { resolve } from '$app/paths';

	// `buildBreadcrumbJsonLdScript` returns a `<script type="application/ld+json">`
	// string teaching search engines the page hierarchy (`Home -> Behind the Scenes`).
	import { buildBreadcrumbJsonLdScript } from '#lib/seo.js';

	// Reusable social sharing card displayed at the bottom of the page.
	import ShareSection from '#lib/components/ShareSection.svelte';

	// Concise <= 155-character meta description shared across standard SEO,
	// OpenGraph (`og:description`), and Twitter Card (`twitter:description`) tags.
	const btsDescription =
		'Go behind the scenes of The Listening Room and Engine Room Records to see how Michael P. Ragsdale crafts concept albums, rock operas, lyrics, and lore.';

	// Pre-compute the Schema.org BreadcrumbList JSON-LD tag injected in `<svelte:head>`.
	const btsBreadcrumbJsonLd = buildBreadcrumbJsonLdScript([
		{ name: 'Home', url: 'https://music.raggiesoft.com/' },
		{ name: 'Behind the Scenes', url: 'https://music.raggiesoft.com/behind-the-scenes' }
	]);
</script>

<!--
	`<svelte:head>` injects document-level metadata into `<head>`:
	- `<title>` and `<meta name="description">` for browser tabs & search snippets.
	- Canonical `rel="canonical"` link so search engines know the authoritative URL.
	- `og:*` (Open Graph) & `twitter:*` tags so pasting this URL into Discord,
	  iMessage, Facebook, or Bluesky renders a rich 1200x630 preview card.
	- `{@html btsBreadcrumbJsonLd}` outputs the trusted JSON-LD `<script>` tag
	  literally without escaping `<` and `>` into `&lt;` and `&gt;`.
-->
<svelte:head>
	<title>Behind the Scenes: AI &amp; The Creative Process | The Listening Room</title>
	<meta name="description" content={btsDescription} />
	<link rel="canonical" href="https://music.raggiesoft.com/behind-the-scenes" />

	<!-- Open Graph / Facebook -->
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="The Listening Room — Engine Room Records" />
	<meta property="og:url" content="https://music.raggiesoft.com/behind-the-scenes" />
	<meta property="og:title" content="Behind the Scenes: Creative Process | The Listening Room" />
	<meta property="og:description" content={btsDescription} />
	<meta property="og:image" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta property="og:image:secure_url" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta
		property="og:image:alt"
		content="Behind the Scenes: Creative Process — The Listening Room"
	/>

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:site" content="@RaggieSoft" />
	<meta name="twitter:title" content="Behind the Scenes: Creative Process | The Listening Room" />
	<meta name="twitter:description" content={btsDescription} />
	<meta name="twitter:image" content="https://music.raggiesoft.com/og-image.jpg" />
	<meta
		name="twitter:image:alt"
		content="Behind the Scenes: Creative Process — The Listening Room"
	/>

	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html btsBreadcrumbJsonLd}
</svelte:head>

<div class="space-y-10">
	<!-- ===================================================================== -->
	<!-- 1. HERO HEADER                                                        -->
	<!-- ===================================================================== -->
	<section class="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl sm:p-10">
		<div class="max-w-3xl">
			<span
				class="inline-flex items-center gap-2 rounded-full border border-blue-500/40 bg-blue-950/70 px-3 py-1 text-xs font-extrabold tracking-wider text-blue-300 uppercase"
			>
				Peek Behind the Curtain &bull; AI Transparency
			</span>
			<h1 class="mt-3 text-3xl font-black tracking-tight text-white sm:text-5xl">
				Behind the Scenes: AI &amp; The Creative Process
			</h1>
			<p class="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
				Transparency is our baseline. Every band, concept album, rock opera, and liner note inside
				<strong class="text-white">The Listening Room</strong> and across the
				<strong class="text-white">RaggieSoft Media</strong> universe is the result of a deeply collaborative
				studio workflow between human direction, agentic software engineering, and generative audio synthesis.
				Here is an inside look at how our records are written, engineered, and mastered.
			</p>
		</div>
	</section>

	<!-- ===================================================================== -->
	<!-- 2. THE THREE-PILLAR CREATIVE WORKFLOW                                 -->
	<!-- `aria-labelledby="pillars-heading"` links this `<section>` landmark   -->
	<!-- to its `<h2>` heading so screen-reader users can jump straight to it. -->
	<!-- Responsive CSS Grid: 1 column on mobile, 3 equal columns on `lg:`     -->
	<!-- (`>= 1024px`) viewports (`grid-cols-1 lg:grid-cols-3`).               -->
	<!-- ===================================================================== -->
	<section aria-labelledby="pillars-heading">
		<div class="mb-5">
			<h2 id="pillars-heading" class="text-2xl font-extrabold tracking-tight text-white">
				The Three Pillars of the Studio
			</h2>
			<p class="mt-1 text-xs text-slate-400 sm:text-sm">
				How human lived experience, language modeling, and neural audio synthesis work together on
				every release.
			</p>
		</div>

		<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
			<!-- Pillar 1: The Writer (Human) -->
			<article
				class="flex flex-col justify-between rounded-2xl border border-emerald-500/40 bg-slate-900/75 p-6 shadow-xl"
			>
				<div>
					<div
						class="flex items-center gap-3.5 border-b border-emerald-500/20 pb-4 text-emerald-400"
					>
						<div
							class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-950/70 text-xl font-black"
						>
							01
						</div>
						<div>
							<h3 class="text-lg font-extrabold text-white">The Writer &amp; Producer</h3>
							<p class="text-xs font-semibold text-emerald-300">Michael Ragsdale (Human)</p>
						</div>
					</div>

					<p class="mt-4 text-xs font-extrabold tracking-wider text-emerald-400 uppercase">
						Concept, Lore &amp; Executive Direction
					</p>
					<p class="mt-2 text-sm leading-relaxed text-slate-300">
						The architect of the universe. Every RaggieSoft project starts and ends with human
						intention, emotion, and lived experience—from disability and accessibility
						representation to the forty-year history of Engine Room Records.
					</p>

					<ul class="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
						<li class="flex items-start gap-2">
							<span class="mt-0.5 font-bold text-emerald-400">&#10003;</span>
							<span
								>Develops the overarching narrative timelines, band biographies, and prose for the
								companion novels.</span
							>
						</li>
						<li class="flex items-start gap-2">
							<span class="mt-0.5 font-bold text-emerald-400">&#10003;</span>
							<span
								>Drafts initial lyric concepts, emotional arcs, and era-specific musical direction
								(from 16-bit SPC-700 soundtracks to 1980s AOR stadium rock).</span
							>
						</li>
						<li class="flex items-start gap-2">
							<span class="mt-0.5 font-bold text-emerald-400">&#10003;</span>
							<span
								>Acts as the final executive producer, curator, and editor—auditioning every take
								and approving every master.</span
							>
						</li>
					</ul>
				</div>
			</article>

			<!-- Pillar 2: The Co-Writer (Google Antigravity / Gemini) -->
			<article
				class="flex flex-col justify-between rounded-2xl border border-blue-500/40 bg-slate-900/75 p-6 shadow-xl"
			>
				<div>
					<div class="flex items-center gap-3.5 border-b border-blue-500/20 pb-4 text-blue-400">
						<div
							class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-blue-500/40 bg-blue-950/70 text-xl font-black"
						>
							02
						</div>
						<div>
							<h3 class="text-lg font-extrabold text-white">The Co-Writer &amp; Arranger</h3>
							<p class="text-xs font-semibold text-blue-300">
								Google Antigravity (Powered by Gemini)
							</p>
						</div>
					</div>

					<p class="mt-4 text-xs font-extrabold tracking-wider text-blue-400 uppercase">
						Lyrical Structure &amp; Arrangement Charts
					</p>
					<p class="mt-2 text-sm leading-relaxed text-slate-300">
						The creative co-writer and studio sounding board. Antigravity helps maintain The
						Listening Room experience while collaborating with Michael to structure lyrics and
						studio arrangement roadmaps.
					</p>

					<ul class="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
						<li class="flex items-start gap-2">
							<span class="mt-0.5 font-bold text-blue-400">&#10003;</span>
							<span
								>Maintains this platform’s gapless audio player, synchronized lyrics, Rock Opera
								Radio, and album catalog.</span
							>
						</li>
						<li class="flex items-start gap-2">
							<span class="mt-0.5 font-bold text-blue-400">&#10003;</span>
							<span
								>Polishes lyrical meter, rhyme schemes, and line-by-line duet vocal handoffs.</span
							>
						</li>
						<li class="flex items-start gap-2">
							<span class="mt-0.5 font-bold text-blue-400">&#10003;</span>
							<span
								>Translates musical vision into detailed studio charts with exact BPMs, keys, and
								instrument cues.</span
							>
						</li>
					</ul>
				</div>
			</article>

			<!-- Pillar 3: The Studio (Suno AI) -->
			<article
				class="flex flex-col justify-between rounded-2xl border border-amber-500/40 bg-slate-900/75 p-6 shadow-xl"
			>
				<div>
					<div class="flex items-center gap-3.5 border-b border-amber-500/20 pb-4 text-amber-400">
						<div
							class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-950/70 text-xl font-black"
						>
							03
						</div>
						<div>
							<h3 class="text-lg font-extrabold text-white">The Studio Booth</h3>
							<p class="text-xs font-semibold text-amber-300">Suno v6 (Commercial Audio AI)</p>
						</div>
					</div>

					<p class="mt-4 text-xs font-extrabold tracking-wider text-amber-400 uppercase">
						Session Performance &amp; Vocal Synthesis
					</p>
					<p class="mt-2 text-sm leading-relaxed text-slate-300">
						The session musicians in the booth. Suno takes our finalized lyric sheets, arrangement
						cues, and stylistic parameters to synthesize the vocal and instrumental performances.
					</p>

					<ul class="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
						<li class="flex items-start gap-2">
							<span class="mt-0.5 font-bold text-amber-400">&#10003;</span>
							<span
								>Synthesizes original multi-instrument arrangements, guitar solos, analog synth
								pads, and vocal harmonies.</span
							>
						</li>
						<li class="flex items-start gap-2">
							<span class="mt-0.5 font-bold text-amber-400">&#10003;</span>
							<span
								>Supports Cover &amp; Re-Arrangement workflows—allowing us to evolve an in-universe
								1990 acoustic demo into a full-band 2004 stadium rock anthem.</span
							>
						</li>
						<li class="flex items-start gap-2">
							<span class="mt-0.5 font-bold text-amber-400">&#10003;</span>
							<span
								>Operates under a commercial-tier subscription for full distribution rights
								clearance across global streaming services.</span
							>
						</li>
					</ul>
				</div>
			</article>
		</div>
	</section>

	<!-- ===================================================================== -->
	<!-- 3. PROMPT ENGINEERING & AUDIO MASTERING PHILOSOPHY                    -->
	<!-- ===================================================================== -->
	<section
		aria-labelledby="philosophy-heading"
		class="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 sm:p-10"
	>
		<div class="max-w-3xl">
			<h2 id="philosophy-heading" class="text-2xl font-extrabold tracking-tight text-white">
				The Prompt Engineering &amp; Production Philosophy
			</h2>
			<p class="mt-2 text-xs leading-relaxed text-slate-400 sm:text-sm">
				Producing cohesive concept albums and multi-act rock operas isn’t about pushing a single
				button. It requires a disciplined, repeatable engineering methodology.
			</p>
		</div>

		<div class="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
			<div class="rounded-2xl border border-slate-800/90 bg-slate-950/70 p-5">
				<h3 class="text-sm font-bold text-blue-400">1. Zero Copyrighted Triggers</h3>
				<p class="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
					We never use real-world artist names, band names, or copyrighted song titles in our style
					prompts. Every track is built strictly from acoustic, era, tempo, key, and instrumentation
					descriptors (e.g., <em
						>1980s AOR, polyphonic analog synth brass, gated-reverb snare, 128 BPM, D Major</em
					>) to ensure 100% original sonic output.
				</p>
			</div>

			<div class="rounded-2xl border border-slate-800/90 bg-slate-950/70 p-5">
				<h3 class="text-sm font-bold text-blue-400">2. Phonetic Pronunciation Control</h3>
				<p class="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
					Neural vocal models often misread acronyms or regional Virginia/Appalachian landmarks. In
					our studio prompt sheets, we write custom phonetic spellings (such as
					<em class="font-semibold text-slate-200">“See-Pea-Eye”</em> for Commonwealth Polytechnic Institute)
					while displaying the canonical prose lyrics in The Listening Room.
				</p>
			</div>

			<div class="rounded-2xl border border-slate-800/90 bg-slate-950/70 p-5">
				<h3 class="text-sm font-bold text-blue-400">3. Diacritical &amp; Cultural Precision</h3>
				<p class="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
					We mandate exact typographic representation of proper indigenous and regional names across
					all lyrics and lore. For example, we require the precise Pitjantjatjara spelling
					<strong class="text-white">Uluṟu</strong> (strictly rejecting both the colonial name and
					unaccented spelling), and enforce proper diacritics for locations like
					<strong class="text-white">Québec</strong> and
					<strong class="text-white">Montréal</strong>.
				</p>
			</div>

			<div class="rounded-2xl border border-slate-800/90 bg-slate-950/70 p-5">
				<h3 class="text-sm font-bold text-blue-400">
					4. Multi-Tier Audio Mastering &amp; Why Previews Are 128kbps
				</h3>
				<p class="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
					Every finished master WAV goes through local loudness normalization and three-tier
					encoding: <strong class="text-white">128kbps MP3</strong> for free, low-bandwidth
					discovery streaming right here in The Listening Room;
					<strong class="text-white">V0 MP3/OGG</strong>
					for standard digital downloads; and uncompressed
					<strong class="text-white">24-bit WAV/FLAC</strong> for audiophile archives on Fourthwall and
					global DSPs.
				</p>
			</div>

			<div class="rounded-2xl border border-slate-800/90 bg-slate-950/70 p-5">
				<h3 class="text-sm font-bold text-blue-400">
					5. Visual Blueprinting &amp; Reference Sheets
				</h3>
				<p class="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
					Rather than relying on single-shot text prompts for album covers, we maintain canonical
					character and vehicle reference sheets—ensuring that Ryan’s manual wheelchair, the band’s
					custom 2004 Prairie Coachworks RLFD30 low-floor bus, and each band’s visual identity
					remain consistent from album to album.
				</p>
			</div>

			<div class="rounded-2xl border border-slate-800/90 bg-slate-950/70 p-5">
				<h3 class="text-sm font-bold text-blue-400">
					6. Closed-System Narrative Roster (No Submissions)
				</h3>
				<p class="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
					Engine Room Records is an interconnected fictional universe where every band is an
					in-universe AI Persona created by Michael Ragsdale. Because it is a closed narrative
					project, we do not sign external artists or accept unsolicited demo submissions.
				</p>
			</div>
		</div>

		<!-- Fictitious Universe & Entities Disclaimer Banner -->
		<div
			class="mt-6 rounded-2xl border border-amber-500/40 bg-amber-950/30 p-5 text-xs text-amber-100 sm:text-sm"
			role="note"
			aria-label="Fictitious Universe and Entities Disclaimer"
		>
			<h3 class="text-sm font-extrabold tracking-wide text-amber-300 uppercase">
				Work of Fiction Disclaimer (All Persons, Bands &amp; Institutions Fictitious)
			</h3>
			<p class="mt-1.5 leading-relaxed text-amber-100">
				All bands, musicians, characters, biographies, universities (including
				<strong>Commonwealth Polytechnic Institute / CPI</strong>, <strong>The Forgers</strong>,
				<strong>The Ironheads</strong>, <strong>The Crucible</strong>,
				<strong>Virginia Dominion University / VDU</strong>,
				<strong>Piedmont Virginia University / PVU</strong>, and
				<strong>Monongahela State University / MSU</strong>), corporations (including
				<strong>OmniCorp</strong>, <strong>Apex Records</strong>,
				<strong>Prairie Coachworks</strong>, and <strong>Sainte-Claire</strong>), transit agencies (<strong
					>Blue Ridge Transit</strong
				>), legal contracts, trusts, and historical events depicted across Engine Room Records, The
				Listening Room, and the RaggieSoft universe are entirely works of fiction. Any resemblance
				to actual persons (living or dead), real-world businesses, academic institutions, or events
				is purely coincidental.
			</p>
		</div>
	</section>

	<!-- ===================================================================== -->
	<!-- 4. LICENSING & COMMERCIAL CLEARANCES CALLOUT                          -->
	<!-- ===================================================================== -->
	<section
		aria-labelledby="licensing-overview-heading"
		class="rounded-3xl border border-indigo-500/30 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/40 p-6 shadow-xl sm:p-10"
	>
		<div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
			<div class="max-w-2xl space-y-2">
				<span
					class="inline-block rounded-full border border-indigo-400/40 bg-indigo-950/80 px-3 py-0.5 text-[11px] font-extrabold tracking-wider text-indigo-300 uppercase"
				>
					Open Culture &bull; Commercial Clearances
				</span>
				<h2 id="licensing-overview-heading" class="text-2xl font-extrabold text-white">
					Licensing &amp; Commercial Use
				</h2>
				<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
					Our platform source code is released under the <strong class="text-white"
						>MIT License</strong
					>, and our creative lore, lyrics, and 128kbps web streams are shared under
					<strong class="text-white">CC BY-SA 4.0</strong> (or your applicable streaming service’s
					DSP license). Need a commercial synchronization license or ShareAlike waiver for a film,
					game, or monetized project from <strong class="text-white">Michael Ragsdale</strong>?
				</p>
			</div>

			<div class="flex shrink-0 flex-wrap items-center gap-3">
				<a
					href="https://raggiesoft.com/raggiesoft-media/licensing/commercial"
					target="_blank"
					rel="noopener noreferrer"
					class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-xs font-extrabold text-white shadow-lg shadow-blue-600/30 transition-all hover:bg-blue-500 sm:text-sm"
				>
					<span>Request Commercial License</span>
					<span aria-hidden="true">↗</span>
				</a>

				<a
					href={resolve('/terms')}
					class="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white sm:text-sm"
				>
					Terms &amp; Licensing Details &rarr;
				</a>
			</div>
		</div>
	</section>

	<!-- Share Section -->
	<ShareSection
		title="Behind the Scenes: AI & The Creative Process"
		subtitle="The Listening Room — Engine Room Records"
		description="Peek behind the curtain of The Listening Room to see how human storytelling, Google Antigravity, and Suno v6 collaborate on Engine Room Records."
		url="https://music.raggiesoft.com/behind-the-scenes"
		socialPreview="https://music.raggiesoft.com/og-image.jpg"
	/>
</div>
