/**
 * The board. Everything that does not move is drawn once into two pictures, bare and
 * fully painted. A frame copies the bare one, the painted parts over it, then the ball.
 */
import type { Level } from '../core/grid';
import { drawBall, skinOf } from './skins';
import { floorTile, wallTile, type Grain } from './textures';
import type { Palette, WallTexture } from './themes';

/** How much of the outer wall ring is shown, in tiles. */
const RIM = 0.22;
/** Ball radius in tiles. */
const BALL = 0.39;
/** The largest tile, in CSS pixels. */
const MAX_TILE = 72;

export interface Look {
  texture: WallTexture;
  palette: Palette;
  grain: Grain;
  dark: boolean;
  /** Hatching on walls and chevrons on paint. */
  patterns: boolean;
  /** The marble in use. */
  ball: string;
}

export interface Frame {
  /** 0 to 1 per tile: how much paint has filled in. */
  fill: Float32Array;
  /** Ball centre in tile units. */
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  alpha: number;
  /** Radius in tiles of the wave that runs over the paint when a level is done, or -1. */
  ripple: number;
  /** Where the wave starts, as a tile index. */
  from: number;
  /** On a coin level: when each tile was rolled over, and the time now. */
  coins?: { at: Float64Array; now: number };
}

/** How long a picked-up coin takes to rise and vanish. */
export const PICKUP_MS = 260;

const canvasOf = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

