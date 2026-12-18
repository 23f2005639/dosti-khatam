// Menu, setup, results, the back button and the frame loop.
// Reading order: screens (menu, setup, start, play, finish), then the back button, then the online room, then the loop.
const $ = (id) => document.getElementById(id);
const cv = $('cv'),
  ctx = cv.getContext('2d'),
  stage = $('stage');
// All the state of the app.
//   scene   load | menu | setup | arrange | play | over | lobby
//   game    the running match (fps.js), only while scene is play
//   opt     what was picked on the setup page
let scene = 'load',
  game = null,
  opt = { mode: 1, team: 0, how: 'bots', diff: 1 }, // 1v1 or 2v2, your side, bots or online, bot sharpness
  paused = false,
  winT = 0;
// Your name, typed on the setup page or in the room; '' means the character's own name.
const myName = () => cleanName(store.get('name', ''));

// ---------- layout ----------
let quality = 1,
  slow = 0; // quality drops by itself on weak machines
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
// Phones: a tap goes full screen and sideways (browsers allow both only from a tap; either may be refused).
// iPhones have no full screen for pages: Share > Add to Home Screen opens the game without the browser bars.
// iPhones also ask before a page may read the gyro, and only from a tap too.
if (IS_TOUCH)
  addEventListener('click', () => {
    if (scene !== 'menu' && store.get('gyro', true)) window.DeviceMotionEvent?.requestPermission?.().catch(() => {});
    if (document.fullscreenElement || !document.documentElement.requestFullscreen) return;
    document.documentElement
      .requestFullscreen({ navigationUI: 'hide' })
      .then(() => screen.orientation?.lock?.('landscape'))
      .catch(() => {});
  });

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
// The comic cover, drawn with the same characters as the menu and results pages.
function cover(c) {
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
}
function coverCanvas(w) {
  const k = document.createElement('canvas');
  const r = (w / 336) * 2;
  k.width = 336 * r;
  k.height = 448 * r;
  const c = k.getContext('2d');
  c.scale(r, r);
  c.lineJoin = 'round';
  cover(c);
  txt(c, 'HOSTEL vs', 14, 58, 52, { align: 'left', fill: '#ffe01b', stroke: 12 });
  txt(c, 'DAY SCHOLAR', 14, 104, 44, { align: 'left', fill: '#fff', stroke: 12 });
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
  txt(c, '3D · 1v1 ya 2v2 · bots ya online', 12, 439, 19, {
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
  $('b-back').hidden = scene === 'play' || id === 'menu';
  stage.classList.toggle('inmenu', scene !== 'play');
  deeper();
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
  shallower();
  $('rack').firstChild?.focus({ preventScroll: true });
}
function setup() {
  Snd.play('page', 0.8);
  scene = 'setup';
  $('bigcover').replaceChildren(coverCanvas(432));
  $('s-nm').value = store.get('name', '');
  paintSetup();
  show('setup');
  $('go').focus({ preventScroll: true });
}
const keyTag = (s) => `<kbd style="background:${PCOL[0]}">${s}</kbd>`;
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
// The setup page: 1v1 or 2v2, your side, bots or online, how sharp the bots are, and on a phone the gyro and buttons.
function paintSetup() {
  const online = opt.how === 'online';
  $('s-nm').placeholder = TEAM[opt.team].names[0];
  pick($('s-n'), [[1, '1 vs 1'], [2, '2 vs 2']], opt.mode, (v) => (opt.mode = v), paintSetup);
  pick($('s-c'), [[0, 'Mridul', 'hosteller'], [1, 'Shreyas', 'day scholar']], opt.team, (v) => (opt.team = v), paintSetup);
  pick(
    $('s-m'),
    [
      ['bots', 'Bots ke saath', 'akele bhi'],
      ['online', 'Online', 'dost ke phone/laptop se'],
    ],
    opt.how,
    (v) => (opt.how = v),
    paintSetup,
  );
  pick($('s-d'), BOT.map((b, i) => [i, b.name]), opt.diff, (v) => (opt.diff = v), paintSetup);
  $('f-g').hidden = !IS_TOUCH;
  pick($('s-g'), [[true, 'Gyro on', 'phone ghumao'], [false, 'Gyro off']], store.get('gyro', true), (v) => store.set('gyro', v), paintSetup);
  $('s-keys').innerHTML = online
    ? 'Room ka code agle screen pe. Khaali jagah bots lenge.'
    : IS_TOUCH
      ? 'Dushman nishane pe aaye toh pichkari khud chalti hai.'
      : `${keyTag('WASD')} chalo · mouse nishana · click squirt · ${keyTag('Space')} ${keyTag('R')} ${keyTag('E')} ${keyTag('Q')}`;
  $('go').textContent = online ? 'Room banao' : 'Shuru karo';
}
// Your name, from either box: kept on this device, and sent to the host when you are in a friend's room.
for (const id of ['s-nm', 'l-nm'])
  $(id).oninput = (e) => {
    store.set('name', cleanName(e.target.value));
    if (Net.role === 'guest') Net.conns[0]?.send({ k: 'name', v: myName() });
    else if (Net.role === 'host') Net.roster();
  };
// The arrange page: the touch buttons over an empty field, dragged with a finger.
function arrange() {
  scene = 'arrange';
  show('arrange');
}
function leaveArrange(keep) {
  keep ? Arrange.save() : Arrange.load();
  scene = 'setup';
  show('setup');
}
// The big red button.
function start() {
  if (opt.how === 'online') return Net.role === 'host' ? openLobby() : (Net.host(), openLobby());
  if (Net.role) Net.leave();
  play(null);
}
// The one place where a match begins, with bots or online. me: our player number online, null with bots.
function play(me) {
  game?.stop?.();
  game = new FpsGame({ me, fps: Net.playing ? Net.opts : { ...opt, names: [myName()] } });
  acc = 0;
  Snd.hush();
  scene = 'play';
  paused = false;
  show(null);
  document.activeElement?.blur();
  Snd.bgm('bgm-fps', 0.32);
}
// A match ended: show the results page.
function finish() {
  const r = game.results();
  game.stop?.();
  Snd.hush();
  scene = 'over';
  winT = 0;
  $('o-title').textContent = r.title;
  $('o-list').replaceChildren(
    ...r.map((s) => {
      const li = document.createElement('li');
      li.style.background = s.col;
      const a = document.createElement('span'),
        b = document.createElement('span');
      a.textContent = s.name;
      b.textContent = s.label;
      li.append(a, b);
      return li;
    }),
  );
  const guest = Net.role === 'guest';
  $('again').hidden = guest;
  $('o-menu').textContent = guest ? 'Room chhodo' : 'Menu';
  $('o-best').textContent = guest ? 'Host agla game shuru karega, ruko.' : '';
  show('over');
  $(guest ? 'o-menu' : 'again').focus({ preventScroll: true });
  Snd.bgm('bgm-win', 0.4);
  Snd.say('money-follows-my-brother');
  game = null;
}

// ---------- back ----------
// One step back: the ← button, Esc, and the phone's own back button all come here.
function goBack() {
  if (scene === 'play') pause($('pause').hidden);
  else if (scene === 'lobby') quitRoom();
  else if (scene === 'arrange') leaveArrange(false);
  else if (scene !== 'menu' || !$('cred').hidden) menu();
}
// The phone's back button (and the browser's) would leave the site. So away from the menu there is always one
// extra page in the history: going back lands on the one before it, and that runs goBack() instead.
let popOwn = false; // the next popstate is our own history.back() from menu(), not the player
const inside = () => !!history.state?.hvd;
function deeper() {
  if ((scene !== 'menu' || !$('cred').hidden) && !inside()) history.pushState({ hvd: 1 }, '');
}
function shallower() {
  if (inside()) {
    popOwn = true;
    history.back();
  }
}
addEventListener('popstate', () => {
  if (popOwn) popOwn = false;
  else goBack();
  if (!Net.role && location.hash) history.replaceState(history.state, '', location.pathname + location.search); // a room code is only for joining
  deeper();
});
addEventListener('keydown', (e) => {
  if (e.code !== 'Escape') return;
  if (scene === 'play') pause(true); // in the shooter Esc also frees the mouse: only pause
  else goBack();
});
addEventListener('contextmenu', (e) => e.preventDefault());
function pause(on) {
  if (scene !== 'play') return;
  paused = on && !Net.playing;
  show(on ? 'pause' : null); // an online game cannot wait for one player
  $('p-text').textContent = Net.playing ? 'Online game rukta nahi, dost khel rahe hain!' : 'Game ruka hua hai.';
  $('quit').textContent = Net.playing ? 'Game chhodo' : 'Menu';
  if (on) {
    if (paused) Snd.hush();
    $('resume').focus({ preventScroll: true });
  } else {
    document.activeElement?.blur();
    game.resume?.();
  }
}
// You switched to another window: pause, unless friends are still playing online.
const away = () => Net.playing || pause(true);
addEventListener('blur', away);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    away();
    Snd.music?.pause();
  } else if (Snd.music && !Snd.muted) Snd.music.play().catch(() => {});
});

