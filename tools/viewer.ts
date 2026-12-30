/** A page for playing, rejecting and editing levels. Run `npm run dev` and open /tools/viewer.html. */
import { Board } from '../app/board';
import { canonical } from '../core/analyse';
import { difficulty } from '../core/curve';
import { stars } from '../core/game';
import { parseLevel, type Dir } from '../core/grid';
import { swipeDir } from '../core/input';
import type { Pack, PackLevel } from '../core/pack';
import { isFairTrap, isTrapFree, solveDetailed } from '../core/solver';
import pack from '../levels/pack.json';
import { THEMES } from '../app/themes';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const { levels, coins } = pack as Pack;
const everything = [
  ...levels.map((entry, i) => ({ entry, name: `Level ${i + 1}`, key: `${i + 1}`, trap: !!entry.twin })),
  ...coins.map((entry, i) => ({ entry, name: `Coin level ${i + 1}`, key: `c${i + 1}`, trap: false })),
];
/** A hundred at a time; `?from=4200` starts there. */
const first = Math.max(0, Math.min(everything.length - 1, Number(new URLSearchParams(location.search).get('from') ?? 1) - 1));
const all = everything.slice(first, first + 100);
let curation: { rejects: string[]; edits: Record<string, string[]> } = await (await fetch('/curation')).json();
let index = 0;

async function save(change: Partial<typeof curation>): Promise<void> {
  const response = await fetch('/curation', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change) });
  curation = await response.json();
  refresh();
}

const rejected = (entry: PackLevel) => curation.rejects.includes(canonical(entry.rows));

function thumbnail(rows: readonly string[]): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const tile = Math.floor(Math.min(100 / rows[0]!.length, 100 / rows.length));
  canvas.width = tile * rows[0]!.length;
  canvas.height = tile * rows.length;
  const ctx = canvas.getContext('2d')!;
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      ctx.fillStyle = c === '#' ? '#a67747' : '#f1e7d2';
      ctx.fillRect(x * tile, y * tile, tile, tile);
      if (c === 'o') (ctx.fillStyle = '#d9432f'), ctx.fillRect(x * tile, y * tile, tile, tile);
    }),
  );
  return canvas;
}

const cards = all.map(({ entry, name, trap }, i) => {
  const card = document.createElement('button');
  card.className = 'card';
  const text = document.createElement('div');
  text.textContent = `${name}${trap ? ' (trap)' : ''} · ${entry.route.length} swipes · ${difficulty(entry.random, entry.route.length)}`;
  card.append(thumbnail(entry.rows), text);
  card.addEventListener('click', () => show(i));
  $('cards').append(card);
  return card;
});

function refresh(): void {
  const filter = $<HTMLSelectElement>('filter').value;
  cards.forEach((card, i) => {
    const { entry, trap } = all[i]!;
    card.classList.toggle('rejected', rejected(entry));
    card.classList.toggle('current', i === index);
    card.hidden = !(!filter || (filter === 'trap' ? trap : filter === 'rejected' ? rejected(entry) : entry.style === filter));
  });
  $('reject').textContent = rejected(all[index]!.entry) ? 'Keep this level after all' : 'Reject this level';
  const waiting = everything.filter((e) => rejected(e.entry)).length;
  const edited = Object.keys(curation.edits).length;
  $('pending').textContent = waiting || edited ? `${waiting} rejected and ${edited} edited. "npm run levels" applies them.` : '';
}

function update(): void {
  if (!board.game) return;
  const { moves } = board.game.state;
  const target = all[index]!.entry.route.length;
  const lost = board.game.unreachableCount();
  $('status').textContent = board.game.complete && !board.isMoving
    ? `Complete in ${moves} ${'★'.repeat(stars(moves, target))}`
    : `${moves} swipes${lost && !board.isMoving ? `. Stuck: ${lost} tiles can't be reached` : ''}`;
}

const nothing = () => {};
const board = new Board($<HTMLCanvasElement>('canvas'), $('board'), { change: update, hit: nothing, done: nothing });
const birch = THEMES[0]!;
board.setLook({ texture: birch.texture, palette: birch.light, grain: 'full', dark: false, patterns: false, ball: 'cherry' });

function show(i: number): void {
  index = Math.max(0, Math.min(all.length - 1, i));
  const { entry, name, key } = all[index]!;
  $('name').textContent = name;
  const level = parseLevel(entry.rows);
  $('info').textContent = `${entry.style} · ${entry.rows[0]!.length} × ${entry.rows.length} · ${level.floorCount} tiles · 3★ ≤ ${entry.route.length}${entry.proven ? ' (shortest)' : ''} · difficulty ${difficulty(entry.random, entry.route.length)} (estimate)`;
  $<HTMLTextAreaElement>('rows').value = (curation.edits[key] ?? entry.rows).join('\n');
  check();
  cards[index]!.scrollIntoView({ block: 'nearest' });
  refresh();
  board.load(level);
}

/** The edited text as rows, or null with the reason shown. */
function check(): string[] | null {
  const rows = $<HTMLTextAreaElement>('rows').value.trim().split('\n').map((r) => r.trim());
  const { name, trap } = all[index]!;
  let problem = '';
  try {
    const level = parseLevel(rows);
    if (trap) problem = 'Trap levels cannot be edited, only rejected.';
    else if (level.w > 13 || level.h > 18) problem = 'Too large: at most 13 × 18.';
    else if (!isTrapFree(level)) problem = isFairTrap(level) ? 'This would be a trap level.' : 'The ball cannot paint everything, or can get stuck.';
    const solution = problem ? null : solveDetailed(level);
    $('check').textContent = problem || `Fine: ${solution!.moves.length} swipes. ${name}.`;
  } catch (error) {
    problem = (error as Error).message;
    $('check').textContent = problem;
  }
  $<HTMLButtonElement>('save').disabled = !!problem;
  return problem ? null : rows;
}

$('rows').addEventListener('input', check);
$('save').addEventListener('click', () => {
  const rows = check();
  if (rows) void save({ edits: { ...curation.edits, [all[index]!.key]: rows } });
});
$('reject').addEventListener('click', () => {
  const id = canonical(all[index]!.entry.rows);
  const rejects = curation.rejects.includes(id) ? curation.rejects.filter((r) => r !== id) : [...curation.rejects, id];
  void save({ rejects });
});
$('filter').addEventListener('change', refresh);
$('previous').addEventListener('click', () => show(index - 1));
$('next').addEventListener('click', () => show(index + 1));
$('undo').addEventListener('click', () => board.undo());
$('restart').addEventListener('click', () => board.restart());

const KEYS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
addEventListener('keydown', (e) => {
  const dir = KEYS[e.key];
  if (!dir || (e.target as Element).matches('textarea, select')) return;
  e.preventDefault();
  board.swipe(dir);
});
let from: { x: number; y: number } | null = null;
$('board').addEventListener('pointerdown', (e) => (from = { x: e.clientX, y: e.clientY }));
addEventListener('pointerup', (e) => {
  const dir = from && swipeDir(e.clientX - from.x, e.clientY - from.y, 12);
  from = null;
  if (dir) board.swipe(dir);
});

show(0);
