// Screenshots of every Dosti Khatam screen, opened by file:// exactly like a double-click.
import { open, ok, SHOTS } from './common.mjs';
const { b, p, errs } = await open();
const shot = (n) => p.screenshot({ path: `${SHOTS}${n}.png` });
const ff = (s, bot) =>
  p.evaluate(
    ([s, bot]) => {
      paused = false;
      show(null);
      for (let i = 0; i < s * 120 && game && !game.done; i++) {
        if (bot && game.p)
          for (const q of game.p) {
            const m = q.sim;
            if (G.id === 'chai') {
              const d = m.drops.find((d) => d.T - d.t < 0.12);
              const t = d ? d.x : m.kx;
              q.down = [t < m.gx - 10, t > m.gx + 10];
            } else {
              const g = m.g.find((g) => g.st === 'come' && g.id !== 'kid' && Math.abs(g.hit - m.t) < 0.03 * (1 + q.id));
              if (g) m.press(g.side);
            }
          }
        game.step(1 / 120);
      }
    },
    [s, bot],
  );
await p.waitForTimeout(400);
await shot('0-menu');
for (const [i, g] of ['adjust', 'chai', 'pair'].entries()) {
  await p.locator('.comic').nth(i).click();
  await p.waitForTimeout(150);
  await shot(`${g}-1-setup`);
  await p.click('#go');
  await ff(1, true);
  await p.waitForTimeout(60);
  await shot(`${g}-2-ready`);
  for (const [k, s] of [3.2, 8, 13, 22].entries()) {
    await ff(s, true);
    await p.waitForTimeout(50);
    await shot(`${g}-${3 + k}-play`);
  }
  await p.evaluate(() => {
    finish();
  });
  await p.waitForTimeout(300);
  await shot(`${g}-9-over`);
  await p.click('#o-menu');
}
ok('no errors', !errs.length, [...new Set(errs)].join('\n'));
await b.close();
