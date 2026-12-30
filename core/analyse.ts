/** Measurements used to filter, compare and rate levels. */
import { type Level } from './grid.ts';
import { rng } from './rng.ts';
import { buildGraph, components, type Graph } from './solver.ts';

/** Average swipes a player swiping at random needs. The best single guide to how easy a small level feels. */
export function randomMoves(graph: Graph, trials = 120, cap = 1500): number {
  const random = rng(graph.level.floorCount * 7919 + graph.stops.length);
  const { of, count } = components(graph);
  const painted = new Uint8Array(graph.level.floor.length);
  let total = 0;
  for (let t = 0; t < trials; t++) {
    painted.fill(0);
    painted[graph.level.start] = 1;
    let left = graph.level.floorCount - 1;
    let stop = 0;
    let moves = 0;
    while (left && moves < cap) {
      const out = graph.moves[stop]!;
      const move = out[Math.floor(random() * out.length)]!;
      for (const c of move.cells) if (!painted[c]) (painted[c] = 1), left--;
      stop = move.to;
      moves++;
      // In a level with traps a random player soon restarts; count that as a long game.
      if (count > 1 && left && of[stop] === count - 1 && moves > graph.level.floorCount * 4) moves = cap;
    }
    total += moves;
  }
  return total / trials;
}

export interface Shape {
  blocks: number;
  bigBlocks: number;
  /** Stops with three or more ways out. */
  junctions: number;
  longestRun: number;
  /** Share of the grid inside the outer wall that is floor. */
  density: number;
}

export function shape(graph: Graph): Shape {
  const { level } = graph;
  const { w, h, floor } = level;
  const block = (c: number, size: number) => {
    for (let dy = 0; dy < size; dy++)
      for (let dx = 0; dx < size; dx++) if ((c % w) + dx >= w || !floor[c + dy * w + dx]) return false;
    return true;
  };
  let blocks = 0;
  let bigBlocks = 0;
  for (let c = 0; c < w * h; c++) {
    if (block(c, 2)) blocks++;
    if (block(c, 3)) bigBlocks++;
  }
  return {
    blocks,
    bigBlocks,
    junctions: graph.moves.filter((m) => m.length >= 3).length,
    longestRun: Math.max(...graph.moves.flatMap((m) => m.map((x) => x.cells.length))),
    density: level.floorCount / ((w - 2) * (h - 2)),
  };
}

/** Swipes on the given route that paint nothing new: a sign of backtracking to plan around. */
export function repeats(level: Level, route: readonly string[]): number {
  const graph = buildGraph(level);
  const painted = new Set([level.start]);
  let stop = 0;
  let count = 0;
  for (const dir of route) {
    const move = graph.moves[stop]!.find((m) => m.dir === dir)!;
    if (move.cells.every((c) => painted.has(c))) count++;
    for (const c of move.cells) painted.add(c);
    stop = move.to;
  }
  return count;
}

/** The floor plan as text, the same for all eight rotations and mirror images. */
export function canonical(rows: readonly string[]): string {
  let grid = rows.map((r) => r.replaceAll('o', '.'));
  const flip = (g: string[]) => g.map((r) => [...r].reverse().join(''));
  const turn = (g: string[]) => Array.from({ length: g[0]!.length }, (_, x) => g.map((r) => r[x]).reverse().join(''));
  const all: string[] = [];
  for (let i = 0; i < 4; i++) {
    all.push(grid.join('/'), flip(grid).join('/'));
    grid = turn(grid);
  }
  return all.sort()[0]!;
}

/** All eight views of a floor plan, for counting differing tiles between two levels. */
export function views(rows: readonly string[]): string[][] {
  let grid = rows.map((r) => r.replaceAll('o', '.'));
  const all: string[][] = [];
  for (let i = 0; i < 4; i++) {
    all.push(grid, grid.map((r) => [...r].reverse().join('')));
    grid = Array.from({ length: grid[0]!.length }, (_, x) => grid.map((r) => r[x]).reverse().join(''));
  }
  return all;
}

/** Tiles that differ between two floor plans in their closest orientation; Infinity if sizes never match. */
export function difference(a: readonly string[][], b: readonly string[]): number {
  let best = Infinity;
  const plain = b.join('').replaceAll('o', '.');
  for (const view of a) {
    if (view.length !== b.length || view[0]!.length !== b[0]!.length) continue;
    const text = view.join('');
    let n = 0;
    for (let i = 0; i < text.length && n < best; i++) if (text[i] !== plain[i]) n++;
    best = Math.min(best, n);
  }
  return best;
}

/**
 * A fingerprint of how the stopping spots connect, ignoring where they are drawn.
 * Two levels with the same one play alike even if their walls differ.
 */
export function connections(graph: Graph): string {
  let labels = graph.moves.map((m) => String(m.length));
  const into = graph.stops.map(() => [] as number[]);
  graph.moves.forEach((m, from) => m.forEach((x) => into[x.to]!.push(from)));
  for (let round = 0; round < 4; round++) {
    const next = labels.map(
      (label, i) =>
        `${label}>${graph.moves[i]!.map((m) => labels[m.to]).sort().join()}<${into[i]!.map((s) => labels[s]).sort().join()}`,
    );
    labels = next.map((s) => hash(s).toString(36));
  }
  return `${graph.stops.length}:${hash([...labels].sort().join()).toString(36)}`;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
