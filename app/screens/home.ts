import { somethingWaiting } from '../../core/daily';
import { Board } from '../board';
import { DEMO, DEMO_ROUTE } from '../demo';
import { icon } from '../icons';
import { labelOf } from '../levels';
import { lookFor } from '../look';
import { leaveApp } from '../native';
import { isCalm } from '../settings';
import { data, refreshDay, today } from '../store';
import { counter, open, top, view, type Screen } from '../ui';
import { dailyScreen } from './daily';
import { levelsScreen } from './levels';
import { settingsScreen } from './menus';
import { allDone, current, start } from './play';
import { shopScreen } from './shop';
import { LEVELS } from '../../core/numbering';
import { highest } from '../../core/save';

export function homeScreen(swipe: Screen['swipe']): Screen {
  const el = view('screen over home', {
    play: () => (highest(data) >= LEVELS && current()[0] !== 'c' ? open(allDone()) : void start(current())),
    levels: () => open(levelsScreen()),
    shop: () => open(shopScreen()),
    daily: () => open(dailyScreen()),
    settings: () => open(settingsScreen()),
  });
  let timer = 0;
  const screen: Screen = {
    el,
    swipe,
    closed: () => clearTimeout(timer),
    back: leaveApp,
    draw: () => {
      clearTimeout(timer);
      refreshDay();
      const waiting = somethingWaiting(data.daily, today());
      el.innerHTML = `<div class="corners"><button class="square" data-act="settings" aria-label="Settings">${icon('settings')}</button>${counter(data.coins)}</div>
        <h1 class="name">Birchroll</h1>
        <div class="demo"><canvas role="img" aria-label="A marble painting a small maze"></canvas></div>
        <button class="big primary" data-act="play">Play<small>${current()[0] === 'c' ? 'Bonus level' : labelOf(current())}</small></button>
        <div class="trio">
          <button class="tool" data-act="levels">${icon('levels')}Levels</button>
          <button class="tool" data-act="shop">${icon('shop')}Shop</button>
          <button class="tool" data-act="daily" aria-label="Daily${waiting ? ', a reward is waiting' : ''}">${waiting ? '<b class="badge" aria-hidden="true">!</b>' : ''}${icon('daily')}Daily</button>
        </div>`;
      const board = new Board(el.querySelector('canvas')!, el.querySelector('.demo')!, { change() {}, hit() {}, done() {} });
      board.reducedMotion = isCalm();
      board.setLook(lookFor());
      board.load(DEMO);
      // With reduced motion the maze holds still, part painted.
      if (isCalm()) board.show(DEMO_ROUTE.slice(0, 3));
      let move = 0;
      const step = () => {
        // Waits while another screen is on top.
        if (top() !== screen) return;
        if (move === DEMO_ROUTE.length) (board.restart(), (move = 0));
        else board.swipe(DEMO_ROUTE[move++]!);
        timer = window.setTimeout(step, move === DEMO_ROUTE.length ? 1800 : 700);
      };
      if (!isCalm()) timer = window.setTimeout(step, 700);
    },
  };
  return screen;
}
