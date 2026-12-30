/** Today's goals and the seven days of daily rewards. */
import { canClaimGoal, canClaimLogin, claimGoal, claimLogin, isPaused, progress } from '../../core/daily';
import { GOALS, LOGIN, REMINDER_HOUR } from '../../core/economy';
import { screenReader, setReminder } from '../native';
import { buzz, changeSettings, settings } from '../settings';
import { play } from '../sound';
import { commit, data, earn, refreshDay, today } from '../store';
import { bar, close, coin, counter, flatCoin, num, open, top, view, type Screen } from '../ui';

const untilMidnight = () => {
  const now = new Date();
  const left = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime()) / 1000);
  return [left / 3600, (left / 60) % 60, left % 60].map((n) => `${Math.floor(n)}`.padStart(2, '0')).join(':');
};

const dayText = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y!, m! - 1, d!).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

/** "+100 coins", which closes itself unless a screen reader is in use. */
function reward(coins: number): void {
  let timer = 0;
  const el = view('scrim reward-scrim', { nice: () => close() });
  const screen: Screen = {
    el,
    closed: () => clearTimeout(timer),
    draw: () => {
      el.innerHTML = `<div class="reward" role="dialog" aria-modal="true" aria-label="Reward claimed">
        <i class="handle"></i><div class="burst">${flatCoin(88)}</div><h2>+${num(coins)} coins</h2><p class="total">Balance ${num(data.coins)}</p>
        <div class="closing"><div class="timer"><i></i></div><p>Closes in 2 s · tap anywhere</p></div>
        <button class="primary" data-act="nice">Nice</button></div>`;
    },
  };
  el.addEventListener('click', () => top() === screen && close());
  open(screen);
  if (settings().sound) play('done');
  buzz(20);
  void screenReader().then((on) => {
    if (on) el.querySelector('.closing')?.remove();
    else {
      // The bar runs only when the card really closes by itself.
      el.querySelector('.closing')?.classList.add('running');
      timer = window.setTimeout(() => top() === screen && close(), 2000);
    }
  });
}

export function dailyScreen(): Screen {
  let clock = 0;
  const claim = (coins: number) => {
    if (!coins) return;
    earn(coins);
    void commit();
    reward(coins);
  };
  const el = view('screen over', {
    goal: (i) => claim(claimGoal(data.daily, today(), Number(i))),
    login: () => claim(claimLogin(data.daily, today())),
    remind: async () => {
      data.seen.reminder = true;
      changeSettings({ notifications: await setReminder(true) });
      screen.draw();
    },
    later: () => {
      data.seen.reminder = true;
      void commit();
      screen.draw();
    },
  });
  const screen: Screen = {
    el,
    closed: () => clearInterval(clock),
    draw: () => {
      clearInterval(clock);
      refreshDay();
      const { daily } = data;
      const now = today();
      const paused = isPaused(daily, now);
      const claimedToday = daily.loginOn === now;
      // The day in the cycle that is waiting, or the one claimed today.
      const day = (claimedToday ? daily.logins - 1 : daily.logins) % LOGIN.length;

      const goals = GOALS.map((g, i) => {
        const have = progress(daily, i);
        const end = daily.claimed[i]
          ? '<span class="chip">✓ Claimed</span>'
          : canClaimGoal(daily, now, i)
            ? `<button class="small primary" data-act="goal" data-value="${i}">Claim ${g.pays}</button>`
            : `<span class="pays">${coin()}${g.pays}</span>`;
        return `<div class="card goal"><div><b>${g.text}</b><div class="meter"><div style="width:${(100 * have) / g.need}%"></div></div><small>${have} / ${g.need}</small></div>${end}</div>`;
      }).join('');

      const days = LOGIN.map((coins, i) => {
        const got = i < day || (i === day && claimedToday);
        return `<div class="day${i === day && !got ? ' next' : ''}${got ? ' got' : ''}"><small>Day ${i + 1}</small>${got ? '✓' : coin(16)}<b>${coins}</b></div>`;
      }).join('');

      const ask =
        !data.seen.reminder && !settings().notifications && daily.latestClaim !== null
          ? `<div class="card ask"><b>Remind you when goals reset?</b><p class="muted">One notification a day at ${REMINDER_HOUR}:00, made on this phone.</p>
             <div class="pair"><button class="wide primary" data-act="remind">Turn on</button><button class="wide" data-act="later">Not now</button></div></div>`
          : '';

      el.innerHTML = `${bar('Daily', counter(data.coins))}
        ${
          paused
            ? `<div class="card ask"><b>Rewards paused</b><p class="muted">Your phone's date is earlier than your last claim. Rewards unlock again on ${dayText(daily.latestClaim!)}.</p></div>`
            : `<p class="muted">Resets in <span class="clock">${untilMidnight()}</span></p>`
        }
        <div class="scroll">${goals}<h3>Daily rewards</h3><div class="week">${days}</div>${ask}</div>
        ${
          canClaimLogin(daily, now)
            ? `<button class="big primary" data-act="login">Claim day ${day + 1}<small>${LOGIN[day]} coins</small></button>`
            : `<button class="big" disabled>${claimedToday ? '✓ Claimed today' : 'Rewards paused'}</button>`
        }`;
      clock = window.setInterval(() => {
        if (today() !== now) return screen.draw();
        const text = el.querySelector('.clock');
        if (text) text.textContent = untilMidnight();
      }, 1000);
    },
  };
  return screen;
}
