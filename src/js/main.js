// Menu, setup, turns, results, input and the frame loop.
// Reading order: GAMES, then screens (menu, setup, start, play, finish), then input, then the online room, then the loop.
const $ = (id) => document.getElementById(id);
const cv = $('cv'),
  ctx = cv.getContext('2d'),
  stage = $('stage');
// The three games as the menu knows them. `how` is the text on the setup page (the shooter writes its own).
const GAMES = [
  {
    id: 'adjust',
    name: 'Thoda Adjust Karo',
    bgm: 'bgm-adjust',
    how: 'Dabaye rakho: kamar mein zor bharta hai. Chhodo: dhakka! Dhakka udhar jaata hai jidhar arrow hai. Khaali jagah pe maara toh khud gir jaoge.',
    together: 'Ek hi seat pe',
    turnWord: 'Jitne zyada giraye, utna accha. Khud mat girna.',
  },
  {
    id: 'fps', // fps.js: a 3D first-person Holi fight, 1v1 or 2v2, with bots or online
    name: 'Hostel vs Day Scholar',
    bgm: 'bgm-chai',
  },
  {
    id: 'pair',
    name: 'Pair Chhuo',
    bgm: 'bgm-pair',
    how: 'Rishtedaar ke pair rangoli pe aayein, tab us side ka button dabao. Late hue toh takkar. Bacchon ke pair mat chhuna!',
    together: 'Split screen',
    turnWord: '60 second. Sabse zyada shagun jeetega.',
  },
];
// All the state of the app.
//   scene   load | menu | setup | turn | play | over | lobby
//   game    the running game object, only while scene is play
//   G       the chosen entry of GAMES
//   opt     what was picked on the setup page; opt.real is the mode really used, since some choices do not fit every game
//   turn    whose turn it is, when playing one by one
let scene = 'load',
  game = null,
  G = null,
  opt = { n: 2, mode: 'together', ctl: 'keys', fmode: 1, fteam: 0, fhow: 'bots', fdiff: 1 }, // f*: the shooter's choices
  turn = 0,
  scores = [],
  seed = 1,
  paused = false,
  winT = 0;

// ---------- layout ----------
let quality = 1,
  slow = 0; // quality drops by itself on weak machines
const qualityOf = {}; // ...for each game on its own: the 3D shooter must not blur the 2D games
// Scale the 1280 x 720 page to the window, keeping its shape. stage.s is the scale on screen,
// stage.k how many real pixels the canvas has for each page pixel.
function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H),
    d = Math.min(2, devicePixelRatio || 1);
  stage.style.transform = `translate(${(innerWidth - W * s) / 2}px,${(innerHeight - H * s) / 2}px) scale(${s})`;
  const k = Math.max(0.5, Math.min(2, s * d) * quality);
  cv.width = Math.round(W * k);
  cv.height = Math.round(H * k);
  stage.k = k;
  stage.s = s;
}
addEventListener('resize', fit);
fit();

// ---------- wall and covers ----------
const wall = () =>
  (wall.c ||= layer(W, H, (c) => {
    // the blue plank bookstall
    const R = rng(5);
    c.fillStyle = '#1f62b5';
    c.fillRect(0, 0, W, H);
    for (let y = 0, i = 0; y < H; y += 60, i++) {
      c.fillStyle = ['#2069c0', '#1b5cab', '#2572cc'][i % 3];
      c.fillRect(0, y, W, 60);
      L(
        c,
        path((p) => {
          p.moveTo(0, y);
          p.lineTo(W, y);
        }),
        5,
      );
      for (let k = 0; k < 7; k++) {
        const x = R() * W,
          w = 40 + R() * 150,
          yy = y + 12 + R() * 38;
        L(
          c,
          path((p) => {
            p.moveTo(x, yy);
            p.quadraticCurveTo(x + w / 2, yy + R() * 6 - 3, x + w, yy);
          }),
          2.5,
          'rgba(23,18,43,.22)',
        );
      }
      for (let k = 0; k < 3; k++) {
        c.fillStyle = '#7fb4ee';
        const x = R() * W;
        c.fillRect(x, y + 6 + R() * 40, 10 + R() * 26, 4);
      }
      const j = (i * 337) % W;
      L(
        c,
        path((p) => {
          p.moveTo(j, y);
          p.lineTo(j, y + 60);
        }),
        4,
      );
      for (const s of [-12, 12]) {
        c.fillStyle = INK;
        c.beginPath();
        c.arc(j + s, y + 30, 3.5, 0, TAU);
        c.fill();
      }
    }
  }));
