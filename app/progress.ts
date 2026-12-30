/** What is open to the player, and what reaching a level gives. */
import { COINS, LEVELS } from '../core/numbering';
import { BALL_COSTS, THEME_COSTS } from '../core/economy';
import { highest } from '../core/save';
import { commit, data } from './store';

export const isOpen = (name: string) =>
  name[0] === 'c' ? highest(data) >= Number(name.slice(1)) * 10 : Number(name) <= highest(data) + 1;

export const nextNumber = () => Math.min(LEVELS, highest(data) + 1);

export const coinLevelAfter = (n: number) => (n % 10 === 0 && n / 10 <= COINS ? `c${n / 10}` : null);

/** The numbered level the player is on, which can be behind the furthest one open. */
export const onNumber = (d = data) => (d.current[0] === 'c' ? Math.min(LEVELS, Number(d.current.slice(1)) * 10 + 1) : Number(d.current));

/** Items that come with reaching a level. */
export function grant(): void {
  const top = highest(data);
  let changed = false;
  for (const [costs, owned] of [
    [BALL_COSTS, data.balls],
    [THEME_COSTS, data.themes],
  ] as const)
    for (const [id, cost] of Object.entries(costs))
      if (cost.level !== undefined && top >= cost.level && !owned.includes(id)) (owned.push(id), (changed = true));
  if (changed) void commit();
}
