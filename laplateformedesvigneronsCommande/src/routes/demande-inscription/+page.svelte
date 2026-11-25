<script>
	import { enhance } from '$app/forms';
	import Input from '$lib/components/Input.svelte';
	import Icon from '@iconify/svelte';

	let { data, form } = $props();

	let sameAddress = $state(false);
	const joursSemaine = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'];
	let selectedDays = $state([]);

	$effect(() => {
		if (form?.success) {
			f_adresse = '';
			f_ville = '';
			f_cp = '';
			l_adresse = '';
			l_ville = '';
			l_cp = '';
			email_facturation = '';
			selectedDays = [];
			sameAddress = false;
		}
	});

	function toggleDay(day) {
		if (selectedDays.includes(day)) {
			selectedDays = selectedDays.filter((d) => d !== day);
		} else {
			selectedDays = [...selectedDays, day];
		}
	}

	let startHour = $state(8);
	let endHour = $state(10);
	let lastChanged = $state('start');

	let startPercent = $derived(((startHour - 6) / (14 - 6)) * 100);
	let endPercent = $derived(((endHour - 6) / (14 - 6)) * 100);

	$effect(() => {
		const minGap = 2;
		const minLimit = 6;
		const maxLimit = 14;
		if (lastChanged === 'start') {
			if (startHour > maxLimit - minGap) startHour = maxLimit - minGap;
			if (endHour < startHour + minGap) endHour = startHour + minGap;
		} else {
			if (endHour < minLimit + minGap) endHour = minLimit + minGap;
			if (startHour > endHour - minGap) startHour = endHour - minGap;
		}
	});

	let f_adresse = $state(''),
		f_ville = $state(''),
		f_cp = $state('');
	let l_adresse = $state(''),
		l_ville = $state(''),
		l_cp = $state('');
	let typeEtablissement = $state('cave à vin');

	$effect(() => {
		if (sameAddress) {
			l_adresse = f_adresse;
			l_ville = f_ville;
			l_cp = f_cp;
		}
	});
</script>

