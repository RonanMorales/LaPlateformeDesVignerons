<script>
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import { favorisMap, initFavoris } from '$lib/favorisMemoire.js';
	import { CodeTarif, PromoType } from '$lib/constants.js';
	import { onMount } from 'svelte';

	let { data, form } = $props();
	const user = $derived(data.user);
	const p = $derived(data.produit);

	let showReassortModal = $state(false);
	let showSuccessModal = $state(false);
	let lastAddedQty = $state(0);
	let dateVal = $state('');
	let qtyVal = $state('');
	let quantite = $state(6);
	let isAdding = $state(false);

	const tomorrow = new Date();
	tomorrow.setDate(tomorrow.getDate() + 1);
	const minDateStr = tomorrow.toISOString().split('T')[0];

	$effect(() => {
		if (p) {
			initFavoris([p]);
			quantite = p.vente_unite ? 1 : p.vente_douzaine ? 12 : 6;
		}
		if (form) {
			if (form.reassortError) showReassortModal = true;
			if (form.values) {
				dateVal = form.values.date || '';
				qtyVal = form.values.quantite || '';
			}
		}
	});

	let isFavori = $derived(p ? favorisMap.get(p.numero_produit) || false : false);
	let enRupture = $derived(p?.quantite <= 0);
	let isValid = $derived(!errorMessage && quantite > 0 && !enRupture);

	let hasPromotion = $derived(
		p && p.date_debut && p.date_fin
			? new Date() >= new Date(p.date_debut) && new Date() <= new Date(p.date_fin)
			: false
	);

	let promoLabel = $derived.by(() => {
		if (!hasPromotion) return '';
		switch (p?.type_promo) {
			case PromoType.POURCENTAGE:
				return `-${Math.round(p.valeur_reduction)}%`;
			case PromoType.MONTANT_FIXE:
				return `-${Number(p.valeur_reduction).toFixed(2)} €`;
			case PromoType.LOT_OFFERT:
				return `${Math.round(p.quantite_offerte)} offert(s)`;
			default:
				return 'Promotion';
		}
	});

	let promoAmount = $derived.by(() => {
		if (!hasPromotion) return null;
		if (p.type_promo === PromoType.POURCENTAGE) return `${Math.round(p.valeur_reduction)} %`;
		if (p.type_promo === PromoType.MONTANT_FIXE)
			return `${Number(p.valeur_reduction).toFixed(2)} €`;
		if (p.type_promo === PromoType.LOT_OFFERT)
			return `${Math.round(p.quantite_offerte)} bouteilles offertes`;
		return null;
	});

	function formatDate(dateString) {
		return dateString
			? new Date(dateString).toLocaleDateString('fr-FR', {
					day: '2-digit',
					month: 'long',
					year: 'numeric'
				})
			: '';
	}

	const stepSize = $derived(p?.vente_douzaine ? 12 : 6);
	let totalPhysique = $derived.by(() => {
		let t = quantite;
		if (hasPromotion && p?.type_promo === PromoType.LOT_OFFERT && p.seuil_achat > 0) {
			t += Math.floor(quantite / p.seuil_achat) * (Number(p.quantite_offerte) || 0);
		}
		return t;
	});

	let errorMessage = $derived.by(() => {
		if (!p) return null;
		if (quantite <= 0) return 'La quantité doit être supérieure à 0.';
		if (!p.vente_unite) {
			if (totalPhysique < stepSize)
				return `Le minimum est de ${stepSize} bouteilles physiques (1 carton).`;
			if (totalPhysique % stepSize !== 0) {
				const suggLowPhys = Math.floor(totalPhysique / stepSize) * stepSize;
				const suggHighPhys = Math.ceil(totalPhysique / stepSize) * stepSize;
				const getPaidFromPhys = (phys) => {
					if (!hasPromotion || p.type_promo !== PromoType.LOT_OFFERT || !p.seuil_achat) return phys;
					const batchPhys = p.seuil_achat + (Number(p.quantite_offerte) || 0);
					const fullBatches = Math.floor(phys / batchPhys);
					const remainder = phys % batchPhys;
					return fullBatches * p.seuil_achat + remainder;
				};
				const suggLowPaid = getPaidFromPhys(suggLowPhys);
				const suggHighPaid = getPaidFromPhys(suggHighPhys);
				return `Le carton se complète avec l'offre (total: ${totalPhysique}). Essayez ${suggLowPaid > 0 ? suggLowPaid : getPaidFromPhys(stepSize)} ou ${suggHighPaid} payantes.`;
			}
		}
		return null;
	});

	function updateCartons(n) {
		const nouveauxCartons = Math.max(0, n);
		if (p?.vente_unite) {
			const resteBouteilles = quantite === 1 ? 0 : quantite % stepSize;
			quantite = nouveauxCartons * stepSize + resteBouteilles;
		} else {
			let targetTotal = nouveauxCartons * stepSize;
			let paid = targetTotal;
			if (hasPromotion && p?.type_promo === PromoType.LOT_OFFERT && p.seuil_achat > 0) {
				const batchPhys = p.seuil_achat + (Number(p.quantite_offerte) || 0);
				const fullBatches = Math.floor(targetTotal / batchPhys);
				const remainder = targetTotal % batchPhys;
				paid = fullBatches * p.seuil_achat + remainder;
			}
			quantite = paid;
		}
	}

	let nbCartons = $derived(Math.floor(totalPhysique / stepSize));
	function updateQuantite(val) {
		quantite = val;
	}

	const isRevendeur = $derived(user?.code_tarif === CodeTarif.REVENDEURS_FRANCO);

	const paliers = $derived.by(() => {
		if (!p) return [];
		let tiers = [];
		if (isRevendeur) {
			tiers = [
				{ q: 36, base: Number(p.tarif_rev_1) || 0 },
				{ q: 90, base: Number(p.tarif_rev_2) || 0 },
				{ q: 150, base: Number(p.tarif_rev_3) || 0 },
				{ q: 360, base: Number(p.tarif_rev_4) || 0 }
			];
		} else {
			tiers = [
				{ q: 36, base: Number(p.tarif_pro_1) || 0 },
				{ q: 90, base: Number(p.tarif_pro_2) || 0 },
				{ q: 150, base: Number(p.tarif_pro_3) || 0 },
				{ q: 360, base: Number(p.tarif_pro_4) || 0 }
			];
		}
		return tiers.map((tier) => {
			let finalPrice = tier.base;
			if (hasPromotion) {
				if (p.type_promo === 'POURCENTAGE') {
					finalPrice = tier.base * (1 - p.valeur_reduction / 100);
				} else if (p.type_promo === 'MONTANT_FIXE') {
					finalPrice = Math.max(0, tier.base - p.valeur_reduction);
				}
			}
			return {
				q: tier.q,
				basePrice: tier.base,
				discountedPrice: finalPrice,
				isPromoActive: hasPromotion && p.type_promo !== 'LOT_OFFERT'
			};
		});
	});

	const metaDescription = $derived(
		p
			? `Découvrez le ${p.nom}, un vin ${p.type_vin || 'de qualité'}. Commande directe vigneron pour les professionnels du CHR.`
			: ''
	);
	const pageTitle = $derived(
		p ? `${p.nom} | La Plateforme des Vignerons` : 'La Plateforme des Vignerons'
	);
