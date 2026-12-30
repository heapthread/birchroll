/** Makes one batch of candidate mazes. The batch's seed alone decides what comes out. */
import { parentPort } from 'node:worker_threads';
import { generate, type Style } from '../core/generator.ts';
import { int, rng } from '../core/rng.ts';
import { measure, type Entry } from './measure.ts';

export interface Job {
  id: number;
  w: number;
  h: number;
  style: Style;
  seed: number;
  tries: number;
}

parentPort!.on('message', (job: Job) => {
  const random = rng(job.seed);
  const seen = new Set<string>();
  const out: Entry[] = [];
  for (let i = 0; i < job.tries; i++) {
    const made = generate(job.style, job.w, job.h + int(random, 0, 1), random);
    if (!made) continue;
    const key = made.rows.join('/');
    if (seen.has(key)) continue;
    seen.add(key);
    const entry = measure(made.rows, job.style, true);
    if (entry) out.push(entry);
  }
  parentPort!.postMessage({ id: job.id, out });
});
