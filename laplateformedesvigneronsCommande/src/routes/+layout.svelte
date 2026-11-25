<script>
	import './layout.css';
	import Icon from '@iconify/svelte';
	import { goto } from '$app/navigation';
	import FicheProduitCarte from '$lib/components/FicheProduitCarte.svelte';
	import { afterNavigate } from '$app/navigation';
	import { favorisMap, initFavoris } from '$lib/favorisMemoire.js';
	import { onMount } from 'svelte';
	import Footer from '$lib/components/Footer.svelte';
	import CookieBanner from '$lib/components/CookieBanner.svelte';
	import { page } from '$app/stores';

	let { data, children } = $props();

	let isAdminPage = $derived($page.url.pathname.startsWith('/admin'));

	let y = $state(0);
	let lastY = $state(0);
	let isVisible = $state(true);
	let isAtTop = $derived(y < 50);

	let searchTerm = $state('');
	let quickResults = $state([]);
	let isSearchOpen = $state(false);

	let showLoginToast = $state(false);
    let loginToastMessage = $state('');
    let hasShownLoginToast = false;

	$effect(() => {
		if ($page.url.searchParams.get('login') === 'success' && !hasShownLoginToast) {
            hasShownLoginToast = true; 
			
            const emailPart = data.user?.email ? data.user.email.split('@')[0] : '';
            const prenom = emailPart.charAt(0).toUpperCase() + emailPart.slice(1);
            
            loginToastMessage = prenom ? `Ravi de vous revoir, ${prenom} !` : "Connexion réussie !";
            showLoginToast = true;

            const urlClean = new URL($page.url);
            urlClean.searchParams.delete('login');
            goto(urlClean.pathname + urlClean.search, { replaceState: true, keepFocus: true, noScroll: true });

            setTimeout(() => {
                showLoginToast = false;
            }, 4000);
        }
	});

	afterNavigate(() => {
		isSearchOpen = false;
		searchTerm = '';
		quickResults = [];
	});

	async function searchLive() {
		if (searchTerm.length > 1) {
			const res = await fetch(`/api/recherche?q=${encodeURIComponent(searchTerm)}`);
			quickResults = await res.json();

			initFavoris(quickResults);

			isSearchOpen = true;
		} else {
			quickResults = [];
			isSearchOpen = false;
		}
	}

	function executeSearch() {
		if (searchTerm.trim()) {
			fetch(`/api/recherche?q=${encodeURIComponent(searchTerm)}&save=true`);

			goto(`/recherche?q=${encodeURIComponent(searchTerm)}`);
			isSearchOpen = false;
			searchTerm = '';
		}
	}

	function handleScroll() {
		if (isSearchOpen) return;

		const currentY = window.scrollY;
		if (currentY < lastY || currentY < 50) {
			isVisible = true;
		} else if (currentY > lastY && currentY > 100) {
			isVisible = false;
		}
		lastY = currentY;
		y = currentY;
	}

	onMount(() => {
		const handleClose = () => {
			isSearchOpen = false;
			searchTerm = '';
		};
		window.addEventListener('closeSearchLive', handleClose);
		return () => window.removeEventListener('closeSearchLive', handleClose);
	});
</script>

<svelte:window onscroll={handleScroll} />

<svelte:head>
	<meta name="viewport" content="width=device-width, initial-scale=1.0" />
	<link rel="icon" type="image/png" sizes="192x192" href="/favicon.png" />
	<link rel="apple-touch-icon" sizes="180x180" href="/favicon.png" />
	<title>La Plateforme des Vignerons</title>
	<meta name="google-site-verification" content="rMgC5pUYIBzPqPLEL8hMyyESM1hSKOrq9dRFuGGb4h8" />
</svelte:head>

