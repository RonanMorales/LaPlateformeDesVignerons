<script>
	import FicheProduitCarte from '$lib/components/FicheProduitCarte.svelte';
	import Icon from '@iconify/svelte';
	import { page } from '$app/state';
	import { adminCatalogueState } from '$lib/adminCatalogueStore.svelte.js';

	let { data } = $props();

	const nettoyerChaine = (str) =>
		(str || '')
			.toLowerCase()
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '');

	let sousCategoriesCibles = $derived.by(() => {
		if (adminCatalogueState.filtreCategorie === 'tous') return [];

		const idCible = Number(adminCatalogueState.filtreCategorie);
		const listeIds = [idCible];

		const enfants = data.categories.filter((c) => c.parent_id === idCible);
		for (const enfant of enfants) {
			listeIds.push(enfant.id_categorie);

			const petitsEnfants = data.categories.filter((c) => c.parent_id === enfant.id_categorie);
			for (const pe of petitsEnfants) {
				listeIds.push(pe.id_categorie);
			}
		}
		return listeIds;
	});

	let categoriesOrdonnees = $derived.by(() => {
		const result = [];
		const roots = data.categories.filter((c) => c.parent_id === null);

		for (const root of roots) {
			result.push({ id_categorie: root.id_categorie, nom: root.nom });

			const level2 = data.categories.filter((c) => c.parent_id === root.id_categorie);
			for (const l2 of level2) {
				result.push({ id_categorie: l2.id_categorie, nom: `- ${l2.nom}` });

				const level3 = data.categories.filter((c) => c.parent_id === l2.id_categorie);
				for (const l3 of level3) {
					result.push({ id_categorie: l3.id_categorie, nom: `    • ${l3.nom}` });
				}
			}
		}
		return result;
	});

	let produitsFiltrés = $derived(
		data.produits
			.filter((p) => {
				const search = nettoyerChaine(adminCatalogueState.filtreRecherche).trim();
				const matchSearch =
					!search ||
					nettoyerChaine(p.nom).includes(search) ||
					p.numero_produit?.toString().includes(search);

				let matchStock = true;
				if (adminCatalogueState.filtreStock === 'rupture') matchStock = p.quantite <= 0;
				else if (adminCatalogueState.filtreStock === 'faible')
					matchStock = p.quantite > 0 && p.quantite <= 36;
				else if (adminCatalogueState.filtreStock === 'dispo') matchStock = p.quantite > 36;

				let matchStatut = true;
				if (adminCatalogueState.filtreStatut === 'actifs') matchStatut = p.actif === true;
				else if (adminCatalogueState.filtreStatut === 'inactifs') matchStatut = p.actif === false;

				let matchBadge = true;
				if (adminCatalogueState.filtreBadge === 'incontournable')
					matchBadge = p.incontournable === true;
				else if (adminCatalogueState.filtreBadge === 'nouveaute') matchBadge = p.nouveaute === true;
				else if (adminCatalogueState.filtreBadge === 'promo') matchBadge = p.id_promotion !== null;

				let matchCategorie = true;
				if (adminCatalogueState.filtreCategorie !== 'tous') {
					matchCategorie =
						p.categories_ids &&
						p.categories_ids.some((id) => sousCategoriesCibles.includes(Number(id)));
				}

				return matchSearch && matchStock && matchStatut && matchBadge && matchCategorie;
			})
			.sort((a, b) => {
				switch (adminCatalogueState.ordreTri) {
					case 'id_asc':
						return a.numero_produit - b.numero_produit;
					case 'nom_asc':
						return (a.nom || '').localeCompare(b.nom || '');
					case 'nom_desc':
						return (b.nom || '').localeCompare(b.nom || '');
					case 'stock_asc':
						return a.quantite - b.quantite;
					case 'stock_desc':
						return b.quantite - a.quantite;
					case 'id_desc':
					default:
						return b.numero_produit - a.numero_produit;
				}
			})
	);

	let nbRuptures = $derived(data.produits.filter((p) => p.quantite <= 0).length);
	let nbMasques = $derived(data.produits.filter((p) => !p.actif).length);

	function reinitialiserFiltres() {
		adminCatalogueState.filtreRecherche = '';
		adminCatalogueState.filtreStock = 'tous';
		adminCatalogueState.filtreStatut = 'tous';
		adminCatalogueState.filtreBadge = 'tous';
		adminCatalogueState.ordreTri = 'id_desc';
		adminCatalogueState.filtreCategorie = 'tous';
	}
</script>

