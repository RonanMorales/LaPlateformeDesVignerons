<script>
	import Icon from '@iconify/svelte';
	import ProductCard from '$lib/components/FicheProduitCarte.svelte';
	import { page } from '$app/state';
	import { goto, afterNavigate } from '$app/navigation';
	import { initFavoris } from '$lib/favorisMemoire.js';
	import { tick } from 'svelte';

	let { data } = $props();

	let selectedCats = $state([]);
	let minPrice = $state(0);
	let maxPrice = $state(180);
	let afficherFiltresMobile = $state(false);

	let y = $state(0);
	let lastY = $state(0);
	let showMobileBar = $state(true);

	$effect(() => {
		if (y > lastY && y > 50) {
			showMobileBar = false;
		} else if (y < lastY) {
			showMobileBar = true;
		}
		lastY = y;
	});

	$effect(() => {
		selectedCats = page.url.searchParams.get('categories')?.split(',').filter(Boolean) || [];

		const bMin = data.priceBounds?.min ?? 0;
		const bMax = data.priceBounds?.max ?? 180;

		let uMin = page.url.searchParams.get('minPrice')
			? Number(page.url.searchParams.get('minPrice'))
			: bMin;
		let uMax = page.url.searchParams.get('maxPrice')
			? Number(page.url.searchParams.get('maxPrice'))
			: bMax;

		minPrice = Math.max(bMin, Math.min(uMin, bMax));
		maxPrice = Math.max(bMin, Math.min(uMax, bMax));
	});

	$effect(() => {
		initFavoris([...data.catalogue]);
	});

	afterNavigate(async (nav) => {
		await tick();
		const catalogue = document.getElementById('catalogue');
		if (
			catalogue &&
			nav.from?.url.pathname === '/recherche' &&
			nav.to?.url.pathname === '/recherche' &&
			nav.to?.url.search !== nav.from?.url.search
		) {
			catalogue.scrollIntoView({ behavior: 'smooth', block: 'start' });
		}
	});

	const categoryTree = $derived.by(() => {
		const roots = data.categories.filter((c) => c.parent_id === null);
		return roots.map((root) => ({
			...root,
			children: data.categories
				.filter((c) => c.parent_id === root.id_categorie)
				.map((child) => ({
					...child,
					children: data.categories.filter((c) => c.parent_id === child.id_categorie)
				}))
		}));
	});

	function applyFilters() {
		const params = new URLSearchParams(page.url.searchParams);

		if (minPrice > maxPrice) {
			const temp = minPrice;
			minPrice = maxPrice;
			maxPrice = temp;
		}

		const cleanCats = selectedCats.filter(Boolean);

		if (cleanCats.length > 0) {
			params.set('categories', cleanCats.join(','));
			params.set('minPrice', minPrice.toString());
			params.set('maxPrice', maxPrice.toString());
		} else {
			params.delete('categories');
			const bMin = data.priceBounds?.min ?? 0;
			const bMax = data.priceBounds?.max ?? 180;
			if (minPrice === bMin && maxPrice === bMax) {
				params.delete('minPrice');
				params.delete('maxPrice');
			} else {
				params.set('minPrice', minPrice.toString());
				params.set('maxPrice', maxPrice.toString());
			}
		}

		params.delete('p');
		goto(`?${params.toString()}`, { keepFocus: true, noScroll: true });
	}

	function clearAllFilters() {
		selectedCats = [];
		const params = new URLSearchParams();
		const currentQuery = page.url.searchParams.get('q');
		if (currentQuery) params.set('q', currentQuery);

		const currentFilter = page.url.searchParams.get('filter');
		if (currentFilter) params.set('filter', currentFilter);
		goto(`?${params.toString()}`, { keepFocus: true, noScroll: true });
	}

	function obtenirIdsDescendants(idParent) {
		let listeIds = [idParent.toString()];
		let fileAttente = [idParent];
		while (fileAttente.length > 0) {
			const idActuel = fileAttente.shift();
			const enfants = data.categories.filter((c) => c.parent_id === idActuel);
			for (const enfant of enfants) {
				listeIds.push(enfant.id_categorie.toString());
				fileAttente.push(enfant.id_categorie);
			}
		}
		return listeIds;
	}

	function toggleCategory(id) {
		const idStr = id.toString();
		let newCats = [];
		if (selectedCats.includes(idStr)) {
			const idsAEliminer = obtenirIdsDescendants(id);
			newCats = selectedCats.filter((c) => !idsAEliminer.includes(c));
		} else {
			newCats = [...selectedCats, idStr];
		}
		selectedCats = newCats;
		const params = new URLSearchParams(page.url.searchParams);
		params.delete('minPrice');
		params.delete('maxPrice');
		params.delete('p');

		const cleanCats = newCats.filter(Boolean);
		if (cleanCats.length > 0) {
			params.set('categories', cleanCats.join(','));
		} else {
			params.delete('categories');
		}
		goto(`?${params.toString()}`, { keepFocus: true, noScroll: true });
	}

	function goToPage(newPage) {
		if (newPage < 1 || newPage > data.pagination.totalPages) return;
		const params = new URLSearchParams(page.url.searchParams);
		params.set('p', newPage.toString());
		goto(`?${params.toString()}`, { keepFocus: true, noScroll: true });
	}
