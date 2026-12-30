/** The design's icon set, drawn for this game. */
import type { Dir } from '../core/grid';

const PATHS = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  undo: '<path d="M9 6 4 11l5 5M4 11h10a6 6 0 0 1 6 6v1"/>',
  restart: '<path d="M19 12a7 7 0 1 1-2.5-5.4M19 3v5h-5"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  levels: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
  settings: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>',
  sound: '<path d="M4 10v4h4l5 4V6L8 10zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
  vibration: '<path d="M8 4h8v16H8zM4 9v6M20 9v6"/>',
  motion: '<path d="M8 5l11 7-11 7z"/>',
  eye: '<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.8"/>',
  warn: '<path d="M12 4 2.5 20h19zM12 10v5M12 17.5h.01"/>',
  play: '<path d="M8 5l11 7-11 7z"/>',
  home: '<path d="M4 11l8-7 8 7M6 10v10h12V10"/>',
  house: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  shop: '<path d="M5 9h14l-1 11H6zM9 9V7a3 3 0 0 1 6 0v2"/>',
  daily: '<path d="M5 6h14v14H5zM5 10h14M9 4v4M15 4v4"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/>',
  backup: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  stats: '<path d="M5 20V11M12 20V4M19 20v-6"/>',
  about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  lock: '<path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3"/>',
};

export type Icon = keyof typeof PATHS;

export const icon = (name: Icon) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;

const STAR = 'M24 6l5.3 11 12 1.7-8.7 8.4 2.1 11.9L24 33.4 13.3 39l2.1-11.9-8.7-8.4 12-1.7z';

export const star = (earned: boolean) =>
  `<svg viewBox="0 0 48 48" class="star ${earned ? 'earned' : ''}" aria-hidden="true"><path d="${STAR}"/></svg>`;

const CURL = 'ulurdrdldl';
let trail = '';

/** Follows the pen over the title page; a finished drawing gives its name. */
export function flourish(stroke: Dir): string | null {
  trail = (trail + stroke[0]).slice(-CURL.length);
  if (trail !== CURL) return null;
  trail = '';
  return 'compass';
}
