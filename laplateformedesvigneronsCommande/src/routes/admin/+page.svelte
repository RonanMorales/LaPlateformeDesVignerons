<script>
	import Icon from '@iconify/svelte';

	const menuItems = [
		{
			title: 'Historique Recherches',
			icon: 'material-symbols:history',
			href: '/admin/historique-recherches',
			color: 'bg-blue-50 text-blue-700'
		},
		{
			title: 'Gestion Clients',
			icon: 'mdi:users',
			href: '/admin/clients',
			color: 'bg-green-50 text-green-700'
		},
		{
			title: 'Gestion Commandes',
			icon: 'lets-icons:order-light',
			href: '/admin/commandes',
			color: 'bg-purple-50 text-purple-700'
		},
		{
			title: 'Catalogue Produits',
			icon: 'carbon:bottles-01',
			href: '/admin/catalogue',
			color: 'bg-orange-50 text-orange-700'
		},
		{
			title: 'Import Produits (FTP)',
			icon: 'mdi:file-import',
			href: '/admin/import-produits',
			color: 'bg-amber-50 text-amber-700'
		},
		{
			title: 'Export Commandes (FTP)',
			icon: 'mdi:file-export',
			href: '/admin/export-commandes',
			color: 'bg-rose-50 text-rose-700'
		},
		{
			title: 'Promotions',
			icon: 'mdi:tag-outline',
			href: '/admin/promotions',
			color: 'bg-emerald-50 text-green-800'
		},
		{
			title: 'Demandes Réassort',
			icon: 'mdi:clock-edit-outline',
			href: '/admin/reassort',
			color: 'bg-cyan-50 text-cyan-700'
		},
		{
			title: 'Gestion Catégories',
			icon: 'mdi:format-list-bulleted',
			href: '/admin/categories',
			color: 'bg-indigo-50 text-indigo-700'
		},
		{
			title: 'Statistiques',
			icon: 'mdi:chart-bar',
			href: '/admin/statistiques',
			color: 'bg-gray-50 text-gray-700'
		}
	];
</script>

<div class="min-h-screen bg-base-200 p-8">
	<div class="mx-auto max-w-6xl">
		<header class="mb-10">
			<h1 class="text-3xl font-bold text-primary">Tableau de Bord Administrateur</h1>
			<p class="mt-2 text-base-content/60">
				Bienvenue sur l'interface de gestion de L'Accord Divin.
			</p>
		</header>

		<div class="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-4">
			{#each menuItems as item}
				<a
					href={item.href}
					class="group flex flex-col items-center justify-center rounded-3xl border-2 border-transparent bg-white p-8 shadow-sm transition-all hover:scale-105 hover:border-primary/20 hover:shadow-xl"
				>
					<div
						class="mb-4 rounded-2xl p-4 transition-colors {item.color} group-hover:bg-primary group-hover:text-white"
					>
						<Icon icon={item.icon} width="48" height="48" />
					</div>
					<span class="text-center text-sm font-bold group-hover:text-primary">
						{item.title}
					</span>
				</a>
			{/each}
		</div>
	</div>
</div>

