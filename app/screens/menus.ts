/** Settings and what hangs under it, and the screen for a save that cannot be read. */
import { dateKey } from '../../core/daily';
import { readNotices } from '../../core/notices';
import { LEVELS } from '../../core/numbering';
import { coinLevelsDone, levelsDone, readSave, totalStars, writeSave, type SaveData, type SaveFile } from '../../core/save';
import notices from '../../THIRD-PARTY-NOTICES.md?raw';
import gpl from '../../LICENSE?raw';
import { icon, type Icon } from '../icons';
import { grant, nextNumber, onNumber } from '../progress';
import { saveFile, setReminder } from '../native';
import { buzz, changeSettings, isCalm, settings } from '../settings';
import { play } from '../sound';
import { copyNow, data, erase, load, newestCopy, putAside, replace, startFresh, today, type Loaded } from '../store';
import { bar, closeAll, num, open, view, type Screen } from '../ui';
import { reloadOnReturn, start } from './play';

const REPOSITORY = 'https://github.com/heapthread/birchroll';

type Toggle = 'sound' | 'vibration' | 'reducedMotion' | 'patterns' | 'traps' | 'summary' | 'notifications';
const TOGGLES: Record<Toggle, [Icon, string, string?]> = {
  sound: ['sound', 'Sound'],
  vibration: ['vibration', 'Vibration'],
  reducedMotion: ['motion', 'Reduced motion'],
  patterns: ['eye', 'Colour-blind aid', 'Patterns on walls and paint'],
  traps: ['warn', 'Traps', 'Levels you can get stuck in'],
  summary: ['stats', 'Level summary', 'The screen after each level'],
  notifications: ['bell', 'Notifications', 'One a day, when goals reset'],
};
const isOn = (key: Toggle) => (key === 'reducedMotion' ? isCalm() : settings()[key]);

export function settingsScreen(): Screen {
  const el = view('screen over', {
    toggle: async (value) => {
      const key = value as Toggle;
      const on = !isOn(key);
      if (key === 'notifications') changeSettings({ notifications: await setReminder(on) });
      else changeSettings({ [key]: on });
      if (key === 'traps') reloadOnReturn();
      if (key === 'vibration') buzz(12);
      if (key === 'sound' && settings().sound) play('hit');
      screen.draw();
    },
    mode: (mode) => (changeSettings({ mode: mode as SaveData['prefs']['mode'] }), screen.draw()),
    open: (name) => open({ backup: backupScreen, stats: statsScreen, about: aboutScreen, reset: resetScreen }[name]!()),
  });
  const screen: Screen = {
    el,
    draw: () => {
      const toggles = (Object.keys(TOGGLES) as Toggle[]).map((key) => {
        const [name, text, hint] = TOGGLES[key];
        const on = isOn(key);
        return `<button class="row toggle" role="switch" aria-checked="${on}" data-act="toggle" data-value="${key}">${icon(name)}<span>${text}${hint ? `<small>${hint}</small>` : ''}</span><i>${on ? 'On' : 'Off'}</i></button>`;
      });
      const modes = (['light', 'dark', 'system'] as const).map((m) => {
        const on = settings().mode === m;
        return `<button role="radio" aria-checked="${on}" data-act="mode" data-value="${m}">${on ? '✓ ' : ''}${m[0]!.toUpperCase()}${m.slice(1)}</button>`;
      });
      const links = (
        [
          ['backup', 'backup', 'Backup'],
          ['stats', 'stats', 'Statistics'],
          ['about', 'about', 'About'],
          ['reset', 'trash', 'Reset progress'],
        ] as const
      ).map(([id, image, text]) => link(id, image, text));
      el.innerHTML = `${bar('Settings')}<div class="scroll">
        <div class="card">${toggles.join('')}</div>
        <div class="segments" role="radiogroup" aria-label="Appearance">${modes.join('')}</div>
        <div class="card">${links.join('')}</div></div>`;
    },
  };
  return screen;
}