<div class="flex min-h-screen flex-col">
	{#if showLoginToast}
		<div class="toast toast-center toast-top z-[100] mt-24">
			<div
				class="animate-in slide-in-from-top-4 fade-in alert flex items-center gap-2 rounded-2xl border-none px-6 py-4 bg-[#41C951] alert-[#41C951] text-white shadow-xl duration-500"
			>
				<Icon icon="mdi:hand-wave-outline" width="24" />
				<span class="text-sm font-bold md:text-base">{loginToastMessage}</span>
			</div>
		</div>
	{/if}

	{#if !isAdminPage}
		<header
			class="fixed top-0 z-50 flex w-full flex-col items-center justify-between gap-3 bg-white p-3 px-4 shadow-sm transition-transform duration-300 md:flex-row md:gap-0 md:p-4 md:px-8
        {isSearchOpen ? 'translate-y-0' : isVisible ? 'translate-y-0' : '-translate-y-full'}
        {!isAtTop ? 'bg-white/95 backdrop-blur-md' : 'bg-white'}"
		>
			<div
				class="relative z-10 flex w-full items-center justify-between gap-4 md:w-auto md:justify-start"
			>
				<a href="/">
					<img
						src="/image/logo-la-plateforme-des-vignerons-transparent.png"
						alt="Logo"
						class="h-auto w-28 md:w-40"
					/>
				</a>
				<a
					href="https://www.laplateformedesvignerons.com/"
					target="_blank"
					class="hover:text-primary-focus ml-4 hidden max-w-xs truncate text-xs font-medium text-primary transition-colors md:max-w-none md:text-sm lg:inline-block"
					>En savoir plus sur "La Plateforme des vignerons"</a
				>
			</div>

			<div class="relative z-100 w-full px-0 md:flex-1 md:px-8">
				<div
					class="join mx-auto flex w-full max-w-2xl overflow-hidden rounded-2xl border-2 border-transparent bg-base-200 transition-all focus-within:border-primary"
				>
					<input
						type="text"
						bind:value={searchTerm}
						oninput={searchLive}
						onkeydown={(e) => e.key === 'Enter' && executeSearch()}
						placeholder="Rechercher..."
						class="input join-item h-9 w-full border-none bg-transparent text-sm focus:outline-none md:h-12 md:text-base"
					/>
					<button
						onclick={executeSearch}
						class="px-4 text-base-content/50 transition-colors hover:text-primary"
					>
						<Icon icon="material-symbols:search-rounded" width="20" height="20" />
					</button>
				</div>
			</div>

			<nav
				class="relative z-10 mt-1 flex w-full flex-none justify-around gap-4 border-t pt-2 text-xs font-medium text-base-content sm:gap-6 md:mt-0 md:w-auto md:justify-end md:gap-12 md:border-none md:pt-0 md:text-base"
			>
				<a
					href="/compte"
					class="flex flex-col items-center gap-0.5 transition-colors hover:text-primary md:gap-1"
				>
					<Icon icon="iconoir:user" class="h-6 w-6 md:h-9 md:w-9" />
					<span class="text-[10px] font-semibold md:text-xs">Mon compte</span>
				</a>
				<a
					href="/favoris"
					class="flex flex-col items-center gap-0.5 transition-colors hover:text-primary md:gap-1"
				>
					<Icon icon="mdi:book-favorite-outline" class="h-6 w-6 md:h-9 md:w-9" />
					<span class="text-[10px] font-semibold md:text-xs">Mes favoris</span>
				</a>
				<a
					href="/panier"
					class="relative flex flex-col items-center gap-0.5 transition-colors hover:text-primary md:gap-1"
				>
					<Icon icon="f7:cart" class="h-6 w-6 md:h-9 md:w-9" />
					{#if data.cartCount > 0}
						<span
							class="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-white md:h-5 md:w-5 md:text-[10px]"
						>
							{data.cartCount}
						</span>
					{/if}
					<span class="text-[10px] font-semibold md:text-xs">Mon panier</span>
				</a>
			</nav>

			{#if isSearchOpen && quickResults.length > 0}
				<div
					class="absolute top-full left-1/2 z-90 mt-4 w-[95vw] max-w-7xl -translate-x-1/2 overflow-hidden rounded-3xl border border-base-200 bg-white shadow-2xl"
				>
					<div
						class="grid max-h-[60vh] grid-cols-1 gap-4 overflow-y-auto p-4 sm:grid-cols-2 md:p-8 lg:grid-cols-3"
					>
						{#each quickResults as item}
							<div class="h-full">
								<FicheProduitCarte produit={item} />
							</div>
						{/each}
					</div>
					<div class="bg-base-50 flex justify-center border-t border-base-100 p-4">
						<button
							class="btn rounded-xl px-8 btn-sm btn-primary md:btn-md"
							onclick={executeSearch}
						>
							Voir tous les résultats
						</button>
					</div>
				</div>
			{/if}

			{#if isSearchOpen && quickResults.length > 0}
				<button
					class="fixed inset-0 z-80 h-screen w-screen cursor-default backdrop-blur-[2px]"
					onclick={() => (isSearchOpen = false)}
					aria-label="Fermer la recherche"
				></button>
			{/if}
		</header>
	{/if}

	<main class="w-full flex-1 pt-56 md:pt-26">
		{@render children()}
	</main>

	{#if !isAdminPage}
		<footer class="flex-none">
			<Footer />
		</footer>
	{/if}
</div>
