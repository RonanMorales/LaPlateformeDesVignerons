<script>
	import ProductCard from '$lib/components/FicheProduitCarte.svelte';
	import Icon from '@iconify/svelte';
	import { favorisMap, initFavoris } from '$lib/favorisMemoire.js';
	let { data } = $props();

	$effect(() => {
		initFavoris(data.favoris);
	});

	let favorisAffiches = $derived(data.favoris.filter((p) => favorisMap.get(p.numero_produit)));
</script>

<svelte:head>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="min-h-screen bg-accent">
	<div class="m-10 rounded-xl bg-secondary px-6 py-3">
		<h2 class="text-xl font-bold">Favoris</h2>
	</div>
	<main class="m-10">
		{#if favorisAffiches.length > 0}
			<div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-2 xl:grid-cols-3">
				{#each favorisAffiches as produit (produit.numero_produit)}
					<div class="animate-in fade-in zoom-in duration-300">
						<ProductCard {produit} />
					</div>
				{/each}
			</div>
		{:else}
			<div class="flex flex-col items-center justify-center space-y-4 py-20 text-center">
				<div class="rounded-full bg-base-100 p-6">
					<Icon icon="mdi:heart-off-outline" width="64" />
				</div>
				<div>
					<p class="text-xl font-bold">Votre liste est vide</p>
					<p>Vous n'avez pas encore ajouté de produits à vos favoris.</p>
				</div>
				<a href="/" class="btn mt-4 rounded-xl px-8 normal-case btn-primary">
					Découvrir notre catalogue
				</a>
			</div>
		{/if}
	</main>
</div>