// The comic covers are drawn with the same characters as the games.
const COVERS = [
  (c) => {
    // squashed on the seat
    c.fillStyle = '#58c4b4';
    c.fillRect(0, 0, 336, 448);
    c.fillStyle = '#ffd9a0';
    c.fill(box(22, 104, 292, 120, 20));
    L(c, box(22, 104, 292, 120, 20), 12);
    L(c, box(22, 104, 292, 120, 20), 5, '#e9edf2');
    S(c, box(-10, 226, 356, 120, 20), '#c8332b', 5, 0);
    c.save();
    c.translate(168, 346);
    c.scale(0.9, 0.9);
    S(c, box(-210, -6, 420, 44, 12), '#e0483c', 5, 8);
    c.save();
    c.translate(-128, 0);
    sitter(c, 'aunty', { lean: 0.1, sq: 1, hip: 12, face: { eyes: 'angry', mouth: 'grit', look: 1, red: 0.4 } });
    c.restore();
    c.save();
    c.translate(132, 0);
    sitter(c, 'saif', { lean: -0.12, sq: 0.4, hip: -24, face: { eyes: 'happy', mouth: 'smile', look: -1 } });
    c.restore();
    c.save();
    c.translate(0, -14);
    c.scale(0.8, 1.06);
    sitter(c, 'chintu', { sq: 1, arms: 1, face: { eyes: 'wide', mouth: 'yell', red: 0.5, sweat: true } });
    c.restore();
    c.restore();
  },
  (c) => {
    // Holi on campus: pink hostel side against green day-scholar side
    c.fillStyle = TEAM[0].col;
    c.fillRect(0, 0, 336, 448);
    c.fillStyle = TEAM[1].col;
    c.beginPath();
    c.moveTo(210, 0);
    c.lineTo(336, 0);
    c.lineTo(336, 448);
    c.lineTo(120, 448);
    c.fill();
    const R = rng(7);
    for (let i = 0; i < 26; i++) {
      c.fillStyle = ['#ffd21f', '#2f8cff', '#ff7a1a', '#a64dff', '#fff'][i % 5];
      c.beginPath();
      c.arc(R() * 336, 130 + R() * 300, 4 + R() * 12, 0, TAU);
      c.fill();
    }
    const jet = path((p) => {
      p.moveTo(110, 300);
      p.quadraticCurveTo(170, 230, 232, 286);
    });
    L(c, jet, 16);
    L(c, jet, 9, '#2f8cff');
    c.save();
    c.translate(84, 420);
    walker(c, 'mridul', 1, { still: true, tilt: -0.08, face: { eyes: 'angry', mouth: 'yell' } });
    c.restore();
    c.save();
    c.translate(262, 420);
    walker(c, 'shreyas', -1, { still: true, tilt: 0.25, face: { eyes: 'wide', mouth: 'yell', red: 0.6 } });
    c.restore();
    c.save();
    c.translate(236, 250);
    c.rotate(0.12);
    S(c, burst(58, 32), '#ffe01b', 4, 0);
    txt(c, 'RANG!', 0, 12, 30, { fill: '#e8262c', ink: '#fff' });
    c.restore();
  },
  (c) => {
    // headbutt
    c.drawImage(PairSim.hall(624), 162, 60, 336, 448, 0, -8, 336, 448);
    c.fillStyle = '#d3173f';
    c.fillRect(0, 366, 336, 90);
    L(
      c,
      path((p) => {
        p.moveTo(0, 366);
        p.lineTo(336, 366);
      }),
      5,
    );
    c.save();
    c.translate(250, 420);
    c.scale(1, 1);
    walker(c, 'fufa', -1, { still: true, tilt: 0.2, face: { eyes: 'wide', mouth: 'yell', red: 0.7 } });
    c.restore();
    c.save();
    c.translate(92, 424);
    hero(c, 1, 0.72, { face: { eyes: 'shut', mouth: 'smile' } });
    c.restore();
    c.save();
    c.translate(202, 268);
    c.rotate(-0.15);
    S(c, burst(64, 36), '#ffe01b', 4, 0);
    txt(c, 'DHAK!', 0, 12, 32, { fill: '#e8262c', ink: '#fff' });
    c.restore();
  },
];
const TITLES = [
  ['THODA', 'ADJUST KARO'],
  ['HOSTEL vs', 'DAY SCHOLAR'],
  ['PAIR', 'CHHUO'],
];
function coverCanvas(i, w) {
  const k = document.createElement('canvas');
  const r = (w / 336) * 2;
  k.width = 336 * r;
  k.height = 448 * r;
  const c = k.getContext('2d');
  c.scale(r, r);
  c.lineJoin = 'round';
  COVERS[i](c);
  const [a, b] = TITLES[i];
  txt(c, a, 14, 58, 52, { align: 'left', fill: '#ffe01b', stroke: 12 });
  txt(c, b, 14, 104, i < 2 ? 44 : 56, { align: 'left', fill: '#fff', stroke: 12 });
  c.fillStyle = '#e8262c';
  c.fillRect(0, 416, 336, 32);
  L(
    c,
    path((p) => {
      p.moveTo(0, 416);
      p.lineTo(336, 416);
    }),
    4,
  );
  txt(c, ['1 se 4 players', '3D · 1v1 ya 2v2 · bots ya online', 'Split screen ya baari-baari'][i], 12, 439, 19, {
    align: 'left',
    font: '"Baloo 2"',
    weight: 800,
    stroke: 0,
  });
  txt(c, '₹15', 324, 440, 24, { align: 'right', font: '"Baloo 2"', weight: 800, stroke: 0, fill: '#ffe01b' });
  return k;
}

