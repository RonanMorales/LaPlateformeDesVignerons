<script>
	import Icon from '@iconify/svelte';
</script>

<div class="min-h-screen bg-accent font-sans text-base-content">
	<div class="mx-auto max-w-4xl p-8">
		<div class="mb-12 w-full rounded-xl bg-secondary px-6 py-4">
			<h1 class="text-2xl font-bold">Gestion des Cookies</h1>
		</div>

		<div class="space-y-8 rounded-2xl bg-white p-8 leading-relaxed text-gray-700 shadow-sm">
			<p>
				Lors de votre navigation sur "La Plateforme des Vignerons", des cookies peuvent être déposés
				sur votre terminal (ordinateur, tablette, mobile).
			</p>

			<section>
				<h2 class="mb-4 text-xl font-bold text-primary">1. Qu'est-ce qu'un cookie ?</h2>
				<p>
					Un cookie est un petit fichier texte déposé sur votre appareil lors de la visite d'un
					site. Il permet au site de mémoriser vos actions et préférences (telles que la connexion,
					le panier d'achat) pendant une durée donnée.
				</p>
			</section>

			<section>
				<h2 class="mb-4 text-xl font-bold text-primary">2. Les cookies que nous utilisons</h2>

				<div class="bg-base-50 mb-6 rounded-lg border border-base-200 p-6">
					<div class="mb-2 flex items-center gap-2">
						<Icon icon="mdi:check-circle" class="text-[#41C951]" width="24" />
						<h3 class="text-lg font-bold text-black">
							Cookies strictement nécessaires (Techniques)
						</h3>
					</div>
					<p class="mb-4 text-sm">
						Ces cookies sont indispensables au bon fonctionnement du site. Ils ne peuvent pas être
						désactivés sous peine de ne plus pouvoir utiliser le site normalement.
					</p>
					<ul class="list-inside list-disc pl-2 text-sm">
						<li>
							<strong>session</strong> : Permet de maintenir votre connexion à votre compte client sécurisé.
						</li>
					</ul>
				</div>

				<!-- <div class="bg-base-50 rounded-lg border border-base-200 p-6">
					<div class="mb-2 flex items-center gap-2">
						<Icon icon="mdi:chart-bar" class="text-info" width="24" />
						<h3 class="text-lg font-bold text-black">
							Cookies analytiques (Statistiques)
						</h3>
					</div>
					<p class="mb-4 text-sm">
						Ces cookies nous permettent de connaître l'utilisation et les performances de notre
						site, d'établir des statistiques, des volumes de fréquentation et d'utilisation afin
						d'améliorer l'intérêt et l'ergonomie de nos services.
					</p>
				</div> -->
			</section>

			<!-- <section>
				<h2 class="mb-4 text-xl font-bold text-primary">3. Comment paramétrer vos cookies ?</h2>
				<p class="mb-4">
					En dehors des cookies strictement nécessaires, vous avez le contrôle sur les cookies que
					nous utilisons. Vous pouvez à tout moment modifier vos préférences via votre navigateur :
				</p>
				<ul class="list-inside list-disc space-y-2 pl-4">
					<li>
						<strong>Chrome :</strong> Paramètres > Confidentialité et sécurité > Cookies et autres données
						des sites.
					</li>
					<li>
						<strong>Firefox :</strong> Options > Vie privée et sécurité > Cookies et données de sites.
					</li>
					<li>
						<strong>Safari :</strong> Préférences > Confidentialité > Bloquer tous les cookies.
					</li>
					<li><strong>Edge :</strong> Paramètres > Cookies et autorisations de site.</li>
				</ul>
			</section> -->
		</div>
	</div>
</div>
