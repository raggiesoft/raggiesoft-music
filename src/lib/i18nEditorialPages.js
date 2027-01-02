/**
 * @license MIT
 * ============================================================================
 * FILE: src/lib/i18nEditorialPages.js
 * APP:  RaggieSoft Engine Room (https://music.raggiesoft.com)
 * ============================================================================
 * PLAIN-ENGLISH OVERVIEW (100-LEVEL SVELTE 5 GUIDE):
 *   Provides structured canonical `en-US` editorial and legal copy objects for
 *   `/404`, `+error.svelte`, `/behind-the-scenes`, `/privacy`, and `/terms` so
 *   each route template stays clean, readable, and easy to maintain.
 * ============================================================================
 */

// ============================================================================
// 1. `/404` & `+error.svelte` — NOT FOUND & ERROR RECOVERY COPY
// ============================================================================

/**
 * Returns `en-US` copy for `/404` and `+error.svelte`.
 * @param {string} [_rawLocale]
 */
export function getNotFoundCopy(_rawLocale) {
	void _rawLocale;
	return {
		tabTitle: (/** @type {number} */ code) => `Page Not Found (${code}) | RaggieSoft Engine Room`,
		eyebrow: (/** @type {number} */ code) => `Catalog Notice • ${code}`,
		heading404: 'Recording or Page Not Found',
		headingOther: 'Something Went Wrong',
		body404:
			'We could not find that song, album, or page in RaggieSoft Engine Room catalog. Choose a destination below to explore Engine Room Records releases, lyrics, and story lore.',
		returnHome: 'Return Home',
		browseDiscography: 'Browse Full Discography',
		storyPlaylists: 'Story Playlists',
		radioLink: 'Engine Room Radio',
		exploreArtists: 'Explore Engine Room Records Artists'
	};
}

// ============================================================================
// 2. `/behind-the-scenes` — AI & THE CREATIVE PROCESS
// ============================================================================

/**
 * Returns structured `en-US` copy for `/behind-the-scenes`.
 * @param {string} [_rawLocale]
 */