// ---------- screens ----------
// Show one HTML screen and hide the rest. null hides all, which leaves only the game.
function show(id) {
  for (const s of document.querySelectorAll('.scr')) s.hidden = s.id !== id;
  $('b-pause').hidden = scene !== 'play';
  stage.classList.toggle('inmenu', scene !== 'play');
}
// A host who goes back to the menu keeps the room open; a guest leaves it.
function menu() {
  if (Net.role === 'guest') Net.leave();
  else if (Net.role === 'host') {
    Net.playing = false;
    Net.send({ k: 'lobby' });
  }
  scene = 'menu';
  game?.stop?.();
  game = null;
  paused = false;
  Snd.hush();
  Snd.bgm('bgm-menu', 0.3);
  show('menu');
  $('rack').children[G ? GAMES.indexOf(G) : 0].focus({ preventScroll: true });
}
function setup(i) {
  G = GAMES[i];
  Snd.play('page', 0.8);
  scene = 'setup';
  $('bigcover').replaceChildren(coverCanvas(i, 432));
  paintSetup();
  show('setup');
  $('go').focus({ preventScroll: true });
}
const keyTag = (p, s) => `<kbd style="background:${PCOL[p]}">${s}</kbd>`;
// A row of choice buttons, rebuilt after every click. Each item is [value, text, small text, disabled].
function pick(el, list, cur, set, repaint) {
  el.replaceChildren(
    ...list.map(([v, t, sub, off]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = t;
      if (sub) {
        const s = document.createElement('small');
        s.textContent = sub;
        b.append(s);
      }
      b.setAttribute('aria-pressed', v === cur);
      b.disabled = !!off;
      b.dataset.v = v;
      b.onclick = () => {
        set(v);
        Snd.play('tick', 0.4);
        repaint();
        el.querySelector(`[data-v="${v}"]`).focus({ preventScroll: true });
      };
      return b;
    }),
  );
}
const pickCtl = (el, repaint) =>
  pick(
    el,
    [
      ['keys', 'Keyboard'],
      ['mouse', 'Mouse'],
    ],
    opt.ctl,
    (v) => {
      opt.ctl = v;
    },
    repaint,
  );
