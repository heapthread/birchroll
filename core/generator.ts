/**
 * Makes candidate mazes. A candidate is only rows of text; whether it is solvable,
 * fair and worth playing is decided afterwards by the solver and `analyse`.
 */
import { int } from './rng.ts';

export type Style = 'corridors' | 'loops' | 'rooms' | 'mirror';
export const STYLES: readonly Style[] = ['corridors', 'loops', 'rooms', 'mirror'];

const UNDECIDED = 0;
const FLOOR = 1;
const WALL = 2;
const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

/**
 * Draws swipes into solid wood: from a place the ball can stop, pick a direction and a
 * length, turn those tiles into floor and fix a wall behind the last one. Earlier swipes
 * stay as they were, because their stopping walls can never be carved later.
 */
function carve(w: number, h: number, random: () => number, loopBias: number, segments: number): Uint8Array {
  const grid = new Uint8Array(w * h);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? WALL : grid[y * w + x]!);
  const start = [int(random, 0, w - 1), int(random, 0, h - 1)] as const;
  grid[start[1] * w + start[0]] = FLOOR;
  const stops: (readonly [number, number])[] = [start];
  let made = 0;
  for (let tries = 0; made < segments && tries < segments * 30; tries++) {
    // Mostly continue from a recent stop, which gives long winding runs.
    const from = random() < 0.55 ? stops[stops.length - 1]! : stops[int(random, 0, stops.length - 1)]!;
    const [dx, dy] = STEPS[int(random, 0, 3)]!;
    const options: { len: number; fresh: number; joins: boolean }[] = [];
    let fresh = 0;
    for (let len = 1; ; len++) {
      const x = from[0] + dx * len;
      const y = from[1] + dy * len;
      if (at(x, y) === WALL) break;
      if (at(x, y) === UNDECIDED) {
        // Refuse to make a 2 x 2 block of floor.
        const side = (ox: number, oy: number) =>
          at(x + ox, y + oy) === FLOOR && at(x - dx + ox, y - dy + oy) === FLOOR && at(x - dx, y - dy) !== WALL;
        if (side(dy, dx) || side(-dy, -dx)) break;
        fresh++;
      }
      const beyond = at(x + dx, y + dy);
      if (beyond !== FLOOR && fresh > 0) options.push({ len, fresh, joins: stops.some(([sx, sy]) => sx === x && sy === y) });
    }
    if (!options.length) continue;
    const joining = options.filter((o) => o.joins);
    const pool = joining.length && random() < loopBias ? joining : options;
    const { len } = pool[int(random, 0, pool.length - 1)]!;
    for (let i = 1; i <= len; i++) grid[(from[1] + dy * i) * w + from[0] + dx * i] = FLOOR;
    const end = [from[0] + dx * len, from[1] + dy * len] as const;
    const bx = end[0] + dx;
    const by = end[1] + dy;
    if (at(bx, by) === UNDECIDED) grid[by * w + bx] = WALL;
    if (!stops.some(([sx, sy]) => sx === end[0] && sy === end[1])) stops.push(end);
    made++;
  }
  return grid;
}

/** An open floor broken up with pillars and short walls. */
function rooms(w: number, h: number, random: () => number): Uint8Array {
  const grid = new Uint8Array(w * h).fill(FLOOR);
  const blocks = Math.round(w * h * (0.2 + random() * 0.14));
  for (let placed = 0; placed < blocks; ) {
    const x = int(random, 0, w - 1);
    const y = int(random, 0, h - 1);
    const [dx, dy] = STEPS[int(random, 0, 3)]!;
    const len = random() < 0.7 ? 1 : int(random, 2, 3);
    for (let i = 0; i < len; i++) {
      const cx = x + dx * i;
      const cy = y + dy * i;
      if (cx >= 0 && cy >= 0 && cx < w && cy < h) grid[cy * w + cx] = WALL;
      placed++;
    }
  }
  return grid;
}

export interface Candidate {
  rows: string[];
  style: Style;
}

/** `w` and `h` count the playing area, without the wall around it. */
export function generate(style: Style, w: number, h: number, random: () => number): Candidate | null {
  const room = w * h;
  let grid: Uint8Array;
  if (style === 'rooms') grid = rooms(w, h, random);
  else if (style === 'mirror') {
    const half = Math.ceil(w / 2);
    const left = carve(half, h, random, 0.3, int(random, Math.ceil(room / 14), Math.ceil(room / 5)));
    grid = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) grid[y * w + x] = left[y * half + Math.min(x, w - 1 - x)]!;
  } else {
    const loops = style === 'loops' ? 0.85 : 0.2;
    grid = carve(w, h, random, loops, int(random, Math.ceil(room / 7), Math.ceil(room / 2.5)));
  }
  return finish(grid, w, h, style, random);
}

/** Keeps the part the ball can use, trims spare wall and picks the start tile. */
function finish(grid: Uint8Array, w: number, h: number, style: Style, random: () => number): Candidate | null {
  // Keep the largest connected area of floor.
  const area = new Int32Array(w * h).fill(-1);
  let largest: number[] = [];
  for (let c = 0; c < w * h; c++) {
    if (grid[c] !== FLOOR || area[c] !== -1) continue;
    const cells = [c];
    area[c] = c;
    for (let i = 0; i < cells.length; i++) {
      const x = cells[i]! % w;
      const y = Math.floor(cells[i]! / w);
      for (const [dx, dy] of STEPS) {
        const nx = x + dx;
        const ny = y + dy;
        const n = ny * w + nx;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && grid[n] === FLOOR && area[n] === -1) (area[n] = c), cells.push(n);
      }
    }
    if (cells.length > largest.length) largest = cells;
  }
  if (largest.length < 5) return null;
  const xs = largest.map((c) => c % w);
  const ys = largest.map((c) => Math.floor(c / w));
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const floor = new Set(largest);
  // Start in a corner or dead end when there is one: it reads better than mid-corridor.
  const open = (c: number, dx: number, dy: number) => {
    const x = (c % w) + dx;
    const y = Math.floor(c / w) + dy;
    return x >= 0 && y >= 0 && x < w && y < h && floor.has(y * w + x);
  };
  const corners = largest.filter((c) => !(open(c, 1, 0) && open(c, -1, 0)) && !(open(c, 0, 1) && open(c, 0, -1)));
  const from = corners.length ? corners : largest;
  const start = from[int(random, 0, from.length - 1)]!;
  const wall = '#'.repeat(x1 - x0 + 3);
  const rows = [wall];
  for (let y = y0; y <= y1; y++) {
    let row = '#';
    for (let x = x0; x <= x1; x++) {
      const c = y * w + x;
      row += c === start ? 'o' : floor.has(c) ? '.' : '#';
    }
    rows.push(row + '#');
  }
  rows.push(wall);
  return { rows, style };
}
