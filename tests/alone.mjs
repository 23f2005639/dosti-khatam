// Only index.html is copied to an empty folder: exactly what a sandboxed browser gets.
import { chromium, firefox } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import { FILE, SHOTS, ok } from './common.mjs';
const D = fs.mkdtempSync(os.tmpdir() + '/dosti-');
fs.copyFileSync(FILE, D + '/index.html');
const O = SHOTS;
for (const [n, t, o] of [
  ['firefox', firefox, { firefoxUserPrefs: { 'media.autoplay.default': 0 } }],
  ['chromium', chromium, { args: ['--autoplay-policy=no-user-gesture-required'] }],
]) {
  const b = await t.launch(o);
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const e = [];
  p.on('pageerror', (x) => e.push(x.message));
  // not errors: Chrome reading the 3D back to draw the page without a graphics chip, and Firefox noting that shadow
  // edges may be filtered differently on other machines
  const fine = /GPU stall due to ReadPixels|Depth texture comparison requests/;
  p.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !fine.test(m.text())) e.push(m.text());
  });
  p.on('requestfailed', (r) => e.push('FAILED ' + r.url().slice(0, 80)));
  const t0 = Date.now();
  await p.goto('file://' + D + '/index.html');
  await p.waitForFunction(() => typeof scene !== 'undefined' && scene === 'menu', null, { timeout: 30000 });
  console.log(
    n,
    'menu in',
    Date.now() - t0,
    'ms; pictures',
    await p.evaluate(() => Object.keys(IMG).length + '/' + IMAGES.length),
    'fonts',
    await p.evaluate(() => [...document.fonts].map((f) => f.status).join()),
  );
  await p.waitForTimeout(300);
  await p.screenshot({ path: O + n + '-menu.png' });
  const snd = await p.evaluate(async () => {
    const bad = [];
    for (const k of Object.keys(FILES).filter((k) => k.endsWith('.mp3'))) {
      await new Promise((r) => {
        const a = new Audio(FILES[k]);
        a.oncanplaythrough = r;
        a.onerror = () => {
          bad.push(k);
          r();
        };
        setTimeout(() => {
          bad.push('slow ' + k);
          r();
        }, 4000);
        a.load();
      });
    }
    return bad;
  });
  const real = snd.filter((x) => !x.startsWith('slow'));
  console.log('  sounds that fail to decode:', real.length ? real.join() : 'none');
  for (const [i, g] of ['adjust', 'fps', 'pair'].entries()) {
    await p.locator('.comic').nth(i).click();
    await p.click('#go');
    await p.waitForTimeout(3000);
    for (const k of ['KeyA', 'ArrowRight', 'KeyL', 'KeyD']) {
      await p.keyboard.down(k);
      await p.waitForTimeout(180);
      await p.keyboard.up(k);
    }
    await p.evaluate(() => {
      for (let i = 0; i < 120 * 18 && !game.done; i++) game.step(1 / 120);
    });
    await p.waitForTimeout(150);
    console.log(
      '  ',
      g,
      await p.evaluate(
        () =>
          new Promise((r) => {
            let n = 0,
              t = performance.now();
            const f = () => {
              n++;
              const d = performance.now() - t;
              d > 1500
                ? r(
                    ((n / d) * 1000).toFixed(0) +
                      ' fps, quality ' +
                      quality.toFixed(2) +
                      ', music playing ' +
                      !Snd.music.paused,
                  )
                : requestAnimationFrame(f);
            };
            f();
          }),
      ),
    );
    await p.screenshot({ path: O + n + '-' + g + '.png' });
    await p.evaluate(() => finish());
    await p.waitForTimeout(100);
    await p.click('#o-menu');
  }
  ok(n + ': no errors', !e.length, [...new Set(e)].join(' | '));
  await b.close();
}
