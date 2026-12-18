// Pair Chhuo on the rules alone: does mashing pay less than timing? Then random keys into real games, drawing every frame.
import { open, ok } from './common.mjs';
const { b, p, errs } = await open();
console.log(
  JSON.stringify(
    await p.evaluate(() => {
      const out = {};
      const pair = (err, skip) => {
        let z = 0;
        for (let i = 0; i < 40; i++) {
          const s = new PairSim(i, 0),
            R = rng(i + 9),
            plan = s.g
              .filter((g) => g.id !== 'kid' && R() > skip)
              .map((g) => ({ t: g.hit + (R() + R() - 1) * err, side: g.side }))
              .sort((a, b) => a.t - b.t);
          for (let t = 0; t < 60; t += 1 / 120) {
            while (plan.length && plan[0].t <= t) s.press(plan.shift().side);
            s.step(1 / 120);
          }
          z += s.money;
        }
        return '₹' + Math.round(z / 40);
      };
      const mashP = () => {
        let z = 0;
        for (let i = 0; i < 40; i++) {
          const s = new PairSim(i, 0);
          let n = 0;
          for (let t = 0; t < 60; t += 1 / 120) {
            if (Math.floor(t * 9) > n) {
              n++;
              s.press(n % 2 ? 1 : -1);
            }
            s.step(1 / 120);
          }
          z += s.money;
        }
        return '₹' + Math.round(z / 40);
      };
      out.pair = { mash: mashP(), bad: pair(0.3, 0.2), okay: pair(0.15, 0.05), sharp: pair(0.05, 0) };
      return out;
    }),
    null,
    1,
  ),
);
// fuzz: real key events into real games, drawing every frame
const fz = await p.evaluate(() => {
  let n = 0;
  const codes = ['KeyA', 'KeyD', 'KeyL', 'Space', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Escape'],
    R = rng(77);
  for (const [i, g] of GAMES.entries())
    for (const pl of g.id === 'fps' ? [] : [1, 2, 3, 4]) // the shooter loads models first: fps.mjs tests it
      for (const mode of ['together', 'turns']) {
        setup(i);
        opt.n = pl;
        opt.mode = mode;
        paintSetup();
        start();
        let guard = 0;
        while (scene !== 'over' && guard++ < 60000) {
          if (scene === 'turn') {
            begin();
            continue;
          }
          if (R() < 0.05) {
            const code = codes[Math.floor(R() * codes.length)];
            dispatchEvent(new KeyboardEvent(R() < 0.5 ? 'keydown' : 'keyup', { code }));
          }
          if (paused) pause(false);
          for (let k = 0; k < 4 && !game.done; k++) game.step(1 / 120);
          if (guard % 25 === 0) game.draw(ctx);
          if (game.done) {
            finish();
            n++;
          }
        }
        if (scene !== 'over') throw Error(`stuck: ${g.id} ${pl} ${mode}`);
        if (scores.some((s) => !Number.isFinite(s.score))) throw Error('bad score');
        menu();
      }
  return `${n} games finished`;
});
ok(fz, !errs.length, [...new Set(errs)].join('\n'));
await b.close();
