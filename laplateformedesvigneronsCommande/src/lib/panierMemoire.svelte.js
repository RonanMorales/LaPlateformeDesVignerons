export const cartStats = $state({
    totalItems: 0
});

export function updateCartCount(count) {
    cartStats.totalItems = count;
}