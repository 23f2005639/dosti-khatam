// The whole website in one small process: it serves the built game (../index.html) and runs the online rooms.
// A room is only a mailbox. The host's browser runs the match; this server passes messages between the host and
// friends. Phones and laptops never connect to each other, so a strict Wi-Fi or mobile data cannot block them.
// Nothing is stored: rooms live in memory and vanish when the host leaves.
import http from 'node:http';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT) || 8080,
  PAGE = new URL('../index.html', import.meta.url),
  ABC = 'ABCDEFGHJKMNPQRTUVWXYZ', // no I, L, O or S: easy to misread
  MAX_GUESTS = 3, // 2v2 at most: the host and three friends
  MAX_ROOMS = 300,
  rooms = new Map(); // code -> { host, guests: Map(id -> socket), v, next }

// ---------- the page ----------
// Read and zipped again only when build.py has written a new one. The page is about 13 MB: a browser that already
// has this build gets "304 not modified" (a few bytes), and the rest get it zipped. Both save Azure bandwidth.
let page = null,
  pageTime = 0;
function readPage() {
  const t = fs.statSync(PAGE).mtimeMs;
  if (t !== pageTime) {
    const raw = fs.readFileSync(PAGE),
      tag = createHash('sha1').update(raw).digest('base64url');
    // shortcut: zips here (about 0.5 s), so the first visit after a deploy pauses rooms that long; zip in build.py if it bites
    page = { raw, gz: zlib.gzipSync(raw), tag: `"${tag}"`, gzTag: `"${tag}-gz"` };
    pageTime = t;
  }
  return page;
}
// The ETags the browser already has. Proxies may weaken them (W/) or add their own suffix.
const has = (req, tag) =>
  (req.headers['if-none-match'] || '').split(',').some((t) => t.trim().replace(/^W\//, '').replace(/-(gzip|zstd|br)"$/, '"') === tag);
const server = http.createServer((req, res) => {
  const path = (req.url || '/').split('?')[0];
  if (path === '/health') return res.end('ok');
  if (req.method !== 'GET' || (path !== '/' && path !== '/index.html')) {
    res.writeHead(404).end('not found');
    return;
  }
  try {
    const p = readPage(),
      zip = /\bgzip\b/.test(req.headers['accept-encoding'] || ''),
      tag = zip ? p.gzTag : p.tag,
      head = {
        'cache-control': 'no-cache', // always check for a new build, so friends get the same version
        etag: tag,
        vary: 'accept-encoding',
        'x-robots-tag': 'noindex',
      };
    if (has(req, tag)) return res.writeHead(304, head).end();
    res.writeHead(200, { ...head, 'content-type': 'text/html; charset=utf-8', ...(zip && { 'content-encoding': 'gzip' }) });
    res.end(zip ? p.gz : p.raw);
  } catch {
    res.writeHead(503).end('Game is being built, try again in a minute.');
  }
});

// ---------- rooms ----------
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 32 * 1024 });
const send = (ws, m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
function newCode() {
  for (;;) {
    const c = Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
    if (!rooms.has(c)) return c;
  }
}
function closeRoom(code) {
  const r = rooms.get(code);
  if (!r) return;
  rooms.delete(code);
  for (const g of r.guests.values()) {
    send(g, { k: 'gone' });
    g.close();
  }
}

// Client to server:  host {v}  |  join {code, v}  |  host only: {to: id, m} or {kick: id}  |  guest only: {m, all}
// Server to client:  code {code}  |  joined  |  err {why}  |  + {id}  |  - {id}  |  m {id?, m}  |  gone
wss.on('connection', (ws) => {
  ws.alive = true;
  ws.budget = 200; // messages allowed; refilled 100 a second, so a broken client cannot flood a room
  ws.on('pong', () => (ws.alive = true));
  ws.on('message', (raw) => {
    if (--ws.budget < 0) return;
    let q;
    try {
      q = JSON.parse(raw);
    } catch {
      return;
    }
    if (!q || typeof q !== 'object') return;
    const r = ws.room && rooms.get(ws.room);
    if (!ws.room) {
      // not in a room yet: open one, or join one
      const v = String(q.v || '').slice(0, 16);
      if (q.k === 'host') {
        if (rooms.size >= MAX_ROOMS) return send(ws, { k: 'err', why: 'busy' });
        ws.room = newCode();
        ws.host = true;
        rooms.set(ws.room, { host: ws, guests: new Map(), v, next: 1 });
        send(ws, { k: 'code', code: ws.room });
      } else if (q.k === 'join') {
        const room = rooms.get(String(q.code || '').toUpperCase());
        if (!room) return send(ws, { k: 'err', why: 'none' });
        if (room.v !== v) return send(ws, { k: 'err', why: 'version' });
        if (room.guests.size >= MAX_GUESTS) return send(ws, { k: 'err', why: 'full' });
        ws.room = String(q.code).toUpperCase();
        ws.id = room.next++;
        room.guests.set(ws.id, ws);
        send(ws, { k: 'joined' });
        send(room.host, { k: '+', id: ws.id });
      }
      return;
    }
    if (!r) return;
    if (ws.host) {
      if (q.kick !== undefined) r.guests.get(q.kick)?.close();
      else if (q.m !== undefined) {
        const g = r.guests.get(q.to);
        if (g) send(g, { k: 'm', m: q.m });
      }
    } else if (q.m !== undefined) {
      send(r.host, { k: 'm', id: ws.id, m: q.m });
      // all: a player's own position goes straight to the other friends too, one hop instead of two
      if (q.all) for (const [id, g] of r.guests) if (g !== ws) send(g, { k: 'm', id: ws.id, m: q.m });
    }
  });
  ws.on('close', () => {
    const r = ws.room && rooms.get(ws.room);
    if (!r) return;
    if (ws.host) closeRoom(ws.room);
    else if (r.guests.delete(ws.id)) send(r.host, { k: '-', id: ws.id });
  });
  ws.on('error', () => {});
});
// Refill message budgets, and drop sockets that stopped answering (a phone that lost signal says nothing).
setInterval(() => {
  for (const ws of wss.clients) ws.budget = Math.min(200, ws.budget + 100);
}, 1000);
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) ws.terminate();
    else {
      ws.alive = false;
      ws.ping();
    }
  }
}, 15000);

server.listen(PORT, () => {
  console.log(`dosti-khatam on :${PORT}`);
  try {
    readPage(); // zip the page now, not while the first visitor waits
  } catch {}
});
