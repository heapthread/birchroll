/** Balls and themes: the lists, and a preview that can be played with. */
import { BALL_COSTS, THEME_COSTS, type Cost } from '../../core/economy';
import { Board } from '../board';
import { DEMO, DEMO_ROUTE } from '../demo';
import { icon } from '../icons';
import { lookFor, THEME_NAMES } from '../look';
import { Renderer } from '../render';
import { buzz, isCalm, settings } from '../settings';
import { ballPicture, SKINS, skinOf } from '../skins';
import { play } from '../sound';
import { commit, data } from '../store';
import { bar, coin, counter, num, open, view, type Screen } from '../ui';

type Kind = 'ball' | 'theme';

const costOf = (kind: Kind, id: string): Cost => (kind === 'ball' ? BALL_COSTS[id] : THEME_COSTS[id]) ?? {};
const owned = (kind: Kind) => (kind === 'ball' ? data.balls : data.themes);
const equipped = (kind: Kind) => (kind === 'ball' ? data.ball : data.theme);
const nameOf = (kind: Kind, id: string) => (kind === 'ball' ? skinOf(id).name : id);

function equip(kind: Kind, id: string): void {
  if (kind === 'ball') data.ball = id;
  else data.theme = id;
  void commit();
}

/** Cheapest first, then what comes with a level, then anything found. */
const order = (kind: Kind, ids: string[]) =>
  ids
    .filter((id) => !(kind === 'ball' && skinOf(id).found) || owned(kind).includes(id))
    .sort((a, b) => rank(kind, a) - rank(kind, b));
const rank = (kind: Kind, id: string) => {
  const c = costOf(kind, id);
  return c.level !== undefined ? 1e9 + c.level : (c.price ?? 0);
};

function status(kind: Kind, id: string): string {
  if (equipped(kind) === id) return '<span class="chip">✓ Equipped</span>';
  if (owned(kind).includes(id)) return '<span>Owned</span>';
  const { price = 0, level } = costOf(kind, id);
  if (level !== undefined) return `<span class="muted">${icon('lock')}Level ${num(level)}</span>`;
  const short = price > data.coins ? `<small>Need ${num(price - data.coins)} more</small>` : '';
  return `<span>${coin()}${num(price)}</span>${short}`;
}

/** A still picture of the demo maze in a theme. */
function themePicture(name: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const renderer = new Renderer(canvas);
  renderer.prepare(DEMO, 130, 96, lookFor(name));
  const fill = new Float32Array(DEMO.floor.length);
  const painted = [8, 9, 10, 11, 12, 19, 26, 25, 24];
  for (const c of painted) fill[c] = 1;
  renderer.draw({ fill, x: 3, y: 3, scaleX: 1, scaleY: 1, alpha: 1, ripple: -1, from: 0 });
  return canvas;
}

export function shopScreen(): Screen {
  let kind: Kind = 'ball';
  const el = view('screen over', {
    tab: (value) => ((kind = value as Kind), screen.draw()),
    item: (id) => open(previewScreen(kind, id)),
  });
  const screen: Screen = {
    el,
    draw: () => {
      const ids = order(kind, kind === 'ball' ? SKINS.map((s) => s.id) : [...THEME_NAMES]);
      el.innerHTML = `${bar('Shop', counter(data.coins))}
        <div class="segments two" role="tablist">
          <button role="tab" aria-selected="${kind === 'ball'}" data-act="tab" data-value="ball">Balls</button>
          <button role="tab" aria-selected="${kind === 'theme'}" data-act="tab" data-value="theme">Themes</button>
        </div>
        <div class="scroll"><div class="items">${ids
          .map((id) => `<button class="item" data-act="item" data-value="${id}"><i></i><b>${nameOf(kind, id)}</b>${status(kind, id)}</button>`)
          .join('')}</div></div>`;
      el.querySelectorAll('.item i').forEach((slot, i) => slot.append(kind === 'ball' ? ballPicture(skinOf(ids[i]!), 64) : themePicture(ids[i]!)));
    },
  };
  return screen;
}

function previewScreen(kind: Kind, id: string): Screen {
  const look = () => (kind === 'ball' ? lookFor(data.theme, id) : lookFor(id, data.ball));
  let confirming = false;
  let board: Board | null = null;
  let timer = 0;
  const el = view('screen over preview', {
    buy: () => ((confirming = true), drawFoot()),
    cancel: () => ((confirming = false), drawFoot()),
    confirm: () => {
      const price = costOf(kind, id).price ?? 0;
      confirming = false;
      if (owned(kind).includes(id) || data.coins < price) return drawFoot();
      data.coins -= price;
      owned(kind).push(id);
      equip(kind, id);
      if (settings().sound) play('done');
      buzz([20, 60, 35]);
      el.querySelector('.counter')!.outerHTML = counter(data.coins);
      drawFoot();
    },
    equip: () => (equip(kind, id), drawFoot()),
  });

  function drawFoot(): void {
    const name = nameOf(kind, id);
    const { price = 0, level } = costOf(kind, id);
    const has = owned(kind).includes(id);
    let html: string;
    if (equipped(kind) === id) html = `<button class="big" disabled>✓ Equipped</button>`;
    else if (has) html = `<button class="big primary" data-act="equip">Equip</button><p class="muted">Owned</p>`;
    else if (level !== undefined) html = `<button class="big" disabled>${icon('lock')}Level ${num(level)}<small>Finish level ${num(level)} to unlock</small></button>`;
    else if (data.coins < price)
      html = `<p>You need <b>${num(price - data.coins)}</b> more coins</p><div class="meter"><div style="width:${(100 * data.coins) / price}%"></div></div>
        <button class="big" disabled>${icon('lock')}${num(price)}</button>`;
    else html = `<button class="big primary" data-act="buy"><span>Buy ${coin(22)} ${num(price)}</span></button>`;
    if (confirming)
      html += `<div class="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="buy-title">
        <h2 id="buy-title">Buy ${name}?</h2><p>${num(price)} coins. You'll have ${num(data.coins - price)} left.</p>
        <button class="big primary" data-act="confirm">Buy and equip</button><button class="wide" data-act="cancel">Cancel</button></div></div>`;
    el.querySelector('.foot')!.innerHTML = html;
  }

  return {
    el,
    closed: () => clearTimeout(timer),
    swipe: (dir) => {
      if (confirming || !board) return;
      board.swipe(dir);
    },
    back: undefined,
    draw: () => {
      el.innerHTML = `${bar(nameOf(kind, id), counter(data.coins))}
        <p class="muted">${kind === 'ball' ? 'Ball skin' : 'Theme'} · swipe the maze to try it</p>
        <div class="demo"><canvas role="img" aria-label="Try-out maze"></canvas></div><div class="foot"></div>`;
      board = new Board(el.querySelector('canvas')!, el.querySelector('.demo')!, {
        change() {},
        hit() {
          if (settings().sound) play('hit');
          buzz(12);
        },
        done() {
          timer = window.setTimeout(() => board!.restart(), 1200);
        },
      });
      board.reducedMotion = isCalm();
      board.setLook(look());
      board.load(DEMO);
      // Shows a first roll, so the paint colour is seen at once.
      board.show(DEMO_ROUTE.slice(0, 1));
      drawFoot();
    },
  };
}
