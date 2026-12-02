<script>
	import { enhance } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import { updateCartCount } from '$lib/panierMemoire.svelte.js';
	import Icon from '@iconify/svelte';
	import FicheProduitLigne from '$lib/components/FicheProduitLigne.svelte';
	import { page } from '$app/state';
	import { calculerFraisLivraison } from '$lib/utils/frais.js';
	import { onMount, untrack } from 'svelte';

	const extraireLignes = (donneesPage) => donneesPage?.items || [];

	let { data, form } = $props();
	let items = $state(extraireLignes(data).map((item) => ({ ...item })));
	const tauxRemise = $derived(Number(page.data.remiseTaux) || 0);
	const user = $derived(page.data.user);
	const estActif = $derived(user?.statut === 'ACTIF');
	let showOrderModal = $state(false);
	let showSuccessModal = $state(false);
	let commentaire = $state('');
	let isAdding = $state(false);

	onMount(() => {
		let refreshInProgress = false;
		const refreshPageData = async () => {
			if (document.visibilityState !== 'visible' || refreshInProgress) return;
			refreshInProgress = true;
			try {
				const response = await fetch('/api/etat-panier', { cache: 'no-store' });
				if (!response.ok) throw new Error(`Erreur HTTP ${response.status}`);
				const currentSettings = await response.json();
				const settingsChanged =
					!currentSettings.authenticated ||
					currentSettings.saut_palier_auto !== page.data.user?.saut_palier_auto;

				if (settingsChanged) await invalidateAll();
			} catch (error) {
				console.error("Erreur lors de l'actualisation du panier :", error);
			} finally {
				refreshInProgress = false;
			}
		};

		const refreshInterval = window.setInterval(refreshPageData, 5000);
		window.addEventListener('focus', refreshPageData);
		document.addEventListener('visibilitychange', refreshPageData);

		return () => {
			window.clearInterval(refreshInterval);
			window.removeEventListener('focus', refreshPageData);
			document.removeEventListener('visibilitychange', refreshPageData);
		};
	});

	$effect(() => {
		const serverItems = extraireLignes(data);
		items = serverItems.map((item) => ({ ...item }));
	});

	const paliersDegressifs = [36, 90, 150, 360];

	let totalBouteilles = $derived(
		items.reduce((acc, item) => acc + (Number(item.quantite) || 0), 0) +
			(data.promoActive?.type_offre === 'PRODUIT_OFFERT'
				? Number(data.promoActive.quantite_offerte) || 0
				: 0)
	);
	let fraisLivraison = $derived(calculerFraisLivraison(totalBouteilles));

	let totalBouteillesEligibles = $derived(
		items.reduce((acc, item) => {
			if (Number(item.numero_produit) === 520 || !item.eligible_tarif_degressif) return acc;
			return acc + (Number(item.quantite) || 0);
		}, 0) +
			(data.promoActive?.type_offre === 'PRODUIT_OFFERT' &&
			data.promoActive.produit_offert_eligible_tarif_degressif &&
			Number(data.promoActive.numero_produit_offert) !== 520
				? Number(data.promoActive.quantite_offerte) || 0
				: 0)
	);

	let nombrePaliersSautesCodePromo = $derived.by(() => {
		if (data.promoActive?.type_offre === 'SAUT_PALIER') return 1;
		if (
			data.promoActive?.type_offre === 'SAUT_PALIER_CONDITIONNEL' &&
			totalBouteillesEligibles >= Number(data.promoActive.seuil_bouteilles)
		) {
			return Number(data.promoActive.nombre_paliers_sautes) || 0;
		}
		return 0;
	});
	let nombrePaliersSautes = $derived(
		Math.max(user?.saut_palier_auto ? 1 : 0, nombrePaliersSautesCodePromo)
	);
	let sautDemande = $derived(nombrePaliersSautes > 0);

	let infosSautLive = $derived.by(() => {
		let indexBase = 0;
		if (totalBouteillesEligibles >= 360) indexBase = 3;
		else if (totalBouteillesEligibles >= 150) indexBase = 2;
		else if (totalBouteillesEligibles >= 90) indexBase = 1;

		const indexEffectif = sautDemande && totalBouteillesEligibles > 0
			? Math.min(indexBase + nombrePaliersSautes, paliersDegressifs.length - 1)
			: indexBase;

		const aSauteUnPalier = indexEffectif > indexBase;
		const palierEffectif = paliersDegressifs[indexEffectif];

		return {
			indexBase,
			indexEffectif,
			palierBase: paliersDegressifs[indexBase],
			palierEffectif,
			aSauteUnPalier,
			quantiteDecalage: aSauteUnPalier ? Math.max(0, palierEffectif - totalBouteillesEligibles) : 0
		};
	});

	let indexPalierEffectif = $derived(infosSautLive.indexEffectif);
	let tierActuel = $derived(indexPalierEffectif + 1);

	function getTotalCategoriePalier(categorie) {
		const idCategorie = Number(categorie);
		const totalItems = items.reduce((acc, item) => {
			if (Number(item.categorie_palier_exclue) !== idCategorie) return acc;
			return acc + (Number(item.quantite) || 0);
		}, 0);
		const promoOfferte =
			data.promoActive?.type_offre === 'PRODUIT_OFFERT' &&
			Number(data.promoActive.produit_offert_categorie_palier_exclue) === idCategorie
				? Number(data.promoActive.quantite_offerte) || 0
				: 0;
		return totalItems + promoOfferte;
	}

	function getPalierPourQuantite(quantite) {
		if (quantite >= 360) return 4;
		if (quantite >= 150) return 3;
		if (quantite >= 90) return 2;
		return 1;
	}

	function getPalierPourItem(item) {
		return item.categorie_palier_exclue !== null && item.categorie_palier_exclue !== undefined
			? getPalierPourQuantite(getTotalCategoriePalier(item.categorie_palier_exclue))
			: tierActuel;
	}

	function getPrixTier(item, tier = getPalierPourItem(item)) {
		if (item.is_promo_line) return 0;
		const prefix = item.code_tarif?.includes('REVENDEURS') ? 'tarif_rev_' : 'tarif_pro_';
		return Number(item[prefix + tier]) || 0;
	}

	function calculerPrixUnitaire(item, tier = getPalierPourItem(item), remise = tauxRemise) {
		if (item.is_promo_line) return { brut: 0, final: 0 };
		const prixDeBase = getPrixTier(item, tier);
		let prixUnitaireFinal = prixDeBase;
		if (item.type_promo) {
			const reduction = Number(item.valeur_reduction) || 0;
			if (item.type_promo === 'POURCENTAGE') {
				prixUnitaireFinal = prixDeBase * (1 - reduction / 100);
			} else if (item.type_promo === 'MONTANT_FIXE') {
				prixUnitaireFinal = Math.max(0, prixDeBase - reduction);
			}
		}

		if (item.eligible_remise_speciale && remise > 0) {
			prixUnitaireFinal -= prixUnitaireFinal * (remise / 100);
		}
		return { brut: prixDeBase, final: prixUnitaireFinal };
	}

	$effect(() => {
		const remise = tauxRemise;

		for (const item of items) {
			if (item.is_promo_line) continue;
			const qte = Number(item.quantite) || 0;
			const prix = calculerPrixUnitaire(item, getPalierPourItem(item), remise);
			const totalLigne = prix.final * qte;
			const remiseUnitaire = prix.brut - prix.final;

			untrack(() => {
				item.prix_unitaire = prix.final;
				item.prix_unitaire_ht_brut = prix.brut;
				item.prix_unitaire_ht_final = prix.final;
				item.montant_remise_unitaire = remiseUnitaire;
				item.total_ht = totalLigne;
			});
		}
	});

	function getLineTotal(item) {
		return calculerPrixUnitaire(item).final * (Number(item.quantite) || 0);
	}

	let montantRemiseClient = $derived(
		items.reduce((acc, item) => {
			if (item.is_promo_line || !item.eligible_remise_speciale || tauxRemise <= 0) return acc;
			const prixDeBase = getPrixTier(item);
			let pFinal = prixDeBase;
			if (item.type_promo === 'POURCENTAGE') {
				const red = Number(item.valeur_reduction) || 0;
				pFinal = pFinal * (1 - red / 100);
			} else if (item.type_promo === 'MONTANT_FIXE') {
				const red = Number(item.valeur_reduction) || 0;
				pFinal = Math.max(0, pFinal - red);
			}
			return acc + pFinal * (tauxRemise / 100) * (Number(item.quantite) || 0);
		}, 0)
	);

	let totalHTProduits = $derived(items.reduce((acc, item) => acc + getLineTotal(item), 0));
	let montantRemiseCodePromo = $derived.by(() => {
		if (data.promoActive?.type_offre !== 'POURCENTAGE_COMMANDE') return 0;
		const pourcentage = Number(data.promoActive.pourcentage_reduction) || 0;
		return Math.min(
			totalHTProduits,
			Math.round((totalHTProduits * (pourcentage / 100) + Number.EPSILON) * 100) / 100
		);
	});
	let sousTotalHT = $derived(totalHTProduits - montantRemiseCodePromo + fraisLivraison);

	let prochainPalier = $derived.by(() => {
		if (infosSautLive.indexEffectif >= paliersDegressifs.length - 1) return null;

		if (!sautDemande && totalBouteillesEligibles < paliersDegressifs[0]) {
			return {
				palierVise: paliersDegressifs[0],
				seuilBouteilles: paliersDegressifs[0]
			};
		}

		return {
			palierVise: paliersDegressifs[infosSautLive.indexEffectif + 1],
			seuilBouteilles: paliersDegressifs[infosSautLive.indexBase + 1]
		};
	});

	let bouteillesManquantes = $derived(
		prochainPalier ? Math.max(0, prochainPalier.seuilBouteilles - totalBouteillesEligibles) : 0
	);

	function optimisticUpdate(idLigne, newQty) {
		const index = items.findIndex((i) => i.id_ligne === idLigne);
		if (index === -1) return;

		const parentItem = items[index];
		if (parentItem?.is_promo_line) return;

		const promoId = `virtual-promo-${idLigne}`;

		if (newQty <= 0) {
			items.splice(index, 1);
			const promoIndex = items.findIndex((i) => i.id_ligne === promoId);
			if (promoIndex !== -1) items.splice(promoIndex, 1);
		} else {
			parentItem.quantite = newQty;
			const seuil = Number(parentItem.seuil_achat) || 0;
			const promoIndex = items.findIndex((i) => i.id_ligne === promoId);

			if (parentItem.type_promo === 'LOT_OFFERT' && seuil > 0) {
				if (newQty >= seuil) {
					const multiplicateur = Math.floor(newQty / seuil);
					const qOfferte = (Number(parentItem.quantite_offerte) || 0) * multiplicateur;

					if (promoIndex !== -1) {
						items[promoIndex].quantite = qOfferte;
					} else if (qOfferte > 0) {
						items.splice(index + 1, 0, {
							id_ligne: promoId,
							quantite: qOfferte,
							numero_produit: parentItem.numero_produit,
							nom: `${parentItem.nom} (Offert - Promotion)`,
							image_url: parentItem.image_url,
							vente_unite: true,
							vente_douzaine: parentItem.vente_douzaine,
							prix_unitaire: 0,
							total_ht: 0,
							prix_unitaire_ht_brut: 0,
							montant_remise_unitaire: 0,
							prix_unitaire_ht_final: 0,
							is_promo_line: true,
							eligible_tarif_degressif: parentItem.eligible_tarif_degressif,
							categorie_palier_exclue: parentItem.categorie_palier_exclue
						});
					}
				} else if (promoIndex !== -1) {
					items.splice(promoIndex, 1);
				}
			}
		}
	}
