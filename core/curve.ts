/** What each level number should be like. Change these after play-testing. */
type Points = readonly (readonly [level: number, value: number])[];

/** Average swipes of a random player: how hard the level should feel. */
const RANDOM: Points = [[1, 5], [8, 15], [20, 28], [50, 55], [100, 100], [200, 220], [300, 400]];
/** Swipes in the best route. */
const MOVES: Points = [[1, 2], [8, 5], [20, 7], [50, 11], [100, 15], [200, 21], [300, 27]];
/** Floor tiles. */
const FLOOR: Points = [[1, 6], [8, 16], [20, 23], [50, 32], [100, 43], [200, 57], [300, 68]];
/** Each group of ten climbs and then eases. */
const WAVE = [0.8, 0.88, 0.94, 1, 1.06, 1.12, 1.18, 1.28, 1.4, 0.75];

function between(points: Points, n: number): number {
  const i = Math.max(1, points.findIndex(([level]) => level >= n));
  const [a, va] = points[i - 1]!;
  const [b, vb] = points[i]!;
  return va * (vb / va) ** ((n - a) / (b - a));
}

export function target(n: number): { random: number; moves: number; floor: number } {
  const wave = n <= 10 ? 1 : WAVE[(n - 1) % 10]!;
  return {
    random: between(RANDOM, n) * wave,
    moves: between(MOVES, n) * Math.sqrt(wave),
    floor: between(FLOOR, n) * wave ** 0.25,
  };
}

/** One number for the report and viewer. An estimate, not a measurement of fun. */
export const difficulty = (random: number, moves: number) => Math.round(10 * Math.log(random * moves));
