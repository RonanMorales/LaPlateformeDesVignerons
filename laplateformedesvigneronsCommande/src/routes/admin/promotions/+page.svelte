<script>
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import Input from '$lib/components/Input.svelte';
	import { PromoType } from '$lib/constants.js';

	let { data, form } = $props();
	let type_promo = $state(PromoType.POURCENTAGE);
	let typeCodePromo = $state('SAUT_PALIER');
	let isSubmitting = $state(false);

	let editingPromo = $state(null);

	function getStatusBadge(debut, fin) {
		const now = new Date();
		const d = new Date(debut);
		const f = new Date(fin);

		if (now < d) return { text: 'Planifiée', class: 'bg-blue-100 text-blue-700' };
		if (now > f) return { text: 'Expirée', class: 'bg-gray-100 text-gray-500' };
		return { text: 'Active', class: 'bg-green-100 text-green-700' };
	}

	function startEdit(promo) {
		editingPromo = promo;
		type_promo = promo.type_promo;
	}

	function cancelEdit() {
		editingPromo = null;
		type_promo = PromoType.POURCENTAGE;
	}

	function formatDatetimeLocal(dateInput) {
		if (!dateInput) return '';
		const d = new Date(dateInput);
		const pad = (num) => String(num).padStart(2, '0');
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
	}
</script>

