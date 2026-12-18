// Fairness and crash checks on the rules alone: win rate per character and seat, whether mashing or idling pays, then random-key fuzzing of every game.
import { open, ok } from './common.mjs';
const { b, p, errs } = await open();
console.log(
  JSON.stringify(
    await p.evaluate(() => {
      const cast = ['chintu', 'mistri', 'saif', 'aunty'],
        out = {},
        N = 800;
      const run = (seed, humans, act, survival) => {
        const order = cast.map((_, i) => cast[(i + seed) % 4]),
          s = new SeatSim({
            cast: order,
            humans: humans ? order.map((_, i) => (i === (survival ? 1 : (seed >> 2) % 4) ? 0 : null)) : [],
            seed,
            survival,
          });
        let t = 0;
        while (!s.over && t < 200) {
          if (act) act(s, t);
          s.step(1 / 120);
          s.ev.length = 0;
          t += 1 / 120;
          if (s.b.some((q) => !Number.isFinite(q.x))) throw Error('NaN');
        }
        return { s, t };
      };
      const win = {},
        seat = [0, 0, 0, 0];
      let T = 0,
        mx = 0,
        over = 0;
      for (let i = 0; i < N; i++) {
        const { s, t } = run(i, false);
        T += t;
        mx = Math.max(mx, t);
        if (!s.over) over++;
        else {
          win[s.winner.id] = (win[s.winner.id] || 0) + 1;
          seat[s.winner.slot]++;
        }
      }
      out.bots = { win, seat, avgSecs: +(T / N).toFixed(1), maxSecs: +mx.toFixed(1), unfinished: over };
      const me = (s) => s.b.find((q) => q.human === 0);
      const styles = {
        idle: null,
        mash: (s, t) => s.press(0, Math.floor(t * 12) % 2 === 0),
        holdMax: (s, t) => s.press(0, t % 1.3 < 1.1),
        smart: (s) => {
          const q = me(s);
          if (!q) return;
          const edge = Math.abs(q.x) > SEAT - 130,
            inward = Math.sign(q.x) !== q.dir,
            n = s.near(q, q.dir),
            g = n ? Math.abs(n.x - q.x) - n.hw - q.hw : 999;
          if (q.charging) {
            if (q.charge > (edge ? 0.3 : 0.8) || (g < 15 && q.charge > 0.45)) s.press(0, false);
            return;
          }
          if (s.warn || q.lunge > 0) return;
          if (edge) {
            if (inward && Math.abs(q.sway) > 0.1) s.press(0, true);
          } else if (Math.abs(q.sway) > 0.15 && g < 110 && n.x * q.dir > -60) s.press(0, true);
        },
      };
      out.human = {};
      out.survival = {};
      for (const [k, f] of Object.entries(styles)) {
        let w = 0,
          sc = 0,
          st = 0;
        for (let i = 0; i < 400; i++) {
          const { s } = run(i, true, f);
          if (s.winner && s.winner.human === 0) w++;
          if (i < 150) {
            const r = run(i, true, f, true);
            sc += r.s.ousted;
            st += r.t;
          }
        }
        out.human[k] = Math.round(w / 4) + '%';
        out.survival[k] = `${(sc / 150).toFixed(1)} in ${(st / 150).toFixed(0)}s`;
      }
      // human-like error models for the other two games
      const chai = (lag, sl, mouse) => {
        let z = 0;
        for (let i = 0; i < 20; i++) {
          const s = new ChaiSim(i, 0),
            h = [];
          for (let t = 0; t < 60; t += 1 / 120) {
            const d = s.drops.find((d) => d.T - d.t < 0.15);
            h.push(d ? d.x : s.kx);
            const g = h[Math.max(0, h.length - 1 - Math.round(lag * 120))];
            if (mouse) s.step(1 / 120, 0, g);
            else s.step(1 / 120, g < s.gx - sl ? -1 : g > s.gx + sl ? 1 : 0);
          }
          z += s.best;
        }
        return heightText(z / 20);
      };
      out.chai = {
        nothing: chai(99, 1e9),
        slow: chai(0.35, 25),
        okay: chai(0.22, 18),
        sharp: chai(0.08, 10),
        mouseSlow: chai(0.35, 0, true),
        mouseOkay: chai(0.22, 0, true),
        mouseSharp: chai(0.08, 0, true),
      };
      {
        const s = new ChaiSim(1, 0);
        for (let i = 0; i < 60; i++) s.step(1 / 120, 1);
        const x = s.gx;
        for (let i = 0; i < 60; i++) s.step(1 / 120, 0);
        out.chaiSlideAfterLettingGo = (s.gx - x).toFixed(1) + ' px';
      }
      {
        const seats = [];
        for (let sd = 0; sd < 2; sd++) {
          const g = new AdjustGame({ players: [0], survival: false, seed: sd });
          for (let r = 0; r < 5; r++) {
            seats.push(g.sim.b.findIndex((q) => q.human === 0));
            g.newRound();
          }
        }
        out.soloSeatPerRound = seats.join(' ');
      }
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
    for (const pl of [1, 2, 3, 4])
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
