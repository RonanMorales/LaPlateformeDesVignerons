<script lang="ts">
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import Input from '$lib/components/Input.svelte';
	import { goto } from '$app/navigation';

	let { data, form } = $props();
	let { produit } = data;
	let previewUrl = $state(produit.image_url || '');
	let isSubmitting = $state(false);

	type CategoryTreeItem = {
		id_categorie: number;
		nom: string;
		parent_id: number | null;
		children: CategoryTreeItem[];
	};

	const categoryTree = $derived.by((): CategoryTreeItem[] => {
		const roots = data.categories.filter((c) => c.parent_id === null) as CategoryTreeItem[];

		return roots.map((root) => ({
			...root,
			children: data.categories
				.filter((c) => c.parent_id === root.id_categorie)
				.map((child) => ({
					...child,
					children: data.categories.filter(
						(c) => c.parent_id === child.id_categorie
					) as CategoryTreeItem[]
				})) as CategoryTreeItem[]
		}));
	});

	let selectedCats = $state((data.checkedCategoryIds || []).map((id) => id.toString()));

	function toggleCategory(id: number) {
		const idStr = id.toString();
		if (selectedCats.includes(idStr)) {
			selectedCats = selectedCats.filter((c) => c !== idStr);
		} else {
			selectedCats.push(idStr);
		}
	}

	function handleFileChange(event) {
		const file = event.target.files?.[0];
		if (file) {
			previewUrl = URL.createObjectURL(file);
		}
	}
</script>

