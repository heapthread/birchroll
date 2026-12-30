// Draws the pictures in readme/ with headless Edge (Windows).
// Usage: node tools/readme-art.mjs . "$env:TEMP\readme-art"
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';

const [repo, profile] = process.argv.slice(2);
const b64 = (p) => readFileSync(`${repo}/${p}`).toString('base64');
const font = (family, pkg, weight) =>
  `@font-face{font-family:${family};font-weight:${weight};src:url(data:font/woff2;base64,${b64(`node_modules/@fontsource/${pkg}/files/${pkg}-latin-${weight}-normal.woff2`)})}`;
const png = (p) => `data:image/png;base64,${b64(p)}`;

const grain = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='900' height='600'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='.008 .16' numOctaves='3' seed='7'/><feColorMatrix values='0 0 0 0 .28  0 0 0 0 .14  0 0 0 0 .03  2.2 0 0 0 -.8'/></filter><rect width='900' height='600' filter='url(#g)'/></svg>`,
)}")`;

const css = `${font('F', 'figtree', 500)}${font('F', 'figtree', 800)}${font('B', 'bricolage-grotesque', 800)}
*{box-sizing:border-box;margin:0;padding:0}
body{width:880px;font-family:F;color:#2b2016;background:transparent}
h1,h2,h3{font-family:B;font-weight:800}
.wood{background:${grain},linear-gradient(#b4854f,#9a6c3e);border-radius:24px;box-shadow:inset 0 2px 0 rgba(255,255,255,.3),inset 0 -6px 0 rgba(60,30,8,.45)}
.card{background:#f6eedc;border-radius:16px;box-shadow:inset 0 3px 8px rgba(80,45,15,.22),0 3px 0 rgba(60,30,8,.3)}
.ball{display:inline-block;flex:none;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff 0 6%,#ea978c 14%,#d9432f 45%,#772419);box-shadow:4px 5px 5px rgba(40,15,0,.4)}
.board{padding:16px}
.grid{display:grid;gap:14px}
.strip{height:88px;display:flex;align-items:center;padding:0 14px}
.track{position:relative;flex:1;height:60px;border-radius:14px;background:repeating-linear-gradient(90deg,transparent 0 26px,rgba(255,255,255,.14) 26px 52px) 0 12px/100% 4px no-repeat,repeating-linear-gradient(90deg,transparent 0 30px,rgba(255,255,255,.14) 30px 56px) 0 44px/100% 4px no-repeat,#2457b5;box-shadow:inset 0 4px 8px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:space-between;padding:0 8px 0 22px}
.track h2{color:#fff;font-size:34px;text-shadow:0 2px 0 rgba(0,0,0,.3)}
.track .ball{width:46px;height:46px}
.label{font-weight:800;color:#2457b5;font-size:21px}
p,li{font-size:19px;line-height:1.4}
ul{list-style:none}
li{display:flex;gap:11px;margin-top:9px}
li::before{content:'';flex:none;width:11px;height:11px;border-radius:50%;margin-top:8px;background:#d9432f}
h3{font-size:26px;margin-bottom:6px}`;

const heading = (text) => `<div class="wood strip"><div class="track"><h2>${text}</h2><i class="ball"></i></div></div>`;
const rows = (list) =>
  `<div class="wood board grid">${list
    .map(([a, b]) => `<div class="card" style="display:flex;align-items:center;padding:16px 22px;gap:18px"><span class="label" style="width:230px;flex:none">${a}</span><p>${b}</p></div>`)
    .join('')}</div>`;
const box = (title, items) => `<div class="card" style="padding:20px 22px"><h3>${title}</h3><ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul></div>`;

