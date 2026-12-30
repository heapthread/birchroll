/** The marbles, drawn from the design's skin sheet, on a 64 by 64 board with the ball at 32,30. */

export interface Skin {
  id: string;
  name: string;
  /** Glass colours from the lit side to the rim. */
  glass: [string, string, string, string];
  /** A painted line, in units of 2.5 around the centre. */
  line?: { d: string; colour: string; width: number };
  /** A painted lower half. */
  half?: string;
  /** Not offered in the shop until owned. */
  found?: boolean;
}

const skin = (id: string, name: string, glass: Skin['glass'], extra?: Partial<Skin>): Skin => ({ id, name, glass, ...extra });
const line = (d: string, colour: string, width: number) => ({ line: { d, colour, width } });
const SPIRAL = 'M-6 4C-6-6 8-6 6 1S-2 5 0 0';
const WAVE = 'M-8 3C-2 6 3-2 8-3';
const RING = 'M-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0';
const DOTS = 'M-4-1h.1M4-4h.1M2 4h.1M-3 5h.1M6 1h.1';

export const SKINS: readonly Skin[] = [
  skin('cherry', 'Cherry', ['#EA978C', '#D9432F', '#772419', '#B83827']),
  skin('ripple', 'Ripple', ['#83B5AE', '#1F7A6D', '#11433B', '#1A675C'], line(SPIRAL, '#F1E7D2', 2.2)),
  skin('brass', 'Brass', ['#E1C78C', '#C99A2E', '#6E5419', '#AA8227'], line(WAVE, '#6E4E0C', 3.4)),
  skin('speckle', 'Speckle', ['#F2EDE2', '#E9E0CC', '#807B70', '#C6BEAD'], line(DOTS, '#3B352B', 2.4)),
  skin('twotone', 'Two-tone', ['#F7F1E6', '#F1E7D2', '#847F73', '#CCC4B2'], { half: '#2457B5' }),
  skin('walnut', 'Walnut', ['#B59B88', '#7A4A28', '#432816', '#673E22'], line(SPIRAL, '#C79A6B', 2.2)),
  skin('catseye', "Cat's eye", ['#9B9791', '#4A4238', '#28241E', '#3E382F'], line(RING, '#9ED45A', 2)),
  skin('jade', 'Jade', ['#94C8AD', '#3E9C6B', '#22553A', '#34845A'], line(WAVE, '#CFF0DA', 3.4)),
  skin('moon', 'Moon', ['#D8DADE', '#B9BDC4', '#65676B', '#9DA0A6'], line(DOTS, '#7E838C', 2.4)),
  skin('bumblebee', 'Bumblebee', ['#F6D384', '#F0B020', '#846011', '#CC951B'], line(WAVE, '#1E1B16', 3.4)),
  skin('ink', 'Ink', ['#8289AD', '#1D2A6B', '#0F173A', '#18235A'], line(RING, '#FF8A5C', 2)),
  skin('steel', 'Steel', ['#C0C6CC', '#8E98A3', '#4E5359', '#78818A']),
  skin('galaxy', 'Galaxy', ['#9389AF', '#3B2A6E', '#20173C', '#32235D'], line(DOTS, '#F4E7FF', 2.4)),
  skin('pearl', 'Pearl', ['#F6F2F6', '#EFE8F0', '#837F84', '#CBC5CC'], line(SPIRAL, '#A9C6DA', 2.2)),
  skin('compass', 'Compass', ['#7FA6C9', '#14466E', '#0A2438', '#103A5C'], {
    ...line('M0-7L1.7-1.7L7 0L1.7 1.7L0 7L-1.7 1.7L-7 0L-1.7-1.7Z', '#F2C14E', 1.4),
    found: true,
  }),
];

export const skinOf = (id: string) => SKINS.find((s) => s.id === id) ?? SKINS[0]!;

/** Draws a marble of radius `r` centred on x, y, with its shadow below. */
export function drawBall(ctx: CanvasRenderingContext2D, s: Skin, x: number, y: number, r: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r / 25, r / 25);
  ctx.fillStyle = 'rgba(40,15,0,.38)';
  ctx.beginPath();
  ctx.ellipse(5.5, 11.25, 25, 19.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Light from the upper left.
  const glass = ctx.createRadialGradient(-6, -9, 0, -6, -9, 36);
  [0, 0.38, 0.82, 1].forEach((stop, i) => glass.addColorStop(stop, s.glass[i]!));
  const ball = new Path2D();
  ball.arc(0, 0, 25, 0, Math.PI * 2);
  ctx.fillStyle = glass;
  ctx.fill(ball);
  ctx.save();
  ctx.clip(ball);
  if (s.half) {
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = s.half;
    ctx.fillRect(-25, 0, 50, 25);
  }
  if (s.line) {
    ctx.globalAlpha = 0.88;
    ctx.scale(2.5, 2.5);
    ctx.strokeStyle = s.line.colour;
    ctx.lineWidth = s.line.width;
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D(s.line.d));
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(30,12,0,.4)';
  ctx.lineWidth = 1.4;
  ctx.stroke(ball);
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath();
  ctx.ellipse(-8.5, -10.5, 6.5, 4.5, -Math.PI / 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A small picture of a marble, for lists. */
export function ballPicture(s: Skin, size: number): HTMLCanvasElement {
  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.round(size * ratio);
  canvas.style.width = canvas.style.height = `${size}px`;
  drawBall(canvas.getContext('2d')!, s, canvas.width * 0.47, canvas.height * 0.45, canvas.width * 0.39);
  return canvas;
}
