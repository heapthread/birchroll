/**
 * Builds levels/pack.json: 10,000 numbered levels, the trap-free twins of the trap levels
 * and 1,000 coin levels. Levels already in the pack keep their numbers; only empty,
 * rejected or edited places change. `--fresh` starts over.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { canonical, views } from '../core/analyse.ts';
import { target } from '../core/curve.ts';
import { STYLES, type Style } from '../core/generator.ts';
import type { Pack, PackLevel } from '../core/pack.ts';
import { rng } from '../core/rng.ts';
import { COINS, isTrapNumber, LEVELS } from '../core/numbering.ts';
import { HANDMADE } from '../levels/handmade.ts';
import type { Job } from './level-worker.ts';
import { measure, type Entry } from './measure.ts';

const SEED = 20261229;
/** Up to here levels follow the curve in core/curve.ts; after it they are ranked by score. */
const CURVED = 300;

const read = <T>(path: string, fallback: T): T => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : fallback);
const rejects = new Set(read<string[]>('levels/rejects.json', []));
/** Hand edits: "4218" for a level, "c42" for a coin level. */
const edits = read<Record<string, string[]>>('levels/edits.json', {});
const old = process.argv.includes('--fresh') ? null : read<Pack | null>('levels/pack.json', null);

/** Playing area, how many batches per style and how many mazes each batch tries. */
const SIZES: readonly (readonly [w: number, h: number, batches: number, tries: number])[] = [
  [3, 3, 1, 1400], [3, 4, 1, 1400], [4, 4, 1, 1400], [4, 5, 1, 1400], [5, 5, 1, 1400], [5, 6, 1, 1400],
  [6, 6, 1, 1500], [6, 7, 1, 1500], [6, 8, 2, 1500], [7, 8, 2, 1500], [7, 9, 3, 1500], [8, 9, 4, 1500],
  [8, 10, 6, 1500], [8, 11, 8, 1500], [9, 11, 10, 2000], [9, 12, 12, 2000], [9, 13, 14, 2000],
  [10, 13, 16, 2500], [10, 14, 16, 2500], [11, 13, 20, 2500], [11, 14, 20, 3000], [11, 15, 20, 3000],
];

function jobs(): Job[] {
  const out: Job[] = [];
  SIZES.forEach(([w, h, batches, tries], size) =>
    STYLES.forEach((style, s) => {
      // Rooms are only worth making small, and need many tries to leave anything.
      if (style === 'rooms' && w > 9) return;
      // Small mazes are scarce, and the coin levels need many of them.
      const more = w <= 8 ? 8 : 3;
      const count = style === 'rooms' ? Math.min(batches, 3) * 8 : (style === 'mirror' ? Math.ceil(batches / 2) : batches) * more;
      for (let b = 0; b < count; b++)
        out.push({ id: out.length, w, h, style: style as Style, seed: SEED + size * 100_000 + s * 10_000 + b, tries });
    }),
  );
  return out;
}

/** Runs the batches on every core. The result is in batch order, so it never depends on timing. */
function makePool(): Promise<Entry[]> {
  const queue = jobs();
  const results: Entry[][] = [];
  const started = Date.now();
  let next = 0;
  let done = 0;
  return new Promise((resolve, reject) => {
    const threads = Math.max(1, availableParallelism() - 2);
    for (let t = 0; t < threads; t++) {
      const worker = new Worker(new URL('./level-worker.ts', import.meta.url));
      const give = () => {
        if (next < queue.length) worker.postMessage(queue[next++]);
        else void worker.terminate();
      };
      worker.on('error', reject);
      worker.on('message', ({ id, out }: { id: number; out: Entry[] }) => {
        results[id] = out;
        if (++done % 100 === 0) console.log(`batch ${done} of ${queue.length}, ${((Date.now() - started) / 1000).toFixed(0)} s`);
        if (done === queue.length) resolve(results.flat());
        give();
      });
      give();
    }
  });
}

/* Uniqueness: no maze twice in any orientation, and no near copies. */

const used = new Set<string>();
const shapes = new Set<string>();
const alike = new Map<string, string[]>();
const bucket = (w: number, h: number, floor: number) => `${Math.min(w, h)}x${Math.max(w, h)}:${floor}`;

function take(e: Entry): Entry {
  used.add(e.canon);
  shapes.add(e.shape);
  const key = bucket(e.rows[0]!.length, e.rows.length, e.floor);
  let list = alike.get(key);
  if (!list) alike.set(key, (list = []));
  for (const view of views(e.rows)) if (view.length === e.rows.length && view[0]!.length === e.rows[0]!.length) list.push(view.join(''));
  return e;
}

