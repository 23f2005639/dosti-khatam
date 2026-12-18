// Real input paths: keyboard, names, pause, mute, the back button; on a phone, moving the buttons and the gyro.
import { open, ok, SHOTS } from './common.mjs';
{
  const { b, p, errs } = await open({ width: 1366, height: 768 });
  const ev = (f, a) => p.evaluate(f, a),
    until = (f, a) => p.waitForFunction(f, a, { timeout: 5000 }).catch(() => {});
  // keyboard only: the menu focuses the cover, Enter opens the setup page
  await p.keyboard.press('Enter');
  await p.waitForTimeout(100);
  ok('keyboard opens setup', await ev(() => scene === 'setup'));
  // ← and the browser's own back both return to the menu, and leave no extra step in the history
  await p.click('#b-back');
  await until(() => scene === 'menu' && !history.state);
  ok('← goes back to the menu', await ev(() => scene === 'menu' && !history.state));
  await p.locator('.comic').click();
  await ev(() => history.back());
  await until(() => scene === 'menu');
  ok('browser back: setup -> menu', await ev(() => scene === 'menu' && !history.state));
  // a typed name, cleaned, is your fighter's name
  await p.locator('.comic').click();
  await p.fill('#s-nm', ' Rahul\u202e ');
  await p.click('#go');
  await p.waitForFunction(() => game?.ready, null, { timeout: 60000 });
  ok('your name in the match', await ev(() => game.mine.name === 'Rahul'), await ev(() => game.mine.name));
  await ev(() => (game.stT = 5));
  await ev(() => game.step(1 / 120));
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
  // the browser's back in a match pauses it, and once more carries on
  await ev(() => pause(false));
  await ev(() => history.back());
  await until(() => paused);
  ok('back in a match pauses', await ev(() => paused && !$('pause').hidden));
  await ev(() => history.back());
  await until(() => !paused);
  ok('back again carries on', await ev(() => !paused && $('pause').hidden && scene === 'play'));
  await ev(() => finish());
  ok('results show your name', (await p.textContent('#o-list')).includes('Rahul'));
  await p.click('#o-menu');
  await until(() => !history.state);
  ok('menu again: no extra back step left', await ev(() => scene === 'menu' && !history.state));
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
  await p.locator('.comic').tap();
  ok('phone: gyro and button options', await p.isVisible('#s-g') && await p.isVisible('#s-btn'));
  await p.screenshot({ path: SHOTS + 'phone-setup.png' });
  const cdp = await p.context().newCDPSession(p),
    at = (x, y) =>
      p.evaluate(([x, y]) => {
        const r = cv.getBoundingClientRect();
        return [r.left + x * stage.s, r.top + y * stage.s];
      }, [x, y]),
    touch = (type, xy) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: xy ? [{ x: xy[0], y: xy[1] }] : [] }),
    drag = async (from, to) => {
      const a = await at(...from),
        z = await at(...to);
      await touch('touchStart', a);
      for (let i = 1; i <= 20; i++) {
        await touch('touchMove', [a[0] + ((z[0] - a[0]) * i) / 20, a[1] + ((z[1] - a[1]) * i) / 20]);
        await p.waitForTimeout(16); // finger speed
      }
      await touch('touchEnd');
    },
    // the page's own buttons by mouse: Chrome may drop a synthetic tap that follows synthetic drags
    press = (sel) => p.click(sel);
  // drag the fire button somewhere else and keep it
  await p.locator('#s-btn').tap();
  ok('phone: arrange page', await p.evaluate(() => scene === 'arrange'));
  await drag([1128, 548], [828, 300]);
  await p.screenshot({ path: SHOTS + 'phone-arrange.png' });
  await press('#a-ok');
  const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('hvd-buttons')).fire);
  ok('phone: a moved button is kept', Math.abs(kept[0] - 828) < 3 && Math.abs(kept[1] - 300) < 3, kept.join(','));
  // ← on the arrange page forgets moves not saved
  await press('#s-btn');
  await drag([828, 300], [500, 500]);
  await press('#b-back');
  ok('phone: ← drops unsaved moves', await p.evaluate((k) => scene === 'setup' && BTN[0][1] === k[0] && BTN[0][2] === k[1], kept));
  // a match: the fire button works where it was put, and turning the phone turns the view
  await press('#go');
  await p.waitForFunction(() => game?.ready, null, { timeout: 60000 });
  await p.evaluate(() => (game.stT = 5));
  await p.waitForTimeout(500);
  await touch('touchStart', await at(...kept));
  await p.waitForTimeout(200);
  const fired = await p.evaluate(() => game.input.trigger);
  await touch('touchEnd');
  ok('phone: moved fire button fires', fired);
  const turn = await p.evaluate(async () => {
    const f = game.mine,
      send = (alpha, beta) => dispatchEvent(new DeviceMotionEvent('devicemotion', { rotationRate: { alpha, beta, gamma: 0 }, interval: 16 })),
      gap = () => new Promise((r) => setTimeout(r, 100)),
      y0 = f.yaw;
    send(0.5, 0.5); // a phone lying still
    await gap();
    send(0.5, 0.5);
    const still = f.yaw - y0;
    await gap();
    send(30, 0); // turning left at 30 degrees a second for 0.1 s
    const yaw = f.yaw - y0,
      p0 = f.pitch;
    await gap();
    send(0, 30); // tipping the top edge away: looking down
    return [still, yaw, f.pitch - p0, screen.orientation?.angle];
  });
  ok('phone: gyro turns the view', turn[0] === 0 && turn[1] > 0.04 && turn[1] < 0.12 && turn[2] < -0.04, turn.join(','));
  await p.evaluate(() => history.back());
  await p.waitForFunction(() => paused || !document.querySelector('#pause').hidden, null, { timeout: 5000 }).catch(() => {});
  ok('phone: back pauses the match', await p.evaluate(() => !$('pause').hidden));
  ok('no errors on a phone', !errs.length, errs.join('\n'));
  await b.close();
}
