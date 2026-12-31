<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/embed/[artist]/[album]/[track]/+page.svelte
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW (100-LEVEL SVELTE 5 EMBED TEMPLATE GUIDE):
	 *   Renders `<StoryCinemaEmbedPlayer />` for a single-song Story Cinema™
	 *   presentation while instructing search engines (`noindex, follow`) to
	 *   index the canonical Song Page instead of the iframe shell.
	 * ============================================================================
	 */
	import StoryCinemaEmbedPlayer from '#lib/components/StoryCinemaEmbedPlayer.svelte';

	let { data } = $props();
</script>

<svelte:head>
	<title>{data.track.title} — Story Cinema™ Embed | {data.album.artist}</title>
	<meta
		name="description"
		content="Fluid Story Cinema™ embedded presentation for {data.track.title} by {data.album.artist} ({data.album.title}) on RaggieSoft Engine Room."
	/>
	<meta name="robots" content="noindex, follow" />
	<link rel="canonical" href={data.canonicalUrl} />
</svelte:head>

<StoryCinemaEmbedPlayer
	title={data.track.title}
	subtitle="{data.album.artist} • {data.album.title}"
	canonicalWatchUrl="{data.canonicalUrl}?stage=1"
	posterUrl={data.track.socialPreview || data.album.socialPreview || data.album.artwork}
	chapters={[data.track]}
/>
