/** Every sound is computed here, so there are no audio files and nothing to license. */

const RATE = 44100;
let context: AudioContext | null = null;
const buffers = new Map<string, AudioBuffer>();

/** A struck wooden bar: a few partials, each dying at its own speed. */
function strike(out: Float32Array, at: number, pitch: number, loud: number, ring: number): void {
  const partials = [
    [1, 1, 1],
    [2.76, 0.32, 0.45],
    [5.4, 0.1, 0.2],
  ] as const;
  const from = Math.floor(at * RATE);
  for (const [ratio, level, length] of partials) {
    const decay = ring * length;
    for (let i = from; i < out.length; i++) {
      const t = (i - from) / RATE;
      const gain = loud * level * Math.exp(-t / decay) * Math.min(1, t / 0.002);
      out[i]! += gain * Math.sin(2 * Math.PI * pitch * ratio * t);
    }
  }
}

function make(name: string): Float32Array {
  if (name === 'hit') {
    const out = new Float32Array(RATE * 0.12);
    strike(out, 0, 196, 0.5, 0.025);
    // The click of glass on wood.
    let seed = 1;
    for (let i = 0; i < RATE * 0.006; i++) {
      seed = (seed * 16807) % 2147483647;
      out[i]! += (seed / 1073741824 - 1) * 0.25 * (1 - i / (RATE * 0.006));
    }
    return out;
  }
  if (name === 'coin') {
    const out = new Float32Array(RATE * 0.22);
    strike(out, 0, 1567.98, 0.16, 0.05);
    strike(out, 0.045, 2093, 0.14, 0.07);
    return out;
  }
  const out = new Float32Array(RATE * 1.3);
  [523.25, 659.25, 783.99].forEach((pitch, i) => strike(out, i * 0.11, pitch, 0.3, 0.22));
  strike(out, 0.36, 1046.5, 0.26, 0.4);
  return out;
}

function ready(): AudioContext | null {
  try {
    context ??= new AudioContext({ latencyHint: 'interactive' });
    if (context.state === 'suspended') void context.resume();
  } catch {
    return null;
  }
  return context;
}

/** Call from a touch, so the first real sound is not late. */
export const wakeSound = () => void ready();

export function play(name: 'hit' | 'done' | 'coin', rate = 1, delay = 0): void {
  const audio = ready();
  if (!audio) return;
  let buffer = buffers.get(name);
  if (!buffer) {
    const data = make(name);
    buffer = audio.createBuffer(1, data.length, RATE);
    buffer.getChannelData(0).set(data);
    buffers.set(name, buffer);
  }
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  source.connect(audio.destination);
  source.start(audio.currentTime + delay / 1000);
}

document.addEventListener('visibilitychange', () => {
  if (context && document.hidden) void context.suspend();
});
