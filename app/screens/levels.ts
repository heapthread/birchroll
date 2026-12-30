/** The hundred packs, and the levels in one of them. */
import { COINS, LEVELS, PACK } from '../../core/numbering';
import { highest } from '../../core/save';
import { icon } from '../icons';
import { coinLevelAfter, isOpen, nextNumber, onNumber } from '../progress';
import { data } from '../store';
import { bar, coin, num, open, view, type Screen } from '../ui';
import { start } from './play';

/** Stars of a level, whichever of its two mazes earned them. */
const starsOf = (n: number) => Math.max(data.results[`${n}`]?.[0] ?? 0, data.results[`${n}t`]?.[0] ?? 0);
const isDone = (n: number) => data.results[`${n}`] !== undefined || data.results[`${n}t`] !== undefined;

export function levelsScreen(): Screen {
  let message = '';
  const el = view('screen over', {
    pack: (p) => open(packScreen(Number(p))),
    current: () => void start(`${onNumber()}`),
    go: () => {
      const n = Math.floor(Number(el.querySelector('input')!.value.replace(/[\s,.]/g, '')));
      if (!(n >= 1 && n <= LEVELS)) message = `Type a number from 1 to ${num(LEVELS)}.`;
      else if (!isOpen(`${n}`)) message = `Level ${num(n)} is locked. Finish level ${num(nextNumber())} first.`;
      else return void start(`${n}`);
      el.querySelector('.message')!.textContent = message;
    },
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') el.querySelector<HTMLElement>('[data-act="go"]')!.click();
  });
  return {
    el,
    draw: () => {
      const next = nextNumber();
      const card = (_: unknown, p: number) => {
        const first = p * PACK + 1;
        const open = first <= next;
        let done = 0;
        let stars = 0;
        if (open)
          for (let n = first; n < first + PACK; n++) if (isDone(n)) (done++, (stars += starsOf(n)));
        const state = !open
          ? `<small>${icon('lock')}Locked</small>`
          : done === PACK
            ? `<small>★ ${stars} / ${PACK * 3}</small>`
            : `<small>${done} / ${PACK}</small>`;
        return `<button class="pack${open ? '' : ' locked'}" ${open ? `data-act="pack" data-value="${p}"` : 'disabled'}>
          <b>Pack ${p + 1}</b><span>${num(first)}–${num(first + PACK - 1)}</span>${state}
          <i style="width:${done}%"></i></button>`;
      };
      el.innerHTML = `${bar('Levels')}
        <label class="jump">Jump to level<span><input type="text" inputmode="numeric" placeholder="Level 1 – 10,000"><button class="small primary" data-act="go">Go</button></span></label>
        <p class="message muted" role="status">${message}</p>
        <div class="scroll packs">${Array.from({ length: LEVELS / PACK }, card).join('')}</div>
        <button class="wide" data-act="current">Current level<b>${num(onNumber())}</b></button>`;
      el.querySelector(`[data-value="${Math.floor((onNumber() - 1) / PACK)}"]`)?.scrollIntoView({ block: 'center' });
    },
  };
}

function packScreen(p: number): Screen {
  const el = view('screen over', { level: (name) => void start(name) });
  return {
    el,
    draw: () => {
      const current = data.current;
      const tiles: string[] = [];
      for (let n = p * PACK + 1; n <= (p + 1) * PACK; n++) {
        const unlocked = isOpen(`${n}`);
        const here = `${n}` === current || (n === highest(data) + 1 && !isDone(n));
        const stars = starsOf(n);
        const mark = !unlocked
          ? icon('lock')
          : isDone(n)
            ? `<em aria-label="${stars} stars">${'★'.repeat(stars)}<s>${'☆'.repeat(3 - stars)}</s></em>`
            : icon('play');
        tiles.push(
          `<button class="tile${here ? ' current' : ''}${unlocked ? '' : ' locked'}" ${unlocked ? `data-act="level" data-value="${n}"` : 'disabled'}>${mark}<span>${num(n)}</span></button>`,
        );
        const bonus = coinLevelAfter(n);
        if (bonus && Number(bonus.slice(1)) <= COINS) {
          const open = isOpen(bonus);
          const got = data.results[bonus] !== undefined;
          tiles.push(
            `<button class="tile bonus-tile${open ? '' : ' locked'}" ${open ? `data-act="level" data-value="${bonus}"` : 'disabled'} aria-label="Bonus level${got ? ', collected' : ''}">${coin(22)}<span>${got ? '✓' : 'Bonus'}</span></button>`,
          );
        }
      }
      el.innerHTML = `${bar(`Pack ${p + 1}`)}<div class="scroll"><div class="tiles">${tiles.join('')}</div></div>`;
      el.querySelector('.tile.current')?.scrollIntoView({ block: 'center' });
    },
  };
}