const pages = {
  hero: `<div class="wood" style="padding:22px"><div class="card" style="display:flex;align-items:center;gap:30px;padding:30px 34px">
    <img src="data:image/svg+xml;base64,${b64('public/icon.svg')}" width="150" height="150">
    <div><h1 style="font-size:82px;line-height:1">Birchroll</h1><p style="font-size:25px;margin-top:10px">A marble-painting maze puzzle for Android.<br>No ads, no accounts, no internet permission.</p></div></div></div>`,
  'h-play': heading('How to play'),
  'h-screens': heading('Screenshots'),
  'h-overview': heading('Overview'),
  'h-install': heading('Install'),
  'h-features': heading('What is in it'),
  'h-privacy': heading('Privacy'),
  'h-build': heading('Building'),
  'h-layout': heading('Repository layout'),
  'h-licences': heading('Licences'),
  screens: `<div class="wood board grid" style="grid-template-columns:repeat(4,1fr)">${[['home', 'Home'], ['level', 'A level'], ['coin', 'Coin level'], ['shop', 'Shop']]
    .map(([f, t]) => `<div class="card" style="padding:8px;text-align:center"><img src="${png(`screenshots/${f}.png`)}" style="width:100%;border-radius:10px;display:block"><p style="font-weight:800;padding-top:6px">${t}</p></div>`)
    .join('')}</div>`,
  overview: rows([
    ['Levels', '10,000, plus 1,000 coin levels: one after every tenth level.'],
    ['Price', 'Free. No ads and no purchases.'],
    ['Offline', 'Everything is in the app. It asks for no internet permission.'],
    ['Progress', 'Saved on the phone, with automatic copies and backup files you can export and import.'],
    ['Source', 'TypeScript drawing on a canvas, packaged for Android with Capacitor.'],
  ]),
  features: `<div class="wood board grid" style="grid-template-columns:1fr 1fr">${
    box('Puzzles', ['A solver has finished every level', 'No two mazes are alike, even rotated or mirrored', 'Up to three stars for finishing in few moves', 'Free, unlimited undo and restart']) +
    box('Rewards', ['Coins come only from playing', '14 ball skins and 9 board themes in the shop', 'Try a skin or theme before you buy it', 'Three daily goals and a seven-day reward cycle']) +
    box('Comfort', ['Light and dark, or follow the phone', 'Reduced motion', 'Patterns on walls and paint for colour-blind players', 'Separate switches for sound and vibration']) +
    box('Your choice', ['Traps can be turned off', 'The screen after each level can be turned off', 'One daily reminder, off unless you turn it on', 'Statistics, and a way to reset progress'])
  }</div>`,
  privacy: rows([
    ['Vibrate', 'The tap you feel when the marble hits a wall or a level ends.'],
    ['Notifications', 'The daily reminder, only if you turn it on.'],
    ['Run at start-up, keep awake', 'Used by the notification plugin to deliver that reminder.'],
  ]),
  layout: rows([
    ['core/', 'Rules, solver, generator, saving and daily goals, with no drawing'],
    ['app/', 'Screens, canvas drawing and sound'],
    ['levels/', 'The frozen level pack and the hand-made levels'],
    ['public/', 'The icon and the level files the app reads'],
    ['tools/', 'Level builder, checker and viewer'],
    ['tests/', 'Tests for the rules, levels, saves and daily goals'],
    ['android/', 'The Capacitor shell'],
    ['screenshots/', 'The app screenshots and gameplay clip'],
    ['readme/', 'The headings and tables on this page, as pictures'],
  ]),
};

const note = (...paragraphs) => `<div class="wood board"><div class="card" style="padding:18px 24px">${paragraphs.map((t, i) => `<p style="margin-top:${i ? 12 : 0}px">${t}</p>`).join('')}</div></div>`;
const titled = (title, text) => `<div class="wood board"><div class="card" style="padding:18px 24px"><h3>${title}</h3><p>${text}</p></div></div>`;
Object.assign(pages, {
  't-play': note('Swipe, and the marble rolls until it meets a wall. Every tile it passes over is painted. Paint the whole floor to finish the level.'),
  't-android': note('<b>Android 8 or later.</b>'),
  't-release': note('The release notes list the SHA-256 of the APK and of the signing certificate.', '<b>Uninstalling removes your progress.</b> To keep it, first use Settings → Backup to export a backup file.'),
  't-traps': titled('Traps', 'Levels after 500 include some where the marble can get stuck, about one in five. Undo gets you out. If you would rather not meet them, a switch in Settings replaces each one with a safe level under the same number.'),
  't-stars': titled('Stars', 'The three-star target is the best route the solver found. It is not always proven to be the shortest, so you may beat it.'),
  't-privacy': note('Birchroll has no ads, analytics, tracking or accounts. It cannot reach the internet, because it does not ask Android for that permission. These are the permissions it does ask for:'),
  't-build': note('You need Node 22 or later. For the Android app you also need JDK 21 and the Android SDK.'),
  't-apk': note('The APK is written to <b>android/app/build/outputs/apk/debug/</b>'),
  't-levels': titled('Levels', 'The levels are frozen in <b>levels/pack.json</b>, so a level number always means the same maze.'),
  't-viewer': note('While <b>npm run dev</b> is running, <b>/tools/viewer.html?from=4200</b> shows levels a hundred at a time, where they can be rejected or edited by hand.'),
});

