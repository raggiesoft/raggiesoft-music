/**
 * @license MIT
 * ============================================================================
 * static/embed.js — Fluid Auto-Height Story Cinema™ Embed Bridge (Mode 2)
 * Served at: https://music.raggiesoft.com/embed.js
 * ============================================================================
 * Plain-English Overview (100-Level JavaScript & Cross-Window Messaging Guide):
 *   1. Why does this tiny optional helper script exist?
 *      Unlike legacy video platforms that force rigid pixel attributes like
 *      `width="560" height="315"` (which overflow 320px mobile screens and clip
 *      4:3 editions or expandable chapter trays), Story Cinema™ embeds are 100%
 *      fluid (`width: 100%`) out of the box:
 *        - Without this script (Mode 1 — Pure CSS): The iframe fills a responsive
 *          `aspect-ratio: 16/9` (or `4/3`) container with zero JavaScript required.
 *        - With this script (Mode 2 — Smart Auto-Height): Whenever the listener
 *          switches between a `16:9` Widescreen edition and a `4:3` Broadcast VHS
 *          edition—or expands the Chapters & Story Notes drawer inside the embed—
 *          the embedded player measures its exact height via `ResizeObserver` and
 *          sends a safe `window.parent.postMessage(...)` packet to this script,
 *          which resizes the host `<iframe>` smoothly with zero black bars and
 *          zero inner scrollbars!
 *
 *   2. Security Design:
 *      - Strictly checks `event.origin === 'https://music.raggiesoft.com'` (plus
 *        localhost during local development) before trusting any message.
 *      - Matches `event.source === iframe.contentWindow` so multiple Story Cinema™
 *        embeds on the same article resize independently without cross-talk.
 * ============================================================================
 */
(function () {
	if (typeof window === 'undefined' || window.__rsStoryCinemaEmbedInit) {
		return;
	}
	window.__rsStoryCinemaEmbedInit = true;

	var ALLOWED_ORIGINS = {
		'https://music.raggiesoft.com': true,
		'http://localhost:5173': true,
		'http://localhost:4173': true
	};

	/**
	 * Finds the `<iframe>` element on the host page whose `contentWindow` sent `sourceWin`.
	 * @param {MessageEventSource | null} sourceWin
	 * @returns {HTMLIFrameElement | null}
	 */
	function findMatchingIframe(sourceWin) {
		if (!sourceWin || typeof document === 'undefined') return null;
		var frames = document.querySelectorAll('iframe');
		for (var i = 0; i < frames.length; i++) {
			if (frames[i].contentWindow === sourceWin) {
				return frames[i];
			}
		}
		return null;
	}

	window.addEventListener('message', function (event) {
		if (!event || !ALLOWED_ORIGINS[event.origin]) return;
		var payload = event.data;
		if (!payload || typeof payload !== 'object') return;
		if (payload.type !== 'rs-story-cinema:resize') return;

		var nextHeight = Number(payload.height);
		if (!isFinite(nextHeight) || nextHeight < 180) return;

		var iframe = findMatchingIframe(event.source);
		if (!iframe) return;

		// Unlock any fallback CSS aspect-ratio wrapper once live intrinsic height arrives
		var parent = iframe.parentElement;
		if (parent && parent.hasAttribute('data-rs-story-cinema-wrap')) {
			parent.style.aspectRatio = 'auto';
			parent.style.height = 'auto';
		}

		iframe.style.width = '100%';
		iframe.style.aspectRatio = 'auto';
		iframe.style.height = Math.ceil(nextHeight) + 'px';
	});
})();
