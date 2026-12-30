/** The frozen levels, fetched one pack of a hundred at a time. */
import { parseLevel, type Level } from '../core/grid';
import { PACK } from '../core/numbering';
import type { Chunk, Maze } from '../core/pack';

const cache = new Map<number, Promise<Chunk>>();

export function chunk(p: number): Promise<Chunk> {
  let found = cache.get(p);
  if (!found) {
    found = fetch(`./levels/${p}.json`).then((r) => {
      if (!r.ok) throw new Error(`level pack ${p} is missing`);
      return r.json() as Promise<Chunk>;
    });
    cache.set(p, found);
  }
  return found;
}

/** A level by name: "4218", or "c42" for a coin level. */
export interface Loaded {
  level: Level;
  target: number;
  /** The key its result is saved under. */
  slot: string;
}

export const isCoin = (name: string) => name[0] === 'c';
export const numberOf = (name: string) => Number(isCoin(name) ? name.slice(1) : name);
export const labelOf = (name: string) => (isCoin(name) ? 'Bonus' : `Level ${numberOf(name).toLocaleString('en-GB')}`);

export async function loadLevel(name: string, traps: boolean): Promise<Loaded> {
  const n = numberOf(name);
  let maze: Maze;
  let slot = name;
  if (isCoin(name)) {
    const pack = await chunk(Math.floor(((n - 1) * 10) / PACK));
    maze = pack.coins[(n - 1) % (PACK / 10)]!;
  } else {
    const pack = await chunk(Math.floor((n - 1) / PACK));
    const i = (n - 1) % PACK;
    // With traps off, a trap level gives way to its trap-free twin under the same number.
    const twin = traps ? undefined : pack.twins[i];
    if (twin) slot = `${n}t`;
    maze = twin ?? pack.levels[i]!;
  }
  return { level: parseLevel(maze[0].split('|')), target: maze[1], slot };
}
