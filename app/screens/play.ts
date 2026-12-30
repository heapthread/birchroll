/** The level screen, with what comes before a coin level and after any level. */
import { record } from '../../core/daily';
import { COINS_PER_TILE } from '../../core/economy';
import { stars } from '../../core/game';
import { LEVELS } from '../../core/numbering';
import { totalStars } from '../../core/save';
import { Board } from '../board';
import { icon, star } from '../icons';
import { isCoin, labelOf, loadLevel, numberOf, type Loaded } from '../levels';
import { lookFor } from '../look';
import { coinLevelAfter, grant, isOpen, nextNumber } from '../progress';
import { buzz, changeSettings, isCalm, settings } from '../settings';
import { play } from '../sound';
import { commit, data, earn, refreshDay } from '../store';
import { thumbnail } from '../thumb';
import { $, close, closeAll, coin, counter, flatCoin, num, only, open, top, view } from '../ui';

interface Hooks {
  home(): void;
  levels(): void;
  settings(): void;
}
let hooks: Hooks;

let loaded: Loaded | null = null;
/** The level on the screen, or the one on its way. */
export let playing = '';
/** Whether this coin level had been collected before it was started. */
let replay = false;
let ticket = 0;
/** Set when the maze on the screen has to be loaded again. */
let stale = false;
export let board: Board;

let timers: number[] = [];
const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
const stopTimers = () => {
  timers.forEach(clearTimeout);
  timers = [];
};

export function setUpPlay(h: Hooks): void {
  hooks = h;
  board = new Board($<HTMLCanvasElement>('canvas'), $('board'), {
    change: update,
    hit(tiles) {
      // A longer roll lands a little lower.
      if (settings().sound) play('hit', 1.12 - Math.min(tiles, 10) * 0.025);
      buzz(12);
    },
    pickup(delays) {
      if (!settings().sound) return;
      // One clink per coin, a little higher along the roll.
      delays.forEach((delay, i) => play('coin', 1 + Math.min(i, 8) * 0.04, delay));
    },
    done: finish,
  });
  $('play').addEventListener('click', (e) => {
    const act = (e.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'undo') (stopTimers(), board.undo());
    if (act === 'restart') board.restart();
    if (act === 'pause') open(pauseSheet());
  });
}

function update(): void {
  if (!board.game || !loaded) return;
  const { moves, paintedCount } = board.game.state;
  const total = board.game.level.floorCount;
  const coins = isCoin(playing);
  $('moves').textContent = `${moves}`;
  $('best').textContent = `${data.results[loaded.slot]?.[1] || '–'}`;
  $('target').textContent = `≤ ${loaded.target}`;
  $('count').textContent = `${paintedCount} / ${total}`;
  const progress = $('progress');
  progress.setAttribute('aria-valuenow', `${paintedCount}`);
  progress.setAttribute('aria-valuemax', `${total}`);
  (progress.firstElementChild as HTMLElement).style.width = `${(paintedCount / total) * 100}%`;
  $('canvas').setAttribute('aria-label', `Maze, ${paintedCount} of ${total} tiles painted`);
  $<HTMLButtonElement>('undo').disabled = !board.game.canUndo;
  const lost = board.isMoving ? 0 : board.game.unreachableCount();
  $('stuck').hidden = lost === 0;
  if (lost) $('stuck').querySelector('p')!.textContent = `${lost} ${lost === 1 ? "tile can't" : "tiles can't"} be reached any more.`;
  $('bonus-counter').innerHTML = coins
    ? replay
      ? counter(data.coins)
      : `<span class="counter">${coin()}+${num(paintedCount * COINS_PER_TILE)}</span>`
    : '';
  if (moves > 0 && !data.seen.arrow) {
    data.seen.arrow = true;
    void commit();
  }
  $('arrow').hidden = data.seen.arrow || playing !== '1';
}

/** Puts a level on the board. */
export async function start(name: string): Promise<void> {
  stopTimers();
  const mine = ++ticket;
  const next = await loadLevel(name, settings().traps);
  if (mine !== ticket) return;
  loaded = next;
  playing = name;
  stale = false;
  replay = isCoin(name) && data.results[name] !== undefined;
  data.current = name;
  void commit();
  const coins = isCoin(name);
  $('play').classList.toggle('bonus', coins);
  $('title').textContent = labelOf(name);
  $('figures').hidden = coins;
  $('slot').classList.toggle('caption', coins);
  $('bonus-note').textContent = !coins
    ? ''
    : replay
      ? 'Replay · no coins, you already collected them'
      : `Every tile pays ${COINS_PER_TILE} · once, when you finish`;
  closeAll();
  // A replay has no coins to pick up.
  board.load(next.level, coins && !replay);
  // The tray slides in, or with reduced motion fades.
  const tray = $('board');
  tray.classList.remove('enter');
  void tray.offsetWidth;
  tray.classList.add('enter');
  if (coins && !replay) coinIntro();
}

