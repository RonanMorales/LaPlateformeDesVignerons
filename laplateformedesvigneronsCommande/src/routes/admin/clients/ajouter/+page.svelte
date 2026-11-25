<script>
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import { CodeTarif } from '$lib/constants.js';

	let { form } = $props();
	let isSubmitting = $state(false);
	let activeFormTab = $state('manuel');
</script>

<div class="min-h-screen bg-base-200 p-6 font-sans lg:p-10">
	<div class="mx-auto max-w-4xl">
		<div class="mb-6">
			<a
				href="/admin/clients"
				class="btn gap-2 rounded-xl text-base-content/70 btn-ghost btn-sm hover:text-primary"
			>
				<Icon icon="material-symbols:arrow-back-rounded" width="20" /> Liste clients
			</a>
		</div>

		<header class="mb-8">
			<span class="text-xs font-bold tracking-wider text-primary uppercase">Gestion Clientèle</span>
			<h1 class="mt-1 text-3xl font-bold text-gray-800">Ajouter des Comptes Clients</h1>
			<p class="text-sm text-base-content/60">
				Créez des accès clients unitaires ou injectez votre fichier d'export global directement.
			</p>
		</header>

		<div
			class="tabs-boxed mb-8 tabs flex max-w-md rounded-2xl border border-base-200 bg-white p-1 shadow-sm"
		>
			<button
				onclick={() => (activeFormTab = 'manuel')}
				class="tab flex-1 rounded-xl font-medium transition-all {activeFormTab === 'manuel'
					? 'tab-active bg-primary font-bold text-white'
					: 'text-gray-600 hover:text-primary'}"
			>
				<Icon icon="material-symbols:person-add-outline-rounded" width="18" class="mr-2" />
				Création Unitaire
			</button>
			<button
				onclick={() => (activeFormTab = 'import')}
				class="tab flex-1 rounded-xl font-medium transition-all {activeFormTab === 'import'
					? 'tab-active bg-primary font-bold text-white'
					: 'text-gray-600 hover:text-primary'}"
			>
				<Icon icon="material-symbols:cloud-upload-outline-rounded" width="18" class="mr-2" />
				Import d'Export CSV
			</button>
		</div>

		{#if form?.message}
			<div class="mb-6 alert rounded-2xl bg-[#41C951] text-white shadow-sm">
				<Icon icon="material-symbols:check-circle-outline-rounded" width="24" />
				<span class="font-medium">{form.message}</span>
			</div>
		{/if}

		{#if form?.success === false && form?.error}
			<div class="mb-6 alert rounded-2xl bg-[#FF5252] text-white shadow-sm">
				<Icon icon="material-symbols:error-outline-rounded" width="24" />
				<span class="font-medium">{form.error}</span>
			</div>
		{/if}

		{#if form?.importReport}
			<div class="card mb-8 rounded-3xl border border-base-200 bg-white p-6 shadow-sm">
				<h3 class="mb-4 flex items-center gap-2 text-lg font-bold text-gray-800">
					<Icon icon="material-symbols:analytics-outline-rounded" class="text-primary" />
					Rapport global d'intégration
				</h3>

				<div class="mb-4 grid grid-cols-3 gap-4 text-center">
					<div class="bg-base-50 rounded-xl border p-3">
						<p class="text-xs font-bold text-gray-400 uppercase">Lignes lues</p>
						<p class="text-2xl font-black text-gray-700">{form.importReport.totalLinesProcessed}</p>
					</div>
					<div class="rounded-xl border bg-[#41C951]/80 p-3">
						<p class="text-xs font-bold uppercase">Accès activés</p>
						<p class="text-2xl font-black">{form.importReport.successCount}</p>
					</div>
					<div class="rounded-xl border bg-error/80 p-3">
						<p class="text-xs font-bold uppercase">Doublons / Rejets</p>
						<p class="text-2xl font-black">{form.importReport.errors.length}</p>
					</div>
				</div>

				{#if form.importReport.errors.length > 0}
					<div class="mt-2">
						<p class="mb-2 text-xs font-bold text-gray-500 uppercase">
							Lignes ignorées ou déjà existantes :
						</p>
						<div
							class="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-red-100 bg-red-50 p-4 font-mono text-xs text-error"
						>
							{#each form.importReport.errors as item}
								<p>• {item}</p>
							{/each}
						</div>
					</div>
				{/if}
			</div>
		{/if}

		{#if activeFormTab === 'manuel'}
			<div class="card rounded-3xl border border-base-300 bg-white p-8 shadow-sm">
				<h2 class="mb-6 flex items-center gap-2 text-xl font-bold text-gray-800">
					<Icon icon="material-symbols:badge-outline" class="text-primary" />
					Configuration manuelle
				</h2>

				<form
					method="POST"
					action="?/ajouterManuel"
					use:enhance={() => {
						isSubmitting = true;
						return async ({ update }) => {
							isSubmitting = false;
							await update();
						};
					}}
					class="space-y-6"
				>
					<div class="form-control w-full">
						<label class="label text-sm font-semibold text-gray-700" for="email"
							>Adresse email du professionnel</label
						>
						<input
							type="email"
							name="email"
							id="email"
							required
							placeholder="contact@etablissement.fr"
							class="input-bordered input w-full rounded-xl bg-white focus:border-primary focus:outline-none"
						/>
					</div>

					<div class="grid grid-cols-1 gap-6 md:grid-cols-2">
						<div class="form-control w-full">
							<label class="label text-sm font-semibold text-gray-700" for="code_tarif"
								>Grille tarifaire Vitisoft</label
							>
							<select
								name="code_tarif"
								id="code_tarif"
								required
								class="select-bordered select w-full rounded-xl bg-white focus:border-primary focus:outline-none"
							>
								<option value={CodeTarif.PRO_FRANCO}>{CodeTarif.PRO_FRANCO}</option>
								<option value={CodeTarif.REVENDEURS_FRANCO}>{CodeTarif.REVENDEURS_FRANCO}</option>
							</select>
						</div>

						<div class="form-control w-full">
							<label class="label text-sm font-semibold text-gray-700" for="taux_remise"
								>Remise permanente du compte (%)</label
							>
							<input
								type="number"
								name="taux_remise"
								id="taux_remise"
								min="0"
								max="100"
								step="0.1"
								placeholder="0"
								class="input-bordered input w-full rounded-xl bg-white focus:border-primary focus:outline-none"
							/>
						</div>
					</div>
					<div class="form-control">
						<label class="label cursor-pointer justify-start gap-3">
							<input type="checkbox" name="saut_palier_auto" class="toggle toggle-primary" />
							<div>
								<span class="label-text font-bold">Saut de palier automatique</span>
								<span class="block text-xs text-gray-500">
									Applique le palier tarifaire supérieur (produit #520 sur le bon de commande).
								</span>
							</div>
						</label>
					</div>

					<div class="flex justify-end border-t border-base-200 pt-6">
						<button
							type="submit"
							disabled={isSubmitting}
							class="btn min-w-48 rounded-xl px-8 font-bold text-white normal-case btn-primary"
						>
							{#if isSubmitting}
								<span class="loading loading-xs loading-spinner"></span>
							{:else}
								<Icon icon="material-symbols:send-rounded" width="18" />
								Créer et Envoyer l'invitation
							{/if}
						</button>
					</div>
				</form>
			</div>
		{/if}

		{#if activeFormTab === 'import'}
			<div class="card space-y-6 rounded-3xl border border-base-300 bg-white p-8 shadow-sm">
				<div
					class="bg-base-50 space-y-2 rounded-2xl border border-base-200 p-5 text-sm text-gray-600"
				>
					<h3
						class="flex items-center gap-1.5 text-xs font-bold tracking-wider text-primary uppercase"
					>
						<Icon icon="material-symbols:assignment-outline" />
						Compatibilité d'importation validée
					</h3>
					<p>
						Votre fichier d'export est pris en charge nativement. L'analyseur va extraire
						automatiquement les données des colonnes suivantes :
					</p>
					<ul class="list-disc space-y-1 pl-5 text-xs text-gray-500">
						<li>
							<strong>Tarif</strong> : Associe <code class="font-bold">ProFR</code> ou
							<code class="font-bold">RevFR</code> aux grilles correspondantes.
						</li>
						<li><strong>Adresse Mail</strong> : Crée un compte individuel par mail trouvé.</li>
						<li>
							<strong>Remise permanente</strong> : Extrait le pourcentage de remise commerciale (ex:
							<code class="font-bold">0.05</code>
							ou <code class="font-bold">5%</code>).
						</li>
					</ul>
				</div>

				<form
					method="POST"
					action="?/importerFichier"
					enctype="multipart/form-data"
					use:enhance={() => {
						isSubmitting = true;
						return async ({ update }) => {
							isSubmitting = false;
							await update();
						};
					}}
					class="space-y-6"
				>
					<div class="form-control w-full">
						<label class="label text-sm font-semibold text-gray-700" for="fichier_clients"
							>Sélectionner votre fichier d'export (.csv)</label
						>
						<input
							type="file"
							name="fichier_clients"
							id="fichier_clients"
							required
							accept=".csv"
							class="file-input-bordered file-input w-full rounded-xl bg-white file-input-primary"
						/>
					</div>

					<div class="flex justify-end border-t border-base-200 pt-6">
						<button
							type="submit"
							disabled={isSubmitting}
							class="btn min-w-48 rounded-xl px-8 font-bold text-white normal-case btn-primary"
						>
							{#if isSubmitting}
								<span class="loading loading-xs loading-spinner"></span>
							{:else}
								<Icon icon="material-symbols:upload-file-outline-rounded" width="18" />
								Lancer l'importation de l'export
							{/if}
						</button>
					</div>
				</form>
			</div>
		{/if}
	</div>
</div>
