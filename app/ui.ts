/** Screens are stacked over the level screen. Back takes off the top one. */
import type { Dir } from '../core/grid';

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export const num = (n: number) => n.toLocaleString('en-GB');

export const coin = (size = 18) =>
  `<svg class="coin" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#E7AE22" stroke="#7A5608" stroke-width="2"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="#FFF0B5" stroke-width="1.6"/></svg>`;

/** The flat coin of the result and reward screens. */
export const flatCoin = (size: number) =>
  `<svg class="coin" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="#F2B01E"/><circle cx="50" cy="50" r="34" fill="#FFCB47"/><rect x="43" y="30" width="14" height="40" rx="7" fill="#C4860A"/></svg>`;

/** The coin counter in a top corner. */
export const counter = (coins: number) => `<span class="counter" aria-label="${num(coins)} coins">${coin()}${num(coins)}</span>`;

export interface Screen {
  el: HTMLElement;
  /** Called when the screen comes to the top, and again to refresh it. */
  draw(): void;
  /** Called when the screen is taken off. */
  closed?(): void;
  /** What Back does instead of closing. */
  back?(): void;
  swipe?(dir: Dir): void;
}

const stack: Screen[] = [];
let uncovered = () => {};

export const top = (): Screen | undefined => stack.at(-1);
/** Called when the last screen is taken off and the level shows again. */
export const onUncovered = (fn: () => void) => (uncovered = fn);

export function open(screen: Screen): void {
  stack.push(screen);
  document.body.append(screen.el);
  screen.draw();
}

export function close(): void {
  const screen = stack.pop();
  if (!screen) return;
  screen.el.remove();
  screen.closed?.();
  const next = top();
  if (next) next.draw();
  else uncovered();
}

export function closeAll(): void {
  while (stack.length) {
    const screen = stack.pop()!;
    screen.el.remove();
    screen.closed?.();
  }
  uncovered();
}

/** Takes off everything and puts one screen on. */
export function only(screen: Screen): void {
  while (stack.length) {
    const old = stack.pop()!;
    old.el.remove();
    old.closed?.();
  }
  open(screen);
}

export function back(): void {
  const screen = top();
  if (screen?.back) screen.back();
  else close();
}

export type Actions = Record<string, (value: string, el: HTMLElement) => void>;

let warning: HTMLElement | null = null;
/** Stays over everything while progress is not being saved. A tap hides it until the next failure. */
export function saveWarning(saved: boolean): void {
  if (saved) {
    warning?.remove();
    warning = null;
  } else if (!warning) {
    warning = document.createElement('button');
    warning.className = 'save-warning';
    warning.setAttribute('role', 'alert');
    warning.innerHTML = "<span><b>Your progress isn't being saved.</b><br>Export a backup in Settings › Backup.</span>";
    warning.addEventListener('click', () => saveWarning(true));
    document.body.append(warning);
  }
}

/** An element whose buttons name what they do: `data-act="name"`, with `data-value`. */
export function view(className: string, actions: Actions): HTMLElement {
  const el = document.createElement('section');
  el.className = className;
  el.addEventListener('click', (e) => {
    const target = (e.target as Element).closest<HTMLElement>('[data-act]');
    if (!target) return;
    e.stopPropagation();
    if (target.dataset.act === 'back') back();
    else actions[target.dataset.act!]?.(target.dataset.value ?? '', target);
  });
  return el;
}

export const bar = (title: string, right = '') =>
  `<div class="bar"><button class="square" data-act="back" aria-label="Back">${backIcon}</button><h2>${title}</h2>${right}</div>`;

const backIcon =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
