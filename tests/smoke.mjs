// Real input paths: keyboard, turns, pause, mute, touch on a landscape phone; plus frame cost.
import { open, ok, SHOTS } from './common.mjs';
{
  const { b, p, errs } = await open({ width: 1366, height: 768 });
  const ev = (f, a) => p.evaluate(f, a),
    skip = (s) =>
      ev((s) => {
        for (let i = 0; i < s * 120 && !game.done; i++) game.step(1 / 120);
      }, s);
  // keyboard only: the menu focuses the first cover (the shooter), Enter opens it, then bots
  await p.keyboard.press('Enter');
  await p.waitForTimeout(100);
  ok('keyboard opens setup', await ev(() => scene === 'setup' && G.id === 'fps'));
  await p.click('#go');
  await p.waitForFunction(() => game?.ready, null, { timeout: 60000 });
  await ev(() => (game.stT = 5));
  await skip(0.1);
  const x0 = await ev(() => game.mine.at.x);
  await p.keyboard.down('KeyW');
  await p.waitForTimeout(400);
  await p.keyboard.up('KeyW');
  ok('W walks forward', await ev((x) => game.mine.at.x > x + 0.8, x0));
  await p.screenshot({ path: SHOTS + 'solo-fps.png' });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(120);
  const t1 = await ev(() => game.t);
  await p.waitForTimeout(300);
  ok('pause freezes', await ev((t) => paused && game.t === t, t1));
  await p.screenshot({ path: SHOTS + 'pause.png' });
  await p.click('#resume');
  const moving = p.waitForFunction((t) => game.t > t, t1, { timeout: 5000 }); // 2 cores, no graphics chip: ~11 frames a second
  ok('resume', await moving.then(() => true, () => false));
  await ev(() => document.exitPointerLock()); // the shooter locks the mouse to the game; Esc does this for players
  await p.click('#b-mute');
  ok('mute', await ev(() => Snd.muted && Snd.music.paused));
  await p.click('#b-mute');
  await p.keyboard.press('Escape');
  await p.click('#quit');
  // pair, 3 players -> forced turns
  await p.locator('.comic').nth(1).click();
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
  const ms = await ev(() => {
    setup(GAMES.findIndex((g) => g.id === 'pair'));
    opt.n = 2;
    opt.mode = 'together';
    paintSetup();
    start();
    for (let k = 0; k < 1500; k++) game.step(1 / 120);
    const t = performance.now();
    for (let k = 0; k < 60; k++) game.draw(ctx);
    ctx.getImageData(0, 0, 1, 1);
    menu();
    return ((performance.now() - t) / 60).toFixed(1);
  });
  console.log('Pair Chhuo split screen, draw ms per frame, CPU-only rendering:', ms);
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
  await p.locator('.comic').nth(1).tap();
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
// Pair Chhuo alone with the mouse: a click on the right half bows to the right
{
  const { b, p, errs } = await open();
  await p.locator('.comic').nth(1).click();
  await p.click('#s-n button[data-v="1"]');
  await p.click('#s-c button[data-v="mouse"]');
  await p.click('#go');
  await p.evaluate(() => {
    for (let i = 0; i < 264; i++) game.step(1 / 120);
  });
  const box = await p.locator('#cv').boundingBox();
  await p.mouse.click(box.x + box.width * 0.8, box.y + box.height * 0.6);
  ok('mouse click right = bow right', await p.evaluate(() => game.p[0].sim.dir === 1 && game.p[0].sim.lock > 0));
  ok('no errors with the mouse', !errs.length, errs.join('\n'));
  await b.close();
}
