<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/embed/playlists/[slug]/+page.svelte
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW (100-LEVEL SVELTE 5 EMBED TEMPLATE GUIDE):
	 *   Renders `<StoryCinemaEmbedPlayer />` for a multi-chapter Story Cinema™
	 *   Feature (such as the 5-chapter, 42-minute U.S.S. Ad Astra evolution).
	 * ============================================================================
	 */
	import StoryCinemaEmbedPlayer from '#lib/components/StoryCinemaEmbedPlayer.svelte';

	let { data } = $props();
</script>

<svelte:head>
	<title>{data.playlist.title} — Story Cinema™ Feature Embed</title>
	<meta
		name="description"
		content="Fluid multi-chapter Story Cinema™ Feature embed for {data.playlist.title} on RaggieSoft Engine Room."
	/>
	<meta name="robots" content="noindex, follow" />
	<link rel="canonical" href={data.canonicalUrl} />
</svelte:head>

<StoryCinemaEmbedPlayer
	title={data.playlist.title}
	subtitle={data.playlist.subtitle || `${data.chapters.length}-Chapter Story Cinema™ Feature`}
	canonicalWatchUrl="{data.canonicalUrl}?stage=1"
	posterUrl={data.playlist.socialPreview || data.playlist.artwork}
	chapters={data.chapters}
/>