<div class="min-h-screen bg-base-200 p-6 lg:p-10">
	<div class="mx-auto max-w-6xl">
		<div class="mb-6">
			<a href="/admin" class="btn gap-2 rounded-xl text-base-content/70 btn-ghost btn-sm hover:text-primary">
				<Icon icon="material-symbols:arrow-back-rounded" width="20" />
				Tableau de bord
			</a>
		</div>

		<header class="mb-8">
			<span class="text-xs font-bold tracking-wider text-primary uppercase">Administration</span>
			<h1 class="mt-1 text-3xl font-bold text-gray-800">Gestion des Promotions</h1>
			<p class="text-sm text-base-content/60">Créez, modifiez et suivez vos offres promotionnelles automatiques</p>
		</header>

		<div class="grid grid-cols-1 gap-8 lg:grid-cols-3">
			
			<div class="card rounded-3xl border border-base-300 bg-white p-6 shadow-sm lg:col-span-1 h-fit">
				<h2 class="text-xl font-bold text-gray-800 mb-6">
					{editingPromo ? 'Modifier la Promotion' : 'Nouvelle Promotion'}
				</h2>
				
				<form 
					method="POST" 
					action={editingPromo ? '?/modifierPromo' : '?/creerPromo'} 
					use:enhance={() => {
						isSubmitting = true;
						return async ({ result, update }) => {
							isSubmitting = false;
							await update();
							if (result.type === 'success' && editingPromo) {
								editingPromo = null; 
							}
						};
					}} 
					class="space-y-4"
				>
					{#if editingPromo}
						<input type="hidden" name="id_promotion" value={editingPromo.id_promotion} />
					{/if}

					<Input 
						type="text" 
						name="nom_promo" 
						label="Nom de l'offre" 
						required 
						placeholder="Ex: Offre de Printemps" 
						value={editingPromo ? editingPromo.nom_promo : ''} 
					/>
					
					<div class="form-control w-full">
						<label class="label text-sm font-semibold text-gray-700" for="type_promo">Type de promotion</label>
						<select name="type_promo" id="type_promo" bind:value={type_promo} class="select select-bordered w-full rounded-xl focus:border-primary focus:outline-none">
							<option value={PromoType.POURCENTAGE}>Pourcentage (-%)</option>
							<option value={PromoType.MONTANT_FIXE}>Montant fixe (-€)</option>
							<option value={PromoType.LOT_OFFERT}>Lot / Bouteilles offertes</option>
						</select>
					</div>

					{#if type_promo === PromoType.POURCENTAGE || type_promo === PromoType.MONTANT_FIXE}
						<Input 
							type="number" 
							step="0.01" 
							name="valeur_reduction" 
							label="Valeur de la réduction" 
							required 
							placeholder="Ex: 10 ou 1.50" 
							value={editingPromo ? editingPromo.valeur_reduction : ''} 
						/>
					{/if}

					<Input 
						type="number" 
						name="seuil_achat" 
						label="Seuil d'achat (Bouteilles min.)" 
						placeholder="Ex: 6 (0 = aucun)" 
						value={editingPromo ? editingPromo.seuil_achat : ''} 
					/>

					{#if type_promo === PromoType.LOT_OFFERT}
						<Input 
							type="number" 
							name="quantite_offerte" 
							label="Quantité de bouteilles offertes" 
							required 
							placeholder="Ex: 1" 
							value={editingPromo ? editingPromo.quantite_offerte : ''} 
						/>
					{:else}
						<input type="hidden" name="quantite_offerte" value="0" />
					{/if}

					<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<Input 
							type="datetime-local" 
							name="date_debut" 
							label="Date de début" 
							required 
							value={editingPromo ? formatDatetimeLocal(editingPromo.date_debut) : ''} 
						/>
						<Input 
							type="datetime-local" 
							name="date_fin" 
							label="Date de fin " 
							required 
							value={editingPromo ? formatDatetimeLocal(editingPromo.date_fin) : ''} 
						/>
					</div>

					<div class="flex flex-col gap-2 pt-2">
						<button type="submit" disabled={isSubmitting} class="btn w-full rounded-xl text-white btn-primary shadow-sm">
							{#if isSubmitting}
								<span class="loading loading-spinner loading-xs"></span>
							{:else if editingPromo}
								<Icon icon="material-symbols:check-circle-outline-rounded" width="20" /> Mettre à jour
							{:else}
								<Icon icon="material-symbols:add-circle-outline-rounded" width="20" /> Créer l'offre
							{/if}
						</button>

						{#if editingPromo}
							<button type="button" onclick={cancelEdit} class="btn w-full rounded-xl btn-ghost btn-sm">
								Annuler les modifications
							</button>
						{/if}
					</div>
				</form>

				{#if form?.success}
					<div class="mt-4 alert alert-[#41C951] rounded-xl text-sm">
						<Icon icon="material-symbols:check-circle" width="20" /><span>{form.message}</span>
					</div>
				{:else if form?.success === false}
					<div class="mt-4 alert alert-error rounded-xl text-white text-sm">
						<Icon icon="material-symbols:error" width="20" /><span>{form.error}</span>
					</div>
				{/if}
			</div>

			<div class="card rounded-3xl border border-base-300 bg-white p-6 shadow-sm lg:col-span-2">
				<h2 class="text-xl font-bold text-gray-800 mb-6">Offres enregistrées</h2>

				{#if data.promotions.length > 0}
					<div class="overflow-x-auto">
						<table class="table w-full">
							<thead>
								<tr class="bg-base-100">
									<th>Offre</th>
									<th>Type / Gain</th>
									<th>Conditions</th>
									<th>Statut</th>
									<th class="text-center">Actions</th>
								</tr>
							</thead>
							<tbody>
								{#each data.promotions as promo}
									{@const badge = getStatusBadge(promo.date_debut, promo.date_fin)}
									<tr class="hover:bg-base-50/50 {editingPromo?.id_promotion === promo.id_promotion ? 'bg-primary/5' : ''}">
										<td class="font-bold text-gray-800">{promo.nom_promo}</td>
										<td class="text-sm">
											{#if promo.type_promo === PromoType.POURCENTAGE}
												<span class="badge bg-[#41C951] font-semibold">-{promo.valeur_reduction}%</span>
											{:else if promo.type_promo === PromoType.MONTANT_FIXE}
												<span class="badge bg-[#009DFF] font-semibold">-{promo.valeur_reduction}€</span>
											{:else}
												<span class="badge bg-warning font-semibold">+{promo.quantite_offerte} offert(s)</span>
											{/if}
										</td>
										<td class="text-xs text-gray-500">
											Seuil : {promo.seuil_achat > 0 ? `${promo.seuil_achat} btes` : 'Aucun'}<br />
											<span class="opacity-75">Du {new Date(promo.date_debut).toLocaleDateString()} au {new Date(promo.date_fin).toLocaleDateString()}</span>
										</td>
										<td>
											<span class="badge badge-sm border-none font-bold {badge.class}">{badge.text}</span>
										</td>
										
										<td class="text-center">
											<div class="flex items-center justify-center gap-2">
												<button 
													type="button" 
													onclick={() => startEdit(promo)} 
													class="btn btn-square btn-ghost btn-xs text-primary hover:bg-primary/10"
													title="Modifier"
												>
													<Icon icon="material-symbols:edit" width="18" />
												</button>

												<form 
													method="POST" 
													action="?/supprimerPromo" 
													use:enhance={() => {
														return async ({ update }) => {
															await update();
														};
													}}
													onsubmit={(e) => {
														if (!confirm(`Voulez-vous vraiment supprimer la promotion "${promo.nom_promo}" ? Elle sera détachée de tous les produits associés.`)) {
															e.preventDefault();
														}
													}}
												>
													<input type="hidden" name="id_promotion" value={promo.id_promotion} />
													<button 
														type="submit" 
														class="btn btn-square btn-ghost btn-xs text-error hover:bg-error/10"
														title="Supprimer"
													>
														<Icon icon="material-symbols:delete-outline" width="18" />
													</button>
												</form>
											</div>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{:else}
					<div class="py-12 text-center text-gray-400 italic border-2 border-dashed border-base-200 rounded-2xl">
						Aucune promotion configurée pour le moment.
					</div>
				{/if}
			</div>
		</div>

		<section class="card mt-8 rounded-3xl border border-base-300 bg-white p-6 shadow-sm">
			<div class="mb-6">
				<h2 class="text-xl font-bold text-gray-800">Codes promo</h2>
				<p class="mt-1 text-sm text-base-content/60">
					Créez des codes de saut de palier, de remise en pourcentage ou de produit offert. La remise
					en pourcentage se cumule aux promotions produit et remises client, hors livraison.
				</p>
				<p class="mt-1 text-xs text-base-content/50">
					Le champ code promo apparaît côté client lorsqu’au moins un code est actif, dans ses dates
					de validité et avec des utilisations restantes. Désactivez tous les codes pour le masquer.
				</p>
			</div>

			<div class="grid grid-cols-1 gap-8 lg:grid-cols-3">
				<form
					method="POST"
					action="?/creerCodePromo"
					use:enhance={() => {
						isSubmitting = true;
						return async ({ update }) => {
							isSubmitting = false;
							await update();
						};
					}}
					class="space-y-4 lg:col-span-1"
				>
					<div class="form-control">
						<label class="label text-sm font-semibold text-gray-700" for="code_promo_admin">
							Code promo
						</label>
						<input
							id="code_promo_admin"
							name="code"
							type="text"
							required
							maxlength="50"
							pattern="[A-Za-z0-9][A-Za-z0-9_-]*"
							placeholder="Ex. VINS2026"
							autocomplete="off"
							class="input input-bordered w-full rounded-xl uppercase"
						/>
					</div>

					<div class="form-control">
						<label class="label text-sm font-semibold text-gray-700" for="type_code_promo">
							Type d’offre
						</label>
						<select
							id="type_code_promo"
							name="type_offre"
							bind:value={typeCodePromo}
							class="select select-bordered w-full rounded-xl"
						>
							<option value="SAUT_PALIER">Saut de palier</option>
							<option value="SAUT_PALIER_CONDITIONNEL">Saut de palier conditionnel</option>
							<option value="POURCENTAGE_COMMANDE">Remise sur la commande (%)</option>
							<option value="PRODUIT_OFFERT">Produit offert</option>
						</select>
					</div>

					{#if typeCodePromo === 'SAUT_PALIER_CONDITIONNEL'}
						<div class="form-control">
							<label class="label text-sm font-semibold text-gray-700" for="seuil_bouteilles_code_promo">
								Seuil de bouteilles éligibles
							</label>
							<input
								id="seuil_bouteilles_code_promo"
								name="seuil_bouteilles"
								type="number"
								min="1"
								step="1"
								required
								placeholder="Ex. 60"
								class="input input-bordered w-full rounded-xl"
							/>
						</div>
						<div class="form-control">
							<label class="label text-sm font-semibold text-gray-700" for="nombre_paliers_sautes">
								Nombre de paliers sautés
							</label>
							<input
								id="nombre_paliers_sautes"
								name="nombre_paliers_sautes"
								type="number"
								min="1"
								max="3"
								step="1"
								required
								placeholder="Ex. 3 pour débloquer le palier 360"
								class="input input-bordered w-full rounded-xl"
							/>
							<p class="mt-1 text-xs text-gray-500">
								Le saut s’applique aux produits hors catégories exclues, à partir du seuil indiqué.
							</p>
						</div>
					{/if}

					{#if typeCodePromo === 'POURCENTAGE_COMMANDE'}
						<div class="form-control">
							<label class="label text-sm font-semibold text-gray-700" for="code_promo_pourcentage">
								Pourcentage de remise
							</label>
							<input
								id="code_promo_pourcentage"
								name="pourcentage_reduction"
								type="number"
								min="0.01"
								max="100"
								step="0.01"
								required
								placeholder="Ex. 10"
								class="input input-bordered w-full rounded-xl"
							/>
							<p class="mt-1 text-xs text-gray-500">
								Appliqué au total HT des produits, hors livraison et après les autres remises.
							</p>
						</div>
					{:else if typeCodePromo === 'PRODUIT_OFFERT'}
						<div class="form-control">
							<label class="label text-sm font-semibold text-gray-700" for="produit_code_offert">
								Produit offert
							</label>
							<select
								id="produit_code_offert"
								name="numero_produit_offert"
								required
								class="select select-bordered w-full rounded-xl"
							>
								<option value="" disabled selected>Choisir un produit</option>
								{#each data.produitsCodePromo ?? [] as produit}
									<option value={produit.numero_produit}>
										{produit.nom} (#{produit.numero_produit})
									</option>
								{/each}
							</select>
						</div>
						<div class="form-control">
							<label class="label text-sm font-semibold text-gray-700" for="quantite_code_offerte">
								Quantité offerte
							</label>
							<input
								id="quantite_code_offerte"
								name="quantite_offerte"
								type="number"
								min="1"
								step="1"
								required
								placeholder="Ex. 6"
								class="input input-bordered w-full rounded-xl"
							/>
						</div>
					{/if}

					<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<div class="form-control">
							<label class="label text-sm font-semibold text-gray-700" for="code_promo_debut">
								Date de début
							</label>
							<input
								id="code_promo_debut"
								name="date_debut"
								type="datetime-local"
								required
								class="input input-bordered w-full rounded-xl"
							/>
						</div>
						<div class="form-control">
							<label class="label text-sm font-semibold text-gray-700" for="code_promo_fin">
								Date de fin
							</label>
							<input
								id="code_promo_fin"
								name="date_fin"
								type="datetime-local"
								required
								class="input input-bordered w-full rounded-xl"
							/>
						</div>
					</div>

					<div class="form-control">
						<label
							class="label text-sm font-semibold text-gray-700"
							for="code_promo_limite"
						>
							Limite d’utilisations (facultative)
						</label>
						<input
							id="code_promo_limite"
							name="limite_utilisations"
							type="number"
							min="1"
							step="1"
							placeholder="Illimitée"
							class="input input-bordered w-full rounded-xl"
						/>
					</div>

					<label class="label cursor-pointer justify-start gap-3">
						<input
							type="checkbox"
							name="actif"
							class="checkbox checkbox-primary"
							checked
						/>
						<span class="label-text font-medium">Activer ce code dès sa création</span>
					</label>

					<button type="submit" disabled={isSubmitting} class="btn w-full rounded-xl btn-primary">
						{#if isSubmitting}
							<span class="loading loading-spinner loading-xs"></span>
						{:else}
							<Icon icon="material-symbols:add-circle-outline-rounded" width="20" />
							Créer le code promo
						{/if}
					</button>

				</form>

				<div class="overflow-x-auto lg:col-span-2">
					{#if data.codesPromo?.length > 0}
						<table class="table w-full">
							<thead>
								<tr class="bg-base-100">
									<th>Code</th>
									<th>Offre</th>
									<th>Validité</th>
									<th>Utilisations</th>
									<th>État</th>
									<th class="text-center">Action</th>
								</tr>
							</thead>
							<tbody>
								{#each data.codesPromo as codePromo (codePromo.id)}
									<tr>
										<td class="font-bold uppercase">{codePromo.code}</td>
										<td class="text-sm">
											{#if codePromo.type_offre === 'SAUT_PALIER'}
												Saut de palier
											{:else if codePromo.type_offre === 'SAUT_PALIER_CONDITIONNEL'}
												{codePromo.seuil_bouteilles} bouteilles → saut de {codePromo.nombre_paliers_sautes} palier(s)
											{:else if codePromo.type_offre === 'POURCENTAGE_COMMANDE'}
												-{codePromo.pourcentage_reduction}% sur le total HT
											{:else if codePromo.type_offre === 'PRODUIT_OFFERT'}
												{codePromo.quantite_offerte} × {codePromo.produit_offert_nom ?? `produit #${codePromo.numero_produit_offert}`}
											{/if}
										</td>
										<td class="text-xs">
											{new Date(codePromo.date_debut).toLocaleString('fr-FR')}<br />
											au {new Date(codePromo.date_fin).toLocaleString('fr-FR')}
										</td>
										<td class="text-sm">
											{codePromo.nb_utilisations} /
											{codePromo.limite_utilisations ?? 'Illimité'}
										</td>
										<td>
											<span
												class="badge {codePromo.actif
													? 'badge-[#41C951]'
													: 'badge-ghost'}"
											>
												{codePromo.actif ? 'Actif' : 'Désactivé'}
											</span>
										</td>
										<td class="text-center">
											<form method="POST" action="?/basculerCodePromo" use:enhance>
												<input type="hidden" name="id" value={codePromo.id} />
												<input
													type="hidden"
													name="actif"
													value={codePromo.actif ? 'false' : 'true'}
												/>
												<button
													type="submit"
													class="btn btn-xs {codePromo.actif
														? 'btn-outline btn-error'
														: 'btn-outline btn-[#41C951]'}"
												>
													{codePromo.actif ? 'Désactiver' : 'Activer'}
												</button>
											</form>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					{:else}
						<div
							class="rounded-2xl border-2 border-dashed border-base-200 py-12 text-center text-gray-400 italic"
						>
							Aucun code promo créé.
						</div>
					{/if}
				</div>
			</div>
			{#if form?.codeSuccess}
				<div class="mt-4 alert alert-[#41C951] rounded-xl text-sm">{form.codeMessage}</div>
			{:else if form?.codeError}
				<div class="mt-4 alert alert-error rounded-xl text-sm">{form.codeError}</div>
			{/if}
		</section>
	</div>
</div>