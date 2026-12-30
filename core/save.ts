/** What is remembered between runs, and the file it is written to. */
import { newDaily, type Daily } from './daily.ts';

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

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown) => Number.isInteger(v) && (v as number) >= 0;

/** Returns the file's contents, or null if it is not an undamaged Birchroll save. */
export function readSave(text: string): SaveFile | null {
  try {
    const file = JSON.parse(text) as SaveFile;
    const data = file.data;
    if (file.app !== 'birchroll' || file.version !== 1 || typeof file.saved !== 'string') return null;
    if (!isObject(data) || file.checksum !== hash(JSON.stringify(data))) return null;
    if (!isCount(data.coins) || !isCount(data.coinsEarned) || !isObject(data.results)) return null;
    if (!Array.isArray(data.balls) || !Array.isArray(data.themes) || typeof data.current !== 'string') return null;
    // Fields added later take their starting values.
    const start = newSave(file.saved.slice(0, 10));
    file.data = {
      ...start,
      ...data,
      seen: { ...start.seen, ...data.seen },
      daily: { ...start.daily, ...data.daily },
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
