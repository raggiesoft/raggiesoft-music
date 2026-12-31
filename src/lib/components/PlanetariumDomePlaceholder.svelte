<script>
	/**
	 * @license MIT
	 * ============================================================================
	 * src/lib/components/PlanetariumDomePlaceholder.svelte — 16:9 Planetarium Dome
	 * Theater Orbital Projector ("Work in Progress • Story Cinema™ Scene Being Built")
	 * ============================================================================
	 * Plain-English Overview (100-Level Svelte 5, CSS Geometry & Accessibility Guide):
	 *   What is this component, and why does it exist?
	 *     The Stardust Engine's 2003 *Twin Moons* double feature (*Sanctuary [Zero-G]*
	 *     and *Mile Marker 98*) is set inside the fictional Engine Room Records
	 *     Planetarium dome theater. While the remaining widescreen Story Cinema™
	 *     scene plates are actively in production, any chapter awaiting its final
	 *     Story Cinema™ photography projects this animated pure-CSS orbital dome
	 *     preview inside RaggieSoft Engine Room's 16:9 Stage View, Fullscreen Cinema
	 *     Theater, and embeddable player—matching the live Dome Theater on
	 *     `https://planetarium.raggiesoft.com`!
	 *
	 *   How does it draw planets, eclipses, and spinning space stations with zero images?
	 *     Pure CSS layered `<div>` elements inside an `isolation: isolate` 16:9 frame:
	 *       1. `.pld-sky`: Three layered `radial-gradient(...)` starfields (zero
	 *          external image fetches, so it works 100% offline in installed PWAs!).
	 *       2. `.pld-planet` + `.pld-planet-shadow`: A circular planet sphere shaded
	 *          by a diagonal night-side shadow gradient (or blacked out with a golden
	 *          corona ring during Chapter 7's `eclipse` / Penumbra scene).
	 *       3. `.pld-orbit` + `.pld-moon`: A rotating circular orbit ring carrying a
	 *          moon that rotates WITH the ring—demonstrating real 1:1 synchronous
	 *          tidal lock!
	 *       4. `.pld-extra`: Scene-specific celestial overlays (radar telemetry rings,
	 *          dotted ice-debris rings, spinning `Star City: Orbital Ward` ring
	 *          station, atmospheric reentry plasma, or twin moons at dusk).
	 *
	 *   Accessibility & Photosensitivity Guardrails:
	 *     - Marked clearly upfront with a high-contrast amber badge:
	 *       "Work in Progress • Story Cinema™ Scene Being Built — Planetarium Dome Preview"
	 *     - Zero strobing or flashing (even `impact` uses a calm, steady red glow).
	 *     - Automatically pauses all orbital CSS animations whenever audio is paused
	 *       (`!isPlaying`) or the viewer's device requests `prefers-reduced-motion`.
	 * ============================================================================
	 */

	/**
	 * Component Props (Svelte 5 `$props()` destructuring with safe defaults):
	 * - `scene`: Which orbital projection recipe to display (`'goldilocks'`, `'telemetry'`,
	 *            `'debris'`, `'impact'`, `'spin'`, `'reentry'`, `'eclipse'`, etc.).
	 * - `caption`: The Planetarium Narrator's plain-English space-science / story note.
	 * - `chapterTitle`: Current song/chapter title for the accessible screen-reader label.
	 * - `chapterNumber`: Optional 1-based chapter number inside a 10-chapter feature.
	 * - `totalChapters`: Optional total chapter count (e.g. `10`).
	 * - `isPlaying`: Whether audio playback is currently running (pauses orbit when false).
	 * - `prefersReducedMotion`: Honors OS reduced-motion preference by holding orbits still.
	 * - `compact`: Uses slightly tighter badge padding inside compact embedded players.
	 */
	let {
		scene = 'deep-field',
		caption = '',
		chapterTitle = '',
		chapterNumber = 0,
		totalChapters = 0,
		isPlaying = false,
		prefersReducedMotion = false,
		compact = false
	} = $props();

	// Human-friendly name for each orbital projector mode shown in the top sub-badge
	const SCENE_LABELS = /** @type {Record<string, string>} */ ({
		'tidal-lock': '1:1 Tidal Lock Projection',
		periapsis: 'Periapsis Slingshot Projection',
		'gravity-well': 'Gravitational Well Projection',
		'moon-face': 'Mare Tranquillitatis Projection',
		'deep-field': 'Deep-Space Nebula Projection',
		synchronous: 'Synchronous Orbit Projection',
		eclipse: 'Penumbra Eclipse Projection',
		goldilocks: 'Habitable Goldilocks Zone Projection',
		telemetry: 'Deep-Space Telemetry Signal Projection',
		choir: 'Choral Gallery Zero-G Projection',
		roche: 'Roche Limit Tidal Projection',
		debris: 'Orbital Debris Ring Projection',
		impact: 'Collision Alert Dome Projection',
		station: 'Star City: Orbital Ward Projection',
		spin: 'Rotating Ring Artificial Gravity Projection',
		reentry: 'Atmospheric Reentry Plasma Projection',
		earth: 'Twin Moons Horizon Projection'
	});

	let sceneLabel = $derived(SCENE_LABELS[scene] || 'Planetarium Star Projector');
	let motionPaused = $derived(!isPlaying || prefersReducedMotion);
