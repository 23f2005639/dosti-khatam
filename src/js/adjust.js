// GAME 1: Thoda Adjust Karo. 1-D shoving on a bus seat. No physics engine: positions on a line, pairs pushed apart.
// SEAT: from the middle of the bench to its edge, in pixels. x = 0 is the middle, and past +-SEAT you fall off.
const SEAT = 440,
  SEAT_Y = 520;
const ADJ_KEYS = [
  ['KeyA', 'A'],
  ['KeyL', 'L'],
  ['Space', 'SPACE'],
  ['ArrowUp', '↑'],
];
// How each passenger fights. m: weight, ch: seconds to full charge, pow: strength of the shove, fr: grip.
// Change these to rebalance, then run tests/balance.mjs to see who wins how often.
const STATS = {
  chintu: { m: 0.94, ch: 0.62, pow: 1.07, fr: 1.06 },
  mistri: { m: 1.22, ch: 0.95, pow: 0.96, fr: 1.12 },
  saif: { m: 1.08, ch: 0.8, pow: 1.02, fr: 0.74 },
  aunty: { m: 1.02, ch: 0.74, pow: 1, fr: 1 },
  conductor: { m: 1, ch: 0.8, pow: 0.9, fr: 1 },
  dadi: { m: 0.85, ch: 0.7, pow: 0.9, fr: 1 },
  chacha: { m: 1.05, ch: 0.8, pow: 1, fr: 1 },
  tau: { m: 1.1, ch: 0.85, pow: 1, fr: 1 },
};
const EXTRAS = ['dadi', 'chacha', 'tau', 'conductor'];