/** The maze behind the menus no longer matches: traps were switched, or progress replaced. */
export const reloadOnReturn = () => (stale = true);
export const refreshIfStale = () => {
  if (stale) resume();
};

const restart = () => {
  stopTimers();
  // Restarting after finishing a coin level plays it again as a replay.
  if (isCoin(playing) && data.results[playing] !== undefined) return void start(playing);
  closeAll();
  board.restart();
};

/** A short flourish over a coin level. A tap skips it. */
function coinIntro(): void {
  const el = view('screen over flourish', {});
  el.addEventListener('click', () => top()?.el === el && close());
  const dismiss = () => top()?.el === el && close();
  open({
    el,
    draw: () => {
      el.innerHTML = `<div class="burst">${coin(96)}</div><h2>Bonus level</h2><p>Every tile holds a coin</p>`;
    },
  });
  later(1200, dismiss);
}

function finish(): void {
  if (!loaded) return;
  const { moves } = board.game.state;
  const tiles = board.game.level.floorCount;
  const slot = loaded.slot;
  const name = playing;
  const before = data.results[slot]?.[1] || undefined;
  const best = Math.min(before ?? moves, moves);
  const earned = isCoin(name) ? 0 : stars(moves, loaded.target);
  refreshDay();
  record(data.daily, tiles, earned === 3);

  let show: () => void;
  if (isCoin(name)) {
    const first = before === undefined;
    const paid = first ? tiles * COINS_PER_TILE : 0;
    const hadCoins = data.coins;
    earn(paid);
    data.results[slot] = [0, best];
    const explain = first && !data.seen.coins && settings().summary;
    if (explain) data.seen.coins = true;
    show = () => coinResult(name, tiles, paid, hadCoins, explain);
  } else {
    data.results[slot] = [Math.max(data.results[slot]?.[0] ?? 0, earned), best];
    const explain = !data.seen.stars && settings().summary;
    data.seen.stars ||= explain;
    data.seen.arrow = true;
    const target = loaded.target;
    show = () => result(name, moves, target, earned, before, explain);
  }
  // Play on Home leads to what comes next.
  data.current = following(name) ?? name;
  void commit();
  grant();
  update();

  if (settings().sound) play('done');
  buzz([20, 60, 35]);
  if (settings().summary) {
    // The result waits for the wave over the paint.
    later(isCalm() ? 0 : 500, show);
  } else later(900, () => goOn(following(name)));
}

/** Straight on to the next level, once nothing is open over the board. */
function goOn(next: string | null): void {
  if (top()) later(300, () => goOn(next));
  else if (next) void start(next);
  else only(allDone());
}

/** Where Next leads after a level. */
function following(name: string): string | null {
  if (isCoin(name)) {
    const n = numberOf(name) * 10 + 1;
    return n <= LEVELS ? `${n}` : null;
  }
  const n = numberOf(name);
  const bonus = coinLevelAfter(n);
  if (bonus && data.results[bonus] === undefined) return bonus;
  return n < LEVELS ? `${n + 1}` : null;
}

const nextButton = (name: string) => {
  const next = following(name);
  return next
    ? `<button class="big primary" data-act="next">Next · ${next[0] === 'c' ? 'Bonus level' : labelOf(next)}</button>`
    : `<button class="big primary" data-act="finale">Next</button>`;
};

const againOrHome = `<div class="pair"><button class="wide" data-act="replay">${icon('restart')}Replay</button>
  <button class="wide" data-act="home">${icon('house')}Home</button></div>`;

function resultScreen(name: string, className: string, html: string): void {
  const el = view(`screen over result-screen ${className}`, {
    next: () => void start(following(name)!),
    finale: () => only(allDone()),
    replay: restart,
    home: () => hooks.home(),
  });
  // A tap during the celebration jumps to its end.
  el.addEventListener('pointerdown', () => el.classList.add('settled'));
  let shown = false;
  only({
    el,
    draw: () => {
      if (shown) return;
      shown = true;
      el.innerHTML = html;
      const { level, state } = board.game;
      const look = lookFor();
      el.querySelector('.thumb')?.append(thumbnail(level, state.pos, look.ball, look.palette.paint, look.dark ? '#2b2d34' : '#e9e2d3'));
      later(isCalm() ? 150 : 400, () => el.classList.add('settled'));
    },
    back: () => hooks.home(),
  });
}

