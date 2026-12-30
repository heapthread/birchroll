import '@fontsource/bricolage-grotesque/latin-600.css';
import '@fontsource/bricolage-grotesque/latin-800.css';
import '@fontsource/figtree/latin-500.css';
import '@fontsource/figtree/latin-700.css';
import './style.css';
import { App } from '@capacitor/app';
import { somethingWaiting } from '../core/daily';
import type { Dir } from '../core/grid';
import { swipeDir } from '../core/input';
import { flourish, icon, type Icon } from './icons';
import { lookFor } from './look';
import { native, setReminder } from './native';
import { grant } from './progress';
import { applySettings, isCalm, watchSettings } from './settings';
import { homeScreen } from './screens/home';
import { levelsScreen } from './screens/levels';
import { recoveryScreen, settingsScreen } from './screens/menus';
import { board, refreshIfStale, resume, setUpPlay } from './screens/play';
import { wakeSound } from './sound';
import { commit, data, load, onSave, refreshDay, today } from './store';
import { back, onUncovered, only, open, saveWarning, top } from './ui';

for (const el of document.querySelectorAll<HTMLElement>('[data-icon]')) el.innerHTML = icon(el.dataset.icon as Icon);

const goHome = () => only(homeScreen(onHomeSwipe));

function onHomeSwipe(dir: Dir): void {
  const found = flourish(dir);
  if (found && !data.balls.includes(found)) {
    data.balls.push(found);
    void commit();
    top()?.draw();
  }
}

function ready(): void {
  grant();
  // An alarm can be lost, for instance when the app is stopped from the phone's settings.
  if (data.prefs.notifications) void setReminder(true, false).catch((e) => console.error(e));
  setUpPlay({
    home: goHome,
    levels: () => open(levelsScreen()),
    settings: () => open(settingsScreen()),
  });

  let drawn = '';
  watchSettings(() => {
    board.reducedMotion = isCalm();
    const look = lookFor();
    // Only a change of colours is worth drawing the board again.
    const key = JSON.stringify(look);
    if (key !== drawn) (drawn = key), board.setLook(look);
  });
  // The look also changes from the shop.
  const redraw = () => board.setLook(lookFor());
  onUncovered(() => {
    redraw();
    refreshIfStale();
  });

  const loading = resume();
  // A first run goes straight into level 1; after that the game opens on Home.
  if (Object.keys(data.results).length) void loading.then(goHome);
}

// One swipe per finger contact, fired as soon as the drag is long enough.
let touch: { id: number; x: number; y: number } | null = null;
const swipe = (dir: Dir) => {
  const screen = top();
  if (screen) screen.swipe?.(dir);
  else board?.swipe(dir);
};
addEventListener('pointerdown', (e) => {
  wakeSound();
  if ((e.target as Element).closest('button, input, .scroll')) return;
  touch = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', (e) => {
  if (touch?.id !== e.pointerId) return;
  const dir = swipeDir(e.clientX - touch.x, e.clientY - touch.y, 24);
  if (!dir) return;
  touch = null;
  swipe(dir);
});
addEventListener('pointerup', (e) => {
  // A short flick that ended before reaching the drag distance.
  if (touch?.id !== e.pointerId) return;
  const dir = swipeDir(e.clientX - touch.x, e.clientY - touch.y, 12);
  touch = null;
  if (dir) swipe(dir);
});
addEventListener('pointercancel', () => (touch = null));

const KEYS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
addEventListener('keydown', (e) => {
  const dir = KEYS[e.key];
  if (dir && !(e.target as Element).closest('input')) swipe(dir);
  // Back on the level screen leads Home.
  if (e.key === 'Escape') top() ? back() : goHome();
});

if (native) {
  void App.addListener('backButton', () => (top() ? back() : goHome()));
  void App.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) return void commit();
    // A new day may have started while the game was away.
    refreshDay();
    if (somethingWaiting(data.daily, today())) top()?.draw();
  });
}

onSave(saveWarning);
applySettings();
void load().then((result) => {
  if (result === 'ok') ready();
  else {
    applySettings();
    open(recoveryScreen(result, ready));
  }
});
