// GAME 2: Hostel vs Day Scholar. A first-person Holi fight with pichkaris on a small college campus, 1v1 or 2v2.
// Story: it is Holi at Takshashila Parisar (DAVV, Indore), the day of IIPS's Gulal Groove. Indian Coffee House has one
// table by the window where the winter sun falls, and whoever wins today's Holi sits there all year. Mridul from the
// RNT hostel says the campus is his home; Shreyas, a day scholar at IIPS, says he pays the same fees.
//
// Who decides what: one browser is the host (offline: always yours). It runs the bots, josh (health), KOs, powers and
// the clock. Every player moves their own body and judges their own shots against what they see, then tells the host.
// Online, positions go to everyone 20 times a second through the room server (net.js, server/server.mjs).
//
// Reading order: settings, the campus (boxes), bodies and rays, the walking grid for bots, how people look (Look),
// FpsGame (rules, bots, network), then input and the screen overlay. three.js comes from vendor/three.min.js.
const T3 = window.THREE;
const FP = {
  HP: 100, // josh
  MAG: 15, // shots in a full pichkari tank
  FIRE: 0.13, // seconds between shots
  RELOAD: 1.5,
  BODY: 18, // damage of a body hit
  HEAD: 40,
  RANGE: 60,
  SPEED: 5.6, // metres a second
  GRAV: 20,
  JUMP: 7.2,
  R: 0.34, // body half width
  TALL: 1.75,
  EYE: 1.6,
  STEP: 0.5, // highest ledge you walk onto without jumping
  RESPAWN: 3.5,
  SAFE: 1.5, // seconds nobody can colour you after a respawn
  TIME: 300, // longest match, in seconds
  GOAL: { 1: 10, 2: 20 }, // KOs that win a 1v1 or a 2v2 (bots alone manage about 8 or 20 a minute)
  ULT: 100,
  SEND: 1 / 20, // network rate
};
const TEAM = [
  { name: 'Hostellers', short: 'HOSTEL', col: '#ff3d8b', hero: 'mridul', names: ['Mridul', 'Golu'] },
  { name: 'Day Scholars', short: 'DAY SCHOLAR', col: '#22c25e', hero: 'shreyas', names: ['Shreyas', 'Rinku'] },
];
// The two characters. Each has one power on E (cooldown in seconds) and an ultimate on Q that charges up.
const HERO = {
  mridul: {
    team: 0,
    model: 'hosteller',
    tag: 'Hosteller · RNT Boys Hostel, DAVV · 7th semester',
    e: { name: '2 Baje Wali Maggi', cd: 16, text: '2.5 second mein 30 josh wapas' },
    q: { name: 'Warden Aa Gaya!', text: '14 m tak ke dushman 2 second jam, aur 4 second deewar ke paar dikhenge' },
  },
  shreyas: {
    team: 1,
    model: 'dayscholar',
    tag: 'Day Scholar · IIPS · 8:10 wali bus',
    e: { name: 'Bus Pakadni Hai!', cd: 7, text: 'tez dash jidhar chal rahe ho, us pal pani nahi lagta' },
    q: { name: '8:10 Wali Bus', text: 'seedhi line mein college bus daudti hai: 90 damage' },
  },
};
// Bot skill: seconds before reacting, turn speed (rad/s), aim wobble (rad), spread multiplier, how far it notices you.
const BOT = [
  { react: 0.65, turn: 3.2, err: 0.1, spread: 2.4, see: 30, name: 'Aasaan' },
  { react: 0.42, turn: 5, err: 0.06, spread: 1.6, see: 40, name: 'Theek' },
  { react: 0.26, turn: 8, err: 0.032, spread: 1.05, see: 52, name: 'Khatarnak' },
];

// ---------- the campus ----------
// Every solid thing is an axis-aligned box {x0, y0, z0, x1, y1, z1, look}. x runs west to east, z north to south.
// The west half is the hostel side; the east half mirrors it as the parking side, so both teams get the same cover.
const PLATFORM = new Set(['chabutra', 'porch', 'step']); // boxes you stand on, for the bots' map
function campus() {
  const B = [];
  const add = (x0, y0, z0, x1, y1, z1, look) => B.push({ x0, y0, z0, x1, y1, z1, look });
  const both = (x0, y0, z0, x1, y1, z1, west, east) => {
    add(x0, y0, z0, x1, y1, z1, west);
    add(-x1, y0, z0, -x0, y1, z1, east);
  };
  add(-37, 0, -25, 37, 3.2, -24, 'wall');
  add(-37, 0, 24, 37, 3.2, 25, 'wall');
  add(-37, 0, -24, -36, 3.2, 24, 'wall');
  add(36, 0, -24, 37, 3.2, 24, 'wall');
  both(-36, 0, -16, -29, 9, 16, 'hostel', 'gate'); // the two big blocks the teams start in front of
  both(-17.6, 0, -23, -15, 3.1, -13, 'gadde', 'bus'); // mattress pile / parked college bus
  both(-23.4, 0, -9, -21.4, 1.1, -6, 'charpai', 'scooty');
  both(-23.4, 0, 6, -21.4, 1.1, 9, 'charpai', 'scooty');
  both(-19, 0, -1.5, -17.4, 2.3, 1.5, 'almirah', 'board');
  both(-12, 0, -13.5, -10.4, 1.25, -11.5, 'cooler', 'cooler');
  both(-12, 0, 11.5, -10.4, 1.25, 13.5, 'cooler', 'cooler');
  both(-14, 0, -4.5, -13.4, 1.0, 4.5, 'planter', 'planter');
  both(-22, 0, 17, -17, 1.3, 17.6, 'cycles', 'cycles');
  add(-2.6, 0, -2.6, 2.6, 0.45, 2.6, 'chabutra'); // the neem tree in the middle, on its platform
  add(-0.7, 0.45, -0.7, 0.7, 6, 0.7, 'trunk');
  add(-7, 0, -24, 7, 4.6, -17, 'canteen'); // north
  add(-6, 0, -17, 6, 1.1, -16.3, 'counter');
  for (const x of [-3.6, 3.6]) for (const z of [-12.4, -8.6]) add(x - 0.8, 0, z - 0.45, x + 0.8, 0.78, z + 0.45, 'table');
  add(-8, 0, 18, 8, 6.2, 24, 'library'); // south, with a raised porch, steps and a railing
  add(-8, 0, 14, 8, 0.9, 18, 'porch');
  add(-2, 0, 12.7, 2, 0.45, 14, 'step');
  add(-9.3, 0, 15, -8, 0.45, 17, 'step');
  add(8, 0, 15, 9.3, 0.45, 17, 'step');
  add(-8, 0.9, 14, -2.1, 1.9, 14.3, 'rail');
  add(2.1, 0.9, 14, 8, 1.9, 14.3, 'rail');
  return B;
}
// Where each team appears: west for hostellers, east for day scholars.
const SPAWNS = [
  [
    [-26.5, -3],
    [-26.5, 3],
    [-26, -12],
    [-26, 12],
  ],
  [
    [26.5, 3],
    [26.5, -3],
    [26, 12],
    [26, -12],
  ],
];
// Places a bot walks to when it does not know where anyone is.
const ROAM = [
  [0, -5],
  [0, 5],
  [0, -13.5],
  [0, 16],
  [-9, 0],
  [9, 0],
  [-10, -19],
  [10, -19],
  [-11, 20],
  [11, 20],
  [-20, -12],
  [20, 12],
];

// ---------- bodies and rays ----------
// Does a person standing at (x, y, z) overlap a box? Returns the box.
function overlap(B, x, y, z) {
  for (const b of B)
    if (x + FP.R > b.x0 && x - FP.R < b.x1 && z + FP.R > b.z0 && z - FP.R < b.z1 && y + FP.TALL > b.y0 && y < b.y1 - 1e-4)
      return b;
  return null;
}
// Move one body for dt. Speed eases towards where the stick or keys point; a dash ignores that for a moment.
// Then slide along boxes one axis at a time, climbing low steps. wx, wz: wished direction, length 0..1.
function moveBody(B, body, wx, wz, speed, jump, dt) {
  const v = body.v,
    p = body.p,
    k = body.on ? 14 : 2.5;
  if (body.dash > 0) body.dash -= dt;
  else {
    v.x += (wx * speed - v.x) * Math.min(1, k * dt);
    v.z += (wz * speed - v.z) * Math.min(1, k * dt);
  }
  if (jump && body.on) {
    v.y = FP.JUMP;
    body.on = false;
  }
  v.y -= FP.GRAV * dt;
  for (const ax of ['x', 'z']) {
    const old = p[ax];
    p[ax] += v[ax] * dt;
    const b = overlap(B, p.x, p.y, p.z);
    if (!b) continue;
    if (b.y1 - p.y <= FP.STEP && !overlap(B, p.x, b.y1 + 1e-3, p.z)) {
      p.y = b.y1 + 1e-3; // a step: walk up onto it
      continue;
    }
    p[ax] = v[ax] > 0 ? b[ax + '0'] - FP.R - 1e-3 : b[ax + '1'] + FP.R + 1e-3;
    if (overlap(B, p.x, p.y, p.z)) p[ax] = old;
    v[ax] = 0;
  }
  p.y += v.y * dt;
  body.on = false;
  const b = overlap(B, p.x, p.y, p.z);
  if (b) {
    if (v.y <= 0) {
      p.y = b.y1;
      body.on = true;
    } else p.y = b.y0 - FP.TALL - 1e-3;
    v.y = 0;
  }
  if (p.y <= 0) {
    p.y = 0;
    v.y = 0;
    body.on = true;
  }
}
// First box (or the ground) hit by a ray from o along unit vector d, within tMax. Returns {t, n} or null.
function castWorld(B, o, d, tMax, ground = true) {
  let best = tMax,
    n = null;
  for (const b of B) {
    let t0 = 0,
      t1 = best,
      axis = -1,
      sign = 0;
    for (let a = 0; a < 3; a++) {
      const k = 'xyz'[a],
        lo = b[k + '0'],
        hi = b[k + '1'];
      if (Math.abs(d[k]) < 1e-9) {
        if (o[k] < lo || o[k] > hi) {
          t0 = 1;
          t1 = 0;
          break;
        }
        continue;
      }
      let ta = (lo - o[k]) / d[k],
        tb = (hi - o[k]) / d[k],
        s = -1;
      if (ta > tb) {
        [ta, tb] = [tb, ta];
        s = 1;
      }
      if (ta > t0) {
        t0 = ta;
        axis = a;
        sign = s;
      }
      t1 = Math.min(t1, tb);
      if (t0 > t1) break;
    }
    if (t0 <= t1 && t0 < best && axis >= 0) {
      best = t0;
      n = [0, 0, 0];
      n[axis] = sign;
    }
  }
  if (ground && d.y < -1e-6) {
    const tg = -o.y / d.y;
    if (tg > 0 && tg < best) {
      best = tg;
      n = [0, 1, 0];
    }
  }
  return n ? { t: best, n } : null;
}
// A ray against one person standing at p: a box for the body, a ball for the head. Returns {t, head} or null.
function castPerson(o, d, p, tMax) {
  let hit = null;
  // head: ball of radius 0.17 at eye height
  const cx = p.x - o.x,
    cy = p.y + 1.6 - o.y,
    cz = p.z - o.z,
    tc = cx * d.x + cy * d.y + cz * d.z,
    dd = cx * cx + cy * cy + cz * cz - tc * tc;
  if (tc > 0 && dd < 0.17 * 0.17) {
    const t = tc - Math.sqrt(0.17 * 0.17 - dd);
    if (t < tMax) hit = { t, head: true };
  }
  const r = castWorld([{ x0: p.x - 0.3, y0: p.y, z0: p.z - 0.3, x1: p.x + 0.3, y1: p.y + 1.45, z1: p.z + 0.3 }], o, d, tMax, false);
  if (r && (!hit || r.t < hit.t)) hit = { t: r.t, head: false };
  return hit;
}
// Can an eye at a see point b? (walls only)
function clearLine(B, a, b) {
  const d = new T3.Vector3().subVectors(b, a),
    len = d.length();
  if (len < 1e-6) return true;
  d.divideScalar(len);
  return !castWorld(B, a, d, len - 0.05);
}

// ---------- the bots' map ----------
// A 1 m grid over the campus: which cells a person can stand in, and at what height. A* finds paths on it.
class Nav {
  constructor(B) {
    Object.assign(this, { B, x0: -36, z0: -24, nx: 72, nz: 48 });
    const n = this.nx * this.nz;
    this.floor = new Float32Array(n);
    this.ok = new Uint8Array(n);
    for (let j = 0; j < this.nz; j++)
      for (let i = 0; i < this.nx; i++) {
        const x = this.x0 + i + 0.5,
          z = this.z0 + j + 0.5;
        let f = 0;
        for (const b of B) if (PLATFORM.has(b.look) && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) f = Math.max(f, b.y1);
        const blocked = B.some(
          (b) =>
            b.x0 < x + 0.45 && b.x1 > x - 0.45 && b.z0 < z + 0.45 && b.z1 > z - 0.45 && b.y1 > f + 0.5 && b.y0 < f + 1.7,
        );
        this.floor[j * this.nx + i] = f;
        this.ok[j * this.nx + i] = blocked ? 0 : 1;
      }
  }
  cell(x, z) {
    const i = clamp(Math.floor(x - this.x0), 0, this.nx - 1),
      j = clamp(Math.floor(z - this.z0), 0, this.nz - 1);
    return j * this.nx + i;
  }
  // The nearest walkable cell to a point (the point itself may be inside a table).
  free(x, z) {
    const c = this.cell(x, z);
    if (this.ok[c]) return c;
    let best = -1,
      bd = 1e9;
    for (let j = 0; j < this.nz; j++)
      for (let i = 0; i < this.nx; i++) {
        const k = j * this.nx + i;
        if (!this.ok[k]) continue;
        const d = (this.x0 + i + 0.5 - x) ** 2 + (this.z0 + j + 0.5 - z) ** 2;
        if (d < bd) [bd, best] = [d, k];
      }
    return best;
  }
  pos(c) {
    return [this.x0 + (c % this.nx) + 0.5, this.z0 + Math.floor(c / this.nx) + 0.5];
  }
  // Can you walk straight from a to b? Samples the grid every 0.4 m.
  straight(ax, az, bx, bz) {
    const len = Math.hypot(bx - ax, bz - az),
      n = Math.ceil(len / 0.4);
    let f = this.floor[this.cell(ax, az)];
    for (let k = 1; k <= n; k++) {
      const c = this.cell(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n);
      if (!this.ok[c] || Math.abs(this.floor[c] - f) > 0.5) return false;
      f = this.floor[c];
    }
    return true;
  }
  // A* from one point to another. Returns a list of [x, z] corners, already shortened where a straight walk works.
  path(ax, az, bx, bz) {
    const s = this.free(ax, az),
      g = this.free(bx, bz);
    if (s < 0 || g < 0) return [];
    const N = this.nx * this.nz,
      cost = new Float32Array(N).fill(Infinity),
      from = new Int32Array(N).fill(-1),
      heap = [[0, s]];
    cost[s] = 0;
    const [gx, gz] = this.pos(g);
    const push = (f, c) => {
      heap.push([f, c]);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0],
        last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1,
            r = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return top;
    };
    while (heap.length) {
      const [, c] = pop();
      if (c === g) break;
      const ci = c % this.nx,
        cj = Math.floor(c / this.nx);
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const i = ci + di,
            j = cj + dj;
          if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) continue;
          const k = j * this.nx + i;
          if (!this.ok[k] || Math.abs(this.floor[k] - this.floor[c]) > 0.5) continue;
          if (di && dj && (!this.ok[cj * this.nx + i] || !this.ok[j * this.nx + ci])) continue; // no cutting corners
          const nc = cost[c] + (di && dj ? 1.414 : 1);
          if (nc >= cost[k]) continue;
          cost[k] = nc;
          from[k] = c;
          const [x, z] = this.pos(k);
          push(nc + Math.hypot(x - gx, z - gz), k);
        }
    }
    if (from[g] < 0 && g !== s) return [];
    const cells = [];
    for (let c = g; c !== -1; c = from[c]) cells.push(c);
    cells.reverse();
    const out = [];
    let cx = ax,
      cz = az;
    for (let i = 1; i < cells.length; i++) {
      const [x, z] = this.pos(cells[i]),
        nxt = cells[i + 1];
      if (nxt !== undefined) {
        const [x2, z2] = this.pos(nxt);
        if (this.straight(cx, cz, x2, z2)) continue;
      }
      out.push([x, z]);
      [cx, cz] = [x, z];
    }
    return out;
  }
}

