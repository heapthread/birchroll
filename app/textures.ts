/** Surfaces drawn by code once, so the app ships no images and draws no live filters. */
import { rng } from '../core/rng';
import type { WallTexture } from './themes';

/** The tile repeats, so every noise period divides this. */
const SIZE = 512;

export type Grain = 'off' | 'soft' | 'full';
const STRENGTH: Record<Grain, number> = { off: 0, soft: 0.5, full: 1 };

export function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

/** Value noise that wraps around after `px` cells across and `py` cells down. */
function lattice(px: number, py: number, seed: number): (x: number, y: number) => number {
  const random = rng(seed);
  const values = Float32Array.from({ length: px * py }, () => random());
  const at = (x: number, y: number) => values[(y % py) * px + (x % px)]!;
  const ease = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = ease(x - x0);
    const fy = ease(y - y0);
    const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
    const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
    return top + (bottom - top) * fy;
  };
}

/** Long horizontal streaks, -0.5 to 0.5. Cells are `cw` by `ch` pixels at the first octave. */
function streaks(cw: number, ch: number, octaves: number, seed: number): Float32Array {
  const out = new Float32Array(SIZE * SIZE);
  let weight = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const w = cw >> o;
    const h = Math.max(1, ch >> o);
    const noise = lattice(SIZE / w, SIZE / h, seed + o);
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) out[y * SIZE + x]! += (noise(x / w, y / h) - 0.5) * weight;
    total += weight;
    weight *= 0.6;
  }
  for (let i = 0; i < out.length; i++) out[i]! /= total;
  return out;
}

const cache = new Map<string, Float32Array>();
function noiseFor(key: string, make: () => Float32Array): Float32Array {
  let found = cache.get(key);
  if (!found) cache.set(key, (found = make()));
  return found;
}

/** A flat colour brightened and darkened by noise, with a per-channel swing. */
function tint(hex: string, noise: Float32Array, swing: readonly [number, number, number]): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(SIZE, SIZE);
  const [r, g, b] = rgb(hex);
  const data = image.data;
  for (let i = 0; i < noise.length; i++) {
    const n = noise[i]!;
    data[i * 4] = r + n * swing[0];
    data[i * 4 + 1] = g + n * swing[1];
    data[i * 4 + 2] = b + n * swing[2];
    data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function wallTile(texture: WallTexture, colour: string, grain: Grain): HTMLCanvasElement {
  const k = STRENGTH[grain];
  if (texture === 'grain') {
    const noise = noiseFor('wall', () => streaks(128, 8, 3, 7));
    return tint(colour, noise, [210 * k, 189 * k, 142 * k]);
  }
  const soft = noiseFor('soft', () => streaks(32, 32, 3, 11));
  const canvas = tint(colour, soft, [36 * k, 36 * k, 36 * k]);
  const ctx = canvas.getContext('2d')!;
  if (texture === 'speckle') {
    const random = rng(5);
    for (let i = 0; i < 700 * k; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.22)';
      ctx.beginPath();
      ctx.arc(4 + random() * (SIZE - 8), 4 + random() * (SIZE - 8), 1 + random() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (texture === 'stripes') {
    ctx.strokeStyle = 'rgba(0,0,0,.28)';
    ctx.lineWidth = 18;
    for (let x = 32; x < SIZE; x += 128) {
      ctx.beginPath();
      for (let y = 0; y <= SIZE; y += 8) ctx.lineTo(x + Math.sin((y / 256) * Math.PI * 2) * 16, y);
      ctx.stroke();
    }
  }
  return canvas;
}

/** The floor under the maze: pale wood figure, much fainter than the walls. */
export function floorTile(colour: string, grain: Grain): HTMLCanvasElement {
  const k = STRENGTH[grain];
  const noise = noiseFor('floor', () => streaks(64, 8, 3, 3));
  return tint(colour, noise, [70 * k, 68 * k, 62 * k]);
}