// Redraw the setup page from opt: only modes and controls that make sense for this game stay clickable.
function paintSetup() {
  $('f-d').hidden = G.id !== 'fps';
  if (G.id === 'fps') return paintFps();
  legend('f-n', 'Kitne players?');
  legend('f-c', 'P1 ka control?');
  const adj = G.id === 'adjust',
    tooMany = !adj && opt.n > 2,
    mode = tooMany ? 'turns' : opt.mode;
  opt.real = opt.mode === 'online' ? 'online' : opt.n === 1 && !adj ? 'turns' : mode;
  $('s-name').textContent = G.name;
  $('s-how').textContent = G.how;
  pick(
    $('s-n'),
    [1, 2, 3, 4].map((n) => [n, String(n)]),
    opt.n,
    (v) => {
      opt.n = v;
    },
    paintSetup,
  );
  $('f-n').hidden = opt.real === 'online';
  pickCtl($('s-c'), paintSetup);
  $('f-c').hidden = IS_TOUCH || opt.real === 'online'; // online, everyone picks their own in the room
  const here =
    opt.n === 1 && !adj
      ? [['turns', 'Akele', 'apna record todo']]
      : [
          [
            'together',
            adj ? (opt.n === 1 ? 'Match' : 'Ek saath') : 'Split screen',
            adj ? 'pehle 3 round jeeto' : 'sirf 2 players',
            tooMany,
          ],
          ['turns', opt.n === 1 ? 'Survival' : 'Baari-baari', adj ? 'kaun zyada giraata hai' : 'ek ke baad ek'],
        ];
  pick(
    $('s-m'),
    opt.n === 1 ? here : [...here, ['online', 'Alag laptop', 'online, 4 tak']], // alone, there is nobody to connect to
    opt.real,
    (v) => {
      opt.mode = v;
    },
    paintSetup,
  );
  let k = '';
  if (opt.real === 'turns')
    k = adj
      ? `Button: ${keyTag(0, 'A')} (ya Space)`
      : `Buttons: ${keyTag(0, 'A')} ${keyTag(0, 'D')} ya ${keyTag(0, '←')} ${keyTag(0, '→')}`;
  else if (adj) k = Array.from({ length: opt.n }, (_, i) => `P${i + 1} ${keyTag(i, ADJ_KEYS[i][1])}`).join(' &nbsp; ');
  else k = `P1 ${keyTag(0, 'A')} ${keyTag(0, 'D')} &nbsp; P2 ${keyTag(1, '←')} ${keyTag(1, '→')}`;
  if (opt.ctl === 'mouse') {
    const m = `P1 ${keyTag(0, G.id === 'chai' ? 'mouse hilao' : G.id === 'pair' ? 'left / right click' : 'click dabaye rakho')}`;
    k = opt.real === 'turns' ? m.slice(3) : [m, ...k.split(' &nbsp; ').slice(1)].join(' &nbsp; ');
  }
  if (opt.real === 'online') k = 'Dost apne laptop se judega. Agle screen pe room ka code milega.';
  $('s-keys').innerHTML = IS_TOUCH && opt.real !== 'online' ? 'Screen ke apne hisse ko dabao.' : k;
  $('go').textContent = opt.real === 'online' ? 'Room banao' : 'Shuru karo';
}
const legend = (id, s) => ($(id).querySelector('legend').textContent = s);
// The shooter's page: 1v1 or 2v2, your side, bots or online, and how sharp the bots are.
function paintFps() {
  const side = TEAM[opt.fteam],
    hero = HERO[side.hero];
  opt.real = opt.fhow === 'online' ? 'online' : 'bots';
  $('s-name').textContent = G.name;
  $('s-how').textContent = `Takshashila mein Holi: jeetne wali team ko Indian Coffee House ki khidki wali table. E: ${hero.e.name}. Q: ${hero.q.name}.`;
  legend('f-n', 'Match');
  pick($('s-n'), [[1, '1 vs 1'], [2, '2 vs 2']], opt.fmode, (v) => (opt.fmode = v), paintSetup);
  legend('f-c', 'Tumhari team');
  pick($('s-c'), [[0, 'Mridul', 'hosteller'], [1, 'Shreyas', 'day scholar']], opt.fteam, (v) => (opt.fteam = v), paintSetup);
  $('f-n').hidden = $('f-c').hidden = false;
  pick(
    $('s-m'),
    [
      ['bots', 'Bots ke saath', 'akele bhi'],
      ['online', 'Online', 'dost ke phone/laptop se'],
    ],
    opt.fhow,
    (v) => (opt.fhow = v),
    paintSetup,
  );
  pick($('s-d'), BOT.map((b, i) => [i, b.name]), opt.fdiff, (v) => (opt.fdiff = v), paintSetup);
  $('s-keys').innerHTML =
    opt.real === 'online'
      ? 'Agle screen pe room ka code milega. Khaali jagah bots bharenge.'
      : IS_TOUCH
        ? 'Baayan angootha chalao, daayan angootha se nishana. Dushman nishane pe ho toh pichkari khud chalti hai.'
        : `${keyTag(0, 'WASD')} chalo · mouse nishana · click squirt · ${keyTag(0, 'Space')} ${keyTag(0, 'R')} ${keyTag(0, 'E')} ${keyTag(0, 'Q')}`;
  $('go').textContent = opt.real === 'online' ? 'Room banao' : 'Shuru karo';
}
// The big red button. One seed per match, so every turn gets the same course.
function start() {
  if (opt.real === 'online') return Net.role === 'host' ? openLobby() : (Net.host(), openLobby());
  if (Net.role) Net.leave();
  seed = (Math.random() * 1e9) | 0;
  turn = 0;
  scores = [];
  opt.real === 'turns' && opt.n > 1 ? askTurn() : begin();
}
function askTurn() {
  game = null;
  scene = 'turn';
  $('t-name').textContent = `P${turn + 1} ki baari`;
  $('t-name').style.color = PCOL[turn];
  const top = [...scores].sort((a, b) => b.score - a.score)[0];
  $('t-text').textContent = top ? `Abhi tak sabse aage: P${top.player + 1}, ${top.label}` : G.turnWord;
  show('turn');
  Snd.hush();
  const b = $('t-go');
  b.disabled = true;
  setTimeout(() => {
    b.disabled = false;
    b.focus({ preventScroll: true });
  }, 500); // so a mashed key does not skip the card
}
function begin() {
  const players = opt.real === 'turns' ? [turn] : Array.from({ length: opt.n }, (_, i) => i);
  play({ players, seed, survival: opt.real === 'turns' });
}
function playOnline(i) {
  G = GAMES[i];
  opt.real = 'online';
  play({ players: Array.from({ length: Net.n }, (_, j) => j), seed: Net.seed, survival: false, me: Net.you });
}
// The one place where a game begins: alone, together, in turns or online. Every game class has the same methods:
// step(dt), draw(c), key(player, button, down), at(x), side(player, x), done and results().
function play(o) {
  game?.stop?.();
  quality = qualityOf[G.id] ?? 1;
  fit();
  game =
    G.id === 'adjust'
      ? new AdjustGame(o)
      : G.id === 'fps'
        ? new FpsGame({ ...o, fps: Net.playing ? Net.opts : null })
        : new PairGame(o);
  held.clear();
  touches.clear();
  acc = 0;
  Snd.hush();
  scene = 'play';
  paused = false;
  show(null);
  document.activeElement?.blur();
  Snd.bgm(G.bgm, 0.32);
  if (G.id === 'adjust') Snd.loop('busloop', true, 0.35);
}
// A game ended: hand over to the next player, or show the results page.
function finish() {
  const r = game.results();
  game.stop?.();
  Snd.hush();
  if (opt.real === 'turns') {
    scores.push(...r);
    if (++turn < opt.n) return askTurn();
    scores.sort((a, b) => b.score - a.score);
  } else scores = r;
  scene = 'over';
  winT = 0;
  const top = scores[0],
    tie = scores.length > 1 && scores[1].score === top.score;
  const nm = (s) => (s.player === null || s.player === undefined ? s.name : `P${s.player + 1}`);
  $('o-title').textContent =
    r.title || (scores.length === 1 ? top.label : tie ? 'Barabar! Dosti bach gayi' : `${nm(top)} jeet gaya!`);
  $('o-list').replaceChildren(
    ...scores.map((s) => {
      const li = document.createElement('li');
      li.style.background = s.col || (s.player === null || s.player === undefined ? '#8d88a6' : PCOL[s.player]);
      const a = document.createElement('span'),
        b = document.createElement('span');
      a.textContent = s.col ? s.name : nm(s);
      b.textContent = s.label;
      li.append(a, b);
      return li;
    }),
  );
  $('o-best').textContent = best(top);
  const guest = Net.role === 'guest';
  $('again').hidden = guest;
  $('o-menu').textContent = guest ? 'Room chhodo' : 'Dusra game';
  if (guest) $('o-best').textContent = 'Host agla game shuru karega, ruko.';
  show('over');
  $(guest ? 'o-menu' : 'again').focus({ preventScroll: true });
  Snd.bgm('bgm-win', 0.4);
  Snd.say('money-follows-my-brother');
  game = null;
}
function best(top) {
  // best score on this computer
  if (opt.real === 'online' || G.id === 'fps' || (G.id === 'adjust' && opt.real !== 'turns')) return '';
  try {
    const k = `dk-${G.id}`,
      old = JSON.parse(localStorage.getItem(k) || 'null');
    if (!old || top.score > old.score) {
      localStorage.setItem(k, JSON.stringify({ score: top.score, label: top.label }));
      return old ? `Naya record! Pehle: ${old.label}` : '';
    }
    return `Record: ${old.label}`;
  } catch {
    return '';
  }
}

