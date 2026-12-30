/** What is remembered between runs, and the file it is written to. */
import { newDaily, type Daily } from './daily.ts';
import { COINS, LEVELS } from './numbering.ts';

export interface Prefs {
  sound: boolean;
  vibration: boolean;
  /** Absent follows the phone. */
  reducedMotion?: boolean;
  patterns: boolean;
  traps: boolean;
  /** Show the result screen after a level, or go straight on. */
  summary: boolean;
  mode: 'light' | 'dark' | 'system';
  grain: 'off' | 'soft' | 'full';
  /** One notification a day when goals reset. */
  notifications: boolean;
}

/** Stars earned and fewest moves, or 0 moves if not known. A coin level has no stars. */
export type Result = [stars: number, best: number];

export interface SaveData {
  coins: number;
  coinsEarned: number;
  /** By level: "7", "7t" for the trap-free twin of level 7, "c3" for coin level 3. */
  results: Record<string, Result>;
  balls: string[];
  themes: string[];
  ball: string;
  theme: string;
  /** The level to carry on with: a number, or "c3" for a coin level. */
  current: string;
  seen: { arrow: boolean; stars: boolean; coins: boolean; reminder: boolean };
  daily: Daily;
  prefs: Prefs;
}

export const newSave = (today: string): SaveData => ({
  coins: 0,
  coinsEarned: 0,
  results: {},
  balls: ['cherry', 'ripple'],
  themes: ['Birch'],
  ball: 'cherry',
  theme: 'Birch',
  current: '1',
  seen: { arrow: false, stars: false, coins: false, reminder: false },
  daily: newDaily(today),
  prefs: { sound: true, vibration: true, patterns: false, traps: true, summary: true, mode: 'system', grain: 'full', notifications: false },
});

export interface SaveFile {
  app: 'birchroll';
  version: 1;
  /** When it was written, as an ISO time. */
  saved: string;
  checksum: string;
  data: SaveData;
}

/** FNV-1a, enough to notice a damaged or half-written file. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}

export const writeSave = (data: SaveData, now: Date): string =>
  JSON.stringify({ app: 'birchroll', version: 1, saved: now.toISOString(), checksum: hash(JSON.stringify(data)), data } satisfies SaveFile);

type Check = (v: unknown) => boolean;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount: Check = (v) => Number.isSafeInteger(v) && (v as number) >= 0;
const isText: Check = (v) => typeof v === 'string';
const isFlag: Check = (v) => typeof v === 'boolean';
const isDate: Check = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const orNull = (check: Check): Check => (v) => v === null || check(v);
const listOf = (check: Check): Check => (v) => Array.isArray(v) && v.every(check);
const oneOf = (...allowed: string[]): Check => (v) => allowed.includes(v as string);

/** A group of fields. One that is missing was added later and takes its starting value. */
const fields = (rules: Record<string, Check>): Check => (v) =>
  v === undefined || (isObject(v) && Object.entries(rules).every(([key, check]) => v[key] === undefined || check(v[key])));

/** "7" or "c3", and among results also "7t". */
function isLevel(name: unknown, twins = false): boolean {
  const found = typeof name === 'string' ? /^(c?)([1-9]\d*)(t?)$/.exec(name) : null;
  if (!found) return false;
  const [, coin, number, twin] = found;
  if (twin && (coin || !twins)) return false;
  return Number(number) <= (coin ? COINS : LEVELS);
}

const isResults: Check = (v) =>
  isObject(v) &&
  Object.entries(v).every(
    ([level, r]) => isLevel(level, true) && Array.isArray(r) && r.length === 2 && isCount(r[0]) && r[0] <= 3 && isCount(r[1]),
  );

const isSeen = fields({ arrow: isFlag, stars: isFlag, coins: isFlag, reminder: isFlag });
const isDaily = fields({
  day: isDate,
  finished: isCount,
  painted: isCount,
  threeStars: isCount,
  claimed: listOf(isFlag),
  loginOn: orNull(isDate),
  logins: isCount,
  latestClaim: orNull(isDate),
  streak: isCount,
  bestStreak: isCount,
});
const isPrefs = fields({
  sound: isFlag,
  vibration: isFlag,
  reducedMotion: isFlag,
  patterns: isFlag,
  traps: isFlag,
  summary: isFlag,
  mode: oneOf('light', 'dark', 'system'),
  grain: oneOf('off', 'soft', 'full'),
  notifications: isFlag,
});