function result(name: string, moves: number, target: number, earned: number, before: number | undefined, explain: boolean): void {
  const best = before !== undefined && moves < before ? `<p class="best">New best · was ${before}</p>` : '';
  const note = explain
    ? '<p class="hint" role="note">Fewer moves, more stars. Replay any level to improve.</p>'
    : `${best}<p class="rule">3 stars: ${target} moves or fewer · 2 stars: up to ${Math.floor(target * 1.25)}</p>`;
  resultScreen(
    name,
    '',
    `<p class="level">${labelOf(name)}</p><h2>Painted!</h2>
     <div class="stars" role="img" aria-label="${earned} of 3 stars">${[1, 2, 3].map((n) => star(n <= earned)).join('')}</div>
     <div class="thumb"></div>
     <div class="score"><div><b>${moves}</b><span>your moves</span></div>
     <div><b>${target}</b><span>3-star target</span></div></div>
     ${note}<div class="grow"></div>${nextButton(name)}${againOrHome}`,
  );
}

function coinResult(name: string, tiles: number, paid: number, hadCoins: number, explain: boolean): void {
  resultScreen(
    name,
    'coins',
    paid
      ? `<h2>All collected</h2><p class="sum">${tiles} tiles × ${COINS_PER_TILE}</p>
         <div class="payout"><div class="burst">${flatCoin(132)}</div><p class="paid">+${num(paid)}</p>
         <p class="balance">${flatCoin(24)}<span>${num(hadCoins)} <span aria-label="becomes">→</span> ${num(data.coins)}</span></p>
         ${explain ? '<p class="hint" role="note">Spend coins on ball skins and themes in the Shop.</p>' : ''}</div>
         ${nextButton(name)}`
      : `<h2>All collected</h2><p class="sum">Replay · no coins, you already collected them</p><div class="thumb"></div>
         <div class="grow"></div>${nextButton(name)}${againOrHome}`,
  );
}

/** Every floor painted. */
export function allDone() {
  const el = view('screen over finale', {
    again: () => void start('1'),
    home: () => hooks.home(),
  });
  return {
    el,
    draw: () => {
      el.innerHTML = `<div class="grow"></div><p class="huge">${num(LEVELS)}</p>
        <h2>Every floor painted. Every last tile.</h2>
        <p class="muted">${num(totalStars(data))} stars · ${num(data.coinsEarned)} coins earned</p><div class="grow"></div>
        <button class="big primary" data-act="again">Replay from level 1<small>Your stars are kept</small></button>
        <button class="wide" data-act="home">${icon('home')}Home</button>`;
    },
    back: () => hooks.home(),
  };
}

function pauseSheet() {
  const el = view('scrim', {
    resume: () => close(),
    restart,
    levels: () => hooks.levels(),
    settings: () => hooks.settings(),
    home: () => hooks.home(),
    toggle: (key, button) => {
      const k = key as 'sound' | 'vibration';
      changeSettings({ [k]: !settings()[k] });
      if (k === 'vibration') buzz(12);
      if (k === 'sound' && settings().sound) play('hit');
      button.setAttribute('aria-checked', `${settings()[k]}`);
      button.querySelector('i')!.textContent = settings()[k] ? 'On' : 'Off';
    },
  });
  const row = (key: 'sound' | 'vibration', text: string) =>
    `<button class="row toggle" role="switch" aria-checked="${settings()[key]}" data-act="toggle" data-value="${key}">${icon(key)}<span>${text}</span><i>${settings()[key] ? 'On' : 'Off'}</i></button>`;
  return {
    el,
    draw: () => {
      el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="pause-title">
        <h2 id="pause-title">Paused</h2><p class="muted">${labelOf(playing)}</p>
        <button class="big primary" data-act="resume">Resume</button>
        <button class="wide" data-act="restart">${icon('restart')}Restart level</button>
        <div class="card">${row('sound', 'Sound')}${row('vibration', 'Vibration')}</div>
        <div class="pair"><button class="wide" data-act="levels">${icon('levels')}Levels</button>
        <button class="wide" data-act="settings">${icon('settings')}Settings</button></div>
        <button class="wide" data-act="home">${icon('home')}Home</button></div>`;
    },
  };
}

/** Carries on where the player was, falling back to the frontier. */
export const resume = () => start(isOpen(data.current) ? data.current : `${nextNumber()}`);
export const current = () => (isOpen(data.current) ? data.current : `${nextNumber()}`);