// ---------- input ----------
// Keys and fingers that are down now, and which [player, button] each belongs to. Remembering this means
// letting go always releases the right button, even if the screen has changed meanwhile.
const held = new Map(),
  touches = new Map();
const alone = () =>
  game.me !== null && game.me !== undefined ? game.me : game.players.length === 1 ? game.players[0] : null; // the only person at this laptop, if so
function keyFor(code) {
  // -> [player, button]
  if (game.own) return null;
  const one = alone();
  if (G.id === 'adjust') {
    if (one !== null) return ADJ_KEYS.some((k) => k[0] === code) ? [one, 0] : null;
    const i = ADJ_KEYS.findIndex((k) => k[0] === code);
    return i >= 0 && i < game.players.length ? [game.players[i], 0] : null;
  }
  const a = { KeyA: 0, KeyD: 1 }[code],
    b = { ArrowLeft: 0, ArrowRight: 1 }[code];
  if (a !== undefined) return [one ?? game.players[0], a];
  if (b !== undefined) return [one ?? game.players[1], b];
  return null;
}
addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (scene === 'play') pause(game.own || $('pause').hidden); // in the shooter Esc frees the mouse: only pause
    else if (scene === 'lobby') quitRoom();
    else if (scene === 'setup' || !$('cred').hidden) menu();
    return;
  }
  if (scene !== 'play' || paused) return;
  const k = keyFor(e.code);
  if (!k) return;
  e.preventDefault();
  if (e.repeat || held.has(e.code)) return;
  held.set(e.code, k);
  game.key(k[0], k[1], true);
});
addEventListener('keyup', (e) => {
  const k = held.get(e.code);
  if (!k) return;
  held.delete(e.code);
  if (game) game.key(k[0], k[1], false);
});
// Release everything. Needed when the window loses focus, because the key-up event then never arrives.
function letGo() {
  for (const k of [...held.values(), ...touches.values()]) if (game && k[1] !== null) game.key(k[0], k[1], false);
  held.clear();
  touches.clear();
}
const stageX = (e) => (e.clientX - cv.getBoundingClientRect().left) / stage.s;
function whose(e, x) {
  // the mouse is always P1's, and only if chosen; a finger belongs to the part of the screen it touches
  if (scene !== 'play' || paused || game.own || (e.pointerType === 'mouse' && opt.ctl !== 'mouse')) return null;
  return alone() ?? (e.pointerType === 'mouse' ? game.players[0] : game.at(x));
}
cv.addEventListener('pointerdown', (e) => {
  const x = stageX(e),
    p = whose(e, x);
  if (p === null) return;
  if (game.aims) {
    touches.set(e.pointerId, [p, null]);
    return game.aim(p, x);
  }
  const k = [p, game.side(p, x)];
  touches.set(e.pointerId, k);
  game.key(k[0], k[1], true);
});
addEventListener('pointermove', (e) => {
  if (scene !== 'play' || !game.aims) return;
  const t = touches.get(e.pointerId),
    x = stageX(e),
    p = t ? t[0] : e.pointerType === 'mouse' ? whose(e, x) : null;
  if (p !== null && !paused) game.aim(p, x);
});
for (const t of ['pointerup', 'pointercancel'])
  addEventListener(t, (e) => {
    const k = touches.get(e.pointerId);
    if (!k) return;
    touches.delete(e.pointerId);
    if (game && k[1] !== null) game.key(k[0], k[1], false);
  });
