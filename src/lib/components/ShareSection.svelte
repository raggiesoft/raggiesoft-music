<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * src/lib/components/ShareSection.svelte — Social Share & Direct Stage Link Card
	 * ============================================================================
	 * Plain-English Overview (100-Level JavaScript & Browser Web APIs Guide):
	 *   What does this component do?
	 *     Renders a live preview of how the current Artist, Album, Song, or
	 *     Playlist link will look when pasted into Discord, iMessage, Bluesky, or
	 *     Facebook (`1200x630` OpenGraph card), paired with:
	 *       1. Song Link Destination Switcher (when `stageUrl` is present):
	 *          Lets listeners choose in 1 click between sharing the **Song Page**
	 *          (`/[artist]/[album]/[track]`) OR a **Direct Stage View Link**
	 *          (`/[artist]/[album]/[track]?stage=1`) that opens straight into the
	 *          Full-Screen Story Cinema slideshow (and future music videos!) &
	 *          synchronized sing-along lyrics—plus an optional toggle to start at
	 *          the currently viewed scene or timestamp!
	 *       2. Facebook Share & Bluesky Compose Intent URLs (`encodeURIComponent`
	 *          safely escapes `:`, `/`, `?`, and `&` inside query parameters).
	 *       3. Async Clipboard API (`shareManager.copyUrl(...)`), which copies the
	 *          selected public `https://music.raggiesoft.com` link to the OS
	 *          clipboard and displays `"✓ Copied!"` confirmation.
	 *       4. Web Share API (`navigator.share(shareData)`), opening the native
	 *          iOS / Android / macOS system share sheet and gracefully falling
	 *          back to copying the link on desktop browsers or Windows WebView2!
	 * ============================================================================
	 */
	import { untrack } from 'svelte';
	import { buildStageShareUrl, shareManager, toPublicMusicUrl } from '#lib/share.svelte.js';
	import { musicI18n } from '#lib/i18n.svelte.js';

	// Destructure component inputs via Svelte 5 `$props()` with sensible defaults
	let {
		title = 'Engine Room Records',
		subtitle = 'Official Audio Platform',
		description = '',
		url = 'https://music.raggiesoft.com/',
		stageUrl = '',
		socialPreview = 'https://music.raggiesoft.com/og-image.jpg?v=20261231b',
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

	// Reactive toggle choosing between the standard Song Page URL (`false`) vs. Direct Stage View (`true`).
	// `untrack(...)` reads the initial prop value cleanly on mount, and `$effect` re-syncs when switching songs!
	let useStageLink = $state(untrack(() => Boolean(defaultUseStage && stageUrl)));
	let pickedShowId = $state(untrack(() => String(selectedShowId || stageShows?.[0]?.id || '')));
	let includeCurrentMoment = $state(false);
	let copied = $state(false);
	let copiedStageDirect = $state(false);
	let showEmbedPanel = $state(false);
	let embedMode = $state(/** @type {'fluid-css' | 'auto-height'} */ ('fluid-css'));
	let copiedEmbed = $state(false);
	/** @type {any} */
	let copyTimer = null;
	/** @type {any} */
	let stageCopyTimer = null;
	/** @type {any} */
	let embedCopyTimer = null;

	// Reset link-mode selection whenever the target `url`, `selectedShowId`, or `defaultUseStage` changes
	$effect(() => {
		const hasStage = Boolean(stageUrl);
		const preferStage = Boolean(defaultUseStage && hasStage);
		useStageLink = preferStage;
		pickedShowId = String(selectedShowId || stageShows?.[0]?.id || '');
		includeCurrentMoment = false;
	});

	let activePickedShow = $derived(
		Array.isArray(stageShows) && stageShows.length > 1
			? stageShows.find((s) => s && s.id === pickedShowId) || stageShows[0]
			: null
	);
	let effectiveSceneCount = $derived(
		activePickedShow ? Number(activePickedShow.sceneCount || sceneCount) : sceneCount
	);

	// Determine whether the caller passed a meaningful scene (> 1) or timestamp (>= 3s)
	let canPinCurrentMoment = $derived(
		Boolean(
			stageUrl &&
			((typeof activeSceneNumber === 'number' && activeSceneNumber > 1) ||
				(typeof activeTimestampSeconds === 'number' && activeTimestampSeconds >= 3))
		)
	);

	// Compute the active public `https://music.raggiesoft.com` URL reflecting the user's mode toggle!
	// Note: we pass `stageUrl` (NOT `resolvedStandardUrl`) into `buildStageShareUrl(...)` so
	// 4-segment dedicated per-slideshow URLs (`/.../[track]/[showId]`) stay intact!
	let resolvedStandardUrl = $derived(toPublicMusicUrl(url));
	let resolvedStageUrl = $derived.by(() => {
		const baseStageTarget = activePickedShow?.url || stageUrl;
		if (!baseStageTarget) return '';
		if (includeCurrentMoment && canPinCurrentMoment) {
			return buildStageShareUrl(baseStageTarget, {
				sceneNumber: activeSceneNumber,
				timestampSeconds: activeTimestampSeconds
			});
		}
		return buildStageShareUrl(baseStageTarget);
	});

	let activeShareUrl = $derived(
		useStageLink && resolvedStageUrl ? resolvedStageUrl : resolvedStandardUrl
	);
	let activePreviewImage = $derived(
		useStageLink
			? activePickedShow?.socialPreview || stageSocialPreview || socialPreview
			: socialPreview
	);
	let isPlaylistUrl = $derived(resolvedStandardUrl.includes('/playlists/'));

	// Compute the chromeless `/embed/...` URL and fluid Zero-Fixed-Pixel HTML snippet for Story Cinema™ works!
	let resolvedEmbedUrl = $derived.by(() => {
		if (!hasStoryCinema) return '';
		try {
			const parsed = new URL(resolvedStandardUrl);
			const cleanPath = parsed.pathname.replace(/^\/+|\/+$/g, '');
			if (!cleanPath || cleanPath === 'story-cinema') return '';
			if (cleanPath.startsWith('playlists/')) {
				return `https://music.raggiesoft.com/embed/${cleanPath}`;
			}
			const segments = cleanPath.split('/').filter(Boolean);
			if (segments.length >= 3) {
				const baseTrackPath = segments.slice(0, 3).join('/');
				if (activePickedShow?.id) {
					return `https://music.raggiesoft.com/embed/${baseTrackPath}/${activePickedShow.id}`;
				}
				return `https://music.raggiesoft.com/embed/${baseTrackPath}`;
			}
			return '';
		} catch {
			return '';
		}
	});

	let activeEmbedAspectCss = $derived(
		String(activePickedShow?.aspect || '16:9').trim() === '4:3' ? '4/3' : '16/9'
	);

	let generatedEmbedHtml = $derived.by(() => {
		if (!resolvedEmbedUrl) return '';
		const safeFrameTitle = `Story Cinema™: ${title} — ${subtitle}`.replace(/"/g, '&quot;');
		if (embedMode === 'auto-height') {
			return `<div data-rs-story-cinema-wrap style="width:100%;border-radius:12px;overflow:hidden;background:#020617;">\n  <iframe src="${resolvedEmbedUrl}?autoheight=1" title="${safeFrameTitle}" style="width:100%;aspect-ratio:${activeEmbedAspectCss};border:0;display:block;" loading="lazy" allow="fullscreen"></iframe>\n</div>\n<script async src="https://music.raggiesoft.com/embed.js"><\/script>`;
		}
		return `<div style="width:100%;aspect-ratio:${activeEmbedAspectCss};border-radius:12px;overflow:hidden;background:#020617;">\n  <iframe src="${resolvedEmbedUrl}" title="${safeFrameTitle}" style="width:100%;height:100%;border:0;display:block;" loading="lazy" allow="fullscreen"></iframe>\n</div>`;
	});

	async function copyEmbedSnippet() {
		if (!generatedEmbedHtml) return;
		let ok = false;
		if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
			try {
				await navigator.clipboard.writeText(generatedEmbedHtml);
				ok = true;
			} catch {
				ok = false;
			}
		}
		if (!ok && typeof document !== 'undefined') {
			try {
				const ta = document.createElement('textarea');
				ta.value = generatedEmbedHtml;
				ta.setAttribute('readonly', 'true');
				ta.style.position = 'fixed';
				ta.style.opacity = '0';
				document.body.appendChild(ta);
				ta.select();
				ok = document.execCommand('copy');
				ta.remove();
			} catch {
				ok = false;
			}
		}
		if (ok) {
			copiedEmbed = true;
			if (embedCopyTimer) clearTimeout(embedCopyTimer);
			embedCopyTimer = setTimeout(() => {
				copiedEmbed = false;
			}, 2600);
			shareManager.showToast('Story Cinema™ embed code copied!');
		}
	}

	// `$derived(...)` automatically recomputes social share URLs whenever `activeShareUrl` changes!
	let facebookShareUrl = $derived(
		`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(activeShareUrl)}`
	);

	let blueskyShareUrl = $derived.by(() => {
		const verb =
			useStageLink && hasStoryCinema
				? `Watching the Story Cinema™ presentation for "${title}" (${subtitle}) on RaggieSoft Engine Room!`
				: useStageLink
					? `Singing along to "${title}" (${subtitle}) in Stage View on RaggieSoft Engine Room!`
					: `Listening to "${title}" (${subtitle}) on RaggieSoft Engine Room!`;
		return `https://bsky.app/intent/compose?text=${encodeURIComponent(`${verb} ${activeShareUrl}`)}`;
	});

	/**
	 * Copies the currently selected link (`activeShareUrl`) to the clipboard
	 * and shows `"✓ Copied!"` visual feedback for 2.5 seconds.
	 */
	async function copyShareLink() {
		const ok = await shareManager.copyUrl(
			activeShareUrl,
			'',
			useStageLink
				? hasStoryCinema
					? 'Story Cinema Stage link copied to clipboard!'
					: 'Direct Stage View link copied to clipboard!'
				: 'Link copied to clipboard!'
		);
		if (ok) {
			copied = true;
			if (copyTimer) clearTimeout(copyTimer);
			copyTimer = setTimeout(() => {
				copied = false;
			}, 2500);
		}
	}

	/**
	 * One-click shortcut button that switches straight to Stage View mode and copies
	 * `resolvedStageUrl` immediately, even if the listener had "Song Page" selected!
	 */
	async function copyDirectStageLinkNow() {
		if (!resolvedStageUrl) return;
		useStageLink = true;
		const ok = await shareManager.copyUrl(
			resolvedStageUrl,
			'',
			hasStoryCinema
				? 'Story Cinema Stage link copied to clipboard!'
				: 'Direct Stage View link copied to clipboard!'
		);
		if (ok) {
			copiedStageDirect = true;
			if (stageCopyTimer) clearTimeout(stageCopyTimer);
			stageCopyTimer = setTimeout(() => {
				copiedStageDirect = false;
			}, 2500);
		}
	}

	/**
	 * Opens external social share intent links cleanly in the system browser when
	 * running inside the Windows `ListeningRoom.exe` desktop app (`WebView2`).
	 *
	 * @param {MouseEvent} event
	 * @param {string} targetHref
	 */
	function handleExternalShareClick(event, targetHref) {
		if (typeof window === 'undefined') return;
		const wv = /** @type {any} */ (window).chrome?.webview;
		if (wv && typeof wv.postMessage === 'function') {
			event.preventDefault();
			wv.postMessage({ type: 'OPEN_EXTERNAL_URL', url: targetHref });
		}
	}

	/**
	 * Invokes the native OS share sheet (`navigator.share`) if supported by the browser/device,
	 * falling back cleanly to `copyShareLink()` on desktop browsers or Windows WebView2.
	 */
	async function triggerNativeShare() {
		const shareData = {
			title: useStageLink ? `${title} (Stage View) | ${subtitle}` : `${title} | ${subtitle}`,
			text:
				description ||
				(useStageLink
					? `Watch & sing along to ${title} in Stage View on RaggieSoft Engine Room`
					: `Listen to ${title} on RaggieSoft Engine Room`),
			url: activeShareUrl
		};

		if (
			typeof navigator !== 'undefined' &&
			navigator.share &&
			(!navigator.canShare || navigator.canShare(shareData))
		) {
			try {
				await navigator.share(shareData);
				return;
			} catch {
				// User cancelled native share sheet (`AbortError`); do nothing
				return;
			}
		}

		await copyShareLink();
	}
</script>

<!-- Two-column responsive card (`lg:grid-cols-12`: 7 columns for share controls, 5 columns for visual card preview) -->
<section
	class="overflow-hidden rounded-3xl border border-slate-800/80 bg-slate-900/70 p-6 shadow-xl backdrop-blur-md sm:p-8"
	aria-label="Share {title}"
>
	<div class="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
		<!-- Left Column: Share Controls, Stage Link Switcher & Direct Links (7 cols on lg) -->
		<div class="space-y-4 lg:col-span-7">
			<div
				class="inline-flex items-center gap-2 text-xs font-bold tracking-wider text-blue-400 uppercase"
			>
				<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
					/>
				</svg>
				Spread the Word
			</div>

			<h2 class="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
				Share "{title}"
			</h2>

			<p class="text-xs leading-relaxed text-slate-300 sm:text-sm">
				{musicI18n.t(sharePrompt)}
				{musicI18n.t(
					'Every link includes a widescreen social preview card for Facebook, Bluesky, Discord, Slack, and iMessage.'
				)}
			</p>

			<!-- Song / Playlist Link Destination Switcher: Standard Page vs. Direct Full-Screen Stage View -->
			{#if resolvedStageUrl}
				<div class="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950/75 p-3">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<span class="text-[11px] font-bold tracking-wider text-slate-300 uppercase">
							{Array.isArray(stageShows) && stageShows.length > 1
								? 'Choose which link to share:'
								: isPlaylistUrl
									? 'Where should this playlist link open?'
									: 'Where should this song link open?'}
						</span>
						{#if hasStoryCinema && effectiveSceneCount > 0}
							<span
								class="rounded-full border border-rose-500/45 bg-rose-950/70 px-2.5 py-0.5 text-[10px] font-bold text-rose-200"
							>
								Story Cinema™ Presentation
							</span>
						{/if}
					</div>

					{#if Array.isArray(stageShows) && stageShows.length > 1}
						<div
							class="grid grid-cols-1 gap-2"
							role="radiogroup"
							aria-label="Choose edition picker or direct Story Cinema edition link"
						>
							<button
								type="button"
								role="radio"
								aria-checked={!useStageLink}
								onclick={() => (useStageLink = false)}
								class="flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 {!useStageLink
									? 'border-blue-500/70 bg-blue-950/50 text-white shadow-sm'
									: 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white'}"
							>
								<span class="text-xs font-extrabold">
									Edition Picker Page (Lets Viewer Choose Any Edition)
								</span>
								<span class="mt-0.5 font-mono text-[11px] text-slate-400">
									{resolvedStandardUrl.replace('https://', '')}
								</span>
							</button>

							{#each stageShows as showOpt (showOpt.id)}
								{@const isThisShowSelected = useStageLink && pickedShowId === showOpt.id}
								<button
									type="button"
									role="radio"
									aria-checked={isThisShowSelected}
									onclick={() => {
										pickedShowId = showOpt.id;
										useStageLink = true;
									}}
									class="flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 {isThisShowSelected
										? 'border-rose-500/75 bg-rose-950/50 text-white shadow-sm'
										: 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white'}"
								>
									<span class="text-xs font-extrabold">
										Direct Edition: {showOpt.label}
									</span>
									<span class="mt-0.5 font-mono text-[11px] text-slate-400">
										{toPublicMusicUrl(showOpt.url).replace('https://', '')}
									</span>
								</button>
							{/each}
						</div>
					{:else}
						<div
							class="grid grid-cols-1 gap-2 sm:grid-cols-2"
							role="radiogroup"
							aria-label="Choose link destination"
						>
							<button
								type="button"
								role="radio"
								aria-checked={!useStageLink}
								onclick={() => (useStageLink = false)}
								class="flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 {!useStageLink
									? 'border-blue-500/70 bg-blue-950/50 text-white shadow-sm'
									: 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white'}"
							>
								<span class="text-xs font-extrabold">
									{isPlaylistUrl ? 'Playlist Page (All Chapters)' : 'Song Page'}
								</span>
								<span class="mt-0.5 text-[11px] text-slate-400">
									{isPlaylistUrl
										? 'Chapter breakdown, companion novels & lyrics'
										: 'Lyrics, story notes, credits & streaming apps'}
								</span>
							</button>

							<button
								type="button"
								role="radio"
								aria-checked={useStageLink}
								onclick={() => (useStageLink = true)}
								class="flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 {useStageLink
									? 'border-rose-500/75 bg-rose-950/50 text-white shadow-sm'
									: 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white'}"
							>
								<span class="text-xs font-extrabold">
									{isPlaylistUrl
										? 'Direct Story Cinema Movie'
										: hasStoryCinema
											? 'Direct Stage View (Story Cinema)'
											: 'Direct Stage View'}
								</span>
								<span class="mt-0.5 text-[11px] text-slate-400">
									{isPlaylistUrl
										? 'Opens straight into the continuous multi-chapter Story Cinema™ feature'
										: hasStoryCinema
											? 'Opens straight into the full-screen Story Cinema™ presentation & lyrics'
											: 'Opens straight into full-screen sing-along lyrics'}
								</span>
							</button>
						</div>
					{/if}

					{#if useStageLink && canPinCurrentMoment}
						<label
							class="flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-slate-300 select-none hover:text-white"
						>
							<input
								type="checkbox"
								bind:checked={includeCurrentMoment}
								class="h-4 w-4 rounded border-slate-700 bg-slate-900 text-rose-600 focus:ring-rose-500"
							/>
							<span>
								{#if typeof activeSceneNumber === 'number' && activeSceneNumber > 1}
									Start directly at Scene {activeSceneNumber}
								{:else if typeof activeTimestampSeconds === 'number' && activeTimestampSeconds >= 3}
									Start at current moment ({Math.floor(activeTimestampSeconds / 60)}:{String(
										Math.floor(activeTimestampSeconds % 60)
									).padStart(2, '0')})
								{/if}
							</span>
						</label>
					{/if}
				</div>
			{/if}

			<!-- Direct URL Display Box (`select-all` highlights the full URL when clicked) -->
			<div class="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/90 p-2.5">
				<span class="truncate px-2 font-mono text-xs text-slate-300 select-all">
					{activeShareUrl}
				</span>
				<button
					type="button"
					onclick={copyShareLink}
					class="ml-auto shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 {copied
						? 'bg-emerald-600 text-white'
						: useStageLink
							? 'bg-rose-600 text-white hover:bg-rose-500'
							: 'bg-blue-600 text-white hover:bg-blue-500'}"
				>
					{copied ? '✓ Copied!' : useStageLink ? 'Copy Stage URL' : 'Copy URL'}
				</button>
			</div>

			<!-- Action Buttons (Copy Stage Link, Facebook, Bluesky, Copy Link, Native Share) -->
			<div class="flex flex-wrap items-center gap-2.5 pt-1">
				{#if resolvedStageUrl}
					<button
						type="button"
						onclick={copyDirectStageLinkNow}
						class="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold shadow-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 sm:text-sm {copiedStageDirect
							? 'border-emerald-500 bg-emerald-600 text-white'
							: 'border-rose-500/60 bg-rose-950/60 text-rose-100 hover:border-rose-400 hover:bg-rose-600 hover:text-white'}"
					>
						<span>
							{copiedStageDirect
								? '✓ Stage Link Copied!'
								: hasStoryCinema
									? 'Copy Story Cinema Stage Link'
									: 'Copy Stage View Link'}
						</span>
					</button>
				{/if}

				<!-- Facebook Share Intent -->
				<!-- eslint-disable svelte/no-navigation-without-resolve -->
				<a
					href={facebookShareUrl}
					target="_blank"
					rel="noopener noreferrer"
					onclick={(e) => handleExternalShareClick(e, facebookShareUrl)}
					class="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/90 px-4 py-2.5 text-xs font-bold text-slate-200 shadow-sm transition-all hover:border-blue-500/60 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:text-sm"
					aria-label="Share on Facebook (opens in new tab)"
				>
					<svg class="h-4 w-4 fill-current text-blue-400" viewBox="0 0 24 24">
						<path
							d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3v3h-3v6.95c5.05-.5 9-4.76 9-9.95z"
						/>
					</svg>
					Facebook
				</a>

				<!-- Bluesky Share Intent -->
				<a
					href={blueskyShareUrl}
					target="_blank"
					rel="noopener noreferrer"
					onclick={(e) => handleExternalShareClick(e, blueskyShareUrl)}
					class="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/90 px-4 py-2.5 text-xs font-bold text-slate-200 shadow-sm transition-all hover:border-sky-500/60 hover:bg-slate-800 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:text-sm"
					aria-label="Share on Bluesky (opens in new tab)"
				>
					<svg class="h-4 w-4 fill-current text-sky-400" viewBox="0 0 24 24">
						<path
							d="M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364.136-.02.275-.039.415-.056-.138.022-.276.04-.415.056-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078a8.741 8.741 0 0 1-.415-.056c.14.017.279.036.415.056 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z"
						/>
					</svg>
					Bluesky
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->

				<!-- Copy Link Button -->
				<button
					type="button"
					onclick={copyShareLink}
					class="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/90 px-4 py-2.5 text-xs font-bold text-slate-200 shadow-sm transition-all hover:border-slate-600 hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:text-sm"
				>
					<svg class="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
						/>
					</svg>
					{copied ? 'Link Copied!' : 'Copy Link'}
				</button>

				<!-- Native Device Share Sheet -->
				<button
					type="button"
					onclick={triggerNativeShare}
					class="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/90 px-4 py-2.5 text-xs font-bold text-slate-200 shadow-sm transition-all hover:border-slate-600 hover:bg-slate-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:text-sm"
				>
					<svg class="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
						/>
					</svg>
					More Options...
				</button>

				{#if resolvedEmbedUrl}
					<button
						type="button"
						onclick={() => (showEmbedPanel = !showEmbedPanel)}
						aria-expanded={showEmbedPanel}
						class="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold shadow-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 sm:text-sm {showEmbedPanel
							? 'border-amber-400/75 bg-amber-950/60 text-amber-100'
							: 'border-slate-700/80 bg-slate-800/90 text-slate-200 hover:border-amber-400/60 hover:bg-slate-800 hover:text-white'}"
					>
						<svg class="h-4 w-4 text-amber-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
							<rect x="3" y="5" width="18" height="14" rx="2" stroke-width="2" />
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 9l5 3-5 3V9z" />
						</svg>
						<span>Embed on a Website</span>
					</button>
				{/if}
			</div>

			{#if resolvedEmbedUrl && showEmbedPanel}
				<div class="space-y-3 rounded-2xl border border-amber-500/35 bg-slate-950/90 p-3.5">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<div>
							<h3 class="text-xs font-extrabold tracking-wide text-amber-200 uppercase">
								Embed Story Cinema™ on Your Website
							</h3>
							<p class="mt-0.5 text-[11px] text-slate-400">
								Automatically fills any column width on phones, tablets, and computers without forcing a fixed box size.
							</p>
						</div>
						<button
							type="button"
							onclick={copyEmbedSnippet}
							class="rounded-lg px-3 py-1.5 text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 {copiedEmbed
								? 'bg-emerald-600 text-white'
								: 'bg-amber-500 text-slate-950 hover:bg-amber-400'}"
						>
							{copiedEmbed ? '✓ Embed Code Copied!' : 'Copy Embed Code'}
						</button>
					</div>

					<div
						class="grid grid-cols-1 gap-2 sm:grid-cols-2"
						role="radiogroup"
						aria-label="Choose fluid website embed style"
					>
						<button
							type="button"
							role="radio"
							aria-checked={embedMode === 'fluid-css'}
							onclick={() => (embedMode = 'fluid-css')}
							class="flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 {embedMode ===
							'fluid-css'
								? 'border-amber-400/75 bg-amber-950/45 text-white'
								: 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white'}"
						>
							<span class="text-xs font-extrabold">Fluid Frame (Works Everywhere)</span>
							<span class="mt-0.5 text-[11px] text-slate-400">
								Scales cleanly inside any blog, article, or page builder with no extra script needed
							</span>
						</button>

						<button
							type="button"
							role="radio"
							aria-checked={embedMode === 'auto-height'}
							onclick={() => (embedMode = 'auto-height')}
							class="flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 {embedMode ===
							'auto-height'
								? 'border-amber-400/75 bg-amber-950/45 text-white'
								: 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white'}"
						>
							<span class="text-xs font-extrabold">Auto-Sizing Frame (With Chapter Bar)</span>
							<span class="mt-0.5 text-[11px] text-slate-400">
								Smoothly adjusts height when switching editions or opening chapter &amp; story notes
							</span>
						</button>
					</div>

					<textarea
						readonly
						rows="4"
						aria-label="Fluid Story Cinema™ website embed code"
						value={generatedEmbedHtml}
						onclick={(e) => e.currentTarget.select()}
						class="w-full resize-none rounded-xl border border-slate-800 bg-slate-900/90 p-2.5 font-mono text-[11px] leading-relaxed text-slate-200 focus:border-amber-400 focus:outline-none"
					></textarea>
				</div>
			{/if}
		</div>

		<!-- Right Column: Social Preview Card Visual (5 cols on lg; `aspect-[1200/630]` matches standard OpenGraph 1.91:1 ratio) -->
		<div class="lg:col-span-5">
			<div
				class="overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950/90 shadow-2xl"
			>
				<div class="relative aspect-[1200/630] w-full overflow-hidden bg-slate-900">
					<img
						src={activePreviewImage}
						alt="Social preview card for {title}"
						width="1200"
						height="630"
						decoding="async"
						class="h-full w-full object-cover"
						loading="lazy"
					/>
					<span
						class="absolute top-2.5 right-2.5 rounded px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase backdrop-blur-md {useStageLink
							? 'bg-rose-600/90 text-white'
							: 'bg-black/75 text-slate-200'}"
					>
						{useStageLink ? 'Opens in Stage View' : 'Social Preview'}
					</span>
				</div>
				<div class="border-t border-slate-800/80 p-3.5">
					<p class="font-mono text-[10px] tracking-wider text-slate-400 uppercase">
						{useStageLink
							? musicI18n.t('music.raggiesoft.com • Direct Stage View')
							: 'music.raggiesoft.com'}
					</p>
					<h3 class="mt-0.5 truncate text-sm font-bold text-white">
						{title} — {musicI18n.t(subtitle)}
					</h3>
					{#if description}
						<p class="mt-1 line-clamp-2 text-xs text-slate-400">
							{musicI18n.c(description)}
						</p>
					{/if}
				</div>
			</div>
		</div>
	</div>
</section>
