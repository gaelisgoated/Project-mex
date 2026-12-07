// Procedural textures: everything is drawn on canvases at startup, so the game needs no image files.
// Each maker returns { map, bump } so materials get colour AND surface relief.
(function () {
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  function canvas(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  }

  function noiseLayer(ctx, size, r, count, minA, maxA, minS, maxS, color) {
    for (let i = 0; i < count; i++) {
      const a = minA + r() * (maxA - minA);
      const s = minS + r() * (maxS - minS);
      ctx.fillStyle = color(a);
      ctx.fillRect(r() * size, r() * size, s, s);
    }
  }

  function toTex(c, repeat) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (repeat) t.repeat.set(repeat, repeat);
    t.anisotropy = 4;
    return t;
  }

  // Draw colour into one canvas and height into another with the same routine.
  function make(size, seed, paint, repeat) {
    const col = canvas(size), hei = canvas(size);
    const r = rng(seed);
    paint(col.getContext('2d'), hei.getContext('2d'), size, r);
    const map = toTex(col, repeat);
    map.encoding = THREE.sRGBEncoding;   // colour maps are sRGB, height maps are not
    return { map, bump: toTex(hei, repeat) };
  }

  const T = {};

  T.snow = () => make(512, 11, (c, h, s, r) => {
    c.fillStyle = '#eef4ff'; c.fillRect(0, 0, s, s);
    h.fillStyle = '#808080'; h.fillRect(0, 0, s, s);
    noiseLayer(c, s, r, 5000, 0, 1, 1, 4, a => `rgba(${190 + a * 60},${205 + a * 50},255,${0.25})`);
    noiseLayer(h, s, r, 3000, 0, 1, 2, 9, a => `rgba(${a > .5 ? 255 : 0},${a > .5 ? 255 : 0},${a > .5 ? 255 : 0},0.07)`);
    noiseLayer(c, s, r, 120, 0, 1, 1, 3, () => 'rgba(255,255,255,0.9)'); // sparkle
  }, 40);

  T.dirt = () => make(512, 21, (c, h, s, r) => {
    c.fillStyle = '#2b2118'; c.fillRect(0, 0, s, s);
    h.fillStyle = '#808080'; h.fillRect(0, 0, s, s);
    noiseLayer(c, s, r, 9000, 0, 1, 1, 6, a => `rgba(${30 + a * 60},${22 + a * 40},${14 + a * 25},0.5)`);
    noiseLayer(c, s, r, 600, 0, 1, 3, 10, a => `rgba(${50 + a * 30},${60 + a * 40},${30},0.25)`); // moss
    noiseLayer(h, s, r, 5000, 0, 1, 1, 7, a => `rgba(${a * 255},${a * 255},${a * 255},0.2)`);
  }, 50);

  T.bark = () => make(256, 31, (c, h, s, r) => {
    c.fillStyle = '#3b2a1d'; c.fillRect(0, 0, s, s);
    h.fillStyle = '#808080'; h.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {           // vertical cracks
      const x = r() * s, w = 1 + r() * 4, v = r();
      c.fillStyle = `rgba(${15 + v * 35},${10 + v * 22},${6 + v * 14},0.8)`;
      c.fillRect(x, 0, w, s);
      h.fillStyle = `rgba(${v > .5 ? 255 : 0},${v > .5 ? 255 : 0},${v > .5 ? 255 : 0},0.35)`;
      h.fillRect(x, 0, w, s);
    }
    noiseLayer(c, s, r, 1500, 0, 1, 1, 3, a => `rgba(${60 + a * 40},${55 + a * 30},${45},0.2)`);
  }, 1);

  T.pine = () => make(256, 41, (c, h, s, r) => {
    c.fillStyle = '#0f3a1e'; c.fillRect(0, 0, s, s);
    h.fillStyle = '#808080'; h.fillRect(0, 0, s, s);
    for (let i = 0; i < 700; i++) {          // needle strokes
      const x = r() * s, y = r() * s, a = r() * Math.PI * 2, l = 6 + r() * 14, v = r();
      c.strokeStyle = `rgba(${10 + v * 30},${60 + v * 70},${25 + v * 30},0.7)`;
      c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
      h.strokeStyle = `rgba(255,255,255,0.25)`; h.lineWidth = 1.5;
      h.beginPath(); h.moveTo(x, y); h.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); h.stroke();
    }
    // snow dusting
    noiseLayer(c, s, r, 500, 0, 1, 2, 6, () => 'rgba(240,248,255,0.55)');
  }, 2);

  T.wood = () => make(512, 51, (c, h, s, r) => {
    const plankH = s / 8;
    for (let p = 0; p < 8; p++) {
      const base = 70 + r() * 40;
      c.fillStyle = `rgb(${base + 40},${base + 8},${base - 25})`;
      c.fillRect(0, p * plankH, s, plankH);
      h.fillStyle = '#808080'; h.fillRect(0, p * plankH, s, plankH);
      for (let g = 0; g < 40; g++) {         // grain lines
        const y = p * plankH + r() * plankH;
        c.fillStyle = `rgba(40,20,5,${0.1 + r() * 0.2})`;
        c.fillRect(0, y, s, 1);
      }
      c.fillStyle = 'rgba(0,0,0,0.7)'; c.fillRect(0, p * plankH, s, 2); // seams
      h.fillStyle = '#000'; h.fillRect(0, p * plankH, s, 3);
    }
  }, 6);

  T.concrete = () => make(512, 61, (c, h, s, r) => {
    c.fillStyle = '#6b6e6c'; c.fillRect(0, 0, s, s);
    h.fillStyle = '#808080'; h.fillRect(0, 0, s, s);
    noiseLayer(c, s, r, 12000, 0, 1, 1, 5, a => `rgba(${70 + a * 70},${72 + a * 70},${70 + a * 65},0.35)`);
    noiseLayer(h, s, r, 6000, 0, 1, 1, 4, a => `rgba(${a * 255},${a * 255},${a * 255},0.25)`);
    for (let i = 0; i < 14; i++) {           // stains
      const x = r() * s, y = r() * s, rad = 20 + r() * 60;
      const g = c.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, 'rgba(20,25,15,0.45)'); g.addColorStop(1, 'rgba(20,25,15,0)');
      c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1.2; // cracks
    for (let i = 0; i < 6; i++) {
      let x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 12; k++) { x += (r() - .5) * 40; y += (r() - .3) * 40; c.lineTo(x, y); }
      c.stroke();
    }
  }, 4);

  T.labTile = () => make(512, 71, (c, h, s, r) => {
    const n = 4, t = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 120 + r() * 40;
      c.fillStyle = `rgb(${v - 25},${v + 10},${v - 5})`; c.fillRect(i * t, j * t, t, t);
    }
    h.fillStyle = '#808080'; h.fillRect(0, 0, s, s);
    c.fillStyle = 'rgba(10,15,10,0.9)'; h.fillStyle = '#000';
    for (let i = 0; i <= n; i++) {
      c.fillRect(i * t - 2, 0, 4, s); c.fillRect(0, i * t - 2, s, 4);
      h.fillRect(i * t - 3, 0, 6, s); h.fillRect(0, i * t - 3, s, 6);
    }
    noiseLayer(c, s, r, 8000, 0, 1, 1, 4, a => `rgba(30,35,20,${a * 0.3})`);
    for (let i = 0; i < 10; i++) {           // grime blotches
      const x = r() * s, y = r() * s, rad = 25 + r() * 70;
      const g = c.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, 'rgba(40,30,10,0.5)'); g.addColorStop(1, 'rgba(40,30,10,0)');
      c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 4; i++) {            // blood-red rust drips
      const x = r() * s, y = r() * s * .5;
      c.fillStyle = 'rgba(90,15,10,0.45)'; c.fillRect(x, y, 3 + r() * 3, 40 + r() * 120);
    }
  }, 5);

  T.labWall = () => make(512, 81, (c, h, s, r) => {
    c.fillStyle = '#7d8a80'; c.fillRect(0, 0, s, s);
    h.fillStyle = '#808080'; h.fillRect(0, 0, s, s);
    noiseLayer(c, s, r, 9000, 0, 1, 1, 5, a => `rgba(${90 + a * 60},${105 + a * 55},${95 + a * 50},0.3)`);
    c.fillStyle = 'rgba(30,45,30,0.55)'; c.fillRect(0, s * 0.62, s, s * 0.38);     // dirty lower band
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(0, s * 0.62, s, 3);
    for (let i = 0; i < 24; i++) {           // peeling patches
      const x = r() * s, y = r() * s, w = 15 + r() * 50, hh = 15 + r() * 50;
      c.fillStyle = `rgba(${40 + r() * 40},${45 + r() * 40},${35 + r() * 30},0.5)`;
      c.fillRect(x, y, w, hh);
      h.fillStyle = 'rgba(0,0,0,0.5)'; h.fillRect(x, y, w, hh);
    }
    for (let i = 0; i < 18; i++) {           // streaks
      const x = r() * s; const g = c.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, 'rgba(20,25,15,0)'); g.addColorStop(1, 'rgba(20,25,15,0.5)');
      c.fillStyle = g; c.fillRect(x, 0, 2 + r() * 6, s);
    }
  }, 3);

  T.metal = () => make(256, 91, (c, h, s, r) => {
    c.fillStyle = '#5b6168'; c.fillRect(0, 0, s, s);
    h.fillStyle = '#808080'; h.fillRect(0, 0, s, s);
    for (let i = 0; i < 400; i++) {          // brushed streaks
      const y = r() * s; c.fillStyle = `rgba(${130 + r() * 80},${135 + r() * 80},${140 + r() * 80},0.12)`;
      c.fillRect(0, y, s, 1);
    }
    noiseLayer(c, s, r, 400, 0, 1, 3, 14, () => 'rgba(110,50,15,0.35)');            // rust
    noiseLayer(h, s, r, 400, 0, 1, 3, 14, () => 'rgba(255,255,255,0.15)');
    c.fillStyle = 'rgba(0,0,0,0.5)';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillRect(8 + i * 80, 8 + j * 80, 5, 5); } // rivets
  }, 2);

  T.stone = () => make(256, 101, (c, h, s, r) => {
    c.fillStyle = '#5a5f63'; c.fillRect(0, 0, s, s);
    h.fillStyle = '#808080'; h.fillRect(0, 0, s, s);
    noiseLayer(c, s, r, 5000, 0, 1, 1, 4, a => `rgba(${70 + a * 60},${75 + a * 60},${75 + a * 55},0.4)`);
    noiseLayer(c, s, r, 350, 0, 1, 4, 16, () => 'rgba(40,70,35,0.45)');              // lichen
    noiseLayer(h, s, r, 3000, 0, 1, 1, 5, a => `rgba(${a * 255},${a * 255},${a * 255},0.3)`);
  }, 1);

  T.gift = (hue) => make(128, 111 + hue, (c, h, s, r) => {
    c.fillStyle = `hsl(${hue},75%,45%)`; c.fillRect(0, 0, s, s);
    h.fillStyle = '#808080'; h.fillRect(0, 0, s, s);
    c.fillStyle = 'rgba(255,255,255,0.18)';
    for (let i = -s; i < s * 2; i += 22) { c.save(); c.translate(i, 0); c.rotate(.6); c.fillRect(0, -s, 8, s * 3); c.restore(); }
    c.fillStyle = '#f2d36b'; c.fillRect(s / 2 - 9, 0, 18, s); c.fillRect(0, s / 2 - 9, s, 18);
    h.fillStyle = '#fff'; h.fillRect(s / 2 - 9, 0, 18, s); h.fillRect(0, s / 2 - 9, s, 18);
  }, 1);

  T.plaid = () => make(128, 121, (c, h, s, r) => {   // cosy red tiles for the lobby cabin walls
    c.fillStyle = '#7a1a1a'; c.fillRect(0, 0, s, s);
    h.fillStyle = '#808080'; h.fillRect(0, 0, s, s);
    c.fillStyle = 'rgba(0,0,0,0.35)';
    for (let i = 0; i < s; i += 32) { c.fillRect(i, 0, 12, s); c.fillRect(0, i, s, 12); }
    c.fillStyle = 'rgba(240,220,170,0.25)';
    for (let i = 16; i < s; i += 32) { c.fillRect(i, 0, 3, s); c.fillRect(0, i, s, 3); }
  }, 4);

  T.fur = (hue) => make(256, 131 + (hue | 0), (c, h, s, r) => {
    c.fillStyle = `hsl(${hue},12%,22%)`; c.fillRect(0, 0, s, s);
    h.fillStyle = '#808080'; h.fillRect(0, 0, s, s);
    for (let i = 0; i < 2500; i++) {         // fur strands
      const x = r() * s, y = r() * s, l = 4 + r() * 9, v = r();
      c.strokeStyle = `hsla(${hue},${10 + v * 14}%,${14 + v * 30}%,0.7)`; c.lineWidth = 1;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * 3, y + l); c.stroke();
      h.strokeStyle = `rgba(${v > .5 ? 255 : 0},${v > .5 ? 255 : 0},${v > .5 ? 255 : 0},0.3)`;
      h.beginPath(); h.moveTo(x, y); h.lineTo(x, y + l); h.stroke();
    }
  }, 2);

  T.cache = {};
  T.get = (name, arg) => {
    const key = name + (arg !== undefined ? ':' + arg : '');
    return T.cache[key] || (T.cache[key] = T[name](arg));
  };
  // Make a standard material from a named texture set.
  T.mat = (name, opts = {}) => {
    const t = T.get(name, opts.arg);
    const m = new THREE.MeshStandardMaterial(Object.assign({
      map: t.map, bumpMap: t.bump, bumpScale: opts.bumpScale ?? 1.5,
      roughness: opts.roughness ?? 0.9, metalness: opts.metalness ?? 0.0,
    }, opts.extra || {}));
    if (opts.repeat) { // clone so different meshes can tile differently
      m.map = t.map.clone(); m.bumpMap = t.bump.clone();
      m.map.needsUpdate = m.bumpMap.needsUpdate = true;
      m.map.repeat.set(opts.repeat[0], opts.repeat[1]); m.bumpMap.repeat.set(opts.repeat[0], opts.repeat[1]);
    }
    return m;
  };

  window.Tex = T; window.rngSeed = rng;
})();