addEventListener('contextmenu', (e) => e.preventDefault());
function pause(on) {
  if (scene !== 'play') return;
  paused = on && !Net.playing;
  letGo();
  show(on ? 'pause' : null); // an online game cannot wait for one player
  $('p-text').textContent = Net.playing ? 'Online game rukta nahi, dost khel rahe hain!' : 'Game ruka hua hai.';
  $('quit').textContent = Net.playing ? 'Game chhodo' : 'Menu';
  if (on) {
    if (paused) Snd.hush();
    $('resume').focus({ preventScroll: true });
  } else {
    document.activeElement?.blur();
    game.resume?.();
    if (G.id === 'adjust') Snd.loop('busloop', true, 0.35);
  }
}
// You switched to another window: pause, unless friends are still playing online.
const away = () => (Net.playing ? letGo() : pause(true));
addEventListener('blur', away);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    away();
    Snd.music?.pause();
  } else if (Snd.music && !Snd.muted) Snd.music.play().catch(() => {});
});

$('go').onclick = start;
$('back').onclick = menu;
$('t-go').onclick = begin;
$('again').onclick = () =>
  Net.role === 'host' && opt.real === 'online'
    ? Net.conns.length
      ? Net.startGame(GAMES.indexOf(G))
      : openLobby()
    : start();
