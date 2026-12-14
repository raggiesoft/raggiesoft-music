<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * src/lib/components/LanguageSwitcherPill.svelte — 9-Language Quick Switcher
	 * for The Listening Room & Full-Screen Stage View
	 * ============================================================================
	 * Plain-English Overview (100-Level Svelte 5 & Multilingual Accessibility):
	 *   Why have a compact Language Switcher right inside The Listening Room and
	 *   Stage View?
	 *     When a listener opens the Full-Screen Listening Stage (or runs The
	 *     Listening Room as an installed Home Screen / Desktop app), the top
	 *     network bar is tucked behind the theater view. This compact dropdown
	 *     pill lets anyone switch immediately between all 9 supported languages:
	 *       1. English (US)       6. Deutsch
	 *       2. Valdauràn          7. Français
	 *       3. Français (Canada)  8. Čeština
	 *       4. English (UK)       9. Latina (Romana)
	 *       5. English (Canada)
	 *     with zero page reload and zero interruption to the song currently playing,
	 *     while automatically syncing the shared `.raggiesoft.com` language cookie
	 *     (`rs_valdaura_locale`), `<html lang="...">`, and `notranslate` protection
	 *     for Valdauràn!
	 * ============================================================================
	 */

	import { MUSIC_LOCALE_OPTIONS, musicI18n } from '#lib/i18n.svelte.js';
	import LanguageFlagIcon from '#lib/components/LanguageFlagIcon.svelte';

	let {
		/** @type {'header' | 'stage' | 'player'} Visual surface preset ('player' opens upward above the bottom deck) */
		variant = 'header'
	} = $props();

	let isOpen = $state(false);
	let wrapperEl = $state(/** @type {HTMLElement | null} */ (null));

	let activeOption = $derived(
		MUSIC_LOCALE_OPTIONS.find((opt) => opt.code === musicI18n.locale) || MUSIC_LOCALE_OPTIONS[0]
	);

	/**
	 * Opens the 9-language quick menu on normal click, or cycles immediately to
	 * the next language when `Alt`/`Option`-clicked.
	 * @param {MouseEvent} event
	 */
	function handleTriggerClick(event) {
		if (event.altKey) {
			const idx = MUSIC_LOCALE_OPTIONS.findIndex((opt) => opt.code === musicI18n.locale);
			const nextOpt = MUSIC_LOCALE_OPTIONS[(idx + 1) % MUSIC_LOCALE_OPTIONS.length];
			musicI18n.setLocale(nextOpt.code);
			isOpen = false;
			return;
		}
		isOpen = !isOpen;
	}

	/**
	 * Applies the chosen language across The Listening Room and closes the popover.
	 * @param {string} code
	 */
	function chooseLocale(code) {
		musicI18n.setLocale(code);
		isOpen = false;
	}

	// Close the language menu when clicking outside or pressing `Escape`
	$effect(() => {
		if (!isOpen || typeof window === 'undefined') return;
		const onPointerDown = (/** @type {MouseEvent} */ e) => {
			if (wrapperEl && e.target instanceof Node && !wrapperEl.contains(e.target)) {
				isOpen = false;
			}
		};
		const onKeyDown = (/** @type {KeyboardEvent} */ e) => {
			if (e.key === 'Escape') {
				e.stopPropagation();
				isOpen = false;
			}
		};
		window.addEventListener('mousedown', onPointerDown);
		window.addEventListener('keydown', onKeyDown, true);
		return () => {
			window.removeEventListener('mousedown', onPointerDown);
			window.removeEventListener('keydown', onKeyDown, true);
		};
	});
</script>

<!-- `data-no-ui-i18n="true"` preserves each language's authentic native endonym (`Valdauràn`, `Čeština`, etc.) -->
<div bind:this={wrapperEl} class="relative inline-flex" data-no-ui-i18n="true">
	<button
		type="button"
		onclick={handleTriggerClick}
		aria-haspopup="listbox"
		aria-expanded={isOpen}
		aria-label="{musicI18n.t('Language')}: {activeOption.label}"
		title="{musicI18n.t('Language')}: {activeOption.label}"
		class={variant === 'stage'
			? 'inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/90 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-blue-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400'
			: variant === 'player'
				? 'inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-800/85 px-2 py-1 text-[11px] font-bold text-slate-200 transition hover:border-blue-400 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500'
				: 'inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/80 px-2 py-1 text-xs font-semibold text-slate-200 transition-colors hover:border-blue-500/50 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:px-2.5'}
	>
		<LanguageFlagIcon code={activeOption.code} />
		<span>{activeOption.shortBadge}</span>
		<span class="text-[10px] text-slate-400" aria-hidden="true"
			>{variant === 'player' ? '▴' : '▾'}</span
		>
	</button>

	{#if isOpen}
		<div
			role="listbox"
			aria-label={musicI18n.t('Choose Language')}
			class="absolute right-0 z-[1200] w-56 rounded-xl border border-slate-700/90 bg-slate-900/98 p-1.5 shadow-2xl backdrop-blur-xl {variant ===
			'player'
				? 'bottom-full mb-2'
				: 'top-full mt-1.5'}"
		>
			{#each MUSIC_LOCALE_OPTIONS as opt (opt.code)}
				{@const isSelected = opt.code === musicI18n.locale}
				<button
					type="button"
					role="option"
					aria-selected={isSelected}
					lang={opt.htmlLang}
					translate={opt.code === 'x-valdauran' ? 'no' : undefined}
					onclick={() => chooseLocale(opt.code)}
					class="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold transition {opt.code ===
					'x-valdauran'
						? 'notranslate'
						: ''} {isSelected
						? 'bg-blue-600 text-white'
						: 'text-slate-200 hover:bg-slate-800 hover:text-white'}"
				>
					<span class="inline-flex min-w-0 items-center gap-2">
						<LanguageFlagIcon code={opt.code} />
						<span class="truncate">{opt.label}</span>
					</span>
					<span
						class="shrink-0 font-mono text-[10px] {isSelected ? 'text-blue-100' : 'text-slate-400'}"
					>
						{isSelected ? '✓' : opt.shortBadge}
					</span>
				</button>
			{/each}
		</div>
	{/if}
</div>
