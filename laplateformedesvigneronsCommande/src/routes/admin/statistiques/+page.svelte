<script>
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';

	let { data, form } = $props();

	let ongletActif = $state('performance');

	let produitDeplieId = $state(null);
	let clientDeplieEmail = $state(null);

	let vuePanierMode = $state('produits');

	let s = $derived(data.stats);

	let totalBouteillesEnAttente = $derived(
		s?.paniersProduits?.reduce((acc, curr) => acc + Number(curr.quantite_dans_paniers), 0) || 0
	);

	function toggleProduit(id) {
		produitDeplieId = produitDeplieId === id ? null : id;
	}

	function toggleClient(email) {
		clientDeplieEmail = clientDeplieEmail === email ? null : email;
	}

	function calculerDureePanier(dateString) {
		if (!dateString) return 'Délai inconnu';
		const debut = new Date(dateString);
		const maintenant = new Date();
		const diffMs = maintenant - debut;

		const diffMinutes = Math.floor(diffMs / (1000 * 60));
		const diffHeures = Math.floor(diffMs / (1000 * 60 * 60));
		const diffJours = Math.floor(diffMs / (1000 * 60 * 60 * 24));

		if (diffMinutes < 1) return "À l'instant";
		if (diffMinutes < 60) return `Depuis ${diffMinutes} min`;
		if (diffHeures < 24) return `Depuis ${diffHeures} heure${diffHeures > 1 ? 's' : ''}`;
		return `Depuis ${diffJours} jour${diffJours > 1 ? 's' : ''}`;
	}
</script>

