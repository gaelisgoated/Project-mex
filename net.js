// Optional multiplayer client. Add ?server=wss://your-host to the page URL to turn it on (see MULTIPLAYER_GUIDE.md).
(function () {
  const V3 = THREE.Vector3, Q = THREE.Quaternion;
  const Net = { ws: null, id: null, remotes: new Map(), room: 'lobby', acc: 0, on: false };

  Net.connect = function (url) {
    const ws = Net.ws = new WebSocket(url);
    ws.onopen = () => { Net.on = true; Net.tries = 0; Net.join(Net.room); };
    ws.onclose = () => {                            // auto-reconnect, but give up after a few failed tries (e.g. no server on this host)
      Net.on = false; Net.clear();
      if ((Net.tries = (Net.tries || 0) + 1) <= 5) setTimeout(() => Net.connect(url), 3000);
    };
    ws.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.t === 'hello') Net.id = m.id;
      else if (m.t === 's') Net.onState(m);
      else if (m.t === 'leave') Net.drop(m.id);
    };
  };
  Net.send = (o) => { if (Net.ws && Net.ws.readyState === 1) Net.ws.send(JSON.stringify(o)); };
  Net.join = (room) => { Net.room = room; Net.clear(); Net.send({ t: 'join', room }); };
  Net.clear = () => { Net.remotes.forEach(r => Engine.scene.remove(r.av.group)); Net.remotes.clear(); };
  Net.drop = (id) => { const r = Net.remotes.get(id); if (r) { Engine.scene.remove(r.av.group); Net.remotes.delete(id); } };

  Net.onState = function (m) {
    let r = Net.remotes.get(m.id);
    if (!r) {
      r = { av: Engine.makeAvatar(m.hue || 215, false), tgt: null, seen: 0, hp: new V3(), hq: new Q(), l: new V3(), r: new V3() };
      Engine.scene.add(r.av.group); Net.remotes.set(m.id, r);
      r.hp.fromArray(m.p, 0); r.hq.fromArray(m.p, 3); r.l.fromArray(m.p, 7); r.r.fromArray(m.p, 10);
    }
    r.tgt = m.p; r.seen = performance.now();
  };

  const _h = new V3(), _q = new Q();
  Net.tick = function (dt) {
    if (!Net.on) return;
    Net.acc += dt;
    if (Net.acc > 1 / 15) {                       // send ~15 times per second
      Net.acc = 0;
      Engine.headWorld(_h); Engine.camera.getWorldQuaternion(_q);
      const l = Engine.hands[0].world, r = Engine.hands[1].world, f = (n) => Math.round(n * 100) / 100;
      Net.send({ t: 's', hue: 215, p: [_h.x, _h.y, _h.z, _q.x, _q.y, _q.z, _q.w, l.x, l.y, l.z, r.x, r.y, r.z].map(f) });
    }
    const now = performance.now();
    Net.remotes.forEach((r, id) => {              // smooth toward the last packet; forget silent players
      if (now - r.seen > 4000) return Net.drop(id);
      const p = r.tgt, k = Math.min(1, dt * 12);
      r.hp.lerp(_h.set(p[0], p[1], p[2]), k); r.hq.slerp(_q.set(p[3], p[4], p[5], p[6]), k);
      r.l.lerp(_h.set(p[7], p[8], p[9]), k); r.r.lerp(_h.set(p[10], p[11], p[12]), k);
      r.av.update(r.hp, r.hq, r.l, r.r);
    });
  };
  window.Net = Net;
})();
