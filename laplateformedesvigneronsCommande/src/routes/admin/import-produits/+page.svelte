<script>
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	let isSubmitting = $state(false);
</script>

<div class="min-h-screen bg-base-200 p-8">
	<div class="mx-auto max-w-3xl">
		<header class="mb-8">
			<a href="/admin" class="btn btn-ghost btn-sm gap-2 rounded-xl hover:text-primary mb-2">
				<Icon icon="material-symbols:arrow-back-rounded" /> Tableau de bord
			</a>
			<h1 class="text-3xl font-bold text-primary">Import Catalogue & Stocks (FTP)</h1>
			<p class="mt-1 text-sm text-base-content/60">
				Synchronisation manuelle et automatique avec le flux de données d'inventaire Vitisoft.
			</p>
		</header>

		<div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
			<div class="card bg-white border border-base-200 p-6 rounded-3xl shadow-sm text-center">
				<span class="text-xs font-bold text-gray-400 tracking-wider uppercase block">Références en Base</span>
				<span class="text-4xl font-black text-primary block mt-2">{data.totalProduits}</span>
				<span class="text-xs text-[#41C951] font-semibold mt-1 block">{data.activeProduits} fiches actives</span>
			</div>

			<div class="card bg-white border border-base-200 p-6 rounded-3xl shadow-sm flex flex-col justify-center">
				<div class="flex items-center gap-3">
					<div class="bg-amber-50 text-amber-700 p-3 rounded-2xl">
						<Icon icon="mdi:clock-outline" width="24" />
					</div>
					<div>
						<span class="text-xs font-bold text-gray-400 uppercase tracking-wider block">Prochain import automatique</span>
						<span class="text-sm font-bold text-gray-800 mt-0.5 block">
							Tous les jours à 02:00 <span class="text-gray-400 font-normal">(dans {data.nextRunIn.hours}h {data.nextRunIn.minutes}m)</span>
						</span>
					</div>
				</div>
			</div>
		</div>

		<div class="card bg-white p-8 border border-base-300 rounded-3xl shadow-sm space-y-6">
			<div class="flex items-start gap-4 bg-secondary/40 p-4 rounded-2xl border border-base-200 text-sm">
				<Icon icon="mdi:server-network" width="28" class="text-primary mt-0.5 shrink-0" />
				<p class="text-gray-600 leading-relaxed">
					Le système va se connecter de manière isolée au serveur d'inventaire, télécharger le fichier 
					<code class="bg-base-300 px-1.5 py-0.5 rounded font-mono text-xs font-bold">produits.csv</code>, 
					pour mettre à jour les grilles tarifaires Pro & Revendeurs.
				</p>
			</div>

			{#if form?.success}
				<div class="alert alert-[#41C951] rounded-2xl shadow-sm text-sm">
					<Icon icon="material-symbols:check-circle-outline-rounded" width="24" />
					<span>{form.message}</span>
				</div>
			{/if}

			{#if form?.error}
				<div class="alert alert-error rounded-2xl text-white shadow-sm text-sm">
					<Icon icon="material-symbols:error-outline-rounded" width="24" />
					<span>{form.error}</span>
				</div>
			{/if}

			<div class="pt-4 border-t flex justify-end">
				<form method="POST" action="?/lancerImport" use:enhance={() => {
					isSubmitting = true;
					return async ({ update }) => {
						isSubmitting = false;
						await update();
					};
				}}>
					<button type="submit" disabled={isSubmitting} class="btn min-w-56 rounded-xl text-white btn-primary shadow-md">
						{#if isSubmitting}
							<span class="loading loading-spinner loading-xs"></span>
							Téléchargement et mise à jour en cours...
						{:else}
							<Icon icon="mdi:sync" width="20" />
							Lancer la synchronisation
						{/if}
					</button>
				</form>
			</div>
		</div>
	</div>
</div>