/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: raggiesoft-ui-shell.js
 * Hosted at: https://assets.raggiesoft.com/common/js/raggiesoft-ui-shell.js
 * Showcase:  https://raggiesoft.dev/ui-shell
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The zero-dependency, framework-agnostic Web & Hybrid `WebView2` engine for
 *   the **RaggieSoft Switchable UI Shell**. Because RaggieSoft's interactive web
 *   and hybrid desktop apps span PHP + Stardust SPA (`books.raggiesoft.com`),
 *   SvelteKit + Svelte 5 (`music.raggiesoft.com`), Web Awesome (`backstage.`),
 *   Fluent UI (`launcher.`), TypeScript (`storetrainer.`), Alpine.js + Vite
 *   (`raggiesoft.dev/ui-shell`), and C++20/WPF `WebView2` desktop hosts, this
 *   file registers a standard HTML5 Custom Element (`<rs-ui-shell>`) alongside
 *   `window.RaggieSoftUiShell` so ONE engine powers every stack!
 *
 * WHAT INPUTS IT CONSUMES:
 *   1. Attributes on `<rs-ui-shell>`:
 *      - `app-slug`:  Unique slug (`"book-reader"`, `"delivery-studio"`, etc.)
 *      - `app-name`:  Human product title (`"RaggieSoft Book Reader"`)
 *      - `family`:    `"consumer"` (strict zero jargon) or `"studio"` (B2B dev)
 *      - `brand-href`: Optional home URL (`"/"` or `"/library"`)
 *      - `brand-icon`: Semantic icon ID (`"book-open"`, `"package-cube"`, etc.)
 *      - `allow-focus`: `"true"` (default) or `"false"`
 *   2. Declarative Commands (`commands[]` + optional `views[]`):
 *      - Passed via `<script type="application/json" data-rs-shell-config>` child
 *        OR via `shellElement.setConfig({ commands, views, onCommand })`.
 *   3. Persistent User Preferences:
 *      - `localStorage["rs_ui_shell_prefs_v1"]`
 *      - Root subdomain cookie `rs_ui_shell_prefs` (`Domain=.raggiesoft.com`)
 *      - `BroadcastChannel("rs-ui-shell-sync")` for instant cross-tab morphing
 *      - `window.chrome.webview` bridge when running inside Windows `WebView2`!
 *
 * WHAT VISIBLE UI & EVENTS IT PRODUCES:
 *   - Live, zero-reload switching between:
 *       1. `workstation_classic` (Classic Menu Bar + Vector Icon Toolbar)
 *       2. `fluent_compact`      (Unified Bar + Quick Search Pill + Slim Strip)
 *       3. `tabbed_ribbon`       (Category Tabs + 42px Compact / 76px Expanded)
 *       4. `focusMode`           (Distraction-Free / Reading Focus strip)
 *   - Accessible `<dialog>` modals for Quick Search (`Ctrl+K` / `⌘K` / `Ctrl+P`)
 *     and the LibreOffice-style Layout / User Interface Chooser (per-app OR
 *     across all RaggieSoft Studio / Consumer apps!).
 *   - Dispatches bubbling `CustomEvent("rs-shell-command", { detail })` and
 *     `CustomEvent("rs-shell-mode-change", { detail })` on `<rs-ui-shell>`.
 * ============================================================================
 */