$('go').onclick = start;
$('back').onclick = menu;
$('b-back').onclick = goBack;
$('s-btn').onclick = arrange;
$('a-ok').onclick = () => leaveArrange(true);
$('a-reset').onclick = () => Arrange.reset();
$('again').onclick = () => (Net.role === 'host' ? (Net.conns.length ? Net.startGame() : openLobby()) : start());
$('o-menu').onclick = menu;
$('resume').onclick = () => pause(false);
$('quit').onclick = menu;
$('b-pause').onclick = () => pause(true);
$('credits').onclick = () => {
  show('cred');
  $('c-ok').focus({ preventScroll: true });
};
$('c-ok').onclick = menu;
// Dragging buttons on the arrange page, in page pixels.
const pagePt = (e) => {
  const r = cv.getBoundingClientRect();
  return [(e.clientX - r.left) / stage.s, (e.clientY - r.top) / stage.s];
};
cv.addEventListener('pointerdown', (e) => scene === 'arrange' && Arrange.down(...pagePt(e)));
addEventListener('pointermove', (e) => scene === 'arrange' && Arrange.move(...pagePt(e)));
addEventListener('pointerup', () => (Arrange.drag = null));
$('b-mute').onclick = () => {
  Snd.mute(!Snd.muted);
  $('b-mute').classList.toggle('off', Snd.muted);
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
  $('l-title').textContent = host ? 'Tumhara room' : Net.role ? `Room ${Net.code}` : 'Dost ke room mein aao';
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
  if (document.activeElement !== $('l-nm')) $('l-nm').value = store.get('name', ''); // not while it is being typed in
  const names = host ? Net.names() : Net.list;
  $('l-list').replaceChildren(
    ...((Net.role && Net.conns.some((c) => c.open)) || ready
      ? Array.from({ length: Net.n }, (_, i) => {
          const li = document.createElement('li');
          li.style.background = PCOL[i];
          const side = host ? ` · ${TEAM[i % 2 ? 1 - opt.team : opt.team].name}` : '';
          li.textContent = `${cleanName(names[i]) || `P${i + 1}`}${i === Net.you ? ' (tum)' : ''}${side}`;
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
  history.replaceState(history.state, '', location.pathname + location.search); // drop the room code, keep our back step
  menu();
}
$('join').onclick = () => {
  Net.leave();
  openLobby();
};
$('l-back').onclick = quitRoom;
$('l-go').onclick = () => Net.startGame();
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
      quality *= 0.75;
      slow = 0;
      fit();
    }
  }
  Snd.level(dt);
  ctx.setTransform(stage.k, 0, 0, stage.k, 0, 0);
  if (scene === 'play') game.draw(ctx);
  else if (scene === 'arrange') Arrange.draw(ctx, opt.team);
  else if (scene === 'over') {
    winT += dt;
    drawWin(ctx, winT);
  } else ctx.drawImage(wall(), 0, 0);
  if (Snd.talking && LINES[Snd.said] && (scene === 'play' || scene === 'over'))
    caption(ctx, LINES[Snd.said], W / 2, 668, {
      align: 'center',
      size: 27,
      fill: '#fff',
    });
  requestAnimationFrame(frame);
}
// Load the fonts, draw the cover, show the menu. If a file is missing the game still starts without it.
async function boot() {
  await Promise.all([
    document.fonts.load('40px Modak', 'Aa'),
    document.fonts.load('800 40px "Baloo 2"', 'Aaशु₹'),
  ]).catch(() => {});
  const b = document.createElement('button');
  b.className = 'comic';
  b.setAttribute('aria-label', 'Hostel vs Day Scholar');
  b.append(coverCanvas(336));
  b.onclick = setup;
  $('rack').append(b);
  Snd.preload(['boing', 'whoosh', 'tick', 'go', 'time', 'slap', 'page', 'horn', ...Object.keys(LINES)]);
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