// ---------- how the campus looks ----------
// Drawn on canvases at load time, so there are no image files to fetch. Comic look: flat colours in three tones
// (toon shading) and dark edges.
const GRAD = (() => {
  const t = new T3.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, T3.RedFormat);
  t.minFilter = t.magFilter = T3.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const toon = (color, map = null) => new T3.MeshToonMaterial({ color, map, gradientMap: GRAD });
// A tiling picture, drawn by fn on a w x h canvas. tile: how many metres one copy covers.
function paint(w, h, fn) {
  const k = document.createElement('canvas');
  k.width = w;
  k.height = h;
  const c = k.getContext('2d');
  fn(c, w, h);
  const t = new T3.CanvasTexture(k);
  t.colorSpace = T3.SRGBColorSpace;
  t.wrapS = t.wrapT = T3.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
const SPLASH = ['#ff3d8b', '#22c25e', '#ffd21f', '#2f8cff', '#ff7a1a', '#a64dff'];
function splotch(c, x, y, r, col) {
  c.fillStyle = col;
  c.beginPath();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU,
      rr = r * (0.7 + Math.random() * 0.5);
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.fill();
  for (let i = 0; i < 5; i++) {
    const a = Math.random() * TAU,
      d = r * (1.2 + Math.random());
    c.beginPath();
    c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.15, 0, TAU);
    c.fill();
  }
}
// Pictures for the walls. Each covers one tile, in metres, given as [width, height].
function looks() {
  const L = {};
  const wall = (base, line, fn) =>
    paint(256, 256, (c, w, h) => {
      c.fillStyle = base;
      c.fillRect(0, 0, w, h);
      if (line) {
        c.strokeStyle = line;
        c.lineWidth = 3;
        for (let y = 0; y < h; y += 32) {
          c.beginPath();
          c.moveTo(0, y);
          c.lineTo(w, y);
          c.stroke();
          for (let x = (y / 32) % 2 ? 0 : 32; x < w; x += 64) {
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(x, y + 32);
            c.stroke();
          }
        }
      }
      if (fn) fn(c, w, h);
    });
  const windows = (c, w, h, frame, glass, extra) => {
    c.fillStyle = frame;
    c.fillRect(w * 0.22, h * 0.2, w * 0.56, h * 0.5);
    c.fillStyle = glass;
    c.fillRect(w * 0.27, h * 0.25, w * 0.46, h * 0.4);
    c.strokeStyle = frame;
    c.lineWidth = 6;
    for (const x of [0.42, 0.58]) {
      c.beginPath();
      c.moveTo(w * x, h * 0.25);
      c.lineTo(w * x, h * 0.65);
      c.stroke();
    }
    if (extra) extra(c, w, h);
  };
  L.wall = { m: toon('#fff', wall('#efe1c2', null, (c, w, h) => {
    c.fillStyle = '#c96b4b';
    c.fillRect(0, 0, w, 18);
    splotch(c, w * 0.6, h * 0.6, 28, SPLASH[0]);
    splotch(c, w * 0.2, h * 0.35, 18, SPLASH[3]);
  })), tile: [4, 3.2] };
  const towel = (c, w, h) => {
    const k = ['#e8262c', '#ffd21f', '#2f8cff', '#fff'][Math.floor(Math.random() * 4)];
    c.strokeStyle = '#333';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(w * 0.18, h * 0.72);
    c.lineTo(w * 0.82, h * 0.72);
    c.stroke();
    c.fillStyle = k;
    c.fillRect(w * 0.3, h * 0.72, w * 0.16, h * 0.16);
    c.fillStyle = '#f2f2f2';
    c.fillRect(w * 0.55, h * 0.72, w * 0.12, h * 0.22);
  };
  L.hostel = { m: toon('#fff', wall('#c8643f', '#a64e30', (c, w, h) => windows(c, w, h, '#f1e6cf', '#2c3c5a', towel))), tile: [3.5, 3] };
  L.gate = { m: toon('#fff', wall('#eef3f8', '#d4dde8', (c, w, h) => windows(c, w, h, '#2f6fb5', '#9cc9f0'))), tile: [3.5, 3] };
  L.library = { m: toon('#fff', wall('#b94a3a', '#963a2d', (c, w, h) => windows(c, w, h, '#efe1c2', '#3a4a6a'))), tile: [3, 3] };
  L.canteen = { m: toon('#fff', wall('#ffcf3f', null, (c, w, h) => windows(c, w, h, '#2f8f4e', '#3a4a6a'))), tile: [3.5, 4.6] };
  L.gadde = { m: toon('#fff', paint(128, 128, (c, w, h) => {
    for (let y = 0; y < h; y += 16) {
      c.fillStyle = (y / 16) % 2 ? '#3d6fd1' : '#f3f1ea';
      c.fillRect(0, y, w, 16);
    }
    c.fillStyle = 'rgba(0,0,0,.25)';
    for (let y = 30; y < h; y += 42) c.fillRect(0, y, w, 4);
  })), tile: [2, 1] };
  L.charpai = { m: toon('#fff', paint(128, 128, (c, w, h) => {
    c.fillStyle = '#8a5a2b';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e6cf98';
    c.lineWidth = 5;
    for (let i = -h; i < w; i += 14) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + h, h);
      c.stroke();
      c.beginPath();
      c.moveTo(i + h, 0);
      c.lineTo(i, h);
      c.stroke();
    }
  })), tile: [1, 1] };
  L.almirah = { m: toon('#fff', paint(128, 256, (c, w, h) => {
    c.fillStyle = '#7f8ea0';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#4b5666';
    c.lineWidth = 4;
    c.strokeRect(6, 6, w - 12, h - 12);
    c.beginPath();
    c.moveTo(w / 2, 6);
    c.lineTo(w / 2, h - 6);
    c.stroke();
    c.fillStyle = '#d9dde3';
    c.fillRect(w / 2 - 14, h * 0.45, 8, 26);
    c.fillRect(w / 2 + 6, h * 0.45, 8, 26);
  })), tile: [1.6, 2.3] };
  L.board = { m: toon('#fff', paint(128, 256, (c, w, h) => {
    c.fillStyle = '#2a5fa8';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#c49a6c';
    c.fillRect(10, 10, w - 20, h * 0.55);
    for (const [x, y, k] of [[18, 20, '#fff'], [62, 30, '#ffe680'], [24, 80, '#ffd1dc'], [70, 90, '#fff']]) {
      c.fillStyle = k;
      c.fillRect(x, y, 40, 48);
      c.fillStyle = '#555';
      for (let i = 0; i < 4; i++) c.fillRect(x + 5, y + 8 + i * 9, 28, 3);
    }
  })), tile: [1.6, 2.3] };
  L.cooler = { m: toon('#fff', paint(128, 128, (c, w, h) => {
    c.fillStyle = '#c6d0da';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#2f6fb5';
    c.fillRect(0, 10, w, 26);
    c.fillStyle = '#fff';
    c.font = 'bold 20px sans-serif';
    c.textAlign = 'center';
    c.fillText('THANDA PAANI', w / 2, 30);
    c.fillStyle = '#5a6470';
    for (const x of [30, 64, 98]) c.fillRect(x - 5, 60, 10, 16);
  })), tile: [1.6, 1.25] };
  L.planter = { m: toon('#fff', wall('#a8553a', '#86402b', (c, w, h) => {
    c.fillStyle = '#3f9e3a';
    c.fillRect(0, 0, w, h * 0.45);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = Math.random() < 0.5 ? '#4fb548' : '#2f7f2c';
      c.beginPath();
      c.arc(Math.random() * w, Math.random() * h * 0.45, 8 + Math.random() * 8, 0, TAU);
      c.fill();
    }
  })), tile: [1, 1] };
  L.cycles = { m: toon('#59606b'), tile: [1, 1] };
  const stone = paint(128, 128, (c, w, h) => {
    c.fillStyle = '#d8cdb6';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#b9ab90';
    c.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      c.beginPath();
      c.moveTo(0, (i * h) / 4);
      c.lineTo(w, (i * h) / 4);
      c.stroke();
      c.beginPath();
      c.moveTo((i * w) / 4, 0);
      c.lineTo((i * w) / 4, h);
      c.stroke();
    }
  });
  L.chabutra = L.porch = L.step = { m: toon('#fff', stone), tile: [2, 2] };
  L.counter = { m: toon('#2f8f4e'), tile: [1, 1] };
  L.table = { m: toon('#d9dee6'), tile: [1, 1] };
  L.rail = { m: toon('#f4f1ea'), tile: [1, 1] };
  L.hidden = { m: new T3.MeshBasicMaterial({ visible: false }), tile: [1, 1] };
  L.bus = L.scooty = L.trunk = L.hidden; // models or round meshes are drawn for these in buildWorld and placeModels
  return L;
}
// A box mesh with its texture tiled in metres, so a long wall repeats instead of stretching.
function boxMesh(b, look) {
  const w = b.x1 - b.x0,
    h = b.y1 - b.y0,
    d = b.z1 - b.z0,
    g = new T3.BoxGeometry(w, h, d),
    uv = g.attributes.uv,
    [tx, ty] = look.tile;
  // faces in order +x, -x, +y, -y, +z, -z; 4 corners each
  const size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++)
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, (uv.getX(i) * size[f][0]) / tx, (uv.getY(i) * size[f][1]) / ty);
    }
  const m = new T3.Mesh(g, look.m);
  m.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
  return m;
}
// A painted sign board, placed flat against a wall. at: centre, face: which way it looks (+x, -x, +z, -z).
function sign(text, sub, at, face, w, col = '#b3122a') {
  const t = paint(512, 128, (c, cw, ch) => {
    c.fillStyle = col;
    c.fillRect(0, 0, cw, ch);
    c.strokeStyle = '#ffe01b';
    c.lineWidth = 8;
    c.strokeRect(8, 8, cw - 16, ch - 16);
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.font = `800 ${sub ? 46 : 58}px "Baloo 2", sans-serif`;
    c.fillText(text, cw / 2, sub ? 62 : 84);
    if (sub) {
      c.font = '700 28px "Baloo 2", sans-serif';
      c.fillStyle = '#ffe01b';
      c.fillText(sub, cw / 2, 104);
    }
  });
  t.wrapS = t.wrapT = T3.ClampToEdgeWrapping;
  const m = new T3.Mesh(new T3.PlaneGeometry(w, w / 4), new T3.MeshBasicMaterial({ map: t }));
  m.position.set(...at);
  m.rotation.y = { '+x': Math.PI / 2, '-x': -Math.PI / 2, '+z': 0, '-z': Math.PI }[face];
  return m;
}
// The real Takshashila campus (campus.js, from OpenStreetMap) on a 4.4 m board. here: which end of the fight this
// board stands at; a star marks it on the map.
function board(here, at, face) {
  const t = paint(1024, 1024, (c, w, h) => {
    const [x0, y0, x1, y1] = CAMPUS.box,
      top = 136,
      k = Math.min((w - 40) / (x1 - x0), (h - top - 60) / (y1 - y0)),
      ox = (w - (x1 - x0) * k) / 2,
      X = (x) => ox + (x - x0) * k,
      Y = (y) => top + (y1 - y) * k,
      line = (a, from = 0) => {
        c.beginPath();
        for (let i = from; i < a.length; i += 2) c.lineTo(X(a[i]), Y(a[i + 1]));
      },
      fill = (list, col, edge) => {
        for (const a of list) {
          line(a);
          c.closePath();
          c.fillStyle = col;
          c.fill();
          if (edge) {
            c.strokeStyle = '#0e2a52';
            c.lineWidth = 1.5;
            c.stroke();
          }
        }
      },
      bold = (s, x, y, size, col = '#fff', align = 'center') => {
        c.font = `800 ${size}px "Baloo 2", sans-serif`;
        c.textAlign = align;
        c.lineJoin = 'round';
        c.lineWidth = size / 4;
        c.strokeStyle = '#0e2a52';
        c.strokeText(s, x, y);
        c.fillStyle = col;
        c.fillText(s, x, y);
      };
    c.fillStyle = '#1d4f91';
    c.fillRect(0, 0, w, h);
    fill(CAMPUS.land, '#2a64ad');
    fill(CAMPUS.pitch, '#3f9e3a');
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = '#e9eef5';
    for (const r of CAMPUS.road) {
      line(r, 1);
      c.lineWidth = Math.max(2, r[0] * k);
      c.stroke();
    }
    fill(CAMPUS.b, '#f3e6c4', true);
    fill(CAMPUS.hostel, TEAM[0].col, true);
    fill(CAMPUS.iips, TEAM[1].col, true);
    // the fight: from the hostels to IIPS
    const [ax, ay] = CAMPUS.spot['RNT Hostel'],
      [bx, by] = CAMPUS.spot.IIPS;
    c.setLineDash([14, 10]);
    c.strokeStyle = '#ffe01b';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(X(ax), Y(ay));
    c.lineTo(X(bx), Y(by));
    c.stroke();
    c.setLineDash([]);
    for (const [x, y, s] of CAMPUS.label) bold(s, X(x), Y(y), 30, s === 'IIPS' || /Hostel/.test(s) ? '#ffe01b' : '#fff');
    bold('aaj ki ladai', X((ax + bx) / 2) + 14, Y((ay + by) / 2), 26, '#ffe01b', 'left');
    const [sx, sy] = CAMPUS.spot[here];
    c.save();
    c.translate(X(sx), Y(sy));
    c.fillStyle = '#ffe01b';
    c.strokeStyle = '#0e2a52';
    c.lineWidth = 4;
    c.beginPath();
    for (let i = 0; i < 10; i++) c.lineTo(Math.sin((i * Math.PI) / 5) * (i % 2 ? 11 : 26), -Math.cos((i * Math.PI) / 5) * (i % 2 ? 11 : 26));
    c.closePath();
    c.stroke();
    c.fill();
    c.restore();
    bold('TUM YAHAN', X(sx), Y(sy) + 50, 28, '#ffe01b');
    // title, north, scale and credit
    c.fillStyle = '#c8202f';
    c.fillRect(0, 0, w, 116);
    bold('TAKSHASHILA PARISAR · DAVV', w / 2, 70, 60);
    bold('Khandwa Road, Indore · asli naksha', w / 2, 106, 26, '#ffe01b');
    bold('N ↑', w - 60, top + 40, 34);
    c.fillStyle = '#fff';
    c.fillRect(30, h - 34, 200 * k, 8);
    bold('200 m', 30 + 100 * k, h - 42, 20);
    bold('© OpenStreetMap contributors', w - 20, h - 18, 18, '#cfe0f5', 'right');
  });
  t.wrapS = t.wrapT = T3.ClampToEdgeWrapping;
  const m = new T3.Mesh(new T3.PlaneGeometry(4.4, 4.4), new T3.MeshBasicMaterial({ map: t }));
  m.position.set(...at);
  m.rotation.y = face === '+z' ? 0 : Math.PI;
  return m;
}
// The ground: grass, paved paths and old Holi colour, painted once at 10 pixels a metre.
function groundTex() {
  return paint(740, 500, (c, w, h) => {
    c.fillStyle = '#86c45a';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = Math.random() < 0.5 ? '#79b84f' : '#93ce66';
      c.fillRect(Math.random() * w, Math.random() * h, 3, 7);
    }
    const X = (x) => (x + 37) * 10,
      Z = (z) => (z + 25) * 10;
    c.fillStyle = '#d6c7a6';
    c.fillRect(X(-29), Z(-6), X(29) - X(-29), 120); // the long path between the two blocks
    c.fillRect(X(-3), Z(-17), 60, Z(14) - Z(-17)); // canteen to library
    c.beginPath();
    c.arc(X(0), Z(0), 70, 0, TAU);
    c.fill();
    c.fillRect(X(-29), Z(-24), X(-22) - X(-29), Z(24) - Z(-24)); // in front of the hostel
    c.fillRect(X(22), Z(-24), X(29) - X(22), Z(24) - Z(-24)); // parking
    c.strokeStyle = '#fff';
    c.lineWidth = 3;
    for (let z = -22; z < 22; z += 3) {
      c.beginPath();
      c.moveTo(X(24), Z(z));
      c.lineTo(X(28), Z(z));
      c.stroke();
    }
    for (let i = 0; i < 30; i++)
      splotch(c, Math.random() * w, Math.random() * h, 6 + Math.random() * 14, SPLASH[i % 6] + 'aa');
  });
}
// The pichkari: a plastic water tank with a nozzle, in the team colour.
function pichkari(col) {
  const g = new T3.Group(),
    body = toon(col),
    gold = toon('#ffd21f');
  const tank = new T3.Mesh(new T3.CylinderGeometry(0.07, 0.07, 0.34, 12), body);
  tank.rotation.x = Math.PI / 2;
  const nozzle = new T3.Mesh(new T3.CylinderGeometry(0.014, 0.022, 0.2, 8), gold);
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.z = 0.27;
  const grip = new T3.Mesh(new T3.BoxGeometry(0.05, 0.14, 0.06), toon('#3a2f66'));
  grip.position.set(0, -0.1, -0.06);
  const pump = new T3.Mesh(new T3.CylinderGeometry(0.02, 0.02, 0.16, 8), gold);
  pump.rotation.x = Math.PI / 2;
  pump.position.z = -0.24;
  g.add(tank, nozzle, grip, pump);
  return g;
}
// Build the campus once and keep it; every match reuses it.
function buildWorld() {
  const scene = new T3.Scene(),
    B = campus(),
    L = looks();
  scene.background = paint(4, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3aa0f0');
    g.addColorStop(0.6, '#9fdcff');
    g.addColorStop(1, '#fff2c9');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  scene.fog = new T3.Fog('#cfeeff', 55, 130);
  scene.add(new T3.HemisphereLight('#dff3ff', '#8a6a4a', 1.5));
  const sun = new T3.DirectionalLight('#fff1d6', 2.2);
  sun.position.set(-18, 30, 12);
  if (!IS_TOUCH) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 32, bottom: -32, near: 1, far: 90 });
    sun.shadow.bias = -0.0006;
  }
  scene.add(sun);
  const ground = new T3.Mesh(new T3.PlaneGeometry(74, 50), toon('#fff', groundTex()));
  ground.material.map.wrapS = ground.material.map.wrapT = T3.ClampToEdgeWrapping;
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const edges = [];
  for (const b of B) {
    const look = L[b.look] || L.cycles;
    const m = boxMesh(b, look);
    m.castShadow = m.receiveShadow = look !== L.hidden;
    scene.add(m);
    if (look === L.hidden) continue;
    // dark edges, all in one line mesh
    const e = new T3.EdgesGeometry(m.geometry),
      a = e.attributes.position;
    for (let i = 0; i < a.count; i++) edges.push(a.getX(i) + m.position.x, a.getY(i) + m.position.y, a.getZ(i) + m.position.z);
  }
  const eg = new T3.BufferGeometry();
  eg.setAttribute('position', new T3.Float32BufferAttribute(edges, 3));
  scene.add(new T3.LineSegments(eg, new T3.LineBasicMaterial({ color: '#17122b', transparent: true, opacity: 0.55 })));
  // signs
  // Real places of Takshashila Parisar, DAVV: the RNT and J.C. Bose hostels (near IT Park Square) at the west end,
  // IIPS at the east end, Indian Coffee House to the north, the auditorium to the south. Turned so that the real
  // south (hostels) is west here, and squeezed: the real walk from the hostels to IIPS is about 500 m.
  scene.add(sign('J.C. BOSE HOSTEL', 'DAVV · Khandwa Road', [-28.95, 7, -7.5], '+x', 7.5)); // really just west of RNT
  scene.add(sign('RNT BOYS HOSTEL', 'DAVV · IT Park Square', [-28.95, 7, 7.5], '+x', 7.5));
  scene.add(sign('IIPS · DAVV', 'Takshashila Parisar, Khandwa Road', [28.95, 6.6, 0], '-x', 9, '#1f5fb5'));
  scene.add(sign('GULAL GROOVE', 'IIPS ka Holi fest', [28.95, 3.4, 0], '-x', 5.5, '#ff3d8b'));
  scene.add(sign('INDIAN COFFEE HOUSE', 'Takshashila Parisar', [0, 3.6, -16.95], '+z', 7, '#2f8f4e'));
  scene.add(sign('KHIDKI WALI TABLE', 'aaj Holi tay karegi kiski', [0, 1.85, -16.25], '+z', 3.2, '#7b2cbf'));
  scene.add(sign('DAVV AUDITORIUM', 'Takshashila Parisar', [0, 4.6, 17.95], '-z', 6, '#7a3b2e'));
  scene.add(sign('TAKSHASHILA BUS STOP', '8:10 wali yahin utarti hai', [21, 2.2, -23.95], '+z', 4, '#1f5fb5'));
  for (const s of [-1, 1]) scene.add(sign('BABOOL KA PED', '', [0.6 * s, 2.3, 0], s > 0 ? '+x' : '-x', 1.5, '#5a3a1e'));
  // the real campus map at each team's end, with a star where that team really comes from
  scene.add(board('RNT Hostel', [-24, 2.9, -23.96], '+z'));
  scene.add(board('IIPS', [24, 2.9, 23.96], '-z'));
  // the babool tree: a round trunk that forks (its box stays the collider), and a crown high above the fight, wide and
  // flat like an umbrella, with little yellow flowers
  const bark = toon('#4a3220');
  for (const [h, r0, r1, y, tx, tz] of [[5, 0.42, 0.58, 2.95, 0, 0], [3, 0.18, 0.3, 5.3, 0.5, 0.3], [3, 0.18, 0.3, 5.3, -0.5, -0.25]]) {
    const t = new T3.Mesh(new T3.CylinderGeometry(r0, r1, h, 9), bark);
    t.position.set(tx * 2, y, tz * 2);
    t.rotation.set(tz, 0, -tx);
    t.castShadow = true;
    scene.add(t);
  }
  const leaf = toon('#5d8f2f');
  for (const [x, y, z, r] of [[0, 6.4, 0, 3.6], [2.2, 6.1, 1.2, 2.4], [-2.1, 6.2, -1.1, 2.5], [0.6, 6.9, -1.8, 2.2]]) {
    const s = new T3.Mesh(new T3.IcosahedronGeometry(r, 1), leaf);
    s.position.set(x, y, z);
    s.scale.set(1.15, 0.42, 1.15);
    s.castShadow = true;
    scene.add(s);
  }
  const flowers = new T3.InstancedMesh(new T3.SphereGeometry(0.12, 5, 4), toon('#ffd21f'), 60),
    at = new T3.Matrix4();
  for (let i = 0; i < 60; i++) {
    const a = i * 2.4,
      e = ((i * 7) % 60) / 60 - 0.15; // spread over the top of the crown
    flowers.setMatrixAt(i, at.makeTranslation(Math.cos(e) * Math.cos(a) * 4.1, 6.4 + Math.sin(e) * 1.55, Math.cos(e) * Math.sin(a) * 4.1));
  }
  scene.add(flowers);
  // heaps of gulal on the platform, and kites in the sky
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU,
      heap = new T3.Mesh(new T3.ConeGeometry(0.28, 0.25, 10), toon(SPLASH[i]));
    heap.position.set(Math.cos(a) * 2.1, 0.57, Math.sin(a) * 2.1);
    scene.add(heap);
  }
  for (let i = 0; i < 7; i++) {
    const kite = new T3.Mesh(new T3.PlaneGeometry(1.4, 1.4), new T3.MeshBasicMaterial({ color: SPLASH[i % 6], side: T3.DoubleSide }));
    kite.position.set(-30 + i * 10, 24 + (i % 3) * 4, -30 + (i % 2) * 60);
    kite.rotation.set(0.3, i, Math.PI / 4);
    scene.add(kite);
  }
  return { scene, B, nav: new Nav(B), sun };
}
// Models for the bus and scooters, set on their hidden boxes.
function placeModels(world, M) {
  for (const b of world.B) {
    const cx = (b.x0 + b.x1) / 2,
      cz = (b.z0 + b.z1) / 2;
    if (b.look === 'bus' && M.bus) {
      const m = fitModel(M.bus.scene.clone(), b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0, true);
      m.position.set(cx, 0, cz);
      world.scene.add(m);
    }
    if (b.look === 'scooty' && M.vespa)
      for (const dz of [-0.75, 0.75]) {
        const m = fitModel(M.vespa.scene.clone(), b.x1 - b.x0, 1.15, 0.7, false);
        m.position.set(cx, 0, cz + dz);
        world.scene.add(m);
      }
  }
}
// Scale and turn a model so it fills a w x h x d box standing on the ground. long: its long side runs along z.
function fitModel(m, w, h, d, long) {
  m.traverse((o) => {
    if (o.isMesh) {
      if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals(); // the bus comes without them: it would light black
      o.castShadow = !IS_TOUCH;
      o.material = toon(o.material.color || '#fff', o.material.map || null);
    }
  });
  const box = new T3.Box3().setFromObject(m),
    s = box.getSize(new T3.Vector3());
  const along = s.x >= s.z; // which way the model's long side points
  if (along === long) m.rotation.y = Math.PI / 2;
  const wrap = new T3.Group();
  wrap.add(m);
  const b2 = new T3.Box3().setFromObject(wrap),
    s2 = b2.getSize(new T3.Vector3());
  const k = Math.min(w / s2.x, h / s2.y, d / s2.z);
  wrap.scale.setScalar(k);
  const b3 = new T3.Box3().setFromObject(wrap),
    c3 = b3.getCenter(new T3.Vector3());
  m.position.x -= c3.x / k;
  m.position.z -= c3.z / k;
  m.position.y -= b3.min.y / k;
  return wrap;
}

