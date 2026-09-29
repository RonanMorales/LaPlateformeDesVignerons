<script>
	import { enhance } from '$app/forms';
	import Icon from '@iconify/svelte';

	let { form } = $props();

	let password = $state('');
	let confirmPassword = $state('');
	let isSubmitting = $state(false);

	let showPassword = $state(false);
	let showConfirmPassword = $state(false);

	let hasMinLength = $derived(password.length >= 8);
	let hasUppercase = $derived(/[A-Z]/.test(password));
	let hasNumber = $derived(/[0-9]/.test(password));
	let hasSpecial = $derived(/[^A-Za-z0-9]/.test(password));
	let passwordsMatch = $derived(password === confirmPassword && confirmPassword.length > 0);

	let strengthScore = $derived.by(() => {
		let score = 0;
		if (hasMinLength) score++;
		if (hasUppercase) score++;
		if (hasNumber) score++;
		if (hasSpecial) score++;
		return score;
	});

	let strengthConfig = $derived.by(() => {
		if (password.length === 0) {
			return {
				value: 0,
				label: 'En attente...',
				colorClass: 'progress-ghost',
				textClass: 'text-gray-400'
			};
		}
		if (strengthScore <= 1) {
			return {
				value: 25,
				label: 'Très faible',
				colorClass: 'progress-error',
				textClass: 'text-error'
			};
		}
		if (strengthScore === 2) {
			return {
				value: 50,
				label: 'Faible',
				colorClass: 'progress-warning',
				textClass: 'text-warning'
			};
		}
		if (strengthScore === 3) {
			return {
				value: 75,
				label: 'Moyen',
				colorClass: '[&::-webkit-progress-value]:bg-[#FFD700] [&::-moz-progress-bar]:bg-[#FFD700]',
				textClass: 'text-[#FFD700]'
			};
		}
		return {
			value: 100,
			label: 'Fort et sécurisé !',
			colorClass: '[&::-webkit-progress-value]:bg-[#41C951] [&::-moz-progress-bar]:bg-[#41C951]',
			textClass: 'text-[#41C951]'
		};
	});

	let isFormInvalid = $derived(strengthScore < 4 || !passwordsMatch);
</script>

<svelte:head>
	<meta name="robots" content="noindex, follow" />
</svelte:head>

<div class="flex min-h-screen items-center justify-center bg-base-200 p-4 font-sans">
	<div class="card w-full max-w-md rounded-[20px] border border-base-300 bg-accent p-8 shadow-sm">
		<h1 class="mb-6 text-center text-2xl font-bold text-gray-800">Nouveau mot de passe</h1>

		<form
			method="POST"
			use:enhance={() => {
				isSubmitting = true;
				return async ({ result, update }) => {
					isSubmitting = false;
					await update();
				};
			}}
			class="space-y-5"
		>
			{#if form?.error}
				<div class="alert rounded-xl py-3 text-xs font-semibold alert-error shadow-sm">
					<Icon icon="material-symbols:error-outline" width="18" />
					<span>{form.error}</span>
				</div>
			{/if}

			<div class="form-control w-full">
				<label
					class="label text-xs font-bold tracking-wider text-gray-500 uppercase"
					for="password"
				>
					Nouveau mot de passe
				</label>
				<div class="relative">
					<input
						type={showPassword ? 'text' : 'password'}
						id="password"
						name="password"
						placeholder="********"
						required
						bind:value={password}
						class="input-bordered input w-full rounded-xl bg-white pr-10 focus:border-primary focus:outline-none"
					/>
					<button
						type="button"
						class="absolute top-1/2 right-3 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none"
						onclick={() => (showPassword = !showPassword)}
					>
						<Icon
							icon={showPassword
								? 'material-symbols:visibility-off-outline-rounded'
								: 'material-symbols:visibility-outline-rounded'}
							width="20"
						/>
					</button>
				</div>
			</div>

			<div class="space-y-3 rounded-xl border border-base-200 bg-white/60 p-4">
				<div class="flex items-center justify-between text-xs font-bold">
					<span class="tracking-wider text-gray-400 uppercase">Sécurité :</span>
					<span class={strengthConfig.textClass}>{strengthConfig.label}</span>
				</div>

				<progress
					class="progress h-2 w-full transition-all duration-300 {strengthConfig.colorClass}"
					value={strengthConfig.value}
					max="100"
				></progress>

				<ul class="space-y-1.5 pt-1 text-xs font-medium">
					<li class="flex items-center gap-2 {hasMinLength ? 'text-[#41C951]' : 'text-gray-400'}">
						<Icon
							icon={hasMinLength
								? 'material-symbols:check-circle-rounded'
								: 'material-symbols:circle-outline'}
							width="16"
						/>
						Au moins 8 caractères ({password.length}/8)
					</li>
					<li class="flex items-center gap-2 {hasUppercase ? 'text-[#41C951]' : 'text-gray-400'}">
						<Icon
							icon={hasUppercase
								? 'material-symbols:check-circle-rounded'
								: 'material-symbols:circle-outline'}
							width="16"
						/>
						Au moins une majuscule (A-Z)
					</li>
					<li class="flex items-center gap-2 {hasNumber ? 'text-[#41C951]' : 'text-gray-400'}">
						<Icon
							icon={hasNumber
								? 'material-symbols:check-circle-rounded'
								: 'material-symbols:circle-outline'}
							width="16"
						/>
						Au moins un chiffre (0-9)
					</li>
					<li class="flex items-center gap-2 {hasSpecial ? 'text-[#41C951]' : 'text-gray-400'}">
						<Icon
							icon={hasSpecial
								? 'material-symbols:check-circle-rounded'
								: 'material-symbols:circle-outline'}
							width="16"
						/>
						Au moins un caractère spécial (@, $, !, #...)
					</li>
				</ul>
			</div>

			<div class="form-control w-full">
				<label
					class="label text-xs font-bold tracking-wider text-gray-500 uppercase"
					for="confirmPassword"
				>
					Confirmer le mot de passe
				</label>
				<div class="relative">
					<input
						type={showConfirmPassword ? 'text' : 'password'}
						id="confirmPassword"
						name="confirmPassword"
						placeholder="********"
						required
						bind:value={confirmPassword}
						class="input-bordered input w-full rounded-xl bg-white pr-16 focus:border-primary focus:outline-none"
					/>
					<div class="absolute top-1/2 right-3 flex -translate-y-1/2 items-center gap-2">
						{#if confirmPassword.length > 0}
							<div class={passwordsMatch ? 'text-[#41C951]' : 'text-error'}>
								<Icon
									icon={passwordsMatch
										? 'material-symbols:check-circle'
										: 'material-symbols:cancel-outline'}
									width="18"
								/>
							</div>
						{/if}
						<button
							type="button"
							class="text-gray-400 hover:text-gray-600 focus:outline-none"
							onclick={() => (showConfirmPassword = !showConfirmPassword)}
						>
							<Icon
								icon={showConfirmPassword
									? 'material-symbols:visibility-off-outline-rounded'
									: 'material-symbols:visibility-outline-rounded'}
								width="20"
							/>
						</button>
					</div>
				</div>
			</div>

			<button
				type="submit"
				disabled={isFormInvalid || isSubmitting}
				class="btn h-14 w-full rounded-xl text-base font-bold text-white normal-case shadow-sm btn-primary"
			>
				{#if isSubmitting}
					<span class="loading loading-sm loading-spinner"></span>
				{:else}
					Enregistrer le mot de passe
				{/if}
			</button>
		</form>
	</div>
</div>