const link = (value: string, image: Icon, text: string, note = '') =>
  `<button class="row link" data-act="open" data-value="${value}">${icon(image)}<span>${text}${note ? `<small>${note}</small>` : ''}</span>${icon('next')}</button>`;

/** A screen that only shows something. */
function page(title: string, body: () => string): Screen {
  const el = view('screen over', {});
  return { el, draw: () => (el.innerHTML = `${bar(title)}<div class="scroll">${body()}</div>`) };
}

const summary = (d: SaveData) =>
  `<b>Level ${num(onNumber(d))} · ${num(d.coins)} coins</b><br>${num(totalStars(d))} stars · ${d.balls.length} skins`;

const time = (iso: string) => {
  const when = new Date(iso);
  const clock = when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const day = dateKey(when);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (day === today()) return `today ${clock}`;
  if (day === dateKey(yesterday)) return `yesterday ${clock}`;
  return `${when.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} ${clock}`;
};

/** The reminder on this phone follows what the progress just taken over says. */
const matchReminder = async () =>
  changeSettings({ notifications: await setReminder(data.prefs.notifications).catch(() => false) });

/** Asks for a file and reads it, or null if it is not an undamaged Birchroll backup. */
function pickBackup(then: (file: SaveFile | null) => void): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.addEventListener('change', async () => {
    const chosen = input.files?.[0];
    if (chosen) then(chosen.size < 5_000_000 ? readSave(await chosen.text()) : null);
  });
  input.click();
}

async function exportBackup(): Promise<string> {
  const name = `birchroll-${today()}.json`;
  return (await saveFile(name, writeSave(data, new Date()))) ? `Backup saved<br>${name}` : '';
}

function backupScreen(): Screen {
  let message = '';
  let incoming: SaveFile | null = null;
  let newest = '';
  const el = view('screen over', {
    export: async () => {
      message = await exportBackup().catch(() => "That file couldn't be written");
      screen.draw();
    },
    import: () =>
      pickBackup((file) => {
        incoming = file;
        message = file ? '' : "<b>That file couldn't be imported</b><br>It isn't a Birchroll backup. Nothing was changed.";
        screen.draw();
      }),
    keep: () => ((incoming = null), screen.draw()),
    replace: async () => {
      const file = incoming!;
      incoming = null;
      if ((await copyNow()) && (await replace(file.data))) {
        grant();
        await matchReminder();
        // The level behind belongs to the old progress.
        reloadOnReturn();
        message = 'Progress replaced';
      } else message = "<b>That file couldn't be imported</b><br>It couldn't be saved on this phone. Nothing was changed.";
      screen.draw();
    },
  });
  const screen: Screen = {
    el,
    draw: () => {
      const confirm = incoming
        ? `<div class="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="replace-title">
            <h2 id="replace-title">Replace your progress?</h2>
            <p class="card both"><small>ON THIS PHONE</small>${summary(data)}</p>
            <p class="card both"><small>IN THE FILE · ${new Date(incoming.saved).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</small>${summary(incoming.data)}</p>
            <p class="muted">Your current progress is saved as an automatic copy first.</p>
            <button class="big primary" data-act="keep">Keep what I have</button>
            <button class="wide danger" data-act="replace">Replace with file</button></div></div>`
        : '';
      el.innerHTML = `${bar('Backup')}<div class="scroll">
        <p class="muted">Your progress lives on this phone. Export a file to keep a copy or move to a new device.</p>
        <p class="card both">${summary(data)}</p>
        ${message ? `<p class="card both" role="status">${message}</p>` : ''}
        <p class="muted">Automatic copies: on<br>Last 3 kept on this phone${newest}</p></div>
        <button class="big primary" data-act="export">Export backup</button>
        <button class="wide" data-act="import">${icon('backup')}Import a file</button>${confirm}`;
    },
  };
  void newestCopy().then((file) => {
    if (!file) return;
    newest = ` · newest ${time(file.saved)}`;
    screen.draw();
  });
  return screen;
}

