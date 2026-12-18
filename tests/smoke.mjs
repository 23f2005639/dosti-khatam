// Real input paths: keyboard, turns, pause, mute, touch on a landscape phone; plus frame cost.
import { open, ok, SHOTS } from './common.mjs';
{
  const { b, p, errs } = await open({ width: 1366, height: 768 });
  const ev = (f, a) => p.evaluate(f, a),
    skip = (s) =>
      ev((s) => {
        for (let i = 0; i < s * 120 && !game.done; i++) game.step(1 / 120);
      }, s);
  // keyboard only: menu -> chai -> 1 player
  await p.keyboard.press('Tab');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(100);
  ok('keyboard opens setup', await ev(() => scene === 'setup' && G.id === 'chai'));
  await p.click('#s-n button[data-v="1"]');
  await p.click('#go');
  await skip(2.3);
  const x0 = await ev(() => game.p[0].sim.gx);
  await p.keyboard.down('KeyD');
  await p.waitForTimeout(350);
  await p.keyboard.up('KeyD');
  ok('D moves glass right', await ev((x) => game.p[0].sim.gx > x + 30, x0));
  await skip(6);
  await p.screenshot({ path: SHOTS + 'solo-chai.png' });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(120);
  const t1 = await ev(() => game.t);
  await p.waitForTimeout(300);
  ok('pause freezes', await ev((t) => paused && game.t === t, t1));
  await p.screenshot({ path: SHOTS + 'pause.png' });
  await p.click('#resume');
  await p.waitForTimeout(150);
  ok('resume', await ev((t) => game.t > t, t1));
  await p.click('#b-mute');
  ok('mute', await ev(() => Snd.muted && Snd.music.paused));
  await p.click('#b-mute');
  await p.keyboard.press('Escape');
  await p.click('#quit');
  // pair, 3 players -> forced turns
  await p.locator('.comic').nth(2).click();
  await p.click('#s-n button[data-v="3"]');
  ok('3 players: split disabled', await p.locator('#s-m button').first().isDisabled());
  await p.screenshot({ path: SHOTS + 'setup3.png' });
  await p.click('#go');
  for (let i = 0; i < 3; i++) {
    await p.waitForTimeout(650);
    if (i === 1) await p.screenshot({ path: SHOTS + 'turn.png' });
    await p.click('#t-go');
    await skip(4);
    if (i === 0) await p.screenshot({ path: SHOTS + 'solo-pair.png' });
    await skip(80);
    await p.waitForTimeout(120);
  }
  ok('turns reach results', await ev(() => scene === 'over' && scores.length === 3));
  await p.screenshot({ path: SHOTS + 'over3.png' });
  await p.click('#o-menu');
  await p.locator('.comic').nth(0).click();
  await p.click('#s-n button[data-v="4"]');
  await p.click('#go');
  await skip(2.3);
  for (const k of ['KeyA', 'KeyL', 'Space', 'ArrowUp']) await p.keyboard.down(k);
  await p.waitForTimeout(150);
  ok(
    '4 players charge together',
    await ev(() => game.sim.b.filter((q) => q.human !== null && q.charging).length === 4),
  );
  await p.screenshot({ path: SHOTS + 'four.png' });
  for (const k of ['KeyA', 'KeyL', 'Space', 'ArrowUp']) await p.keyboard.up(k);
  ok('release fires', await ev(() => game.sim.b.every((q) => !q.charging || q.human === null)));
  const ms = await ev(() => {
    const o = [];
    for (const i of [0, 1, 2]) {
      setup(i);
      opt.n = 2;
      opt.mode = 'together';
      paintSetup();
      start();
      for (let k = 0; k < 1500; k++) game.step(1 / 120);
      const t = performance.now();
      for (let k = 0; k < 60; k++) game.draw(ctx);
      ctx.getImageData(0, 0, 1, 1);
      o.push(((performance.now() - t) / 60).toFixed(1));
      menu();
    }
    return o;
  });
  console.log('draw ms per frame, CPU-only rendering:', ms.join(' / '));
  ok('no errors on desktop', !errs.length, errs.join('\n'));
  await b.close();
}
{
  const { b, p, errs } = await open(
    { width: 844, height: 390 },
    { hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  );
  await p.waitForTimeout(200);
  await p.screenshot({ path: SHOTS + 'phone-menu.png' });
  await p.locator('.comic').nth(2).tap();
  await p.locator('#go').tap();
  await p.waitForTimeout(200);
  await p.screenshot({ path: SHOTS + 'phone-ready.png' });
  await p.evaluate(() => {
    for (let i = 0; i < 264; i++) game.step(1 / 120);
  });
  const box = await p.locator('#cv').boundingBox();
  await p.touchscreen.tap(box.x + box.width * 0.9, box.y + box.height * 0.6);
  ok('touch right side = P2 right', await p.evaluate(() => game.p[1].sim.dir === 1 && game.p[1].sim.lock > 0));
  ok('no errors on a phone', !errs.length, errs.join('\n'));
  await b.close();
}
// mouse control, and the round that ends when the last real player falls
{
  const { b, p, errs } = await open();
  const skip = (n) =>
    p.evaluate((n) => {
      for (let i = 0; i < n; i++) game.step(1 / 120);
    }, n);
  await p.locator('.comic').nth(1).click();
  await p.click('#s-n button[data-v="1"]');
  await p.click('#s-c button[data-v="mouse"]');
  await p.click('#go');
  await skip(260);
  await p.mouse.move(900, 400);
  await p.waitForTimeout(600);
  ok('mouse moves the glass', await p.evaluate(() => Math.abs(game.p[0].sim.gx - 260) < 3));
  await p.keyboard.down('KeyA');
  await p.waitForTimeout(300);
  await p.keyboard.up('KeyA');
  ok('keys take over from the mouse', await p.evaluate(() => game.p[0].sim.gx < 230));
  await p.keyboard.press('Escape');
  await p.click('#quit');
  await p.locator('.comic').nth(0).click();
  await p.click('#go');
  await skip(260);
  ok(
    'solo player starts in a middle seat',
    await p.evaluate(() => Math.abs(game.sim.b.find((q) => q.human === 0).x) < 150),
  );
  await p.mouse.down();
  await p.waitForTimeout(200);
  ok('mouse charges on the bus', await p.evaluate(() => game.sim.b.find((q) => q.human === 0).charging));
  await p.mouse.up();
  ok(
    'round ends when the player falls',
    await p.evaluate(() => {
      const q = game.sim.b.find((q) => q.human === 0);
      q.x = 470;
      game.step(1 / 120);
      return game.state === 'end' && game.sim.winner.human === null;
    }),
  );
  ok('no errors with the mouse', !errs.length, errs.join('\n'));
  await b.close();
}
