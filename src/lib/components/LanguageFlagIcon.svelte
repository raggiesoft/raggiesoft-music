<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * src/lib/components/LanguageFlagIcon.svelte — Decorative 9-Language Flag SVGs
	 * ============================================================================
	 * Plain-English Overview (100-Level Accessibility & SVG Guide):
	 *   Renders the exact 18×12 (`3:2` `viewBox="0 0 36 24"`) vector flag badges
	 *   used in the shared RaggieSoft Network Bar (`raggiesoft-network.js`) across
	 *   all 9 supported languages (`en-us`, `x-valdauran`, `fr-ca`, `en-gb`,
	 *   `en-ca`, `de`, `fr`, `cs`, `la`).
	 *
	 *   Accessibility Note (WCAG 2.2 SC 1.1.1 — Decorative Non-Text Content):
	 *     Because every flag icon sits immediately alongside an explicit visible
	 *     text label (`EN-US` / `English (US)`, `VAL` / `Valdauràn`, etc.) and an
	 *     accessible button label, every `<svg>` carries `aria-hidden="true"` and
	 *     `focusable="false"` so screen readers announce the language name cleanly
	 *     without redundant graphic chatter.
	 * ============================================================================
	 */

	let {
		/** @type {string} Canonical 9-language locale code */
		code = 'en-us'
	} = $props();
</script>

{#if code === 'x-valdauran'}
	<svg
		class="inline-block shrink-0 rounded-[2px] align-middle ring-1 ring-white/25"
		viewBox="0 0 36 24"
		width="18"
		height="12"
		aria-hidden="true"
		focusable="false"
	>
		<rect width="36" height="8" y="0" fill="#1d4f91" />
		<rect width="36" height="8" y="8" fill="#f0b429" />
		<rect width="36" height="8" y="16" fill="#b81d2a" />
		<path
			d="M14,8.5 H22 V13 C22,15.5 18,17.2 18,17.2 C18,17.2 14,15.5 14,13 Z"
			fill="#163c70"
			stroke="#ffffff"
			stroke-width="0.9"
		/>
		<polygon points="15,13.2 16.8,10 18,12 19.3,9.8 21,13.2" fill="#ffffff" />
	</svg>
{:else if code === 'fr-ca' || code === 'en-ca'}
	<svg
		class="inline-block shrink-0 rounded-[2px] align-middle ring-1 ring-white/25"
		viewBox="0 0 36 24"
		width="18"
		height="12"
		aria-hidden="true"
		focusable="false"
	>
		<rect width="9" height="24" x="0" fill="#d80621" />
		<rect width="18" height="24" x="9" fill="#ffffff" />
		<rect width="9" height="24" x="27" fill="#d80621" />
		<path
			d="M18,4.5 L19.4,8.2 L21.4,7.5 L20.5,10.6 L23.5,10.2 L22.6,12 L24.2,13.2 L20.4,14.5 L21,16.2 L18.5,15.8 L18.5,19.5 H17.5 V15.8 L15,16.2 L15.6,14.5 L11.8,13.2 L13.4,12 L12.5,10.2 L15.5,10.6 L14.6,7.5 L16.6,8.2 Z"
			fill="#d80621"
		/>
	</svg>
{:else if code === 'en-gb'}
	<svg
		class="inline-block shrink-0 rounded-[2px] align-middle ring-1 ring-white/25"
		viewBox="0 0 36 24"
		width="18"
		height="12"
		aria-hidden="true"
		focusable="false"
	>
		<rect width="36" height="24" fill="#012169" />
		<path d="M0,0 L36,24 M36,0 L0,24" stroke="#ffffff" stroke-width="4.5" />
		<path d="M0,0 L36,24 M36,0 L0,24" stroke="#c8102e" stroke-width="2.2" />
		<path d="M18,0 V24 M0,12 H36" stroke="#ffffff" stroke-width="7.5" />
		<path d="M18,0 V24 M0,12 H36" stroke="#c8102e" stroke-width="4.5" />
	</svg>
{:else if code === 'de'}
	<svg
		class="inline-block shrink-0 rounded-[2px] align-middle ring-1 ring-white/25"
		viewBox="0 0 36 24"
		width="18"
		height="12"
		aria-hidden="true"
		focusable="false"
	>
		<rect width="36" height="8" y="0" fill="#111111" />
		<rect width="36" height="8" y="8" fill="#dd0000" />
		<rect width="36" height="8" y="16" fill="#ffce00" />
	</svg>
{:else if code === 'fr'}
	<svg
		class="inline-block shrink-0 rounded-[2px] align-middle ring-1 ring-white/25"
		viewBox="0 0 36 24"
		width="18"
		height="12"
		aria-hidden="true"
		focusable="false"
	>
		<rect width="12" height="24" x="0" fill="#002395" />
		<rect width="12" height="24" x="12" fill="#ffffff" />
		<rect width="12" height="24" x="24" fill="#ed2939" />
	</svg>
{:else if code === 'cs'}
	<svg
		class="inline-block shrink-0 rounded-[2px] align-middle ring-1 ring-white/25"
		viewBox="0 0 36 24"
		width="18"
		height="12"
		aria-hidden="true"
		focusable="false"
	>
		<rect width="36" height="12" y="0" fill="#ffffff" />
		<rect width="36" height="12" y="12" fill="#d7141a" />
		<polygon points="0,0 18,12 0,24" fill="#11457e" />
	</svg>
{:else if code === 'la'}
	<svg
		class="inline-block shrink-0 rounded-[2px] align-middle ring-1 ring-white/25"
		viewBox="0 0 36 24"
		width="18"
		height="12"
		aria-hidden="true"
		focusable="false"
	>
		<rect width="36" height="24" fill="#8b1a20" />
		<rect
			x="1.5"
			y="1.5"
			width="33"
			height="21"
			rx="1"
			fill="none"
			stroke="#e5b53a"
			stroke-width="1.4"
		/>
		<text
			x="18"
			y="15.2"
			text-anchor="middle"
			fill="#f7d56e"
			font-family="Georgia,serif"
			font-size="8.4"
			font-weight="700">SPQR</text
		>
	</svg>
{:else}
	<svg
		class="inline-block shrink-0 rounded-[2px] align-middle ring-1 ring-white/25"
		viewBox="0 0 36 24"
		width="18"
		height="12"
		aria-hidden="true"
		focusable="false"
	>
		<rect width="36" height="24" fill="#ffffff" />
		<g fill="#b22234">
			<rect width="36" height="1.85" y="0" />
			<rect width="36" height="1.85" y="3.7" />
			<rect width="36" height="1.85" y="7.4" />
			<rect width="36" height="1.85" y="11.1" />
			<rect width="36" height="1.85" y="14.8" />
			<rect width="36" height="1.85" y="18.5" />
			<rect width="36" height="1.85" y="22.15" />
		</g>
		<rect width="15.5" height="12.95" fill="#3c3b6e" />
		<g fill="#ffffff">
			<circle cx="3" cy="2.6" r="0.8" />
			<circle cx="7.6" cy="2.6" r="0.8" />
			<circle cx="12.2" cy="2.6" r="0.8" />
			<circle cx="5.3" cy="6.4" r="0.8" />
			<circle cx="9.9" cy="6.4" r="0.8" />
			<circle cx="3" cy="10.2" r="0.8" />
			<circle cx="7.6" cy="10.2" r="0.8" />
			<circle cx="12.2" cy="10.2" r="0.8" />
		</g>
	</svg>
{/if}
