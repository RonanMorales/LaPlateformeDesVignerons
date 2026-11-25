<script lang="ts">
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	let { categories } = $derived(data);

	let mode = $state<'ajouter' | 'modifier'>('ajouter');
	let isSubmitting = $state(false);

	let idCategorie = $state<number | null>(null);
	let nom = $state('');
	let parentId = $state('');
	let estCochable = $state(true);
	let ordre = $state(0);

	let categoriesMap = $derived(new Map(categories.map((c) => [c.id_categorie, c.nom])));

	function activerEdition(cat: any) {
		mode = 'modifier';
		idCategorie = cat.id_categorie;
		nom = cat.nom;
		parentId = cat.parent_id ? cat.parent_id.toString() : '';
		estCochable = cat.est_cochable;
		ordre = cat.ordre;
	}

	function basculerAjout() {
		mode = 'ajouter';
		idCategorie = null;
		nom = '';
		parentId = '';
		estCochable = true;
		ordre = categories.length > 0 ? Math.max(...categories.map((c) => c.ordre)) + 10 : 0;
	}

	$effect(() => {
		if (mode === 'ajouter' && nom === '') {
			ordre = categories.length > 0 ? Math.max(...categories.map((c) => c.ordre)) + 10 : 0;
		}
	});
</script>

