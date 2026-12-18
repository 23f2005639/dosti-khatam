// Shared shell for the two score-attack games: one full page, two comic panels, or (online) yours big and the friends small.
const ROUND_SECS = 60,
  STEPS = ROUND_SECS * 120;
const PANEL_KEYS = [
  ['A', 'D'],
  ['←', '→'],
];
class PanelGame {
  // me: set only online. Every laptop plays its own panel with no lag and sends only its button log. The others run the
  // same rules, on the same seed, with the same buttons, so they get the same picture and the same score.
  constructor({ players, seed, me = null }, Sim) {
    // Your own panel always comes first.
    const ids = me === null ? players : [me, ...players.filter((p) => p !== me)],
      n = ids.length,
      half = (W - 36) / 2,
      side = 400,
      rowH = (H - 12 * n) / Math.max(1, n - 1);
    // Where panel i goes, as [x, y, width, height].
    const cell = (i) =>
      n === 1
        ? [0, 0, W, H]
        : n === 2
          ? [12 + i * (half + 12), 12, half, H - 24]
          : i === 0
            ? [12, 12, W - side - 36, H - 24]
            : [W - side - 12, 12 + (i - 1) * (rowH + 12), side, rowH];
    Object.assign(this, { players, me, state: 'ready', stT: 0, beep: -1, done: false, t: 0 });
    this.p = ids.map((id, i) => {
      const [x, y, w, h] = cell(i);
      // k: size on screen (friends are small). down, aim: the controls. n: ticks played.
      // d0, a0: last controls in the log. got: ticks received from a friend. fin: their final score.
      return {
        id,
        sim: new Sim(seed, i),
        x,
        y,
        w,
        h,
        k: n > 2 && i ? h / (H - 24) : 1,
        down: [false, false],
        aim: null,
        n: 0,
        log: [],
        d0: 0,
        a0: null,
        got: 0,
        roll: false,
        fin: null,
        left: false,
      };
    });
    this.cx = n > 2 ? this.p[0].x + this.p[0].w / 2 : W / 2;
  }
  // Is this panel played on this laptop? (Offline: always.)
  mine(q) {
    return this.me === null || q.id === this.me;
  }
  key(player, btn, down) {
    const q = this.p.find((p) => p.id === player);
    if (!q) return;
    q.down[btn] = down;
    if (down) q.aim = null;
    if (down && this.state === 'play') {
      const d = btn ? 1 : -1;
      q.sim.press(d);
      if (this.me !== null) q.log.push([q.n, 2, d]);
    }
  }
  // Touch on one device: whose panel was touched?
  at(x) {
    return (this.p.find((p) => x < p.x + p.w) || this.p[this.p.length - 1]).id;
  }
  // Left half of the panel is button 0, right half is button 1.
  side(player, x) {
    const q = this.p.find((p) => p.id === player);
    return x > q.x + q.w / 2 ? 1 : 0;
  }
  // Mouse or finger position, measured from the middle of the panel.
  aim(player, x) {
    const q = this.p.find((p) => p.id === player);
    q.aim = Math.round(x - q.x - q.w / 2);
  }
  // One tick of a panel played here. Online, every change of the controls is also written to q.log as
  // [tick number, what, value], where what is 0 = direction keys, 1 = mouse position, 2 = a single press.
  run(q, dt) {
    const d = (q.down[1] ? 1 : 0) - (q.down[0] ? 1 : 0);
    if (this.me !== null) {
      if (d !== q.d0) q.log.push([q.n, 0, (q.d0 = d)]);
      if (q.aim !== q.a0) q.log.push([q.n, 1, (q.a0 = q.aim)]);
    }
    q.sim.step(dt, d, q.aim);
    q.n++;
  }
  // ---------- online ----------
  follow(q, dt) {
    // replay a friend's log a moment behind
    const ready = q.got - q.n;
    // Keep about 0.1 s in hand, so a late message does not make the panel stutter. If far behind, play faster.
    if (ready <= 0) q.roll = false;
    else if (ready >= 12 || q.fin !== null) q.roll = true;
    if (!q.roll) return this.state === 'end' && q.fin !== null ? q.sim.idle(dt) : undefined;
    Snd.quiet = true;
    for (let k = ready > 120 ? 6 : ready > 30 ? 2 : 1; k > 0 && q.n < q.got; k--) {
      while (q.log.length && q.log[0][0] <= q.n) {
        const [, what, v] = q.log.shift();
        if (what === 0) q.d0 = v;
        else if (what === 1) q.a0 = v;
        else q.sim.press(v);
      }
      q.sim.step(dt, q.d0, q.a0);
      q.n++;
    }
    Snd.quiet = false;
  }
  // Sent 30 times a second: how far we have played, the new log lines, and at the end the final score.
  pack() {
    const q = this.p[0];
    if (this.state === 'ready') return null;
    return { n: q.n, log: q.log.splice(0), fin: this.state === 'end' ? q.sim.score() : null };
  }
  // A friend's message came in. It is data from outside, so every value is checked before use.
  hear(from, m) {
    const q = this.p.find((p) => p.id === from && !this.mine(p));
    if (!q || !Array.isArray(m.log)) return;
    q.got = clamp(m.n | 0, q.got, STEPS + 2);
    if (Number.isFinite(m.fin)) q.fin = m.fin;
    for (const e of m.log)
      q.log.push([
        e[0] | 0,
        e[1],
        e[1] === 1 && e[2] === null ? null : e[1] === 1 ? Number(e[2]) || 0 : Math.sign(Number(e[2]) || 0),
      ]);
  }
  drop(player) {
    const q = this.p.find((p) => p.id === player);
    if (q) q.left = true;
  }
  // ---------- frame ----------
  step(dt) {
    this.stT += dt;
    if (this.state === 'ready') {
      if (countIn(this)) {
        this.state = 'play';
        this.stT = 0;
      }
    } else if (this.state === 'play') {
      this.t += dt;
      const left = ROUND_SECS - this.t,
        s = Math.ceil(left);
      if (s <= 3 && s > 0 && s !== this.beep) {
        this.beep = s;
        Snd.play('tick', 0.4);
      }
      for (const q of this.p) if (this.mine(q)) this.run(q, dt);
      if (left <= 0) {
        this.state = 'end';
        this.stT = 0;
        Snd.play('time', 0.8);
      }
      // Finished here: wait until every friend's final score has arrived too.
    } else if (this.stT > 2.6)
      this.done = this.p.every((q) => this.mine(q) || q.left || (q.fin !== null && q.n >= q.got));
    for (const q of this.p)
      if (this.state !== 'ready' && !this.mine(q)) this.follow(q, dt);
      else if (this.state !== 'play') q.sim.idle(dt); // everyone idles equally long, or the replay drifts
  }
  draw(c) {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, W, H);
    const many = this.p.length > 1,
      ready = this.state === 'ready';
    for (const q of this.p) {
      const sh = q.sim.fx.shake * q.k,
        small = q.k < 1;
      c.save();
      const f = box(q.x, q.y, q.w, q.h, many ? 6 : 0);
      c.clip(f);
      c.translate(q.x + q.w / 2 + (Math.random() - 0.5) * sh, q.y + (Math.random() - 0.5) * sh);
      c.scale(q.k, q.k);
      q.sim.draw(c, q.w / q.k, q.h / q.k);
      c.restore();
      if (many) L(c, f, 6);
      const two = this.p.length === 2,
        li = two && q !== this.p[0] ? 52 : 12,
        ri = two && q === this.p[0] ? 52 : 12; // keep clear of the clock
      caption(
        c,
        `P${q.id + 1}${this.me === null ? '' : q.left ? ' bhaag gaya' : this.mine(q) ? ' (tum)' : ''}`,
        q.x + li,
        q.y + 12,
        { fill: PCOL[q.id], col: '#fff', size: small ? 20 : 26 },
      );
      caption(c, q.sim.label(), q.x + q.w - ri, small ? q.y + q.h - 48 : q.y + 12, {
        align: 'right',
        size: small ? 22 : 30,
      });
      if (!ready || !this.mine(q)) continue;
      const mouse = opt.ctl === 'mouse' && q === this.p[0],
        y = q.y + q.h - 62;
      if (IS_TOUCH && !this.aims) {
        caption(c, '◀ dabao', q.x + 24, y, { fill: '#fff' });
        caption(c, 'dabao ▶', q.x + q.w - 24, y, { align: 'right', fill: '#fff' });
      } else
        caption(
          c,
          IS_TOUCH
            ? 'Ungli se khiskao'
            : mouse
              ? this.mouseHelp
              : many && this.me === null
                ? PANEL_KEYS[this.players.indexOf(q.id)].join(' / ')
                : 'A / D  ya  ← / →',
          q.x + q.w / 2,
          y,
          { align: 'center', size: 28, fill: '#fff' },
        );
    }
    const left = Math.max(0, Math.ceil(ROUND_SECS - this.t)),
      hot = left <= 10 && this.state === 'play',
      X = this.cx;
    c.save();
    c.translate(X, 46);
    const z = hot ? 1 + (1 - ((this.t * 1) % 1)) * 0.15 : 1;
    c.scale(z, z);
    S(c, ell(0, 0, 38), hot ? '#e8262c' : '#fff', 5, 5);
    txt(c, String(left), 0, 13, 37, { stroke: 0, fill: hot ? '#fff' : INK });
    c.restore();
    if (ready) {
      const n = Math.floor(this.stT / 0.7),
        k = 1.3 - ((this.stT % 0.7) / 0.7) * 0.3;
      c.save();
      c.translate(X, 300);
      c.scale(k, k);
      txt(c, ['3', '2', '1'][Math.min(n, 2)], 0, 50, 170, { fill: '#ffe01b' });
      c.restore();
    }
    if (this.state === 'play' && this.stT < 0.7) txt(c, 'CHALO!', X, 340, 130, { fill: '#ffe01b' });
    if (this.state === 'end') {
      c.save();
      c.translate(X, 320);
      const k = ease(this.stT * 3);
      c.scale(k, k);
      S(c, burst(330, 110, 18), '#e8262c', 6, 0);
      txt(c, 'TIME UP!', 0, 32, 92, { fill: '#ffe01b' });
      c.restore();
    }
  }
  results() {
    for (const q of this.p) if (q.fin !== null) q.sim.final(q.fin);
    return this.p
      .map((q) => ({ player: q.id, score: q.sim.score(), label: q.sim.label() }))
      .sort((a, b) => b.score - a.score || a.player - b.player);
  }
}
