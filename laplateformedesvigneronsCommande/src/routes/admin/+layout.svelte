<script>
	import '../layout.css';
	import Icon from '@iconify/svelte';

	let { data, children } = $props();

</script>

<svelte:head>
	<link rel="icon" type="image/png" sizes="192x192" href="/favicon.png" />
	<link rel="apple-touch-icon" sizes="180x180" href="/favicon.png" />
	<title>La Plateforme des Vignerons - Admin</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="admin-container">
	<header
		class="fixed top-0 z-50 flex w-full items-center justify-between bg-white p-4 px-8 shadow-sm transition-transform duration-300"
	>
		<div class="relative z-10 flex items-center gap-4">
			<a href="/">
				<img
					src="/image/logo-la-plateforme-des-vignerons-transparent.png"
					alt="Logo"
					class="h-auto w-40"
				/>
			</a>

		</div>


		<nav class="relative z-10 flex flex-none gap-12 text-base font-medium text-base-content">
			<a
				href="/admin/compte"
				class="flex flex-col items-center gap-1 transition-colors hover:text-primary"
			>
				<Icon icon="iconoir:user" width="38" height="38" />
				<span>Mon compte</span>
			</a>
		</nav>
	</header>

	<main class="admin-content">
		{@render children()}
	</main>
</div>
