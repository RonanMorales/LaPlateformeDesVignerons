<script>
    import Icon from '@iconify/svelte';
    import { enhance } from '$app/forms';

    let { data, form } = $props();

    let isSubmitting = $state(false);
    let idClient = $state(form?.idClientSelected ? Number(form.idClientSelected) : '');
    let selectedProduitId = $state('');
    let quantiteSaisie = $state(6);
    let selectedProductObj = $state(null);
    let rechercheClientTexte = $state('');
    let showClientDropdown = $state(false);
    let rechercheProduitTexte = $state('');
    let showProduitDropdown = $state(false);

    let items = $state([]);
    let orderTotal = $state(0);
    let fraisLivraison = $state(0);
    let tauxRemiseClient = $state(0);
    let montantRemiseClient = $state(0);

    const nettoyerChaine = (str) => (str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    let clientActuelEmail = $derived(
        data.clients.find((c) => Number(c.id_utilisateur) === Number(idClient))?.email || ''
    );

    $effect(() => {
        if (form?.success) {
            items = form.items || [];
            orderTotal = form.orderTotal || 0;
            fraisLivraison = form.fraisLivraison || 0;
            tauxRemiseClient = form.tauxRemise || 0;
            montantRemiseClient = form.montantRemiseClient || 0;
            if (form.idClientSelected) idClient = Number(form.idClientSelected);
        }
    });

    let clientsFiltres = $derived(
        data.clients.filter((cl) => cl.email.toLowerCase().includes(rechercheClientTexte.toLowerCase().trim()))
    );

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

    let isAddValid = $derived(idClient && selectedProduitId && quantiteSaisie > 0 && !infoMessage);

    let totalBouteilles = $derived(items.reduce((acc, item) => acc + item.quantite, 0));
    let netLignesTotal = $derived(items.reduce((acc, item) => acc + Number(item.total_ht), 0));
    let cumulBrutLignes = $derived(netLignesTotal + Number(montantRemiseClient));
    let deductionRemiseCompte = $derived(Number(montantRemiseClient));
</script>

<svelte:window onclick={() => { showClientDropdown = false; showProduitDropdown = false; }} />

<div class="min-h-screen bg-base-200 p-4 font-sans text-base-content md:p-8">
    <div class="mx-auto max-w-5xl space-y-6">
        
        <div class="mb-4">
            <a href="/admin/commandes" class="btn gap-2 rounded-xl text-base-content/70 btn-ghost btn-sm hover:text-primary">
                <Icon icon="material-symbols:arrow-back-rounded" width="20" />
                Registre général
            </a>
        </div>

        {#if form?.error}
            <div class="alert rounded-2xl text-sm font-bold alert-error shadow-sm">
                <Icon icon="material-symbols:error-outline" width="20" />
                <span>{form.error}</span>
            </div>
        {/if}

        <header class="card relative flex flex-col gap-4 rounded-3xl border border-base-300 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div class="form-control relative w-full sm:max-w-md" onclick={(e) => e.stopPropagation()}>
                <label class="label text-xs font-bold tracking-wider text-gray-400 uppercase" for="client-search-input">
                    Rechercher un établissement / Compte Client B2B :
                </label>
                <div class="relative w-full">
                    <input id="client-search-input" type="text" placeholder={clientActuelEmail || "Tapez l'adresse e-mail..."} bind:value={rechercheClientTexte} onfocus={() => (showClientDropdown = true)} class="input-bordered input input-sm w-full rounded-xl pl-9 font-semibold focus:outline-none" />
                    <div class="absolute top-1/2 left-3 -translate-y-1/2 text-gray-400">
                        <Icon icon="material-symbols:search" width="16" />
                    </div>
                </div>

                {#if showClientDropdown && clientsFiltres.length > 0}
                    <ul class="absolute top-[65px] left-0 z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-base-200 bg-white p-2 shadow-xl">
                        {#each clientsFiltres as cl}
                            <li>
                                <form method="POST" action="?/updateSandbox" use:enhance={() => {
                                    return async ({ update }) => {
                                        await update({ reset: false });
                                        showClientDropdown = false;
                                    };
                                }}>
                                    <input type="hidden" name="actionType" value="CLIENT_CHANGE" />
                                    <input type="hidden" name="currentItems" value={JSON.stringify(items)} />
                                    <input type="hidden" name="idClient" value={cl.id_utilisateur} />
                                    <button type="submit" onmousedown={() => { rechercheClientTexte = cl.email; }} class="block w-full truncate rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors hover:bg-primary/10 hover:text-primary">
                                        {cl.email}
                                    </button>
                                </form>
                            </li>
                        {/each}
                    </ul>
                {/if}
            </div>

            {#if idClient}
                <div class="badge h-fit max-w-xs shrink-0 truncate rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-xs font-bold text-primary">
                    <Icon icon="mdi:account-check-outline" class="mr-1.5" /> {clientActuelEmail}
                </div>
            {/if}
        </header>

        <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div class="card space-y-4 rounded-3xl border border-base-300 bg-white p-6 shadow-sm lg:col-span-2">
                <h2 class="flex items-center gap-1.5 border-b pb-2 text-lg font-bold text-gray-800">
                    <Icon icon="mdi:basket-plus-outline" class="text-primary" />
                    Composer le panier de vente
                </h2>

                {#if !idClient}
                    <div class="py-12 text-center text-sm text-base-content/40 italic">
                        <Icon icon="material-symbols:person-alert-outline" class="mx-auto mb-2 opacity-40" width="36" />
                        Veuillez d'abord rechercher un compte client pour débloquer le catalogue.
                    </div>
                {:else}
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
                                    </div>
                                </div>
                                
                                <div class="flex shrink-0 items-center gap-5">
                                    {#if !item.is_promo_line}
                                        <div class="inline-flex items-center gap-2 rounded-xl border border-base-200 bg-secondary px-2 py-1">
                                            <form method="POST" action="?/updateSandbox" use:enhance={() => {
                                                return async ({ update }) => { await update({ reset: false }); };
                                            }}>
                                                <input type="hidden" name="idClient" value={idClient} />
                                                <input type="hidden" name="actionType" value="QTY_CHANGE" />
                                                <input type="hidden" name="currentItems" value={JSON.stringify(items)} />
                                                <input type="hidden" name="produitId" value={item.numero_produit} />
                                                <button type="submit" name="quantite" value={item.quantite - step} class="p-1 text-gray-500 hover:text-primary"><Icon icon="ic:round-minus" width="16" /></button>
                                            </form>
                                            <span class="w-6 text-center text-xs font-bold text-gray-800">{item.quantite}</span>
                                            <form method="POST" action="?/updateSandbox" use:enhance={() => {
                                                return async ({ update }) => { await update({ reset: false }); };
                                            }}>
                                                <input type="hidden" name="idClient" value={idClient} />
                                                <input type="hidden" name="actionType" value="QTY_CHANGE" />
                                                <input type="hidden" name="currentItems" value={JSON.stringify(items)} />
                                                <input type="hidden" name="produitId" value={item.numero_produit} />
                                                <button type="submit" name="quantite" value={item.quantite + step} class="p-1 text-gray-500 hover:text-primary"><Icon icon="ic:round-plus" width="16" /></button>
                                            </form>
                                        </div>
                                    {:else}
                                        <div class="badge gap-1 rounded-xl px-3 py-3 text-xs font-bold text-white badge-[#41C951]">
                                            <Icon icon="mdi:gift-outline" /> Offert : {item.quantite}
                                        </div>
                                    {/if}

                                    <div class="min-w-32.5 space-y-0.5 text-right text-xs">
                                        {#if !item.is_promo_line}
                                            <p class="text-gray-400">
                                                Palier Brut : <span class="font-medium text-gray-600">{Number(item.prix_unitaire_ht_brut || 0).toFixed(2)} €</span>
                                            </p>
                                            {#if Number(item.montant_remise_unitaire) > 0}
                                                <p class="font-medium text-primary">
                                                    Total Remise : <span>-{Number(item.montant_remise_unitaire).toFixed(2)}€/bte</span>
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
                                        <form method="POST" action="?/updateSandbox" use:enhance={() => {
                                            return async ({ update }) => { await update({ reset: false }); };
                                        }}>
                                            <input type="hidden" name="idClient" value={idClient} />
                                            <input type="hidden" name="actionType" value="QTY_CHANGE" />
                                            <input type="hidden" name="currentItems" value={JSON.stringify(items)} />
                                            <input type="hidden" name="produitId" value={item.numero_produit} />
                                            <button type="submit" name="quantite" value="0" class="p-1 text-error/60 hover:text-error" title="Retirer la ligne"><Icon icon="mdi:delete-outline" width="20" /></button>
                                        </form>
                                    {:else}
                                        <div class="w-7"></div>
                                    {/if}
                                </div>
                            </div>
                        {/each}
                    </div>

                    <div class="relative mt-6 border-t pt-4" onclick={(e) => e.stopPropagation()}>
                        <h3 class="mb-3 text-xs font-bold tracking-wider text-gray-400 uppercase">
                            Rechercher une référence de vin à inclure :
                        </h3>
                        <form method="POST" action="?/updateSandbox" use:enhance={() => {
                            return async ({ update }) => {
                                await update({ reset: false });
                                rechercheProduitTexte = '';
                                selectedProductObj = null;
                                selectedProduitId = '';
                            };
                        }} class="space-y-3">
                            <input type="hidden" name="idClient" value={idClient} />
                            <input type="hidden" name="actionType" value="ADD" />
                            <input type="hidden" name="currentItems" value={JSON.stringify(items)} />
                            <input type="hidden" name="produitId" value={selectedProduitId} />
                            
                            <div class="relative flex flex-wrap items-start gap-2">
                                <div class="form-control relative min-w-48 flex-1">
                                    <div class="relative w-full">
                                        <input id="product-search-input" type="text" placeholder="Saisissez un nom ou un n° de référence..." bind:value={rechercheProduitTexte} onfocus={() => (showProduitDropdown = true)} class="input-bordered input input-sm w-full rounded-xl pl-9 font-medium focus:outline-none" />
                                        <div class="absolute top-1/2 left-3 -translate-y-1/2 text-gray-400">
                                            <Icon icon="mdi:bottle-wine-outline" width="16" />
                                        </div>
                                    </div>

                                    {#if showProduitDropdown && produitsFiltres.length > 0}
                                        <ul class="absolute top-[35px] left-0 z-50 mt-1 max-h-60 w-max max-w-2xl min-w-full overflow-y-auto rounded-xl border border-base-200 bg-white p-2 shadow-xl">
                                            {#each produitsFiltres as prod}
                                                <li>
                                                    <button type="button" onmousedown={() => executerSelectionProduit(prod)} class="block w-full rounded-lg px-3 py-2 text-left text-xs font-medium break-words whitespace-normal transition-colors hover:bg-primary/10 hover:text-primary">
                                                        <span class="mr-1.5 font-mono font-bold text-primary">#{prod.numero_produit}</span>
                                                        {prod.nom}
                                                    </button>
                                                </li>
                                            {/each}
                                        </ul>
                                    {/if}
                                </div>
                                
                                <div class="form-control w-28">
                                    <input type="number" name="quantite" bind:value={quantiteSaisie} class="input-bordered input input-sm rounded-xl text-center font-bold" required />
                                </div>

                                <button type="submit" disabled={!isAddValid} class="btn gap-1 rounded-xl px-4 btn-sm btn-primary">
                                    <Icon icon="material-symbols:add" width="16" /> Ajouter
                                </button>
                            </div>
                            {#if infoMessage}
                                <div class="mt-2 flex items-start gap-1 text-xs font-bold text-error">
                                    <Icon icon="mdi:alert-circle-outline" class="mt-0.5 shrink-0" />
                                    <span>{infoMessage}</span>
                                </div>
                            {/if}
                        </form>
                    </div>
                {/if}
            </div>

            <div class="card h-fit space-y-4 rounded-3xl border border-base-300 bg-white p-6 shadow-sm">
                <h2 class="flex items-center gap-1.5 border-b pb-2 text-lg font-bold text-gray-800">
                    <Icon icon="mdi:calculator-variant-outline" class="text-primary" />
                    Arrêté des totaux HT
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
                            <span>Remise compte client (-{tauxRemiseClient}%)</span>
                            <span>- {deductionRemiseCompte.toFixed(2)} €</span>
                        </div>
                    {/if}

                    <div class="flex justify-between">
                        <span class="text-gray-400">Frais d'expédition</span>
                        <span class="font-semibold">{fraisLivraison > 0 ? `${Number(fraisLivraison).toFixed(2)} €` : 'Franco (Livraison offerte)'}</span>
                    </div>

                    <div class="my-2 border-t"></div>

                    <div class="flex items-baseline justify-between pt-2">
                        <span class="text-base font-bold text-gray-700">Total Arrêté HT</span>
                        <span class="text-2xl font-black text-primary">{Number(orderTotal).toFixed(2)} €</span>
                    </div>

                    <div class="flex flex-col gap-2 border-t border-dashed pt-4">
                        <form method="POST" action="?/finaliserCreation" use:enhance={() => {
                            isSubmitting = true;
                            return async ({ update }) => {
                                isSubmitting = false;
                                await update();
                            };
                        }}>
                            <input type="hidden" name="idClient" value={idClient} />
                            <input type="hidden" name="currentItems" value={JSON.stringify(items)} />
                            <button type="submit" disabled={isSubmitting || items.length === 0} class="btn h-11 w-full rounded-xl font-bold text-white normal-case shadow-md btn-sm btn-primary">
                                {#if isSubmitting}
                                    <span class="loading loading-xs loading-spinner"></span> Génération...
                                {:else}
                                    <Icon icon="material-symbols:add-task-rounded" width="18" /> Générer la commande
                                {/if}
                            </button>
                        </form>
                        <a href="/admin/commandes" class="btn h-11 w-full rounded-xl px-6 normal-case btn-outline btn-sm">Annuler et quitter</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>