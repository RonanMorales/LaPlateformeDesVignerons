<script>
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import { PromoType } from '$lib/constants.js';

	let {
		items = $bindable([]),
		mode = 'cart',
		labels = {
			product: 'Produit',
			col2: 'Quantité',
			col3: 'Prix Unitaire HT',
			col4: 'Sous-total HT'
		},
		updateCartCount,
		optimisticUpdate,
		actionCell
	} = $props();

	let showSuccessModal = $state(false);
	let lastAdded = $state({ name: '', qty: 0, unite: false });

	function triggerSuccess(name, qty, unite) {
		lastAdded = { name, qty, unite };
		showSuccessModal = true;
	}

	function obtenirTotalLigne(item) {
		return Number(item.total_ht ?? Number(item.prix_unitaire ?? 0) * item.quantite);
	}

	function obtenirPrixUnitaireFinal(item) {
		return Number(item.prix_unitaire_ht_final ?? item.prix_unitaire ?? 0);
	}
</script>

{#if showSuccessModal}
	<div class="modal-open modal z-60">
		<div class="modal-box border-2 border-primary/20 text-center">
			<div
				class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#41C951]/10 text-[#41C951]"
			>
				<Icon icon="mdi:cart-check" width="40" />
			</div>
			<h3 class="text-xl font-bold">Ajouté au panier !</h3>
			<p class="py-6 text-gray-600">
				L'article <span class="font-bold">{lastAdded.name}</span> <br />
				en <span class="font-bold">{lastAdded.qty}</span>
				{lastAdded.unite ? 'unité(s)' : 'bouteilles'} a bien été ajouté au panier.
			</p>
			<div class="modal-action flex flex-col justify-center gap-3 sm:flex-row">
				<button class="btn rounded-xl btn-outline" onclick={() => (showSuccessModal = false)}>
					Continuer mes achats
				</button>
				<a href="/panier" class="btn rounded-xl px-8 btn-primary">Voir mon panier</a>
			</div>
		</div>
		<button class="modal-backdrop" onclick={() => (showSuccessModal = false)}>fermer</button>
	</div>
{/if}

<div class="w-full space-y-4">
	<div
		class="hidden grid-cols-12 gap-4 border-b border-base-200 px-4 pb-2 text-xs font-bold tracking-wider text-gray-400 uppercase md:grid"
	>
		<div class="col-span-4">{labels.product}</div>
		<div class="col-span-2 text-center">{labels.col2}</div>
		<div class="col-span-2 text-center">{labels.col3}</div>
		<div class="col-span-2 text-center">
			{#if mode !== 'history'}{labels.col4}{/if}
		</div>
		{#if mode !== 'detail'}<div class="col-span-2 text-center">Actions</div>{/if}
	</div>

	{#each items as item (item.id_ligne || item.numero_produit)}
		{@const enRupture = item.quantite <= 0}
		{@const prixBaseUnit = Number(item.prix_unitaire_ht_brut ?? item.prix_unitaire ?? 0)}
		{@const prixFinalUnit = obtenirPrixUnitaireFinal(item)}
		{@const totalLigne = obtenirTotalLigne(item)}
		{@const aReduction = prixFinalUnit < prixBaseUnit}

		{@const step = item.vente_unite ? 1 : item.vente_douzaine ? 12 : 6}

		<div
			class="hover:bg-base-50/40 card border border-base-200 bg-white p-4 shadow-sm transition-all md:rounded-none md:border-b md:border-none md:bg-transparent md:p-0 md:shadow-none"
		>
			<div class="grid grid-cols-1 items-center gap-3 md:grid-cols-12 md:gap-4">
				<div class="col-span-1 flex items-center gap-4 md:col-span-4">
					<a
						href="/produit/{item.numero_produit}"
						class="group flex w-full items-center gap-4 outline-none"
					>
						<div
							class="flex h-26 w-17 shrink-0 items-center justify-center rounded-xl border border-base-100 bg-white p-1 shadow-sm transition-transform group-hover:scale-105 md:h-34 md:w-22"
						>
							<img
								src={item.image_url || '/placeholder-wine.png'}
								alt={item.nom}
								class="h-full w-full object-contain"
							/>
						</div>
						<div class="min-w-0 flex-1">
							<div
								class="truncate text-sm leading-tight font-bold text-gray-800 transition-colors group-hover:text-primary md:text-base"
							>
								{item.nom}
							</div>
							<div class="mt-0.5 truncate text-xs text-gray-400">{item.appellation || ''}</div>
							{#if item.type_promo === PromoType.POURCENTAGE}
								<span
									class="mt-1 badge inline-block border-none bg-[#41C951] badge-xs font-bold text-white"
									>-{item.valeur_reduction}%</span
								>
							{:else if item.type_promo === PromoType.LOT_OFFERT}
								<span
									class="mt-1 badge inline-block border-none bg-warning badge-xs font-bold text-gray-800"
									>{item.seuil_achat}+{item.quantite_offerte} Offerts</span
								>
							{:else if item.type_promo === PromoType.MONTANT_FIXE}
								<span
									class="mt-1 badge inline-block border-none bg-[#009DFF] badge-xs font-bold text-white"
									>-{Number(item.valeur_reduction).toFixed(2)} €</span
								>
							{/if}
						</div>
					</a>
				</div>

				<div
					class="col-span-1 flex items-center justify-between border-t pt-2 md:col-span-2 md:justify-center md:border-none md:pt-0"
				>
					<span class="text-xs font-bold text-gray-400 uppercase md:hidden">{labels.col2} :</span>
					<div class="text-center font-medium">
						{#if mode === 'cart' && !item.is_promo_line}
							<div
								class="inline-flex items-center gap-2 rounded-xl border border-base-200 bg-secondary px-2 py-1"
							>
								<form
									method="POST"
									action="?/updateQuantite"
									use:enhance={({ formData }) => {
										const newQty = parseInt(formData.get('quantite'));
										optimisticUpdate(item.id_ligne, newQty);
										return async ({ result, update }) => {
											if (result.type === 'success') {
												updateCartCount(result.data.totalItems);
												await update({ invalidateAll: true });
											}
										};
									}}
								>
									<input type="hidden" name="idLigne" value={item.id_ligne} />
									<button
										type="submit"
										name="quantite"
										value={Number(item.quantite) - step}
										class="p-1 text-gray-500 transition-colors hover:text-primary"
									>
										<Icon icon="ic:round-minus" width="16" />
									</button>
								</form>

								<span class="w-6 text-xs font-bold text-gray-800 md:text-sm">{item.quantite}</span>

								<form
									method="POST"
									action="?/updateQuantite"
									use:enhance={({ formData }) => {
										const newQty = parseInt(formData.get('quantite'));
										optimisticUpdate(item.id_ligne, newQty);
										return async ({ result, update }) => {
											if (result.type === 'success') {
												updateCartCount(result.data.totalItems);
												await update({ invalidateAll: true });
											}
										};
									}}
								>
									<input type="hidden" name="idLigne" value={item.id_ligne} />
									<button
										type="submit"
										name="quantite"
										value={Number(item.quantite) + step}
										class="p-1 text-gray-500 transition-colors hover:text-primary"
									>
										<Icon icon="ic:round-plus" width="16" />
									</button>
								</form>
							</div>
						{:else}
							<span class="text-sm font-bold text-gray-700 md:text-base">
								{mode === 'detail' || item.is_promo_line
									? `x ${item.quantite}`
									: new Date(item.date_derniere_commande).toLocaleDateString('fr-FR')}
							</span>
						{/if}
					</div>
				</div>

				<div class="col-span-1 flex items-center justify-between md:col-span-2 md:justify-center">
					<span class="text-xs font-bold text-gray-400 uppercase md:hidden">{labels.col3} :</span>
					<div class="text-center text-sm font-semibold md:text-base">
						{#if mode === 'detail' || mode === 'cart'}
							{#if aReduction}
								<span class="mr-1.5 text-xs text-gray-400 line-through"
									>{prixBaseUnit.toFixed(2)} €</span
								>
								<span class="font-bold text-primary">{prixFinalUnit.toFixed(2)} €</span>
							{:else}
								<span class="text-gray-700">{prixBaseUnit.toFixed(2)} €</span>
							{/if}
						{:else}
							<span
								class="badge border border-base-200 bg-secondary px-3 py-1 text-xs font-bold text-gray-700 shadow-sm md:text-sm"
							>
								{item.quantite_totale} btes
							</span>
						{/if}
					</div>
				</div>

				{#if mode !== 'history'}
					<div class="col-span-1 flex items-center justify-between md:col-span-2 md:justify-center">
						<span class="text-xs font-bold text-gray-400 uppercase md:hidden">{labels.col4} :</span>
						<div class="text-center text-sm font-bold text-gray-800 md:text-base">
							{totalLigne.toFixed(2)} €
						</div>
					</div>
				{:else}
					<div class="hidden md:col-span-2 md:block"></div>
				{/if}

				<div
					class="col-span-1 flex items-center justify-end border-t pt-2 md:col-span-2 md:justify-center md:border-none md:pt-0"
				>
					{#if mode !== 'detail'}
						{#if enRupture}
							<span class="badge badge-sm font-medium text-white badge-error">Rupture</span>
						{:else if actionCell}
							{@render actionCell(item, triggerSuccess)}
						{/if}
					{/if}
				</div>
			</div>
		</div>
	{/each}
</div>