$('o-menu').onclick = menu;
$('resume').onclick = () => pause(false);
$('quit').onclick = menu;
$('b-pause').onclick = () => pause(true);
$('credits').onclick = () => {
  show('cred');
  $('c-ok').focus({ preventScroll: true });
};
$('c-ok').onclick = menu;
$('b-mute').onclick = () => {
  Snd.mute(!Snd.muted);
  $('b-mute').classList.toggle('off', Snd.muted);
  if (!Snd.muted && scene === 'play' && G.id === 'adjust' && !paused) Snd.loop('busloop', true, 0.35);
  if (scene === 'play') $('b-mute').blur();
};
addEventListener('pointerdown', () => {
  if (Snd.music && Snd.music.paused && !Snd.muted) Snd.music.play().catch(() => {});
}); // browsers hold sound until the first click

// ---------- online room ----------
// A room link works only when the game is on a website; from a file, friends type the code.
const canLink = /^https?:$/.test(location.protocol),
  roomLink = () => `${location.origin}${location.pathname}#${Net.code}`;
function openLobby() {
  scene = 'lobby';
  game?.stop?.();
  game = null;
  paused = false;
  Snd.hush();
  Snd.bgm('bgm-menu', 0.3);
  show('lobby');
  paintLobby();
  (Net.role ? $('l-go') : $('l-in')).focus({ preventScroll: true });
}
function paintLobby() {
  const host = Net.role === 'host',
    ready = host && !Net.status;
  $('l-title').textContent = host ? `${G.name}: room` : Net.role ? `Room ${Net.code}` : 'Dost ke room mein aao';
  $('l-code').hidden = !ready;
  $('l-code').textContent = Net.code;
  $('l-copy').hidden = !ready || !canLink;
  $('l-text').textContent =
    Net.status ||
    (host
      ? canLink
        ? 'Dost ko link bhejo, ya ye code batao:'
        : 'Dost apne laptop pe yehi game khole, "Room join karo" dabaye aur ye code daale:'
      : 'Host se 4 akshar ka code lo.');
  $('l-form').hidden = !!Net.role;
  $('f-lc').hidden = IS_TOUCH || !Net.role || G?.id === 'fps';
  pickCtl($('l-c'), paintLobby);
  $('l-list').replaceChildren(
    ...((Net.role && Net.conns.some((c) => c.open)) || ready
      ? Array.from({ length: Net.n }, (_, i) => {
          const li = document.createElement('li');
          li.style.background = PCOL[i];
          const side = G?.id === 'fps' && host ? ` · ${TEAM[i % 2 ? 1 - opt.fteam : opt.fteam].name}` : '';
          li.textContent = `P${i + 1}${i === Net.you ? ' (tum)' : ''}${side}`;
          return li;
        })
      : []),
  );
  $('l-back').textContent = Net.role ? 'Room chhodo' : 'Wapas';
  $('l-go').hidden = !host;
  $('l-go').disabled = !ready || Net.n < 2;
  $('l-go').textContent = Net.n < 2 ? 'Dost ka intezaar...' : `Shuru karo (${Net.n} players)`;
}
function quitRoom() {
  Net.leave();
  history.replaceState(null, '', location.pathname + location.search);
  menu();
}
$('join').onclick = () => {
  Net.leave();
  openLobby();
};
$('l-back').onclick = quitRoom;
$('l-go').onclick = () => Net.startGame(GAMES.indexOf(G));
$('l-form').onsubmit = (e) => {
  e.preventDefault();
  const code = $('l-in').value.trim().toUpperCase();
  if (/^[A-Z]{4}$/.test(code)) {
    Net.join(code);
    paintLobby();
  } else {
    Net.status = 'Code 4 akshar ka hota hai.';
    paintLobby();
  }
};
$('l-copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(roomLink());
    $('l-copy').textContent = 'Copy ho gaya!';
  } catch {
    $('l-copy').textContent = roomLink();
  }
  setTimeout(() => {
    $('l-copy').textContent = 'Link copy karo';
  }, 4000);
};

// ---------- loop ----------
// The rules always move in steps of 1/120 s, however fast the screen is. A slow laptop draws fewer pictures but
// plays the same game, and online replays depend on this. acc is the time not yet played.
const STEP = 1 / 120;
let last = 0,
  acc = 0;