<div class="min-h-screen bg-base-200 p-6 lg:p-10">
	<div class="mx-30">
		<div class="mb-6">
			<a
				href="/admin/catalogue"
				class="btn gap-2 rounded-xl text-base-content/70 btn-ghost btn-sm hover:text-primary"
			>
				<Icon icon="material-symbols:arrow-back-rounded" width="20" />
				Retour au catalogue
			</a>
		</div>

		<header class="mb-8">
			<span class="text-xs font-bold tracking-wider text-primary uppercase">Administration</span>
			<h1 class="mt-1 text-3xl font-bold text-gray-800">Modifier la fiche produit</h1>
			<p class="text-sm text-base-content/60">ID Référence Vitisoft : #{produit.numero_produit}</p>
		</header>

		<form
			id="modifierForm"
			method="POST"
			action="?/modifier"
			enctype="multipart/form-data"
			use:enhance={() => {
				isSubmitting = true;
				return async ({ result, update }) => {
					isSubmitting = false;
					if (result.type === 'success' && result.data?.success) {
						goto(`/admin/catalogue?status=success`);
					} else {
						await update();
					}
				};
			}}
		>
			<div class="grid grid-cols-2 gap-8 lg:grid-cols-2">
				<div
					class="card flex flex-col space-y-6 rounded-3xl border border-base-300 bg-white p-8 shadow-sm lg:col-span-1"
				>
					<h2 class="text-xl font-bold text-gray-800">Informations Générales</h2>

					<div class="form-control w-full">
						<Input type="text" name="nom" label="Nom" labelFor="nom" disabled value={produit.nom} />
					</div>

					<div class="grid grid-cols-1 gap-6 md:grid-cols-2">
						<div class="form-control w-full">
							<Input
								type="number"
								name="quantite"
								label="Stock"
								labelFor="quantite"
								disabled
								value={produit.quantite}
							/>
						</div>

						<div class="form-control w-full">
							<Input
								type="number"
								name="taux_tva"
								label="Taux TVA (%)"
								labelFor="taux_tva"
								disabled
								value={produit.taux_tva}
							/>
						</div>
					</div>

					<h2 class="flex items-center gap-2 text-xl font-bold">
						<Icon icon="material-symbols:business-center-outline" /> Tarifs Professionnels (HT)
					</h2>
					<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
						<div class="form-control">
							<Input
								type="number"
								name="tarif_pro_1"
								label="Pro 36 b"
								labelFor="tarif_pro_1"
								disabled
								value={produit.tarif_pro_1 || 0}
							/>
						</div>
						<div class="form-control">
							<Input
								type="number"
								name="tarif_pro_2"
								label="Pro 90 b"
								labelFor="tarif_pro_2"
								disabled
								value={produit.tarif_pro_2 || 0}
							/>
						</div>
						<div class="form-control">
							<Input
								type="number"
								name="tarif_pro_3"
								label="Pro 150 b"
								labelFor="tarif_pro_3"
								disabled
								value={produit.tarif_pro_3 || 0}
							/>
						</div>
						<div class="form-control">
							<Input
								type="number"
								name="tarif_pro_4"
								label="Pro 360 b"
								labelFor="tarif_pro_4"
								disabled
								value={produit.tarif_pro_4 || 0}
							/>
						</div>
					</div>

					<h2 class="flex items-center gap-2 text-xl font-bold">
						<Icon icon="material-symbols:storefront-outline" /> Tarifs Revendeurs (HT)
					</h2>
					<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
						<div class="form-control">
							<Input
								type="number"
								name="tarif_revfr1"
								label="Rev 36 b"
								labelFor="tarif_rev_1"
								disabled
								value={produit.tarif_rev_1 || 0}
							/>
						</div>
						<div class="form-control">
							<Input
								type="number"
								name="tarif_revfr2"
								label="Rev 90 b"
								labelFor="tarif_rev_2"
								disabled
								value={produit.tarif_rev_2 || 0}
							/>
						</div>
						<div class="form-control">
							<Input
								type="number"
								name="tarif_revfr3"
								label="Rev 150 b"
								labelFor="tarif_rev_3"
								disabled
								value={produit.tarif_rev_3 || 0}
							/>
						</div>
						<div class="form-control">
							<Input
								type="number"
								name="tarif_revfr4"
								label="Rev 360 b"
								labelFor="tarif_rev_4"
								disabled
								value={produit.tarif_rev_4 || 0}
							/>
						</div>
					</div>

					<h2 class="text-xl font-bold">Image du produit</h2>

					<input type="hidden" name="current_image_url" value={produit.image_url || ''} />

					<div class="form-control w-full">
						<label class="label text-sm font-semibold text-gray-700" for="image_file">
							Téléverser une image (PNG, JPG...)
						</label>
						<input
							type="file"
							name="image_file"
							id="image_file"
							accept="image/*"
							onchange={handleFileChange}
							class="file-input-bordered file-input w-full rounded-xl file-input-primary"
						/>
					</div>

					<div
						class="card flex flex-col items-center justify-center rounded-3xl border border-base-300 bg-white p-6 text-center shadow-sm"
					>
						<span class="mb-4 text-xs font-semibold tracking-wider text-base-content/40 uppercase">
							Aperçu de l'image
						</span>
						<div
							class="mb-4 flex h-64 w-full items-center justify-center rounded-2xl bg-secondary p-4"
						>
							<img
								src={previewUrl || '/placeholder-wine.png'}
								alt="Prévisualisation"
								class="max-h-56 object-contain transition-transform duration-300 hover:scale-105"
							/>
						</div>
					</div>

					<div class="flex flex-col gap-2">
						<div class="form-group">
							<input
								type="checkbox"
								id="vente_unite"
								name="vente_unite"
								class="checkbox"
								checked={produit.vente_unite}
							/>
							<label for="vente_unite">Vente unité</label>
						</div>

						<div class="form-group">
							<input
								type="checkbox"
								id="vente_douzaine"
								name="vente_douzaine"
								class="checkbox"
								checked={produit.vente_douzaine}
							/>
							<label for="vente_douzaine">Vente par carton de 12</label>
						</div>

						<div class="form-group">
							<input
								type="checkbox"
								id="incontournable"
								name="incontournable"
								class="checkbox"
								checked={produit.incontournable}
							/>
							<label for="incontournable">Incontournable</label>
						</div>

						<div class="form-group">
							<input
								type="checkbox"
								id="nouveaute"
								name="nouveaute"
								class="checkbox"
								checked={produit.nouveaute}
							/>
							<label for="nouveaute">Nouveauté</label>
						</div>

						<div class="form-group">
							<input
								type="checkbox"
								id="actif"
								name="actif"
								class="checkbox"
								checked={produit.actif}
							/>
							<label for="actif">Actif</label>
						</div>

						<div class="form-group">
							<input
								type="checkbox"
								id="eligible_remise_speciale"
								name="eligible_remise_speciale"
								class="checkbox"
								checked={produit.eligible_remise_speciale}
							/>
							<label for="eligible_remise_speciale">Éligible remise spéciale</label>
						</div>

						<div class="form-group">
							<input
								type="checkbox"
								id="eligible_tarif_degressif"
								name="eligible_tarif_degressif"
								class="checkbox"
								checked={produit.eligible_tarif_degressif}
							/>
							<label for="eligible_tarif_degressif">Éligible tarif dégressif</label>
						</div>
					</div>

					<div class="bg-base-50 space-y-3 rounded-2xl border border-base-200 p-4">
						<div class="flex items-center justify-between">
							<h3 class="flex items-center gap-1.5 text-sm font-bold text-gray-800">
								<Icon icon="mdi:tag-outline" class="text-primary" /> Promotion liée
							</h3>
							<a
								href="/admin/promotions"
								class="btn gap-1 rounded-lg btn-outline btn-xs btn-primary"
							>
								<Icon icon="material-symbols:add-box-outline" /> Gérer les offres
							</a>
						</div>

						<div class="form-control w-full">
							<select
								name="id_promotion"
								id="id_promotion"
								class="select-bordered select w-full rounded-xl bg-white select-sm focus:outline-none"
							>
								<option value="">Aucune offre active</option>
								{#each data.promotions as promo}
									<option
										value={promo.id_promotion}
										selected={produit.id_promotion === promo.id_promotion}
									>
										{promo.nom_promo}
									</option>
								{/each}
							</select>
						</div>
					</div>

					<h2 class="mt-4 flex items-center gap-2 text-xl font-bold text-gray-800">
						<Icon icon="mdi:folder-filter-outline" /> Catégories
					</h2>
					<div
						class="bg-base-50 space-y-2 overflow-y-auto rounded-2xl border p-4 pr-2 shadow-inner"
					>
						{#each categoryTree as root}
							<div
								class="collapse-arrow collapse mb-1 rounded-xl border border-base-200 bg-white shadow-sm"
							>
								<input type="checkbox" />
								<div
									class="collapse-title min-h-0 py-3 text-xs font-bold tracking-widest text-gray-500 uppercase"
								>
									{root.nom}
								</div>

								<div class="collapse-content space-y-3 pt-1">
									{#each root.children as family}
										<div class="border-l-2 border-primary/30 pl-3">
											<label class="group flex cursor-pointer items-center gap-2 py-1">
												<input
													type="checkbox"
													name="categories"
													value={family.id_categorie}
													checked={selectedCats.includes(family.id_categorie.toString())}
													onchange={() => toggleCategory(family.id_categorie)}
													class="checkbox rounded checkbox-xs checkbox-primary"
												/>
												<span class="text-sm font-bold transition-colors group-hover:text-primary">
													{family.nom}
												</span>
											</label>

											{#if selectedCats.includes(family.id_categorie.toString()) && family.children.length > 0}
												<div class="mt-1 ml-4 flex flex-col gap-1.5 transition-all">
													{#each family.children as sub}
														<label class="group/sub flex cursor-pointer items-center gap-2">
															<input
																type="checkbox"
																name="categories"
																value={sub.id_categorie}
																checked={selectedCats.includes(sub.id_categorie.toString())}
																onchange={() => toggleCategory(sub.id_categorie)}
																class="checkbox rounded checkbox-xs checkbox-primary"
															/>
															<span
																class="text-sm text-base-content/80 transition-colors group-hover/sub:text-primary"
															>
																{sub.nom}
															</span>
														</label>
													{/each}
												</div>
											{/if}
										</div>
									{/each}
								</div>
							</div>
						{/each}
					</div>
				</div>

				<div
					class="card flex flex-col gap-6 space-y-6 rounded-3xl border border-base-300 bg-white p-8 shadow-sm lg:col-span-1"
				>
					<div class="flex flex-col gap-2">
						<label for="cuvee" class="label text-sm font-semibold text-gray-700">Cuvée</label>
						<textarea
							name="cuvee"
							id="cuvee"
							class="textarea-bordered textarea min-h-50 min-w-100 rounded-xl focus:border-primary focus:outline-none"
							>{produit.cuvee}</textarea
						>
					</div>
					<div class="flex flex-col gap-2">
						<label for="domaine" class="label text-sm font-semibold text-gray-700">Domaine</label>
						<textarea
							name="domaine"
							id="domaine"
							class="textarea-bordered textarea min-h-100 min-w-100 rounded-xl focus:border-primary focus:outline-none"
							>{produit.domaine}</textarea
						>
					</div>
					<div class="flex flex-col gap-2">
						<Input
							type="text"
							name="appellation"
							label="Appellation"
							labelFor="appellation"
							value={produit.appellation}
						/>
						<Input
							type="text"
							name="type_vin"
							label="Type Vin"
							labelFor="type_vin"
							value={produit.type_vin}
						/>
						<Input
							type="text"
							name="cepage"
							label="Cepage"
							labelFor="cepage"
							value={produit.cepage}
						/>
						<Input
							type="text"
							name="viti_vinit"
							label="Viti/Vinit"
							labelFor="viti_vinit"
							value={produit.viti_vinit}
						/>
						<Input type="text" name="garde" label="Garde" labelFor="garde" value={produit.garde} />
						<Input
							type="text"
							name="saison"
							label="Saison"
							labelFor="saison"
							value={produit.saison}
						/>
						<Input
							type="text"
							name="profil_degustatif"
							label="Profil de dégustation"
							labelFor="profil_degustatif"
							value={produit.profil_degustatif}
						/>
						<Input
							type="text"
							name="accord_mets_vins"
							label="Accord Mets Vins"
							labelFor="accord_mets_vins"
							value={produit.accord_mets_vins}
						/>
						<Input
							type="text"
							name="conseil_informations"
							label="Conseil Informations"
							labelFor="conseil_informations"
							value={produit.conseil_informations}
						/>

						<div
							class="mt-8 flex flex-col items-center justify-between gap-4 border-t border-base-200 pt-6 sm:flex-row"
						>
							<button
								type="submit"
								form="supprimerForm"
								disabled={isSubmitting}
								class="btn w-full gap-2 rounded-xl text-white btn-error sm:w-auto"
							>
								<Icon icon="material-symbols:delete-outline" width="20" />
								Supprimer le produit
							</button>

							<div class="flex w-full justify-end gap-4 sm:w-auto">
								<a href="/admin/catalogue" class="btn rounded-xl px-6 btn-ghost">Annuler</a>
								<button
									type="submit"
									form="modifierForm"
									disabled={isSubmitting}
									class="btn min-w-35 rounded-xl px-8 text-white btn-primary"
								>
									{#if isSubmitting}
										<span class="loading loading-xs loading-spinner"></span>
									{:else}
										<Icon icon="material-symbols:save-outline" width="20" />
										Enregistrer
									{/if}
								</button>
							</div>
						</div>
					</div>
				</div>
			</div>
		</form>

		<form
			id="supprimerForm"
			method="POST"
			action="?/supprimer"
			use:enhance={({ cancel }) => {
				if (
					!confirm(
						'Êtes-vous sûr de vouloir supprimer définitivement ce produit ? Cette action est irréversible.'
					)
				) {
					return cancel();
				}
				isSubmitting = true;
				return async ({ result, update }) => {
					isSubmitting = false;
					if (result.type === 'success') {
						goto('/admin/catalogue?status=deleted');
					} else {
						await update();
					}
				};
			}}
		></form>

		{#if form?.success}
			<div class="mt-6 alert rounded-2xl bg-[#41C951] alert-[#41C951] text-white shadow-sm">
				<Icon icon="material-symbols:check-circle-outline-rounded" width="24" />
				<span>{form.message}</span>
			</div>
		{/if}

		{#if form?.success === false}
			<div class="mt-6 alert rounded-2xl bg-[#FF5252] alert-error text-white shadow-sm">
				<Icon icon="material-symbols:error-outline-rounded" width="24" />
				<span>{form.error}</span>
			</div>
		{/if}
	</div>
</div>
