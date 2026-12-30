import type { Dir } from './grid.ts';

/** The direction of a drag once it is longer than `threshold`, else null. */
export function swipeDir(dx: number, dy: number, threshold: number): Dir | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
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
