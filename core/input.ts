import type { Dir } from './grid.ts';

/** The direction of a drag once it is longer than `threshold`, else null. */
export function swipeDir(dx: number, dy: number, threshold: number): Dir | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

/** How far a held finger drags before it counts as a swipe. */
const DRAG = 24;
/** A flick that ends sooner than that still counts from here. */
const FLICK = 12;
/** How closely the start of the next swipe trails a finger that keeps going the same way. */
const TRAIL = 8;

/**
 * One finger contact. It can give any number of swipes: after each, the next is measured
 * from where the finger is, so it only has to turn. Going on in the same direction gives
 * nothing more, as the ball already rolls to the wall.
 */
export class Stroke {
  private last: Dir | null = null;
  constructor(
    private x: number,
    private y: number,
  ) {}

  move(x: number, y: number): Dir | null {
    const dx = x - this.x;
    const dy = y - this.y;
    if (this.last && swipeDir(dx, dy, TRAIL) === this.last) {
      this.x = x;
      this.y = y;
      return null;
    }
    const dir = swipeDir(dx, dy, DRAG);
    if (!dir) return null;
    this.last = dir;
    this.x = x;
    this.y = y;
    return dir;
  }

  /** The finger lifts. */
  end(x: number, y: number): Dir | null {
    return this.last ? null : swipeDir(x - this.x, y - this.y, FLICK);
  }
}

/** Swipes made while the ball is moving wait here, oldest first. */
export class MoveQueue {
  private items: Dir[] = [];
  constructor(private readonly size = 3) {}

  push(dir: Dir): void {
    if (this.items.length < this.size) this.items.push(dir);
  }

  shift(): Dir | undefined {
    return this.items.shift();
  }

  clear(): void {
    this.items = [];
  }
}
