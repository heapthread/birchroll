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
