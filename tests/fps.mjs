// Hostel vs Day Scholar (fps.js): a whole 2v2 match played by bots at full speed, the phone layout, and an
// online 1v1 between a laptop and a phone through the room server. Run: node fps.mjs
// Starts server/server.mjs itself; set GAME_URL=https://... to test the live website instead.
import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ok, SHOTS } from './common.mjs';

const PORT = 8000 + Math.floor(Math.random() * 900);
const server = process.env.GAME_URL
  ? null
  : spawn('node', [fileURLToPath(new globalThis.URL('../server/server.mjs', import.meta.url))], { env: { ...process.env, PORT } });
const URL = process.env.GAME_URL || `http://localhost:${PORT}/`;
await new Promise((r) => setTimeout(r, 800));
// headless Chrome has no GPU: it draws the 3D in software (SwiftShader) by itself
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
async function page(context = { viewport: { width: 1280, height: 720 } }) {
  const p = await (await b.newContext(context)).newPage(),
    errs = [];
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 300)));
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL, { timeout: 120000 }); // the live site over a slow link: 8.5 MB
  await p.waitForFunction(() => !document.querySelector('#menu').hidden, null, { timeout: 60000 });
  return { p, errs };
}
const ready = (p) => p.waitForFunction(() => game && (game.ready || game.fail), null, { timeout: 60000 });