</script>

<!--
	Outer 16:9 Dome Projection Canvas (`role="img"` exposes a clean descriptive
	summary to screen readers while decorative celestial CSS layers stay `aria-hidden`).
-->
<div
	class="pld-stage {motionPaused ? 'is-motion-paused' : ''} {compact ? 'is-compact' : ''}"
	data-scene={scene}
	role="img"
	aria-label="Work in Progress Planetarium Dome Theater preview for {chapterTitle ||
		'this chapter'}: {sceneLabel}. Final Story Cinema™ widescreen scene is currently being built."
>
	<!-- Layer 1: Multi-stop CSS starfield + subtle copper dome arch rim -->
	<div class="pld-sky" aria-hidden="true"></div>
	<div class="pld-dome-arch" aria-hidden="true"></div>

	<!-- Layer 2: Celestial geometry driven by `data-scene={scene}` CSS recipes -->
	<div class="pld-scene" aria-hidden="true">
		<div class="pld-glow"></div>
		<div class="pld-planet">
			<div class="pld-planet-shadow"></div>
		</div>
		<div class="pld-ring"></div>
		<div class="pld-orbit">
			<div class="pld-moon"></div>
		</div>
		<div class="pld-extra"></div>
	</div>

	<!-- Layer 3: Soft perimeter vignette so white/gold typography always exceeds WCAG AA contrast -->
	<div class="pld-vignette" aria-hidden="true"></div>

	<!-- Layer 4: Clear Upfront "Work in Progress • Story Cinema™ Scene Being Built" Banner -->
	<div class="pld-top-hud">
		<div class="pld-wip-pill">
			<span class="pld-wip-dot" aria-hidden="true"></span>
			<span>Work in Progress &bull; Story Cinema™ Scene Being Built</span>
		</div>
		<div class="pld-dome-subpill">
			Engine Room Records Planetarium &bull; Dome Theater Preview
			{#if chapterNumber > 0 && totalChapters > 0}
				&bull; Ch. {chapterNumber} of {totalChapters}
			{/if}
		</div>
	</div>

	<!-- Layer 5: Planetarium Narrator science/story note (tucked cleanly above bottom controls) -->
	{#if caption && !compact}
		<div class="pld-narrator-box">
			<p class="pld-narrator-kicker">Planetarium Dome Projector &bull; {sceneLabel}</p>
			<p class="pld-narrator-caption">{caption}</p>
		</div>
	{/if}
</div>

<style>
	/* =========================================================================
	   1. OUTER DOME STAGE & STARFIELD
	   ========================================================================= */
	.pld-stage {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: hidden;
		background: radial-gradient(ellipse at 50% 118%, #101b37 0%, #050916 58%, #02040a 100%);
		isolation: isolate;
		user-select: none;
	}

	/* Pure-CSS starfield built from crisp 1px-2px radial dots so zero network files are needed */
	.pld-sky {
		position: absolute;
		inset: 0;
		background-image:
			radial-gradient(1.5px 1.5px at 14% 22%, rgba(255, 250, 240, 0.92) 50%, transparent 100%),
			radial-gradient(1px 1px at 28% 68%, rgba(210, 225, 255, 0.78) 50%, transparent 100%),
			radial-gradient(1.6px 1.6px at 42% 16%, rgba(255, 236, 195, 0.88) 50%, transparent 100%),
			radial-gradient(1px 1px at 57% 34%, rgba(220, 234, 255, 0.72) 50%, transparent 100%),
			radial-gradient(1.5px 1.5px at 73% 20%, rgba(255, 255, 255, 0.9) 50%, transparent 100%),
			radial-gradient(1.2px 1.2px at 86% 42%, rgba(242, 196, 109, 0.84) 50%, transparent 100%),
			radial-gradient(1px 1px at 19% 48%, rgba(225, 236, 255, 0.74) 50%, transparent 100%),
			radial-gradient(1.4px 1.4px at 66% 74%, rgba(255, 248, 232, 0.82) 50%, transparent 100%),
			radial-gradient(1px 1px at 82% 72%, rgba(205, 222, 255, 0.75) 50%, transparent 100%),
			radial-gradient(1.2px 1.2px at 35% 82%, rgba(255, 244, 224, 0.76) 50%, transparent 100%);
		background-size: 420px 260px;
		opacity: 0.92;
	}

	/* Subtle architectural planetarium dome rib arch across the upper sky */
	.pld-dome-arch {
		position: absolute;
		inset: 3% 4% -35% 4%;
		border-radius: 50% 50% 0 0 / 42% 42% 0 0;
		border-top: 1px solid rgba(242, 196, 109, 0.22);
		box-shadow: inset 0 18px 48px rgba(242, 196, 109, 0.05);
		pointer-events: none;
	}

	/* =========================================================================
	   2. CELESTIAL PROJECTOR LAYERS (PLANET, RING, TIDAL-LOCK ORBIT & EXTRAS)
	   ========================================================================= */
	.pld-scene {
		position: absolute;
		inset: 0;
		--planet-a: #9fb4d8;
		--planet-b: #2c3d63;
		--glow: rgba(120, 150, 230, 0.26);
	}

	.pld-glow {
		position: absolute;
		inset: 0;
		background: radial-gradient(circle at 50% 56%, var(--glow) 0%, transparent 56%);
	}

	.pld-planet {
		position: absolute;
		left: 50%;
		top: 57%;
		width: 27%;
		aspect-ratio: 1;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, var(--planet-a) 0%, var(--planet-b) 75%);
		box-shadow: 0 0 56px var(--glow);
		overflow: hidden;
	}

	.pld-planet-shadow {
		position: absolute;
		inset: 0;
		background: linear-gradient(110deg, transparent 35%, rgba(2, 4, 10, 0.86) 76%);
	}

	.pld-ring {
		position: absolute;
		left: 50%;
		top: 57%;
		width: 50%;
		aspect-ratio: 3.4;
		transform: translate(-50%, -50%) rotate(-12deg);
		border-radius: 50%;
		border: 6px solid rgba(230, 210, 170, 0.56);
		box-shadow: 0 0 18px rgba(230, 210, 170, 0.3);
		display: none;
	}

	.pld-orbit {
		position: absolute;
		left: 50%;
		top: 57%;
		width: 56%;
		aspect-ratio: 1;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		border: 1px dashed rgba(200, 215, 255, 0.2);
		animation: pld-orbit-spin 56s linear infinite;
	}

	.pld-moon {
		position: absolute;
		left: 50%;
		top: -4.2%;
		width: 8.5%;
		aspect-ratio: 1;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 50% 85%, #f4efe2 0%, #b9b2a2 60%, #5c5850 100%);
		box-shadow: 0 0 14px rgba(255, 250, 235, 0.38);
	}

	.pld-extra {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	@keyframes pld-orbit-spin {
		to {
			transform: translate(-50%, -50%) rotate(360deg);
		}
	}

	@keyframes pld-signal-pulse {
		0% {
			transform: translate(-50%, -50%) scale(0.22);
			opacity: 0.82;
		}
		100% {
			transform: translate(-50%, -50%) scale(1.65);
			opacity: 0;
		}
	}

	@keyframes pld-station-spin {
		to {
			transform: translate(-50%, -50%) rotate(-360deg);
		}
	}

	/* =========================================================================
	   3. CHAPTER-SPECIFIC DOME RECIPES
	   ========================================================================= */
	.pld-stage[data-scene='periapsis'] .pld-orbit {
		transform: translate(-50%, -50%) scaleY(0.45);
		animation: none;
	}
	.pld-stage[data-scene='periapsis'] .pld-moon {
		top: auto;
		bottom: -3%;
		width: 11%;
	}
	.pld-stage[data-scene='periapsis'] .pld-scene {
		--glow: rgba(140, 190, 255, 0.35);
	}

	.pld-stage[data-scene='gravity-well'] .pld-extra {
		background: repeating-radial-gradient(
			circle at 50% 57%,
			transparent 0 32px,
			rgba(150, 180, 255, 0.13) 32px 34px
		);
		-webkit-mask-image: radial-gradient(circle at 50% 57%, #000 20%, transparent 62%);
		mask-image: radial-gradient(circle at 50% 57%, #000 20%, transparent 62%);
	}

	.pld-stage[data-scene='moon-face'] .pld-scene {
		--glow: rgba(255, 248, 230, 0.18);
	}
	.pld-stage[data-scene='moon-face'] .pld-planet {
		width: 36%;
		background:
			radial-gradient(circle at 38% 40%, rgba(70, 72, 80, 0.55) 0 9%, transparent 10%),
			radial-gradient(circle at 56% 36%, rgba(70, 72, 80, 0.5) 0 7%, transparent 8%),
			radial-gradient(circle at 48% 58%, rgba(70, 72, 80, 0.45) 0 11%, transparent 12%),
			radial-gradient(circle at 40% 35%, #f2eee3 0%, #a9a497 70%, #6d6a62 100%);
	}
	.pld-stage[data-scene='moon-face'] .pld-orbit {
		display: none;
	}

	.pld-stage[data-scene='deep-field'] .pld-planet,
	.pld-stage[data-scene='deep-field'] .pld-orbit {
		display: none;
	}
	.pld-stage[data-scene='deep-field'] .pld-glow {
		background:
			radial-gradient(ellipse 45% 30% at 40% 45%, rgba(150, 90, 210, 0.35), transparent 70%),
			radial-gradient(ellipse 35% 25% at 62% 60%, rgba(60, 140, 210, 0.3), transparent 70%);
	}

	.pld-stage[data-scene='synchronous'] .pld-orbit {
		animation-duration: 28s;
	}

	.pld-stage[data-scene='eclipse'] .pld-planet {
		background: #020308;
		box-shadow:
			0 0 0 2px rgba(255, 220, 160, 0.86),
			0 0 40px 8px rgba(255, 200, 120, 0.45),
			0 0 120px 30px rgba(255, 170, 90, 0.18);
	}
	.pld-stage[data-scene='eclipse'] .pld-planet-shadow {
		display: none;
	}
	.pld-stage[data-scene='eclipse'] .pld-ring {
		display: block;
		border-color: rgba(255, 215, 160, 0.42);
	}
	.pld-stage[data-scene='eclipse'] .pld-orbit {
		display: none;
	}

	.pld-stage[data-scene='goldilocks'] .pld-scene {
		--planet-a: #9fe0c8;
		--planet-b: #1d5b6e;
		--glow: rgba(255, 200, 120, 0.24);
	}
	.pld-stage[data-scene='goldilocks'] .pld-extra {
		background: radial-gradient(
			circle at 14% 34%,
			rgba(255, 214, 140, 0.92) 0 3.2%,
			rgba(255, 190, 100, 0.26) 8.5%,
			transparent 26%
		);
	}

	.pld-stage[data-scene='telemetry'] .pld-extra::before,
	.pld-stage[data-scene='telemetry'] .pld-extra::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 34%;
		width: 23%;
		aspect-ratio: 1;
		border-radius: 50%;
		border: 2px solid rgba(140, 220, 255, 0.65);
		animation: pld-signal-pulse 3.2s ease-out infinite;
	}
	.pld-stage[data-scene='telemetry'] .pld-extra::after {
		animation-delay: 1.6s;
	}
	.pld-stage[data-scene='telemetry'] .pld-orbit {
		animation-play-state: paused;
	}

	.pld-stage[data-scene='choir'] .pld-scene {
		--glow: rgba(255, 210, 140, 0.22);
	}
	.pld-stage[data-scene='choir'] .pld-planet {
		width: 22%;
		top: 48%;
	}
	.pld-stage[data-scene='choir'] .pld-orbit {
		top: 48%;
		width: 44%;
	}
	.pld-stage[data-scene='choir'] .pld-extra {
		background: radial-gradient(
			ellipse 70% 22% at 50% 100%,
			rgba(255, 205, 130, 0.44),
			transparent 70%
		);
	}

	.pld-stage[data-scene='roche'] .pld-scene {
		--planet-a: #f2b36b;
		--planet-b: #6b2d14;
		--glow: rgba(255, 150, 80, 0.26);
	}
	.pld-stage[data-scene='roche'] .pld-planet {
		width: 33%;
	}
	.pld-stage[data-scene='roche'] .pld-orbit {
		width: 45%;
		animation-duration: 18s;
	}
	.pld-stage[data-scene='roche'] .pld-moon {
		transform: translateX(-50%) scaleX(1.35);
	}

	.pld-stage[data-scene='debris'] .pld-scene {
		--planet-a: #d7c3a0;
		--planet-b: #4a3a26;
	}
	.pld-stage[data-scene='debris'] .pld-ring {
		display: block;
		border-width: 9px;
		border-style: dotted;
		border-color: rgba(220, 230, 255, 0.58);
	}
	.pld-stage[data-scene='debris'] .pld-orbit {
		display: none;
	}

	/* Steady, non-flashing red alert glow for "Impact" (100% photosensitive-safe) */
	.pld-stage[data-scene='impact'] .pld-scene {
		--planet-a: #b9a6a6;
		--planet-b: #3b2222;
		--glow: rgba(220, 60, 70, 0.32);
	}
	.pld-stage[data-scene='impact'] .pld-extra {
		background: radial-gradient(
			ellipse at 50% 50%,
			transparent 40%,
			rgba(190, 30, 45, 0.36) 100%
		);
	}
	.pld-stage[data-scene='impact'] .pld-orbit {
		animation-play-state: paused;
	}

	.pld-stage[data-scene='station'] .pld-extra::before,
	.pld-stage[data-scene='spin'] .pld-extra::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 38%;
		width: 24%;
		aspect-ratio: 1;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		border: 6px solid rgba(220, 230, 245, 0.82);
		background: conic-gradient(
			from 0deg,
			transparent 0 22%,
			rgba(220, 230, 245, 0.5) 22% 24%,
			transparent 24% 47%,
			rgba(220, 230, 245, 0.5) 47% 49%,
			transparent 49% 72%,
			rgba(220, 230, 245, 0.5) 72% 74%,
			transparent 74% 97%,
			rgba(220, 230, 245, 0.5) 97% 99%,
			transparent 99%
		);
		box-shadow: 0 0 24px rgba(160, 200, 255, 0.36);
		animation: pld-station-spin 38s linear infinite;
	}
	.pld-stage[data-scene='spin'] .pld-extra::before {
		animation-duration: 14s;
	}
	.pld-stage[data-scene='station'] .pld-planet,
	.pld-stage[data-scene='spin'] .pld-planet {
		top: 90%;
		width: 68%;
	}
	.pld-stage[data-scene='station'] .pld-scene,
	.pld-stage[data-scene='spin'] .pld-scene {
		--planet-a: #8fc0ea;
		--planet-b: #12345c;
	}
	.pld-stage[data-scene='station'] .pld-orbit,
	.pld-stage[data-scene='spin'] .pld-orbit {
		display: none;
	}

	.pld-stage[data-scene='reentry'] .pld-planet {
		top: 104%;
		width: 118%;
	}
	.pld-stage[data-scene='reentry'] .pld-scene {
		--planet-a: #7fb3e0;
		--planet-b: #0d2a4d;
		--glow: rgba(255, 150, 60, 0.36);
	}
	.pld-stage[data-scene='reentry'] .pld-extra {
		background: radial-gradient(
			ellipse 18% 30% at 50% 42%,
			rgba(255, 255, 240, 0.95) 0%,
			rgba(255, 190, 90, 0.76) 30%,
			rgba(255, 110, 40, 0.32) 60%,
			transparent 80%
		);
	}
	.pld-stage[data-scene='reentry'] .pld-orbit {
		display: none;
	}

	.pld-stage[data-scene='earth'] .pld-planet {
		top: 112%;
		width: 148%;
	}
	.pld-stage[data-scene='earth'] .pld-scene {
		--planet-a: #6fa36a;
		--planet-b: #1d3a2c;
		--glow: rgba(255, 170, 100, 0.35);
	}
	.pld-stage[data-scene='earth'] .pld-extra {
		background:
			radial-gradient(circle at 30% 28%, #f4efe2 0 2.2%, transparent 2.6%),
			radial-gradient(circle at 70% 22%, #e9e2d0 0 1.8%, transparent 2.2%),
			linear-gradient(0deg, rgba(255, 150, 80, 0.4) 0%, transparent 45%);
	}
	.pld-stage[data-scene='earth'] .pld-orbit {
		display: none;
	}

	/* Pause orbital rotation when audio is paused or OS reduced-motion is active */
	.pld-stage.is-motion-paused .pld-orbit,
	.pld-stage.is-motion-paused .pld-extra::before,
	.pld-stage.is-motion-paused .pld-extra::after {
		animation-play-state: paused !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.pld-orbit,
		.pld-extra::before,
		.pld-extra::after {
			animation: none !important;
		}
	}

	/* =========================================================================
	   4. STATUS PILLS & NARRATOR OVERLAY
	   ========================================================================= */
	.pld-vignette {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			180deg,
			rgba(3, 6, 15, 0.68) 0%,
			transparent 28%,
			transparent 62%,
			rgba(3, 6, 15, 0.82) 100%
		);
		pointer-events: none;
	}

	.pld-top-hud {
		position: absolute;
		top: 0.75rem;
		left: 0.75rem;
		right: 0.75rem;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		text-align: center;
		pointer-events: none;
	}

	.pld-wip-pill {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.28rem 0.85rem;
		border-radius: 999px;
		background: rgba(54, 30, 7, 0.88);
		border: 1px dashed rgba(251, 191, 36, 0.82);
		color: #fef3c7;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45);
		backdrop-filter: blur(6px);
	}

	.pld-wip-dot {
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 50%;
		background: #fbbf24;
		box-shadow: 0 0 8px rgba(251, 191, 36, 0.9);
		flex-shrink: 0;
	}

	.pld-dome-subpill {
		padding: 0.16rem 0.68rem;
		border-radius: 999px;
		background: rgba(8, 13, 28, 0.78);
		border: 1px solid rgba(148, 163, 184, 0.28);
		color: #cbd5e1;
		font-size: 0.67rem;
		font-weight: 700;
		letter-spacing: 0.03em;
	}

	.pld-narrator-box {
		position: absolute;
		left: 1rem;
		right: 4.75rem;
		bottom: 3.6rem;
		z-index: 2;
		max-width: 34rem;
		padding: 0.55rem 0.85rem;
		border-radius: 0.85rem;
		background: rgba(6, 10, 22, 0.76);
		border: 1px solid rgba(242, 196, 109, 0.28);
		backdrop-filter: blur(6px);
		pointer-events: none;
	}

	.pld-narrator-kicker {
		margin: 0;
		font-size: 0.65rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #fcd34d;
	}

	.pld-narrator-caption {
		margin: 0.2rem 0 0;
		font-size: 0.76rem;
		line-height: 1.4;
		color: #e2e8f0;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	@media (max-width: 640px) {
		.pld-narrator-box {
			display: none;
		}
		.pld-wip-pill {
			font-size: 0.63rem;
			padding: 0.22rem 0.65rem;
		}
		.pld-dome-subpill {
			font-size: 0.6rem;
		}
	}
</style>