(function () {
  'use strict';

  /**
   * --------------------------------------------------------------------------
   * SECTION 1: CONSTANTS & STUDIO VS. CONSUMER ZERO-JARGON COPY DICTIONARY
   * --------------------------------------------------------------------------
   * Teaching note: Consumer apps (`family === "consumer"`) must NEVER expose
   * technical engineering terms (`Fluent`, `Workstation`, `WCAG`, `px`, etc.).
   * Centralizing all user-facing strings in `COPY_BY_FAMILY` guarantees 100%
   * vocabulary separation from a single `family` attribute!
   */
  var STORAGE_KEY = 'rs_ui_shell_prefs_v1';
  var COOKIE_NAME = 'rs_ui_shell_prefs';
  var VALID_MODES = ['workstation_classic', 'fluent_compact', 'tabbed_ribbon'];

  var COPY_BY_FAMILY = {
    studio: {
      uiPillLabel: 'UI \u25BE',
      uiPillTitle: 'Switch User Interface Mode (View \u2192 User Interface...)',
      viewMenuUiSubmenu: 'User Interface',
      chooserTitle: 'Select User Interface Mode',
      chooserSubtitle: 'Choose your preferred commercial top-chrome layout (live switch, zero restart):',
      searchPlaceholder: 'Search views, commands, or symbols (Ctrl+P)...',
      quickJumpTitle: 'Quick Jump \u2014 Views & Commands',
      shortcutBadge: 'Ctrl+P',
      focusMenuLabel: 'Focus Mode',
      focusExitLabel: 'Exit Focus Mode (F11)',
      ribbonExpandLabel: 'Expand \u25BE',
      ribbonCompactLabel: 'Compact \u25B4',
      chkExpandedLabel: 'Use Expanded Grouped Ribbon (76px large icons + group labels)',
      chkShowMenuLabel: 'Keep classic Menu Bar visible above Tabbed Ribbon',
      applyAppPrefix: 'Apply to ',
      applyAllLabel: 'Apply to All RaggieSoft Studio Apps',
      modes: {
        workstation_classic: {
          title: 'Workstation Classic',
          shortBadge: 'Workstation',
          desc: 'Dark/Light accessible menu strip with grouped vector icon toolbar and split-buttons.'
        },
        fluent_compact: {
          title: 'Fluent Compact',
          shortBadge: 'Compact',
          desc: 'Maximizes vertical workspace with inline menus, Quick Command Search, and a slim strip.'
        },
        tabbed_ribbon: {
          title: 'Tabbed Ribbon',
          shortBadge: 'Ribbon',
          desc: 'Category tabs with toggleable 42px Compact single-row or 76px Expanded command groups.'
        }
      }
    },
    consumer: {
      uiPillLabel: 'Layout \u25BE',
      uiPillTitle: 'Choose Layout Style',
      viewMenuUiSubmenu: 'Layout Style',
      chooserTitle: 'Choose Your Layout Style',
      chooserSubtitle: 'Pick how menus and action buttons appear at the top of the app:',
      searchPlaceholder: 'Search books, chapters, or actions (Ctrl+K)...',
      quickJumpTitle: 'Quick Search',
      shortcutBadge: 'Ctrl+K',
      focusMenuLabel: 'Reading Focus',
      focusExitLabel: 'Exit Reading Focus',
      ribbonExpandLabel: 'Large Buttons \u25BE',
      ribbonCompactLabel: 'Compact \u25B4',
      chkExpandedLabel: 'Show large labeled buttons inside Category Tabs',
      chkShowMenuLabel: 'Keep classic menu bar visible above Category Tabs',
      applyAppPrefix: 'Use in ',
      applyAllLabel: 'Use Across All RaggieSoft Apps',
      cancelLabel: 'Cancel',
      actionsLabel: 'Actions',
      toggleMenuLabel: 'Toggle Menu',
      closeLabel: 'Close',
      noMatchesLabel: 'No matching items.',
      moreOptionsPrefix: 'More options for ',
      languageLabel: 'Language',
      chooseLanguageLabel: 'Choose Language',
      modes: {
        workstation_classic: {
          title: 'Classic Toolbar',
          shortBadge: 'Classic',
          desc: 'Familiar top menus paired with a clean row of icon buttons.'
        },
        fluent_compact: {
          title: 'Compact Bar',
          shortBadge: 'Compact',
          desc: 'Saves screen space for reading and listening with a slim bar and instant search.'
        },
        tabbed_ribbon: {
          title: 'Category Tabs',
          shortBadge: 'Tabs',
          desc: 'Groups related tools and appearance options under clear category tabs.'
        }
      }
    }
  };

  /**
   * --------------------------------------------------------------------------
   * SECTION 1B: 9-LANGUAGE CONSUMER SHELL LOCALIZATION (`family === "consumer"`)
   * --------------------------------------------------------------------------
   * Teaching note: Per the Three-Tier Multilingual Charter, all consumer apps
   * on `raggiesoft.com` and `*.raggiesoft.com` (plus offline consumer apps)
   * speak all 9 network languages (`en-us`, `x-valdauran`, `fr-ca`, `en-gb`,
   * `en-ca`, `de`, `fr`, `cs`, `la`) from a single slug-free URL synced via
   * `rs_valdaura_locale` and `rs:locale-change`.
   *
   * Meanwhile, `family === "studio"` and engineering/portfolio domains
   * (`raggiesoft.dev`, `michaelpragsdale.com`, `raggiesoftstudio.com`) remain
   * strictly `en-US`! Crucially, `buildCanonicalMenuGroups()` keeps canonical
   * English `c.menu` keys internally so `canonicalMenuOrderRank()` and
   * `verify-ui-shell-compliance.mjs` always sort `Help` strictly rightmost.
   */
  var SUPPORTED_CONSUMER_LOCALES = [
    'en-us', 'x-valdauran', 'fr-ca', 'en-gb', 'en-ca', 'de', 'fr', 'cs', 'la'
  ];

  var CONSUMER_LOCALE_OPTIONS = [
    { code: 'en-us', label: 'English (US)', shortBadge: 'EN-US', htmlLang: 'en-US' },
    { code: 'x-valdauran', label: 'Valdaur\u00e0n', shortBadge: 'VAL', htmlLang: 'x-valdauran' },
    { code: 'fr-ca', label: 'Fran\u00e7ais (Canada)', shortBadge: 'FR-CA', htmlLang: 'fr-CA' },
    { code: 'en-gb', label: 'English (UK)', shortBadge: 'EN-GB', htmlLang: 'en-GB' },
    { code: 'en-ca', label: 'English (Canada)', shortBadge: 'EN-CA', htmlLang: 'en-CA' },
    { code: 'de', label: 'Deutsch', shortBadge: 'DE', htmlLang: 'de-DE' },
    { code: 'fr', label: 'Fran\u00e7ais', shortBadge: 'FR', htmlLang: 'fr-FR' },
    { code: 'cs', label: '\u010ce\u0161tina', shortBadge: 'CS', htmlLang: 'cs-CZ' },
    { code: 'la', label: 'Latina (Romana)', shortBadge: 'LA', htmlLang: 'la' }
  ];

  /* Decorative 18x12 (`3:2`) vector flag badges matching `.rs-network-bar` 1:1.
   * Marked `aria-hidden="true" focusable="false"` per WCAG 2.2 SC 1.1.1 because
   * every flag sits right beside a visible & accessible language text label! */
  var CONSUMER_FLAG_SVGS = {
    'en-us': '<svg class="rs-shell-flag-svg" viewBox="0 0 36 24" width="18" height="12" aria-hidden="true" focusable="false"><rect width="36" height="24" fill="#ffffff"/><g fill="#b22234"><rect width="36" height="1.85" y="0"/><rect width="36" height="1.85" y="3.7"/><rect width="36" height="1.85" y="7.4"/><rect width="36" height="1.85" y="11.1"/><rect width="36" height="1.85" y="14.8"/><rect width="36" height="1.85" y="18.5"/><rect width="36" height="1.85" y="22.15"/></g><rect width="15.5" height="12.95" fill="#3c3b6e"/><g fill="#ffffff"><circle cx="3" cy="2.6" r="0.8"/><circle cx="7.6" cy="2.6" r="0.8"/><circle cx="12.2" cy="2.6" r="0.8"/><circle cx="5.3" cy="6.4" r="0.8"/><circle cx="9.9" cy="6.4" r="0.8"/><circle cx="3" cy="10.2" r="0.8"/><circle cx="7.6" cy="10.2" r="0.8"/><circle cx="12.2" cy="10.2" r="0.8"/></g></svg>',
    'x-valdauran': '<svg class="rs-shell-flag-svg" viewBox="0 0 36 24" width="18" height="12" aria-hidden="true" focusable="false"><rect width="36" height="8" y="0" fill="#1d4f91"/><rect width="36" height="8" y="8" fill="#f0b429"/><rect width="36" height="8" y="16" fill="#b81d2a"/><path d="M14,8.5 H22 V13 C22,15.5 18,17.2 18,17.2 C18,17.2 14,15.5 14,13 Z" fill="#163c70" stroke="#ffffff" stroke-width="0.9"/><polygon points="15,13.2 16.8,10 18,12 19.3,9.8 21,13.2" fill="#ffffff"/></svg>',
    'fr-ca': '<svg class="rs-shell-flag-svg" viewBox="0 0 36 24" width="18" height="12" aria-hidden="true" focusable="false"><rect width="9" height="24" x="0" fill="#d80621"/><rect width="18" height="24" x="9" fill="#ffffff"/><rect width="9" height="24" x="27" fill="#d80621"/><path d="M18,4.5 L19.4,8.2 L21.4,7.5 L20.5,10.6 L23.5,10.2 L22.6,12 L24.2,13.2 L20.4,14.5 L21,16.2 L18.5,15.8 L18.5,19.5 H17.5 V15.8 L15,16.2 L15.6,14.5 L11.8,13.2 L13.4,12 L12.5,10.2 L15.5,10.6 L14.6,7.5 L16.6,8.2 Z" fill="#d80621"/></svg>',
    'en-gb': '<svg class="rs-shell-flag-svg" viewBox="0 0 36 24" width="18" height="12" aria-hidden="true" focusable="false"><rect width="36" height="24" fill="#012169"/><path d="M0,0 L36,24 M36,0 L0,24" stroke="#ffffff" stroke-width="4.5"/><path d="M0,0 L36,24 M36,0 L0,24" stroke="#c8102e" stroke-width="2.2"/><path d="M18,0 V24 M0,12 H36" stroke="#ffffff" stroke-width="7.5"/><path d="M18,0 V24 M0,12 H36" stroke="#c8102e" stroke-width="4.5"/></svg>',
    'en-ca': '<svg class="rs-shell-flag-svg" viewBox="0 0 36 24" width="18" height="12" aria-hidden="true" focusable="false"><rect width="9" height="24" x="0" fill="#d80621"/><rect width="18" height="24" x="9" fill="#ffffff"/><rect width="9" height="24" x="27" fill="#d80621"/><path d="M18,4.5 L19.4,8.2 L21.4,7.5 L20.5,10.6 L23.5,10.2 L22.6,12 L24.2,13.2 L20.4,14.5 L21,16.2 L18.5,15.8 L18.5,19.5 H17.5 V15.8 L15,16.2 L15.6,14.5 L11.8,13.2 L13.4,12 L12.5,10.2 L15.5,10.6 L14.6,7.5 L16.6,8.2 Z" fill="#d80621"/></svg>',
    'de': '<svg class="rs-shell-flag-svg" viewBox="0 0 36 24" width="18" height="12" aria-hidden="true" focusable="false"><rect width="36" height="8" y="0" fill="#111111"/><rect width="36" height="8" y="8" fill="#dd0000"/><rect width="36" height="8" y="16" fill="#ffce00"/></svg>',
    'fr': '<svg class="rs-shell-flag-svg" viewBox="0 0 36 24" width="18" height="12" aria-hidden="true" focusable="false"><rect width="12" height="24" x="0" fill="#002395"/><rect width="12" height="24" x="12" fill="#ffffff"/><rect width="12" height="24" x="24" fill="#ed2939"/></svg>',
    'cs': '<svg class="rs-shell-flag-svg" viewBox="0 0 36 24" width="18" height="12" aria-hidden="true" focusable="false"><rect width="36" height="12" y="0" fill="#ffffff"/><rect width="36" height="12" y="12" fill="#d7141a"/><polygon points="0,0 18,12 0,24" fill="#11457e"/></svg>',
    'la': '<svg class="rs-shell-flag-svg" viewBox="0 0 36 24" width="18" height="12" aria-hidden="true" focusable="false"><rect width="36" height="24" fill="#8b1a20"/><rect x="1.5" y="1.5" width="33" height="21" rx="1" fill="none" stroke="#e5b53a" stroke-width="1.4"/><text x="18" y="15.2" text-anchor="middle" fill="#f7d56e" font-family="Georgia,serif" font-size="8.4" font-weight="700">SPQR</text></svg>'
  };

  function renderConsumerFlagSvg(code) {
    var norm = normalizeConsumerLocale(code);
    return CONSUMER_FLAG_SVGS[norm] || CONSUMER_FLAG_SVGS['en-us'];
  }

  function findConsumerLocaleOption(code) {
    var norm = normalizeConsumerLocale(code);
    for (var i = 0; i < CONSUMER_LOCALE_OPTIONS.length; i++) {
      if (CONSUMER_LOCALE_OPTIONS[i].code === norm) return CONSUMER_LOCALE_OPTIONS[i];
    }
    return CONSUMER_LOCALE_OPTIONS[0];
  }

  function applyConsumerDocumentLang(code) {
    if (typeof document === 'undefined' || !document.documentElement) return;
    var opt = findConsumerLocaleOption(code);
    var root = document.documentElement;
    root.setAttribute('lang', opt.htmlLang);
    root.setAttribute('data-site-locale', opt.code);
    var existingMeta = document.head
      ? document.head.querySelector('meta[name="google"][content="notranslate"]')
      : null;
    if (opt.code === 'x-valdauran') {
      root.setAttribute('translate', 'no');
      if (root.classList) root.classList.add('notranslate');
      if (!existingMeta && document.head) {
        var m = document.createElement('meta');
        m.setAttribute('name', 'google');
        m.setAttribute('content', 'notranslate');
        document.head.appendChild(m);
      }
    } else {
      root.removeAttribute('translate');
      if (root.classList) root.classList.remove('notranslate');
      if (existingMeta && existingMeta.parentNode) {
        existingMeta.parentNode.removeChild(existingMeta);
      }
    }
  }

  var _settingConsumerLocale = false;

  /**
   * Switches the active 9-language locale across standalone PWAs, web tabs,
   * and Windows `WebView2` desktop hosts with zero page reload or audio pause!
   */
  function setConsumerLocale(rawCode, options) {
    if (isEnglishOnlyHost()) return 'en-us';
    var opts = options || {};
    var next = normalizeConsumerLocale(rawCode);
    if (_settingConsumerLocale) return next;
    _settingConsumerLocale = true;

    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('rs_valdaura_locale', next);
      }
    } catch (_e1) { /* ignore */ }

    try {
      if (typeof document !== 'undefined' && typeof location !== 'undefined') {
        var host = String(location.hostname || '').toLowerCase();
        var dom = (host === 'raggiesoft.com' || host.slice(-15) === '.raggiesoft.com')
          ? '; Domain=.raggiesoft.com'
          : '';
        var sec = location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = 'rs_valdaura_locale=' + encodeURIComponent(next) + dom + '; Path=/; Max-Age=31536000; SameSite=Lax' + sec;
      }
    } catch (_e2) { /* ignore */ }

    applyConsumerDocumentLang(next);

    var hubHandled = false;
    try {
      if (typeof window !== 'undefined' &&
          window.RaggieSoftI18n &&
          typeof window.RaggieSoftI18n.setLocale === 'function') {
        window.RaggieSoftI18n.setLocale(next, { reloadIfSupported: false });
        hubHandled = true;
      }
    } catch (_e3) { /* ignore */ }

    if (!hubHandled && typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('rs:locale-change', { detail: { locale: next } }));
      } catch (_e4) { /* ignore */ }
    }

    if (opts.notifyNativeHost !== false &&
        typeof window !== 'undefined' &&
        window.chrome &&
        window.chrome.webview &&
        typeof window.chrome.webview.postMessage === 'function') {
      try {
        window.chrome.webview.postMessage({
          type: 'rs-locale:changed',
          locale: next
        });
      } catch (_e5) { /* ignore */ }
    }

    for (var i = 0; i < mountedShells.length; i++) {
      if (mountedShells[i]._config.family !== 'studio') {
        mountedShells[i].render();
      }
    }

    _settingConsumerLocale = false;
    return next;
  }

  function isEnglishOnlyHost() {
    /* Option 2 Network Language Policy: all `<rs-ui-shell>` consumer and studio properties
     * operate strictly in `en-US` (only `valdaura.` and `pieralta.` offer an opt-in in-universe
     * `Valdauràn` toggle inside their own worldbuilding headers). */
    return true;
  }

  function normalizeConsumerLocale(raw) {
    var code = String(raw || '').trim().toLowerCase();
    if (!code) return 'en-us';
    if (SUPPORTED_CONSUMER_LOCALES.indexOf(code) !== -1) return code;
    if (code === 'valdauran' || code === 'x-val') return 'x-valdauran';
    if (code.indexOf('fr-ca') === 0) return 'fr-ca';
    if (code.indexOf('en-gb') === 0 || code.indexOf('en-uk') === 0) return 'en-gb';
    if (code.indexOf('en-ca') === 0) return 'en-ca';
    if (code.indexOf('de') === 0) return 'de';
    if (code.indexOf('fr') === 0) return 'fr';
    if (code.indexOf('cs') === 0 || code.indexOf('cz') === 0) return 'cs';
    if (code === 'la' || code.indexOf('la-') === 0) return 'la';
    return 'en-us';
  }

  function detectConsumerLocale() {
    if (isEnglishOnlyHost()) return 'en-us';
    try {
      if (typeof window !== 'undefined' &&
          window.RaggieSoftI18n &&
          typeof window.RaggieSoftI18n.getLocale === 'function') {
        var fromHub = window.RaggieSoftI18n.getLocale();
        if (fromHub) return normalizeConsumerLocale(fromHub);
      }
    } catch (_e) { /* ignore */ }
    try {
      if (typeof location !== 'undefined' && location.search) {
        var m = /[?&]lang=([^&#]+)/i.exec(location.search);
        if (m && m[1]) return normalizeConsumerLocale(decodeURIComponent(m[1]));
      }
    } catch (_e2) { /* ignore */ }
    try {
      if (typeof document !== 'undefined' && document.cookie) {
        var parts = document.cookie.split(';');
        for (var i = 0; i < parts.length; i++) {
          var item = parts[i].trim();
          if (item.indexOf('rs_valdaura_locale=') === 0) {
            return normalizeConsumerLocale(decodeURIComponent(item.slice(19)));
          }
        }
      }
    } catch (_e3) { /* ignore */ }
    try {
      if (typeof localStorage !== 'undefined') {
        var ls = localStorage.getItem('rs_valdaura_locale');
        if (ls) return normalizeConsumerLocale(ls);
      }
    } catch (_e4) { /* ignore */ }
    try {
      if (typeof document !== 'undefined' && document.documentElement) {
        var hl = document.documentElement.getAttribute('lang');
        if (hl) return normalizeConsumerLocale(hl);
      }
    } catch (_e5) { /* ignore */ }
    return 'en-us';
  }

  var CONSUMER_COPY_I18N = {
    'en-gb': {
      chkExpandedLabel: 'Show large labelled buttons inside Category Tabs'
    },
    'en-ca': {
      chkExpandedLabel: 'Show large labelled buttons inside Category Tabs'
    },
    'x-valdauran': {
      uiPillLabel: 'Disposici\u00f2n \u25BE',
      uiPillTitle: 'Sceglier el stil de disposici\u00f2n',
      viewMenuUiSubmenu: 'Stil de disposici\u00f2n',
      chooserTitle: 'Sceglier v\u00f2stre stil de disposici\u00f2n',
      chooserSubtitle: 'Scegliez coma els men\u00f9s ed els botons aparen al som de l\u2019aplicaci\u00f2n:',
      searchPlaceholder: 'Cercar libres, cap\u00ectols o accions (Ctrl+K)...',
      quickJumpTitle: 'C\u00e8rca r\u00e0pida',
      focusMenuLabel: 'F\u00f2cus de lectura',
      focusExitLabel: 'Sortir del f\u00f2cus de lectura',
      ribbonExpandLabel: 'Botons grands \u25BE',
      ribbonCompactLabel: 'Compacte \u25B4',
      chkExpandedLabel: 'Mostrar grands botons amb etiquetas dins las ongletas',
      chkShowMenuLabel: 'Gardar la barra de men\u00f9 cl\u00e0ssica amont las ongletas',
      applyAppPrefix: 'Emplegar dins ',
      applyAllLabel: 'Emplegar dins totas las aplicacions RaggieSoft',
      cancelLabel: 'Anullar',
      actionsLabel: 'Accions',
      toggleMenuLabel: 'Obrir o serrar el men\u00f9',
      closeLabel: 'Serrar',
      noMatchesLabel: 'Cap d\u2019element trobat.',
      moreOptionsPrefix: 'M\u00e0i d\u2019opcions per ',
      languageLabel: 'Lenga',
      chooseLanguageLabel: 'Causir la lenga',
      modes: {
        workstation_classic: {
          title: 'Barra cl\u00e0ssica',
          shortBadge: 'Cl\u00e0ssica',
          desc: 'Men\u00f9s familiars al som amb una linha clara de botons.'
        },
        fluent_compact: {
          title: 'Barra compacta',
          shortBadge: 'Compacta',
          desc: 'Estalvia d\u2019espaci per legir ed escotar amb una barra fina e c\u00e8rca r\u00e0pida.'
        },
        tabbed_ribbon: {
          title: 'Ongletas per categoria',
          shortBadge: 'Ongletas',
          desc: 'Agropa las aisinas e las opcions d\u2019aparen\u00e7a jos d\u2019ongletas claras.'
        }
      }
    },
    'fr-ca': {
      uiPillLabel: 'Disposition \u25BE',
      uiPillTitle: 'Choisir le style de disposition',
      viewMenuUiSubmenu: 'Style de disposition',
      chooserTitle: 'Choisissez votre style de disposition',
      chooserSubtitle: 'Choisissez comment les menus et les boutons s\u2019affichent en haut de l\u2019application :',
      searchPlaceholder: 'Rechercher des livres, chapitres ou actions (Ctrl+K)...',
      quickJumpTitle: 'Recherche rapide',
      focusMenuLabel: 'Mode lecture calme',
      focusExitLabel: 'Quitter le mode lecture calme',
      ribbonExpandLabel: 'Grands boutons \u25BE',
      ribbonCompactLabel: 'Compact \u25B4',
      chkExpandedLabel: 'Afficher de grands boutons libell\u00e9s dans les onglets',
      chkShowMenuLabel: 'Garder la barre de menus classique au-dessus des onglets',
      applyAppPrefix: 'Utiliser dans ',
      applyAllLabel: 'Utiliser dans toutes les applications RaggieSoft',
      cancelLabel: 'Annuler',
      actionsLabel: 'Actions',
      toggleMenuLabel: 'Ouvrir ou fermer le menu',
      closeLabel: 'Fermer',
      noMatchesLabel: 'Aucun \u00e9l\u00e9ment correspondant.',
      moreOptionsPrefix: 'Plus d\u2019options pour ',
      languageLabel: 'Langue',
      chooseLanguageLabel: 'Choisir la langue',
      modes: {
        workstation_classic: {
          title: 'Barre classique',
          shortBadge: 'Classique',
          desc: 'Menus familiers en haut jumel\u00e9s \u00e0 une rang\u00e9e claire de boutons.'
        },
        fluent_compact: {
          title: 'Barre compacte',
          shortBadge: 'Compacte',
          desc: 'Lib\u00e8re de l\u2019espace pour lire et \u00e9couter avec une barre fine et la recherche instantan\u00e9e.'
        },
        tabbed_ribbon: {
          title: 'Onglets par cat\u00e9gorie',
          shortBadge: 'Onglets',
          desc: 'Regroupe les outils et l\u2019apparence sous des onglets clairs.'
        }
      }
    },
    'fr': {
      uiPillLabel: 'Disposition \u25BE',
      uiPillTitle: 'Choisir le style de disposition',
      viewMenuUiSubmenu: 'Style de disposition',
      chooserTitle: 'Choisissez votre style de disposition',
      chooserSubtitle: 'Choisissez l\u2019affichage des menus et des boutons en haut de l\u2019application :',
      searchPlaceholder: 'Rechercher des livres, chapitres ou actions (Ctrl+K)...',
      quickJumpTitle: 'Recherche rapide',
      focusMenuLabel: 'Concentration de lecture',
      focusExitLabel: 'Quitter le mode concentration',
      ribbonExpandLabel: 'Grands boutons \u25BE',
      ribbonCompactLabel: 'Compact \u25B4',
      chkExpandedLabel: 'Afficher de grands boutons avec libell\u00e9s dans les onglets',
      chkShowMenuLabel: 'Conserver la barre de menus classique au-dessus des onglets',
      applyAppPrefix: 'Appliquer \u00e0 ',
      applyAllLabel: 'Appliquer \u00e0 toutes les applications RaggieSoft',
      cancelLabel: 'Annuler',
      actionsLabel: 'Actions',
      toggleMenuLabel: 'Afficher ou masquer le menu',
      closeLabel: 'Fermer',
      noMatchesLabel: 'Aucun r\u00e9sultat correspondant.',
      moreOptionsPrefix: 'Plus d\u2019options pour ',
      languageLabel: 'Langue',
      chooseLanguageLabel: 'Choisir la langue',
      modes: {
        workstation_classic: {
          title: 'Barre d\u2019outils classique',
          shortBadge: 'Classique',
          desc: 'Menus classiques en haut associ\u00e9s \u00e0 une barre d\u2019ic\u00f4nes claire.'
        },
        fluent_compact: {
          title: 'Barre compacte',
          shortBadge: 'Compacte',
          desc: 'Lib\u00e8re l\u2019\u00e9cran pour la lecture et l\u2019\u00e9coute avec une barre fine et une recherche directe.'
        },
        tabbed_ribbon: {
          title: 'Onglets th\u00e9matiques',
          shortBadge: 'Onglets',
          desc: 'Rassemble les actions et l\u2019apparence sous des onglets clairs.'
        }
      }
    },
    'de': {
      uiPillLabel: 'Ansicht \u25BE',
      uiPillTitle: 'Ansichtsstil w\u00e4hlen',
      viewMenuUiSubmenu: 'Ansichtsstil',
      chooserTitle: 'Ansichtsstil ausw\u00e4hlen',
      chooserSubtitle: 'W\u00e4hlen Sie, wie Men\u00fcs und Schaltfl\u00e4chen oben angezeigt werden:',
      searchPlaceholder: 'B\u00fccher, Kapitel oder Aktionen suchen (Ctrl+K)...',
      quickJumpTitle: 'Schnellsuche',
      focusMenuLabel: 'Lesefokus',
      focusExitLabel: 'Lesefokus beenden',
      ribbonExpandLabel: 'Gro\u00dfe Schaltfl\u00e4chen \u25BE',
      ribbonCompactLabel: 'Kompakt \u25B4',
      chkExpandedLabel: 'Gro\u00dfe beschriftete Schaltfl\u00e4chen in den Registerkarten zeigen',
      chkShowMenuLabel: 'Klassische Men\u00fcleiste \u00fcber den Registerkarten einblenden',
      applyAppPrefix: 'Verwenden in ',
      applyAllLabel: 'In allen RaggieSoft-Apps verwenden',
      cancelLabel: 'Abbrechen',
      actionsLabel: 'Aktionen',
      toggleMenuLabel: 'Men\u00fc umschalten',
      closeLabel: 'Schlie\u00dfen',
      noMatchesLabel: 'Keine passenden Eintr\u00e4ge.',
      moreOptionsPrefix: 'Weitere Optionen f\u00fcr ',
      languageLabel: 'Sprache',
      chooseLanguageLabel: 'Sprache w\u00e4hlen',
      modes: {
        workstation_classic: {
          title: 'Klassische Symbolleiste',
          shortBadge: 'Klassisch',
          desc: 'Vertraute Men\u00fcleiste oben mit einer klaren Reihe von Symbolschaltfl\u00e4chen.'
        },
        fluent_compact: {
          title: 'Kompakte Leiste',
          shortBadge: 'Kompakt',
          desc: 'Spart Platz zum Lesen und H\u00f6ren durch eine schmale Leiste mit Direkt-Suche.'
        },
        tabbed_ribbon: {
          title: 'Kategorie-Registerkarten',
          shortBadge: 'Register',
          desc: 'Ordnet Werkzeuge und Darstellungsoptionen \u00fcbersichtlich nach Themen.'
        }
      }
    },
    'cs': {
      uiPillLabel: 'Rozvr\u017een\u00ed \u25BE',
      uiPillTitle: 'Zvolit styl rozvr\u017een\u00ed',
      viewMenuUiSubmenu: 'Styl rozvr\u017een\u00ed',
      chooserTitle: 'Zvolte styl rozvr\u017een\u00ed',
      chooserSubtitle: 'Vyberte, jak se maj\u00ed v horn\u00ed \u010d\u00e1sti aplikace zobrazovat nab\u00eddky a tla\u010d\u00edtka:',
      searchPlaceholder: 'Hledat knihy, kapitoly nebo akce (Ctrl+K)...',
      quickJumpTitle: 'Rychl\u00e9 hled\u00e1n\u00ed',
      focusMenuLabel: 'Klidn\u00e9 \u010dten\u00ed',
      focusExitLabel: 'Ukon\u010dit klidn\u00e9 \u010dten\u00ed',
      ribbonExpandLabel: 'Velk\u00e1 tla\u010d\u00edtka \u25BE',
      ribbonCompactLabel: 'Kompaktn\u00ed \u25B4',
      chkExpandedLabel: 'Zobrazovat velk\u00e1 popsan\u00e1 tla\u010d\u00edtka na kart\u00e1ch kategori\u00ed',
      chkShowMenuLabel: 'Ponechat klasickou li\u0161tu nab\u00eddek nad kartami kategori\u00ed',
      applyAppPrefix: 'Pou\u017e\u00edt v ',
      applyAllLabel: 'Pou\u017e\u00edt ve v\u0161ech aplikac\u00edch RaggieSoft',
      cancelLabel: 'Zru\u0161it',
      actionsLabel: 'Akce',
      toggleMenuLabel: 'P\u0159epnout nab\u00eddku',
      closeLabel: 'Zav\u0159\u00edt',
      noMatchesLabel: '\u017d\u00e1dn\u00e9 odpov\u00eddaj\u00edc\u00ed polo\u017eky.',
      moreOptionsPrefix: 'Dal\u0161\u00ed mo\u017enosti pro ',
      languageLabel: 'Jazyk',
      chooseLanguageLabel: 'Zvolit jazyk',
      modes: {
        workstation_classic: {
          title: 'Klasick\u00e1 li\u0161ta',
          shortBadge: 'Klasick\u00e1',
          desc: 'P\u0159ehledn\u00e9 horn\u00ed nab\u00eddky dopln\u011bn\u00e9 \u0159adou ikonov\u00fdch tla\u010d\u00edtek.'
        },
        fluent_compact: {
          title: 'Kompaktn\u00ed li\u0161ta',
          shortBadge: 'Kompaktn\u00ed',
          desc: '\u0160et\u0159\u00ed m\u00edsto pro \u010dten\u00ed a poslech d\u00edky \u00fazk\u00e9 li\u0161t\u011b a rychl\u00e9mu hled\u00e1n\u00ed.'
        },
        tabbed_ribbon: {
          title: 'Karty kategori\u00ed',
          shortBadge: 'Karty',
          desc: 'Seskupuje n\u00e1stroje a vzhled pod p\u0159ehledn\u00e9 tematick\u00e9 karty.'
        }
      }
    },
    'la': {
      uiPillLabel: 'Dispositio \u25BE',
      uiPillTitle: 'Elige modum dispositionis',
      viewMenuUiSubmenu: 'Modus dispositionis',
      chooserTitle: 'Elige modum dispositionis',
      chooserSubtitle: 'Constitue quomodo indices et tesserae in summo appareant:',
      searchPlaceholder: 'Quaere libros, capita vel actiones (Ctrl+K)...',
      quickJumpTitle: 'Inquisitio celeris',
      focusMenuLabel: 'Lectio tranquilla',
      focusExitLabel: 'Exire e lectione tranquilla',
      ribbonExpandLabel: 'Tesserae maiores \u25BE',
      ribbonCompactLabel: 'Brevis \u25B4',
      chkExpandedLabel: 'Ostende tesseras maiores inscriptas intra ordines',
      chkShowMenuLabel: 'Serva indicem classicum supra ordines',
      applyAppPrefix: 'Adhibe in ',
      applyAllLabel: 'Adhibe per omnia instrumenta RaggieSoft',
      cancelLabel: 'Omittatur',
      actionsLabel: 'Actiones',
      toggleMenuLabel: 'Aperire vel claudere indicem',
      closeLabel: 'Claudere',
      noMatchesLabel: 'Nihil inventum.',
      moreOptionsPrefix: 'Plura pro ',
      languageLabel: 'Lingua',
      chooseLanguageLabel: 'Elige linguam',
      modes: {
        workstation_classic: {
          title: 'Regula classica',
          shortBadge: 'Classica',
          desc: 'Indices superiores consueti cum ordine tesserarum perspicuo.'
        },
        fluent_compact: {
          title: 'Regula brevis',
          shortBadge: 'Brevis',
          desc: 'Spatium legendi et audiendi servat cum regula angusta et inquisitione.'
        },
        tabbed_ribbon: {
          title: 'Ordines generum',
          shortBadge: 'Ordines',
          desc: 'Instrumenta et speciem sub ordinibus dilucidis colligit.'
        }
      }
    }
  };

  /**
   * Centralized 9-language phrase dictionary for consumer `<rs-ui-shell>` menus,
   * ribbon tabs, ribbon groups, and common command labels across Book Reader,
   * The Listening Room, Backstage, Launcher, and StoreTrainer.
   */
  var CONSUMER_PHRASE_I18N = {
    'en-gb': {
      'Text Size & Color Theme': 'Text Size & Colour Theme',
      'Color Theme & Preferences': 'Colour Theme & Preferences',
      'Appearance & Color Palette...': 'Appearance & Colour Palette...',
      'Favorite Songs & Albums...': 'Favourite Songs & Albums...',
      'Favorites': 'Favourites',
      'Saved Favorites & Backup...': 'Saved Favourites & Backup...'
    },
    'en-ca': {
      'Text Size & Color Theme': 'Text Size & Colour Theme',
      'Color Theme & Preferences': 'Colour Theme & Preferences',
      'Appearance & Color Palette...': 'Appearance & Colour Palette...',
      'Favorite Songs & Albums...': 'Favourite Songs & Albums...',
      'Favorites': 'Favourites',
      'Saved Favorites & Backup...': 'Saved Favourites & Backup...'
    },
    'x-valdauran': {
      'File': 'Fichi\u00e8r', 'Library': 'Bibliot\u00e8ca', 'Catalog': 'Cat\u00e0leg', 'Music': 'M\u00fasica',
      'Edit': 'Modificar', 'View': 'Afichatge', 'Appearance': 'Aparen\u00e7a', 'Go': 'Anar',
      'Reading': 'Lectura', 'Playback': 'Escota', 'Companion': 'Companhons', 'Tools': 'Aisinas',
      'Settings': 'Prefer\u00e9ncias', 'Window': 'Fen\u00e8stra', 'Help': 'Ajuda',
      'Home': 'Acu\u00e8lh', 'Browse': 'Explorar', 'Story Routes': 'Camins de r\u00e8cit', 'Playlists': 'Listas',
      'Insights': 'Totaus', 'Offline': 'F\u00f2ra linha', 'Reading & Appearance': 'Lectura ed aparen\u00e7a',
      'Comfort': 'Conf\u00f2rt', 'Find': 'Cercar', 'Saved': 'Salvat', 'About': 'A prepaus',
      'Artwork': 'Illustracions', 'Companion Apps': 'Aplicacions sorres', 'My Collection': 'Ma collecci\u00f2n',
      'Share': 'Partatjar', 'Display': 'Ecran', 'Now Playing': 'En escota', 'Controls': 'Comandas',
      'Lyrics & Sound': 'Paraulas e son', 'Story World': 'Mond narratiu', 'Find & Legal': 'C\u00e8rca e mencions',
      'Archive': 'Archiu', 'Collections': 'Colleccions', 'Actions': 'Accions',
      'Bookshelf': 'Estanci\u00e8r', 'Chapters': 'Cap\u00ectols', 'Show or Hide Chapters': 'Mostrar o rescondre els cap\u00ectols',
      'Story Arcs': 'Arcs narratius', 'Overview': 'Apercebut', 'Current Book Overview': 'Apercebut del libre',
      'Library Totals': 'Totaus de la bibliot\u00e8ca', 'Totals': 'Totaus',
      'Saved Offline Books': 'Libres salvats f\u00f2ra linha', 'Saved Books': 'Libres salvats',
      'Switch Book Pages or Vertical Scroll': 'Cambiar paginas o desfilament', 'Book Pages': 'Paginas',
      'Text Size & Color Theme': 'Talha del t\u00e8xt e colors', 'Full-Screen Window': 'Plen ecran', 'Full Screen': 'Plen ecran',
      'Search Inside This Book': 'Cercar dins aqueste libre', 'Search Book': 'Cercar',
      'Bookmarks': 'Marca-paginas', 'Bookmarks & Notes': 'Marca-paginas e n\u00f2tas',
      'Highlights & Notes': 'Surlinhatges e n\u00f2tas', 'Notes': 'N\u00f2tas',
      'Reading Journal': 'Jornal de lectura', 'Journal': 'Jornal',
      'About RaggieSoft Book Reader': 'A prepaus del lector', 'All Books': 'Tots els libres',
      'Story Crossroads Shelf': 'Estanci\u00e8r Story Crossroads', 'Crossroads': 'Crossroads',
      'The Great Beyond Shelf': 'Estanci\u00e8r The Great Beyond', 'Great Beyond': 'Great Beyond',
      'Table of Illustrations': 'Taula de las illustracions', 'Illustrations': 'Illustracions',
      'Open The Listening Room': 'Obrir The Listening Room', 'Open RaggieSoft Backstage': 'Obrir RaggieSoft Backstage',
      'Reading Comfort Guide': 'Guida de conf\u00f2rt de lectura', 'Comfort Guide': 'Conf\u00f2rt',
      'About Ocean View Archives': 'A prepaus d\u2019Ocean View Archives',
      'Browse Albums': 'Explorar els albums', 'Albums': 'Albums',
      'Story & Custom Playlists': 'Listas narrativas e personalas',
      'The Listening Room Radio': 'R\u00e0dio The Listening Room', 'Radio': 'R\u00e0dio',
      'Saved Offline Music...': 'M\u00fasica salvada f\u00f2ra linha...',
      'Favorite Songs & Albums...': 'Can\u00e7ons ed albums favorits...', 'Favorites': 'Favorits',
      'Album Add-Ons...': 'Suplements d\u2019albums...', 'Add-Ons': 'Suplements',
      'Backup & Restore Collection...': 'Salvar e restaurar la collecci\u00f2n...', 'Backup': 'Salvagarda',
      'Share Page or Song Link...': 'Partatjar el ligam...',
      'Listening Stage (Full Screen)': 'Sc\u00e8na d\u2019escota (plen ecran)', 'Stage': 'Sc\u00e8na',
      'Color Theme & Preferences': 'T\u00e8ma de colors e prefer\u00e9ncias',
      'Play or Pause': 'Legir o pausa', 'Play/Pause': 'Legir/Pausa',
      'Previous Song': 'Can\u00e7on precedenta', 'Previous': 'Precedenta',
      'Next Song': 'Can\u00e7on seguenta', 'Next': 'Seguenta',
      'Sing-Along Lyrics & Queue': 'Paraulas sincronizadas e fila', 'Lyrics': 'Paraulas',
      'Switch Sound Preset': 'Cambiar l\u2019ambient son\u00f2r', 'Sound': 'Son',
      'Switch Audio Streaming Quality': 'Cambiar la qualitat d\u2019escota', 'Quality': 'Qualitat',
      'Cycle Sleep Timer': 'Minutador de s\u00f2m', 'Sleep Timer': 'Minutador',
      'Open RaggieSoft Book Reader': 'Obrir RaggieSoft Book Reader', 'Books': 'Libres',
      'Behind the Music & Process': 'R\u00e8ire la m\u00fasica', 'Behind Music': 'R\u00e8ire-sc\u00e8na',
      'Search Songs & Albums...': 'Cercar can\u00e7ons ed albums...', 'Search': 'Cercar',
      'Privacy & Offline Storage': 'Vida privada e salvagarda f\u00f2ra linha', 'Privacy': 'Vida privada',
      'About & Work of Fiction Notice': 'A prepaus e menci\u00f2n d\u2019\u00f2bra de ficci\u00f2n',
      'Archive Home': 'Acu\u00e8lh dels archius', 'Story Arc Playlists': 'Listas d\u2019arcs narratius',
      'Saved Favorites & Backup...': 'Favorits e salvagarda...',
      'Save Archive for Offline Reading': 'Salvar els archius f\u00f2ra linha', 'Save Offline': 'Salvar',
      'Appearance & Color Palette...': 'Aparen\u00e7a e paleta de colors...',
      'Book Reader': 'Lector de libres', 'Listening Room': 'Sala d\u2019escota',
      'Open Story Crossroads': 'Obrir Story Crossroads',
      'Find Dossiers & Guides...': 'Cercar dossi\u00e8rs e guidas...',
      'Install App Guide': 'Guida d\u2019installaci\u00f2n', 'Install': 'Installar',
      'Universal World-Building Guides': 'Guidas dels monds narratius'
    },
    'fr-ca': {
      'File': 'Fichier', 'Library': 'Biblioth\u00e8que', 'Catalog': 'Catalogue', 'Music': 'Musique',
      'Edit': '\u00c9dition', 'View': 'Affichage', 'Appearance': 'Apparence', 'Go': 'Aller',
      'Reading': 'Lecture', 'Playback': '\u00c9coute', 'Companion': 'Applications li\u00e9es', 'Tools': 'Outils',
      'Settings': 'Pr\u00e9f\u00e9rences', 'Window': 'Fen\u00eatre', 'Help': 'Aide',
      'Home': 'Accueil', 'Browse': 'Parcourir', 'Story Routes': 'Parcours narratifs', 'Playlists': 'Listes',
      'Insights': 'Statistiques', 'Offline': 'Hors ligne', 'Reading & Appearance': 'Lecture et apparence',
      'Comfort': 'Confort', 'Find': 'Rechercher', 'Saved': 'Enregistr\u00e9s', 'About': '\u00c0 propos',
      'Artwork': 'Illustrations', 'Companion Apps': 'Applications li\u00e9es', 'My Collection': 'Ma collection',
      'Share': 'Partager', 'Display': 'Affichage', 'Now Playing': '\u00c0 l\u2019\u00e9coute', 'Controls': 'Commandes',
      'Lyrics & Sound': 'Paroles et son', 'Story World': 'Univers narratif', 'Find & Legal': 'Recherche et mentions',
      'Archive': 'Archives', 'Collections': 'Collections', 'Actions': 'Actions',
      'Bookshelf': 'Rayons', 'Chapters': 'Chapitres', 'Show or Hide Chapters': 'Afficher ou masquer les chapitres',
      'Story Arcs': 'Arcs narratifs', 'Overview': 'Aper\u00e7u', 'Current Book Overview': 'Aper\u00e7u du livre actuel',
      'Library Totals': 'Totaux de la biblioth\u00e8que', 'Totals': 'Totaux',
      'Saved Offline Books': 'Livres hors ligne', 'Saved Books': 'Hors ligne',
      'Switch Book Pages or Vertical Scroll': 'Basculer pages ou d\u00e9filement continu', 'Book Pages': 'Pages',
      'Text Size & Color Theme': 'Taille du texte et couleurs', 'Full-Screen Window': 'Plein \u00e9cran', 'Full Screen': 'Plein \u00e9cran',
      'Search Inside This Book': 'Chercher dans ce livre', 'Search Book': 'Chercher',
      'Bookmarks': 'Signets', 'Bookmarks & Notes': 'Signets et notes',
      'Highlights & Notes': 'Surlignages et notes', 'Notes': 'Notes',
      'Reading Journal': 'Journal de lecture', 'Journal': 'Journal',
      'About RaggieSoft Book Reader': '\u00c0 propos du lecteur de livres', 'All Books': 'Tous les livres',
      'Story Crossroads Shelf': 'Rayon Story Crossroads', 'Crossroads': 'Crossroads',
      'The Great Beyond Shelf': 'Rayon The Great Beyond', 'Great Beyond': 'Great Beyond',
      'Table of Illustrations': 'Table des illustrations', 'Illustrations': 'Illustrations',
      'Open The Listening Room': 'Ouvrir The Listening Room', 'Open RaggieSoft Backstage': 'Ouvrir RaggieSoft Backstage',
      'Reading Comfort Guide': 'Guide de confort de lecture', 'Comfort Guide': 'Confort',
      'About Ocean View Archives': '\u00c0 propos d\u2019Ocean View Archives',
      'Browse Albums': 'Parcourir les albums', 'Albums': 'Albums',
      'Story & Custom Playlists': 'Listes narratives et personnelles',
      'The Listening Room Radio': 'Radio The Listening Room', 'Radio': 'Radio',
      'Saved Offline Music...': 'Musique enregistr\u00e9e hors ligne...',
      'Favorite Songs & Albums...': 'Chansons et albums favoris...', 'Favorites': 'Favoris',
      'Album Add-Ons...': 'Suppl\u00e9ments d\u2019albums...', 'Add-Ons': 'Suppl\u00e9ments',
      'Backup & Restore Collection...': 'Sauvegarder et restaurer la collection...', 'Backup': 'Sauvegarde',
      'Share Page or Song Link...': 'Partager un lien...',
      'Listening Stage (Full Screen)': 'Sc\u00e8ne d\u2019\u00e9coute (plein \u00e9cran)', 'Stage': 'Sc\u00e8ne',
      'Color Theme & Preferences': 'Th\u00e8me de couleurs et pr\u00e9f\u00e9rences',
      'Play or Pause': 'Lecture ou pause', 'Play/Pause': 'Lecture/Pause',
      'Previous Song': 'Chanson pr\u00e9c\u00e9dente', 'Previous': 'Pr\u00e9c\u00e9dente',
      'Next Song': 'Chanson suivante', 'Next': 'Suivante',
      'Sing-Along Lyrics & Queue': 'Paroles synchronis\u00e9es et file d\u2019attente', 'Lyrics': 'Paroles',
      'Switch Sound Preset': 'Changer le profil sonore', 'Sound': 'Son',
      'Switch Audio Streaming Quality': 'Changer la qualit\u00e9 d\u2019\u00e9coute', 'Quality': 'Qualit\u00e9',
      'Cycle Sleep Timer': 'Minuterie de sommeil', 'Sleep Timer': 'Minuterie',
      'Open RaggieSoft Book Reader': 'Ouvrir RaggieSoft Book Reader', 'Books': 'Livres',
      'Behind the Music & Process': 'Dans les coulisses musicales', 'Behind Music': 'Coulisses',
      'Search Songs & Albums...': 'Rechercher des chansons et albums...', 'Search': 'Recherche',
      'Privacy & Offline Storage': 'Confidentialit\u00e9 et stockage hors ligne', 'Privacy': 'Confidentialit\u00e9',
      'About & Work of Fiction Notice': '\u00c0 propos et avis d\u2019\u0153uvre de fiction',
      'Archive Home': 'Accueil des archives', 'Story Arc Playlists': 'Listes d\u2019arcs narratifs',
      'Saved Favorites & Backup...': 'Favoris et sauvegarde...',
      'Save Archive for Offline Reading': 'Enregistrer les archives hors ligne', 'Save Offline': 'Hors ligne',
      'Appearance & Color Palette...': 'Apparence et palette de couleurs...',
      'Book Reader': 'Lecteur de livres', 'Listening Room': 'Salle d\u2019\u00e9coute',
      'Open Story Crossroads': 'Ouvrir Story Crossroads',
      'Find Dossiers & Guides...': 'Rechercher des dossiers et guides...',
      'Install App Guide': 'Guide d\u2019installation', 'Install': 'Installer',
      'Universal World-Building Guides': 'Guides des univers narratifs'
    },
    'fr': {
      'File': 'Fichier', 'Library': 'Biblioth\u00e8que', 'Catalog': 'Catalogue', 'Music': 'Musique',
      'Edit': '\u00c9dition', 'View': 'Affichage', 'Appearance': 'Apparence', 'Go': 'Aller',
      'Reading': 'Lecture', 'Playback': 'Lecture audio', 'Companion': 'Applications li\u00e9es', 'Tools': 'Outils',
      'Settings': 'Pr\u00e9f\u00e9rences', 'Window': 'Fen\u00eatre', 'Help': 'Aide',
      'Home': 'Accueil', 'Browse': 'Parcourir', 'Story Routes': 'Parcours narratifs', 'Playlists': 'Listes',
      'Insights': 'Chiffres', 'Offline': 'Hors ligne', 'Reading & Appearance': 'Lecture et apparence',
      'Comfort': 'Confort', 'Find': 'Rechercher', 'Saved': 'Enregistr\u00e9s', 'About': '\u00c0 propos',
      'Artwork': 'Illustrations', 'Companion Apps': 'Applications li\u00e9es', 'My Collection': 'Ma collection',
      'Share': 'Partager', 'Display': 'Affichage', 'Now Playing': '\u00c0 l\u2019\u00e9coute', 'Controls': 'Commandes',
      'Lyrics & Sound': 'Paroles et son', 'Story World': 'Univers narratif', 'Find & Legal': 'Recherche et mentions',
      'Archive': 'Archives', 'Collections': 'Collections', 'Actions': 'Actions',
      'Bookshelf': 'Rayons', 'Chapters': 'Chapitres', 'Show or Hide Chapters': 'Afficher ou masquer les chapitres',
      'Story Arcs': 'Arcs narratifs', 'Overview': 'Aper\u00e7u', 'Current Book Overview': 'Aper\u00e7u du livre actuel',
      'Library Totals': 'Totaux de la biblioth\u00e8que', 'Totals': 'Totaux',
      'Saved Offline Books': 'Livres hors ligne', 'Saved Books': 'Hors ligne',
      'Switch Book Pages or Vertical Scroll': 'Basculer pages ou d\u00e9filement continu', 'Book Pages': 'Pages',
      'Text Size & Color Theme': 'Taille du texte et couleurs', 'Full-Screen Window': 'Plein \u00e9cran', 'Full Screen': 'Plein \u00e9cran',
      'Search Inside This Book': 'Rechercher dans ce livre', 'Search Book': 'Rechercher',
      'Bookmarks': 'Marque-pages', 'Bookmarks & Notes': 'Marque-pages et notes',
      'Highlights & Notes': 'Surlignages et notes', 'Notes': 'Notes',
      'Reading Journal': 'Carnet de lecture', 'Journal': 'Carnet',
      'About RaggieSoft Book Reader': '\u00c0 propos du lecteur de livres', 'All Books': 'Tous les livres',
      'Story Crossroads Shelf': 'Rayon Story Crossroads', 'Crossroads': 'Crossroads',
      'The Great Beyond Shelf': 'Rayon The Great Beyond', 'Great Beyond': 'Great Beyond',
      'Table of Illustrations': 'Table des illustrations', 'Illustrations': 'Illustrations',
      'Open The Listening Room': 'Ouvrir The Listening Room', 'Open RaggieSoft Backstage': 'Ouvrir RaggieSoft Backstage',
      'Reading Comfort Guide': 'Guide de confort de lecture', 'Comfort Guide': 'Confort',
      'About Ocean View Archives': '\u00c0 propos d\u2019Ocean View Archives',
      'Browse Albums': 'Parcourir les albums', 'Albums': 'Albums',
      'Story & Custom Playlists': 'Listes narratives et personnelles',
      'The Listening Room Radio': 'Radio The Listening Room', 'Radio': 'Radio',
      'Saved Offline Music...': 'Musique enregistr\u00e9e hors ligne...',
      'Favorite Songs & Albums...': 'Chansons et albums favoris...', 'Favorites': 'Favoris',
      'Album Add-Ons...': 'Extensions d\u2019albums...', 'Add-Ons': 'Extensions',
      'Backup & Restore Collection...': 'Sauvegarder et restaurer la collection...', 'Backup': 'Sauvegarde',
      'Share Page or Song Link...': 'Partager un lien...',
      'Listening Stage (Full Screen)': 'Sc\u00e8ne d\u2019\u00e9coute (plein \u00e9cran)', 'Stage': 'Sc\u00e8ne',
      'Color Theme & Preferences': 'Th\u00e8me de couleurs et pr\u00e9f\u00e9rences',
      'Play or Pause': 'Lecture ou pause', 'Play/Pause': 'Lecture/Pause',
      'Previous Song': 'Titre pr\u00e9c\u00e9dent', 'Previous': 'Pr\u00e9c\u00e9dent',
      'Next Song': 'Titre suivant', 'Next': 'Suivant',
      'Sing-Along Lyrics & Queue': 'Paroles synchronis\u00e9es et file d\u2019attente', 'Lyrics': 'Paroles',
      'Switch Sound Preset': 'Changer d\u2019ambiance sonore', 'Sound': 'Son',
      'Switch Audio Streaming Quality': 'Changer la qualit\u00e9 d\u2019\u00e9coute', 'Quality': 'Qualit\u00e9',
      'Cycle Sleep Timer': 'Minuteur de veille', 'Sleep Timer': 'Minuteur',
      'Open RaggieSoft Book Reader': 'Ouvrir RaggieSoft Book Reader', 'Books': 'Livres',
      'Behind the Music & Process': 'Coulisses de la cr\u00e9ation musicale', 'Behind Music': 'Coulisses',
      'Search Songs & Albums...': 'Rechercher des titres et albums...', 'Search': 'Recherche',
      'Privacy & Offline Storage': 'Confidentialit\u00e9 et stockage hors ligne', 'Privacy': 'Confidentialit\u00e9',
      'About & Work of Fiction Notice': '\u00c0 propos et mention d\u2019\u0153uvre de fiction',
      'Archive Home': 'Accueil des archives', 'Story Arc Playlists': 'Listes d\u2019arcs narratifs',
      'Saved Favorites & Backup...': 'Favoris et sauvegarde...',
      'Save Archive for Offline Reading': 'Enregistrer les archives hors ligne', 'Save Offline': 'Hors ligne',
      'Appearance & Color Palette...': 'Apparence et palette de couleurs...',
      'Book Reader': 'Lecteur de livres', 'Listening Room': 'Salle d\u2019\u00e9coute',
      'Open Story Crossroads': 'Ouvrir Story Crossroads',
      'Find Dossiers & Guides...': 'Rechercher des dossiers et guides...',
      'Install App Guide': 'Guide d\u2019installation', 'Install': 'Installer',
      'Universal World-Building Guides': 'Guides des univers narratifs'
    },
    'de': {
      'File': 'Datei', 'Library': 'Bibliothek', 'Catalog': 'Katalog', 'Music': 'Musik',
      'Edit': 'Bearbeiten', 'View': 'Ansicht', 'Appearance': 'Darstellung', 'Go': 'Gehe zu',
      'Reading': 'Lesen', 'Playback': 'Wiedergabe', 'Companion': 'Begleit-Apps', 'Tools': 'Werkzeuge',
      'Settings': 'Einstellungen', 'Window': 'Fenster', 'Help': 'Hilfe',
      'Home': 'Start', 'Browse': 'St\u00f6bern', 'Story Routes': 'Erz\u00e4hlpfade', 'Playlists': 'Wiedergabelisten',
      'Insights': '\u00dcbersicht', 'Offline': 'Offline', 'Reading & Appearance': 'Lesen & Darstellung',
      'Comfort': 'Lesekomfort', 'Find': 'Suchen', 'Saved': 'Gespeichert', 'About': '\u00dcber',
      'Artwork': 'Illustrationen', 'Companion Apps': 'Begleit-Apps', 'My Collection': 'Meine Sammlung',
      'Share': 'Teilen', 'Display': 'Anzeige', 'Now Playing': 'Aktuelle Wiedergabe', 'Controls': 'Steuerung',
      'Lyrics & Sound': 'Liedtexte & Klang', 'Story World': 'Erz\u00e4hlwelt', 'Find & Legal': 'Suche & Hinweise',
      'Archive': 'Archiv', 'Collections': 'Sammlungen', 'Actions': 'Aktionen',
      'Bookshelf': 'B\u00fccherregal', 'Chapters': 'Kapitel', 'Show or Hide Chapters': 'Kapitel ein- oder ausblenden',
      'Story Arcs': 'Handlungsb\u00f6gen', 'Overview': '\u00dcberblick', 'Current Book Overview': 'Buch\u00fcbersicht',
      'Library Totals': 'Bibliotheksumfang', 'Totals': 'Umfang',
      'Saved Offline Books': 'Offline gespeicherte B\u00fccher', 'Saved Books': 'Offline-B\u00fccher',
      'Switch Book Pages or Vertical Scroll': 'Buchseiten oder Bildlauf wechseln', 'Book Pages': 'Buchseiten',
      'Text Size & Color Theme': 'Textgr\u00f6\u00dfe & Farbthema', 'Full-Screen Window': 'Vollbild', 'Full Screen': 'Vollbild',
      'Search Inside This Book': 'In diesem Buch suchen', 'Search Book': 'Buch durchsuchen',
      'Bookmarks': 'Lesezeichen', 'Bookmarks & Notes': 'Lesezeichen & Notizen',
      'Highlights & Notes': 'Markierungen & Notizen', 'Notes': 'Notizen',
      'Reading Journal': 'Lesetagebuch', 'Journal': 'Tagebuch',
      'About RaggieSoft Book Reader': '\u00dcber RaggieSoft Book Reader', 'All Books': 'Alle B\u00fccher',
      'Story Crossroads Shelf': 'Story-Crossroads-Regal', 'Crossroads': 'Crossroads',
      'The Great Beyond Shelf': 'The-Great-Beyond-Regal', 'Great Beyond': 'Great Beyond',
      'Table of Illustrations': 'Illustrationsverzeichnis', 'Illustrations': 'Illustrationen',
      'Open The Listening Room': 'The Listening Room \u00f6ffnen', 'Open RaggieSoft Backstage': 'RaggieSoft Backstage \u00f6ffnen',
      'Reading Comfort Guide': 'Leitfaden f\u00fcr Lesekomfort', 'Comfort Guide': 'Lesekomfort',
      'About Ocean View Archives': '\u00dcber Ocean View Archives',
      'Browse Albums': 'Alben durchst\u00f6bern', 'Albums': 'Alben',
      'Story & Custom Playlists': 'Story- & eigene Wiedergabelisten',
      'The Listening Room Radio': 'The Listening Room Radio', 'Radio': 'Radio',
      'Saved Offline Music...': 'Offline gespeicherte Musik...',
      'Favorite Songs & Albums...': 'Lieblingslieder & -alben...', 'Favorites': 'Favoriten',
      'Album Add-Ons...': 'Album-Erweiterungen...', 'Add-Ons': 'Erweiterungen',
      'Backup & Restore Collection...': 'Sammlung sichern & wiederherstellen...', 'Backup': 'Sicherung',
      'Share Page or Song Link...': 'Link teilen...',
      'Listening Stage (Full Screen)': 'H\u00f6rb\u00fchne (Vollbild)', 'Stage': 'H\u00f6rb\u00fchne',
      'Color Theme & Preferences': 'Farbthema & Einstellungen',
      'Play or Pause': 'Abspielen oder Pause', 'Play/Pause': 'Start/Pause',
      'Previous Song': 'Vorheriges Lied', 'Previous': 'Zur\u00fcck',
      'Next Song': 'N\u00e4chstes Lied', 'Next': 'Weiter',
      'Sing-Along Lyrics & Queue': 'Mitlese-Liedtexte & Warteschlange', 'Lyrics': 'Liedtexte',
      'Switch Sound Preset': 'Klangprofil wechseln', 'Sound': 'Klang',
      'Switch Audio Streaming Quality': 'H\u00f6rqualit\u00e4t wechseln', 'Quality': 'Qualit\u00e4t',
      'Cycle Sleep Timer': 'Schlummerfunktion', 'Sleep Timer': 'Schlummerzeit',
      'Open RaggieSoft Book Reader': 'RaggieSoft Book Reader \u00f6ffnen', 'Books': 'B\u00fccher',
      'Behind the Music & Process': 'Hinter den Kulissen der Musik', 'Behind Music': 'Kulissen',
      'Search Songs & Albums...': 'Lieder & Alben suchen...', 'Search': 'Suche',
      'Privacy & Offline Storage': 'Datenschutz & Offline-Speicher', 'Privacy': 'Datenschutz',
      'About & Work of Fiction Notice': '\u00dcber & Fiktionshinweis',
      'Archive Home': 'Archiv-Startseite', 'Story Arc Playlists': 'Handlungsbogen-Listen',
      'Saved Favorites & Backup...': 'Favoriten & Sicherung...',
      'Save Archive for Offline Reading': 'Archiv zum Offline-Lesen speichern', 'Save Offline': 'Offline sichern',
      'Appearance & Color Palette...': 'Darstellung & Farbpalette...',
      'Book Reader': 'Book Reader', 'Listening Room': 'Listening Room',
      'Open Story Crossroads': 'Story Crossroads \u00f6ffnen',
      'Find Dossiers & Guides...': 'Dossiers & Leitf\u00e4den suchen...',
      'Install App Guide': 'Installationshilfe', 'Install': 'Installieren',
      'Universal World-Building Guides': 'Weltenbau-Leitf\u00e4den'
    },
    'cs': {
      'File': 'Soubor', 'Library': 'Knihovna', 'Catalog': 'Katalog', 'Music': 'Hudba',
      'Edit': '\u00dapravy', 'View': 'Zobrazen\u00ed', 'Appearance': 'Vzhled', 'Go': 'P\u0159ej\u00edt',
      'Reading': '\u010cten\u00ed', 'Playback': 'P\u0159ehr\u00e1v\u00e1n\u00ed', 'Companion': 'Doprovodn\u00e9 aplikace', 'Tools': 'N\u00e1stroje',
      'Settings': 'Nastaven\u00ed', 'Window': 'Okno', 'Help': 'N\u00e1pov\u011bda',
      'Home': 'Dom\u016f', 'Browse': 'Proch\u00e1zet', 'Story Routes': 'P\u0159\u00edb\u011bhov\u00e9 trasy', 'Playlists': 'Seznamy',
      'Insights': 'P\u0159ehledy', 'Offline': 'Offline', 'Reading & Appearance': '\u010cten\u00ed a vzhled',
      'Comfort': 'Pohodl\u00ed', 'Find': 'Hledat', 'Saved': 'Ulo\u017een\u00e9', 'About': 'O aplikaci',
      'Artwork': 'Ilustrace', 'Companion Apps': 'Doprovodn\u00e9 aplikace', 'My Collection': 'Moje sb\u00edrka',
      'Share': 'Sd\u00edlet', 'Display': 'Obrazovka', 'Now Playing': 'Pr\u00e1v\u011b hraje', 'Controls': 'Ovl\u00e1d\u00e1n\u00ed',
      'Lyrics & Sound': 'Texty a zvuk', 'Story World': 'P\u0159\u00edb\u011bhov\u00fd sv\u011bt', 'Find & Legal': 'Hled\u00e1n\u00ed a informace',
      'Archive': 'Archiv', 'Collections': 'Kolekce', 'Actions': 'Akce',
      'Bookshelf': 'Police s knihami', 'Chapters': 'Kapitoly', 'Show or Hide Chapters': 'Zobrazit nebo skr\u00fdt kapitoly',
      'Story Arcs': 'P\u0159\u00edb\u011bhov\u00e9 oblouky', 'Overview': 'P\u0159ehled', 'Current Book Overview': 'P\u0159ehled aktu\u00e1ln\u00ed knihy',
      'Library Totals': 'Rozsah knihovny', 'Totals': 'Statistiky',
      'Saved Offline Books': 'Knihy ulo\u017een\u00e9 offline', 'Saved Books': 'Offline knihy',
      'Switch Book Pages or Vertical Scroll': 'P\u0159epnout str\u00e1nky nebo posun', 'Book Pages': 'Str\u00e1nky',
      'Text Size & Color Theme': 'Velikost p\u00edsma a barvy', 'Full-Screen Window': 'Cel\u00e1 obrazovka', 'Full Screen': 'Cel\u00e1 obrazovka',
      'Search Inside This Book': 'Hledat v t\u00e9to knize', 'Search Book': 'Hledat v knize',
      'Bookmarks': 'Z\u00e1lo\u017eky', 'Bookmarks & Notes': 'Z\u00e1lo\u017eky a pozn\u00e1mky',
      'Highlights & Notes': 'Zv\u00fdrazn\u011bn\u00ed a pozn\u00e1mky', 'Notes': 'Pozn\u00e1mky',
      'Reading Journal': '\u010cten\u00e1\u0159sk\u00fd den\u00edk', 'Journal': 'Den\u00edk',
      'About RaggieSoft Book Reader': 'O aplikaci RaggieSoft Book Reader', 'All Books': 'V\u0161echny knihy',
      'Story Crossroads Shelf': 'Police Story Crossroads', 'Crossroads': 'Crossroads',
      'The Great Beyond Shelf': 'Police The Great Beyond', 'Great Beyond': 'Great Beyond',
      'Table of Illustrations': 'Seznam ilustrac\u00ed', 'Illustrations': 'Ilustrace',
      'Open The Listening Room': 'Otev\u0159\u00edt The Listening Room', 'Open RaggieSoft Backstage': 'Otev\u0159\u00edt RaggieSoft Backstage',
      'Reading Comfort Guide': 'Pr\u016fvodce pohodln\u00fdm \u010dten\u00edm', 'Comfort Guide': 'Pohodl\u00ed',
      'About Ocean View Archives': 'O edici Ocean View Archives',
      'Browse Albums': 'Proch\u00e1zet alba', 'Albums': 'Alba',
      'Story & Custom Playlists': 'P\u0159\u00edb\u011bhov\u00e9 a vlastn\u00ed seznamy',
      'The Listening Room Radio': 'R\u00e1dio The Listening Room', 'Radio': 'R\u00e1dio',
      'Saved Offline Music...': 'Hudba ulo\u017een\u00e1 offline...',
      'Favorite Songs & Albums...': 'Obl\u00edben\u00e9 skladby a alba...', 'Favorites': 'Obl\u00edben\u00e9',
      'Album Add-Ons...': 'Dopl\u0148ky alb...', 'Add-Ons': 'Dopl\u0148ky',
      'Backup & Restore Collection...': 'Z\u00e1lohovat a obnovit sb\u00edrku...', 'Backup': 'Z\u00e1loha',
      'Share Page or Song Link...': 'Sd\u00edlet odkaz...',
      'Listening Stage (Full Screen)': 'Poslechov\u00e1 sc\u00e9na (cel\u00e1 obrazovka)', 'Stage': 'Sc\u00e9na',
      'Color Theme & Preferences': 'Barevn\u00fd motiv a nastaven\u00ed',
      'Play or Pause': 'P\u0159ehr\u00e1t nebo pozastavit', 'Play/Pause': 'P\u0159ehr\u00e1t/Pauza',
      'Previous Song': 'P\u0159edchoz\u00ed skladba', 'Previous': 'P\u0159edchoz\u00ed',
      'Next Song': 'Dal\u0161\u00ed skladba', 'Next': 'Dal\u0161\u00ed',
      'Sing-Along Lyrics & Queue': 'Synchronizovan\u00e9 texty a fronta', 'Lyrics': 'Texty',
      'Switch Sound Preset': 'Zm\u011bnit zvukov\u00fd profil', 'Sound': 'Zvuk',
      'Switch Audio Streaming Quality': 'Zm\u011bnit kvalitu poslechu', 'Quality': 'Kvalita',
      'Cycle Sleep Timer': '\u010casova\u010d vypnut\u00ed', 'Sleep Timer': '\u010casova\u010d',
      'Open RaggieSoft Book Reader': 'Otev\u0159\u00edt RaggieSoft Book Reader', 'Books': 'Knihy',
      'Behind the Music & Process': 'Z\u00e1kulis\u00ed tvorby hudby', 'Behind Music': 'Z\u00e1kulis\u00ed',
      'Search Songs & Albums...': 'Hledat skladby a alba...', 'Search': 'Hledat',
      'Privacy & Offline Storage': 'Soukrom\u00ed a offline \u00falo\u017ei\u0161t\u011b', 'Privacy': 'Soukrom\u00ed',
      'About & Work of Fiction Notice': 'O projektu a upozorn\u011bn\u00ed na fikci',
      'Archive Home': 'Domovsk\u00e1 str\u00e1nka archivu', 'Story Arc Playlists': 'Seznamy p\u0159\u00edb\u011bhov\u00fdch oblouk\u016f',
      'Saved Favorites & Backup...': 'Obl\u00edben\u00e9 a z\u00e1loha...',
      'Save Archive for Offline Reading': 'Ulo\u017eit archiv pro \u010dten\u00ed offline', 'Save Offline': 'Ulo\u017eit offline',
      'Appearance & Color Palette...': 'Vzhled a barevn\u00e1 paleta...',
      'Book Reader': '\u010cte\u010dka knih', 'Listening Room': 'Poslechov\u00e1 m\u00edstnost',
      'Open Story Crossroads': 'Otev\u0159\u00edt Story Crossroads',
      'Find Dossiers & Guides...': 'Hledat spisy a pr\u016fvodce...',
      'Install App Guide': 'N\u00e1vod k instalaci', 'Install': 'Instalovat',
      'Universal World-Building Guides': 'Pr\u016fvodci sv\u011btotvorbou'
    },
    'la': {
      'File': 'Scapus', 'Library': 'Bibliotheca', 'Catalog': 'Index', 'Music': 'Musica',
      'Edit': 'Recensere', 'View': 'Species', 'Appearance': 'Species', 'Go': 'Ire',
      'Reading': 'Lectio', 'Playback': 'Auditio', 'Companion': 'Socia', 'Tools': 'Instrumenta',
      'Settings': 'Placita', 'Window': 'Fenestra', 'Help': 'Auxilium',
      'Home': 'Domus', 'Browse': 'Lustrare', 'Story Routes': 'Viae fabularum', 'Playlists': 'Ordines',
      'Insights': 'Summae', 'Offline': 'Sine nexu', 'Reading & Appearance': 'Lectio et species',
      'Comfort': 'Commoditas', 'Find': 'Quaerere', 'Saved': 'Servata', 'About': 'De opere',
      'Artwork': 'Imagines', 'Companion Apps': 'Instrumenta socia', 'My Collection': 'Collectio mea',
      'Share': 'Partiri', 'Display': 'Ostentus', 'Now Playing': 'Nunc canitur', 'Controls': 'Moderamina',
      'Lyrics & Sound': 'Verba et sonus', 'Story World': 'Orbis fabularum', 'Find & Legal': 'Inquisitio et nota',
      'Archive': 'Tabularium', 'Collections': 'Collectiones', 'Actions': 'Actiones',
      'Bookshelf': 'Pluteus', 'Chapters': 'Capita', 'Show or Hide Chapters': 'Ostendere vel celare capita',
      'Story Arcs': 'Cursus fabularum', 'Overview': 'Conspectus', 'Current Book Overview': 'Conspectus libri',
      'Library Totals': 'Summae bibliothecae', 'Totals': 'Summae',
      'Saved Offline Books': 'Libri sine nexu servati', 'Saved Books': 'Libri servati',
      'Switch Book Pages or Vertical Scroll': 'Mutare paginas vel volumen', 'Book Pages': 'Paginae',
      'Text Size & Color Theme': 'Magnitudo litterarum et colores', 'Full-Screen Window': 'Plenum album', 'Full Screen': 'Plenum',
      'Search Inside This Book': 'Quaerere in hoc libro', 'Search Book': 'Quaerere',
      'Bookmarks': 'Signacula', 'Bookmarks & Notes': 'Signacula et adnotationes',
      'Highlights & Notes': 'Notae et lumina', 'Notes': 'Adnotationes',
      'Reading Journal': 'Commentarii lectionis', 'Journal': 'Commentarii',
      'About RaggieSoft Book Reader': 'De lectore librorum', 'All Books': 'Omnes libri',
      'Story Crossroads Shelf': 'Pluteus Story Crossroads', 'Crossroads': 'Crossroads',
      'The Great Beyond Shelf': 'Pluteus The Great Beyond', 'Great Beyond': 'Great Beyond',
      'Table of Illustrations': 'Index imaginum', 'Illustrations': 'Imagines',
      'Open The Listening Room': 'Aperire The Listening Room', 'Open RaggieSoft Backstage': 'Aperire RaggieSoft Backstage',
      'Reading Comfort Guide': 'Ratio commodae lectionis', 'Comfort Guide': 'Commoditas',
      'About Ocean View Archives': 'De Ocean View Archives',
      'Browse Albums': 'Lustrare alba musica', 'Albums': 'Alba',
      'Story & Custom Playlists': 'Ordines fabularum et proprii',
      'The Listening Room Radio': 'Radiophonia Listening Room', 'Radio': 'Radiophonia',
      'Saved Offline Music...': 'Musica sine nexu servata...',
      'Favorite Songs & Albums...': 'Carmina et alba dilecta...', 'Favorites': 'Dilecta',
      'Album Add-Ons...': 'Additamenta alborum...', 'Add-Ons': 'Additamenta',
      'Backup & Restore Collection...': 'Servare et restituere...', 'Backup': 'Tutela',
      'Share Page or Song Link...': 'Partiri vinculum...',
      'Listening Stage (Full Screen)': 'Scaena auditionis', 'Stage': 'Scaena',
      'Color Theme & Preferences': 'Colores et placita',
      'Play or Pause': 'Canere vel sistere', 'Play/Pause': 'Canere/Sistere',
      'Previous Song': 'Carmen prius', 'Previous': 'Prius',
      'Next Song': 'Carmen proximum', 'Next': 'Proximum',
      'Sing-Along Lyrics & Queue': 'Verba carminis et ordo', 'Lyrics': 'Verba',
      'Switch Sound Preset': 'Mutare habitum soni', 'Sound': 'Sonus',
      'Switch Audio Streaming Quality': 'Mutare gradum soni', 'Quality': 'Gradus',
      'Cycle Sleep Timer': 'Horologium quietis', 'Sleep Timer': 'Quies',
      'Open RaggieSoft Book Reader': 'Aperire RaggieSoft Book Reader', 'Books': 'Libri',
      'Behind the Music & Process': 'Post scaenam musicae', 'Behind Music': 'Post scaenam',
      'Search Songs & Albums...': 'Quaerere carmina et alba...', 'Search': 'Quaerere',
      'Privacy & Offline Storage': 'Secretum et memoria localis', 'Privacy': 'Secretum',
      'About & Work of Fiction Notice': 'De opere et nota fabulae fictae',
      'Archive Home': 'Domus tabularii', 'Story Arc Playlists': 'Ordines cursuum fabularum',
      'Saved Favorites & Backup...': 'Dilecta et tutela...',
      'Save Archive for Offline Reading': 'Servare tabularium sine nexu', 'Save Offline': 'Servare',
      'Appearance & Color Palette...': 'Species et colores...',
      'Book Reader': 'Lector librorum', 'Listening Room': 'Auditorium',
      'Open Story Crossroads': 'Aperire Story Crossroads',
      'Find Dossiers & Guides...': 'Quaerere commentarios...',
      'Install App Guide': 'Ratio instituendi', 'Install': 'Instituere',
      'Universal World-Building Guides': 'Commentarii orbium fictorum'
    }
  };

  /**
   * --------------------------------------------------------------------------
   * SECTION 2: GEOMETRIC VECTOR SVG ICON ATLAS (ZERO SPARKLE / ZERO AI GLYPHS!)
   * --------------------------------------------------------------------------
   * Teaching note: Inline `<svg>` elements using `stroke="currentColor"` scale
   * crisply to any pixel size (`16px` menus, `18px` toolbars, `24px` expanded
   * ribbons) and automatically inherit Dark, Light, Sepia, and High-Contrast
   * button text colors with zero network requests!
   */
  var ICON_PATHS = {
    'new-file': '<path d="M4 2h6l4 4v12H4z"/><path d="M10 2v4h4"/><path d="M9 9v5M6.5 11.5h5"/>',
    'wizard-compass': '<circle cx="9" cy="9" r="6.8"/><polygon points="12.2,5.8 10.1,10.1 5.8,12.2 7.9,7.9" fill="currentColor" fill-opacity="0.22"/>',
    'open-folder': '<path d="M2 5h4.5l1.6 1.8H16l-1.2 8.2H2z"/>',
    'save-disk': '<path d="M3 2.5h9.5l3 3V15.5H3z"/><rect x="5.5" y="2.6" width="5.2" height="3.6"/><rect x="5" y="9.5" width="8" height="5.8"/>',
    'undo': '<path d="M4 7.5a5.5 5.5 0 1 1 1.6 5.2"/><path d="M3.2 4.2v3.6h3.6"/>',
    'redo': '<path d="M14 7.5a5.5 5.5 0 1 0-1.6 5.2"/><path d="M14.8 4.2v3.6h-3.6"/>',
    'search': '<circle cx="7.6" cy="7.6" r="4.8"/><path d="M11.2 11.2L15.6 15.6"/>',
    'copy': '<rect x="6" y="5.5" width="8.5" height="9.5" rx="1.2"/><path d="M3.5 12V3h8.5"/>',
    'trash': '<path d="M3 4.8h12M6.5 2.8h5"/><rect x="4.6" y="4.8" width="8.8" height="10.2" rx="1"/><path d="M7.6 7.5v5M10.4 7.5v5"/>',
    'move-up': '<path d="M9 15V3.5M4.8 7.6L9 3.4l4.2 4.2"/>',
    'move-down': '<path d="M9 3v11.5M4.8 10.4L9 14.6l4.2-4.2"/>',
    'plus-add': '<rect x="2.5" y="2.5" width="13" height="13" rx="3"/><path d="M9 5.5v7M5.5 9h7"/>',
    'folder-add': '<path d="M2 4.5h4.4L8 6.2h8v8.8H2z"/><path d="M9 8.2v4.6M6.7 10.5h4.6"/>',
    'edit-pencil': '<polygon points="12.2,2.8 15.2,5.8 6.8,14.2 3.4,14.6"/><path d="M3 16h12"/>',
    'play-build': '<polygon points="4.5,3 14.8,9 4.5,15" fill="currentColor"/>',
    'check-shield': '<path d="M9 2.2l5.8 2.2-.8 6.4L9 15.8 4 10.8 3.2 4.4z"/><path d="M6.3 9.1l2 2.1 3.7-4.2"/>',
    'a11y-vpat': '<circle cx="9" cy="9" r="6.8"/><circle cx="9" cy="5.2" r="1" fill="currentColor"/><path d="M5.2 7.6h7.6M9 7.6v3.6M9 11.2l-2.2 2.8M9 11.2l2.2 2.8"/>',
    'cert-sign': '<circle cx="9" cy="6.8" r="4.3"/><path d="M7 10.8L5.8 15.8M11 10.8l1.2 5"/><path d="M7.2 6.8l1.4 1.4 2.5-2.6"/>',
    'terminal': '<rect x="2.2" y="3.2" width="13.6" height="11.6" rx="2"/><path d="M5 6.8L7.8 9 5 11.2M9.2 11.4h3.5"/>',
    'gear': '<circle cx="9" cy="9" r="3.2"/><path d="M9 2.2v2M9 13.8v2M2.2 9h2M13.8 9h2M4.2 4.2l1.4 1.4M12.4 12.4l1.4 1.4M13.8 4.2l-1.4 1.4M5.6 12.4l-1.4 1.4"/>',
    'help': '<circle cx="9" cy="9" r="6.8"/><path d="M6.8 6.8a2.3 2.3 0 1 1 3 2.2c-.6.3-.8.7-.8 1.4"/><circle cx="9" cy="12.8" r="0.8" fill="currentColor"/>',
    'ui-layout': '<rect x="2.2" y="2.8" width="13.6" height="12.4" rx="2"/><path d="M2.2 6.4h13.6M6.8 6.4v8.8"/>',
    'focus-maximize': '<path d="M2.8 6.4V2.8h3.6M11.6 2.8h3.6v3.6M2.8 11.6v3.6h3.6M15.2 11.6v3.6h-3.6"/>',
    'sidebar': '<rect x="2.2" y="3" width="13.6" height="12" rx="2"/><path d="M6.6 3v12"/>',
    'home': '<path d="M2.2 8.6L9 2.8l6.8 5.8"/><path d="M4.4 8v7h9.2V8"/><rect x="7.6" y="10.8" width="2.8" height="4.2"/>',
    'bookmark': '<polygon points="4.6,2.5 13.4,2.5 13.4,15.5 9,12 4.6,15.5"/>',
    'package-cube': '<polygon points="9,2.2 15,5.5 15,12.5 9,15.8 3,12.5 3,5.5"/><path d="M3 5.5L9 9l6-3.5M9 9v6.8"/>',
    'merge-module': '<rect x="2.6" y="2.8" width="6.8" height="6.8" rx="1"/><rect x="8.6" y="8.4" width="6.8" height="6.8" rx="1"/>',
    'patch-delta': '<polygon points="7.4,3 13.2,14.8 2,14.8"/><path d="M11.6 5.8h4.2M14 3.8l1.8 2-1.8 2"/>',
    'sql-prism': '<polygon points="7.2,2.6 12.6,14.8 2.2,14.8"/><path d="M10.4 8l5.2-2.4M10.8 9.4h4.8M11.2 10.8l4.4 2.4"/>',
    'dialog-window': '<rect x="2.2" y="3" width="13.6" height="12" rx="1.8"/><path d="M2.2 6.2h13.6"/><rect x="10" y="11.2" width="3.8" height="2"/>',
    'script-braces': '<path d="M6.4 3H4.8v4.6L3 9l1.8 1.4V15h1.6M11.6 3h1.6v4.6L15 9l-1.8 1.4V15h-1.6"/>',
    'book-open': '<path d="M2.2 3.6h6.8v11.2H2.2zM9 3.6h6.8v11.2H9z"/><path d="M4.2 6.6h3M10.8 6.6h3M4.2 9.4h3M10.8 9.4h3"/>',
    'audio-waveform': '<path d="M3 7v4M6 4.2v9.6M9 2.2v13.6M12 4.8v8.4M15 7.2v3.6"/>',
    'scorm-slide': '<rect x="2.4" y="3" width="13.2" height="9.4" rx="1.2"/><path d="M9 12.4v3M5.8 15.4h6.4"/><polygon points="7.6,5.4 11.4,7.7 7.6,10"/>',
    'pdf-tagged': '<rect x="3.2" y="2.2" width="11.6" height="13.6" rx="1.2"/><path d="M5.6 5.8h6.8M5.6 9h5.8M5.6 12.2h4.4"/>',
    'globe': '<circle cx="9" cy="9" r="6.6"/><ellipse cx="9" cy="9" rx="3" ry="6.6"/><path d="M2.6 9h12.8"/>',
    'rocket': '<polygon points="9,2.4 14.8,14.2 9,11.4 3.2,14.2"/>',
    'cd-disc': '<circle cx="9" cy="9" r="6.6"/><circle cx="9" cy="9" r="2"/>',
    'artists-group': '<circle cx="6.6" cy="6.2" r="2.5"/><path d="M2.4 14.6c0-2.4 1.9-4.2 4.2-4.2s4.2 1.8 4.2 4.2"/><circle cx="12.4" cy="6.8" r="2"/><path d="M11.3 10.9c2 0 3.7 1.4 3.7 3.7"/>',
    'signpost': '<path d="M9 2.2v13.6"/><polygon points="4.6,3.8 13,3.8 14.8,5.5 13,7.2 4.6,7.2"/><polygon points="13.4,8.6 5,8.6 3.2,10.3 5,12 13.4,12"/>',
    'font-aa': '<path d="M3.2 14.2L6.8 4.2l3.6 10M4.5 11h4.6M12.2 8.2v6M12.2 11.2a2.2 2.2 0 1 1 2.8 2.2"/>',
    'moon-theme': '<path d="M13.6 11.6A5.8 5.8 0 0 1 6.4 4.4a5.8 5.8 0 1 0 7.2 7.2z"/>',
    'download': '<path d="M9 3v8.5M5.6 8.4L9 11.8l3.4-3.4M3.4 14.8h11.2"/>',
    'download-offline': '<path d="M9 3v8.5M5.6 8.4L9 11.8l3.4-3.4M3.4 14.8h11.2"/>',
    'bars-menu': '<path d="M3 5h12M3 9h12M3 13h12"/>',
    'close-x': '<path d="M4.2 4.2l9.6 9.6M13.8 4.2l-9.6 9.6"/>'
  };

  function renderIconSvg(iconId, sizePx) {
    var sz = sizePx || 16;
    var markup = ICON_PATHS[iconId] || ICON_PATHS['ui-layout'];
    return (
      '<svg class="rs-shell-svg" width="' + sz + '" height="' + sz +
      '" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.65" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      markup + '</svg>'
    );
  }

  function escapeHtml(raw) {
    return String(raw == null ? '' : raw)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * --------------------------------------------------------------------------
   * SECTION 3: CROSS-SUBDOMAIN, LOCALSTORAGE, BROADCASTCHANNEL & WEBVIEW2 SYNC
   * --------------------------------------------------------------------------
   */
  function createDefaultPrefs() {
    return {
      schemaVersion: 2,
      suiteDefaultUiMode: 'workstation_classic',
      consumerDefaultUiMode: 'workstation_classic',
      ribbonExpanded: false,
      ribbonShowMenuBar: false,
      toolbarDensity: 'comfortable',
      perToolOverrides: {}
    };
  }

  function normalizePrefs(raw) {
    var base = createDefaultPrefs();
    if (!raw || typeof raw !== 'object') return base;
    if (VALID_MODES.indexOf(raw.suiteDefaultUiMode) !== -1) {
      base.suiteDefaultUiMode = raw.suiteDefaultUiMode;
    }
    if (VALID_MODES.indexOf(raw.consumerDefaultUiMode) !== -1) {
      base.consumerDefaultUiMode = raw.consumerDefaultUiMode;
    }
    base.ribbonExpanded = Boolean(raw.ribbonExpanded);
    base.ribbonShowMenuBar = Boolean(raw.ribbonShowMenuBar);
    if (typeof raw.toolbarDensity === 'string' && raw.toolbarDensity) {
      base.toolbarDensity = raw.toolbarDensity;
    }
    if (raw.perToolOverrides && typeof raw.perToolOverrides === 'object') {
      var keys = Object.keys(raw.perToolOverrides);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        var v = raw.perToolOverrides[k];
        if (v === 'inherit' || VALID_MODES.indexOf(v) !== -1) {
          base.perToolOverrides[k] = v;
        }
      }
    }
    return base;
  }

  function readCookieJson() {
    try {
      if (typeof document === 'undefined' || !document.cookie) return null;
      var parts = document.cookie.split(';');
      for (var i = 0; i < parts.length; i++) {
        var item = parts[i].trim();
        if (item.indexOf(COOKIE_NAME + '=') === 0) {
          var decoded = decodeURIComponent(item.slice(COOKIE_NAME.length + 1));
          return JSON.parse(decoded);
        }
      }
    } catch (_err) {
      return null;
    }
    return null;
  }

  function writeCookieJson(prefs) {
    try {
      if (typeof document === 'undefined' || typeof location === 'undefined') return;
      var encoded = encodeURIComponent(JSON.stringify(prefs));
      var host = String(location.hostname || '').toLowerCase();
      var domainAttr = '';
      if (host === 'raggiesoft.com' || host.slice(-15) === '.raggiesoft.com') {
        domainAttr = '; Domain=.raggiesoft.com';
      }
      var secureAttr = location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = COOKIE_NAME + '=' + encoded + '; Path=/; Max-Age=31536000; SameSite=Lax' + domainAttr + secureAttr;
    } catch (_err) {
      /* Ignore storage quota or sandboxed iframe restrictions cleanly */
    }
  }

  function loadPrefs() {
    var fromLocal = null;
    try {
      if (typeof localStorage !== 'undefined') {
        var s = localStorage.getItem(STORAGE_KEY);
        if (s) fromLocal = JSON.parse(s);
      }
    } catch (_err) {
      fromLocal = null;
    }
    var fromCookie = readCookieJson();
    return normalizePrefs(fromLocal || fromCookie);
  }

  var syncChannel = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      syncChannel = new BroadcastChannel('rs-ui-shell-sync');
    }
  } catch (_err) {
    syncChannel = null;
  }

  var mountedShells = [];

  function saveAndBroadcastPrefs(prefs, notifyWebViewHost) {
    var clean = normalizePrefs(prefs);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      }
    } catch (_err) { /* ignore */ }
    writeCookieJson(clean);

    if (syncChannel) {
      try { syncChannel.postMessage({ type: 'prefs-updated', prefs: clean }); } catch (_e) { /* ignore */ }
    }
    if (notifyWebViewHost !== false &&
        typeof window !== 'undefined' &&
        window.chrome &&
        window.chrome.webview &&
        typeof window.chrome.webview.postMessage === 'function') {
      try {
        window.chrome.webview.postMessage({
          type: 'rs-ui-shell:save-prefs',
          prefs: clean
        });
      } catch (_e) { /* ignore */ }
    }

    for (var i = 0; i < mountedShells.length; i++) {
      mountedShells[i]._onExternalPrefsUpdated(clean);
    }
  }

  if (syncChannel) {
    syncChannel.onmessage = function (ev) {
      if (ev && ev.data && ev.data.type === 'prefs-updated' && ev.data.prefs) {
        var clean = normalizePrefs(ev.data.prefs);
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
          }
        } catch (_e) { /* ignore */ }
        for (var i = 0; i < mountedShells.length; i++) {
          mountedShells[i]._onExternalPrefsUpdated(clean);
        }
      }
    };
  }

  /* Listen for live network-wide 9-language switches (`rs:locale-change` from `raggiesoft-network.js` / `raggiesoft-settings.js`)! */
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('rs:locale-change', function () {
      for (var i = 0; i < mountedShells.length; i++) {
        if (mountedShells[i]._config.family !== 'studio') {
          mountedShells[i].render();
        }
      }
    });
  }

  /* Listen for live Windows `HWND_BROADCAST` updates forwarded from C++20/WPF `WebView2`! */
  if (typeof window !== 'undefined' &&
      window.chrome &&
      window.chrome.webview &&
      typeof window.chrome.webview.addEventListener === 'function') {
    window.chrome.webview.addEventListener('message', function (ev) {
      var data = ev && ev.data;
      if (typeof data === 'string') {
        try { data = JSON.parse(data); } catch (_e) { return; }
      }
      if (data && data.type === 'rs-ui-shell:prefs-updated' && data.prefs) {
        var clean = normalizePrefs(data.prefs);
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
          }
        } catch (_e) { /* ignore */ }
        for (var i = 0; i < mountedShells.length; i++) {
          mountedShells[i]._onExternalPrefsUpdated(clean);
        }
      } else if (data && data.type === 'rs-settings:prefs-updated' && data.prefs && data.prefs.general && data.prefs.general.locale) {
        setConsumerLocale(data.prefs.general.locale, { notifyNativeHost: false });
      }
    });
  }

  function resolveEffectiveMode(prefs, appSlug, family, fallbackMode) {
    var override = prefs.perToolOverrides && prefs.perToolOverrides[appSlug];
    if (override && override !== 'inherit' && VALID_MODES.indexOf(override) !== -1) {
      return override;
    }
    if (family === 'consumer') {
      return prefs.consumerDefaultUiMode || fallbackMode || 'workstation_classic';
    }
    return prefs.suiteDefaultUiMode || fallbackMode || 'workstation_classic';
  }

  /**
   * Canonical Cross-Platform Menu Bar Ordering (Apple HIG + Microsoft Windows UX +
   * Linux GNOME/KDE HIG + IBM SAA/CUA):
   *   10 : File
   *   12 : Library / Catalog / Music (primary leftmost menu in zero-jargon consumer apps)
   *   20 : Edit
   *   25 : Selection
   *   30 : View (Appearance aliases into View; always before domain/Tools/Window/Help!)
   *   40 : Go / Navigate
   *   50 : Application-specific domain menus (preserved in declaration order)
   *   70 : Tools / Terminal / Extensions / Editions
   *   80 : Settings / Options / Preferences
   *   90 : Window / Windows
   *  100 : Help (STRICTLY RIGHTMOST — nothing may ever render after Help!)
   */
  function canonicalMenuOrderRank(rawTitle) {
    var clean = String(rawTitle || '').replace(/&/g, '').trim().toLowerCase();
    if (clean === 'file') return 10;
    if (clean === 'library' || clean === 'catalog' || clean === 'music') return 12;
    if (clean === 'edit') return 20;
    if (clean === 'selection') return 25;
    if (clean === 'view' || clean === 'appearance') return 30;
    if (clean === 'go' || clean === 'navigate') return 40;
    if (clean === 'tools' || clean === 'terminal' || clean === 'extensions' || clean === 'editions') return 70;
    if (clean === 'settings' || clean === 'options' || clean === 'preferences') return 80;
    if (clean === 'window' || clean === 'windows') return 90;
    if (clean === 'help') return 100;
    return 50;
  }

  function buildCanonicalMenuGroups(commands) {
    var groups = [];
    var map = {};
    var cmds = Array.isArray(commands) ? commands : [];
    for (var i = 0; i < cmds.length; i++) {
      var c = cmds[i];
      if (!c || !c.menu) continue;
      var rawMenu = String(c.menu).trim();
      var lower = rawMenu.replace(/&/g, '').trim().toLowerCase();
      /* Consolidate `Appearance` into standard `View` so View is never duplicated or displaced */
      var normalizedTitle = lower === 'appearance' ? 'View' : rawMenu;
      var key = normalizedTitle.replace(/&/g, '').trim().toLowerCase();
      if (!map[key]) {
        map[key] = { title: normalizedTitle, items: [], _seq: groups.length };
        groups.push(map[key]);
      }
      map[key].items.push(c);
    }
    if (!map.view) {
      map.view = { title: 'View', items: [], _seq: groups.length };
      groups.push(map.view);
    }
    groups.sort(function (a, b) {
      var ra = canonicalMenuOrderRank(a.title);
      var rb = canonicalMenuOrderRank(b.title);
      if (ra !== rb) return ra - rb;
      return a._seq - b._seq;
    });
    for (var g = 0; g < groups.length; g++) {
      delete groups[g]._seq;
    }
    return groups;
  }

  /**
   * --------------------------------------------------------------------------
   * SECTION 4: `<rs-ui-shell>` CUSTOM ELEMENT IMPLEMENTATION
   * --------------------------------------------------------------------------
   */
  function initShellElementClass() {
    if (typeof HTMLElement === 'undefined' || typeof customElements === 'undefined') {
      return;
    }
    if (customElements.get('rs-ui-shell')) {
      return;
    }

    class RaggieSoftUiShellElement extends HTMLElement {
      constructor() {
        super();
        this._config = {
          appSlug: 'raggiesoft-app',
          appName: 'RaggieSoft',
          family: 'consumer',
          brandHref: '',
          brandIcon: 'ui-layout',
          allowFocus: true,
          defaultMode: 'workstation_classic',
          commands: [],
          views: [],
          onCommand: null,
          onModeChange: null
        };
        this._prefs = loadPrefs();
        this._activeRibbonTab = '';
        this._openMenuIdx = -1;
        this._openSplitId = '';
        this._langMenuOpen = false;
        this._mobileDrawerOpen = false;
        this._focusMode = false;
        this._jumpFilter = '';
        this._jumpActiveIdx = 0;
        this._boundDocClick = this._handleDocumentClick.bind(this);
        this._boundKeyDown = this._handleGlobalKeyDown.bind(this);
      }

      connectedCallback() {
        if (mountedShells.indexOf(this) === -1) {
          mountedShells.push(this);
        }
        this._readAttributesAndInlineJson();
        document.addEventListener('click', this._boundDocClick);
        document.addEventListener('keydown', this._boundKeyDown);
        this.render();

        /* Request authoritative desktop `ui-preferences.json` if inside `WebView2` */
        if (window.chrome && window.chrome.webview && typeof window.chrome.webview.postMessage === 'function') {
          try { window.chrome.webview.postMessage({ type: 'rs-ui-shell:request-prefs' }); } catch (_e) { /* ignore */ }
        }
      }

      disconnectedCallback() {
        var idx = mountedShells.indexOf(this);
        if (idx !== -1) mountedShells.splice(idx, 1);
        document.removeEventListener('click', this._boundDocClick);
        document.removeEventListener('keydown', this._boundKeyDown);
      }

      _readAttributesAndInlineJson() {
        if (this.hasAttribute('app-slug')) this._config.appSlug = this.getAttribute('app-slug') || 'raggiesoft-app';
        if (this.hasAttribute('app-name')) this._config.appName = this.getAttribute('app-name') || 'RaggieSoft';
        if (this.hasAttribute('family')) {
          this._config.family = this.getAttribute('family') === 'studio' ? 'studio' : 'consumer';
        }
        if (this.hasAttribute('brand-href')) this._config.brandHref = this.getAttribute('brand-href') || '';
        if (this.hasAttribute('brand-icon')) this._config.brandIcon = this.getAttribute('brand-icon') || 'ui-layout';
        if (this.hasAttribute('allow-focus')) this._config.allowFocus = this.getAttribute('allow-focus') !== 'false';
        if (this.hasAttribute('default-mode')) {
          var dm = this.getAttribute('default-mode') || '';
          if (VALID_MODES.indexOf(dm) !== -1) this._config.defaultMode = dm;
        }

        /* Read optional `<script type="application/json" data-rs-shell-config>` before first render */
        var cfgScript = this.querySelector('script[data-rs-shell-config]');
        if (cfgScript && cfgScript.textContent) {
          try {
            var parsed = JSON.parse(cfgScript.textContent);
            if (Array.isArray(parsed.commands)) this._config.commands = parsed.commands;
            if (Array.isArray(parsed.views)) this._config.views = parsed.views;
            if (parsed.appSlug) this._config.appSlug = parsed.appSlug;
            if (parsed.appName) this._config.appName = parsed.appName;
            if (parsed.family) this._config.family = parsed.family === 'studio' ? 'studio' : 'consumer';
            if (parsed.brandHref != null) this._config.brandHref = parsed.brandHref;
            if (parsed.brandIcon) this._config.brandIcon = parsed.brandIcon;
          } catch (_err) { /* ignore malformed inline config */ }
          cfgScript.remove();
        }
      }

      setConfig(partial) {
        if (!partial || typeof partial !== 'object') return;
        var keys = Object.keys(partial);
        for (var i = 0; i < keys.length; i++) {
          this._config[keys[i]] = partial[keys[i]];
        }
        this._prefs = loadPrefs();
        this.render();
      }

      /**
       * Marks a single navigation command (`cmd.id === activeId`) as the active
       * current-page route (`cmd.active = true`, `aria-current="page"`) and re-renders
       * the toolbar/menu chrome cleanly without reloading the page or audio stream.
       */
      setActiveCommand(activeId) {
        var targetId = String(activeId || '');
        var cmds = this._config.commands || [];
        var changed = false;
        for (var i = 0; i < cmds.length; i++) {
          var nextActive = Boolean(targetId && cmds[i].id === targetId);
          if (Boolean(cmds[i].active) !== nextActive) {
            cmds[i].active = nextActive;
            changed = true;
          }
        }
        if (changed) {
          this.render();
        }
      }

      getActiveMode() {
        return resolveEffectiveMode(
          this._prefs,
          this._config.appSlug,
          this._config.family,
          this._config.defaultMode
        );
      }

      setMode(modeSlug, options) {
        if (VALID_MODES.indexOf(modeSlug) === -1) return;
        var opts = options || {};
        var prefs = loadPrefs();
        if (typeof opts.ribbonExpanded === 'boolean') prefs.ribbonExpanded = opts.ribbonExpanded;
        if (typeof opts.ribbonShowMenuBar === 'boolean') prefs.ribbonShowMenuBar = opts.ribbonShowMenuBar;

        if (opts.applyAcrossPortfolio) {
          if (this._config.family === 'consumer') {
            prefs.consumerDefaultUiMode = modeSlug;
          } else {
            prefs.suiteDefaultUiMode = modeSlug;
          }
          prefs.perToolOverrides[this._config.appSlug] = 'inherit';
        } else {
          prefs.perToolOverrides[this._config.appSlug] = modeSlug;
        }
        this._focusMode = false;
        document.documentElement.removeAttribute('data-rs-shell-focus');
        saveAndBroadcastPrefs(prefs, true);
      }

      setFocusMode(enabled) {
        if (!this._config.allowFocus) return;
        this._focusMode = Boolean(enabled);
        if (this._focusMode) {
          document.documentElement.setAttribute('data-rs-shell-focus', 'true');
        } else {
          document.documentElement.removeAttribute('data-rs-shell-focus');
        }
        if (window.chrome && window.chrome.webview && typeof window.chrome.webview.postMessage === 'function') {
          try {
            window.chrome.webview.postMessage({
              type: 'rs-ui-shell:focus-mode',
              enabled: this._focusMode
            });
          } catch (_e) { /* ignore */ }
        }
        this.render();
      }

      _onExternalPrefsUpdated(cleanPrefs) {
        this._prefs = cleanPrefs;
        this.render();
        var detail = {
          mode: this.getActiveMode(),
          ribbonExpanded: this._prefs.ribbonExpanded,
          ribbonShowMenuBar: this._prefs.ribbonShowMenuBar,
          family: this._config.family
        };
        if (typeof this._config.onModeChange === 'function') {
          this._config.onModeChange(detail);
        }
        this.dispatchEvent(new CustomEvent('rs-shell-mode-change', { bubbles: true, detail: detail }));
      }

      _locale() {
        if (this._config.family === 'studio') return 'en-us';
        return detectConsumerLocale();
      }

      _tr(rawText) {
        var str = String(rawText == null ? '' : rawText);
        if (!str || this._config.family === 'studio') return str;
        var loc = this._locale();
        if (loc === 'en-us') return str;
        var dict = CONSUMER_PHRASE_I18N[loc];
        if (dict && dict[str]) return dict[str];
        return str;
      }

      _cmdText(cmd, field) {
        if (!cmd) return '';
        var loc = this._locale();
        if (this._config.family !== 'studio' && cmd.i18n && cmd.i18n[loc] && cmd.i18n[loc][field]) {
          return String(cmd.i18n[loc][field]);
        }
        return this._tr(cmd[field] || '');
      }

      _copy() {
        if (this._config.family === 'studio') {
          var st = COPY_BY_FAMILY.studio;
          return {
            uiPillLabel: st.uiPillLabel,
            uiPillTitle: st.uiPillTitle,
            viewMenuUiSubmenu: st.viewMenuUiSubmenu,
            chooserTitle: st.chooserTitle,
            chooserSubtitle: st.chooserSubtitle,
            searchPlaceholder: st.searchPlaceholder,
            quickJumpTitle: st.quickJumpTitle,
            shortcutBadge: st.shortcutBadge,
            focusMenuLabel: st.focusMenuLabel,
            focusExitLabel: st.focusExitLabel,
            ribbonExpandLabel: st.ribbonExpandLabel,
            ribbonCompactLabel: st.ribbonCompactLabel,
            chkExpandedLabel: st.chkExpandedLabel,
            chkShowMenuLabel: st.chkShowMenuLabel,
            applyAppPrefix: st.applyAppPrefix,
            applyAllLabel: st.applyAllLabel,
            cancelLabel: 'Cancel',
            actionsLabel: 'Actions',
            toggleMenuLabel: 'Toggle Menu',
            closeLabel: 'Close',
            noMatchesLabel: 'No matching items.',
            moreOptionsPrefix: 'More options for ',
            modes: st.modes
          };
        }
        var base = COPY_BY_FAMILY.consumer;
        var loc = this._locale();
        var ov = CONSUMER_COPY_I18N[loc];
        if (!ov) return base;
        var merged = {};
        var bKeys = Object.keys(base);
        for (var i = 0; i < bKeys.length; i++) {
          var k = bKeys[i];
          merged[k] = ov[k] != null ? ov[k] : base[k];
        }
        merged.modes = ov.modes || base.modes;
        return merged;
      }

      _buildMenus() {
        return buildCanonicalMenuGroups(this._config.commands || []);
      }

      _buildRibbonTabs() {
        var tabs = [];
        var seen = {};
        var cmds = this._config.commands || [];
        for (var i = 0; i < cmds.length; i++) {
          var t = cmds[i].ribbonTab;
          if (!t) continue;
          var k = t.toLowerCase();
          if (!seen[k]) {
            seen[k] = true;
            tabs.push(t);
          }
        }
        if (tabs.length === 0) tabs.push('Home');
        return tabs;
      }

      _supportsLanguageSwitcher() {
        return this._config.family !== 'studio' && !isEnglishOnlyHost();
      }

      _renderLanguagePillHtml(copy) {
        if (!this._supportsLanguageSwitcher()) return '';
        var curLoc = this._locale();
        var activeOpt = findConsumerLocaleOption(curLoc);
        var langWord = copy.languageLabel || 'Language';
        var chooseWord = copy.chooseLanguageLabel || 'Choose Language';
        var tip = langWord + ': ' + activeOpt.label;

        var html = '<div class="rs-shell-lang-wrap" data-no-ui-i18n="true">';
        html += '<button type="button" class="rs-shell-ui-pill" data-rs-toggle-lang="true" aria-haspopup="menu" aria-expanded="' + (this._langMenuOpen ? 'true' : 'false') + '" title="' + escapeHtml(tip) + '" aria-label="' + escapeHtml(tip) + '">';
        html += renderConsumerFlagSvg(activeOpt.code) + '<span>' + escapeHtml(activeOpt.shortBadge) + ' &#9662;</span></button>';
        html += '<div class="rs-shell-menu-popup rs-shell-menu-popup--right" role="menu" aria-label="' + escapeHtml(chooseWord) + '"' + (this._langMenuOpen ? '' : ' hidden') + '>';
        html += '<div class="rs-shell-menu-header" role="presentation">' + escapeHtml(chooseWord) + '</div>';
        for (var i = 0; i < CONSUMER_LOCALE_OPTIONS.length; i++) {
          var opt = CONSUMER_LOCALE_OPTIONS[i];
          var isSel = opt.code === curLoc;
          var extraCls = opt.code === 'x-valdauran' ? ' notranslate' : '';
          var trAttr = opt.code === 'x-valdauran' ? ' translate="no"' : '';
          html += '<button type="button" class="rs-shell-menu-item' + extraCls + '" role="menuitemradio" aria-checked="' + (isSel ? 'true' : 'false') + '" lang="' + escapeHtml(opt.htmlLang) + '"' + trAttr + ' data-rs-cmd="__rs_lang__:' + escapeHtml(opt.code) + '">';
          html += '<span class="rs-shell-menu-item-left">' + renderConsumerFlagSvg(opt.code) + '<span>' + escapeHtml(opt.label) + '</span></span>';
          html += '<span class="rs-shell-lang-badge">' + (isSel ? '&#10003;' : escapeHtml(opt.shortBadge)) + '</span></button>';
        }
        html += '</div></div>';
        return html;
      }

      _triggerCommand(cmd) {
        if (!cmd || cmd.disabled) return;
        this._openMenuIdx = -1;
        this._openSplitId = '';
        this._langMenuOpen = false;
        this._mobileDrawerOpen = false;
        this.render();

        if (typeof cmd.id === 'string' && cmd.id.indexOf('__rs_lang__:') === 0) {
          setConsumerLocale(cmd.id.slice(12));
          return;
        }

        if (cmd.id === '__rs_ui_chooser__') {
          this.openChooserModal();
          return;
        }
        if (cmd.id === '__rs_quick_jump__') {
          this.openQuickJumpModal();
          return;
        }
        if (cmd.id === '__rs_focus_toggle__') {
          this.setFocusMode(!this._focusMode);
          return;
        }
        if (cmd.id === '__rs_mode_classic__') {
          this.setMode('workstation_classic', {});
          return;
        }
        if (cmd.id === '__rs_mode_compact__') {
          this.setMode('fluent_compact', {});
          return;
        }
        if (cmd.id === '__rs_mode_ribbon__') {
          this.setMode('tabbed_ribbon', {});
          return;
        }

        if (typeof cmd.action === 'function') {
          cmd.action(cmd);
        }
        if (typeof this._config.onCommand === 'function') {
          this._config.onCommand(cmd);
        }
        var cmdEvent = new CustomEvent('rs-shell-command', {
          bubbles: true,
          cancelable: true,
          detail: cmd
        });
        this.dispatchEvent(cmdEvent);
        if (cmdEvent.defaultPrevented) {
          return;
        }

        /* Forward `F1` help requests to Windows `WebView2` native viewer if hosted in desktop app */
        if (cmd.nativeHelpTopic &&
            window.chrome &&
            window.chrome.webview &&
            typeof window.chrome.webview.postMessage === 'function') {
          try {
            window.chrome.webview.postMessage({
              type: 'rs-ui-shell:help',
              topic: cmd.nativeHelpTopic
            });
            return;
          } catch (_e) { /* ignore */ }
        }

        if (cmd.clickSelector) {
          var targetEl = document.querySelector(cmd.clickSelector);
          if (targetEl && typeof targetEl.click === 'function') {
            targetEl.click();
            return;
          }
        }
        if (cmd.href) {
          if (cmd.external) {
            window.open(cmd.href, '_blank', 'noopener,noreferrer');
          } else {
            window.location.href = cmd.href;
          }
        }
      }

      _findCommandById(id) {
        var cmds = this._config.commands || [];
        for (var i = 0; i < cmds.length; i++) {
          if (cmds[i].id === id) return cmds[i];
        }
        return null;
      }

      _renderCommandButton(cmd, opts) {
        var o = opts || {};
        var copy = this._copy();
        var isLarge = Boolean(o.largeRibbon);
        var isActive = Boolean(cmd.active);
        var isHighlighted = Boolean(cmd.primary || isActive);
        var showLabel = Boolean(o.showLabel || isLarge || isHighlighted);
        var lbl = this._cmdText(cmd, 'shortLabel') || this._cmdText(cmd, 'label') || '';
        var fullLbl = this._cmdText(cmd, 'label') || lbl;
        var iconSz = isLarge ? 22 : 16;
        var classes = ['rs-shell-btn'];
        if (isHighlighted) classes.push('rs-shell-btn--primary');
        if (isLarge) classes.push('rs-shell-btn--ribbon-large');
        var hasSplit = Array.isArray(cmd.splitIds) && cmd.splitIds.length > 0;
        if (hasSplit) classes.push('rs-shell-btn--has-split');

        var tip = this._cmdText(cmd, 'tooltip') || fullLbl || lbl;
        if (cmd.shortcut && tip.indexOf(cmd.shortcut) === -1) {
          tip += ' (' + cmd.shortcut + ')';
        }

        var html = '<span class="rs-shell-btn-group">';
        html += '<button type="button" class="' + classes.join(' ') + '" data-rs-cmd="' + escapeHtml(cmd.id) + '"';
        html += ' title="' + escapeHtml(tip) + '" aria-label="' + escapeHtml(tip) + '"';
        if (isActive) html += ' aria-current="page"';
        if (cmd.checked) html += ' aria-pressed="true"';
        if (cmd.disabled) html += ' disabled';
        html += '>';
        if (cmd.icon) html += renderIconSvg(cmd.icon, iconSz);
        if (showLabel && lbl) html += '<span>' + escapeHtml(lbl) + '</span>';
        html += '</button>';

        if (hasSplit) {
          var splitOpen = this._openSplitId === cmd.id;
          var arrCls = 'rs-shell-split-arrow' + (isHighlighted ? ' rs-shell-split-arrow--primary' : '');
          html += '<button type="button" class="' + arrCls + '" data-rs-split="' + escapeHtml(cmd.id) + '"';
          html += ' aria-label="' + escapeHtml((copy.moreOptionsPrefix || 'More options for ') + lbl) + '" aria-expanded="' + (splitOpen ? 'true' : 'false') + '">&#9662;</button>';
          html += '<div class="rs-shell-menu-popup" role="menu"' + (splitOpen ? '' : ' hidden') + '>';
          for (var s = 0; s < cmd.splitIds.length; s++) {
            var sub = this._findCommandById(cmd.splitIds[s]);
            if (!sub) continue;
            html += '<button type="button" class="rs-shell-menu-item" role="menuitem" data-rs-cmd="' + escapeHtml(sub.id) + '"' + (sub.disabled ? ' disabled' : '') + '>';
            html += '<span class="rs-shell-menu-item-left">' + (sub.icon ? renderIconSvg(sub.icon, 15) : '') + '<span>' + escapeHtml(this._cmdText(sub, 'label')) + '</span></span>';
            if (sub.shortcut) html += '<span class="rs-shell-menu-shortcut">' + escapeHtml(sub.shortcut) + '</span>';
            html += '</button>';
          }
          html += '</div>';
        }
        html += '</span>';
        return html;
      }

      _renderMenuBarRow(activeMode, copy) {
        var menus = this._buildMenus();
        var brandTag = this._config.brandHref
          ? '<a class="rs-shell-brand-badge" href="' + escapeHtml(this._config.brandHref) + '">' +
              renderIconSvg(this._config.brandIcon || 'ui-layout', 16) +
              '<span>' + escapeHtml(this._config.appName) + '</span></a>'
          : '<span class="rs-shell-brand-badge">' +
              renderIconSvg(this._config.brandIcon || 'ui-layout', 16) +
              '<span>' + escapeHtml(this._config.appName) + '</span></span>';

        var html = '<div class="rs-shell-menubar-row">';
        html += '<div class="rs-shell-menubar-left">' + brandTag;
        html += '<ul class="rs-shell-menubar" role="menubar" aria-label="' + escapeHtml(this._config.appName) + ' Menus">';

        for (var m = 0; m < menus.length; m++) {
          var grp = menus[m];
          var isOpen = this._openMenuIdx === m;
          html += '<li class="rs-shell-menu-wrap" role="none">';
          html += '<button type="button" class="rs-shell-menu-trigger" role="menuitem" aria-haspopup="true" aria-expanded="' + (isOpen ? 'true' : 'false') + '" data-rs-menu-idx="' + m + '">' + escapeHtml(this._tr(grp.title)) + '</button>';
          html += '<div class="rs-shell-menu-popup" role="menu"' + (isOpen ? '' : ' hidden') + '>';

          for (var i = 0; i < grp.items.length; i++) {
            var item = grp.items[i];
            if (item.separatorBefore && i > 0) html += '<div class="rs-shell-menu-sep" role="separator"></div>';
            html += '<button type="button" class="rs-shell-menu-item" role="menuitem" data-rs-cmd="' + escapeHtml(item.id) + '"' + (item.active ? ' aria-current="page"' : '') + (item.disabled ? ' disabled' : '') + '>';
            html += '<span class="rs-shell-menu-item-left">' +
              ((item.checked || item.active) ? '<span aria-hidden="true">&#10003;</span>' : (item.icon ? renderIconSvg(item.icon, 15) : '')) +
              '<span>' + escapeHtml(this._cmdText(item, 'label')) + '</span></span>';
            if (item.shortcut) html += '<span class="rs-shell-menu-shortcut">' + escapeHtml(item.shortcut) + '</span>';
            html += '</button>';
          }

          /* Inject built-in View -> Layout Style / User Interface items! */
          if (grp.title.toLowerCase() === 'view') {
            if (grp.items.length > 0) html += '<div class="rs-shell-menu-sep" role="separator"></div>';
            for (var k = 0; k < VALID_MODES.length; k++) {
              var mSlug = VALID_MODES[k];
              var mCmd = mSlug === 'workstation_classic' ? '__rs_mode_classic__' : (mSlug === 'fluent_compact' ? '__rs_mode_compact__' : '__rs_mode_ribbon__');
              var activeMark = activeMode === mSlug ? '&#10003; ' : '';
              html += '<button type="button" class="rs-shell-menu-item" role="menuitemradio" aria-checked="' + (activeMode === mSlug ? 'true' : 'false') + '" data-rs-cmd="' + mCmd + '">';
              html += '<span class="rs-shell-menu-item-left"><span>' + activeMark + escapeHtml(copy.modes[mSlug].title) + '</span></span></button>';
            }
            html += '<button type="button" class="rs-shell-menu-item" role="menuitem" data-rs-cmd="__rs_ui_chooser__">';
            html += '<span class="rs-shell-menu-item-left">' + renderIconSvg('ui-layout', 15) + '<span>' + escapeHtml(copy.viewMenuUiSubmenu) + '...</span></span></button>';
            html += '<button type="button" class="rs-shell-menu-item" role="menuitem" data-rs-cmd="__rs_quick_jump__">';
            html += '<span class="rs-shell-menu-item-left">' + renderIconSvg('search', 15) + '<span>' + escapeHtml(copy.quickJumpTitle) + '...</span></span><span class="rs-shell-menu-shortcut">' + escapeHtml(copy.shortcutBadge) + '</span></button>';
            if (this._config.allowFocus) {
              html += '<button type="button" class="rs-shell-menu-item" role="menuitem" data-rs-cmd="__rs_focus_toggle__">';
              html += '<span class="rs-shell-menu-item-left">' + renderIconSvg('focus-maximize', 15) + '<span>' + escapeHtml(copy.focusMenuLabel) + '</span></span><span class="rs-shell-menu-shortcut">F11</span></button>';
            }
            if (this._supportsLanguageSwitcher()) {
              var curViewLoc = this._locale();
              html += '<div class="rs-shell-menu-sep" role="separator"></div>';
              html += '<div class="rs-shell-menu-header" role="presentation">' + escapeHtml(copy.languageLabel || 'Language') + '</div>';
              for (var lg = 0; lg < CONSUMER_LOCALE_OPTIONS.length; lg++) {
                var lOpt = CONSUMER_LOCALE_OPTIONS[lg];
                var lSel = lOpt.code === curViewLoc;
                var lNoTr = lOpt.code === 'x-valdauran' ? ' translate="no"' : '';
                var lCls = lOpt.code === 'x-valdauran' ? ' notranslate' : '';
                html += '<button type="button" class="rs-shell-menu-item' + lCls + '" data-no-ui-i18n="true" role="menuitemradio" aria-checked="' + (lSel ? 'true' : 'false') + '" lang="' + escapeHtml(lOpt.htmlLang) + '"' + lNoTr + ' data-rs-cmd="__rs_lang__:' + escapeHtml(lOpt.code) + '">';
                html += '<span class="rs-shell-menu-item-left">' + renderConsumerFlagSvg(lOpt.code) + '<span>' + escapeHtml(lOpt.label) + '</span></span>';
                html += '<span class="rs-shell-lang-badge">' + (lSel ? '&#10003;' : escapeHtml(lOpt.shortBadge)) + '</span></button>';
              }
            }
          }

          html += '</div></li>';
        }
        html += '</ul></div>';

        if (activeMode === 'fluent_compact') {
          html += '<button type="button" class="rs-shell-search-pill" data-rs-open-jump="true" aria-label="' + escapeHtml(copy.searchPlaceholder) + '">';
          html += '<span class="rs-shell-menu-item-left">' + renderIconSvg('search', 14) + '<span>' + escapeHtml(copy.searchPlaceholder) + '</span></span>';
          html += '<span class="rs-shell-kbd">' + escapeHtml(copy.shortcutBadge) + '</span></button>';
        }

        html += '<div class="rs-shell-menubar-right">';
        html += this._renderLanguagePillHtml(copy);
        if (this._config.allowFocus) {
          html += '<button type="button" class="rs-shell-btn" data-rs-cmd="__rs_focus_toggle__" title="' + escapeHtml(copy.focusMenuLabel) + ' (F11)" aria-label="' + escapeHtml(copy.focusMenuLabel) + '">' + renderIconSvg('focus-maximize', 15) + '</button>';
        }
        html += '<button type="button" class="rs-shell-ui-pill" data-rs-open-chooser="true" title="' + escapeHtml(copy.uiPillTitle) + '">';
        html += renderIconSvg('ui-layout', 14) + '<span>' + escapeHtml(copy.uiPillLabel) + '</span></button>';
        html += '</div></div>';
        return html;
      }

      render() {
        var copy = this._copy();
        var activeMode = this.getActiveMode();
        var cmds = this._config.commands || [];

        this.setAttribute('data-rs-active-mode', activeMode);

        var html = '<div class="rs-shell-root" data-rs-mode="' + escapeHtml(activeMode) + '" data-rs-focus="' + (this._focusMode ? 'true' : 'false') + '">';

        /* A. FOCUS / READING MODE COLLAPSED STRIP */
        if (this._focusMode) {
          html += '<div class="rs-shell-focus-strip" role="region" aria-label="' + escapeHtml(this._config.appName) + '">';
          html += '<span class="rs-shell-focus-title">' + escapeHtml(this._config.appName) + '</span>';
          html += '<div class="rs-shell-menubar-right">' + this._renderLanguagePillHtml(copy);
          html += '<button type="button" class="rs-shell-ui-pill" data-rs-cmd="__rs_focus_toggle__">' + renderIconSvg('focus-maximize', 14) + '<span>' + escapeHtml(copy.focusExitLabel) + '</span></button>';
          html += '</div></div></div>';
          this.innerHTML = html;
          this._bindRenderedControls();
          return;
        }

        /* B. DESKTOP SWITCHABLE CHROME (`>= 768px`) */
        html += '<div class="rs-shell-desktop-chrome">';

        if (activeMode === 'workstation_classic') {
          html += this._renderMenuBarRow(activeMode, copy);
          html += '<div class="rs-shell-toolbar-row" role="toolbar" aria-label="' + escapeHtml(this._config.appName) + ' Toolbar">';
          html += '<div class="rs-shell-toolbar-group">';
          var shownClassic = 0;
          for (var c = 0; c < cmds.length; c++) {
            var cmd = cmds[c];
            var onClassic = cmd.classicToolbar != null ? Boolean(cmd.classicToolbar) : Boolean(cmd.toolbar);
            if (cmd.classicToolbar === false) continue;
            if (onClassic || cmd.primary) {
              if ((cmd.dividerBefore || cmd.separatorBefore) && shownClassic > 0) html += '<span class="rs-shell-divider" role="separator"></span>';
              html += this._renderCommandButton(cmd, { showLabel: Boolean(cmd.classicShowLabel || cmd.toolbar || cmd.primary) });
              shownClassic++;
            }
          }
          html += '</div>';
          html += '<div class="rs-shell-toolbar-group">';
          html += '<button type="button" class="rs-shell-btn" data-rs-open-jump="true" title="' + escapeHtml(copy.quickJumpTitle) + ' (' + escapeHtml(copy.shortcutBadge) + ')" aria-label="' + escapeHtml(copy.quickJumpTitle) + '">' + renderIconSvg('search', 16) + '</button>';
          html += '</div></div>';
        } else if (activeMode === 'fluent_compact') {
          html += this._renderMenuBarRow(activeMode, copy);
          html += '<div class="rs-shell-toolbar-row" role="toolbar" aria-label="' + escapeHtml(this._config.appName) + ' Quick Actions">';
          html += '<div class="rs-shell-toolbar-group">';
          for (var fc = 0; fc < cmds.length; fc++) {
            var fCmd = cmds[fc];
            var onCompact = Boolean(fCmd.compactStrip || fCmd.quickStrip);
            if (onCompact && !fCmd.compactRight) {
              html += this._renderCommandButton(fCmd, { showLabel: Boolean(fCmd.compactShowLabel || fCmd.quickStrip) });
            }
          }
          html += '</div><div class="rs-shell-toolbar-group">';
          for (var fr = 0; fr < cmds.length; fr++) {
            var rCmd = cmds[fr];
            if (((rCmd.compactStrip || rCmd.quickStrip) && rCmd.compactRight) || rCmd.primary) {
              html += this._renderCommandButton(rCmd, { showLabel: true });
            }
          }
          html += '</div></div>';
        } else if (activeMode === 'tabbed_ribbon') {
          if (this._prefs.ribbonShowMenuBar) {
            html += this._renderMenuBarRow(activeMode, copy);
          }
          var tabs = this._buildRibbonTabs();
          if (!this._activeRibbonTab || tabs.indexOf(this._activeRibbonTab) === -1) {
            this._activeRibbonTab = tabs[0];
          }
          html += '<div class="rs-shell-ribbon-tabbar">';
          html += '<div class="rs-shell-menubar-left">';
          if (!this._prefs.ribbonShowMenuBar) {
            html += this._config.brandHref
              ? '<a class="rs-shell-brand-badge" href="' + escapeHtml(this._config.brandHref) + '">' + renderIconSvg(this._config.brandIcon || 'ui-layout', 16) + '<span>' + escapeHtml(this._config.appName) + '</span></a>'
              : '<span class="rs-shell-brand-badge">' + renderIconSvg(this._config.brandIcon || 'ui-layout', 16) + '<span>' + escapeHtml(this._config.appName) + '</span></span>';
          }
          html += '<div class="rs-shell-tablist" role="tablist" aria-label="Command Categories">';
          for (var t = 0; t < tabs.length; t++) {
            var isSel = tabs[t] === this._activeRibbonTab;
            html += '<button type="button" class="rs-shell-tab" role="tab" aria-selected="' + (isSel ? 'true' : 'false') + '" data-rs-ribbon-tab="' + escapeHtml(tabs[t]) + '">' + escapeHtml(this._tr(tabs[t])) + '</button>';
          }
          html += '</div></div>';
          html += '<div class="rs-shell-menubar-right">';
          html += '<button type="button" class="rs-shell-btn" data-rs-open-jump="true" title="' + escapeHtml(copy.quickJumpTitle) + '" aria-label="' + escapeHtml(copy.quickJumpTitle) + '">' + renderIconSvg('search', 15) + '</button>';
          if (!this._prefs.ribbonShowMenuBar) {
            html += this._renderLanguagePillHtml(copy);
          }
          html += '<button type="button" class="rs-shell-ui-pill" data-rs-toggle-ribbon-exp="true">' + escapeHtml(this._prefs.ribbonExpanded ? copy.ribbonCompactLabel : copy.ribbonExpandLabel) + '</button>';
          if (!this._prefs.ribbonShowMenuBar) {
            html += '<button type="button" class="rs-shell-ui-pill" data-rs-open-chooser="true" title="' + escapeHtml(copy.uiPillTitle) + '">' + renderIconSvg('ui-layout', 14) + '<span>' + escapeHtml(copy.uiPillLabel) + '</span></button>';
          }
          html += '</div></div>';

          var panelCls = 'rs-shell-ribbon-panel' + (this._prefs.ribbonExpanded ? ' rs-shell-ribbon-panel--expanded' : '');
          html += '<div class="' + panelCls + '" role="tabpanel">';
          if (this._prefs.ribbonExpanded) {
            /* Group active tab commands by `ribbonGroup` */
            var clusters = [];
            var clusterMap = {};
            for (var rc = 0; rc < cmds.length; rc++) {
              if ((cmds[rc].ribbonTab || 'Home') !== this._activeRibbonTab) continue;
              var gName = cmds[rc].ribbonGroup || 'Actions';
              if (!clusterMap[gName]) {
                clusterMap[gName] = { name: gName, list: [] };
                clusters.push(clusterMap[gName]);
              }
              clusterMap[gName].list.push(cmds[rc]);
            }
            for (var cl = 0; cl < clusters.length; cl++) {
              html += '<div class="rs-shell-ribbon-cluster"><div class="rs-shell-ribbon-cluster-items">';
              for (var ci = 0; ci < clusters[cl].list.length; ci++) {
                html += this._renderCommandButton(clusters[cl].list[ci], { largeRibbon: true, showLabel: true });
              }
              html += '</div><div class="rs-shell-ribbon-cluster-caption">' + escapeHtml(this._tr(clusters[cl].name)) + '</div></div>';
            }
          } else {
            html += '<div class="rs-shell-toolbar-group">';
            var rCount = 0;
            for (var rs = 0; rs < cmds.length; rs++) {
              if ((cmds[rs].ribbonTab || 'Home') !== this._activeRibbonTab) continue;
              if (cmds[rs].dividerBefore && rCount > 0) html += '<span class="rs-shell-divider" role="separator"></span>';
              html += this._renderCommandButton(cmds[rs], { showLabel: true });
              rCount++;
            }
            html += '</div>';
          }
          html += '</div>';
        }
        html += '</div>'; /* end `.rs-shell-desktop-chrome` */

        /* C. SINGLE-ROW MOBILE HEADER + COLLAPSIBLE DRAWER (`< 768px`) */
        html += '<div class="rs-shell-mobile-bar">';
        html += this._config.brandHref
          ? '<a class="rs-shell-brand-badge" style="border-right:0" href="' + escapeHtml(this._config.brandHref) + '">' + renderIconSvg(this._config.brandIcon || 'ui-layout', 17) + '<span>' + escapeHtml(this._config.appName) + '</span></a>'
          : '<span class="rs-shell-brand-badge" style="border-right:0">' + renderIconSvg(this._config.brandIcon || 'ui-layout', 17) + '<span>' + escapeHtml(this._config.appName) + '</span></span>';
        html += '<div class="rs-shell-mobile-actions">';
        html += '<button type="button" class="rs-shell-mobile-iconbtn" data-rs-open-jump="true" aria-label="' + escapeHtml(copy.quickJumpTitle) + '">' + renderIconSvg('search', 18) + '</button>';
        html += '<button type="button" class="rs-shell-mobile-iconbtn" data-rs-mobile-drawer-btn="true" aria-expanded="' + (this._mobileDrawerOpen ? 'true' : 'false') + '" aria-label="' + escapeHtml(copy.toggleMenuLabel || 'Toggle Menu') + '">' + renderIconSvg(this._mobileDrawerOpen ? 'close-x' : 'bars-menu', 19) + '</button>';
        html += '</div></div>';

        html += '<div class="rs-shell-mobile-drawer" data-open="' + (this._mobileDrawerOpen ? 'true' : 'false') + '">';
        html += '<div class="rs-shell-mobile-section-title">' + escapeHtml(copy.actionsLabel || 'Actions') + '</div><div class="rs-shell-mobile-grid">';
        for (var mc = 0; mc < cmds.length; mc++) {
          html += this._renderCommandButton(cmds[mc], { showLabel: true });
        }
        html += '</div>';
        html += '<div class="rs-shell-mobile-section-title">' + escapeHtml(copy.viewMenuUiSubmenu) + '</div>';
        html += '<button type="button" class="rs-shell-btn" style="width:100%;justify-content:flex-start" data-rs-open-chooser="true">' + renderIconSvg('ui-layout', 16) + '<span>' + escapeHtml(copy.chooserTitle) + '...</span></button>';
        if (this._supportsLanguageSwitcher()) {
          var mobCurLoc = this._locale();
          html += '<div class="rs-shell-mobile-section-title">' + escapeHtml(copy.languageLabel || 'Language') + '</div>';
          html += '<div class="rs-shell-mobile-lang-grid" data-no-ui-i18n="true">';
          for (var ml = 0; ml < CONSUMER_LOCALE_OPTIONS.length; ml++) {
            var mOpt = CONSUMER_LOCALE_OPTIONS[ml];
            var mSel = mOpt.code === mobCurLoc;
            var mCls = 'rs-shell-btn' + (mSel ? ' rs-shell-btn--primary' : '') + (mOpt.code === 'x-valdauran' ? ' notranslate' : '');
            var mTr = mOpt.code === 'x-valdauran' ? ' translate="no"' : '';
            html += '<button type="button" class="' + mCls + '" style="justify-content:center" lang="' + escapeHtml(mOpt.htmlLang) + '"' + mTr + ' aria-pressed="' + (mSel ? 'true' : 'false') + '" data-rs-cmd="__rs_lang__:' + escapeHtml(mOpt.code) + '">' + renderConsumerFlagSvg(mOpt.code) + '<span>' + escapeHtml(mOpt.label) + '</span></button>';
          }
          html += '</div>';
        }
        html += '</div>';

        /* D. EMBEDDED `<dialog>` 1: QUICK JUMP PALETTE */
        html += '<dialog class="rs-shell-dialog" data-rs-jump-dialog aria-label="' + escapeHtml(copy.quickJumpTitle) + '">';
        html += '<div class="rs-shell-dialog-header"><h2 class="rs-shell-dialog-title">' + escapeHtml(copy.quickJumpTitle) + '</h2>';
        html += '<button type="button" class="rs-shell-btn" data-rs-close-dialog="jump" aria-label="' + escapeHtml(copy.closeLabel || 'Close') + '">' + renderIconSvg('close-x', 16) + '</button></div>';
        html += '<div class="rs-shell-dialog-body">';
        html += '<input type="search" class="rs-shell-search-input" data-rs-jump-input placeholder="' + escapeHtml(copy.searchPlaceholder) + '" autocomplete="off" />';
        html += '<ul class="rs-shell-jump-list" data-rs-jump-list role="listbox"></ul>';
        html += '</div></dialog>';

        /* E. EMBEDDED `<dialog>` 2: LIBREOFFICE-STYLE LAYOUT / UI CHOOSER */
        html += '<dialog class="rs-shell-dialog" data-rs-chooser-dialog aria-label="' + escapeHtml(copy.chooserTitle) + '">';
        html += '<div class="rs-shell-dialog-header"><h2 class="rs-shell-dialog-title">' + escapeHtml(copy.chooserTitle) + '</h2>';
        html += '<button type="button" class="rs-shell-btn" data-rs-close-dialog="chooser" aria-label="' + escapeHtml(copy.closeLabel || 'Close') + '">' + renderIconSvg('close-x', 16) + '</button></div>';
        html += '<div class="rs-shell-dialog-body">';
        html += '<p style="margin:0 0 12px;font-size:0.85rem;color:var(--rs-shell-text-muted)">' + escapeHtml(copy.chooserSubtitle) + '</p>';
        html += '<div class="rs-shell-mode-cards">';
        for (var md = 0; md < VALID_MODES.length; md++) {
          var slug = VALID_MODES[md];
          var isChosen = slug === activeMode;
          html += '<label class="rs-shell-mode-card" data-rs-mode-card="' + slug + '" data-selected="' + (isChosen ? 'true' : 'false') + '">';
          html += '<input type="radio" name="rs_shell_mode_radio" value="' + slug + '"' + (isChosen ? ' checked' : '') + ' style="margin-top:3px" />';
          html += '<span><span class="rs-shell-mode-card-title">' + escapeHtml(copy.modes[slug].title) + '</span>';
          html += '<span class="rs-shell-mode-card-desc">' + escapeHtml(copy.modes[slug].desc) + '</span></span></label>';
        }
        html += '</div>';
        html += '<label class="rs-shell-checkbox-row"><input type="checkbox" data-rs-chk-expanded' + (this._prefs.ribbonExpanded ? ' checked' : '') + ' /><span>' + escapeHtml(copy.chkExpandedLabel) + '</span></label>';
        html += '<label class="rs-shell-checkbox-row"><input type="checkbox" data-rs-chk-showmenu' + (this._prefs.ribbonShowMenuBar ? ' checked' : '') + ' /><span>' + escapeHtml(copy.chkShowMenuLabel) + '</span></label>';
        html += '</div>';
        html += '<div class="rs-shell-dialog-footer">';
        html += '<button type="button" class="rs-shell-btn rs-shell-btn--primary" data-rs-apply-scope="app">' + escapeHtml(copy.applyAppPrefix + this._config.appName) + '</button>';
        html += '<button type="button" class="rs-shell-btn" style="border-color:var(--rs-shell-border)" data-rs-apply-scope="all">' + escapeHtml(copy.applyAllLabel) + '</button>';
        html += '<button type="button" class="rs-shell-btn" data-rs-close-dialog="chooser">' + escapeHtml(copy.cancelLabel || 'Cancel') + '</button>';
        html += '</div></dialog>';

        html += '</div>';
        this.innerHTML = html;
        this._bindRenderedControls();
      }

      _bindRenderedControls() {
        var self = this;

        /* Top Menu Triggers */
        var menuBtns = this.querySelectorAll('[data-rs-menu-idx]');
        for (var m = 0; m < menuBtns.length; m++) {
          menuBtns[m].addEventListener('click', function (ev) {
            ev.stopPropagation();
            var idx = parseInt(this.getAttribute('data-rs-menu-idx') || '-1', 10);
            self._openSplitId = '';
            self._langMenuOpen = false;
            self._openMenuIdx = self._openMenuIdx === idx ? -1 : idx;
            self.render();
          });
        }

        /* Language Switcher Pill Trigger (Click opens 9-language menu; Alt/Option+Click cycles instantly) */
        var langToggle = this.querySelector('[data-rs-toggle-lang]');
        if (langToggle) {
          langToggle.addEventListener('click', function (ev) {
            ev.stopPropagation();
            if (ev.altKey) {
              var cur = self._locale();
              var curIdx = 0;
              for (var li = 0; li < CONSUMER_LOCALE_OPTIONS.length; li++) {
                if (CONSUMER_LOCALE_OPTIONS[li].code === cur) {
                  curIdx = li;
                  break;
                }
              }
              var nextLoc = CONSUMER_LOCALE_OPTIONS[(curIdx + 1) % CONSUMER_LOCALE_OPTIONS.length].code;
              self._langMenuOpen = false;
              setConsumerLocale(nextLoc);
              return;
            }
            self._openMenuIdx = -1;
            self._openSplitId = '';
            self._langMenuOpen = !self._langMenuOpen;
            self.render();
          });
        }

        /* Split-Button Chevrons */
        var splitBtns = this.querySelectorAll('[data-rs-split]');
        for (var s = 0; s < splitBtns.length; s++) {
          splitBtns[s].addEventListener('click', function (ev) {
            ev.stopPropagation();
            var id = this.getAttribute('data-rs-split') || '';
            self._openMenuIdx = -1;
            self._langMenuOpen = false;
            self._openSplitId = self._openSplitId === id ? '' : id;
            self.render();
          });
        }

        /* Command Buttons & Menu Items */
        var cmdBtns = this.querySelectorAll('[data-rs-cmd]');
        for (var c = 0; c < cmdBtns.length; c++) {
          cmdBtns[c].addEventListener('click', function (ev) {
            ev.stopPropagation();
            var id = this.getAttribute('data-rs-cmd') || '';
            if (id.indexOf('__rs_') === 0) {
              self._triggerCommand({ id: id });
              return;
            }
            var found = self._findCommandById(id);
            if (found) self._triggerCommand(found);
          });
        }

        /* Ribbon Category Tabs */
        var tabBtns = this.querySelectorAll('[data-rs-ribbon-tab]');
        for (var t = 0; t < tabBtns.length; t++) {
          tabBtns[t].addEventListener('click', function () {
            self._activeRibbonTab = this.getAttribute('data-rs-ribbon-tab') || 'Home';
            self.render();
          });
        }

        /* Ribbon Compact / Expand Toggle */
        var expBtn = this.querySelector('[data-rs-toggle-ribbon-exp]');
        if (expBtn) {
          expBtn.addEventListener('click', function () {
            self.setMode('tabbed_ribbon', { ribbonExpanded: !self._prefs.ribbonExpanded });
          });
        }

        /* Mobile Drawer Toggle */
        var mobBtn = this.querySelector('[data-rs-mobile-drawer-btn]');
        if (mobBtn) {
          mobBtn.addEventListener('click', function (ev) {
            ev.stopPropagation();
            self._mobileDrawerOpen = !self._mobileDrawerOpen;
            self.render();
          });
        }

        /* Modal Openers */
        var jumpOpeners = this.querySelectorAll('[data-rs-open-jump]');
        for (var j = 0; j < jumpOpeners.length; j++) {
          jumpOpeners[j].addEventListener('click', function () { self.openQuickJumpModal(); });
        }
        var chooserOpeners = this.querySelectorAll('[data-rs-open-chooser]');
        for (var ch = 0; ch < chooserOpeners.length; ch++) {
          chooserOpeners[ch].addEventListener('click', function () { self.openChooserModal(); });
        }

        /* Modal Close & Backdrop Click */
        var closeBtns = this.querySelectorAll('[data-rs-close-dialog]');
        for (var cb = 0; cb < closeBtns.length; cb++) {
          closeBtns[cb].addEventListener('click', function () {
            var which = this.getAttribute('data-rs-close-dialog');
            var dlg = self.querySelector(which === 'jump' ? '[data-rs-jump-dialog]' : '[data-rs-chooser-dialog]');
            if (dlg && typeof dlg.close === 'function') dlg.close();
          });
        }

        /* Chooser Radio Card Highlighting & Apply Buttons */
        var radios = this.querySelectorAll('input[name="rs_shell_mode_radio"]');
        for (var r = 0; r < radios.length; r++) {
          radios[r].addEventListener('change', function () {
            var cards = self.querySelectorAll('[data-rs-mode-card]');
            for (var k = 0; k < cards.length; k++) {
              cards[k].setAttribute('data-selected', cards[k].getAttribute('data-rs-mode-card') === this.value ? 'true' : 'false');
            }
          });
        }

        var applyBtns = this.querySelectorAll('[data-rs-apply-scope]');
        for (var ab = 0; ab < applyBtns.length; ab++) {
          applyBtns[ab].addEventListener('click', function () {
            var scope = this.getAttribute('data-rs-apply-scope');
            var checkedRadio = self.querySelector('input[name="rs_shell_mode_radio"]:checked');
            var chosenMode = checkedRadio ? checkedRadio.value : self.getActiveMode();
            var chkExp = self.querySelector('[data-rs-chk-expanded]');
            var chkMenu = self.querySelector('[data-rs-chk-showmenu]');
            var dlg = self.querySelector('[data-rs-chooser-dialog]');
            if (dlg && typeof dlg.close === 'function') dlg.close();
            self.setMode(chosenMode, {
              ribbonExpanded: chkExp ? chkExp.checked : false,
              ribbonShowMenuBar: chkMenu ? chkMenu.checked : false,
              applyAcrossPortfolio: scope === 'all'
            });
          });
        }
      }

      openQuickJumpModal() {
        var dlg = this.querySelector('[data-rs-jump-dialog]');
        var input = this.querySelector('[data-rs-jump-input]');
        var list = this.querySelector('[data-rs-jump-list]');
        if (!dlg || !input || !list) return;

        var self = this;
        var copy = this._copy();
        var entries = [];
        var views = this._config.views || [];
        for (var v = 0; v < views.length; v++) {
          var vTitle = this._tr(views[v].title);
          var vCat = this._tr(views[v].category || 'View');
          entries.push({
            label: vTitle,
            category: vCat,
            icon: views[v].icon || 'dialog-window',
            shortcut: '',
            haystack: ((views[v].category || '') + ' ' + vCat + ' ' + views[v].title + ' ' + vTitle + ' ' + (views[v].keywords || '')).toLowerCase(),
            cmd: views[v]
          });
        }
        var cmds = this._config.commands || [];
        for (var c = 0; c < cmds.length; c++) {
          if (cmds[c].disabled) continue;
          var cLbl = this._cmdText(cmds[c], 'label') || this._cmdText(cmds[c], 'shortLabel');
          var cCat = this._tr(cmds[c].menu || cmds[c].ribbonTab || 'Action');
          entries.push({
            label: cLbl,
            category: cCat,
            icon: cmds[c].icon || 'play-build',
            shortcut: cmds[c].shortcut || '',
            haystack: ((cmds[c].menu || '') + ' ' + cCat + ' ' + (cmds[c].label || '') + ' ' + cLbl + ' ' + (cmds[c].tooltip || '')).toLowerCase(),
            cmd: cmds[c]
          });
        }
        entries.push({
          label: copy.chooserTitle + '...',
          category: this._tr('View'),
          icon: 'ui-layout',
          shortcut: '',
          haystack: 'view layout style user interface ribbon compact classic toolbar ' + copy.chooserTitle.toLowerCase(),
          cmd: { id: '__rs_ui_chooser__' }
        });

        if (this._supportsLanguageSwitcher()) {
          var qCurLoc = this._locale();
          var qLangCat = copy.languageLabel || 'Language';
          for (var ql = 0; ql < CONSUMER_LOCALE_OPTIONS.length; ql++) {
            var qOpt = CONSUMER_LOCALE_OPTIONS[ql];
            entries.push({
              label: (qOpt.code === qCurLoc ? '\u2713 ' : '') + qOpt.label,
              category: qLangCat,
              icon: 'globe',
              shortcut: qOpt.shortBadge,
              haystack: ('language lenga langue sprache jazyk lingua ' + qLangCat + ' ' + qOpt.label + ' ' + qOpt.code + ' ' + qOpt.shortBadge).toLowerCase(),
              cmd: { id: '__rs_lang__:' + qOpt.code }
            });
          }
        }

        var filtered = entries.slice();
        self._jumpActiveIdx = 0;

        function paintList() {
          var q = String(input.value || '').trim().toLowerCase();
          filtered = [];
          for (var i = 0; i < entries.length; i++) {
            if (!q || entries[i].haystack.indexOf(q) !== -1) filtered.push(entries[i]);
          }
          if (self._jumpActiveIdx >= filtered.length) self._jumpActiveIdx = 0;
          var out = '';
          for (var f = 0; f < filtered.length; f++) {
            var e = filtered[f];
            out += '<li><button type="button" class="rs-shell-jump-item" data-rs-jump-idx="' + f + '" data-active="' + (f === self._jumpActiveIdx ? 'true' : 'false') + '">';
            out += '<span class="rs-shell-menu-item-left">' + renderIconSvg(e.icon, 16) + '<span><strong>' + escapeHtml(e.category) + '</strong> &rarr; ' + escapeHtml(e.label) + '</span></span>';
            if (e.shortcut) out += '<span class="rs-shell-menu-shortcut">' + escapeHtml(e.shortcut) + '</span>';
            out += '</button></li>';
          }
          list.innerHTML = out || '<li style="padding:12px;color:var(--rs-shell-text-muted);font-size:0.85rem">' + escapeHtml(copy.noMatchesLabel || 'No matching items.') + '</li>';

          var btns = list.querySelectorAll('[data-rs-jump-idx]');
          for (var b = 0; b < btns.length; b++) {
            btns[b].addEventListener('click', function () {
              var idx = parseInt(this.getAttribute('data-rs-jump-idx') || '0', 10);
              if (filtered[idx]) {
                dlg.close();
                self._triggerCommand(filtered[idx].cmd);
              }
            });
          }
        }

        input.value = '';
        input.oninput = function () {
          self._jumpActiveIdx = 0;
          paintList();
        };
        input.onkeydown = function (ev) {
          if (ev.key === 'ArrowDown') {
            ev.preventDefault();
            if (filtered.length > 0) self._jumpActiveIdx = (self._jumpActiveIdx + 1) % filtered.length;
            paintList();
          } else if (ev.key === 'ArrowUp') {
            ev.preventDefault();
            if (filtered.length > 0) self._jumpActiveIdx = (self._jumpActiveIdx + filtered.length - 1) % filtered.length;
            paintList();
          } else if (ev.key === 'Enter') {
            ev.preventDefault();
            if (filtered[self._jumpActiveIdx]) {
              dlg.close();
              self._triggerCommand(filtered[self._jumpActiveIdx].cmd);
            }
          }
        };

        paintList();
        if (typeof dlg.showModal === 'function') dlg.showModal();
        setTimeout(function () { input.focus(); }, 20);
      }

      openChooserModal() {
        var dlg = this.querySelector('[data-rs-chooser-dialog]');
        if (dlg && typeof dlg.showModal === 'function') {
          dlg.showModal();
        }
      }

      _handleDocumentClick(ev) {
        if (this._openMenuIdx !== -1 || this._openSplitId !== '' || this._langMenuOpen) {
          if (!this.contains(ev.target)) {
            this._openMenuIdx = -1;
            this._openSplitId = '';
            this._langMenuOpen = false;
            this.render();
          }
        }
      }

      _handleGlobalKeyDown(ev) {
        var tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
        var inEditable = tag === 'input' || tag === 'textarea' || tag === 'select' || (ev.target && ev.target.isContentEditable);

        if (ev.key === 'Escape') {
          if (this._openMenuIdx !== -1 || this._openSplitId !== '' || this._langMenuOpen || this._mobileDrawerOpen) {
            this._openMenuIdx = -1;
            this._openSplitId = '';
            this._langMenuOpen = false;
            this._mobileDrawerOpen = false;
            this.render();
            return;
          }
        }

        if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey) {
          var k = String(ev.key || '').toLowerCase();
          if (k === 'k' || (k === 'p' && this._config.family === 'studio' && !inEditable)) {
            ev.preventDefault();
            this.openQuickJumpModal();
          }
        }
      }
    }

    customElements.define('rs-ui-shell', RaggieSoftUiShellElement);
  }

  initShellElementClass();

  /**
   * --------------------------------------------------------------------------
   * SECTION 5: PUBLIC `window.RaggieSoftUiShell` CONTROLLER API
   * --------------------------------------------------------------------------
   */
  var publicApi = {
    VALID_MODES: VALID_MODES.slice(),
    CONSUMER_LOCALE_OPTIONS: CONSUMER_LOCALE_OPTIONS.slice(),
    COPY_BY_FAMILY: COPY_BY_FAMILY,
    renderIconSvg: renderIconSvg,
    canonicalMenuOrderRank: canonicalMenuOrderRank,
    buildCanonicalMenuGroups: buildCanonicalMenuGroups,
    getLocale: detectConsumerLocale,
    setLocale: setConsumerLocale,
    loadPrefs: loadPrefs,
    loadPreferences: loadPrefs,
    savePreferences: function (prefs) { saveAndBroadcastPrefs(prefs, true); },
    mount: function (target, config) {
      var el = typeof target === 'string' ? document.querySelector(target) : target;
      if (!el) return null;
      if (el.tagName && el.tagName.toLowerCase() === 'rs-ui-shell') {
        el.setConfig(config || {});
        return el;
      }
      var shell = document.createElement('rs-ui-shell');
      el.appendChild(shell);
      shell.setConfig(config || {});
      return shell;
    }
  };

  if (typeof window !== 'undefined') {
    window.RaggieSoftUiShell = publicApi;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = publicApi;
  }
})();
