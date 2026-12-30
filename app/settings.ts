import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import type { Prefs } from '../core/save';
import { native } from './native';
import { commit, data } from './store';

export const settings = (): Prefs => data.prefs;

const darkQuery = matchMedia('(prefers-color-scheme: dark)');
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');

export const isDark = () => (data.prefs.mode === 'system' ? darkQuery.matches : data.prefs.mode === 'dark');
export const isCalm = () => data.prefs.reducedMotion ?? calmQuery.matches;

let listener = () => {};

/** Puts the choices on the page and tells the game to redraw. */
export function applySettings(): void {
  const root = document.documentElement;
  root.dataset.mode = isDark() ? 'dark' : 'light';
  root.classList.toggle('calm', isCalm());
  if (native) void SystemBars.setStyle({ style: isDark() ? SystemBarsStyle.Dark : SystemBarsStyle.Light });
  listener();
}

export function changeSettings(change: Partial<Prefs>): void {
  Object.assign(data.prefs, change);
  void commit();
  applySettings();
}

export function watchSettings(fn: () => void): void {
  listener = fn;
  darkQuery.addEventListener('change', applySettings);
  calmQuery.addEventListener('change', applySettings);
  applySettings();
}

export function buzz(pattern: number | number[]): void {
  if (data.prefs.vibration) navigator.vibrate?.(pattern);
}
