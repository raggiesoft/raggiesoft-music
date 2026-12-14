/**
 * @license MIT
 * ============================================================================
 * FILE: src/lib/i18nGlobalBanners.js
 * APP:  The Listening Room (https://music.raggiesoft.com)
 * ============================================================================
 * PLAIN-ENGLISH OVERVIEW (100-LEVEL MULTILINGUAL SVELTE 5 GUIDE):
 *   Why couldn't a simple word-by-word DOM text-walker translate the top Dual
 *   Timelines banner, the Global Footer, or the rich hero & callout paragraphs
 *   across Home, Discography, Artist, Album, Song, Playlists, Radio, and Player?
 *     In HTML, a sentence containing `<strong>`, `<em>`, `<code>`, and `<a>`
 *     tags is split into 6–10 tiny text fragments in the DOM tree, and word
 *     order changes completely across languages like German, Latin, Czech,
 *     French, and Valdauràn!
 *
 *   This module provides complete, grammatically natural 9-language structured
 *   copy functions (`getGlobalBannerCopy(locale)`) for all global banners,
 *   hero intros, rich multi-element callouts, and legal disclosures across:
 *     `en-us`, `x-valdauran`, `fr-ca`, `en-gb`, `en-ca`, `de`, `fr`, `cs`, `la`.
 * ============================================================================
 */

/**
 * Resolves the canonical key among the 9 supported locales.
 * @param {string} raw
 * @returns {'en-us' | 'x-valdauran' | 'fr-ca' | 'en-gb' | 'en-ca' | 'de' | 'fr' | 'cs' | 'la'}
 */
function normLoc(raw) {
	const c = String(raw || 'en-us')
		.trim()
		.toLowerCase();
	if (
		c === 'x-valdauran' ||
		c === 'fr-ca' ||
		c === 'en-gb' ||
		c === 'en-ca' ||
		c === 'de' ||
		c === 'fr' ||
		c === 'cs' ||
		c === 'la'
	) {
		return c;
	}
	return 'en-us';
}

/**
 * Returns localized copy for global layout banners, footer disclaimers, and
 * rich multi-tag route hero & callout paragraphs.
 *
 * @param {string} rawLocale
 */
