// Game flow: lobby -> map (collect items, avoid the monster) -> escape or get caught -> back to lobby.
(function () {
  const E = Engine, V3 = THREE.Vector3;
  const G = { state: 'lobby', world: null, monster: null, got: 0, time: 0, t: 0, over: 0, head: new V3() };

  // ---------- audio (procedural, no files) ----------
  const A = { ctx: null };
  A.start = function () {
    if (A.ctx) return;
    try {
      const ctx = A.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      A.noiseBuf = buf;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = A.windF = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400;
      A.wind = ctx.createGain(); A.wind.gain.value = 0;
      src.connect(f); f.connect(A.wind); A.wind.connect(ctx.destination); src.start();
    } catch (e) { A.ctx = null; }
  };
  A.mood = (name) => { if (!A.ctx) return; A.wind.gain.value = name === 'forest' ? 0.35 : name === 'lab' ? 0.12 : 0.08; A.windF.frequency.value = name === 'lab' ? 180 : 420; };
  A.beat = function (intensity) {
    if (!A.ctx || intensity <= 0) return;
    const o = A.ctx.createOscillator(), g = A.ctx.createGain(); o.frequency.value = 55; o.type = 'sine';
    g.gain.setValueAtTime(0.0001, A.ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.5 * intensity, A.ctx.currentTime + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, A.ctx.currentTime + 0.25); o.connect(g); g.connect(A.ctx.destination);
    o.start(); o.stop(A.ctx.currentTime + 0.3);
  };
  A.ding = function (f = 880) {
    if (!A.ctx) return; const o = A.ctx.createOscillator(), g = A.ctx.createGain(); o.frequency.value = f; o.type = 'triangle';
    g.gain.setValueAtTime(0.3, A.ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, A.ctx.currentTime + 0.6);
    o.connect(g); g.connect(A.ctx.destination); o.start(); o.stop(A.ctx.currentTime + 0.6);
  };
  A.scream = function () {
    if (!A.ctx) return; const s = A.ctx.createBufferSource(); s.buffer = A.noiseBuf; const g = A.ctx.createGain(), f = A.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 1500; g.gain.setValueAtTime(0.7, A.ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, A.ctx.currentTime + 1.2);
    s.connect(f); f.connect(g); g.connect(A.ctx.destination); s.start();
  };

  // ---------- world loading ----------
  function clearWorld() {
    E.scene.remove(E.world);
    E.world.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    E.world = new THREE.Group(); E.scene.add(E.world);
    E.scene.fog = null; E.scene.background = null;
    G.monster = null;
  }
  function load(name) {
    clearWorld();
    G.world = name === 'lobby' ? Worlds.lobby((target) => load(target)) : Worlds[name]();
    G.name = name; G.state = name === 'lobby' ? 'lobby' : 'play'; G.got = 0; G.time = 0; G.over = 0;
    E.teleport(G.world.spawn[0], 0, G.world.spawn[1]);
    A.mood(name);
    if (name !== 'lobby') {
      G.monster = new Monster(E.world, G.world);
      E.toast(G.world.name.toUpperCase() + '\n' + (G.world.objective === 'relics' ? 'Collect 5 relics, then reach the gate' : 'Collect 4 power cells, then reach the hatch'), 5, '#ffcf80');
    } else E.toast('HOLIDAY LOBBY\nJump into a portal to begin', 4, '#9fe8ff');
    if (window.Net) Net.join(name);
  }
  G.load = load;
  E.onMenu = () => { if (G.state !== 'lobby') load('lobby'); };
  E.onFell = () => { /* fell out of the map: just respawn */ };
  addEventListener('keydown', e => { if (e.code === 'KeyR' && G.state !== 'lobby') load('lobby'); });

  const total = () => (G.world.relics || []).length;

  function collect(r) {
    r.got = true; r.group.visible = false; if (r.light) r.light.visible = false;
    G.got++; A.ding(660 + G.got * 120); G.monster && G.monster.bump(G.got);
    if (G.got >= total()) { G.world.exit.activate(); E.toast('ALL COLLECTED!\nRun to the exit!', 4, '#8dffb0'); A.ding(1200); }
    else E.toast(G.got + ' / ' + total() + ' collected\nIt is getting faster...', 3, '#ffe08a');
  }

  function finish(win) {
    G.state = 'over'; G.over = 4;
    if (win) { E.toast('YOU ESCAPED!', 4, '#8dffb0'); A.ding(1000); setTimeout(() => A.ding(1320), 250); }
    else { E.toast('CAUGHT!', 4, '#ff5a5a'); A.scream(); }
  }

  let beatT = 0;
  E.onFrame = function (dt) {
    G.t += dt;
    const w = G.world; if (!w) return;
    E.headWorld(G.head);
    // keep inside the map
    const b = w.bounds, rp = E.rig.position;
    rp.x = Math.max(b.x0 - E.camera.position.x, Math.min(b.x1 - E.camera.position.x, rp.x));
    rp.z = Math.max(b.z0 - E.camera.position.z, Math.min(b.z1 - E.camera.position.z, rp.z));
    w.update(dt, G.t, G.head);
    if (window.Net) Net.tick(dt);

    if (G.state === 'play') {
      G.time += dt;
      for (const r of w.relics) {
        if (r.got) continue;
        if (G.head.distanceTo(r.pos) < 1.2 || E.hands.some(h => h.world.distanceTo(r.pos) < 0.9)) collect(r);
      }
      if (w.exit.active && Math.hypot(G.head.x - w.exit.pos.x, G.head.z - w.exit.pos.z) < w.exit.radius && G.head.y < 7) finish(true);
      if (G.monster && G.state === 'play') {
        if (G.monster.update(dt, G.head)) finish(false);
        const d = G.monster.distTo(G.head);
        beatT -= dt;
        if (d < 30 && beatT <= 0) { A.beat(1 - d / 30); beatT = 0.25 + d / 30 * 0.9; }
      }
      let nearest = 1e9; w.relics.forEach(r => { if (!r.got) nearest = Math.min(nearest, G.head.distanceTo(r.pos)); });
      const lines = [w.name, (w.objective === 'relics' ? 'Relics: ' : 'Cells: ') + G.got + '/' + total(),
        w.exit.active ? 'EXIT OPEN - RUN!' : (nearest < 1e8 ? 'Nearest: ' + Math.round(nearest) + ' m' : ''),
        G.monster ? (G.monster.grace > 0 ? 'It is sleeping... ' + Math.ceil(G.monster.grace) : 'Monster: ' + Math.round(G.monster.distTo(G.head)) + ' m') : ''];
      if ((G.t * 4 | 0) !== G._hudK) { G._hudK = G.t * 4 | 0; E.setHud(lines); }
    } else if (G.state === 'over') {
      G.over -= dt; if (G.over <= 0) load('lobby');
    } else if ((G.t * 2 | 0) !== G._hudK) { G._hudK = G.t * 2 | 0; E.setHud(['Holiday Lobby', 'Portals: left = Lab', 'right = Forest', 'B / Y = back to lobby']); }
  };

  // ---------- start screen ----------
  function boot() {
    E.init();
    load('lobby');
    const params = new URLSearchParams(location.search);
    // multiplayer: ?server=wss://host overrides; otherwise connect back to the host that served the page
    const srv = params.get('server') || (location.protocol.startsWith('http') && params.get('mp') !== '0'
      ? (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host : null);
    if (srv) Net.connect(srv);
    const ui = document.getElementById('ui'), vrBtn = document.getElementById('vr'), deskBtn = document.getElementById('desk'), msg = document.getElementById('msg');
    const hide = () => { ui.style.display = 'none'; A.start(); A.mood(G.name); };
    deskBtn.onclick = hide;
    if (navigator.xr && navigator.xr.isSessionSupported) {
      navigator.xr.isSessionSupported('immersive-vr').then(ok => {
        if (ok) vrBtn.style.display = 'inline-block'; else msg.textContent = 'VR not detected here. Open this page in the Quest browser for VR, or play on desktop.';
      });
    } else msg.textContent = 'WebXR not available. Use the Quest browser over HTTPS for VR, or play on desktop.';
    vrBtn.onclick = () => E.enterVR().then(hide).catch(e => { msg.textContent = 'Could not start VR: ' + e.message; });
  }
  window.Game = G;
  addEventListener('load', boot);
})();
