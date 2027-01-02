/**
 * @license MIT
 * ============================================================================
 * FILE: src/lib/i18nGlobalBanners.js
 * APP:  RaggieSoft Engine Room (https://music.raggiesoft.com)
 * ============================================================================
 * PLAIN-ENGLISH OVERVIEW (100-LEVEL SVELTE 5 GUIDE):
 *   Centralizes the canonical `en-US` copy and rich inline HTML templates for
 *   RaggieSoft Engine Room's Dual Timelines disclosure banner, Global Footer,
 *   Fictitious Universe notice, and shared route callouts across Home,
 *   Discography, Artist, Album, Song, Playlists, Radio, and Player.
 * ============================================================================
 */

const GLOBAL_BANNER_COPY_EN_US = {
	dualHeader: '⏱️ Dual Timelines Disclaimer (In-Universe Lore Era vs. 2026 Real-World Release)',
	dspVerifyAll: 'DSP Verification & Official Catalog Registry ↗',
	dspVerifyArtistAlbum: (/** @type {string} */ a, /** @type {string} */ b) =>
		`DSP Verification (${a} — ${b}) ↗`,
	dspVerifyArtist: (/** @type {string} */ a) => `DSP Verification (${a}) ↗`,
	officialRegistry: 'Official Catalog Registry ↗',
	behindTheScenesLink: 'Behind the Scenes →',
	dualBodyAlbumHtml: (
		/** @type {string} */ artist,
		/** @type {string} */ album,
		/** @type {string} */ loreDate,
		/** @type {string} */ realDate
	) =>
		`<strong>${artist}</strong> and the historical release date for <em>${album}</em> (${loreDate}) represent <strong>in-universe story dates</strong> within the fictional RaggieSoft literary universe. In the real world, <strong>100% of all sound recordings, lyrics, and arrangements on this release are original ${realDate} studio creations</strong> written, produced, and owned by <strong>Michael P. Ragsdale</strong> under his real-world creative imprint <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; DSP Operations Contact: <code>dsp.operations@engineroom-records.com</code>).`,
	dualBodyArtistHtml: (/** @type {string} */ artist) =>
		`<strong>${artist}</strong> and all historical release dates across their discography represent <strong>in-universe story dates</strong> within the fictional RaggieSoft literary universe. In the real world, <strong>100% of all sound recordings, lyrics, and arrangements are original 2026 studio creations</strong> written, produced, and owned by <strong>Michael P. Ragsdale</strong> under his real-world creative imprint <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; DSP Operations Contact: <code>dsp.operations@engineroom-records.com</code>).`,
	dualBodyCatalogHtml:
		'All bands and historical release dates across this catalog (spanning <strong>1976–2016</strong>) represent <strong>in-universe story dates</strong> within the fictional RaggieSoft literary universe. In the real world, <strong>100% of all sound recordings, lyrics, and arrangements are original 2026 studio creations</strong> written, produced, and owned by <strong>Michael P. Ragsdale</strong> under his real-world creative imprint <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; DSP Operations Contact: <code>dsp.operations@engineroom-records.com</code>).',
	footerDivision: 'A Division of RaggieSoft Media',
	footerCodeLabel: 'Code:',
	footerContentLabel: '128 kbps MP3 & Lyrics:',
	footerOrDsp: '• Studio Masters (320k / Lossless) & Story Cinema™: All Rights Reserved (Personal Collector / DSP, or',
	footerCommercialLink: 'Commercial Sync License ↗',
	footerFictionLabel: 'Fictitious Disclaimer:',
	footerFictionBody:
		'All bands, characters, universities (including Commonwealth Polytechnic Institute / CPI, The Forgers, The Ironheads, The Crucible, Virginia Dominion University / VDU, Piedmont Virginia University / PVU, and Monongahela State University / MSU), corporations (including OmniCorp, Apex Records, Prairie Coachworks, and Sainte-Claire), transit agencies (Blue Ridge Transit), legal contracts, and historical events depicted on this site are works of fiction. Any resemblance to actual persons, living or dead, businesses, institutions, or events is purely coincidental.',
	homeAboutSummaryLabel: 'About Engine Room Records:',
	homeAboutSummaryText:
		'Creative fiction universe by Michael P. Ragsdale • Dual Story & 2026 Release Timelines • Closed system (no outside submissions)',
	homeTransparencyHtml:
		'<strong class="text-slate-200">Transparency &amp; Dual Timelines:</strong> Engine Room Records is a multimedia storytelling and music project within the RaggieSoft universe. Music is produced under a commercial Suno license with story lore, characters, and lyrics directed and co-written by Michael P. Ragsdale. Each album displays both its in-universe <strong class="text-slate-200">Narrative Era</strong> (1978–2017) and its real-world <strong class="text-slate-200">Actual Release Date</strong> (2026+) on streaming platforms.',
	homeClosedHtml:
		'<strong class="text-slate-200">Closed System (No Submissions Accepted):</strong> Engine Room Records does not sign outside artists. Unsolicited demos or material submissions are automatically deleted unread.',
	homeMemoriamLink: 'In Memoriam: Sir Patrick Stewart ↗',
	discographySubheadHtml:
		'Sequenced by in-universe story timeline. Stream in Lossless/High-Res on your favorite app to support <strong class="text-slate-200">Michael Ragsdale</strong> &amp; <strong class="text-slate-200">Engine Room Records</strong>, or enjoy free previews right here.',
	playlistsHeroHtml:
		"Experience curated multi-album narrative arcs—starting with The Stardust Engine's five-song twin saga, <strong class=" +
		'"text-white">Before the Distance: The Story of John &amp; Erin</strong>—or craft and share your own custom playlists from anywhere in the Engine Room Records catalog.',
	radioHeroHtml: (/** @type {boolean} */ isHq) =>
		`A continuous, commercial-free ${isHq ? 'Studio-Quality' : '128 kbps MP3'} broadcast spanning the entire <strong class="text-white">Engine Room Records</strong> vault. Standalone studio and live tracks are shuffled freely, while <strong class="text-amber-300">Rock Operas</strong> and multi-album <strong class="text-amber-300">Rock Opera Series</strong> (like <em>Guiding Stars → Static &amp; Silence Book 1 &amp; Book 2</em> and <em>The Eleventh Child Book 1 &amp; Book 2</em>) remain glued together in unbroken narrative sequence.`,
	artistProvenanceHtml: (/** @type {string} */ artist, /** @type {string} */ years) =>
		`<strong class="text-amber-300">Creative Provenance:</strong> ${artist} is a fictional band within the RaggieSoft story universe (narrative timeline: ${years}). All sound recordings, lyrics, and creative direction are original 2026 works by <a href="https://michaelpragsdale.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline hover:text-white">Michael P. Ragsdale</a> under <a href="https://engineroom.raggiesoft.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline hover:text-white">Engine Room Records</a>.`,
	albumFreeStreamingHtml: (/** @type {string | null | undefined} */ freeArchiveUrl) =>
		`<strong class="text-white">CC BY-SA 4.0 Free 128 kbps Streaming &amp; Downloads:</strong> Every finished song streams free in <strong>128 kbps MP3</strong> alongside synchronized Sing-Along Lyrics, and you can download ${freeArchiveUrl ? `the <a href="${freeArchiveUrl}" download target="_blank" rel="noopener noreferrer" class="font-bold text-emerald-300 underline decoration-emerald-400/60 hover:text-white">free 128 kbps MP3 Album Archive (.zip)</a> at no charge` : '128 kbps MP3 tracks'} under our <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" class="font-semibold text-blue-300 underline decoration-blue-400/60 hover:text-white">Creative Commons BY-SA 4.0 License</a>. Upgrade to <strong>320 kbps High-Quality MP3</strong>, <strong>Apple Lossless</strong>, and <strong>Story Cinema&trade;</strong> anytime with an Album Vault edition.`,
	songDualChronologyHtml: (
		/** @type {string} */ artist,
		/** @type {string | number} */ storyYear,
		/** @type {string} */ realYear
	) =>
		`<strong class="text-slate-200">Dual Chronology Note:</strong> ${artist} is a fictional band within the RaggieSoft story universe (${storyYear} narrative setting). This commercial sound recording and its lyrics were produced and published in the real world in ${realYear} by Michael P. Ragsdale under Engine Room Records.`,
	songStoryFallbackHtml: (
		/** @type {string} */ songTitle,
		/** @type {string} */ posStr,
		/** @type {string} */ albumHref,
		/** @type {string} */ albumTitle,
		/** @type {string} */ eraDate,
		/** @type {string} */ artistHref,
		/** @type {string} */ artistName,
		/** @type {string} */ albumDesc
	) =>
		`<strong>${songTitle}</strong> appears as ${posStr} on <a href="${albumHref}" class="font-semibold text-blue-300 underline hover:text-white">${albumTitle}</a> (${eraDate} narrative era) by <a href="${artistHref}" class="font-semibold text-blue-300 underline hover:text-white">${artistName}</a>. ${albumDesc}`,
	playlistGatewayHtml: (/** @type {boolean} */ isStardust) =>
		isStardust
			? 'Listen to this playlist alongside the full novel on the dedicated <strong>Ocean View Archives</strong> book reader, and explore deep-dive band history, timelines, and lore dossiers on the official <strong>The Stardust Engine</strong> archive.'
			: 'Listen to this playlist alongside the connected novel on the dedicated <strong>Ocean View Archives</strong> book reader and RaggieSoft story archives.',
	radioOperaCompanionHtml:
		'Hear the music the way it was designed to unfold — and read the stories that inspired it on <a href="https://books.raggiesoft.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline decoration-amber-400/50 hover:text-white">Ocean View Archives (Book Reader)</a> and the <a href="https://raggiesoft.com/raggiesoft-media/library" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline decoration-amber-400/50 hover:text-white">RaggieSoft Media Library</a>.',
	playerFreeStreamingTitle: 'RaggieSoft Engine Room • Free 128 kbps Streaming:',
	playerFreeStreamingBodyHtml:
		'Songs stream free in <strong>128 kbps MP3</strong> alongside synchronized lyrics and liner notes under <strong>CC BY-SA 4.0</strong> by <strong class="text-slate-200">Michael Ragsdale</strong> &amp; <strong class="text-slate-200">Engine Room Records</strong>.',
	playerSupportNudgeBodyHtml:
		'Free <strong class="text-white">128 kbps MP3 Community Edition</strong> streams and downloads stay open for everyone under <strong>CC BY-SA 4.0</strong>! Unlocking <strong>320 kbps High-Quality MP3</strong>, <strong>Apple Lossless</strong>, and <strong>Story Cinema&trade;</strong> directly supports <strong class="text-white">Michael Ragsdale</strong> &amp; <strong class="text-white">Engine Room Records</strong>.'
};

/**
 * Returns canonical `en-US` copy for global layout banners, footer disclaimers,
 * and shared route hero/callout paragraphs.
 *
 * @param {string} [_rawLocale]
 */
export function getGlobalBannerCopy(_rawLocale) {
	void _rawLocale;
	return GLOBAL_BANNER_COPY_EN_US;
}