function drawWin(c, t) {
  // last page: the winner walks off and the money follows
  c.drawImage(wall(), 0, 0);
  S(c, box(48, 60, 640, 600, 4), '#ffb21f', 6, 0);
  c.save();
  c.clip(box(48, 60, 640, 600, 4));
  for (let i = 0; i < 12; i++) {
    c.fillStyle = '#ff8a00';
    c.beginPath();
    c.moveTo(368, 420);
    const a = (i * TAU) / 12 + t * 0.12;
    c.lineTo(368 + Math.cos(a) * 900, 420 + Math.sin(a) * 900);
    c.lineTo(368 + Math.cos(a + 0.26) * 900, 420 + Math.sin(a + 0.26) * 900);
    c.fill();
  }
  c.fillStyle = '#7b2cbf';
  c.fillRect(48, 560, 640, 110);
  L(
    c,
    path((p) => {
      p.moveTo(48, 560);
      p.lineTo(700, 560);
    }),
    6,
  );
  const x = 470 + Math.sin(t * 0.9) * 20;
  for (let i = 6; i >= 0; i--) {
    c.save();
    c.translate(x - 130 - i * 72 - Math.sin(t * 2 + i) * 8, 576 - Math.abs(Math.sin(t * 8 + i)) * 16);
    c.rotate(Math.sin(t * 8 + i) * 0.12);
    note(c, 0.95, t * 0.8 + i * 0.2);
    c.restore();
  }
  c.save();
  c.translate(x, 612);
  c.scale(1.45, 1.45);
  walker(c, 'bhaiya', 1, { walk: t * 6, tilt: Math.sin(t * 6) * 0.07, face: { mouth: 'smile', look: 0.8 } });
  c.restore();
  caption(c, 'MONEY FOLLOWS MY BROTHER', 70, 82, { size: 30 });
  c.restore();
}
// Run the rules up to now. most: the longest gap to catch up, so a sleeping laptop does not skip ahead.
function advance(now, most) {
  const dt = Math.min(most, (now - last) / 1000 || 0);
  last = now;
  if (scene === 'play' && !paused) {
    acc += dt;
    while (acc >= STEP && !game.done) {
      game.step(STEP);
      acc -= STEP;
    }
    Net.tick(dt);
    if (game.done) {
      acc = 0;
      finish();
    }
  }
  return dt;
}
setInterval(() => {
  if (document.hidden && Net.playing) advance(performance.now(), 3);
}, 250); // a hidden tab draws nothing, but online friends must not freeze
// Called by the browser before every picture: rules first, then draw.
function frame(now) {
  const dt = advance(now, Net.playing ? 1 : 0.1);
  // if pictures keep coming slower than 24 ms for about a second, draw with fewer pixels
  if (scene === 'play' && !paused) {
    slow = clamp(slow + (dt > 0.024 ? dt : -dt * 2), 0, 1);
    if (slow >= 1 && quality > 0.4) {
      quality = qualityOf[G.id] = quality * 0.75;
      slow = 0;
      fit();
    }
  }
  Snd.level(dt);
  ctx.setTransform(stage.k, 0, 0, stage.k, 0, 0);
  if (scene === 'play') game.draw(ctx);
  else if (scene === 'over') {
    winT += dt;
    drawWin(ctx, winT);
  } else ctx.drawImage(wall(), 0, 0);
  if (Snd.talking && LINES[Snd.said] && (scene === 'play' || scene === 'over'))
    caption(ctx, LINES[Snd.said], W / 2, game && G.id === 'adjust' ? 612 : 668, {
      align: 'center',
      size: 27,
      fill: '#fff',
    });
  requestAnimationFrame(frame);
}
// Load pictures and fonts, draw the covers, show the menu. If a file is missing the game still starts without it.
async function boot() {
  await Promise.all([
    loadImages(),
    document.fonts.load('40px Modak', 'Aa'),
    document.fonts.load('800 40px "Baloo 2"', 'Aaशु₹'),
  ]).catch(() => {});
  GAMES.forEach((g, i) => {
    const b = document.createElement('button');
    b.className = 'comic';
    b.setAttribute('aria-label', g.name);
    b.append(coverCanvas(i, 336));
    b.onclick = () => setup(i);
    $('rack').append(b);
  });
  Snd.preload([
    'boing',
    'whoosh',
    'hit',
    'thud',
    'tick',
    'go',
    'time',
    'slap',
    'coins',
    'page',
    'horn',
    ...Object.keys(LINES),
  ]);
  menu();
  requestAnimationFrame(frame);
  // opened from a friend's link, like https://.../#ABCD
  const code = location.hash.slice(1).toUpperCase();
  if (/^[A-Z]{4}$/.test(code)) {
    Net.join(code);
    openLobby();
  }
}
boot();
