import { describe, expect, it } from 'vitest';
import { canClaimLogin, claimGoal, claimLogin, isPaused, newDaily, record, roll } from '../core/daily';
import { LOGIN } from '../core/economy';

const finishAll = (d: ReturnType<typeof newDaily>) => {
  for (let i = 0; i < 5; i++) record(d, 100, true);
};

describe('daily goals', () => {
  it('pays each goal once', () => {
    const d = newDaily('2026-03-01');
    finishAll(d);
    expect(claimGoal(d, '2026-03-01', 0)).toBe(100);
    expect(claimGoal(d, '2026-03-01', 0)).toBe(0);
  });

  it('pays finished, unclaimed goals when the day changes', () => {
    const d = newDaily('2026-03-01');
    finishAll(d);
    claimGoal(d, '2026-03-01', 0);
    expect(roll(d, '2026-03-02')).toBe(250);
    expect(roll(d, '2026-03-02')).toBe(0);
    expect(d.finished).toBe(0);
  });

  it('cannot be paid again by setting the clock back', () => {
    const d = newDaily('2026-03-05');
    finishAll(d);
    claimGoal(d, '2026-03-05', 0);
    claimLogin(d, '2026-03-05');
    expect(isPaused(d, '2026-03-04')).toBe(true);
    expect(roll(d, '2026-03-04')).toBe(0);
    expect(claimLogin(d, '2026-03-04')).toBe(0);
    expect(claimGoal(d, '2026-03-04', 1)).toBe(0);
    // Back on the right date, what was claimed stays claimed.
    expect(claimGoal(d, '2026-03-05', 0)).toBe(0);
    expect(claimLogin(d, '2026-03-05')).toBe(0);
  });

  it('recovers when a date set ahead by mistake is put right', () => {
    const d = newDaily('2026-03-01');
    roll(d, '2030-01-01');
    roll(d, '2026-03-01');
    expect(d.day).toBe('2026-03-01');
  });

  it('keeps the seven-day cycle but restarts the streak after a missed day', () => {
    const d = newDaily('2026-02-27');
    expect(claimLogin(d, '2026-02-27')).toBe(LOGIN[0]);
    expect(claimLogin(d, '2026-02-28')).toBe(LOGIN[1]);
    // Over a month end.
    expect(claimLogin(d, '2026-03-01')).toBe(LOGIN[2]);
    expect(d.streak).toBe(3);
    expect(claimLogin(d, '2026-03-09')).toBe(LOGIN[3]);
    expect(d.streak).toBe(1);
    expect(d.bestStreak).toBe(3);
    expect(canClaimLogin(d, '2026-03-09')).toBe(false);
  });
});
