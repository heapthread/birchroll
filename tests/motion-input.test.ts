import { describe, expect, it } from 'vitest';
import { MoveQueue, Stroke, swipeDir } from '../core/input';
import { distanceAt, planSlide, timeAt } from '../core/motion';
import { readNotices } from '../core/notices';
import notices from '../THIRD-PARTY-NOTICES.md?raw';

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

describe('a finger held down', () => {
  /** Drags through the points in small steps and lists the swipes made. */
  const drag = (...points: [number, number][]) => {
    let [x, y] = points[0]!;
    const stroke = new Stroke(x, y);
    const made: string[] = [];
    for (const [tx, ty] of points.slice(1)) {
      const steps = Math.ceil(Math.max(Math.abs(tx - x), Math.abs(ty - y)) / 3);
      const [fx, fy] = [x, y];
      for (let i = 1; i <= steps; i++) {
        [x, y] = [fx + ((tx - fx) * i) / steps, fy + ((ty - fy) * i) / steps];
        const dir = stroke.move(x, y);
        if (dir) made.push(dir);
      }
    }
    const last = stroke.end(x, y);
    if (last) made.push(last);
    return made;
  };

  it('swipes again at each turn', () => {
    expect(drag([0, 0], [100, 0], [100, 80], [20, 80], [20, 0])).toEqual(['right', 'down', 'left', 'up']);
  });

  it('gives one swipe for a long straight drag, however far', () => {
    expect(drag([0, 0], [400, 30])).toEqual(['right']);
  });

  it('turns back after a short return', () => {
    expect(drag([0, 0], [200, 0], [165, 0])).toEqual(['right', 'left']);
  });

  it('follows a turn that drifts a little', () => {
    expect(drag([0, 0], [100, 0], [115, 90])).toEqual(['right', 'down']);
  });

  it('still counts a short flick, but not a wobble before lifting', () => {
    expect(drag([0, 0], [15, 2])).toEqual(['right']);
    expect(drag([0, 0], [60, 0], [60, 18])).toEqual(['right']);
  });
});

describe('credits', () => {
  it('reads the notices without their markup', () => {
    const { rows, paragraphs } = readNotices(notices);
    expect(rows.length).toBeGreaterThan(3);
    for (const row of rows) expect(row).toHaveLength(4);
    expect(paragraphs.length).toBeGreaterThan(0);
    expect(JSON.stringify([rows, paragraphs])).not.toMatch(/[`|#]/);
  });
});
