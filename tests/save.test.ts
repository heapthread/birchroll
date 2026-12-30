import { describe, expect, it } from 'vitest';
import { fromPlaytest, highest, newSave, readSave, totalStars, writeSave } from '../core/save';
import { isTrapNumber, LEVELS, TRAP_FREE } from '../core/numbering';

const now = new Date('2026-03-01T12:00:00Z');

describe('save file', () => {
  it('reads back what was written', () => {
    const data = newSave('2026-03-01');
    data.coins = 370;
    data.results['1'] = [3, 2];
    expect(readSave(writeSave(data, now))!.data).toEqual(data);
  });

  it('refuses a changed, cut short or foreign file', () => {
    const data = newSave('2026-03-01');
    data.coins = 370;
    const text = writeSave(data, now);
    expect(readSave(text.replace('"coins":370', '"coins":999999'))).toBeNull();
    expect(readSave(text.slice(0, -20))).toBeNull();
    expect(readSave('{"hello":1}')).toBeNull();
    expect(readSave('not json')).toBeNull();
  });

  /** A file with a right checksum and whatever data is given. */
  const forged = (change: (data: any) => void) => {
    const data = newSave('2026-03-01');
    change(data);
    return writeSave(data, now);
  };

  it('refuses a file with a right checksum and wrong values', () => {
    const wrong: ((d: any) => void)[] = [
      (d) => (d.coins = -1),
      (d) => (d.coins = 1.5),
      (d) => (d.results = { '1': null }),
      (d) => (d.results = { '1': [4, 2] }),
      (d) => (d.results = { '1': [3, -2] }),
      (d) => (d.results = { '10001': [3, 2] }),
      (d) => (d.results = { c1001: [0, 2] }),
      (d) => (d.results = { x: [1, 1] }),
      (d) => (d.balls = [1]),
      (d) => (d.themes = 'Birch'),
      (d) => (d.ball = 7),
      (d) => (d.current = 'somewhere'),
      (d) => (d.current = '7t'),
      (d) => (d.daily.claimed = 'all'),
      (d) => (d.daily.day = 'today'),
      (d) => (d.daily.latestClaim = '<b>'),
      (d) => (d.daily.logins = null),
      (d) => (d.prefs.mode = 'neon'),
      (d) => (d.prefs.sound = 'yes'),
      (d) => (d.seen = []),
    ];
    for (const change of wrong) expect(readSave(forged(change)), `${change}`).toBeNull();
  });

  it('accepts every kind of result and fills in what is missing', () => {
    const text = forged((d) => {
      d.results = { '1': [1, 0], '10000': [3, 40], '501t': [2, 9], c1000: [0, 12] };
      d.current = 'c1000';
      delete d.prefs.summary;
      delete d.seen;
      d.daily.claimed = [true];
    });
    const data = readSave(text)!.data;
    expect(Object.keys(data.results)).toHaveLength(4);
    expect(data.prefs.summary).toBe(true);
    expect(data.seen.stars).toBe(false);
    expect(data.daily.claimed).toEqual([true, false, false]);
  });

  it('equips only what is owned, and keeps what everyone starts with', () => {
    const data = readSave(forged((d) => Object.assign(d, { balls: [], ball: 'galaxy', theme: 'Linen' })))!.data;
    expect(data.balls).toEqual(['cherry', 'ripple']);
    expect(data.ball).toBe('cherry');
    expect(data.theme).toBe('Birch');
  });

  it('takes over play-test progress', () => {
    const data = fromPlaytest(
      { level: 3, best: { '0': 2, '1': 5, '302': 9 }, stars: { '0': 3, '1': 2, '2': 1, '302': 3 }, hinted: true },
      { theme: 2, traps: false },
      ['Birch', 'Walnut', 'Cork'],
      '2026-03-01',
    );
    expect(data.results).toEqual({ '1': [3, 2], '2': [2, 5], '3': [1, 0] });
    expect(data.current).toBe('4');
    expect(highest(data)).toBe(3);
    expect(totalStars(data)).toBe(6);
    expect(data.theme).toBe('Cork');
    expect(data.prefs.traps).toBe(false);
  });
});

describe('numbering', () => {
  it('puts traps in about one level in five, never before 501 or on a tenth level', () => {
    const traps = Array.from({ length: LEVELS }, (_, i) => i + 1).filter(isTrapNumber);
    expect(traps.every((n) => n > TRAP_FREE && n % 10 !== 0)).toBe(true);
    expect(traps.length).toBe(1900);
  });
});