</script>

<svelte:head>
	<title>{pageTitle}</title>
	<meta name="description" content={metaDescription} />
	{#if p?.numero_produit}
		<link
			rel="canonical"
			href="https://www.commande.laplateformedesvignerons.com/produit/{p.numero_produit}"
		/>
	{/if}

	<!-- RÈGLES CSS D'IMPRESSION -->
	{@html `
    <style>
        @media print {
            /* On force une marge physique en HAUT et en BAS de chaque page (15mm) mais 0 sur les côtés */
            @page { 
                margin-top: 15mm; 
                margin-bottom: 15mm; 
                margin-left: 0; 
                margin-right: 0; 
                size: A4 portrait; 
            }
            
            body { 
                background-color: white !important; 
                -webkit-print-color-adjust: exact !important; 
                print-color-adjust: exact !important; 
            }
            
            /* SÉCURITÉ MAXIMUM : On cache toutes les navbars et footers du site public */
            header, nav, footer, .navbar, .admin-container header, .drawer-side, .no-print { 
                display: none !important; 
            }
            
            /* On enlève les marges du squelette SvelteKit */
            main, .admin-content, .admin-container, .drawer-content { 
                padding: 0 !important; 
                margin: 0 !important; 
                max-width: 100% !important;
                overflow: visible !important;
            }
            
            /* Le conteneur principal */
            #zone-impression {
                width: 210mm !important;
                min-height: 297mm !important;
                /* On a retiré le padding top/bottom car géré par @page. Reste 15mm sur les côtés */
                padding: 0 15mm !important; 
                box-shadow: none !important;
                border: none !important;
                margin: 0 !important;
            }

            /* Règle vitale pour empêcher l'imprimante de couper un paragraphe en deux */
            .eviter-coupure { 
                break-inside: avoid; 
                page-break-inside: avoid;
            }
        }
    </style>
    `}
</svelte:head>

<!-- ========================================== -->
<!-- INTERFACE WEB NORMALE (Cachée à l'impression via "no-print") -->
<!-- ========================================== -->
<div class="no-print min-h-screen bg-accent pb-20 font-sans text-base-content">
	<!-- Modales... -->
	{#if showReassortModal && p}
		<div class="modal-open modal z-50">
			<div class="modal-box max-w-md rounded-3xl border-2 border-primary/10 bg-white">
				<h3 class="flex items-center gap-2 text-xl font-bold text-primary">
					<Icon icon="mdi:clock-edit-outline" /> Demande de réassort
				</h3>
				{#if form?.success}
					<div
						class="mt-4 alert rounded-xl border-none bg-[#41C951] font-bold alert-success shadow-md"
					>
						<Icon icon="mdi:check-circle" width="24" />
						<span>{form.message}</span>
					</div>
				{/if}
				<form
					method="POST"
					action="?/demanderReassort"
					use:enhance={() => {
						return async ({ result, update }) => {
							await update();
							if (result.type === 'success') {
								setTimeout(() => {
									showReassortModal = false;
								}, 2500);
							}
						};
					}}
					class="mt-6 flex flex-col gap-4"
				>
					<input type="hidden" name="numero_produit" value={p.numero_produit} />
					<div class="form-control">
						<label class="label pt-0" for="reassortQuantite">
							<span
								class="label-text text-[10px] font-bold {form?.errors?.quantite
									? 'text-error'
									: 'text-info'} uppercase">Quantité souhaitée</span
							>
						</label>
						<input
							id="reassortQuantite"
							name="quantite"
							type="number"
							bind:value={qtyVal}
							placeholder="Ex: 12"
							class="input-bordered input h-12 rounded-xl focus:border-primary focus:outline-none {form
								?.errors?.quantite
								? 'border-error bg-error/5'
								: ''}"
						/>
						{#if form?.errors?.quantite}
							<p class="mt-1 ml-2 flex items-center gap-1 text-xs font-medium text-error">
								<Icon icon="mdi:alert-circle-outline" />
								{form.errors.quantite}
							</p>
						{/if}
					</div>
					<div class="form-control">
						<label class="label pt-0" for="reassortDate">
							<span
								class="label-text text-[10px] font-bold {form?.errors?.date
									? 'text-error'
									: 'text-info'} uppercase">Date de livraison souhaitée</span
							>
						</label>
						<input
							id="reassortDate"
							name="date"
							type="date"
							min={minDateStr}
							bind:value={dateVal}
							class="input-bordered input h-12 w-full rounded-xl focus:border-primary focus:outline-none {form
								?.errors?.date
								? 'border-error bg-error/5'
								: ''}"
						/>
						{#if form?.errors?.date}
							<p class="mt-1 ml-2 flex items-center gap-1 text-xs font-medium text-error">
								<Icon icon="mdi:alert-circle-outline" />
								{form.errors.date}
							</p>
						{/if}
					</div>
					<div class="form-control">
						<label class="label pt-0" for="reassortMessage">
							<span class="label-text text-[10px] font-bold text-info uppercase">Message libre</span
							>
						</label>
						<textarea
							id="reassortMessage"
							name="message"
							placeholder="Précisez un besoin (ex: urgent...)"
							class="textarea-bordered textarea h-24 rounded-xl focus:border-primary focus:outline-none"
							>{form?.values?.message || ''}</textarea
						>
					</div>
					<div class="modal-action mt-4 flex gap-3">
						<button
							type="button"
							class="btn flex-1 rounded-xl btn-ghost"
							onclick={() => (showReassortModal = false)}>Annuler</button
						>
						<button type="submit" class="btn flex-1 rounded-xl shadow-md btn-primary"
							>Valider ma demande</button
						>
					</div>
				</form>
			</div>
			<button class="modal-backdrop" onclick={() => (showReassortModal = false)}>Fermer</button>
		</div>
	{/if}

	{#if showSuccessModal}
		<div class="modal-open modal z-1000">
			<div class="modal-box border-2 border-primary/20 text-center">
				<div
					class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-success/10 text-success"
				>
					<Icon icon="mdi:cart-check" width="40" />
				</div>
				<h3 class="text-xl font-bold">Ajouté au panier !</h3>
				<p class="py-6 text-gray-600">
					L'article <span class="font-bold">{p.nom}</span> <br /> en
					<span class="font-bold">{lastAddedQty}</span>
					{p.vente_unite ? 'unité(s)' : 'bouteilles'} a bien été ajouté au panier.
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
		class="m-2 flex items-center gap-4 rounded-xl bg-primary p-4 text-white shadow-inner md:m-10"
	>
		<Icon icon="mdi:tag-outline" width="24" />
		<p class="text-sm">
			Les tarifs dégressifs s'appliquent lors de commande de plus de <strong
				>36 bouteilles au total</strong
			>
			<span class="block opacity-70 sm:inline">(hors partie épicerie, bières/cidres et softs)</span>
		</p>
	</div>

	<div class="mx-auto max-w-7xl px-4 pt-8">
		<!-- BOUTON D'IMPRESSION -->
		<div class="mb-6 flex flex-wrap items-center justify-between gap-4">
			<a
				href="/"
				onclick={(e) => {
					if (typeof history !== 'undefined' && history.length > 1) {
						e.preventDefault();
						history.back();
					}
				}}
				class="btn gap-2 rounded-xl font-semibold text-gray-600 btn-ghost transition-colors btn-sm hover:text-primary"
			>
				<Icon icon="material-symbols:arrow-back-rounded" width="20" /> Retour aux produits
			</a>

			<button class="btn rounded-xl btn-outline btn-sm btn-primary" onclick={() => window.print()}>
				<Icon icon="mdi:printer-outline" width="18" />
				Imprimer la Fiche Technique
			</button>
		</div>

		<div class="grid grid-cols-1 gap-12 lg:grid-cols-12">
			<div class="group relative lg:col-span-4">
				<div
					class="rounded-3xl border border-secondary bg-white p-12 shadow-sm {enRupture
						? 'opacity-70 grayscale'
						: ''}"
				>
					<img
						src={p.image_url || '/placeholder-wine.png'}
						alt={p.nom}
						class="mx-auto max-h-125 object-contain"
					/>
				</div>
				{#if enRupture}
					<div class="absolute top-6 right-6 z-20">
						<span class="badge border-none p-4 badge-lg font-bold text-white shadow-sm badge-error"
							>Épuisé temporairement</span
						>
					</div>
				{/if}
				<form
					method="POST"
					action="?/actionFavoris"
					use:enhance={() => {
						favorisMap.set(p.numero_produit, !isFavori);
						return async ({ result }) => {
							if (result.type === 'failure') favorisMap.set(p.numero_produit, !isFavori);
						};
					}}
				>
					<input type="hidden" name="produitId" value={p.numero_produit} />
					<button
						type="submit"
						class="btn absolute top-6 left-6 btn-circle bg-white/80 shadow-sm btn-ghost backdrop-blur-sm transition-all hover:scale-110 {isFavori
							? 'text-primary'
							: 'text-info'}"
					>
						<Icon icon={isFavori ? 'mdi:heart' : 'mdi:heart-outline'} width="30" />
					</button>
				</form>
			</div>

			<div class="space-y-8 lg:col-span-5">
				<div>
					<h1 class="text-3xl leading-tight font-bold text-gray-800">{p.nom}</h1>
					<p class="mt-2 text-sm font-bold text-gray-500">Stock disponible : {p.quantite}</p>
					<p class="mt-2 text-sm tracking-wide text-gray-500">{p.appellation}</p>
					<p class="mt-2 text-sm text-gray-500">{p.cuvee}</p>
				</div>
				<div class="space-y-4">
					<h3 class="text-lg font-bold">Informations</h3>
					<div class="grid grid-cols-2 gap-y-3 text-sm">
						<span class="text-xs font-bold text-info">Appellation</span>
						<span class="font-medium">{p.appellation}</span>
						<span class="text-xs font-bold text-info">Type de vin</span>
						<span class="font-medium">{p.type_vin || 'Non précisé'}</span>
						<span class="text-xs font-bold text-info">Cépage(s)</span>
						<span class="font-medium">{p.cepage || 'Non précisé'}</span>
						<span class="text-xs font-bold text-info">Méthode</span>
						<span class="font-medium">{p.viti_vinit || 'Non précisé'}</span>
						<span class="text-xs font-bold text-info">Garde</span>
						<span class="font-medium">{p.garde || 'Non précisé'}</span>
						<span class="text-xs font-bold text-info">Saison</span>
						<span class="font-medium">{p.saison || 'Non précisée'}</span>
						<span class="text-xs font-bold text-info">Profil de dégustation</span>
						<span class="font-medium">{p.profil_degustatif || 'Non précisé'}</span>
					</div>
				</div>
			</div>

			<div class="lg:col-span-3">
				{#if user}
					<div class="sticky top-28 rounded-2xl border border-secondary bg-white p-6 shadow-sm">
						<h3 class="mb-4 font-bold">Tarif dégressif</h3>
						<p class="mb-4 text-xs text-gray-500 italic">
							Le prix dégressif s'appliquant sur le <strong>total de votre commande</strong> toutes bouteilles
							confondues (hors partie épicerie, bières, cidres et softs)
						</p>
						{#if hasPromotion}
							<div
								class="mb-4 rounded-3xl border border-success/20 bg-success/5 p-4 text-sm text-success shadow-sm"
							>
								<div class="mb-3 flex flex-col items-center justify-between gap-3">
									<div><p class="text-lg font-bold text-gray-800">{p.nom_promo}</p></div>
									{#if p.type_promo === PromoType.POURCENTAGE}
										<span class="badge border-none bg-[#41C951] font-bold shadow-sm"
											>{promoLabel}</span
										>
									{:else if p.type_promo === PromoType.MONTANT_FIXE}
										<span class="badge border-none bg-[#009DFF] font-bold shadow-sm"
											>{promoLabel}</span
										>
									{:else if p.type_promo === PromoType.LOT_OFFERT}
										<span class="badge border-none bg-warning font-bold shadow-sm"
											>{promoLabel}</span
										>
									{/if}
								</div>
								<div class="grid gap-2 text-xs text-gray-700">
									<div class="flex justify-between gap-2">
										<span class="font-semibold">Type</span><span>{p.type_promo || 'N/A'}</span>
									</div>
									<div class="flex justify-between gap-2">
										<span class="font-semibold">Valeur</span><span>{promoAmount}</span>
									</div>
									{#if p.seuil_achat}<div class="flex justify-between gap-2">
											<span class="font-semibold">Seuil</span><span
												>{p.type_promo === PromoType.LOT_OFFERT
													? `${p.seuil_achat} bouteilles`
													: `${p.seuil_achat} €`}</span
											>
										</div>{/if}
									{#if p.quantite_offerte}<div class="flex justify-between gap-2">
											<span class="font-semibold">Offre</span><span
												>{p.quantite_offerte} bouteille(s)</span
											>
										</div>{/if}
									<div class="flex justify-between gap-2">
										<span class="font-semibold">Durée</span><span
											>{formatDate(p.date_debut)} à {formatDate(p.date_fin)}</span
										>
									</div>
								</div>
							</div>
						{/if}

						<p class="mb-4 text-xs text-gray-500 italic">
							<strong>Commande par carton de {stepSize} bouteilles</strong> (Sauf spiritueux et grandes
							cuvées qui sont disponibles à l'unité)
						</p>
						<div class="mb-6 grid grid-cols-2 gap-2">
							{#each paliers as palier}
								<div
									class="flex min-h-15 flex-col justify-center rounded-lg border bg-gray-50 p-2 text-center"
								>
									<p class="text-[10px] font-bold text-info uppercase">{palier.q} bouteilles</p>
									{#if palier.isPromoActive}
										<p class="text-xs line-through">{palier.basePrice.toFixed(2)} €</p>
										<p class="text-sm font-bold text-primary">
											{palier.discountedPrice.toFixed(2)} €
										</p>
									{:else}
										<p class="text-sm font-bold text-primary">{palier.basePrice.toFixed(2)} €</p>
									{/if}
								</div>
							{/each}
						</div>

						{#if enRupture}
							<div
								class="mt-4 alert flex items-start gap-2 rounded-xl alert-error text-white shadow-sm"
							>
								<Icon icon="mdi:package-variant-closed" width="24" class="mt-0.5 shrink-0" />
								<div class="flex flex-col">
									<span class="text-sm font-bold">Produit indisponible</span>
									<span class="text-xs text-red-100"
										>Ce produit est actuellement en rupture de stock.</span
									>
								</div>
							</div>
							<button
								type="button"
								onclick={() => (showReassortModal = true)}
								class="btn mt-4 h-14 w-full rounded-xl border-none bg-orange-600 text-lg font-bold text-white shadow-lg hover:bg-orange-700"
							>
								<Icon icon="mdi:truck-delivery" width="24" /> Demander un réassort
							</button>
							<a
								href="/recherche?categories={data.categoriesIds?.join(',') || ''}"
								class="btn mt-3 h-14 w-full gap-2 rounded-xl text-base font-bold shadow-md btn-outline btn-primary"
							>
								<Icon icon="material-symbols:manage-search-rounded" width="24" /> Voir les produits similaires
							</a>
						{:else}
							<form
								method="POST"
								action="?/ajouterAuPanier"
								use:enhance={() => {
									isAdding = true;
									const qtyToSave = quantite;
									return async ({ result, update }) => {
										isAdding = false;
										if (result.type === 'success') {
											lastAddedQty = qtyToSave;
											showSuccessModal = true;
											await update({ reset: false });
										} else {
											await update();
										}
									};
								}}
								class="space-y-4"
							>
								<input type="hidden" name="produitId" value={p?.numero_produit} />
								<div class="grid grid-cols-1 gap-4">
									<div class="form-control">
										<label class="label py-1" for="bottles"
											><span class="label-text text-[10px] font-bold text-info uppercase"
												>Nombre de bouteilles</span
											></label
										>
										<div class="relative flex items-center">
											<Icon
												icon="mdi:bottle-wine"
												class="absolute left-3 {errorMessage ? 'text-error' : 'text-info'}"
												width="20"
											/>
											<input
												id="bottles"
												type="number"
												name="quantite"
												value={quantite}
												oninput={(e) => updateQuantite(parseInt(e.target.value) || 0)}
												class="input-bordered input h-12 w-full rounded-xl text-center font-bold transition-all {errorMessage
													? 'border-error bg-error/5 text-error'
													: 'focus:border-primary'}"
											/>
										</div>
										{#if errorMessage}
											<div
												class="mt-2 flex items-start gap-1 text-[10px] leading-tight font-bold text-error"
											>
												<Icon icon="mdi:alert-circle" class="mt-0.5 shrink-0" /><span
													>{errorMessage}</span
												>
											</div>
										{/if}
									</div>
									<div class="form-control">
										<label class="label py-1" for="cartons"
											><span class="label-text text-[10px] font-bold text-info uppercase"
												>Nombre de cartons</span
											></label
										>
										<div class="relative flex items-center">
											<Icon
												icon="mdi:package-variant"
												class="absolute left-3 text-info"
												width="20"
											/>
											<input
												id="cartons"
												type="number"
												value={nbCartons}
												oninput={(e) => updateCartons(parseInt(e.target.value) || 0)}
												class="input-bordered input h-12 w-full rounded-xl border-dashed bg-secondary/30 text-center font-bold focus:border-primary"
											/>
										</div>
									</div>
								</div>
								<button
									type="submit"
									disabled={isAdding || !isValid}
									class="btn mt-2 h-14 w-full rounded-xl text-lg font-bold normal-case shadow-lg transition-all btn-primary disabled:border-none disabled:bg-base-200 disabled:text-base-content/30 disabled:shadow-none"
								>
									{#if isAdding}<span class="loading loading-spinner"></span>{:else}Ajouter au
										panier{/if}
								</button>
							</form>
						{/if}
					</div>
				{:else}
					<div
						class="sticky top-28 rounded-2xl border border-secondary bg-white p-8 text-center shadow-sm"
					>
						<Icon icon="mdi:lock-outline" class="mx-auto mb-4 text-primary" width="48" />
						<h3 class="mb-2 text-lg font-bold">Tarifs réservés</h3>
						<p class="mb-6 text-sm text-gray-500">
							Veuillez vous connecter pour consulter nos tarifs professionnels et passer commande.
						</p>
						<a href="/connexion" class="btn w-full rounded-xl btn-primary">Se connecter</a>
						<p class="mt-4 text-xs">
							Pas encore de compte ? <a href="/demande-inscription" class="underline"
								>Inscrivez-vous</a
							>
						</p>
					</div>
				{/if}
			</div>
		</div>

		<div class="mt-20 grid grid-cols-1 gap-12 border-t pt-12 md:grid-cols-2">
			<div class="space-y-6">
				<h2 class="text-2xl font-bold">Conseil et dégustation</h2>
				<div class="flex items-start gap-4">
					<div class="rounded-full bg-primary/10 p-3 text-primary">
						<Icon icon="mdi:silverware-fork-knife" width="24" />
					</div>
					<div>
						<h4 class="font-bold">Accords mets / vins</h4>
						<p class="text-sm text-gray-600">{p.accord_mets_vins || 'Non précisé'}</p>
					</div>
				</div>
				<div class="flex items-start gap-4">
					<div class="rounded-full bg-primary/10 p-3 text-primary">
						<Icon icon="mdi:thermometer" width="24" />
					</div>
					<div>
						<h4 class="font-bold">Conseils et informations</h4>
						<p class="text-sm text-gray-600">{p.conseil_informations || 'Non précisé'}</p>
					</div>
				</div>
			</div>
			<div class="space-y-6">
				<h2 class="text-2xl font-bold">Le domaine</h2>
				<p class="text-sm leading-relaxed text-gray-600">{p.domaine || 'Non précisé'}</p>
			</div>
		</div>
	</div>
</div>

<!-- ========================================== -->
<!-- ZONE D'IMPRESSION PDF (Invisible sur écran, visible à l'impression) -->
<!-- ========================================== -->
<div class="hidden print:flex" style="justify-content: center; width: 100%;">
	<!-- NOTE : Padding top et bottom mis à 0, car la marge est désormais gérée par le navigateur avec @page -->
	<div
		id="zone-impression"
		style="width: 210mm; min-height: 297mm; background-color: white; padding: 0 15mm; box-sizing: border-box; font-family: Arial, sans-serif; display: flex; flex-direction: column; color: black; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);"
	>
		<!-- En-tête -->
		<div
			class="eviter-coupure"
			style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #5C1230; padding-bottom: 15px; margin-bottom: 30px; flex-shrink: 0;"
		>
			<img
				src="/image/logo-la-plateforme-des-vignerons-transparent.png"
				alt="Logo"
				style="height: 60px; width: auto;"
			/>
			<div style="text-align: right; max-width: 60%;">
				<h1
					style="font-size: 22px; font-weight: 900; color: #5C1230; text-transform: uppercase; margin: 0; line-height: 1.2;"
				>
					{p.nom}
				</h1>
				<p style="font-size: 16px; font-weight: bold; color: #374151; margin: 5px 0 0 0;">
					{p.appellation}
				</p>
				<p style="font-size: 12px; color: #9CA3AF; margin: 5px 0 0 0; font-family: monospace;">
					Réf: #{p.numero_produit}
				</p>
			</div>
		</div>

		<!-- Colonnes -->
		<div style="display: flex; margin-bottom: 30px; flex-shrink: 0;">
			<!-- Colonne de Gauche : Image et Caractéristiques -->
			<div style="width: 33%; padding-right: 20px; text-align: center;">
				<div
					style="height: 250px; display: flex; align-items: center; justify-content: center; margin-bottom: 20px;"
				>
					<img
						src={p.image_url || '/placeholder-wine.png'}
						alt={p.nom}
						style="max-height: 100%; max-width: 100%; object-fit: contain;"
					/>
				</div>

				{#if p.type_vin}
					<div
						class="eviter-coupure"
						style="background: #F3F4F6; padding: 10px; border-radius: 8px; margin-bottom: 10px;"
					>
						<span
							style="display: block; font-size: 10px; font-weight: bold; color: #6B7280; text-transform: uppercase;"
							>Type</span
						>
						<span style="display: block; font-size: 14px; font-weight: 900; color: #1F2937;"
							>{p.type_vin}</span
						>
					</div>
				{/if}

				<div
					class="eviter-coupure"
					style="background: #F9FAFB; border: 1px solid #F3F4F6; padding: 10px; border-radius: 8px; margin-bottom: 10px;"
				>
					<span
						style="display: block; font-size: 10px; font-weight: bold; color: #6B7280; text-transform: uppercase;"
						>Cépage(s)</span
					>
					<span style="display: block; font-size: 12px; font-weight: 600; color: #1F2937;"
						>{p.cepage || 'Non renseigné'}</span
					>
				</div>

				<div
					class="eviter-coupure"
					style="background: #F9FAFB; border: 1px solid #F3F4F6; padding: 10px; border-radius: 8px; margin-bottom: 10px;"
				>
					<span
						style="display: block; font-size: 10px; font-weight: bold; color: #6B7280; text-transform: uppercase;"
						>Garde</span
					>
					<span style="display: block; font-size: 12px; font-weight: 600; color: #1F2937;"
						>{p.garde || 'Non renseigné'}</span
					>
				</div>

				<div
					class="eviter-coupure"
					style="background: #F9FAFB; border: 1px solid #F3F4F6; padding: 10px; border-radius: 8px;"
				>
					<span
						style="display: block; font-size: 10px; font-weight: bold; color: #6B7280; text-transform: uppercase;"
						>Saison</span
					>
					<span style="display: block; font-size: 12px; font-weight: 600; color: #1F2937;"
						>{p.saison || 'Non renseignée'}</span
					>
				</div>
			</div>

			<!-- Colonne de Droite : Textes explicatifs -->
			<div style="width: 67%; padding-left: 10px;">
				{#if p.cuvee}
					<div class="eviter-coupure" style="margin-bottom: 20px;">
						<h2
							style="font-size: 16px; font-weight: bold; color: #5C1230; text-transform: uppercase; border-bottom: 1px solid #E5E7EB; padding-bottom: 5px; margin: 0 0 10px 0;"
						>
							La Cuvée
						</h2>
						<p
							style="font-size: 13px; color: #374151; line-height: 1.5; text-align: justify; margin: 0;"
						>
							{p.cuvee}
						</p>
					</div>
				{/if}

				{#if p.viti_vinit}
					<div class="eviter-coupure" style="margin-bottom: 20px;">
						<h2
							style="font-size: 16px; font-weight: bold; color: #5C1230; text-transform: uppercase; border-bottom: 1px solid #E5E7EB; padding-bottom: 5px; margin: 0 0 10px 0;"
						>
							Méthode (Vinification)
						</h2>
						<p
							style="font-size: 13px; color: #374151; line-height: 1.5; text-align: justify; margin: 0;"
						>
							{p.viti_vinit}
						</p>
					</div>
				{/if}

				{#if p.profil_degustatif}
					<div class="eviter-coupure" style="margin-bottom: 20px;">
						<h2
							style="font-size: 16px; font-weight: bold; color: #5C1230; text-transform: uppercase; border-bottom: 1px solid #E5E7EB; padding-bottom: 5px; margin: 0 0 10px 0;"
						>
							Profil & Dégustation
						</h2>
						<p
							style="font-size: 13px; color: #374151; line-height: 1.5; text-align: justify; margin: 0;"
						>
							{p.profil_degustatif}
						</p>
					</div>
				{/if}

				{#if p.accord_mets_vins}
					<div class="eviter-coupure" style="margin-bottom: 20px;">
						<h2
							style="font-size: 16px; font-weight: bold; color: #5C1230; text-transform: uppercase; border-bottom: 1px solid #E5E7EB; padding-bottom: 5px; margin: 0 0 10px 0;"
						>
							Accords Mets / Vins
						</h2>
						<p
							style="font-size: 13px; color: #374151; line-height: 1.5; text-align: justify; margin: 0;"
						>
							{p.accord_mets_vins}
						</p>
					</div>
				{/if}
			</div>
		</div>

		<!-- Rubrique Pleine Largeur : Le Domaine -->
		{#if p.domaine}
			<div class="eviter-coupure" style="margin-bottom: 20px; flex-shrink: 0;">
				<h2
					style="font-size: 16px; font-weight: bold; color: #5C1230; text-transform: uppercase; border-bottom: 1px solid #E5E7EB; padding-bottom: 5px; margin: 0 0 10px 0;"
				>
					À propos du Domaine
				</h2>
				<p
					style="font-size: 13px; color: #374151; line-height: 1.5; text-align: justify; margin: 0;"
				>
					{p.domaine}
				</p>
			</div>
		{/if}

		<!-- Grilles Tarifaires (Ajoutées exactement avec le même style strict) -->
		<div class="eviter-coupure" style="margin-bottom: 20px; flex-shrink: 0;">
			<h2
				style="font-size: 16px; font-weight: bold; color: #5C1230; text-transform: uppercase; border-bottom: 2px solid #5C1230; padding-bottom: 5px; margin: 0 0 15px 0;"
			>
				Grilles Tarifaires (HT)
			</h2>

			{#if user}
				<table
					style="width: 100%; border-collapse: collapse; text-align: left; font-size: 12px; color: #1F2937;"
				>
					<thead>
						<tr style="background-color: #5C1230; color: white;">
							<th style="padding: 10px 12px; border: 1px solid #e5e7eb;">Quantité Panachée</th>
							<th style="padding: 10px 12px; border: 1px solid #e5e7eb; text-align: center;"
								>Tarif PRO</th
							>
							<th style="padding: 10px 12px; border: 1px solid #e5e7eb; text-align: center;"
								>Tarif REVENDEUR</th
							>
						</tr>
					</thead>
					<tbody>
						<tr style="background-color: #F9FAFB;">
							<td style="padding: 10px 12px; border: 1px solid #e5e7eb; font-weight: bold;"
								>≥ 36 bouteilles</td
							>
							<td
								style="padding: 10px 12px; border: 1px solid #e5e7eb; text-align: center; font-weight: bold;"
								>{Number(p.tarif_pro_1).toFixed(2)} € HT</td
							>
							<td
								style="padding: 10px 12px; border: 1px solid #e5e7eb; text-align: center; font-weight: bold;"
								>{Number(p.tarif_rev_1).toFixed(2)} € HT</td
							>
						</tr>
						<tr>
							<td style="padding: 10px 12px; border: 1px solid #e5e7eb; font-weight: bold;"
								>≥ 90 bouteilles</td
							>
							<td
								style="padding: 10px 12px; border: 1px solid #e5e7eb; text-align: center; font-weight: bold;"
								>{Number(p.tarif_pro_2).toFixed(2)} € HT</td
							>
							<td
								style="padding: 10px 12px; border: 1px solid #e5e7eb; text-align: center; font-weight: bold;"
								>{Number(p.tarif_rev_2).toFixed(2)} € HT</td
							>
						</tr>
						<tr style="background-color: #F9FAFB;">
							<td style="padding: 10px 12px; border: 1px solid #e5e7eb; font-weight: bold;"
								>≥ 150 bouteilles</td
							>
							<td
								style="padding: 10px 12px; border: 1px solid #e5e7eb; text-align: center; font-weight: bold;"
								>{Number(p.tarif_pro_3).toFixed(2)} € HT</td
							>
							<td
								style="padding: 10px 12px; border: 1px solid #e5e7eb; text-align: center; font-weight: bold;"
								>{Number(p.tarif_rev_3).toFixed(2)} € HT</td
							>
						</tr>
						<tr>
							<td style="padding: 10px 12px; border: 1px solid #e5e7eb; font-weight: bold;"
								>≥ 360 bouteilles</td
							>
							<td
								style="padding: 10px 12px; border: 1px solid #e5e7eb; text-align: center; font-weight: bold;"
								>{Number(p.tarif_pro_4).toFixed(2)} € HT</td
							>
							<td
								style="padding: 10px 12px; border: 1px solid #e5e7eb; text-align: center; font-weight: bold;"
								>{Number(p.tarif_rev_4).toFixed(2)} € HT</td
							>
						</tr>
					</tbody>
				</table>
				<p style="font-size: 10px; color: #6B7280; margin-top: 8px; font-style: italic;">
					* Les quantités s'entendent en volume global panaché sur l'ensemble de votre commande.
				</p>
			{:else}
				<div
					style="background-color: #F9FAFB; border: 1px dashed #D1D5DB; padding: 25px; text-align: center; border-radius: 8px;"
				>
					<p style="font-weight: bold; color: #5C1230; font-size: 14px; margin: 0;">
						Connectez-vous à votre espace professionnel pour consulter les grilles tarifaires
						dégressives.
					</p>
				</div>
			{/if}
		</div>

		<!-- Espace flexible pour pousser le footer vers le bas -->
		<div style="flex-grow: 1;"></div>

		<!-- Pied de page -->
		<div
			class="eviter-coupure"
			style="border-top: 2px solid #5C1230; padding-top: 15px; margin-top: auto; text-align: center; flex-shrink: 0;"
		>
			<p
				style="font-size: 10px; font-weight: bold; color: #6B7280; text-transform: uppercase; margin: 0 0 5px 0;"
			>
				La Plateforme des Vignerons - L'Accord DiVIN SAS 
			</p>
			<p style="font-size: 10px; color: #9CA3AF; text-transform: uppercase; margin: 0;">
				Zone des Cauquillous, 157, rue Léonard de Vinci, 81500 Lavaur |
				commande.laplateformedesvignerons.com
			</p>
		</div>
	</div>
</div>
