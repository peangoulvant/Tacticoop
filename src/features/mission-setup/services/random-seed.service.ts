/** Graine d'un tirage (contraintes aléatoires, carte) : `Math.random` reste substituable dans les tests. */
export function newSeed(): number {
  return Math.floor(Math.random() * 2 ** 32);
}
