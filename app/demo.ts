/** A small maze that plays itself on the home screen and can be swiped in the shop. */
import { parseLevel, type Dir } from '../core/grid';

export const DEMO = parseLevel(['#######', '#o....#', '#.###.#', '#.#...#', '#.#.###', '#...###', '#######']);
export const DEMO_ROUTE: readonly Dir[] = ['right', 'down', 'left', 'down', 'left', 'up'];
