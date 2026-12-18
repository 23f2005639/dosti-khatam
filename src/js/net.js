// Online rooms go through our own server (server/server.mjs on Azure): every phone and laptop talks only to it,
// so a Wi-Fi that blocks device-to-device traffic, or a phone on mobile data, can still play.
// P1 hosts and runs the match; the server passes messages between P1 and the friends.
// BUILD is a fingerprint of the code, made by build.py. Everyone must run the same code, so the server refuses
// a friend with another version.
const BUILD = window.BUILD || 'dev',
  MAX_PLAYERS = 4,
  // Served by our own server (or a local test server): use it. Opened as a file or from another site: use Azure.
  SERVER =
    location.protocol === 'http:' || location.hostname.endsWith('.cloudapp.azure.com')
      ? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`
      : 'wss://dostikhatam.southeastasia.cloudapp.azure.com/ws';
const WHY = {
  none: (c) => `Room ${c} nahi mila. Code check karo.`,
  version: () => 'Dono device pe game ka alag version hai. Dono page refresh karo.',
  full: () => 'Room bhar gaya hai.',
  busy: () => 'Server abhi bhara hua hai, thodi der mein try karo.',
};
// role: null (offline), host or guest. conns: the host has one per friend, a guest has one (the host).
// Messages all have a kind k:  room (your number, everyone's names), start, g (game data), bye (someone left), lobby,
// no (refused), hi, and from a friend: name.
const Net = {
  role: null,
  ws: null,
  conns: [],
  code: '',
  you: 0,
  n: 1,
  status: '',
  list: [], // a friend's copy of everyone's names, from the host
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
  // Open a room: the server gives back a 4-letter code.
  host() {
    this.leave();
    this.role = 'host';
    this.you = 0;
    this.n = 1;
    this.open({ k: 'host', v: BUILD }, 'Room ban raha hai...');
  },
  // Enter a friend's room. Give up after 12 s of silence.
  join(code) {
    this.leave();
    this.role = 'guest';
    this.code = code;
    this.open({ k: 'join', code, v: BUILD }, 'Room dhoondh rahe hain...');
  },
  // Connect to the server and wire its messages to the host or guest side.
  open(first, status) {
    if (!window.WebSocket) return this.fail('Ye browser online khel support nahi karta. Chrome ya Firefox mein kholo.');
    let ws;
    try {
      ws = this.ws = new WebSocket(SERVER);
    } catch {
      return this.fail('Online server tak nahi pahunche. Internet check karo.');
    }
    const mine = () => ws === this.ws; // events from an old socket are ignored
    ws.onopen = () => mine() && ws.send(JSON.stringify(first));
    ws.onmessage = (e) => {
      if (!mine()) return;
      let q;
      try {
        q = JSON.parse(e.data);
      } catch {
        return;
      }
      if (q && typeof q === 'object') this.server(q);
    };
    ws.onclose = () => {
      if (!mine()) return;
      this.fail(this.role === 'guest' && this.conns.length ? 'Host se connection toot gaya.' : 'Server se connection toot gaya. Internet check karo.');
    };
    this.timer = setTimeout(() => {
      if (mine() && !this.conns.length && this.role === 'guest') this.fail('Server se jawab nahi aaya. Internet check karo, phir try karo.');
    }, 12000);
    this.say(status);
  },
  // One message from the server.
  server(q) {
    if (q.k === 'err') return this.fail((WHY[q.why] || WHY.busy)(this.code));
    if (q.k === 'gone') return this.fail('Host chala gaya.');
    if (this.role === 'host') {
      if (q.k === 'code') {
        this.code = q.code;
        this.say('');
      } else if (q.k === '+') {
        const ws = this.ws;
        const c = {
          id: q.id,
          open: true,
          num: null,
          seen: performance.now(),
          send: (m) => ws.readyState === 1 && ws.send(JSON.stringify({ to: q.id, m })),
          close: () => ws.readyState === 1 && ws.send(JSON.stringify({ kick: q.id })),
        };
        this.conns.push(c);
        this.roster();
      } else if (q.k === '-') {
        const c = this.conns.find((c) => c.id === q.id);
        if (c) this.lost(c);
      } else if (q.k === 'm') {
        const c = this.conns.find((c) => c.id === q.id);
        if (c && q.m && typeof q.m === 'object') this.fromGuest(c, q.m);
      }
    } else if (q.k === 'joined') {
      const ws = this.ws;
      clearTimeout(this.timer);
      this.conns = [{ open: true, seen: performance.now(), send: (m) => ws.readyState === 1 && ws.send(JSON.stringify({ m })), close: () => ws.close() }];
      this.conns[0].send({ k: 'name', v: myName() });
      this.say('Jud gaye!');
    } else if (q.k === 'm' && this.conns.length && q.m && typeof q.m === 'object') {
      if (q.id === undefined) this.fromHost(q.m);
      else if (q.m.k === 'g' && this.inGame && q.m.s === this.seed) game.hear(q.m.p, q.m); // straight from a friend
    }
  },
  fail(why) {
    this.leave();
    this.status = why;
    openLobby();
  },
  // Forget everything. ws is cleared first, so late events from the old room are ignored.
  leave() {
    clearTimeout(this.timer);
    const ws = this.ws;
    this.ws = null;
    this.role = null;
    this.conns = [];
    this.playing = false;
    this.status = '';
    this.n = 1;
    if (ws) ws.close();
  },
  send(m, not) {
    for (const c of this.conns) if (c !== not && c.open) c.send(m);
  },
  // Game data carries the seed of this match (s); anything left over from the last match is thrown away.
  game(m) {
    this.send({ k: 'g', s: this.seed, ...m });
  },
  // The same, but a guest's message also goes straight to the other friends (used for live positions).
  shout(m) {
    const g = { k: 'g', s: this.seed, p: this.you, ...m };
    if (this.role === 'guest') this.ws?.readyState === 1 && this.ws.send(JSON.stringify({ m: g, all: 1 }));
    else this.send(g);
  },
  // ---------- host ----------
  // Everyone's names by player number: the host's own, then each friend's in the order they joined.
  names() {
    return [myName(), ...this.conns.map((c) => c.name || '')];
  },
  // Tell everyone their number and the names after someone joins, leaves or renames.
  roster() {
    this.n = this.conns.length + 1;
    const names = this.names();
    this.conns.forEach((c, i) => c.send({ k: 'room', you: i + 1, n: this.n, busy: this.inGame, names }));
    if (scene === 'lobby') paintLobby();
  },
  // A friend is gone. Mid-game the others play on: a bot takes over their fighter.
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
  startGame() {
    this.seed = (Math.random() * 1e9) | 0;
    this.n = this.conns.length + 1;
    this.opts = { mode: opt.mode, team: opt.team, diff: opt.diff, names: this.names() }; // the host's setup page
    this.conns.forEach((c, j) => {
      c.num = j + 1;
      c.send({ k: 'start', s: this.seed, n: this.n, you: j + 1, o: this.opts });
    });
    this.you = 0;
    this.playing = true;
    play(0);
  },
  // Friends are only connected to the host, so the host passes button logs on to the others.
  fromGuest(c, m) {
    c.seen = performance.now();
    if (m.k === 'name') {
      c.name = cleanName(m.v);
      return this.roster();
    }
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
      this.list = Array.isArray(m.names) ? m.names.map(cleanName) : [];
      this.say(m.busy ? 'Abhi ek game chal raha hai, agle mein tum bhi.' : 'Host game shuru karega.');
    } else if (m.k === 'lobby') {
      this.playing = false;
      this.status = 'Host game chun raha hai...';
      openLobby();
    } else if (m.k === 'start' && m.o && typeof m.o === 'object') {
      this.seed = m.s;
      this.n = m.n;
      this.you = m.you;
      this.opts = m.o;
      this.playing = true;
      play(this.you);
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
