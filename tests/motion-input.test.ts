import { describe, expect, it } from 'vitest';
import { MoveQueue, swipeDir } from '../core/input';
import { distanceAt, planSlide, timeAt } from '../core/motion';

describe('slide motion', () => {
  it('takes 70 ms a tile, at most 420', () => {
    expect(planSlide(3).duration).toBe(210);
    expect(planSlide(12).duration).toBe(420);
  });

  it.each([1, 2, 3, 6, 11])('moves forward smoothly over %i tiles', (tiles) => {
    const s = planSlide(tiles);
    let last = 0;
    for (let t = 0; t <= s.duration; t++) {
      const d = distanceAt(s, t);
      expect(d).toBeGreaterThanOrEqual(last);
      expect(d - last).toBeLessThanOrEqual(s.speed + 1e-9);
      last = d;
    }
    expect(distanceAt(s, s.duration)).toBe(tiles);
    expect(distanceAt(s, timeAt(s, tiles / 2))).toBeCloseTo(tiles / 2, 3);
  });
});

describe('input', () => {
  it('reads the main axis once past the threshold', () => {
    expect(swipeDir(10, 4, 24)).toBeNull();
    expect(swipeDir(30, 12, 24)).toBe('right');
    expect(swipeDir(-5, -40, 24)).toBe('up');
  });

  it('keeps buffered swipes in order', () => {
    const q = new MoveQueue(2);
    q.push('up');
    q.push('left');
    q.push('down');
    expect([q.shift(), q.shift(), q.shift()]).toEqual(['up', 'left', undefined]);
  });
});
