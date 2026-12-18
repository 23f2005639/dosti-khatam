// Online rooms: laptops talk straight to each other (WebRTC); PeerJS's free server only introduces them by room code.
// P1 hosts and every message goes through P1. Bus game: P1 runs the rules. Other two: everyone plays locally and shares button logs.
// BUILD is a fingerprint of the code, made by build.py. Replays only work if everyone runs the same code,
// so a friend with another version is refused. ABC leaves out I, L, O and S, which are easy to misread.
const BUILD = window.BUILD || 'dev',
  ROOM = 'dosti-khatam-',
  ABC = 'ABCDEFGHJKMNPQRTUVWXYZ',
  MAX_PLAYERS = 4;
// role: null (offline), host or guest. conns: a host has one connection per friend, a guest has only the host.
// Messages all have a kind k:  room (your number), start, g (game data), bye (someone left), lobby, no (refused), hi.
const Net = {
  role: null,
  peer: null,
  conns: [],
  code: '',
  you: 0,
  n: 1,
  status: '',
  playing: false,
  seed: 0,
  acc: 0,
  get inGame() {
    return this.playing && scene === 'play';
  },
  say(s) {
    this.status = s;
    if (scene === 'lobby') paintLobby();
  },
  // Open a room: register the code with the PeerJS server, then wait for friends.
  host() {
    this.leave();
    this.role = 'host';
    this.you = 0;
    this.n = 1;
    this.code = Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
    const p = this.start(ROOM + this.code, 'Room ban raha hai...');
    if (!p) return;
    p.on('open', () => {
      if (p === this.peer) this.say('');
    });
    p.on('connection', (c) => {
      c.on('open', () => {
        const why =
          c.metadata?.v !== BUILD
            ? 'Dono laptop pe game ka alag version hai. Same file kholo.'
            : this.conns.length >= MAX_PLAYERS - 1
              ? 'Room bhar gaya hai.'
              : '';
        if (p !== this.peer || why) {
          c.send({ k: 'no', why });
          setTimeout(() => c.close(), 800);
          return;
        }
        c.seen = performance.now();
        c.num = null;
        this.conns.push(c);
        this.roster();
      });
      c.on('data', (m) => {
        if (this.conns.includes(c) && m && typeof m === 'object') this.fromGuest(c, m);
      });
      c.on('close', () => this.lost(c));
      c.on('error', () => {});
    });
  },
  // Enter a friend's room. Give up after 20 s, because a strict Wi-Fi gives no error, only silence.
  join(code) {
    this.leave();
    this.role = 'guest';
    this.code = code;
    const p = this.start(undefined, 'Room dhoondh rahe hain...');
    if (!p) return;
    p.on('open', () => {
      if (p !== this.peer || this.conns.length) return;
      const c = p.connect(ROOM + code, { reliable: true, serialization: 'json', metadata: { v: BUILD } });
      this.conns = [c];
      c.on('open', () => {
        c.seen = performance.now();
        clearTimeout(this.timer);
        this.say('Jud gaye!');
      });
      c.on('data', (m) => {
        if (this.conns[0] === c && m && typeof m === 'object') this.fromHost(m);
      });
      c.on('close', () => {
        if (this.conns[0] === c) this.fail('Host chala gaya.');
      });
      c.on('error', () => {});
    });
    this.timer = setTimeout(() => {
      if (p === this.peer)
        this.fail('Connection nahi bana. Dono laptop ek hi Wi-Fi ya phone hotspot pe lao, phir try karo.');
    }, 20000);
  },
  // Shared by both: connect to the PeerJS server and turn its errors into something a player can act on.
  start(id, status) {
    if (!window.Peer || !window.RTCPeerConnection) {
      this.fail('Ye browser online khel support nahi karta. Chrome ya Firefox mein kholo.');
      return null;
    }
    const p = (this.peer = new Peer(id));
    p.on('error', (e) => {
      if (p !== this.peer) return;
      if (e.type === 'unavailable-id') return this.host(); // someone already has this code: take another
      if (e.type === 'peer-unavailable') return this.fail(`Room ${this.code} nahi mila. Code check karo.`);
      if (this.conns.some((c) => c.open)) return; // the introducing server dropped, but the laptops are still connected
      this.fail('Online server tak nahi pahunche. Internet check karo.');
    });
    p.on('disconnected', () =>
      setTimeout(() => {
        if (p === this.peer && !p.destroyed && p.disconnected) p.reconnect();
      }, 2000),
    );
    this.say(status);
    return p;
  },
  fail(why) {
    this.leave();
    this.status = why;
    openLobby();
  },
  // Forget everything. peer is cleared first, so late events from the old room are ignored.
  leave() {
    clearTimeout(this.timer);
    const p = this.peer;
    this.peer = null;
    this.role = null;
    this.conns = [];
    this.playing = false;
    this.status = '';
    this.n = 1;
    if (p) p.destroy();
  },
  send(m, not) {
    for (const c of this.conns) if (c !== not && c.open) c.send(m);
  },
  // Game data carries the seed of this match (s); anything left over from the last match is thrown away.
  game(m) {
    this.send({ k: 'g', s: this.seed, ...m });
  },
  // ---------- host ----------
  // Tell everyone their number after someone joins or leaves.
  roster() {
    this.n = this.conns.length + 1;
    this.conns.forEach((c, i) => c.send({ k: 'room', you: i + 1, n: this.n, busy: this.inGame }));
    if (scene === 'lobby') paintLobby();
  },
  // A friend is gone. Mid-game the others play on: the computer takes their seat, or their panel stops.
  lost(c) {
    const i = this.conns.indexOf(c);
    if (i < 0) return;
    this.conns.splice(i, 1);
    if (this.inGame && c.num !== null) {
      game.drop(c.num);
      this.send({ k: 'bye', p: c.num });
    }
    this.roster();
  },
  startGame(i) {
    this.seed = (Math.random() * 1e9) | 0;
    this.n = this.conns.length + 1;
    this.conns.forEach((c, j) => {
      c.num = j + 1;
      c.send({ k: 'start', i, s: this.seed, n: this.n, you: j + 1 });
    });
    this.you = 0;
    this.playing = true;
    playOnline(i);
  },
  // Friends are only connected to the host, so the host passes button logs on to the others.
  fromGuest(c, m) {
    c.seen = performance.now();
    if (m.k !== 'g' || !this.inGame || m.s !== this.seed || c.num === null) return;
    game.hear(c.num, m);
    if (m.log) this.send({ ...m, p: c.num }, c);
  },
  // ---------- guest ----------
  fromHost(m) {
    this.conns[0].seen = performance.now();
    if (m.k === 'no') this.fail(String(m.why));
    else if (m.k === 'room') {
      this.you = m.you;
      this.n = m.n;
      this.say(m.busy ? 'Abhi ek game chal raha hai, agle mein tum bhi.' : 'Host game shuru karega.');
    } else if (m.k === 'lobby') {
      this.playing = false;
      this.status = 'Host game chun raha hai...';
      openLobby();
    } else if (m.k === 'start' && GAMES[m.i]) {
      this.seed = m.s;
      this.n = m.n;
      this.you = m.you;
      this.playing = true;
      playOnline(m.i);
    } else if (m.k === 'bye' && this.inGame) game.drop(m.p);
    else if (m.k === 'g' && this.inGame && m.s === this.seed) game.hear(m.p || 0, m);
  },
  // ---------- every frame ----------
  // Called after the rules have run: send news 30 times a second, and always once more when the game ends.
  tick(dt) {
    if (!this.inGame) return;
    this.acc += dt;
    if (this.acc < 1 / 30 && !game.done) return;
    this.acc = 0;
    const m = game.pack();
    if (m) this.game(m);
  },
};
setInterval(() => {
  // a closed lid or lost Wi-Fi says nothing: notice the silence
  Net.send({ k: 'hi' });
  for (const c of [...Net.conns])
    if (c.seen && performance.now() - c.seen > 10000) {
      if (Net.role === 'guest') Net.fail('Host se connection toot gaya.');
      else {
        c.close();
        Net.lost(c);
      }
    }
}, 1000);
addEventListener('pagehide', () => Net.leave());
