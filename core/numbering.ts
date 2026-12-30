/** How levels are numbered. Coin levels sit between numbered levels and have no number. */
export const LEVELS = 10_000;
export const PACK = 100;
/** A coin level follows every tenth level. */
export const COINS = LEVELS / 10;
/** No level up to this number has a trap. */
export const TRAP_FREE = 500;

/** About one level in five after the first 500, never the same two places in every ten. */
export function isTrapNumber(n: number): boolean {
  if (n <= TRAP_FREE || n % 10 === 0) return false;
  const ten = Math.floor((n - 1) / 10);
  const first = 1 + ((ten * 7 + 3) % 9);
  const second = 1 + ((first + 2 + (ten % 5)) % 9);
  return n % 10 === first || n % 10 === second;
}