</script>

<svelte:window bind:scrollY={y} />

<svelte:head>
	<meta name="robots" content="noindex, follow" />
</svelte:head>

<div
	class="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 transition-all duration-300 md:hidden {showMobileBar
		? 'translate-y-0 scale-100 opacity-100'
		: 'pointer-events-none translate-y-10 scale-95 opacity-0'}"
>
	<button
		onclick={() => (afficherFiltresMobile = true)}
		class="btn gap-2 rounded-full border-none bg-primary/95 px-5 py-3 text-xs font-bold whitespace-nowrap text-white shadow-2xl backdrop-blur-sm btn-primary sm:text-sm"
	>
		<Icon icon="material-symbols:filter-alt-outline" width="20" />
		Filtrer par Catégories & Prix ({data.pagination.totalItems})
	</button>
</div>

<div class="p-4 font-sans text-base-content md:m-12">
	<div class="mb-6">
		<a
			href="/"
			class="btn gap-2 rounded-xl text-base-content/70 btn-ghost transition-colors btn-sm hover:bg-primary/10 hover:text-primary"
		>
			<Icon icon="material-symbols:arrow-back-rounded" width="20" />
			Retour à l'accueil
		</a>
	</div>

	<div class="mb-6">
		{#if page.url.searchParams.get('filter') === 'promotions'}
			<h1 class="text-2xl font-bold md:text-3xl">Nos Vins en Promotion</h1>
			<p class="mt-1 text-xs text-gray-500 md:text-sm">
				Découvrez toutes nos offres exceptionnelles actuelles.
			</p>
		{:else if page.url.searchParams.get('filter') === 'incontournables'}
			<h1 class="text-2xl font-bold md:text-3xl">Les Incontournables</h1>
			<p class="mt-1 text-xs text-gray-500 md:text-sm">
				Une sélection de nos valeurs sûres et coups de cœur.
			</p>
		{:else if page.url.searchParams.get('filter') === 'nouveautes'}
			<h1 class="text-2xl font-bold md:text-3xl">Les Nouveautés</h1>
			<p class="mt-1 text-xs text-gray-500 md:text-sm">
				Explorez les dernières cuvées ajoutées à notre catalogue.
			</p>
		{:else}
			<h1 class="text-2xl font-bold md:text-3xl">Résultats de recherche</h1>
			{#if page.url.searchParams.get('q')}
				<p class="mt-1 text-xs text-gray-500 md:text-sm">
					Pour : <span class="font-semibold text-primary italic"
						>"{page.url.searchParams.get('q') || ''}"</span
					>
				</p>
			{/if}
		{/if}
	</div>

	<div class="flex flex-col items-start gap-6 lg:flex-row lg:gap-10">
		<aside
			class="z-40 shrink-0 transition-colors duration-300
			{afficherFiltresMobile
				? 'fixed inset-0 block bg-black/40 backdrop-blur-sm lg:relative lg:bg-transparent lg:backdrop-blur-none'
				: 'hidden lg:sticky lg:top-32 lg:block lg:w-64'}"
			onclick={() => (afficherFiltresMobile = false)}
		>
			<div
				class="space-y-4 rounded-2xl border bg-accent p-4 shadow-sm
				{afficherFiltresMobile
					? 'animate-in slide-in-from-bottom absolute right-0 bottom-0 left-0 max-h-[85vh] space-y-4 overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl duration-200 lg:relative lg:max-h-none lg:overflow-visible lg:rounded-2xl lg:bg-accent lg:p-4'
					: ''}"
				onclick={(e) => e.stopPropagation()}
			>
				{#if afficherFiltresMobile}
					<div class="flex items-center justify-between border-b pb-3 lg:hidden">
						<span
							class="flex items-center gap-1 text-xs font-bold tracking-wider text-gray-700 uppercase"
						>
							<Icon icon="material-symbols:filter-alt-outline" class="text-primary" /> Filtres & Options
						</span>
						<button
							type="button"
							class="btn btn-circle btn-ghost btn-sm"
							onclick={() => (afficherFiltresMobile = false)}
						>
							<Icon icon="material-symbols:close-rounded" width="18" />
						</button>
					</div>
				{/if}

				{#if selectedCats.length > 0 || page.url.searchParams.has('minPrice') || page.url.searchParams.has('maxPrice')}
					<button
						onclick={clearAllFilters}
						class="btn w-full gap-2 rounded-xl bg-white font-bold shadow-sm btn-outline btn-sm btn-error hover:text-white"
					>
						<Icon icon="mdi:filter-remove-outline" width="16" />
						Effacer les filtres
					</button>
				{/if}

				{#each categoryTree as root}
					<div
						class="collapse-arrow collapse rounded-xl border border-primary bg-base-100 shadow-none"
					>
						<input type="checkbox" />
						<div class="collapse-title min-h-0 py-3 text-xs font-bold tracking-widest uppercase">
							{root.nom}
						</div>

						<div class="collapse-content space-y-2 pt-1">
							{#each root.children as family}
								<div class="mb-2 border-l-2 pl-3">
									<label class="group flex cursor-pointer items-center gap-2">
										<input
											type="checkbox"
											checked={selectedCats.includes(family.id_categorie.toString())}
											onchange={() => toggleCategory(family.id_categorie)}
											class="checkbox rounded checkbox-xs checkbox-primary"
										/>
										<span
											class="text-xs font-bold transition-colors group-hover:text-primary md:text-sm"
										>
											{family.nom}
										</span>
									</label>

									{#if selectedCats.includes(family.id_categorie.toString()) && family.children.length > 0}
										<div class="mt-1 ml-4 flex flex-col gap-1 transition-all">
											{#each family.children as sub}
												<label class="group/sub flex cursor-pointer items-center gap-2">
													<input
														type="checkbox"
														checked={selectedCats.includes(sub.id_categorie.toString())}
														onchange={() => toggleCategory(sub.id_categorie)}
														class="checkbox rounded checkbox-xs checkbox-primary"
													/>
													<span
														class="text-xs font-bold transition-colors group-hover:text-primary md:text-sm"
													>
														{sub.nom}
													</span>
												</label>
											{/each}
										</div>
									{/if}
								</div>
							{/each}
						</div>
					</div>
				{/each}

				{#if data.user}
					<div class="rounded-xl border border-base-200 bg-white p-4 shadow-none">
						<h3
							class="mb-3 flex items-center gap-2 text-xs font-bold tracking-wider text-gray-700 uppercase"
						>
							<Icon icon="mdi:currency-eur" width="18" /> Filtrer par Prix
						</h3>

						<div class="space-y-4">
							<div>
								<label
									class="mb-1 flex justify-between text-xs font-semibold text-gray-500"
									for="searchMinPrice"
								>
									<span>Prix Min :</span>
									<span class="font-bold text-primary">{minPrice} €</span>
								</label>
								<input
									id="searchMinPrice"
									type="range"
									min={data.priceBounds?.min ?? 0}
									max={data.priceBounds?.max ?? 180}
									bind:value={minPrice}
									onchange={applyFilters}
									class="range range-primary range-xs"
								/>
							</div>

							<div>
								<label
									class="mb-1 flex justify-between text-xs font-semibold text-gray-500"
									for="searchMaxPrice"
								>
									<span>Prix Max :</span>
									<span class="font-bold text-primary">{maxPrice} €</span>
								</label>
								<input
									id="searchMaxPrice"
									type="range"
									min={data.priceBounds?.min ?? 0}
									max={data.priceBounds?.max ?? 180}
									bind:value={maxPrice}
									onchange={applyFilters}
									class="range range-primary range-xs"
								/>
							</div>
						</div>
					</div>
				{/if}

				{#if afficherFiltresMobile}
					<button
						type="button"
						class="btn mt-2 w-full rounded-xl text-xs font-bold text-white btn-primary md:hidden"
						onclick={() => (afficherFiltresMobile = false)}
					>
						Appliquer les filtres
					</button>
				{/if}
			</div>
		</aside>

		<main id="catalogue" class="w-full min-w-0 flex-1">
			{#if data.catalogue.length > 0}
				<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 xl:grid-cols-3">
					{#each data.catalogue as p}
						<ProductCard produit={p} />
					{/each}
				</div>

				<div class="mt-10 flex flex-col items-center justify-center gap-2">
					<div class="join overflow-hidden rounded-2xl border border-base-200 bg-white shadow-sm">
						<button
							class="btn join-item border-none bg-white transition-all duration-300 btn-sm hover:bg-primary hover:text-white disabled:bg-base-100 disabled:text-base-content/20 md:btn-md"
							disabled={data.pagination.currentPage === 1}
							data-sveltekit-noscroll
							onclick={() => goToPage(data.pagination.currentPage - 1)}
							aria-label="Précédent"
						>
							<Icon icon="mdi:chevron-left" width="24" />
						</button>

						<div
							class="join-item flex items-center border-x border-base-100 bg-white px-6 text-xs font-bold md:px-8 md:text-sm"
						>
							<span class="text-primary"
								>Page {data.pagination.currentPage} sur {data.pagination.totalPages}</span
							>
						</div>

						<button
							class="btn join-item border-none bg-white transition-all duration-300 btn-sm hover:bg-primary hover:text-white disabled:bg-base-100 disabled:text-base-content/20 md:btn-md"
							disabled={data.pagination.currentPage === data.pagination.totalPages}
							data-sveltekit-noscroll
							onclick={() => goToPage(data.pagination.currentPage + 1)}
							aria-label="Suivant"
						>
							<Icon icon="mdi:chevron-right" width="24" />
						</button>
					</div>
					<p class="mt-2 text-xs text-gray-400 italic">
						{data.pagination.totalItems} produits correspondants trouvés
					</p>
				</div>
			{:else}
				<div
					class="w-full rounded-3xl border-2 border-dashed border-base-300 bg-base-200 py-16 text-center"
				>
					<Icon icon="mdi:magnify-close" width="64" class="mx-auto mb-4 text-gray-400" />
					<h3 class="text-lg font-bold text-gray-500">
						Aucun produit ne correspond à vos critères
					</h3>
					<p class="mt-1 px-4 text-xs text-gray-400">
						Pour ce filtre particulier, aucun vin ne correspond à l'intervalle sélectionné.
					</p>
					<button class="btn mt-6 rounded-xl btn-sm btn-primary" onclick={clearAllFilters}>
						Réinitialiser la recherche
					</button>
				</div>
			{/if}
		</main>
	</div>
</div>
