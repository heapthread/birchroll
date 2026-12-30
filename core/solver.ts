import { DIRS, slidePath, type Dir, type Level } from './grid.ts';

/**
 * The places the ball can stop, joined by the swipes between them. Floor tiles are
 * numbered 0..floorCount-1 so that a set of painted tiles fits in a few 32-bit words.
 */
export interface Graph {
  level: Level;
  /** Grid cell of each stop. Stop 0 is the start. */
  stops: number[];
  moves: { dir: Dir; to: number; mask: Uint32Array; cells: number[] }[][];
  /** Grid cell to tile number, -1 for walls. */
  tileOf: Int32Array;
  words: number;
}

export function buildGraph(level: Level): Graph {
  const tileOf = new Int32Array(level.floor.length).fill(-1);
  let n = 0;
  level.floor.forEach((f, c) => {
    if (f) tileOf[c] = n++;
  });
  const words = Math.ceil(level.floorCount / 32);
  const stops = [level.start];
  const stopOf = new Map([[level.start, 0]]);
  const moves: Graph['moves'] = [];
  for (let i = 0; i < stops.length; i++) {
    const out: Graph['moves'][number] = [];
    for (const dir of DIRS) {
      const cells = slidePath(level, stops[i]!, dir);
      if (!cells.length) continue;
      const end = cells[cells.length - 1]!;
      let to = stopOf.get(end);
      if (to === undefined) {
        to = stops.push(end) - 1;
        stopOf.set(end, to);
      }
      const mask = new Uint32Array(words);
      for (const c of cells) set(mask, tileOf[c]!);
      out.push({ dir, to, mask, cells });
    }
    moves.push(out);
  }
  return { level, stops, moves, tileOf, words };
}

const set = (mask: Uint32Array, t: number) => {
  mask[t >>> 5]! |= 1 << (t & 31);
};
const has = (mask: Uint32Array, t: number) => (mask[t >>> 5]! >>> (t & 31)) & 1;

/**
 * A lower bound on the swipes still needed: pick unpainted tiles of which no two
 * can ever be painted by the same swipe. Each needs a swipe of its own.
 */
function lowerBound(graph: Graph): (painted: Uint32Array) => number {
  const count = graph.level.floorCount;
  const conflict = Array.from({ length: count }, () => new Uint32Array(graph.words));
  for (const out of graph.moves)
    for (const move of out)
      for (const c of move.cells) {
        const row = conflict[graph.tileOf[c]!]!;
        for (let w = 0; w < graph.words; w++) row[w]! |= move.mask[w]!;
      }
  const size = conflict.map((row) => row.reduce((sum, word) => sum + bits(word), 0));
  const order = [...size.keys()].sort((a, b) => size[a]! - size[b]!);
  const excluded = new Uint32Array(graph.words);
  return (painted) => {
    excluded.set(painted);
    let need = 0;
    for (const t of order) {
      if (has(excluded, t)) continue;
      need++;
      const row = conflict[t]!;
      for (let w = 0; w < graph.words; w++) excluded[w]! |= row[w]!;
    }
    return need;
  };
}