// ---------- people ----------
// Upper body (spine and arms) and lower body (hips and legs) play different clips: run with the legs, aim with the arms.
const UPPER = /spine|neck|head|clavicle|arm|hand|thumb|index|middle|ring|pinky/;
function halfClip(clip, upper) {
  const c = clip.clone();
  c.tracks = c.tracks.filter((t) => UPPER.test(t.name.split('.')[0]) === upper);
  return c;
}
// The 3D person for one fighter: model, animation, pichkari, and Holi colour that grows as josh drops.
class Look {
  constructor(scene, f, M, clips) {
    this.f = f;
    this.root = T3.SkeletonUtils.clone(M[HERO[f.hero].model].scene);
    this.mats = [];
    this.root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = !IS_TOUCH;
      o.frustumCulled = false; // skinned meshes move outside their rest bounds
      const a = o.material,
        m = new T3.MeshToonMaterial({
          map: a.map,
          color: a.color.clone(),
          gradientMap: GRAD,
          transparent: a.transparent,
          alphaTest: a.alphaTest,
          side: a.side,
          depthWrite: a.depthWrite,
        });
      m.base = a.color.clone();
      o.material = m;
      this.mats.push(m);
    });
    this.splash = new T3.Color(TEAM[1 - f.team].col);
    this.mixer = new T3.AnimationMixer(this.root);
    const act = (clip, once) => {
      const a = this.mixer.clipAction(clip);
      if (once) {
        a.setLoop(T3.LoopOnce, 1);
        a.clampWhenFinished = true;
      }
      a.enabled = true;
      a.setEffectiveWeight(0);
      a.play();
      return a;
    };
    this.low = { idle: act(clips.idle.l), run: act(clips.run.l), jump: act(clips.jump.l) };
    this.up = { aim: act(clips.aim.u), shoot: act(clips.shoot.u), reload: act(clips.reload.u) };
    this.fall = act(clips.fall.f, true);
    this.w = {};
    this.gun = pichkari(TEAM[f.team].col);
    this.gun.position.set(-0.17, 1.33, 0.44); // the model faces +z, so its right hand is at -x
    this.root.add(this.gun);
    this.spine = this.root.getObjectByName('spine_03');
    this.dead = false;
    this.tint = -1;
    scene.add(this.root);
  }
  // Pose for this frame. s: speed on the ground, air: in the air.
  update(dt, s, air) {
    const f = this.f,
      want = {};
    if (!f.alive) {
      if (!this.dead) {
        this.dead = true;
        this.fall.reset().play();
        this.fall.setEffectiveWeight(1);
      }
    } else if (this.dead) {
      this.dead = false;
      this.fall.setEffectiveWeight(0);
    }
    const live = this.dead ? 0 : 1;
    want.idle = live * (air ? 0 : s < 1.2 ? 1 : 0);
    want.run = live * (air ? 0 : s < 1.2 ? 0 : 1);
    want.jump = live * (air ? 1 : 0);
    want.reload = live * (f.reloading ? 1 : 0);
    want.shoot = live * (!f.reloading && f.firing ? 1 : 0);
    want.aim = live - want.reload - want.shoot;
    this.low.run.timeScale = clamp(s / 4.5, 0.6, 1.6);
    for (const [k, a] of [...Object.entries(this.low), ...Object.entries(this.up)]) {
      this.w[k] = lerp(this.w[k] ?? 0, want[k], 1 - Math.exp(-dt * 14));
      a.setEffectiveWeight(this.w[k]);
    }
    this.mixer.update(dt);
    this.root.position.copy(f.at);
    this.root.rotation.y = f.yaw + Math.PI;
    this.gun.visible = !this.dead;
    this.gun.rotation.x = -f.pitch;
    // look up and down by bending the upper spine around the body's right-hand axis
    if (this.spine && !this.dead) {
      this.root.updateMatrixWorld(true);
      const pq = this.spine.parent.getWorldQuaternion(new T3.Quaternion()),
        right = new T3.Vector3(1, 0, 0).applyQuaternion(this.root.quaternion),
        q = new T3.Quaternion().setFromAxisAngle(right, -f.pitch * 0.85);
      this.spine.quaternion.premultiply(pq.clone().invert().multiply(q).multiply(pq));
    }
    // Holi colour: more colour the less josh is left
    const t = Math.round((f.alive ? 1 - f.hp / FP.HP : 1) * 20) / 20;
    if (t !== this.tint) {
      this.tint = t;
      for (const m of this.mats) m.color.copy(m.base).lerp(this.splash, t * 0.7);
    }
  }
  remove() {
    this.root.removeFromParent();
    this.mixer.stopAllAction();
  }
}

