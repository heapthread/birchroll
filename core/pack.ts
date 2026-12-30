/** The frozen level file, and the small files made from it that the app reads. */
import type { Dir } from './grid.ts';

export interface PackLevel {
  rows: string[];
  style: string;
  /** Best route found, one letter per swipe. */
  route: string;
  /** True when no shorter route exists. */
  proven: boolean;
  random: number;
  /** On a trap level: the trap-free maze that takes its place when traps are off. */
  twin?: PackLevel;
}

export interface Pack {
  seed: number;
  levels: PackLevel[];
  coins: PackLevel[];
}

/** A maze as the app needs it: rows joined by "|", and the 3-star target. */
export type Maze = [rows: string, target: number];

/** One hundred levels and their ten coin levels. */
export interface Chunk {
  levels: Maze[];
  /** Trap-free twins, by place in `levels`. */
  twins: Record<string, Maze>;
  coins: Maze[];
}

const LETTER: Record<Dir, string> = { up: 'U', down: 'D', left: 'L', right: 'R' };
const NAME: Record<string, Dir> = { U: 'up', D: 'down', L: 'left', R: 'right' };

export const encodeRoute = (moves: readonly Dir[]) => moves.map((d) => LETTER[d]).join('');
export const decodeRoute = (route: string): Dir[] => [...route].map((c) => NAME[c]!);