function statsScreen(): Screen {
  const el = view('screen over', { play: () => void start('1') });
  return {
    el,
    draw: () => {
      const done = levelsDone(data);
      const { daily } = data;
      const figure = (value: number | string, text: string) => `<div class="card"><b>${typeof value === 'number' ? num(value) : value}</b><small>${text}</small></div>`;
      el.innerHTML = `${bar('Statistics')}<div class="scroll"><div class="figures">
        ${figure(done, 'levels completed')}${figure(data.coinsEarned, 'coins earned')}
        ${figure(`${daily.streak} ${daily.streak === 1 ? 'day' : 'days'}`, 'current streak')}${figure(totalStars(data), 'stars')}
        ${done ? `${figure(daily.bestStreak, 'best streak, days')}${figure(coinLevelsDone(data), 'coin levels')}` : ''}</div>
        ${
          done
            ? `<div class="card all"><b>All ${num(LEVELS)} levels</b><div class="meter"><div style="width:${(100 * done) / LEVELS}%"></div></div><small>${Math.floor((100 * done) / LEVELS)}% painted</small></div>`
            : `<p class="muted">Nothing painted yet.</p><button class="big primary" data-act="play">Play level ${nextNumber()}</button>`
        }</div>`;
    },
  };
}

const escape = (text: string) => text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

function credits(): string {
  const { rows, paragraphs } = readNotices(notices);
  const cards = rows.map(
    ([what, version, licence, holder]) =>
      `<div class="card both"><b>${escape(what!)}</b><br>${escape(`${version} · ${licence}`)}<br><span class="muted">© ${escape(holder!)}</span></div>`,
  );
  return cards.join('') + paragraphs.map((text) => `<p class="muted">${escape(text)}</p>`).join('');
}

function aboutScreen(): Screen {
  const el = view('screen over', {
    open: (name) =>
      open(
        {
          license: () =>
            page('License', () => `<p>The code is free software under the GNU GPL, version 3 or later. Art and levels are under CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0).</p><pre>${escape(gpl)}</pre>`),
          privacy: privacyScreen,
          credits: () => page('Credits', credits),
        }[name]!(),
      ),
  });
  return {
    el,
    draw: () => {
      el.innerHTML = `${bar('About')}<div class="scroll">
        <img class="appicon" src="./icon.svg" alt=""><h2>Birchroll</h2><p class="muted">Version ${__VERSION__}</p>
        <div class="card"><p class="row source">${icon('about')}<span>Source code<small>${REPOSITORY}</small></span></p>
        ${link('license', 'about', 'License', 'GPL 3.0 or later')}${link('privacy', 'lock', 'Privacy')}${link('credits', 'about', 'Credits')}</div>
        <div class="card both"><b>Open fonts</b><br>Bricolage Grotesque, SIL OFL 1.1<br>Figtree, SIL OFL 1.1<br>Icons drawn for this game</div></div>`;
    },
  };
}

const privacyScreen = () =>
  page(
    'Privacy',
    () => `<h2>Nothing leaves this phone</h2><p>No account, ads, analytics or tracking IDs. The game needs no network.</p>
      <h3>What is stored</h3><p>Level progress, stars, coins, skins, settings and up to 3 automatic backup copies.</p>
      <h3>Permissions</h3><p>Vibration. Notifications only if you turn them on.</p>
      <h3>Delete it</h3><p>Settings › Reset progress erases saves and backup copies. Files you exported stay where you put them.</p>`,
  );

/** How long the button must be held. */
const HOLD = 3000;