export function getBehindTheScenesCopy(_rawLocale) {
	void _rawLocale;
	return {
		tabTitle: 'Behind the Scenes: AI & The Creative Process | RaggieSoft Engine Room',
		badge: 'Peek Behind the Curtain • AI Transparency',
		h1: 'Behind the Scenes: AI & The Creative Process',
		heroHtml:
			'Transparency is our baseline. Every band, concept album, rock opera, and liner note inside <strong class="text-white">RaggieSoft Engine Room</strong> and across the <strong class="text-white">RaggieSoft Media</strong> universe is the result of a deeply collaborative studio workflow between human direction, agentic software engineering, and generative audio synthesis. Here is an inside look at how our records are written, engineered, and mastered.',
		pillarsHeading: 'The Three Pillars of the Studio',
		pillarsSub:
			'How human lived experience, language modeling, and neural audio synthesis work together on every release.',
		pillars: [
			{
				num: '01',
				title: 'The Writer & Producer',
				sub: 'Michael Ragsdale (Human)',
				kicker: 'Concept, Lore & Executive Direction',
				body: 'The architect of the universe. Every RaggieSoft project starts and ends with human intention, emotion, and lived experience—from disability and accessibility representation to the forty-year history of Engine Room Records.',
				bullets: [
					'Develops the overarching narrative timelines, band biographies, and prose for the companion novels.',
					'Drafts initial lyric concepts, emotional arcs, and era-specific musical direction (from 16-bit console soundtracks to 1980s AOR stadium rock).',
					'Acts as the final executive producer, curator, and editor—auditioning every take and approving every master.'
				]
			},
			{
				num: '02',
				title: 'The Co-Writer & Arranger',
				sub: 'Google Antigravity (Powered by Gemini)',
				kicker: 'Lyrical Structure & Arrangement Charts',
				body: 'The creative co-writer and studio sounding board. Antigravity helps maintain RaggieSoft Engine Room experience while collaborating with Michael to structure lyrics and studio arrangement roadmaps.',
				bullets: [
					'Maintains this platform’s gapless audio player, synchronized lyrics, Rock Opera Radio, and album catalog.',
					'Polishes lyrical meter, rhyme schemes, and line-by-line duet vocal handoffs.',
					'Translates musical vision into detailed studio charts with exact BPMs, keys, and instrument cues.'
				]
			},
			{
				num: '03',
				title: 'The Studio Booth',
				sub: 'Suno v6 (Commercial Audio AI)',
				kicker: 'Session Performance & Vocal Synthesis',
				body: 'The session musicians in the booth. Suno takes our finalized lyric sheets, arrangement cues, and stylistic parameters to synthesize the vocal and instrumental performances.',
				bullets: [
					'Synthesizes original multi-instrument arrangements, guitar solos, analog synth pads, and vocal harmonies.',
					'Supports Cover & Re-Arrangement workflows—allowing us to evolve an in-universe 1990 acoustic demo into a full-band 2004 stadium rock anthem.',
					'Operates under a commercial-tier subscription for full distribution rights clearance across global streaming services.'
				]
			}
		],
		philHeading: 'The Prompt Engineering & Production Philosophy',
		philSub:
			'Producing cohesive concept albums and multi-act rock operas isn’t about pushing a single button. It requires a disciplined, repeatable engineering methodology.',
		philCards: [
			{
				title: '1. Zero Copyrighted Triggers',
				bodyHtml:
					'We never use real-world artist names, band names, or copyrighted song titles in our style prompts. Every track is built strictly from acoustic, era, tempo, key, and instrumentation descriptors (e.g., <em>1980s AOR, polyphonic analog synth brass, gated-reverb snare, 128 BPM, D Major</em>) to ensure 100% original sonic output.'
			},
			{
				title: '2. Phonetic Pronunciation Control',
				bodyHtml:
					'Neural vocal models often misread acronyms or regional Virginia/Appalachian landmarks. In our studio prompt sheets, we write custom phonetic spellings (such as <em class="font-semibold text-slate-200">“See-Pea-Eye”</em> for Commonwealth Polytechnic Institute) while displaying the canonical prose lyrics in RaggieSoft Engine Room.'
			},
			{
				title: '3. Diacritical & Cultural Precision',
				bodyHtml:
					'We mandate exact typographic representation of proper indigenous and regional names across all lyrics and lore. For example, we require the precise Pitjantjatjara spelling <strong class="text-white">Uluṟu</strong> (strictly rejecting both the colonial name and unaccented spelling), and enforce proper diacritics for locations like <strong class="text-white">Québec</strong> and <strong class="text-white">Montréal</strong>.'
			},
			{
				title: '4. Two-Tier Audio Mastering & Open-Sharing Model',
				bodyHtml:
					'Every finished master WAV goes through local loudness normalization and two-tier encoding inspired by Nine Inch Nails’ <em>Ghosts I–IV</em>: <strong class="text-white">128 kbps MP3 Community Editions</strong> (shared freely for streaming, full-album ZIP downloads, and remixing under <strong class="text-white">CC BY-SA 4.0</strong>), paired with <strong class="text-white">All Rights Reserved Collector Studio Masters</strong> (<strong class="text-white">320 kbps High-Quality MP3</strong>, <strong class="text-white">Apple Lossless ALAC</strong>, <strong class="text-white">LAME V0 MP3 / Vorbis Q9 OGG</strong>, and uncompressed <strong class="text-white">24-bit WAV / Lossless FLAC</strong>) plus <strong class="text-white">Story Cinema&trade;</strong> presentations.'
			},
			{
				title: '5. Visual Blueprinting & Reference Sheets',
				bodyHtml:
					'Rather than relying on single-shot text prompts for album covers, we maintain canonical character and vehicle reference sheets—ensuring that Ryan’s manual wheelchair, the band’s custom 2004 Prairie Coachworks RLFD30 low-floor bus, and each band’s visual identity remain consistent from album to album.'
			},
			{
				title: '6. Closed-System Narrative Roster (No Submissions)',
				bodyHtml:
					'Engine Room Records is an interconnected fictional universe where every band is an in-universe AI Persona created by Michael Ragsdale. Because it is a closed narrative project, we do not sign external artists or accept unsolicited demo submissions.'
			}
		],
		fictionAria: 'Fictitious Universe and Entities Disclaimer',
		fictionHeading: 'Work of Fiction Disclaimer (All Persons, Bands & Institutions Fictitious)',
		fictionHtml:
			'All bands, musicians, characters, biographies, universities (including <strong>Commonwealth Polytechnic Institute / CPI</strong>, <strong>The Forgers</strong>, <strong>The Ironheads</strong>, <strong>The Crucible</strong>, <strong>Virginia Dominion University / VDU</strong>, <strong>Piedmont Virginia University / PVU</strong>, and <strong>Monongahela State University / MSU</strong>), corporations (including <strong>OmniCorp</strong>, <strong>Apex Records</strong>, <strong>Prairie Coachworks</strong>, and <strong>Sainte-Claire</strong>), transit agencies (<strong>Blue Ridge Transit</strong>), legal contracts, trusts, and historical events depicted across Engine Room Records, RaggieSoft Engine Room, and the RaggieSoft universe are entirely works of fiction. Any resemblance to actual persons (living or dead), real-world businesses, academic institutions, or events is purely coincidental.',
		licBadge: 'Two-Tier Open & Collector Licensing',
		licHeading: 'Licensing & Commercial Use',
		licBodyHtml:
			'Our platform source code is released under the <strong class="text-white">MIT License</strong>; our written lore, lyrics, studio prompt sheets, and <strong class="text-white">128 kbps MP3 Community Edition</strong> streams/archives are shared freely under <strong class="text-white">CC BY-SA 4.0</strong>; and our <strong class="text-white">320 kbps MP3, Apple Lossless, FLAC, WAV Collector Studio Masters, and Story Cinema&trade; presentations</strong> are <strong class="text-white">All Rights Reserved</strong> Personal-Use Collector Editions. Need a commercial synchronization license or ShareAlike waiver for a film, game, or monetized project from <strong class="text-white">Michael Ragsdale</strong>?',
		licPrimaryBtn: 'Request Commercial License',
		licSecondaryBtn: 'Terms & Licensing Details →',
		shareTitle: 'Behind the Scenes: AI & The Creative Process',
		shareSub: 'RaggieSoft Engine Room — Engine Room Records',
		shareDesc:
			'Peek behind the curtain of RaggieSoft Engine Room to see how human storytelling, Google Antigravity, and Suno v6 collaborate on Engine Room Records.'
	};
}

