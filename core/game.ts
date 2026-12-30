import { DIRS, slidePath, type Dir, type Level } from './grid.ts';

export interface Snapshot {
  pos: number;
  painted: Uint8Array;
  paintedCount: number;
  moves: number;
}

export interface MoveResult {
  dir: Dir;
  from: number;
  path: number[];
  /** Tiles in `path` that were unpainted before this move. */
  fresh: number[];
  complete: boolean;
}

export class Game {
  state!: Snapshot;
  private history: Snapshot[] = [];

  constructor(readonly level: Level) {
    this.restart();
  }

  restart(): void {
    const painted = new Uint8Array(this.level.w * this.level.h);
    painted[this.level.start] = 1;
    this.state = { pos: this.level.start, painted, paintedCount: 1, moves: 0 };
    this.history = [];
  }

  get complete(): boolean {
    return this.state.paintedCount === this.level.floorCount;
  }

  get canUndo(): boolean {
    return this.history.length > 0;
  }

  /** Returns null for a swipe into a wall or after the level is done; neither counts. */
  move(dir: Dir): MoveResult | null {
    if (this.complete) return null;
    const from = this.state.pos;
    const path = slidePath(this.level, from, dir);
    if (path.length === 0) return null;
    this.history.push(this.state);
    const painted = this.state.painted.slice();
    const fresh = path.filter((c) => !painted[c]);
    for (const c of fresh) painted[c] = 1;
    this.state = {
      pos: path[path.length - 1]!,
      painted,
      paintedCount: this.state.paintedCount + fresh.length,
      moves: this.state.moves + 1,
    };
    return { dir, from, path, fresh, complete: this.complete };
  }

  undo(): boolean {
    const previous = this.history.pop();
    if (!previous) return false;
    this.state = previous;
    return true;
  }

  /** Unpainted tiles that no sequence of swipes from here can reach. */
  unreachableCount(): number {
    const reach = this.state.painted.slice();
    let count = this.state.paintedCount;
    const seen = new Set([this.state.pos]);
    const queue = [this.state.pos];
    while (queue.length) {
      const from = queue.pop()!;
      for (const dir of DIRS) {
        const path = slidePath(this.level, from, dir);
        if (!path.length) continue;
        for (const c of path) if (!reach[c]) (reach[c] = 1), count++;
        const end = path[path.length - 1]!;
        if (!seen.has(end)) seen.add(end), queue.push(end);
      }
    }
    return this.level.floorCount - count;
  }
}

/** 3 within the target, 2 within target x 1.25 rounded down, 1 for finishing. */
export function stars(moves: number, target: number): 1 | 2 | 3 {
  if (moves <= target) return 3;
  return moves <= Math.floor(target * 1.25) ? 2 : 1;
}