/** A checksum only shows that the file is as it was written, so every value is looked at too. */
const isSave = (d: Record<string, unknown>) =>
  isCount(d.coins) &&
  isCount(d.coinsEarned) &&
  isResults(d.results) &&
  listOf(isText)(d.balls) &&
  listOf(isText)(d.themes) &&
  (d.ball === undefined || isText(d.ball)) &&
  (d.theme === undefined || isText(d.theme)) &&
  isLevel(d.current) &&
  isSeen(d.seen) &&
  isDaily(d.daily) &&
  isPrefs(d.prefs);

/** Returns the file's contents, or null if it is not an undamaged Birchroll save. */
export function readSave(text: string): SaveFile | null {
  try {
    const file = JSON.parse(text) as SaveFile;
    if (!isObject(file) || file.app !== 'birchroll' || file.version !== 1) return null;
    if (typeof file.saved !== 'string' || Number.isNaN(Date.parse(file.saved))) return null;
    const data = file.data;
    if (!isObject(data) || file.checksum !== hash(JSON.stringify(data)) || !isSave(data)) return null;
    // Fields added later take their starting values.
    const start = newSave(file.saved.slice(0, 10));
    const balls = [...new Set([...start.balls, ...data.balls])];
    const themes = [...new Set([...start.themes, ...data.themes])];
    const daily = { ...start.daily, ...data.daily };
    file.data = {
      ...start,
      ...data,
      balls,
      themes,
      // Only something that is owned can be equipped.
      ball: balls.includes(data.ball) ? data.ball : start.ball,
      theme: themes.includes(data.theme) ? data.theme : start.theme,
      seen: { ...start.seen, ...data.seen },
      daily: { ...daily, claimed: start.daily.claimed.map((no, i) => daily.claimed[i] ?? no) },
      prefs: { ...start.prefs, ...data.prefs },
    };
    return file;
  } catch {
    return null;
  }
}

/** The highest numbered level finished, with or without traps. */
export function highest(data: SaveData): number {
  let top = 0;
  for (const key in data.results) if (key[0] !== 'c') top = Math.max(top, parseInt(key, 10));
  return top;
}

export const totalStars = (data: SaveData) => {
  const best = new Map<number, number>();
  for (const key in data.results) {
    if (key[0] === 'c') continue;
    const n = parseInt(key, 10);
    best.set(n, Math.max(best.get(n) ?? 0, data.results[key]![0]));
  }
  return [...best.values()].reduce((a, b) => a + b, 0);
};

export const levelsDone = (data: SaveData) =>
  new Set(Object.keys(data.results).filter((k) => k[0] !== 'c').map((k) => parseInt(k, 10))).size;

export const coinLevelsDone = (data: SaveData) => Object.keys(data.results).filter((k) => k[0] === 'c').length;

/** The play-test progress of the earlier builds, which counted levels from 0. */
export interface Playtest {
  level?: number;
  stars?: Record<string, number>;
  best?: Record<string, number>;
  hinted?: boolean;
}

export function fromPlaytest(old: Playtest, prefs: Record<string, unknown>, themeNames: string[], today: string): SaveData {
  const data = newSave(today);
  // Entries from 300 on were trap samples, which have no place in the numbered run.
  // The first builds kept only stars, so the fewest moves may be missing.
  for (const key of Object.keys({ ...old.stars, ...old.best })) {
    const i = Number(key);
    if (Number.isInteger(i) && i < 300) data.results[`${i + 1}`] = [old.stars?.[key] ?? 1, old.best?.[key] ?? 0];
  }
  const top = highest(data);
  const at = (old.level ?? 0) < 300 ? (old.level ?? 0) + 1 : top + 1;
  data.current = `${Math.max(1, Math.min(at, top + 1))}`;
  if (old.hinted) data.seen.stars = data.seen.arrow = true;
  for (const key of ['sound', 'vibration', 'reducedMotion', 'patterns', 'traps', 'mode', 'grain'] as const)
    if (prefs[key] !== undefined) (data.prefs as unknown as Record<string, unknown>)[key] = prefs[key];
  // A theme that was being tried out stays owned and equipped.
  const theme = themeNames[Number(prefs.theme)];
  if (theme && theme !== 'Birch') (data.themes.push(theme), (data.theme = theme));
  return data;
}
