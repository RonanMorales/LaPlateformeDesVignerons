export function calculerFraisLivraison(totalBouteilles) {
    if (totalBouteilles === 0) return 0;
    return totalBouteilles < 36 ? 30 : 0;
}