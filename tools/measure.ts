/** Turns a maze into the numbers the builder chooses by. Used by the builder and its workers. */
import { canonical, connections, randomMoves, repeats, shape } from '../core/analyse.ts';
import { parseLevel } from '../core/grid.ts';
import { encodeRoute, type PackLevel } from '../core/pack.ts';
import { buildGraph, isFairTrap, isTrapFree, solveDetailed } from '../core/solver.ts';

export interface Entry extends PackLevel {
  moves: number;
  floor: number;
  canon: string;
  shape: string;
  trap: boolean;
}

/** Measures a maze, or returns null if it is broken, unfair or (when filtering) dull. */
export function measure(rows: string[], style: string, filter: boolean, limit = 20_000, width = 120): Entry | null {
  const level = parseLevel(rows);
  const free = isTrapFree(level);
  if (!free && !isFairTrap(level)) return null;
  const graph = buildGraph(level);
  const s = shape(graph);
  if (filter) {
    if (level.floorCount < 7 || s.longestRun > 8 || s.density < 0.36) return null;
    if (style === 'rooms' ? s.bigBlocks > 1 || s.blocks > level.floorCount / 6 : s.blocks > 0) return null;
    if (level.floorCount > 18 && s.junctions < level.floorCount / 16) return null;
  }
  const solution = solveDetailed(level, limit, width);
  if (!solution) return null;
  const moves = solution.moves.length;
  if (filter && (moves < 3 || repeats(level, solution.moves) > moves * 0.45)) return null;
  return {
    rows,
    style,
    route: encodeRoute(solution.moves),
    proven: solution.proven,
    random: Math.round(randomMoves(graph) * 10) / 10,
    moves,
    floor: level.floorCount,
    canon: canonical(rows),
    shape: connections(graph),
    trap: !free,
  };
}
