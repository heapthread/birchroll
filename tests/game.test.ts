import { describe, expect, it } from 'vitest';
import { Game, stars } from '../core/game';
import { parseLevel, slidePath } from '../core/grid';
import { isTrapFree, solve } from '../core/solver';
import { HANDMADE } from '../levels/handmade';

const corner = () => parseLevel(['#####', '#o..#', '###.#', '###.#', '#####']);

describe('sliding', () => {
  it('goes until the next tile is a wall', () => {
    const l = corner();
    expect(slidePath(l, l.start, 'right')).toEqual([7, 8]);
    expect(slidePath(l, l.start, 'up')).toEqual([]);
  });

  it('treats the edge of the grid as a wall', () => {
    const l = parseLevel(['o..']);
    expect(slidePath(l, 0, 'right')).toEqual([1, 2]);
    expect(slidePath(l, 0, 'left')).toEqual([]);
  });
});

describe('game', () => {
  it('paints passed tiles and completes when all floor is painted', () => {
    const g = new Game(corner());
    expect(g.move('right')!.complete).toBe(false);
    expect(g.move('down')!.complete).toBe(true);
    expect(g.state.moves).toBe(2);
    expect(g.move('up')).toBeNull();
  });

  it('does not count a swipe into a wall', () => {
    const g = new Game(corner());
    expect(g.move('up')).toBeNull();
    expect(g.state.moves).toBe(0);
    expect(g.canUndo).toBe(false);
  });

  it('undoes paint, position and move count', () => {
    const g = new Game(corner());
    g.move('right');
    expect(g.undo()).toBe(true);
    expect([g.state.pos, g.state.paintedCount, g.state.moves]).toEqual([g.level.start, 1, 0]);
    expect(g.undo()).toBe(false);
  });

  it('counts tiles that can no longer be reached', () => {
    const g = new Game(parseLevel(['o.#', '.##', '...']));
    expect(g.unreachableCount()).toBe(0);
    // Sliding down from the middle is one way: the side tile is left behind.
    const trap = new Game(parseLevel(['#.#', '.o.', '#.#', '#..']));
    trap.move('down');
    expect(trap.unreachableCount()).toBeGreaterThan(0);
  });
});

describe('stars', () => {
  it('follows the target', () => {
    expect([stars(9, 10), stars(10, 10), stars(11, 10), stars(12, 10), stars(13, 10)]).toEqual([3, 3, 2, 2, 1]);
  });
});

describe('hand-made levels', () => {
  it.each(HANDMADE.map((rows, i) => [i + 1, rows] as const))('level %i is solvable and trap-free', (_, rows) => {
    const level = parseLevel(rows);
    expect(isTrapFree(level)).toBe(true);
    const game = new Game(level);
    for (const dir of solve(level)!) game.move(dir);
    expect(game.complete).toBe(true);
  });
});
