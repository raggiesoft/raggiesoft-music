<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * FILE: src/routes/embed/[artist]/[album]/[track]/[show]/+page.svelte
	 * ============================================================================
	 * PLAIN-ENGLISH OVERVIEW (100-LEVEL SVELTE 5 EMBED TEMPLATE GUIDE):
	 *   Renders `<StoryCinemaEmbedPlayer />` pinned to a specific `stageShows`
	 *   edition (`initialShowId={data.pinnedShow.id}`).
	 * ============================================================================
	 */
	import StoryCinemaEmbedPlayer from '#lib/components/StoryCinemaEmbedPlayer.svelte';

	let { data } = $props();
</script>

<svelte:head>
	<title
		>{data.track.title} ({data.pinnedShow.shortLabel || data.pinnedShow.label}) — Story Cinema™
		Embed</title
	>
	<meta
		name="description"
		content="Fluid Story Cinema™ embedded edition ({data.pinnedShow.label}) for {data.track.title} by {data.album.artist}."
	/>
	<meta name="robots" content="noindex, follow" />
	<link rel="canonical" href={data.canonicalUrl} />
</svelte:head>

<StoryCinemaEmbedPlayer
	title={data.track.title}
	subtitle="{data.album.artist} • {data.pinnedShow.shortLabel || data.pinnedShow.label}"
	canonicalWatchUrl={data.editionWatchUrl}
	posterUrl={data.pinnedShow.socialPreview || data.track.socialPreview || data.album.socialPreview}
	chapters={[data.track]}
	initialShowId={data.pinnedShow.id}
/>
