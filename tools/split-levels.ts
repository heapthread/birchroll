/** Cuts levels/pack.json into one small file per level pack, under public/levels. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PACK } from '../core/numbering.ts';
import type { Chunk, Maze, Pack, PackLevel } from '../core/pack.ts';

const pack = JSON.parse(readFileSync('levels/pack.json', 'utf8')) as Pack;
const maze = (l: PackLevel): Maze => [l.rows.join('|'), l.route.length];
mkdirSync('public/levels', { recursive: true });
for (let p = 0; p * PACK < pack.levels.length; p++) {
  const part = pack.levels.slice(p * PACK, (p + 1) * PACK);
  const chunk: Chunk = {
    levels: part.map(maze),
    twins: Object.fromEntries(part.flatMap((l, i) => (l.twin ? [[i, maze(l.twin)]] : []))),
    coins: pack.coins.slice((p * PACK) / 10, ((p + 1) * PACK) / 10).map(maze),
  };
  writeFileSync(`public/levels/${p}.json`, JSON.stringify(chunk));
}
console.log(`wrote ${Math.ceil(pack.levels.length / PACK)} pack files`);
