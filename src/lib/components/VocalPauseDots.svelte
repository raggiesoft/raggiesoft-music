<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * src/lib/components/VocalPauseDots.svelte — Apple Music-Style Three-Dot
	 * Instrumental Break & Vocal-Pause Countdown Indicator (`. .. ...`)
	 * ============================================================================
	 * Plain-English Overview (100-Level Svelte 5, CSS Transitions & Accessibility):
	 *   Why do sing-along lyrics need a vocal-pause indicator?
	 *     When a song enters an instrumental intro, a multi-bar turnaround between
	 *     a chorus and the next verse, or a guitar/synthesizer solo, the singer stops
	 *     singing for several seconds. Just like Apple Music, this component renders
	 *     ONLY three progressive dots (`.` -> `..` -> `...`) with zero stage-direction
	 *     text—appearing smoothly during the break and disappearing as soon as the
	 *     next vocal line begins!
	 *
	 *   How the Three Dots Count Toward the Next Vocal Line:
	 *     1. Three Progressive Stages (`.` -> `..` -> `...`):
	 *        Divides the instrumental break (`0%` to `100%`, from the end of the
	 *        previous sung line right up to the downbeat of the next sung line)
	 *        into three equal thirds (`dotFills = [dot1, dot2, dot3]`):
	 *          - First third (`0%–33%`): Dot 1 lights up (`.`) while Dots 2 & 3 rest
	 *            at a soft track opacity so you see the full 3-beat runway ahead.
	 *          - Middle third (`33%–67%`): Dots 1 & 2 light up (`..`).
	 *          - Final third (`67%–100%`): All 3 dots light up (`...`), giving a
	 *            gentle brightness lift during the final 1.5 seconds (`imminent`)
	 *            so you can take a breath right before the next lyric line hits!
	 *     2. Motion-Safe Accessibility (`WCAG 2.1 AA` & `prefers-reduced-motion`):
	 *        - Uses pure CSS circles (`aria-hidden="true"` on decorative spans while
	 *          the wrapping button provides a plain-English screen-reader label).
	 *        - Automatically rests calmly without pulsing whenever audio playback is
	 *          paused (`!isPlaying`) or when the operating system's Reduce Motion
	 *          preference (`prefersReducedMotion`) is active.
	 * ============================================================================
	 */

	let {
		/** @type {[number, number, number] | number[]} Fill ratios (`0..1`) for each of the 3 dots */
		dotFills = [0, 0, 0],
		/** @type {number} Which dot (`0`, `1`, or `2`) is actively counting right now (`-1` when inactive) */
		activeDotIndex = -1,
		/** @type {boolean} Whether this pause row is currently the active moment in the song */
		isActive = false,
		/** @type {boolean} Whether audio is currently playing (pauses breathing animation when paused) */
		isPlaying = false,
		/** @type {boolean} True during the final ~1.5 seconds right before the singer enters */
		imminent = false,
		/** @type {boolean} Respects OS `prefers-reduced-motion: reduce` */
		prefersReducedMotion = false,
		/** @type {'sm' | 'md' | 'lg'} Dot sizing preset (`sm` = drawer/compact, `md` = Cinema Focus rail, `lg` = Split/Cover Stage) */
		size = 'md',
		/** @type {'rose' | 'blue' | 'emerald'} Accent glow family matching the surrounding view */
		accent = 'blue'
	} = $props();

	// Map the `size` prop (`'sm' | 'md' | 'lg'`) to Tailwind width/height & spacing classes
	// so Cinema Focus, 50/50 Split Stage, and the Karaoke Drawer each get proportional dots.
	let dotSizeClass = $derived(
		size === 'lg' ? 'h-3.5 w-3.5' : size === 'sm' ? 'h-2 w-2' : 'h-2.5 w-2.5'
	);

	let gapClass = $derived(size === 'lg' ? 'gap-2.5' : size === 'sm' ? 'gap-1.5' : 'gap-2');

	// Subtle glow ring color during the final 1.5-second vocal-entry cue
	let imminentGlowClass = $derived(
		accent === 'rose'
			? 'shadow-[0_0_12px_rgba(251,113,133,0.75)]'
			: accent === 'emerald'
				? 'shadow-[0_0_12px_rgba(52,211,153,0.75)]'
				: 'shadow-[0_0_12px_rgba(147,197,253,0.75)]'
	);
</script>

<!--
	Pure Apple Music Three-Dot Row:
	- Left-aligned inline flex row (`inline-flex items-center`) so the three dots sit on
	  the exact same left reading margin as the upcoming lyric words right below them!
	- Zero text labels (`Intro`, `Guitar Solo`, `Outro`, etc.) are ever rendered here.
-->
<span class="inline-flex items-center {gapClass}" aria-hidden="true">
	{#each [0, 1, 2] as dotIdx (dotIdx)}
		{@const rawFill = isActive ? Math.max(0, Math.min(1, Number(dotFills[dotIdx] ?? 0))) : 0}
		{@const dotOpacity = isActive ? (rawFill > 0 ? 0.35 + rawFill * 0.65 : 0.22) : 0.22}
		{@const isCountingDot = isActive && dotIdx === activeDotIndex}
		{@const shouldPulse =
			isActive && isPlaying && !prefersReducedMotion && (isCountingDot || imminent)}
		<span
			class="inline-block rounded-full bg-white transition-[opacity,transform,box-shadow] duration-250 ease-out motion-reduce:transition-none {dotSizeClass} {imminent &&
			isActive
				? imminentGlowClass
				: ''} {shouldPulse ? 'er-vocal-pause-dot-pulse' : ''}"
			style="opacity: {dotOpacity.toFixed(3)}; transform: scale({isActive
				? imminent
					? 1.16
					: rawFill >= 0.99
						? 1.05
						: rawFill > 0
							? 0.94 + rawFill * 0.12
							: 0.84
				: 0.82}); animation-delay: {dotIdx * 140}ms;"
		></span>
	{/each}
</span>

<style>
	/*
	 * Gentle Apple Music-style breathing pulse on the currently-counting dot (`.` -> `..` -> `...`).
	 * Automatically bypassed whenever playback is paused or OS `prefers-reduced-motion: reduce` is enabled!
	 */
	@keyframes erVocalPausePulse {
		0%,
		100% {
			filter: brightness(1);
		}
		50% {
			filter: brightness(1.25);
		}
	}

	.er-vocal-pause-dot-pulse {
		animation: erVocalPausePulse 1.35s ease-in-out infinite;
	}
</style>
