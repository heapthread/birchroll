/**
 * The save on the phone. It is written to a temporary file and renamed into place, and
 * three rotating copies are kept. In a browser, local storage stands in for the files.
 */
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { dateKey, newDaily, roll } from '../core/daily';
import { fromPlaytest, newSave, readSave, writeSave, type SaveData, type SaveFile } from '../core/save';
import { native } from './native';
import { THEMES } from './themes';

interface Disk {
  /** Null only if there is no such file. A file that is there and cannot be read throws. */
  read(name: string): Promise<string | null>;
  write(name: string, text: string): Promise<void>;
  /** These two do nothing if there is no such file. */
  remove(name: string): Promise<void>;
  rename(from: string, to: string): Promise<void>;
}

/** Passes an error on unless the file it was about does not exist. */
async function unlessMissing(name: string, error: unknown): Promise<void> {
  const { files } = await Filesystem.readdir({ path: '', directory: Directory.Data });
  if (files.some((f) => f.name === name)) throw error;
}

const phoneDisk: Disk = {
  async read(name) {
    try {
      const { data } = await Filesystem.readFile({ path: name, directory: Directory.Data, encoding: Encoding.UTF8 });
      return data as string;
    } catch (e) {
      await unlessMissing(name, e);
      return null;
    }
  },
  async write(name, text) {
    const temporary = `${name}.tmp`;
    await Filesystem.writeFile({ path: temporary, data: text, directory: Directory.Data, encoding: Encoding.UTF8 });
    await phoneDisk.rename(temporary, name);
  },
  async remove(name) {
    await Filesystem.deleteFile({ path: name, directory: Directory.Data }).catch((e) => unlessMissing(name, e));
  },
  async rename(from, to) {
    await Filesystem.rename({ from, to, directory: Directory.Data, toDirectory: Directory.Data }).catch((e) =>
      unlessMissing(from, e),
    );
  },
};

const browserDisk: Disk = {
  read: async (name) => localStorage.getItem(`birchroll.file.${name}`),
  write: async (name, text) => localStorage.setItem(`birchroll.file.${name}`, text),
  remove: async (name) => localStorage.removeItem(`birchroll.file.${name}`),
  async rename(from, to) {
    const text = localStorage.getItem(`birchroll.file.${from}`);
    if (text === null) return;
    localStorage.setItem(`birchroll.file.${to}`, text);
    localStorage.removeItem(`birchroll.file.${from}`);
  },
};

const disk = native ? phoneDisk : browserDisk;

const MAIN = 'save.json';
const COPIES = ['copy-1.json', 'copy-2.json', 'copy-3.json'];
/** A copy is taken at most this often while playing. */
const COPY_EVERY = 10 * 60 * 1000;

export let data: SaveData = newSave(dateKey(new Date()));
export const today = () => dateKey(new Date());

let lastCopy = 0;
/** Nothing is written until a save has been read or a new one chosen, so that none is lost. */
let ready = false;
let report: (saved: boolean) => void = () => {};
/** Says after each write of the save whether it worked. */
export const onSave = (fn: (saved: boolean) => void) => (report = fn);

/** Writes happen one after another. Resolves to false if this one failed. */
let queue: Promise<unknown> = Promise.resolve();
function inTurn(job: () => Promise<void>): Promise<boolean> {
  const done = queue.then(job).then(
    () => true,
    (e) => (console.error(e), false),
  );
  queue = done;
  return done;
}

/** Writes the state as it is now. */
export function commit(): Promise<boolean> {
  if (!ready) return Promise.resolve(false);
  const text = writeSave(data, new Date());
  const copyDue = Date.now() - lastCopy > COPY_EVERY;
  if (copyDue) lastCopy = Date.now();
  const written = inTurn(() => disk.write(MAIN, text)).then((ok) => (report(ok), ok));
  if (copyDue)
    void inTurn(() => rotate(text)).then((ok) => {
      // The next write tries the copy again.
      if (!ok) lastCopy = 0;
    });
  return written;
}

/** A copy that cannot be read, or null if there is none or it cannot be. */
const peek = (name: string) => disk.read(name).catch(() => null);

async function rotate(text: string): Promise<void> {
  for (let i = COPIES.length - 1; i > 0; i--) {
    const older = await peek(COPIES[i - 1]!);
    if (older !== null) await disk.write(COPIES[i]!, older);
  }
  await disk.write(COPIES[0]!, text);
}

/** The newest copy that can be read. */
export async function newestCopy(): Promise<SaveFile | null> {
  for (const name of COPIES) {
    const text = await peek(name);
    const file = text === null ? null : readSave(text);
    if (file) return file;
  }
  return null;
}

/** Keeps a copy of the state as it is, whatever the time. */
export function copyNow(): Promise<boolean> {
  const text = writeSave(data, new Date());
  lastCopy = Date.now();
  return inTurn(() => rotate(text));
}

/** Changes over to other progress. If it cannot be written, nothing changes and it returns false. */
export async function replace(next: SaveData): Promise<boolean> {
  const before = data;
  const wasReady = ready;
  data = next;
  ready = true;
  refreshDay();
  const ok = await commit();
  if (!ok) {
    data = before;
    ready = wasReady;
  }
  return ok;
}

/** Pays what was finished on an earlier day and starts today's goals. */
export function refreshDay(): void {
  const paid = roll(data.daily, today());
  earn(paid);
}

export function earn(coins: number): void {
  data.coins += coins;
  data.coinsEarned += coins;
}

function fromStorage(key: string): Record<string, unknown> {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}');
  } catch {
    return {};
  }
}

export type Loaded = 'ok' | 'damaged' | 'missing' | 'unreadable';

/** Anything but 'ok' leaves every file as it is. */
export async function load(): Promise<Loaded> {
  let text: string | null;
  try {
    // A write that stopped between the two steps leaves only the temporary file.
    text = (await disk.read(MAIN)) ?? (await disk.read(`${MAIN}.tmp`));
    // Copies without a save mean that the save was lost, not that this is a first run.
    if (text === null) for (const name of COPIES) if ((await disk.read(name)) !== null) return 'missing';
  } catch (e) {
    console.error(e);
    return 'unreadable';
  }
  if (text !== null) {
    const file = readSave(text);
    if (!file) return 'damaged';
    data = file.data;
    ready = true;
    await copyNow();
  } else {
    // First run of this version: carry over what the earlier builds kept. Their entries stay.
    const old = fromStorage('birchroll.playtest');
    data = fromPlaytest(old, fromStorage('birchroll.settings'), THEMES.map((t) => t.name), today());
    data.daily = newDaily(today());
    ready = true;
  }
  refreshDay();
  await commit();
  return 'ok';
}

/**
 * Renames the save that could not be used, so that choosing other progress does not write over it.
 * Returns false if that fails.
 */
export const putAside = () => inTurn(() => disk.rename(MAIN, `damaged-${Date.now()}.json`));

/** Begins again, after `putAside`. */
export const startFresh = () => replace(newSave(today()));

/** Erases the save and the automatic copies. Returns false if something could not be erased. */
export async function erase(): Promise<boolean> {
  data = newSave(today());
  localStorage.removeItem('birchroll.playtest');
  localStorage.removeItem('birchroll.settings');
  // The copies go first, so that a stop part of the way cannot look like a lost save.
  const erased = await inTurn(async () => {
    for (const name of [...COPIES, `${MAIN}.tmp`, MAIN]) await disk.remove(name);
  });
  lastCopy = Date.now();
  const written = await commit();
  return erased && written;
}