<div class="min-h-screen bg-base-200 p-6 font-sans lg:p-10">
	<div class="mx-auto max-w-6xl">
		<div class="mb-6">
			<a
				href="/admin"
				class="btn gap-2 rounded-xl text-base-content/70 btn-ghost btn-sm hover:text-primary"
			>
				<Icon icon="material-symbols:arrow-back-rounded" width="20" /> Tableau de bord
			</a>
		</div>
		<header class="mb-8 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
			<div>
				<span class="text-xs font-bold tracking-wider text-primary uppercase">Espace Administration</span>
				<h1 class="text-3xl font-bold text-gray-800">Structure des Catégories</h1>
				<p class="text-sm text-base-content/60">
					Gérez l'arborescence du catalogue, définissez les filtres de recherche et organisez l'ordre d'affichage.
				</p>
			</div>
		</header>

		{#if form?.success}
			<div class="alert rounded-2xl bg-[#41C951] text-white shadow-sm border-none mb-6 flex items-center gap-2">
				<Icon icon="material-symbols:check-circle-outline-rounded" width="24" />
				<span>{form.message}</span>
			</div>
		{/if}

		{#if form?.error || (form?.success === false && form?.error)}
			<div class="alert rounded-2xl bg-[#FF5252] text-white shadow-sm border-none mb-6 flex items-center gap-2">
				<Icon icon="material-symbols:error-outline-rounded" width="24" />
				<span>{form.error || "Une erreur est survenue."}</span>
			</div>
		{/if}

		<div class="grid grid-cols-1 gap-8 lg:grid-cols-3">
			
			<div class="lg:col-span-2">
				<div class="card rounded-3xl border border-base-300 bg-white shadow-sm overflow-hidden">
					<div class="p-6 border-b border-base-100 flex items-center justify-between bg-white">
						<h2 class="text-lg font-bold text-gray-800">Catégories actives ({categories.length})</h2>
						<span class="text-xs text-base-content/50 font-medium">Classées par priorité (ordre)</span>
					</div>

					<div class="overflow-x-auto">
						<table class="table table-zebra w-full text-left">
							<thead>
								<tr class="text-xs text-gray-400 font-bold uppercase tracking-wider bg-base-50/50">
									<th class="w-16 text-center">Ordre</th>
									<th>Nom de la catégorie</th>
									<th>Catégorie parente</th>
									<th class="text-center">Cochable (Filtre)</th>
									<th class="w-24 text-right">Actions</th>
								</tr>
							</thead>
							<tbody class="text-sm font-medium text-gray-700">
								{#each categories as cat (cat.id_categorie)}
									<tr class="hover:bg-base-100/50 transition-colors">
										<td class="text-center">
											<span class="badge badge-sm font-bold bg-base-200 border-none px-2 text-gray-600">
												{cat.ordre}
											</span>
										</td>
										<td>
											<span class={cat.parent_id ? 'pl-4 text-gray-500 font-normal flex items-center gap-1' : 'font-bold text-gray-800'}>
												{#if cat.parent_id}
													<Icon icon="material-symbols:subheader-arrow-right-rounded" class="text-base-content/40" />
												{/if}
												{cat.nom}
											</span>
										</td>
										<td class="text-xs text-base-content/70">
											{#if cat.parent_id}
												{categoriesMap.get(cat.parent_id) || `ID #${cat.parent_id}`}
											{:else}
												<span class="text-gray-300 italic">- Racine</span>
											{/if}
										</td>
										<td class="text-center">
											{#if cat.est_cochable}
												<div class="badge badge-[#41C951] badge-sm text-white font-bold gap-1 rounded-md px-2">
													OUI
												</div>
											{:else}
												<div class="badge badge-ghost badge-sm text-base-content/40 font-bold gap-1 rounded-md px-2">
													NON
												</div>
											{/if}
										</td>
										<td class="text-right">
											<div class="flex items-center justify-end gap-1">
												<button
													onclick={() => activerEdition(cat)}
													class="btn btn-square btn-ghost btn-xs text-primary hover:bg-primary/10"
													title="Modifier"
												>
													<Icon icon="material-symbols:edit-outline-rounded" width="16" />
												</button>
												
												<form
													method="POST"
													action="?/supprimer"
													use:enhance={() => {
														isSubmitting = true;
														return async ({ update }) => {
															isSubmitting = false;
															basculerAjout();
															await update();
														};
													}}
													onsubmit={(e) => {
														if (!confirm(`Confirmez-vous la suppression de la catégorie "${cat.nom}" ?`)) {
															e.preventDefault();
														}
													}}
													class="inline"
												>
													<input type="hidden" name="id_categorie" value={cat.id_categorie} />
													<button
														type="submit"
														class="btn btn-square btn-ghost btn-xs text-error hover:bg-error/10"
														title="Supprimer"
													>
														<Icon icon="material-symbols:delete-outline-rounded" width="16" />
													</button>
												</form>
											</div>
										</td>
									</tr>
								{:else}
									<tr>
										<td colspan="5" class="p-10 text-center text-base-content/40 italic">
											Aucune catégorie n'est encore configurée dans la base de données.
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</div>
			</div>

			<div class="lg:col-span-1">
				<div class="card rounded-3xl border border-base-300 bg-white p-6 shadow-sm sticky top-6">
					<div class="mb-5 border-b pb-3 flex items-center justify-between">
						<div>
							<h3 class="text-lg font-bold text-gray-800">
								{mode === 'ajouter' ? 'Créer une catégorie' : 'Modifier la catégorie'}
							</h3>
							<p class="text-xs text-base-content/60">
								{mode === 'ajouter' ? 'Ajouter un nœud à l\'arborescence' : `Édition de l'élément #${idCategorie}`}
							</p>
						</div>
						{#if mode === 'modifier'}
							<button onclick={basculerAjout} class="btn btn-xs btn-circle btn-ghost" title="Revenir à l'ajout">
								<Icon icon="material-symbols:close-rounded" width="18" />
							</button>
						{/if}
					</div>

					<form
						method="POST"
						action="?/{mode}"
						use:enhance={() => {
							isSubmitting = true;
							return async ({ result, update }) => {
								isSubmitting = false;
								if (result.type === 'success') {
									basculerAjout();
								}
								await update();
							};
						}}
						class="space-y-5"
					>
						{#if mode === 'modifier'}
							<input type="hidden" name="id_categorie" value={idCategorie} />
						{/if}

						<div class="form-control w-full">
							<label class="label text-xs font-bold tracking-wider text-gray-600 uppercase" for="nom">
								Nom complet de la catégorie
							</label>
							<input
								type="text"
								name="nom"
								id="nom"
								required
								placeholder="Ex: Vins Rouges, Languedoc, etc."
								bind:value={nom}
								class="input-bordered input w-full rounded-xl bg-white focus:border-primary focus:outline-none"
							/>
						</div>

						<div class="form-control w-full">
							<label class="label text-xs font-bold tracking-wider text-gray-600 uppercase" for="parent_id">
								Catégorie parente (Rattachement)
							</label>
							<select
								name="parent_id"
								id="parent_id"
								bind:value={parentId}
								class="select-bordered select w-full rounded-xl bg-white focus:border-primary focus:outline-none font-medium"
							>
								<option value="">- Aucune (Catégorie racine / principale)</option>
								{#each categories.filter(c => c.id_categorie !== idCategorie) as c}
									<option value={c.id_categorie.toString()}>
										{c.parent_id ? '↳ ' : ''}{c.nom}
									</option>
								{/each}
							</select>
						</div>

						<div class="form-control w-full">
							<label class="label text-xs font-bold tracking-wider text-gray-600 uppercase" for="ordre">
								Ordre / Priorité de tri numérique
							</label>
							<input
								type="number"
								name="ordre"
								id="ordre"
								required
								min="0"
								step="1"
								bind:value={ordre}
								class="input-bordered input w-full rounded-xl bg-white focus:border-primary focus:outline-none"
							/>
							<span class="label text-[10px] text-base-content/40 italic">
								Les nombres les plus bas s'affichent en premier (Ex: 10, 20, 30...)
							</span>
						</div>

						<div class="form-control rounded-xl bg-base-50 p-4 border border-base-200">
							<label class="label cursor-pointer flex items-center justify-between gap-2 p-0">
								<div>
									<span class="text-sm font-bold text-gray-700">Sélectionnable (Cochable)</span>
								</div>
								<input
									type="checkbox"
									name="est_cochable"
									bind:checked={estCochable}
									class="toggle toggle-primary rounded-md"
								/>
							</label>
						</div>

						<div class="pt-2 flex gap-3">
							{#if mode === 'modifier'}
								<button
									type="button"
									onclick={basculerAjout}
									class="btn btn-outline rounded-xl flex-1 normal-case"
								>
									Annuler
								</button>
							{/if}
							
							<button
								type="submit"
								disabled={isSubmitting}
								class="btn font-bold text-white rounded-xl flex-1 normal-case {mode === 'ajouter' ? 'btn-primary' : 'btn-warning text-warning-content'}"
							>
								{#if isSubmitting}
									<span class="loading loading-xs loading-spinner"></span>
								{:else}
									<Icon icon={mode === 'ajouter' ? 'material-symbols:add-box-outline-rounded' : 'material-symbols:save-outline'} width="20" />
									{mode === 'ajouter' ? 'Créer' : 'Sauvegarder'}
								{/if}
							</button>
						</div>

					</form>
				</div>
			</div>

		</div>
	</div>
</div>