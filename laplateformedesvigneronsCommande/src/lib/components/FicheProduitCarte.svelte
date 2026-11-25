<script>
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import { favorisMap } from '$lib/favorisMemoire.js';
	import { portal } from '$lib/utils/portal.js';
	import { page } from '$app/state';
	import { PromoType } from '$lib/constants';
	import { CodeTarif } from '$lib/constants.js';

	let { produit } = $props();
	const user = $derived(page.data.user);
	const isAdmin = $derived(user?.role === 'ADMIN');

	let quantite = $state(produit?.vente_unite ? 1 : produit?.vente_douzaine ? 12 : 6);

	$effect(() => {
		if (produit) {
			quantite = produit.vente_unite ? 1 : produit.vente_douzaine ? 12 : 6;
		}
	});

	let isFavori = $derived(produit ? favorisMap.get(produit.numero_produit) || false : false);
	let enRupture = $derived(produit?.quantite <= 0);
	let isAdding = $state(false);
	let showSuccessModal = $state(false);
	let lastAddedQty = $state(0);
	let showLoginMessage = $state(false);

	let hasPromotion = $derived(
		produit && produit.date_debut && produit.date_fin
			? new Date() >= new Date(produit.date_debut) && new Date() <= new Date(produit.date_fin)
			: false
	);

	let promoLabel = $derived.by(() => {
		if (!hasPromotion) return '';
		switch (produit?.type_promo) {
			case PromoType.POURCENTAGE:
				return `-${Math.round(produit.valeur_reduction)}%`;
			case PromoType.MONTANT_FIXE:
				return `-${Number(produit.valeur_reduction).toFixed(2)} €`;
			case PromoType.LOT_OFFERT:
				return `${Math.round(produit.quantite_offerte)} OFFERTS`;
			default:
				return 'PROMO';
		}
	});

	const toggleHeart = () => {
		favorisMap.set(produit.numero_produit, !isFavori);
	};

	const paliers = $derived.by(() => {
		if (!produit) return [];

		const codeNettoye = user?.code_tarif ? user.code_tarif.trim() : '';
		const isRevendeur =
			codeNettoye === CodeTarif.REVENDEURS_FRANCO || codeNettoye.includes('REVENDEURS');

		let tiers = [];
		if (isRevendeur) {
			tiers = [
				{ q: 36, base: Number(produit.tarif_rev_1) || 0 },
				{ q: 90, base: Number(produit.tarif_rev_2) || 0 },
				{ q: 150, base: Number(produit.tarif_rev_3) || 0 },
				{ q: 360, base: Number(produit.tarif_rev_4) || 0 }
			];
		} else {
			tiers = [
				{ q: 36, base: Number(produit.tarif_pro_1) || 0 },
				{ q: 90, base: Number(produit.tarif_pro_2) || 0 },
				{ q: 150, base: Number(produit.tarif_pro_3) || 0 },
				{ q: 360, base: Number(produit.tarif_pro_4) || 0 }
			];
		}

		return tiers.map((tier) => {
			let finalPrice = tier.base;
			if (hasPromotion) {
				if (produit.type_promo === PromoType.POURCENTAGE) {
					finalPrice = tier.base * (1 - produit.valeur_reduction / 100);
				} else if (produit.type_promo === PromoType.MONTANT_FIXE) {
					finalPrice = Math.max(0, tier.base - produit.valeur_reduction);
				}
			}
			return {
				q: tier.q,
				basePrice: tier.base,
				discountedPrice: finalPrice,
				isPromoActive: hasPromotion && produit.type_promo !== PromoType.LOT_OFFERT
			};
		});
	});
</script>