{#if page.url.searchParams.get('status') === 'success'}
	<div class="modal-open modal z-50">
		<div
			class="card modal-box flex max-w-md flex-col items-center rounded-3xl border bg-white p-6 text-center shadow-lg"
		>
			<div
				class="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#41C951]/10 text-[#41C951]"
			>
				<Icon icon="material-symbols:check-circle-outline-rounded" width="40" />
			</div>
			<h3 class="text-2xl font-bold text-gray-800">Mise à jour réussie</h3>
			<p class="py-3 text-sm text-base-content/70">
				La fiche produit a bien été enregistrée et synchronisée.
			</p>
			<div class="modal-action mt-4 w-full">
				<a href="/admin/catalogue" class="btn w-full rounded-xl text-white normal-case btn-primary"
					>Continuer</a
				>
			</div>
		</div>
	</div>
{:else if page.url.searchParams.get('status') === 'deleted'}
	<div class="modal-open modal z-50">
		<div
			class="card modal-box flex max-w-md flex-col items-center rounded-3xl border bg-white p-6 text-center shadow-lg"
		>
			<div
				class="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-error/10 text-error"
			>
				<Icon icon="material-symbols:delete-forever-outline-rounded" width="40" />
			</div>
			<h3 class="text-2xl font-bold text-gray-800">Produit supprimé</h3>
			<p class="py-3 text-sm text-base-content/70">
				La référence a bien été retirée de la base de données.
			</p>
			<div class="modal-action mt-4 w-full">
				<a href="/admin/catalogue" class="btn w-full rounded-xl text-white normal-case btn-error"
					>Fermer</a
				>
			</div>
		</div>
	</div>
{/if}

<div class="min-h-screen bg-base-200 p-6 lg:p-10">
	<div class="mx-auto max-w-7xl">
		<div class="mb-6">
			<a
				href="/admin"
				class="btn gap-2 rounded-xl text-base-content/70 btn-ghost btn-sm hover:text-primary"
			>
				<Icon icon="material-symbols:arrow-back-rounded" width="20" /> Tableau de bord
			</a>
		</div>

		<header class="mb-8 flex flex-col justify-between gap-6 md:flex-row md:items-center">
			<div>
				<span class="text-xs font-bold tracking-wider text-primary uppercase"
					>Espace Administration</span
				>
				<h1 class="mt-1 text-3xl font-bold text-gray-800">Catalogue Produits</h1>
				<p class="mt-1 text-sm text-base-content/60">
					{data.produits.length} références synchronisées dans la base.
				</p>
			</div>

			<div class="flex flex-wrap gap-3 text-xs font-bold">
				<div class="rounded-xl border border-base-300 bg-white px-4 py-2.5 shadow-sm">
					<span class="text-gray-400">FILTRÉ :</span>
					<span class="text-sm text-primary">{produitsFiltrés.length}</span>
				</div>
				<button
					onclick={() => {
						adminCatalogueState.filtreStock = 'rupture';
						adminCatalogueState.filtreRecherche = '';
					}}
					class="rounded-xl border px-4 py-2.5 shadow-sm transition-all {adminCatalogueState.filtreStock ===
					'rupture'
						? 'border-error bg-error text-white'
						: 'border-base-300 bg-white text-gray-700 hover:border-error/40'}"
				>
					<span class="opacity-70">EN RUPTURE :</span> <span class="text-sm">{nbRuptures}</span>
				</button>
				<button
					onclick={() => {
						adminCatalogueState.filtreStatut = 'inactifs';
						adminCatalogueState.filtreRecherche = '';
					}}
					class="rounded-xl border px-4 py-2.5 shadow-sm transition-all {adminCatalogueState.filtreStatut ===
					'inactifs'
						? 'border-warning bg-warning text-gray-900'
						: 'border-base-300 bg-white text-gray-700 hover:border-warning/50'}"
				>
					<span class="opacity-70">MASQUÉS :</span> <span class="text-sm">{nbMasques}</span>
				</button>
			</div>
		</header>

		<div class="card mb-8 rounded-3xl border border-base-300 bg-white p-6 shadow-sm">
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
				<div class="form-control w-full">
					<label
						class="label text-xs font-bold tracking-wider text-gray-400 uppercase"
						for="search-input">Recherche</label
					>
					<div class="relative">
						<input
							id="search-input"
							type="text"
							placeholder="Nom, numéro produit..."
							bind:value={adminCatalogueState.filtreRecherche}
							class="input-bordered input input-sm w-full rounded-xl pl-9 focus:border-primary focus:outline-none"
						/>
						<div class="absolute top-1/2 left-3 -translate-y-1/2 text-base-content/40">
							<Icon icon="material-symbols:search" width="16" />
						</div>
					</div>
				</div>

				<div class="form-control w-full">
					<label
						class="label text-xs font-bold tracking-wider text-gray-400 uppercase"
						for="category-select">Catégorie</label
					>
					<select
						id="category-select"
						bind:value={adminCatalogueState.filtreCategorie}
						class="select-bordered select rounded-xl bg-white select-sm font-medium focus:border-primary focus:outline-none"
					>
						<option value="tous">Toutes les catégories</option>
						{#each categoriesOrdonnees as cat}
							<option value={cat.id_categorie}>{cat.nom}</option>
						{/each}
					</select>
				</div>

				<div class="form-control w-full">
					<label
						class="label text-xs font-bold tracking-wider text-gray-400 uppercase"
						for="stock-select">Stocks</label
					>
					<select
						id="stock-select"
						bind:value={adminCatalogueState.filtreStock}
						class="select-bordered select rounded-xl select-sm focus:border-primary focus:outline-none"
					>
						<option value="tous">Tous les stocks</option>
						<option value="rupture">En rupture (0)</option>
						<option value="faible">Stock faible (≤36)</option>
						<option value="dispo">En stock (>36)</option>
					</select>
				</div>

				<div class="form-control w-full">
					<label
						class="label text-xs font-bold tracking-wider text-gray-400 uppercase"
						for="status-select">Boutique</label
					>
					<select
						id="status-select"
						bind:value={adminCatalogueState.filtreStatut}
						class="select-bordered select rounded-xl select-sm focus:border-primary focus:outline-none"
					>
						<option value="tous">Tous les statuts</option>
						<option value="actifs">Actifs en ligne</option>
						<option value="inactifs">Masqués / Inactifs</option>
					</select>
				</div>

				<div class="form-control w-full">
					<label
						class="label text-xs font-bold tracking-wider text-gray-400 uppercase"
						for="promo-select">Mise en avant</label
					>
					<select
						id="promo-select"
						bind:value={adminCatalogueState.filtreBadge}
						class="select-bordered select rounded-xl select-sm focus:border-primary focus:outline-none"
					>
						<option value="tous">Toutes les fiches</option>
						<option value="incontournable">Incontournables</option>
						<option value="nouveaute">Nouveautés</option>
						<option value="promo">En Promotion</option>
					</select>
				</div>

				<div class="form-control w-full">
					<label
						class="label text-xs font-bold tracking-wider text-gray-400 uppercase"
						for="sort-select">Ordre d'affichage</label
					>
					<select
						id="sort-select"
						bind:value={adminCatalogueState.ordreTri}
						class="select-bordered select rounded-xl select-sm focus:border-primary focus:outline-none"
					>
						<option value="id_desc">Plus récents (ID)</option>
						<option value="id_asc">Plus anciens (ID)</option>
						<option value="nom_asc">Nom : A à Z</option>
						<option value="nom_desc">Nom : Z à A</option>
						<option value="stock_asc">Stock : Croissant</option>
						<option value="stock_desc">Stock : Décroissant</option>
					</select>
				</div>
			</div>

			{#if adminCatalogueState.filtreRecherche || adminCatalogueState.filtreStock !== 'tous' || adminCatalogueState.filtreStatut !== 'tous' || adminCatalogueState.filtreBadge !== 'tous' || adminCatalogueState.ordreTri !== 'id_desc' || adminCatalogueState.filtreCategorie !== 'tous'}
				<div class="mt-4 flex justify-end">
					<button
						onclick={reinitialiserFiltres}
						class="btn gap-1 rounded-lg font-bold text-error btn-ghost btn-xs hover:bg-error/10"
					>
						<Icon icon="material-symbols:filter-alt-off-outline" width="14" /> Réinitialiser tous les
						filtres
					</button>
				</div>
			{/if}
		</div>

		{#if produitsFiltrés.length > 0}
			<div class="grid grid-cols-1 items-start gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3">
				{#each produitsFiltrés as item (item.numero_produit)}
					<div class="animate-in fade-in zoom-in duration-200">
						<FicheProduitCarte produit={item} />
					</div>
				{/each}
			</div>
		{:else}
			<div
				class="flex h-72 flex-col items-center justify-center rounded-3xl border border-dashed border-base-300 bg-white p-8 text-center shadow-inner"
			>
				<div class="mb-3 rounded-full bg-base-100 p-4 text-base-content/30">
					<Icon icon="material-symbols:search-off-rounded" width="36" />
				</div>
				<h3 class="text-lg font-bold text-gray-700">Aucun produit trouvé</h3>
				<p class="mt-1 max-w-sm text-sm text-base-content/50">
					Ajustez vos critères de recherche textuelle ou élargissez vos ftres pour trouver vos
					bouteilles.
				</p>
				<button
					onclick={reinitialiserFiltres}
					class="btn mt-5 rounded-xl px-6 font-bold normal-case btn-outline btn-sm btn-primary"
					>Afficher tout le catalogue</button
				>
			</div>
		{/if}
	</div>
</div>
