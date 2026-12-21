<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * src/lib/components/LinerBookletModal.svelte — Digital Album Liner Booklet
	 * ============================================================================
	 * Plain-English Overview (100-Level Web & Svelte 5 Guide):
	 *   Remember opening the printed gatefold booklet inside a vinyl LP or CD
	 *   jewel case to read the album's story, song credits, and lyrics while
	 *   listening?
	 *   Whenever `player.bookletAlbum` is set (from any Album Showcase page),
	 *   this modal opens a clean, distraction-free Digital Liner Booklet with:
	 *     1. Gatefold Cover & Widescreen Spotlight Art
	 *     2. Dual-Timeline Release Notes (In-Story Year vs. Real-World Publication)
	 *     3. Complete Song-by-Song Story Notes & Printed Lyric Sheets
	 *     4. One-Tap "Save Album Offline" & Companion Book Reader Handoff!
	 * ============================================================================
	 */

	import { player } from '#lib/player.svelte.js';
	import { offlineAudioManager } from '#lib/offlineAudio.svelte.js';
	import { getCompanionNovelInfo } from '#lib/listenerVault.svelte.js';
	import { musicI18n } from '#lib/i18n.svelte.js';
	import { formatAlbumQueue, formatStardustMarkdown } from '#lib/data/musicData.js';

	let album = $derived(player.bookletAlbum);
	let companionNovel = $derived(album ? getCompanionNovelInfo(album) : null);
	let bookletBodyEl = $state(/** @type {HTMLDivElement | null} */ (null));
	let isSavedOffline = $derived(
		album ? offlineAudioManager.isAlbumSaved(album.artistSlug, album.slug) : false
	);
	let isSavingNow = $derived(
		album
			? offlineAudioManager.activeKey === offlineAudioManager.albumKey(album.artistSlug, album.slug)
			: false
	);

	// Reset scroll position to the top whenever a different album's Digital Liner Booklet opens.
	$effect(() => {
		if (album && bookletBodyEl) {
			bookletBodyEl.scrollTop = 0;
		}
	});

	function closeBooklet() {
		player.openBooklet(null);
	}

	/**
	 * Keyboard controller for the open Digital Album Booklet:
	 *   - `Escape` closes the booklet immediately.
	 *   - `ArrowUp` / `ArrowDown` / `PageUp` / `PageDown` / `Home` / `End` scroll
	 *     the scrollable gatefold interior even before clicking inside it!
	 * @param {KeyboardEvent} ev
	 */
	function handleBookletKeydown(ev) {
		if (!album) return;
		if (ev.key === 'Escape' && !ev.defaultPrevented) {
			ev.preventDefault();
			closeBooklet();
			return;
		}
		if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey) return;
		if (!bookletBodyEl || bookletBodyEl.scrollHeight <= bookletBodyEl.clientHeight + 1) return;

		const key = ev.key;
		if (
			key !== 'ArrowDown' &&
			key !== 'ArrowUp' &&
			key !== 'PageDown' &&
			key !== 'PageUp' &&
			key !== 'Home' &&
			key !== 'End'
		) {
			return;
		}

		const target = /** @type {HTMLElement | null} */ (ev.target);
		if (
			target &&
			(target.isContentEditable ||
				target.closest('input, textarea, select, audio, video, [contenteditable="true"]'))
		) {
			return;
		}

		const reduceMotion =
			typeof window !== 'undefined' &&
			window.matchMedia &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const behavior = ev.repeat || reduceMotion ? 'auto' : 'smooth';
		const lineStepPx = 56;
		const pageStepPx = Math.max(120, Math.round(bookletBodyEl.clientHeight * 0.85));

		ev.preventDefault();
		if (key === 'ArrowDown') bookletBodyEl.scrollBy({ top: lineStepPx, behavior });
		else if (key === 'ArrowUp') bookletBodyEl.scrollBy({ top: -lineStepPx, behavior });
		else if (key === 'PageDown') bookletBodyEl.scrollBy({ top: pageStepPx, behavior });
		else if (key === 'PageUp') bookletBodyEl.scrollBy({ top: -pageStepPx, behavior });
		else if (key === 'Home') bookletBodyEl.scrollTo({ top: 0, behavior });
		else if (key === 'End') bookletBodyEl.scrollTo({ top: bookletBodyEl.scrollHeight, behavior });
	}

	async function handleSaveBookletAlbumOffline() {
		if (!album) return;
		const queue = formatAlbumQueue(album);
		await offlineAudioManager.saveAlbumOffline(album, queue);
	}
</script>

<svelte:window onkeydown={handleBookletKeydown} />