{#if showLoginMessage}
	<div use:portal class="modal-open modal z-1000">
		<div class="modal-box text-center">
			<Icon icon="mdi:account-lock" width="48" class="mx-auto mb-4 text-primary" />
			<h3 class="text-lg font-bold">Action requise</h3>
			<p class="py-4 text-sm text-gray-600">
				Vous devez être **connecté** pour ajouter des produits à vos favoris ou à votre panier.
			</p>
			<div class="modal-action justify-center gap-2">
				<button class="btn btn-ghost" onclick={() => (showLoginMessage = false)}>Annuler</button>
				<a href="/connexion" class="btn px-8 btn-primary">Se connecter</a>
			</div>
		</div>
		<button class="modal-backdrop" onclick={() => (showLoginMessage = false)}>fermer</button>
	</div>
{/if}

{#if showSuccessModal}
	<div use:portal class="modal-open modal z-1000">
		<div class="modal-box border-2 border-primary/20 text-center">
			<div
				class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#41C951]/10 text-[#41C951]"
			>
				<Icon icon="mdi:cart-check" width="40" />
			</div>
			<h3 class="text-xl font-bold">Ajouté au panier !</h3>
			<p class="py-6 text-gray-600">
				L'article <span class="font-bold">{produit.nom}</span> <br />
				en <span class="font-bold">{lastAddedQty}</span>
				{produit.vente_unite ? 'unité(s)' : 'bouteilles'} a bien été ajouté au panier.
			</p>
			<div class="modal-action flex flex-col justify-center gap-3 sm:flex-row">
				<button class="btn rounded-xl btn-outline" onclick={() => (showSuccessModal = false)}
					>Continuer mes achats</button
				>
				<a href="/panier" class="btn rounded-xl px-8 btn-primary"> Voir mon panier </a>
			</div>
		</div>
		<button class="modal-backdrop" onclick={() => (showSuccessModal = false)}>fermer</button>
	</div>
{/if}

<div
	class="group card relative flex h-auto min-h-70 w-full flex-col justify-between rounded-2xl border border-secondary bg-accent p-4 shadow-sm transition-all hover:shadow-md"
>
	{#if !isAdmin}
		<a
			href="/produit/{produit.numero_produit}"
			class="absolute inset-0 z-0"
			aria-label="Voir le produit {produit.nom}"
		></a>
	{/if}

	{#if enRupture}
		<div class="absolute top-4 right-4 z-20">
			<span class="badge border-none font-bold text-white shadow-sm badge-error">Épuisé</span>
		</div>
	{/if}

	{#if hasPromotion}
		<div class="absolute z-20">
			{#if produit.type_promo === PromoType.POURCENTAGE}
				<span class="badge border-none bg-[#41C951] font-bold shadow-sm">{promoLabel}</span>
			{:else if produit.type_promo === PromoType.MONTANT_FIXE}
				<span class="badge border-none bg-[#009DFF] font-bold shadow-sm">{promoLabel}</span>
			{:else if produit.type_promo === PromoType.LOT_OFFERT}
				<span class="badge border-none bg-warning font-bold shadow-sm">{promoLabel}</span>
			{/if}
		</div>
	{/if}

	<div class="pointer-events-none relative z-10 flex gap-4">
		<div class="flex h-36 w-1/3 items-center justify-center rounded-xl bg-white p-1 shadow-sm">
			<img
				src={produit.image_url || '/placeholder-wine.png'}
				alt={produit.nom}
				class="h-full w-full object-contain"
			/>
		</div>
		<div class="w-2/3 space-y-1 overflow-hidden">
			<div class="flex items-start justify-between">
				<h3 class="nom-restreint pr-10 text-sm font-bold text-gray-800" title={produit.nom}>
					{produit.nom}
				</h3>
				{#if user && !isAdmin}
					<form
						method="POST"
						action="/?/actionFavoris"
						use:enhance={() => {
							toggleHeart();
							return async ({ result, update }) => {
								if (result.type === 'failure' && result.status === 401) {
									toggleHeart();
									showLoginMessage = true;
									return;
								}
								if (result.type === 'failure' || result.type === 'error') toggleHeart();
								await update({ invalidateAll: false });
							};
						}}
						class="pointer-events-auto relative z-20"
					>
						<input type="hidden" name="produitId" value={produit.numero_produit} />
						<button
							type="submit"
							class="transition-all hover:scale-110 {isFavori
								? 'text-primary'
								: 'text-info hover:text-primary'}"
						>
							<Icon icon={isFavori ? 'mdi:heart' : 'mdi:heart-outline'} width="24" />
						</button>
					</form>
				{/if}
			</div>
			<p class="mt-5 truncate text-xs text-gray-500" title={produit.appellation}>
				{produit.appellation}
			</p>
			<p class="cuvee-restreinte mt-2 text-xs" title={produit.cuvee}>
				{produit.cuvee}
			</p>
		</div>
	</div>

	<div class="relative z-20 mt-4 flex flex-col gap-2.5">
		{#if user}
			{#if isAdmin}
				<div class="w-full">
					<a
						href="/admin/catalogue/modifier/{produit.numero_produit}"
						class="btn w-full gap-2 rounded-lg btn-sm btn-primary"
					>
						<Icon icon="material-symbols:edit" width="18" /> Modifier
					</a>
				</div>
			{:else}
				{#if enRupture}
					<button
						disabled
						class="btn btn-disabled w-full gap-1 rounded-lg bg-base-200 px-4 normal-case shadow-none btn-sm"
					>
						Rupture
					</button>
				{:else}
					<form
						method="POST"
						action="/?/ajouterAuPanier"
						use:enhance={() => {
							isAdding = true;
							const qtyToSent = quantite;
							return async ({ result, update }) => {
								isAdding = false;
								if (result.type === 'success') {
									lastAddedQty = qtyToSent;
									showSuccessModal = true;
								}
								if (result.type === 'failure' && result.status === 401) showLoginMessage = true;
								await update();
							};
						}}
						class="flex w-full items-center justify-between gap-2"
					>
						<input type="hidden" name="produitId" value={produit.numero_produit} />
						{#if produit.vente_unite}
							<input
								type="number"
								name="quantite"
								bind:value={quantite}
								min="1"
								class="input-bordered input input-sm w-14 appearance-none rounded-lg border-none bg-secondary text-center text-xs"
							/>
						{:else}
							<select
								name="quantite"
								bind:value={quantite}
								class="select-bordered select w-14 rounded-lg border-none bg-secondary select-sm text-xs focus:outline-none"
							>
								{#each produit.vente_douzaine ? [12, 24, 36, 48, 72] : [6, 12, 18, 24, 36] as q}
									<option value={q}>{q}</option>
								{/each}
							</select>
						{/if}
						<button
							type="submit"
							disabled={isAdding}
							class="btn flex-1 gap-1 rounded-lg px-2 normal-case shadow-sm btn-sm btn-primary hover:shadow-md"
						>
							{#if isAdding}
								<span class="loading loading-xs loading-spinner"></span>
							{:else}
								<span class="text-xs">Ajouter au panier</span>
							{/if}
						</button>
					</form>
				{/if}

				<div class="w-full border-t border-secondary/30 pt-2">
					<div class="grid grid-cols-2 gap-1.5">
						{#each paliers as palier}
							<div
								class="flex flex-col justify-center rounded-lg border border-base-200 bg-white/60 p-1 text-center leading-tight"
							>
								<p class="text-[11px] font-bold text-info uppercase">{palier.q} bouteilles</p>
								{#if palier.isPromoActive}
									<div class="flex items-center justify-center gap-1">
										<span class="text-[10px] text-gray-400 line-through"
											>{palier.basePrice.toFixed(2)} € HT</span
										>
										<span class="text-xs font-bold text-primary"
											>{palier.discountedPrice.toFixed(2)} € HT</span
										>
									</div>
								{:else}
									<p class="text-xs font-bold text-primary">{palier.basePrice.toFixed(2)} € HT</p>
								{/if}
							</div>
						{/each}
					</div>
				</div>
			{/if}
		{:else}
			<div class="w-full rounded-lg bg-primary py-2 text-center">
				<a href="/connexion" class="text-[10px] font-bold text-white uppercase hover:underline">
					Connectez-vous pour voir les prix
				</a>
			</div>
		{/if}
	</div>
</div>

<style>
	input::-webkit-outer-spin-button,
	input::-webkit-inner-spin-button {
		-webkit-appearance: none;
		margin: 0;
	}
	.nom-restreint {
		display: -webkit-box;
		-webkit-line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
		text-overflow: ellipsis;
		word-break: break-word;
	}
	.cuvee-restreinte {
		display: -webkit-box;
		-webkit-line-clamp: 4;
		-webkit-box-orient: vertical;
		overflow: hidden;
		text-overflow: ellipsis;
		word-break: break-word;
	}
</style>
