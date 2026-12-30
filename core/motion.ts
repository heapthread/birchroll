/** Timing from the design's motion notes. All times in milliseconds, distances in tiles. */
export const MS_PER_TILE = 70;
export const MAX_SLIDE_MS = 420;
export const EASE_IN_MS = 60;
export const EASE_OUT_TILES = 2;
export const PAINT_LAG_MS = 40;
export const PAINT_FILL_MS = 90;

export interface Slide {
  tiles: number;
  duration: number;
  speed: number;
  accel: number;
  decel: number;
}

export function planSlide(tiles: number): Slide {
  const duration = Math.min(tiles * MS_PER_TILE, MAX_SLIDE_MS);
  const accel = Math.min(EASE_IN_MS, duration / 3);
  const brakeTiles = Math.min(EASE_OUT_TILES, tiles / 2);
  const speed = (tiles + brakeTiles) / (duration - accel / 2);
  return { tiles, duration, speed, accel, decel: (2 * brakeTiles) / speed };
}

export function distanceAt(s: Slide, t: number): number {
  if (t <= 0) return 0;
  if (t >= s.duration) return s.tiles;
  if (t < s.accel) return (s.speed * t * t) / (2 * s.accel);
  const left = s.duration - t;
  if (left < s.decel) return s.tiles - (s.speed * left * left) / (2 * s.decel);
  return s.speed * (t - s.accel / 2);
}

/** When the ball has travelled `distance` tiles. */
export function timeAt(s: Slide, distance: number): number {
  let lo = 0;
  let hi = s.duration;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (distanceAt(s, mid) < distance) lo = mid;
    else hi = mid;
  }
  return hi;
}
