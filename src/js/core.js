// Shared helpers: maths, ink drawing, sound, settings. Classic scripts (no modules) so index.html also opens by double-click.
// The whole game is drawn on a 1280 x 720 page. fit() in main.js stretches that page to the real screen,
// so no other file ever needs to know the real screen size.
const W = 1280,
  H = 720,
  TAU = Math.PI * 2,
  INK = '#17122b';
// Player colours: P1 red, P2 blue, P3 green, P4 yellow. Same order everywhere.
const PCOL = ['#e8262c', '#1769d8', '#12954a', '#f2a100'];
// clamp: keep v between a and b. lerp: the point t (0..1) of the way from a to b. ease: starts fast, ends gently.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
function rng(seed) {
  // Random numbers that repeat: the same seed always gives the same list (the method is called mulberry32).
  // This is why players taking turns, or sitting at different laptops, all get exactly the same course.
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- ink drawing ----------
// Short names for shapes. path(fn) builds any shape, ell an ellipse from its centre, box a rounded rectangle.
const path = (fn) => {
  const p = new Path2D();
  fn(p);
  return p;
};
const ell = (x, y, rx, ry = rx, rot = 0) => path((p) => p.ellipse(x, y, rx, ry, rot, 0, TAU));
const box = (x, y, w, h, r = 8) => path((p) => p.roundRect(x, y, w, h, r));
// One inked comic shape: outline, flat colour, and a crescent of shadow on the right/bottom edge.
function S(c, p, fill, lw = 5, sh = 8) {
  c.lineJoin = c.lineCap = 'round';
  if (lw) {
    c.strokeStyle = INK;
    c.lineWidth = lw * 1.7;
    c.stroke(p);
  }
  c.save();
  c.translate(-lw * 0.1, -lw * 0.1);
  c.fillStyle = fill;
  c.fill(p);
  c.restore();
  if (sh) {
    const s = new Path2D();
    s.rect(-3000, -3000, 6000, 6000);
    s.addPath(p, new DOMMatrix([1, 0, 0, 1, -sh, -sh * 0.6]));
    c.save();
    c.clip(p);
    c.fillStyle = 'rgba(40,10,80,.2)';
    c.fill(s, 'evenodd');
    c.restore();
  }
}
// L: just a line. tube: a thick line with an ink edge, used for arms and legs.
function L(c, p, lw = 4, col = INK) {
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = col;
  c.lineWidth = lw;
  c.stroke(p);
}
function tube(c, p, w, col, lw = 5) {
  L(c, p, w + lw * 1.7, INK);
  L(c, p, w, col);
}
// Comic lettering: a thick ink outline first, then the fill on top.
function txt(c, s, x, y, size, o = {}) {
  c.font = `${o.weight || 400} ${size}px ${o.font || 'Modak'}`;
  c.textAlign = o.align || 'center';
  c.textBaseline = o.base || 'alphabetic';
  c.lineJoin = 'round';
  if (o.stroke !== 0) {
    c.strokeStyle = o.ink || INK;
    c.lineWidth = o.stroke || size * 0.2;
    c.strokeText(s, x, y, o.max); // max: squeeze to this width if longer
  }
  c.fillStyle = o.fill || '#fff';
  c.fillText(s, x, y, o.max);
}
// Draw something once on a hidden canvas and reuse the picture. Backgrounds use this, because redrawing them
// 60 times a second is what makes a canvas game slow.
const layer = (w, h, fn) => {
  const k = document.createElement('canvas');
  k.width = w;
  k.height = h;
  fn(k.getContext('2d'));
  return k;
};

// ---------- files ----------
const asset = (p) => (window.FILES ? window.FILES[p] : p); // build.py packs every file into the page

// ---------- sound ----------
// What each voice clip says, shown as a subtitle while it plays.
const LINES = {
  'abe-sale': '"Abe saale!"',
  'money-follows-my-brother': '"Money follows my brother!"',
  'nana-patekar-laugh': '"Hahahaha!"',
};
const Snd = {
  muted: false,
  pool: {},
  music: null,
  voice: null,
  said: '', // name of the last voice clip
  duck: 1, // music and effects volume, turned down while someone speaks
  get talking() {
    return !!this.voice && !this.voice.paused && !this.voice.ended;
  },
  // Every frame: fade the background down quickly when a voice starts, and back up gently after it.
  level(dt) {
    this.duck = lerp(this.duck, this.talking ? 0.2 : 1, 1 - Math.exp(-dt * (this.talking ? 25 : 4)));
    if (this.music) this.music.volume = clamp(this.music.base * this.duck, 0, 1);
  },
  // One <audio> element plays one sound at a time, so each sound keeps up to 4 copies. This returns a free copy,
  // or null if all 4 are busy (then that one hit is simply silent).
  el(n) {
    const list = (this.pool[n] ||= []);
    let a = list.find((e) => e.paused || e.ended);
    if (!a) {
      if (list.length >= 4) return null;
      a = new Audio(asset(`assets/audio/${n}.mp3`));
      list.push(a);
    }
    return a;
  },
  preload(names) {
    for (const n of names) {
      const a = this.el(n);
      if (a) {
        a.preload = 'auto';
        a.load();
      }
    }
  },
  // rate changes speed and pitch together, so one clip gives many different hits.
  play(n, vol = 0.8, rate = 1) {
    if (this.muted) return null;
    const a = this.el(n);
    if (!a) return null;
    a.preservesPitch = false;
    a.playbackRate = clamp(rate, 0.3, 3);
    a.volume = clamp(this.talking ? vol * 0.35 : vol, 0, 1);
    a.currentTime = 0;
    a.play().catch(() => {});
    return a;
  },
  // Meme voices: only one at a time, never talking over each other.
  say(n) {
    if (this.talking) return;
    this.voice = this.play(n, 1);
    this.said = n;
  },
  // Background music. Asking for the track that is already playing does not restart it.
  bgm(n, vol = 0.4) {
    if (this.music && this.music.name === n) {
      if (!this.muted) this.music.play().catch(() => {});
      return;
    }
    if (this.music) this.music.pause();
    this.music = null;
    if (!n) return;
    const a = new Audio(asset(`assets/audio/${n}.mp3`));
    a.loop = true;
    a.base = vol;
    a.volume = vol * this.duck;
    a.name = n;
    this.music = a;
    if (!this.muted) a.play().catch(() => {});
  },
  hush() {
    if (this.voice) this.voice.pause();
  },
  mute(m) {
    this.muted = m;
    if (m) {
      this.hush();
      if (this.music) this.music.pause();
    } else if (this.music) this.music.play().catch(() => {});
  },
};

// The spiky comic star behind shouted words.
function burst(rx, ry, n = 14) {
  return path((p) => {
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * TAU,
        k = i % 2 ? 0.74 : 1 + ((i * 37) % 11) / 60;
      p[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rx * k, Math.sin(a) * ry * k);
    }
    p.closePath();
  });
}
// A rupee note; with `walk` it grows legs and runs.
function note(c, s = 1, walk = null) {
  c.save();
  c.scale(s, s);
  if (walk !== null)
    for (const k of [0, 1]) {
      const a = Math.sin(walk * 16 + k * Math.PI) * 0.8,
        x = k ? 10 : -10;
      L(
        c,
        path((p) => {
          p.moveTo(x, 12);
          p.lineTo(x + Math.sin(a) * 16, 30);
          p.lineTo(x + Math.sin(a) * 16 + 8, 30);
        }),
        5,
      );
    }
  S(c, box(-30, -17, 60, 34, 4), '#a9c8a4', 3, 5);
  L(c, box(-24, -12, 48, 24, 3), 1.5, '#3f6b4d');
  txt(c, '₹500', 0, 7, 19, { font: '"Baloo 2"', weight: 800, stroke: 0, fill: '#24563a' });
  c.restore();
}
// Comic caption box
function caption(c, s, x, y, o = {}) {
  const size = o.size || 24;
  c.font = `800 ${size}px "Baloo 2"`;
  const w = c.measureText(s).width + 26,
    a = o.align || 'left';
  const x0 = a === 'left' ? x : a === 'right' ? x - w : x - w / 2;
  S(c, box(x0, y, w, size + 16, 3), o.fill || '#ffe01b', 3, 0);
  txt(c, s, x0 + w / 2, y + size + 3, size, { font: '"Baloo 2"', weight: 800, stroke: 0, fill: o.col || INK });
  return w;
}
const hexA = (c1, c2, t) => {
  // blend two #rrggbb
  const a = parseInt(c1.slice(1), 16),
    b = parseInt(c2.slice(1), 16),
    m = (s) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, t));
  return `rgb(${m(16)},${m(8)},${m(0)})`;
};
const IS_TOUCH = matchMedia('(pointer: coarse)').matches;
// Settings kept on this device: your name, gyro on or off, where your touch buttons sit. Blocked storage just forgets.
const store = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem(`hvd-${k}`)) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(`hvd-${k}`, JSON.stringify(v));
    } catch {}
  },
};
// A player's name, typed here or sent by a friend: no control or direction characters, at most 12 letters.
const cleanName = (s) =>
  Array.from(String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim())
    .slice(0, 12)
    .join('')
    .trim();
