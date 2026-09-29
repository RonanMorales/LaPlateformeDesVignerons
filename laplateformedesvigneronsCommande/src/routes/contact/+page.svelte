<script>
	import Icon from '@iconify/svelte';
</script>

<div class="min-h-screen bg-accent font-sans text-base-content">
	<div class="mx-auto max-w-4xl p-8">
		<div class="mb-12 w-full rounded-xl bg-secondary px-6 py-4">
			<h2 class="text-xl font-bold">Nous contacter</h2>
		</div>

		<div class="mt-8 grid grid-cols-1 gap-12 md:grid-cols-2">
			<div class="space-y-10">
				<div class="flex gap-6 items-start">
					<Icon icon="material-symbols:mail-outline-rounded" width="38" height="38" />
					<div class="flex flex-col">
						<span class="text-sm font-bold tracking-wider text-info uppercase">Email</span>
						<a
							href="mailto:contact@laplateformedesvignerons.com"
							class="text-lg font-medium transition-colors hover:text-primary"
						>
							contact@laplateformedesvignerons.com
						</a>
					</div>
				</div>

				<div class="flex gap-6 items-start">
					<Icon icon="ic:outline-phone" width="38" height="38"/>
					<div class="flex flex-col">
						<span class="text-sm font-bold tracking-wider text-info uppercase">Téléphones</span>
						<a
							href="tel:0762106455"
							class="text-lg font-medium transition-colors hover:text-primary">07 62 10 64 55</a
						>
						<a
							href="tel:0563586591"
							class="text-lg font-medium transition-colors hover:text-primary">05 63 58 65 91</a
						>
					</div>
				</div>

				<div class="flex gap-6 items-start">
					<Icon icon="mdi:address-marker-outline" width="38" height="38" />
					<div class="flex flex-col">
						<span class="text-sm font-bold tracking-wider text-info uppercase">Adresse</span>
						<p class="text-lg leading-snug font-medium">
							Zone des Cauquillous<br />
							157, rue Léonard de Vinci<br />
							81500 Lavaur
						</p>
					</div>
				</div>

				<div class="mt-16 border-t border-base-200 pt-8">
					<p class="text-xl leading-tight font-bold">
						Besoin d'un conseil pour une commande spéciale ?
					</p>
					<p class="text-lg text-gray-600">Nous sommes à votre écoute pour vous guider.</p>
				</div>
			</div>
		</div>
	</div>
</div>
