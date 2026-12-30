import { describe, expect, it } from 'vitest';
import { canonical } from '../core/analyse';
import { generate, STYLES } from '../core/generator';
import { Game } from '../core/game';
import { DIRS, parseLevel, slidePath, type Level } from '../core/grid';
import { rng } from '../core/rng';
import { buildGraph, isFairTrap, isTrapFree, solve, solveDetailed } from '../core/solver';

/** Small generated mazes of every kind, the same on every run. */
function mazes(count: number): Level[] {
  const random = rng(99);
  const out: Level[] = [];
  while (out.length < count) {
    const made = generate(STYLES[out.length % STYLES.length]!, 4 + (out.length % 2), 5, random);
    if (made) out.push(parseLevel(made.rows));
  }
  return out;
}

/** Every position the game can be in, with whether it can still be finished. */
function allStates(level: Level): { pos: number; painted: string; done: boolean }[] & { next: number[][] } {
  const states: { pos: number; painted: string; done: boolean }[] = [];
  const next: number[][] = [];
  const ids = new Map<string, number>();
  const add = (pos: number, painted: string) => {
    const key = `${pos}:${painted}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = states.push({ pos, painted, done: [...painted].filter((c) => c === '1').length === level.floorCount }) - 1;
      ids.set(key, id);
    }
    return id;
  };
  const first = new Array(level.floor.length).fill('0');
  first[level.start] = '1';
  add(level.start, first.join(''));
  for (let i = 0; i < states.length; i++) {
    next[i] = [];
    for (const dir of DIRS) {
      const path = slidePath(level, states[i]!.pos, dir);
      if (!path.length) continue;
      const painted = [...states[i]!.painted];
      for (const c of path) painted[c] = '1';
      next[i]!.push(add(path.at(-1)!, painted.join('')));
    }
  }
  return Object.assign(states, { next });
}

/** Shortest solution length by trying everything, or null. */
function bruteForce(level: Level): number | null {
  const states = allStates(level);
  const depth = [0];
  const queue = [0];
  for (const i of queue) {
    if (states[i]!.done) return depth[i]!;
    for (const j of states.next[i]!) if (depth[j] === undefined) (depth[j] = depth[i]! + 1), queue.push(j);
  }
  return null;
}

describe('solver', () => {
  it('agrees with brute force on small mazes', () => {
    for (const level of mazes(300)) expect(solve(level)?.length ?? null).toBe(bruteForce(level));
  });

  it('returns a route that finishes, also when it has to fall back to a search for a good one', () => {
    for (const level of mazes(80).filter(isTrapFree)) {
      const game = new Game(level);
      for (const dir of solveDetailed(level, 2)!.moves) expect(game.move(dir)).not.toBeNull();
      expect(game.complete).toBe(true);
    }
  });
});

describe('fair traps', () => {
  it('are stuck exactly when a tile can no longer be reached', () => {
    const fair = mazes(1200).filter(isFairTrap);
    expect(fair.length).toBeGreaterThan(15);
    for (const level of fair) {
      const states = allStates(level);
      const canFinish = states.map((s) => s.done);
      for (let changed = true; changed; ) {
        changed = false;
        states.next.forEach((tos, i) => {
          if (!canFinish[i] && tos.some((j) => canFinish[j])) canFinish[i] = changed = true;
        });
      }
      expect(canFinish[0]).toBe(true);
      expect(canFinish).toContain(false);
      const graph = buildGraph(level);
      const game = new Game(level);
      states.forEach((s, i) => {
        game.state = { pos: s.pos, painted: Uint8Array.from(s.painted, Number), paintedCount: [...s.painted].filter((c) => c === '1').length, moves: 0 };
        expect(graph.stops).toContain(s.pos);
        expect(game.unreachableCount() === 0).toBe(canFinish[i]);
      });
    }
  });
});

describe('canonical form', () => {
  it('is the same for rotations and mirror images', () => {
    const a = ['####', '#o.#', '##.#', '####'];
    const turned = ['####', '##.#', '#o.#', '####'];
    const mirrored = ['####', '#.o#', '#.##', '####'];
    expect(canonical(turned)).toBe(canonical(a));
    expect(canonical(mirrored)).toBe(canonical(a));
  });
});
