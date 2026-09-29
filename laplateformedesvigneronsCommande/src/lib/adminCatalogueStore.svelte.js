class AdminCatalogueState {
    filtreRecherche = $state('');
    filtreStock = $state('tous');
    filtreStatut = $state('tous');
    filtreBadge = $state('tous');
    ordreTri = $state('id_desc');
    filtreCategorie = $state('tous');
}

export const adminCatalogueState = new AdminCatalogueState();