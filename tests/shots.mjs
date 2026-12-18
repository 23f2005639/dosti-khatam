// Screenshots of every Hostel vs Day Scholar screen, opened by file:// exactly like a double-click.
import { open, ok, SHOTS } from './common.mjs';
const { b, p, errs } = await open();
const shot = (n) => p.screenshot({ path: `${SHOTS}${n}.png` });
const ff = (s) =>
  p.evaluate((s) => {
    paused = false;
    show(null);
    for (let i = 0; i < s * 120 && game && !game.done; i++) game.step(1 / 120);
  }, s);
await p.waitForTimeout(400);
await shot('0-menu');
for (const g of ['fps']) {
  await p.locator('.comic').click();
  await p.waitForTimeout(150);
  await shot(`${g}-1-setup`);
  await p.click('#go');
  await ff(1);
  await p.waitForTimeout(60);
  await shot(`${g}-2-ready`);
  for (const [k, s] of [3.2, 8, 13, 22].entries()) {
    await ff(s);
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