// ============================================================================
// 3. `/privacy` — PRIVACY POLICY
// ============================================================================

/**
 * Returns structured `en-US` copy for `/privacy`.
 * @param {string} [_rawLocale]
 * @param {string} [settingsHref] - Resolved internal `/settings` URL
 */
export function getPrivacyPageCopy(_rawLocale, settingsHref = '/settings') {
	void _rawLocale;
	return {
		tabTitle: 'Privacy Policy | RaggieSoft Engine Room',
		badge: 'Legal • Privacy-First Listening Experience',
		h1: 'Privacy Policy',
		datesHtml:
			'<strong>Effective Date:</strong> March 29, 2026 &bull; <strong>Last Updated:</strong> October 26, 2026',
		scopeHtml:
			'Effective Across <strong class="text-slate-200">music.raggiesoft.com</strong> &amp; all <strong class="text-slate-200">*.raggiesoft.com</strong> Properties &bull; Operated by <strong class="text-slate-200">Michael P. Ragsdale</strong>',
		s1Title: '1. Operator Identity & Account-Free Privacy Design',
		s1P1Html:
			'Welcome to <strong class="text-white">RaggieSoft Engine Room</strong> (<strong class="text-blue-300">music.raggiesoft.com</strong>), part of the <strong class="text-white">RaggieSoft.com</strong> network. These web properties are owned and operated by <strong class="text-white">Michael P. Ragsdale</strong>, a natural person and individual creator residing in the <strong class="text-white">Commonwealth of Virginia</strong>, publishing under his unincorporated personal creative brand names <strong class="text-white">RaggieSoft</strong>, <strong class="text-white">RaggieSoft Media</strong>, <strong class="text-white">Engine Room Records</strong> (music imprint), and <strong class="text-white">Ocean View Archives</strong> (literary/book publishing imprint)—each strictly without “LLC”, “Inc.”, or “Corp.” (any “LLC” or “Trust” names appearing in site lore are fictitious worldbuilding creations).',
		s1P2: 'RaggieSoft Engine Room and the entire RaggieSoft network are designed to respect your privacy without requiring an account: there are no user logins, no registration forms, no password lists, no comment sections, and no customer tracking profiles hosted on our servers.',
		s2Title: '2. Information Processed & Third-Party Services',
		cardATitle: 'A. On-Device Preferences & Offline Cache (100% On Your Device)',
		cardAIntro:
			'To provide a seamless listening experience without requiring an account, RaggieSoft Engine Room saves your preferences directly inside your browser on your own device to remember:',
		cardABullets: [
			'Your last played track, queue, and timestamp so you can resume where you left off.',
			'Your preferred default streaming service (Spotify, Apple Music, Amazon Music, or YouTube Music).',
			'Your visual theme, color mode, and reading comfort settings.',
			'Dismissed notification banners so we don’t repeatedly interrupt your session.'
		],
		cardAFooterHtml: `This information stays strictly inside your own browser and is never transmitted to our servers. You can reset or clear it at any time from the <a href="${settingsHref}" class="text-blue-400 underline hover:text-blue-300">Settings</a> page.`,
		cardBTitle: 'B. Standard Web Server Logs & Media Delivery',
		cardBBodyHtml:
			'Our web server and media delivery network (hosted on <strong class="text-white">DigitalOcean</strong>) automatically record standard web access log entries when your browser requests a page or audio file. These entries include the requesting IP address, requested page or media address, response status, referring website, browser type, and timestamp. Server logs are used solely for keeping the site running reliably and preventing abuse, are rotated automatically, and are never sold or shared with data brokers.',
		cardCTitle: 'C. Network Security & Abuse Protection (Cloudflare)',
		cardCBodyHtml:
			'All traffic to our websites passes through <strong class="text-white">Cloudflare, Inc.</strong> for network security and reliable delivery. Cloudflare processes basic connection details (including IP addresses) to protect the site against automated attacks and malicious scraping, and may set strictly necessary security cookies to distinguish human visitors from automated bots.',
		cardDTitle: 'D. Anonymous Aggregate Traffic Telemetry (Google Analytics 4)',
		cardDBodyHtml:
			'Select pages across the RaggieSoft network use <strong class="text-white">Google Analytics 4</strong> (Measurement ID: <code class="font-mono text-slate-200">G-P9RG9JVYB6</code>) to measure aggregate page views, referral sources, and general device categories so we can understand which albums, books, and technical articles are most useful to readers. Google Analytics 4 does not log or store individual IP addresses and is configured with advertising personalization and cross-site remarketing features disabled. You may block Google Analytics at any time using browser content blockers, script blockers, or the official Google Analytics Opt-Out Browser Add-on without affecting any functionality on our websites.',
		cardETitle: 'E. Voluntary Scheduling & Direct Correspondence (Microsoft 365 & Bookings)',
		cardEBodyHtml:
			'If you voluntarily send an email to an <code class="font-mono text-slate-200">@raggiesoft.com</code> or <code class="font-mono text-slate-200">@engineroom-records.com</code> address (direct email correspondence is provided in English / <code>en-US</code> only), or if you book a consultation through our embedded <strong class="text-white">Microsoft Bookings</strong> page (hosted on <strong class="text-white">Microsoft 365</strong>), the contact details and message content you provide are processed via Microsoft Corporation’s enterprise cloud infrastructure solely to respond to your inquiry or conduct your scheduled meeting.',
		cardFTitle: 'F. E-Commerce & Digital Album Storefront (Fourthwall Inc. — Merchant of Record)',
		cardFP1Html:
			'Our official digital download and merchandise store at <code class="font-mono text-blue-200">store.raggiesoft.com</code> is hosted and operated by <strong class="text-white">Fourthwall Inc.</strong>, which acts as the independent legal <strong class="text-white">Merchant of Record</strong>. When you purchase a High-Quality MP3/OGG archive, Studio Master WAV/FLAC archive, or physical merchandise, you transact directly with Fourthwall Inc.',
		cardFP2:
			'Michael P. Ragsdale never collects, processes, or stores your credit card number, billing address, or payment instrument details on RaggieSoft servers.',
		cardFBtn: 'Read Fourthwall’s Privacy Policy',
		s3Title: '3. External Streaming Services & Third-Party Links',
		s3BodyHtml:
			'RaggieSoft Engine Room provides direct links to stream our catalog on external Digital Service Providers (Spotify, Apple Music, Amazon Music, and YouTube Music). Once you click an external streaming link and leave <code class="font-mono text-slate-200">music.raggiesoft.com</code>, your activity on that platform is governed by the privacy policy of that respective streaming service.',
		s4Title: '4. No Sale of Personal Data & Your Privacy Rights (VCDPA / CCPA / GDPR)',
		s4BodyHtml: `<strong class="text-white">We Do Not Sell or Share Personal Information:</strong> Michael P. Ragsdale does not sell, rent, lease, or trade personal information to third parties or data brokers, and does not engage in targeted cross-context behavioral advertising. Because we maintain no user account database on our servers, all browser preferences stay on your own device, which you can inspect or reset at any time via the <a href="${settingsHref}" class="text-blue-400 underline hover:text-blue-300">Settings</a> page. If you have voluntarily corresponded with us via email or Microsoft Bookings and wish to request access to or deletion of that correspondence under applicable privacy laws (including the Virginia Consumer Data Protection Act, CCPA/CPRA, or GDPR), please contact us via the link below. The Services are intended for general audiences and are not directed to children under the age of 13.`,
		s5Title: '5. Contact & Policy Updates',
		s5BodyHtml:
			'If you have questions regarding this Privacy Policy, please reach out to <strong class="text-white">Michael P. Ragsdale</strong> via the official channels listed at <a href="https://raggiesoft.com/contact" target="_blank" rel="noopener noreferrer" class="font-semibold text-blue-400 underline hover:text-blue-300">raggiesoft.com/contact ↗</a>.',
		revHeading: 'Policy Revision History',
		revItemsHtml: [
			'<strong class="text-slate-200">October 26, 2026:</strong> Added explicit natural-person operator disclosure (Michael P. Ragsdale vs. fictional in-universe LLCs), account-free privacy summary, disclosures for Google Analytics 4, Microsoft 365 / Microsoft Bookings, and VCDPA/CCPA/GDPR no-sale rights, and effective/revision dates.',
			'<strong class="text-slate-200">March 29, 2026:</strong> Initial publication of the RaggieSoft &amp; Engine Room Records Privacy Policy covering on-device preferences, standard server logs, Cloudflare security, and Fourthwall Merchant-of-Record separation.'
		]
	};
}