try {
  // 1. Four bots play a whole 2v2 match, 240 s of game time as fast as the laptop can.
  {
    const { p, errs } = await page();
    await p.evaluate(() => {
      setup(GAMES.findIndex((g) => g.id === 'fps'));
      Object.assign(opt, { fmode: 2, fhow: 'bots', fdiff: 1 });
      paintSetup();
    });
    await p.click('#go');
    await ready(p);
    ok('3D loads', await p.evaluate(() => game.ready));
    await p.screenshot({ path: SHOTS + 'fps-intro.png' });
    const r = await p.evaluate(() => {
      const g = (window.G2 = game);
      g.mine.brain = new Brain(g, g.mine); // a bot plays for P1 too
      g.stT = 5;
      const out = { still: g.F.map(() => 0), windows: 0, bad: [], kos: 0 };
      let last = g.F.map((f) => f.at.clone()),
        alive = g.F.map(() => true);
      for (let i = 0; i < 120 * 310 && !g.done; i++) {
        g.step(1 / 120);
        for (const f of g.F) alive[f.i] &&= f.alive;
        if (i % 480 === 0) {
          // every 4 s: who stood still the whole time while alive?
          out.windows++;
          g.F.forEach((f, k) => {
            if (alive[k] && f.at.distanceTo(last[k]) < 0.5 && !f.brain.seen) out.still[k]++;
            last[k] = f.at.clone();
            alive[k] = true;
          });
        }
        for (const f of g.F) {
          const p = f.at;
          if (![p.x, p.y, p.z].every(Number.isFinite) || Math.abs(p.x) > 36 || Math.abs(p.z) > 24 || p.y < -0.01)
            out.bad.push(`${f.name} at ${p.x},${p.y},${p.z}`);
          if (overlap(g.B, p.x, p.y + 0.02, p.z)) out.bad.push(`${f.name} inside a box at ${p.x.toFixed(2)},${p.z.toFixed(2)}`);
        }
        if (out.bad.length > 5) break;
      }
      return { ...out, score: g.score, state: g.state, t: g.t, F: g.F.map((f) => [f.name, f.kos, f.deaths]), res: g.results().title };
    });
    console.log('   ', JSON.stringify(r));
    ok('bot match lasts a while and ends', (r.state === 'end' && r.t > 60) || r.t >= 299, `${r.t.toFixed(0)} s`);
    ok('both teams score', r.score[0] > 0 && r.score[1] > 0, r.score.join(':'));
    ok('enough fighting', r.score[0] + r.score[1] >= 8);
    ok('nobody stuck', r.still.every((n) => n <= r.windows * 0.2), r.still.join(','));
    ok('nobody leaves the campus or enters a wall', !r.bad.length, r.bad.slice(0, 3).join(' | '));
    await p.waitForFunction(() => scene === 'over', null, { timeout: 20000 });
    ok('results page', (await p.textContent('#o-title')).includes('jeet') || (await p.textContent('#o-title')).includes('Barabar'));
    ok('3D hidden after the match', await p.evaluate(() => document.querySelector('#gl').style.display === 'none'));
    ok('no errors (bots)', !errs.length, errs.slice(0, 3).join(' | '));
    await p.context().close();
  }
  // 2. Phone sideways: touch buttons, a stick, firing by holding the button.
  {
    const { p, errs } = await page({ ...devices['iPhone 13 landscape'] });
    await p.evaluate(() => {
      setup(GAMES.findIndex((g) => g.id === 'fps'));
      Object.assign(opt, { fmode: 1, fhow: 'bots' });
      paintSetup();
    });
    await p.tap('#go');
    const full = p.waitForFunction(() => document.fullscreenElement, null, { timeout: 3000 });
    ok('phone: a tap goes full screen', await full.then(() => true, () => false));
    await ready(p);
    await p.waitForTimeout(300);
    ok('phone: the intro dims the 3D past the 16:9 page too', await p.evaluate(() => stage.style.boxShadow.includes('3000px')));
    await p.evaluate(() => (game.stT = 5));
    await p.waitForTimeout(800);
    // a long phone: the 3D reaches both screen edges, and a thumb out there still walks
    const edge = await p.evaluate(() => {
      const r = game.res.canvas.getBoundingClientRect();
      return [r.left, r.right, innerWidth, cv.getBoundingClientRect().left, stage.style.boxShadow].map((v) => (v.toFixed ? Math.round(v) : v));
    });
    ok('phone: 3D fills the whole width', edge[0] <= 0 && edge[1] >= edge[2] && edge[3] > 20 && edge[4] === '', edge.join(','));
    const cdp = await p.context().newCDPSession(p),
      H0 = await p.evaluate(() => innerHeight * 0.8);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 4, y: H0 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 4, y: H0 - 60 }] });
    await p.waitForTimeout(100);
    const joy = await p.evaluate(() => game.input.joy[1]);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    ok('phone: thumb at the very edge walks', joy < -0.5, joy);
    // hold the fire button with a finger
    const at = await p.evaluate(() => {
      const r = cv.getBoundingClientRect();
      return [r.left + 1128 * stage.s, r.top + 548 * stage.s];
    });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at[0], y: at[1] }] });
    await p.waitForTimeout(600);
    const shot = await p.evaluate(() => [game.input.trigger, game.mine.mag]);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    ok('phone: touch layout', await p.evaluate(() => IS_TOUCH && game.ready));
    ok('phone: fire button squirts', shot[0] && shot[1] < 15, JSON.stringify(shot));
    await p.screenshot({ path: SHOTS + 'fps-phone.png' });
    ok('no errors (phone)', !errs.length, errs.slice(0, 3).join(' | '));
    await p.context().close();
  }
  // 3. Online 1v1: a laptop hosts, a phone joins with the code; positions, hits and a dropped friend.
  {
    const A = await page(),
      B = await page({ ...devices['Pixel 7 landscape'] });
    await A.p.evaluate(() => {
      setup(GAMES.findIndex((g) => g.id === 'fps'));
      Object.assign(opt, { fmode: 1, fhow: 'online', fteam: 0 });
      paintSetup();
    });
    await A.p.click('#go');
    await A.p.waitForFunction(() => /^[A-Z]{4}$/.test(Net.code) && !Net.status, null, { timeout: 15000 });
    const code = await A.p.evaluate(() => Net.code);
    await B.p.click('#join');
    await B.p.fill('#l-in', code);
    await B.p.click('#l-form button');
    await A.p.waitForFunction(() => Net.n === 2, null, { timeout: 15000 });
    ok('online: phone joins the room', true, code);
    await A.p.click('#l-go');
    await Promise.all([ready(A.p), ready(B.p)]);
    const teams = await B.p.evaluate(() => [game.mine.name, game.mine.team, game.F.length]);
    ok('online: phone plays Shreyas on the other team', teams[0] === 'Shreyas' && teams[1] === 1 && teams[2] === 2, teams.join(','));
    // skip the story card, and stand 10 m apart in the open
    await A.p.evaluate(() => {
      game.stT = 5;
      game.mine.body.p.set(4, 0, -5);
    });
    await B.p.evaluate(() => game.mine.body.p.set(4, 0, 5));
    await B.p.waitForFunction(() => game.state === 'play', null, { timeout: 5000 });
    await A.p.waitForTimeout(700);
    const seen = await A.p.evaluate(() => [game.F[1].at.x, game.F[1].at.z]),
      seenB = await B.p.evaluate(() => [game.F[0].at.x, game.F[0].at.z]);
    ok('online: laptop sees the phone where it stands', Math.hypot(seen[0] - 4, seen[1] - 5) < 0.3, seen.join(','));
    ok('online: phone sees the laptop where it stands', Math.hypot(seenB[0] - 4, seenB[1] + 5) < 0.3, seenB.join(','));
    // the phone aims at the laptop player's chest and squirts for 1.5 s
    await B.p.evaluate(() => {
      game.mine.yaw = 0;
      game.mine.pitch = -0.05;
      game.input.trigger = true;
    });
    await B.p.waitForTimeout(1500);
    await B.p.evaluate(() => (game.input.trigger = false));
    // the host's word reaches the phone a moment later (longer on a slow link): wait until they agree, at most 2 s
    let hurt, hurtB;
    for (let i = 0; i < 20; i++) {
      await A.p.waitForTimeout(100);
      hurt = await A.p.evaluate(() => [game.F[0].hp, game.F[0].deaths, game.score[1]]);
      hurtB = await B.p.evaluate(() => [game.F[0].hp, game.F[0].deaths, game.score[1]]);
      if (i >= 3 && JSON.stringify(hurt) === JSON.stringify(hurtB)) break;
    }
    ok('online: phone hits the laptop player', hurt[0] < 100 || hurt[1] > 0, hurt.join(','));
    ok('online: both agree on josh and score', JSON.stringify(hurt) === JSON.stringify(hurtB), `${hurt} / ${hurtB}`);
    await A.p.screenshot({ path: SHOTS + 'fps-online-host.png' });
    await B.p.screenshot({ path: SHOTS + 'fps-online-phone.png' });
    // the phone leaves: a bot takes Shreyas over
    await B.p.context().close();
    await A.p.waitForFunction(() => game && game.F[1].brain, null, { timeout: 8000 }).catch(() => {});
    ok('online: a bot takes over a friend who left', await A.p.evaluate(() => !!game?.F[1].brain));
    ok('no errors (online)', !A.errs.length && !B.errs.length, [...A.errs, ...B.errs].slice(0, 3).join(' | '));
  }
} finally {
  await b.close();
  server?.kill();
}
