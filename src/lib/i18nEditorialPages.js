/**
 * @license MIT
 * ============================================================================
 * FILE: src/lib/i18nEditorialPages.js
 * APP:  The Listening Room (https://music.raggiesoft.com)
 * ============================================================================
 * PLAIN-ENGLISH OVERVIEW (100-LEVEL MULTILINGUAL SVELTE 5 GUIDE):
 *   Why do `/behind-the-scenes`, `/privacy`, `/terms`, `/404`, and `+error`
 *   use structured 9-language dictionaries instead of relying on DOM string
 *   replacement?
 *     1. Rich Inline Formatting: Legal and editorial paragraphs weave together
 *        bold emphasis (`<strong>`), italics (`<em>`), domain labels (`<code>`),
 *        and internal SvelteKit links (`<a href="...">`). Translating whole
 *        structured paragraphs preserves authentic grammar and word order in
 *        every language (`en-us`, `x-valdauran`, `fr-ca`, `en-gb`, `en-ca`,
 *        `de`, `fr`, `cs`, and `la`).
 *     2. SEO Preservation: At static build time (`npm run build`), the default
 *        locale is `en-us`, so SvelteKit emits canonical English HTML and
 *        `<head>` metadata (`387 indexable pages, 0 duplicate titles`). In the
 *        browser, the moment `musicI18n.locale` switches, Svelte 5 reactively
 *        re-renders the entire page in the listener's chosen language!
 * ============================================================================
 */

/**
 * Normalizes any raw locale string to one of The Listening Room's 9 supported
 * language codes.
 *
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

// ============================================================================
// 1. `/404` & `+error.svelte` — NOT FOUND & ERROR RECOVERY COPY
// ============================================================================

/**
 * Returns localized copy for `/404` and `+error.svelte`.
 * @param {string} rawLocale
 */