// ============================================================================
// 4. `/terms` — TERMS OF SERVICE & HYBRID LICENSING
// ============================================================================

/**
 * Returns structured `en-US` copy for `/terms`.
 * @param {string} [_rawLocale]
 * @param {string} [btsHref] - Resolved internal `/behind-the-scenes` URL
 */
export function getTermsPageCopy(_rawLocale, btsHref = '/behind-the-scenes') {
	void _rawLocale;
	return {
		tabTitle: 'Terms & Licensing | RaggieSoft Engine Room',
		badge: 'Legal • Two-Tier Open & Collector Licensing',
		h1: 'Terms of Service & Licensing',
		datesHtml:
			'<strong>Effective Date:</strong> March 29, 2026 &bull; <strong>Last Updated:</strong> January 2, 2027',
		scopeHtml:
			'Governing <strong class="text-slate-200">RaggieSoft Engine Room (music.raggiesoft.com)</strong> and all <strong class="text-slate-200">*.raggiesoft.com</strong> properties &bull; Operated by <strong class="text-slate-200">Michael P. Ragsdale</strong>',
		s1Title: '1. Operator Identity, Unincorporated Imprints & Acceptance of Terms',
		s1IntroHtml:
			'By accessing or using <strong class="text-white">RaggieSoft Engine Room</strong> (<code class="font-mono text-blue-300">music.raggiesoft.com</code>), <code class="font-mono text-blue-300">raggiesoft.com</code>, any <code class="font-mono text-blue-300">*.raggiesoft.com</code> subdomain, or <code class="font-mono text-blue-300">michaelpragsdale.com</code> (collectively, the “<strong class="text-white">Services</strong>”), you agree to be bound by these Terms of Service and Licensing (“<strong class="text-white">Terms</strong>”). If you do not agree to these Terms, please discontinue use of the Services immediately.',
		s1BoxTitle: 'Real-World Operator vs. Fictional Worldbuilding Entities',
		s1BoxP1Html:
			'The Services are owned, authored, and operated in the real world by <strong class="text-white">Michael P. Ragsdale</strong>, a natural person and individual creator residing in the <strong class="text-white">Commonwealth of Virginia</strong>, publishing under his unincorporated personal creative brand names <strong class="text-white">RaggieSoft</strong>, <strong class="text-white">RaggieSoft Media</strong>, <strong class="text-white">Engine Room Records</strong> (music imprint), and <strong class="text-white">Ocean View Archives</strong> (literary/book publishing imprint)—each strictly without “LLC”, “Inc.”, or “Corp.”',
		s1BoxP2Html:
			'<strong class="text-white">Important Distinction:</strong> Neither RaggieSoft, RaggieSoft Media, Engine Room Records, nor Ocean View Archives is a state-registered limited liability company or corporation. Any entity name containing <strong class="text-white">“LLC”</strong>, <strong class="text-white">“Trust”</strong>, <strong class="text-white">“Holdings”</strong>, or <strong class="text-white">“Corp”</strong> appearing in album liner notes, narrative archives, or corporate lore pages across the Services (including, without limitation, <em>Engine Room Records, LLC</em>, <em>The O’Connell Family, LLC</em>, <em>The O’Connell Family Revocable Trust</em>, <em>Artists First Management, LLC</em>, <em>Stardust Properties, LLC</em>, <em>Stardust Blacksburg, LLC</em>, <em>Stardust Strategic Assets, LLC</em>, <em>Pacific Rim Properties, LLC</em>, <em>Jessica Miller Center, LLC</em>, <em>Aethelgard Holdings, LLC</em>, <em>OmniCorp</em>, and <em>Apex Records</em>) is a <strong class="text-white">100% fictitious, in-universe narrative creation</strong> built for fictional worldbuilding and is not a real-world legal entity.',
		s2Title: '2. Intellectual Property, Hybrid Licensing & Anti-Hijacking Protections',
		s2Sub:
			'Michael P. Ragsdale enforces open-source software and shared creative culture for community use, alongside direct commercial licensing for monetized productions and strict anti-hijacking safeguards for sound recordings and ISRC identifiers.',
		licABadge: 'Code License: MIT',
		licAScope: 'Software & Web Applications',
		licATitle: 'A. Source Code: MIT License',
		licABodyHtml:
			'All software and web applications powering RaggieSoft Engine Room are released under the <strong class="text-white">MIT License</strong>. You are free to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the software, provided you include the original copyright notice (<code class="font-mono text-slate-200">Copyright &copy; Michael P. Ragsdale / RaggieSoft Media</code>).',
		licBBadge: 'Two-Tier Music & Story Cinema™ License',
		licBScope: '128 kbps MP3 & Lyrics (CC BY-SA 4.0) • Studio Masters & Story Cinema™ (All Rights Reserved)',
		licBTitle: 'B. Two-Tier Creative & Audio Licensing (Community CC BY-SA 4.0 vs. Collector Studio Masters)',
		licBIntroHtml:
			'Inspired by Nine Inch Nails’ <em>Ghosts I–IV</em> open-sharing model, Engine Room Records separates open community sharing from high-resolution Collector Studio Masters across four clear legal tiers:',
		licBItemsHtml: [
			'<strong class="text-white">Tier A — 128 kbps MP3 Community Edition, Lyrics &amp; Written Lore (CC BY-SA 4.0):</strong> Human-authored song lyrics, liner notes, <code class="font-mono text-slate-200">/suno-prompts/</code> recreation sheets, literary novels, and <strong class="text-white">128 kbps MP3</strong> audio streams and <code class="font-mono text-slate-200">*-free-archive.zip</code> downloads (<code class="font-mono text-slate-200">web-mp3/</code>) are licensed under <strong class="text-white">Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)</strong>. You are free and encouraged to listen to, share, and remix the 128 kbps MP3 Community Edition and lyrics, provided you credit <strong class="text-white">Michael P. Ragsdale / Engine Room Records</strong> and share derivative works under CC BY-SA 4.0 without adding DRM or automated fingerprinting claims. <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" class="ml-1 text-emerald-400 underline hover:text-emerald-300">View CC BY-SA 4.0 Deed ↗</a>',
			'<strong class="text-white">Tier B — Collector Studio Masters &amp; Story Cinema&trade; (All Rights Reserved — Personal Use Only):</strong> All higher-bitrate and lossless studio audio encodings (<strong class="text-white">320 kbps MP3, LAME V0 MP3, Vorbis Q9 OGG, Apple Lossless ALAC .m4a, Lossless FLAC, and Broadcast Wave Studio Master WAV</strong>), all paid Collector Vault archives, and all <strong class="text-white">Story Cinema&trade;</strong> presentations, editions, and visual scene plates are <strong class="text-white">Copyright &copy; Michael P. Ragsdale (Engine Room Records) — All Rights Reserved</strong>. Collector unlocks purchased via Apple App Store In-App Purchases or <code class="font-mono text-slate-200">store.raggiesoft.com</code> grant a permanent personal-use collector license; public redistribution, file-sharing, mirroring, or torrenting of Tier B audio masters or Story Cinema&trade; visuals is strictly prohibited.',
			'<strong class="text-white">External DSP Streaming License:</strong> When you stream Engine Room Records releases on external Digital Service Providers (Spotify, Apple Music, Amazon Music, YouTube Music, Pandora, or Qobuz), playback is governed by that platform’s standard consumer streaming terms.',
			'<strong class="text-white">Direct Commercial Non-Exclusive Sync License:</strong> Filmmakers, game studios, podcasters, advertisers, and commercial productions requiring high-resolution studio masters or an exemption from CC BY-SA 4.0 ShareAlike copyleft obligations may obtain a direct written commercial synchronization license from <strong class="text-white">Michael P. Ragsdale</strong>.'
		],
		licCBadge: 'Strict Prohibition • ISRC Prefix QTAHP',
		licCScope: 'Anti-Content-ID & Anti-Fingerprinting',
		licCTitle: 'C. Prohibition on Content ID Registration, Audio Fingerprinting & ISRC Hijacking',
		licCIntroHtml:
			'In accordance with Section 3(a)(4) of the Creative Commons BY-SA 4.0 International Public License (“No downstream restrictions”), you are <strong class="text-white">strictly prohibited</strong> from using any sound recording, stem, composition, lyric, or literary work from the Services to restrict or interfere with the rights of Michael P. Ragsdale or other licensees. Specifically, you <strong class="text-white">MAY NOT</strong>:',
		licCBulletsHtml: [
			'<strong class="text-white">No Content ID or Automated Rights Fingerprinting:</strong> Submit, upload, or register any original or unmodified sound recording (or any trivial re-encoding, pitch/tempo shift, loop, or compilation thereof) into <strong class="text-white">YouTube Content ID, Meta Rights Manager, TikTok Commercial Music Library / Audible Magic, SoundCloud Content Protection, DistroKid / TuneCore / CD Baby audio fingerprinting systems</strong>, or any similar automated rights-enforcement system.',
			'<strong class="text-white">No Unauthorized DSP Distribution or Impersonation:</strong> Distribute unmodified recordings to commercial Digital Service Providers (Spotify, Apple Music, Amazon Music, Tidal, Deezer, etc.) or claim ownership of any artist profile or band name created by Michael P. Ragsdale (including <em>The Stardust Engine</em>, <em>Static &amp; Silence</em>, <em>Fractured Prisms</em>, <em>Sainte-Claire</em>, <em>Ironwood</em>, <em>Apex Ensemble</em>, or <em>Engine Room Records</em>). <strong class="text-white">DistroKid</strong> is the sole authorized commercial DSP distributor for Engine Room Records.',
			'<strong class="text-white">No PRO or Royalty Society Claims:</strong> Register any recording or composition from the Services with any Performing Rights Organization or mechanical/neighboring rights collection society (ASCAP, BMI, SESAC, The MLC, SoundExchange, PRS, SOCAN, etc.) as your own work.',
			'<strong class="text-white">Protection of Official US ISRC Agency Registrant Prefix (<code class="font-mono text-red-200">QTAHP</code>):</strong> Registrant Prefix <code class="font-mono text-red-200">QTAHP</code> (<code class="font-mono text-red-200">QTAHP2600001</code> and sequential designations) is officially allocated by the <strong class="text-white">US ISRC Agency</strong> (<code class="font-mono text-slate-200">usisrc.org</code>) exclusively to <strong class="text-white">Michael Ragsdale</strong> (Registrant ID: <code class="font-mono text-slate-200">185611</code>). Any unauthorized use, spoofing, prepending of country codes (such as <code class="font-mono text-slate-200">USQTA...</code>), or re-registration of <code class="font-mono text-red-200">QTAHP</code> ISRCs is a material breach of these Terms and will be reported to the US ISRC Agency, IFPI, and applicable DSP fraud departments.'
		],
		licDTitle: 'Need a Commercial Synchronization or IP License from Michael Ragsdale?',
		licDBodyHtml:
			'Visit the official <strong class="text-white">RaggieSoft Media Commercial Licensing Portal</strong> for details on written, flat-fee, non-exclusive synchronization clearances for Film &amp; TV, Interactive Media, and Broadcast Campaigns.',
		licDBtn: 'Commercial Licensing Portal',
		s3Title: '3. Free 128 kbps Web Tier, Merchants of Record (Fourthwall & Apple) & Commercial Sync',
		s3BulletsHtml: [
			'<strong class="text-white">Free Account-Free 128 kbps Community Access (Zero Payment Data on RaggieSoft Servers):</strong> Streaming 128 kbps MP3 tracks, reading synchronized lyrics, and downloading 128 kbps MP3 Community Archives on <code class="font-mono text-slate-200">music.raggiesoft.com</code> are provided free of charge (<strong class="text-white">$0.00</strong>) with no login required. Michael P. Ragsdale never collects or stores payment card numbers on RaggieSoft servers.',
			'<strong class="text-white">Web Storefront &amp; Collector Vault Downloads (Fourthwall Inc. — Merchant of Record):</strong> Physical merchandise and Collector Studio Master digital album vaults (<code class="font-mono text-slate-200">FLAC</code>, <code class="font-mono text-slate-200">Apple Lossless</code>, <code class="font-mono text-slate-200">WAV</code>, and <code class="font-mono text-slate-200">V0 MP3/OGG</code>) purchased through <code class="font-mono text-slate-200">store.raggiesoft.com</code> are sold and fulfilled directly by <strong class="text-white">Fourthwall Inc.</strong> as the independent legal <strong class="text-white">Merchant of Record</strong> under Fourthwall’s Terms of Service, Returns Policy, and Privacy Policy. Optional native In-App Purchases and Subscriptions inside the Apple App Store apps are processed directly by <strong class="text-white">Apple Inc.</strong> under Apple Media Services Terms.',
			'<strong class="text-white">Written Commercial Synchronization Agreements:</strong> Custom B2B commercial synchronization or master-use licenses are negotiated and executed exclusively through individual written license agreements and invoices issued by Michael P. Ragsdale via <a href="https://raggiesoft.com/raggiesoft-media/licensing/commercial" target="_blank" rel="noopener noreferrer" class="text-blue-400 underline hover:text-blue-300">raggiesoft.com/raggiesoft-media/licensing/commercial</a>.'
		],
		fwTermsBtn: 'Fourthwall Store Terms of Service ↗',
		fwReturnsBtn: 'Fourthwall Returns & FAQ ↗',
		fwSupportBtn: 'Fourthwall Store Support ↗',
		s4Title: '4. Closed-System Roster Policy & Anti-Impersonation Notice',
		s4BodyHtml: `Engine Room Records is a strictly closed private creative imprint; every band and artist on the roster is an AI-assisted musical persona written, produced, and directed solely by Michael P. Ragsdale. We do not sign external artists, accept unsolicited demos or manuscripts, or recruit through unsolicited messages or chat apps. Any unsolicited submissions sent to our domains are automatically deleted unread at the mail transport rule level, and no confidential or fiduciary relationship is created by transmitting material to us. See <a href="${btsHref}" class="text-blue-400 underline hover:text-blue-300">Behind the Scenes</a> for full details on our creative workflow.`,
		s5Title: '5. Work of Fiction, Fictitious Entities & Dual Timelines Disclaimer',
		s5BodyHtml:
			'All narrative characters, bands, biographies, universities (including <strong class="text-white">Commonwealth Polytechnic Institute / CPI</strong>, <strong class="text-white">The Forgers</strong>, <strong class="text-white">The Ironheads</strong>, <strong class="text-white">The Crucible</strong>, <strong class="text-white">Virginia Dominion University / VDU</strong>, <strong class="text-white">Piedmont Virginia University / PVU</strong>, and <strong class="text-white">Monongahela State University / MSU</strong>), corporations (including <strong class="text-white">Engine Room Records, LLC</strong>, <strong class="text-white">OmniCorp</strong>, <strong class="text-white">Apex Records</strong>, <strong class="text-white">Prairie Coachworks</strong>, and <strong class="text-white">Sainte-Claire</strong>), transit agencies (<strong class="text-white">Blue Ridge Transit</strong>), in-universe legal filings, trusts, and events presented across the Services are works of creative fiction. Any resemblance to actual persons (living or dead), businesses, academic institutions, or events is purely coincidental. Where historical release dates (e.g., 1986–2023) appear alongside real-world production dates (2026), the historical dates represent the in-universe story timeline, while the real-world production dates represent actual creation and publication by Michael P. Ragsdale.',
		s6Title: '6. Disclaimer of Warranties, Limitation of Personal Liability & Indemnification',
		s6P1Html:
			'<strong class="text-white">A. “AS IS” AND “AS AVAILABLE” DISCLAIMER:</strong> THE SERVICES, SOFTWARE, AUDIO STREAMS, AND ALL CONTENT ARE PROVIDED <strong class="text-white">“AS IS”</strong> AND <strong class="text-white">“AS AVAILABLE”</strong> WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, TITLE, AND NON-INFRINGEMENT.',
		s6P2Html:
			'<strong class="text-white">B. LIMITATION OF PERSONAL LIABILITY ($0.00 CAP):</strong> TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL <strong class="text-white">MICHAEL P. RAGSDALE</strong> (OR HIS UNINCORPORATED PERSONAL CREATIVE BRANDS <strong class="text-white">RAGGIESOFT</strong>, <strong class="text-white">RAGGIESOFT MEDIA</strong>, <strong class="text-white">ENGINE ROOM RECORDS</strong>, OR <strong class="text-white">OCEAN VIEW ARCHIVES</strong>) BE PERSONALLY LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, EXEMPLARY, OR PUNITIVE DAMAGES, OR ANY LOSS OF PROFITS, REVENUE, DATA, OR GOODWILL, ARISING OUT OF OR RELATED TO YOUR ACCESS TO OR USE OF (OR INABILITY TO USE) THE SERVICES OR ANY CONTENT LICENSED UNDER MIT OR CC BY-SA 4.0. BECAUSE THE PUBLIC SERVICES ARE PROVIDED FREE OF CHARGE, MICHAEL P. RAGSDALE’S TOTAL AGGREGATE PERSONAL LIABILITY FOR ALL CLAIMS ARISING OUT OF OR RELATING TO THESE TERMS OR THE SERVICES SHALL NOT EXCEED THE GREATER OF <strong class="text-white">$0.00 USD</strong> OR THE ACTUAL AMOUNT OF DIRECT COMMERCIAL LICENSING FEES YOU PAID DIRECTLY TO MICHAEL P. RAGSDALE IN THE TWELVE (12) MONTHS IMMEDIATELY PRECEDING THE EVENT GIVING RISE TO THE CLAIM (EXCLUDING ANY AMOUNTS PAID TO THIRD-PARTY MERCHANTS OF RECORD SUCH AS FOURTHWALL INC. OR EXTERNAL DSPs).',
		s6P3Html:
			'<strong class="text-white">C. USER INDEMNIFICATION:</strong> You agree to defend, indemnify, and hold harmless Michael P. Ragsdale from and against any and all claims, liabilities, damages, losses, and expenses (including reasonable attorneys’ fees) arising out of or connected with your breach of these Terms, your violation of the CC BY-SA 4.0 or MIT licenses, or any unauthorized Content ID, audio fingerprinting, PRO, or ISRC claim submitted by you.',
		s7Title: '7. Governing Law, Exclusive Venue, Severability & Revision Ledger',
		s7BodyHtml:
			'These Terms and any dispute or claim arising out of or in connection with them shall be governed by and construed in accordance with the laws of the <strong class="text-white">Commonwealth of Virginia</strong> and applicable federal laws of the United States of America, without regard to conflict-of-law principles. Any legal suit, action, or proceeding arising out of or related to these Terms or the Services shall be instituted exclusively in the <strong class="text-white">state courts located in the City of Norfolk, Virginia</strong>, or the <strong class="text-white">United States District Court for the Eastern District of Virginia (Norfolk Division)</strong>, and you irrevocably submit to the personal jurisdiction and venue of such courts. If any provision of these Terms is held invalid or unenforceable, that provision shall be enforced to the maximum extent permissible and the remaining provisions shall remain in full force and effect.',
		revHeading: 'Public Revision Ledger (Git-Tracked)',
		revItemsHtml: [
			'<strong class="text-slate-200">January 2, 2027:</strong> Formalized the Two-Tier <em>Ghosts</em>-style Creative &amp; Audio Licensing Framework: <strong>128 kbps MP3 Community Editions</strong> (<code class="font-mono text-slate-200">web-mp3/</code>), human-authored lyrics, liner notes, and <code class="font-mono text-slate-200">/suno-prompts/</code> sheets remain open under <strong>CC BY-SA 4.0</strong>, while all higher-bitrate and lossless studio audio masters (<strong>320 kbps MP3, LAME V0 MP3, Vorbis Q9 OGG, Apple Lossless ALAC, Lossless FLAC, and BWF Studio Master WAV</strong>) and <strong>Story Cinema&trade;</strong> presentations are governed by an <strong>All Rights Reserved Personal-Use Collector License</strong>.',
			'<strong class="text-slate-200">October 26, 2026:</strong> Added explicit natural-person operator disclosure (Michael P. Ragsdale vs. fictional in-universe LLCs), anti-hijacking prohibitions (Content ID, audio fingerprinting, PRO registration, and US ISRC Agency prefix <code class="font-mono text-slate-200">QTAHP</code> protection), zero consumer billing disclosure, explicit $0.00 personal liability cap, user indemnification, and hardcoded effective/revision dates.',
			'<strong class="text-slate-200">March 29, 2026:</strong> Initial publication of the RaggieSoft &amp; Engine Room Records Hybrid Licensing Framework (MIT Code License + CC BY-SA 4.0 / DSP / Commercial Sync Content License).'
		]
	};
}
