import { SvelteMap } from 'svelte/reactivity';

export const favorisMap = new SvelteMap();

export function initFavoris(produits) {
    produits.forEach(p => {
        if (p.is_favori) favorisMap.set(p.numero_produit, true);
    });
}