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
  read(name: string): Promise<string | null>;
  write(name: string, text: string): Promise<void>;
  remove(name: string): Promise<void>;
}

const phoneDisk: Disk = {
  async read(name) {
    try {
      const { data } = await Filesystem.readFile({ path: name, directory: Directory.Data, encoding: Encoding.UTF8 });
      return data as string;
    } catch {
      return null;
    }
  },
  async write(name, text) {
    const temporary = `${name}.tmp`;
    await Filesystem.writeFile({ path: temporary, data: text, directory: Directory.Data, encoding: Encoding.UTF8 });
    await Filesystem.rename({ from: temporary, to: name, directory: Directory.Data, toDirectory: Directory.Data });
  },
  async remove(name) {
    await Filesystem.deleteFile({ path: name, directory: Directory.Data }).catch(() => {});
  },
};

const browserDisk: Disk = {
  read: async (name) => localStorage.getItem(`birchroll.file.${name}`),
  write: async (name, text) => localStorage.setItem(`birchroll.file.${name}`, text),
  remove: async (name) => localStorage.removeItem(`birchroll.file.${name}`),
};

const disk = native ? phoneDisk : browserDisk;

const MAIN = 'save.json';
const COPIES = ['copy-1.json', 'copy-2.json', 'copy-3.json'];
/** A copy is taken at most this often while playing. */
const COPY_EVERY = 10 * 60 * 1000;

export let data: SaveData = newSave(dateKey(new Date()));
export const today = () => dateKey(new Date());

let lastCopy = 0;
/** Writes happen one after another. */
let queue: Promise<unknown> = Promise.resolve();
const inTurn = (job: () => Promise<void>) => (queue = queue.then(job).catch((e) => console.error(e)));

/** Writes the state as it is now. */
export function commit(): Promise<unknown> {
  const text = writeSave(data, new Date());
  const copyDue = Date.now() - lastCopy > COPY_EVERY;
  if (copyDue) lastCopy = Date.now();
  return inTurn(async () => {
    await disk.write(MAIN, text);
    if (copyDue) await rotate(text);
  });
}

async function rotate(text: string): Promise<void> {
  for (let i = COPIES.length - 1; i > 0; i--) {
    const older = await disk.read(COPIES[i - 1]!);
    if (older !== null) await disk.write(COPIES[i]!, older);
  }
  await disk.write(COPIES[0]!, text);
}

/** The newest copy that can be read. */
export async function newestCopy(): Promise<SaveFile | null> {
  for (const name of COPIES) {
    const text = await disk.read(name);
    const file = text === null ? null : readSave(text);
    if (file) return file;
  }
  return null;
}

/** Keeps a copy of the state as it is, whatever the time. */
export function copyNow(): Promise<unknown> {
  const text = writeSave(data, new Date());
  lastCopy = Date.now();
  return inTurn(() => rotate(text));
}

export async function replace(next: SaveData): Promise<void> {
  data = next;
  refreshDay();
  await commit();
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

/** Returns false if there is a save that cannot be read. Nothing is changed then. */
export async function load(): Promise<boolean> {
  const main = await disk.read(MAIN);
  // A write that stopped between the two steps leaves only the temporary file.
  const text = main ?? (await disk.read(`${MAIN}.tmp`));
  if (text !== null) {
    const file = readSave(text);
    if (!file) return false;
    data = file.data;
    await copyNow();
  } else {
    // First run of this version: carry over what the earlier builds kept. Their entries stay.
    const old = fromStorage('birchroll.playtest');
    data = fromPlaytest(old, fromStorage('birchroll.settings'), THEMES.map((t) => t.name), today());
    data.daily = newDaily(today());
  }
  refreshDay();
  await commit();
  return true;
}

/** Puts the damaged file aside under another name and begins again. */
export async function startFresh(): Promise<void> {
  const damaged = await disk.read(MAIN);
  if (damaged !== null) await disk.write(`damaged-${Date.now()}.json`, damaged);
  data = newSave(today());
  await commit();
}

/** Erases the save and the automatic copies. */
export async function erase(): Promise<void> {
  data = newSave(today());
  localStorage.removeItem('birchroll.playtest');
  localStorage.removeItem('birchroll.settings');
  await inTurn(async () => {
    for (const name of [MAIN, ...COPIES]) await disk.remove(name);
  });
  lastCopy = Date.now();
  await commit();
}