// Rules only, no drawing, so tests can run thousands of rounds.
class SeatSim {
  constructor({ cast, humans, seed, survival = false }) {
    Object.assign(this, {
      R: rng(seed),
      survival,
      t: 0,
      ev: [],
      over: false,
      winner: null,
      ousted: 0,
      vsHuman: humans.some((h) => h !== null && h !== undefined),
      out: [],
      nextId: 0,
      jerk: 0,
      jerkDir: 1,
      warn: 0,
      nextJerk: 6,
      nextExtra: survival ? 22 : 15,
      queue: [],
    });
    this.b = cast.map((id, i) => this.make(id, -285 + i * 190, humans[i] ?? null, i));
  }
  // One passenger. The fields that matter most:
  //   x, v          place on the bench and speed
  //   human         player number, or null for the computer
  //   slot          0-3 for the four who compete, -1 for extras the conductor squeezes in (they cannot win)
  //   sway, dir     everyone rocks left and right; dir is the side they lean to, and the side they will shove
  //   charge        0..1 while the button is held
  //   lunge         seconds left of the shove itself
  //   slip          seconds of less grip after touching Saif and his ghee
  //   lastBy        who shoved them last, so the fall is credited to the right person
  make(id, x, human, slot) {
    return {
      key: this.nextId++,
      id,
      st: STATS[id],
      x,
      v: 0,
      hw: WHO[id].hw,
      grow: 1,
      human,
      slot,
      phase: this.R() * TAU,
      dir: 1,
      sway: 0,
      held: false,
      charging: false,
      charge: 0,
      full: 0,
      lunge: 0,
      pow: 0,
      slip: 0,
      cool: 0.4 + this.R(),
      target: 0.5,
      ouch: 0,
      sq: 0,
      lastBy: null,
      hitAt: -9,
      contact: 0,
    };
  }
  // A button goes down: start charging. It comes up: shove.
  press(human, down) {
    const p = this.b.find((q) => q.human === human);
    if (p) {
      if (down && !p.held) this.start(p);
      if (!down && p.held) this.release(p);
      p.held = down;
    }
  }
  start(p) {
    if (p.lunge > 0 || p.charging) return;
    p.charging = true;
    p.charge = 0;
    p.full = 0;
  }
  // A light tap gives 170 speed, a full charge 730.
  release(p) {
    if (!p.charging) return;
    p.charging = false;
    p.pow = p.charge;
    p.lunge = 0.24;
    p.v += p.dir * (170 + 560 * p.charge) * p.st.pow;
    p.cool = 0.35 + this.R() * 0.7;
    this.ev.push({ k: 'lunge', p });
  }
  // The closest passenger on side d (-1 left, 1 right).
  near(p, d) {
    let best = null;
    for (const q of this.b)
      if (q !== p && Math.sign(q.x - p.x) === d && (!best || Math.abs(q.x - p.x) < Math.abs(best.x - p.x))) best = q;
    return best;
  }
  // The computer player. It waits until it leans clearly to one side, then decides by chance, more willingly when
  // someone is close and that push would send them towards the edge.
  think(p, dt) {
    if (p.charging) {
      const home = SEAT - Math.abs(p.x) < 80 && Math.sign(p.x) !== p.dir; // near the edge: shove inwards right away
      if (p.charge >= (home ? 0.35 : p.target)) this.release(p);
      return;
    }
    p.cool -= dt;
    if (p.cool > 0 || Math.abs(p.sway) < 0.3) return;
    const n = this.near(p, p.dir),
      gap = n ? Math.abs(n.x - p.x) - n.hw - p.hw : 999,
      room = SEAT - p.x * p.dir;
    let want = 0;
    if (n && gap < 130) want = 0.35 + (n.x * p.dir > 0 ? 0.45 : 0.1) + (gap < 40 ? 0.2 : 0);
    else if (!n && room > 330 && p.x * p.dir < -150) want = 0.5; // scoot back towards the middle
    want *= this.survival ? clamp(0.15 + this.t / 100, 0, 1.2) : 0.62; // how pushy the computer is
    if (want && this.R() < want) {
      p.target = clamp(0.3 + this.R() * 0.65, 0, n && gap < 60 ? 1 : 0.55);
      this.start(p);
    } else p.cool = 0.16 + this.R() * 0.3;
  }
  // "Thoda adjust karo!": one more passenger drops into the widest gap and pushes everyone aside as they grow to full size.
  addExtra(id) {
    const s = [...this.b].sort((a, b) => a.x - b.x);
    let best = 0,
      gap = -1; // widest free spot, edges included
    for (let i = 0; i <= s.length; i++) {
      const l = i ? s[i - 1].x + s[i - 1].hw : -SEAT + 20,
        r = i < s.length ? s[i].x - s[i].hw : SEAT - 20;
      if (r - l > gap) {
        gap = r - l;
        best = (l + r) / 2;
      }
    }
    const p = this.make(id, best, null, -1);
    p.grow = 0;
    this.b.push(p);
    this.ev.push({ k: 'board', p });
  }
  // One tick of the rules (120 a second). Order: driver, conductor, each passenger, collisions, who fell.
  step(dt) {
    if (this.over) return;
    this.t += dt;
    // driver: a warning almost a second ahead, then everyone slides towards the front or the back
    this.nextJerk -= dt;
    if (this.nextJerk < 0.95 && !this.warn) {
      this.warn = this.R() < 0.5 ? 1 : -1;
      this.ev.push({ k: 'warn', dir: this.warn });
    }
    if (this.nextJerk <= 0) {
      this.jerk = 0.45;
      this.jerkDir = this.warn;
      this.warn = 0;
      this.nextJerk = 5 + this.R() * 4;
      this.ev.push({ k: 'jerk', dir: this.jerkDir });
    }
    this.jerk = Math.max(0, this.jerk - dt);
    // conductor: an extra passenger every so often, at most 7 on the bench
    this.nextExtra -= dt;
    if (this.nextExtra <= 0) {
      this.nextExtra = this.survival ? 18 : 8;
      if (this.b.length < 7) this.addExtra(EXTRAS[Math.floor(this.R() * EXTRAS.length)]);
    }
    for (let i = this.queue.length - 1; i >= 0; i--)
      if ((this.queue[i].t -= dt) <= 0) {
        this.addExtra(this.queue[i].id);
        this.queue.splice(i, 1);
      }
    for (const p of this.b) {
      p.grow = Math.min(1, p.grow + dt * 2.2);
      p.phase += (dt * TAU) / 1.5;
      p.sway = Math.sin(p.phase);
      if (!p.charging && p.lunge <= 0) p.dir = p.sway >= 0 ? 1 : -1;
      if (p.human === null && p.grow >= 1) this.think(p, dt);
      if (p.charging) {
        p.charge = Math.min(1, p.charge + dt / p.st.ch);
        if (p.charge >= 1 && (p.full += dt) > 0.9) {
          this.release(p);
          p.held = false;
        }
      }
      p.lunge = Math.max(0, p.lunge - dt);
      p.slip = Math.max(0, p.slip - dt);
      p.ouch = Math.max(0, p.ouch - dt);
      p.contact = Math.max(0, p.contact - dt * 6);
      if (this.jerk > 0) p.v += this.jerkDir * 1500 * dt * (p.charging ? 1.15 : 1);
      // Friction: lose a fixed bit of speed every tick until still. This is why a shove slides and then stops.
      const f = 980 * p.st.fr * (p.slip > 0 ? 0.45 : 1) * dt;
      p.v = Math.abs(p.v) <= f ? 0 : p.v - Math.sign(p.v) * f;
      p.x += p.v * dt;
    }
    // You are light while charging (easy to push) and heavy while lunging, so timing beats holding the button.
    const mass = (p) =>
      p.st.m * (this.survival && p.human !== null ? 1.25 : 1) * (p.charging ? 0.55 : 1) * (p.lunge > 0 ? 1.25 : 1);
    const s = this.b.sort((a, b) => a.x - b.x);
    // Push overlapping neighbours apart, the lighter one more. Fixing one pair can squeeze the next pair,
    // so go along the bench 6 times.
    for (let it = 0; it < 6; it++)
      for (let i = 1; i < s.length; i++) {
        const a = s[i - 1],
          b = s[i],
          o = a.x + a.hw * a.grow + b.hw * b.grow - b.x;
        if (o <= 0) continue;
        const ma = mass(a),
          mb = mass(b),
          k = o / (ma + mb);
        a.x -= k * mb;
        b.x += k * ma;
        a.contact = b.contact = 1;
        const rel = a.v - b.v;
        // They are moving into each other: swap speed like two balls. 1 would stick together, 2 would bounce fully.
        if (rel > 0) {
          const j = (1.55 * rel * ma * mb) / (ma + mb);
          a.v -= j / ma;
          b.v += j / mb;
          // Hard enough to count as a shove: the victim cries out and loses most of their charge.
          if (rel > 150) {
            const by = a.lunge > b.lunge ? a : b,
              on = by === a ? b : a;
            on.ouch = 0.5;
            on.lastBy = by.lunge > 0 || !by.lastBy || this.t - by.hitAt > 1.2 ? by : by.lastBy;
            on.hitAt = this.t; // a shove passed down the row still belongs to whoever started it
            // Saif is covered in ghee: touching him makes you slippery
            if (by.id === 'saif') on.slip = 0.35;
            if (on.id === 'saif') by.slip = 0.35;
            if (on.charging) {
              on.charge *= 0.4;
              on.full = 0;
            }
            this.ev.push({ k: 'hit', x: (a.x + b.x) / 2, pow: rel, by, on });
          }
        }
      }
    // off the edge; the one furthest out goes first so two never tie
    const gone = this.b.filter((p) => Math.abs(p.x) > SEAT + 8).sort((a, b) => Math.abs(b.x) - Math.abs(a.x));
    for (const p of gone) {
      this.b.splice(this.b.indexOf(p), 1);
      this.out.push(p);
      this.ev.push({ k: 'fall', p });
      if (this.survival) {
        if (p.human !== null) {
          this.over = true;
          return;
        }
        if (p.lastBy && p.lastBy.human !== null && this.t - p.hitAt < 2) this.ousted++;
        // Survival: an empty place is refilled, faster and faster as time goes on.
        this.queue.push({
          t: Math.max(0.5, 1.6 - this.t / 60),
          id: ['chintu', 'mistri', 'saif', 'aunty', 'dadi', 'chacha', 'tau'][Math.floor(this.R() * 7)],
        });
      } else if (p.slot >= 0) {
        const left = this.b.filter((q) => q.slot >= 0);
        if (left.length === 1) {
          this.over = true;
          this.winner = left[0];
          return;
        }
        if (this.vsHuman && !left.some((q) => q.human !== null)) {
          // only computers left: nobody wants to watch that, so the one who did it takes the round
          this.over = true;
          this.winner = left.includes(p.lastBy) ? p.lastBy : left.sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0];
          return;
        }
      }
    }
  }
}

