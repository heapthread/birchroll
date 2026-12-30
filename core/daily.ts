/**
 * Daily goals and the login reward, worked out from calendar dates written "YYYY-MM-DD".
 * A day's rewards are paid once. A clock set back cannot pay them again.
 */
import { GOALS, LOGIN } from './economy.ts';

export interface Daily {
  /** The date the three counters belong to. */
  day: string;
  finished: number;
  painted: number;
  threeStars: number;
  claimed: boolean[];
  /** Date of the last login reward. */
  loginOn: string | null;
  /** Login rewards claimed so far; its remainder by 7 is the place in the cycle. */
  logins: number;
  /** The latest date on which anything was claimed. */
  latestClaim: string | null;
  streak: number;
  bestStreak: number;
}

export const dateKey = (d: Date) =>
  `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;

const dayBefore = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return dateKey(new Date(y!, m! - 1, d! - 1, 12));
};

export const newDaily = (today: string): Daily => ({
  day: today,
  finished: 0,
  painted: 0,
  threeStars: 0,
  claimed: GOALS.map(() => false),
  loginOn: null,
  logins: 0,
  latestClaim: null,
  streak: 0,
  bestStreak: 0,
});

/** True while the phone's date is earlier than the last claim. */
export const isPaused = (daily: Daily, today: string) => daily.latestClaim !== null && today < daily.latestClaim;

export const progress = (daily: Daily, goal: number) =>
  Math.min(GOALS[goal]!.need, [daily.finished, daily.painted, daily.threeStars][goal]!);

const done = (daily: Daily, goal: number) => progress(daily, goal) >= GOALS[goal]!.need;

/**
 * Moves the counters to today. Goals that were finished but not claimed are paid,
 * so missing midnight costs nothing. Returns the coins that pays.
 */
export function roll(daily: Daily, today: string): number {
  if (today === daily.day || isPaused(daily, today)) return 0;
  const later = today > daily.day;
  // Back from a date that was set ahead: only start again if nothing was claimed today.
  if (!later && daily.latestClaim === today) return 0;
  let paid = 0;
  if (later)
    GOALS.forEach((g, i) => {
      if (done(daily, i) && !daily.claimed[i]) {
        paid += g.pays;
        daily.latestClaim = daily.latestClaim === null || daily.day > daily.latestClaim ? daily.day : daily.latestClaim;
      }
    });
  Object.assign(daily, { day: today, finished: 0, painted: 0, threeStars: 0, claimed: GOALS.map(() => false) });
  return paid;
}

/** A level was finished today. */
export function record(daily: Daily, tiles: number, threeStar: boolean): void {
  daily.finished++;
  daily.painted += tiles;
  if (threeStar) daily.threeStars++;
}

export const canClaimGoal = (daily: Daily, today: string, goal: number) =>
  !isPaused(daily, today) && daily.day === today && done(daily, goal) && !daily.claimed[goal];

/** Returns the coins paid, or 0 if there was nothing to claim. */
export function claimGoal(daily: Daily, today: string, goal: number): number {
  if (!canClaimGoal(daily, today, goal)) return 0;
  daily.claimed[goal] = true;
  daily.latestClaim = today;
  return GOALS[goal]!.pays;
}

export const canClaimLogin = (daily: Daily, today: string) =>
  !isPaused(daily, today) && (daily.loginOn === null || today > daily.loginOn);

export function claimLogin(daily: Daily, today: string): number {
  if (!canClaimLogin(daily, today)) return 0;
  const coins = LOGIN[daily.logins % LOGIN.length]!;
  // A missed day restarts the streak but not the seven-day cycle.
  daily.streak = daily.loginOn === dayBefore(today) ? daily.streak + 1 : 1;
  daily.bestStreak = Math.max(daily.bestStreak, daily.streak);
  daily.loginOn = today;
  daily.latestClaim = today;
  daily.logins++;
  return coins;
}

export const somethingWaiting = (daily: Daily, today: string) =>
  canClaimLogin(daily, today) || GOALS.some((_, i) => canClaimGoal(daily, today, i));
