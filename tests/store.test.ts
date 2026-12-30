import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newSave, readSave, writeSave } from '../core/save';

/** The phone's files, with switches that make reading or writing fail. */
const phone = vi.hoisted(() => ({ files: new Map<string, string>(), unreadable: new Set<string>(), full: false }));

vi.mock('@capacitor/filesystem', () => {
  const need = (path: string) => {
    if (!phone.files.has(path)) throw new Error('File does not exist');
  };
  return {
    Directory: { Data: 'DATA' },
    Encoding: { UTF8: 'utf8' },
    Filesystem: {
      readdir: async () => ({ files: [...phone.files.keys()].map((name) => ({ name })) }),
      readFile: async ({ path }: { path: string }) => {
        need(path);
        if (phone.unreadable.has(path)) throw new Error('Input/output error');
        return { data: phone.files.get(path) };
      },
      writeFile: async ({ path, data }: { path: string; data: string }) => {
        if (phone.full) throw new Error('No space left on device');
        phone.files.set(path, data);
      },
      rename: async ({ from, to }: { from: string; to: string }) => {
        need(from);
        phone.files.set(to, phone.files.get(from)!);
        phone.files.delete(from);
      },
      deleteFile: async ({ path }: { path: string }) => {
        need(path);
        phone.files.delete(path);
      },
    },
  };
});
vi.mock('../app/native', () => ({ native: true }));

const fileWith = (coins: number) => writeSave({ ...newSave('2026-03-01'), coins }, new Date('2026-03-01T12:00:00Z'));
const saved = (name = 'save.json') => readSave(phone.files.get(name)!)!.data;

/** The store as it is when the app has just started. */
async function fresh() {
  vi.resetModules();
  return import('../app/store');
}

describe('store', () => {
  beforeEach(() => {
    phone.files.clear();
    phone.unreadable.clear();
    phone.full = false;
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('starts a first run', async () => {
    const store = await fresh();
    expect(await store.load()).toBe('ok');
    expect(saved().coins).toBe(0);
  });

  it('leaves a save it cannot read alone', async () => {
    phone.files.set('save.json', fileWith(500));
    phone.unreadable.add('save.json');
    const store = await fresh();
    expect(await store.load()).toBe('unreadable');
    // As when the app is put in the background from the recovery screen.
    await store.commit();
    expect(saved().coins).toBe(500);
    phone.unreadable.clear();
    expect(await store.load()).toBe('ok');
    expect(store.data.coins).toBe(500);
  });

  it('writes nothing before the save is read, or over a damaged one', async () => {
    phone.files.set('save.json', 'half a fi');
    const store = await fresh();
    await store.commit();
    expect(await store.load()).toBe('damaged');
    await store.commit();
    expect(phone.files.get('save.json')).toBe('half a fi');
    expect(await store.putAside()).toBe(true);
    expect(await store.startFresh()).toBe(true);
    expect([...phone.files].find(([name]) => name.startsWith('damaged-'))![1]).toBe('half a fi');
    expect(saved().coins).toBe(0);
  });

  it('does not take a lost save for a first run', async () => {
    phone.files.set('copy-1.json', fileWith(500));
    const store = await fresh();
    expect(await store.load()).toBe('missing');
    expect(phone.files.has('save.json')).toBe(false);
    expect((await store.newestCopy())!.data.coins).toBe(500);
  });

  it('reads the temporary file of an interrupted write', async () => {
    phone.files.set('save.json.tmp', fileWith(70));
    const store = await fresh();
    expect(await store.load()).toBe('ok');
    expect(store.data.coins).toBe(70);
  });

  it('says when a write fails, and when writing works again', async () => {
    const store = await fresh();
    await store.load();
    const said: boolean[] = [];
    store.onSave((ok) => said.push(ok));
    phone.full = true;
    expect(await store.commit()).toBe(false);
    phone.full = false;
    expect(await store.commit()).toBe(true);
    expect(said).toEqual([false, true]);
  });

  it('keeps the old progress if new progress cannot be written', async () => {
    phone.files.set('save.json', fileWith(500));
    const store = await fresh();
    await store.load();
    phone.full = true;
    expect(await store.copyNow()).toBe(false);
    expect(await store.replace(newSave('2026-03-01'))).toBe(false);
    expect(store.data.coins).toBe(500);
    expect(saved().coins).toBe(500);
  });

  it('erases the save and every copy', async () => {
    phone.files.set('save.json', fileWith(500));
    phone.files.set('save.json.tmp', fileWith(400));
    const store = await fresh();
    await store.load();
    expect(await store.erase()).toBe(true);
    for (const name of phone.files.keys()) expect(saved(name).coins).toBe(0);
  });
});
