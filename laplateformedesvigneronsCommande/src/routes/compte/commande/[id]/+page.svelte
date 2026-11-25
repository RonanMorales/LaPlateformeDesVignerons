<script>
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import FicheProduitLigne from '$lib/components/FicheProduitLigne.svelte';
	import { StatutCommande } from '$lib/constants';

	let { data } = $props();

	const order = $derived(data.order);
	const tauxRemise = $derived(Number(data.tauxRemise) || 0);
	const tauxRemiseCodePromo = $derived(Number(data.tauxRemiseCodePromo) || 0);
	const montantRemiseCodePromo = $derived(Number(order?.montant_remise_code_promo) || 0);

	const items = $derived(
		(data.items || []).map((item, index) => ({
			...item,
			id_ligne: item.id_ligne_commande || `line-${index}`,

			nom:
				Number(item.prix_unitaire_ht_final) === 0 && !item.nom.includes('(Offert)')
					? `${item.nom} (Offert - Promotion)`
					: item.nom
		}))
	);

	const statutCommande = $derived(order?.statut || StatutCommande.PREPARATION);

	const totalBouteilles = $derived(items.reduce((acc, item) => acc + item.quantite, 0));
	const totalHTLignes = $derived(items.reduce((acc, item) => acc + Number(item.total_ht), 0));

	let remisesCalculees = $derived.by(() => {
		let totalClient = 0;
		let totalPromo = 0;
		let totalBrut = 0;
		const tauxCode = tauxRemiseCodePromo / 100;

		for (const item of items) {
			const brut = Number(item.prix_unitaire_ht_brut) || 0;
			const final = Number(item.prix_unitaire_ht_final) || 0;
			const quantite = Number(item.quantite) || 0;
			totalBrut += brut * quantite;

			if (tauxCode >= 1) continue;

			const prixApresCodePromo = tauxCode > 0 ? final / (1 - tauxCode) : final;
			const tauxCompte =
				item.eligible_remise_speciale && tauxRemise > 0 ? tauxRemise / 100 : 0;
			const prixAvantRemiseCompte =
				tauxCompte > 0 && tauxCompte < 1 ? prixApresCodePromo / (1 - tauxCompte) : prixApresCodePromo;

			totalClient += Math.max(0, prixAvantRemiseCompte - prixApresCodePromo) * quantite;
			totalPromo += Math.max(0, brut - prixAvantRemiseCompte) * quantite;
		}

		if (tauxCode >= 1) {
			totalClient = 0;
			totalPromo = Math.max(0, totalBrut - montantRemiseCodePromo);
		}

		return { client: totalClient, promo: totalPromo };
	});

	const montantRemiseClient = $derived(remisesCalculees.client);
	const montantRemisesProduit = $derived(remisesCalculees.promo);
	const totalRemiseHT = $derived(
		montantRemiseClient + montantRemisesProduit + montantRemiseCodePromo
	);
</script>

<svelte:head>
	<meta name="robots" content="noindex, follow" />
</svelte:head>

<div class="mx-auto max-w-5xl px-4 py-8">
	<div class="mb-10 flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
		<div class="flex items-center gap-4">
			<a href="/compte?tab=commandes" class="btn btn-circle btn-ghost btn-sm">
				<Icon icon="mdi:arrow-left" width="20" />
			</a>
			<h1 class="text-2xl font-bold">Commande #{order?.numero_commande}</h1>
			<p class="text-gray-500">
				Passée le {order?.date_heure_commande
					? new Date(order.date_heure_commande).toLocaleDateString()
					: ''}
			</p>
		</div>
	</div>

	<div class="m-10 w-full max-w-2xl justify-self-center">
		{#if order?.statut === StatutCommande.ANNULER}
			<ul class="steps w-full">
				<li class="step step-error" data-content="✕">Commande</li>
				<li class="step step-error" data-content="✕">Annulée</li>
			</ul>
		{:else}
			<ul class="steps w-full">
				<li class="step {statutCommande === StatutCommande.PREPARATION ? 'step-primary' : ''}">
					En Préparation
				</li>
				<li class="step {statutCommande === StatutCommande.LIVRAISON ? 'step-primary' : ''}">
					Expédier
				</li>
				<li class="step {statutCommande === StatutCommande.LIVRER ? 'step-primary' : ''}">
					Livrer
				</li>
			</ul>
		{/if}
	</div>

	<div class="mb-8 rounded-3xl border border-base-200 bg-white p-2 shadow-sm">
		<FicheProduitLigne
			{items}
			mode="detail"
			labels={{
				product: 'Produit',
				col2: 'Quantité',
				col3: 'Prix Unitaire HT',
				col4: 'Sous-total HT'
			}}
		/>
	</div>

	<div class="mt-10 flex flex-col items-start justify-between gap-8 border-t pt-8 md:flex-row">
		<div class="w-full space-y-4 md:w-1/2">
			{#if order?.commentaire}
				<div class="rounded-2xl bg-gray-50 p-6">
					<h3 class="mb-2 text-xs font-bold text-gray-400 uppercase">Instructions de livraison</h3>
					<p class="text-gray-600 italic">"{order.commentaire}"</p>
				</div>
			{/if}
		</div>

		<div class="w-full space-y-3 rounded-2xl bg-secondary/5 p-6 md:w-80">
			<h3 class="mb-4 text-sm font-bold text-gray-500 uppercase">Résumé de la commande</h3>

			<div class="flex justify-between text-sm">
				<span class="text-gray-500">Nombre de bouteilles</span>
				<span class="font-bold">{totalBouteilles}</span>
			</div>

			<div class="flex justify-between text-sm">
				<span class="text-gray-500">Total produits (brut)</span>
				<span>{(totalHTLignes + totalRemiseHT).toFixed(2)} €</span>
			</div>

			{#if montantRemisesProduit > 0.005}
				<div class="flex justify-between text-sm font-medium text-[#41C951]">
					<span>Remises produit</span>
					<span>- {montantRemisesProduit.toFixed(2)} €</span>
				</div>
			{/if}

			{#if montantRemiseClient > 0.005}
				<div
					class="flex justify-between rounded-lg border border-primary/10 bg-primary/5 p-1.5 text-sm font-bold text-primary"
				>
					<span>Remise compte client (-{tauxRemise}%)</span>
					<span>- {montantRemiseClient.toFixed(2)} €</span>
				</div>
			{/if}

			{#if Number(order?.montant_remise_code_promo) > 0.005}
				<div class="flex justify-between rounded-lg border border-[#41C951]/10 bg-[#41C951]/5 p-1.5 text-sm font-bold text-[#41C951]">
					<span>Remise code promo (incluse dans les lignes)</span>
					<span>- {Number(order.montant_remise_code_promo).toFixed(2)} €</span>
				</div>
			{/if}

			{#if Number(order?.frais_livraison) > 0}
				<div class="flex justify-between text-sm">
					<span class="text-gray-500">Frais de livraison</span>
					<span>{Number(order.frais_livraison).toFixed(2)} €</span>
				</div>
			{/if}

			<div class="my-2 border-t border-gray-200"></div>

			<div class="flex justify-between text-lg font-bold">
				<span>Total HT</span>
				<span class="text-primary"
					>{order?.montant_total ? Number(order.montant_total).toFixed(2) : '0.00'} €</span
				>
			</div>
		</div>
	</div>
</div>