export function getGlobalBannerCopy(rawLocale) {
	const loc = normLoc(rawLocale);

	if (loc === 'x-valdauran') {
		return {
			dualHeader: '⏱️ Mencion de Dobla Cronologia (Epòca del Rècit vs. Sortida Reala 2026)',
			dspVerifyAll: 'Verificacion DSP e Registre Oficial del Catalòg ↗',
			dspVerifyArtistAlbum: (/** @type {string} */ a, /** @type {string} */ b) =>
				`Verificacion DSP (${a} — ${b}) ↗`,
			dspVerifyArtist: (/** @type {string} */ a) => `Verificacion DSP (${a}) ↗`,
			officialRegistry: 'Registre Oficial del Catalòg ↗',
			behindTheScenesLink: 'Rèire-scèna →',
			dualBodyAlbumHtml: (
				/** @type {string} */ artist,
				/** @type {string} */ album,
				/** @type {string} */ loreDate,
				/** @type {string} */ realDate
			) =>
				`<strong>${artist}</strong> e la data istorica de sortida per <em>${album}</em> (${loreDate}) representan de <strong>datas narrativas intèrnas</strong> dins l’univèrs literari fictiu de RaggieSoft. Dins lo mond real, <strong>100 % dels enregistraments sonòrs, de las parolas e dels adobaments d’aquesta edicion son de creacions originalas d’estúdio de ${realDate}</strong> escrichas, produchas e possedidas per <strong>Michael P. Ragsdale</strong> jos sa marca creativa reala <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; Contacte Operacions DSP : <code>dsp.operations@engineroom-records.com</code>).`,
			dualBodyArtistHtml: (/** @type {string} */ artist) =>
				`<strong>${artist}</strong> e totas las datas istoricas de sortida de sa discografia representan de <strong>datas narrativas intèrnas</strong> dins l’univèrs literari fictiu de RaggieSoft. Dins lo mond real, <strong>100 % dels enregistraments sonòrs, de las parolas e dels adobaments son de creacions originalas d’estúdio de 2026</strong> escrichas, produchas e possedidas per <strong>Michael P. Ragsdale</strong> jos sa marca creativa reala <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; Contacte Operacions DSP : <code>dsp.operations@engineroom-records.com</code>).`,
			dualBodyCatalogHtml:
				'Totes los grops e totas las datas istoricas de sortida d’aqueste catalòg (de <strong>1976 a 2016</strong>) representan de <strong>datas narrativas intèrnas</strong> dins l’univèrs literari fictiu de RaggieSoft. Dins lo mond real, <strong>100 % dels enregistraments sonòrs, de las parolas e dels adobaments son de creacions originalas d’estúdio de 2026</strong> escrichas, produchas e possedidas per <strong>Michael P. Ragsdale</strong> jos sa marca creativa reala <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; Contacte Operacions DSP : <code>dsp.operations@engineroom-records.com</code>).',
			footerDivision: 'Una division de RaggieSoft Media',
			footerCodeLabel: 'Còde :',
			footerContentLabel: 'Contengut creatiu e musica :',
			footerOrDsp: '(o licéncia de plataforma aplicabla, o',
			footerCommercialLink:
				'Licéncia comerciala acordada per Michael Ragsdale / RaggieSoft Media ↗',
			footerFictionLabel: 'Mencion d’òbra de ficcion :',
			footerFictionBody:
				'Totes los grops, personatges, universitats (inclusent Commonwealth Polytechnic Institute / CPI, The Forgers, The Ironheads, The Crucible, Virginia Dominion University / VDU, Piedmont Virginia University / PVU e Monongahela State University / MSU), societats (inclusent OmniCorp, Apex Records, Prairie Coachworks e Sainte-Claire), malhums de transpòrt (Blue Ridge Transit), contractes e eveniments istorics presentats sus aqueste site son d’òbras de ficcion. Tota semblança amb de personas realas, vivas o defuntas, d’entrepresas, d’institucions o d’eveniments es purament fortuïta.',
			homeAboutSummaryLabel: 'A prepaus d’Engine Room Records :',
			homeAboutSummaryText:
				'Univèrs de ficcion creativa per Michael P. Ragsdale • Dobla cronologia narrativa e sortida 2026 • Sistèma tancat (cap de somission extèrna)',
			homeTransparencyHtml:
				'<strong class="text-slate-200">Transparéncia e dobla cronologia :</strong> Engine Room Records es un projècte multimèdia de rècit e de musica dins l’univèrs RaggieSoft. La musica es producha jos licéncia comerciala Suno amb d’istòrias, de personatges e de parolas dirigits e coescrichs per Michael P. Ragsdale. Cada album aficha tant son <strong class="text-slate-200">Epòca narrativa</strong> intèrna (1978–2017) coma sa <strong class="text-slate-200">Data reala de sortida</strong> (2026+) sus las plataformas d’escota.',
			homeClosedHtml:
				'<strong class="text-slate-200">Sistèma tancat (cap de somission acceptada) :</strong> Engine Room Records signa pas cap d’artista extèrne. Las maquetas o somissions non sollicitadas son automaticament suprimidas sens lectura.',
			homeMemoriamLink: 'In Memoriam : Sir Patrick Stewart ↗',
			discographySubheadHtml:
				'Classat segon la cronologia intèrna del rècit. Escotatz en nauta qualitat sus vòstra aplicacion preferida per sosténer <strong class="text-slate-200">Michael Ragsdale</strong> e <strong class="text-slate-200">Engine Room Records</strong>, o gaudissètz de l’escota gratuita dirèctament aicí.',
			playlistsHeroHtml:
				'Descobrissètz d’arcs narratius multi-albums — a començar per la saga bessona en cinc cançons de The Stardust Engine, <strong class="text-white">Before the Distance: The Story of John &amp; Erin</strong> — o creatz e partatjatz vòstras pròprias listas personalizadas dins tot lo catalòg d’Engine Room Records.',
			radioHeroHtml: (/** @type {boolean} */ isHq) =>
				`Una difusion continua e sens publicitat en ${isHq ? 'Nauta Qualitat (320 kbps)' : 'Economia de donadas (128 kbps)'} a travèrs tot lo catalòg d’<strong class="text-white">Engine Room Records</strong>. Las cançons d’estúdio e en concèrt son mescladas liurament, mentre que los <strong class="text-amber-300">Opèras Rock</strong> e las <strong class="text-amber-300">Sèrias d’Opèras Rock</strong> multi-albums (coma <em>Guiding Stars → Static &amp; Silence Book 1 &amp; Book 2</em> e <em>The Eleventh Child Book 1 &amp; Book 2</em>) demòran ligats dins lor òrdre narratiu complet.`,
			artistProvenanceHtml: (/** @type {string} */ artist, /** @type {string} */ years) =>
				`<strong class="text-amber-300">Origina creativa :</strong> ${artist} es un grop fictiu de l’univèrs narratiu de RaggieSoft (cronologia fictiva : ${years}). Totes los enregistraments sonòrs, las parolas e la direccion creativa son de trabalhs originals de 2026 per <a href="https://michaelpragsdale.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline hover:text-white">Michael P. Ragsdale</a> jos <a href="https://engineroom.raggiesoft.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline hover:text-white">Engine Room Records</a>.`,
			albumFreeStreamingHtml: (/** @type {string | null | undefined} */ freeArchiveUrl) =>
				`<strong class="text-white">Escota e telecargaments gratuits CC BY-SA 4.0 :</strong> Lo lector integrat difusa gratuitament en <strong>Nauta Qualitat</strong> (amb un mòde automatic <strong>Economia de donadas</strong> sus mobil), e podètz telecargar liurament ${freeArchiveUrl ? `l’<a href="${freeArchiveUrl}" download target="_blank" rel="noopener noreferrer" class="font-bold text-emerald-300 underline decoration-emerald-400/60 hover:text-white">archiu MP3 complet de l’album</a> o las cançons individualas çai-jos` : 'las cançons individualas çai-jos'} jos nòstra <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" class="font-semibold text-blue-300 underline decoration-blue-400/60 hover:text-white">Licéncia Creative Commons BY-SA 4.0</a>.`,
			songDualChronologyHtml: (
				/** @type {string} */ artist,
				/** @type {string | number} */ storyYear,
				/** @type {string} */ realYear
			) =>
				`<strong class="text-slate-200">Nòta de dobla cronologia :</strong> ${artist} es un grop fictiu de l’univèrs narratiu de RaggieSoft (quadre narratiu de ${storyYear}). Aqueste enregistrament sonòr e sas parolas foguèron produches e publicats dins lo mond real en ${realYear} per Michael P. Ragsdale jos Engine Room Records.`,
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
				`<strong>${songTitle}</strong> figura coma ${posStr} sus <a href="${albumHref}" class="font-semibold text-blue-300 underline hover:text-white">${albumTitle}</a> (epòca narrativa : ${eraDate}) per <a href="${artistHref}" class="font-semibold text-blue-300 underline hover:text-white">${artistName}</a>. ${albumDesc}`,
			playlistGatewayHtml: (/** @type {boolean} */ isStardust) =>
				isStardust
					? 'Escotatz aquesta lista en tot legir lo roman complet sul novèl lector d’<strong>Ocean View Archives</strong>, e exploratz l’istòria del grop, sa cronologia e sas fichas dins los archius oficials de <strong>The Stardust Engine</strong>.'
					: 'Escotatz aquesta lista en tot legir lo roman ligat sul lector d’<strong>Ocean View Archives</strong> e dins los archius narratius de RaggieSoft.',
			radioOperaCompanionHtml:
				'Escotatz la musica coma foguèt concebuda — e legissètz las istòrias que l’inspirèron sus <a href="https://books.raggiesoft.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline decoration-amber-400/50 hover:text-white">Ocean View Archives (Lector de libres)</a> e dins la <a href="https://raggiesoft.com/raggiesoft-media/library" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline decoration-amber-400/50 hover:text-white">Bibliotèca de RaggieSoft Media</a>.',
			playerFreeStreamingTitle: 'La Sala d’Escota • Escota integrala gratuita :',
			playerFreeStreamingBodyHtml:
				'Las cançons son difusadas gratuitament en <strong>Nauta Qualitat</strong> (amb proteccion automatica <strong>Economia de donadas</strong> sus mobil) amb parolas sincronizadas, scènas illustradas de Cinèma Narratiu e nòtas de libret jos <strong>CC BY-SA 4.0</strong> per <strong class="text-slate-200">Michael Ragsdale</strong> e <strong class="text-slate-200">Engine Room Records</strong>.',
			playerSupportNudgeBodyHtml:
				'Mantenèm vòstre <strong class="text-white">flus d’escota gratuit</strong> en cors ! Se utilizatz una aplicacion musicala — o se volètz adquirir los fichièrs MP3/OGG Nauta Qualitat o los masters WAV/FLAC via Fourthwall — escotar ailà melhora vòstre àudio e sosten dirèctament <strong class="text-white">Michael Ragsdale</strong> e <strong class="text-white">Engine Room Records</strong>.'
		};
	}

	if (loc === 'fr-ca' || loc === 'fr') {
		const isCa = loc === 'fr-ca';
		return {
			dualHeader: '⏱️ Mention de double chronologie (Époque du récit vs sortie réelle 2026)',
			dspVerifyAll: 'Vérification DSP et registre officiel du catalogue ↗',
			dspVerifyArtistAlbum: (/** @type {string} */ a, /** @type {string} */ b) =>
				`Vérification DSP (${a} — ${b}) ↗`,
			dspVerifyArtist: (/** @type {string} */ a) => `Vérification DSP (${a}) ↗`,
			officialRegistry: 'Registre officiel du catalogue ↗',
			behindTheScenesLink: 'Coulisses →',
			dualBodyAlbumHtml: (
				/** @type {string} */ artist,
				/** @type {string} */ album,
				/** @type {string} */ loreDate,
				/** @type {string} */ realDate
			) =>
				`<strong>${artist}</strong> et la date de parution historique de <em>${album}</em> (${loreDate}) représentent des <strong>dates narratives internes</strong> au sein de l’univers littéraire fictif de RaggieSoft. Dans le monde réel, <strong>100 % des enregistrements sonores, des paroles et des arrangements de cette parution sont des créations originales en studio de ${realDate}</strong> écrites, réalisées et détenues par <strong>Michael P. Ragsdale</strong> sous sa marque créative réelle <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; Contact opérations DSP : <code>dsp.operations@engineroom-records.com</code>).`,
			dualBodyArtistHtml: (/** @type {string} */ artist) =>
				`<strong>${artist}</strong> et toutes les dates de parution historiques de sa discographie représentent des <strong>dates narratives internes</strong> au sein de l’univers littéraire fictif de RaggieSoft. Dans le monde réel, <strong>100 % des enregistrements sonores, des paroles et des arrangements sont des créations originales en studio de 2026</strong> écrites, réalisées et détenues par <strong>Michael P. Ragsdale</strong> sous sa marque créative réelle <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; Contact opérations DSP : <code>dsp.operations@engineroom-records.com</code>).`,
			dualBodyCatalogHtml:
				'Tous les groupes et toutes les dates de parution historiques de ce catalogue (couvrant <strong>1976–2016</strong>) représentent des <strong>dates narratives internes</strong> au sein de l’univers littéraire fictif de RaggieSoft. Dans le monde réel, <strong>100 % des enregistrements sonores, des paroles et des arrangements sont des créations originales en studio de 2026</strong> écrites, réalisées et détenues par <strong>Michael P. Ragsdale</strong> sous sa marque créative réelle <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; Contact opérations DSP : <code>dsp.operations@engineroom-records.com</code>).',
			footerDivision: 'Une division de RaggieSoft Media',
			footerCodeLabel: 'Code :',
			footerContentLabel: 'Contenu créatif et musique :',
			footerOrDsp: '(ou licence de plateforme applicable, ou',
			footerCommercialLink:
				'Licence commerciale accordée par Michael Ragsdale / RaggieSoft Media ↗',
			footerFictionLabel: 'Avis d’œuvre de fiction :',
			footerFictionBody:
				'Tous les groupes, personnages, universités (y compris Commonwealth Polytechnic Institute / CPI, The Forgers, The Ironheads, The Crucible, Virginia Dominion University / VDU, Piedmont Virginia University / PVU et Monongahela State University / MSU), entreprises (y compris OmniCorp, Apex Records, Prairie Coachworks et Sainte-Claire), sociétés de transport (Blue Ridge Transit), contrats juridiques et événements historiques présentés sur ce site sont des œuvres de fiction. Toute ressemblance avec des personnes réelles, vivantes ou décédées, des entreprises, des institutions ou des événements est purement fortuite.',
			homeAboutSummaryLabel: 'À propos d’Engine Room Records :',
			homeAboutSummaryText:
				'Univers de fiction créative par Michael P. Ragsdale • Double chronologie narrative et sortie 2026 • Système fermé (aucune soumission externe)',
			homeTransparencyHtml:
				'<strong class="text-slate-200">Transparence et double chronologie :</strong> Engine Room Records est un projet multimédia de récit et de musique au sein de l’univers RaggieSoft. La musique est produite sous licence commerciale Suno avec des récits, des personnages et des paroles dirigés et coécrits par Michael P. Ragsdale. Chaque album affiche à la fois son <strong class="text-slate-200">Époque narrative</strong> interne (1978–2017) et sa <strong class="text-slate-200">Date réelle de parution</strong> (2026+) sur les plateformes d’écoute.',
			homeClosedHtml:
				'<strong class="text-slate-200">Système fermé (aucune soumission acceptée) :</strong> Engine Room Records ne signe aucun artiste externe. Les maquettes ou soumissions non sollicitées sont automatiquement supprimées sans être lues.',
			homeMemoriamLink: 'In Memoriam : Sir Patrick Stewart ↗',
			discographySubheadHtml: isCa
				? 'Classé selon la chronologie du récit. Écoutez en qualité sans perte sur votre application préférée pour soutenir <strong class="text-slate-200">Michael Ragsdale</strong> et <strong class="text-slate-200">Engine Room Records</strong>, ou profitez de l’écoute gratuite directement ici.'
				: 'Classé selon la chronologie interne du récit. Écoutez en qualité sans perte sur votre application préférée pour soutenir <strong class="text-slate-200">Michael Ragsdale</strong> et <strong class="text-slate-200">Engine Room Records</strong>, ou profitez de l’écoute gratuite directement ici.',
			playlistsHeroHtml: isCa
				? 'Découvrez des arcs narratifs multi-albums — à commencer par la saga jumelle en cinq chansons de The Stardust Engine, <strong class="text-white">Before the Distance: The Story of John &amp; Erin</strong> — ou créez et partagez vos propres listes de lecture personnalisées à partir du catalogue d’Engine Room Records.'
				: 'Découvrez des arcs narratifs multi-albums — à commencer par la saga jumelle en cinq chansons de The Stardust Engine, <strong class="text-white">Before the Distance: The Story of John &amp; Erin</strong> — ou créez et partagez vos propres listes personnalisées dans tout le catalogue d’Engine Room Records.',
			radioHeroHtml: (/** @type {boolean} */ isHq) =>
				`Une diffusion continue et sans publicité en ${isHq ? 'Haute Qualité (320 kbps)' : 'Économie de données (128 kbps)'} couvrant tout le catalogue d’<strong class="text-white">Engine Room Records</strong>. Les titres studio et en concert autonomes sont mélangés librement, tandis que les <strong class="text-amber-300">Opéras Rock</strong> et les <strong class="text-amber-300">Séries d’Opéras Rock</strong> multi-albums (comme <em>Guiding Stars → Static &amp; Silence Book 1 &amp; Book 2</em> et <em>The Eleventh Child Book 1 &amp; Book 2</em>) restent soudés dans leur ordre narratif complet.`,
			artistProvenanceHtml: (/** @type {string} */ artist, /** @type {string} */ years) =>
				`<strong class="text-amber-300">Origine créative :</strong> ${artist} est un groupe fictif au sein de l’univers narratif de RaggieSoft (chronologie du récit : ${years}). Tous les enregistrements sonores, les paroles et la direction artistique sont des créations originales de 2026 par <a href="https://michaelpragsdale.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline hover:text-white">Michael P. Ragsdale</a> sous <a href="https://engineroom.raggiesoft.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline hover:text-white">Engine Room Records</a>.`,
			albumFreeStreamingHtml: (/** @type {string | null | undefined} */ freeArchiveUrl) =>
				`<strong class="text-white">Écoute et téléchargements gratuits CC BY-SA 4.0 :</strong> Le lecteur intégré diffuse gratuitement en <strong>Haute Qualité</strong> (avec un mode automatique <strong>Économie de données</strong> sur connexion mobile), et vous pouvez télécharger librement ${freeArchiveUrl ? `l’<a href="${freeArchiveUrl}" download target="_blank" rel="noopener noreferrer" class="font-bold text-emerald-300 underline decoration-emerald-400/60 hover:text-white">archive MP3 complète de l’album</a> ou les chansons individuelles ci-dessous` : 'les chansons individuelles ci-dessous'} sous notre <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" class="font-semibold text-blue-300 underline decoration-blue-400/60 hover:text-white">Licence Creative Commons BY-SA 4.0</a>.`,
			songDualChronologyHtml: (
				/** @type {string} */ artist,
				/** @type {string | number} */ storyYear,
				/** @type {string} */ realYear
			) =>
				`<strong class="text-slate-200">Note de double chronologie :</strong> ${artist} est un groupe fictif de l’univers narratif de RaggieSoft (cadre narratif : ${storyYear}). Cet enregistrement sonore et ses paroles ont été réalisés et publiés dans le monde réel en ${realYear} par Michael P. Ragsdale sous Engine Room Records.`,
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
				`<strong>${songTitle}</strong> figure en tant que ${posStr} sur <a href="${albumHref}" class="font-semibold text-blue-300 underline hover:text-white">${albumTitle}</a> (époque narrative : ${eraDate}) par <a href="${artistHref}" class="font-semibold text-blue-300 underline hover:text-white">${artistName}</a>. ${albumDesc}`,
			playlistGatewayHtml: (/** @type {boolean} */ isStardust) =>
				isStardust
					? `Écoutez cette ${isCa ? 'liste de lecture' : 'liste'} tout en lisant le roman complet sur le lecteur d’<strong>Ocean View Archives</strong>, et explorez l’histoire du groupe, sa chronologie et ses dossiers dans les archives officielles de <strong>The Stardust Engine</strong>.`
					: `Écoutez cette ${isCa ? 'liste de lecture' : 'liste'} tout en lisant le roman associé sur le lecteur d’<strong>Ocean View Archives</strong> et dans les archives narratives de RaggieSoft.`,
			radioOperaCompanionHtml:
				'Écoutez la musique telle qu’elle a été conçue — et lisez les récits qui l’ont inspirée sur <a href="https://books.raggiesoft.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline decoration-amber-400/50 hover:text-white">Ocean View Archives (Lecteur de livres)</a> et dans la <a href="https://raggiesoft.com/raggiesoft-media/library" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline decoration-amber-400/50 hover:text-white">Bibliothèque RaggieSoft Media</a>.',
			playerFreeStreamingTitle: 'La Salle d’Écoute • Écoute intégrale gratuite :',
			playerFreeStreamingBodyHtml:
				'Les chansons sont diffusées gratuitement en <strong>Haute Qualité</strong> (avec protection automatique <strong>Économie de données</strong> sur mobile) accompagnées des paroles synchronisées, des scènes illustrées de Cinéma Narratif et des notes de livret sous <strong>CC BY-SA 4.0</strong> par <strong class="text-slate-200">Michael Ragsdale</strong> et <strong class="text-slate-200">Engine Room Records</strong>.',
			playerSupportNudgeBodyHtml:
				'Nous gardons votre <strong class="text-white">diffusion gratuite</strong> en lecture ! Si vous utilisez une application musicale — ou souhaitez acquérir les fichiers MP3/OGG Haute Qualité ou les masters studio WAV/FLAC sur Fourthwall — l’écoute sur ces plateformes enrichit votre audio et soutient directement <strong class="text-white">Michael Ragsdale</strong> et <strong class="text-white">Engine Room Records</strong>.'
		};
	}

	if (loc === 'de') {
		return {
			dualHeader:
				'⏱️ Hinweis zu doppelten Zeitlinien (Erzählzeitraum vs. reale Veröffentlichung 2026)',
			dspVerifyAll: 'DSP-Verifizierung & offizielles Katalogregister ↗',
			dspVerifyArtistAlbum: (/** @type {string} */ a, /** @type {string} */ b) =>
				`DSP-Verifizierung (${a} — ${b}) ↗`,
			dspVerifyArtist: (/** @type {string} */ a) => `DSP-Verifizierung (${a}) ↗`,
			officialRegistry: 'Offizielles Katalogregister ↗',
			behindTheScenesLink: 'Hinter den Kulissen →',
			dualBodyAlbumHtml: (
				/** @type {string} */ artist,
				/** @type {string} */ album,
				/** @type {string} */ loreDate,
				/** @type {string} */ realDate
			) =>
				`<strong>${artist}</strong> und das historische Erscheinungsdatum von <em>${album}</em> (${loreDate}) stellen <strong>erzählinterne Handlungsdaten</strong> innerhalb des fiktiven literarischen RaggieSoft-Universums dar. In der realen Welt sind <strong>100 % aller Tonaufnahmen, Liedtexte und Arrangements dieser Veröffentlichung originale Studio-Kreationen aus ${realDate}</strong>, geschrieben, produziert und im Eigentum von <strong>Michael P. Ragsdale</strong> unter seinem realen Musiklabel <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; DSP-Kontakt: <code>dsp.operations@engineroom-records.com</code>).`,
			dualBodyArtistHtml: (/** @type {string} */ artist) =>
				`<strong>${artist}</strong> und alle historischen Erscheinungsdaten der Diskografie stellen <strong>erzählinterne Handlungsdaten</strong> innerhalb des fiktiven literarischen RaggieSoft-Universums dar. In der realen Welt sind <strong>100 % aller Tonaufnahmen, Liedtexte und Arrangements originale Studio-Kreationen aus dem Jahr 2026</strong>, geschrieben, produziert und im Eigentum von <strong>Michael P. Ragsdale</strong> unter seinem realen Musiklabel <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; DSP-Kontakt: <code>dsp.operations@engineroom-records.com</code>).`,
			dualBodyCatalogHtml:
				'Alle Bands und historischen Erscheinungsdaten in diesem Katalog (von <strong>1976 bis 2016</strong>) stellen <strong>erzählinterne Handlungsdaten</strong> innerhalb des fiktiven literarischen RaggieSoft-Universums dar. In der realen Welt sind <strong>100 % aller Tonaufnahmen, Liedtexte und Arrangements originale Studio-Kreationen aus dem Jahr 2026</strong>, geschrieben, produziert und im Eigentum von <strong>Michael P. Ragsdale</strong> unter seinem realen Musiklabel <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; DSP-Kontakt: <code>dsp.operations@engineroom-records.com</code>).',
			footerDivision: 'Ein Bereich von RaggieSoft Media',
			footerCodeLabel: 'Quellcode:',
			footerContentLabel: 'Kreative Inhalte & Musik:',
			footerOrDsp: '(oder geltende Streaming-Plattform-Lizenz oder',
			footerCommercialLink:
				'Kommerzielle Lizenz freigegeben durch Michael Ragsdale / RaggieSoft Media ↗',
			footerFictionLabel: 'Fiktionshinweis:',
			footerFictionBody:
				'Alle auf dieser Website dargestellten Bands, Figuren, Universitäten (einschließlich Commonwealth Polytechnic Institute / CPI, The Forgers, The Ironheads, The Crucible, Virginia Dominion University / VDU, Piedmont Virginia University / PVU und Monongahela State University / MSU), Unternehmen (einschließlich OmniCorp, Apex Records, Prairie Coachworks und Sainte-Claire), Verkehrsbetriebe (Blue Ridge Transit), Verträge und historischen Ereignisse sind Werke der Fiktion. Jede Ähnlichkeit mit tatsächlichen Personen (lebend oder verstorben), Unternehmen, Institutionen oder Ereignissen ist rein zufällig.',
			homeAboutSummaryLabel: 'Über Engine Room Records:',
			homeAboutSummaryText:
				'Kreatives Erzähluniversum von Michael P. Ragsdale • Doppelte Erzähl- & Veröffentlichungszeitlinie 2026 • Geschlossenes System (keine externen Einsendungen)',
			homeTransparencyHtml:
				'<strong class="text-slate-200">Transparenz &amp; doppelte Zeitlinien:</strong> Engine Room Records ist ein multimediales Erzähl- und Musikprojekt im RaggieSoft-Universum. Die Musik entsteht unter einer kommerziellen Suno-Lizenz; Hintergrundgeschichten, Figuren und Liedtexte werden von Michael P. Ragsdale geleitet und mitverfasst. Jedes Album zeigt sowohl seine erzählinterne <strong class="text-slate-200">Handlungsära</strong> (1978–2017) als auch sein reales <strong class="text-slate-200">Erscheinungsdatum</strong> (ab 2026) auf Streaming-Plattformen.',
			homeClosedHtml:
				'<strong class="text-slate-200">Geschlossenes System (keine Einsendungen):</strong> Engine Room Records nimmt keine externen Künstler unter Vertrag. Unaufgeforderte Demos oder Einsendungen werden automatisch ungelesen gelöscht.',
			homeMemoriamLink: 'In Memoriam: Sir Patrick Stewart ↗',
			discographySubheadHtml:
				'Geordnet nach der erzählinternen Zeitlinie. Streamen Sie in verlustfreier Qualität auf Ihrer Lieblings-App, um <strong class="text-slate-200">Michael Ragsdale</strong> &amp; <strong class="text-slate-200">Engine Room Records</strong> zu unterstützen, oder hören Sie direkt hier kostenlos hinein.',
			playlistsHeroHtml:
				'Erleben Sie kuratierte albumübergreifende Erzählbögen — beginnend mit der fünfteiligen Zwillingssaga von The Stardust Engine, <strong class="text-white">Before the Distance: The Story of John &amp; Erin</strong> — oder erstellen und teilen Sie eigene Wiedergabelisten aus dem gesamten Katalog von Engine Room Records.',
			radioHeroHtml: (/** @type {boolean} */ isHq) =>
				`Ein durchgehendes, werbefreies Programm in ${isHq ? 'Hoher Qualität (320 kbps)' : 'Datensparqualität (128 kbps)'} durch das gesamte Archiv von <strong class="text-white">Engine Room Records</strong>. Einzelne Studio- und Konzertlieder werden frei gemischt, während <strong class="text-amber-300">Rockopern</strong> und mehrteilige <strong class="text-amber-300">Rockopern-Reihen</strong> (wie <em>Guiding Stars → Static &amp; Silence Book 1 &amp; Book 2</em> und <em>The Eleventh Child Book 1 &amp; Book 2</em>) lückenlos in ihrer chronologischen Erzählfolge zusammenbleiben.`,
			artistProvenanceHtml: (/** @type {string} */ artist, /** @type {string} */ years) =>
				`<strong class="text-amber-300">Kreative Herkunft:</strong> ${artist} ist eine fiktive Band innerhalb des RaggieSoft-Erzähluniversums (Handlungszeitraum: ${years}). Alle Tonaufnahmen, Liedtexte und die künstlerische Leitung sind originale Werke aus dem Jahr 2026 von <a href="https://michaelpragsdale.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline hover:text-white">Michael P. Ragsdale</a> unter <a href="https://engineroom.raggiesoft.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline hover:text-white">Engine Room Records</a>.`,
			albumFreeStreamingHtml: (/** @type {string | null | undefined} */ freeArchiveUrl) =>
				`<strong class="text-white">Kostenloses Streaming &amp; Downloads unter CC BY-SA 4.0:</strong> Der integrierte Player streamt kostenlos in <strong>Hoher Qualität</strong> (mit automatischem <strong>Datensparmodus</strong> auf Mobilverbindungen), und Sie können ${freeArchiveUrl ? `das <a href="${freeArchiveUrl}" download target="_blank" rel="noopener noreferrer" class="font-bold text-emerald-300 underline decoration-emerald-400/60 hover:text-white">komplette MP3-Albumarchiv</a> oder einzelne Lieder unten` : 'einzelne Lieder unten'} frei unter unserer <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" class="font-semibold text-blue-300 underline decoration-blue-400/60 hover:text-white">Creative-Commons-Lizenz BY-SA 4.0</a> herunterladen.`,
			songDualChronologyHtml: (
				/** @type {string} */ artist,
				/** @type {string | number} */ storyYear,
				/** @type {string} */ realYear
			) =>
				`<strong class="text-slate-200">Hinweis zur doppelten Zeitlinie:</strong> ${artist} ist eine fiktive Band im RaggieSoft-Erzähluniversum (Handlungszeit: ${storyYear}). Diese Tonaufnahme und ihr Liedtext wurden in der realen Welt im Jahr ${realYear} von Michael P. Ragsdale unter Engine Room Records produziert und veröffentlicht.`,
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
				`<strong>${songTitle}</strong> erscheint als ${posStr} auf <a href="${albumHref}" class="font-semibold text-blue-300 underline hover:text-white">${albumTitle}</a> (Erzählzeitraum: ${eraDate}) von <a href="${artistHref}" class="font-semibold text-blue-300 underline hover:text-white">${artistName}</a>. ${albumDesc}`,
			playlistGatewayHtml: (/** @type {boolean} */ isStardust) =>
				isStardust
					? 'Hören Sie diese Wiedergabeliste parallel zum vollständigen Begleitroman im Buchleser der <strong>Ocean View Archives</strong> und entdecken Sie Bandgeschichte, Zeitlinien und Hintergrunddossiers im offiziellen Archiv von <strong>The Stardust Engine</strong>.'
					: 'Hören Sie diese Wiedergabeliste parallel zum Begleitroman im Buchleser der <strong>Ocean View Archives</strong> und in den RaggieSoft-Erzählarchiven.',
			radioOperaCompanionHtml:
				'Hören Sie die Musik so, wie sie konzipiert wurde — und lesen Sie die Geschichten dahinter in den <a href="https://books.raggiesoft.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline decoration-amber-400/50 hover:text-white">Ocean View Archives (Buchleser)</a> sowie in der <a href="https://raggiesoft.com/raggiesoft-media/library" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline decoration-amber-400/50 hover:text-white">RaggieSoft-Media-Bibliothek</a>.',
			playerFreeStreamingTitle: 'Der Hörraum • Kostenloses Streaming in voller Länge:',
			playerFreeStreamingBodyHtml:
				'Alle Lieder streamen kostenlos in <strong>Hoher Qualität</strong> (mit automatischem <strong>Datensparmodus</strong> unterwegs) zusammen mit synchronisierten Liedtexten, Story-Kino-Illustrationen und Begleittexten unter <strong>CC BY-SA 4.0</strong> von <strong class="text-slate-200">Michael Ragsdale</strong> &amp; <strong class="text-slate-200">Engine Room Records</strong>.',
			playerSupportNudgeBodyHtml:
				'Ihr <strong class="text-white">kostenloser Stream</strong> läuft nahtlos weiter! Wenn Sie eine Musik-App nutzen — oder das Album als Hochqualitäts-MP3/OGG bzw. Studio-Master-WAV/FLAC über Fourthwall erwerben möchten — unterstützt dies direkt <strong class="text-white">Michael Ragsdale</strong> &amp; <strong class="text-white">Engine Room Records</strong>.'
		};
	}

	if (loc === 'cs') {
		return {
			dualHeader:
				'⏱️ Upozornění na dvojí časovou osu (Dějová éra příběhu vs. skutečné vydání 2026)',
			dspVerifyAll: 'Ověření DSP a oficiální registr katalogu ↗',
			dspVerifyArtistAlbum: (/** @type {string} */ a, /** @type {string} */ b) =>
				`Ověření DSP (${a} — ${b}) ↗`,
			dspVerifyArtist: (/** @type {string} */ a) => `Ověření DSP (${a}) ↗`,
			officialRegistry: 'Oficiální registr katalogu ↗',
			behindTheScenesLink: 'Zákulisí →',
			dualBodyAlbumHtml: (
				/** @type {string} */ artist,
				/** @type {string} */ album,
				/** @type {string} */ loreDate,
				/** @type {string} */ realDate
			) =>
				`<strong>${artist}</strong> a historické datum vydání alba <em>${album}</em> (${loreDate}) představují <strong>příběhová data uvnitř fiktivního světa</strong> literárního univerza RaggieSoft. Ve skutečném světě je <strong>100 % všech zvukových nahrávek, textů a aranžmá na této nahrávce původní studiovou tvorbou z roku ${realDate}</strong>, kterou napsal, produkoval a vlastní <strong>Michael P. Ragsdale</strong> pod svou skutečnou tvůrčí značkou <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; Kontakt pro DSP: <code>dsp.operations@engineroom-records.com</code>).`,
			dualBodyArtistHtml: (/** @type {string} */ artist) =>
				`<strong>${artist}</strong> a všechna historická data vydání v celé diskografii představují <strong>příběhová data uvnitř fiktivního světa</strong> literárního univerza RaggieSoft. Ve skutečném světě je <strong>100 % všech zvukových nahrávek, textů a aranžmá původní studiovou tvorbou z roku 2026</strong>, kterou napsal, produkoval a vlastní <strong>Michael P. Ragsdale</strong> pod svou skutečnou tvůrčí značkou <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; Kontakt pro DSP: <code>dsp.operations@engineroom-records.com</code>).`,
			dualBodyCatalogHtml:
				'Všechny kapely a historická data vydání v tomto katalogu (v rozmezí <strong>1976–2016</strong>) představují <strong>příběhová data uvnitř fiktivního světa</strong> literárního univerza RaggieSoft. Ve skutečném světě je <strong>100 % všech zvukových nahrávek, textů a aranžmá původní studiovou tvorbou z roku 2026</strong>, kterou napsal, produkoval a vlastní <strong>Michael P. Ragsdale</strong> pod svou skutečnou tvůrčí značkou <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; Kontakt pro DSP: <code>dsp.operations@engineroom-records.com</code>).',
			footerDivision: 'Divize značky RaggieSoft Media',
			footerCodeLabel: 'Kód:',
			footerContentLabel: 'Tvůrčí obsah a hudba:',
			footerOrDsp: '(nebo příslušná licence streamovací služby, případně',
			footerCommercialLink: 'Komerční licence schválená Michaelem Ragsdalem / RaggieSoft Media ↗',
			footerFictionLabel: 'Upozornění na fiktivní dílo:',
			footerFictionBody:
				'Všechny kapely, postavy, univerzity (včetně Commonwealth Polytechnic Institute / CPI, The Forgers, The Ironheads, The Crucible, Virginia Dominion University / VDU, Piedmont Virginia University / PVU a Monongahela State University / MSU), společnosti (včetně OmniCorp, Apex Records, Prairie Coachworks a Sainte-Claire), dopravní podniky (Blue Ridge Transit), právní smlouvy a historické události zobrazené na těchto stránkách jsou fiktivní. Jakákoli podobnost se skutečnými osobami, žijícími či zesnulými, podniky, institucemi nebo událostmi je čistě náhodná.',
			homeAboutSummaryLabel: 'O značce Engine Room Records:',
			homeAboutSummaryText:
				'Autorský fiktivní svět Michaela P. Ragsdala • Dvojí dějová a skutečná časová osa 2026 • Uzavřený projekt (nepřijímáme cizí nahrávky)',
			homeTransparencyHtml:
				'<strong class="text-slate-200">Transparentnost a dvojí časová osa:</strong> Engine Room Records je multimediální příběhový a hudební projekt ve světě RaggieSoft. Hudba vzniká pod komerční licencí Suno a příběhy, postavy i texty řídí a spoluvytváří Michael P. Ragsdale. Každé album uvádí jak své příběhové <strong class="text-slate-200">Dějové období</strong> (1978–2017), tak své skutečné <strong class="text-slate-200">Datum vydání</strong> (2026+) na streamovacích platformách.',
			homeClosedHtml:
				'<strong class="text-slate-200">Uzavřený projekt (nepřijímáme nahrávky):</strong> Engine Room Records nezastupuje externí umělce. Nevyžádaná dema či materiály jsou automaticky mazány bez přečtení.',
			homeMemoriamLink: 'In Memoriam: Sir Patrick Stewart ↗',
			discographySubheadHtml:
				'Seřazeno podle příběhové časové osy. Poslouchejte v bezztrátové kvalitě ve své oblíbené aplikaci a podpořte <strong class="text-slate-200">Michaela Ragsdala</strong> a <strong class="text-slate-200">Engine Room Records</strong>, nebo si vychutnejte bezplatný poslech přímo zde.',
			playlistsHeroHtml:
				'Prozkoumejte kurátorské příběhové oblouky napříč alby — počínaje pětipísňovou ságou dvojčat od The Stardust Engine, <strong class="text-white">Before the Distance: The Story of John &amp; Erin</strong> — nebo si sestavte a sdílejte vlastní seznamy skladeb z celého katalogu Engine Room Records.',
			radioHeroHtml: (/** @type {boolean} */ isHq) =>
				`Nepřetržité vysílání bez reklam ve ${isHq ? 'Vysoké kvalitě (320 kbps)' : 'Úspoře dat (128 kbps)'} napříč celým archivem <strong class="text-white">Engine Room Records</strong>. Samostatné studiové a koncertní skladby se volně míchají, zatímco <strong class="text-amber-300">Rockové opery</strong> a vícedílné <strong class="text-amber-300">Série rockových oper</strong> (jako <em>Guiding Stars → Static &amp; Silence Book 1 &amp; Book 2</em> a <em>The Eleventh Child Book 1 &amp; Book 2</em>) zůstávají pevně spojené v nepřerušeném dějovém pořadí.`,
			artistProvenanceHtml: (/** @type {string} */ artist, /** @type {string} */ years) =>
				`<strong class="text-amber-300">Tvůrčí původ:</strong> ${artist} je fiktivní kapela v příběhovém světě RaggieSoft (dějové období: ${years}). Všechny zvukové nahrávky, texty i tvůrčí vedení jsou původní díla z roku 2026 od <a href="https://michaelpragsdale.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline hover:text-white">Michaela P. Ragsdala</a> pod značkou <a href="https://engineroom.raggiesoft.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline hover:text-white">Engine Room Records</a>.`,
			albumFreeStreamingHtml: (/** @type {string | null | undefined} */ freeArchiveUrl) =>
				`<strong class="text-white">Bezplatný poslech a stahování pod CC BY-SA 4.0:</strong> Vestavěný přehrávač hraje zdarma ve <strong>Vysoké kvalitě</strong> (s automatickým režimem <strong>Úspora dat</strong> na mobilním připojení) a ${freeArchiveUrl ? `<a href="${freeArchiveUrl}" download target="_blank" rel="noopener noreferrer" class="font-bold text-emerald-300 underline decoration-emerald-400/60 hover:text-white">kompletní MP3 archiv alba</a> nebo jednotlivé písně níže` : 'jednotlivé písně níže'} si můžete volně stáhnout pod licencí <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" class="font-semibold text-blue-300 underline decoration-blue-400/60 hover:text-white">Creative Commons BY-SA 4.0</a>.`,
			songDualChronologyHtml: (
				/** @type {string} */ artist,
				/** @type {string | number} */ storyYear,
				/** @type {string} */ realYear
			) =>
				`<strong class="text-slate-200">Poznámka k dvojí časové ose:</strong> ${artist} je fiktivní kapela v příběhovém světě RaggieSoft (dějové zasazení: ${storyYear}). Tato zvuková nahrávka i její text vznikly a vyšly ve skutečném světě v roce ${realYear} v produkci Michaela P. Ragsdala pod značkou Engine Room Records.`,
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
				`<strong>${songTitle}</strong> vychází jako ${posStr} na albu <a href="${albumHref}" class="font-semibold text-blue-300 underline hover:text-white">${albumTitle}</a> (dějová éra: ${eraDate}) od kapely <a href="${artistHref}" class="font-semibold text-blue-300 underline hover:text-white">${artistName}</a>. ${albumDesc}`,
			playlistGatewayHtml: (/** @type {boolean} */ isStardust) =>
				isStardust
					? 'Poslouchejte tento seznam skladeb při čtení celého doprovodného románu ve čtečce <strong>Ocean View Archives</strong> a prozkoumejte historii kapely, časovou osu i archivní spisy na oficiálních stránkách <strong>The Stardust Engine</strong>.'
					: 'Poslouchejte tento seznam skladeb při čtení doprovodného románu ve čtečce <strong>Ocean View Archives</strong> a v příběhových archivech RaggieSoft.',
			radioOperaCompanionHtml:
				'Poslouchejte hudbu tak, jak byla zamýšlena — a přečtěte si příběhy, které ji inspirovaly, v <a href="https://books.raggiesoft.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline decoration-amber-400/50 hover:text-white">Ocean View Archives (Čtečka knih)</a> a v <a href="https://raggiesoft.com/raggiesoft-media/library" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline decoration-amber-400/50 hover:text-white">Knihovně RaggieSoft Media</a>.',
			playerFreeStreamingTitle: 'Poslechová místnost • Bezplatný poslech v plné délce:',
			playerFreeStreamingBodyHtml:
				'Písně hrají zdarma ve <strong>Vysoké kvalitě</strong> (s automatickou <strong>Úsporou dat</strong> na mobilních sítích) spolu se synchronizovanými texty, ilustrovaným Příběhovým kinem a poznámkami bookletu pod licencí <strong>CC BY-SA 4.0</strong> od <strong class="text-slate-200">Michaela Ragsdala</strong> a <strong class="text-slate-200">Engine Room Records</strong>.',
			playerSupportNudgeBodyHtml:
				'Váš <strong class="text-white">bezplatný poslech</strong> nerušeně pokračuje! Pokud používáte hudební aplikaci — nebo si chcete pořídit MP3/OGG ve vysoké kvalitě či studiové WAV/FLAC mastery přes Fourthwall — poslech tam přímo podpoří <strong class="text-white">Michaela Ragsdala</strong> a <strong class="text-white">Engine Room Records</strong>.'
		};
	}

	if (loc === 'la') {
		return {
			dualHeader: '⏱️ Nota Duplicis Temporis (Aetas Fabulae Fictae vs. Editio Vera MMXXVI)',
			dspVerifyAll: 'Probatio DSP et Index Publicus Tabularii ↗',
			dspVerifyArtistAlbum: (/** @type {string} */ a, /** @type {string} */ b) =>
				`Probatio DSP (${a} — ${b}) ↗`,
			dspVerifyArtist: (/** @type {string} */ a) => `Probatio DSP (${a}) ↗`,
			officialRegistry: 'Index Publicus Tabularii ↗',
			behindTheScenesLink: 'Post Scaenam →',
			dualBodyAlbumHtml: (
				/** @type {string} */ artist,
				/** @type {string} */ album,
				/** @type {string} */ loreDate,
				/** @type {string} */ realDate
			) =>
				`<strong>${artist}</strong> diesque historici editionis operis <em>${album}</em> (${loreDate}) sunt <strong>tempora ficta intra fabulam</strong> in orbe litterario RaggieSoft. In mundo vero, <strong>omnia carmina, verba et modi huius operis sunt nova opera anni ${realDate}</strong> a <strong>Michael P. Ragsdale</strong> scripta, composita et possessa sub signo suo vero <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; Litterae DSP: <code>dsp.operations@engineroom-records.com</code>).`,
			dualBodyArtistHtml: (/** @type {string} */ artist) =>
				`<strong>${artist}</strong> omnesque dies historici per discographiam sunt <strong>tempora ficta intra fabulam</strong> in orbe litterario RaggieSoft. In mundo vero, <strong>omnia carmina, verba et modi sunt nova opera anni MMXXVI (2026)</strong> a <strong>Michael P. Ragsdale</strong> scripta, composita et possessa sub signo suo vero <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; Litterae DSP: <code>dsp.operations@engineroom-records.com</code>).`,
			dualBodyCatalogHtml:
				'Omnes greges musici diesque historici huius indicis (ab anno <strong>1976 ad 2016</strong>) sunt <strong>tempora ficta intra fabulam</strong> in orbe litterario RaggieSoft. In mundo vero, <strong>omnia carmina, verba et modi sunt nova opera anni MMXXVI (2026)</strong> a <strong>Michael P. Ragsdale</strong> scripta, composita et possessa sub signo suo vero <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; Litterae DSP: <code>dsp.operations@engineroom-records.com</code>).',
			footerDivision: 'Pars operis RaggieSoft Media',
			footerCodeLabel: 'Codex:',
			footerContentLabel: 'Opera et Musica:',
			footerOrDsp: '(vel licentia ministerii auditionis, vel',
			footerCommercialLink: 'Licentia mercatoria a Michael Ragsdale / RaggieSoft Media concessa ↗',
			footerFictionLabel: 'Nota Fabulae Fictae:',
			footerFictionBody:
				'Omnes greges musici, personae, academiae (inter quas Commonwealth Polytechnic Institute / CPI, The Forgers, The Ironheads, The Crucible, Virginia Dominion University / VDU, Piedmont Virginia University / PVU et Monongahela State University / MSU), societates (inter quas OmniCorp, Apex Records, Prairie Coachworks et Sainte-Claire), ministeria vecturae (Blue Ridge Transit), pacta et res gestae in hoc loco exhibitae sunt fabulae fictae. Omnis similitudo cum hominibus veris, vivis aut mortuis, societatibus, institutis vel eventibus fortuita est.',
			homeAboutSummaryLabel: 'De Engine Room Records:',
			homeAboutSummaryText:
				'Orbis fabularum fictarum a Michael P. Ragsdale conditus • Duplex ratio temporum fabulae et editionis 2026 • Ordo clausus (nulla opera externa accipiuntur)',
			homeTransparencyHtml:
				'<strong class="text-slate-200">Perspicuitas et Duplex Ordo Temporum:</strong> Engine Room Records est opus narrationis et musicae intra orbem RaggieSoft. Musica sub licentia mercatoria Suno componitur, fabulis, personis verbisque a Michael P. Ragsdale ductis et conscriptis. Unumquodque album et <strong class="text-slate-200">Aetatem Fabulae</strong> (1978–2017) et <strong class="text-slate-200">Diem Editionis Verae</strong> (2026+) ostendit.',
			homeClosedHtml:
				'<strong class="text-slate-200">Ordo Clausus (Nullae Oblationes Accipiuntur):</strong> Engine Room Records artifices externos non recipit. Exempla non petita statim inlecta delentur.',
			homeMemoriamLink: 'In Memoriam: Dominus Patricius Stewart ↗',
			discographySubheadHtml:
				'Digestum secundum ordinem temporum fabulae. Audi summa integritate soni in programmate dilecto ad adiuvandum <strong class="text-slate-200">Michael Ragsdale</strong> et <strong class="text-slate-200">Engine Room Records</strong>, vel fruere auditione gratuita hic ipso.',
			playlistsHeroHtml:
				'Percurre cursus fabularum per plura alba — incipiens a narratione geminorum quinque carminum gregis The Stardust Engine, <strong class="text-white">Before the Distance: The Story of John &amp; Erin</strong> — vel compone et partire tuos ordines carminum ex toto indice Engine Room Records.',
			radioHeroHtml: (/** @type {boolean} */ isHq) =>
				`Emissio perpetua sine praeconiis mercatoriis ${isHq ? 'Summa Qualitate (320 kbps)' : 'Modo Parco (128 kbps)'} per totum tabularium <strong class="text-white">Engine Room Records</strong>. Singula carmina libere miscentur, dum <strong class="text-amber-300">Operae Musicae</strong> et <strong class="text-amber-300">Series Operarum</strong> (velut <em>Guiding Stars → Static &amp; Silence Book 1 &amp; Book 2</em> et <em>The Eleventh Child Book 1 &amp; Book 2</em>) integro ordine fabulae coniunctae manent.`,
			artistProvenanceHtml: (/** @type {string} */ artist, /** @type {string} */ years) =>
				`<strong class="text-amber-300">Origo Operis:</strong> ${artist} est grex musicus fictus intra orbem fabularum RaggieSoft (aetas fabulae: ${years}). Omnia carmina, verba et cura artis sunt opera nova anni MMXXVI a <a href="https://michaelpragsdale.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline hover:text-white">Michael P. Ragsdale</a> composita sub signo <a href="https://engineroom.raggiesoft.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline hover:text-white">Engine Room Records</a>.`,
			albumFreeStreamingHtml: (/** @type {string | null | undefined} */ freeArchiveUrl) =>
				`<strong class="text-white">Auditio et Receptio Gratuita CC BY-SA 4.0:</strong> Instrumentum internum gratuito ${freeArchiveUrl ? `canit <strong>Summa Qualitate</strong> (cum <strong>Modo Parco</strong> in retibus mobilibus), atque <a href="${freeArchiveUrl}" download target="_blank" rel="noopener noreferrer" class="font-bold text-emerald-300 underline decoration-emerald-400/60 hover:text-white">integrum fasciculum MP3 albi</a> vel singula carmina infra` : 'canit <strong>Summa Qualitate</strong>, atque singula carmina infra'} libere recipere potes sub <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" class="font-semibold text-blue-300 underline decoration-blue-400/60 hover:text-white">Licentia Creative Commons BY-SA 4.0</a>.`,
			songDualChronologyHtml: (
				/** @type {string} */ artist,
				/** @type {string | number} */ storyYear,
				/** @type {string} */ realYear
			) =>
				`<strong class="text-slate-200">Nota Duplicis Temporis:</strong> ${artist} est grex fictus intra orbem fabularum RaggieSoft (aetas fabulae: ${storyYear}). Hoc carmen eiusque verba in mundo vero anno ${realYear} a Michael P. Ragsdale sub Engine Room Records edita sunt.`,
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
				`<strong>${songTitle}</strong> locum habet (${posStr}) in albo <a href="${albumHref}" class="font-semibold text-blue-300 underline hover:text-white">${albumTitle}</a> (aetas fabulae: ${eraDate}) gregis <a href="${artistHref}" class="font-semibold text-blue-300 underline hover:text-white">${artistName}</a>. ${albumDesc}`,
			playlistGatewayHtml: (/** @type {boolean} */ isStardust) =>
				isStardust
					? 'Audi hunc ordinem carminum dum librum integrum legis in lectore <strong>Ocean View Archives</strong>, atque historiam gregis et acta in tabulario publico <strong>The Stardust Engine</strong> inspicis.'
					: 'Audi hunc ordinem carminum dum librum comitem legis in lectore <strong>Ocean View Archives</strong> et in tabulariis RaggieSoft.',
			radioOperaCompanionHtml:
				'Audi musicam sicut composita est — et lege fabulas quae eam pepererunt in <a href="https://books.raggiesoft.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline decoration-amber-400/50 hover:text-white">Ocean View Archives (Lector Librorum)</a> atque in <a href="https://raggiesoft.com/raggiesoft-media/library" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline decoration-amber-400/50 hover:text-white">Bibliotheca RaggieSoft Media</a>.',
			playerFreeStreamingTitle: 'Conclave Auditionis • Auditio Gratuita Integra:',
			playerFreeStreamingBodyHtml:
				'Carmina gratuito <strong>Summa Qualitate</strong> (cum <strong>Modo Parco</strong> in retibus mobilibus) una cum verbis ad tempus aptatis, imaginibus Theatri Fabularum et commentariis libelli sub <strong>CC BY-SA 4.0</strong> a <strong class="text-slate-200">Michael Ragsdale</strong> et <strong class="text-slate-200">Engine Room Records</strong> praebentur.',
			playerSupportNudgeBodyHtml:
				'<strong class="text-white">Auditio gratuita</strong> sine intermissione pergit! Si programmate musico uteris — vel fasciculos MP3/OGG Summae Qualitatis aut exemplaria WAV/FLAC per Fourthwall comparare vis — auditio ibi sonum auget atque <strong class="text-white">Michael Ragsdale</strong> et <strong class="text-white">Engine Room Records</strong> directe adiuvat.'
		};
	}

	// Default English (`en-us`, `en-gb`, `en-ca`)
	const isUkOrCa = loc === 'en-gb' || loc === 'en-ca';
	const catalogueWord = isUkOrCa ? 'Catalogue' : 'Catalog';
	const catalogLower = isUkOrCa ? 'catalogue' : 'catalog';
	const favoriteWord = isUkOrCa ? 'favourite' : 'favorite';
	const licenseNoun = loc === 'en-gb' ? 'Licence' : 'License';
	const licenseLower = loc === 'en-gb' ? 'licence' : 'license';

	return {
		dualHeader: '⏱️ Dual Timelines Disclaimer (In-Universe Lore Era vs. 2026 Real-World Release)',
		dspVerifyAll: `DSP Verification & Official ${catalogueWord} Registry ↗`,
		dspVerifyArtistAlbum: (/** @type {string} */ a, /** @type {string} */ b) =>
			`DSP Verification (${a} — ${b}) ↗`,
		dspVerifyArtist: (/** @type {string} */ a) => `DSP Verification (${a}) ↗`,
		officialRegistry: `Official ${catalogueWord} Registry ↗`,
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
		dualBodyCatalogHtml: `All bands and historical release dates across this ${catalogLower} (spanning <strong>1976–2016</strong>) represent <strong>in-universe story dates</strong> within the fictional RaggieSoft literary universe. In the real world, <strong>100% of all sound recordings, lyrics, and arrangements are original 2026 studio creations</strong> written, produced, and owned by <strong>Michael P. Ragsdale</strong> under his real-world creative imprint <strong>Engine Room Records</strong> (<a href="https://engineroom-records.com/" class="text-amber-300 underline hover:text-white">engineroom-records.com</a> &bull; DSP Operations Contact: <code>dsp.operations@engineroom-records.com</code>).`,
		footerDivision: 'A Division of RaggieSoft Media',
		footerCodeLabel: 'Code:',
		footerContentLabel: 'Creative Content & Music:',
		footerOrDsp: `(or applicable DSP ${licenseNoun}, or`,
		footerCommercialLink: `Commercial ${licenseNoun} cleared by Michael Ragsdale / RaggieSoft Media ↗`,
		footerFictionLabel: 'Fictitious Disclaimer:',
		footerFictionBody:
			'All bands, characters, universities (including Commonwealth Polytechnic Institute / CPI, The Forgers, The Ironheads, The Crucible, Virginia Dominion University / VDU, Piedmont Virginia University / PVU, and Monongahela State University / MSU), corporations (including OmniCorp, Apex Records, Prairie Coachworks, and Sainte-Claire), transit agencies (Blue Ridge Transit), legal contracts, and historical events depicted on this site are works of fiction. Any resemblance to actual persons, living or dead, businesses, institutions, or events is purely coincidental.',
		homeAboutSummaryLabel: 'About Engine Room Records:',
		homeAboutSummaryText:
			'Creative fiction universe by Michael P. Ragsdale • Dual Story & 2026 Release Timelines • Closed system (no outside submissions)',
		homeTransparencyHtml: `<strong class="text-slate-200">Transparency &amp; Dual Timelines:</strong> Engine Room Records is a multimedia storytelling and music project within the RaggieSoft universe. Music is produced under a commercial Suno ${licenseLower} with story lore, characters, and lyrics directed and co-written by Michael P. Ragsdale. Each album displays both its in-universe <strong class="text-slate-200">Narrative Era</strong> (1978–2017) and its real-world <strong class="text-slate-200">Actual Release Date</strong> (2026+) on streaming platforms.`,
		homeClosedHtml:
			'<strong class="text-slate-200">Closed System (No Submissions Accepted):</strong> Engine Room Records does not sign outside artists. Unsolicited demos or material submissions are automatically deleted unread.',
		homeMemoriamLink: 'In Memoriam: Sir Patrick Stewart ↗',
		discographySubheadHtml: `Sequenced by in-universe story timeline. Stream in Lossless/High-Res on your ${favoriteWord} app to support <strong class="text-slate-200">Michael Ragsdale</strong> &amp; <strong class="text-slate-200">Engine Room Records</strong>, or enjoy free previews right here.`,
		playlistsHeroHtml: `Experience curated multi-album narrative arcs—starting with The Stardust Engine's five-song twin saga, <strong class="text-white">Before the Distance: The Story of John &amp; Erin</strong>—or craft and share your own custom playlists from anywhere in the Engine Room Records ${catalogLower}.`,
		radioHeroHtml: (/** @type {boolean} */ isHq) =>
			`A continuous, commercial-free ${isHq ? '320 kbps High-Quality' : '128 kbps Data-Saver'} broadcast spanning the entire <strong class="text-white">Engine Room Records</strong> vault. Standalone studio and live tracks are shuffled freely, while <strong class="text-amber-300">Rock Operas</strong> and multi-album <strong class="text-amber-300">Rock Opera Series</strong> (like <em>Guiding Stars → Static &amp; Silence Book 1 &amp; Book 2</em> and <em>The Eleventh Child Book 1 &amp; Book 2</em>) remain glued together in unbroken narrative sequence.`,
		artistProvenanceHtml: (/** @type {string} */ artist, /** @type {string} */ years) =>
			`<strong class="text-amber-300">Creative Provenance:</strong> ${artist} is a fictional band within the RaggieSoft story universe (narrative timeline: ${years}). All sound recordings, lyrics, and creative direction are original 2026 works by <a href="https://michaelpragsdale.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline hover:text-white">Michael P. Ragsdale</a> under <a href="https://engineroom.raggiesoft.com" target="_blank" rel="noopener noreferrer" class="font-semibold text-amber-300 underline hover:text-white">Engine Room Records</a>.`,
		albumFreeStreamingHtml: (/** @type {string | null | undefined} */ freeArchiveUrl) =>
			`<strong class="text-white">CC BY-SA 4.0 Free Streaming &amp; Downloads:</strong> The built-in player streams free in <strong>High Quality</strong> (with an automatic <strong>Data Saver</strong> mode for mobile connections), and you can freely download ${freeArchiveUrl ? `the <a href="${freeArchiveUrl}" download target="_blank" rel="noopener noreferrer" class="font-bold text-emerald-300 underline decoration-emerald-400/60 hover:text-white">complete MP3 Album Archive</a> or individual songs below` : 'individual songs below'} under our <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" class="font-semibold text-blue-300 underline decoration-blue-400/60 hover:text-white">Creative Commons BY-SA 4.0 ${licenseNoun}</a>.`,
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
		playerFreeStreamingTitle: 'The Listening Room • Free Full-Length Streaming:',
		playerFreeStreamingBodyHtml:
			'Songs stream free in <strong>High Quality</strong> (with automatic <strong>Data Saver</strong> protection on mobile connections) alongside synchronized lyrics, Story Cinema illustrations, and liner notes under <strong>CC BY-SA 4.0</strong> by <strong class="text-slate-200">Michael Ragsdale</strong> &amp; <strong class="text-slate-200">Engine Room Records</strong>.',
		playerSupportNudgeBodyHtml:
			'We’re keeping the free <strong class="text-white">preview stream</strong> playing for you! If you use a streaming app—or want to own the High-Quality MP3/OGG or Studio Master WAV/FLAC via Fourthwall—listening there upgrades your audio and directly supports <strong class="text-white">Michael Ragsdale</strong> &amp; <strong class="text-white">Engine Room Records</strong>.'
	};
}
