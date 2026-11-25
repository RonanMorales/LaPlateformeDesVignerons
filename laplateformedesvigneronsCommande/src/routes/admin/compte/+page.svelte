<script>
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import Input from '$lib/components/Input.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';

	let { data, form } = $props();

	let activeTab = $derived(page.url.searchParams.get('tab') || 'informations');

	let isAdding = $state(false);

	function handleTabChange(tab) {
		const params = new URLSearchParams(page.url.searchParams);
		params.set('tab', tab);
		goto(`?${params.toString()}`, { noScroll: true, replaceState: true });
	}
</script>

<div class="flex min-h-screen bg-accent font-sans">
	<div class="drawer lg:drawer-open">
		<input id="my-drawer-3" type="checkbox" class="drawer-toggle" />
		<div class="drawer-content">
			<main class="flex-1 p-8">
				{#if activeTab === 'informations'}
					<div class="mb-12 w-full rounded-xl bg-secondary px-6 py-3">
						<h2 class="text-xl font-bold">Mes informations</h2>
					</div>

					<div class="mx-auto max-w-md">
						<form method="POST" action="?/updatePassword" use:enhance novalidate class="space-y-6">
							{#if form?.success || form?.resetSent}
								<div class="alert text-sm alert-[#41C951] shadow-sm">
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
									class="btn h-14 w-full rounded-2xl text-lg normal-case shadow-md transition-all btn-primary hover:opacity-90"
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
				{/if}
			</main>
			<label for="my-drawer-3" class="drawer-button btn lg:hidden"> Open drawer </label>
		</div>
		<div class="drawer-side z-50">
			<label for="my-drawer-3" aria-label="close sidebar" class="drawer-overlay"></label>
			<ul class="menu min-h-full w-80 gap-2 bg-secondary p-4">
				<li>
					<button
						onclick={() => handleTabChange('informations')}
						class="flex items-center gap-4 rounded-xl px-4 py-4 transition-colors hover:bg-base-300
                {activeTab === 'informations' ? 'bg-accent shadow-sm' : ''}"
					>
						<Icon icon="iconoir:user" width="30" height="30" />
						<span class="font-medium">Mes informations</span>
					</button>
				</li>
				<li>
					<form method="POST" action="/deconnexion" class="contents">
						<button
							type="submit"
							class="flex w-full items-center gap-4 rounded-xl px-4 py-4 text-error transition-colors hover:bg-red-50"
						>
							<Icon icon="mdi:logout" width="30" height="30" />
							<span class="font-medium">Se déconnecter</span>
						</button>
					</form>
				</li>
			</ul>
		</div>
	</div>
</div>