<div class="min-h-screen bg-base-200 py-12 font-sans">
	<div class="mx-auto w-full max-w-2xl rounded-[30px] bg-accent p-12 shadow-sm">
		<h1 class="mb-12 text-center text-3xl font-bold">Formulaire d’inscription</h1>

		<form method="POST" novalidate use:enhance class="space-y-10">
			<section>
				<h2 class="mb-4 text-lg font-bold">Informations générales</h2>
				<div class="space-y-6">
					<Input
						label="Nom de l'entreprise"
						name="entreprise"
						placeholder="Nom de votre entreprise"
						error={form?.errors?.entreprise}
						value={form?.values?.entreprise}
						required
					/>

					<Input
						type="email"
						label="Email"
						name="email"
						placeholder="Email de votre entreprise"
						error={form?.errors?.email}
						value={form?.values?.email}
						required
					/>
					<Input
						type="tel"
						label="Téléphone"
						name="telephone"
						placeholder="0x xx xx xx xx"
						error={form?.errors?.telephone}
						value={form?.values?.telephone}
						required
					/>
					<div class="form-control relative mt-4">
						<label
							class="absolute -top-3 left-4 z-10 bg-accent px-1 text-sm font-bold {form?.errors
								?.etablissement
								? 'text-error'
								: ''}"
							for="etablissement"
						>
							Type d'établissement*
						</label>
						<select
							name="etablissement"
							id="etablissement"
							bind:value={typeEtablissement}
							class="select-bordered select h-12 w-full rounded-xl border-info font-medium focus:border-primary focus:outline-none {form
								?.errors?.etablissement
								? 'border-error text-error'
								: ''}"
						>
							<option value="cave à vin">Cave à vin</option>
							<option value="restaurant">Restaurant</option>
							<option value="bar à vin">Bar à vin</option>
							<option value="hôtel">Hôtel</option>
							<option value="épicerie ou magasin spécialisé">Épicerie ou magasin spécialisé</option>
							<option value="autre">Autre</option>
						</select>
						{#if form?.errors?.etablissement}
							<p class="mt-1 ml-2 flex items-center gap-1 text-xs font-medium text-error">
								<Icon icon="mdi:alert-circle-outline" />
								{form.errors.etablissement}
							</p>
						{/if}
						{#if typeEtablissement === 'autre'}
							<Input
								label="Précisez le type d'établissement"
								name="etablissement_autre"
								placeholder="Type d'établissement"
								error={form?.errors?.etablissement_autre}
								value={form?.values?.etablissement_autre}
								required
							/>
						{/if}
					</div>
				</div>
			</section>

			<section>
				<h2 class="mb-4 text-lg font-bold">Facturation</h2>
				<div class="space-y-6">
					<Input
						type="email"
						label="Email de facturation (si différent de l'email de votre entreprise)"
						name="email_facturation"
						placeholder="Email de facturation"
						error={form?.errors?.email_facturation}
						value={form?.values?.email_facturation}
					/>
					<Input
						label="Adresse"
						name="f_adresse"
						bind:value={f_adresse}
						error={form?.errors?.f_adresse}
						placeholder="Adresse de facturation"
						required
					/>
					<div class="grid grid-cols-2 gap-4">
						<Input
							label="Ville"
							name="f_ville"
							bind:value={f_ville}
							error={form?.errors?.f_ville}
							placeholder="Ville"
							required
						/>
						<Input
							label="Code Postal"
							name="f_cp"
							bind:value={f_cp}
							error={form?.errors?.f_cp}
							placeholder="Code Postal"
							required
						/>
					</div>

					<div class="form-control relative mt-4">
						<label
							class="absolute -top-3 left-4 z-10 bg-accent px-1 text-sm font-bold {form?.errors
								?.reglement
								? 'text-error'
								: ''}"
							for="reglement"
						>
							Mode de règlement*
						</label>
						<select
							name="reglement"
							id="reglement"
							class="select-bordered select h-12 w-full rounded-xl border-info font-medium focus:border-primary focus:outline-none {form
								?.errors?.reglement
								? 'border-error text-error'
								: ''}"
						>
							<option value="Prélèvement">Prélèvement</option>
							<option value="Virement">Virement</option>
						</select>
						{#if form?.errors?.reglement}
							<p class="mt-1 ml-2 flex items-center gap-1 text-xs font-medium text-error">
								<Icon icon="mdi:alert-circle-outline" />
								{form.errors.reglement}
							</p>
						{/if}
					</div>
				</div>
			</section>

			<section>
				<div class="mb-4 flex items-center justify-between">
					<h2 class="text-lg font-bold">Livraison</h2>
					<label class="flex cursor-pointer items-center gap-2 text-xs font-medium">
						<span>Adresse identique</span>
						<input
							type="checkbox"
							bind:checked={sameAddress}
							class="checkbox rounded-md checkbox-sm"
						/>
						<input type="hidden" name="sameAddress" value={sameAddress} />
					</label>
				</div>

				<div class="space-y-6">
					<Input
						label="Adresse"
						name="l_adresse"
						bind:value={l_adresse}
						error={form?.errors?.l_adresse}
						placeholder="Adresse de livraison"
						required
						disabled={sameAddress}
					/>
					<div class="grid grid-cols-2 gap-4">
						<Input
							label="Ville"
							name="l_ville"
							bind:value={l_ville}
							error={form?.errors?.l_ville}
							placeholder="Ville"
							required
							disabled={sameAddress}
						/>
						<Input
							label="Code Postal"
							name="l_cp"
							bind:value={l_cp}
							error={form?.errors?.l_cp}
							placeholder="Code Postal"
							required
							disabled={sameAddress}
						/>
					</div>

					<div class="grid grid-cols-1 gap-8 md:grid-cols-2">
						<div class="form-control relative mt-4">
							<label
								class="absolute -top-3 left-4 z-10 bg-accent px-1 text-sm font-bold {form?.errors
									?.jours
									? 'text-error'
									: ''}">Jours de réception*</label
							>
							<div
								class="flex flex-wrap gap-2 rounded-xl border {form?.errors?.jours
									? 'border-error'
									: 'border-info'} p-4 pt-6"
							>
								{#each joursSemaine as jour}
									<button
										type="button"
										onclick={() => toggleDay(jour)}
										class="btn rounded-full border-none transition-all btn-xs {selectedDays.includes(
											jour
										)
											? 'btn-primary'
											: 'bg-base-200 text-base-content hover:bg-base-300'}"
									>
										{jour}
									</button>
								{/each}
							</div>
							{#if form?.errors?.jours}
								<p class="mt-1 ml-2 flex items-center gap-1 text-xs font-medium text-error">
									<Icon icon="mdi:alert-circle-outline" />
									{form.errors.jours}
								</p>
							{/if}
							<input type="hidden" name="jours_reception" value={selectedDays.join(',')} />
						</div>

						<div class="form-control relative mt-4">
							<label class="absolute -top-3 left-4 z-10 bg-accent px-1 text-sm font-bold"
								>Plage horaire (2h min)*</label
							>
							<div class="rounded-xl border border-info p-4 pt-6">
								<div class="mb-2 flex justify-between text-xs font-bold text-primary">
									<span>Dès {startHour}h</span>
									<span>Jusqu'à {endHour}h</span>
								</div>
								<div class="relative flex h-6 w-full items-center">
									<div
										class="absolute h-2 w-full rounded-lg bg-base-200"
										style="background: linear-gradient(to right, #e5e7eb 0%, #e5e7eb {startPercent}%, #5C1230 {startPercent}%, #5C1230 {endPercent}%, #e5e7eb {endPercent}%, #e5e7eb 100%);"
									></div>
									<input
										type="range"
										min="6"
										max="14"
										step="1"
										bind:value={startHour}
										oninput={() => (lastChanged = 'start')}
										class="range-custom pointer-events-none absolute z-30 w-full"
									/>
									<input
										type="range"
										min="6"
										max="14"
										step="1"
										bind:value={endHour}
										oninput={() => (lastChanged = 'end')}
										class="range-custom pointer-events-none absolute z-20 w-full"
									/>
								</div>
								<div class="mt-2 flex justify-between px-1 text-[10px] opacity-40">
									<span>6h</span><span>8h</span><span>10h</span><span>12h</span><span>14h</span>
								</div>
							</div>
							<input type="hidden" name="horaire_debut" value={startHour} />
							<input type="hidden" name="horaire_fin" value={endHour} />
						</div>
					</div>

					<div class="form-control relative mt-4">
						<label class="absolute -top-3 left-4 z-10 bg-accent px-1 text-sm font-bold" for="comm"
							>Commentaire</label
						>
						<textarea
							name="commentaire"
							id="comm"
							class="textarea-bordered textarea min-h-32 w-full rounded-xl border-info focus:border-primary focus:outline-none"
							placeholder="Informations complémentaires (ex: accès difficile, interphone, etc.)"
						></textarea>
					</div>
				</div>
			</section>

			<div class="space-y-6 pt-6">
				<div>
					<label class="flex cursor-pointer items-center gap-3 text-xs font-medium">
						<input
							type="checkbox"
							name="cgv"
							class="checkbox rounded checkbox-xs {form?.errors?.cgv ? 'border-error' : ''}"
						/>
						<span class={form?.errors?.cgv ? 'text-error' : ''}
							>Accepter nos <a
								href="/cgv  la plateforme des vignerons.pdf"
								target="_blank"
								class="underline">Condition Générales de Vente</a
							>*</span
						>
					</label>
					{#if form?.errors?.cgv}
						<p class="mt-1 flex items-center gap-1 text-[10px] text-error italic">
							<Icon icon="mdi:alert-circle-outline" />
							{form.errors.cgv}
						</p>
					{/if}
				</div>

				<button
					type="submit"
					class="btn h-14 w-full rounded-xl text-lg font-bold normal-case shadow-lg transition-all btn-primary hover:scale-[1.01]"
				>
					Envoyer ma demande
				</button>
				<p>Vous possédez déjà un compte ? <a href="/connexion" class="underline">Connectez-vous</a></p>
			</div>
		</form>
		
		{#if form?.success}
			<div class="mt-10 alert rounded-xl alert-[#41C951] shadow-md">
				<Icon icon="mdi:check-circle" width="24" />
				<span>{form.message}</span>
			</div>
		{/if}

		{#if form?.error}
			<div class="mt-10 alert rounded-xl alert-error text-white shadow-md">
				<Icon icon="mdi:alert-circle" width="24" />
				<span>{form.error}</span>
			</div>
		{/if}
	</div>
</div>

<style>
	.range-custom {
		-webkit-appearance: none;
		appearance: none;
		background: transparent;
	}
	.range-custom::-webkit-slider-thumb {
		-webkit-appearance: none;
		appearance: none;
		height: 20px;
		width: 20px;
		border-radius: 50%;
		background: #5c1230;
		cursor: pointer;
		pointer-events: auto;
		border: 2px solid white;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
	}
	.range-custom::-moz-range-thumb {
		height: 20px;
		width: 20px;
		border-radius: 50%;
		background: #5c1230;
		cursor: pointer;
		pointer-events: auto;
		border: 2px solid white;
	}
</style>
