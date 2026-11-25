<script>
	import Icon from '@iconify/svelte';
	import { CodeTarif } from '$lib/constants.js';

	let { data } = $props();

	let rechercheTexte = $state('');
	let filtreTarif = $state('tous');
	let filtreStatut = $state('tous');

	let filtreActivation = $state('tous');

	let totalClients = $derived(data.clients.length);
	let clientsActifs = $derived(data.clients.filter((c) => c.compte_active).length);
	let clientsInactifs = $derived(data.clients.filter((c) => !c.compte_active).length);

	const statutStyles = {
		ACTIF: 'bg-[#41C951]',
		EN_ATTENTE: 'bg-[#009DFF]',
		BLOQUE: 'badge-error text-white'
	};

	let clientsFiltrés = $derived(
		data.clients.filter((c) => {
			const search = rechercheTexte.toLowerCase().trim();

			const matchText =
				!search ||
				c.email?.toLowerCase().includes(search) ||
				c.id_utilisateur?.toString().includes(search);

			const matchTarif = filtreTarif === 'tous' || c.code_tarif === filtreTarif;

			const matchStatut = filtreStatut === 'tous' || c.statut === filtreStatut;

			let matchActivation = true;
			if (filtreActivation === 'actives') matchActivation = c.compte_active;
			else if (filtreActivation === 'non_actives') matchActivation = !c.compte_active;

			return matchText && matchTarif && matchStatut && matchActivation;
		})
	);

	function reinitialiserFiltres() {
		rechercheTexte = '';
		filtreTarif = 'tous';
		filtreStatut = 'tous';
		filtreActivation = 'tous';
	}
</script>