/** How many tiles may differ before two mazes count as different. */
function looksLike(e: Entry): boolean {
  if (used.has(e.canon)) return true;
  // Tiny mazes can only connect in a few ways, so this test starts at nine stops.
  if (Number(e.shape.split(':')[0]) >= 9 && shapes.has(e.shape)) return true;
  const limit = Math.max(1, Math.floor(e.floor * 0.12));
  const plain = e.rows.join('').replaceAll('o', '.');
  const turned = Array.from({ length: e.rows[0]!.length }, (_, x) => e.rows.map((r) => r[x]).reverse().join(''));
  for (const rows of [e.rows, turned]) {
    const text = rows === e.rows ? plain : rows.join('').replaceAll('o', '.');
    for (let floor = e.floor - limit; floor <= e.floor + limit; floor++) {
      for (const other of alike.get(bucket(rows[0]!.length, rows.length, floor)) ?? []) {
        if (other.length !== text.length) continue;
        let n = 0;
        for (let i = 0; i < text.length && n <= limit; i++) if (other[i] !== text[i]) n++;
        if (n <= limit) return true;
      }
    }
  }
  return false;
}

/* Choosing. */

/** An estimate of how hard a maze is, from route length, size and random play. */
const score = (e: { moves: number; floor: number; random: number }) =>
  1.6 * Math.log(e.moves) + 1.2 * Math.log(e.floor) + 0.5 * Math.log(e.random);

/** Candidates in order of score, handed out nearest first. */
class Shelf {
  private readonly items: { e: Entry; score: number; gone: boolean }[];
  constructor(entries: readonly Entry[]) {
    this.items = entries.map((e) => ({ e, score: score(e), gone: false })).sort((a, b) => a.score - b.score);
  }

  /** The unused, unlike maze nearest to `want`, preferring the style whose turn it is. */
  take(want: number, turn: Style, fits: (e: Entry) => boolean = () => true): Entry {
    const { items } = this;
    let lo = 0;
    let hi = items.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (items[mid]!.score < want) lo = mid + 1;
      else hi = mid;
    }
    let left = lo - 1;
    let right = lo;
    let best: { item: (typeof items)[number]; cost: number } | null = null;
    let seen = 0;
    while (seen < 12 && (left >= 0 || right < items.length)) {
      const useLeft = right >= items.length || (left >= 0 && want - items[left]!.score <= items[right]!.score - want);
      const item = items[useLeft ? left-- : right++]!;
      if (item.gone || !fits(item.e)) continue;
      if (looksLike(item.e)) {
        item.gone = true;
        continue;
      }
      seen++;
      const cost = Math.abs(item.score - want) + (item.e.style === turn ? 0 : 0.08);
      if (!best || cost < best.cost) best = { item, cost };
    }
    if (!best) throw new Error(`no candidate left near score ${want.toFixed(2)}`);
    best.item.gone = true;
    return take(best.item.e);
  }
}

/** The styles take turns so that neighbouring levels do not all look alike. */
const TURNS: readonly Style[] = ['corridors', 'mirror', 'loops', 'corridors', 'rooms', 'mirror', 'corridors', 'loops', 'mirror', 'corridors', 'loops'];
const turn = (n: number) => TURNS[n % TURNS.length]!;
/** Each group of ten climbs and then eases, as a shift along the run from 301 to 10,000. */
const WAVE = [-0.05, -0.03, -0.015, 0, 0.012, 0.025, 0.04, 0.055, 0.075, -0.12];

const kept = (level: PackLevel | undefined) => {
  if (!level || rejects.has(canonical(level.rows))) return null;
  return measure(level.rows, level.style, false);
};
function edited(name: string, wantTrap: boolean): Entry | null {
  const rows = edits[name];
  if (!rows) return null;
  const e = measure(rows, 'edited', false, 200_000, 400);
  if (!e || e.trap !== wantTrap) throw new Error(`edited level ${name} cannot be solved, or is a trap where none belongs`);
  return e;
}

const levels = new Array<Entry | null>(LEVELS).fill(null);
const twins = new Array<Entry | null>(LEVELS).fill(null);
const coins = new Array<Entry | null>(COINS).fill(null);

for (let i = 0; i < LEVELS; i++) {
  const n = i + 1;
  const trap = isTrapNumber(n);
  const before = old?.levels[i];
  levels[i] = edited(`${n}`, false) ?? kept(before);
  if (levels[i]?.trap && !trap) levels[i] = null;
  if (trap) twins[i] = kept(before?.twin);
  const hand = HANDMADE[i];
  if (!levels[i] && hand && !rejects.has(canonical(hand))) levels[i] = measure([...hand], 'hand-made', false);
}
for (let k = 0; k < COINS; k++) coins[k] = edited(`c${k + 1}`, false) ?? kept(old?.coins?.[k]);
for (const e of [...levels, ...twins, ...coins]) if (e) take(e);