export class Renderer {
  private tile = 0;
  private rim = 0;
  private readonly ctx: CanvasRenderingContext2D;
  private bare!: HTMLCanvasElement;
  private painted!: HTMLCanvasElement;
  private ball!: HTMLCanvasElement;
  private coin!: HTMLCanvasElement;
  private level!: Level;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
  }

  /** Largest whole-pixel tile that fits the given box, then draw the still parts. */
  prepare(level: Level, width: number, height: number, look: Look): void {
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const cols = level.w - 2;
    const rows = level.h - 2;
    this.level = level;
    this.tile = Math.max(1, Math.floor(Math.min(width / (cols + 2 * RIM), height / (rows + 2 * RIM), MAX_TILE) * ratio));
    this.rim = Math.round(this.tile * RIM);
    this.canvas.width = this.tile * cols + 2 * this.rim;
    this.canvas.height = this.tile * rows + 2 * this.rim;
    this.canvas.style.width = `${this.canvas.width / ratio}px`;
    this.canvas.style.height = `${this.canvas.height / ratio}px`;
    this.canvas.style.borderRadius = `${(this.tile * 0.6) / ratio}px`;
    this.bare = this.still(look, false);
    this.painted = this.still(look, true);
    this.ball = this.marble(look.ball);
    this.coin = this.goldCoin();
  }

  private left(c: number): number {
    return this.rim + ((c % this.level.w) - 1) * this.tile;
  }

  private top(c: number): number {
    return this.rim + (Math.floor(c / this.level.w) - 1) * this.tile;
  }

  private still(look: Look, painted: boolean): HTMLCanvasElement {
    const { tile, level } = this;
    const { width, height } = this.canvas;
    const out = canvasOf(width, height);
    const ctx = out.getContext('2d', { alpha: false })!;
    const unit = tile / 36;
    const cells: number[] = [];
    level.floor.forEach((f, c) => f && cells.push(c));

    const surface = (picture: HTMLCanvasElement) => {
      const pattern = ctx.createPattern(picture, 'repeat')!;
      // The textures are drawn for a screen of about three pixels to the point.
      pattern.setTransform(new DOMMatrix().scale(Math.max(0.5, Math.min(1.2, unit / 2.6))));
      return pattern;
    };
    ctx.fillStyle = surface(wallTile(look.texture, look.palette.wall, look.grain));
    ctx.fillRect(0, 0, width, height);
    if (look.patterns) this.hatch(ctx, width, height);

    const floor = new Path2D();
    for (const c of cells) floor.rect(this.left(c), this.top(c), tile, tile);
    ctx.save();
    ctx.clip(floor);
    ctx.fillStyle = painted ? look.palette.paint : surface(floorTile(look.palette.floor, look.dark ? 'off' : look.grain));
    ctx.fill(floor);
    if (painted) for (const c of cells) this.strokes(ctx, this.left(c), this.top(c), look);

    // The walls stand above the floor and throw a shadow into it from the top left.
    const walls = new Path2D();
    walls.rect(-tile, -tile, width + 2 * tile, height + 2 * tile);
    walls.addPath(floor);
    ctx.shadowColor = 'rgba(42,20,0,.7)';
    ctx.shadowBlur = 6 * unit;
    ctx.shadowOffsetX = 3 * unit;
    ctx.shadowOffsetY = 5 * unit;
    ctx.fillStyle = '#000';
    ctx.fill(walls, 'evenodd');
    ctx.restore();

    if (!painted) {
      ctx.fillStyle = look.palette.wall;
      ctx.globalAlpha = 0.6;
      for (const c of cells) {
        ctx.beginPath();
        ctx.arc(this.left(c) + tile / 2, this.top(c) + tile / 2, tile * 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    return out;
  }

  private hatch(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const gap = this.tile / 3;
    ctx.strokeStyle = 'rgba(0,0,0,.38)';
    ctx.lineWidth = Math.max(1, this.tile / 18);
    ctx.beginPath();
    for (let x = -height; x < width; x += gap) {
      ctx.moveTo(x, height);
      ctx.lineTo(x + height, 0);
    }
    ctx.stroke();
  }

  /** Brush streaks in the paint, or chevrons with the colour-blind aid. */
  private strokes(ctx: CanvasRenderingContext2D, x: number, y: number, look: Look): void {
    const t = this.tile;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (look.patterns) {
      ctx.strokeStyle = look.dark ? 'rgba(0,0,0,.5)' : 'rgba(255,255,255,.65)';
      ctx.lineWidth = t * 0.08;
      ctx.moveTo(x + t * 0.3, y + t * 0.6);
      ctx.lineTo(x + t * 0.5, y + t * 0.4);
      ctx.lineTo(x + t * 0.7, y + t * 0.6);
    } else {
      ctx.strokeStyle = look.dark ? 'rgba(0,0,40,.16)' : 'rgba(255,255,255,.14)';
      ctx.lineWidth = t * 0.08;
      ctx.moveTo(x + t * 0.14, y + t * 0.36);
      ctx.lineTo(x + t * 0.69, y + t * 0.36);
      ctx.moveTo(x + t * 0.33, y + t * 0.69);
      ctx.lineTo(x + t * 0.83, y + t * 0.69);
    }
    ctx.stroke();
  }

  /** The marble with its shadow, on a picture twice the tile wide. */
  private marble(id: string): HTMLCanvasElement {
    const size = this.tile * 2;
    const out = canvasOf(size, size);
    drawBall(out.getContext('2d')!, skinOf(id), size / 2, size / 2, this.tile * BALL);
    return out;
  }

  private goldCoin(): HTMLCanvasElement {
    const t = this.tile;
    const out = canvasOf(t, t);
    const ctx = out.getContext('2d')!;
    const ring = (r: number, fill: string | null, stroke: string, width: number) => {
      ctx.beginPath();
      ctx.arc(t / 2, t / 2, t * r, 0, Math.PI * 2);
      if (fill) (ctx.fillStyle = fill), ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = t * width;
      ctx.stroke();
    };
    ring(0.27, '#E7AE22', '#7A5608', 0.06);
    ring(0.15, null, '#FFF0B5', 0.045);
    return out;
  }

  draw(frame: Frame): void {
    const { ctx, tile, level } = this;
    ctx.drawImage(this.bare, 0, 0);
    const fx = frame.from % level.w;
    const fy = Math.floor(frame.from / level.w);
    for (let c = 0; c < level.floor.length; c++) {
      const fill = frame.fill[c]!;
      if (fill <= 0) continue;
      const size = fill < 1 ? Math.round(tile * (0.5 + 0.5 * fill)) : tile;
      const gap = Math.floor((tile - size) / 2);
      const x = this.left(c) + gap;
      const y = this.top(c) + gap;
      ctx.globalAlpha = Math.min(1, fill * 1.5);
      ctx.drawImage(this.painted, x, y, size, size, x, y, size, size);
      ctx.globalAlpha = 1;
      if (frame.ripple >= 0) {
        const near = 1 - Math.abs(Math.hypot((c % level.w) - fx, Math.floor(c / level.w) - fy) - frame.ripple) / 1.4;
        if (near > 0) {
          ctx.fillStyle = `rgba(255,255,255,${(0.45 * near).toFixed(3)})`;
          ctx.fillRect(this.left(c), this.top(c), tile, tile);
        }
      }
    }
    if (frame.coins) {
      const { at, now } = frame.coins;
      for (let c = 0; c < level.floor.length; c++) {
        if (!level.floor[c]) continue;
        const t = Math.max(0, (now - at[c]!) / PICKUP_MS);
        if (t >= 1) continue;
        ctx.globalAlpha = 1 - t * t;
        ctx.drawImage(this.coin, this.left(c), this.top(c) - tile * 0.6 * t);
      }
      ctx.globalAlpha = 1;
    }
    const w = tile * 2 * frame.scaleX;
    const h = tile * 2 * frame.scaleY;
    ctx.globalAlpha = frame.alpha;
    ctx.drawImage(
      this.ball,
      this.rim + (frame.x - 0.5) * tile - w / 2,
      this.rim + (frame.y - 0.5) * tile - h / 2,
      w,
      h,
    );
    ctx.globalAlpha = 1;
  }
}
