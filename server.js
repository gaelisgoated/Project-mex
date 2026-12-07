// Tiny multiplayer relay + static file host.
//   npm install ws
//   node server.js            -> http://localhost:8080  and  ws://localhost:8080
// Clients send their pose ~15x/second; the server forwards it to everyone in the same room.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;                            // the game folder (index.html lives here)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };

const server = http.createServer((req, res) => {   // serve the game files so one command hosts everything
  let file = req.url.split('?')[0]; if (file === '/') file = '/index.html';
  const full = path.normalize(path.join(ROOT, file));
  if (!full.startsWith(ROOT) || path.basename(full) === 'server.js') { res.writeHead(403); return res.end(); }
  fs.readFile(full, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(full)] || 'application/octet-stream' }); res.end(data);
  });
});

const wss = new WebSocketServer({ server });
let nextId = 1;
const MAX_PER_ROOM = 8;

wss.on('connection', (ws) => {
  ws.id = String(nextId++); ws.room = null;
  ws.send(JSON.stringify({ t: 'hello', id: ws.id }));

  ws.on('message', (raw) => {
    if (raw.length > 512) return;                   // pose packets are tiny; ignore anything big
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (m.t === 'join' && typeof m.room === 'string') {
      const count = [...wss.clients].filter(c => c.room === m.room).length;
      if (count >= MAX_PER_ROOM) return;
      leave(ws); ws.room = m.room.slice(0, 20);
    } else if (m.t === 's' && ws.room && Array.isArray(m.p) && m.p.length === 13 && m.p.every(Number.isFinite)) {
      const out = JSON.stringify({ t: 's', id: ws.id, hue: m.hue | 0, p: m.p });
      for (const c of wss.clients) if (c !== ws && c.readyState === 1 && c.room === ws.room) c.send(out);
    }
  });
  ws.on('close', () => leave(ws));
});

function leave(ws) {                                // tell the old room this player is gone
  if (!ws.room) return;
  const out = JSON.stringify({ t: 'leave', id: ws.id });
  for (const c of wss.clients) if (c !== ws && c.readyState === 1 && c.room === ws.room) c.send(out);
  ws.room = null;
}

server.listen(PORT, () => console.log(`Game + multiplayer on http://localhost:${PORT}`));
