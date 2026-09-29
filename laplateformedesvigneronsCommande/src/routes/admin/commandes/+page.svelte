<script>
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import { StatutCommande } from '$lib/constants.js';

	let { data, form } = $props();
	let rechercheTexte = $state('');
	let filtreStatut = $state('tous');
	let filtreClient = $state('tous');
	let ordreTri = $state('date_desc');

	let listeClientsUniques = $derived(
		[...new Set(data.commandes.map((c) => c.client_email))].sort()
	);

	const statusStyles = {
		PREPARATION: { label: 'Préparation', class: 'bg-warning text-amber-800 border-amber-200' },
		LIVRAISON: { label: 'En livraison', class: 'bg-[#009DFF] text-blue-800 border-blue-200' },
		LIVRER: { label: 'Livré', class: 'bg-green-100 text-green-800 border-green-200' },
		ANNULER: { label: 'Annulé', class: 'bg-red-100 text-red-800 border-red-200' }
	};

	let commandesFiltrées = $derived(
		data.commandes
			.filter((c) => {
				const search = rechercheTexte.toLowerCase().trim();
				const matchSearch =
					!search ||
					c.numero_commande?.toString().includes(search) ||
					c.client_email?.toLowerCase().includes(search);
				const matchStatut = filtreStatut === 'tous' || c.statut === filtreStatut;
				const matchClient = filtreClient === 'tous' || c.client_email === filtreClient;
				return matchSearch && matchStatut && matchClient;
			})
			.sort((a, b) => {
				if (ordreTri === 'date_asc')
					return new Date(a.date_heure_commande) - new Date(b.date_heure_commande);
				if (ordreTri === 'prix_desc') return Number(b.montant_total) - Number(a.montant_total);
				if (ordreTri === 'prix_asc') return Number(a.montant_total) - Number(b.montant_total);
				return new Date(b.date_heure_commande) - new Date(a.date_heure_commande);
			})
	);

	function reinitialiserFiltres() {
		rechercheTexte = '';
		filtreStatut = 'tous';
		filtreClient = 'tous';
		ordreTri = 'date_desc';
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
				<h1 class="mt-1 text-3xl font-bold text-gray-800">Gestion des Commandes</h1>
				<p class="text-sm text-base-content/60">
					Consultez, filtrez et gérez l'ensemble des commandes et lignes logistiques de vos clients.
				</p>
			</div>
			<div class="badge border border-base-300 bg-white p-4 font-bold text-gray-700 shadow-sm">
				{commandesFiltrées.length} commande(s) affichée(s)
			</div>
		</header>

		<div class="card mb-8 rounded-3xl border border-base-300 bg-white p-6 shadow-sm">
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<div class="form-control w-full">
					<label
						class="label text-xs font-bold tracking-wider text-gray-400 uppercase"
						for="search-cmd">Recherche rapide</label
					>
					<div class="relative">
						<input
							id="search-cmd"
							type="text"
							placeholder="N° commande, email..."
							bind:value={rechercheTexte}
							class="input-bordered input input-sm w-full rounded-xl pl-9 focus:border-primary focus:outline-none"
						/>
						<div class="absolute top-1/2 left-3 -translate-y-1/2 text-base-content/40">
							<Icon icon="material-symbols:search" width="16" />
						</div>
					</div>
				</div>
				<div class="form-control w-full">
					<label
						class="label text-xs font-bold tracking-wider text-gray-400 uppercase"
						for="status-cmd">Filtrer par état</label
					>
					<select
						id="status-cmd"
						bind:value={filtreStatut}
						class="select-bordered select rounded-xl select-sm focus:border-primary focus:outline-none"
					>
						<option value="tous">Tous les états</option>
						<option value={StatutCommande.PREPARATION}>En Préparation</option>
						<option value={StatutCommande.LIVRAISON}>En Livraison</option>
						<option value={StatutCommande.LIVRER}>Livré</option>
						<option value={StatutCommande.ANNULER}>Annulé</option>
					</select>
				</div>
				<div class="form-control w-full">
					<label
						class="label text-xs font-bold tracking-wider text-gray-400 uppercase"
						for="client-cmd">Filtrer par client</label
					>
					<select
						id="client-cmd"
						bind:value={filtreClient}
						class="select-bordered select rounded-xl select-sm focus:border-primary focus:outline-none"
					>
						<option value="tous">Tous les clients</option>
						{#each listeClientsUniques as email}
							<option value={email}>{email}</option>
						{/each}
					</select>
				</div>
				<div class="form-control w-full">
					<label
						class="label text-xs font-bold tracking-wider text-gray-400 uppercase"
						for="sort-cmd">Trier par</label
					>
					<select
						id="sort-cmd"
						bind:value={ordreTri}
						class="select-bordered select rounded-xl select-sm focus:border-primary focus:outline-none"
					>
						<option value="date_desc">Date : Récentes à Anciennes</option>
						<option value="date_asc">Date : Anciennes à Récentes</option>
						<option value="prix_desc">Montant : Décroissant</option>
						<option value="prix_asc">Montant : Croissant</option>
					</select>
				</div>
			</div>
			{#if rechercheTexte || filtreStatut !== 'tous' || filtreClient !== 'tous' || ordreTri !== 'date_desc'}
				<div class="mt-4 flex justify-end">
					<button
						onclick={reinitialiserFiltres}
						class="btn gap-1 rounded-lg font-bold text-error btn-ghost btn-xs hover:bg-error/10"
					>
						<Icon icon="material-symbols:filter-alt-off-outline" width="14" /> Effacer les filtres
					</button>
				</div>
			{/if}
		</div>
		<div class="mb-6 flex flex-wrap items-center gap-4">
			<a href="/admin/commandes/creer" class="btn gap-2 rounded-xl bg-primary text-white hover:bg-primary/90">
				<Icon icon="material-symbols:add" width="20" /> Créer une nouvelle commande
			</a>
			<a href="/admin/export-commandes" class="btn gap-2 rounded-xl transition-colors bg-secondbg-rose-50 text-rose-700 ml-4 background-rose-50 hover:bg-rose-100">
				<Icon icon="mdi:file-export" width="20" /> Exporter les commandes
			</a>
		</div>
		<div class="card overflow-hidden rounded-3xl border border-base-200 bg-white shadow-sm">
			<div class="overflow-x-auto">
				<table class="table w-full table-zebra">
					<thead>
						<tr class="border-b border-base-200 bg-base-100 text-gray-700">
							<th class="font-bold">N°</th>
							<th class="font-bold">Date & Heure</th>
							<th class="font-bold">Compte Client</th>
							<th class="font-bold">Instructions Logistique</th>
							<th class="text-right font-bold">Total HT</th>
							<th class="text-center font-bold">État</th>
							<th class="text-center font-bold">Action</th>
						</tr>
					</thead>
					<tbody>
						{#each commandesFiltrées as cmd (cmd.numero_commande)}
							<tr class="hover:bg-base-50/50 transition-colors">
								<td class="font-mono text-xs font-bold text-primary">#{cmd.numero_commande}</td>
								<td class="text-xs opacity-80"
									>{new Date(cmd.date_heure_commande).toLocaleString('fr-FR')}</td
								>
								<td class="max-w-[180px] truncate text-sm font-medium" title={cmd.client_email}
									>{cmd.client_email}</td
								>
								<td
									class="max-w-xs truncate text-xs text-gray-500 italic"
									title={cmd.commentaire || 'Aucune consigne'}
									>{cmd.commentaire ? `"${cmd.commentaire}"` : '-'}</td
								>
								<td class="text-right text-sm font-bold text-gray-800"
									>{Number(cmd.montant_total).toFixed(2)} €</td
								>
								<td class="text-center">
									<span
										class="badge border-none px-3 py-2 text-xs font-bold {statusStyles[cmd.statut]
											?.class || 'bg-gray-100 text-gray-800'}"
									>
										{statusStyles[cmd.statut]?.label || cmd.statut}
									</span>
								</td>
								<td class="text-center">
									
									<a
										href="/admin/commandes/{cmd.numero_commande}"
										class="btn btn-square rounded-xl text-primary btn-ghost btn-sm hover:bg-primary/10"
										title="Modifier le contenu de la commande"
									>
										<Icon icon="material-symbols:edit-square-outline-rounded" width="20" />
									</a>
								</td>
							</tr>
						{:else}
							<tr>
								<td colspan="7" class="py-16 text-center text-base-content/40 italic">
									<Icon
										icon="material-symbols:info-outline"
										class="mx-auto mb-2 opacity-50"
										width="32"
									/>
									Aucune commande enregistrée ne correspond à vos critères.
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	</div>
</div>