<div class="min-h-screen w-full bg-base-200 p-6 font-sans lg:p-10">
	<div class="mx-auto w-full space-y-6">
		<div class="mb-2">
			<a
				href="/admin"
				class="btn gap-2 rounded-xl text-base-content/70 btn-ghost btn-sm hover:text-primary"
			>
				<Icon icon="material-symbols:arrow-back-rounded" width="20" />
				Tableau de bord
			</a>
		</div>

		<header class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
			<div>
				<span class="text-xs font-bold tracking-wider text-primary uppercase"
					>Outils Décisionnels</span
				>
				<h1 class="text-3xl font-black text-gray-800">Analytique & Statistiques</h1>
				<p class="text-sm text-base-content/60">
					Suivi des flux commerciaux, de l'engagement B2B et de la chaîne logistique.
				</p>
			</div>
		</header>

		{#if form?.message}
			<div
				class="alert rounded-2xl border-none bg-[#41C951] text-sm alert-[#41C951] text-white shadow-sm"
			>
				<Icon icon="material-symbols:check-circle-outline-rounded" width="24" />
				<span>{form.message}</span>
			</div>
		{/if}
		{#if form?.error}
			<div class="alert rounded-2xl border-none text-sm alert-error text-white shadow-sm">
				<Icon icon="material-symbols:error-outline-rounded" width="24" />
				<span>{form.error}</span>
			</div>
		{/if}

		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
			<div
				class="card flex flex-row items-center gap-4 rounded-3xl border border-base-300 bg-white p-5 shadow-sm"
			>
				<div class="rounded-2xl bg-emerald-50 p-3 text-emerald-700">
					<Icon icon="material-symbols:payments-outline-rounded" width="28" />
				</div>
				<div>
					<span class="block text-xs font-bold tracking-wider text-gray-400 uppercase"
						>Chiffre d'Affaires</span
					>
					<span class="mt-0.5 block text-xl font-black text-gray-800"
						>{Number(s?.kpis?.ca_total).toFixed(2)} €</span
					>
				</div>
			</div>

			<div
				class="card flex flex-row items-center gap-4 rounded-3xl border border-base-300 bg-white p-5 shadow-sm"
			>
				<div class="rounded-2xl bg-purple-50 p-3 text-purple-700">
					<Icon icon="material-symbols:shopping-bag" width="28" />
				</div>
				<div>
					<span class="block text-xs font-bold tracking-wider text-gray-400 uppercase"
						>Total Commandes</span
					>
					<span class="mt-0.5 block text-xl font-black text-gray-800"
						>{s?.kpis?.nb_commandes} achats</span
					>
				</div>
			</div>

			<div
				class="card flex flex-row items-center gap-4 rounded-3xl border border-base-300 bg-white p-5 shadow-sm"
			>
				<div class="rounded-2xl bg-blue-50 p-3 text-blue-700">
					<Icon icon="material-symbols:analytics-outline-rounded" width="28" />
				</div>
				<div>
					<span class="block text-xs font-bold tracking-wider text-gray-400 uppercase"
						>Panier Moyen</span
					>
					<span class="mt-0.5 block text-xl font-black text-gray-800"
						>{Number(s?.kpis?.panier_moyen).toFixed(2)} €</span
					>
				</div>
			</div>

			<div
				class="card flex flex-row items-center gap-4 rounded-3xl border border-base-300 bg-white p-5 shadow-sm"
			>
				<div class="rounded-2xl bg-amber-50 p-3 text-amber-700">
					<Icon icon="mdi:bottle-wine-outline" width="28" />
				</div>
				<div>
					<span class="block text-xs font-bold tracking-wider text-gray-400 uppercase"
						>Bouteilles Sorties</span
					>
					<span class="mt-0.5 block text-xl font-black text-gray-800"
						>{s?.kpis?.total_bouteilles} btes</span
					>
				</div>
			</div>
		</div>

		<div class="tabs-boxed tabs flex max-w-3xl flex-wrap rounded-2xl border bg-white p-1 shadow-sm">
			<button
				onclick={() => (ongletActif = 'performance')}
				class="tab flex-1 rounded-xl text-xs font-bold transition-all {ongletActif === 'performance'
					? 'tab-active bg-primary text-white'
					: 'text-gray-600 hover:text-primary'}">Ventes & Offres</button
			>
			<button
				onclick={() => (ongletActif = 'logistique')}
				class="tab flex-1 rounded-xl text-xs font-bold transition-all {ongletActif === 'logistique'
					? 'tab-active bg-primary text-white'
					: 'text-gray-600 hover:text-primary'}">Logistique & Stocks</button
			>
			<button
				onclick={() => (ongletActif = 'comportement')}
				class="tab flex-1 rounded-xl text-xs font-bold transition-all {ongletActif ===
				'comportement'
					? 'tab-active bg-primary text-white'
					: 'text-gray-600 hover:text-primary'}">Recherches Clients</button
			>
			<button
				onclick={() => (ongletActif = 'paniers')}
				class="tab flex-1 rounded-xl text-xs font-bold transition-all {ongletActif === 'paniers'
					? 'tab-active bg-primary text-white'
					: 'text-gray-600 hover:text-primary'}"
			>
				Paniers En Cours
				{#if totalBouteillesEnAttente > 0}
					<span class="ml-1.5 badge p-1 px-1.5 badge-xs text-[9px] font-bold badge-secondary"
						>{totalBouteillesEnAttente}</span
					>
				{/if}
			</button>
		</div>

		{#if ongletActif === 'performance'}
			<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
				<div class="card overflow-hidden rounded-3xl border bg-white shadow-sm lg:col-span-2">
					<div class="flex items-center gap-2 border-b p-5 font-bold text-gray-800">
						<Icon
							icon="material-symbols:hotel-class-outline-rounded"
							class="text-amber-500"
							width="20"
						/> Top 10 des ventes produits
					</div>
					<div class="overflow-x-auto">
						<table class="table w-full text-xs">
							<thead>
								<tr class="bg-base-50/50"
									><th>Produit</th><th class="text-center">Volume Total</th><th class="text-right"
										>CA Généré</th
									></tr
								>
							</thead>
							<tbody>
								{#each s.topVentes as v}
									<tr class="hover:bg-base-50/40">
										<td class="flex items-center gap-2 font-bold">
											<img
												src={v.image_url || '/placeholder-wine.png'}
												alt={v.nom}
												class="h-8 w-6 rounded border bg-white object-contain p-0.5"
											/>
											<span class="max-w-xs truncate"
												>{v.nom}<span class="block font-mono font-normal text-gray-400"
													>#{v.numero_produit}</span
												></span
											>
										</td>
										<td class="text-center font-semibold text-gray-700"
											>{v.total_bouteilles} bouteilles</td
										>
										<td class="text-right font-black text-primary"
											>{Number(v.total_ca).toFixed(2)} €</td
										>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</div>

				<div class="card h-fit rounded-3xl border bg-white p-6 shadow-sm">
					<h2 class="mb-4 flex items-center gap-1.5 text-base font-bold text-gray-800">
						<Icon icon="material-symbols:pie-chart-outline-rounded" class="text-primary" /> Répartition
						Grilles Tarifs
					</h2>
					<div class="space-y-4">
						{#each s.repartitionTarifs as r}
							<div class="bg-base-50/40 space-y-2 rounded-2xl border p-4">
								<div class="flex items-baseline justify-between">
									<span class="text-xs font-black tracking-wider text-gray-400 uppercase"
										>{r.code_tarif.replace('_', ' ')}</span
									>
									<span class="text-sm font-black text-primary"
										>{Number(r.ca_branche).toFixed(2)} €</span
									>
								</div>
								<div class="flex justify-between text-xs text-gray-500">
									<span>Commandes associées</span><span class="font-bold"
										>{r.commandes_count} flux</span
									>
								</div>
							</div>
						{/each}
					</div>
				</div>
			</div>
		{/if}

		{#if ongletActif === 'logistique'}
			<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
				<div class="card overflow-hidden rounded-3xl border bg-white shadow-sm lg:col-span-2">
					<div class="flex items-center gap-2 border-b p-5 font-bold text-gray-800">
						<Icon icon="material-symbols:warning-amber-rounded" class="text-error" width="20" /> Gestion
						des alertes de stock
					</div>
					<div class="overflow-x-auto">
						<table class="table w-full text-xs">
							<thead>
								<tr class="bg-base-50/50"
									><th>Référence</th><th class="text-center">État Critique</th></tr
								>
							</thead>
							<tbody>
								{#each s.alertesStock as prod}
									<tr class="hover:bg-base-50/40">
										<td class="flex items-center gap-2 font-bold">
											<img
												src={prod.image_url || '/placeholder-wine.png'}
												alt={prod.nom}
												class="h-8 w-6 rounded border bg-white object-contain p-0.5"
											/>
											<span
												>{prod.nom}<span class="block font-mono font-normal text-gray-400"
													>#{prod.numero_produit}</span
												></span
											>
										</td>
										<td class="text-center">
											{#if prod.quantite <= 0}
												<span
													class="badge rounded-lg px-2.5 py-2.5 font-bold text-white badge-error"
													>Rupture (0 bte)</span
												>
											{:else}
												<span
													class="badge rounded-lg px-2.5 py-2.5 font-bold text-amber-900 badge-warning"
													>Faible ({prod.quantite} btes)</span
												>
											{/if}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</div>

				<div class="space-y-6 lg:col-span-1">
					<div class="card rounded-3xl border bg-white p-5 shadow-sm">
						<h3
							class="mb-4 flex items-center gap-1.5 text-sm font-bold tracking-wide text-gray-800 uppercase"
						>
							<Icon icon="material-symbols:local-shipping-outline-rounded" class="text-primary" /> Analyse
							Frais de Port
						</h3>
						<div class="space-y-3 text-xs">
							<div class="flex items-center justify-between border-b pb-2">
								<span class="font-medium text-gray-400">Commandes Franco (Gratuites)</span><span
									class="font-bold text-[#41C951]">{s.fraisPort.nb_franco} expéditions</span
								>
							</div>
							<div class="flex items-center justify-between border-b pb-2">
								<span class="font-medium text-gray-400">Commandes sous-seuil (30 €)</span><span
									class="font-bold text-gray-700">{s.fraisPort.nb_avec_frais} commandes</span
								>
							</div>
							<div class="flex items-center justify-between pt-1 font-bold">
								<span class="text-gray-500">Cumul frais collectés</span><span
									class="text-sm text-primary"
									>{Number(s.fraisPort.total_frais_port).toFixed(2)} €</span
								>
							</div>
						</div>
					</div>

					<div class="card rounded-3xl border bg-white p-5 shadow-sm">
						<h3
							class="mb-4 flex items-center gap-1.5 text-sm font-bold tracking-wide text-gray-800 uppercase"
						>
							<Icon icon="material-symbols:cloud-sync-outline-rounded" class="text-blue-600" /> Suivi
							Synchronisation FTP
						</h3>
						<div class="space-y-3 text-xs">
							<div class="flex items-center justify-between border-b pb-2">
								<span class="font-medium text-gray-400">Commandes transmises</span><span
									class="badge gap-1 rounded-md px-2 font-bold text-white badge-[#41C951]"
									><Icon icon="mdi:check" /> {s.suiviFtp.synchronisees} CSV</span
								>
							</div>
							<div class="flex items-center justify-between pt-1">
								<span class="font-medium text-gray-400">En attente d'export</span><span
									class="badge rounded-md px-2 font-bold text-amber-950 badge-warning"
									>{s.suiviFtp.en_attente} commandes</span
								>
							</div>
						</div>
					</div>
				</div>
			</div>
		{/if}

		{#if ongletActif === 'comportement'}
			<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
				<div class="card overflow-hidden rounded-3xl border bg-white shadow-sm">
					<div class="flex items-center gap-2 border-b p-5 font-bold text-gray-800">
						<Icon icon="material-symbols:group-outline-rounded" class="text-primary" width="20" /> Le
						Top Clients (Volume d'achats)
					</div>
					<div class="overflow-x-auto">
						<table class="table w-full text-xs">
							<thead>
								<tr class="bg-base-50/50"
									><th>Compte Client</th><th class="text-center">Commandes</th><th
										class="text-right">Cumul d'achats</th
									></tr
								>
							</thead>
							<tbody>
								{#each s.topClients as c}
									<tr class="hover:bg-base-50/40">
										<td class="max-w-[180px] truncate font-bold text-gray-700">{c.email}</td>
										<td class="text-center font-medium">{c.total_commandes} validées</td>
										<td class="text-right font-black text-primary"
											>{Number(c.cumul_achats).toFixed(2)} €</td
										>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</div>

				<div class="card overflow-hidden rounded-3xl border bg-white shadow-sm">
					<div class="flex items-center gap-2 border-b p-5 font-bold text-gray-800">
						<Icon icon="material-symbols:search-off-rounded" class="text-error" width="20" /> Recherches
						Infructueuses (Opportunités)
					</div>
					<div class="overflow-x-auto">
						<table class="table w-full text-xs">
							<thead>
								<tr class="bg-base-50/50"
									><th>Terme tapé par le client</th><th class="text-center"
										>Occurrences de recherche</th
									></tr
								>
							</thead>
							<tbody>
								{#each s.recherchesInfructueuses as r}
									<tr class="hover:bg-base-50/40">
										<td class="font-mono text-sm font-bold text-gray-800">"{r.terme_recherche}"</td>
										<td class="text-center"
											><span
												class="badge-error/10 badge rounded-lg px-2.5 py-2 font-bold text-error"
												>{r.occurrence} fois demandée</span
											></td
										>
									</tr>
								{:else}
									<tr
										><td colspan="2" class="p-10 text-center italic text-gray-400"
											>Aucune recherche infructueuse enregistrée.</td
										></tr
									>
								{/each}
							</tbody>
						</table>
					</div>
				</div>
			</div>
		{/if}

		{#if ongletActif === 'paniers'}
			<div class="card w-full overflow-hidden rounded-3xl border bg-white shadow-sm">
				<div
					class="bg-base-50/30 flex flex-col gap-4 border-b p-4 sm:flex-row sm:items-center sm:justify-between"
				>
					<div class="flex items-center gap-2 font-bold text-gray-800">
						<Icon
							icon="material-symbols:inventory-2-outline-rounded"
							class="text-primary"
							width="22"
						/> Analyse en Temps Réel des Intentions d'Achat
					</div>
					<div class="join rounded-xl border bg-white p-0.5 shadow-sm">
						<button
							onclick={() => (vuePanierMode = 'produits')}
							class="btn join-item rounded-lg border-none px-4 font-bold normal-case transition-all btn-xs {vuePanierMode ===
							'produits'
								? 'bg-primary text-white hover:bg-primary'
								: 'text-gray-500 btn-ghost'}"
						>
							<Icon icon="mdi:bottle-wine" /> Vue par Produit
						</button>
						<button
							onclick={() => (vuePanierMode = 'clients')}
							class="btn join-item rounded-lg border-none px-4 font-bold normal-case transition-all btn-xs {vuePanierMode ===
							'clients'
								? 'bg-primary text-white hover:bg-primary'
								: 'text-gray-500 btn-ghost'}"
						>
							<Icon icon="material-symbols:group-outline" /> Vue par Compte Client
						</button>
					</div>
				</div>

				{#if vuePanierMode === 'produits'}
					<div class="overflow-x-auto">
						<table class="table w-full border-collapse text-xs">
							<thead>
								<tr class="bg-base-50/50 border-b border-base-200 text-gray-600">
									<th class="w-12 text-center"></th>
									<th>Produit en attente d'achat</th>
									<th class="text-center">Nb Clients</th>
									<th class="text-center">Quantité cumulée</th>
									<th class="text-center">Stock Réel Actuel</th>
									<th class="text-center">Alerte Réassort</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-base-100">
								{#each s.paniersProduits as v (v.numero_produit)}
									{@const estOuvert = produitDeplieId === v.numero_produit}
									{@const risqueRupture = Number(v.quantite_dans_paniers) > Number(v.stock_actuel)}
									{@const clientsAssocies = s.paniersDetails.filter(
										(d) => d.numero_produit === v.numero_produit
									)}

									<tr
										class="hover:bg-base-50/70 cursor-pointer transition-colors {estOuvert
											? 'bg-base-50/50 font-medium'
											: ''}"
										onclick={() => toggleProduit(v.numero_produit)}
									>
										<td class="text-center text-gray-400">
											<div
												class="transition-transform duration-200 {estOuvert
													? 'rotate-90 text-primary'
													: ''}"
											>
												<Icon icon="material-symbols:chevron-right-rounded" width="22" />
											</div>
										</td>
										<td class="flex items-center gap-2 py-4 font-bold">
											<img
												src={v.image_url || '/placeholder-wine.png'}
												alt={v.nom}
												class="h-8 w-6 rounded border bg-white object-contain p-0.5"
											/>
											<span class="max-w-xs truncate sm:max-w-md lg:max-w-lg"
												>{v.nom}<span class="block font-mono font-normal text-gray-400"
													>#{v.numero_produit}</span
												></span
											>
										</td>
										<td class="text-center font-medium text-gray-600"
											>{v.nb_paniers_actifs} panier(s)</td
										>
										<td class="text-center text-sm font-black text-gray-900"
											>{v.quantite_dans_paniers} btes</td
										>
										<td class="text-center font-bold text-gray-500">{v.stock_actuel} btes</td>
										<td class="text-center">
											{#if risqueRupture}
												<span
													class="mx-auto badge flex w-fit items-center gap-1 rounded-lg border-none bg-error px-2 py-2 font-black text-white"
												>
													<Icon icon="material-symbols:gpp-maybe-outline" /> Restocker ({Number(
														v.quantite_dans_paniers
													) - Number(v.stock_actuel)})
												</span>
											{:else if Number(v.stock_actuel) <= 36}
												<span
													class="mx-auto badge w-fit rounded-lg border-none bg-amber-500 px-2 py-2 font-bold text-amber-950"
													>Stock bas</span
												>
											{:else}
												<span
													class="mx-auto badge w-fit rounded-lg border-none bg-emerald-100 px-2 py-2 font-bold text-emerald-800"
													>Sécurisé</span
												>
											{/if}
										</td>
									</tr>

									{#if estOuvert}
										<tr class="bg-base-50/30">
											<td colspan="6" class="border-t-0 p-4">
												<div
													class="mx-auto max-w-3xl space-y-2 rounded-2xl border border-base-200/60 bg-white p-5 shadow-inner"
												>
													<p
														class="mb-3 flex items-center gap-1 text-[10px] font-bold tracking-widest text-gray-400 uppercase"
													>
														<Icon
															icon="material-symbols:assignment-ind-outline-rounded"
															class="text-blue-600"
															width="16"
														/> Détail des comptes clients ayant cette bouteille en panier
													</p>
													{#each clientsAssocies as client}
														<div
															class="flex items-center justify-between border-b border-dashed border-base-100 pt-2 pb-2 text-xs first:pt-0 last:border-0 last:pb-0"
														>
															<span class="font-bold text-gray-700">{client.email}</span>
															<span
																class="rounded-xl bg-secondary px-3 py-1 font-mono font-black text-gray-900"
																>{client.quantite} bouteilles</span
															>
														</div>
													{/each}
												</div>
											</td>
										</tr>
									{/if}
								{:else}
									<tr>
										<td colspan="6" class="p-16 text-center italic text-gray-400">
											<Icon
												icon="material-symbols:shopping-cart-off-outline"
												class="mx-auto mb-2 opacity-30"
												width="36"
											/>
											Aucun produit n'est actuellement stocké dans les paniers des clients.
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}

				{#if vuePanierMode === 'clients'}
					<div class="overflow-x-auto">
						<table class="table w-full border-collapse text-xs">
							<thead>
								<tr class="bg-base-50/50 border-b border-base-200 text-gray-600">
									<th class="w-12 text-center"></th>
									<th>Compte Client Professionnel</th>
									<th class="text-center">Ancienneté du panier</th>
									<th class="text-center">Nombre d'articles</th>
									<th class="text-right">Estimation Lignes HT</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-base-100">
								{#each s.activeCarts as cart (cart.email)}
									{@const estOuvert = clientDeplieEmail === cart.email}
									{@const articlesDuClient = s.paniersDetails.filter((d) => d.email === cart.email)}

									<tr
										class="hover:bg-base-50/70 cursor-pointer transition-colors {estOuvert
											? 'bg-base-50/50 font-medium'
											: ''}"
										onclick={() => toggleClient(cart.email)}
									>
										<td class="text-center text-gray-400">
											<div
												class="transition-transform duration-200 {estOuvert
													? 'rotate-90 text-primary'
													: ''}"
											>
												<Icon icon="material-symbols:chevron-right-rounded" width="22" />
											</div>
										</td>
										<td class="py-4 text-sm font-bold text-gray-800">{cart.email}</td>
										<td class="text-center">
											<span
												class="badge badge-outline border-primary/30 bg-primary/5 px-2.5 py-2 font-bold text-primary"
											>
												<Icon icon="mdi:clock-outline" class="mr-1" />
												{calculerDureePanier(cart.mis_a_jour_le)}
											</span>
										</td>
										<td class="text-center font-bold text-gray-600"
											>{cart.total_bouteilles} bouteille(s)</td
										>
										<td class="text-right text-sm font-black text-gray-900"
											>{Number(cart.total_ht).toFixed(2)} €</td
										>
									</tr>

									{#if estOuvert}
										<tr class="bg-base-50/30">
											<td colspan="5" class="border-t-0 p-4">
												<div
													class="mx-auto max-w-3xl space-y-3 rounded-2xl border border-base-200/60 bg-white p-5 shadow-inner"
												>
													<div class="mb-2 flex flex-wrap items-center justify-between gap-4">
														<p
															class="flex items-center gap-1 text-[10px] font-bold tracking-widest text-gray-400 uppercase"
														>
															<Icon
																icon="mdi:format-list-bulleted"
																class="text-primary"
																width="16"
															/> Composition actuelle du panier de cet établissement
														</p>
														<!-- MODIFICATION ICI : Utilisation de cancel() dans use:enhance -->
														<form
															method="POST"
															action="?/viderPanierClient"
															use:enhance={({ cancel }) => {
																if (
																	!confirm(
																		'Confirmez-vous la suppression totale de ce panier client ?'
																	)
																) {
																	cancel();
																	return;
																}
																return async ({ update }) => {
																	await update({ reset: false });
																};
															}}
														>
															<input type="hidden" name="id_panier" value={cart.id_panier} />
															<button
																type="submit"
																class="btn btn-outline btn-xs btn-error hover:text-white"
															>
																<Icon icon="mdi:delete-sweep-outline" width="14" /> Vider ce panier
															</button>
														</form>
													</div>

													<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
														{#each articlesDuClient as art}
															<div
																class="bg-base-50/40 flex items-center gap-2 rounded-xl border p-2 text-xs"
															>
																<img
																	src={art.image_url || '/placeholder-wine.png'}
																	alt={art.produit_nom}
																	class="h-8 w-6 shrink-0 rounded border bg-white object-contain"
																/>
																<div class="min-w-0 flex-1">
																	<p
																		class="truncate font-bold text-gray-700"
																		title={art.produit_nom}
																	>
																		{art.produit_nom}
																	</p>
																	<p class="font-mono text-[10px] text-gray-400">
																		Réf: #{art.numero_produit}
																	</p>
																</div>
																<span
																	class="badge shrink-0 bg-neutral font-mono font-bold text-white"
																	>x {art.quantite}</span
																>
															</div>
														{/each}
													</div>
												</div>
											</td>
										</tr>
									{/if}
								{:else}
									<tr>
										<td colspan="5" class="p-16 text-center italic text-gray-400">
											<Icon
												icon="material-symbols:shopping-cart-off-outline"
												class="mx-auto mb-2 opacity-30"
												width="36"
											/>
											Aucun panier professionnel identifié pour le moment.
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>
		{/if}
	</div>
</div>
