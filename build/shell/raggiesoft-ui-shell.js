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
   * SECTION 1B: `en-US` SHELL LANGUAGE STANDARD & STALE COOKIE CLEANUP
   * --------------------------------------------------------------------------
   * Teaching note: Under the RaggieSoft Network `en-US` Charter (`GEMINI.md`),
   * all `<rs-ui-shell>` consumer and studio properties operate strictly in
   * American English (`en-US`). On startup, `enforceEnglishShellState()` clears
   * any retired `rs_valdaura_locale` storage key so returning visitors always
   * render `<html lang="en-US">`.
   */
  function enforceEnglishShellState() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('rs_valdaura_locale');
      }
    } catch (_e0) { /* ignore */ }
    try {
      if (typeof document !== 'undefined' && document.documentElement) {
        var host = typeof location !== 'undefined' ? String(location.hostname || '').toLowerCase() : '';
        if (host !== 'valdaura.raggiesoft.com' && host !== 'pieralta.raggiesoft.com') {
          document.documentElement.setAttribute('lang', 'en-US');
          document.documentElement.setAttribute('data-site-locale', 'en-us');
          document.documentElement.removeAttribute('translate');
          if (document.documentElement.classList) {
            document.documentElement.classList.remove('notranslate');
          }
        }
      }
    } catch (_e1) { /* ignore */ }
  }

  enforceEnglishShellState();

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
          brandLogo: '',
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
        if (this.hasAttribute('brand-logo')) this._config.brandLogo = this.getAttribute('brand-logo') || '';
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
            if (parsed.brandLogo != null) this._config.brandLogo = parsed.brandLogo;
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
        return 'en-us';
      }

      _tr(rawText) {
        return String(rawText == null ? '' : rawText);
      }

      _cmdText(cmd, field) {
        if (!cmd) return '';
        return String(cmd[field] == null ? '' : cmd[field]);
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
        return COPY_BY_FAMILY.consumer;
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

      _triggerCommand(cmd) {
        if (!cmd || cmd.disabled) return;
        this._openMenuIdx = -1;
        this._openSplitId = '';
        this._mobileDrawerOpen = false;
        this.render();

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

      /**
       * Renders either the full-color rounded app icon (`brand-logo="/icons/icon-192.png"`)
       * or the crisp fallback vector SVG icon (`brand-icon`) inside the top-left app lockup.
       */
      _renderBrandVisual(svgSize, imgPx) {
        if (this._config.brandLogo) {
          var px = imgPx || 22;
          return (
            '<img class="rs-shell-brand-logo" src="' +
            escapeHtml(this._config.brandLogo) +
            '" alt="" width="' +
            px +
            '" height="' +
            px +
            '" decoding="async" aria-hidden="true" />'
          );
        }
        return renderIconSvg(this._config.brandIcon || 'ui-layout', svgSize || 16);
      }

      _renderBrandBadge(svgSize, imgPx, borderless) {
        var styleAttr = borderless ? ' style="border-right:0"' : '';
        var inner = this._renderBrandVisual(svgSize, imgPx) + '<span>' + escapeHtml(this._config.appName) + '</span>';
        if (this._config.brandHref) {
          return '<a class="rs-shell-brand-badge"' + styleAttr + ' href="' + escapeHtml(this._config.brandHref) + '">' + inner + '</a>';
        }
        return '<span class="rs-shell-brand-badge"' + styleAttr + '>' + inner + '</span>';
      }

      _renderMenuBarRow(activeMode, copy) {
        var menus = this._buildMenus();
        var brandTag = this._renderBrandBadge(16, 22, false);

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
          html += '<span class="rs-shell-focus-title">' + this._renderBrandVisual(15, 19) + '<span>' + escapeHtml(this._config.appName) + '</span></span>';
          html += '<div class="rs-shell-menubar-right">';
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
            html += this._renderBrandBadge(16, 22, false);
          }
          html += '<div class="rs-shell-tablist" role="tablist" aria-label="Command Categories">';
          for (var t = 0; t < tabs.length; t++) {
            var isSel = tabs[t] === this._activeRibbonTab;
            html += '<button type="button" class="rs-shell-tab" role="tab" aria-selected="' + (isSel ? 'true' : 'false') + '" data-rs-ribbon-tab="' + escapeHtml(tabs[t]) + '">' + escapeHtml(this._tr(tabs[t])) + '</button>';
          }
          html += '</div></div>';
          html += '<div class="rs-shell-menubar-right">';
          html += '<button type="button" class="rs-shell-btn" data-rs-open-jump="true" title="' + escapeHtml(copy.quickJumpTitle) + '" aria-label="' + escapeHtml(copy.quickJumpTitle) + '">' + renderIconSvg('search', 15) + '</button>';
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
        html += this._renderBrandBadge(17, 24, true);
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
            self._openMenuIdx = self._openMenuIdx === idx ? -1 : idx;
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
          category: 'View',
          icon: 'ui-layout',
          shortcut: '',
          haystack: 'view layout style user interface ribbon compact classic toolbar ' + copy.chooserTitle.toLowerCase(),
          cmd: { id: '__rs_ui_chooser__' }
        });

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
        if (this._openMenuIdx !== -1 || this._openSplitId !== '') {
          if (!this.contains(ev.target)) {
            this._openMenuIdx = -1;
            this._openSplitId = '';
            this.render();
          }
        }
      }

      _handleGlobalKeyDown(ev) {
        var tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
        var inEditable = tag === 'input' || tag === 'textarea' || tag === 'select' || (ev.target && ev.target.isContentEditable);

        if (ev.key === 'Escape') {
          if (this._openMenuIdx !== -1 || this._openSplitId !== '' || this._mobileDrawerOpen) {
            this._openMenuIdx = -1;
            this._openSplitId = '';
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
    CONSUMER_LOCALE_OPTIONS: [{ code: 'en-us', label: 'English (US)', shortBadge: 'EN-US', htmlLang: 'en-US' }],
    COPY_BY_FAMILY: COPY_BY_FAMILY,
    renderIconSvg: renderIconSvg,
    canonicalMenuOrderRank: canonicalMenuOrderRank,
    buildCanonicalMenuGroups: buildCanonicalMenuGroups,
    getLocale: function () { return 'en-us'; },
    setLocale: function () { return 'en-us'; },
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