// The bus game you see: rounds, sounds, drawing and online messages around one SeatSim.
// state goes ready (3-2-1), play, end, then the next round.
class AdjustGame {
  // players: real player indexes playing now. versus: first to 3 rounds. survival (turns): how many fall before you do.
  // me: set only online. P1's laptop runs the rules; the others send their button and draw what comes back.
  constructor({ players, survival, seed, me = null }) {
    Object.assign(this, {
      players,
      survival,
      seed,
      me,
      guest: me !== null && me !== 0,
      out: [],
      round: 0,
      fx: new Fx(),
      falling: [],
      time: 0,
      done: false,
      msg: null,
      busX: 0,
      swing: 0,
      swingV: 0,
      voiceT: 0,
    });
    const R = rng(seed);
    this.cast = ['chintu', 'mistri', 'saif', 'aunty'];
    for (let i = 3; i > 0; i--) {
      const j = Math.floor(R() * (i + 1));
      [this.cast[i], this.cast[j]] = [this.cast[j], this.cast[i]];
    }
    this.wins = [0, 0, 0, 0];
    this.newRound();
  }
  // The inside of the bus, drawn once. The windows are holes, so the street can move behind them.
  static bg() {
    if (AdjustGame._bg) return AdjustGame._bg;
    return (AdjustGame._bg = layer(W, H, (c) => {
      // bus wall; window openings are left transparent
      c.fillStyle = '#58c4b4';
      c.fillRect(0, 0, W, H);
      c.fillStyle = '#3fa596';
      c.fillRect(0, 330, W, 310);
      c.fillStyle = '#f4d35e';
      c.fillRect(0, 0, W, 62);
      L(
        c,
        path((p) => {
          p.moveTo(0, 62);
          p.lineTo(W, 62);
        }),
        6,
      );
      for (let x = 30; x < W; x += 52) {
        c.fillStyle = INK;
        c.beginPath();
        c.arc(x, 345, 3, 0, TAU);
        c.fill();
      }
      L(
        c,
        path((p) => {
          p.moveTo(0, 330);
          p.lineTo(W, 330);
        }),
        5,
      );
      c.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 4; i++) {
        c.fillStyle = '#000';
        c.fill(box(28 + i * 312, 92, 288, 206, 26));
      }
      c.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 4; i++) {
        const x = 28 + i * 312;
        L(c, box(x, 92, 288, 206, 26), 15, INK);
        L(c, box(x, 92, 288, 206, 26), 7, '#e9edf2');
        for (const y of [150, 205, 255]) {
          L(
            c,
            path((p) => {
              p.moveTo(x + 4, y);
              p.lineTo(x + 284, y);
            }),
            9,
          );
          L(
            c,
            path((p) => {
              p.moveTo(x + 4, y);
              p.lineTo(x + 284, y);
            }),
            4,
            '#e9edf2',
          );
        }
      }
      txt(c, 'यात्री अपने सामान की सुरक्षा स्वयं करें', 268, 42, 25, {
        font: '"Baloo 2"',
        weight: 800,
        stroke: 0,
        fill: '#b3122a',
      });
      txt(c, 'चलती बस से शरीर का कोई अंग बाहर न निकालें', 1012, 42, 22, {
        font: '"Baloo 2"',
        weight: 800,
        stroke: 0,
        fill: INK,
      });
      // seat back
      const cx = W / 2;
      S(c, box(cx - SEAT - 14, 356, SEAT * 2 + 28, 176, 26), '#c8332b', 6, 0);
      for (let i = 1; i < 12; i++) {
        const x = cx - SEAT + i * ((SEAT * 2) / 12);
        L(
          c,
          path((p) => {
            p.moveTo(x, 366);
            p.quadraticCurveTo(x + 4, 440, x, 520);
          }),
          3,
          'rgba(23,18,43,.4)',
        );
      }
      S(
        c,
        path((p) => {
          p.moveTo(cx + 250, 384);
          p.lineTo(cx + 292, 378);
          p.lineTo(cx + 300, 412);
          p.lineTo(cx + 262, 420);
          p.closePath();
        }),
        '#f2d9a0',
        3,
        5,
      ); // torn patch
      S(c, box(cx - 96, 8, 192, 46, 5), '#f7f3ff', 4, 0);
      txt(c, 'केवल 3 सवारी', cx, 41, 27, { font: '"Baloo 2"', weight: 800, stroke: 0, fill: '#b3122a' });
      // floor
      c.fillStyle = '#6e6a86';
      c.fillRect(0, 636, W, 84);
      L(
        c,
        path((p) => {
          p.moveTo(0, 636);
          p.lineTo(W, 636);
        }),
        6,
      );
      for (let x = -60; x < W; x += 46)
        L(
          c,
          path((p) => {
            p.moveTo(x, 720);
            p.lineTo(x + 50, 640);
          }),
          3,
          'rgba(23,18,43,.35)',
        );
      for (const x of [cx - SEAT + 30, cx + SEAT - 30]) S(c, box(x - 13, 560, 26, 84, 4), '#8d93a8', 5, 5);
    }));
  }
  newRound() {
    this.round++;
    this.who();
    // real players get the middle seats first and swap every round; the edges go to the computer while it has anyone to put there
    const k = this.players.length,
      order = [],
      mirror = k > 2 && this.round % 2;
    for (let i = 0; i < k; i++) {
      const s = [1, 2, 0, 3][(i + this.round + this.seed) % Math.max(2, k)];
      order[mirror ? 3 - s : s] = this.cast[i];
    }
    const rest = this.cast.slice(k);
    if (this.round % 2) rest.reverse();
    for (let i = 0; i < 4; i++) order[i] ??= rest.pop();
    this.sim = new SeatSim({
      cast: order,
      humans: order.map((id) => this.humanOf[id] ?? null),
      seed: this.seed + this.round * 97,
      survival: this.survival,
    });
    this.falling = [];
    this.state = 'ready';
    this.stT = 0;
    this.beep = -1;
  }
  name(p) {
    return p.human !== null ? `P${p.human + 1}` : WHO[p.id].name;
  }
  who() {
    this.humanOf = {};
    this.players.forEach((p, i) => {
      if (p !== null) this.humanOf[this.cast[i]] = p;
    });
  } // cast id -> player
  key(player, btn, down) {
    if (this.guest) return Net.game({ down });
    if (this.state === 'play') this.sim.press(player, down);
    else if (!down) this.sim.press(player, false);
  }
  at(x) {
    return this.players[Math.min(this.players.length - 1, Math.floor((x / W) * this.players.length))];
  } // whose part of a touch screen
  side() {
    return 0;
  }
  // ---------- online ----------
  drop(player) {
    // a friend left: the computer takes the seat
    this.players = this.players.map((p) => (p === player ? null : p));
    this.who();
    for (const p of this.sim.b)
      if (p.human === player) {
        this.sim.release(p);
        p.held = false;
        p.human = null;
      }
  }
  // Host only, 30 times a second: everything a friend needs to draw this moment. Numbers are rounded to keep it small.
  pack() {
    if (this.guest) return null;
    const s = this.sim,
      n = (v) => Math.round(v * 100) / 100;
    return {
      state: this.state,
      stT: n(this.stT),
      round: this.round,
      wins: this.wins,
      players: this.players,
      done: this.done,
      jerk: s.jerk,
      jerkDir: s.jerkDir,
      winner: s.winner && s.winner.id,
      ev: this.out.splice(0),
      b: s.b.map((p) => ({
        key: p.key,
        id: p.id,
        human: p.human,
        slot: p.slot,
        dir: p.dir,
        charging: p.charging,
        x: n(p.x),
        v: n(p.v),
        sway: n(p.sway),
        charge: n(p.charge),
        lunge: n(p.lunge),
        ouch: n(p.ouch),
        contact: n(p.contact),
        grow: n(p.grow),
      })),
    };
  }
  // Host: a friend pressed or released the button. Guest: replace our picture of the bus with the host's.
  // Guests never run the rules, so the laptops cannot disagree about who fell.
  hear(from, m) {
    if (!this.guest) {
      if (typeof m.down === 'boolean') this.key(from, 0, m.down);
      return;
    }
    if (!m.b || m.b.some((p) => !WHO[p.id])) return;
    this.players = m.players;
    this.wins = m.wins;
    if (m.round !== this.round) {
      this.round = m.round - 1;
      this.newRound();
    } else this.who();
    const s = this.sim,
      old = new Map(s.b.map((p) => [p.key, p]));
    s.b = m.b.map((d) => {
      const p = old.get(d.key),
        x = p ? p.x : d.x;
      return Object.assign(p || { hw: WHO[d.id].hw, sq: 0 }, d, { x, tx: d.x });
    });
    s.jerk = m.jerk;
    s.jerkDir = m.jerkDir;
    s.winner = m.winner && { id: m.winner, human: this.humanOf[m.winner] ?? null };
    if (m.state !== this.state) {
      this.state = m.state;
      this.stT = m.stT;
      if (m.state === 'play') Snd.play('go', 0.7);
      if (m.state === 'end') Snd.play('time', 0.7);
    }
    s.ev = m.ev;
    this.events();
    this.done = m.done;
  }
  step(dt) {
    this.time += dt;
    this.stT += dt;
    this.fx.step(dt);
    this.voiceT -= dt;
    const sp = this.sim.jerk > 0 ? (this.sim.jerkDir > 0 ? 120 : 900) : 430;
    this.speed = lerp(this.speed ?? 430, sp, dt * 6);
    this.busX += this.speed * dt;
    this.swingV += ((this.sim.jerk > 0 ? this.sim.jerkDir * 26 : 0) - this.swing * 60 - this.swingV * 3) * dt;
    this.swing += this.swingV * dt;
    for (const f of this.falling) {
      f.t += dt;
      f.vy += 1500 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.r += f.vr * dt;
      if (f.y > 150 && !f.down) {
        f.down = true;
        f.vx *= 0.25;
        f.vy = 0;
        f.vr = 0;
        f.r = f.side * 1.5;
        this.fx.puff(W / 2 + f.x, SEAT_Y + 130, 9);
        this.fx.shake = 12;
        Snd.play('thud', 0.9);
      }
      if (f.down) {
        f.y = 150;
        f.vy = 0;
        f.vx *= 0.9;
      }
    }
    if (this.guest) {
      // the rules run on P1's laptop: only glide towards the last news
      if (this.state === 'ready' && this.stT <= 2.1) countIn(this);
      for (const p of this.sim.b)
        if (p.tx !== undefined) {
          p.tx += p.v * dt;
          p.x = lerp(p.x, p.tx, 1 - Math.exp(-dt * 25));
        }
    } else if (this.state === 'ready') {
      if (countIn(this)) {
        this.state = 'play';
        this.stT = 0;
      }
    } else if (this.state === 'play') {
      this.sim.step(dt);
      this.events();
      if (this.sim.over) {
        this.state = 'end';
        this.stT = 0;
        const w = this.sim.winner;
        if (w) this.wins[this.cast.indexOf(w.id)]++;
        Snd.play('time', 0.7);
      }
    } else if (this.state === 'end' && this.stT > 2.4) {
      if (this.survival || Math.max(...this.wins) >= 3) this.done = true;
      else this.newRound();
    }
  }
  // SeatSim only notes what happened (hit, fall, brake...). Here each note becomes a sound and a comic word.
  events() {
    const X = (x) => W / 2 + x;
    for (const e of this.sim.ev) {
      if (e.k === 'lunge') Snd.play('whoosh', 0.35 + e.p.pow * 0.3, 1.2 - e.p.pow * 0.4);
      if (e.k === 'hit') {
        const big = e.pow > 430;
        Snd.play(big ? 'hit' : 'boing', clamp(e.pow / 800, 0.25, 0.9), big ? 0.95 : 1.3);
        this.fx.puff(X(e.x), SEAT_Y - 40, big ? 8 : 4);
        if (big) {
          this.fx.shake = 7;
          this.fx.text(['DHAP!', 'KHISKO!', 'HATT!', 'PHATT!'][Math.floor(Math.random() * 4)], X(e.x), SEAT_Y - 250, {
            size: 44,
            burst: '#e8262c',
          });
        }
        if (e.on.slip > 0 && e.by.id === 'saif' && big)
          this.fx.text('FISAL GAYA!', X(e.on.x), SEAT_Y - 300, { size: 30, col: '#ffe9a8' });
      }
      if (e.k === 'warn') {
        Snd.play('horn', 0.6);
        this.msg = { s: e.dir > 0 ? 'BRAKE!' : 'RACE!', dir: e.dir, t: this.time };
      }
      if (e.k === 'jerk') {
        Snd.play('airbrake', 0.7, e.dir > 0 ? 1 : 1.5);
        this.fx.shake = 14;
        this.msg = null;
      }
      if (e.k === 'board') {
        Snd.play('whistle', 0.5);
        this.fx.text('THODA ADJUST KARO!', X(clamp(e.p.x, -250, 250)), 190, { size: 46, burst: '#1769d8', life: 1.3 });
      }
      if (e.k === 'fall') {
        const p = e.p,
          side = Math.sign(p.x);
        this.falling.push({ p, x: p.x, y: 0, vx: side * 210, vy: -420, r: 0, vr: side * 7, t: 0, side });
        Snd.play('slidewhistle', 0.45, 1.4);
        this.fx.text(p.human !== null ? `P${p.human + 1} GAYA!` : 'GIR GAYA!', X(side * 470), 420, {
          size: 48,
          burst: '#e8262c',
          life: 1.3,
        });
        const by = p.lastBy && p.lastBy.id;
        if (this.voiceT <= 0) {
          this.voiceT = 4;
          Snd.say(
            by === 'saif' || p.id === 'saif' ? 'do-saal-ka-ghee' : by === 'mistri' ? 'grout-bhar-denge' : 'abe-sale',
          );
        }
      }
    }
    if (this.me === 0) {
      const few = (p) =>
        p && { id: p.id, x: p.x, human: p.human, pow: p.pow, slip: p.slip, lastBy: p.lastBy && { id: p.lastBy.id } };
      for (const e of this.sim.ev) this.out.push({ ...e, p: few(e.p), on: few(e.on), by: few(e.by) });
    }
    this.sim.ev.length = 0;
  }
  label(h) {
    // what to press, shown above the head
    if (IS_TOUCH || (this.me !== null && h !== this.me)) return `P${h + 1}`;
    if (opt.ctl === 'mouse' && (this.me !== null || h === this.players[0])) return 'CLICK';
    return this.me !== null || this.survival ? 'A' : ADJ_KEYS[h][1];
  }
  // Pick an expression from what is happening to this passenger.
  face(p) {
    const n = p.contact > 0.5;
    if (p.ouch > 0) return { eyes: 'wide', mouth: 'yell', look: -p.dir * 0.4 };
    if (p.charging)
      return {
        eyes: p.charge > 0.75 ? 'shut' : 'angry',
        mouth: 'grit',
        look: p.dir * 0.8,
        red: p.charge,
        sweat: p.charge > 0.6,
      };
    if (p.lunge > 0) return { eyes: 'angry', mouth: 'yell', look: p.dir };
    if (SEAT - Math.abs(p.x) < 70) return { eyes: 'wide', mouth: 'sad', look: Math.sign(p.x), sweat: true };
    return { eyes: n ? 'open' : 'open', mouth: n ? 'flat' : 'smile', look: p.sway * 0.8 };
  }
  draw(c) {
    const s = this.sim,
      sk = this.fx.shake;
    c.save();
    if (sk) c.translate((Math.random() - 0.5) * sk, (Math.random() - 0.5) * sk);
    this.street(c);
    c.drawImage(AdjustGame.bg(), 0, 0);
    // hanging straps
    L(
      c,
      path((p) => {
        p.moveTo(0, 84);
        p.lineTo(W, 84);
      }),
      13,
    );
    L(
      c,
      path((p) => {
        p.moveTo(0, 84);
        p.lineTo(W, 84);
      }),
      6,
      '#e9edf2',
    );
    for (let i = 0; i < 9; i++) {
      c.save();
      c.translate(70 + i * 142, 84);
      c.rotate(-this.swing * 1.1 + Math.sin(this.time * 2 + i) * 0.04);
      L(
        c,
        path((p) => {
          p.moveTo(0, 0);
          p.lineTo(0, 40);
        }),
        9,
      );
      L(
        c,
        path((p) => {
          p.moveTo(0, 0);
          p.lineTo(0, 40);
        }),
        4,
        '#f2a100',
      );
      L(c, ell(0, 55, 15), 12);
      L(c, ell(0, 55, 15), 6, '#f7f3ff');
      c.restore();
    }
    // passengers, squeezed ones narrower
    const order = [...s.b].sort((a, b) => (a.charging || a.lunge > 0 ? 1 : 0) - (b.charging || b.lunge > 0 ? 1 : 0));
    S(c, box(W / 2 - SEAT - 14, SEAT_Y - 8, SEAT * 2 + 28, 46, 14), '#e0483c', 6, 10);
    for (const p of order) {
      const hip = p.charging
        ? -p.dir * 17 * p.charge + (p.charge >= 1 ? Math.sin(this.time * 70) * 3 : 0)
        : p.lunge > 0
          ? p.dir * 30 * Math.sin((p.lunge / 0.24) * Math.PI)
          : p.sway * 7;
      const lean = p.charging
        ? p.dir * 0.16 * p.charge
        : p.lunge > 0
          ? -p.dir * 0.22
          : p.sway * 0.05 + clamp(p.v * 0.0005, -0.25, 0.25);
      p.sq = lerp(p.sq, p.contact > 0.5 ? 0.7 : 0, 0.2);
      c.save();
      c.translate(W / 2 + p.x, SEAT_Y - (1 - ease(p.grow)) * 420);
      sitter(c, p.id, { hip, lean, sq: p.sq, arms: p.ouch > 0 ? 1 : 0, face: this.face(p) });
      c.restore();
    }
    if (this.state !== 'end') for (const p of s.b) this.marker(c, p);
    for (const f of this.falling)
      if (f.t < 3) {
        c.save();
        c.globalAlpha = clamp((3 - f.t) * 2, 0, 1);
        c.translate(W / 2 + f.x, SEAT_Y + f.y - (f.down ? 24 : 60));
        c.rotate(f.r);
        c.translate(0, f.down ? 40 : 60);
        sitter(c, f.p.id, { arms: 1, face: { eyes: f.down ? 'dizzy' : 'wide', mouth: f.down ? 'sad' : 'yell' } });
        c.restore();
      }
    this.fx.draw(c);
    c.restore();
    this.hud(c);
  }
  marker(c, p) {
    // lean arrow + power bar + key, above the head
    const x = W / 2 + p.x,
      y = SEAT_Y - 245 - (p.hw > 78 ? 6 : 0),
      me = p.human !== null,
      col = me ? PCOL[p.human] : '#b9b4cc';
    if (p.grow < 1) return;
    if (me) {
      const a = p.charging ? 1 : Math.abs(p.sway),
        d = p.dir;
      c.save();
      c.translate(x + d * (46 + a * 16), y + 6);
      c.scale(d * (0.7 + a * 0.5), 0.7 + a * 0.5);
      S(
        c,
        path((q) => {
          q.moveTo(-12, -9);
          q.lineTo(6, -9);
          q.lineTo(6, -20);
          q.lineTo(30, 0);
          q.lineTo(6, 20);
          q.lineTo(6, 9);
          q.lineTo(-12, 9);
          q.closePath();
        }),
        '#ffe01b',
        3.5,
        0,
      );
      c.restore();
      keycap(c, this.label(p.human), x, y + 4, col, p.charging);
    }
    if (p.charging) {
      const yb = y + 34;
      S(c, box(x - 42, yb, 84, 15, 5), '#fff', 3, 0);
      c.fillStyle = p.charge >= 1 ? '#e8262c' : '#f2a100';
      c.fill(box(x - 40, yb + 2, 80 * p.charge, 11, 3));
    }
  }
  street(c) {
    // what goes past the windows
    c.fillStyle = '#ffd9a0';
    c.fillRect(0, 60, W, 260);
    const off = this.busX;
    const cols = ['#ff9ec0', '#9fd86b', '#ffcf1f', '#8fb8ff', '#ff8a5c', '#c9a6ff'];
    for (let i = -1; i < 9; i++) {
      const k = Math.floor((off * 0.35) / 190) + i,
        x = i * 190 - ((off * 0.35) % 190),
        n = ((k % 97) + 97) % 97,
        h = 90 + ((n * 53) % 90);
      c.fillStyle = cols[n % 6];
      c.fillRect(x, 320 - h, 176, h);
      L(
        c,
        path((p) => p.rect(x, 320 - h, 176, h)),
        4,
      );
      for (let w = 0; w < 3; w++) {
        c.fillStyle = '#3a2f66';
        c.fillRect(x + 20 + w * 50, 340 - h, 28, 34);
      }
      S(c, box(x + 60, 320 - h - 30, 44, 30, 5), INK, 2, 0);
    }
    const things = ['auto', 'cow', 'palm', 'scooter', 'truck', 'temple', 'auto', 'palm'];
    for (let i = -1; i < 6; i++) {
      const k = Math.floor(off / 300) + i,
        x = i * 300 - (off % 300) + 150,
        n = ((k % 8) + 8) % 8;
      img(c, things[n], x, 240, things[n] === 'temple' ? 170 : 130, false);
    }
  }
  hud(c) {
    if (!this.survival)
      this.cast.forEach((id, i) => {
        const h = this.humanOf[id],
          x = 24 + i * 310,
          alive = this.sim.b.some((p) => p.id === id && p.slot >= 0),
          col = h !== undefined ? PCOL[h] : '#8d88a6';
        c.save();
        c.globalAlpha = alive || this.state === 'end' ? 1 : 0.55;
        S(c, box(x, 664, 302, 46, 8), col, 4, 0);
        txt(c, h !== undefined ? `P${h + 1} ${WHO[id].name}` : WHO[id].name, x + 14, 696, 25, {
          font: '"Baloo 2"',
          weight: 800,
          align: 'left',
          stroke: 0,
        });
        for (let k = 0; k < 3; k++)
          S(c, ell(x + 218 + k * 30, 687, 11), k < this.wins[i] ? '#ffe01b' : 'rgba(23,18,43,.45)', 2.5, 0);
        c.restore();
      });
    else {
      caption(c, `P${this.players[0] + 1} · GIRAYE: ${this.sim.ousted}`, W / 2, 664, {
        align: 'center',
        size: 30,
        fill: PCOL[this.players[0]],
        col: '#fff',
      });
    }
    if (this.msg) {
      const d = this.msg.dir,
        bl = Math.floor(this.time * 9) % 2;
      c.save();
      c.translate(W / 2, 130);
      S(c, burst(190, 66), bl ? '#e8262c' : '#ffe01b', 5, 0);
      txt(c, this.msg.s, 0, 22, 62);
      c.restore();
      for (let k = 0; k < 3; k++) {
        c.save();
        c.translate(W / 2 + d * (240 + k * 56 + ((this.time * 160) % 30)), 130);
        c.scale(d, 1);
        S(
          c,
          path((p) => {
            p.moveTo(-20, -28);
            p.lineTo(18, 0);
            p.lineTo(-20, 28);
            p.closePath();
          }),
          '#ffe01b',
          4,
          0,
        );
        c.restore();
      }
    }
    if (this.state === 'ready') {
      const n = Math.floor(this.stT / 0.7),
        z = (this.stT % 0.7) / 0.7;
      caption(c, this.survival ? 'SEAT MAT CHHODNA!' : `ROUND ${this.round}`, W / 2, 92, { align: 'center', size: 34 });
      c.save();
      c.translate(W / 2, 240);
      const k = 1.3 - z * 0.3;
      c.scale(k, k);
      txt(c, ['3', '2', '1'][Math.min(n, 2)], 0, 50, 150, { fill: '#ffe01b' });
      c.restore();
    }
    if (this.state === 'play' && this.stT < 0.7) txt(c, 'KHISKO!', W / 2, 205, 96, { fill: '#ffe01b' });
    if (this.state === 'end') {
      const w = this.sim.winner;
      c.save();
      c.translate(W / 2, 210);
      const k = ease(this.stT * 3);
      c.scale(k, k);
      S(c, burst(420, 105, 18), '#e8262c', 6, 0);
      txt(
        c,
        this.survival ? `${this.sim.ousted} GIRAYE!` : `${this.name(w)} JEETA!`,
        0,
        30,
        this.survival || this.name(w).length < 12 ? 84 : 66,
        { fill: '#ffe01b' },
      );
      c.restore();
    }
  }
  // Every game returns the same shape: [{ player, score, label }], best first. main.js shows it without knowing the game.
  results() {
    if (this.survival) return [{ player: this.players[0], score: this.sim.ousted, label: `${this.sim.ousted} giraye` }];
    return this.cast
      .map((id, i) => ({
        player: this.humanOf[id] ?? null,
        name: WHO[id].name,
        score: this.wins[i],
        label: `${this.wins[i]} round`,
      }))
      .sort((a, b) => b.score - a.score);
  }
}