const badge = (label, value, colour) =>
  `<div class="wood" style="padding:7px 7px 11px"><div class="card" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 6px 6px 14px;box-shadow:none"><span style="font-weight:800;font-size:18px">${label}</span><span style="background:${colour};color:#fff;font-weight:800;font-size:18px;padding:5px 12px;border-radius:11px">${value}</span></div></div>`;
const { version } = JSON.parse(readFileSync(`${repo}/package.json`, 'utf8'));
Object.assign(pages, {
  'badge-license': badge('license', 'GPL 3.0+', '#2457b5'),
  'badge-platform': badge('platform', 'Android 8+', '#8a6038'),
  'badge-release': badge('release', `v${version}`, '#c23b29'),
});
const widthOf = (name) => (name.startsWith('badge-') || /^link-(download|features|privacy|build)$/.test(name) ? 250 : 880);

pages.end = `<div class="wood strip" style="height:118px"><div class="track" style="height:90px;justify-content:center"><span style="display:flex;align-items:center;gap:22px"><i class="ball" style="width:52px;height:52px"></i><span style="color:#fff;font:800 32px B;text-shadow:0 2px 0 rgba(0,0,0,.3)">Made by heapthread</span></span></div></div>`;

const button = (text, size = 22) => `<div class="wood" style="padding:8px 8px 12px"><div style="background:#2457b5;color:#fff;border-radius:16px;text-align:center;font-weight:800;font-size:${size}px;padding:11px 0;text-shadow:0 2px 0 rgba(0,0,0,.3)">${text}</div></div>`;
Object.assign(pages, {
  'link-download': button('Download the APK', 20),
  'link-features': button('What is in it', 20),
  'link-privacy': button('Privacy', 20),
  'link-build': button('Building', 20),
  'link-install': note('<b>1.</b> Download the APK from the <b style="color:#2457b5;text-decoration:underline">latest release</b>.', '<b>2.</b> Open it on the phone. Android asks you to allow installs from your browser.'),
  'link-gpl': button('Code: GNU GPL 3.0 or later'),
  'link-cc': button('Levels, art and sounds: CC BY-SA 4.0'),
  'link-notices': button('Fonts and libraries: third-party notices'),
});

const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank']);
const url = await new Promise((ok) => edge.stderr.on('data', (d) => { const m = /ws:\/\/\S+/.exec(d); if (m) ok(m[0]); }));
const ws = new WebSocket(url);
await new Promise((ok) => (ws.onopen = ok));
let id = 0;
const waiting = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); waiting.get(m.id)?.(m); };
const send = (method, params = {}, sessionId) =>
  new Promise((ok, no) => { waiting.set(++id, (m) => (m.error ? no(new Error(m.error.message)) : ok(m.result))); ws.send(JSON.stringify({ id, method, params, sessionId })); });

const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Emulation.setDeviceMetricsOverride', { width: 880, height: 600, deviceScaleFactor: 2, mobile: false }, s);
await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }, s);
const { frameTree } = await send('Page.getFrameTree', {}, s);
mkdirSync(`${repo}/readme`, { recursive: true });
for (const [name, body] of Object.entries(pages)) {
  await send('Page.setDocumentContent', { frameId: frameTree.frame.id, html: `<!doctype html><meta charset="utf-8"><style>${css}body{width:${widthOf(name)}px}</style><body>${body}</body>` }, s);
  const { result } = await send('Runtime.evaluate', { expression: `Promise.all([document.fonts.ready,...[...document.images].map(i=>i.decode())]).then(()=>Math.ceil(document.body.getBoundingClientRect().height))`, awaitPromise: true, returnByValue: true }, s);
  const { data } = await send('Page.captureScreenshot', { captureBeyondViewport: true, clip: { x: 0, y: 0, width: widthOf(name), height: result.value, scale: 1 } }, s);
  writeFileSync(`${repo}/readme/${name}.png`, Buffer.from(data, 'base64'));
}
await send('Browser.close');
process.exit(0);