function bits(v: number): number {
  v -= (v >>> 1) & 0x55555555;
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

interface Node {
  stop: number;
  painted: Uint32Array;
  count: number;
  g: number;
  parent: Node | null;
  dir: Dir;
}

const key = (stop: number, painted: Uint32Array) => {
  let k = String.fromCharCode(stop);
  for (const w of painted) k += String.fromCharCode(w & 0xffff, w >>> 16);
  return k;
};

function child(node: Node, move: Graph['moves'][number][number]): Node {
  const painted = node.painted.slice();
  let count = 0;
  for (let w = 0; w < painted.length; w++) {
    painted[w]! |= move.mask[w]!;
    count += bits(painted[w]!);
  }
  return { stop: move.to, painted, count, g: node.g + 1, parent: node, dir: move.dir };
}

function root(graph: Graph): Node {
  const painted = new Uint32Array(graph.words);
  set(painted, graph.tileOf[graph.level.start]!);
  return { stop: 0, painted, count: 1, g: 0, parent: null, dir: 'up' };
}

function route(node: Node): Dir[] {
  const dirs: Dir[] = [];
  for (let n = node; n.parent; n = n.parent) dirs.push(n.dir);
  return dirs.reverse();
}

export interface Solution {
  moves: Dir[];
  /** True when no shorter route exists. */
  proven: boolean;
}

/** A* search. Returns null if there is no route or it needs more than `limit` states. */
function exact(graph: Graph, limit: number): Dir[] | null {
  const bound = lowerBound(graph);
  const goal = graph.level.floorCount;
  const best = new Map<string, number>();
  const buckets: Node[][] = [];
  const push = (node: Node) => {
    const k = key(node.stop, node.painted);
    const known = best.get(k);
    if (known !== undefined && known <= node.g) return;
    best.set(k, node.g);
    (buckets[node.g + bound(node.painted)] ??= []).push(node);
  };
  push(root(graph));
  for (let f = 0; f < buckets.length; f++) {
    const bucket = buckets[f];
    // A node may add to the bucket being read, so take from the end until it is empty.
    while (bucket?.length) {
      const node = bucket.pop()!;
      if (node.count === goal) return route(node);
      if (best.get(key(node.stop, node.painted))! < node.g) continue;
      for (const move of graph.moves[node.stop]!) push(child(node, move));
      if (best.size > limit) return null;
    }
  }
  return null;
}

/** Keeps the most promising routes at each length. Finds a good route, not always the best. */
function beam(graph: Graph, width: number): Dir[] | null {
  const bound = lowerBound(graph);
  const goal = graph.level.floorCount;
  const seen = new Set<string>();
  let front = [root(graph)];
  const maxDepth = goal * 6;
  for (let depth = 0; depth < maxDepth && front.length; depth++) {
    const next: { node: Node; score: number }[] = [];
    for (const node of front)
      for (const move of graph.moves[node.stop]!) {
        const c = child(node, move);
        if (c.count === goal) return route(c);
        const k = key(c.stop, c.painted);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push({ node: c, score: goal - c.count + bound(c.painted) * 2 });
      }
    next.sort((a, b) => a.score - b.score);
    front = next.slice(0, width).map((n) => n.node);
  }
  return null;
}

export function solveDetailed(level: Level, limit = 200_000, width = 400): Solution | null {
  const graph = buildGraph(level);
  const best = exact(graph, limit);
  if (best) return { moves: best, proven: true };
  const good = beam(graph, width);
  if (!good) return null;
  return { moves: good, proven: good.length === lowerBound(graph)(root(graph).painted) };
}

/** The shortest solution, or null if none is found within `limit` states. */
export function solve(level: Level, limit = 500_000): Dir[] | null {
  return exact(buildGraph(level), limit);
}

/** Strongly connected parts of the stop graph, numbered so that swipes never go to a lower one. */
export function components(graph: Graph): { of: number[]; count: number } {
  const n = graph.stops.length;
  const index = new Array<number>(n).fill(-1);
  const low = new Array<number>(n).fill(0);
  const of = new Array<number>(n).fill(-1);
  const stack: number[] = [];
  let next = 0;
  let count = 0;
  const visit = (v: number) => {
    index[v] = low[v] = next++;
    stack.push(v);
    for (const { to } of graph.moves[v]!) {
      if (index[to] === -1) visit(to), (low[v] = Math.min(low[v]!, low[to]!));
      else if (of[to] === -1) low[v] = Math.min(low[v]!, index[to]!);
    }
    if (low[v] !== index[v]) return;
    let w: number;
    do of[(w = stack.pop()!)] = count;
    while (w !== v);
    count++;
  };
  visit(0);
  // Tarjan finishes the far end first.
  return { of: of.map((c) => count - 1 - c), count };
}

/**
 * True when every stop position can get back to every other and every floor tile
 * lies on some swipe. Such a level is solvable and can never soft-lock.
 */
export function isTrapFree(level: Level): boolean {
  const graph = buildGraph(level);
  return coversAll(graph) && components(graph).count === 1;
}

function coversAll(graph: Graph): boolean {
  const all = new Uint32Array(graph.words);
  set(all, graph.tileOf[graph.level.start]!);
  for (const out of graph.moves) for (const m of out) for (let w = 0; w < graph.words; w++) all[w]! |= m.mask[w]!;
  return all.reduce((sum, word) => sum + bits(word), 0) === graph.level.floorCount;
}

/**
 * A level with traps that stays honest: its areas lie in a single line joined by one-way
 * swipes, it is solvable, and whenever it can no longer be finished at least one tile can
 * no longer be reached, so the game's "stuck" test (`unreachableCount`) is exact.
 *
 * It must also be able to happen: some swipe onward can be taken too early.
 *
 * The stuck condition: from an area with several ways onward, any tile that only those
 * ways out can paint must be painted by every one of them.
 */
export function isFairTrap(level: Level): boolean {
  const graph = buildGraph(level);
  if (!coversAll(graph)) return false;
  const { of, count } = components(graph);
  if (count < 2) return false;
  const or = (into: Uint32Array, mask: Uint32Array) => {
    for (let w = 0; w < into.length; w++) into[w]! |= mask[w]!;
  };
  const startTile = graph.tileOf[level.start]!;
  /** Whether a swipe from `from` can be made while tile `t` is still unpainted. */
  const reachesWithout = (from: number, t: number) => {
    const seen = new Set([0]);
    for (const stop of seen)
      for (const m of graph.moves[stop]!) if (!has(m.mask, t)) seen.add(m.to);
    return seen.has(from);
  };
  let bites = false;
  /** Tiles paintable from area i or anything after it. */
  const later = new Uint32Array(graph.words);
  for (let i = count - 1; i >= 0; i--) {
    const inside = later.slice();
    const exits: Uint32Array[] = [];
    const sources: number[] = [];
    graph.moves.forEach((out, stop) => {
      if (of[stop] !== i) return;
      for (const m of out) {
        if (of[m.to] === i) or(inside, m.mask);
        else if (of[m.to] === i + 1) exits.push(m.mask), sources.push(stop);
        else return exits.push(new Uint32Array(0));
      }
    });
    // No way onward from a middle area, or a swipe that skips one, breaks the line.
    if (i < count - 1 && (!exits.length || exits.some((e) => !e.length))) return false;
    const only = new Uint32Array(graph.words);
    for (const e of exits) for (let w = 0; w < only.length; w++) only[w]! |= e[w]! & ~inside[w]!;
    for (const e of exits) for (let w = 0; w < only.length; w++) if (only[w]! & ~e[w]!) return false;
    // A trap bites if a way onward can be taken while a tile behind it is unpainted.
    for (let t = 0; t < level.floorCount && !bites; t++) {
      if (t === startTile || has(later, t)) continue;
      bites = exits.some((e, k) => !has(e, t) && reachesWithout(sources[k]!, t));
    }
    or(later, inside);
    for (const e of exits) or(later, e);
  }
  return bites;
}
