// Real online rooms between separate browsers through the room server (started here): 3 players, the bus and the
// shaadi game, people leaving. The shooter has its own online test in fps.mjs. GAME_URL=https://... tests the live site.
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
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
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
  shot = (p, n) => p.screenshot({ path: `${O}on-${n}.png` });
const both = (f, a) => Promise.all(P.map((p) => p.evaluate(f, a)));
// wrong code
await B.click('#join');
await B.fill('#l-in', 'QQQQ');
await B.click('#l-form button');
await B.waitForFunction(() => /nahi mila/.test(Net.status), null, { timeout: 25000 });
ok('wrong code explained', true);
await B.click('#l-back');
// room
const host = async (i) => {
  await A.locator('.comic').nth(i).click();
  await A.click('#s-m button[data-v="online"]');
  await A.click('#go');
};
await host(2);
await A.waitForFunction(() => Net.role && !Net.status, null, { timeout: 20000 });
const code = await A.evaluate(() => Net.code);
for (const p of [B, D]) {
  const t = Date.now();
  await p.click('#join');
  await p.fill('#l-in', code.toLowerCase());
  await p.click('#l-form button');
  await p.waitForFunction(() => Net.conns[0]?.open && Net.n > 1, null, { timeout: 25000 });
  console.log('     joined in', Date.now() - t, 'ms');
}
await A.waitForFunction(() => Net.n === 3);
await wait(200);
await shot(A, 'lobby');
await B.click('#l-c button[data-v="mouse"]');
await shot(B, 'guest');
ok('three in the room', true);
const same = (n, r) => ok(n, r.every((x) => x === r[0]) && r[0].includes('P3'), r[0]);
const over = async () => {
  for (const p of P) await p.waitForFunction(() => scene === 'over', null, { timeout: 90000 });
  return both(() =>
    [...document.querySelectorAll('#o-list li')].map((l) => l.innerText.replace(/\s+/g, ' ')).join(' | '),
  );
};
// pair: everyone presses, results must match
await A.click('#l-go');
for (const p of P) await p.waitForFunction(() => game?.state === 'play');
await both(() => {
  const me = game.p[0];
  window.bot = setInterval(() => {
    if (!game || game.state !== 'play') return;
    const g = me.sim.g.find((g) => g.st === 'come' && g.id !== 'kid' && Math.abs(g.hit - me.sim.t) < 0.06);
    if (g && Math.random() < 0.3 + Net.you * 0.2) {
      const b = g.side > 0 ? 1 : 0;
      game.key(me.id, b, true);
      game.key(me.id, b, false);
    }
  }, 15);
});
await wait(20000);
await shot(D, 'pair-guest');
same('pair: same result on all 3', await over());
await both(() => clearInterval(bot));
// bus: host goes to the menu, room stays open
await A.click('#o-menu');
await B.waitForFunction(() => scene === 'lobby');
ok('guests wait while host picks', true);
await host(0);
ok('same room kept', await A.evaluate((c) => Net.code === c && Net.n === 3, code));
await A.click('#l-go');
for (const p of P) await p.waitForFunction(() => game?.state === 'play');
await B.keyboard.down('KeyA');
await A.waitForFunction(() => game.sim.b.find((p) => p.human === 1)?.charging, null, { timeout: 3000 });
await B.waitForFunction(() => game.sim.b.find((p) => p.human === 1)?.charging);
await shot(B, 'bus-guest');
await shot(A, 'bus-host');
ok("bus: friend's button reaches the host and comes back", true);
await B.keyboard.up('KeyA');
const pos = await both(() => game.sim.b.map((p) => [p.id, Math.round(p.x)]));
console.log('     seats', JSON.stringify(pos));
await b[2].close();
P.pop();
await A.waitForFunction(() => !game.players.includes(2), null, { timeout: 15000 });
ok('bus: friend leaves, computer takes the seat', await A.evaluate(() => !game.sim.b.some((p) => p.human === 2)));
const t0 = Date.now();
while (Date.now() - t0 < 200000 && (await A.evaluate(() => scene === 'play'))) {
  for (const p of P) {
    await p.keyboard.down('KeyA');
  }
  await wait(500 + Math.random() * 300);
  for (const p of P) await p.keyboard.up('KeyA');
  await wait(300);
}
const r = await over();
ok('bus: same result on both', r[0] === r[1], r[0]);
await A.click('#again');
await B.waitForFunction(() => scene === 'play');
await wait(1000);
await b[0].close();
await B.waitForFunction(() => scene === 'lobby' && /Host/.test(Net.status), null, { timeout: 15000 });
ok('host leaves: friend is told', true, await B.evaluate(() => Net.status));
await shot(B, 'host-gone');
ok('no errors', !errs.length, errs.join('\n'));
await b[1].close();
server?.kill();
