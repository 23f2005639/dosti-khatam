// Real online rooms between separate browsers through the room server (started here): 3 players in a 2v2 with
// their own names, people leaving. fps.mjs plays an online 1v1 in detail. GAME_URL=https://... tests the live site.
import { chromium, firefox } from 'playwright';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SHOTS as O, ok } from './common.mjs';
const PORT = 8000 + Math.floor(Math.random() * 900),
  server = process.env.GAME_URL
    ? null
    : spawn('node', [fileURLToPath(new globalThis.URL('../server/server.mjs', import.meta.url))], { env: { ...process.env, PORT } }),
  URL = process.env.GAME_URL || `http://localhost:${PORT}/`;
await new Promise((r) => setTimeout(r, 800));
const C = { args: ['--autoplay-policy=no-user-gesture-required'] },
  errs = [];
const b = [await firefox.launch(), await chromium.launch(C), await chromium.launch(C)],
  P = [];
for (const [i, x] of b.entries()) {
  const p = await x.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => errs.push(`P${i + 1} ${e.message}`));
  await p.goto(URL);
  await p.waitForFunction(() => scene === 'menu');
  P.push(p);
}
const [A, B, D] = P,
  shot = (p, n) => p.screenshot({ path: `${O}on-${n}.png` }),
  all = (f, a) => Promise.all(P.map((p) => p.evaluate(f, a))),
  ready = () => Promise.all(P.map((p) => p.waitForFunction(() => game && (game.ready || game.fail), null, { timeout: 120000 })));
// wrong code
await B.click('#join');
await B.fill('#l-in', 'QQQQ');
await B.click('#l-form button');
await B.waitForFunction(() => /nahi mila/.test(Net.status), null, { timeout: 25000 });
ok('wrong code explained', true);
await B.click('#l-back');
// the host opens a 2v2 room under their own name; two friends join with the code and type theirs
const host = async () => {
  await A.locator('.comic').click();
  await A.fill('#s-nm', 'Chhotu');
  await A.click('#s-n button[data-v="2"]');
  await A.click('#s-m button[data-v="online"]');
  await A.click('#go');
};
await host();
await A.waitForFunction(() => Net.role && !Net.status, null, { timeout: 20000 });
const code = await A.evaluate(() => Net.code);
for (const [p, name] of [
  [B, 'Bunty'],
  [D, 'Pinky'],
]) {
  const t = Date.now();
  await p.click('#join');
  await p.fill('#l-in', code.toLowerCase());
  await p.click('#l-form button');
  await p.waitForFunction(() => Net.conns[0]?.open && Net.n > 1, null, { timeout: 25000 });
  console.log('     joined in', Date.now() - t, 'ms');
  await p.fill('#l-nm', name);
}
await A.waitForFunction(() => Net.n === 3);
const listed = await Promise.all(
  P.map((p) =>
    p
      .waitForFunction(() => ['Chhotu', 'Bunty', 'Pinky'].every((n) => document.querySelector('#l-list').textContent.includes(n)), null, { timeout: 10000 })
      .then(() => true, () => false),
  ),
);
ok('everyone sees everyone\'s name in the room', listed.every(Boolean), listed.join());
await shot(A, 'lobby');
await shot(B, 'guest');
// the match: the same fighters with the same names on every screen
await A.click('#l-go');
await ready();
const names = await all(() => game.F.map((f) => `${f.name}${f.human === null ? '' : `/P${f.human + 1}`}`).join());
ok('same names on every screen', names.every((n) => n === 'Chhotu/P1,Bunty/P2,Pinky/P3,Rinku'), names.join(' | '));
// the host goes back to the menu: the room stays open and friends wait
await A.evaluate(() => goBack());
await A.click('#quit');
await B.waitForFunction(() => scene === 'lobby');
ok('guests wait while host picks', true);
await host();
ok('same room kept', await A.evaluate((c) => Net.code === c && Net.n === 3, code));
await A.click('#l-go');
await ready();
// a friend leaves mid-match: their fighter goes on as a bot
await b[2].close();
P.pop();
const taken = await all(() =>
  new Promise((r) => {
    const t = setInterval(() => game?.F[2].human === null && (clearInterval(t), r(true)), 100);
    setTimeout(() => r(false), 15000);
  }),
);
ok('friend leaves: a bot plays on for them', taken.every(Boolean) && (await A.evaluate(() => !!game.F[2].brain)));
// the host leaves: the friend is told
await b[0].close();
await B.waitForFunction(() => scene === 'lobby' && /Host/.test(Net.status), null, { timeout: 15000 });
ok('host leaves: friend is told', true, await B.evaluate(() => Net.status));
await shot(B, 'host-gone');
ok('no errors', !errs.length, errs.join('\n'));
await b[1].close();
server?.kill();