const missing = levels.includes(null) || coins.includes(null) || levels.some((_, i) => isTrapNumber(i + 1) && !twins[i]);
if (missing) {
  const pool = await makePool();
  const fresh = pool.filter((e) => !rejects.has(e.canon));
  const free = fresh.filter((e) => !e.trap);
  const traps = fresh.filter((e) => e.trap);
  console.log(`pool: ${free.length} trap-free and ${traps.length} trap candidates`);

  // Levels up to 300 aim at the curve's own numbers.
  const near = (value: number, want: number) => Math.log(value / want) ** 2;
  for (let i = 0; i < CURVED; i++) {
    if (levels[i]) continue;
    const want = target(i + 1);
    const cost = (e: Entry) =>
      near(e.random, want.random) + 1.5 * near(e.moves, want.moves) + 1.5 * near(e.floor, want.floor) + (e.style === turn(i + 1) ? 0 : 0.35);
    const ranked = free.filter((e) => !used.has(e.canon) && !(e.style === 'rooms' && i < 39)).sort((a, b) => cost(a) - cost(b));
    const found = ranked.find((e) => !looksLike(e));
    if (!found) throw new Error(`no candidate left for level ${i + 1}`);
    levels[i] = take(found);
  }

  // Beyond that the score rises from where level 300 stands to the hardest the pool can supply.
  const start = score(levels[CURVED - 1]!) - 0.25;
  const sorted = free.map(score).sort((a, b) => a - b);
  const top = sorted[Math.max(0, sorted.length - 600)]!;
  const want = (position: number) => {
    const n = CURVED + Math.max(0, Math.min(1, position)) * (LEVELS - CURVED);
    return start + (top - start) * (Math.log(n / CURVED) / Math.log(LEVELS / CURVED)) ** 0.85;
  };
  const position = (n: number) => (n - CURVED) / (LEVELS - CURVED) + WAVE[(n - 1) % 10]!;
  console.log(`score from ${start.toFixed(2)} at level ${CURVED} to ${top.toFixed(2)}`);

  const freeShelf = new Shelf(free);
  const trapShelf = new Shelf(traps);

  /** Chooses a set spread along the curve, hardest first, then hands it out in order. */
  function fill(numbers: number[], shelf: Shelf): void {
    const empty = numbers.filter((n) => !levels[n - 1]).sort((a, b) => position(a) - position(b));
    const chosen: Entry[] = [];
    for (let i = empty.length - 1; i >= 0; i--) chosen.push(shelf.take(want(position(empty[i]!)), turn(empty[i]!)));
    chosen.sort((a, b) => score(a) - score(b));
    empty.forEach((n, i) => (levels[n - 1] = chosen[i]!));
    console.log(`filled ${empty.length} levels`);
  }
  const later = Array.from({ length: LEVELS - CURVED }, (_, i) => CURVED + 1 + i);
  fill(later.filter(isTrapNumber), trapShelf);
  fill(later.filter((n) => !isTrapNumber(n)), freeShelf);

  // A twin is about as hard as the trap level it stands in for.
  for (let i = LEVELS - 1; i >= 0; i--)
    if (isTrapNumber(i + 1) && !twins[i]) twins[i] = freeShelf.take(score(levels[i]!), turn(i + 3));
  console.log('filled the twins');

  // Coin levels are a treat: easier than their neighbours, with more coins as the run goes on.
  const random = rng(SEED + 1);
  const size = (k: number) => (k < 60 ? 14 + k * 0.8 : 62);
  for (let k = 0; k < COINS; k++) {
    if (coins[k]) continue;
    const floor = size(k) * (0.85 + random() * 0.3);
    const around = levels[Math.min(LEVELS, (k + 1) * 10) - 1]!;
    // The size matters most, so the allowance widens only when nothing of that size is left.
    for (let slack = 0.1; !coins[k]; slack *= 1.7) {
      const fits = (e: Entry) => Math.abs(e.floor - floor) <= Math.max(3, floor * slack);
      try {
        coins[k] = freeShelf.take(score(around) - 1.2, turn(k), fits);
      } catch (error) {
        if (slack > 0.8) throw error;
      }
    }
  }
  console.log('filled the coin levels');
}

const strip = ({ rows, style, route, proven, random }: Entry): PackLevel => ({ rows, style, route, proven, random });
const pack: Pack = {
  seed: SEED,
  levels: levels.map((e, i) => (twins[i] ? { ...strip(e!), twin: strip(twins[i]!) } : strip(e!))),
  coins: coins.map((e) => strip(e!)),
};
const lines = (list: PackLevel[]) => list.map((l) => JSON.stringify(l)).join(',\n');
writeFileSync('levels/pack.json', `{"seed":${pack.seed},"levels":[\n${lines(pack.levels)}\n],"coins":[\n${lines(pack.coins)}\n]}\n`);
console.log(`wrote ${pack.levels.length} levels, ${pack.levels.filter((l) => l.twin).length} twins and ${pack.coins.length} coin levels`);
