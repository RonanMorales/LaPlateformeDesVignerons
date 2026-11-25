<script>
	import Icon from '@iconify/svelte';
	let { data } = $props();
</script>

<div class="p-8 font-sans">
	<div class="mb-6">
		<a
			href="/admin"
			class="btn gap-2 rounded-xl text-base-content/70 btn-ghost btn-sm hover:text-primary"
		>
			<Icon icon="material-symbols:arrow-back-rounded" width="20" /> Tableau de bord
		</a>
	</div>
	<div class="mb-8 flex items-center justify-between">
		<h1 class="text-2xl font-bold">Historique des recherches</h1>
		<span class="badge badge-outline">{data.historique.length} entrées</span>
	</div>

	<div class="overflow-x-auto rounded-2xl border border-base-200 bg-white shadow-sm">
		<table class="table w-full table-zebra">
			<thead>
				<tr class="bg-base-200">
					<th>Date & Heure</th>
					<th>Utilisateur</th>
					<th>Recherche</th>
					<th class="text-center">Résultats</th>
				</tr>
			</thead>
			<tbody>
				{#each data.historique as item}
					<tr>
						<td class="text-xs opacity-70">
							{new Date(item.date_heure).toLocaleString('fr-FR')}
						</td>
						<td>
							{#if item.utilisateur_email}
								<div class="flex items-center gap-2">
									<Icon icon="mdi:account" class="text-primary" />
									<span>{item.utilisateur_email}</span>
								</div>
							{:else}
								<span class="text-gray-400 italic">Visiteur</span>
							{/if}
						</td>
						<td class="font-medium">"{item.terme_recherche}"</td>
						<td class="text-center">
							<span
								class="badge {item.nb_resultats > 0 ? 'badge-[#41C951]' : 'badge-error'} badge-sm"
							>
								{item.nb_resultats}
							</span>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>