// ---------- effects ----------
// Water streams, colour splats on walls, droplets, the warden's ring and the bus. Pools, so nothing is made mid-fight.
class Effects {
  constructor(scene) {
    this.scene = scene;
    this.streams = Array.from({ length: 24 }, () => {
      const m = new T3.Mesh(new T3.CylinderGeometry(0.018, 0.03, 1, 6, 1, true), new T3.MeshBasicMaterial({ transparent: true }));
      m.visible = false;
      scene.add(m);
      return { m, t: 0 };
    });
    this.splats = Array.from({ length: 140 }, () => {
      const m = new T3.Mesh(
        new T3.CircleGeometry(1, 10),
        new T3.MeshBasicMaterial({ transparent: true, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }),
      );
      m.visible = false;
      scene.add(m);
      return m;
    });
    this.si = 0;
    this.drops = new T3.InstancedMesh(new T3.BoxGeometry(0.06, 0.06, 0.06), new T3.MeshBasicMaterial(), 160);
    this.drops.instanceMatrix.setUsage(T3.DynamicDrawUsage);
    this.drops.frustumCulled = false;
    this.dropData = Array.from({ length: 160 }, () => ({ life: 0, p: new T3.Vector3(), v: new T3.Vector3() }));
    this.di = 0;
    const hide = new T3.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < 160; i++) {
      this.drops.setMatrixAt(i, hide);
      this.drops.setColorAt(i, new T3.Color('#fff'));
    }
    scene.add(this.drops);
    this.rings = [];
    this.buses = [];
  }
  stream(a, b, col) {
    const s = this.streams.find((s) => s.t <= 0) || this.streams[0],
      len = a.distanceTo(b);
    s.t = 0.09;
    s.m.visible = true;
    s.m.material.color.set(col);
    s.m.material.opacity = 0.85;
    s.m.position.copy(a).lerp(b, 0.5);
    s.m.scale.set(1, len, 1);
    s.m.quaternion.setFromUnitVectors(new T3.Vector3(0, 1, 0), new T3.Vector3().subVectors(b, a).normalize());
  }
  splat(p, n, col, r = 0.3) {
    const m = this.splats[this.si++ % this.splats.length];
    m.visible = true;
    m.material.color.set(col);
    m.scale.setScalar(r * (0.7 + Math.random() * 0.6));
    m.position.set(p.x + n[0] * 0.02, p.y + n[1] * 0.02, p.z + n[2] * 0.02);
    m.lookAt(p.x + n[0], p.y + n[1], p.z + n[2]);
    m.rotateZ(Math.random() * TAU);
  }
  burst(p, col, n = 8, speed = 3) {
    const c = new T3.Color(col);
    for (let i = 0; i < n; i++) {
      const k = this.di++ % 160,
        d = this.dropData[k];
      d.life = 0.5 + Math.random() * 0.3;
      d.p.copy(p);
      d.v.set((Math.random() - 0.5) * speed, Math.random() * speed, (Math.random() - 0.5) * speed);
      this.drops.setColorAt(k, c);
    }
    this.drops.instanceColor.needsUpdate = true;
  }
  ring(p, col) {
    const m = new T3.Mesh(new T3.RingGeometry(0.8, 1.1, 40), new T3.MeshBasicMaterial({ color: col, transparent: true, side: T3.DoubleSide }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(p.x, p.y + 0.1, p.z);
    this.scene.add(m);
    this.rings.push({ m, t: 0 });
  }
  bus(model, x, z, dx, dz) {
    const m = model.clone();
    m.position.set(x, 0, z);
    m.rotation.y = Math.atan2(dx, dz);
    this.scene.add(m);
    this.buses.push({ m, x, z, dx, dz, t: 0 });
  }
  step(dt) {
    for (const s of this.streams)
      if (s.t > 0) {
        s.t -= dt;
        s.m.material.opacity = Math.max(0, s.t / 0.09) * 0.85;
        if (s.t <= 0) s.m.visible = false;
      }
    const mx = new T3.Matrix4(),
      hide = new T3.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < 160; i++) {
      const d = this.dropData[i];
      if (d.life <= 0) continue;
      d.life -= dt;
      d.v.y -= 12 * dt;
      d.p.addScaledVector(d.v, dt);
      if (d.p.y < 0.03) d.p.y = 0.03;
      this.drops.setMatrixAt(i, d.life > 0 ? mx.makeTranslation(d.p.x, d.p.y, d.p.z) : hide);
    }
    this.drops.instanceMatrix.needsUpdate = true;
    for (const r of this.rings) {
      r.t += dt;
      r.m.scale.setScalar(1 + r.t * 26);
      r.m.material.opacity = Math.max(0, 1 - r.t / 0.6);
    }
    this.rings = this.rings.filter((r) => (r.t < 0.6 ? true : (r.m.removeFromParent(), false)));
    for (const b of this.buses) {
      b.t += dt;
      b.m.position.set(b.x + b.dx * BUS.SPEED * b.t, 0, b.z + b.dz * BUS.SPEED * b.t);
    }
    this.buses = this.buses.filter((b) => (b.t < BUS.TIME ? true : (b.m.removeFromParent(), false)));
  }
  clear() {
    for (const s of this.streams) (s.t = 0), (s.m.visible = false);
    for (const m of this.splats) m.visible = false;
    for (const d of this.dropData) d.life = 0;
    for (const r of this.rings) r.m.removeFromParent();
    for (const b of this.buses) b.m.removeFromParent();
    this.rings = [];
    this.buses = [];
  }
}
// The day scholar's ultimate: a college bus that runs straight through everything.
const BUS = { SPEED: 30, TIME: 1.8, BACK: 5, HALF_W: 1.9, HALF_L: 5.2, DMG: 90 }; // fast and wide: a slow bus never hits

// ---------- small helpers ----------
const fwdOf = (yaw, pitch = 0) =>
  new T3.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)); // from a to b, shortest way
const turnTo = (a, b, max) => a + clamp(angDiff(a, b), -max, max);
const eyeOf = (f) => new T3.Vector3(f.at.x, f.at.y + FP.EYE, f.at.z);
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const num = (v, lo, hi) => (Number.isFinite(+v) ? clamp(+v, lo, hi) : null); // a number from the network, or null

// ---------- bots ----------
// Runs on the host only. Thinks 10 times a second (who can I see, where do I go), and steers, aims and shoots every tick.
class Brain {
  constructor(g, f) {
    Object.assign(this, { g, f, s: BOT[g.diff], path: [], think: Math.random() * 0.1, target: null, seen: false });
    Object.assign(this, { react: 0, last: null, lastT: -99, strafe: 1, strafeT: 0, err: [0, 0], head: false });
    Object.assign(this, { stuck: 0, from: [f.at.x, f.at.z], repath: 0, roamT: 0 });
  }
  reset() {
    this.path = [];
    this.target = null;
    this.seen = false;
  }
  // -> what the bot does this tick: wished direction, jump, fire
  update(dt, can) {
    const f = this.f,
      g = this.g,
      out = { wx: 0, wz: 0, jump: false, fire: false };
    if (!f.alive) return this.reset(), out;
    this.think -= dt;
    this.repath -= dt;
    if (this.think <= 0) {
      this.think = 0.1;
      this.look();
    }
    if (!can) return out;
    const t = this.target;
    if (t && this.seen && t.alive) {
      const eye = eyeOf(f),
        dx = t.at.x - eye.x,
        dz = t.at.z - eye.z,
        dy = t.at.y + (this.head ? 1.6 : 1.1) - eye.y,
        dist = Math.hypot(dx, dz),
        yawT = Math.atan2(-dx, -dz) + this.err[0],
        pitchT = Math.atan2(dy, dist) + this.err[1];
      f.yaw = turnTo(f.yaw, yawT, this.s.turn * dt);
      f.pitch = clamp(f.pitch + clamp(pitchT - f.pitch, -this.s.turn * dt, this.s.turn * dt), -1.4, 1.4);
      const fade = Math.exp(-dt * 1.4);
      this.err[0] *= fade;
      this.err[1] *= fade;
      this.react -= dt;
      out.fire = this.react <= 0 && Math.abs(angDiff(f.yaw, yawT)) < 0.08 && Math.abs(f.pitch - pitchT) < 0.08;
      // dodge from side to side, and keep a fighting distance
      this.strafeT -= dt;
      if (this.strafeT <= 0) {
        this.strafe = Math.random() < 0.75 ? -this.strafe : this.strafe;
        this.strafeT = 0.45 + Math.random() * 0.9;
      }
      const fw = fwdOf(f.yaw),
        rx = Math.cos(f.yaw),
        rz = -Math.sin(f.yaw),
        go = dist > 22 ? 1 : dist < 7 ? -0.7 : 0;
      out.wx = rx * this.strafe * 0.85 + fw.x * go;
      out.wz = rz * this.strafe * 0.85 + fw.z * go;
      const nx = f.at.x + out.wx * 0.9,
        nz = f.at.z + out.wz * 0.9;
      if (!g.nav.ok[g.nav.cell(nx, nz)]) this.strafe = -this.strafe; // about to hit something: dodge the other way
      out.jump = g.diff === 2 && Math.random() < dt * 0.4;
    } else if (this.path.length) {
      const [px, pz] = this.path[0],
        dx = px - f.at.x,
        dz = pz - f.at.z,
        d = Math.hypot(dx, dz);
      if (d < 0.7) this.path.shift();
      else {
        out.wx = dx / d;
        out.wz = dz / d;
        f.yaw = turnTo(f.yaw, Math.atan2(-dx, -dz), 4 * dt);
        f.pitch *= Math.exp(-dt * 4);
      }
      // stuck on a corner: hop and find another way
      this.stuck += dt;
      if (this.stuck > 1.2) {
        const moved = Math.hypot(f.at.x - this.from[0], f.at.z - this.from[1]);
        if (moved < 0.5) {
          out.jump = true;
          this.repath = 0;
          this.path = [];
        }
        this.stuck = 0;
        this.from = [f.at.x, f.at.z];
      }
    }
    return out;
  }
  // What can I see, where should I go, and is it time for a power?
  look() {
    const f = this.f,
      g = this.g,
      eye = eyeOf(f),
      fw = fwdOf(f.yaw);
    let best = null,
      bd = 1e9;
    for (const e of g.F) {
      if (e.team === f.team || !e.alive) continue;
      const dx = e.at.x - f.at.x,
        dz = e.at.z - f.at.z,
        d = Math.hypot(dx, dz);
      if (d > this.s.see) continue;
      const facing = (dx * fw.x + dz * fw.z) / (d || 1),
        hurt = f.hurtBy === e && g.clock - f.hurtT < 1.5;
      if (facing < 0.3 && d > 5 && !hurt) continue; // behind me
      if (!clearLine(g.B, eye, new T3.Vector3(e.at.x, e.at.y + 1.2, e.at.z))) continue;
      if (d < bd) [bd, best] = [d, e];
    }
    if (best) {
      if (best !== this.target || !this.seen) {
        this.react = this.s.react * (0.8 + Math.random() * 0.5);
        this.err = [(Math.random() - 0.5) * this.s.err * 6, (Math.random() - 0.5) * this.s.err * 3];
        this.head = Math.random() < [0.05, 0.12, 0.3][g.diff];
      }
      this.target = best;
      this.seen = true;
      this.last = [best.at.x, best.at.z];
      this.lastT = g.clock;
      this.path = [];
    } else {
      this.seen = false;
      if (!this.path.length || this.repath <= 0) {
        const shown = g.F.find((e) => e.team !== f.team && e.alive && e.reveal > 0);
        const to =
          this.last && g.clock - this.lastT < 5
            ? this.last
            : shown
              ? [shown.at.x, shown.at.z]
              : ROAM[Math.floor(Math.random() * ROAM.length)];
        if (this.last && g.clock - this.lastT >= 5) this.last = null;
        this.path = g.nav.path(f.at.x, f.at.z, to[0], to[1]);
        this.repath = 5;
      }
    }
    if (!this.seen && f.mag < 8) g.reload(f);
    if (g.state !== 'play' || f.stun > 0) return;
    // powers
    if (f.hero === 'mridul' && f.cdE <= 0 && f.hp < 55) g.useE(f);
    if (f.hero === 'shreyas' && f.cdE <= 0 && this.seen && (f.hp < 40 || bd > 18)) g.useE(f);
    if (f.ult >= FP.ULT && this.seen) {
      if (f.hero === 'mridul' && bd < 12) g.useQ(f);
      if (f.hero === 'shreyas' && bd > 6 && bd < 34) {
        f.yaw = Math.atan2(-(this.target.at.x - f.at.x), -(this.target.at.z - f.at.z));
        g.useQ(f);
      }
    }
  }
}

