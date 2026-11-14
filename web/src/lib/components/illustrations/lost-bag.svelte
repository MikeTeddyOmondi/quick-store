<!-- 404: an empty shopping bag, a magnifying glass sweeping over it, and a
     bobbing question mark. Pure SVG + CSS, themed by the brand tokens. -->
<svg viewBox="0 0 320 240" class="h-auto w-full max-w-sm" role="img" aria-labelledby="lost-title">
	<title id="lost-title">An empty shopping bag being searched with a magnifying glass</title>
	<!-- floor shadow -->
	<ellipse class="shadow" cx="160" cy="214" rx="86" ry="9" fill="currentColor" opacity="0.08" />

	<!-- floating dots -->
	<circle class="float f1" cx="62" cy="70" r="5" fill="var(--brand-accent)" opacity="0.6" />
	<circle class="float f2" cx="262" cy="56" r="4" fill="var(--brand-accent)" opacity="0.45" />
	<circle class="float f3" cx="276" cy="150" r="6" fill="currentColor" opacity="0.12" />

	<g class="bag">
		<!-- handle -->
		<path d="M128 92 C128 58 192 58 192 92" fill="none" stroke="var(--brand-primary)" stroke-width="7" stroke-linecap="round" />
		<!-- body -->
		<path d="M98 92 H222 L232 206 H88 Z" fill="var(--brand-primary)" />
		<path d="M98 92 H222 L224 112 H96 Z" fill="var(--brand-accent)" opacity="0.9" />
		<!-- face -->
		<circle cx="140" cy="146" r="5" fill="var(--brand-surface)" />
		<circle cx="180" cy="146" r="5" fill="var(--brand-surface)" />
		<path d="M146 172 Q160 162 174 172" fill="none" stroke="var(--brand-surface)" stroke-width="4" stroke-linecap="round" />
	</g>

	<!-- question mark -->
	<g class="question">
		<text x="236" y="98" font-size="44" font-weight="700" fill="var(--brand-accent)" font-family="var(--font-display)">?</text>
	</g>

	<!-- magnifying glass -->
	<g class="glass">
		<circle cx="0" cy="0" r="26" fill="var(--brand-surface)" fill-opacity="0.35" stroke="currentColor" stroke-width="7" />
		<path d="M19 19 L42 42" stroke="currentColor" stroke-width="10" stroke-linecap="round" />
	</g>
</svg>

<style>
	.glass {
		transform: translate(110px, 150px);
		animation: sweep 4s ease-in-out infinite;
	}
	.bag {
		transform-origin: 160px 206px;
		animation: wobble 4s ease-in-out infinite;
	}
	.question {
		animation: bob 2.2s ease-in-out infinite;
	}
	.float {
		animation: bob 3s ease-in-out infinite;
	}
	.f2 {
		animation-delay: -1s;
	}
	.f3 {
		animation-delay: -2s;
	}
	@keyframes sweep {
		0%,
		100% {
			transform: translate(104px, 154px) rotate(-8deg);
		}
		50% {
			transform: translate(210px, 140px) rotate(10deg);
		}
	}
	@keyframes wobble {
		0%,
		100% {
			transform: rotate(-2deg);
		}
		50% {
			transform: rotate(2deg);
		}
	}
	@keyframes bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-8px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.glass,
		.bag,
		.question,
		.float {
			animation: none;
		}
	}
</style>
