<script>
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';

	let showBanner = $state(false);

	onMount(() => {
		const consent = localStorage.getItem('cookie-consent');
		if (!consent) {
			showBanner = true;
		}
	});

	function acceptCookies() {
		localStorage.setItem('cookie-consent', 'accepted');
		showBanner = false;
	}

	function refuseCookies() {
		localStorage.setItem('cookie-consent', 'refused');
		showBanner = false;
	}
</script>

{#if showBanner}
	<div
		transition:fade
		class="fixed right-6 bottom-6 left-6 z-200 mx-auto max-w-4xl rounded-2xl border border-base-300 bg-white p-6 shadow-2xl md:bottom-10"
	>
		<div class="flex flex-col items-center justify-between gap-6 md:flex-row">
			<div class="space-y-1">
				<h3 class="text-lg font-bold">Respect de votre vie privée 🍷</h3>
				<p class="text-sm text-gray-600">
					Nous utilisons des cookies pour améliorer votre expérience. Certains sont nécessaires au
					panier, d'autres nous aident à voir ce qui vous plaît.
				</p>
			</div>

			<div class="flex shrink-0 gap-3">
				<button onclick={refuseCookies} class="btn rounded-xl normal-case btn-ghost btn-sm">
					Refuser
				</button>
				<button onclick={acceptCookies} class="btn rounded-xl px-6 normal-case btn-sm btn-primary">
					Accepter
				</button>
			</div>
		</div>
	</div>
{/if}