<div class="min-h-screen bg-base-200 p-6 font-sans lg:p-10">
	<div class="mx-auto max-w-7xl">
		<div class="mb-6">
			<a
				href="/admin"
				class="btn gap-2 rounded-xl text-base-content/70 btn-ghost btn-sm hover:text-primary"
			>
				<Icon icon="material-symbols:arrow-back-rounded" width="20" /> Tableau de bord
			</a>
		</div>

		<header class="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
			<div>
				<span class="text-xs font-bold tracking-wider text-primary uppercase">Administration</span>
				<h1 class="mt-1 text-3xl font-bold text-gray-800">Gestion des Comptes Clients</h1>
				<p class="text-sm text-base-content/60">
					Consultez l'annuaire des professionnels, suivez leurs remises et gérez leurs accès.
				</p>
			</div>

			<div class="flex flex-wrap items-center gap-3">
				<div class="join overflow-hidden rounded-xl border border-base-300 bg-white shadow-sm">
					<button
						onclick={() => (filtreActivation = 'tous')}
						class="btn join-item border-none font-bold normal-case transition-all btn-sm
						{filtreActivation === 'tous'
							? 'bg-gray-600 text-white hover:bg-gray-700'
							: 'bg-white text-gray-700 hover:bg-base-100'}"
					>
						Tous ({totalClients})
					</button>
					<button
						onclick={() => (filtreActivation = 'actives')}
						class="btn join-item gap-1 border-none font-bold normal-case transition-all btn-sm
						{filtreActivation === 'actives'
							? 'bg-[#41C203] text-white hover:bg-[#36a102]'
							: 'bg-white text-gray-700 hover:bg-base-100'}"
					>
						<Icon icon="material-symbols:check-circle-outline-rounded" width="16" />
						Activés ({clientsActifs})
					</button>
					<button
						onclick={() => (filtreActivation = 'non_actives')}
						class="btn join-item gap-1 border-none font-bold normal-case transition-all btn-sm
						{filtreActivation === 'non_actives'
							? 'bg-warning text-amber-950 hover:bg-amber-500 hover:text-white'
							: 'bg-white text-gray-700 hover:bg-base-100'}"
					>
						<Icon icon="material-symbols:pending-actions-rounded" width="16" />
						Non activés ({clientsInactifs})
					</button>
				</div>

				<a
					href="/admin/clients/ajouter"
					class="btn rounded-xl font-bold text-white normal-case shadow-md btn-sm btn-primary md:btn-md"
				>
					<Icon icon="material-symbols:person-add-rounded" width="18" />
					Inscrire un client 
				</a>
			</div>
		</header>

		<div class="card mb-8 rounded-3xl border border-base-300 bg-white p-4 shadow-sm">
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
				<div class="form-control w-full">
					<label class="label text-xs font-bold tracking-wider text-gray-400 uppercase" for="search"
						>Rechercher un compte</label
					>
					<div class="relative">
						<input
							id="search"
							type="text"
							placeholder="Email ou ID utilisateur..."
							bind:value={rechercheTexte}
							class="input-bordered input input-sm w-full rounded-xl pl-9 focus:border-primary focus:outline-none"
						/>
						<div class="absolute top-1/2 left-3 -translate-y-1/2 text-base-content/40">
							<Icon icon="material-symbols:search" width="16" />
						</div>
					</div>
				</div>

				<div class="form-control w-full">
					<label class="label text-xs font-bold tracking-wider text-gray-400 uppercase" for="tarif"
						>Filtre Tarif Vitisoft</label
					>
					<select
						id="tarif"
						bind:value={filtreTarif}
						class="select-bordered select rounded-xl bg-white select-sm focus:border-primary focus:outline-none"
					>
						<option value="tous">Toutes les grilles</option>
						<option value={CodeTarif.PRO_FRANCO}>Pro Franco</option>
						<option value={CodeTarif.REVENDEURS_FRANCO}>Revendeurs Franco</option>
					</select>
				</div>

				<div class="form-control w-full">
					<label class="label text-xs font-bold tracking-wider text-gray-400 uppercase" for="statut"
						>État d'accès</label
					>
					<select
						id="statut"
						bind:value={filtreStatut}
						class="select-bordered select rounded-xl bg-white select-sm focus:border-primary focus:outline-none"
					>
						<option value="tous">Tous les statuts</option>
						<option value="ACTIF">Comptes Actifs</option>
						<option value="EN_ATTENTE">En attente de validation</option>
						<option value="BLOQUE">Comptes Bloqués</option>
					</select>
				</div>
			</div>

			{#if rechercheTexte || filtreTarif !== 'tous' || filtreStatut !== 'tous' || filtreActivation !== 'tous'}
				<div class="mt-4 flex justify-end">
					<button
						onclick={reinitialiserFiltres}
						class="btn gap-1 rounded-lg font-bold text-error btn-ghost btn-xs hover:bg-error/10"
					>
						<Icon icon="material-symbols:filter-alt-off-outline" width="14" />
						Réinitialiser la recherche
					</button>
				</div>
			{/if}
		</div>

		<div class="card overflow-hidden rounded-3xl border border-base-200 bg-white shadow-sm">
			<div class="overflow-x-auto">
				<table class="table w-full table-zebra">
					<thead>
						<tr class="border-b bg-base-100 text-gray-700">
							<th class="font-bold">ID</th>
							<th class="font-bold">Adresse e-mail client</th>
							<th class="font-bold">Code Tarif appliqué</th>
							<th class="text-center font-bold">Remise permanente</th>
							<th class="text-center font-bold">Statut d'accès</th>
							<th class="text-center font-bold">Action</th>
						</tr>
					</thead>
					<tbody>
						{#each clientsFiltrés as client (client.id_utilisateur)}
							<tr class="hover:bg-base-50/50 transition-colors">
								<td class="font-mono text-xs font-bold text-gray-400">
									#{client.id_utilisateur}
									{#if !client.compte_active}
										<div
											class="badge badge-xs text-[9px] font-bold badge-warning"
											title="En attente du premier mot de passe"
										>
											Non activé
										</div>
									{/if}
								</td>
								<td class="font-medium text-gray-800">{client.email}</td>
								<td class="text-xs font-semibold text-primary">{client.code_tarif}</td>
								<td class="text-center font-bold">
									{#if client.taux_remise > 0}
										<span class="text-[#41C951]">-{client.taux_remise}%</span>
									{:else}
										<span class="text-gray-300">Aucune</span>
									{/if}
								</td>
								<td class="text-center">
									<span
										class={`badge border-none px-3 py-2 badge-sm font-bold ${
											(client.statut || 'EN_ATTENTE') === 'ACTIF'
												? statutStyles.ACTIF
												: (client.statut || 'EN_ATTENTE') === 'EN_ATTENTE'
													? statutStyles.EN_ATTENTE
													: (client.statut || 'EN_ATTENTE') === 'BLOQUE'
														? statutStyles.BLOQUE
														: 'badge-ghost'
										}`}
									>
										{client.statut || 'EN_ATTENTE'}
									</span>
								</td>
								<td class="text-center">
									<a
										href="/admin/clients/{client.id_utilisateur}"
										class="btn btn-square text-primary btn-ghost btn-xs hover:bg-primary/10"
										title="Modifier la fiche client"
									>
										<Icon icon="material-symbols:edit-document-outline-rounded" width="18" />
									</a>
								</td>
							</tr>
						{:else}
							<tr>
								<td colspan="6" class="py-16 text-center text-base-content/40 italic">
									<Icon
										icon="material-symbols:search-off-rounded"
										class="mx-auto mb-2 opacity-40"
										width="32"
									/>
									Aucun profil client ne correspond à vos filtres d'affichage.
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	</div>
</div>