function resetScreen(): Screen {
  let timer = 0;
  let message = '';
  const el = view('screen over', {
    export: () => void exportBackup(),
  });
  const stop = () => {
    clearTimeout(timer);
    el.querySelector('.hold')?.classList.remove('held');
  };
  const begin = (e: Event) => {
    const button = (e.target as Element).closest('.hold');
    if (!button || button.classList.contains('held')) return;
    button.classList.add('held');
    timer = window.setTimeout(async () => {
      await setReminder(false);
      message = (await erase()) ? '' : 'Not everything could be erased. Hold the button to try again.';
      if (message) return screen.draw();
      buzz(40);
      closeAll();
      void start('1');
    }, HOLD);
  };
  el.addEventListener('pointerdown', begin);
  el.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && !e.repeat && begin(e));
  for (const type of ['pointerup', 'pointercancel', 'pointerout', 'keyup']) el.addEventListener(type, stop);
  const screen: Screen = {
    el,
    closed: stop,
    draw: () => {
      const row = (text: string, value: string) => `<p class="row"><span>${text}</span><b>${value}</b></p>`;
      el.innerHTML = `${bar('Reset progress')}<div class="scroll">
        <p>This erases everything below from this phone. It can't be undone.</p>
        ${message ? `<p class="card both" role="status">${message}</p>` : ''}
        <div class="card">${row('Levels completed', num(levelsDone(data)))}${row('Coins', num(data.coins))}${row('Stars', num(totalStars(data)))}
        ${row('Skins and themes', num(data.balls.length + data.themes.length))}${row('Daily streak', `${data.daily.streak} ${data.daily.streak === 1 ? 'day' : 'days'}`)}</div></div>
        <button class="wide" data-act="export">${icon('backup')}Export a backup first</button>
        <button class="wide danger hold">Hold 3 s to erase</button>
        <button class="big primary" data-act="back">Keep my progress</button>`;
    },
  };
  return screen;
}

const PROBLEMS: Record<Exclude<Loaded, 'ok'>, string> = {
  damaged: 'The file on this phone is damaged.',
  missing: 'The save file is gone, but automatic copies are still here.',
  unreadable: "The phone didn't let the game read the file.",
};

/** Shown at start when the save cannot be used. Nothing is changed until the player chooses. */
export function recoveryScreen(found: Exclude<Loaded, 'ok'>, carryOn: () => void): Screen {
  let problem = found;
  let copy: SaveFile | null = null;
  let message = '';
  const done = async () => {
    closeAll();
    carryOn();
  };
  const say = (text: string) => ((message = text), screen.draw());
  const failed = "That didn't work: the phone couldn't save. Nothing was lost.";
  const use = async (next: SaveData) => {
    if (!(await putAside()) || !(await replace(next))) return say(failed);
    await matchReminder();
    await done();
  };
  const look = () =>
    newestCopy().then((file) => {
      copy = file;
      screen.draw();
    });
  const el = view('screen over', {
    restore: () => void use(copy!.data),
    import: () =>
      pickBackup((file) => (file ? void use(file.data) : say("That file isn't a Birchroll backup. Nothing was changed."))),
    fresh: async () => {
      if (!(await putAside()) || !(await startFresh())) return say(failed);
      await done();
    },
    retry: async () => {
      const result = await load();
      if (result === 'ok') return done();
      problem = result;
      message = 'Still no luck.';
      await look();
    },
  });
  const screen: Screen = {
    el,
    back: () => {},
    draw: () => {
      el.innerHTML = `${'<div class="grow"></div>'}${icon('warn')}<h2>We couldn't read your save</h2>
        <p class="muted">${PROBLEMS[problem]} We haven't changed or deleted anything.</p>
        ${
          copy
            ? `<div class="card both"><b>Automatic copy found</b><br>${time(copy.saved)} · Level ${num(onNumber(copy.data))}</div>`
            : ''
        }
        ${message ? `<p role="status">${message}</p>` : ''}<div class="grow"></div>
        ${problem === 'unreadable' ? '<button class="big primary" data-act="retry">Try again</button>' : ''}
        ${copy ? `<button class="${problem === 'unreadable' ? 'wide' : 'big primary'}" data-act="restore">Restore that copy</button>` : ''}
        <button class="wide" data-act="import">${icon('backup')}Import a backup file</button>
        <button class="wide" data-act="fresh">Start fresh, keep the old file</button>`;
    },
  };
  void look();
  return screen;
}
