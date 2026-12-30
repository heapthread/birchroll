export type Dir = 'up' | 'down' | 'left' | 'right';
export const DIRS: readonly Dir[] = ['up', 'right', 'down', 'left'];

export interface Level {
  w: number;
  h: number;
  /** 1 for floor, 0 for wall, row by row. */
  floor: Uint8Array;
  floorCount: number;
  start: number;
}

/** '#' is wall, '.' is floor, 'o' is the floor tile the ball starts on. */
export function parseLevel(rows: readonly string[]): Level {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  const floor = new Uint8Array(w * h);
  let start = -1;
  let floorCount = 0;
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`row ${y} is ${row.length} wide, expected ${w}`);
    [...row].forEach((c, x) => {
      if (c === '#') return;
      if (c !== '.' && c !== 'o') throw new Error(`unknown tile "${c}"`);
      floor[y * w + x] = 1;
      floorCount++;
      if (c === 'o') {
        if (start >= 0) throw new Error('two start tiles');
        start = y * w + x;
      }
    });
  });
  if (start < 0) throw new Error('no start tile');
  return { w, h, floor, floorCount, start };
}

const STEP: Record<Dir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

/** Tiles the ball passes over, not counting `from`. Empty if a wall is next. */
export function slidePath(level: Level, from: number, dir: Dir): number[] {
  const [dx, dy] = STEP[dir];
  let x = from % level.w;
  let y = Math.floor(from / level.w);
  const path: number[] = [];
  for (;;) {
    x += dx;
    y += dy;
    if (x < 0 || y < 0 || x >= level.w || y >= level.h || !level.floor[y * level.w + x]) return path;
    path.push(y * level.w + x);
  }
}
