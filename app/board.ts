import { Game, type MoveResult } from '../core/game';
import type { Dir, Level } from '../core/grid';
import { MoveQueue } from '../core/input';
import { distanceAt, PAINT_FILL_MS, PAINT_LAG_MS, planSlide, timeAt, type Slide } from '../core/motion';
import { PICKUP_MS, Renderer, type Frame, type Look } from './render';

const SQUASH_IN_MS = 60;
const SQUASH_OUT_MS = 120;
const RIPPLE_MS = 400;
/** With reduced motion the ball fades to the end of its roll. */
const FADE_MS = 100;

export interface BoardEvents {
  /** The state of play changed, or the ball landed. */
  change(): void;
  /** The ball met a wall. */
  hit(tiles: number): void;
  /** The last tile is painted and the ball has landed. */
  done(): void;
  /** Coins will be picked up after these delays, in milliseconds. */
  pickup?(delays: number[]): void;
}

/** Animates one game. The rules run ahead: a move is decided before it is drawn. */
export class Board {
  game!: Game;
  reducedMotion = false;
  private readonly renderer: Renderer;
  private readonly queue = new MoveQueue();
  private moving: { result: MoveResult; slide: Slide; start: number } | null = null;
  private squash: { dir: Dir; start: number } | null = null;
  private ripple: number | null = null;
  /** When each tile starts to fill with paint. */
  private paintAt!: Float64Array;
  private fill!: Float32Array;
  private scheduled = false;
  private ready = false;
  private look!: Look;
  private coins = false;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly box: HTMLElement,
    private readonly events: BoardEvents,
  ) {
    this.renderer = new Renderer(canvas);
    new ResizeObserver(() => this.redraw()).observe(box);
  }

  get isMoving(): boolean {
    return this.moving !== null;
  }

  load(level: Level, coins = false): void {
    this.coins = coins;
    this.game = new Game(level);
    this.fill = new Float32Array(level.floor.length);
    this.redraw();
    this.settle();
  }

  setLook(look: Look): void {
    this.look = look;
    this.redraw();
  }

  /** Draw the still parts again, after a change of size, level or colours. */
  redraw(): void {
    if (!this.game || !this.look) return;
    const { width, height } = this.box.getBoundingClientRect();
    // A hidden board has no size; the observer calls again when it gets one.
    this.ready = width > 0 && height > 0;
    if (!this.ready) return;
    this.renderer.prepare(this.game.level, width, height, this.look);
    this.schedule();
  }

  swipe(dir: Dir): void {
    if (this.moving) this.queue.push(dir);
    else this.start(dir, performance.now());
  }

  /** Makes moves at once, without animation. */
  show(moves: readonly Dir[]): void {
    for (const dir of moves) this.game.move(dir);
    this.settle();
  }

  undo(): void {
    this.game.undo();
    this.settle();
  }

  restart(): void {
    this.game.restart();
    this.settle();
  }

  /** Drop any animation and draw the current state as it is. */
  private settle(): void {
    this.queue.clear();
    this.moving = null;
    this.squash = null;
    this.ripple = null;
    this.paintAt = new Float64Array(this.game.level.floor.length).fill(Infinity);
    this.game.state.painted.forEach((p, c) => {
      if (p) this.paintAt[c] = -Infinity;
    });
    this.events.change();
    this.schedule();
  }

  private start(dir: Dir, now: number): boolean {
    const result = this.game.move(dir);
    if (!result) return false;
    const slide = planSlide(result.path.length);
    if (this.reducedMotion) slide.duration = FADE_MS;
    this.moving = { result, slide, start: now };
    this.squash = null;
    for (const cell of result.fresh)
      this.paintAt[cell] = this.reducedMotion
        ? -Infinity
        : now + timeAt(slide, result.path.indexOf(cell) + 1) - timeAt(slide, 0) + PAINT_LAG_MS;
    if (this.coins)
      this.events.pickup?.(result.fresh.map((cell) => timeAt(slide, result.path.indexOf(cell) + 1) - timeAt(slide, 0)));
    this.events.change();
    this.schedule();
    return true;
  }

  private schedule(): void {
    if (this.scheduled || !this.ready) return;
    this.scheduled = true;
    requestAnimationFrame((now) => this.tick(now));
  }

  private tick(now: number): void {
    this.scheduled = false;
    const { level, state } = this.game;
    let busy = false;

    if (this.moving && now - this.moving.start >= this.moving.slide.duration) {
      const { result } = this.moving;
      this.moving = null;
      if (!this.reducedMotion) this.squash = { dir: result.dir, start: now };
      this.events.hit(result.path.length);
      // A buffered swipe into a wall is skipped so the one after it still runs.
      let next = this.queue.shift();
      while (next && !this.start(next, now)) next = this.queue.shift();
      this.events.change();
      if (result.complete && !this.moving) {
        if (!this.reducedMotion) this.ripple = now;
        this.events.done();
      }
    }

    const fill = this.fill;
    for (let c = 0; c < fill.length; c++) {
      const t = (now - this.paintAt[c]!) / PAINT_FILL_MS;
      fill[c] = Math.max(0, Math.min(1, t));
      if (t < 1 && this.paintAt[c] !== Infinity) busy = true;
      if (this.coins && now - this.paintAt[c]! < PICKUP_MS && this.paintAt[c] !== Infinity) busy = true;
    }

    const cell = (c: number) => [c % level.w, Math.floor(c / level.w)] as const;
    let [x, y] = cell(this.game.state.pos);
    let alpha = 1;
    if (this.moving) {
      const [fx, fy] = cell(this.moving.result.from);
      const [tx, ty] = cell(this.moving.result.path.at(-1)!);
      const passed = now - this.moving.start;
      if (this.reducedMotion) alpha = Math.max(0, Math.min(1, passed / FADE_MS));
      else {
        const k = distanceAt(this.moving.slide, passed) / this.moving.slide.tiles;
        x = fx + (tx - fx) * k;
        y = fy + (ty - fy) * k;
      }
      busy = true;
    }

    let ripple = -1;
    if (this.ripple !== null) {
      const t = (now - this.ripple) / RIPPLE_MS;
      if (t < 1) (ripple = t * Math.hypot(level.w, level.h)), (busy = true);
      else this.ripple = null;
    }

    const frame: Frame = { fill, x, y, scaleX: 1, scaleY: 1, alpha, ripple, from: this.game.state.pos };
    if (this.coins) frame.coins = { at: this.paintAt, now };
    if (this.squash && !this.moving) {
      const t = now - this.squash.start;
      if (t < SQUASH_IN_MS + SQUASH_OUT_MS) {
        const k = t < SQUASH_IN_MS ? t / SQUASH_IN_MS : 1 - (t - SQUASH_IN_MS) / SQUASH_OUT_MS;
        const along = 1 - 0.2 * k;
        const across = 1 + 0.18 * k;
        const sideways = this.squash.dir === 'left' || this.squash.dir === 'right';
        frame.scaleX = sideways ? along : across;
        frame.scaleY = sideways ? across : along;
        // Keep the flattened side against the wall.
        const push = (1 - along) * 0.39;
        frame.x += this.squash.dir === 'right' ? push : this.squash.dir === 'left' ? -push : 0;
        frame.y += this.squash.dir === 'down' ? push : this.squash.dir === 'up' ? -push : 0;
        busy = true;
      } else this.squash = null;
    }

    this.renderer.draw(frame);
    if (busy || state !== this.game.state) this.schedule();
  }
}