</script>

{#if showOrderModal}
	<div class="modal-open modal z-70">
		<div class="modal-box max-w-lg rounded-3xl">
			<h3 class="mb-4 text-lg font-bold">Finaliser ma commande</h3>
			<div class="form-control">
				<label class="label" for="comm">
					<span class="label-text text-xs font-bold text-info uppercase"
						>Instructions de livraison</span
					>
					<span class="label-text-alt {commentaire.length >= 140 ? 'font-bold text-error' : ''}">
						{commentaire.length} / 150
					</span>
				</label>
				<textarea
					id="comm"
					bind:value={commentaire}
					maxlength="150"
					placeholder="Un petit mot pour le vigneron ou le transporteur..."
					class="textarea-bordered textarea h-24 rounded-2xl focus:border-primary focus:outline-none {commentaire.length >=
					140
						? 'textarea-error'
						: ''}"
				></textarea>
			</div>
			<div class="modal-action">
				<button
					type="button"
					class="btn rounded-xl btn-ghost"
					onclick={() => (showOrderModal = false)}>Annuler</button
				>
				<form
					method="POST"
					action="?/validerCommande"
					use:enhance={() => {
						isAdding = true;
						return async ({ result, update }) => {
							isAdding = false;
							if (result.type === 'success') {
								updateCartCount(0);
								showOrderModal = false;
								showSuccessModal = true;
								await update({ invalidateAll: true });
							}
						};
					}}
				>
					<input type="hidden" name="commentaire" value={commentaire} />
					<button type="submit" disabled={isAdding} class="btn rounded-xl px-8 btn-primary">
						{#if isAdding}<span class="loading loading-spinner"></span>{:else}Confirmer et Valider{/if}
					</button>
				</form>
			</div>
		</div>
		<button type="button" class="modal-backdrop" onclick={() => (showOrderModal = false)}
			>fermer</button
		>
	</div>
{/if}

{#if showSuccessModal}
	<div class="modal-open modal z-80">
		<div class="modal-box max-w-md space-y-6 rounded-3xl p-8 text-center">
			<div
				class="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#41C951]/10 text-[#41C951]"
			>
				<Icon icon="mdi:check-circle" width="40" />
			</div>
			<div class="space-y-2">
				<h3 class="text-2xl font-bold text-gray-800">Commande validée !</h3>
				<p class="text-sm leading-relaxed text-gray-500">
					Votre commande a été transmise avec succès. L'équipe logistique s'occupe de la
					préparation.
				</p>
			</div>
			{#if form?.numeroCommande}
				<div class="bg-base-50 rounded-2xl border border-base-200 p-4 text-left">
					<p class="text-sm font-medium text-gray-700">
						<strong>Référence de traitement :</strong>
						<span class="font-bold text-primary">#{form.numeroCommande}</span>
					</p>
					{#if commentaire.trim().length > 0}
						<p
							class="mt-2 border-t border-dashed border-base-200 pt-2 text-xs text-base-content/60 italic"
						>
							"{commentaire}"
						</p>
					{/if}
				</div>
			{/if}
			<div class="modal-action pt-2">
				<button
					class="btn w-full rounded-xl font-bold text-white normal-case shadow-md btn-primary"
					onclick={() => {
						showSuccessModal = false;
						goto('/');
					}}
				>
					<Icon icon="mdi:shopping-outline" width="18" /> Retourner à la boutique
				</button>
			</div>
		</div>
		<button
			type="button"
			class="modal-backdrop"
			onclick={() => {
				showSuccessModal = false;
				goto('/');
			}}>fermer</button
		>
	</div>
{/if}

<svelte:head>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="mx-auto max-w-7xl px-4 py-8">
	<div class="mb-12 w-full rounded-xl bg-secondary px-6 py-3">
		<h2 class="text-xl font-bold">Panier d'achat</h2>
	</div>

	{#if items.length > 0}
		{#snippet deleteAction(item)}
			{#if !item.is_promo_line}
				<form
					method="POST"
					action="?/removeItem"
					use:enhance={() => {
						optimisticUpdate(item.id_ligne, 0);
						return async ({ result, update }) => {
							if (result.type === 'success' && result.data) {
								updateCartCount(result.data.totalItems);
								await update({ invalidateAll: true });
							}
						};
					}}
				>
					<input type="hidden" name="idLigne" value={item.id_ligne} />
					<button type="submit" class="p-1 text-error/50 transition-colors hover:text-error">
						<Icon icon="mdi:delete-outline" width="22" />
					</button>
				</form>
			{:else}
				<span class="badge rounded-lg px-3 py-2 text-xs font-bold badge-warning">Offert</span>
			{/if}
		{/snippet}

		<FicheProduitLigne
			bind:items
			mode="cart"
			{updateCartCount}
			{optimisticUpdate}
			actionCell={deleteAction}
		/>

		<div class="mt-12 flex flex-col items-start justify-between gap-8 md:flex-row">
			<div class="flex items-center gap-6">
				<Icon icon="iconoir:delivery-truck" width="105" height="105" />
				<p class="font-medium">
					Un minimum de <span class="font-bold text-primary">36 bouteilles</span> par commande est nécessaire,
					sinon des frais de livraison de 30 € HT s'appliqueront.
				</p>
			</div>

			<div class="w-full space-y-4 md:w-80">
				{#if !estActif && user}
					<div
						class="alert flex flex-col items-start gap-2 rounded-2xl border-none bg-orange-50 p-4 text-left alert-warning text-orange-900 shadow-sm"
					>
						<div class="flex items-center gap-2 font-bold">
							<Icon icon="mdi:account-clock" width="20" />
							<span>Action requise</span>
						</div>
						<p class="text-xs leading-relaxed">{user.statutMessage}</p>
					</div>
				{/if}

				{#if form?.message && !form?.success}
					<div class="text-center text-sm font-bold text-error">
						{form.message}
					</div>
				{/if}

				{#if sautDemande}
					<div class="alert rounded-xl text-sm alert-[#41C951]">
						<span>
							{#if user?.saut_palier_auto}
								Votre compte bénéficie du <strong>saut de palier automatique</strong>
							{:else if data.promoActive?.type_offre === 'SAUT_PALIER_CONDITIONNEL'}
								Votre code promo débloque <strong>{nombrePaliersSautes} palier(s)</strong>
								à partir de {data.promoActive.seuil_bouteilles} bouteilles éligibles.
							{:else}
								Votre code promo active le <strong>saut de palier</strong>
							{/if}
							{#if infosSautLive.aSauteUnPalier}
								(tarif appliqué : palier {infosSautLive.palierEffectif} bouteilles).
							{:else}
								(vous êtes déjà au palier maximal de 360 bouteilles).
							{/if}
						</span>
					</div>
				{/if}

				{#if data.afficherChampCodePromo}
					<div class="rounded-2xl border border-secondary bg-white p-4">
						<h3 class="mb-2 text-sm font-bold">Code promotionnel</h3>
						{#if data.promoActive}
							<div
								class="flex items-center justify-between rounded-xl bg-[#41C951]/10 p-3 text-sm text-[#41C951]"
							>
								<span class="font-bold">
									Code {data.promoActive.code} actif :
									{#if data.promoActive.type_offre === 'SAUT_PALIER'}
										{#if user?.saut_palier_auto}
											saut de palier automatique déjà actif
										{:else}
											palier {infosSautLive.palierEffectif} btls
										{/if}
									{:else if data.promoActive.type_offre === 'SAUT_PALIER_CONDITIONNEL'}
										Saut de {data.promoActive.nombre_paliers_sautes} palier(s) dès
										{data.promoActive.seuil_bouteilles} bouteilles éligibles
										{#if totalBouteillesEligibles < Number(data.promoActive.seuil_bouteilles)}
											({Number(data.promoActive.seuil_bouteilles) - totalBouteillesEligibles} restantes)
										{/if}
									{:else if data.promoActive.type_offre === 'POURCENTAGE_COMMANDE'}
										-{data.promoActive.pourcentage_reduction}% sur le total HT des produits
									{:else if data.promoActive.type_offre === 'PRODUIT_OFFERT'}
										{data.promoActive.quantite_offerte} × {data.promoActive.produit_offert_nom} offert(s)
									{/if}
								</span>
								<form method="POST" action="?/retirerCodePromo" use:enhance>
									<button type="submit" class="btn text-error btn-ghost btn-xs">Retirer</button>
								</form>
							</div>
						{:else}
							<form method="POST" action="?/appliquerCodePromo" use:enhance class="flex gap-2">
								<input
									type="text"
									name="code_promo"
									placeholder="Ex : BLACKFRIDAY"
									class="input-bordered input input-sm flex-1 rounded-xl uppercase"
									autocomplete="off"
								/>
								<button type="submit" class="btn rounded-xl btn-sm btn-primary">Appliquer</button>
							</form>
							{#if form?.promoError}
								<p class="mt-1 text-xs font-semibold text-error">{form.promoError}</p>
							{/if}
							{#if form?.promoSuccess}
								<p class="mt-1 text-xs font-semibold text-[#41C951]">{form.promoSuccess}</p>
							{/if}
							{#if data.promoError}
								<p class="mt-1 text-xs font-semibold text-error">{data.promoError}</p>
							{/if}
						{/if}
						{#if user?.saut_palier_auto && data.promoActive?.type_offre === 'SAUT_PALIER'}
							<p class="mt-2 text-xs text-gray-500">
								Le code n’ajoute pas de deuxième saut au bénéfice automatique de votre compte.
							</p>
						{/if}
					</div>
				{/if}

				{#if prochainPalier}
					<div class="mb-4 rounded-xl border border-primary/20 bg-primary/5 p-4 shadow-sm">
						<div class="flex items-center gap-3">
							<Icon icon="mdi:tag-plus-outline" class="text-primary" width="24" />
							<div class="flex-1">
								<p class="text-xs font-medium">
									Plus que <strong class="text-sm text-primary"
										>{bouteillesManquantes} bouteilles</strong
									>
									éligibles pour atteindre le palier de
									<strong class="text-primary">{prochainPalier.palierVise}</strong> !
								</p>
								<div class="mt-2 h-1.5 w-full rounded-full bg-base-300">
									<div
										class="h-full rounded-full bg-primary transition-all duration-500"
										style="width: {Math.min(
											100,
											(totalBouteillesEligibles / prochainPalier.seuilBouteilles) * 100
										)}%"
									></div>
								</div>
							</div>
						</div>
					</div>
				{:else}
					<div class="mb-4 rounded-xl border border-[#41C951]/20 bg-[#41C951]/5 p-4">
						<div class="flex items-center gap-3 text-[#41C951]">
							<Icon icon="mdi:check-decagram" width="24" />
							<p class="text-xs font-bold">Vous bénéficiez du tarif dégressif maximal !</p>
						</div>
					</div>
				{/if}

				<div class="space-y-2 text-right">
					{#if montantRemiseClient > 0.001}
						<div class="flex justify-between text-sm font-bold text-primary">
							<span>Remise compte client (-{tauxRemise}%)</span>
							<span>- {montantRemiseClient.toFixed(2)} €</span>
						</div>
					{/if}
					<div class="flex justify-between text-sm text-gray-400">
						<span>Livraison</span>
						<span>{fraisLivraison > 0 ? `${fraisLivraison.toFixed(2)} €` : 'Gratuite'}</span>
					</div>
					{#if montantRemiseCodePromo > 0}
						<div class="flex justify-between text-sm font-bold text-[#41C951]">
							<span>Code promo (-{data.promoActive.pourcentage_reduction}%)</span>
							<span>- {montantRemiseCodePromo.toFixed(2)} €</span>
						</div>
					{/if}
					<div class="flex justify-between border-t pt-2 text-lg font-bold">
						<span>Sous-total HT</span>
						<span class="text-primary">{sousTotalHT.toFixed(2)} €</span>
					</div>
					<div class="flex justify-between text-sm text-gray-400 italic">
						<span>Total de bouteilles</span>
						<span>{totalBouteilles}</span>
					</div>
					<button
						class="btn mt-6 w-full gap-4 rounded-xl normal-case shadow-lg transition-all btn-primary disabled:border-none disabled:bg-base-200 disabled:text-base-content/30"
						onclick={() => (showOrderModal = true)}
						disabled={!estActif}
					>
						{#if !estActif}
							Compte en attente
						{:else}
							Commander <Icon icon="mdi:chevron-right" width="20" />
						{/if}
					</button>
				</div>
			</div>
		</div>
	{:else}
		<div class="py-20 text-center">
			<Icon icon="mdi:cart-outline" width="64" class="mx-auto mb-4 text-gray-200" />
			<p class="text-xl font-bold">Votre panier est vide</p>
			<a href="/" class="btn mt-4 rounded-xl btn-outline">Retourner à la boutique</a>
		</div>
	{/if}
</div>
