<script>
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';

	let { data } = $props();

	let filtreStatut = $state('TOUT');
	let rechercheTexte = $state('');

	let idDemandeDepliee = $state(null);

	let demandesFiltrees = $derived(
		data.demandes.filter((d) => {
			const correspondStatut = filtreStatut === 'TOUT' || d.statut === filtreStatut;
			const correspondTexte =
				d.produit_nom.toLowerCase().includes(rechercheTexte.toLowerCase()) ||
				d.client_email.toLowerCase().includes(rechercheTexte.toLowerCase());
			return correspondStatut && correspondTexte;
		})
	);

	function formaterDate(dateRaw, inclureHeure = true) {
		if (!dateRaw || dateRaw === '') return 'Non spécifiée';
		const d = new Date(dateRaw);
		if (isNaN(d.getTime())) return 'Date non valide';

		const options = { day: 'numeric', month: 'short', year: 'numeric' };
		if (inclureHeure) {
			options.hour = '2-digit';
			options.minute = '2-digit';
		}
		return d.toLocaleDateString('fr-FR', options);
	}

	function toggleLigneDetails(id) {
		idDemandeDepliee = idDemandeDepliee === id ? null : id;
	}
</script>

<div class="min-h-screen w-full bg-accent p-4 font-sans text-base-content md:p-8">
	<div class="mx-auto max-w-7xl space-y-6">
		<div class="mb-6">
			<a
				href="/admin"
				class="btn gap-2 rounded-xl text-base-content/70 btn-ghost btn-sm hover:text-primary"
			>
				<Icon icon="material-symbols:arrow-back-rounded" width="20" /> Tableau de bord
			</a>
		</div>
		<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
			<div>
				<h1
					class="flex items-center gap-2 text-2xl font-bold tracking-tight text-gray-800 md:text-3xl"
				>
					<Icon
						icon="material-symbols:notifications-active-outline"
						class="text-primary"
						width="32"
					/>
					Demandes de réassort
				</h1>
			</div>

			<div
				class="badge rounded-xl bg-primary p-4 text-xs font-bold text-white shadow-sm md:text-sm"
			>
				{data.demandes.filter((d) => d.statut === 'EN_ATTENTE').length} en attente
			</div>
		</div>

		<div class="grid grid-cols-1 items-center gap-4 rounded-2xl p-4 shadow-sm md:grid-cols-3">
			<div class="relative w-full">
				<span class="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
					<Icon icon="material-symbols:search" width="20" />
				</span>
				<input
					type="text"
					placeholder="Rechercher un vin ou un client..."
					bind:value={rechercheTexte}
					class="input-bordered input input-sm w-full rounded-xl border-base-200 bg-accent pl-10 text-xs focus:border-primary focus:outline-none md:input-md md:text-sm"
				/>
			</div>

			<div class="join w-full justify-center md:justify-start">
				<button
					onclick={() => (filtreStatut = 'TOUT')}
					class="btn join-item flex-1 text-xs font-bold btn-sm md:btn-md {filtreStatut === 'TOUT'
						? 'text-white btn-primary'
						: 'border-base-200 bg-accent btn-ghost'}">Tout</button
				>
				<button
					onclick={() => (filtreStatut = 'EN_ATTENTE')}
					class="btn join-item flex-1 text-xs font-bold btn-sm md:btn-md {filtreStatut ===
					'EN_ATTENTE'
						? 'text-gray-800 btn-warning'
						: 'border-base-200 bg-accent btn-ghost'}">En attente</button
				>
				<button
					onclick={() => (filtreStatut = 'TRAITE')}
					class="btn join-item flex-1 text-xs font-bold btn-sm md:btn-md {filtreStatut === 'TRAITE'
						? 'bg-[#41C203] '
						: 'border-base-200 bg-accent btn-ghost'}">Traités</button
				>
			</div>
		</div>

		{#if demandesFiltrees.length > 0}
			<div class="overflow-hidden rounded-2xl border border-base-200 bg-white shadow-sm">
				<div class="w-full overflow-x-auto">
					<table class="table w-full border-collapse">
						<thead
							class="border-b border-base-200 bg-accent/60 text-xs font-bold tracking-wider text-gray-500 uppercase"
						>
							<tr>
								<th class="w-10"></th> <th class="px-6 py-4">Produit</th>
								<th class="text-center">Stock Actuel</th>
								<th>Client</th>
								<th>Date d'Alerte</th>
								<th class="text-center">Statut</th>
								<th class="text-center">Actions</th>
							</tr>
						</thead>

						<tbody class="divide-y divide-base-100">
							{#each demandesFiltrees as demande (demande.id_demande)}
								{@const estOuvert = idDemandeDepliee === demande.id_demande}

								<tr
									class="hover:bg-base-50/70 cursor-pointer transition-colors {estOuvert
										? 'bg-base-50/40 font-medium'
										: ''}"
								>
									<td
										onclick={() => toggleLigneDetails(demande.id_demande)}
										class="pl-4 text-center text-gray-400"
									>
										<div
											class="transition-transform duration-200 {estOuvert
												? 'rotate-90 text-primary'
												: ''}"
										>
											<Icon icon="material-symbols:chevron-right-rounded" width="20" />
										</div>
									</td>

									<td
										onclick={() => toggleLigneDetails(demande.id_demande)}
										class="min-w-62.5 px-6 py-4"
									>
										<div class="flex items-center gap-4">
											<div
												class="flex h-16 w-12 shrink-0 items-center justify-center rounded-xl border bg-white p-1 shadow-sm"
											>
												<img
													src={demande.image_url || '/placeholder-wine.png'}
													alt={demande.produit_nom}
													class="h-full w-full object-contain"
												/>
											</div>
											<div>
												<div class="text-sm leading-tight font-bold text-gray-800 md:text-base">
													{demande.produit_nom}
												</div>
												<div class="text-gray-400\ mt-0.5 font-mono text-[11px]">
													Ref: {demande.numero_produit}
												</div>
											</div>
										</div>
									</td>

									<td
										onclick={() => toggleLigneDetails(demande.id_demande)}
										class="text-center text-sm font-semibold"
									>
										{#if demande.stock_actuel <= 0}
											<span class="badge badge-sm font-bold text-white badge-error"
												>Rupture ({demande.stock_actuel})</span
											>
										{:else}
											<span class="badge bg-[#41C951] badge-sm font-bold text-white"
												>{demande.stock_actuel} btes</span
											>
										{/if}
									</td>

									<td
										onclick={() => toggleLigneDetails(demande.id_demande)}
										class="text-xs md:text-sm"
									>
										<div class="font-medium text-gray-700">{demande.client_email}</div>
										<div
											class="mt-0.5 text-[10px] font-bold tracking-wider text-gray-400 uppercase"
										>
											Code Tarif : {demande.code_tarif.replace('_', ' ')}
										</div>
									</td>

									<td
										onclick={() => toggleLigneDetails(demande.id_demande)}
										class="text-xs font-medium text-gray-500"
									>
										{formaterDate(demande.date_demande)}
									</td>

									<td onclick={() => toggleLigneDetails(demande.id_demande)} class="text-center">
										{#if demande.statut === 'EN_ATTENTE'}
											<span
												class="inline-flex items-center gap-1 rounded-full border border-warning/20 bg-warning/10 px-2.5 py-1 text-xs font-bold text-warning"
											>
												<span class="h-1.5 w-1.5 rounded-full bg-warning"></span> En attente
											</span>
										{:else}
											<span
												class="inline-flex items-center gap-1 rounded-full border border-[#41C951]/20 bg-[#41C951]/10 px-2.5 py-1 text-xs font-bold text-[#41C951]"
											>
												<span class="h-1.5 w-1.5 rounded-full bg-[#41C951]"></span> Traité
											</span>
										{/if}
									</td>

									<td class="text-center">
										<div class="flex items-center justify-center gap-2">
											{#if demande.statut === 'EN_ATTENTE'}
												<form method="POST" action="?/traiter" use:enhance>
													<input type="hidden" name="idDemande" value={demande.id_demande} />
													<button
														type="submit"
														class="btn btn-square rounded-xl bg-[#41C951] shadow-sm btn-sm hover:bg-[#41C951]/90"
														title="Marquer comme traité"
													>
														<Icon icon="material-symbols:check-circle-outline-rounded" width="18" />
													</button>
												</form>
											{/if}

											<form
												method="POST"
												action="?/supprimer"
												use:enhance={({ cancel }) => {
													if (!window.confirm('Supprimer définitivement cette demande ?')) cancel();
												}}
											>
												<input type="hidden" name="idDemande" value={demande.id_demande} />
												<button
													type="submit"
													class="btn btn-square rounded-xl btn-outline btn-sm btn-error hover:text-white"
													title="Supprimer l'alerte"
												>
													<Icon icon="material-symbols:delete-outline-rounded" width="18" />
												</button>
											</form>
										</div>
									</td>
								</tr>

								{#if estOuvert}
									<tr class="bg-base-50/30">
										<td colspan="7" class="border-t-0 p-4">
											<div
												class="grid grid-cols-1 gap-6 rounded-2xl border border-base-200/60 bg-accent/40 p-5 text-xs shadow-inner transition-all md:grid-cols-3 md:text-sm"
											>
												<div class="space-y-1">
													<span
														class="block text-[10px] font-bold tracking-widest text-gray-400 uppercase"
														>Date de livraison souhaitée</span
													>
													<div
														class="flex items-center gap-2 rounded-xl border border-base-100 bg-white p-3 font-semibold text-gray-700 shadow-sm"
													>
														<Icon
															icon="material-symbols:calendar-today-outline-rounded"
															class="text-primary"
															width="18"
														/>
														<span>{formaterDate(demande.date_livraison_souhaitee, false)}</span>
													</div>
												</div>

												<div class="space-y-1">
													<span
														class="block text-[10px] font-bold tracking-widest text-gray-400 uppercase"
														>Quantité demandée</span
													>
													<div
														class="flex items-center gap-2 rounded-xl border border-base-100 bg-white p-3 font-bold text-gray-800 shadow-sm"
													>
														<Icon
															icon="material-symbols:shopping-basket-outline-rounded"
															class="text-primary"
															width="18"
														/>
														<span>{demande.quantite_souhaitee || 'Non spécifiée'} bouteilles</span>
													</div>
												</div>

												<div class="space-y-1">
													<span
														class="block text-[10px] font-bold tracking-widest text-gray-400 uppercase"
														>Message laissé par le client</span
													>
													<div
														class="max-h-32 min-h-[46px] overflow-y-auto rounded-xl border border-base-100 bg-white p-3 leading-relaxed whitespace-pre-line text-gray-600 italic shadow-sm"
													>
														{demande.message || 'Aucun message ou consigne particulière rédigée.'}
													</div>
												</div>
											</div>
										</td>
									</tr>
								{/if}
							{/each}
						</tbody>
					</table>
				</div>
			</div>
		{:else}
			<div
				class="w-full rounded-2xl border-2 border-dashed border-base-300 bg-white py-16 text-center shadow-sm"
			>
				<Icon
					icon="material-symbols:notifications-off-outline-rounded"
					width="56"
					class="mx-auto mb-3 text-gray-300"
				/>
				<h3 class="text-lg font-bold text-gray-600">Aucune demande de réassort</h3>
				<p class="mt-1 px-4 text-xs text-gray-400">
					Toutes les alertes de retour en stock sont à jour ou aucun critère ne correspond.
				</p>
			</div>
		{/if}
	</div>
</div>
