<script>
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	let isSubmitting = $state(false);
</script>

<div class="min-h-screen bg-base-200 p-8">
	<div class="mx-auto max-w-5xl">
		<header class="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
			<div>
				<a href="/admin" class="btn btn-ghost btn-sm gap-2 rounded-xl hover:text-primary mb-2">
					<Icon icon="material-symbols:arrow-back-rounded" /> Tableau de bord
				</a>
				<h1 class="text-3xl font-bold text-primary">Export Commandes (FTP)</h1>
				<p class="mt-1 text-sm text-base-content/60">
					Générez les fichiers CSV d'expédition pour intégration comptable et logistique.
				</p>
			</div>

			<div class="card bg-white border border-base-200 px-4 py-3 rounded-2xl flex flex-row items-center gap-3 shadow-sm text-sm">
				<Icon icon="mdi:history" class="text-rose-700" width="20" />
				<div>
					<span class="text-gray-400 text-xs block">Automatisme (Toutes les 2h)</span>
					<span class="font-bold block text-gray-800">Prochain run dans {data.nextRunIn.hours}h {data.nextRunIn.minutes}m</span>
				</div>
			</div>
		</header>

		{#if form?.success}
			<div class="alert alert-[#41C951] rounded-2xl mb-6 shadow-sm text-sm">
				<Icon icon="mdi:check-circle" width="24" />
				<span>{form.message}</span>
			</div>
		{/if}

		{#if form?.error}
			<div class="alert alert-error rounded-2xl text-white mb-6 shadow-sm text-sm">
				<Icon icon="mdi:alert-circle" width="24" />
				<span>{form.error}</span>
			</div>
		{/if}

		<div class="card bg-white rounded-3xl border border-base-200 shadow-sm overflow-hidden mb-8">
			<div class="p-6 bg-base-100 border-b flex justify-between items-center">
				<div>
					<h2 class="text-lg font-bold text-gray-800">Flux en attente de transmission</h2>
					<p class="text-xs text-base-content/50">Ces commandes n'ont pas encore été envoyées sur le FTP logistique.</p>
				</div>
				<span class="badge badge-primary font-bold text-white p-3">{data.commandes.length} commande(s)</span>
			</div>

			<table class="table w-full table-zebra">
				<thead>
					<tr class="bg-base-200/50">
						<th>N° Commande</th>
						<th>Client</th>
						<th>Date d'Achat</th>
						<th class="text-right">Montant</th>
					</tr>
				</thead>
				<tbody>
					{#each data.commandes as cmd}
						<tr>
							<td class="font-mono text-xs font-bold">#{cmd.numero_commande}</td>
							<td class="text-sm font-medium">{cmd.client_email}</td>
							<td class="text-xs">{new Date(cmd.date_heure_commande).toLocaleString('fr-FR')}</td>
							<td class="text-right font-black text-sm text-primary">{Number(cmd.montant_total).toFixed(2)} €</td>
						</tr>
					{:else}
						<tr>
							<td colspan="4" class="py-12 text-center text-base-content/50 italic">
								Aucune nouvelle commande en attente d'exportation.
							</td>
						</tr>
					{/each}
				</tbody>
			</table>

			{#if data.commandes.length > 0}
				<div class="p-4 bg-base-50 border-t flex justify-end">
					<form method="POST" action="?/lancerExport" use:enhance={() => {
						isSubmitting = true;
						return async ({ update }) => {
							isSubmitting = false;
							await update();
						};
					}}>
						<button type="submit" disabled={isSubmitting} class="btn rounded-xl px-6 text-white bg-rose-700 border-none hover:bg-rose-800 shadow-md">
							{#if isSubmitting}
								<span class="loading loading-spinner loading-xs"></span>
								Téléversement des fichiers...
							{:else}
								<Icon icon="mdi:cloud-upload" width="20" />
								Transmettre le lot actuel
							{/if}
						</button>
					</form>
				</div>
			{/if}
		</div>

		<div class="card bg-white rounded-3xl border border-base-200 shadow-sm overflow-hidden">
			<div class="p-6 bg-base-100 border-b">
				<h2 class="text-lg font-bold text-gray-800">Historique récent des transmissions</h2>
				<p class="text-xs text-base-content/50">Les 10 dernières commandes marquées comme transmises sur le FTP.</p>
			</div>

			<table class="table w-full table-zebra text-xs">
				<thead>
					<tr class="bg-base-200/30 text-gray-400">
						<th>N° Commande</th>
						<th>Client</th>
						<th>Date de traitement</th>
						<th class="text-right">Valeur</th>
						<th class="text-center">Statut FTP</th>
					</tr>
				</thead>
				<tbody>
					{#each data.historique as hist}
						<tr class="opacity-80">
							<td class="font-mono font-semibold">#{hist.numero_commande}</td>
							<td>{hist.client_email}</td>
							<td>{new Date(hist.date_heure_commande).toLocaleDateString('fr-FR')}</td>
							<td class="text-right font-bold text-gray-700">{Number(hist.montant_total).toFixed(2)} €</td>
							<td class="text-center">
								<span class="badge badge-[#41C951] badge-sm font-bold text-white gap-1 py-2">
									<Icon icon="mdi:check" /> Transmis
								</span>
							</td>
						</tr>
					{:else}
						<tr>
							<td colspan="5" class="py-8 text-center text-base-content/40 italic">
								Aucun historique d'exportation disponible.
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</div>
</div>