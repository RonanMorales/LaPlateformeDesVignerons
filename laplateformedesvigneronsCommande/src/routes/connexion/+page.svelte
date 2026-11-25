<script>
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import Input from '$lib/components/Input.svelte';
	import { page } from '$app/state';

	let { data, form } = $props();

	let emailValue = $state('');

	let resetSubmitBtn = $state();

	let isEmailValid = $derived(emailValue.includes('@') && emailValue.includes('.'));
</script>

<svelte:head>
	<meta name="robots" content="noindex, follow" />
</svelte:head>

<div class="flex min-h-screen flex-col bg-base-200 font-sans">
	<main class="flex flex-1 items-center justify-center p-4">
		<div class="card w-full max-w-[500px] rounded-[20px] bg-accent p-12 shadow-sm">
			<h1 class="mb-12 text-center text-3xl font-bold text-base-content">Se connecter</h1>

			<form method="POST" action="?/login" novalidate use:enhance class="space-y-8">
				<input
					type="hidden"
					name="redirectTo"
					value={page.url.searchParams.get('redirectTo') || ''}
				/>
				{#if form?.error && !form?.errors}
					<div class="mb-4 alert py-2 text-sm alert-error">
						<span>{form.error}</span>
					</div>
				{/if}

				{#if form?.resetSent}
					<div class="mb-4 alert text-sm alert-[#41C951]">
						<Icon icon="mdi:check-circle" width="20" />
						<span>Lien de réinitialisation envoyé !</span>
					</div>
				{/if}

				<Input
					type="email"
					label="Email"
					labelFor="email"
					name="email"
					placeholder="Votre email"
					bind:value={emailValue}
					error={form?.errors?.email}
					required
				/>

				<div class="space-y-1">
					<Input
						type="password"
						label="Mot de passe"
						labelFor="password"
						name="password"
						placeholder="Votre mot de passe"
						error={form?.errors?.password}
						required
					/>

					<div class="flex flex-col text-left">
						<button
							type="button"
							onclick={() => resetSubmitBtn?.click()}
							class="mt-4 inline-block w-fit cursor-pointer border-none bg-transparent p-0 text-xs font-bold text-primary underline disabled:opacity-50"
						>
							Mot de passe oublié
						</button>

						{#if emailValue && !isEmailValid}
							<span class="mt-2 text-[10px] text-error italic">
								Saisissez un email valide pour la réinitialisation.
							</span>
						{/if}
					</div>
				</div>

				<div class="pt-4">
					<button
						type="submit"
						class="btn h-14 w-full rounded-xl text-lg font-bold normal-case btn-primary hover:opacity-90"
					>
						Continuer
					</button>
				</div>

				<p class="text-center text-sm text-base-content">
					Vous n'avez pas de compte ?
					<a href="/demande-inscription" class="font-bold underline">Inscription</a>
				</p>

				<button
					type="submit"
					formaction="?/requestReset"
					formnovalidate
					class="hidden"
					bind:this={resetSubmitBtn}
				></button>
			</form>
		</div>
	</main>
</div>