export function getNotFoundCopy(rawLocale) {
	const loc = normLoc(rawLocale);

	if (loc === 'x-valdauran') {
		return {
			tabTitle: (/** @type {number} */ code) => `Pagina Introbabla (${code}) | La Sala d’Escota`,
			eyebrow: (/** @type {number} */ code) => `Avís del Catalòg • ${code}`,
			heading404: 'Enregistrament o Pagina Introbabla',
			headingOther: 'Un Imprevist S’es Produch',
			body404:
				'Avèm pas pogut trobar aquela cançon, aquel album o aquela pagina dins lo catalòg de La Sala d’Escota. Causissètz una destinacion çai-jos per explorar las parucions, las parolas e los tèxtes narratius d’Engine Room Records.',
			returnHome: 'Tornar a l’Acuèlh',
			browseDiscography: 'Percórrer Tota la Discografia',
			storyPlaylists: 'Listas Narrativas',
			radioLink: 'Ràdio Engine Room',
			exploreArtists: 'Explorar los Artistas d’Engine Room Records'
		};
	}

	if (loc === 'fr-ca' || loc === 'fr') {
		return {
			tabTitle: (/** @type {number} */ code) => `Page introuvable (${code}) | La Salle d’écoute`,
			eyebrow: (/** @type {number} */ code) => `Avis du catalogue • ${code}`,
			heading404: 'Enregistrement ou page introuvable',
			headingOther: 'Une erreur est survenue',
			body404:
				'Nous n’avons pas trouvé cette chanson, cet album ou cette page dans le catalogue de La Salle d’écoute. Choisissez une destination ci-dessous pour explorer les parutions, les paroles et les récits d’Engine Room Records.',
			returnHome: 'Retour à l’accueil',
			browseDiscography: 'Parcourir la discographie complète',
			storyPlaylists: loc === 'fr-ca' ? 'Listes de lecture narratives' : 'Listes narratives',
			radioLink: 'Radio Engine Room',
			exploreArtists: 'Explorer les artistes d’Engine Room Records'
		};
	}

	if (loc === 'de') {
		return {
			tabTitle: (/** @type {number} */ code) => `Seite nicht gefunden (${code}) | Der Hörraum`,
			eyebrow: (/** @type {number} */ code) => `Kataloghinweis • ${code}`,
			heading404: 'Aufnahme oder Seite nicht gefunden',
			headingOther: 'Etwas ist schiefgelaufen',
			body404:
				'Dieses Lied, dieses Album oder diese Seite konnte im Katalog des Hörraums nicht gefunden werden. Wählen Sie unten ein Ziel, um Veröffentlichungen, Liedtexte und Hintergrundgeschichten von Engine Room Records zu entdecken.',
			returnHome: 'Zur Startseite',
			browseDiscography: 'Gesamte Diskografie durchsuchen',
			storyPlaylists: 'Story-Wiedergabelisten',
			radioLink: 'Engine Room Radio',
			exploreArtists: 'Künstler von Engine Room Records entdecken'
		};
	}

	if (loc === 'cs') {
		return {
			tabTitle: (/** @type {number} */ code) =>
				`Stránka nenalezena (${code}) | Poslechová místnost`,
			eyebrow: (/** @type {number} */ code) => `Oznámení katalogu • ${code}`,
			heading404: 'Nahrávka nebo stránka nebyla nalezena',
			headingOther: 'Něco se pokazilo',
			body404:
				'Tuto píseň, album nebo stránku jsme v katalogu Poslechové místnosti nenašli. Vyberte si níže cíl a prozkoumejte nahrávky, texty písní a příběhy značky Engine Room Records.',
			returnHome: 'Zpět na úvod',
			browseDiscography: 'Procházet celou diskografii',
			storyPlaylists: 'Příběhové seznamy skladeb',
			radioLink: 'Rádio Engine Room',
			exploreArtists: 'Prozkoumat interprety Engine Room Records'
		};
	}

	if (loc === 'la') {
		return {
			tabTitle: (/** @type {number} */ code) =>
				`Pagina Non Inventa (${code}) | Conclave Auditionis`,
			eyebrow: (/** @type {number} */ code) => `Nota Tabularii • ${code}`,
			heading404: 'Carmen aut Pagina Non Inventa',
			headingOther: 'Aliquid Erravit',
			body404:
				'Illud carmen, album aut paginam in indice Conclavis Auditionis invenire non potuimus. Elige viam infra ut editiones, verba carminum et fabulas Engine Room Records lustres.',
			returnHome: 'Redire ad Domum',
			browseDiscography: 'Omnem Discographiam Lustrare',
			storyPlaylists: 'Ordines Fabularum',
			radioLink: 'Radiophonia Engine Room',
			exploreArtists: 'Artifices Engine Room Records Explorare'
		};
	}

	const catWord = loc === 'en-gb' || loc === 'en-ca' ? 'catalogue' : 'catalog';
	const catCap = loc === 'en-gb' || loc === 'en-ca' ? 'Catalogue' : 'Catalog';
	return {
		tabTitle: (/** @type {number} */ code) => `Page Not Found (${code}) | The Listening Room`,
		eyebrow: (/** @type {number} */ code) => `${catCap} Notice • ${code}`,
		heading404: 'Recording or Page Not Found',
		headingOther: 'Something Went Wrong',
		body404: `We could not find that song, album, or page in The Listening Room ${catWord}. Choose a destination below to explore Engine Room Records releases, lyrics, and story lore.`,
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
 * Returns complete 9-language structured copy for `/behind-the-scenes`.
 * @param {string} rawLocale
 */
export function getBehindTheScenesCopy(rawLocale) {
	const loc = normLoc(rawLocale);

	if (loc === 'x-valdauran') {
		return {
			tabTitle: 'Rèire-scèna : IA e Procèssus Creatiu | La Sala d’Escota',
			badge: 'Darrièr lo Ridèu • Transparéncia sus l’IA',
			h1: 'Rèire-scèna : l’IA e lo Procèssus Creatiu',
			heroHtml:
				'La transparéncia es nòstra règla d’aur. Cada grop, album conceptual, opèra rock e livret dins <strong class="text-white">La Sala d’Escota</strong> e dins tot l’univèrs <strong class="text-white">RaggieSoft Media</strong> es lo fruch d’un trabalh d’estúdio prigondament collaboratiu entre direccion umana, engenhariá informatica assistida e sintèsi sonòra generativa. Vaquí cossí nòstres disques son escriches, adobats e masterizats.',
			pillarsHeading: 'Los Tres Pilars de l’Estúdio',
			pillarsSub:
				'Cossí l’experiéncia viscuda umana, la modelizacion lingüistica e la sintèsi vocala trabalhan ensemble sus cada parucion.',
			pillars: [
				{
					num: '01',
					title: 'L’Autor e Productor',
					sub: 'Michael Ragsdale (Uman)',
					kicker: 'Concèpte, Rècit e Direccion Executiva',
					body: 'L’arquitècte de l’univèrs. Cada projècte RaggieSoft comença e s’acaba amb l’intencion, l’emocion e l’experiéncia viscuda umana — de la representacion del andicap e de l’accessibilitat fins a l’istòria sus quaranta ans d’Engine Room Records.',
					bullets: [
						'Desvolopa las grandas cronologias narrativas, las biografias dels grops e la pròsa dels romans companhons.',
						'Esبòssa los concèptes lirics inicials, los arcs emocionals e la direccion musicala de cada epòca (de las bandas sonòras 16-bit fins al rock d’estadi dels ans 1980).',
						'Agís coma productor executiu final, curador e editor — escotant cada presa e validant cada master.'
					]
				},
				{
					num: '02',
					title: 'Lo Coautor e Adobaire',
					sub: 'Google Antigravity (Propulsat per Gemini)',
					kicker: 'Estructura Lirica e Particions d’Estúdio',
					body: 'Lo coautor creatiu e partenari d’estúdio. Antigravity ajuda a far viure l’experiéncia de La Sala d’Escota tot en collaborant amb Michael per estructurar las parolas e los plans d’adobament.',
					bullets: [
						'Manten lo lector àudio sens copadura, las parolas sincronizadas, la Ràdio Opèra Rock e lo catalòg d’albums d’aquesta plataforma.',
						'Afina la metrica dels vèrses, las rimas e los passatges vocals linha per linha dins los duòs.',
						'Traduís la vision musicala en fuèlhas d’estúdio precisas amb los tempos, las tonalitats e las intradas instrumentales.'
					]
				},
				{
					num: '03',
					title: 'La Cabina d’Estúdio',
					sub: 'Suno v6 (IA Àudio Comerciala)',
					kicker: 'Interpretacion de Session e Sintèsi Vocala',
					body: 'Los musicians de session en cabina. Suno recep nòstras fuèlhas de parolas finalizadas, las indicacions d’adobament e los paramètres estilistics per sintetizar las interpretacions vocalas e instrumentalas.',
					bullets: [
						'Sintetiza d’adobaments originals multi-instruments, de sòlos de guitarra, de napas analogicas e d’armonias vocalas.',
						'Permet las re-orquestracions narrativas — fasent evoluir una maqueta acostica de 1990 cap a un imne rock d’estadi de 2004.',
						'Fonciona jos un abonament comercial garantissent totes los dreches de difusion sus las plataformas mondialas.'
					]
				}
			],
			philHeading: 'La Filosofia de Direccion d’Estúdio e de Produccion',
			philSub:
				'Produire d’albums conceptuals coerents e d’opèras rock en mantun acte se fa pas en quichant sus un simple boton. Exigís un metòde d’estúdio rigorós e reproductible.',
			philCards: [
				{
					title: '1. Zèro Referéncia Jos Drech d’Autor',
					bodyHtml:
						'Utilizam pas jamai de noms d’artistas reals, de grops existents o de títols protegits dins nòstras indicacions d’estil. Cada cançon es bastida unicament a partir de descriptors acostics, d’epòca, de tempo, de tonalitat e d’instrumentacion (per ex. <em>rock melodic dels ans 1980, coires sintetizats polifonics, caissa clara amb reverberacion, 128 BPM, Re Major</em>) per garantir un son 100 % original.'
				},
				{
					title: '2. Mestresa Fonetica de la Prononciacion',
					bodyHtml:
						'Los modèls vocals legisson sovent mal los acronims o los luòcs de Virgínia e dels Apalaches. Dins nòstras fuèlhas d’estúdio, escrivèm de transcripcions foneticas sur mesura (coma <em class="font-semibold text-slate-200">« See-Pea-Eye »</em> per Commonwealth Polytechnic Institute) tot en afichant las parolas literàrias exactas dins La Sala d’Escota.'
				},
				{
					title: '3. Precision Diacritica e Culturala',
					bodyHtml:
						'Exigissèm una escritura tipografica exacta dels noms autoctòns e regionals dins totas las parolas e los tèxtes. Per exemple, impausam la grafia Pitjantjatjara precisa <strong class="text-white">Uluṟu</strong> (en refusant lo nom colonial e l’escritura sens diacritic), e respectam los accents de luòcs coma <strong class="text-white">Québec</strong> e <strong class="text-white">Montréal</strong>.'
				},
				{
					title: '4. Masterizacion en Mantes Nivèls de Qualitat',
					bodyHtml:
						'Cada master WAV final passa per una normalizacion sonòra e un encodatge en mantes formats : <strong class="text-white">320 kbps Nauta Qualitat</strong> e <strong class="text-white">128 kbps Economia de donadas</strong> per l’escota gratuita dirèctament aicí dins La Sala d’Escota ; <strong class="text-white">V0 MP3/OGG</strong> pels telecargaments numerics ; e <strong class="text-white">WAV/FLAC 24-bit</strong> sens compression pels archius audifils sus Fourthwall e las plataformas d’escota.'
				},
				{
					title: '5. Fuèlhas de Referéncia Visuala',
					bodyHtml:
						'Puslèu que d’improvisar cada pocheta d’album, tenèm de fuèlhas de referéncia canonicas pels personatges e los veïculs — garantissent que lo fautuèlh manual de Ryan, l’autobús de planchièr bas Prairie Coachworks RLFD30 de 2004 e l’identitat visuala de cada grop demòren fidèls d’un album a l’autre.'
				},
				{
					title: '6. Catalòg Narratiu Tancat (Cap de Somission)',
					bodyHtml:
						'Engine Room Records es un univèrs fictiu interconnectat ont cada grop es una identitat musicala creada per Michael Ragsdale. Coma s’agís d’un projècte narratiu tancat, signam pas d’artistas extèrnes e acceptam pas cap de maqueta non sollicitada.'
				}
			],
			fictionAria: 'Mencion d’univèrs e d’entitats fictivas',
			fictionHeading: 'Mencion d’Òbra de Ficcion (Personas, Grops e Institucions Fictius)',
			fictionHtml:
				'Totes los grops, musicians, personatges, biografias, universitats (inclusent <strong>Commonwealth Polytechnic Institute / CPI</strong>, <strong>The Forgers</strong>, <strong>The Ironheads</strong>, <strong>The Crucible</strong>, <strong>Virginia Dominion University / VDU</strong>, <strong>Piedmont Virginia University / PVU</strong> e <strong>Monongahela State University / MSU</strong>), societats (inclusent <strong>OmniCorp</strong>, <strong>Apex Records</strong>, <strong>Prairie Coachworks</strong> e <strong>Sainte-Claire</strong>), malhums de transpòrt (<strong>Blue Ridge Transit</strong>), contractes, fidúcias e eveniments istorics presentats dins Engine Room Records, La Sala d’Escota e l’univèrs RaggieSoft son entièrament d’òbras de ficcion. Tota semblança amb de personas realas (vivas o defuntas), d’entrepresas, d’institucions academicas o d’eveniments es purament fortuïta.',
			licBadge: 'Cultura Dobèrta • Autorizacions Comercialas',
			licHeading: 'Licéncias e Usatge Comercial',
			licBodyHtml:
				'Lo còde font de nòstra plataforma es publicat jos la <strong class="text-white">Licéncia MIT</strong>, e nòstres tèxtes narratius, parolas e flux d’escota web son partatjats jos <strong class="text-white">CC BY-SA 4.0</strong> (o la licéncia de vòstra plataforma d’escota). Avètz besonh d’una licéncia comerciala de sincronizacion per un filme, un jòc o un projècte monetizat auprès de <strong class="text-white">Michael Ragsdale</strong> ?',
			licPrimaryBtn: 'Demandar una Licéncia Comerciala',
			licSecondaryBtn: 'Condicions e Detalhs de Licéncia →',
			shareTitle: 'Rèire-scèna : l’IA e lo Procèssus Creatiu',
			shareSub: 'La Sala d’Escota — Engine Room Records',
			shareDesc:
				'Passatz darrièr lo ridèu de La Sala d’Escota per veire cossí l’escritura umana, Google Antigravity e Suno v6 collabòran sus Engine Room Records.'
		};
	}

	if (loc === 'fr-ca' || loc === 'fr') {
		return {
			tabTitle: 'Coulisses : l’IA et le processus créatif | La Salle d’écoute',
			badge: 'En coulisses • Transparence sur l’IA',
			h1: 'Coulisses : l’IA et le processus créatif',
			heroHtml:
				'La transparence est notre point de départ. Chaque groupe, album conceptuel, opéra rock et livret dans <strong class="text-white">La Salle d’écoute</strong> et à travers l’univers <strong class="text-white">RaggieSoft Media</strong> est le fruit d’un travail de studio étroitement collaboratif entre direction humaine, ingénierie logicielle assistée et synthèse audio générative. Voici comment nos disques sont écrits, arrangés et matriçés.',
			pillarsHeading: 'Les trois piliers du studio',
			pillarsSub:
				'Comment le vécu humain, la modélisation linguistique et la synthèse audio neuronale collaborent sur chaque parution.',
			pillars: [
				{
					num: '01',
					title: 'L’auteur et réalisateur',
					sub: 'Michael Ragsdale (Humain)',
					kicker: 'Concept, récit et direction exécutive',
					body: 'L’architecte de l’univers. Chaque projet RaggieSoft commence et se termine par l’intention, l’émotion et le vécu humains — de la représentation du handicap et de l’accessibilité jusqu’aux quarante ans d’histoire d’Engine Room Records.',
					bullets: [
						'Développe les grandes chronologies narratives, les biographies des groupes et la prose des romans compagnons.',
						'Ébauche les concepts lyriques initiaux, les arcs émotionnels et la direction musicale propre à chaque époque (des trames sonores 16 bits au rock de stade des années 1980).',
						'Agit comme producteur exécutif final, directeur artistique et monteur — écoutant chaque prise et approuvant chaque bande maîtresse.'
					]
				},
				{
					num: '02',
					title: 'Le coauteur et arrangeur',
					sub: 'Google Antigravity (propulsé par Gemini)',
					kicker: 'Structure lyrique et grilles d’arrangement',
					body: 'Le coauteur créatif et partenaire de studio. Antigravity aide à maintenir l’expérience de La Salle d’écoute tout en collaborant avec Michael pour structurer les paroles et les feuilles de route d’arrangement.',
					bullets: [
						'Maintient le lecteur audio continu, les paroles synchronisées, la Radio Opéra Rock et le catalogue d’albums de cette plateforme.',
						'Peaufine la métrique des vers, les schémas de rimes et les relais vocaux ligne par ligne dans les duos.',
						'Traduit la vision musicale en feuilles de studio détaillées avec tempos exacts, tonalités et repères d’instruments.'
					]
				},
				{
					num: '03',
					title: 'La cabine de studio',
					sub: 'Suno v6 (IA audio commerciale)',
					kicker: 'Interprétation en studio et synthèse vocale',
					body: 'Les musiciens de studio en cabine. Suno prend nos feuilles de paroles finalisées, nos repères d’arrangement et nos paramètres stylistiques pour synthétiser les interprétations vocales et instrumentales.',
					bullets: [
						'Synthétise des arrangements originaux multi-instruments, des solos de guitare, des nappes analogiques et des harmonies vocales.',
						'Prend en charge les réorchestrations narratives — permettant de faire évoluer une maquette acoustique de 1990 vers un hymne rock de stade de 2004.',
						'Fonctionne sous abonnement commercial garantissant l’ensemble des droits de diffusion sur les services d’écoute mondiaux.'
					]
				}
			],
			philHeading: 'La philosophie de direction studio et de production',
			philSub:
				'Produire des albums conceptuels cohérents et des opéras rock en plusieurs actes ne consiste pas à appuyer sur un seul bouton. Cela exige une méthode rigoureuse et reproductible.',
			philCards: [
				{
					title: '1. Zéro référence protégée par le droit d’auteur',
					bodyHtml:
						'Nous n’utilisons jamais de noms d’artistes réels, de groupes existants ou de titres protégés dans nos directives de style. Chaque piste repose strictement sur des descripteurs acoustiques, d’époque, de tempo, de tonalité et d’instrumentation (p. ex. <em>rock mélodique des années 1980, cuivres analogiques polyphoniques, caisse claire à réverbération, 128 BPM, ré majeur</em>) pour garantir un son 100 % original.'
				},
				{
					title: '2. Contrôle phonétique de la prononciation',
					bodyHtml:
						'Les modèles vocaux lisent souvent mal les acronymes ou les lieux de Virginie et des Appalaches. Dans nos feuilles de studio, nous rédigeons des graphies phonétiques sur mesure (comme <em class="font-semibold text-slate-200">« See-Pea-Eye »</em> pour Commonwealth Polytechnic Institute) tout en affichant les paroles littéraires exactes dans La Salle d’écoute.'
				},
				{
					title: '3. Précision diacritique et culturelle',
					bodyHtml:
						'Nous exigeons une représentation typographique exacte des noms autochtones et régionaux dans toutes les paroles et tous les récits. Par exemple, nous imposons la graphie pitjantjatjara précise <strong class="text-white">Uluṟu</strong> (en rejetant à la fois le nom colonial et la graphie sans diacritique), et respectons les accents de lieux comme <strong class="text-white">Québec</strong> et <strong class="text-white">Montréal</strong>.'
				},
				{
					title: '4. Matriçage audio multiniveau',
					bodyHtml:
						'Chaque bande maîtresse WAV passe par une normalisation sonore et un encodage multiniveau : <strong class="text-white">320 kbps Haute Qualité</strong> et <strong class="text-white">128 kbps Économie de données</strong> pour l’écoute gratuite directement ici dans La Salle d’écoute ; <strong class="text-white">V0 MP3/OGG</strong> pour les téléchargements numériques ; et <strong class="text-white">WAV/FLAC 24 bits</strong> non compressé pour les archives audiophiles sur Fourthwall et les plateformes mondiales.'
				},
				{
					title: '5. Fiches de référence visuelle',
					bodyHtml:
						'Plutôt que de compter sur des consignes improvisées pour les pochettes, nous tenons des fiches de référence canoniques pour les personnages et les véhicules — assurant que le fauteuil roulant manuel de Ryan, l’autobus à plancher surbaissé Prairie Coachworks RLFD30 de 2004 et l’identité visuelle de chaque groupe demeurent cohérents d’un album à l’autre.'
				},
				{
					title: '6. Catalogue narratif fermé (aucune soumission)',
					bodyHtml:
						'Engine Room Records est un univers fictif interconnecté où chaque groupe est une identité musicale créée par Michael Ragsdale. Comme il s’agit d’un projet narratif fermé, nous ne signons aucun artiste externe et n’acceptons aucune maquette non sollicitée.'
				}
			],
			fictionAria: 'Avis d’univers et d’entités fictifs',
			fictionHeading: 'Avis d’œuvre de fiction (personnes, groupes et institutions fictifs)',
			fictionHtml:
				'Tous les groupes, musiciens, personnages, biographies, universités (y compris <strong>Commonwealth Polytechnic Institute / CPI</strong>, <strong>The Forgers</strong>, <strong>The Ironheads</strong>, <strong>The Crucible</strong>, <strong>Virginia Dominion University / VDU</strong>, <strong>Piedmont Virginia University / PVU</strong> et <strong>Monongahela State University / MSU</strong>), sociétés (y compris <strong>OmniCorp</strong>, <strong>Apex Records</strong>, <strong>Prairie Coachworks</strong> et <strong>Sainte-Claire</strong>), sociétés de transport (<strong>Blue Ridge Transit</strong>), contrats juridiques, fiducies et événements historiques présentés dans Engine Room Records, La Salle d’écoute et l’univers RaggieSoft sont entièrement fictifs. Toute ressemblance avec des personnes réelles (vivantes ou décédées), des entreprises, des établissements d’enseignement ou des événements est purement fortuite.',
			licBadge: 'Culture libre • Autorisations commerciales',
			licHeading: 'Licences et utilisation commerciale',
			licBodyHtml:
				'Le code source de notre plateforme est publié sous <strong class="text-white">licence MIT</strong>, et nos récits, nos paroles et nos flux d’écoute Web sont partagés sous <strong class="text-white">CC BY-SA 4.0</strong> (ou selon la licence de votre plateforme d’écoute). Vous avez besoin d’une licence commerciale de synchronisation pour un film, un jeu ou un projet monétisé auprès de <strong class="text-white">Michael Ragsdale</strong> ?',
			licPrimaryBtn: 'Demander une licence commerciale',
			licSecondaryBtn: 'Conditions et détails des licences →',
			shareTitle: 'Coulisses : l’IA et le processus créatif',
			shareSub: 'La Salle d’écoute — Engine Room Records',
			shareDesc:
				'Découvrez les coulisses de La Salle d’écoute et voyez comment la narration humaine, Google Antigravity et Suno v6 collaborent sur Engine Room Records.'
		};
	}

	if (loc === 'de') {
		return {
			tabTitle: 'Hinter den Kulissen: KI & kreativer Prozess | Der Hörraum',
			badge: 'Blick hinter den Vorhang • KI-Transparenz',
			h1: 'Hinter den Kulissen: KI & der kreative Prozess',
			heroHtml:
				'Transparenz ist unser Fundament. Jede Band, jedes Konzeptalbum, jede Rockoper und jedes Booklet im <strong class="text-white">Hörraum</strong> und im gesamten Universum von <strong class="text-white">RaggieSoft Media</strong> entsteht in einem eng abgestimmten Studio-Zusammenspiel aus menschlicher Regie, KI-gestützter Softwareentwicklung und generativer Klangsynthese. Hier erfahren Sie, wie unsere Alben geschrieben, arrangiert und gemastert werden.',
			pillarsHeading: 'Die drei Säulen des Studios',
			pillarsSub:
				'Wie menschliche Lebenserfahrung, Sprachmodelle und neuronale Klangsynthese bei jeder Veröffentlichung zusammenwirken.',
			pillars: [
				{
					num: '01',
					title: 'Der Autor & Produzent',
					sub: 'Michael Ragsdale (Mensch)',
					kicker: 'Konzept, Erzählwelt & Gesamtleitung',
					body: 'Der Architekt des Universums. Jedes RaggieSoft-Projekt beginnt und endet mit menschlicher Absicht, Emotion und gelebter Erfahrung — von der Darstellung von Behinderung und Barrierefreiheit bis zur vierzigjährigen Geschichte von Engine Room Records.',
					bullets: [
						'Entwickelt die übergreifenden Zeitlinien, Bandbiografien und die Prosa der Begleitromane.',
						'Entwirft erste Textkonzepte, emotionale Spannungsbögen und die epochenspezifische musikalische Ausrichtung (von 16-Bit-Soundtracks bis zum Stadionrock der 1980er-Jahre).',
						'Verantwortet als ausführender Produzent, Kurator und Lektor die Endabnahme — prüft jede Aufnahme und gibt jedes Master frei.'
					]
				},
				{
					num: '02',
					title: 'Der Co-Autor & Arrangeur',
					sub: 'Google Antigravity (auf Basis von Gemini)',
					kicker: 'Textstruktur & Arrangement-Partituren',
					body: 'Der kreative Co-Autor und Sparringspartner im Studio. Antigravity pflegt das Hörerlebnis im Hörraum und arbeitet gemeinsam mit Michael an Liedtexten und detaillierten Arrangement-Plänen.',
					bullets: [
						'Betreut den unterbrechungsfreien Audio-Player, die synchronisierten Liedtexte, das Rockopern-Radio und den Albumkatalog dieser Plattform.',
						'Verfeinert Versmaß, Reimschemata und zeilenweise Duett-Übergaben.',
						'Übersetzt die musikalische Vision in präzise Studio-Vorlagen mit exakten Tempi, Tonarten und Instrumenteneinsätzen.'
					]
				},
				{
					num: '03',
					title: 'Die Studiokabine',
					sub: 'Suno v6 (Kommerzielle Audio-KI)',
					kicker: 'Studio-Einspielung & Gesangssynthese',
					body: 'Die Studiomusiker in der Aufnahmekabine. Suno setzt unsere fertigen Textblätter, Arrangement-Vorgaben und Stilparameter in Gesangs- und Instrumentalaufnahmen um.',
					bullets: [
						'Synthetisiert eigenständige Mehrspur-Arrangements, Gitarrensoli, analoge Synthesizer-Flächen und Gesangsharmonien.',
						'Unterstützt Neu-Arrangements über Epochen hinweg — etwa die Weiterentwicklung eines akustischen Demos von 1990 zu einer Stadionrock-Hymne von 2004.',
						'Arbeitet unter einem kommerziellen Abonnement mit vollständiger Rechtefreigabe für weltweite Streaming-Dienste.'
					]
				}
			],
			philHeading: 'Studio-Methodik & Produktionsphilosophie',
			philSub:
				'Stimmige Konzeptalben und mehraktige Rockopern entstehen nicht auf Knopfdruck. Sie erfordern eine disziplinierte, reproduzierbare Studio-Methodik.',
			philCards: [
				{
					title: '1. Keine urheberrechtlich geschützten Vorlagen',
					bodyHtml:
						'Wir verwenden in unseren Stilvorgaben niemals reale Künstlernamen, Bandnamen oder geschützte Liedtitel. Jedes Stück wird ausschließlich über akustische Merkmale, Epoche, Tempo, Tonart und Instrumentierung beschrieben (z. B. <em>1980er-Melodic-Rock, polyphone Analog-Synth-Bläser, Gated-Reverb-Snare, 128 BPM, D-Dur</em>), um ein 100 % eigenständiges Klangbild zu gewährleisten.'
				},
				{
					title: '2. Phonetische Aussprachesteuerung',
					bodyHtml:
						'Neuronale Gesangsmodelle sprechen Abkürzungen oder Ortsnamen aus Virginia und den Appalachen oft falsch aus. In unseren Studio-Bögen notieren wir daher gezielte Lautschriften (etwa <em class="font-semibold text-slate-200">„See-Pea-Eye“</em> für Commonwealth Polytechnic Institute), während im Hörraum der reguläre Liedtext erscheint.'
				},
				{
					title: '3. Diakritische & kulturelle Sorgfalt',
					bodyHtml:
						'Wir achten in allen Liedtexten und Begleittexten auf die exakte Schreibweise indigener und regionaler Eigennamen. So verwenden wir verbindlich die präzise Pitjantjatjara-Schreibweise <strong class="text-white">Uluṟu</strong> (und lehnen sowohl den kolonialen Namen als auch die unakzentuierte Form ab) sowie korrekte Akzente für Orte wie <strong class="text-white">Québec</strong> und <strong class="text-white">Montréal</strong>.'
				},
				{
					title: '4. Mehrstufiges Audio-Mastering',
					bodyHtml:
						'Jedes fertige WAV-Master durchläuft eine Lautheitsnormalisierung und wird in mehreren Qualitätsstufen bereitgestellt: <strong class="text-white">320 kbps Hohe Qualität</strong> und <strong class="text-white">128 kbps Datensparmodus</strong> für das kostenlose Hören direkt hier im Hörraum, <strong class="text-white">V0 MP3/OGG</strong> für digitale Downloads sowie unkomprimiertes <strong class="text-white">24-Bit WAV/FLAC</strong> für audiophile Archive auf Fourthwall und weltweiten Streaming-Plattformen.'
				},
				{
					title: '5. Visuelle Referenzbögen',
					bodyHtml:
						'Statt Albumcover dem Zufall einzelner Texteingaben zu überlassen, pflegen wir feste Figuren- und Fahrzeug-Referenzbögen — damit Ryans manueller Rollstuhl, der Niederflurbus Prairie Coachworks RLFD30 (Baujahr 2004) und das Erscheinungsbild jeder Band über alle Alben hinweg konsistent bleiben.'
				},
				{
					title: '6. Geschlossenes Erzählensemble (Keine Einsendungen)',
					bodyHtml:
						'Engine Room Records ist ein zusammenhängendes Erzähluniversum, in dem jede Band eine von Michael Ragsdale geschaffene Musik-Persona innerhalb der Geschichte ist. Da es sich um ein geschlossenes Erzählprojekt handelt, nehmen wir keine externen Künstler unter Vertrag und akzeptieren keine unverlangten Demo-Einsendungen.'
				}
			],
			fictionAria: 'Hinweis zum fiktiven Universum und zu fiktiven Institutionen',
			fictionHeading: 'Fiktionshinweis (Alle Personen, Bands & Institutionen sind frei erfunden)',
			fictionHtml:
				'Alle Bands, Musiker, Figuren, Biografien, Universitäten (einschließlich <strong>Commonwealth Polytechnic Institute / CPI</strong>, <strong>The Forgers</strong>, <strong>The Ironheads</strong>, <strong>The Crucible</strong>, <strong>Virginia Dominion University / VDU</strong>, <strong>Piedmont Virginia University / PVU</strong> und <strong>Monongahela State University / MSU</strong>), Unternehmen (einschließlich <strong>OmniCorp</strong>, <strong>Apex Records</strong>, <strong>Prairie Coachworks</strong> und <strong>Sainte-Claire</strong>), Verkehrsbetriebe (<strong>Blue Ridge Transit</strong>), Rechtsverträge, Stiftungen und historischen Ereignisse bei Engine Room Records, im Hörraum und im gesamten RaggieSoft-Universum sind Werke der Fiktion. Jede Ähnlichkeit mit tatsächlichen Personen (lebend oder verstorben), realen Unternehmen, Bildungseinrichtungen oder Ereignissen ist rein zufällig.',
			licBadge: 'Offene Kultur • Kommerzielle Freigaben',
			licHeading: 'Lizenzierung & kommerzielle Nutzung',
			licBodyHtml:
				'Der Quellcode unserer Plattform steht unter der <strong class="text-white">MIT-Lizenz</strong>, und unsere Erzähltexte, Liedtexte und Web-Streams werden unter <strong class="text-white">CC BY-SA 4.0</strong> (bzw. der Lizenz Ihres Streaming-Dienstes) geteilt. Benötigen Sie eine kommerzielle Synchronisationslizenz oder eine Ausnahme von der ShareAlike-Pflicht für Film, Spiel oder ein kommerzielles Projekt direkt von <strong class="text-white">Michael Ragsdale</strong>?',
			licPrimaryBtn: 'Kommerzielle Lizenz anfragen',
			licSecondaryBtn: 'Bedingungen & Lizenzdetails →',
			shareTitle: 'Hinter den Kulissen: KI & der kreative Prozess',
			shareSub: 'Der Hörraum — Engine Room Records',
			shareDesc:
				'Blicken Sie hinter die Kulissen des Hörraums und entdecken Sie, wie menschliches Erzählen, Google Antigravity und Suno v6 bei Engine Room Records zusammenarbeiten.'
		};
	}

	if (loc === 'cs') {
		return {
			tabTitle: 'Zákulisí: Umělá inteligence a tvůrčí proces | Poslechová místnost',
			badge: 'Pohled za oponu • Transparentnost AI',
			h1: 'Zákulisí: Umělá inteligence a tvůrčí proces',
			heroHtml:
				'Transparentnost je naším základem. Každá kapela, koncepční album, rocková opera i booklet v <strong class="text-white">Poslechové místnosti</strong> a napříč celým světem <strong class="text-white">RaggieSoft Media</strong> vznikají v úzké studiové spolupráci lidského vedení, softwarového inženýrství a generativní zvukové syntézy. Zde je pohled do zákulisí toho, jak se naše desky píší, aranžují a masterují.',
			pillarsHeading: 'Tři pilíře studia',
			pillarsSub:
				'Jak lidská životní zkušenost, jazykové modely a neuronová syntéza zvuku spolupracují na každé nahrávce.',
			pillars: [
				{
					num: '01',
					title: 'Autor a producent',
					sub: 'Michael Ragsdale (člověk)',
					kicker: 'Koncept, příběhový svět a produkční vedení',
					body: 'Architekt celého univerza. Každý projekt RaggieSoft začíná i končí lidským záměrem, emocemi a prožitou zkušeností — od zobrazení hendikepu a přístupnosti až po čtyřicetiletou historii Engine Room Records.',
					bullets: [
						'Rozvíjí hlavní příběhové časové osy, biografie kapel a prózu doprovodných románů.',
						'Navrhuje výchozí textové koncepty, emoční oblouky a dobové hudební směřování (od 16bitových herních soundtracků až po stadionový rock 80. let).',
						'Působí jako výkonný producent, kurátor a editor — poslouchá každou verzi a schvaluje každý výsledný master.'
					]
				},
				{
					num: '02',
					title: 'Spoluautor a aranžér',
					sub: 'Google Antigravity (poháněno modelem Gemini)',
					kicker: 'Struktura textů a aranžérské partitury',
					body: 'Tvůrčí spoluautor a studiový partner. Antigravity pomáhá rozvíjet prostředí Poslechové místnosti a spolupracuje s Michaelem na stavbě písňových textů a studiových aranžmá.',
					bullets: [
						'Pečuje o plynulý hudební přehrávač, synchronizované texty, Rádio rockových oper a katalog alb této platformy.',
						'Piluje rytmus veršů, rýmová schémata a střídání hlasů v duetech.',
						'Převádí hudební vizi do podrobných studiových rozpisů s přesným tempem, tóninou a nástupy nástrojů.'
					]
				},
				{
					num: '03',
					title: 'Studiová kabina',
					sub: 'Suno v6 (komerční zvuková AI)',
					kicker: 'Studiová interpretace a vokální syntéza',
					body: 'Studioví hudebníci v nahrávací kabině. Suno přebírá naše hotové texty, aranžérské pokyny a stylové parametry a vytváří vokální i instrumentální party.',
					bullets: [
						'Syntetizuje původní vícenástrojová aranžmá, kytarová sóla, analogové syntezátorové plochy i vokální harmonie.',
						'Umožňuje dobové přepracování skladeb — například proměnu akustického dema z roku 1990 v plnohodnotnou stadionovou hymnu roku 2004.',
						'Běží pod komerčním předplatným s plným vypořádáním práv pro celosvětové streamovací služby.'
					]
				}
			],
			philHeading: 'Studiová metodika a filozofie produkce',
			philSub:
				'Vytvořit ucelená koncepční alba a vícedílné rockové opery neznamená stisknout jedno tlačítko. Vyžaduje to promyšlený a opakovatelný tvůrčí postup.',
			philCards: [
				{
					title: '1. Nulové odkazy na cizí autorská díla',
					bodyHtml:
						'Ve stylových zadáních nikdy nepoužíváme jména skutečných interpretů, kapel ani názvy cizích písní. Každá skladba je vystavěna výhradně z akustických, dobových, tempových, tóninových a nástrojových popisů (např. <em>melodický rock 80. let, polyfonní analogové syntezátory, bicí s gated reverbem, 128 BPM, D dur</em>), aby byl zvuk 100% původní.'
				},
				{
					title: '2. Fonetické řízení výslovnosti',
					bodyHtml:
						'Vokální modely často chybně čtou zkratky nebo místopisné názvy z Virginie a Appalačských hor. Ve studiových podkladech proto píšeme přesné fonetické přepisy (například <em class="font-semibold text-slate-200">„See-Pea-Eye“</em> pro Commonwealth Polytechnic Institute), zatímco v Poslechové místnosti vidíte spisovný text písně.'
				},
				{
					title: '3. Diakritická a kulturní přesnost',
					bodyHtml:
						'Ve všech textech i příbězích dbáme na přesný zápis původních a regionálních jmen. Vyžadujeme například přesný zápis v jazyce Pitjantjatjara <strong class="text-white">Uluṟu</strong> (odmítáme koloniální název i zápis bez diakritiky) a důsledně dodržujeme diakritiku u míst jako <strong class="text-white">Québec</strong> a <strong class="text-white">Montréal</strong>.'
				},
				{
					title: '4. Vícestupňový mastering zvuku',
					bodyHtml:
						'Každý hotový master WAV prochází normalizací hlasitosti a kódováním do několika úrovní: <strong class="text-white">320 kbps Vysoká kvalita</strong> a <strong class="text-white">128 kbps Úspora dat</strong> pro bezplatný poslech přímo zde v Poslechové místnosti; <strong class="text-white">V0 MP3/OGG</strong> pro digitální stažení; a nekomprimované <strong class="text-white">24bitové WAV/FLAC</strong> pro audiofilské archivy na Fourthwallu a světových platformách.'
				},
				{
					title: '5. Vizuální referenční listy',
					bodyHtml:
						'Namísto jednorázových textových zadání pro obaly alb udržujeme kanonické referenční listy postav a vozidel — aby Ryanův mechanický vozík, nízkopodlažní autobus Prairie Coachworks RLFD30 z roku 2004 i vizuální tvář každé kapely zůstávaly věrné od alba k albu.'
				},
				{
					title: '6. Uzavřený příběhový katalog (nepřijímáme dema)',
					bodyHtml:
						'Engine Room Records je propojený fiktivní svět, v němž je každá kapela příběhovou hudební personou vytvořenou Michaelem Ragsdalem. Protože jde o uzavřený autorský projekt, nezastupujeme externí hudebníky a nepřijímáme nevyžádané demonahrávky.'
				}
			],
			fictionAria: 'Upozornění na fiktivní svět a fiktivní subjekty',
			fictionHeading:
				'Upozornění na fiktivní dílo (všechny osoby, kapely a instituce jsou smyšlené)',
			fictionHtml:
				'Všechny kapely, hudebníci, postavy, biografie, univerzity (včetně <strong>Commonwealth Polytechnic Institute / CPI</strong>, <strong>The Forgers</strong>, <strong>The Ironheads</strong>, <strong>The Crucible</strong>, <strong>Virginia Dominion University / VDU</strong>, <strong>Piedmont Virginia University / PVU</strong> a <strong>Monongahela State University / MSU</strong>), společnosti (včetně <strong>OmniCorp</strong>, <strong>Apex Records</strong>, <strong>Prairie Coachworks</strong> a <strong>Sainte-Claire</strong>), dopravní podniky (<strong>Blue Ridge Transit</strong>), právní smlouvy, svěřenské fondy a historické události zobrazené v rámci Engine Room Records, Poslechové místnosti a světa RaggieSoft jsou zcela fiktivní. Jakákoli podobnost se skutečnými osobami (žijícími či zesnulými), firmami, vzdělávacími institucemi nebo událostmi je čistě náhodná.',
			licBadge: 'Otevřená kultura • Komerční licence',
			licHeading: 'Licencování a komerční využití',
			licBodyHtml:
				'Zdrojový kód naší platformy je vydán pod <strong class="text-white">licencí MIT</strong> a naše příběhové texty, texty písní i webové streamy jsou sdíleny pod <strong class="text-white">CC BY-SA 4.0</strong> (případně pod licencí vaší streamovací služby). Potřebujete komerční synchronizační licenci pro film, hru nebo komerční projekt přímo od <strong class="text-white">Michaela Ragsdala</strong>?',
			licPrimaryBtn: 'Požádat o komerční licenci',
			licSecondaryBtn: 'Podmínky a podrobnosti licencí →',
			shareTitle: 'Zákulisí: Umělá inteligence a tvůrčí proces',
			shareSub: 'Poslechová místnost — Engine Room Records',
			shareDesc:
				'Nahlédněte za oponu Poslechové místnosti a zjistěte, jak lidské vyprávění, Google Antigravity a Suno v6 spolupracují na nahrávkách Engine Room Records.'
		};
	}

	if (loc === 'la') {
		return {
			tabTitle: 'Post Scaenam: Ars Artificialis et Opus Creandi | Conclave Auditionis',
			badge: 'Post Velum • Perspicuitas Artis',
			h1: 'Post Scaenam: Ars Artificialis et Ratio Creandi',
			heroHtml:
				'Perspicuitas fundamentum nostrum est. Omnis grex musicus, omne album, omnis opera musica et omne libellum intra <strong class="text-white">Conclave Auditionis</strong> atque per orbem <strong class="text-white">RaggieSoft Media</strong> ex arta societate inter consilium humanum, artem programmandi et synthesim sonorum nascitur. Ecce quomodo alba nostra scribuntur, componuntur et perficiuntur.',
			pillarsHeading: 'Tres Columnae Officinae Musicae',
			pillarsSub:
				'Quomodo usus vitae humanae, exemplaria sermonis et synthesis sonorum in omni editione conspirant.',
			pillars: [
				{
					num: '01',
					title: 'Scriptor et Dux Operis',
					sub: 'Michael Ragsdale (Homo)',
					kicker: 'Consilium, Fabula et Moderatio Summaria',
					body: 'Architectus totius orbis. Omne opus RaggieSoft ab animo, affectu usuque humano incipit et ad eum redit — a digna repraesentatione debilitatis atque accessibilitatis usque ad quadraginta annorum historiam Engine Room Records.',
					bullets: [
						'Ordines temporum, vitas gregum musicorum et orationem librorum comitantium componit.',
						'Prima argumenta carminum, motus animorum et modos cuiusque aetatis delineat.',
						'Ut summus moderator et curator omnem vocem probat atque omne exemplar finale confirmat.'
					]
				},
				{
					num: '02',
					title: ' Socius Scribendi et Disponendi',
					sub: 'Google Antigravity (vi Gemini fultum)',
					kicker: 'Structura Carminum et Tabulae Modorum',
					body: 'Socius creativus in officina. Antigravity Conclave Auditionis sustinet atque cum Michaele collaborat ad verba carminum et descriptiones instrumentorum componendas.',
					bullets: [
						'Instrumentum auditionis perpetuae, verba tempori aptata, Radiophoniam Operarum et indicem alborum tuetur.',
						'Metra versuum, consonantias et vices canendi in carminibus duorum expolit.',
						'Consilium musicum in tabulas accuratas cum celeritate, tonis et signis instrumentorum convertit.'
					]
				},
				{
					num: '03',
					title: 'Cella Sonorum',
					sub: 'Suno v6 (Ars Sonorum Mercatoria)',
					kicker: 'Actio Musica et Synthesis Vocis',
					body: 'Musici in cella. Suno chartas verborum perfectas, notas dispositionis et leges stili accipit ut voces et instrumenta exprimat.',
					bullets: [
						' Concentus multorum instrumentorum, modos citharae, sonos syntheticos et concentus vocum fingit.',
						'Novas formas carminum sustinet — specimen acusticum anni MCMXC in hymnum amplum anni MMIV provehens.',
						'Sub foedere mercatorio operatur ut plena iura per omnia ministeria auditionis orbis terrarum pateant.'
					]
				}
			],
			philHeading: 'Ratio Praeceptorum et Philosophia Productionis',
			philSub:
				'Alba coniuncta et operas multorum actuum componere non unius tactus opus est, sed disciplinam certam et constantem postulat.',
			philCards: [
				{
					title: '1. Nulla Nomina Aliena Iure Tecta',
					bodyHtml:
						'Numquam nominibus verorum artificum, gregum aut carminum alienorum in praeceptis stili utimur. Omne carmen ex solis notis acusticis, aetatis, celeritatis, toni et instrumentorum aedificatur (velut <em>modus anni 1980, aera synthetica polyphonica, tympanum resonans, 128 BPM, D Maior</em>) ut sonus omnino novus sit.'
				},
				{
					title: '2. Moderatio Pronuntiationis Phoneticae',
					bodyHtml:
						'Exemplaria vocis saepe compendia litterarum aut nomina locorum Virginiae male pronuntiant. In chartis officinae nostrae scripturas phoneticas proprias ponimus (velut <em class="font-semibold text-slate-200">“See-Pea-Eye”</em> pro Commonwealth Polytechnic Institute), dum verba recta in Conclavi Auditionis ostenduntur.'
				},
				{
					title: '3. Diligentia Litterarum et Culturae',
					bodyHtml:
						'Exactam scripturam nominum indigenarum et locorum per omnia carmina et fabulas servamus. Exempli gratia, scripturam Pitjantjatjara accuratam <strong class="text-white">Uluṟu</strong> exigimus, atque notas rectas locorum sicut <strong class="text-white">Québec</strong> et <strong class="text-white">Montréal</strong> custodimus.'
				},
				{
					title: '4. Triplex Gradus Perfectionis Sonorum',
					bodyHtml:
						'Omne exemplar WAV ad aequam magnitudinem vocis redigitur et pluribus gradibus servatur: <strong class="text-white">320 kbps Summa Qualitate</strong> et <strong class="text-white">128 kbps Modo Parco</strong> ad gratuitam auditionem hic in Conclavi Auditionis; <strong class="text-white">V0 MP3/OGG</strong> ad receptacula digitalia; atque <strong class="text-white">24-bit WAV/FLAC</strong> integrum in Fourthwall et ministeriis auditionis.'
				},
				{
					title: '5. Tabulae Formarum et Exemplarium',
					bodyHtml:
						'Pro singulis descriptionibus fortuitis, tabulas certas personarum et vehiculorum servamus — ut sella rotalis manualis Ryani, currus humilis Prairie Coachworks RLFD30 anni MMIV, et species cuiusque gregis per omnia alba constantes maneant.'
				},
				{
					title: '6. Ordo Clausus Personarum (Nullae Oblationes)',
					bodyHtml:
						'Engine Room Records est orbis fabularum coniunctus ubi omnis grex persona musica a Michael Ragsdale creata est. Quia opus clausum est, artifices externos non recipimus neque exempla non petita admittimus.'
				}
			],
			fictionAria: 'Nota de orbe ficto et personis fictis',
			fictionHeading: 'Nota Fabulae Fictae (Omnes Personae, Greges et Instituta Ficta Sunt)',
			fictionHtml:
				'Omnes greges musici, artifices, personae, vitae, academiae (inter quas <strong>Commonwealth Polytechnic Institute / CPI</strong>, <strong>The Forgers</strong>, <strong>The Ironheads</strong>, <strong>The Crucible</strong>, <strong>Virginia Dominion University / VDU</strong>, <strong>Piedmont Virginia University / PVU</strong> et <strong>Monongahela State University / MSU</strong>), societates (inter quas <strong>OmniCorp</strong>, <strong>Apex Records</strong>, <strong>Prairie Coachworks</strong> et <strong>Sainte-Claire</strong>), ministeria vecturae (<strong>Blue Ridge Transit</strong>), pacta, fiduciae et res gestae per Engine Room Records, Conclave Auditionis et orbem RaggieSoft exhibitae omnino fabulae fictae sunt. Omnis similitudo cum hominibus veris (vivis aut mortuis), societatibus, academiis aut eventibus fortuita est.',
			licBadge: 'Cultura Aperta • Licentiae Mercatoriae',
			licHeading: 'Licentiae et Usus Mercatorius',
			licBodyHtml:
				'Codex huius loci sub <strong class="text-white">Licentia MIT</strong> editur, fabulae autem, verba carminum et auditiones sub <strong class="text-white">CC BY-SA 4.0</strong> (vel licentia ministerii auditionis tui) communicantur. Egesne licentia mercatoria ad pelliculam, ludum aut opus quaestuosum a <strong class="text-white">Michael Ragsdale</strong>?',
			licPrimaryBtn: 'Petere Licentiam Mercatoriam',
			licSecondaryBtn: 'Leges et Singula Licentiarum →',
			shareTitle: 'Post Scaenam: Ars Artificialis et Ratio Creandi',
			shareSub: 'Conclave Auditionis — Engine Room Records',
			shareDesc:
				'Inspice post velum Conclavis Auditionis quomodo narratio humana, Google Antigravity et Suno v6 in Engine Room Records consocientur.'
		};
	}

	const isUk = loc === 'en-gb';
	const isUkOrCa = loc === 'en-gb' || loc === 'en-ca';
	const catalogWord = isUkOrCa ? 'catalogue' : 'catalog';
	const licenseNoun = isUk ? 'Licence' : 'License';
	const licenseNounLower = isUk ? 'licence' : 'license';
	const synchronizationWord = isUk ? 'synchronisation' : 'synchronization';
	const monetizedWord = isUk ? 'monetised' : 'monetized';
	const synthesizedCap = isUk ? 'Synthesises' : 'Synthesizes';
	const synthesizeLower = isUk ? 'synthesise' : 'synthesize';
	const finalizedWord = isUk ? 'finalised' : 'finalized';
	const normalizationWord = isUk ? 'normalisation' : 'normalization';
	const synchronizedWord = isUk ? 'synchronised' : 'synchronized';

	return {
		tabTitle: 'Behind the Scenes: AI & The Creative Process | The Listening Room',
		badge: 'Peek Behind the Curtain • AI Transparency',
		h1: 'Behind the Scenes: AI & The Creative Process',
		heroHtml:
			'Transparency is our baseline. Every band, concept album, rock opera, and liner note inside <strong class="text-white">The Listening Room</strong> and across the <strong class="text-white">RaggieSoft Media</strong> universe is the result of a deeply collaborative studio workflow between human direction, agentic software engineering, and generative audio synthesis. Here is an inside look at how our records are written, engineered, and mastered.',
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
				body: 'The creative co-writer and studio sounding board. Antigravity helps maintain The Listening Room experience while collaborating with Michael to structure lyrics and studio arrangement roadmaps.',
				bullets: [
					`Maintains this platform’s gapless audio player, ${synchronizedWord} lyrics, Rock Opera Radio, and album ${catalogWord}.`,
					'Polishes lyrical meter, rhyme schemes, and line-by-line duet vocal handoffs.',
					'Translates musical vision into detailed studio charts with exact BPMs, keys, and instrument cues.'
				]
			},
			{
				num: '03',
				title: 'The Studio Booth',
				sub: 'Suno v6 (Commercial Audio AI)',
				kicker: 'Session Performance & Vocal Synthesis',
				body: `The session musicians in the booth. Suno takes our ${finalizedWord} lyric sheets, arrangement cues, and stylistic parameters to ${synthesizeLower} the vocal and instrumental performances.`,
				bullets: [
					`${synthesizedCap} original multi-instrument arrangements, guitar solos, ${isUkOrCa ? 'analogue' : 'analog'} synth pads, and vocal harmonies.`,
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
				bodyHtml: `We never use real-world artist names, band names, or copyrighted song titles in our style prompts. Every track is built strictly from acoustic, era, tempo, key, and instrumentation descriptors (e.g., <em>1980s AOR, polyphonic ${isUkOrCa ? 'analogue' : 'analog'} synth brass, gated-reverb snare, 128 BPM, D Major</em>) to ensure 100% original sonic output.`
			},
			{
				title: '2. Phonetic Pronunciation Control',
				bodyHtml:
					'Neural vocal models often misread acronyms or regional Virginia/Appalachian landmarks. In our studio prompt sheets, we write custom phonetic spellings (such as <em class="font-semibold text-slate-200">“See-Pea-Eye”</em> for Commonwealth Polytechnic Institute) while displaying the canonical prose lyrics in The Listening Room.'
			},
			{
				title: '3. Diacritical & Cultural Precision',
				bodyHtml:
					'We mandate exact typographic representation of proper indigenous and regional names across all lyrics and lore. For example, we require the precise Pitjantjatjara spelling <strong class="text-white">Uluṟu</strong> (strictly rejecting both the colonial name and unaccented spelling), and enforce proper diacritics for locations like <strong class="text-white">Québec</strong> and <strong class="text-white">Montréal</strong>.'
			},
			{
				title: '4. Multi-Tier Audio Mastering',
				bodyHtml: `Every finished master WAV goes through local loudness ${normalizationWord} and multi-tier encoding: <strong class="text-white">320 kbps High-Quality</strong> and <strong class="text-white">128 kbps Data-Saver</strong> streams for free listening right here in The Listening Room; <strong class="text-white">V0 MP3/OGG</strong> for standard digital downloads; and uncompressed <strong class="text-white">24-bit WAV/FLAC</strong> for audiophile archives on Fourthwall and global streaming services.`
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
			'All bands, musicians, characters, biographies, universities (including <strong>Commonwealth Polytechnic Institute / CPI</strong>, <strong>The Forgers</strong>, <strong>The Ironheads</strong>, <strong>The Crucible</strong>, <strong>Virginia Dominion University / VDU</strong>, <strong>Piedmont Virginia University / PVU</strong>, and <strong>Monongahela State University / MSU</strong>), corporations (including <strong>OmniCorp</strong>, <strong>Apex Records</strong>, <strong>Prairie Coachworks</strong>, and <strong>Sainte-Claire</strong>), transit agencies (<strong>Blue Ridge Transit</strong>), legal contracts, trusts, and historical events depicted across Engine Room Records, The Listening Room, and the RaggieSoft universe are entirely works of fiction. Any resemblance to actual persons (living or dead), real-world businesses, academic institutions, or events is purely coincidental.',
		licBadge: 'Open Culture • Commercial Clearances',
		licHeading: 'Licensing & Commercial Use',
		licBodyHtml: `Our platform source code is released under the <strong class="text-white">MIT ${licenseNoun}</strong>, and our creative lore, lyrics, and web streams are shared under <strong class="text-white">CC BY-SA 4.0</strong> (or your applicable streaming service’s DSP ${licenseNounLower}). Need a commercial ${synchronizationWord} ${licenseNounLower} or ShareAlike waiver for a film, game, or ${monetizedWord} project from <strong class="text-white">Michael Ragsdale</strong>?`,
		licPrimaryBtn: `Request Commercial ${licenseNoun}`,
		licSecondaryBtn: 'Terms & Licensing Details →',
		shareTitle: 'Behind the Scenes: AI & The Creative Process',
		shareSub: 'The Listening Room — Engine Room Records',
		shareDesc:
			'Peek behind the curtain of The Listening Room to see how human storytelling, Google Antigravity, and Suno v6 collaborate on Engine Room Records.'
	};
}

// ============================================================================
// 3. `/privacy` — PRIVACY POLICY
// ============================================================================

/**
 * Returns complete 9-language structured copy for `/privacy`.
 * @param {string} rawLocale
 * @param {string} settingsHref - Resolved internal `/settings` URL
 */
export function getPrivacyPageCopy(rawLocale, settingsHref = '/settings') {
	const loc = normLoc(rawLocale);

	if (loc === 'x-valdauran') {
		return {
			tabTitle: 'Politica de Confidencialitat | La Sala d’Escota',
			badge: 'Juridic • Escota Respectuosa de la Vida Privada',
			h1: 'Politica de Confidencialitat',
			datesHtml:
				'<strong>Data d’intrada en vigor :</strong> 29 de març de 2026 &bull; <strong>Darrièra mesa a jorn :</strong> 26 d’octòbre de 2026',
			scopeHtml:
				'Aplicabla a <strong class="text-slate-200">music.raggiesoft.com</strong> e a totas las proprietats <strong class="text-slate-200">*.raggiesoft.com</strong> &bull; Administrat per <strong class="text-slate-200">Michael P. Ragsdale</strong>',
			s1Title: '1. Identitat de l’Administrator e Concepcion Sens Compte',
			s1P1Html:
				'Benvenguda dins <strong class="text-white">La Sala d’Escota</strong> (<strong class="text-blue-300">music.raggiesoft.com</strong>), membre del malhum <strong class="text-white">RaggieSoft.com</strong>. Aquestes sites son possedits e administrats per <strong class="text-white">Michael P. Ragsdale</strong>, persona fisica e creator individual resident dins lo <strong class="text-white">Commonwealth de Virgínia</strong>, publicant jos sos noms de marca personals non constituits en societat <strong class="text-white">RaggieSoft</strong>, <strong class="text-white">RaggieSoft Media</strong>, <strong class="text-white">Engine Room Records</strong> (edicion musicala) e <strong class="text-white">Ocean View Archives</strong> (edicion literària) — cadun estrictament sens « LLC », « Inc. » ni « Corp. » (tota mencion « LLC » o « Trust » dins los récits del site es una creacion purament fictiva).',
			s1P2: 'La Sala d’Escota e tot lo malhum RaggieSoft son concebuts per respectar vòstra vida privada sens exigir cap de compte : i a pas cap d’identificacion d’utilizaire, cap de formulari d’inscripcion, cap de lista de senhals, cap d’espaci de comentaris e cap de perfil client albergat sus nòstres servidors.',
			s2Title: '2. Informacions Trachadas e Servicis Tèrces',
			cardATitle: 'A. Preferéncias sus l’Aparelh e Memòria Fòra Linha (100 % sus Vòstre Aparelh)',
			cardAIntro:
				'Per ofrir una escota fluida sens compte d’utilizaire, La Sala d’Escota enregistra vòstras preferéncias dirèctament dins lo navigador de vòstre pròpri aparelh per memorizar :',
			cardABullets: [
				'Vòstra darrièra cançon escotada, la fila d’espèra e la posicion de lectura per reprendre ont vos èretz arrestat.',
				'Vòstra plataforma d’escota preferida (Spotify, Apple Music, Amazon Music o YouTube Music).',
				'Vòstra lenga d’afichatge, vòstre tèma visual, lo mòde de colors e las opcions de confòrt de lectura.',
				'Los bandèls d’informacion ja tampats per pas interrompre vòstra session.'
			],
			cardAFooterHtml: `Aquestas informacions demòran estrictament dins vòstre pròpri navigador e son pas jamai transmesas a nòstres servidors. Las podètz reïnicializar o escafar a tot moment dempuèi la pagina <a href="${settingsHref}" class="text-blue-400 underline hover:text-blue-300">Paramètres</a>.`,
			cardBTitle: 'B. Jornals Estandards del Servidor Web e Difusion Mèdia',
			cardBBodyHtml:
				'Nòstre servidor web e nòstre malhum de difusion mèdia (albergats sus <strong class="text-white">DigitalOcean</strong>) enregistran automaticament d’intradas tecnicas estandardas quand vòstre navigador demanda una pagina o un fichièr àudio (adreça IP, pagina demandada, còde de responsa, site d’origina, tipe de navigador e orodatatge). Aquestes jornals servisson unicament a manténer la fiabilitat del site e a prevenir los abuses, son renovelats automaticament e son pas jamai venduts ni partatjats amb de cortièrs de donadas.',
			cardCTitle: 'C. Seguretat del Malhum e Proteccion contra los Abuses (Cloudflare)',
			cardCBodyHtml:
				'Tot lo trafic cap a nòstres sites passa per <strong class="text-white">Cloudflare, Inc.</strong> per assegurar la seguretat e la rapiditat de difusion. Cloudflare tracha las donadas de connexion indispensablas (inclusent las adreças IP) per protegir lo site contra las atacas automatizadas e pòt depausar de cookies de seguretat estrictament necessaris.',
			cardDTitle: 'D. Estadisticas Anonimas e Agregadas (Google Analytics 4)',
			cardDBodyHtml:
				'Cèrtas paginas del malhum RaggieSoft utilizan <strong class="text-white">Google Analytics 4</strong> (Identificant : <code class="font-mono text-slate-200">G-P9RG9JVYB6</code>) per mesurar globalament las paginas vistas e las categorias d’aparelhs afin de comprendre quins albums e libres interessan lo mai los lectors. Google Analytics 4 enregistra pas las adreças IP individualas e la personalizacion publicitària es desactivada. Lo podètz blocar a tot moment sens afectar lo foncionament del site.',
			cardETitle: 'E. Presa de Rendètz-vos e Correspondéncia Volontària (Microsoft 365 & Bookings)',
			cardEBodyHtml:
				'Se mandatz volontariament un corrièl a una adreça <code class="font-mono text-slate-200">@raggiesoft.com</code> o <code class="font-mono text-slate-200">@engineroom-records.com</code>, o se reservatz una consultacion via <strong class="text-white">Microsoft Bookings</strong> (<strong class="text-white">Microsoft 365</strong>), vòstras coordonadas e vòstre messatge son trachats unicament per vos respondre.',
			cardFTitle: 'F. Botiga Numerica e Produches Derivats (Fourthwall Inc. — Comerciant Oficial)',
			cardFP1Html:
				'Nòstra botiga oficiala a l’adreça <code class="font-mono text-blue-200">store.raggiesoft.com</code> es albergada e gerida per <strong class="text-white">Fourthwall Inc.</strong>, qu’agís coma <strong class="text-white">Comerciant Oficial (Merchant of Record)</strong> independent. Quand crompatz un album numeric o un article fisic, efectuatz la transaccion dirèctament amb Fourthwall Inc.',
			cardFP2:
				'Michael P. Ragsdale reculhís, tracha ni emmagazina pas jamai vòstre numèro de carta bancària ni vòstras donadas de pagament sus los servidors RaggieSoft.',
			cardFBtn: 'Legir la Politica de Confidencialitat de Fourthwall',
			s3Title: '3. Plataformas d’Escota Extèrnas e Ligams Tèrces',
			s3BodyHtml:
				'La Sala d’Escota prepausa de ligams dirèctes cap a las plataformas d’escota extèrnas (Spotify, Apple Music, Amazon Music e YouTube Music). Tre que clicatz sus un ligam extèrne e quitatz <code class="font-mono text-slate-200">music.raggiesoft.com</code>, vòstra activitat sus aquela plataforma es regida per sa pròpria politica de confidencialitat.',
			s4Title: '4. Cap de Venda de Donadas Personalas e Vòstres Dreches (VCDPA / CCPA / RGPD)',
			s4BodyHtml: `<strong class="text-white">Vendèm ni partatjam pas cap d’informacion personala :</strong> Michael P. Ragsdale vend, lòga ni escàmbia pas cap de donada personala amb de tèrces o de cortièrs de donadas, e practica pas cap de ciblatge publicitari. Coma avèm pas cap de basa de comptes d’utilizaires, totas vòstras preferéncias demòran sus vòstre aparelh e pòdon èsser escafadas dins <a href="${settingsHref}" class="text-blue-400 underline hover:text-blue-300">Paramètres</a>. Se nos avètz escrich volontariament e desiratz demandar l’accès o la supression d’aquela correspondéncia (VCDPA, CCPA/CPRA o RGPD), contactatz-nos çai-jos. Los Servicis s’adreçan al grand public e non als enfants de mens de 13 ans.`,
			s5Title: '5. Contacte e Istoric de las Revisions',
			s5BodyHtml:
				'Per tota question sus aquesta Politica de Confidencialitat, podètz contactar <strong class="text-white">Michael P. Ragsdale</strong> via los canals oficials indicats sus <a href="https://raggiesoft.com/contact" target="_blank" rel="noopener noreferrer" class="font-semibold text-blue-400 underline hover:text-blue-300">raggiesoft.com/contact ↗</a>.',
			revHeading: 'Istoric de las Revisions de la Politica',
			revItemsHtml: [
				'<strong class="text-slate-200">26 d’octòbre de 2026 :</strong> Ajust de la mencion explicita de l’administrator persona fisica (Michael P. Ragsdale vs. las LLC fictivas del rècit), del resumit sens compte, de las precisions Google Analytics 4, Microsoft 365 / Bookings e dels dreches VCDPA/CCPA/RGPD.',
				'<strong class="text-slate-200">29 de març de 2026 :</strong> Publicacion iniciala de la Politica de Confidencialitat RaggieSoft e Engine Room Records cobrissent las preferéncias sus l’aparelh, los jornals servidor, Cloudflare e Fourthwall.'
			]
		};
	}

	if (loc === 'fr-ca' || loc === 'fr') {
		return {
			tabTitle: 'Politique de confidentialité | La Salle d’écoute',
			badge: 'Mentions juridiques • Écoute respectueuse de la vie privée',
			h1: 'Politique de confidentialité',
			datesHtml:
				'<strong>Date d’entrée en vigueur :</strong> 29 mars 2026 &bull; <strong>Dernière mise à jour :</strong> 26 octobre 2026',
			scopeHtml:
				'En vigueur sur <strong class="text-slate-200">music.raggiesoft.com</strong> et toutes les propriétés <strong class="text-slate-200">*.raggiesoft.com</strong> &bull; Exploité par <strong class="text-slate-200">Michael P. Ragsdale</strong>',
			s1Title: '1. Identité de l’exploitant et conception sans compte utilisateur',
			s1P1Html:
				'Bienvenue dans <strong class="text-white">La Salle d’écoute</strong> (<strong class="text-blue-300">music.raggiesoft.com</strong>), qui fait partie du réseau <strong class="text-white">RaggieSoft.com</strong>. Ces propriétés Web appartiennent à et sont administrées par <strong class="text-white">Michael P. Ragsdale</strong>, personne physique et créateur individuel résidant dans le <strong class="text-white">Commonwealth de Virginie</strong>, publiant sous ses noms de marque personnels non constitués en société <strong class="text-white">RaggieSoft</strong>, <strong class="text-white">RaggieSoft Media</strong>, <strong class="text-white">Engine Room Records</strong> (création musicale) et <strong class="text-white">Ocean View Archives</strong> (édition littéraire) — chacun strictement sans « LLC », « Inc. » ni « Corp. » (tout nom comportant « LLC » ou « Trust » dans les récits du site est une création purement fictive).',
			s1P2: 'La Salle d’écoute et l’ensemble du réseau RaggieSoft sont conçus pour respecter votre vie privée sans exiger de compte : il n’y a aucune connexion utilisateur, aucun formulaire d’inscription, aucune liste de mots de passe, aucun espace commentaires et aucun profil client hébergé sur nos serveurs.',
			s2Title: '2. Renseignements traités et services tiers',
			cardATitle: 'A. Préférences sur l’appareil et mémoire hors ligne (100 % sur votre appareil)',
			cardAIntro:
				'Pour offrir une expérience d’écoute fluide sans compte, La Salle d’écoute enregistre vos préférences directement dans le navigateur de votre propre appareil afin de mémoriser :',
			cardABullets: [
				'Votre dernière piste écoutée, votre file d’attente et votre position de lecture pour reprendre là où vous étiez.',
				'Votre service d’écoute par défaut préféré (Spotify, Apple Music, Amazon Music ou YouTube Music).',
				'Votre langue d’affichage, votre thème visuel, le mode de couleurs et vos réglages de confort de lecture.',
				'Les bannières d’avis déjà fermées afin de ne pas interrompre vos prochaines visites.'
			],
			cardAFooterHtml: `Ces renseignements demeurent strictement dans votre propre navigateur et ne sont jamais transmis à nos serveurs. Vous pouvez les réinitialiser ou les effacer en tout temps depuis la page <a href="${settingsHref}" class="text-blue-400 underline hover:text-blue-300">Paramètres</a>.`,
			cardBTitle: 'B. Journaux standards du serveur Web et diffusion média',
			cardBBodyHtml:
				'Notre serveur Web et notre réseau de diffusion média (hébergés chez <strong class="text-white">DigitalOcean</strong>) enregistrent automatiquement des entrées techniques standards lorsque votre navigateur demande une page ou un fichier audio (adresse IP, ressource demandée, code d’état, page référente, type de navigateur et horodatage). Ces journaux servent uniquement à assurer la fiabilité du site et à prévenir les abus, font l’objet d’une rotation automatique et ne sont jamais vendus ni partagés avec des courtiers en données.',
			cardCTitle: 'C. Sécurité réseau et protection contre les abus (Cloudflare)',
			cardCBodyHtml:
				'Tout le trafic vers nos sites transite par <strong class="text-white">Cloudflare, Inc.</strong> pour assurer la sécurité du réseau et une diffusion fiable. Cloudflare traite les données de connexion de base (y compris les adresses IP) afin de protéger le site contre les attaques automatisées et peut déposer des témoins (cookies) de sécurité strictement nécessaires.',
			cardDTitle: 'D. Mesures d’audience anonymes et agrégées (Google Analytics 4)',
			cardDBodyHtml:
				'Certaines pages du réseau RaggieSoft utilisent <strong class="text-white">Google Analytics 4</strong> (identifiant : <code class="font-mono text-slate-200">G-P9RG9JVYB6</code>) pour mesurer de façon agrégée les pages consultées, les sources de référence et les catégories d’appareils afin de comprendre quels albums, livres et articles sont les plus utiles. Google Analytics 4 ne conserve pas les adresses IP individuelles et la personnalisation publicitaire est désactivée. Vous pouvez le bloquer à tout moment sans altérer le fonctionnement de nos sites.',
			cardETitle:
				'E. Prise de rendez-vous et correspondance volontaire (Microsoft 365 et Bookings)',
			cardEBodyHtml:
				'Si vous envoyez volontairement un courriel à une adresse <code class="font-mono text-slate-200">@raggiesoft.com</code> ou <code class="font-mono text-slate-200">@engineroom-records.com</code>, ou si vous réservez une consultation par <strong class="text-white">Microsoft Bookings</strong> (hébergé sur <strong class="text-white">Microsoft 365</strong>), vos coordonnées et votre message sont traités via l’infrastructure infonuagique de Microsoft Corporation uniquement pour répondre à votre demande.',
			cardFTitle: 'F. Boutique numérique et marchandises (Fourthwall Inc. — Marchand officiel)',
			cardFP1Html:
				'Notre boutique officielle à l’adresse <code class="font-mono text-blue-200">store.raggiesoft.com</code> est hébergée et exploitée par <strong class="text-white">Fourthwall Inc.</strong>, qui agit à titre de <strong class="text-white">marchand officiel (Merchant of Record)</strong> indépendant. Lorsque vous achetez une archive MP3/OGG, une archive studio WAV/FLAC ou un article physique, vous transigez directement avec Fourthwall Inc.',
			cardFP2:
				'Michael P. Ragsdale ne recueille, ne traite ni ne conserve jamais votre numéro de carte de paiement ou votre adresse de facturation sur les serveurs de RaggieSoft.',
			cardFBtn: 'Lire la politique de confidentialité de Fourthwall',
			s3Title: '3. Services d’écoute externes et liens tiers',
			s3BodyHtml:
				'La Salle d’écoute propose des liens directs pour écouter notre catalogue sur des plateformes externes (Spotify, Apple Music, Amazon Music et YouTube Music). Dès que vous cliquez sur un lien externe et quittez <code class="font-mono text-slate-200">music.raggiesoft.com</code>, votre activité sur cette plateforme est régie par sa propre politique de confidentialité.',
			s4Title: '4. Aucune vente de données personnelles et vos droits (VCDPA / CCPA / RGPD)',
			s4BodyHtml: `<strong class="text-white">Nous ne vendons ni ne partageons vos renseignements personnels :</strong> Michael P. Ragsdale ne vend, ne loue ni n’échange aucun renseignement personnel à des tiers ou à des courtiers en données, et ne pratique aucune publicité comportementale ciblée. Comme nous ne tenons aucune base de comptes utilisateurs, toutes vos préférences restent sur votre appareil et peuvent être effacées via la page <a href="${settingsHref}" class="text-blue-400 underline hover:text-blue-300">Paramètres</a>. Si vous avez communiqué volontairement avec nous par courriel ou Microsoft Bookings et souhaitez demander l’accès ou la suppression de cette correspondance (VCDPA, CCPA/CPRA ou RGPD), veuillez nous contacter ci-dessous. Les Services s’adressent à un public général et ne visent pas les enfants de moins de 13 ans.`,
			s5Title: '5. Contact et mises à jour de la politique',
			s5BodyHtml:
				'Pour toute question concernant la présente Politique de confidentialité, veuillez joindre <strong class="text-white">Michael P. Ragsdale</strong> par les canaux officiels indiqués sur <a href="https://raggiesoft.com/contact" target="_blank" rel="noopener noreferrer" class="font-semibold text-blue-400 underline hover:text-blue-300">raggiesoft.com/contact ↗</a>.',
			revHeading: 'Historique des révisions de la politique',
			revItemsHtml: [
				'<strong class="text-slate-200">26 octobre 2026 :</strong> Ajout de la mention explicite de l’exploitant personne physique (Michael P. Ragsdale par rapport aux LLC fictives de l’univers), du résumé sans compte, des précisions Google Analytics 4, Microsoft 365 / Bookings et des droits VCDPA/CCPA/RGPD.',
				'<strong class="text-slate-200">29 mars 2026 :</strong> Publication initiale de la Politique de confidentialité de RaggieSoft et Engine Room Records couvrant les préférences sur l’appareil, les journaux serveur, la sécurité Cloudflare et la séparation Fourthwall.'
			]
		};
	}

	if (loc === 'de') {
		return {
			tabTitle: 'Datenschutzerklärung | Der Hörraum',
			badge: 'Rechtliches • Datenschutzfreundliches Hörerlebnis',
			h1: 'Datenschutzerklärung',
			datesHtml:
				'<strong>Inkrafttreten:</strong> 29. März 2026 &bull; <strong>Zuletzt aktualisiert:</strong> 26. Oktober 2026',
			scopeHtml:
				'Gültig für <strong class="text-slate-200">music.raggiesoft.com</strong> &amp; alle <strong class="text-slate-200">*.raggiesoft.com</strong>-Angebote &bull; Betrieben von <strong class="text-slate-200">Michael P. Ragsdale</strong>',
			s1Title: '1. Verantwortlicher & kontofreies Datenschutzkonzept',
			s1P1Html:
				'Willkommen im <strong class="text-white">Hörraum</strong> (<strong class="text-blue-300">music.raggiesoft.com</strong>), Teil des <strong class="text-white">RaggieSoft.com</strong>-Netzwerks. Diese Webangebote stehen im Eigentum von und werden betrieben durch <strong class="text-white">Michael P. Ragsdale</strong>, eine natürliche Person und einzelner Urheber mit Wohnsitz im <strong class="text-white">Commonwealth of Virginia (USA)</strong>, der unter seinen nicht eingetragenen persönlichen Kreativmarken <strong class="text-white">RaggieSoft</strong>, <strong class="text-white">RaggieSoft Media</strong>, <strong class="text-white">Engine Room Records</strong> (Musik) und <strong class="text-white">Ocean View Archives</strong> (Buch- und Literaturverlag) veröffentlicht — jeweils ausdrücklich ohne „LLC“, „Inc.“ oder „Corp.“ (alle in Erzähltexten genannten „LLC“- oder „Trust“-Bezeichnungen sind rein fiktive Schöpfungen der Geschichtenwelt).',
			s1P2: 'Der Hörraum und das gesamte RaggieSoft-Netzwerk schützen Ihre Privatsphäre ohne Benutzerkonto: Es gibt keine Logins, keine Registrierungsformulare, keine Passwortdatenbanken, keine Kommentarspalten und keine Kundenprofile auf unseren Servern.',
			s2Title: '2. Verarbeitete Daten & Dienste Dritter',
			cardATitle: 'A. Geräteeinstellungen & Offline-Speicher (100 % auf Ihrem Gerät)',
			cardAIntro:
				'Um ein nahtloses Hörerlebnis ohne Benutzerkonto zu ermöglichen, speichert der Hörraum Ihre Einstellungen direkt im Browser auf Ihrem eigenen Gerät, darunter:',
			cardABullets: [
				'Ihr zuletzt gehörtes Lied, Ihre Wiedergabeliste und die Zeitposition, damit Sie nahtlos weiterhören können.',
				'Ihren bevorzugten Streaming-Dienst (Spotify, Apple Music, Amazon Music oder YouTube Music).',
				'Ihre gewählte Sprache, Ihr Farbschema und Ihre Darstellungseinstellungen.',
				'Ausgeblendete Hinweisbanner, damit Ihre Sitzung nicht wiederholt unterbrochen wird.'
			],
			cardAFooterHtml: `Diese Angaben verbleiben ausschließlich in Ihrem eigenen Browser und werden niemals an unsere Server übertragen. Sie können sie jederzeit auf der Seite <a href="${settingsHref}" class="text-blue-400 underline hover:text-blue-300">Einstellungen</a> zurücksetzen oder löschen.`,
			cardBTitle: 'B. Standard-Webserver-Protokolle & Medienauslieferung',
			cardBBodyHtml:
				'Unser Webserver und Mediennetzwerk (gehostet bei <strong class="text-white">DigitalOcean</strong>) zeichnen beim Abruf einer Seite oder Audiodatei automatisch übliche Zugriffsprotokolle auf (IP-Adresse, angeforderte Adresse, Statuscode, verweisende Seite, Browsertyp und Zeitstempel). Diese Protokolle dienen ausschließlich dem zuverlässigen Betrieb und dem Schutz vor Missbrauch, werden automatisch rotiert und niemals verkauft oder an Datenhändler weitergegeben.',
			cardCTitle: 'C. Netzwerksicherheit & Missbrauchsschutz (Cloudflare)',
			cardCBodyHtml:
				'Der gesamte Datenverkehr zu unseren Websites läuft über <strong class="text-white">Cloudflare, Inc.</strong> zur Absicherung und zuverlässigen Auslieferung. Cloudflare verarbeitet grundlegende Verbindungsdaten (einschließlich IP-Adressen) zur Abwehr automatisierter Angriffe und kann technisch notwendige Sicherheits-Cookies setzen.',
			cardDTitle: 'D. Anonyme, aggregierte Nutzungsstatistik (Google Analytics 4)',
			cardDBodyHtml:
				'Ausgewählte Seiten im RaggieSoft-Netzwerk nutzen <strong class="text-white">Google Analytics 4</strong> (Mess-ID: <code class="font-mono text-slate-200">G-P9RG9JVYB6</code>), um aggregierte Seitenaufrufe, Verweisquellen und Gerätekategorien zu erfassen. Google Analytics 4 speichert keine individuellen IP-Adressen, und Werbepersonalisierung sowie Remarketing sind deaktiviert. Sie können Google Analytics jederzeit per Inhaltsblocker oder offiziellem Opt-out-Add-on blockieren, ohne dass Funktionen unserer Websites eingeschränkt werden.',
			cardETitle: 'E. Freiwillige Terminbuchung & direkter Kontakt (Microsoft 365 & Bookings)',
			cardEBodyHtml:
				'Wenn Sie freiwillig eine E-Mail an eine Adresse unter <code class="font-mono text-slate-200">@raggiesoft.com</code> oder <code class="font-mono text-slate-200">@engineroom-records.com</code> senden oder einen Termin über <strong class="text-white">Microsoft Bookings</strong> (<strong class="text-white">Microsoft 365</strong>) buchen, werden Ihre Kontaktdaten und Nachrichten über die Cloud-Infrastruktur der Microsoft Corporation ausschließlich zur Beantwortung Ihrer Anfrage verarbeitet.',
			cardFTitle: 'F. Online-Shop & digitale Alben (Fourthwall Inc. — Vertragspartner)',
			cardFP1Html:
				'Unser offizieller Shop für digitale Downloads und Merchandise unter <code class="font-mono text-blue-200">store.raggiesoft.com</code> wird von <strong class="text-white">Fourthwall Inc.</strong> gehostet und als eigenständiger rechtlicher <strong class="text-white">Merchant of Record</strong> betrieben. Beim Kauf digitaler Archive oder physischer Artikel schließen Sie den Kaufvertrag direkt mit Fourthwall Inc.',
			cardFP2:
				'Michael P. Ragsdale erhebt, verarbeitet oder speichert niemals Ihre Kreditkartennummer, Rechnungsadresse oder Zahlungsdaten auf RaggieSoft-Servern.',
			cardFBtn: 'Datenschutzerklärung von Fourthwall lesen',
			s3Title: '3. Externe Streaming-Dienste & Links zu Drittanbietern',
			s3BodyHtml:
				'Der Hörraum bietet direkte Links zu unserem Katalog auf externen Streaming-Plattformen (Spotify, Apple Music, Amazon Music und YouTube Music). Sobald Sie einem externen Link folgen und <code class="font-mono text-slate-200">music.raggiesoft.com</code> verlassen, gilt die Datenschutzerklärung des jeweiligen Anbieters.',
			s4Title: '4. Kein Verkauf personenbezogener Daten & Ihre Rechte (VCDPA / CCPA / DSGVO)',
			s4BodyHtml: `<strong class="text-white">Kein Verkauf oder Handel mit personenbezogenen Daten:</strong> Michael P. Ragsdale verkauft, vermietet oder handelt keine personenbezogenen Daten an Dritte oder Datenhändler und betreibt keine personalisierte Verhaltenswerbung. Da wir keine Nutzerkonten-Datenbank führen, bleiben alle Einstellungen lokal auf Ihrem Gerät und können jederzeit unter <a href="${settingsHref}" class="text-blue-400 underline hover:text-blue-300">Einstellungen</a> gelöscht werden. Wenn Sie uns freiwillig per E-Mail oder Microsoft Bookings kontaktiert haben und Auskunft oder Löschung gemäß VCDPA, CCPA/CPRA oder DSGVO wünschen, kontaktieren Sie uns bitte über den untenstehenden Link. Unsere Angebote richten sich an ein allgemeines Publikum und nicht an Kinder unter 13 Jahren.`,
			s5Title: '5. Kontakt & Änderungen dieser Erklärung',
			s5BodyHtml:
				'Bei Fragen zu dieser Datenschutzerklärung erreichen Sie <strong class="text-white">Michael P. Ragsdale</strong> über die offiziellen Kontaktwege unter <a href="https://raggiesoft.com/contact" target="_blank" rel="noopener noreferrer" class="font-semibold text-blue-400 underline hover:text-blue-300">raggiesoft.com/contact ↗</a>.',
			revHeading: 'Änderungsverlauf der Datenschutzerklärung',
			revItemsHtml: [
				'<strong class="text-slate-200">26. Oktober 2026:</strong> Ergänzung der ausdrücklichen Angabe des natürlichen Betreibers (Michael P. Ragsdale gegenüber fiktiven LLCs der Erzählwelt), der kontofreien Übersicht sowie der Angaben zu Google Analytics 4, Microsoft 365 / Bookings und VCDPA-/CCPA-/DSGVO-Rechten.',
				'<strong class="text-slate-200">29. März 2026:</strong> Erstveröffentlichung der Datenschutzerklärung für RaggieSoft & Engine Room Records zu Geräteeinstellungen, Serverprotokollen, Cloudflare-Schutz und Fourthwall-Trennung.'
			]
		};
	}

	if (loc === 'cs') {
		return {
			tabTitle: 'Zásady ochrany soukromí | Poslechová místnost',
			badge: 'Právní informace • Poslech s důrazem na soukromí',
			h1: 'Zásady ochrany soukromí',
			datesHtml:
				'<strong>Datum účinnosti:</strong> 29. března 2026 &bull; <strong>Poslední aktualizace:</strong> 26. října 2026',
			scopeHtml:
				'Platné pro <strong class="text-slate-200">music.raggiesoft.com</strong> a všechny weby <strong class="text-slate-200">*.raggiesoft.com</strong> &bull; Provozuje <strong class="text-slate-200">Michael P. Ragsdale</strong>',
			s1Title: '1. Totožnost provozovatele a ochrana soukromí bez uživatelských účtů',
			s1P1Html:
				'Vítejte v <strong class="text-white">Poslechové místnosti</strong> (<strong class="text-blue-300">music.raggiesoft.com</strong>), součásti sítě <strong class="text-white">RaggieSoft.com</strong>. Tyto webové stránky vlastní a provozuje <strong class="text-white">Michael P. Ragsdale</strong>, fyzická osoba a nezávislý tvůrce žijící ve státě <strong class="text-white">Commonwealth of Virginia (USA)</strong>, tvořící pod svými osobními neregistrovanými tvůrčími značkami <strong class="text-white">RaggieSoft</strong>, <strong class="text-white">RaggieSoft Media</strong>, <strong class="text-white">Engine Room Records</strong> (hudební značka) a <strong class="text-white">Ocean View Archives</strong> (knižní a literární značka) — vždy výhradně bez označení „LLC“, „Inc.“ či „Corp.“ (jakékoli názvy s „LLC“ nebo „Trust“ v příbězích na webu jsou čistě fiktivní součástí literárního světa).',
			s1P2: 'Poslechová místnost i celá síť RaggieSoft jsou navrženy tak, aby chránily vaše soukromí bez nutnosti zakládat účet: na našich serverech neexistují žádné přihlašovací formuláře, registrace, seznamy hesel, komentáře ani zákaznické profily.',
			s2Title: '2. Zpracovávané údaje a služby třetích stran',
			cardATitle: 'A. Nastavení v zařízení a offline paměť (100 % ve vašem zařízení)',
			cardAIntro:
				'Abychom vám nabídli plynulý poslech bez účtu, ukládá Poslechová místnost vaše předvolby přímo do prohlížeče ve vašem vlastním zařízení:',
			cardABullets: [
				'Naposledy přehrávanou skladbu, frontu a časovou pozici, abyste mohli navázat tam, kde jste skončili.',
				'Vaši výchozí preferovanou streamovací službu (Spotify, Apple Music, Amazon Music nebo YouTube Music).',
				'Zvolený jazyk, barevný motiv a nastavení čitelnosti.',
				'Zavřená informační oznámení, abychom vás při poslechu opakovaně nerušili.'
			],
			cardAFooterHtml: `Tyto údaje zůstávají výhradně ve vašem prohlížeči a nikdy se neodesílají na naše servery. Kdykoli je můžete obnovit nebo vymazat na stránce <a href="${settingsHref}" class="text-blue-400 underline hover:text-blue-300">Nastavení</a>.`,
			cardBTitle: 'B. Běžné záznamy webového serveru a doručování médií',
			cardBBodyHtml:
				'Náš webový server a síť pro doručování médií (hostované u <strong class="text-white">DigitalOcean</strong>) automaticky zaznamenávají standardní provozní záznamy při vyžádání stránky nebo zvukového souboru (IP adresu, požadovanou adresu, stavový kód, odkazující stránku, typ prohlížeče a čas). Tyto záznamy slouží výhradně ke spolehlivému provozu a ochraně proti zneužití, automaticky se obměňují a nikdy nejsou prodávány ani předávány obchodníkům s daty.',
			cardCTitle: 'C. Síťová bezpečnost a ochrana proti útokům (Cloudflare)',
			cardCBodyHtml:
				'Veškerý provoz na naše weby prochází přes <strong class="text-white">Cloudflare, Inc.</strong> pro zajištění bezpečnosti a spolehlivého doručení. Cloudflare zpracovává základní údaje o připojení (včetně IP adres) k ochraně před automatizovanými útoky a může ukládat nezbytné bezpečnostní soubory cookie.',
			cardDTitle: 'D. Anonymní souhrnná statistika návštěvnosti (Google Analytics 4)',
			cardDBodyHtml:
				'Vybrané stránky sítě RaggieSoft využívají <strong class="text-white">Google Analytics 4</strong> (ID měření: <code class="font-mono text-slate-200">G-P9RG9JVYB6</code>) ke sledování souhrnných zobrazení stránek a kategorií zařízení, abychom věděli, která alba a knihy čtenáře nejvíce zajímají. Google Analytics 4 neukládá individuální IP adresy a personalizace reklam je vypnuta. Měření můžete kdykoli zablokovat pomocí blokátoru obsahu bez jakéhokoli omezení funkcí webu.',
			cardETitle: 'E. Dobrovolné sjednání schůzky a přímá korespondence (Microsoft 365 a Bookings)',
			cardEBodyHtml:
				'Pokud dobrovolně pošlete e-mail na adresu <code class="font-mono text-slate-200">@raggiesoft.com</code> nebo <code class="font-mono text-slate-200">@engineroom-records.com</code>, případně si rezervujete konzultaci přes <strong class="text-white">Microsoft Bookings</strong> (<strong class="text-white">Microsoft 365</strong>), vámi poskytnuté kontaktní údaje a zpráva jsou zpracovány prostřednictvím cloudové infrastruktury společnosti Microsoft Corporation výhradně za účelem odpovědi.',
			cardFTitle: 'F. Obchod s digitálními alby a merchem (Fourthwall Inc. — oficiální prodejce)',
			cardFP1Html:
				'Náš oficiální obchod na adrese <code class="font-mono text-blue-200">store.raggiesoft.com</code> provozuje společnost <strong class="text-white">Fourthwall Inc.</strong> jako nezávislý právní prodejce (<strong class="text-white">Merchant of Record</strong>). Při nákupu digitálního archivu MP3/OGG, studiového WAV/FLAC nebo fyzického zboží uzavíráte obchod přímo se společností Fourthwall Inc.',
			cardFP2:
				'Michael P. Ragsdale na serverech RaggieSoft nikdy neshromažďuje, nezpracovává ani neukládá čísla platebních karet ani fakturační údaje.',
			cardFBtn: 'Přečíst zásady ochrany soukromí Fourthwall',
			s3Title: '3. Externí streamovací služby a odkazy třetích stran',
			s3BodyHtml:
				'Poslechová místnost nabízí přímé odkazy k poslechu našeho katalogu na externích platformách (Spotify, Apple Music, Amazon Music a YouTube Music). Jakmile kliknete na externí odkaz a opustíte <code class="font-mono text-slate-200">music.raggiesoft.com</code>, řídí se vaše aktivita zásadami ochrany soukromí dané služby.',
			s4Title: '4. Žádný prodej osobních údajů a vaše práva (VCDPA / CCPA / GDPR)',
			s4BodyHtml: `<strong class="text-white">Osobní údaje neprodáváme ani nesdílíme:</strong> Michael P. Ragsdale neprodává, nepronajímá ani nesměňuje osobní údaje se třetími stranami či datovými zprostředkovateli a neprovádí cílenou behaviorální reklamu. Jelikož nevedeme databázi uživatelských účtů, všechna nastavení zůstávají ve vašem zařízení a lze je kdykoli vymazat na stránce <a href="${settingsHref}" class="text-blue-400 underline hover:text-blue-300">Nastavení</a>. Pokud jste nám dobrovolně napsali e-mail a přejete si požádat o přístup nebo výmaz této korespondence podle VCDPA, CCPA/CPRA či GDPR, obraťte se na nás níže. Služby jsou určeny široké veřejnosti a nikoli dětem mladším 13 let.`,
			s5Title: '5. Kontakt a historie úprav',
			s5BodyHtml:
				'Máte-li dotazy k těmto Zásadám ochrany soukromí, můžete kontaktovat <strong class="text-white">Michaela P. Ragsdala</strong> prostřednictvím oficiálních kanálů na <a href="https://raggiesoft.com/contact" target="_blank" rel="noopener noreferrer" class="font-semibold text-blue-400 underline hover:text-blue-300">raggiesoft.com/contact ↗</a>.',
			revHeading: 'Historie revizí zásad',
			revItemsHtml: [
				'<strong class="text-slate-200">26. října 2026:</strong> Doplněno výslovné uvedení fyzické osoby provozovatele (Michael P. Ragsdale oproti fiktivním příběhovým společnostem LLC), shrnutí provozu bez účtů a informace o Google Analytics 4, Microsoft 365 / Bookings a právech VCDPA/CCPA/GDPR.',
				'<strong class="text-slate-200">29. března 2026:</strong> První zveřejnění Zásad ochrany soukromí RaggieSoft a Engine Room Records pokrývající nastavení v zařízení, serverové záznamy, ochranu Cloudflare a oddělení obchodu Fourthwall.'
			]
		};
	}

	if (loc === 'la') {
		return {
			tabTitle: 'Ratio Secreti Tutandi | Conclave Auditionis',
			badge: 'Iura • Auditio Privata et Tuta',
			h1: 'Ratio Secreti Tutandi',
			datesHtml:
				'<strong>Dies Initii:</strong> XXIX Martii MMXXVI &bull; <strong>Novissima Recognitio:</strong> XXVI Octobris MMXXVI',
			scopeHtml:
				'Valet per <strong class="text-slate-200">music.raggiesoft.com</strong> omnesque locos <strong class="text-slate-200">*.raggiesoft.com</strong> &bull; Curante <strong class="text-slate-200">Michael P. Ragsdale</strong>',
			s1Title: '1. Persona Curatoris et Ratio Sine Rationibus Usorum',
			s1P1Html:
				'Salve in <strong class="text-white">Conclavi Auditionis</strong> (<strong class="text-blue-300">music.raggiesoft.com</strong>), parte retis <strong class="text-white">RaggieSoft.com</strong>. Hi loci possidentur et reguntur a <strong class="text-white">Michael P. Ragsdale</strong>, homine vero et auctore in <strong class="text-white">Re Publica Virginiae</strong> habitante, sub nominibus suis propriis non corporatis <strong class="text-white">RaggieSoft</strong>, <strong class="text-white">RaggieSoft Media</strong>, <strong class="text-white">Engine Room Records</strong> et <strong class="text-white">Ocean View Archives</strong> — sine ullo titulo “LLC”, “Inc.” aut “Corp.” (omnia nomina cum “LLC” aut “Trust” in fabulis ficta sunt).',
			s1P2: 'Conclave Auditionis totumque rete RaggieSoft ita composita sunt ut secretum tuum sine inscriptione nominis servent: nullae tesserae, nulla alba nominum, nulli loci colloquiorum et nullae tabulae emptorum in machinis nostris servantur.',
			s2Title: '2. Notitiae Tractatae et Ministeria Externa',
			cardATitle: 'A. Optata in Instrumento Tuo Servata (100% Apud Te)',
			cardAIntro:
				'Ut auditio perpetua sine inscriptione fiat, Conclave Auditionis optata tua intra navigatrum tuum in tuo ipso instrumento servat:',
			cardABullets: [
				'Carmen novissime auditum, seriem carminum et locum temporis ut inde pergas.',
				'Ministerium auditionis externum quod praeoptas (Spotify, Apple Music, Amazon Music aut YouTube Music).',
				'Linguam electam, speciem colorum et modos legendi.',
				'Monita iam clausa ne iterum interturbent.'
			],
			cardAFooterHtml: `Hae notitiae intra navigatrum tuum tantum manent neque umquam ad machinas nostras mittuntur. Eas quovis tempore in pagina <a href="${settingsHref}" class="text-blue-400 underline hover:text-blue-300">Temperationes</a> delere potes.`,
			cardBTitle: 'B. Acta Publica Machinae Retialis',
			cardBBodyHtml:
				'Machina nostra retialis (apud <strong class="text-white">DigitalOcean</strong> collocata) acta accessus communia scribit cum pagina aut sonus petitur (numerum IP, rem petitam, responsum, genus navigatri et tempus). Haec acta ad solam firmitatem operis et tutelam contra iniurias adhibentur, sua sponte circumaguntur, neque umquam venduntur.',
			cardCTitle: 'C. Tutela Retis (Cloudflare)',
			cardCBodyHtml:
				'Omnis transitus per <strong class="text-white">Cloudflare, Inc.</strong> ducitur ad securitatem et celeritatem servandam. Cloudflare notas necessarias connexionis tractat ut impetus arceat.',
			cardDTitle: 'D. Numeri Communes Sine Nomine (Google Analytics 4)',
			cardDBodyHtml:
				'Quaedam paginae <strong class="text-white">Google Analytics 4</strong> (<code class="font-mono text-slate-200">G-P9RG9JVYB6</code>) usurpant ad summam inspectionum cognoscendam sine conservatione singulorum numerorum IP et sine praeconiis mercatoriis. Quovis tempore id prohibere potes.',
			cardETitle: 'E. Epistulae Voluntariae (Microsoft 365 & Bookings)',
			cardEBodyHtml:
				'Si ultro epistulam ad <code class="font-mono text-slate-200">@raggiesoft.com</code> vel <code class="font-mono text-slate-200">@engineroom-records.com</code> miseris aut colloquium per <strong class="text-white">Microsoft Bookings</strong> (<strong class="text-white">Microsoft 365</strong>) constitueris, verba tua ad solum responsum dandum tractantur.',
			cardFTitle: 'F. Taberna Emptionum (Fourthwall Inc. — Mercator Legitimus)',
			cardFP1Html:
				'Taberna nostra publica apud <code class="font-mono text-blue-200">store.raggiesoft.com</code> a <strong class="text-white">Fourthwall Inc.</strong> ut <strong class="text-white">Mercatore Legitimo (Merchant of Record)</strong> administratur. Cum alba aut merces emis, cum Fourthwall Inc. ipso contrahis.',
			cardFP2:
				'Michael P. Ragsdale numeros chartarum argentariarum aut rationes solutionis numquam in machinis RaggieSoft colligit nec servat.',
			cardFBtn: 'Legere Rationem Secreti Fourthwall',
			s3Title: '3. Ministeria Auditionis Externa',
			s3BodyHtml:
				'Conclave Auditionis nexus directos ad Spotify, Apple Music, Amazon Music et YouTube Music praebet. Cum <code class="font-mono text-slate-200">music.raggiesoft.com</code> reliqueris, leges illius ministerii valent.',
			s4Title: '4. Nulla Venditio Notitiarum et Iura Tua (VCDPA / CCPA / GDPR)',
			s4BodyHtml: `<strong class="text-white">Notitias Personales Non Vendimus:</strong> Michael P. Ragsdale nullas notitias personales vendit aut locat. Omnia optata navigatri in tuo instrumento manent et in pagina <a href="${settingsHref}" class="text-blue-400 underline hover:text-blue-300">Temperationes</a> deleri possunt. Si epistulam nobis ultro misisti et eam sub legibus VCDPA, CCPA aut GDPR inspicere vel delere vis, nobiscum infra communica. Haec ministeria non pueris infra XIII annos destinantur.`,
			s5Title: '5. Colloquium et Historia Recognitionum',
			s5BodyHtml:
				'Si quaestiones de hac Ratione habes, adi <strong class="text-white">Michael P. Ragsdale</strong> per <a href="https://raggiesoft.com/contact" target="_blank" rel="noopener noreferrer" class="font-semibold text-blue-400 underline hover:text-blue-300">raggiesoft.com/contact ↗</a>.',
			revHeading: 'Index Recognitionum',
			revItemsHtml: [
				'<strong class="text-slate-200">XXVI Octobris MMXXVI:</strong> Addita declaratio veri curatoris (Michael P. Ragsdale contra societates LLC fictas), ratio sine rationibus usorum, atque notae de Google Analytics 4, Microsoft 365 / Bookings et iuribus VCDPA/CCPA/GDPR.',
				'<strong class="text-slate-200">XXIX Martii MMXXVI:</strong> Prima editio Rationis Secreti RaggieSoft et Engine Room Records.'
			]
		};
	}

	const isUkOrCa = loc === 'en-gb' || loc === 'en-ca';
	const colorWord = isUkOrCa ? 'colour' : 'color';
	const catalogWord = isUkOrCa ? 'catalogue' : 'catalog';
	const behavioralWord = isUkOrCa ? 'behavioural' : 'behavioral';
	const personalizationWord = loc === 'en-gb' ? 'personalisation' : 'personalization';

	return {
		tabTitle: 'Privacy Policy | The Listening Room',
		badge: 'Legal • Privacy-First Listening Experience',
		h1: 'Privacy Policy',
		datesHtml:
			'<strong>Effective Date:</strong> March 29, 2026 &bull; <strong>Last Updated:</strong> October 26, 2026',
		scopeHtml:
			'Effective Across <strong class="text-slate-200">music.raggiesoft.com</strong> &amp; all <strong class="text-slate-200">*.raggiesoft.com</strong> Properties &bull; Operated by <strong class="text-slate-200">Michael P. Ragsdale</strong>',
		s1Title: '1. Operator Identity & Account-Free Privacy Design',
		s1P1Html:
			'Welcome to <strong class="text-white">The Listening Room</strong> (<strong class="text-blue-300">music.raggiesoft.com</strong>), part of the <strong class="text-white">RaggieSoft.com</strong> network. These web properties are owned and operated by <strong class="text-white">Michael P. Ragsdale</strong>, a natural person and individual creator residing in the <strong class="text-white">Commonwealth of Virginia</strong>, publishing under his unincorporated personal creative brand names <strong class="text-white">RaggieSoft</strong>, <strong class="text-white">RaggieSoft Media</strong>, <strong class="text-white">Engine Room Records</strong> (music imprint), and <strong class="text-white">Ocean View Archives</strong> (literary/book publishing imprint)—each strictly without “LLC”, “Inc.”, or “Corp.” (any “LLC” or “Trust” names appearing in site lore are fictitious worldbuilding creations).',
		s1P2: 'The Listening Room and the entire RaggieSoft network are designed to respect your privacy without requiring an account: there are no user logins, no registration forms, no password lists, no comment sections, and no customer tracking profiles hosted on our servers.',
		s2Title: '2. Information Processed & Third-Party Services',
		cardATitle: 'A. On-Device Preferences & Offline Cache (100% On Your Device)',
		cardAIntro:
			'To provide a seamless listening experience without requiring an account, The Listening Room saves your preferences directly inside your browser on your own device to remember:',
		cardABullets: [
			'Your last played track, queue, and timestamp so you can resume where you left off.',
			'Your preferred default streaming service (Spotify, Apple Music, Amazon Music, or YouTube Music).',
			`Your display language, visual theme, ${colorWord} mode, and reading comfort settings.`,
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
		cardDBodyHtml: `Select pages across the RaggieSoft network use <strong class="text-white">Google Analytics 4</strong> (Measurement ID: <code class="font-mono text-slate-200">G-P9RG9JVYB6</code>) to measure aggregate page views, referral sources, and general device categories so we can understand which albums, books, and technical articles are most useful to readers. Google Analytics 4 does not log or store individual IP addresses and is configured with advertising ${personalizationWord} and cross-site remarketing features disabled. You may block Google Analytics at any time using browser content blockers, script blockers, or the official Google Analytics Opt-Out Browser Add-on without affecting any functionality on our websites.`,
		cardETitle: 'E. Voluntary Scheduling & Direct Correspondence (Microsoft 365 & Bookings)',
		cardEBodyHtml:
			'If you voluntarily send an email to an <code class="font-mono text-slate-200">@raggiesoft.com</code> or <code class="font-mono text-slate-200">@engineroom-records.com</code> address, or if you book a consultation through our embedded <strong class="text-white">Microsoft Bookings</strong> page (hosted on <strong class="text-white">Microsoft 365</strong>), the contact details and message content you provide are processed via Microsoft Corporation’s enterprise cloud infrastructure solely to respond to your inquiry or conduct your scheduled meeting.',
		cardFTitle: 'F. E-Commerce & Digital Album Storefront (Fourthwall Inc. — Merchant of Record)',
		cardFP1Html:
			'Our official digital download and merchandise store at <code class="font-mono text-blue-200">store.raggiesoft.com</code> is hosted and operated by <strong class="text-white">Fourthwall Inc.</strong>, which acts as the independent legal <strong class="text-white">Merchant of Record</strong>. When you purchase a High-Quality MP3/OGG archive, Studio Master WAV/FLAC archive, or physical merchandise, you transact directly with Fourthwall Inc.',
		cardFP2:
			'Michael P. Ragsdale never collects, processes, or stores your credit card number, billing address, or payment instrument details on RaggieSoft servers.',
		cardFBtn: 'Read Fourthwall’s Privacy Policy',
		s3Title: '3. External Streaming Services & Third-Party Links',
		s3BodyHtml: `The Listening Room provides direct links to stream our ${catalogWord} on external Digital Service Providers (Spotify, Apple Music, Amazon Music, and YouTube Music). Once you click an external streaming link and leave <code class="font-mono text-slate-200">music.raggiesoft.com</code>, your activity on that platform is governed by the privacy policy of that respective streaming service.`,
		s4Title: '4. No Sale of Personal Data & Your Privacy Rights (VCDPA / CCPA / GDPR)',
		s4BodyHtml: `<strong class="text-white">We Do Not Sell or Share Personal Information:</strong> Michael P. Ragsdale does not sell, rent, lease, or trade personal information to third parties or data brokers, and does not engage in targeted cross-context ${behavioralWord} advertising. Because we maintain no user account database on our servers, all browser preferences stay on your own device, which you can inspect or reset at any time via the <a href="${settingsHref}" class="text-blue-400 underline hover:text-blue-300">Settings</a> page. If you have voluntarily corresponded with us via email or Microsoft Bookings and wish to request access to or deletion of that correspondence under applicable privacy laws (including the Virginia Consumer Data Protection Act, CCPA/CPRA, or GDPR), please contact us via the link below. The Services are intended for general audiences and are not directed to children under the age of 13.`,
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
 * Returns complete 9-language structured copy for `/terms`.
 * @param {string} rawLocale
 * @param {string} btsHref - Resolved internal `/behind-the-scenes` URL
 */
export function getTermsPageCopy(rawLocale, btsHref = '/behind-the-scenes') {
	const loc = normLoc(rawLocale);

	if (loc === 'x-valdauran') {
		return {
			tabTitle: 'Condicions e Licéncias | La Sala d’Escota',
			badge: 'Juridic • Licéncias Ibridas Dobèrtas e Comercialas',
			h1: 'Condicions d’Utilizacion e Licéncias',
			datesHtml:
				'<strong>Data d’intrada en vigor :</strong> 29 de març de 2026 &bull; <strong>Darrièra mesa a jorn :</strong> 26 d’octòbre de 2026',
			scopeHtml:
				'Regissent <strong class="text-slate-200">La Sala d’Escota (music.raggiesoft.com)</strong> e totas las proprietats <strong class="text-slate-200">*.raggiesoft.com</strong> &bull; Administrat per <strong class="text-slate-200">Michael P. Ragsdale</strong>',
			s1Title: '1. Identitat de l’Administrator, Marcas Personalas e Acceptacion',
			s1IntroHtml:
				'En accedissent o en utilizant <strong class="text-white">La Sala d’Escota</strong> (<code class="font-mono text-blue-300">music.raggiesoft.com</code>), <code class="font-mono text-blue-300">raggiesoft.com</code>, tot sosdomeni <code class="font-mono text-blue-300">*.raggiesoft.com</code> o <code class="font-mono text-blue-300">michaelpragsdale.com</code> (collectivament, los « <strong class="text-white">Servicis</strong> »), acceptatz d’èsser ligat per aquestas Condicions d’Utilizacion e Licéncias (« <strong class="text-white">Condicions</strong> »). Se las acceptatz pas, vos pregam de cessar immediatament d’utilizar los Servicis.',
			s1BoxTitle: 'Administrator Real vs. Entitats Fictivas del Rècit',
			s1BoxP1Html:
				'Los Servicis son possedits, escriches e administrats dins lo mond real per <strong class="text-white">Michael P. Ragsdale</strong>, persona fisica e creator individual resident dins lo <strong class="text-white">Commonwealth de Virgínia</strong>, publicant jos sos noms de marca personals non constituits en societat <strong class="text-white">RaggieSoft</strong>, <strong class="text-white">RaggieSoft Media</strong>, <strong class="text-white">Engine Room Records</strong> e <strong class="text-white">Ocean View Archives</strong> — cadun estrictament sens « LLC », « Inc. » ni « Corp. »',
			s1BoxP2Html:
				'<strong class="text-white">Distincion Importanta :</strong> Ni RaggieSoft, RaggieSoft Media, Engine Room Records ni Ocean View Archives son pas de societats comercialas enregistradas. Tota denominacion contenent <strong class="text-white">« LLC »</strong>, <strong class="text-white">« Trust »</strong>, <strong class="text-white">« Holdings »</strong> o <strong class="text-white">« Corp »</strong> dins los livrets d’albums o los archius narratius (inclusent <em>Engine Room Records, LLC</em>, <em>The O’Connell Family, LLC</em>, <em>The O’Connell Family Revocable Trust</em>, <em>Artists First Management, LLC</em>, <em>Stardust Properties, LLC</em>, <em>Stardust Blacksburg, LLC</em>, <em>Stardust Strategic Assets, LLC</em>, <em>Pacific Rim Properties, LLC</em>, <em>Jessica Miller Center, LLC</em>, <em>Aethelgard Holdings, LLC</em>, <em>OmniCorp</em> e <em>Apex Records</em>) es una <strong class="text-white">creacion narrativa 100 % fictiva</strong> e constituís pas una entitat juridica reala.',
			s2Title: '2. Proprietat Intellectuala, Licéncias Ibridas e Proteccion Anti-Détournement',
			s2Sub:
				'Michael P. Ragsdale sosten lo logicial liure e la cultura partatjada per la comunautat, tot en ofrissent de licéncias comercialas dirèctas pels projèctes monetizats e d’estrictas garantidas contra l’usurpacion d’enregistraments e de còdes ISRC.',
			licABadge: 'Licéncia Còde : MIT',
			licAScope: 'Logicials e Aplicacions Web',
			licATitle: 'A. Còde Font : Licéncia MIT',
			licABodyHtml:
				'Totes los logicials e aplicacions web que fan foncionar La Sala d’Escota son publicats jos la <strong class="text-white">Licéncia MIT</strong>. Sètz liure d’utilizar, copiar, modificar, fusionar, publicar, distribuir, soslicenciar e vendre de còpias del logicial, a condicion d’inclure la mencion originala (<code class="font-mono text-slate-200">Copyright &copy; Michael P. Ragsdale / RaggieSoft Media</code>).',
			licBBadge: 'Licéncia Contengut : CC BY-SA 4.0 • DSP • Comerciala',
			licBScope: 'Musica, Parolas, Illustracions e Rècits',
			licBTitle:
				'B. Contengut Creatiu : CC BY-SA 4.0 (o Licéncia Plataforma / Autorizacion Comerciala)',
			licBIntroHtml:
				'Totes los tèxtes creatius, parolas, livrets, pochetas, univèrses fictius (<em>The Stardust Engine, Static &amp; Silence, Runebreaker, Knox, Aethel</em>) e musicas albergats sus aqueste site son disponibles segon una de las tres vias seguentas :',
			licBItemsHtml: [
				'<strong class="text-white">Creative Commons Atribucion - Partatge dins las Mèsmas Condicions 4.0 Internacional (CC BY-SA 4.0) :</strong> Podètz partatjar, remixar e adaptar l’òbra en citant <strong class="text-white">Michael P. Ragsdale (RaggieSoft / Engine Room Records)</strong>, en provesissent un ligam cap a la licéncia, en indicant las modificacions eventualas e en difusant las òbras derivadas jos la mèsma licéncia CC BY-SA 4.0 sens apondre de restriccions tecnicas o juridicas (coma de DRM o d’emprentas Content ID). <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" class="ml-1 text-emerald-400 underline hover:text-emerald-300">Veire l’acte CC BY-SA 4.0 ↗</a>',
				'<strong class="text-white">Licéncia de Plataforma d’Escota (DSP) :</strong> Quand escotatz o crompatz las parucions d’Engine Room Records sus Spotify, Apple Music, Amazon Music, YouTube Music o Fourthwall, vòstres dreches d’escota son regits per la licéncia estandarda d’aquela plataforma.',
				'<strong class="text-white">Licéncia Comerciala Acordada per RaggieSoft Media :</strong> Per utilizar nòstra musica, nòstras parolas o nòstres univèrses dins un filme comercial, una emission, un videojòc, una publicitat o un produch monetizat sens l’obligacion ShareAlike de CC BY-SA 4.0, podètz obténer una licéncia comerciala dirècta per escrich auprès de <strong class="text-white">Michael P. Ragsdale</strong>.'
			],
			licCBadge: 'Interdiccion Estricta • Prefixe ISRC QTAHP',
			licCScope: 'Anti-Content-ID e Anti-Emprenta Àudio',
			licCTitle:
				'C. Interdiccion d’Enregistrament Content ID, d’Emprenta Àudio e d’Usurpacion ISRC',
			licCIntroHtml:
				'Conformament a la Seccion 3(a)(4) de la licéncia CC BY-SA 4.0 (« abséncia de restriccions aval »), vos es <strong class="text-white">estrictament enebit</strong> d’utilizar tot enregistrament sonòr, pista, composicion o tèxte dels Servicis per restrenher los dreches de Michael P. Ragsdale o dels autres utilizaires. En particular, <strong class="text-white">PODÈTZ PAS</strong> :',
			licCBulletsHtml: [
				'<strong class="text-white">Cap de Content ID ni d’emprenta automatizada :</strong> Sometre o enregistrar un enregistrament original o non modificat (o tota re-encodatge, cambiament de tempo/autor o compilacion) dins <strong class="text-white">YouTube Content ID, Meta Rights Manager, TikTok / Audible Magic, SoundCloud, DistroKid / TuneCore / CD Baby</strong> o tot sistèma similar.',
				'<strong class="text-white">Cap de distribucion DSP non autorizada ni d’usurpacion :</strong> Distribuir d’enregistraments non modificats sus las plataformas comercialas (Spotify, Apple Music, Amazon Music, Tidal, Deezer, etc.) o revendicar un perfil d’artista creat per Michael P. Ragsdale. <strong class="text-white">DistroKid</strong> es l’unic distribuidor comercial autorizat per Engine Room Records.',
				'<strong class="text-white">Cap de declaracion PRO / societat de gestion :</strong> Declarar un enregistrament o una composicion dels Servicis auprès d’una societat de dreches d’autor (ASCAP, BMI, SESAC, The MLC, SoundExchange, PRS, SOCAN, SACEM, etc.) coma vòstra òbra.',
				'<strong class="text-white">Proteccion del Prefixe Oficial US ISRC (<code class="font-mono text-red-200">QTAHP</code>) :</strong> Lo prefixe <code class="font-mono text-red-200">QTAHP</code> (<code class="font-mono text-red-200">QTAHP2600001</code> e seguents) es oficialament atribuit per l’<strong class="text-white">US ISRC Agency</strong> (<code class="font-mono text-slate-200">usisrc.org</code>) exclusivament a <strong class="text-white">Michael Ragsdale</strong> (ID : <code class="font-mono text-slate-200">185611</code>). Tota usurpacion o falsificacion serà senhalada a l’US ISRC Agency, a l’IFPI e als servicis antifrauda de las plataformas.'
			],
			licDTitle: 'Besonh d’una Licéncia Comerciala de Sincronizacion auprès de Michael Ragsdale ?',
			licDBodyHtml:
				'Consultatz lo <strong class="text-white">Portal de Licéncias Comercialas RaggieSoft Media</strong> per las autorizacions escrichas a tarif fixe pel Cinèma, la Television, los Mèdias Interactius e la Difusion.',
			licDBtn: 'Portal de Licéncias Comercialas',
			s3Title: '3. Zèro Facturacion Client, Botiga (Fourthwall) e Acòrdis Comercials',
			s3BulletsHtml: [
				'<strong class="text-white">Sites Publics 100 % Gratuits (0,00 $ USD) :</strong> La Sala d’Escota (<code class="font-mono text-slate-200">music.raggiesoft.com</code>) e totas las aplicacions <code class="font-mono text-slate-200">*.raggiesoft.com</code> son mesas a disposicion del public <strong class="text-white">100 % gratuitament (0,00 $)</strong>, sens abonament ni collecta de cartas bancàrias.',
				'<strong class="text-white">Botiga Oficiala (Fourthwall Inc.) :</strong> Totes los articles fisics e telecargaments numerics opcionals sus <code class="font-mono text-slate-200">store.raggiesoft.com</code> son venduts dirèctament per <strong class="text-white">Fourthwall Inc.</strong> en qualitat de <strong class="text-white">Comerciant Oficial</strong> independent, segon sas pròprias condicions.',
				'<strong class="text-white">Contractes Escriches de Sincronizacion Comerciala :</strong> Las licéncias comercialas B2B son concluchas exclusivament per contracte escrich signat amb Michael P. Ragsdale via <a href="https://corporate.raggiesoft.com/licensing.html" target="_blank" rel="noopener noreferrer" class="text-blue-400 underline hover:text-blue-300">corporate.raggiesoft.com/licensing.html</a>.'
			],
			fwTermsBtn: 'Condicions de la Botiga Fourthwall ↗',
			fwReturnsBtn: 'Retorns e FAQ Fourthwall ↗',
			fwSupportBtn: 'Assisténcia Botiga Fourthwall ↗',
			s4Title: '4. Catalòg en Sistèma Tancat e Avís Anti-Usurpacion',
			s4BodyHtml: `Engine Room Records es una marca creativa privada estrictament tancada ; cada grop es una identitat musicala escricha, producha e dirigida unicament per Michael P. Ragsdale. Signam pas cap d’artista extèrne, acceptam pas cap de maqueta o manuscrich non sollicitat e recrutam pas per messatjariá. Tota somission non sollicitada es suprimida automaticament sens lectura. Consultatz <a href="${btsHref}" class="text-blue-400 underline hover:text-blue-300">Rèire-scèna</a> per descobrir nòstre metòde creatiu.`,
			s5Title: '5. Òbra de Ficcion, Entitats Fictivas e Dobla Cronologia',
			s5BodyHtml:
				'Totes los personatges, grops, biografias, universitats (inclusent <strong class="text-white">Commonwealth Polytechnic Institute / CPI</strong>, <strong class="text-white">The Forgers</strong>, <strong class="text-white">The Ironheads</strong>, <strong class="text-white">The Crucible</strong>, <strong class="text-white">Virginia Dominion University / VDU</strong>, <strong class="text-white">Piedmont Virginia University / PVU</strong> e <strong class="text-white">Monongahela State University / MSU</strong>), societats (inclusent <strong class="text-white">Engine Room Records, LLC</strong>, <strong class="text-white">OmniCorp</strong>, <strong class="text-white">Apex Records</strong>, <strong class="text-white">Prairie Coachworks</strong> e <strong class="text-white">Sainte-Claire</strong>), malhums de transpòrt (<strong class="text-white">Blue Ridge Transit</strong>), actes e eveniments son d’òbras de ficcion. Quand de datas istoricas (1976–2023) apareisson al costat de las datas realas de produccion (2026), las datas istoricas indican la cronologia del rècit tandis que 2026 indica la creacion reala per Michael P. Ragsdale.',
			s6Title: '6. Exclusion de Garantidas, Plafond de Responsabilitat (0,00 $) e Indemnizacion',
			s6P1Html:
				'<strong class="text-white">A. PROVESIT « TAL COMA ES » :</strong> LOS SERVICIS, LOGICIALS, FLUX ÀUDIO E CONTENGUTS SON PROVESITS <strong class="text-white">« TALS COMA SON »</strong> E <strong class="text-white">« SEGON DISPONIBILITAT »</strong> SENS CAP DE GARANTIDA EXPRÈSSA O IMPLICITA.',
			s6P2Html:
				'<strong class="text-white">B. LIMITACION DE RESPONSABILITAT PERSONALA (PLAFOND DE 0,00 $ USD) :</strong> DINS LA LIMITE MAXIMALA PERMESA PER LA LEI, <strong class="text-white">MICHAEL P. RAGSDALE</strong> (E SAS MARCAS <strong class="text-white">RAGGIESOFT</strong>, <strong class="text-white">RAGGIESOFT MEDIA</strong>, <strong class="text-white">ENGINE ROOM RECORDS</strong> E <strong class="text-white">OCEAN VIEW ARCHIVES</strong>) SERÀ PAS RESPONSABLE DE CAP DE DOMATGE INDIRÈCTE O PERDA DE REVENUS. COMA LOS SERVICIS PUBLICS SON GRATUITS, SA RESPONSABILITAT TOTALA PASSARÀ PAS LO MONTANT LO MAI NAUT ENTRE <strong class="text-white">0,00 $ USD</strong> O LAS REDEVENÇAS DE LICÉNCIA COMERCIALA DIRÈCTAMENT PAGADAS A MICHAEL P. RAGSDALE DURANT LOS DOTZE (12) DARRIÈRS MESES.',
			s6P3Html:
				'<strong class="text-white">C. INDEMNIZACION :</strong> Acceptatz d’indemnizar e de garentir Michael P. Ragsdale contra tota reclamacion resultant d’una violacion d’aquestas Condicions, de las licéncias CC BY-SA 4.0 o MIT, o de tota revendicacion Content ID, PRO o ISRC non autorizada.',
			s7Title: '7. Drech Aplicable, Juridiccion Exclusiva e Registre de las Revisions',
			s7BodyHtml:
				'Aquestas Condicions son regidas per las leis del <strong class="text-white">Commonwealth de Virgínia</strong> e las leis federalas aplicablas dels Estats Units d’America. Tot litigi relatiu a aquestas Condicions o als Servicis serà portat exclusivament davant los <strong class="text-white">tribunals d’Estat situats dins la vila de Norfolk, Virgínia</strong>, o davant la <strong class="text-white">United States District Court for the Eastern District of Virginia (Norfolk Division)</strong>.',
			revHeading: 'Registre Public de las Revisions (Seguit per Git)',
			revItemsHtml: [
				'<strong class="text-slate-200">26 d’octòbre de 2026 :</strong> Ajust de la distincion entre l’administrator persona fisica (Michael P. Ragsdale) e las LLC fictivas del rècit, de las interdiccions Content ID / emprenta àudio / PRO / prefixe ISRC <code class="font-mono text-slate-200">QTAHP</code>, de la gratuitat publica e del plafond de responsabilitat de 0,00 $.',
				'<strong class="text-slate-200">29 de març de 2026 :</strong> Publicacion iniciala del quadre de licéncias ibridas RaggieSoft e Engine Room Records (MIT + CC BY-SA 4.0 / DSP / Sincronizacion Comerciala).'
			]
		};
	}

	if (loc === 'fr-ca' || loc === 'fr') {
		return {
			tabTitle: 'Conditions et licences | La Salle d’écoute',
			badge: 'Mentions juridiques • Licences hybrides libres et commerciales',
			h1: 'Conditions d’utilisation et licences',
			datesHtml:
				'<strong>Date d’entrée en vigueur :</strong> 29 mars 2026 &bull; <strong>Dernière mise à jour :</strong> 26 octobre 2026',
			scopeHtml:
				'Régissant <strong class="text-slate-200">La Salle d’écoute (music.raggiesoft.com)</strong> et toutes les propriétés <strong class="text-slate-200">*.raggiesoft.com</strong> &bull; Exploité par <strong class="text-slate-200">Michael P. Ragsdale</strong>',
			s1Title: '1. Identité de l’exploitant, marques personnelles et acceptation des conditions',
			s1IntroHtml:
				'En accédant à <strong class="text-white">La Salle d’écoute</strong> (<code class="font-mono text-blue-300">music.raggiesoft.com</code>), <code class="font-mono text-blue-300">raggiesoft.com</code>, tout sous-domaine <code class="font-mono text-blue-300">*.raggiesoft.com</code> ou <code class="font-mono text-blue-300">michaelpragsdale.com</code> (collectivement, les « <strong class="text-white">Services</strong> »), vous acceptez d’être lié par les présentes Conditions d’utilisation et licences (« <strong class="text-white">Conditions</strong> »). Si vous n’acceptez pas ces Conditions, veuillez cesser immédiatement d’utiliser les Services.',
			s1BoxTitle: 'Exploitant réel vs entités fictives de l’univers narratif',
			s1BoxP1Html:
				'Les Services sont détenus, écrits et administrés dans le monde réel par <strong class="text-white">Michael P. Ragsdale</strong>, personne physique et créateur individuel résidant dans le <strong class="text-white">Commonwealth de Virginie</strong>, publiant sous ses noms de marque personnels non constitués en société <strong class="text-white">RaggieSoft</strong>, <strong class="text-white">RaggieSoft Media</strong>, <strong class="text-white">Engine Room Records</strong> et <strong class="text-white">Ocean View Archives</strong> — chacun strictement sans « LLC », « Inc. » ni « Corp. »',
			s1BoxP2Html:
				'<strong class="text-white">Distinction importante :</strong> Ni RaggieSoft, RaggieSoft Media, Engine Room Records ni Ocean View Archives ne constituent une société à responsabilité limitée ou une société par actions enregistrée. Toute dénomination comportant <strong class="text-white">« LLC »</strong>, <strong class="text-white">« Trust »</strong>, <strong class="text-white">« Holdings »</strong> ou <strong class="text-white">« Corp »</strong> dans les livrets d’albums ou les archives narratives (y compris <em>Engine Room Records, LLC</em>, <em>The O’Connell Family, LLC</em>, <em>The O’Connell Family Revocable Trust</em>, <em>Artists First Management, LLC</em>, <em>Stardust Properties, LLC</em>, <em>Stardust Blacksburg, LLC</em>, <em>Stardust Strategic Assets, LLC</em>, <em>Pacific Rim Properties, LLC</em>, <em>Jessica Miller Center, LLC</em>, <em>Aethelgard Holdings, LLC</em>, <em>OmniCorp</em> et <em>Apex Records</em>) est une <strong class="text-white">création narrative 100 % fictive</strong> et n’est pas une entité juridique réelle.',
			s2Title: '2. Propriété intellectuelle, licences hybrides et protections anti-détournement',
			s2Sub:
				'Michael P. Ragsdale soutient le logiciel libre et la culture ouverte pour la communauté, parallèlement à des licences commerciales directes pour les productions monétisées et à des garanties strictes contre le détournement d’enregistrements sonores et d’identifiants ISRC.',
			licABadge: 'Licence code : MIT',
			licAScope: 'Logiciels et applications Web',
			licATitle: 'A. Code source : Licence MIT',
			licABodyHtml:
				'Tous les logiciels et applications Web propulsant La Salle d’écoute sont publiés sous <strong class="text-white">licence MIT</strong>. Vous êtes libre d’utiliser, copier, modifier, fusionner, publier, distribuer, accorder des sous-licences et vendre des copies du logiciel, à condition d’inclure l’avis de droit d’auteur original (<code class="font-mono text-slate-200">Copyright &copy; Michael P. Ragsdale / RaggieSoft Media</code>).',
			licBBadge: 'Licence contenu : CC BY-SA 4.0 • DSP • Commerciale',
			licBScope: 'Musique, paroles, illustrations et récits',
			licBTitle:
				'B. Contenu créatif : CC BY-SA 4.0 (ou licence de plateforme / licence commerciale)',
			licBIntroHtml:
				'Tous les écrits créatifs, paroles, notes de livret, pochettes d’albums, univers fictifs (<em>The Stardust Engine, Static &amp; Silence, Runebreaker, Knox, Aethel</em>) et musiques hébergés sur ce site sont offerts selon l’une des trois voies suivantes :',
			licBItemsHtml: [
				'<strong class="text-white">Creative Commons Attribution - Partage dans les mêmes conditions 4.0 International (CC BY-SA 4.0) :</strong> Vous pouvez partager, remixer et adapter l’œuvre à condition d’attribuer le crédit à <strong class="text-white">Michael P. Ragsdale (RaggieSoft / Engine Room Records)</strong>, de fournir un lien vers la licence, d’indiquer si des modifications ont été apportées et de diffuser toute œuvre dérivée sous la même licence CC BY-SA 4.0 sans ajouter de restrictions techniques ou juridiques (telles que des verrous numériques ou des réclamations automatisées par empreinte audio). <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" class="ml-1 text-emerald-400 underline hover:text-emerald-300">Consulter l’acte CC BY-SA 4.0 ↗</a>',
				'<strong class="text-white">Licence de plateforme d’écoute applicable :</strong> Lorsque vous écoutez ou achetez les parutions d’Engine Room Records sur des plateformes numériques externes (Spotify, Apple Music, Amazon Music, YouTube Music ou Fourthwall), vos droits d’écoute sont régis par la licence standard de cette plateforme.',
				'<strong class="text-white">Licence commerciale accordée par RaggieSoft Media :</strong> Si vous souhaitez utiliser la musique, les paroles ou les univers narratifs d’Engine Room Records dans un film commercial, une émission télévisée, un jeu vidéo, une publicité ou un produit monétisé sans les obligations de partage CC BY-SA 4.0, vous pouvez obtenir une licence commerciale directe non exclusive par écrit auprès de <strong class="text-white">Michael P. Ragsdale</strong>.'
			],
			licCBadge: 'Interdiction stricte • Préfixe ISRC QTAHP',
			licCScope: 'Anti-Content-ID et anti-empreinte audio',
			licCTitle:
				'C. Interdiction d’enregistrement Content ID, d’empreinte audio et de détournement ISRC',
			licCIntroHtml:
				'Conformément à l’article 3(a)(4) de la licence publique internationale CC BY-SA 4.0 (« absence de restrictions en aval »), il vous est <strong class="text-white">strictement interdit</strong> d’utiliser tout enregistrement sonore, piste séparée, composition, texte ou œuvre littéraire des Services pour restreindre ou entraver les droits de Michael P. Ragsdale ou des autres titulaires de licence. Plus précisément, vous <strong class="text-white">NE POUVEZ PAS</strong> :',
			licCBulletsHtml: [
				'<strong class="text-white">Aucun Content ID ni empreinte automatisée :</strong> Soumettre, téléverser ou enregistrer tout enregistrement sonore original ou non modifié (ou tout réencodage, changement de hauteur/tempo, boucle ou compilation) dans <strong class="text-white">YouTube Content ID, Meta Rights Manager, TikTok / Audible Magic, SoundCloud Content Protection, DistroKid / TuneCore / CD Baby</strong> ou tout système similaire de gestion automatisée des droits.',
				'<strong class="text-white">Aucune distribution DSP non autorisée ni usurpation :</strong> Distribuer des enregistrements non modifiés sur des services commerciaux (Spotify, Apple Music, Amazon Music, Tidal, Deezer, etc.) ou revendiquer la propriété d’un profil d’artiste ou d’un nom de groupe créé par Michael P. Ragsdale. <strong class="text-white">DistroKid</strong> est l’unique distributeur commercial autorisé pour Engine Room Records.',
				'<strong class="text-white">Aucune déclaration auprès de sociétés de gestion collective :</strong> Déclarer un enregistrement ou une composition des Services auprès d’une société de gestion des droits d’auteur ou droits voisins (ASCAP, BMI, SESAC, The MLC, SoundExchange, PRS, SOCAN, SACEM, etc.) comme votre propre œuvre.',
				'<strong class="text-white">Protection du préfixe officiel US ISRC Agency (<code class="font-mono text-red-200">QTAHP</code>) :</strong> Le préfixe de déclarant <code class="font-mono text-red-200">QTAHP</code> (<code class="font-mono text-red-200">QTAHP2600001</code> et désignations séquentielles) est officiellement attribué par l’<strong class="text-white">US ISRC Agency</strong> (<code class="font-mono text-slate-200">usisrc.org</code>) exclusivement à <strong class="text-white">Michael Ragsdale</strong> (ID : <code class="font-mono text-slate-200">185611</code>). Toute utilisation non autorisée, usurpation ou réenregistrement de codes <code class="font-mono text-red-200">QTAHP</code> constitue une violation substantielle des présentes Conditions et sera signalée à l’US ISRC Agency, à l’IFPI et aux services antifraude des plateformes.'
			],
			licDTitle: 'Besoin d’une licence commerciale de synchronisation auprès de Michael Ragsdale ?',
			licDBodyHtml:
				'Consultez le <strong class="text-white">Portail de licences commerciales RaggieSoft Media</strong> pour obtenir les détails sur nos autorisations écrites non exclusives à tarif forfaitaire pour le cinéma, la télévision, les médias interactifs et la diffusion.',
			licDBtn: 'Portail de licences commerciales',
			s3Title:
				'3. Aucune facturation directe aux consommateurs, boutique (Fourthwall) et licences B2B',
			s3BulletsHtml: [
				'<strong class="text-white">Propriétés Web publiques 100 % gratuites (0,00 $ US) :</strong> La Salle d’écoute (<code class="font-mono text-slate-200">music.raggiesoft.com</code>) et toutes les applications Web <code class="font-mono text-slate-200">*.raggiesoft.com</code> sont fournies <strong class="text-white">100 % gratuitement (0,00 $)</strong> au public, sans abonnement payant ni collecte de cartes de paiement sur nos serveurs.',
				'<strong class="text-white">Boutique numérique et articles dérivés (Fourthwall Inc.) :</strong> Tous les articles physiques et téléchargements numériques optionnels achetés sur <code class="font-mono text-slate-200">store.raggiesoft.com</code> sont vendus et expédiés directement par <strong class="text-white">Fourthwall Inc.</strong> en qualité de <strong class="text-white">marchand officiel (Merchant of Record)</strong> indépendant, selon les conditions et politiques de Fourthwall.',
				'<strong class="text-white">Ententes écrites de synchronisation commerciale :</strong> Les licences commerciales sur mesure sont négociées et conclues exclusivement par contrat écrit et facture émis par Michael P. Ragsdale via <a href="https://corporate.raggiesoft.com/licensing.html" target="_blank" rel="noopener noreferrer" class="text-blue-400 underline hover:text-blue-300">corporate.raggiesoft.com/licensing.html</a>.'
			],
			fwTermsBtn: 'Conditions d’utilisation de la boutique Fourthwall ↗',
			fwReturnsBtn: 'Retours et FAQ Fourthwall ↗',
			fwSupportBtn: 'Assistance boutique Fourthwall ↗',
			s4Title: '4. Politique de catalogue fermé et avis anti-usurpation',
			s4BodyHtml: `Engine Room Records est une marque créative privée strictement fermée ; chaque groupe et artiste du catalogue est une identité musicale écrite, produite et dirigée uniquement par Michael P. Ragsdale. Nous ne signons aucun artiste externe, n’acceptons aucune maquette ou manuscrit non sollicité et ne recrutons jamais par messagerie. Tout envoi non sollicité est automatiquement supprimé sans lecture. Consultez <a href="${btsHref}" class="text-blue-400 underline hover:text-blue-300">Coulisses</a> pour tous les détails sur notre démarche créative.`,
			s5Title: '5. Avis d’œuvre de fiction, entités fictives et double chronologie',
			s5BodyHtml:
				'Tous les personnages, groupes, biographies, universités (y compris <strong class="text-white">Commonwealth Polytechnic Institute / CPI</strong>, <strong class="text-white">The Forgers</strong>, <strong class="text-white">The Ironheads</strong>, <strong class="text-white">The Crucible</strong>, <strong class="text-white">Virginia Dominion University / VDU</strong>, <strong class="text-white">Piedmont Virginia University / PVU</strong> et <strong class="text-white">Monongahela State University / MSU</strong>), sociétés (y compris <strong class="text-white">Engine Room Records, LLC</strong>, <strong class="text-white">OmniCorp</strong>, <strong class="text-white">Apex Records</strong>, <strong class="text-white">Prairie Coachworks</strong> et <strong class="text-white">Sainte-Claire</strong>), sociétés de transport (<strong class="text-white">Blue Ridge Transit</strong>), actes juridiques internes, fiducies et événements présentés sur les Services sont des œuvres de fiction. Lorsque des dates historiques (p. ex. 1986–2023) figurent aux côtés de dates réelles de production (2026), les dates historiques représentent la chronologie interne du récit, tandis que les dates réelles représentent la création et la publication effectives par Michael P. Ragsdale.',
			s6Title:
				'6. Exclusion de garanties, limitation de responsabilité personnelle (0,00 $) et indemnisation',
			s6P1Html:
				'<strong class="text-white">A. FOURNI « EN L’ÉTAT » ET « SELON DISPONIBILITÉ » :</strong> LES SERVICES, LOGICIELS, FLUX AUDIO ET TOUS LES CONTENUS SONT FOURNIS <strong class="text-white">« EN L’ÉTAT »</strong> ET <strong class="text-white">« SELON DISPONIBILITÉ »</strong> SANS AUCUNE GARANTIE EXPRESSE OU IMPLICITE, Y COMPRIS LES GARANTIES IMPLICITES DE QUALITÉ MARCHANDE, D’ADÉQUATION À UN USAGE PARTICULIER ET D’ABSENCE DE CONTREFAÇON.',
			s6P2Html:
				'<strong class="text-white">B. LIMITATION DE RESPONSABILITÉ PERSONNELLE (PLAFOND DE 0,00 $ US) :</strong> DANS LA MESURE MAXIMALE PERMISE PAR LA LOI APPLICABLE, <strong class="text-white">MICHAEL P. RAGSDALE</strong> (AINSI QUE SES MARQUES PERSONNELLES <strong class="text-white">RAGGIESOFT</strong>, <strong class="text-white">RAGGIESOFT MEDIA</strong>, <strong class="text-white">ENGINE ROOM RECORDS</strong> OU <strong class="text-white">OCEAN VIEW ARCHIVES</strong>) NE POURRA ÊTRE TENU PERSONNELLEMENT RESPONSABLE D’AUCUN DOMMAGE INDIRECT, ACCESSOIRE, SPÉCIAL, CONSÉCUTIF OU PUNITIF. COMME LES SERVICES PUBLICS SONT FOURNIS GRATUITEMENT, LA RESPONSABILITÉ PERSONNELLE TOTALE CUMULÉE DE MICHAEL P. RAGSDALE POUR TOUTE RÉCLAMATION N’EXCÉDERA PAS LE MONTANT LE PLUS ÉLEVÉ ENTRE <strong class="text-white">0,00 $ US</strong> OU LE MONTANT RÉEL DES REDEVANCES DE LICENCE COMMERCIALE DIRECTEMENT VERSÉES À MICHAEL P. RAGSDALE AU COURS DES DOUZE (12) MOIS PRÉCÉDANT L’ÉVÉNEMENT.',
			s6P3Html:
				'<strong class="text-white">C. INDEMNISATION PAR L’UTILISATEUR :</strong> Vous acceptez de défendre, d’indemniser et de dégager de toute responsabilité Michael P. Ragsdale contre toute réclamation, perte ou dépense (y compris les honoraires raisonnables d’avocat) découlant de votre violation des présentes Conditions, des licences CC BY-SA 4.0 ou MIT, ou de toute réclamation non autorisée Content ID, d’empreinte audio, de société de gestion ou d’ISRC soumise par vous.',
			s7Title: '7. Droit applicable, compétence exclusive, divisibilité et registre des révisions',
			s7BodyHtml:
				'Les présentes Conditions et tout litige en découlant sont régis par les lois du <strong class="text-white">Commonwealth de Virginie</strong> et les lois fédérales applicables des États-Unis d’Amérique. Toute action judiciaire relative aux présentes Conditions ou aux Services sera intentée exclusivement devant les <strong class="text-white">tribunaux d’État situés dans la ville de Norfolk, en Virginie</strong>, ou devant la <strong class="text-white">United States District Court for the Eastern District of Virginia (Norfolk Division)</strong>, dont vous acceptez irrévocablement la compétence.',
			revHeading: 'Registre public des révisions (suivi par Git)',
			revItemsHtml: [
				'<strong class="text-slate-200">26 octobre 2026 :</strong> Ajout de la mention explicite de l’exploitant personne physique (Michael P. Ragsdale vs les LLC fictives de l’univers), des interdictions anti-détournement (Content ID, empreinte audio, sociétés de gestion et protection du préfixe US ISRC <code class="font-mono text-slate-200">QTAHP</code>), de la gratuité publique et du plafond de responsabilité personnelle de 0,00 $.',
				'<strong class="text-slate-200">29 mars 2026 :</strong> Publication initiale du cadre de licences hybrides de RaggieSoft et Engine Room Records (licence code MIT + licence contenu CC BY-SA 4.0 / DSP / synchronisation commerciale).'
			]
		};
	}

	if (loc === 'de') {
		return {
			tabTitle: 'Nutzungsbedingungen & Lizenzen | Der Hörraum',
			badge: 'Rechtliches • Hybride Open-Source- & Kommerzlizenzen',
			h1: 'Nutzungsbedingungen & Lizenzierung',
			datesHtml:
				'<strong>Inkrafttreten:</strong> 29. März 2026 &bull; <strong>Zuletzt aktualisiert:</strong> 26. Oktober 2026',
			scopeHtml:
				'Gültig für <strong class="text-slate-200">Der Hörraum (music.raggiesoft.com)</strong> und alle <strong class="text-slate-200">*.raggiesoft.com</strong>-Angebote &bull; Betrieben von <strong class="text-slate-200">Michael P. Ragsdale</strong>',
			s1Title: '1. Betreiberidentität, persönliche Kreativmarken & Geltung der Bedingungen',
			s1IntroHtml:
				'Durch den Zugriff auf oder die Nutzung von <strong class="text-white">Der Hörraum</strong> (<code class="font-mono text-blue-300">music.raggiesoft.com</code>), <code class="font-mono text-blue-300">raggiesoft.com</code>, jeder <code class="font-mono text-blue-300">*.raggiesoft.com</code>-Subdomain oder <code class="font-mono text-blue-300">michaelpragsdale.com</code> (zusammen die „<strong class="text-white">Dienste</strong>“) erklären Sie sich mit diesen Nutzungs- und Lizenzbedingungen („<strong class="text-white">Bedingungen</strong>“) einverstanden. Wenn Sie diesen Bedingungen nicht zustimmen, beenden Sie bitte umgehend die Nutzung der Dienste.',
			s1BoxTitle: 'Realer Betreiber vs. fiktive Gesellschaften der Erzählwelt',
			s1BoxP1Html:
				'Die Dienste stehen in der realen Welt im Eigentum von und werden verfasst sowie betrieben durch <strong class="text-white">Michael P. Ragsdale</strong>, eine natürliche Person und einzelner Urheber mit Wohnsitz im <strong class="text-white">Commonwealth of Virginia (USA)</strong>, unter seinen nicht eingetragenen persönlichen Kreativmarken <strong class="text-white">RaggieSoft</strong>, <strong class="text-white">RaggieSoft Media</strong>, <strong class="text-white">Engine Room Records</strong> und <strong class="text-white">Ocean View Archives</strong> — jeweils ausdrücklich ohne „LLC“, „Inc.“ oder „Corp.“',
			s1BoxP2Html:
				'<strong class="text-white">Wichtige Abgrenzung:</strong> Weder RaggieSoft, RaggieSoft Media, Engine Room Records noch Ocean View Archives sind eingetragene Kapitalgesellschaften oder LLCs. Jede Bezeichnung mit <strong class="text-white">„LLC“</strong>, <strong class="text-white">„Trust“</strong>, <strong class="text-white">„Holdings“</strong> oder <strong class="text-white">„Corp“</strong> in Album-Booklets, Erzählarchiven oder fiktiven Unternehmensseiten (einschließlich <em>Engine Room Records, LLC</em>, <em>The O’Connell Family, LLC</em>, <em>The O’Connell Family Revocable Trust</em>, <em>Artists First Management, LLC</em>, <em>Stardust Properties, LLC</em>, <em>Stardust Blacksburg, LLC</em>, <em>Stardust Strategic Assets, LLC</em>, <em>Pacific Rim Properties, LLC</em>, <em>Jessica Miller Center, LLC</em>, <em>Aethelgard Holdings, LLC</em>, <em>OmniCorp</em> und <em>Apex Records</em>) ist eine <strong class="text-white">100 % fiktive Schöpfung innerhalb der Geschichtenwelt</strong> und keine reale juristische Person.',
			s2Title: '2. Geistiges Eigentum, hybride Lizenzierung & Missbrauchsschutz',
			s2Sub:
				'Michael P. Ragsdale verbindet quelloffene Software und freie Kultur für die Gemeinschaft mit direkter kommerzieller Lizenzierung für kommerzielle Produktionen sowie strengem Schutz gegen Content-ID- und ISRC-Missbrauch.',
			licABadge: 'Code-Lizenz: MIT',
			licAScope: 'Software & Webanwendungen',
			licATitle: 'A. Quellcode: MIT-Lizenz',
			licABodyHtml:
				'Die gesamte Software und alle Webanwendungen des Hörraums stehen unter der <strong class="text-white">MIT-Lizenz</strong>. Sie dürfen die Software kostenlos nutzen, kopieren, ändern, zusammenführen, veröffentlichen, verbreiten, unterlizenzieren und verkaufen, sofern der ursprüngliche Urheberrechtshinweis (<code class="font-mono text-slate-200">Copyright &copy; Michael P. Ragsdale / RaggieSoft Media</code>) erhalten bleibt.',
			licBBadge: 'Inhaltslizenz: CC BY-SA 4.0 • DSP • Kommerziell',
			licBScope: 'Musik, Liedtexte, Artwork & Erzählwelt',
			licBTitle:
				'B. Kreative Inhalte: CC BY-SA 4.0 (oder Plattform-Lizenz / Kommerzielle Freigabe)',
			licBIntroHtml:
				'Alle auf dieser Website bereitgestellten Erzähltexte, Liedtexte, Begleittexte, Albumcover, fiktiven Universen (<em>The Stardust Engine, Static &amp; Silence, Runebreaker, Knox, Aethel</em>) und Musikstücke stehen über einen von drei Lizenzwegen zur Verfügung:',
			licBItemsHtml: [
				'<strong class="text-white">Creative Commons Namensnennung – Weitergabe unter gleichen Bedingungen 4.0 International (CC BY-SA 4.0):</strong> Sie dürfen das Werk teilen, remixen und bearbeiten, sofern Sie <strong class="text-white">Michael P. Ragsdale (RaggieSoft / Engine Room Records)</strong> angemessen nennen, einen Link zur Lizenz beifügen, Änderungen kennzeichnen und Bearbeitungen unter derselben Lizenz CC BY-SA 4.0 ohne zusätzliche technische oder rechtliche Sperren (wie DRM oder automatisierte Audio-Fingerabdruck-Ansprüche) weitergeben. <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" class="ml-1 text-emerald-400 underline hover:text-emerald-300">CC BY-SA 4.0 Lizenzurkunde ansehen ↗</a>',
				'<strong class="text-white">Geltende Streaming-Plattform-Lizenz (DSP):</strong> Beim Streamen oder Erwerb von Veröffentlichungen von Engine Room Records über externe Plattformen (Spotify, Apple Music, Amazon Music, YouTube Music oder Fourthwall) gelten die regulären Nutzungsbedingungen des jeweiligen Dienstes.',
				'<strong class="text-white">Kommerzielle Lizenz durch RaggieSoft Media:</strong> Wenn Sie Musik, Texte oder Erzählwelten von Engine Room Records in einem kommerziellen Film, einer Fernsehproduktion, einem Videospiel, einer Werbung oder einem kommerziellen Produkt ohne ShareAlike-Pflicht nutzen möchten, können Sie eine direkte schriftliche Lizenz von <strong class="text-white">Michael P. Ragsdale</strong> erwerben.'
			],
			licCBadge: 'Strenges Verbot • ISRC-Präfix QTAHP',
			licCScope: 'Schutz vor Content-ID & Audio-Fingerprinting',
			licCTitle: 'C. Verbot von Content-ID-Registrierung, Audio-Fingerprinting & ISRC-Missbrauch',
			licCIntroHtml:
				'Gemäß Abschnitt 3(a)(4) der Lizenz CC BY-SA 4.0 („Keine nachgelagerten Einschränkungen“) ist es Ihnen <strong class="text-white">strengstens untersagt</strong>, Tonaufnahmen, Einzelspuren, Kompositionen, Liedtexte oder literarische Werke aus den Diensten zu nutzen, um die Rechte von Michael P. Ragsdale oder anderen Lizenznehmern einzuschränken. Insbesondere dürfen Sie <strong class="text-white">NICHT</strong>:',
			licCBulletsHtml: [
				'<strong class="text-white">Kein Content-ID oder automatisiertes Rechte-Fingerprinting:</strong> Originale oder unveränderte Tonaufnahmen (oder bloße Neukodierungen, Tempo-/Tonhöhenänderungen, Schleifen oder Zusammenstellungen) bei <strong class="text-white">YouTube Content ID, Meta Rights Manager, TikTok / Audible Magic, SoundCloud Content Protection, DistroKid / TuneCore / CD Baby</strong> oder ähnlichen Systemen anmelden.',
				'<strong class="text-white">Keine unbefugte DSP-Verbreitung oder Identitätsanmaßung:</strong> Unveränderte Aufnahmen auf kommerzielle Streaming-Dienste (Spotify, Apple Music, Amazon Music, Tidal, Deezer usw.) hochladen oder Künstlerprofile von Michael P. Ragsdale beanspruchen. <strong class="text-white">DistroKid</strong> ist der einzige autorisierte kommerzielle Vertriebspartner für Engine Room Records.',
				'<strong class="text-white">Keine Anmeldung bei Verwertungsgesellschaften:</strong> Aufnahmen oder Kompositionen aus den Diensten bei Verwertungsgesellschaften (ASCAP, BMI, SESAC, The MLC, SoundExchange, PRS, SOCAN, GEMA usw.) als eigenes Werk registrieren.',
				'<strong class="text-white">Schutz des offiziellen US-ISRC-Präfixes (<code class="font-mono text-red-200">QTAHP</code>):</strong> Das Präfix <code class="font-mono text-red-200">QTAHP</code> (<code class="font-mono text-red-200">QTAHP2600001</code> ff.) wurde von der <strong class="text-white">US ISRC Agency</strong> (<code class="font-mono text-slate-200">usisrc.org</code>) exklusiv an <strong class="text-white">Michael Ragsdale</strong> (Registrant-ID: <code class="font-mono text-slate-200">185611</code>) vergeben. Jede unbefugte Nutzung, Verfälschung oder Neuregistrierung von <code class="font-mono text-red-200">QTAHP</code>-ISRCs wird der US ISRC Agency, der IFPI und den Betrugsabteilungen der Plattformen gemeldet.'
			],
			licDTitle:
				'Benötigen Sie eine kommerzielle Synchronisations- oder IP-Lizenz von Michael Ragsdale?',
			licDBodyHtml:
				'Besuchen Sie das offizielle <strong class="text-white">RaggieSoft Media Commercial Licensing Portal</strong> für schriftliche, nicht-exklusive Pauschallizenzen für Film &amp; TV, interaktive Medien und Rundfunkkampagnen.',
			licDBtn: 'Portal für kommerzielle Lizenzen',
			s3Title:
				'3. Keine Verbraucherabrechnung, Online-Shop (Fourthwall) & schriftliche B2B-Verträge',
			s3BulletsHtml: [
				'<strong class="text-white">100 % kostenlose öffentliche Webangebote ($0,00 USD):</strong> Der Hörraum (<code class="font-mono text-slate-200">music.raggiesoft.com</code>) und alle <code class="font-mono text-slate-200">*.raggiesoft.com</code>-Webanwendungen stehen der Öffentlichkeit <strong class="text-white">100 % kostenlos ($0,00)</strong> zur Verfügung — ohne kostenpflichtige Konten, Abonnements oder Zahlungsdatenerfassung auf unseren Servern.',
				'<strong class="text-white">Merchandise & digitaler Shop (Fourthwall Inc.):</strong> Alle physischen Artikel und optionalen digitalen Album-Downloads unter <code class="font-mono text-slate-200">store.raggiesoft.com</code> werden direkt von <strong class="text-white">Fourthwall Inc.</strong> als eigenständigem <strong class="text-white">Merchant of Record</strong> verkauft und abgewickelt; es gelten die Geschäfts-, Rückgabe- und Datenschutzbedingungen von Fourthwall.',
				'<strong class="text-white">Schriftliche kommerzielle Synchronisationsverträge:</strong> Individuelle B2B-Lizenzen werden ausschließlich über schriftliche Lizenzverträge und Rechnungen von Michael P. Ragsdale über <a href="https://corporate.raggiesoft.com/licensing.html" target="_blank" rel="noopener noreferrer" class="text-blue-400 underline hover:text-blue-300">corporate.raggiesoft.com/licensing.html</a> abgeschlossen.'
			],
			fwTermsBtn: 'Fourthwall Shop-AGB ↗',
			fwReturnsBtn: 'Fourthwall Rückgabe & FAQ ↗',
			fwSupportBtn: 'Fourthwall Shop-Support ↗',
			s4Title: '4. Geschlossenes Künstlerensemble & Schutz vor Nachahmung',
			s4BodyHtml: `Engine Room Records ist ein geschlossenes privates Kreativlabel; jede Band im Katalog ist eine von Michael P. Ragsdale geschriebene, produzierte und geleitete Musik-Persona. Wir nehmen keine externen Künstler unter Vertrag, akzeptieren keine unverlangten Demos oder Manuskripte und werben niemals über Messenger-Dienste an. Unverlangte Einsendungen werden automatisch ungelesen gelöscht. Weitere Details finden Sie unter <a href="${btsHref}" class="text-blue-400 underline hover:text-blue-300">Hinter den Kulissen</a>.`,
			s5Title: '5. Fiktionshinweis, fiktive Institutionen & doppelte Zeitlinien',
			s5BodyHtml:
				'Alle Erzählfiguren, Bands, Biografien, Universitäten (einschließlich <strong class="text-white">Commonwealth Polytechnic Institute / CPI</strong>, <strong class="text-white">The Forgers</strong>, <strong class="text-white">The Ironheads</strong>, <strong class="text-white">The Crucible</strong>, <strong class="text-white">Virginia Dominion University / VDU</strong>, <strong class="text-white">Piedmont Virginia University / PVU</strong> und <strong class="text-white">Monongahela State University / MSU</strong>), Unternehmen (einschließlich <strong class="text-white">Engine Room Records, LLC</strong>, <strong class="text-white">OmniCorp</strong>, <strong class="text-white">Apex Records</strong>, <strong class="text-white">Prairie Coachworks</strong> und <strong class="text-white">Sainte-Claire</strong>), Verkehrsbetriebe (<strong class="text-white">Blue Ridge Transit</strong>), Rechtsdokumente, Stiftungen und Ereignisse in den Diensten sind Werke der Fiktion. Wo historische Erscheinungsdaten (z. B. 1986–2023) neben realen Produktionsdaten (2026) stehen, bezeichnen die historischen Daten die erzählinterne Zeitlinie und 2026 die tatsächliche Entstehung und Veröffentlichung durch Michael P. Ragsdale.',
			s6Title: '6. Gewährleistungsausschluss, Haftungsbegrenzung ($0,00) & Freistellung',
			s6P1Html:
				'<strong class="text-white">A. BEREITSTELLUNG „WIE BESEHEN“:</strong> DIE DIENSTE, SOFTWARE, AUDIO-STREAMS UND ALLE INHALTE WERDEN <strong class="text-white">„WIE BESEHEN“</strong> UND <strong class="text-white">„WIE VERFÜGBAR“</strong> OHNE JEGLICHE AUSDRÜCKLICHE ODER STILLSCHWEIGENDE GEWÄHRLEISTUNG BEREITGESTELLT.',
			s6P2Html:
				'<strong class="text-white">B. BEGRENZUNG DER PERSÖNLICHEN HAFTUNG ($0,00 OBERGRENZE):</strong> SOWEIT GESETZLICH ZULÄSSIG, HAFTET <strong class="text-white">MICHAEL P. RAGSDALE</strong> (ODER SEINE PERSÖNLICHEN KREATIVMARKEN <strong class="text-white">RAGGIESOFT</strong>, <strong class="text-white">RAGGIESOFT MEDIA</strong>, <strong class="text-white">ENGINE ROOM RECORDS</strong> ODER <strong class="text-white">OCEAN VIEW ARCHIVES</strong>) NICHT FÜR INDIREKTE, ZUFÄLLIGE ODER FOLGESCHÄDEN. DA DIE ÖFFENTLICHEN DIENSTE KOSTENLOS BEREITGESTELLT WERDEN, ÜBERSTEIGT DIE GESAMTHAFTUNG VON MICHAEL P. RAGSDALE IN KEINEM FALL DEN HÖHEREN BETRAG VON <strong class="text-white">$0,00 USD</strong> ODER DEN TATSÄCHLICHEN DIREKTEN KOMMERZIELLEN LIZENZGEBÜHREN DER VORangegangenen ZWÖLF (12) MONATE.',
			s6P3Html:
				'<strong class="text-white">C. FREISTELLUNG DURCH DEN NUTZER:</strong> Sie verpflichten sich, Michael P. Ragsdale von sämtlichen Ansprüchen, Schäden und Kosten (einschließlich angemessener Anwaltskosten) freizustellen, die aus einem Verstoß gegen diese Bedingungen, gegen die Lizenzen CC BY-SA 4.0 oder MIT oder aus unbefugten Content-ID-, Audio-Fingerprinting-, Verwertungsgesellschafts- oder ISRC-Anmeldungen entstehen.',
			s7Title: '7. Anwendbares Recht, ausschließlicher Gerichtsstand & Änderungsprotokoll',
			s7BodyHtml:
				'Diese Bedingungen unterliegen dem Recht des <strong class="text-white">Commonwealth of Virginia</strong> sowie anwendbarem Bundesrecht der Vereinigten Staaten von Amerika. Ausschließlicher Gerichtsstand für alle Streitigkeiten aus oder im Zusammenhang mit diesen Bedingungen oder den Diensten sind die <strong class="text-white">staatlichen Gerichte in der Stadt Norfolk, Virginia</strong>, oder der <strong class="text-white">United States District Court for the Eastern District of Virginia (Norfolk Division)</strong>.',
			revHeading: 'Öffentliches Änderungsprotokoll (Git-versioniert)',
			revItemsHtml: [
				'<strong class="text-slate-200">26. Oktober 2026:</strong> Ergänzung der natürlichen Betreiberangabe (Michael P. Ragsdale gegenüber fiktiven LLCs der Erzählwelt), der Anti-Hijacking-Verbote (Content ID, Audio-Fingerprinting, Verwertungsgesellschaften und Schutz des US-ISRC-Präfixes <code class="font-mono text-slate-200">QTAHP</code>), der Kostenfreiheit für Verbraucher sowie der Haftungsobergrenze von $0,00.',
				'<strong class="text-slate-200">29. März 2026:</strong> Erstveröffentlichung des hybriden Lizenzrahmens für RaggieSoft & Engine Room Records (MIT-Code-Lizenz + CC BY-SA 4.0 / DSP / Kommerzielle Synchronisationslizenz).'
			]
		};
	}

	if (loc === 'cs') {
		return {
			tabTitle: 'Podmínky a licencování | Poslechová místnost',
			badge: 'Právní informace • Hybridní otevřené a komerční licence',
			h1: 'Podmínky užití a licencování',
			datesHtml:
				'<strong>Datum účinnosti:</strong> 29. března 2026 &bull; <strong>Poslední aktualizace:</strong> 26. října 2026',
			scopeHtml:
				'Platné pro <strong class="text-slate-200">Poslechovou místnost (music.raggiesoft.com)</strong> a všechny weby <strong class="text-slate-200">*.raggiesoft.com</strong> &bull; Provozuje <strong class="text-slate-200">Michael P. Ragsdale</strong>',
			s1Title: '1. Totožnost provozovatele, osobní tvůrčí značky a přijetí podmínek',
			s1IntroHtml:
				'Přístupem k <strong class="text-white">Poslechové místnosti</strong> (<code class="font-mono text-blue-300">music.raggiesoft.com</code>), <code class="font-mono text-blue-300">raggiesoft.com</code>, jakékoli subdoméně <code class="font-mono text-blue-300">*.raggiesoft.com</code> nebo <code class="font-mono text-blue-300">michaelpragsdale.com</code> (společně dále jen „<strong class="text-white">Služby</strong>“) souhlasíte s těmito Podmínkami užití a licencování („<strong class="text-white">Podmínky</strong>“). Pokud s těmito Podmínkami nesouhlasíte, přestaňte prosím Služby ihned používat.',
			s1BoxTitle: 'Skutečný provozovatel vs. fiktivní subjekty literárního světa',
			s1BoxP1Html:
				'Služby ve skutečném světě vlastní, vytváří a provozuje <strong class="text-white">Michael P. Ragsdale</strong>, fyzická osoba a nezávislý autor žijící ve státě <strong class="text-white">Commonwealth of Virginia (USA)</strong>, publikující pod svými osobními neregistrovanými tvůrčími značkami <strong class="text-white">RaggieSoft</strong>, <strong class="text-white">RaggieSoft Media</strong>, <strong class="text-white">Engine Room Records</strong> a <strong class="text-white">Ocean View Archives</strong> — vždy výhradně bez označení „LLC“, „Inc.“ či „Corp.“',
			s1BoxP2Html:
				'<strong class="text-white">Důležité rozlišení:</strong> Ani RaggieSoft, RaggieSoft Media, Engine Room Records, ani Ocean View Archives nejsou státem registrované obchodní společnosti. Jakýkoli název obsahující <strong class="text-white">„LLC“</strong>, <strong class="text-white">„Trust“</strong>, <strong class="text-white">„Holdings“</strong> nebo <strong class="text-white">„Corp“</strong> v bookletech alb či příběhových archivech (včetně <em>Engine Room Records, LLC</em>, <em>The O’Connell Family, LLC</em>, <em>The O’Connell Family Revocable Trust</em>, <em>Artists First Management, LLC</em>, <em>Stardust Properties, LLC</em>, <em>Stardust Blacksburg, LLC</em>, <em>Stardust Strategic Assets, LLC</em>, <em>Pacific Rim Properties, LLC</em>, <em>Jessica Miller Center, LLC</em>, <em>Aethelgard Holdings, LLC</em>, <em>OmniCorp</em> a <em>Apex Records</em>) je <strong class="text-white">100% fiktivní součástí literárního světa</strong> a nepředstavuje skutečnou právnickou osobu.',
			s2Title: '2. Duševní vlastnictví, hybridní licencování a ochrana proti zneužití',
			s2Sub:
				'Michael P. Ragsdale podporuje otevřený software a sdílenou kulturu pro komunitu spolu s přímým komerčním licencováním pro výdělečné projekty a přísnou ochranou zvukových nahrávek a kódů ISRC.',
			licABadge: 'Licence kódu: MIT',
			licAScope: 'Software a webové aplikace',
			licATitle: 'A. Zdrojový kód: Licence MIT',
			licABodyHtml:
				'Veškerý software a webové aplikace pohánějící Poslechovou místnost jsou vydány pod <strong class="text-white">licencí MIT</strong>. Software můžete volně používat, kopírovat, upravovat, slučovat, publikovat, šířit, sublicencovat i prodávat za podmínky zachování původní doložky (<code class="font-mono text-slate-200">Copyright &copy; Michael P. Ragsdale / RaggieSoft Media</code>).',
			licBBadge: 'Licence obsahu: CC BY-SA 4.0 • DSP • Komerční',
			licBScope: 'Hudba, texty, grafika a příběhy',
			licBTitle: 'B. Tvůrčí obsah: CC BY-SA 4.0 (nebo licence platformy / komerční licence)',
			licBIntroHtml:
				'Veškeré autorské texty, texty písní, booklety, obaly alb, fiktivní světy (<em>The Stardust Engine, Static &amp; Silence, Runebreaker, Knox, Aethel</em>) a hudba na tomto webu jsou dostupné jednou ze tří licenčních cest:',
			licBItemsHtml: [
				'<strong class="text-white">Creative Commons Uveďte původ – Zachovejte licenci 4.0 Mezinárodní (CC BY-SA 4.0):</strong> Dílo můžete sdílet, remixovat a upravovat, pokud uvedete autora <strong class="text-white">Michael P. Ragsdale (RaggieSoft / Engine Room Records)</strong>, připojíte odkaz na licenci, označíte případné změny a odvozená díla budete šířit pod stejnou licencí CC BY-SA 4.0 bez jakýchkoli technických či právních omezení (jako je DRM nebo automatizované nároky přes audio otisky). <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" class="ml-1 text-emerald-400 underline hover:text-emerald-300">Zobrazit znění CC BY-SA 4.0 ↗</a>',
				'<strong class="text-white">Licence příslušné streamovací služby (DSP):</strong> Při poslechu nebo nákupu nahrávek Engine Room Records na externích platformách (Spotify, Apple Music, Amazon Music, YouTube Music nebo Fourthwall) se vaše užití řídí běžnou spotřebitelskou licencí dané služby.',
				'<strong class="text-white">Komerční licence udělená RaggieSoft Media:</strong> Chcete-li hudbu, texty nebo příběhový svět Engine Room Records využít v komerčním filmu, televizním vysílání, videohře, reklamě nebo zpoplatněném produktu bez podmínky ShareAlike, můžete získat přímou písemnou nevýhradní komerční licenci od <strong class="text-white">Michaela P. Ragsdala</strong>.'
			],
			licCBadge: 'Přísný zákaz • Prefix ISRC QTAHP',
			licCScope: 'Ochrana proti Content ID a audio otiskům',
			licCTitle: 'C. Zákaz registrace do Content ID, audio otisků a zneužití kódů ISRC',
			licCIntroHtml:
				'V souladu s článkem 3(a)(4) mezinárodní licence CC BY-SA 4.0 („žádná následná omezení“) je <strong class="text-white">přísně zakázáno</strong> použít jakoukoli zvukovou nahrávku, stopu, skladbu, text nebo literární dílo ze Služeb k omezování práv Michaela P. Ragsdala nebo ostatních uživatelů. Zejména <strong class="text-white">NESMÍTE</strong>:',
			licCBulletsHtml: [
				'<strong class="text-white">Žádné Content ID ani automatizované nárokování práv:</strong> Nahrávat či registrovat původní nebo neupravené zvukové nahrávky (ani jejich prosté překódování, změnu tempa/výšky, smyčky či kompilace) do systémů <strong class="text-white">YouTube Content ID, Meta Rights Manager, TikTok / Audible Magic, SoundCloud Content Protection, DistroKid / TuneCore / CD Baby</strong> ani obdobných systémů.',
				'<strong class="text-white">Žádná neoprávněná distribuce na DSP ani vydávání se za autory:</strong> Šířit neupravené nahrávky na komerční streamovací služby (Spotify, Apple Music, Amazon Music, Tidal, Deezer aj.) ani si nárokovat profily kapel vytvořených Michaelem P. Ragsdalem. Výhradním autorizovaným distributorem Engine Room Records je <strong class="text-white">DistroKid</strong>.',
				'<strong class="text-white">Žádné registrace u kolektivních správců:</strong> Registrovat jakoukoli nahrávku či skladbu ze Služeb u kolektivních správců autorských práv (ASCAP, BMI, SESAC, The MLC, SoundExchange, PRS, SOCAN, OSA, Intergram aj.) jako vlastní dílo.',
				'<strong class="text-white">Ochrana oficiálního prefixu US ISRC Agency (<code class="font-mono text-red-200">QTAHP</code>):</strong> Prefix <code class="font-mono text-red-200">QTAHP</code> (<code class="font-mono text-red-200">QTAHP2600001</code> a navazující kódy) byl agenturou <strong class="text-white">US ISRC Agency</strong> (<code class="font-mono text-slate-200">usisrc.org</code>) přidělen výhradně <strong class="text-white">Michaelu Ragsdalovi</strong> (ID registranta: <code class="font-mono text-slate-200">185611</code>). Jakékoli neoprávněné použití či podvržení kódů <code class="font-mono text-red-200">QTAHP</code> bude nahlášeno US ISRC Agency, IFPI a protipodvodným oddělením platforem.'
			],
			licDTitle: 'Potřebujete komerční synchronizační licenci od Michaela Ragsdala?',
			licDBodyHtml:
				'Navštivte oficiální <strong class="text-white">Portál komerčního licencování RaggieSoft Media</strong> pro podrobnosti o písemných paušálních licencích pro film, televizi, hry a vysílání.',
			licDBtn: 'Portál komerčních licencí',
			s3Title: '3. Žádné poplatky pro posluchače, obchod (Fourthwall) a písemné B2B smlouvy',
			s3BulletsHtml: [
				'<strong class="text-white">100% bezplatné veřejné weby ($0.00 USD):</strong> Poslechová místnost (<code class="font-mono text-slate-200">music.raggiesoft.com</code>) i všechny aplikace <code class="font-mono text-slate-200">*.raggiesoft.com</code> jsou veřejnosti poskytovány <strong class="text-white">100% zdarma ($0.00)</strong> bez předplatného a bez sběru platebních karet.',
				'<strong class="text-white">Merch a digitální obchod (Fourthwall Inc.):</strong> Veškeré fyzické zboží a volitelné digitální stahování alb na <code class="font-mono text-slate-200">store.raggiesoft.com</code> prodává a vyřizuje přímo společnost <strong class="text-white">Fourthwall Inc.</strong> jako nezávislý <strong class="text-white">Merchant of Record</strong> podle vlastních podmínek.',
				'<strong class="text-white">Písemné komerční synchronizační smlouvy:</strong> Individuální komerční licence B2B se uzavírají výhradně písemnou smlouvou a fakturou vystavenou Michaelem P. Ragsdalem přes <a href="https://corporate.raggiesoft.com/licensing.html" target="_blank" rel="noopener noreferrer" class="text-blue-400 underline hover:text-blue-300">corporate.raggiesoft.com/licensing.html</a>.'
			],
			fwTermsBtn: 'Obchodní podmínky Fourthwall ↗',
			fwReturnsBtn: 'Reklamace a FAQ Fourthwall ↗',
			fwSupportBtn: 'Podpora obchodu Fourthwall ↗',
			s4Title: '4. Uzavřený katalog interpretů a upozornění proti podvodům',
			s4BodyHtml: `Engine Room Records je přísně uzavřená soukromá tvůrčí značka; každá kapela a interpret v katalogu je autorskou hudební personou psanou, produkovanou a řízenou výhradně Michaelem P. Ragsdalem. Nezastupujeme externí hudebníky, nepřijímáme nevyžádaná dema ani rukopisy a nikdy nenabízíme spolupráci přes chatovací aplikace. Nevyžádané zásilky jsou automaticky mazány bez přečtení. Více najdete na stránce <a href="${btsHref}" class="text-blue-400 underline hover:text-blue-300">Zákulisí</a>.`,
			s5Title: '5. Upozornění na fiktivní dílo, smyšlené subjekty a dvojí časovou osu',
			s5BodyHtml:
				'Všechny příběhové postavy, kapely, biografie, univerzity (včetně <strong class="text-white">Commonwealth Polytechnic Institute / CPI</strong>, <strong class="text-white">The Forgers</strong>, <strong class="text-white">The Ironheads</strong>, <strong class="text-white">The Crucible</strong>, <strong class="text-white">Virginia Dominion University / VDU</strong>, <strong class="text-white">Piedmont Virginia University / PVU</strong> a <strong class="text-white">Monongahela State University / MSU</strong>), společnosti (včetně <strong class="text-white">Engine Room Records, LLC</strong>, <strong class="text-white">OmniCorp</strong>, <strong class="text-white">Apex Records</strong>, <strong class="text-white">Prairie Coachworks</strong> a <strong class="text-white">Sainte-Claire</strong>), dopravní podniky (<strong class="text-white">Blue Ridge Transit</strong>), smlouvy, fondy a události ve Službách jsou dílem fikce. Kde se historická data vydání (např. 1986–2023) objevují vedle skutečných dat produkce (2026), historická data označují dějovou linii příběhu, zatímco rok 2026 označuje skutečný vznik a vydání Michaelem P. Ragsdalem.',
			s6Title: '6. Vyloučení záruk, omezení osobní odpovědnosti ($0.00) a odškodnění',
			s6P1Html:
				'<strong class="text-white">A. POSKYTOVÁNO „TAK JAK JE“:</strong> SLUŽBY, SOFTWARE, ZVUKOVÉ STREAMY A VEŠKERÝ OBSAH JSOU POSKYTOVÁNY <strong class="text-white">„TAK JAK JSOU“</strong> A <strong class="text-white">„JAK JSOU DOSTUPNÉ“</strong> BEZ JAKÝCHKOLI VÝSLOVNÝCH ČI PŘEDPOKLÁDANÝCH ZÁRUK.',
			s6P2Html:
				'<strong class="text-white">B. OMEZENÍ OSOBNÍ ODPOVĚDNOSTI (STROP $0.00 USD):</strong> V MAXIMÁLNÍM ROZSAHU POVOLENÉM ZÁKONEM NENESE <strong class="text-white">MICHAEL P. RAGSDALE</strong> (ANI JEHO OSOBNÍ TVŮRČÍ ZNAČKY <strong class="text-white">RAGGIESOFT</strong>, <strong class="text-white">RAGGIESOFT MEDIA</strong>, <strong class="text-white">ENGINE ROOM RECORDS</strong> ČI <strong class="text-white">OCEAN VIEW ARCHIVES</strong>) ODPOVĚDNOST ZA ŽÁDNÉ NEPŘÍMÉ ČI NÁSLEDNÉ ŠKODY. JELIKOŽ JSOU VEŘEJNÉ SLUŽBY BEZPLATNÉ, CELKOVÁ ODPOVĚDNOST NEPŘEKROČÍ VYŠŠÍ Z ČÁSTEK <strong class="text-white">$0.00 USD</strong> NEBO SKUTEČNĚ UHRADENÉHO PŘÍMÉHO KOMERČNÍHO LICENČNÍHO POPLATKU ZA POSLEDNÍCH DVANÁCT (12) MĚSÍCŮ.',
			s6P3Html:
				'<strong class="text-white">C. ODŠKODNĚNÍ UŽIVATELEM:</strong> Zavazujete se odškodnit a chránit Michaela P. Ragsdala před jakýmikoli nároky a náklady vzniklými porušením těchto Podmínek, licencí CC BY-SA 4.0 nebo MIT či neoprávněným podáním nároku v Content ID, u kolektivních správců nebo zneužitím ISRC.',
			s7Title: '7. Rozhodné právo, výlučná příslušnost soudů a přehled revizí',
			s7BodyHtml:
				'Tyto Podmínky se řídí právním řádem státu <strong class="text-white">Commonwealth of Virginia</strong> a federálními zákony Spojených států amerických. Veškeré spory budou rozhodovány výlučně před <strong class="text-white">státními soudy ve městě Norfolk ve Virginii</strong> nebo před <strong class="text-white">United States District Court for the Eastern District of Virginia (Norfolk Division)</strong>.',
			revHeading: 'Veřejný přehled revizí (sledováno v Gitu)',
			revItemsHtml: [
				'<strong class="text-slate-200">26. října 2026:</strong> Doplněno výslovné rozlišení fyzické osoby provozovatele (Michael P. Ragsdale vs. fiktivní příběhové společnosti LLC), zákazy zneužití Content ID, audio otisků, registrací u kolektivních správců a ochrana prefixu US ISRC <code class="font-mono text-slate-200">QTAHP</code>, bezplatný veřejný provoz a strop odpovědnosti $0.00.',
				'<strong class="text-slate-200">29. března 2026:</strong> První zveřejnění hybridního licenčního rámce RaggieSoft a Engine Room Records (licence kódu MIT + licence obsahu CC BY-SA 4.0 / DSP / komerční synchronizace).'
			]
		};
	}

	if (loc === 'la') {
		return {
			tabTitle: 'Leges Usus et Licentiae | Conclave Auditionis',
			badge: 'Iura • Licentiae Apertae et Mercatoriae',
			h1: 'Leges Usus et Licentiae',
			datesHtml:
				'<strong>Dies Initii:</strong> XXIX Martii MMXXVI &bull; <strong>Novissima Recognitio:</strong> XXVI Octobris MMXXVI',
			scopeHtml:
				'Regens <strong class="text-slate-200">Conclave Auditionis (music.raggiesoft.com)</strong> omnesque locos <strong class="text-slate-200">*.raggiesoft.com</strong> &bull; Curante <strong class="text-slate-200">Michael P. Ragsdale</strong>',
			s1Title: '1. Persona Curatoris, Signa Propria et consensio Legum',
			s1IntroHtml:
				'Accedendo ad <strong class="text-white">Conclave Auditionis</strong> (<code class="font-mono text-blue-300">music.raggiesoft.com</code>), <code class="font-mono text-blue-300">raggiesoft.com</code>, quemlibet locum <code class="font-mono text-blue-300">*.raggiesoft.com</code> aut <code class="font-mono text-blue-300">michaelpragsdale.com</code> (“<strong class="text-white">Ministeria</strong>”), his Legibus Usus et Licentiis (“<strong class="text-white">Leges</strong>”) te obligari consentis.',
			s1BoxTitle: 'Curator Verus contra Societates Fictas Fabularum',
			s1BoxP1Html:
				'Ministeria in mundo vero possidentur, scribuntur et reguntur a <strong class="text-white">Michael P. Ragsdale</strong>, homine vero et auctore in <strong class="text-white">Re Publica Virginiae</strong> habitante, sub nominibus suis propriis non corporatis <strong class="text-white">RaggieSoft</strong>, <strong class="text-white">RaggieSoft Media</strong>, <strong class="text-white">Engine Room Records</strong> et <strong class="text-white">Ocean View Archives</strong> — sine ullo titulo “LLC”, “Inc.” aut “Corp.”',
			s1BoxP2Html:
				'<strong class="text-white">Discrimen Grave:</strong> Nullum horum nominum est societas publica registrata. Omne nomen habens <strong class="text-white">“LLC”</strong>, <strong class="text-white">“Trust”</strong>, <strong class="text-white">“Holdings”</strong> aut <strong class="text-white">“Corp”</strong> in libellis alborum aut fabulis (inter quae <em>Engine Room Records, LLC</em>, <em>The O’Connell Family, LLC</em>, <em>The O’Connell Family Revocable Trust</em>, <em>Artists First Management, LLC</em>, <em>Stardust Properties, LLC</em>, <em>Stardust Blacksburg, LLC</em>, <em>Stardust Strategic Assets, LLC</em>, <em>Pacific Rim Properties, LLC</em>, <em>Jessica Miller Center, LLC</em>, <em>Aethelgard Holdings, LLC</em>, <em>OmniCorp</em> et <em>Apex Records</em>) est <strong class="text-white">omnino res ficta intra fabulam</strong>.',
			s2Title: '2. Ius Auctoris, Licentiae Duplices et Tutela Contra Usurpationem',
			s2Sub:
				'Michael P. Ragsdale codicem apertum et culturam communem cum licentiis mercatoriis directis atque severa tutela sonorum et signorum ISRC coniungit.',
			licABadge: 'Licentia Codicis: MIT',
			licAScope: 'Programmata et Loci Retiales',
			licATitle: 'A. Codex Fontis: Licentia MIT',
			licABodyHtml:
				'Omnia programmata Conclavis Auditionis sub <strong class="text-white">Licentia MIT</strong> eduntur. Ea libere usurpare, describere, mutare et edere licet, servata nota originis (<code class="font-mono text-slate-200">Copyright &copy; Michael P. Ragsdale / RaggieSoft Media</code>).',
			licBBadge: 'Licentia Operum: CC BY-SA 4.0 • DSP • Mercatoria',
			licBScope: 'Musica, Verba, Imagines et Fabulae',
			licBTitle: 'B. Opera Creativa: CC BY-SA 4.0 (vel Licentia DSP / Mercatoria)',
			licBIntroHtml:
				'Omnia scripta, verba carminum, libelli, imagines, orbes fabularum (<em>The Stardust Engine, Static &amp; Silence, Runebreaker, Knox, Aethel</em>) et musica triplici via praebentur:',
			licBItemsHtml: [
				'<strong class="text-white">Creative Commons Attributio - Partitio Aequalis 4.0 (CC BY-SA 4.0):</strong> Opus communicare et accommodare licet, dummodo honorem tribuas <strong class="text-white">Michael P. Ragsdale (RaggieSoft / Engine Room Records)</strong>, nexum ad licentiam addas, mutationes indices et opera derivata sub eadem licentia CC BY-SA 4.0 sine claustris novis divulges. <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" class="ml-1 text-emerald-400 underline hover:text-emerald-300">Inspicere Tabulam CC BY-SA 4.0 ↗</a>',
				'<strong class="text-white">Licentia Ministerii Auditionis (DSP):</strong> Cum in Spotify, Apple Music, Amazon Music, YouTube Music aut Fourthwall audis vel emis, leges illius ministerii valent.',
				'<strong class="text-white">Licentia Mercatoria RaggieSoft Media:</strong> Ad usum in pelliculis mercatoriis, ludis electronicis aut praeconiis sine lege ShareAlike, licentia scripta directa a <strong class="text-white">Michael P. Ragsdale</strong> peti potest.'
			],
			licCBadge: 'Severa Prohibitio • Praefixum ISRC QTAHP',
			licCScope: 'Contra Content-ID et Usurpationem Sonorum',
			licCTitle: 'C. Prohibitio Inscriptionis Content ID et Usurpationis ISRC',
			licCIntroHtml:
				'Secundum Sectionem 3(a)(4) licentiae CC BY-SA 4.0, <strong class="text-white">omnino vetitum est</strong> ullum sonum, carmen aut scriptum huius loci adhibere ad iura Michael P. Ragsdale aut aliorum cohibenda. Nominatim <strong class="text-white">NON LICET</strong>:',
			licCBulletsHtml: [
				'<strong class="text-white">Nullum Content ID:</strong> Sonos nostros in <strong class="text-white">YouTube Content ID, Meta Rights Manager, TikTok / Audible Magic, SoundCloud, DistroKid / TuneCore / CD Baby</strong> similesve machinas referre.',
				'<strong class="text-white">Nulla Divulgatio DSP Inlicita:</strong> Sonos immutatos in Spotify, Apple Music, Amazon Music, Tidal, Deezer similesve mittere aut nomina gregum usurpare. <strong class="text-white">DistroKid</strong> solus distributor mercatorius legitimus est.',
				'<strong class="text-white">Nulla Petitio apud Societates Iurium (PRO):</strong> Opera nostra apud ASCAP, BMI, SESAC, The MLC, SoundExchange, PRS, SOCAN ut tua profiteri.',
				'<strong class="text-white">Tutela Praefixi Publici US ISRC (<code class="font-mono text-red-200">QTAHP</code>):</strong> Praefixum <code class="font-mono text-red-200">QTAHP</code> (<code class="font-mono text-red-200">QTAHP2600001</code> et sequentia) ab <strong class="text-white">US ISRC Agency</strong> (<code class="font-mono text-slate-200">usisrc.org</code>) soli <strong class="text-white">Michael Ragsdale</strong> (ID: <code class="font-mono text-slate-200">185611</code>) attributum est. Omnis fraus ad US ISRC Agency et IFPI deferetur.'
			],
			licDTitle: 'Egesne Licentia Mercatoria a Michael Ragsdale?',
			licDBodyHtml:
				'Adi <strong class="text-white"> Portam Licentiarum Mercatoriarum RaggieSoft Media</strong> ad pacta scripta pro pelliculis, televisione et ludis impetranda.',
			licDBtn: 'Porta Licentiarum Mercatoriarum',
			s3Title: '3. Nullum Tributum Publicum, Taberna (Fourthwall) et Pacta Scripta',
			s3BulletsHtml: [
				'<strong class="text-white">Loci Publici Omnino Gratuiti ($0.00 USD):</strong> Conclave Auditionis (<code class="font-mono text-slate-200">music.raggiesoft.com</code>) omnesque loci <code class="font-mono text-slate-200">*.raggiesoft.com</code> <strong class="text-white">gratis ($0.00)</strong> omnibus patent.',
				'<strong class="text-white">Taberna Mercium et Alborum (Fourthwall Inc.):</strong> Emptiones in <code class="font-mono text-slate-200">store.raggiesoft.com</code> a <strong class="text-white">Fourthwall Inc.</strong> ut <strong class="text-white">Mercatore Legitimo</strong> secundum leges Fourthwall geruntur.',
				'<strong class="text-white">Pacta Mercatoria Scripta:</strong> Licentiae mercatoriae per chirographum cum Michael P. Ragsdale in <a href="https://corporate.raggiesoft.com/licensing.html" target="_blank" rel="noopener noreferrer" class="text-blue-400 underline hover:text-blue-300">corporate.raggiesoft.com/licensing.html</a> tantum fiunt.'
			],
			fwTermsBtn: 'Leges Tabernae Fourthwall ↗',
			fwReturnsBtn: 'Reditus et Quaestiones Fourthwall ↗',
			fwSupportBtn: 'Auxilium Tabernae Fourthwall ↗',
			s4Title: '4. Ordo Clausus Artificum et Monitum Contra Fraudem',
			s4BodyHtml: `Engine Room Records est signum privatum clausum; omnis grex est persona musica a solo Michael P. Ragsdale scripta et ducta. Artifices externos non recipimus neque exempla non petita legimus. Vide <a href="${btsHref}" class="text-blue-400 underline hover:text-blue-300">Post Scaenam</a>.`,
			s5Title: '5. Nota Fabulae Fictae et Duplicis Temporis',
			s5BodyHtml:
				'Omnes personae, greges, vitae, academiae (<strong class="text-white">Commonwealth Polytechnic Institute / CPI</strong>, <strong class="text-white">The Forgers</strong>, <strong class="text-white">The Ironheads</strong>, <strong class="text-white">The Crucible</strong>, <strong class="text-white">Virginia Dominion University / VDU</strong>, <strong class="text-white">Piedmont Virginia University / PVU</strong>, <strong class="text-white">Monongahela State University / MSU</strong>), societates (<strong class="text-white">Engine Room Records, LLC</strong>, <strong class="text-white">OmniCorp</strong>, <strong class="text-white">Apex Records</strong>, <strong class="text-white">Prairie Coachworks</strong>, <strong class="text-white">Sainte-Claire</strong>) et vecturae (<strong class="text-white">Blue Ridge Transit</strong>) fabulae fictae sunt. Dies veteres (1986–2023) ordinem fabulae indicant, annus autem MMXXVI (2026) veram editionem a Michael P. Ragsdale significat.',
			s6Title: '6. Exclusio Sponsionum, Finis Obligationis ($0.00) et Indemnitas',
			s6P1Html:
				'<strong class="text-white">A. SINE SPONSIONE (“ITA UT SUNT”):</strong> MINISTERIA, PROGRAMMATA ET SONI <strong class="text-white">“ITA UT SUNT”</strong> SINE ULLA SPONSIONE PRAEBENTUR.',
			s6P2Html:
				'<strong class="text-white">B. FINIS OBLIGATIONIS PERSONALIS ($0.00 USD):</strong> QUatenus PER LEGEM LICET, <strong class="text-white">MICHAEL P. RAGSDALE</strong> (EIUSQUE SIGNA <strong class="text-white">RAGGIESOFT</strong>, <strong class="text-white">RAGGIESOFT MEDIA</strong>, <strong class="text-white">ENGINE ROOM RECORDS</strong> ET <strong class="text-white">OCEAN VIEW ARCHIVES</strong>) NULLO DAMNO OBLIQUO TENETUR, NEQUE SUMMA OBLIGATIO <strong class="text-white">$0.00 USD</strong> AUT MERCEDEM LICENTIAE DUODECIM MENSIUM EXCEDET.',
			s6P3Html:
				'<strong class="text-white">C. INDEMNITAS:</strong> Promittis te Michael P. Ragsdale indemnem servaturum ab omni lite ex violatione harum Legum aut usurpatione Content ID / ISRC orta.',
			s7Title: '7. Lex Regens, Forum Exclusivum et Index Recognitionum',
			s7BodyHtml:
				'Hae Leges legibus <strong class="text-white">Rei Publicae Virginiae</strong> et Civitatum Foederatarum Americae reguntur. Omnis controversia in <strong class="text-white">iudiciis civitatis Norfolciae in Virginia (City of Norfolk, Virginia)</strong> aut in <strong class="text-white">United States District Court for the Eastern District of Virginia (Norfolk Division)</strong> tantum agetur.',
			revHeading: 'Index Publicus Recognitionum (Git)',
			revItemsHtml: [
				'<strong class="text-slate-200">XXVI Octobris MMXXVI:</strong> Addita declaratio veri curatoris (Michael P. Ragsdale contra LLC fictas), vetita Content ID / PRO / ISRC <code class="font-mono text-slate-200">QTAHP</code>, gratuitus usus et finis obligationis $0.00.',
				'<strong class="text-slate-200">XXIX Martii MMXXVI:</strong> Prima editio Legum et Licentiarum (MIT + CC BY-SA 4.0 / DSP / Mercatoria).'
			]
		};
	}

	const isUk = loc === 'en-gb';
	const licenseCap = isUk ? 'Licence' : 'License';
	const licenseLow = isUk ? 'licence' : 'license';
	const licensesLow = isUk ? 'licences' : 'licenses';
	const authorizedWord = isUk ? 'authorised' : 'authorized';
	const unauthorizedWord = isUk ? 'unauthorised' : 'unauthorized';
	const UnauthorizedCap = isUk ? 'Unauthorised' : 'Unauthorized';
	const synchronizationCap = isUk ? 'Synchronisation' : 'Synchronization';
	const synchronizationLow = isUk ? 'synchronisation' : 'synchronization';
	const monetizedLow = isUk ? 'monetised' : 'monetized';
	const organizationCap = isUk ? 'Organisation' : 'Organization';
	const neighboringLow = isUk ? 'neighbouring' : 'neighboring';

	return {
		tabTitle: 'Terms & Licensing | The Listening Room',
		badge: 'Legal • Hybrid Open & Commercial Licensing',
		h1: 'Terms of Service & Licensing',
		datesHtml:
			'<strong>Effective Date:</strong> March 29, 2026 &bull; <strong>Last Updated:</strong> October 26, 2026',
		scopeHtml:
			'Governing <strong class="text-slate-200">The Listening Room (music.raggiesoft.com)</strong> and all <strong class="text-slate-200">*.raggiesoft.com</strong> properties &bull; Operated by <strong class="text-slate-200">Michael P. Ragsdale</strong>',
		s1Title: '1. Operator Identity, Unincorporated Imprints & Acceptance of Terms',
		s1IntroHtml:
			'By accessing or using <strong class="text-white">The Listening Room</strong> (<code class="font-mono text-blue-300">music.raggiesoft.com</code>), <code class="font-mono text-blue-300">raggiesoft.com</code>, any <code class="font-mono text-blue-300">*.raggiesoft.com</code> subdomain, or <code class="font-mono text-blue-300">michaelpragsdale.com</code> (collectively, the “<strong class="text-white">Services</strong>”), you agree to be bound by these Terms of Service and Licensing (“<strong class="text-white">Terms</strong>”). If you do not agree to these Terms, please discontinue use of the Services immediately.',
		s1BoxTitle: 'Real-World Operator vs. Fictional Worldbuilding Entities',
		s1BoxP1Html:
			'The Services are owned, authored, and operated in the real world by <strong class="text-white">Michael P. Ragsdale</strong>, a natural person and individual creator residing in the <strong class="text-white">Commonwealth of Virginia</strong>, publishing under his unincorporated personal creative brand names <strong class="text-white">RaggieSoft</strong>, <strong class="text-white">RaggieSoft Media</strong>, <strong class="text-white">Engine Room Records</strong> (music imprint), and <strong class="text-white">Ocean View Archives</strong> (literary/book publishing imprint)—each strictly without “LLC”, “Inc.”, or “Corp.”',
		s1BoxP2Html:
			'<strong class="text-white">Important Distinction:</strong> Neither RaggieSoft, RaggieSoft Media, Engine Room Records, nor Ocean View Archives is a state-registered limited liability company or corporation. Any entity name containing <strong class="text-white">“LLC”</strong>, <strong class="text-white">“Trust”</strong>, <strong class="text-white">“Holdings”</strong>, or <strong class="text-white">“Corp”</strong> appearing in album liner notes, narrative archives, or corporate lore pages across the Services (including, without limitation, <em>Engine Room Records, LLC</em>, <em>The O’Connell Family, LLC</em>, <em>The O’Connell Family Revocable Trust</em>, <em>Artists First Management, LLC</em>, <em>Stardust Properties, LLC</em>, <em>Stardust Blacksburg, LLC</em>, <em>Stardust Strategic Assets, LLC</em>, <em>Pacific Rim Properties, LLC</em>, <em>Jessica Miller Center, LLC</em>, <em>Aethelgard Holdings, LLC</em>, <em>OmniCorp</em>, and <em>Apex Records</em>) is a <strong class="text-white">100% fictitious, in-universe narrative creation</strong> built for fictional worldbuilding and is not a real-world legal entity.',
		s2Title: '2. Intellectual Property, Hybrid Licensing & Anti-Hijacking Protections',
		s2Sub: `Michael P. Ragsdale enforces open-source software and shared creative culture for community use, alongside direct commercial licensing for ${monetizedLow} productions and strict anti-hijacking safeguards for sound recordings and ISRC identifiers.`,
		licABadge: `Code ${licenseCap}: MIT`,
		licAScope: 'Software & Web Applications',
		licATitle: `A. Source Code: MIT ${licenseCap}`,
		licABodyHtml: `All software and web applications powering The Listening Room are released under the <strong class="text-white">MIT ${licenseCap}</strong>. You are free to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the software, provided you include the original copyright notice (<code class="font-mono text-slate-200">Copyright &copy; Michael P. Ragsdale / RaggieSoft Media</code>).`,
		licBBadge: `Content ${licenseCap}: CC BY-SA 4.0 • DSP • Commercial`,
		licBScope: 'Music, Lyrics, Artwork & Lore',
		licBTitle: `B. Creative Content: CC BY-SA 4.0 (or DSP ${licenseCap} / Commercial Clearance)`,
		licBIntroHtml:
			'All creative writing, lyrics, liner notes, album artwork, fictional universes (<em>The Stardust Engine, Static &amp; Silence, Runebreaker, Knox, Aethel</em>), and music hosted on this site are made available under one of three licensing paths:',
		licBItemsHtml: [
			`<strong class="text-white">Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0):</strong> You may share, remix, and adapt the work, provided you give appropriate credit to <strong class="text-white">Michael P. Ragsdale (RaggieSoft / Engine Room Records)</strong>, provide a link to the ${licenseLow}, indicate if changes were made, and distribute any derivative works under the same CC BY-SA 4.0 ${licenseLow} without adding any technical or legal restrictions (such as DRM or automated fingerprinting claims) that prevent others from exercising the rights granted by the ${licenseLow}. <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" class="ml-1 text-emerald-400 underline hover:text-emerald-300">View CC BY-SA 4.0 Deed ↗</a>`,
			`<strong class="text-white">Applicable DSP ${licenseCap}:</strong> When you stream or purchase Engine Room Records releases on external Digital Service Providers (Spotify, Apple Music, Amazon Music, YouTube Music, or Fourthwall), your playback and usage rights are governed by that platform’s standard consumer ${licenseLow}.`,
			`<strong class="text-white">Commercial ${licenseCap} Cleared by RaggieSoft Media:</strong> If you wish to use Engine Room Records music, lyrics, or narrative IP in a commercial film, television broadcast, video game, advertisement, or ${monetizedLow} product without CC BY-SA 4.0 ShareAlike restrictions, you may obtain a direct non-exclusive commercial ${licenseLow} in writing from <strong class="text-white">Michael P. Ragsdale</strong>.`
		],
		licCBadge: 'Strict Prohibition • ISRC Prefix QTAHP',
		licCScope: 'Anti-Content-ID & Anti-Fingerprinting',
		licCTitle: 'C. Prohibition on Content ID Registration, Audio Fingerprinting & ISRC Hijacking',
		licCIntroHtml: `In accordance with Section 3(a)(4) of the Creative Commons BY-SA 4.0 International Public ${licenseCap} (“No downstream restrictions”), you are <strong class="text-white">strictly prohibited</strong> from using any sound recording, stem, composition, lyric, or literary work from the Services to restrict or interfere with the rights of Michael P. Ragsdale or other licensees. Specifically, you <strong class="text-white">MAY NOT</strong>:`,
		licCBulletsHtml: [
			'<strong class="text-white">No Content ID or Automated Rights Fingerprinting:</strong> Submit, upload, or register any original or unmodified sound recording (or any trivial re-encoding, pitch/tempo shift, loop, or compilation thereof) into <strong class="text-white">YouTube Content ID, Meta Rights Manager, TikTok Commercial Music Library / Audible Magic, SoundCloud Content Protection, DistroKid / TuneCore / CD Baby audio fingerprinting systems</strong>, or any similar automated rights-enforcement system.',
			`<strong class="text-white">No ${UnauthorizedCap} DSP Distribution or Impersonation:</strong> Distribute unmodified recordings to commercial Digital Service Providers (Spotify, Apple Music, Amazon Music, Tidal, Deezer, etc.) or claim ownership of any artist profile or band name created by Michael P. Ragsdale (including <em>The Stardust Engine</em>, <em>Static &amp; Silence</em>, <em>Fractured Prisms</em>, <em>Sainte-Claire</em>, <em>Ironwood</em>, <em>Apex Ensemble</em>, or <em>Engine Room Records</em>). <strong class="text-white">DistroKid</strong> is the sole ${authorizedWord} commercial DSP distributor for Engine Room Records.`,
			`<strong class="text-white">No PRO or Royalty Society Claims:</strong> Register any recording or composition from the Services with any Performing Rights ${organizationCap} or mechanical/${neighboringLow} rights collection society (ASCAP, BMI, SESAC, The MLC, SoundExchange, PRS, SOCAN, etc.) as your own work.`,
			`<strong class="text-white">Protection of Official US ISRC Agency Registrant Prefix (<code class="font-mono text-red-200">QTAHP</code>):</strong> Registrant Prefix <code class="font-mono text-red-200">QTAHP</code> (<code class="font-mono text-red-200">QTAHP2600001</code> and sequential designations) is officially allocated by the <strong class="text-white">US ISRC Agency</strong> (<code class="font-mono text-slate-200">usisrc.org</code>) exclusively to <strong class="text-white">Michael Ragsdale</strong> (Registrant ID: <code class="font-mono text-slate-200">185611</code>). Any ${unauthorizedWord} use, spoofing, prepending of country codes (such as <code class="font-mono text-slate-200">USQTA...</code>), or re-registration of <code class="font-mono text-red-200">QTAHP</code> ISRCs is a material breach of these Terms and will be reported to the US ISRC Agency, IFPI, and applicable DSP fraud departments.`
		],
		licDTitle: `Need a Commercial ${synchronizationCap} or IP ${licenseCap} from Michael Ragsdale?`,
		licDBodyHtml: `Visit the official <strong class="text-white">RaggieSoft Media Commercial Licensing Portal</strong> for details on written, flat-fee, non-exclusive ${synchronizationLow} clearances for Film &amp; TV, Interactive Media, and Broadcast Campaigns.`,
		licDBtn: 'Commercial Licensing Portal',
		s3Title: '3. Zero Consumer Billing, E-Commerce (Fourthwall) & Commercial Sync Agreements',
		s3BulletsHtml: [
			'<strong class="text-white">100% Free Public Web Properties (No Consumer Subscriptions or Direct Billing):</strong> The Listening Room (<code class="font-mono text-slate-200">music.raggiesoft.com</code>) and all <code class="font-mono text-slate-200">*.raggiesoft.com</code> web applications are provided <strong class="text-white">100% free of charge ($0.00)</strong> to the public. We do not offer paid user accounts, recurring subscriptions, token packs, or direct consumer checkout on our servers, and we never collect or store payment card numbers.',
			'<strong class="text-white">Merchandise &amp; Digital Storefront (Fourthwall Inc.):</strong> All physical merchandise and optional direct digital album downloads purchased through <code class="font-mono text-slate-200">store.raggiesoft.com</code> are sold and fulfilled directly by <strong class="text-white">Fourthwall Inc.</strong>, acting as the independent legal <strong class="text-white">Merchant of Record</strong>. Any purchase on <code class="font-mono text-slate-200">store.raggiesoft.com</code> is a transaction between you and Fourthwall Inc. and is governed by Fourthwall’s Terms of Service, Returns &amp; Refund Policy, and Privacy Policy.',
			`<strong class="text-white">Written Commercial ${synchronizationCap} Agreements:</strong> Custom B2B commercial ${synchronizationLow} or master-use ${licensesLow} are negotiated and executed exclusively through individual written ${licenseLow} agreements and invoices issued by Michael P. Ragsdale via <a href="https://corporate.raggiesoft.com/licensing.html" target="_blank" rel="noopener noreferrer" class="text-blue-400 underline hover:text-blue-300">corporate.raggiesoft.com/licensing.html</a> and governed by the payment and refund terms stated in that written agreement.`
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
		s6P3Html: `<strong class="text-white">C. USER INDEMNIFICATION:</strong> You agree to defend, indemnify, and hold harmless Michael P. Ragsdale from and against any and all claims, liabilities, damages, losses, and expenses (including reasonable attorneys’ fees) arising out of or connected with your breach of these Terms, your violation of the CC BY-SA 4.0 or MIT ${licensesLow}, or any ${unauthorizedWord} Content ID, audio fingerprinting, PRO, or ISRC claim submitted by you.`,
		s7Title: '7. Governing Law, Exclusive Venue, Severability & Revision Ledger',
		s7BodyHtml:
			'These Terms and any dispute or claim arising out of or in connection with them shall be governed by and construed in accordance with the laws of the <strong class="text-white">Commonwealth of Virginia</strong> and applicable federal laws of the United States of America, without regard to conflict-of-law principles. Any legal suit, action, or proceeding arising out of or related to these Terms or the Services shall be instituted exclusively in the <strong class="text-white">state courts located in the City of Norfolk, Virginia</strong>, or the <strong class="text-white">United States District Court for the Eastern District of Virginia (Norfolk Division)</strong>, and you irrevocably submit to the personal jurisdiction and venue of such courts. If any provision of these Terms is held invalid or unenforceable, that provision shall be enforced to the maximum extent permissible and the remaining provisions shall remain in full force and effect.',
		revHeading: 'Public Revision Ledger (Git-Tracked)',
		revItemsHtml: [
			`<strong class="text-slate-200">October 26, 2026:</strong> Added explicit natural-person operator disclosure (Michael P. Ragsdale vs. fictional in-universe LLCs), anti-hijacking prohibitions (Content ID, audio fingerprinting, PRO registration, and US ISRC Agency prefix <code class="font-mono text-slate-200">QTAHP</code> protection), zero consumer billing disclosure, explicit $0.00 personal liability cap, user indemnification, and hardcoded effective/revision dates.`,
			`<strong class="text-slate-200">March 29, 2026:</strong> Initial publication of the RaggieSoft &amp; Engine Room Records Hybrid Licensing Framework (MIT Code ${licenseCap} + CC BY-SA 4.0 / DSP / Commercial Sync Content ${licenseCap}).`
		]
	};
}
