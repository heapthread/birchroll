/**
 * Checks levels/pack.json without trusting the builder: replays every stored route through
 * the game's own rules, re-checks fairness and uniqueness, and writes levels/report.html.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { canonical } from '../core/analyse.ts';
import { difficulty } from '../core/curve.ts';
import { Game } from '../core/game.ts';
import { COINS, isTrapNumber, LEVELS } from '../core/numbering.ts';
import { parseLevel } from '../core/grid.ts';
import { decodeRoute, type Pack, type PackLevel } from '../core/pack.ts';
import { isFairTrap, isTrapFree } from '../core/solver.ts';

const pack = JSON.parse(readFileSync('levels/pack.json', 'utf8')) as Pack;
const failures: string[] = [];
const seen = new Map<string, string>();

function check(entry: PackLevel, name: string, trap: boolean): void {
  const level = parseLevel(entry.rows);
  const game = new Game(level);
  for (const dir of decodeRoute(entry.route)) if (!game.move(dir)) failures.push(`${name}: route swipes into a wall`);
  if (!game.complete) failures.push(`${name}: route does not finish the level`);
  if (trap ? !isFairTrap(level) : !isTrapFree(level)) failures.push(`${name}: ${trap ? 'unfair trap' : 'can soft-lock'}`);
  if (level.w > 13 || level.h > 18) failures.push(`${name}: too large`);
  const canon = canonical(entry.rows);
  const twin = seen.get(canon);
  if (twin) failures.push(`${name}: same maze as ${twin} (counting rotations and mirrors)`);
  seen.set(canon, name);
}
pack.levels.forEach((l, i) => {
  const trap = isTrapNumber(i + 1);
  check(l, `level ${i + 1}`, trap);
  if (trap) l.twin ? check(l.twin, `twin of level ${i + 1}`, false) : failures.push(`level ${i + 1}: no trap-free twin`);
  else if (l.twin) failures.push(`level ${i + 1}: has a twin but should have no trap`);
});
pack.coins.forEach((l, i) => check(l, `coin level ${i + 1}`, false));
if (pack.levels.length !== LEVELS) failures.push(`${pack.levels.length} numbered levels, expected ${LEVELS}`);
if (pack.coins.length !== COINS) failures.push(`${pack.coins.length} coin levels, expected ${COINS}`);
const twins = pack.levels.filter((l) => l.twin).length;

const levels = pack.levels.map((l, i) => ({
  n: i + 1,
  style: l.style,
  moves: l.route.length,
  floor: parseLevel(l.rows).floorCount,
  difficulty: difficulty(l.random, l.route.length),
  random: l.random,
  proven: l.proven,
}));

/** One bar for every fifty levels: their average. */
function chart(title: string, value: (l: (typeof levels)[number]) => number): string {
  const means = [];
  for (let from = 0; from < levels.length; from += 50) {
    const part = levels.slice(from, from + 50);
    means.push(part.reduce((s, l) => s + value(l), 0) / part.length);
  }
  const max = Math.max(...means);
  const bars = means.map((v, i) => `<rect x="${i * 3}" y="${150 - (v / max) * 150}" width="2" height="${(v / max) * 150}"/>`).join('');
  return `<h2>${title}, averaged over 50 levels (highest ${Math.round(max)})</h2><svg viewBox="0 0 ${means.length * 3} 150" preserveAspectRatio="none">${bars}</svg><p>Level 1 to ${levels.length}</p>`;
}
const rows = [];
for (let from = 0; from < levels.length; from += 500) {
  const part = levels.slice(from, from + 500);
  const mean = (f: (l: (typeof levels)[number]) => number) => (part.reduce((s, l) => s + f(l), 0) / part.length).toFixed(1);
  rows.push(`<tr><td>${from + 1}–${from + part.length}</td><td>${mean((l) => l.moves)}</td><td>${mean((l) => l.floor)}</td><td>${mean((l) => l.random)}</td><td>${mean((l) => l.difficulty)}</td></tr>`);
}
const styles = new Map<string, number>();
for (const l of levels) styles.set(l.style, (styles.get(l.style) ?? 0) + 1);
const proven = levels.filter((l) => l.proven).length;

writeFileSync(
  'levels/report.html',
  `<!doctype html><meta charset="utf-8"><title>Birchroll level report</title>
<style>body{font:15px system-ui;max-width:900px;margin:24px auto;padding:0 16px;color:#22261f}svg{width:100%;height:150px;fill:#2457b5;border-bottom:1px solid #999}td,th{padding:4px 14px;text-align:right;border-bottom:1px solid #ddd}</style>
<h1>Birchroll level report</h1>
<p><b>${failures.length ? `${failures.length} FAILURES` : 'All checks passed'}</b></p>
<ul>
<li>${levels.length} numbered levels, ${twins} of them trap levels with a trap-free twin, and ${pack.coins.length} coin levels</li>
<li>Every stored route replayed through the game rules to completion</li>
<li>No level up to 500, no coin level and no twin can soft-lock; every trap level passes the exact-stuck check</li>
<li>No two mazes are alike, counting rotations and mirror images</li>
<li>Best route proven shortest for ${proven} of ${levels.length}; the rest have a good route that may not be the shortest</li>
<li>Difficulty is an estimate from random play and route length, not from people</li>
<li>Styles: ${[...styles].map(([s, c]) => `${s} ${c}`).join(', ')}</li>
</ul>
${failures.length ? `<pre>${failures.join('\n')}</pre>` : ''}
${chart('Estimated difficulty', (l) => l.difficulty)}
${chart('Swipes in best route', (l) => l.moves)}
${chart('Floor tiles', (l) => l.floor)}
<h2>Averages</h2><table><tr><th>Levels</th><th>Swipes</th><th>Tiles</th><th>Random swipes</th><th>Difficulty</th></tr>${rows.join('')}</table>`,
);
console.log(`${levels.length} levels, ${twins} trap levels, ${pack.coins.length} coin levels, ${proven} proven shortest, styles ${[...styles].join(' ')}`);
console.log(rows.join('\n').replace(/<\/td><td>/g, ' | ').replace(/<[^>]+>/g, ''));
console.log(failures.length ? failures.join('\n') : 'no failures');
process.exitCode = failures.length ? 1 : 0;
