<!-- 500: a plug pulled out of its wall socket, swinging on its cable, with
     sparks flickering at the gap. Pure SVG + CSS, themed by the brand tokens. -->
<svg viewBox="0 0 320 240" class="h-auto w-full max-w-sm" role="img" aria-labelledby="unplugged-title">
	<title id="unplugged-title">A plug that has come out of its socket, sparking</title>

	<!-- wall socket -->
	<g>
		<rect x="196" y="58" width="96" height="124" rx="18" fill="var(--brand-primary)" />
		<rect x="212" y="74" width="64" height="92" rx="12" fill="var(--brand-surface)" opacity="0.12" />
		<rect x="228" y="100" width="9" height="22" rx="3" fill="var(--brand-surface)" />
		<rect x="251" y="100" width="9" height="22" rx="3" fill="var(--brand-surface)" />
		<circle cx="244" cy="142" r="5" fill="var(--brand-surface)" />
	</g>

	<!-- sparks at the gap -->
	<g class="sparks" fill="var(--brand-accent)" stroke="var(--brand-accent)" stroke-width="4" stroke-linecap="round">
		<path class="spark s1" d="M178 98 L166 90" fill="none" />
		<path class="spark s2" d="M180 116 L164 116" fill="none" />
		<path class="spark s3" d="M178 134 L166 142" fill="none" />
		<path class="spark s4" d="M170 106 l6 -10 l2 8 l6 -10" fill="none" stroke-width="3" />
	</g>

	<!-- cable + plug, swinging from the left -->
	<g class="plug">
		<path d="M14 214 C60 214 70 150 112 124" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" />
		<g transform="translate(112 102) rotate(-8)">
			<rect x="0" y="0" width="44" height="44" rx="10" fill="currentColor" />
			<rect x="44" y="9" width="16" height="7" rx="2" fill="var(--brand-accent)" />
			<rect x="44" y="28" width="16" height="7" rx="2" fill="var(--brand-accent)" />
			<!-- face -->
			<circle cx="14" cy="18" r="3.5" fill="var(--brand-surface)" />
			<circle cx="30" cy="18" r="3.5" fill="var(--brand-surface)" />
			<path d="M14 32 Q22 26 30 32" fill="none" stroke="var(--brand-surface)" stroke-width="3" stroke-linecap="round" />
		</g>
	</g>

	<ellipse cx="160" cy="222" rx="120" ry="7" fill="currentColor" opacity="0.06" />
</svg>

<style>
	.plug {
		transform-origin: 14px 214px;
		animation: swing 2.8s ease-in-out infinite;
	}
	.spark {
		animation: flicker 1.1s steps(2, end) infinite;
	}
	.s2 {
		animation-delay: -0.3s;
	}
	.s3 {
		animation-delay: -0.6s;
	}
	.s4 {
		animation-delay: -0.15s;
	}
	@keyframes swing {
		0%,
		100% {
			transform: rotate(0deg);
		}
		50% {
			transform: rotate(-5deg);
		}
	}
	@keyframes flicker {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.plug,
		.spark {
			animation: none;
		}
	}
</style>
