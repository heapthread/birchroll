import { THEME_NAMES, themeNamed } from './themes';
import type { Look } from './render';
import { isDark, settings } from './settings';
import { data } from './store';

/** How a board looks now, or would look with another theme or marble. */
export const lookFor = (theme = data.theme, ball = data.ball): Look => {
  const t = themeNamed(theme);
  return {
    texture: t.texture,
    palette: isDark() ? t.dark : t.light,
    grain: settings().grain,
    dark: isDark(),
    patterns: settings().patterns,
    ball,
  };
};

export { THEME_NAMES };
