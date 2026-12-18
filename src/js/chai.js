// GAME 2: Chai Taan Ke. The kettle sways overhead, the chai lands late; keep the glass under where it WILL fall.
// p is progress: 0 is the roadside, 1 is the moon. Each step up multiplies the height, which is how 60 seconds
// can go from 2 metres to 38 lakh km. Everything in the game uses p; metres are only for the label.
const metres = (p) => 2 * Math.pow(10, Math.max(0, p) * 8.283); // p = 1 is the moon
function heightText(p) {
  const m = metres(p);
  if (m < 1000) return `${Math.round(m)} m`;
  const k = m / 1000;
  if (k < 1e5) return `${k < 10 ? k.toFixed(1) : Math.round(k).toLocaleString('en-IN')} km`;
  return k < 1e7
    ? `${(k / 1e5).toFixed(1)} lakh km`
    : `${k < 1e9 ? (k / 1e7).toFixed(1) : Math.round(k / 1e7).toLocaleString('en-IN')} crore km`;
}
const CHAI = '#c4742c',
  GLASS_Y = 596,
  KX = 35,
  CATCH = 46;
// what hangs in the sky at which p: [p, picture, x, size, shout when passed, sway]
const SKY = [
  [0.13, 'kite', -190, 120, 'CHHAT PAAR!', 1],
  [0.2, 'kite', 220, 90, null, 1],
  [0.26, 'eagle', -200, 130, 'CHEEL SE UPAR!', 1],
  [0.33, 'helicopter', 210, 150, null, 1],
  [0.35, 'cloud', -120, 210, 'BAADAL PAAR!'],
  [0.375, 'cloud', 230, 190, null],
  [0.43, 'mountain', -215, 270, 'PAHAAD PAAR!'],
  [0.438, 'penguin', -175, 80, null],
  [0.455, 'plane', 200, 170, 'HAWAI JAHAZ!', 1],
  [0.58, 'cow', 210, 150, 'GAAY BHI AA GAYI!', 1],
  [0.66, 'satellite', -190, 150, 'SPACE STATION!', 1],
  [0.75, 'astronaut', 220, 130, null, 1],
  [0.8, 'auto', 215, 140, 'AUTO, MOON CHALOGE?', 1],
  [0.84, 'ufo', -200, 160, 'ALIEN BHI PIYENGE!', 1],
  [0.9, 'rocket', 225, 130, null, 1],
  [1, 'moon', -130, 300, 'CHAAND PAAR!'],
  [1.07, 'scooter', 220, 130, null, 1],
  [1.15, 'saturn', 190, 260, 'SHANI PAAR!'],
  [1.22, 'eagle', -190, 130, 'CHEEL YAHAN BHI?', 1],
  [1.3, 'star', -190, 150, 'BHAGWAN KE GHAR!', 1],
];
// The rules and the drawing of one panel.
//   p, best   current and best progress (best is the score)
//   kx, gx    where the kettle and the glass are, left to right
//   drops     chai in the air: x where it left the kettle, t its age, T how long it falls
class ChaiSim {
  constructor(seed, slot) {
    const R = rng(seed);
    Object.assign(this, {
      slot,
      t: 0,
      p: 0,
      best: 0,
      gx: KX,
      gv: 0,
      drops: [],
      lastDir: 0,
      hold: 0,
      streak: 0,
      miss: 0,
      wet: 0,
      scald: 0,
      happy: 0,
      fx: new Fx(),
      emit: 0,
      passed: new Set(),
      fill: 0,
    });
    this.ph = [R() * TAU, R() * TAU, R() * TAU];
    this.bis = [];
    for (let t = 7; t < ROUND_SECS - 3; t += 6.5 + R() * 3) this.bis.push({ t, x: KX + (R() - 0.5) * 420 });
    this.kx = KX;
    this.sw = 0;
  }
  // It gets harder with height in two ways: the chai takes longer to land, and the kettle swings wider.
  fall() {
    return 0.42 + Math.min(1, this.p) * 0.95;
  }
  amp() {
    return 58 + Math.min(1, this.p * 1.3) * 127;
  }
  press() {}
  // During 3-2-1 the kettle sways slowly and nothing pours.
  idle(dt) {
    this.fx.step(dt);
    this.sway(dt * 0.4);
    this.drops.length = 0;
  }
  // Two sine waves added together: smooth, but not easy to predict. The start point comes from the seed.
  sway(dt) {
    this.sw += dt * (0.9 + Math.min(1, this.p) * 0.45);
    const s = this.sw;
    this.kx = KX + this.amp() * (Math.sin(s + this.ph[0]) * 0.74 + Math.sin(s * 1.6 + this.ph[1]) * 0.26);
  }
  step(dt, dir, aim = null) {
    // dir: keys, -1 0 1. aim: where the mouse or finger points
    this.t += dt;
    this.sway(dt);
    this.fx.step(dt);
    // a tap nudges, holding speeds up, letting go stops at once
    this.hold = dir && dir === this.lastDir ? this.hold + dt : 0;
    this.lastDir = dir;
    const want =
      aim !== null ? clamp((aim - this.gx) * 16, -900, 900) : dir * lerp(170, 480, Math.min(1, this.hold / 0.25));
    this.gv = lerp(this.gv, want, 1 - Math.exp(-dt * 45));
    this.gx = clamp(this.gx + this.gv * dt, -268, 290);
    // Pour 60 drops a second. Each keeps the x it started from, so you must catch where the kettle WAS.
    this.emit += dt;
    while (this.emit > 1 / 60) {
      this.emit -= 1 / 60;
      this.drops.push({ x: this.kx, t: 0, T: this.fall() });
    }
    let hit = 0,
      lost = 0,
      lx = 0;
    for (const d of this.drops) {
      d.t += dt;
      if (d.t >= d.T) {
        d.dead = true;
        if (this.hits(d)) hit++;
        else {
          lost++;
          lx = d.x;
        }
      }
    }
    this.drops = this.drops.filter((d) => !d.dead);
    // caught: climb, a little faster the longer the streak
    if (hit) {
      this.streak += hit / 60;
      this.miss = 0;
      this.p = Math.min(2, this.p + (hit / 60) * (0.0155 + 0.0075 * Math.min(1, this.streak / 5)));
      this.fill += hit / 60;
      if (Math.random() < 0.12) this.fx.drops(this.gx, GLASS_Y - 34, 1, CHAI);
    }
    // spilled: after 0.12 s of missing, the streak ends and the kettle sinks. -205 is the chaiwala's own head.
    if (lost) {
      this.miss += lost / 60;
      if (this.miss > 0.12) {
        this.streak = 0;
        this.p = Math.max(0, this.p - (lost / 60) * 0.02);
      }
      if (Math.random() < 0.5) this.fx.drops(lx, Math.abs(lx + 205) < 50 ? 470 : 640, 2, CHAI);
      if (Math.abs(lx + 205) < 48) {
        if (this.scald <= 0) {
          this.fx.text('GARAM HAI!', -205, 330, { size: 40, burst: '#e8262c' });
          Snd.play('slap', 0.5, 1.5);
        }
        this.scald = 0.7;
      }
    }
    this.scald = Math.max(0, this.scald - dt);
    this.happy = Math.max(0, this.happy - dt);
    this.wet = lerp(this.wet, this.miss > 0.12 ? 1 : 0, dt * 6);
    if (this.fill > 5) {
      this.fill = 0;
      this.happy = 1;
      Snd.play('clink', 0.6);
      this.fx.text('CUTTING READY!', this.gx, GLASS_Y - 120, { size: 32, col: '#fff' });
      if (this.streak > 8) Snd.say('ghee-waah-waah');
    }
    for (const b of this.bis) {
      // k goes 0..1 over the 2.1 seconds the biscuit falls.
      const k = (this.t - b.t) / 2.1;
      if (b.got || k < 0 || k > 1.05) continue;
      b.y = lerp(-60, GLASS_Y - 30, k * k);
      if (k > 0.94 && Math.abs(b.x - this.gx) < 58) {
        b.got = true;
        this.p += 0.035;
        this.happy = 1;
        this.fx.text('BISKUT! +', b.x, GLASS_Y - 130, { size: 44, burst: '#12954a' });
        Snd.play('coins', 0.7);
      }
    }
    this.best = Math.max(this.best, this.p);
    for (const s of SKY)
      if (s[4] && this.p >= s[0] && !this.passed.has(s[0])) {
        this.passed.add(s[0]);
        this.fx.text(s[4], 0, 250, { size: 46, burst: '#1769d8', life: 1.4 });
        Snd.play('cheer', 0.35);
        if (s[1] === 'mountain') Snd.say('penguin-mountains');
      }
  }
  // The four calls every panel game needs: score, final (the owner's real score, online), label and draw.
  score() {
    return this.best;
  }
  final(v) {
    this.best = v;
  }
  label() {
    return heightText(this.best);
  }
  draw(c, w, h) {
    const p = this.p,
      hw = w / 2 + 20,
      y0 = -12 + (720 - h) * 0;
    // sky: flat printed bands, day to space
    const stops = [
      [0, '#ffc65c'],
      [0.045, '#ff9d7a'],
      [0.09, '#a9cdf0'],
      [0.14, '#5cc8f2'],
      [0.35, '#2f8fe0'],
      [0.5, '#2446a8'],
      [0.64, '#1c1b5e'],
      [0.8, '#120d33'],
      [2, '#0b0722'],
    ];
    const at = (q) => {
      let i = 0;
      while (i < stops.length - 2 && q > stops[i + 1][0]) i++;
      return hexA(stops[i][1], stops[i + 1][1], clamp((q - stops[i][0]) / (stops[i + 1][0] - stops[i][0]), 0, 1));
    };
    for (let i = 0; i < 6; i++) {
      c.fillStyle = at(p + (3.5 - i) * 0.02);
      c.fillRect(-hw, i * 120 - 20, hw * 2, 141);
    }
    if (p > 0.55) {
      c.fillStyle = '#fff';
      const a = clamp((p - 0.55) * 5, 0, 1);
      c.globalAlpha = a;
      for (let i = 0; i < 60; i++) {
        const x = ((i * 197) % 1300) - 650,
          y = (((i * 131) % 720) + p * 1500 * (0.3 + (i % 3) * 0.2)) % 720;
        c.fillRect(x, y, 2 + (i % 3) * 1.5, 2 + (i % 3) * 1.5);
      }
      c.globalAlpha = 1;
    }
    // things in the sky scroll down as the kettle climbs
    const wide = w > 700 ? 1.75 : 1;
    for (const s of SKY) {
      const y = 170 + (p - s[0]) * 5200;
      if (y < -200 || y > 900 || !s[3]) continue;
      img(c, s[1], s[2] * wide + (s[5] ? Math.sin(this.t * 1.3 + s[0] * 40) * 34 : 0), y, s[3]);
    }
    this.ground(c, hw, p);
    const ky = lerp(372, 128, clamp(p / 0.11, 0, 1));
    // rubber arm up to the kettle
    const sh = [-158, 528],
      wob = Math.sin(this.t * 3) * 16,
      kx = this.kx;
    const arm = path((q) => {
      q.moveTo(sh[0], sh[1]);
      q.bezierCurveTo(-120 + wob, lerp(440, 330, clamp(p * 9, 0, 1)), kx - 190 - wob, ky + 170, kx - 62, ky - 6);
    });
    tube(c, arm, 23, WHO.chaiwala.skin, 5);
    this.tapri(c, hw);
    // chai: x is where the kettle WAS when each drop left
    const end = this.drops.length && this.hits(this.drops[0]) ? GLASS_Y - 20 : 652;
    const pts = [
      [kx + 46, ky + 2],
      ...this.drops
        .map((d) => {
          const f = d.t / d.T;
          return [d.x + 46 * Math.max(0, 1 - f * 4), lerp(ky + 2, end, f * f)];
        })
        .reverse(),
    ];
    if (pts.length > 2) {
      const s = path((q) => {
        pts.forEach(([x, y], i) => q[i ? 'lineTo' : 'moveTo'](x, y));
      });
      L(c, s, 15);
      L(c, s, 8.5, CHAI);
      L(c, s, 2.5, '#f0b27a');
    }
    this.kettle(c, kx, ky);
    for (const b of this.bis)
      if (!b.got && b.y !== undefined && (this.t - b.t) / 2.1 < 1.02 && this.t > b.t)
        img(c, 'biscuit', b.x, b.y, 82, false, this.t * 3);
    const soon = this.drops.find((d) => d.T - d.t > 0.2); // where the chai lands a moment from now
    if (soon) {
      c.save();
      c.globalAlpha = 0.55;
      c.fillStyle = INK;
      c.fill(ell(soon.x, 648, 30, 6));
      c.restore();
    }
    this.glass(c, w);
    this.fx.draw(c);
    if (this.streak > 3) {
      const n = Math.min(1, this.streak / 5);
      txt(c, n >= 1 ? 'MAST DHAAR!' : 'badhiya...', 0, 692, 24 + n * 8, { fill: n >= 1 ? '#ffe01b' : '#fff' });
    } else if (this.wet > 0.5) txt(c, 'CHAI GIR RAHI HAI!', 0, 692, 30, { fill: '#ff8a80' });
  }
  hits(d) {
    return Math.abs(d.x - this.gx) < CATCH;
  }
  // ---------- drawing only, from here down ----------
  kettle(c, x, y) {
    c.save();
    c.translate(x, y);
    c.rotate(0.42 + Math.sin(this.t * 5) * 0.04);
    c.translate(-18, -14);
    L(
      c,
      path((p) => {
        p.moveTo(-34, -22);
        p.bezierCurveTo(-46, -72, 40, -72, 32, -22);
      }),
      13,
    );
    L(
      c,
      path((p) => {
        p.moveTo(-34, -22);
        p.bezierCurveTo(-46, -72, 40, -72, 32, -22);
      }),
      6,
      '#8d93a8',
    );
    S(
      c,
      path((p) => {
        p.moveTo(26, 6);
        p.quadraticCurveTo(52, 2, 62, -24);
        p.lineTo(76, -18);
        p.quadraticCurveTo(64, 22, 28, 30);
        p.closePath();
      }),
      '#c9ced9',
      4.5,
      4,
    );
    S(
      c,
      path((p) => {
        p.moveTo(-30, -24);
        p.lineTo(30, -24);
        p.bezierCurveTo(52, 6, 46, 36, 30, 40);
        p.lineTo(-30, 40);
        p.bezierCurveTo(-46, 36, -52, 6, -30, -24);
      }),
      '#d9dde6',
      5,
      11,
    );
    S(c, box(-34, -32, 68, 13, 6), '#eef0f5', 4, 0);
    S(c, ell(0, -38, 7, 6), '#8d93a8', 3.5, 0);
    c.restore();
    S(c, ell(x - 60, y - 18, 15, 14), WHO.chaiwala.skin, 4.5, 4); // fist on the handle
  }
  ground(c, hw, p) {
    // rooftops shrink, then Earth curves away
    const k = clamp(1 - p * 2.4, 0, 1),
      cy = 560,
      r = p < 0.3 ? 9000 : lerp(9000, 900, clamp((p - 0.3) * 1.8, 0, 1) ** 0.4);
    if (p > 0.3) {
      S(c, ell(0, cy + r - 40, r, r), '#2f9e5b', 6, 0);
      c.save();
      c.clip(ell(0, cy + r - 40, r, r));
      c.fillStyle = '#2b7fd0';
      for (const [x, y, a, b] of [
        [-260, 590, 150, 40],
        [210, 560, 190, 46],
        [480, 620, 150, 40],
        [-560, 600, 130, 50],
      ])
        c.fill(ell(x, y, a, b));
      c.restore();
    }
    if (k > 0.02) {
      // no water tank right behind his head: it reads as a hat
      const cols = ['#ff9ec0', '#9fd86b', '#ffcf1f', '#8fd0ff', '#ff8a5c', '#d9b3ff'];
      for (let i = -7; i <= 7; i++) {
        const bw = 104,
          x = i * bw * (0.45 + 0.55 * k) - bw / 2,
          h = (120 + ((i * 71 + 700) % 130)) * k,
          y = cy + 20 - h;
        c.fillStyle = cols[(i + 12) % 6];
        const b = path((q) => q.rect(x, y, bw * (0.45 + 0.55 * k), h + 80));
        c.fill(b);
        L(c, b, 4);
        if (k > 0.35) {
          c.fillStyle = '#3a2f66';
          for (let j = 0; j < 2; j++) c.fillRect(x + 18 * k + j * 40 * k, y + 24 * k, 24 * k, 30 * k);
          if (Math.abs(x + 55 * k + 205) > 90) S(c, box(x + 34 * k, y - 34 * k, 42 * k, 34 * k, 5), INK, 2, 0);
        }
      }
    }
  }
  // The stall: the chaiwala, his counter and the price board.
  tapri(c, hw) {
    c.fillStyle = '#7a4a6e';
    c.fillRect(-hw, 640, hw * 2, 120);
    c.save();
    c.translate(-205, 606); // chaiwala behind his counter
    const w = WHO.chaiwala,
      torso = path((p) => {
        p.moveTo(-66, 40);
        p.bezierCurveTo(-74, -50, -58, -98, -36, -104);
        p.lineTo(36, -104);
        p.bezierCurveTo(58, -98, 74, -50, 66, 40);
        p.closePath();
      });
    S(c, torso, w.top, 5, 10);
    clothes(c, w, torso, 64, -104);
    c.translate(0, -134);
    head(
      c,
      w,
      this.scald > 0
        ? { eyes: 'shut', mouth: 'yell', red: 1, sweat: true }
        : this.happy > 0
          ? { eyes: 'happy', mouth: 'yell', look: 0.4 }
          : this.wet > 0.5
            ? { eyes: 'wide', mouth: 'sad', look: 1, sweat: true }
            : { eyes: 'open', mouth: 'smile', look: 0.7, py: -5 },
    );
    c.restore();
    S(c, box(-hw - 10, 640, hw * 2 + 20, 130, 0), '#b5553a', 6, 0);
    for (let x = -Math.ceil(hw / 64) * 64; x < hw; x += 64)
      L(
        c,
        path((p) => {
          p.moveTo(x, 662);
          p.lineTo(x, 740);
        }),
        3,
        'rgba(23,18,43,.4)',
      );
    S(c, box(-hw - 10, 634, hw * 2 + 20, 26, 4), '#e6a15a', 5, 5);
    txt(c, 'चाय ₹10', hw > 500 ? -430 : 225, 690, 27, { font: '"Baloo 2"', weight: 800, fill: '#ffe01b' });
    for (const x of hw > 500 ? [420, 462, 504, 546] : []) this.cup(c, x, 634, 1);
  }
  // A cutting-chai glass; f is how full it is, 0..1.
  cup(c, x, y, f) {
    const g = path((p) => {
      p.moveTo(x - 25, y - 56);
      p.lineTo(x + 25, y - 56);
      p.lineTo(x + 18, y);
      p.lineTo(x - 18, y);
      p.closePath();
    });
    c.save();
    c.globalAlpha = 0.75;
    c.fillStyle = '#e8f6ff';
    c.fill(g);
    c.restore();
    c.save();
    c.clip(g);
    c.fillStyle = CHAI;
    c.fillRect(x - 30, y - 46 * f, 60, 60);
    c.fillStyle = '#e9b27c';
    c.fillRect(x - 30, y - 46 * f, 60, 6);
    c.restore();
    L(c, g, 5);
    for (const k of [-9, 0, 9])
      L(
        c,
        path((p) => {
          p.moveTo(x + k * 1.1, y - 44);
          p.lineTo(x + k * 0.8, y - 6);
        }),
        2,
        'rgba(23,18,43,.4)',
      );
  }
  glass(c) {
    const gx = this.gx,
      a = path((p) => {
        p.moveTo(-240, 530);
        p.bezierCurveTo(-250, 700, gx - 120, 690, gx - 18, GLASS_Y + 26);
      });
    tube(c, a, 21, WHO.chaiwala.skin, 5);
    this.cup(c, gx, GLASS_Y + 24, clamp(this.fill / 5, 0.08, 1));
    S(c, ell(gx - 16, GLASS_Y + 14, 9, 8), WHO.chaiwala.skin, 4, 0);
    S(c, ell(gx - 15, GLASS_Y - 2, 9, 8), WHO.chaiwala.skin, 4, 0);
    L(
      c,
      path((p) => {
        p.ellipse(gx, GLASS_Y - 32, CATCH - 2, 9, 0, 0, TAU);
      }),
      3.5,
      'rgba(255,224,27,.9)',
    ); // the catch width
  }
}
class ChaiGame extends PanelGame {
  constructor(o) {
    super(o, ChaiSim);
    this.aims = true;
    this.mouseHelp = 'Mouse hilao';
  }
  step(dt) {
    super.step(dt);
    const on = this.state === 'play';
    Snd.loop(
      'pour',
      on,
      0.35,
      0.8 + (this.me === null ? Math.max(...this.p.map((q) => q.sim.p)) : this.p[0].sim.p) * 1.1,
    );
  }
}
