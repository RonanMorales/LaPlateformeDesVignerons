<script>
    import Icon from '@iconify/svelte';
    import { enhance } from '$app/forms';
    import { StatutCommande } from '$lib/constants.js';

    let { data, form } = $props();

    let isSubmitting = $state(false);
    let selectedProduitId = $state('');
    let quantiteSaisie = $state(6);
    let selectedProductObj = $state(null);
    let rechercheProduitTexte = $state('');
    let showProduitDropdown = $state(false);

    let items = $state([]);
    let orderTotal = $state(0);
    let fraisLivraison = $state(0);
    let statut = $state(data.order.statut);
    let tauxRemiseClient = $state(0);
    let montantRemiseClient = $state(0);
    let montantRemiseCodePromo = $state(0);

    const nettoyerChaine = (str) => (str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    $effect(() => {
        if (form?.success) {
            items = form.items ?? items;
            orderTotal = form.orderTotal ?? orderTotal;
            fraisLivraison = form.fraisLivraison ?? fraisLivraison;
            tauxRemiseClient = form.tauxRemise ?? tauxRemiseClient;
            montantRemiseClient = form.montantRemiseClient ?? montantRemiseClient;
            montantRemiseCodePromo = form.montantRemiseCodePromo ?? montantRemiseCodePromo;
            if (form.statut) statut = form.statut;
        } else {
            items = data.items;
            orderTotal = data.orderTotal;
            fraisLivraison = data.fraisLivraison;
            statut = data.order.statut;
            tauxRemiseClient = data.tauxRemise || 0;
            montantRemiseClient = data.montantRemiseClient || 0;
            montantRemiseCodePromo = data.montantRemiseCodePromo || 0;
        }
    });

    const statusStyles = {
        PREPARATION: 'bg-warning text-amber-800',
        LIVRAISON: 'bg-[#009DFF] text-white',
        LIVRER: 'bg-[#41C951] text-white',
        ANNULER: 'bg-error text-white'
    };

    let produitsFiltres = $derived.by(() => {
        const q = nettoyerChaine(rechercheProduitTexte).trim();
        return data.produits.filter(
            (p) => nettoyerChaine(p.nom).includes(q) || p.numero_produit.toString().includes(q)
        );
    });

    function executerSelectionProduit(prod) {
        selectedProduitId = prod.numero_produit;
        selectedProductObj = prod;
        rechercheProduitTexte = prod.nom;
        quantiteSaisie = prod.vente_unite ? 1 : (prod.vente_douzaine ? 12 : 6);
        showProduitDropdown = false;
    }

    let stepSize = $derived(
        selectedProductObj?.vente_unite ? 1 : selectedProductObj?.vente_douzaine ? 12 : 6
    );

    let totalPhysique = $derived.by(() => {
        let t = quantiteSaisie;
        if (selectedProductObj && selectedProductObj.type_promo === 'LOT_OFFERT' && selectedProductObj.seuil_achat > 0) {
            t += Math.floor(quantiteSaisie / selectedProductObj.seuil_achat) * (Number(selectedProductObj.quantite_offerte) || 0);
        }
        return t;
    });

    let infoMessage = $derived.by(() => {
        if (!selectedProductObj) return null;
        if (quantiteSaisie <= 0) return 'La quantité doit être supérieure à 0.';

        if (!selectedProductObj.vente_unite) {
            if (totalPhysique < stepSize) return `Le minimum est de ${stepSize} bouteilles physiques (1 carton).`;
            
            if (totalPhysique % stepSize !== 0) {
                const suggLowPhys = Math.floor(totalPhysique / stepSize) * stepSize;
                const suggHighPhys = Math.ceil(totalPhysique / stepSize) * stepSize;

                const getPaidFromPhys = (phys) => {
                    if (selectedProductObj.type_promo !== 'LOT_OFFERT' || !selectedProductObj.seuil_achat) return phys;
                    const batchPhys = selectedProductObj.seuil_achat + (Number(selectedProductObj.quantite_offerte) || 0);
                    const fullBatches = Math.floor(phys / batchPhys);
                    const remainder = phys % batchPhys;
                    return (fullBatches * selectedProductObj.seuil_achat) + remainder;
                };

                const suggLowPaid = getPaidFromPhys(suggLowPhys);
                const suggHighPaid = getPaidFromPhys(suggHighPhys);

                return `Le carton se complète avec l'offre (total: ${totalPhysique}). Essayez ${suggLowPaid > 0 ? suggLowPaid : getPaidFromPhys(stepSize)} ou ${suggHighPaid} payantes.`;
            }
        }
        return null;
    });

    let isFormValid = $derived(selectedProduitId && quantiteSaisie > 0 && !infoMessage);

    let totalBouteilles = $derived(
        items.reduce((acc, item) => acc + (item.is_tier_skip_line ? 0 : item.quantite), 0)
    );
    let netLignesTotal = $derived(items.reduce((acc, item) => acc + Number(item.total_ht), 0));
    let cumulBrutLignes = $derived(
        netLignesTotal + Number(montantRemiseClient) + Number(montantRemiseCodePromo)
    );
    let deductionRemiseCompte = $derived(Number(montantRemiseClient));
</script>

<svelte:window onclick={() => { showProduitDropdown = false; }} />

<div class="min-h-screen bg-base-200 p-4 font-sans text-base-content md:p-8">
    <div class="mx-auto max-w-5xl space-y-6">
        
        <div class="mb-4">
            <a href="/admin/commandes" class="btn gap-2 rounded-xl text-base-content/70 btn-ghost btn-sm hover:text-primary">
                <Icon icon="material-symbols:arrow-back-rounded" width="20" />
                Retour au registre
            </a>
        </div>

        <header class="card flex flex-col justify-between gap-4 rounded-3xl border border-base-300 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
            <div>
                <span class="text-xs font-bold tracking-wider text-primary uppercase">Modification Administrative</span>
                <h1 class="mt-1 text-2xl font-black text-gray-800">
                    Bon de commande #{data.order.numero_commande}
                </h1>
                <p class="mt-0.5 text-xs text-gray-400">
                    Client rattaché : <span class="font-bold text-gray-700">{data.order.client_email}</span>
                </p>
            </div>
            
            <form method="POST" action="?/updateStatut" use:enhance class="flex items-center gap-4">
                <input type="hidden" name="currentItems" value={JSON.stringify(items)} />
                <label class="text-xs font-bold text-gray-400 uppercase" for="statut-select">État</label>
                <select id="statut-select" name="statut" value={statut} onchange={(e) => e.target.form.requestSubmit()} class="select-bordered select rounded-xl select-sm font-bold focus:outline-none {statusStyles[statut]}">
                    <option value={StatutCommande.PREPARATION}>Préparation</option>
                    <option value={StatutCommande.LIVRAISON}>En livraison</option>
                    <option value={StatutCommande.LIVRER}>Livré</option>
                    <option value={StatutCommande.ANNULER}>Annulé</option>
                </select>
            </form>
        </header>

        <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div class="card space-y-4 rounded-3xl border border-base-300 bg-white p-6 shadow-sm lg:col-span-2">
                <h2 class="flex items-center gap-1.5 border-b pb-2 text-lg font-bold text-gray-800">
                    <Icon icon="mdi:format-list-bulleted" class="text-primary" />
                    Lignes de facturation de l'achat
                </h2>

                <div class="w-full space-y-4">
                    {#each items as item}
                        {@const step = item.vente_unite ? 1 : item.vente_douzaine ? 12 : 6}
                        <div class="bg-base-50/20 flex items-center justify-between gap-4 rounded-2xl border border-base-200 p-4">
                            <div class="flex min-w-0 flex-1 items-center gap-3">
                                <img src={item.image_url || '/placeholder-wine.png'} alt={item.nom} class="h-14 w-10 shrink-0 rounded-lg border bg-white object-contain p-1" />
                                <div class="min-w-0">
                                    <p class="truncate text-sm font-bold text-gray-800 {item.is_promo_line ? 'text-[#41C951] italic' : ''}">
                                        {item.nom}
                                    </p>
                                    <p class="mt-0.5 font-mono text-[11px] text-gray-400">
                                        Réf: #{item.numero_produit} {!item.is_promo_line ? `(Carton de ${step})` : ''}
                                    </p>
                                    {#if item.is_promo_line}
                                        <p class="mt-1 text-xs font-semibold text-[#41C951]">
                                            {item.is_tier_skip_line ? 'Quantité du saut :' : 'Quantité offerte :'}
                                            {item.quantite}
                                        </p>
                                    {/if}
                                </div>
                            </div>
                            
                            <div class="flex shrink-0 items-center gap-5">
                                {#if !item.is_promo_line}
                                    <div class="inline-flex items-center gap-2 rounded-xl border border-base-200 bg-secondary px-2 py-1">
                                        <form method="POST" action="?/updateQuantite" use:enhance>
                                            <input type="hidden" name="currentItems" value={JSON.stringify(items)} />
                                            <input type="hidden" name="produitId" value={item.numero_produit} />
                                            <button type="submit" name="quantite" value={item.quantite - step} class="p-1 text-gray-500 hover:text-primary"><Icon icon="ic:round-minus" width="16" /></button>
                                        </form>
                                        <span class="w-6 text-center text-xs font-bold text-gray-800">{item.quantite}</span>
                                        <form method="POST" action="?/updateQuantite" use:enhance>
                                            <input type="hidden" name="currentItems" value={JSON.stringify(items)} />
                                            <input type="hidden" name="produitId" value={item.numero_produit} />
                                            <button type="submit" name="quantite" value={item.quantite + step} class="p-1 text-gray-500 hover:text-primary"><Icon icon="ic:round-plus" width="16" /></button>
                                        </form>
                                    </div>
                                {:else}
                                    <div class="badge gap-1 rounded-xl px-3 py-3 text-xs font-bold text-white badge-[#41C951]">
                                        {#if item.is_tier_skip_line}
                                            <Icon icon="mdi:tag-outline" /> Saut de palier : {item.quantite}
                                        {:else}
                                            <Icon icon="mdi:gift-outline" /> Offert : {item.quantite}
                                        {/if}
                                    </div>
                                {/if}

                                <div class="min-w-[130px] space-y-0.5 text-right text-xs">
                                    {#if !item.is_promo_line}
                                        <p class="text-gray-400">
                                            Palier Brut : <span class="font-medium text-gray-600">{Number(item.prix_unitaire_ht_brut || 0).toFixed(2)} €</span>
                                        </p>
                                        {#if Number(item.montant_remise_unitaire) > 0}
                                            <p class="font-medium text-primary">
                                                Promo : <span>-{Number(item.montant_remise_unitaire).toFixed(2)}€/bte</span>
                                            </p>
                                        {/if}
                                        <p class="text-gray-500">
                                            Net : <span class="font-bold text-gray-700">{Number(item.prix_unitaire_ht_final || 0).toFixed(2)}€/bte</span>
                                        </p>
                                        <p class="mt-1 border-t border-dashed pt-0.5 text-sm font-black text-gray-900">
                                            Total : {Number(item.total_ht || 0).toFixed(2)} €
                                        </p>
                                    {:else}
                                        <span class="text-xs font-bold tracking-wider text-[#41C951] uppercase">Gratuité Offerte</span>
                                    {/if}
                                </div>
                                
                                {#if !item.is_promo_line}
                                    <form method="POST" action="?/updateQuantite" use:enhance>
                                        <input type="hidden" name="currentItems" value={JSON.stringify(items)} />
                                        <input type="hidden" name="produitId" value={item.numero_produit} />
                                        <button type="submit" name="quantite" value="0" class="p-1 text-error/60 hover:text-error" title="Retirer l'article"><Icon icon="mdi:delete-outline" width="20" /></button>
                                    </form>
                                {:else}
                                    <form method="POST" action="?/removeFreeItem" use:enhance>
                                        <input type="hidden" name="currentItems" value={JSON.stringify(items)} />
                                        <input
                                            type="hidden"
                                            name="id_ligne_commande"
                                            value={item.id_ligne_commande}
                                        />
                                        <button
                                            type="submit"
                                            class="p-1 text-error/60 hover:text-error"
                                            title="Supprimer cette ligne gratuite"
                                            aria-label="Supprimer {item.nom} de la commande"
                                        >
                                            <Icon icon="mdi:delete-outline" width="20" />
                                        </button>
                                    </form>
                                {/if}
                            </div>
                        </div>
                    {:else}
                        <p class="text-center text-sm text-gray-400 italic py-6">
                            Aucun produit dans cette commande.
                        </p>
                    {/each}
                </div>

                <div class="relative mt-6 border-t pt-4" onclick={(e) => e.stopPropagation()}>
                    <h3 class="mb-3 text-sm font-bold tracking-wider text-gray-400 uppercase">
                        Ajouter une référence
                    </h3>
                    <form method="POST" action="?/addItem" use:enhance class="space-y-3">
                        <input type="hidden" name="currentItems" value={JSON.stringify(items)} />
                        <input type="hidden" name="produitId" value={selectedProduitId} />
                        
                        <div class="relative flex flex-wrap items-start gap-2">
                            <div class="form-control relative min-w-48 flex-1">
                                <div class="relative w-full">
                                    <input id="product-edit-search" type="text" placeholder="Rechercher par domaine, château, n° de référence..." bind:value={rechercheProduitTexte} onfocus={() => (showProduitDropdown = true)} class="input-bordered input input-sm w-full rounded-xl pl-9 font-medium focus:outline-none" />
                                    <div class="absolute top-1/2 left-3 -translate-y-1/2 text-gray-400">
                                        <Icon icon="mdi:magnify" width="16" />
                                    </div>
                                </div>

                                {#if showProduitDropdown && produitsFiltres.length > 0}
                                    <ul class="absolute top-[35px] left-0 z-50 mt-1 max-h-60 w-max max-w-2xl min-w-full overflow-y-auto rounded-xl border border-base-200 bg-white p-2 shadow-xl">
                                        {#each produitsFiltres as prod}
                                            <li>
                                                <button type="button" onmousedown={() => executerSelectionProduit(prod)} class="block w-full rounded-lg px-3 py-2 text-left text-xs font-medium break-words whitespace-normal transition-colors hover:bg-primary/10 hover:text-primary"><span class="mr-1 font-mono font-bold text-primary">#{prod.numero_produit}</span>{prod.nom}</button>
                                            </li>
                                        {/each}
                                    </ul>
                                {/if}
                            </div>
                            
                            <div class="form-control w-28">
                                <input type="number" name="quantite" bind:value={quantiteSaisie} class="input-bordered input input-sm rounded-xl text-center font-bold" required />
                            </div>

                            <button type="submit" disabled={!isFormValid} class="btn gap-1 rounded-xl px-4 btn-sm btn-primary"><Icon icon="material-symbols:add" width="16" /> Ajouter</button>
                        </div>
                        {#if infoMessage}
                            <div class="mt-2 flex items-start gap-1 text-xs font-bold text-error">
                                <Icon icon="mdi:alert-circle-outline" class="mt-0.5 shrink-0" />
                                <span>{infoMessage}</span>
                            </div>
                        {/if}
                    </form>
                </div>
            </div>

            <div class="card h-fit space-y-4 rounded-3xl border border-base-300 bg-white p-6 shadow-sm">
                <h2 class="flex items-center gap-1.5 border-b pb-2 text-lg font-bold text-gray-800">
                    <Icon icon="mdi:calculator-variant-outline" class="text-primary" />
                    Résumé financier arrêté
                </h2>

                <div class="space-y-3 text-sm">
                    <div class="flex justify-between rounded-xl border border-dashed bg-secondary/40 p-2.5">
                        <span class="flex items-center gap-1 font-bold text-gray-500"><Icon icon="mdi:box-badge-outline" class="text-primary" /> Volume total :</span>
                        <span class="text-sm font-black text-primary">{totalBouteilles} bouteille(s)</span>
                    </div>

                    <div class="flex justify-between pt-1">
                        <span class="text-gray-400">Total lignes brut HT</span>
                        <span class="font-medium text-gray-700">{cumulBrutLignes.toFixed(2)} €</span>
                    </div>
                    
                    {#if deductionRemiseCompte > 0.005}
                        <div class="flex justify-between rounded-xl border border-primary/10 bg-primary/5 p-2 font-bold text-primary">
                            <span>Remise compte client</span><span>- {deductionRemiseCompte.toFixed(2)} €</span>
                        </div>
                    {/if}

                    {#if montantRemiseCodePromo > 0.005}
                        <div class="flex justify-between rounded-xl border border-[#41C951]/10 bg-[#41C951]/5 p-2 font-bold text-[#41C951]">
                            <span>Remise code promo (incluse dans les lignes)</span><span>- {montantRemiseCodePromo.toFixed(2)} €</span>
                        </div>
                    {/if}

                    <div class="flex justify-between">
                        <span class="text-gray-400">Frais de livraison</span>
                        <span class="font-semibold">{fraisLivraison > 0 ? `${Number(fraisLivraison).toFixed(2)} €` : 'Franco de port'}</span>
                    </div>

                    <div class="my-2 border-t"></div>

                    <div class="flex items-baseline justify-between pt-2">
                        <span class="text-base font-bold text-gray-700">Total Net HT</span>
                        <span class="text-2xl font-black text-primary">{Number(orderTotal).toFixed(2)} €</span>
                    </div>

                    <div class="flex flex-col gap-2 border-t border-dashed pt-4">
                        <form method="POST" action="?/finaliserModification" use:enhance={() => {
                            isSubmitting = true;
                            return async ({ update }) => {
                                isSubmitting = false;
                                await update();
                            };
                        }}>
                            <input type="hidden" name="currentItems" value={JSON.stringify(items)} />
                            <input type="hidden" name="statut" value={statut} />
                            <button type="submit" disabled={isSubmitting} class="btn h-11 w-full rounded-xl font-bold text-white normal-case shadow-md btn-sm btn-primary">
                                {#if isSubmitting}<span class="loading loading-xs loading-spinner"></span> Écriture...{:else}<Icon icon="material-symbols:save-outline" width="18" /> Enregistrer la commande{/if}
                            </button>
                        </form>
                        <a href="/admin/commandes" class="btn h-11 w-full rounded-xl px-6 normal-case btn-outline btn-sm">Annuler (Origine)</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>