{#if album}
	<div
		class="fixed inset-0 z-[1120] flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md sm:p-6"
		role="dialog"
		aria-modal="true"
		aria-labelledby="booklet-modal-title"
	>
		<div
			class="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900 text-slate-100 shadow-2xl"
		>
			<!-- Booklet Header -->
			<div
				class="flex shrink-0 items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/70 px-5 py-3.5"
			>
				<div>
					<span class="text-[11px] font-bold tracking-wider text-blue-400 uppercase">
						Digital Album Booklet • Engine Room Records
					</span>
					<h2 id="booklet-modal-title" class="text-lg font-extrabold text-white">
						{album.title} — {album.artist}
					</h2>
				</div>
				<button
					type="button"
					onclick={closeBooklet}
					class="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
				>
					Close Booklet
				</button>
			</div>

			<!-- Scrollable Gatefold Interior (scrolled via mousewheel, scrollbar, or Arrow/Page keys) -->
			<div
				bind:this={bookletBodyEl}
				role="region"
				aria-labelledby="booklet-modal-title"
				class="flex-1 space-y-6 overflow-y-auto p-5 sm:p-7"
			>
				<!-- Gatefold Artwork & Release Summary -->
				<div class="grid grid-cols-1 gap-5 sm:grid-cols-12">
					<div class="sm:col-span-4">
						<img
							src={album.artwork || '/icons/icon-512.png?v=3'}
							alt="{album.title} Album Sleeve"
							width="280"
							height="280"
							class="aspect-square w-full rounded-xl border border-slate-700 object-cover shadow-lg"
						/>
					</div>
					<div class="flex flex-col justify-between space-y-3 sm:col-span-8">
						<div class="space-y-2">
							<div class="flex flex-wrap gap-2 text-xs font-semibold">
								{#if album.temporalCoverage || album.year}
									<span class="rounded-full bg-slate-800 px-3 py-1 text-blue-300">
										{musicI18n.t(
											`Story Era: ${musicI18n.formatDate(album.temporalCoverage, album.year)}`
										)}
									</span>
								{/if}
								<span class="rounded-full bg-slate-800 px-3 py-1 text-slate-300">
									{musicI18n.t(`Published: ${musicI18n.formatDate(album.datePublished, '2026')}`)}
								</span>
								<span class="rounded-full bg-slate-800 px-3 py-1 text-slate-300">
									{(album.tracks || []).length} Songs
								</span>
							</div>

							{#if album.description}
								<p class="text-sm leading-relaxed text-slate-200">
									{musicI18n.albumDescription(album)}
								</p>
							{/if}
						</div>

						<div class="flex flex-wrap gap-2 pt-2">
							<button
								type="button"
								onclick={() => {
									const q = formatAlbumQueue(album);
									if (q.length > 0) player.loadQueue(q, 0, true);
								}}
								class="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500"
							>
								Play Full Album
							</button>

							<button
								type="button"
								disabled={isSavingNow}
								onclick={handleSaveBookletAlbumOffline}
								class="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-blue-400 hover:text-white disabled:opacity-50"
							>
								{#if isSavingNow}
									{offlineAudioManager.progressLabel || 'Saving Offline…'}
								{:else if isSavedOffline}
									Saved Offline ✓
								{:else}
									Save Album Offline
								{/if}
							</button>

							{#if companionNovel}
								<a
									href={companionNovel.webUrl}
									target="_blank"
									rel="noopener"
									class="rounded-lg border border-blue-500/40 bg-blue-950/40 px-3.5 py-2 text-xs font-semibold text-blue-200 hover:bg-blue-900/50 hover:text-white"
								>
									Companion Book: {companionNovel.bookTitle} &rarr;
								</a>
							{/if}
						</div>
					</div>
				</div>

				{#if album.loreHtml || album.linerNotes}
					<div class="rounded-xl border border-slate-800 bg-slate-950/60 p-5">
						<h3 class="mb-2 text-sm font-bold tracking-wide text-blue-300 uppercase">
							Album Story &amp; Session Notes
						</h3>
						<div class="prose prose-sm max-w-none text-slate-200 prose-invert">
							<!-- eslint-disable-next-line svelte/no-at-html-tags -->
							{@html formatStardustMarkdown(
								musicI18n.albumLinerNotes(album).join('\n\n') || musicI18n.albumDescription(album)
							)}
						</div>
					</div>
				{/if}

				<!-- Complete Track-by-Track Liner Notes & Printed Lyrics -->
				<div class="space-y-4">
					<h3 class="text-sm font-bold tracking-wide text-blue-300 uppercase">
						Track-by-Track Liner Notes &amp; Lyrics
					</h3>
					{#each album.tracks || [] as track, idx (track.id || idx)}
						<article class="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
							<div class="flex flex-wrap items-baseline justify-between gap-2">
								<h4 class="text-base font-bold text-white">
									{track.disc && album.discCount > 1
										? `${musicI18n.t(`Disc ${track.disc}`)} • `
										: ''}{track.track || idx + 1}. {musicI18n.trackTitle(track)}
								</h4>
								<span class="text-xs text-slate-400">
									{track.duration || ''}
									{track.isrc ? ` • ${musicI18n.t(`Recording ID: ${track.isrc}`)}` : ''}
								</span>
							</div>

							{#if track.loreNote}
								<div class="prose prose-sm mt-2 max-w-none text-slate-300 prose-invert">
									<!-- eslint-disable-next-line svelte/no-at-html-tags -->
									{@html musicI18n.trackLoreHtml(track)}
								</div>
							{/if}

							{#if track.lyrics}
								<details
									class="mt-3 rounded-lg border border-slate-800 bg-slate-900/80 px-3.5 py-2"
								>
									<summary class="cursor-pointer text-xs font-semibold text-blue-300">
										Read Printed Lyrics
									</summary>
									<pre
										class="mt-2.5 overflow-x-auto font-sans text-xs leading-relaxed whitespace-pre-wrap text-slate-200">{musicI18n.trackLyricsText(
											track
										)}</pre>
								</details>
							{/if}
						</article>
					{/each}
				</div>
			</div>
		</div>
	</div>
{/if}
