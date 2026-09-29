<script>
	import Icon from '@iconify/svelte';
	const currentYear = new Date().getFullYear();
</script>

<footer class="w-full bg-secondary text-base-content">
	<div
		class="mx-auto flex max-w-7xl flex-col flex-wrap justify-between gap-10 p-6 md:flex-row md:gap-20 md:p-10"
	>
		<aside class="w-full max-w-xs md:w-auto">
			<img
				src="/image/logo-la-plateforme-des-vignerons-transparent.png"
				alt="Logo"
				class="mb-4 h-12 w-auto"
			/>
			<p class="text-sm leading-relaxed opacity-70">
				La Plateforme des Vignerons : votre partenaire privilégié pour la distribution de vins et
				spiritueux en direct propriété.
			</p>
			<div class="mt-4 flex gap-4">
				<a
					href="https://www.facebook.com/Laplateformedesvignerons/"
					target="_blank"
					class="transition-colors hover:text-primary"
					aria-label="Facebook"
				>
					<Icon icon="mdi:facebook" width="24" />
				</a>
				<a
					href="https://www.instagram.com/la_plateforme_des_vignerons/"
					target="_blank"
					class="transition-colors hover:text-primary"
					aria-label="Instagram"
				>
					<Icon icon="mdi:instagram" width="24" />
				</a>
			</div>
		</aside>

		<nav class="flex flex-col gap-2">
			<h6 class="footer-title mb-1 text-sm font-bold text-primary opacity-100 md:text-base">
				Navigation
			</h6>
			<a href="/" class="link text-sm link-hover">Accueil</a>
			<a href="/recherche" class="link text-sm link-hover">Catalogue</a>
			<a href="/contact" class="link text-sm link-hover">Contact</a>
		</nav>

		<nav class="flex flex-col gap-2">
			<h6 class="footer-title mb-1 text-sm font-bold text-primary opacity-100 md:text-base">
				Légal & Confidentialité
			</h6>
			<a href="/mentions-legales" class="link text-sm link-hover">Mentions Légales</a>
			<a href="/politique-de-confidentialite" class="link text-sm link-hover"
				>Politique de confidentialité</a
			>
			<a href="/cgv la plateforme des vignerons.pdf" target="_blank" class="link text-sm link-hover"
				>CGV</a
			>
			<a href="/gestion-des-cookies" class="link text-sm link-hover">Gestion des cookies</a>
		</nav>

		<nav class="flex flex-col gap-2">
			<h6 class="footer-title mb-1 text-sm font-bold text-primary opacity-100 md:text-base">
				Contact
			</h6>
			<div class="flex items-center gap-2 text-sm">
				<Icon icon="mdi:phone" class="text-primary" width="18" />
				<span>05 63 58 65 91</span>
			</div>
			<div class="flex items-center gap-2 text-sm">
				<Icon icon="mdi:email" class="text-primary" width="18" />
				<span class="max-w-[260px] truncate" title="contact@laplateformedesvignerons.com"
					>contact@laplateformedesvignerons.com</span
				>
			</div>
		</nav>
	</div>

	<div class="border-t border-base-300 bg-base-200/50 px-6 py-4 md:px-10">
		<div class="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 md:flex-row">
			<p class="text-center text-xs opacity-50 md:text-left">
				&copy; {currentYear} La Plateforme des Vignerons. Tous droits réservés.
			</p>
			<p class="text-center text-[10px] leading-relaxed opacity-40 md:text-right">
				L'abus d'alcool est dangereux pour la santé, à consommer avec modération.
			</p>
		</div>
	</div>
</footer>
