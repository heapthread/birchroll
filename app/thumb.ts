/** The finished maze as a small flat picture, for the screen after a level. */
import type { Level } from '../core/grid';
import { drawBall, skinOf } from './skins';

/** Picture units: one tile, the paint's width and the margin round the maze. */
const CELL = 20;
const PAINT = 18;
const MARGIN = 6;
/** The largest it is shown, in CSS pixels. */
const WIDTH = 192;
const HEIGHT = 232;

export function thumbnail(level: Level, ball: number, skin: string, paint: string, ground: string): HTMLCanvasElement {
  // The outer ring of the level is all wall and is left out.
  const w = (level.w - 2) * CELL + 2 * MARGIN;
  const h = (level.h - 2) * CELL + 2 * MARGIN;
  const scale = Math.min(1, WIDTH / w, HEIGHT / h);
  const ratio = Math.min(window.devicePixelRatio || 1, 3) * scale;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  // The stylesheet lowers this on short screens, and the width follows.
  canvas.style.setProperty('--height', `${h * scale}px`);
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Painted maze');

  const ctx = canvas.getContext('2d')!;
  ctx.scale(ratio, ratio);
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, w, h);

  const x = (c: number) => MARGIN + ((c % level.w) - 1) * CELL + CELL / 2;
  const y = (c: number) => MARGIN + (Math.floor(c / level.w) - 1) * CELL + CELL / 2;
  ctx.strokeStyle = paint;
  ctx.lineWidth = PAINT;
  ctx.lineCap = 'round';
  ctx.beginPath();
  level.floor.forEach((floor, c) => {
    if (!floor) return;
    ctx.moveTo(x(c), y(c));
    ctx.lineTo(x(c), y(c));
    for (const next of [c + 1, c + level.w]) {
      if (!level.floor[next]) continue;
      ctx.moveTo(x(c), y(c));
      ctx.lineTo(x(next), y(next));
    }
  });
  ctx.stroke();
  drawBall(ctx, skinOf(skin), x(ball), y(ball), 8);
  return canvas;
}
