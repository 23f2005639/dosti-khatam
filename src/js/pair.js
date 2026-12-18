// GAME 3: Pair Chhuo. Elders walk in from both sides; bow when their feet reach the rangoli.
// REACH: distance from the boy to each rangoli. Guests: v is walking speed, n the shagun in rupees for a perfect bow.
const REACH = 124,
  GUESTS = {
    dadi: { v: 0.8, n: 101 },
    chacha: { v: 1, n: 51 },
    tau: { v: 0.92, n: 51 },
    aunty: { v: 1.12, n: 51 },
    fufa: { v: 1, n: 151, feint: true },
    kid: { v: 1.3, n: 0 },
  };
// How many seconds early or late you may press: within OKAY you get 40% of the money, within PERFECT all of it.
const OKAY = 0.18,
  PERFECT = 0.075;
// Plan the whole minute before it starts: who comes, from which side, and the exact second (hit) their feet reach
// the rangoli. Guests come faster and closer together as time goes on.
function guestList(seed) {
  const R = rng(seed),
    out = [];
  let t = 1.6,
    last = 1;
  while (t < ROUND_SECS - 0.6) {
    const k = t / ROUND_SECS,
      r = R();
    let id = r < 0.18 ? 'kid' : ['dadi', 'chacha', 'tau', 'aunty', 'fufa'][Math.floor(R() * (t < 12 ? 4 : 5))];
    if (t < 6 && id === 'kid') id = 'chacha';
    const side = R() < 0.62 ? -last : last;
    last = side;
    out.push({ id, side, hit: t, v: lerp(190, 360, k) * GUESTS[id].v, st: 'come', ph: R() * 6, age: 0 });
    t += lerp(1.45, 0.62, k) * (0.85 + R() * 0.45) + (id === 'fufa' ? 0.15 : 0);
  }
  return out;
}
// Distance from the boy at time t. It is worked out from the planned second, so nobody ever arrives off the beat.
function guestX(g, t) {
  const d = g.hit - t;
  if (!GUESTS[g.id].feint || d < 0) return REACH + d * g.v * (GUESTS[g.id].feint ? 1.5 : 1);
  if (d < 0.32) return lerp(REACH, 265, d / 0.32);
  if (d < 0.95) return 265;
  return 265 + (d - 0.95) * g.v; // Fufaji halts, sulks, then lunges
}
// The rules and the drawing of one panel. A guest's st goes come, then bless, bump (you were late) or
// laugh (you bowed to a kid), then gone.
class PairSim {
  constructor(seed, slot) {
    Object.assign(this, {
      slot,
      t: 0,
      g: guestList(seed),
      money: 0,
      shown: 0,
      streak: 0,
      bow: 0,
      dir: 1,
      lock: 0,
      bend: 0,
      mood: 'ok',
      moodT: 0,
      hurt: 0,
      fx: new Fx(),
      time: 0,
      counts: { perfect: 0, ok: 0, bad: 0 },
      voiceT: 0,
    });
  }
  idle(dt) {
    this.time += dt;
    this.fx.step(dt);
    this.bend = lerp(this.bend, 0, dt * 10);
  }
  // Any mistake: lose money and the streak.
  bad(s, x, cost, o = {}) {
    this.streak = 0;
    this.counts.bad++;
    this.money = Math.max(0, this.money - cost);
    this.fx.text(s, x, 250, { size: 42, burst: '#e8262c', ...o });
    this.mood = 'bad';
    this.moodT = 0.7;
  }
  // A bow to the left (-1) or right (1). Find the guest on that side whose moment is closest, then judge the timing.
  press(dir) {
    if (this.lock > 0) return;
    this.dir = dir;
    this.bow = 0.3;
    this.lock = 0.2;
    let best = null;
    for (const g of this.g)
      if (g.st === 'come' && g.side === dir && Math.abs(g.hit - this.t) < 0.42) {
        const d = Math.abs(g.hit - this.t) + (g.id === 'kid' ? 0.2 : 0);
        if (!best || d < best.d) best = { g, d };
      }
    const g = best && best.g,
      off = g ? g.hit - this.t : 9,
      a = Math.abs(off);
    if (g && a <= OKAY) {
      if (g.id === 'kid') {
        g.st = 'laugh';
        g.age = 0;
        this.bad('BACCHA HAI WO!', dir * 150, 51);
        this.lock = 0.45;
        this.say('nana-patekar-laugh');
        Snd.play('boing', 0.6, 1.4);
        return;
      }
      const pf = a <= PERFECT,
        mul = this.streak >= 6 ? 2 : 1,
        n = (pf ? GUESTS[g.id].n : Math.round(GUESTS[g.id].n * 0.4)) * mul;
      g.st = 'bless';
      g.age = 0;
      g.x = REACH;
      this.money += n;
      this.streak++;
      this.counts[pf ? 'perfect' : 'ok']++;
      this.mood = 'ok';
      this.fx.text(pf ? 'JUG JUG JIYO!' : 'Khush raho', dir * 105, 235, {
        size: pf ? 40 : 30,
        burst: pf ? '#12954a' : null,
        col: pf ? '#ffe01b' : '#fff',
      });
      this.fx.text(`+₹${n}`, dir * 60, 350, { size: 38, col: '#b6ff9e' });
      this.fx.add({ k: 'note', x0: dir * 130, y0: 420, x1: 0, y1: 500, life: 0.5 });
      Snd.play('coins', pf ? 0.8 : 0.5, pf ? 1.15 : 0.95);
      Snd.play('slap', 0.25, 1.6);
      if (this.streak === 6) {
        this.fx.text('SHAGUN x2!', 0, 160, { size: 60, burst: '#1769d8', life: 1.4 });
        this.say('money-follows-my-brother');
      }
      return;
    }
    // Nobody was there: you stay bent over for a moment. Without this, mashing both keys would win.
    this.lock = 0.42;
    this.bow = 0.36;
    this.streak = 0;
    this.mood = 'bad';
    this.moodT = 0.5;
    Snd.play('whoosh', 0.5);
    this.fx.text(g && off > 0 ? 'JALDI!' : 'KISKE PAIR?', dir * 130, 380, { size: 34, col: '#fff' });
  }
  say(v) {
    if (this.voiceT > 0) return;
    this.voiceT = 5;
    Snd.say(v);
  }
  step(dt) {
    this.t += dt;
    this.time += dt;
    this.fx.step(dt);
    this.voiceT -= dt;
    this.lock = Math.max(0, this.lock - dt);
    this.bow = Math.max(0, this.bow - dt);
    this.hurt = Math.max(0, this.hurt - dt);
    this.moodT -= dt;
    if (this.moodT <= 0) this.mood = 'ok';
    this.bend = lerp(this.bend, this.bow > 0 ? 1 : 0, 1 - Math.exp(-dt * (this.bow > 0 ? 32 : 14)));
    this.shown = lerp(this.shown, this.money, 1 - Math.exp(-dt * 12));
    for (const g of this.g) {
      if (g.st === 'come') {
        if (g.hit - this.t > 6) continue;
        g.x = guestX(g, this.t);
        if (g.id !== 'kid' && g.x < 62) {
          // too late: he walks into us
          g.st = 'bump';
          g.age = 0;
          this.hurt = 0.45;
          this.lock = 0.3;
          this.bow = 0;
          this.dir = g.side;
          this.fx.puff(g.side * 40, 440, 8);
          this.fx.shake = 12;
          Snd.play('thud', 0.8);
          this.bad(g.id === 'fufa' ? 'SANSKAAR KAHAN?!' : 'PAIR KAUN CHHUEGA?', g.side * 130, 21, { size: 32 });
          if (g.id === 'fufa') this.say('apni-aukaat');
        }
        if (g.id === 'kid' && g.x < -520) g.st = 'gone';
      } else if (g.st !== 'gone') {
        g.age += dt;
        if (g.st === 'bless' ? g.age > 0.45 : g.age > 0.5) g.x += dt * 420;
        if (g.age > 2.6) g.st = 'gone';
      }
    }
  }
  score() {
    return this.money;
  }
  final(v) {
    this.money = this.shown = v;
  }
  label() {
    return `₹${Math.round(this.shown)}`;
  }
  // The wedding hall, drawn once for each panel width.
  static hall(w, h) {
    PairSim.cache ||= {};
    const key = Math.round(w);
    if (PairSim.cache[key]) return PairSim.cache[key];
    return (PairSim.cache[key] = layer(Math.ceil(w) + 40, 740, (c) => {
      c.translate(w / 2 + 20, 10);
      const hw = w / 2 + 20;
      c.fillStyle = '#ff5fa2';
      c.fillRect(-hw, -20, hw * 2, 760);
      for (let i = -9; i <= 9; i++) {
        const x = i * 74;
        c.fillStyle = i % 2 ? '#ff5fa2' : '#ffb21f';
        c.beginPath();
        c.moveTo(x - 37, -20);
        c.quadraticCurveTo(x - 26, 240, x - 37, 570);
        c.lineTo(x + 37, 570);
        c.quadraticCurveTo(x + 48, 240, x + 37, -20);
        c.fill();
        L(
          c,
          path((p) => {
            p.moveTo(x + 37, -20);
            p.quadraticCurveTo(x + 48, 240, x + 37, 570);
          }),
          4,
        );
        L(
          c,
          path((p) => {
            p.moveTo(x, 40);
            p.quadraticCurveTo(x + 10, 240, x - 2, 560);
          }),
          2.5,
          'rgba(23,18,43,.28)',
        );
      }
      // pelmet
      for (let i = -5; i <= 5; i++)
        S(
          c,
          path((p) => {
            const x = i * 130;
            p.moveTo(x - 65, -20);
            p.lineTo(x + 65, -20);
            p.lineTo(x + 65, 66);
            p.quadraticCurveTo(x, 150, x - 65, 66);
            p.closePath();
          }),
          i % 2 ? '#12954a' : '#7b2cbf',
          5,
          8,
        );
      // marigold strings
      const flower = (x, y, r, k) => {
        c.fillStyle = INK;
        c.beginPath();
        c.arc(x, y, r + 2.2, 0, TAU);
        c.fill();
        c.fillStyle = k ? '#ffcf1f' : '#ff8a00';
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
        c.fillStyle = 'rgba(200,50,0,.5)';
        c.beginPath();
        c.arc(x + 1, y + 1, r * 0.4, 0, TAU);
        c.fill();
      };
      for (let i = -5; i <= 5; i++) {
        const x = i * 130 - 65;
        for (let j = 0; j < 15; j++) flower(x + Math.sin(j) * 1.5, 66 + j * 15.5, 8, j % 5 === 4);
        for (let j = 1; j < 10; j++) {
          const u = j / 10;
          flower(x + u * 130, 66 + Math.sin(u * Math.PI) * 48, 7.5, j % 3 === 0);
        }
      }
      // board
      S(c, box(-158, 158, 316, 92, 12), '#b3122a', 6, 0);
      L(c, box(-148, 168, 296, 72, 8), 3, '#ffe01b');
      txt(c, 'शुभ विवाह', 0, 208, 36, { font: '"Baloo 2"', weight: 800, stroke: 0, fill: '#ffe01b' });
      txt(c, 'Pinky weds Bunty', 0, 233, 20, { font: '"Baloo 2"', weight: 700, stroke: 0 });
      // carpet
      c.fillStyle = '#4a2a7a';
      c.fillRect(-hw, 560, hw * 2, 200);
      S(c, box(-hw - 20, 566, hw * 2 + 40, 122, 0), '#d3173f', 6, 0);
      for (const y of [578, 676])
        L(
          c,
          path((p) => {
            p.moveTo(-hw, y);
            p.lineTo(hw, y);
          }),
          4,
          '#ffcf1f',
        );
    }));
  }
  rangoli(c, x, hot) {
    c.save();
    c.translate(x, 634);
    c.scale(1, 0.36);
    const s = hot ? 1.12 : 1;
    c.scale(s, s);
    S(c, ell(0, 0, 66), hot ? '#ffe01b' : '#fff', 5, 0);
    for (let i = 0; i < 8; i++) {
      c.save();
      c.rotate((i * TAU) / 8);
      S(c, ell(0, -42, 13, 21), i % 2 ? '#ff5fa2' : '#1fa3c9', 3, 0);
      c.restore();
    }
    S(c, ell(0, 0, 21), '#ff8a00', 3, 0);
    c.restore();
  }
  draw(c, w) {
    c.drawImage(PairSim.hall(w), -w / 2 - 20, -10);
    const F = 640,
      close = (s) =>
        this.g.some((g) => g.st === 'come' && g.side === s && g.id !== 'kid' && Math.abs(g.hit - this.t) < OKAY);
    for (const s of [-1, 1]) this.rangoli(c, s * REACH, close(s));
    const draw1 = (g) => {
      const d = -g.side,
        x = g.side * g.x;
      c.save();
      c.translate(x, F);
      if (g.st === 'come') {
        const halt = GUESTS[g.id].feint && g.hit - this.t < 0.95 && g.hit - this.t > 0.32;
        walker(c, g.id, d, {
          walk: g.x * 0.045,
          still: halt,
          tilt: halt ? Math.sin(this.time * 40) * 0.02 : d * 0.04,
          face:
            g.id === 'fufa'
              ? { eyes: 'angry', mouth: halt ? 'sad' : 'flat', red: halt ? 0.6 : 0.2 }
              : g.id === 'kid'
                ? { eyes: 'happy', mouth: 'yell' }
                : { mouth: 'smile' },
        });
      }
      if (g.st === 'bless')
        walker(c, g.id, g.age < 0.45 ? d : -d, {
          still: g.age < 0.45,
          walk: g.x * 0.045,
          arm: g.age < 0.45 ? 1 : 0,
          handY: -34,
          face: { eyes: 'happy', mouth: 'smile' },
        });
      if (g.st === 'bump')
        walker(c, g.id, g.age < 0.5 ? d : -d, {
          still: g.age < 0.5,
          walk: g.x * 0.045,
          tilt: g.age < 0.5 ? -d * 0.35 * Math.sin(Math.min(1, g.age * 3) * Math.PI) : 0,
          face: g.age < 0.5 ? { eyes: 'wide', mouth: 'yell', red: 0.6 } : { eyes: 'angry', mouth: 'sad' },
        });
      if (g.st === 'laugh')
        walker(c, g.id, d, {
          still: g.age < 0.6,
          walk: g.x * 0.05,
          tilt: Math.sin(this.time * 24) * 0.06,
          face: { eyes: 'happy', mouth: 'yell' },
        });
      c.restore();
    };
    const live = this.g.filter((g) => g.st !== 'gone' && g.x !== undefined && Math.abs(g.x) < w / 2 + 140);
    for (const g of live) if (g.st !== 'come' || g.id === 'kid') draw1(g);
    if (this.streak >= 6)
      for (let i = 0; i < 4; i++) {
        const a = this.time * 1.8 + (i * TAU) / 4;
        if (Math.sin(a) < 0) {
          c.save();
          c.translate(Math.cos(a) * 96, F - 34 + Math.sin(a) * 16);
          note(c, 0.62, this.time);
          c.restore();
        }
      }
    c.save();
    c.translate(this.hurt > 0 ? -this.dir * 22 * Math.sin(this.hurt * 7) : 0, F);
    if (this.hurt > 0) c.rotate(-this.dir * 0.16 * Math.sin(this.hurt * 7));
    hero(c, this.dir, this.bend, {
      face:
        this.hurt > 0
          ? { eyes: 'dizzy', mouth: 'yell' }
          : this.mood === 'bad'
            ? { eyes: 'wide', mouth: 'sad', sweat: true }
            : this.bend > 0.4
              ? { eyes: 'happy', mouth: 'smile' }
              : { eyes: 'open', mouth: 'smile', look: this.next() },
    });
    c.restore();
    for (const g of live) if (g.st === 'come' && g.id !== 'kid') draw1(g);
    if (this.streak >= 6)
      for (let i = 0; i < 4; i++) {
        const a = this.time * 1.8 + (i * TAU) / 4;
        if (Math.sin(a) >= 0) {
          c.save();
          c.translate(Math.cos(a) * 96, F - 34 + Math.sin(a) * 16);
          note(c, 0.62, this.time);
          c.restore();
        }
      }
    this.fx.draw(c);
    if (this.streak >= 2)
      txt(c, `${this.streak} lagataar${this.streak >= 6 ? '  x2' : ''}`, 0, 290, 30, {
        fill: this.streak >= 6 ? '#ffe01b' : '#fff',
      });
  }
  // Which side the boy glances at: the next guest. A small hint for the player.
  next() {
    let b = null;
    for (const g of this.g) if (g.st === 'come' && g.hit > this.t && (!b || g.hit < b.hit)) b = g;
    return b && b.hit - this.t < 1.5 ? b.side * 0.8 : 0;
  }
}
class PairGame extends PanelGame {
  constructor(o) {
    super(o, PairSim);
    this.mouseHelp = 'Baayein ya daayein click';
  }
}
