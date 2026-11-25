<script>
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import Input from '$lib/components/Input.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import FicheProduitLigne from '$lib/components/FicheProduitLigne.svelte';

	let { data, form } = $props();
	let activeTab = $derived(page.url.searchParams.get('tab') || 'commandes');
	let isAdding = $state(false);

	const statusStyles = {
		PREPARATION: { label: 'Préparation', class: 'badge-warning' },
		LIVRAISON: { label: 'En livraison', class: 'bg-[#009DFF] text-white' },
		LIVRER: { label: 'Livré', class: 'bg-[#41C951] text-white' },
		ANNULER: { label: 'Annulé', class: 'badge-error text-white' }
	};

	function handleTabChange(tab) {
		const params = new URLSearchParams(page.url.searchParams);
		params.set('tab', tab);
		goto(`?${params.toString()}`, { noScroll: true, replaceState: true });
		const drawerToggle = document.getElementById('my-drawer-3');
		if (drawerToggle) drawerToggle.checked = false;
	}
</script>

<svelte:head>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="flex min-h-screen bg-accent font-sans">
	<div class="drawer lg:drawer-open">
		<input id="my-drawer-3" type="checkbox" class="drawer-toggle" />

		<div class="drawer-content flex min-w-0 flex-col">
			<div
				class="top-36 z-40 flex w-full items-center justify-between border-b border-base-200 bg-base-100 p-4 lg:hidden"
			>
				<span class="text-sm font-bold tracking-wide text-gray-700 uppercase">Espace Client</span>
				<label
					for="my-drawer-3"
					class="drawer-button btn gap-2 rounded-xl font-bold text-white normal-case btn-sm btn-primary"
				>
					<Icon icon="material-symbols:menu-rounded" width="18" />
					Menu du compte
				</label>
			</div>

			<main class="mx-auto w-full max-w-7xl flex-1 p-4 md:p-8">
				{#if activeTab === 'commandes'}
					<div class="mb-6 w-full rounded-xl bg-secondary px-6 py-3 md:mb-8">
						<h2 class="text-xl font-bold">Mes commandes</h2>
					</div>

					<div class="w-full overflow-hidden rounded-2xl border border-base-200 bg-white shadow-sm">
						<div class="overflow-x-auto">
							<table class="table w-full table-zebra">
								<thead>
									<tr class="bg-base-50 border-b">
										<th class="text-xs font-bold md:text-sm">N° Commande</th>
										<th class="text-xs font-bold md:text-sm">Date</th>
										<th class="text-xs font-bold md:text-sm">Statut</th>
										<th class="text-right text-xs font-bold md:text-sm">Total HT</th>
										<th class="text-center text-xs font-bold md:text-sm">Actions</th>
									</tr>
								</thead>
								<tbody>
									{#if data.commandes.length > 0}
										{#each data.commandes as cmd}
											<tr class="transition-colors hover:bg-base-200/50">
												<td class="font-mono text-xs md:text-sm">#{cmd.numero_commande}</td>
												<td class="text-xs md:text-sm"
													>{new Date(cmd.date_heure_commande).toLocaleDateString('fr-FR')}</td
												>
												<td>
													{#if statusStyles[cmd.statut]}
														<span
															class="badge border-none px-2 py-2 badge-sm text-[10px] font-bold md:text-xs {statusStyles[
																cmd.statut
															].class}"
														>
															{statusStyles[cmd.statut].label}
														</span>
													{:else}
														<span class="badge badge-ghost text-xs badge-sm">{cmd.statut}</span>
													{/if}
												</td>
												<td class="text-right text-xs font-bold md:text-sm"
													>{Number(cmd.montant_total).toFixed(2)} €</td
												>
												<td class="text-center">
													<a
														href="/compte/commande/{cmd.numero_commande}"
														class="btn gap-1 text-xs font-bold text-primary btn-ghost btn-xs"
													>
														<Icon icon="mdi:eye" width="14" />
														<span class="hidden sm:inline">Détails</span>
													</a>
												</td>
											</tr>
										{/each}
									{:else}
										<tr>
											<td colspan="5" class="py-12 text-center text-sm text-base-content/50 italic">
												Vous n'avez pas encore passé de commande.
											</td>
										</tr>
									{/if}
								</tbody>
							</table>
						</div>
					</div>
				{/if}

				{#if activeTab === 'produits'}
					<div class="mb-6 w-full rounded-xl bg-secondary px-6 py-3 md:mb-8">
						<h2 class="text-xl font-bold">Mes produits déjà commandés</h2>
					</div>
					{#if data.orderedProducts.length > 0}
						{#snippet addToCartAction(item, triggerSuccess)}
							<form
								method="POST"
								action="/?/ajouterAuPanier"
								use:enhance={({ formData }) => {
									const qty = parseInt(formData.get('quantite'));
									isAdding = true;
									return async ({ result, update }) => {
										isAdding = false;
										if (result.type === 'success') {
											triggerSuccess(item.nom, qty, item.vente_unite);
											await update();
										}
									};
								}}
								class="flex items-center justify-end gap-2"
							>
								<input type="hidden" name="produitId" value={item.numero_produit} />
								{#if item.vente_unite}
									<input
										type="number"
										name="quantite"
										value="1"
										min="1"
										class="input-bordered input input-sm h-8 w-12 rounded-lg border-none bg-secondary text-center text-xs font-bold md:w-16"
									/>
								{:else}
									<select
										name="quantite"
										class="select-bordered select h-8 w-14 rounded-lg border-none bg-secondary select-sm px-1 text-xs font-bold focus:outline-none md:w-16"
									>
										{#each item.vente_douzaine ? [12, 24, 36, 48, 72] : [6, 12, 18, 24, 36] as q}
											<option value={q}>{q}</option>
										{/each}
									</select>
								{/if}
								<button
									type="submit"
									disabled={isAdding}
									class="btn h-8 rounded-lg px-3 text-xs font-bold text-white normal-case btn-sm btn-primary"
								>
									{#if isAdding}<span class="loading loading-xs loading-spinner"
										></span>{:else}Ajouter{/if}
								</button>
							</form>
						{/snippet}

						<div class="rounded-2xl border border-base-200 bg-white p-4 shadow-sm">
							<FicheProduitLigne
								items={data.orderedProducts}
								mode="history"
								labels={{
									product: 'Produit(s) commandé(s)',
									col2: 'Dernier achat',
									col3: 'Quantité totale'
								}}
								actionCell={addToCartAction}
							/>
						</div>
					{:else}
						<p
							class="rounded-2xl border-2 border-dashed bg-white py-10 text-center text-sm text-gray-400 italic"
						>
							Aucun historique de produit disponible.
						</p>
					{/if}
				{/if}
				{#if activeTab === 'informations'}
					<div class="mb-6 w-full rounded-xl bg-secondary px-6 py-3 md:mb-12">
						<h2 class="text-xl font-bold">Mes informations</h2>
					</div>
					<div
						class="mx-auto max-w-md rounded-2xl border border-base-200 bg-white p-6 shadow-sm md:p-8"
					>
						<form method="POST" action="?/updatePassword" use:enhance novalidate class="space-y-6">
							{#if form?.success || form?.resetSent}
								<div class="alert rounded-xl text-sm alert-[#41C951] shadow-sm">
									<Icon icon="mdi:check-circle" width="20" />
									<span>{form.message || 'Lien de réinitialisation envoyé !'}</span>
								</div>
							{/if}

							<Input
								type="email"
								label="Email"
								name="email"
								value={data.user.email}
								disabled={true}
							/>
							<input
								type="text"
								name="username"
								autocomplete="username"
								class="hidden"
								value={data.user.email}
							/>
							<Input
								type="password"
								label="Mot de passe actuel"
								name="currentPassword"
								placeholder="Entrez votre mot de passe actuel"
								error={form?.errors?.currentPassword}
								required
							/>
							<Input
								type="password"
								label="Nouveau mot de passe"
								name="newPassword"
								placeholder="Choisissez un nouveau mot de passe"
								error={form?.errors?.newPassword}
								required
							/>
							<Input
								type="password"
								label="Confirmer nouveau mot de passe"
								name="confirmPassword"
								placeholder="Confirmez le nouveau mot de passe"
								error={form?.errors?.confirmPassword}
								required
							/>

							<div class="pt-4 text-center">
								<button
									class="btn h-12 w-full rounded-xl text-base font-bold text-white normal-case shadow-md transition-all btn-primary md:h-14 md:text-lg"
								>
									Confirmer les changements
								</button>
								<button
									type="submit"
									formaction="?/sendResetEmail"
									formnovalidate
									class="mt-6 inline-block cursor-pointer border-none bg-transparent p-0 text-xs font-bold text-primary underline"
								>
									Réinitialiser mon mot de passe par email
								</button>
							</div>
						</form>
					</div>
					<div class="my-6 w-full rounded-xl bg-secondary px-6 py-3">
						<h2 class="text-xl font-bold">Préférences de communication</h2>
					</div>
					<div
						class="mx-auto max-w-md rounded-2xl border border-base-200 bg-white p-6 shadow-sm md:p-8"
					>
						<form
							method="POST"
							action="?/updatePreferences"
							use:enhance={() => {
								return async ({ update }) => {
									await update({ reset: false });
								};
							}}
						>
							<div class="form-control bg-base-50 rounded-xl border border-base-200 p-4">
								<label class="label flex cursor-pointer items-center justify-between gap-4 p-0">
									<div>
										<span class="text-sm font-bold text-gray-700">Rappels de panier</span>
										<p class="mt-1 text-xs text-gray-500">
											Recevoir un e-mail de relance pour mon panier
										</p>
									</div>
									<input
										type="checkbox"
										name="accepte_relances"
										checked={data.accepte_relances}
										onchange={(e) => e.target.form.requestSubmit()}
										class="toggle rounded-md toggle-primary"
									/>
								</label>
							</div>
						</form>
					</div>
				{/if}

			</main>
		</div>
		<div class="drawer-side z-50">
			<label for="my-drawer-3" aria-label="close sidebar" class="drawer-overlay"></label>
			<ul class="menu min-h-full w-72 gap-2 bg-secondary p-4 pt-20 lg:pt-4">
				<li
					class="mb-2 border-b border-base-300 px-4 pb-2 text-xs font-bold text-primary uppercase lg:hidden"
				>
					Options du compte
				</li>
				
				<li>
					<button
						onclick={() => handleTabChange('commandes')}
						class="flex items-center gap-4 rounded-xl px-4 py-3.5 transition-colors hover:bg-base-300 {activeTab ===
						'commandes'
							? 'bg-white font-bold text-primary shadow-sm'
							: 'text-gray-600'}"
					>
						<Icon icon="lets-icons:order-light" width="24" height="24" />
						<span class="text-sm font-medium">Mes commandes</span>
					</button>
				</li>
				<li>
					<button
						onclick={() => handleTabChange('produits')}
						class="flex items-center gap-4 rounded-xl px-4 py-3.5 transition-colors hover:bg-base-300 {activeTab ===
						'produits'
							? 'bg-white font-bold text-primary shadow-sm'
							: 'text-gray-600'}"
					>
						<Icon icon="carbon:bottles-01" width="24" height="24" />
						<span class="text-sm font-medium">Mes produits commandés</span>
					</button>
				</li>
				<li>
					<button
						onclick={() => handleTabChange('informations')}
						class="flex items-center gap-4 rounded-xl px-4 py-3.5 transition-colors hover:bg-base-300 {activeTab ===
						'informations'
							? 'bg-white font-bold text-primary shadow-sm'
							: 'text-gray-600'}"
					>
						<Icon icon="iconoir:user" width="24" height="24" />
						<span class="text-sm font-medium">Mes informations</span>
					</button>
				</li>
				<li class="mt-4 border-t border-base-300 pt-4">
					<form method="POST" action="/deconnexion" class="contents">
						<button
							type="submit"
							class="flex w-full items-center gap-4 rounded-xl px-4 py-3.5 text-error transition-colors hover:bg-red-50"
						>
							<Icon icon="mdi:logout" width="24" height="24" />
							<span class="text-sm font-bold">Se déconnecter</span>
						</button>
					</form>
				</li>
			</ul>
		</div>
	</div>
</div>
