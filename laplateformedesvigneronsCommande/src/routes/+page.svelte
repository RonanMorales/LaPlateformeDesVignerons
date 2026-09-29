<script>
	import Icon from '@iconify/svelte';
	import ProductCard from '$lib/components/FicheProduitCarte.svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { favorisMap, initFavoris } from '$lib/favorisMemoire.js';
	import { tick } from 'svelte';

	let { data } = $props();
	let selectedCats = $state([]);
	let minPrice = $state(0);
	let maxPrice = $state(180);
	let afficherFiltresMobile = $state(false);

	let incCarousel = $state();
	let nouvCarousel = $state();
	let promoCarousel = $state();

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
		initFavoris([
			...data.incontournables,
			...data.nouveautes,
			...data.promotions,
			...data.catalogue
		]);
	});

	afterNavigate(async (nav) => {
		await tick();
		const catalogue = document.getElementById('catalogue');
		if (
			catalogue &&
			nav.from?.url.pathname === '/' &&
			nav.to?.url.pathname === '/' &&
			nav.to?.url.search !== nav.from?.url.search
		) {
			catalogue.scrollIntoView({ behavior: 'smooth', block: 'start' });
			const forceHideMenu = () => {
				window.scrollBy({ top: 1, behavior: 'instant' });
			};
			window.addEventListener('scrollend', forceHideMenu, { once: true });
			setTimeout(forceHideMenu, 1200);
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

	const scrollNext = (el) => {
		if (el) {
			const firstItem = el.querySelector('.carousel-item');
			const scrollAmount = firstItem ? firstItem.clientWidth + 24 : el.clientWidth;
			el.scrollBy({ left: scrollAmount, behavior: 'smooth' });
		}
	};

	const scrollPrev = (el) => {
		if (el) {
			const firstItem = el.querySelector('.carousel-item');
			const scrollAmount = firstItem ? firstItem.clientWidth + 24 : el.clientWidth;
			el.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
		}
	};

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
		} else {
			params.delete('categories');
		}

		const bMin = data.priceBounds?.min ?? 0;
		const bMax = data.priceBounds?.max ?? 180;

		if (minPrice === bMin && maxPrice === bMax && cleanCats.length === 0) {
			params.delete('minPrice');
			params.delete('maxPrice');
		} else {
			params.set('minPrice', minPrice.toString());
			params.set('maxPrice', maxPrice.toString());
		}
		params.delete('p');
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

	function clearAllFilters() {
		selectedCats = [];
		const params = new URLSearchParams(page.url.searchParams);
		params.delete('categories');
		params.delete('minPrice');
		params.delete('maxPrice');
		params.delete('p');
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
	<title>Achat de vin pour professionnels | La Plateforme des Vignerons</title>
	<meta name="robots" content="index, follow" />
	<meta
		name="description"
		content="Commandez directement auprès des vignerons français. Une plateforme dédiée aux cavistes, restaurants, bars à vin et professionnels du CHR."
	/>
	<link rel="canonical" href="https://www.commande.laplateformedesvignerons.com/" />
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

<div class="min-h-screen w-full bg-accent font-sans text-base-content">
	<h1 class="sr-only">Achat de vin pour professionnels</h1>
	<section class="w-full bg-primary py-6 md:py-10">
		<div
			class="mx-auto flex max-w-7xl flex-col items-center justify-center gap-4 px-4 sm:flex-row sm:gap-10"
		>
			<a
				href="/compte?tab=commandes"
				class="flex w-full items-center justify-center gap-2 rounded-xl bg-accent p-4 text-center text-black shadow-lg transition-transform hover:scale-105 sm:w-48 sm:flex-col"
			>
				<Icon icon="lets-icons:order-light" width="28" height="28" />
				<span class="text-xs font-medium md:text-sm">Mes commandes</span>
			</a>
			<a
				href="/compte?tab=produits"
				class="flex w-full items-center justify-center gap-2 rounded-xl bg-accent p-4 text-center text-black shadow-lg transition-transform hover:scale-105 sm:w-48 sm:flex-col"
			>
				<Icon icon="carbon:bottles-01" width="28" height="28" />
				<span class="text-xs font-medium md:text-sm">Mes fiches achetées</span>
			</a>
			<a
				href="/contact"
				class="flex w-full items-center justify-center gap-2 rounded-xl bg-accent p-4 text-center text-black shadow-lg transition-transform hover:scale-105 sm:w-48 sm:flex-col"
			>
				<Icon icon="material-symbols:contact-phone" width="28" height="28" />
				<span class="text-xs font-medium md:text-sm">Nous contacter</span>
			</a>
		</div>
	</section>

	<div class="mx-auto p-4 md:py-10">
		<div class="flex w-full flex-col items-start gap-6 lg:flex-row lg:gap-10">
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
								<Icon icon="material-symbols:filter-alt-outline" class="text-primary" /> Filtres du catalogue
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
							class="btn w-full gap-2 rounded-xl bg-white font-bold shadow-sm btn-outline btn-sm btn-error"
						>
							<Icon icon="mdi:filter-remove-outline" width="16" />
							Effacer les filtres
						</button>
					{/if}

					{#each categoryTree as root}
						<div class="collapse-arrow collapse rounded-xl border border-primary bg-base-100">
							<input type="checkbox" />
							<div
								class="collapse-title min-h-0 py-3 text-xs font-bold tracking-widest uppercase md:text-sm"
							>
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
						<div class="w-full rounded-xl border border-base-200 bg-white p-4 shadow-none">
							<h3
								class="mb-3 flex items-center gap-2 text-xs font-bold tracking-wider text-gray-700 uppercase md:text-sm"
							>
								<Icon icon="mdi:currency-eur" width="16" /> Filtrer par Prix
							</h3>
							<div class="space-y-4">
								<div>
									<label
										class="mb-1 flex justify-between text-xs font-semibold text-gray-500"
										for="minPriceRange"
									>
										<span>Prix Minimum :</span>
										<span class="text-xs font-bold text-primary">{minPrice} €</span>
									</label>
									<input
										id="minPriceRange"
										type="range"
										min={data.priceBounds.min}
										max={data.priceBounds.max}
										bind:value={minPrice}
										onchange={applyFilters}
										class="range range-primary range-xs"
									/>
								</div>
								<div>
									<label
										class="mb-1 flex justify-between text-xs font-semibold text-gray-500"
										for="maxPriceRange"
									>
										<span>Prix Maximum :</span>
										<span class="text-xs font-bold text-primary">{maxPrice} €</span>
									</label>
									<input
										id="maxPriceRange"
										type="range"
										min={data.priceBounds.min}
										max={data.priceBounds.max}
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
							Voir les bouteilles
						</button>
					{/if}
				</div>
			</aside>

			<div class="w-full min-w-0 flex-1">
				{#if data.promotions && data.promotions.length > 0}
					<section class="relative mb-12 w-full md:mb-16">
						<div class="mb-4 flex items-center justify-between">
							<h2 class="text-xl font-bold md:text-2xl">En promotion</h2>
							<a
								href="/recherche?filter=promotions"
								class="btn gap-1 rounded-xl btn-outline btn-xs btn-primary sm:btn-sm"
							>
								Voir tout <Icon icon="mdi:arrow-right" width="14" />
							</a>
						</div>
						<div class="relative w-full">
							<button
								onclick={() => scrollPrev(promoCarousel)}
								class="btn absolute top-1/2 -left-4 z-30 hidden btn-circle -translate-y-1/2 border border-secondary bg-accent text-primary shadow-md transition-all btn-md hover:bg-primary hover:text-white md:flex"
								aria-label="Précédent"
							>
								<Icon icon="mdi:chevron-left" width="32" />
							</button>
							<div
								bind:this={promoCarousel}
								class="carousel w-full snap-x gap-4 overflow-x-auto scroll-smooth pb-4 md:gap-6"
							>
								{#each data.promotions as produit}
									<div
										class="carousel-item w-4/5 flex-none snap-start sm:w-1/2 md:w-[calc((100%-3rem)/3)]"
									>
										<ProductCard {produit} />
									</div>
								{/each}
							</div>
							<button
								onclick={() => scrollNext(promoCarousel)}
								class="btn absolute top-1/2 -right-4 z-30 hidden btn-circle -translate-y-1/2 border border-secondary bg-accent text-primary shadow-md transition-all btn-md hover:bg-primary hover:text-white md:flex"
								aria-label="Suivant"
							>
								<Icon icon="mdi:chevron-right" width="32" />
							</button>
						</div>
					</section>
				{/if}

				{#if data.incontournables && data.incontournables.length > 0}
					<section class="relative mb-12 w-full md:mb-16">
						<div class="mb-4 flex items-center justify-between">
							<h2 class="text-xl font-bold md:text-2xl">Les incontournables</h2>
							<a
								href="/recherche?filter=incontournables"
								class="btn gap-1 rounded-xl btn-outline btn-xs btn-primary sm:btn-sm"
							>
								Voir tout <Icon icon="mdi:arrow-right" width="14" />
							</a>
						</div>
						<div class="relative w-full">
							<button
								onclick={() => scrollPrev(incCarousel)}
								class="btn absolute top-1/2 -left-4 z-30 hidden btn-circle -translate-y-1/2 border border-secondary bg-accent text-primary shadow-md transition-all btn-md hover:bg-primary hover:text-white md:flex"
								aria-label="Précédent"
							>
								<Icon icon="mdi:chevron-left" width="32" />
							</button>
							<div
								bind:this={incCarousel}
								class="carousel w-full snap-x gap-4 overflow-x-auto scroll-smooth pb-4 md:gap-6"
							>
								{#each data.incontournables as produit}
									<div
										class="carousel-item w-4/5 flex-none snap-start sm:w-1/2 md:w-[calc((100%-3rem)/3)]"
									>
										<ProductCard {produit} />
									</div>
								{/each}
							</div>
							<button
								onclick={() => scrollNext(incCarousel)}
								class="btn absolute top-1/2 -right-4 z-30 hidden btn-circle -translate-y-1/2 border border-secondary bg-accent text-primary shadow-md transition-all btn-md hover:bg-primary hover:text-white md:flex"
								aria-label="Suivant"
							>
								<Icon icon="mdi:chevron-right" width="32" />
							</button>
						</div>
					</section>
				{/if}

				{#if data.nouveautes && data.nouveautes.length > 0}
					<section class="relative mb-12 w-full md:mb-16">
						<div class="mb-4 flex items-center justify-between">
							<h2 class="text-xl font-bold md:text-2xl">Les nouveautés</h2>
							<a
								href="/recherche?filter=nouveautes"
								class="btn gap-1 rounded-xl btn-outline btn-xs btn-primary sm:btn-sm"
							>
								Voir tout <Icon icon="mdi:arrow-right" width="14" />
							</a>
						</div>
						<div class="relative w-full">
							<button
								onclick={() => scrollPrev(nouvCarousel)}
								class="btn absolute top-1/2 -left-4 z-30 hidden btn-circle -translate-y-1/2 border border-secondary bg-accent text-primary shadow-md transition-all btn-md hover:bg-primary hover:text-white md:flex"
								aria-label="Précédent"
							>
								<Icon icon="mdi:chevron-left" width="32" />
							</button>
							<div
								bind:this={nouvCarousel}
								class="carousel w-full snap-x gap-4 overflow-x-auto scroll-smooth pb-4 md:gap-6"
							>
								{#each data.nouveautes as produit}
									<div
										class="carousel-item w-4/5 flex-none snap-start sm:w-1/2 md:w-[calc((100%-3rem)/3)]"
									>
										<ProductCard {produit} />
									</div>
								{/each}
							</div>
							<button
								onclick={() => scrollNext(nouvCarousel)}
								class="btn absolute top-1/2 -right-4 z-30 hidden btn-circle -translate-y-1/2 border border-secondary bg-accent text-primary shadow-md transition-all btn-md hover:bg-primary hover:text-white md:flex"
								aria-label="Suivant"
							>
								<Icon icon="mdi:chevron-right" width="32" />
							</button>
						</div>
					</section>
				{/if}

				<div
					class="m-4 mx-0 mb-6 flex w-full items-center gap-4 rounded-xl bg-primary p-4 text-white shadow-inner md:mb-16"
				>
					<Icon icon="mdi:tag-outline" class="flex-shrink-0" width="20" />
					<p class="text-xs md:text-sm">
						Les tarifs dégressifs s'appliquent lors de commande de plus de <strong
							>36 bouteilles au total</strong
						>
						<span class="block opacity-70 sm:inline"
							>(hors partie épicerie, bières/cidres et softs)</span
						>
					</p>
				</div>

				<section id="catalogue" class="mt-6 w-full">
					<h2 class="mb-6 text-2xl font-bold md:text-3xl">Notre catalogue</h2>
					{#if data.catalogue.length > 0}
						<div class="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 xl:grid-cols-3">
							{#each data.catalogue as p}
								<ProductCard produit={p} />
							{/each}
						</div>
						<div class="mt-8 flex justify-center">
							<div
								class="join overflow-hidden rounded-2xl border border-base-200 bg-white shadow-sm"
							>
								<button
									class="btn join-item border-none bg-white transition-all duration-300 btn-sm hover:bg-primary hover:text-white disabled:bg-base-100 disabled:text-base-content/20 md:btn-md"
									disabled={data.pagination.currentPage === 1}
									data-sveltekit-noscroll
									onclick={() => goToPage(data.pagination.currentPage - 1)}
									aria-label="Précédent"
								>
									<Icon icon="mdi:chevron-left" width="20" />
								</button>
								<div
									class="join-item flex items-center border-x border-base-100 bg-white px-4 text-xs font-bold md:px-8 md:text-sm"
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
									<Icon icon="mdi:chevron-right" width="20" />
								</button>
							</div>
						</div>
						<p class="mt-2 text-center text-[11px] text-gray-400 italic sm:text-left">
							{data.pagination.totalItems} produits trouvés
						</p>
					{:else}
						<div
							class="rounded-3xl border-2 border-dashed border-base-300 bg-base-200 py-12 text-center"
						>
							<Icon icon="mdi:magnify-close" width="48" class="mx-auto mb-3 text-gray-400" />
							<h3 class="text-lg font-bold text-gray-500">Aucun résultat trouvé</h3>
							<p class="mt-1 px-4 text-xs text-gray-400">
								Ajustez vos catégories ou le prix maximum pour voir plus de produits.
							</p>
							<button class="btn mt-6 rounded-xl btn-sm btn-primary" onclick={clearAllFilters}>
								Effacer les filtres
							</button>
						</div>
					{/if}
				</section>
			</div>
		</div>
	</div>

	<section class="w-full bg-secondary py-10">
		<div class="mx-auto max-w-6xl px-4">
			<h2 class="mb-8 text-center text-xl font-bold text-black lg:ml-20 lg:text-left">
				Nos services
			</h2>
			<div class="grid grid-cols-1 gap-8 md:grid-cols-3">
				<div class="flex flex-col items-center text-center transition-transform hover:scale-105">
					<a
						href="https://laccorddivin.fr/formation-vin-oenologie-sommellerie/"
						target="_blank"
						class="group flex h-full flex-col items-center justify-center text-center"
					>
						<div
							class="mb-4 flex h-32 w-32 items-center justify-center rounded-full bg-white shadow-sm"
						>
							<Icon icon="ph:presentation-chart-bold" class="h-16 w-16 text-primary" />
						</div>
						<p class="max-w-45 text-base font-bold text-gray-800">Formation sur les cuvées</p>
					</a>
				</div>
				<div class="flex flex-col items-center text-center transition-transform hover:scale-105">
					<div
						class="mb-4 flex h-32 w-32 items-center justify-center rounded-full bg-white shadow-sm"
					>
						<Icon icon="iconoir:delivery-truck" class="h-20 w-20 text-primary" />
					</div>
					<p class="max-w-50 text-base font-bold text-gray-800">
						Livraison en 24/48 h Partout en France
					</p>
				</div>
				<div class="flex flex-col items-center text-center transition-transform hover:scale-105">
					<div
						class="mb-4 flex h-32 w-32 items-center justify-center rounded-full bg-white shadow-sm"
					>
						<Icon icon="ph:wine-bold" class="h-16 w-16 text-primary" />
					</div>
					<p class="max-w-[180px] text-base font-bold text-gray-800">
						400 références vins & spiritueux
					</p>
				</div>
			</div>
		</div>
	</section>
</div>
