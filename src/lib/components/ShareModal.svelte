<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * src/lib/components/ShareModal.svelte — Pop-Up Social Share & Stage Link Dialog
	 * ============================================================================
	 * Plain-English Overview (100-Level JavaScript & Svelte 5 Guide):
	 *   What does this component do, and how does it relate to `ShareSection.svelte`?
	 *     On full Artist, Album, and Song pages, `ShareSection.svelte` is rendered
	 *     inline near the bottom of the page. However, anywhere inside the app—from
	 *     the top toolbar, the bottom Now-Playing bar, the Full-Screen Listening
	 *     Stage, album tracklist rows, or grid cards—we also want a quick "Share"
	 *     button that pops open that exact same UI inside a centered modal overlay!
	 *
	 *     `ShareModal.svelte` provides the accessible modal backdrop (`z-[60]` so
	 *     it layers cleanly even above the `z-50` Full-Screen Listening Stage!),
	 *     close button, and `Escape` key handler, forwarding all song & Stage View
	 *     deep-link options directly into `<ShareSection />`.
	 * ============================================================================
	 */
	import ShareSection from './ShareSection.svelte';

	// Receive modal state (`isOpen`, `onClose` callback) and OpenGraph + Stage View metadata from parent
	let {
		isOpen = false,
		onClose = () => {},
		title = '',
		subtitle = '',
		description = '',
		url = '',
		stageUrl = '',
		socialPreview = '',
		stageSocialPreview = '',
		sharePrompt = 'Share this release with friends and fellow listeners.',
		hasStoryCinema = false,
		sceneCount = 0,
		activeSceneNumber = null,
		activeTimestampSeconds = null,
		defaultUseStage = false,
		stageShows = [],
		selectedShowId = ''
	} = $props();

	/**
	 * Closes modal on Escape key press (`WCAG 2.1 AA` keyboard dismissal requirement),
	 * stopping propagation so pressing `Escape` inside the Share dialog while the
	 * Listening Stage is open behind it closes ONLY the Share dialog!
	 *
	 * @param {KeyboardEvent} e
	 */
	function handleKeydown(e) {
		if (isOpen && e.key === 'Escape') {
			e.stopPropagation();
			onClose();
		}
	}
</script>

<!-- Listen in capture phase so Escape dismisses ShareModal before any underlying Stage modal -->
<svelte:window onkeydowncapture={handleKeydown} />

<!-- Only render the modal overlay DOM when `isOpen` is `true` -->
{#if isOpen}
	<div
		class="fixed inset-0 z-[1150] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
		role="dialog"
		aria-modal="true"
		aria-label="Share {title}"
	>
		<!-- Full-bleed backdrop click area (`tabindex="-1"` keeps keyboard Tab cycling focused on real controls inside the card) -->
		<button
			type="button"
			onclick={() => onClose()}
			class="fixed inset-0 h-full w-full cursor-default"
			aria-label="Close share dialog"
			tabindex="-1"
		></button>

		<!-- Scrollable modal container housing the close button and embedded `<ShareSection />` -->
		<div class="relative z-10 max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl">
			<button
				type="button"
				onclick={() => onClose()}
				class="absolute top-4 right-4 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-slate-700 bg-slate-900/90 text-slate-300 shadow-lg transition-colors hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
				aria-label="Close share modal"
			>
				<svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M6 18L18 6M6 6l12 12"
					/>
				</svg>
			</button>

			<!-- Forward all metadata & Direct Stage View props to `ShareSection` -->
			<ShareSection
				{title}
				{subtitle}
				{description}
				{url}
				{stageUrl}
				{socialPreview}
				{stageSocialPreview}
				{sharePrompt}
				{hasStoryCinema}
				{sceneCount}
				{activeSceneNumber}
				{activeTimestampSeconds}
				{defaultUseStage}
				{stageShows}
				{selectedShowId}
			/>
		</div>
	</div>
{/if}