// ---------- the match ----------
// Touch buttons, in page pixels: [kind, x, y, radius]. Players can drag them elsewhere on the arrange page.
const BTN0 = [
  ['fire', 1128, 548, 70],
  ['jump', 1218, 418, 44],
  ['q', 1012, 452, 46],
  ['e', 1004, 612, 46],
  ['reload', 1220, 650, 36],
];
const BTN = BTN0.map((b) => [...b]);
const PAD = { fire: ['SQUIRT'], jump: ['KOOD', '#2f8cff'], q: ['ULTI!', '#ff7a1a'], e: ['POWER', '#22a3a3'], reload: ['BHARO', '#8d88a6'] };
// One touch button; ready false greys it, with a dark wedge for the part (frac) still to wait.
function padButton(c, [kind, x, y, r], col, { ready = true, frac = 0, held = false, label = PAD[kind][0] } = {}) {
  c.save();
  c.globalAlpha = held ? 0.95 : 0.7;
  S(c, ell(x, y, r), ready ? col : '#6b6480', 3, 0);
  if (!ready) {
    c.fillStyle = 'rgba(23,18,43,0.55)';
    c.beginPath();
    c.moveTo(x, y);
    c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * frac);
    c.fill();
  }
  txt(c, label, x, y + 8, kind === 'fire' ? 26 : 19, { font: '"Baloo 2"', weight: 800, stroke: 4 });
  c.restore();
}
const padAt = (x, y) => BTN.find(([, bx, by, r]) => Math.hypot(x - bx, y - by) < r + 12);
// Phone ammo sits just above the fire button, or below it when that is dragged to the top.
const ammoAt = () => [BTN[0][1], BTN[0][2] > 170 ? BTN[0][2] - 108 : BTN[0][2] + 122];
// The arrange page (main.js shows it from the setup page): drag buttons around; kept on this device.
const Arrange = {
  drag: null,
  load() {
    const saved = store.get('buttons', {});
    BTN.forEach((b, i) => {
      const p = saved?.[b[0]],
        r = b[3];
      [b[1], b[2]] = Array.isArray(p) && p.every(Number.isFinite) ? [clamp(p[0], r, W - r), clamp(p[1], r, H - r)] : BTN0[i].slice(1, 3);
    });
  },
  save() {
    store.set('buttons', Object.fromEntries(BTN.map(([k, x, y]) => [k, [Math.round(x), Math.round(y)]])));
  },
  reset() {
    BTN.forEach((b, i) => ([b[1], b[2]] = BTN0[i].slice(1, 3)));
  },
  down(x, y) {
    const b = padAt(x, y);
    this.drag = b && { b, dx: b[1] - x, dy: b[2] - y };
  },
  move(x, y) {
    const d = this.drag;
    if (!d) return;
    d.b[1] = clamp(x + d.dx, d.b[3], W - d.b[3]);
    d.b[2] = clamp(y + d.dy, d.b[3], H - d.b[3]);
  },
  draw(c, team) {
    c.fillStyle = '#3b3352';
    c.fillRect(0, 0, W, H);
    txt(c, 'yahan angootha: chalo', 200, H - 112, 22, { font: '"Baloo 2"', weight: 800, stroke: 4 });
    S(c, box(24, H - 84, 330, 60, 12), 'rgba(255,251,233,0.35)', 3, 0); // where the josh bar sits
    const [ax, ay] = ammoAt();
    txt(c, `${FP.MAG} / ${FP.MAG}`, ax, ay + 44, 36, { font: '"Baloo 2"', weight: 800, stroke: 6 });
    for (const b of BTN) padButton(c, b, PAD[b[0]][1] || TEAM[team].col, { held: this.drag?.b === b });
  },
};
Arrange.load();
// Gyro aiming: view turn per phone turn, and the turn speed (degrees a second) below which it is just hand shake.
const GYRO = { SENS: 1.4, DEAD: 1 };
class FpsGame {
  // Loads the models and builds the campus once; later matches reuse it.
  static load() {
    FpsGame.loading ||= (async () => {
      const loader = new T3.GLTFLoader(),
        get = (n) => loader.loadAsync(asset(`assets/models/${n}.glb`)).catch(() => null);
      const [hosteller, dayscholar, anims, bus, vespa] = await Promise.all(
        ['hosteller', 'dayscholar', 'anims', 'bus', 'vespa'].map(get),
      );
      if (!hosteller || !dayscholar || !anims) throw new Error('models missing');
      const clips = {};
      for (const c of anims.animations) clips[c.name] = { u: halfClip(c, true), l: halfClip(c, false), f: c };
      const canvas = document.createElement('canvas');
      canvas.id = 'gl';
      canvas.style.display = 'none';
      document.body.insertBefore(canvas, stage); // behind the stage, not in it: the stage clips to 16:9 and phones are wider
      const renderer = new T3.WebGLRenderer({ canvas, antialias: !IS_TOUCH, powerPreference: 'high-performance' }),
        gl = renderer.getContext(),
        name = gl.getParameter(gl.RENDERER), // Chrome hides the chip's name behind "WebKit WebGL"; Firefox does not
        dbg = /webkit webgl/i.test(name) && gl.getExtension('WEBGL_debug_renderer_info'),
        // No graphics chip (old laptops, lab PCs, test machines): the CPU draws every pixel, so draw fewer, no shadows
        soft = /swiftshader|llvmpipe|software|basic render/i.test(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : name);
      renderer.shadowMap.enabled = !IS_TOUCH && !soft;
      renderer.shadowMap.type = T3.PCFShadowMap;
      const world = buildWorld();
      placeModels(world, { bus, vespa });
      const busModel = bus
        ? fitModel(bus.scene.clone(), 2.6, 3.1, 10, true)
        : new T3.Mesh(new T3.BoxGeometry(2.6, 3.1, 10), toon('#ffd21f'));
      return { M: { hosteller, dayscholar }, clips, canvas, renderer, soft, world, busModel, fx: new Effects(world.scene) };
    })();
    return FpsGame.loading;
  }
  // fps: { mode: 1 or 2 (1v1, 2v2), team: 0 or 1 (P1's side), diff: 0..2 (bots), names }. me: our player number online.
  // names: a typed name for each player number; '' keeps the character's own name.
  constructor({ me = null, fps: o }) {
    this.me = me;
    this.online = me !== null;
    this.host = !this.online || me === 0;
    const humans = this.online ? Net.n : 1;
    this.mode = humans > 2 || o.mode === 2 ? 2 : 1;
    this.diff = clamp(o.diff | 0, 0, 2);
    o.team = clamp(o.team | 0, 0, 1); // from the network: keep it 0 or 1
    const teams = this.mode === 2 ? [0, 1, 0, 1] : [0, 1];
    this.F = teams.map((team, i) => {
      const k = teams.slice(0, i).filter((t) => t === team).length,
        [x, z] = SPAWNS[team][k];
      return {
        i,
        team,
        hero: TEAM[team].hero,
        name: TEAM[team].names[k],
        human: null,
        body: { p: new T3.Vector3(x, 0, z), v: new T3.Vector3(), on: true, dash: 0 },
        at: new T3.Vector3(x, 0, z),
        yaw: team ? Math.PI / 2 : -Math.PI / 2,
        pitch: 0,
        hp: FP.HP,
        alive: true,
        deadT: 0,
        safe: 0,
        mag: FP.MAG,
        reload: 0,
        reloading: false,
        fireT: 0,
        firing: false,
        ult: 0,
        cdE: 0,
        stun: 0,
        reveal: 0,
        heal: 0,
        kos: 0,
        deaths: 0,
        buf: [],
        spd: 0,
        air: false,
        hurtBy: null,
        hurtT: -9,
        lastHit: -9,
        brain: null,
        look: null,
      };
    });
    for (let p = 0; p < humans; p++) {
      const team = p % 2 === 0 ? o.team | 0 : 1 - (o.team | 0),
        f = this.F.find((f) => f.team === team && f.human === null);
      if (f) {
        f.human = p;
        f.name = cleanName(Array.isArray(o.names) ? o.names[p] : '') || f.name; // names may come from the network
      }
    }
    this.mine = this.F.find((f) => f.human === (me ?? 0));
    Object.assign(this, { state: 'load', stT: 0, t: 0, clock: 0, score: [0, 0], winner: null, done: false });
    Object.assign(this, { out: [], sendT: 0, feed: [], banner: null, hitT: 0, hurtFx: [], buses: [], kick: 0 });
    Object.assign(this, { deadAt: 0, killer: null, ready: false, fail: false, locked: false, offs: [], touches: new Map() });
    this.input = { keys: new Set(), trigger: false, joy: [0, 0], jump: false, e: false, q: false, r: false };
    this.v3 = new T3.Vector3();
    this.listen();
    FpsGame.load().then(
      (res) => this.begin(res),
      () => (this.fail = true),
    );
  }
  begin(res) {
    if (game !== this) return; // left before the models were ready
    this.res = res;
    this.B = res.world.B;
    this.nav = res.world.nav;
    this.fx = res.fx;
    this.fx.clear();
    this.cam = new T3.PerspectiveCamera(68, W / H, 0.05, 220);
    res.world.scene.add(this.cam);
    this.view = pichkari(TEAM[this.mine.team].col);
    const hand = new T3.Mesh(new T3.SphereGeometry(0.055, 10, 8), toon(this.mine.team ? '#b8805a' : '#a66f4b'));
    hand.scale.set(1, 0.8, 1.3);
    hand.position.set(0, -0.08, -0.05);
    this.view.add(hand);
    this.view.scale.setScalar(0.72);
    this.view.rotation.y = Math.PI; // the pichkari's nozzle is its +z; the camera looks down -z
    this.cam.add(this.view);
    for (const f of this.F) {
      if (f !== this.mine) f.look = new Look(res.world.scene, f, res.M, res.clips);
      if (this.host && f.human === null) f.brain = new Brain(this, f);
    }
    this.ready = true;
    this.state = 'intro';
    this.stT = 0;
    res.canvas.style.display = 'block';
  }
  // Called by main.js when the match is left for any reason.
  stop() {
    for (const off of this.offs) off();
    this.offs = [];
    if (document.pointerLockElement) document.exitPointerLock();
    stage.style.boxShadow = '';
    if (!this.res) return;
    this.res.canvas.style.display = 'none';
    for (const f of this.F) f.look?.remove();
    this.cam.removeFromParent();
    this.fx.clear();
  }
  resume() {
    if (!IS_TOUCH) this.lock();
  }
  lock() {
    try {
      const p = cv.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch {}
  }
  // ---------- every tick (1/120 s) ----------
  step(dt) {
    this.clock += dt;
    if (!this.ready) return;
    this.stT += dt;
    if (this.host) this.rules(dt);
    else if (this.state === 'end' && this.stT > 4.5) this.done = true;
    this.control(dt);
    for (const f of this.F) {
      f.fireT -= dt;
      if (f.reload > 0 && (f.reload -= dt) <= 0) {
        f.mag = FP.MAG;
        f.reloading = false;
      }
      f.cdE = Math.max(0, f.cdE - dt);
      if (f.brain) this.bot(f, dt);
      else if (f === this.mine) f.at.copy(f.body.p);
      else {
        this.follow(f, dt);
        // a friend far away is shooting: show their water, it cannot hurt anyone here
        if (f.firing && f.alive && f.fireT <= 0) {
          f.fireT = FP.FIRE;
          this.shoot(f, true);
        }
      }
    }
    this.hitT = Math.max(0, this.hitT - dt);
    this.kick *= Math.exp(-dt * 14);
    this.fx.step(dt);
    if (this.online) this.net(dt);
  }
  // Host only: the clock, timers, respawns and buses.
  rules(dt) {
    if (this.state === 'intro' && this.stT > 4.5) {
      this.state = 'play';
      this.stT = 0;
      Snd.play('go', 0.7);
    } else if (this.state === 'play') {
      this.t += dt;
      const win = FP.GOAL[this.mode],
        [a, b] = this.score;
      if (a >= win || b >= win || this.t >= FP.TIME) this.emit({ e: 'end', w: a > b ? 0 : b > a ? 1 : -1 });
    } else if (this.state === 'end' && this.stT > 4.5) this.done = true;
    for (const f of this.F) {
      f.safe = Math.max(0, f.safe - dt);
      f.stun = Math.max(0, f.stun - dt);
      f.reveal = Math.max(0, f.reveal - dt);
      if (f.heal > 0) {
        f.heal -= dt;
        if (f.alive) f.hp = Math.min(FP.HP, f.hp + 12 * dt); // Maggi: 30 josh over 2.5 s (at 40, hostellers won 3 bot matches in 4)
      }
      if (this.state === 'play' && f.alive) f.ult = Math.min(FP.ULT, f.ult + 0.7 * dt);
      if (!f.alive && (f.deadT += dt) >= FP.RESPAWN && this.state === 'play') this.respawn(f);
    }
    for (const b of this.buses) {
      b.t += dt;
      const x = b.x + b.dx * BUS.SPEED * b.t,
        z = b.z + b.dz * BUS.SPEED * b.t;
      for (const f of this.F) {
        if (f.team === b.by.team || !f.alive || b.hit.has(f) || f.at.y > 3) continue;
        const rx = f.at.x - x,
          rz = f.at.z - z,
          along = rx * b.dx + rz * b.dz,
          side = rx * -b.dz + rz * b.dx;
        if (Math.abs(along) > BUS.HALF_L || Math.abs(side) > BUS.HALF_W + FP.R) continue;
        b.hit.add(f);
        const s = side < 0 ? -1 : 1;
        this.emit({ e: 'push', id: f.i, vx: r2(b.dx * 9 - b.dz * s * 7), vz: r2(b.dz * 9 + b.dx * s * 7) });
        this.damage(f, b.by, BUS.DMG, false);
      }
    }
    this.buses = this.buses.filter((b) => b.t < BUS.TIME);
  }
  // My own body: keys or touch stick, jump, shoot, powers.
  control(dt) {
    if (this.mine.brain) return; // tests: a bot plays for you
    const f = this.mine,
      I = this.input,
      can = f.alive && this.state === 'play' && f.stun <= 0;
    let wx = 0,
      wz = 0;
    if (can) {
      const k = (c) => (I.keys.has(c) ? 1 : 0);
      let fw = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown') - I.joy[1],
        st = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft') + I.joy[0];
      const len = Math.hypot(fw, st);
      if (len > 1) (fw /= len), (st /= len);
      const s = Math.sin(f.yaw),
        c = Math.cos(f.yaw);
      wx = -s * fw + c * st;
      wz = -c * fw - s * st;
    }
    moveBody(this.B, f.body, wx, wz, FP.SPEED, can && I.jump, dt);
    I.jump = false;
    f.air = !f.body.on;
    f.spd = Math.hypot(f.body.v.x, f.body.v.z);
    if (I.r) this.reload(f);
    if (I.e && can) this.useE(f);
    if (I.q && can) this.useQ(f);
    I.r = I.e = I.q = false;
    this.fire(f, can && (I.trigger || (IS_TOUCH && this.onFoe())));
  }
  bot(f, dt) {
    const can = f.alive && this.state === 'play' && f.stun <= 0,
      c = f.brain.update(dt, can);
    moveBody(this.B, f.body, c.wx, c.wz, FP.SPEED, c.jump, dt);
    f.at.copy(f.body.p);
    f.air = !f.body.on;
    f.spd = Math.hypot(f.body.v.x, f.body.v.z);
    this.fire(f, can && c.fire);
  }
  // Glide a far-away player between the last two positions heard, 0.1 s behind, so they move smoothly.
  follow(f, dt) {
    const B = f.buf;
    if (!B.length) return;
    const rt = performance.now() / 1000 - 0.1;
    while (B.length > 2 && B[1].t <= rt) B.shift();
    const a = B[0],
      b = B[1],
      k = b && rt > a.t ? clamp((rt - a.t) / (b.t - a.t || 1), 0, 1) : 0,
      x = b ? lerp(a.x, b.x, k) : a.x,
      z = b ? lerp(a.z, b.z, k) : a.z;
    f.spd = lerp(f.spd, Math.hypot(x - f.at.x, z - f.at.z) / dt, 0.1);
    f.at.set(x, b ? lerp(a.y, b.y, k) : a.y, z);
    f.yaw = b ? a.yaw + angDiff(a.yaw, b.yaw) * k : a.yaw;
    f.pitch = b ? lerp(a.pitch, b.pitch, k) : a.pitch;
  }
  // A position heard from the network. Numbers from outside are checked and kept inside the campus.
  sample(f, m) {
    const x = num(m[0], -36, 36),
      y = num(m[1], 0, 12),
      z = num(m[2], -24, 24),
      yaw = num(m[3], -1e4, 1e4),
      pitch = num(m[4], -1.5, 1.5);
    if ([x, y, z, yaw, pitch].includes(null)) return;
    f.buf.push({ t: performance.now() / 1000, x, y, z, yaw, pitch });
    if (f.buf.length > 40) f.buf.shift();
  }
  // ---------- shooting ----------
  fire(f, want) {
    f.firing = false;
    if (!want || f.reload > 0) return;
    if (f.mag <= 0) return this.reload(f);
    f.firing = true;
    if (f.fireT > 0) return;
    f.fireT = FP.FIRE;
    f.mag--;
    this.shoot(f, false);
    if (f.mag === 0) this.reload(f);
  }
  reload(f) {
    if (f.reload > 0 || f.mag === FP.MAG) return;
    f.reload = FP.RELOAD;
    f.reloading = true;
    if (f === this.mine) {
      const a = Snd.play('pour', 0.35, 1.8);
      if (a) setTimeout(() => a.pause(), 1100);
    }
  }
  muzzle(f) {
    const fw = fwdOf(f.yaw, f.pitch),
      rx = Math.cos(f.yaw),
      rz = -Math.sin(f.yaw);
    if (f === this.mine) {
      const e = eyeOf(f);
      return e.addScaledVector(fw, 0.55).add(new T3.Vector3(rx * 0.17, -0.15, rz * 0.17));
    }
    return new T3.Vector3(f.at.x + rx * 0.17, f.at.y + 1.35, f.at.z + rz * 0.17).addScaledVector(fw, 0.65);
  }
  // One squirt. Judged here, against what this screen shows. show: a far player's shot, only for looks.
  shoot(f, show) {
    const air = f.air ? 0.03 : 0,
      sp = (0.004 + 0.02 * Math.min(1, f.spd / FP.SPEED) + air) * (f.brain ? this.bots().spread : 1) + (show ? 0.015 : 0),
      d = fwdOf(f.yaw + (Math.random() - 0.5) * 2 * sp, f.pitch + (Math.random() - 0.5) * 2 * sp),
      o = eyeOf(f),
      w = castWorld(this.B, o, d, FP.RANGE);
    let t = w ? w.t : FP.RANGE,
      hit = null;
    if (!show)
      for (const e of this.F) {
        if (e === f || !e.alive || e.team === f.team) continue;
        const h = castPerson(o, d, e.at, t);
        if (h) [t, hit] = [h.t, { e, head: h.head }];
      }
    const end = o.clone().addScaledVector(d, t),
      col = TEAM[f.team].col;
    this.fx.stream(this.muzzle(f), end, col);
    if (hit) this.fx.burst(end, col, 7);
    else if (w) this.fx.splat(end, w.n, col, 0.22);
    const dist = f.at.distanceTo(this.mine.at);
    if (f === this.mine) {
      Snd.play('squirt', 0.3, 0.92 + Math.random() * 0.16);
      this.kick = 1;
    } else if (dist < 30) Snd.play('squirt', 0.22 * (1 - dist / 30), 0.85 + Math.random() * 0.2);
    if (!hit) return;
    const dmg = Math.round((hit.head ? FP.HEAD : FP.BODY) * (t > 25 ? lerp(1, 0.6, Math.min(1, (t - 25) / 35)) : 1));
    if (f === this.mine) {
      this.hitT = 0.18;
      this.hitHead = hit.head;
      Snd.play('slap', 0.3, hit.head ? 2.3 : 1.7);
    }
    if (this.host) this.damage(hit.e, f, dmg, hit.head);
    else Net.game({ t: 'hit', v: hit.e.i, d: dmg, h: hit.head ? 1 : 0 });
  }
  // Is my crosshair on someone from the other team? (Phones fire by themselves then.)
  onFoe() {
    const f = this.mine,
      o = eyeOf(f),
      d = fwdOf(f.yaw, f.pitch),
      w = castWorld(this.B, o, d, 45),
      t = w ? w.t : 45;
    return this.F.some((e) => e.team !== f.team && e.alive && castPerson(o, d, e.at, t));
  }
  bots() {
    return BOT[this.diff];
  }
  // ---------- host: josh, KOs, powers ----------
  damage(v, by, d, head) {
    if (!v.alive || v.safe > 0 || v.team === by.team || this.state !== 'play' || !(d > 0)) return;
    v.hp -= d;
    by.ult = Math.min(FP.ULT, by.ult + d * 0.3);
    this.emit({ e: 'hurt', v: v.i, by: by.i, d });
    if (v.hp > 0) return;
    v.hp = 0;
    by.kos++;
    v.deaths++;
    this.score[by.team]++;
    by.ult = Math.min(FP.ULT, by.ult + 30);
    this.emit({ e: 'ko', v: v.i, by: by.i, h: head ? 1 : 0 });
  }
  // Back at your own side, as far as possible from the nearest enemy.
  respawn(f) {
    let best = SPAWNS[f.team][0],
      bd = -1;
    for (const s of SPAWNS[f.team]) {
      const d = Math.min(99, ...this.F.filter((e) => e.team !== f.team && e.alive).map((e) => Math.hypot(e.at.x - s[0], e.at.z - s[1])));
      if (d > bd) [bd, best] = [d, s];
    }
    this.emit({ e: 'spawn', id: f.i, x: best[0], z: best[1], yaw: r3(f.team ? Math.PI / 2 : -Math.PI / 2) });
  }
  useE(f) {
    if (f.cdE > 0 || !f.alive || f.stun > 0 || this.state !== 'play') return;
    f.cdE = HERO[f.hero].e.cd;
    if (f.hero === 'shreyas' && (f === this.mine || f.brain)) {
      const v = f.body.v,
        s = Math.hypot(v.x, v.z),
        fw = fwdOf(f.yaw),
        dx = s > 1 ? v.x / s : fw.x,
        dz = s > 1 ? v.z / s : fw.z;
      v.x = dx * 19;
      v.z = dz * 19;
      f.body.dash = 0.24;
    }
    if (!this.host) return Net.game({ t: 'ab', w: 'e' });
    if (f.hero === 'mridul') f.heal = 2.5;
    else f.safe = Math.max(f.safe, 0.3); // the dash is too quick to hit: Shreyas's answer to Maggi in a duel
    this.emit({ e: 'power', by: f.i });
  }
  useQ(f) {
    if (f.ult < FP.ULT || !f.alive || f.stun > 0 || this.state !== 'play') return;
    if (this.host) return this.ultimate(f, f.yaw);
    f.ult = 0;
    Net.game({ t: 'ab', w: 'q', yaw: r3(f.yaw) });
  }
  ultimate(f, yaw) {
    f.ult = 0;
    if (f.hero === 'mridul') {
      const hit = this.F.filter((e) => e.team !== f.team && e.alive && e.at.distanceTo(f.at) < 14);
      for (const e of hit) {
        e.stun = 2;
        e.reveal = 4.5;
      }
      this.emit({ e: 'warden', by: f.i, hit: hit.map((e) => e.i) });
    } else {
      const dx = -Math.sin(yaw),
        dz = -Math.cos(yaw),
        x = f.at.x - dx * BUS.BACK,
        z = f.at.z - dz * BUS.BACK;
      this.buses.push({ x, z, dx, dz, t: 0, by: f, hit: new Set() });
      this.emit({ e: 'bus', by: f.i, x: r2(x), z: r2(z), dx: r3(dx), dz: r3(dz) });
    }
  }
  // Something happened: show it here, and (online, host) tell everyone with the next update.
  emit(e) {
    this.apply(e);
    if (this.online && this.host) this.out.push(e);
  }
  // Runs on every screen for every event, host and guests alike.
  apply(e) {
    const F = this.F,
      me = this.mine,
      by = F[e.by];
    if (e.e === 'hurt' && F[e.v]) {
      const v = F[e.v];
      v.hurtBy = by;
      v.hurtT = this.clock;
      if (v === me && by) {
        this.hurtFx.push({ a: Math.atan2(by.at.x - me.at.x, by.at.z - me.at.z), col: TEAM[by.team].col, t: 0.7 });
        Snd.play('splash', 0.5, 0.9 + Math.random() * 0.2);
      }
      this.fx.burst(new T3.Vector3(v.at.x, v.at.y + 1.2, v.at.z), by ? TEAM[by.team].col : '#fff', 5, 2);
    } else if (e.e === 'ko' && F[e.v] && by) {
      const v = F[e.v];
      v.alive = false;
      v.hp = 0;
      v.deadT = 0;
      v.heal = 0;
      this.feed.unshift({ by, v, head: !!e.h, t: 5 });
      this.feed.length = Math.min(this.feed.length, 4);
      this.fx.burst(new T3.Vector3(v.at.x, v.at.y + 1, v.at.z), TEAM[by.team].col, 24, 5);
      if (by === me) {
        this.banner = { s: e.h ? 'SAR PE RANG!' : 'RANG DIYA!', col: TEAM[me.team].col, t: 1.3 };
        Snd.play('boing', 0.6, 1.2);
        if (Math.random() < 0.3) Snd.say('nana-patekar-laugh');
      }
      if (v === me) {
        this.deadAt = this.clock;
        this.killer = by;
        Snd.play('slidewhistle', 0.4, 1.3);
        if (Math.random() < 0.35) Snd.say(Math.random() < 0.5 ? 'abe-sale' : 'kehna-kya-chahte-ho');
      }
    } else if (e.e === 'spawn' && F[e.id]) {
      const f = F[e.id],
        x = num(e.x, -36, 36) ?? 0,
        z = num(e.z, -24, 24) ?? 0;
      Object.assign(f, { alive: true, hp: FP.HP, safe: FP.SAFE, deadT: 0, heal: 0, stun: 0, mag: FP.MAG, reload: 0, reloading: false });
      f.at.set(x, 0, z);
      f.buf = [{ t: performance.now() / 1000, x, y: 0, z, yaw: +e.yaw || 0, pitch: 0 }];
      if (f === me || f.brain) {
        f.body.p.set(x, 0, z);
        f.body.v.set(0, 0, 0);
        f.yaw = +e.yaw || 0;
        f.pitch = 0;
        f.brain?.reset();
      }
    } else if (e.e === 'power' && by) {
      const p = new T3.Vector3(by.at.x, by.at.y + 1.9, by.at.z);
      if (by.hero === 'mridul') {
        this.fx.burst(p, '#ffd21f', 14, 2);
        if (by === me) this.banner = { s: 'MAGGI BAN GAYI!', col: '#ffd21f', t: 1.1 };
        Snd.play('clink', 0.5);
      } else {
        this.fx.burst(new T3.Vector3(by.at.x, by.at.y + 0.6, by.at.z), '#fff', 10, 3);
        Snd.play('whoosh', 0.5, 1.3);
      }
    } else if (e.e === 'warden' && by) {
      this.fx.ring(by.at, TEAM[by.team].col);
      Snd.play('whistle', 0.9);
      const hit = Array.isArray(e.hit) ? e.hit.map((i) => F[i]).filter(Boolean) : [];
      for (const v of hit) (v.stun = Math.max(v.stun, 2)), (v.reveal = Math.max(v.reveal, 4.5));
      if (hit.includes(me)) this.banner = { s: 'WARDEN AA GAYA!', col: '#e8262c', t: 2 };
      else if (by === me) this.banner = { s: hit.length ? `WARDEN NE ${hit.length} PAKDE!` : 'WARDEN AAYA, KOI NAHI MILA', col: TEAM[me.team].col, t: 1.6 };
    } else if (e.e === 'bus' && by) {
      const x = num(e.x, -60, 60),
        z = num(e.z, -60, 60),
        dx = num(e.dx, -1, 1),
        dz = num(e.dz, -1, 1);
      if ([x, z, dx, dz].includes(null)) return;
      this.fx.bus(this.res.busModel, x, z, dx, dz);
      Snd.play('horn', 0.9);
      if (by.team !== me.team) this.busWarn = { x, z, dx, dz, t: BUS.TIME };
    } else if (e.e === 'push' && F[e.id]) {
      const f = F[e.id];
      if (f === me || f.brain) {
        f.body.v.x += num(e.vx, -30, 30) ?? 0;
        f.body.v.z += num(e.vz, -30, 30) ?? 0;
        f.body.v.y = 6;
        f.body.on = false;
        f.body.dash = 0.3;
      }
    } else if (e.e === 'end') {
      this.state = 'end';
      this.stT = 0;
      this.winner = e.w === 0 || e.w === 1 ? e.w : -1;
      Snd.play('time', 0.8);
    }
  }
  // ---------- network ----------
  net(dt) {
    if ((this.sendT -= dt) > 0) return;
    this.sendT = FP.SEND;
    const m = this.mine;
    if (!this.host) {
      Net.shout({ t: 'm', at: [r2(m.at.x), r2(m.at.y), r2(m.at.z), r3(m.yaw), r3(m.pitch)], f: m.firing ? 1 : 0, r: m.reloading ? 1 : 0, a: m.air ? 1 : 0 });
      return;
    }
    const flags = (f) =>
      (f.alive ? 1 : 0) | (f.stun > 0 ? 2 : 0) | (f.reveal > 0 ? 4 : 0) | (f.firing ? 8 : 0) | (f.reloading ? 16 : 0) | (f.heal > 0 ? 32 : 0) | (f.safe > 0 ? 64 : 0);
    Net.game({
      t: 's',
      T: r2(this.t),
      st: this.state,
      sc: this.score,
      w: this.winner,
      P: this.F.map((f) => [r2(f.at.x), r2(f.at.y), r2(f.at.z), r3(f.yaw), r3(f.pitch), Math.ceil(f.hp), flags(f), Math.floor(f.ult), f.kos, f.deaths, f.air ? 1 : 0]),
      ev: this.out.splice(0),
    });
  }
  // A message from another player (online only). from: their player number.
  hear(from, m) {
    if (!this.ready || !m || typeof m !== 'object') return;
    const f = this.F.find((q) => q.human === from);
    if (m.t === 'm') {
      if (!f || f === this.mine || f.brain || !Array.isArray(m.at)) return;
      this.sample(f, m.at);
      f.firing = !!m.f;
      f.reloading = !!m.r;
      f.air = !!m.a;
    } else if (m.t === 'hit' && this.host && f) {
      const v = this.F[m.v | 0];
      if (!v || !f.alive || f.stun > 0 || this.clock - f.lastHit < 0.08) return; // faster than a pichkari can fire
      f.lastHit = this.clock;
      this.damage(v, f, num(m.d, 0, FP.HEAD) ?? 0, !!m.h);
    } else if (m.t === 'ab' && this.host && f && f.alive && f.stun <= 0 && this.state === 'play') {
      if (m.w === 'e' && f.cdE <= 1) {
        f.cdE = HERO[f.hero].e.cd;
        if (f.hero === 'mridul') f.heal = 2.5;
        else f.safe = Math.max(f.safe, 0.3);
        this.emit({ e: 'power', by: f.i });
      } else if (m.w === 'q' && f.ult >= FP.ULT - 1) this.ultimate(f, num(m.yaw, -1e4, 1e4) ?? f.yaw);
    } else if (m.t === 's' && !this.host && from === 0) this.snapshot(m);
  }
  // Guests: the host's picture of the match, 20 times a second.
  snapshot(m) {
    if (!Array.isArray(m.P)) return;
    if (['intro', 'play', 'end'].includes(m.st) && m.st !== this.state) {
      if (m.st === 'play' && this.state === 'intro') Snd.play('go', 0.7);
      this.state = m.st;
      this.stT = 0;
    }
    this.t = num(m.T, 0, 1e4) ?? this.t;
    if (Array.isArray(m.sc)) this.score = [m.sc[0] | 0, m.sc[1] | 0];
    if (m.w === 0 || m.w === 1 || m.w === -1) this.winner = m.w;
    m.P.forEach((a, i) => {
      const f = this.F[i];
      if (!f || !Array.isArray(a)) return;
      const fl = a[6] | 0;
      if (f !== this.mine && (f.human === null || f.human === 0)) {
        this.sample(f, a);
        f.firing = !!(fl & 8);
        f.reloading = !!(fl & 16);
        f.air = !!a[10];
      }
      f.hp = num(a[5], 0, FP.HP) ?? f.hp;
      f.alive = !!(fl & 1);
      f.stun = fl & 2 ? 1 : 0;
      f.reveal = fl & 4 ? 1 : 0;
      f.heal = fl & 32 ? 1 : 0;
      f.safe = fl & 64 ? 1 : 0;
      f.ult = num(a[7], 0, FP.ULT) ?? 0;
      f.kos = a[8] | 0;
      f.deaths = a[9] | 0;
    });
    if (Array.isArray(m.ev)) for (const e of m.ev) if (e && typeof e === 'object') this.apply(e);
  }
  pack() {
    return null; // this game sends its own messages (net)
  }
  // A friend left: a bot takes over their fighter where it stands.
  drop(player) {
    const f = this.F.find((q) => q.human === player);
    if (!f) return;
    f.human = null;
    if (this.host && this.ready) {
      f.body.p.copy(f.at);
      f.body.v.set(0, 0, 0);
      f.brain = new Brain(this, f);
    }
  }
  results() {
    const w = this.winner ?? -1,
      list = [...this.F]
        .sort((a, b) => (b.team === w) - (a.team === w) || b.kos - a.kos || a.deaths - b.deaths)
        .map((f) => ({
          player: f.human,
          name: `${f.name} (${f.human === null ? 'bot' : `P${f.human + 1}`})`,
          tag: `${f.human === null ? '' : `P${f.human + 1} `}${f.name}`,
          col: TEAM[f.team].col,
          score: f.kos,
          label: `${f.kos} rang · ${f.deaths} range`,
        }));
    list.title = w < 0 ? 'Barabar! Table aadhi-aadhi' : `${TEAM[w].name} jeet gaye!`;
    return list;
  }
  // ---------- input ----------
  // Keys, the mouse (locked to the page while playing) and fingers. stop() removes every listener again.
  on(target, type, fn) {
    target.addEventListener(type, fn);
    this.offs.push(() => target.removeEventListener(type, fn));
  }
  listen() {
    const I = this.input,
      KEYS = 'KeyW KeyA KeyS KeyD ArrowUp ArrowDown ArrowLeft ArrowRight Space KeyR KeyE KeyQ ShiftLeft ShiftRight Tab',
      live = () => scene === 'play' && game === this && !paused;
    this.on(window, 'keydown', (e) => {
      if (!live() || !KEYS.includes(e.code)) return;
      e.preventDefault();
      if (e.repeat) return;
      I.keys.add(e.code);
      if (e.code === 'Space') I.jump = true;
      if (e.code === 'KeyR') I.r = true;
      if (e.code === 'KeyE' || e.code.startsWith('Shift')) I.e = true;
      if (e.code === 'KeyQ') I.q = true;
    });
    this.on(window, 'keyup', (e) => I.keys.delete(e.code));
    this.on(window, 'blur', () => {
      I.keys.clear();
      I.trigger = false;
    });
    if (!IS_TOUCH) {
      this.on(cv, 'mousedown', (e) => {
        if (!live()) return;
        if (document.pointerLockElement !== cv) return this.lock();
        if (e.button === 0) I.trigger = true;
      });
      this.on(window, 'mouseup', (e) => e.button === 0 && (I.trigger = false));
      this.on(document, 'mousemove', (e) => {
        if (document.pointerLockElement === cv && live())
          this.look(clamp(e.movementX, -250, 250) * 0.0022, clamp(e.movementY, -250, 250) * 0.0022);
      });
      // Esc frees the mouse: offline that pauses the match, online the pause page says it goes on
      this.on(document, 'pointerlockchange', () => {
        this.locked = document.pointerLockElement === cv;
        if (this.locked) return;
        I.trigger = false;
        I.keys.clear();
        if (live() && this.state !== 'end') pause(true);
      });
      return;
    }
    // Phone: left thumb walks (a stick appears where it lands), right thumb drags to look, buttons on the right.
    const pt = (e) => {
      const r = cv.getBoundingClientRect();
      return [(e.clientX - r.left) / stage.s, (e.clientY - r.top) / stage.s];
    };
    this.on(window, 'pointerdown', (e) => {
      if (!live() || e.pointerType === 'mouse' || (e.target !== cv && e.target !== this.res?.canvas)) return;
      const [x, y] = pt(e),
        b = padAt(x, y);
      let kind = b ? b[0] : x < W * 0.42 && y > 120 ? 'stick' : 'look';
      if (kind === 'stick' && [...this.touches.values()].some((t) => t.kind === 'stick')) kind = 'look';
      this.touches.set(e.pointerId, { kind, x0: x, y0: y, x, y });
      if (kind === 'fire') I.trigger = true;
      else if (kind === 'jump') I.jump = true;
      else if (kind === 'reload') I.r = true;
      else if (kind === 'e') I.e = true;
      else if (kind === 'q') I.q = true;
    });
    this.on(window, 'pointermove', (e) => {
      const t = this.touches.get(e.pointerId);
      if (!t || !live()) return;
      const [x, y] = pt(e);
      if (t.kind === 'stick') {
        const dx = x - t.x0,
          dy = y - t.y0,
          d = Math.hypot(dx, dy),
          k = Math.min(1, d / 70) / (d || 1);
        I.joy = [dx * k, dy * k];
      } else if (t.kind === 'look' || t.kind === 'fire') this.look((x - t.x) * 0.0065, (y - t.y) * 0.0065);
      t.x = x;
      t.y = y;
    });
    const up = (e) => {
      const t = this.touches.get(e.pointerId);
      if (!t) return;
      this.touches.delete(e.pointerId);
      if (t.kind === 'stick') I.joy = [0, 0];
      if (t.kind === 'fire') I.trigger = false;
    };
    this.on(window, 'pointerup', up);
    this.on(window, 'pointercancel', up);
    // Gyro: turning the phone turns your view. rotationRate is in degrees a second around the phone's own axes, alpha
    // around x and beta around y (the spec's naming; MDN still describes an older one). Held sideways, x points up (yaw)
    // and y sideways (pitch); both flip when the phone is turned the other way round.
    if (!store.get('gyro', true)) return;
    let t0 = 0;
    this.on(window, 'devicemotion', (e) => {
      const r = e.rotationRate,
        dt = t0 ? Math.min(0.1, (e.timeStamp - t0) / 1000) : 0;
      t0 = e.timeStamp;
      if (!r || !dt || !live()) return;
      const a = screen.orientation?.angle ?? window.orientation ?? 90,
        s = a === 270 || a === -90 ? -1 : 1,
        k = (Math.PI / 180) * dt * GYRO.SENS,
        still = (v) => (Math.abs(v || 0) < GYRO.DEAD ? 0 : v); // a phone lying still still reads a little
      this.look(-s * still(r.alpha) * k, s * still(r.beta) * k);
    });
  }
  look(dx, dy) {
    const f = this.mine;
    if (!f.alive || this.state === 'end') return;
    f.yaw -= dx;
    f.pitch = clamp(f.pitch - dy, -1.45, 1.45);
  }
  // ---------- drawing ----------
  // 3D world on the WebGL canvas underneath, then the comic overlay on the page canvas above it.
  draw(c) {
    const now = performance.now() / 1000,
      dt = Math.min(0.1, now - (this.lastDraw || now));
    this.lastDraw = now;
    c.clearRect(0, 0, W, H);
    if (!this.ready) return this.loading(c);
    this.render(dt);
    this.veil = '';
    this.hud(c, dt);
    if (this.veil !== this.veilOn) stage.style.boxShadow = (this.veilOn = this.veil) && `0 0 0 3000px ${this.veil}`;
  }
  // A wash over the whole picture. The page canvas is only 16:9, so on a wider screen the stage's shadow covers the rest of the 3D.
  wash(c, col, a) {
    c.save();
    c.globalAlpha = a;
    c.fillStyle = col;
    c.fillRect(0, 0, W, H);
    c.restore();
    this.veil = `color-mix(in srgb, ${col} ${a * 100}%, transparent)`;
  }
  loading(c) {
    c.fillStyle = '#17122b';
    c.fillRect(0, 0, W, H);
    txt(c, this.fail ? 'Campus nahi khula' : 'Campus khul raha hai...', W / 2, H / 2, 64);
    if (this.fail)
      txt(c, 'Is browser mein 3D (WebGL) band hai. Chrome mein kholo, ya Pause dabake wapas jao.', W / 2, H / 2 + 60, 26, {
        font: '"Baloo 2"',
        weight: 800,
        stroke: 0,
      });
  }
  render(dt) {
    const R = this.res,
      k = Math.min(stage.k, R.soft ? 0.6 : IS_TOUCH ? 1.1 : 1.6),
      // the 3D fills the whole screen, also where it is wider (phones) or taller than the 16:9 stage; vw, vh in stage units
      vw = Math.max(W, innerWidth / stage.s),
      vh = Math.max(H, innerHeight / stage.s),
      w = Math.round(vw * k),
      h = Math.round(vh * k),
      f = this.mine,
      cam = this.cam;
    if (this.sized !== `${w} ${h} ${vw}`) {
      this.sized = `${w} ${h} ${vw}`;
      R.renderer.setSize(w, h, false);
      Object.assign(R.canvas.style, { width: `${innerWidth}px`, height: `${innerHeight}px` });
      cam.aspect = vw / vh;
      cam.fov = (Math.atan(Math.tan((34 * Math.PI) / 180) * (vh / H)) * 360) / Math.PI; // the 16:9 middle sees what it always did
      cam.updateProjectionMatrix();
    }
    for (const o of this.F)
      if (o.look) {
        o.look.update(dt, o.spd, o.air);
        o.look.root.visible = !(o.alive && o.safe > 0 && Math.floor(this.clock * 12) % 2);
      }
    if (f.alive) {
      this.bob = (this.bob || 0) + dt * (f.air ? 0 : f.spd) * 1.5;
      const sway = Math.min(1, f.spd / 4),
        shake = f.stun > 0 ? Math.sin(this.clock * 50) * 0.01 : 0;
      cam.position.set(f.at.x, f.at.y + FP.EYE + Math.sin(this.bob * 2) * 0.03 * sway, f.at.z);
      cam.rotation.set(f.pitch + this.kick * 0.012 + shake, f.yaw, shake, 'YXZ');
      this.reloadT = lerp(this.reloadT || 0, f.reloading ? 1 : 0, 1 - Math.exp(-dt * 12));
      this.view.visible = true;
      this.view.position.set(
        0.19 + Math.cos(this.bob) * 0.012 * sway,
        -0.2 - Math.abs(Math.sin(this.bob)) * 0.014 * sway - this.reloadT * 0.12,
        -0.46 + this.kick * 0.05,
      );
      this.view.rotation.set(-this.reloadT * 0.8 + this.kick * 0.07, Math.PI, 0);
    } else {
      // knocked out: the camera floats up behind you and watches who did it
      const t = Math.min(1, (this.clock - this.deadAt) / 1.2),
        by = this.killer && this.killer.alive ? this.killer : f;
      cam.position.set(f.at.x, f.at.y + 1.6 + t * 3.4, f.at.z).addScaledVector(fwdOf(f.yaw), -3 * t);
      cam.lookAt(by.at.x, by.at.y + 1, by.at.z);
      this.view.visible = false;
    }
    R.renderer.render(R.world.scene, cam);
  }
  // Where a point in the world is on the page, or null if it is behind the camera.
  onScreen(x, y, z) {
    const v = this.v3.set(x, y, z);
    if (v.clone().applyMatrix4(this.cam.matrixWorldInverse).z > -0.1) return null;
    v.project(this.cam);
    return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H];
  }
  hud(c, dt) {
    const f = this.mine,
      mine = TEAM[f.team],
      play = this.state === 'play',
      bold = (s, x, y, size, o = {}) => txt(c, s, x, y, size, { font: '"Baloo 2"', weight: 800, ...o });
    // team mates' names, and enemies the warden has caught, above their heads
    for (const o of this.F) {
      if (o === f || !o.alive) continue;
      const ally = o.team === f.team;
      if (!ally && !(o.reveal > 0)) continue;
      const p = this.onScreen(o.at.x, o.at.y + 2.15, o.at.z);
      if (!p) continue;
      if (ally) bold(o.human === null ? `${o.name} (bot)` : o.name, p[0], p[1], 22, { fill: TEAM[o.team].col, stroke: 5 });
      else {
        const d = path((q) => {
          q.moveTo(p[0], p[1] - 16);
          q.lineTo(p[0] + 13, p[1]);
          q.lineTo(p[0], p[1] + 16);
          q.lineTo(p[0] - 13, p[1]);
          q.closePath();
        });
        S(c, d, Math.floor(this.clock * 6) % 2 ? '#ffe01b' : TEAM[o.team].col, 3, 0);
      }
    }
    // where the hits came from: a coloured arc around the middle
    this.hurtFx = this.hurtFx.filter((h) => (h.t -= dt) > 0);
    for (const h of this.hurtFx) {
      const a = h.a - (Math.PI - f.yaw); // 0 = straight ahead
      c.save();
      c.globalAlpha = Math.min(1, h.t / 0.3);
      c.strokeStyle = h.col;
      c.lineWidth = 14;
      c.lineCap = 'round';
      c.beginPath();
      c.arc(W / 2, H / 2, 120, -Math.PI / 2 - a - 0.35, -Math.PI / 2 - a + 0.35);
      c.stroke();
      c.restore();
    }
    if (f.alive) this.crosshair(c);
    // the bus is coming for you
    if (this.busWarn && (this.busWarn.t -= dt) > 0 && f.alive) {
      const b = this.busWarn,
        side = Math.abs((f.at.x - b.x) * -b.dz + (f.at.z - b.z) * b.dx);
      if (side < 6 && Math.floor(this.clock * 8) % 2) caption(c, 'BUS AA RAHI HAI! HATO!', W / 2, 170, { size: 34, fill: '#e8262c', col: '#fff', align: 'center' });
    }
    // top: score and clock
    const win = FP.GOAL[this.mode],
      left = Math.max(0, FP.TIME - this.t),
      clock = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
    S(c, box(W / 2 - 230, 10, 460, 62, 12), '#fffbe9', 3, 0);
    S(c, box(W / 2 - 226, 14, 170, 54, 10), TEAM[0].col, 0, 0);
    S(c, box(W / 2 + 56, 14, 170, 54, 10), TEAM[1].col, 0, 0);
    bold(String(this.score[0]), W / 2 - 92, 58, 44, { stroke: 7 });
    bold(String(this.score[1]), W / 2 + 92, 58, 44, { stroke: 7 });
    bold('HOSTEL', W / 2 - 172, 48, 20, { stroke: 4 });
    bold('DAY SCH.', W / 2 + 166, 48, 20, { stroke: 4 });
    bold(clock, W / 2, 47, 30, { stroke: 0, fill: left < 30 ? '#e8262c' : INK });
    bold(`${win} pe jeet`, W / 2, 65, 14, { stroke: 0, fill: '#6b6480' });
    // kill feed
    this.feed = this.feed.filter((k) => (k.t -= dt) > 0);
    this.feed.forEach((k, i) => {
      const s = `${k.by.name} ne ${k.v.name} ko rang diya${k.head ? ' (sar pe!)' : ''}`;
      c.save();
      c.globalAlpha = Math.min(1, k.t);
      caption(c, s, W - 16, 86 + i * 46, { size: 20, fill: TEAM[k.by.team].col, col: '#fff', align: 'right' });
      c.restore();
    });
    if (f.alive) this.meters(c, f, mine);
    if (IS_TOUCH && play) this.buttons(c, f);
    // big word in the middle
    if (this.banner && (this.banner.t -= dt) > 0) {
      const b = this.banner,
        pop = 1 + Math.max(0, b.t - 1) * 0.6;
      c.save();
      c.translate(W / 2, 250);
      c.scale(pop, pop);
      txt(c, b.s, 0, 0, 64, { fill: b.col });
      c.restore();
    }
    if (f.stun > 0 && f.alive) {
      this.wash(c, '#28283c', 0.35);
      bold('WARDEN NE PAKDA! hil nahi sakte', W / 2, 460, 34, { stroke: 6 });
    }
    if (!f.alive && this.state !== 'end') this.dead(c, f);
    if (this.input.keys.has('Tab') || this.state === 'end') this.board(c);
    if (this.state === 'intro') this.intro(c);
    if (this.state === 'end') this.ending(c);
    if (!IS_TOUCH && !this.locked && this.state !== 'end' && !paused) {
      c.fillStyle = 'rgba(23,18,43,0.55)';
      c.fillRect(0, H - 150, W, 96);
      bold('Click karo aur khelo', W / 2, H - 100, 40, { stroke: 7 });
      bold('WASD chalo · Mouse nishana · Click pichkari · Space kood · R bharo · E power · Q ultimate · Tab score', W / 2, H - 66, 20, {
        stroke: 0,
        fill: '#ffe01b',
      });
    }
  }
  crosshair(c) {
    const f = this.mine,
      g = 8 + 22 * Math.min(1, f.spd / FP.SPEED) + (f.air ? 14 : 0) + this.kick * 6,
      x = W / 2,
      y = H / 2,
      lines = (col, lw) => {
        c.strokeStyle = col;
        c.lineWidth = lw;
        c.lineCap = 'round';
        c.beginPath();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          c.moveTo(x + dx * g, y + dy * g);
          c.lineTo(x + dx * (g + 12), y + dy * (g + 12));
        }
        c.stroke();
      };
    lines(INK, 6);
    lines(this.onFoe() ? '#ffe01b' : '#fff', 3);
    if (this.hitT > 0) {
      c.strokeStyle = this.hitHead ? '#e8262c' : '#fff';
      c.lineWidth = 4;
      c.beginPath();
      for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        c.moveTo(x + dx * 8, y + dy * 8);
        c.lineTo(x + dx * 18, y + dy * 18);
      }
      c.stroke();
    }
  }
  // Josh (health), ammo and the two powers.
  meters(c, f, mine) {
    const hero = HERO[f.hero],
      bold = (s, x, y, size, o = {}) => txt(c, s, x, y, size, { font: '"Baloo 2"', weight: 800, ...o }),
      x = 24,
      y = H - 84;
    S(c, box(x, y, 330, 60, 12), '#fffbe9', 3, 0);
    S(c, box(x + 8, y + 26, 314, 26, 8), '#d9d3c4', 0, 0);
    S(c, box(x + 8, y + 26, Math.max(10, 314 * (f.hp / FP.HP)), 26, 8), f.hp < 35 ? '#e8262c' : mine.col, 0, 0);
    bold(`JOSH ${Math.ceil(f.hp)}`, x + 12, y + 22, 20, { align: 'left', stroke: 0, fill: INK });
    bold(`${f.name} · ${mine.name}`, x + 322, y + 22, 16, { align: 'right', stroke: 0, fill: '#6b6480' });
    if (f.heal > 0) bold('+ Maggi', x + 165, y + 47, 20, { stroke: 4, fill: '#ffe01b' });
    // ammo: near the fire button on a phone, bottom right on a computer
    const [ax, ay] = IS_TOUCH ? ammoAt() : [W - 190, H - 84];
    if (!IS_TOUCH) S(c, box(ax, ay, 166, 60, 12), '#fffbe9', 3, 0);
    if (f.reload > 0) {
      bold('bhar rahe...', ax + (IS_TOUCH ? 0 : 83), ay + 40, 24, { stroke: IS_TOUCH ? 5 : 0, fill: IS_TOUCH ? '#fff' : '#2f6fb5' });
    } else bold(`${f.mag} / ${FP.MAG}`, ax + (IS_TOUCH ? 0 : 83), ay + 44, 36, { stroke: IS_TOUCH ? 6 : 0, fill: f.mag < 5 ? '#e8262c' : IS_TOUCH ? '#fff' : INK });
    if (IS_TOUCH) return;
    // powers: E and Q, with a dark wedge for the time left
    const icon = (cx, key, name, ready, frac, col) => {
      S(c, ell(cx, H - 56, 34), ready ? col : '#8d88a6', 3, 0);
      if (!ready && frac > 0) {
        c.fillStyle = 'rgba(23,18,43,0.55)';
        c.beginPath();
        c.moveTo(cx, H - 56);
        c.arc(cx, H - 56, 34, -Math.PI / 2, -Math.PI / 2 + TAU * frac);
        c.fill();
      }
      bold(key, cx, H - 44, 32, { stroke: 6 });
      bold(name, cx, H - 98, 17, { stroke: 4, fill: ready ? '#ffe01b' : '#fff' });
    };
    icon(W / 2 - 70, 'E', hero.e.name, f.cdE <= 0, f.cdE / hero.e.cd, '#2f8cff');
    icon(W / 2 + 70, 'Q', f.ult >= FP.ULT ? hero.q.name : `${Math.floor(f.ult)}%`, f.ult >= FP.ULT, 1 - f.ult / FP.ULT, '#ff7a1a');
  }
  // Phone buttons, and the stick under the left thumb.
  buttons(c, f) {
    const hero = HERO[f.hero],
      held = new Set([...this.touches.values()].map((t) => t.kind));
    for (const b of BTN) {
      const kind = b[0],
        ready = kind === 'e' ? f.cdE <= 0 : kind === 'q' ? f.ult >= FP.ULT : true,
        frac = kind === 'e' ? f.cdE / hero.e.cd : 1 - f.ult / FP.ULT,
        label = kind === 'q' && !ready ? `${Math.floor(f.ult)}%` : PAD[kind][0];
      padButton(c, b, PAD[kind][1] || TEAM[f.team].col, { ready, frac, held: held.has(kind), label });
    }
    const stick = [...this.touches.values()].find((t) => t.kind === 'stick');
    c.save();
    c.globalAlpha = 0.5;
    if (stick) {
      const sx = Math.max(40, stick.x0); // a thumb out at the edge of a long phone is past this canvas: show the stick at its edge
      S(c, ell(sx, stick.y0, 70), 'rgba(255,255,255,0.25)', 3, 0);
      S(c, ell(sx + this.input.joy[0] * 70, stick.y0 + this.input.joy[1] * 70, 30), '#fff', 3, 0);
    } else txt(c, 'yahan angootha: chalo', 200, H - 112, 22, { font: '"Baloo 2"', weight: 800, stroke: 4 }); // above the josh bar
    c.restore();
  }
  dead(c, f) {
    const by = this.killer,
      left = Math.max(0, FP.RESPAWN - (this.clock - this.deadAt));
    this.wash(c, by ? TEAM[by.team].col : '#888', 0.25);
    txt(c, 'RANG GAYE!', W / 2, 300, 96, { fill: by ? TEAM[by.team].col : '#fff' });
    if (by) txt(c, `${by.name} ne rang diya`, W / 2, 360, 34, { font: '"Baloo 2"', weight: 800, stroke: 6 });
    if (this.state === 'play') txt(c, `Wapas ${Math.ceil(left)}...`, W / 2, 420, 30, { font: '"Baloo 2"', weight: 800, stroke: 6, fill: '#ffe01b' });
  }
  // Who has coloured how many: hold Tab, or at the end.
  board(c) {
    const rows = [...this.F].sort((a, b) => a.team - b.team || b.kos - a.kos);
    S(c, box(W / 2 - 300, 120, 600, 70 + rows.length * 50, 14), '#fffbe9', 4, 0);
    txt(c, 'Kisne kitne range', W / 2, 166, 34, { font: '"Baloo 2"', weight: 800, stroke: 0, fill: INK });
    rows.forEach((o, i) => {
      const y = 186 + i * 50;
      S(c, box(W / 2 - 284, y, 568, 42, 10), TEAM[o.team].col, 0, 0);
      const who = o.human === null ? `${o.name} (bot)` : `${o.name} (P${o.human + 1})`;
      txt(c, `${who}${o === this.mine ? ' ← tum' : ''}`, W / 2 - 270, y + 30, 22, { font: '"Baloo 2"', weight: 800, stroke: 4, align: 'left' });
      txt(c, `${o.kos} rang · ${o.deaths} range`, W / 2 + 270, y + 30, 22, { font: '"Baloo 2"', weight: 800, stroke: 4, align: 'right' });
    });
  }
  // The story card before the match.
  intro(c) {
    const f = this.mine,
      hero = HERO[f.hero],
      n = Math.ceil(4.5 - this.stT);
    this.wash(c, INK, 0.7);
    S(c, box(150, 70, 980, 470, 18), '#fffbe9', 5, 0);
    txt(c, 'HOLI HAI!', W / 2, 150, 72, { fill: '#ff3d8b' });
    const lines = [
      'Gulal Groove ka din. Indian Coffee House ki khidki wali table, jahan sardi ki dhoop',
      'aati hai, saal bhar usi ki jo aaj Holi jeetega. RNT hostel wale bolte hain Takshashila',
      'unka ghar hai. IIPS ke day scholars bolte hain: fees toh hum bhi barabar bharte hain.',
    ];
    lines.forEach((s, i) => txt(c, s, W / 2, 210 + i * 34, 25, { font: '"Baloo 2"', weight: 700, stroke: 0, fill: INK }));
    S(c, box(200, 320, 880, 190, 14), TEAM[f.team].col, 3, 0);
    txt(c, `Tum ho ${f.name}`, W / 2, 368, 40, { font: '"Baloo 2"', weight: 800, stroke: 6 });
    txt(c, hero.tag, W / 2, 400, 22, { font: '"Baloo 2"', weight: 700, stroke: 4 });
    const power = { font: '"Baloo 2"', weight: 800, stroke: 4, fill: '#ffe01b', max: 850 };
    txt(c, `E · ${hero.e.name}: ${hero.e.text}`, W / 2, 442, 22, power);
    txt(c, `Q · ${hero.q.name}: ${hero.q.text}`, W / 2, 476, 22, power);
    if (n <= 3 && n > 0) txt(c, String(n), W / 2, 650, 110, { fill: '#ffe01b' });
  }
  ending(c) {
    const w = this.winner,
      s = w === 0 || w === 1 ? `${TEAM[w].name.toUpperCase()} JEET GAYE!` : 'BARABAR!',
      sub = w === 0 || w === 1 ? 'Khidki wali table ab saal bhar unki.' : 'Table aadhi-aadhi. Chai dono taraf.';
    txt(c, s, W / 2, 610, 70, { fill: w === 0 || w === 1 ? TEAM[w].col : '#fff' });
    txt(c, sub, W / 2, 660, 30, { font: '"Baloo 2"', weight: 800, stroke: 6 });
  }
}
