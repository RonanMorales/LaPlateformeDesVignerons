<script lang="ts">
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import { CodeTarif } from '$lib/constants.js';
	import { goto } from '$app/navigation';

	let { data, form } = $props();
	let { client } = data;
	let isSubmitting = $state(false);

	let isSendingEmail = $state(false);
</script>

<div class="min-h-screen bg-base-200 p-6 font-sans lg:p-10">
	<div class="mx-auto max-w-4xl">
		<div class="mb-6">
			<a
				href="/admin/clients"
				class="btn gap-2 rounded-xl text-base-content/70 btn-ghost btn-sm hover:text-primary"
			>
				<Icon icon="material-symbols:arrow-back-rounded" width="20" /> Retour à la liste des clients
			</a>
		</div>

		<header class="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
			<div>
				<span class="text-xs font-bold tracking-wider text-primary uppercase"
					>Fiche d'identification</span
				>
				<h1 class="mt-1 text-3xl font-bold text-gray-800">
					Dossier Client #{client.id_utilisateur}
				</h1>
				<p class="text-sm text-base-content/60">
					Gérant les informations d'authentification et les conditions de vente affectées à cet
					établissement.
				</p>
			</div>

			<form
				method="POST"
				action="?/renvoyerInvitation"
				use:enhance={() => {
					isSendingEmail = true;
					return async ({ update }) => {
						isSendingEmail = false;
						await update();
					};
				}}
			>
				<button
					type="submit"
					disabled={isSendingEmail || isSubmitting}
					class="btn flex w-full items-center gap-2 rounded-xl border-warning font-bold text-warning-content shadow-sm btn-outline btn-sm hover:border-warning hover:bg-warning sm:w-auto"
				>
					{#if isSendingEmail}
						<span class="loading loading-xs loading-spinner"></span>
						Envoi en cours...
					{:else}
						<Icon icon="material-symbols:forward-to-inbox-outline-rounded" width="18" />
						Renvoyer l'invitation par mail
					{/if}
				</button>
			</form>
		</header>

		<form
			id="modifierClientForm"
			method="POST"
			action="?/modifier"
			use:enhance={() => {
				isSubmitting = true;
				return async ({ result, update }) => {
					isSubmitting = false;
					if (result.type === 'success' && result.data?.success) {
						goto('/admin/clients');
					} else {
						await update();
					}
				};
			}}
		>
			<div class="grid grid-cols-1 gap-8 md:grid-cols-2">
				<div
					class="card space-y-6 rounded-3xl border border-base-300 bg-white p-6 shadow-sm md:col-span-2"
				>
					<h2 class="flex items-center gap-2 border-b pb-2 text-lg font-bold text-gray-800">
						Profil & Tarifs Vitisoft
					</h2>

					<div class="form-control w-full">
						<label class="label text-sm font-semibold text-gray-700" for="email"
							>Adresse e-mail de connexion</label
						>
						<input
							type="email"
							name="email"
							id="email"
							required
							value={client.email}
							class="input-bordered input w-full rounded-xl bg-white focus:border-primary focus:outline-none"
						/>
					</div>

					<div class="grid grid-cols-1 gap-6 sm:grid-cols-2">
						<div class="form-control w-full">
							<label class="label text-sm font-semibold text-gray-700" for="code_tarif"
								>Grille de prix par défaut</label
							>
							<select
								name="code_tarif"
								id="code_tarif"
								required
								class="select-bordered select w-full rounded-xl bg-white focus:border-primary focus:outline-none"
							>
								<option
									value={CodeTarif.PRO_FRANCO}
									selected={client.code_tarif === CodeTarif.PRO_FRANCO}
									>{CodeTarif.PRO_FRANCO}</option
								>
								<option
									value={CodeTarif.REVENDEURS_FRANCO}
									selected={client.code_tarif === CodeTarif.REVENDEURS_FRANCO}
									>{CodeTarif.REVENDEURS_FRANCO}</option
								>
							</select>
						</div>

						<div class="form-control w-full">
							<label class="label text-sm font-semibold text-gray-700" for="taux_remise"
								>Taux de Remise permanente (%)</label
							>
							<input
								type="number"
								name="taux_remise"
								id="taux_remise"
								min="0"
								max="100"
								step="0.1"
								value={client.taux_remise}
								class="input-bordered input w-full rounded-xl bg-white focus:border-primary focus:outline-none"
							/>
						</div>
					</div>
					<div class="form-control">
						<label class="label cursor-pointer justify-start gap-3">
							<input
								type="checkbox"
								name="saut_palier_auto"
								class="toggle toggle-primary"
								checked={client.saut_palier_auto ?? false}
							/>
							<div>
								<span class="label-text font-bold">Saut de palier automatique</span>
								<span class="block text-xs text-gray-500">
									Applique le palier tarifaire supérieur (produit #520 sur le bon de commande).
								</span>
							</div>
						</label>
					</div>
				</div>

				<div
					class="card space-y-6 rounded-3xl border border-base-300 bg-white p-6 shadow-sm md:col-span-1"
				>
					<h2 class="flex items-center gap-2 border-b pb-2 text-lg font-bold text-gray-800">
						<Icon icon="material-symbols:gpp-good-outline-rounded" class="text-primary" />
						Contrôle d'accès
					</h2>

					<div class="form-control w-full">
						<label class="label text-sm font-semibold text-gray-700" for="statut_type"
							>État de validation du compte</label
						>
						<select
							name="statut_type"
							id="statut_type"
							required
							class="select-bordered select h-11 w-full rounded-xl bg-white select-sm font-bold focus:border-primary focus:outline-none"
						>
							<option value="ACTIF" selected={client.statut_type === 'ACTIF'}
								>ACTIF (Accès boutique)</option
							>
							<option value="EN_ATTENTE" selected={client.statut_type === 'EN_ATTENTE'}
								>EN ATTENTE (Validation)</option
							>
							<option value="BLOQUE" selected={client.statut_type === 'BLOQUE'}
								>BLOQUÉ (Connexion interdite)</option
							>
						</select>
					</div>

					<div class="form-control w-full">
						<label class="label text-sm font-semibold text-gray-700" for="statut_message"
							>Message d'attente personnalisé</label
						>
						<textarea
							name="statut_message"
							id="statut_message"
							placeholder="Texte affiché sur le panier si le compte est restreint ou en attente..."
							class="textarea-bordered textarea h-28 rounded-xl bg-white text-xs leading-relaxed focus:border-primary focus:outline-none"
							>{client.statut_message}</textarea
						>
					</div>
				</div>
			</div>

			<div class="mt-8 flex flex-col items-center justify-between gap-4 pt-6 sm:flex-row">
				<button
					type="submit"
					form="supprimerClientForm"
					disabled={isSubmitting || isSendingEmail}
					class="btn w-full gap-2 rounded-xl text-white normal-case btn-error sm:w-auto"
				>
					<Icon icon="material-symbols:delete-forever-outline-rounded" width="20" />
					Supprimer le client définitivement
				</button>

				<div class="flex w-full justify-end gap-4 sm:w-auto">
					<a href="/admin/clients" class="btn rounded-xl px-6 normal-case btn-ghost">Annuler</a>
					<button
						type="submit"
						form="modifierClientForm"
						disabled={isSubmitting || isSendingEmail}
						class="btn min-w-35 rounded-xl px-8 font-bold text-white normal-case btn-primary"
					>
						{#if isSubmitting}
							<span class="loading loading-xs loading-spinner"></span>
						{:else}
							<Icon icon="material-symbols:save-outline" width="20" />
							Enregistrer les modifications
						{/if}
					</button>
				</div>
			</div>
		</form>

		<form
			id="supprimerClientForm"
			method="POST"
			action="?/supprimer"
			use:enhance={({ cancel }) => {
				if (
					!confirm(
						`Confirmez-vous la suppression définitive du compte de ${client.email} ?\nCette action videra également son panier actuel.`
					)
				) {
					return cancel();
				}
				isSubmitting = true;
				return async ({ result, update }) => {
					isSubmitting = false;
					if (result.type === 'success') {
						goto('/admin/clients');
					} else {
						await update();
					}
				};
			}}
		></form>

		{#if form?.success}
			<div
				class="mt-6 alert flex items-center gap-2 rounded-2xl border-none bg-[#41C951] text-sm alert-success text-white shadow-sm"
			>
				<Icon icon="material-symbols:check-circle-outline-rounded" width="24" />
				<span>{form.message}</span>
			</div>
		{/if}

		{#if form?.success === false || form?.error}
			<div
				class="mt-6 alert flex items-center gap-2 rounded-2xl border-none bg-[#FF5252] text-sm alert-error text-white shadow-sm"
			>
				<Icon icon="material-symbols:error-outline-rounded" width="24" />
				<span>{form.error || 'Une erreur est survenue.'}</span>
			</div>
		{/if}
	</div>
</div>
