// Shared helpers for building the lobby and the two maps.
(function () {
  const V3 = THREE.Vector3;
  const W = { matCache: {}, glowCache: null };

  W.rng = (seed) => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

  // one shared material per texture name, tiling controlled by UVs (see tileUV)
  W.mat = (name, arg, extra) => {
    const key = name + ':' + (arg ?? '') + ':' + (extra ? JSON.stringify(extra) : '');
    if (!W.matCache[key]) {
      const t = Tex.get(name, arg);
      const map = t.map.clone(), bump = t.bump.clone();
      map.repeat.set(1, 1); bump.repeat.set(1, 1);
      map.encoding = THREE.sRGBEncoding; map.needsUpdate = bump.needsUpdate = true;
      W.matCache[key] = new THREE.MeshStandardMaterial(Object.assign({ map, bumpMap: bump, bumpScale: 1.6, roughness: 0.92, metalness: 0 }, extra || {}));
    }
    return W.matCache[key];
  };
  W.flat = (color, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85 }, extra || {}));
  W.glow = (color, intensity = 1.2) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity });

  // Make a BoxGeometry's UVs world-scaled so one texture tile covers `tile` metres.
  W.boxGeo = (w, h, d, tile) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
      const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile);
    }
    return g;
  };

  // Box with optional collider. opts: tile, collide(true), parent
  W.box = (parent, w, h, d, matName, x, y, z, opts = {}) => {
    const mat = typeof matName === 'string' ? W.mat(matName, opts.arg, opts.extra) : matName;
    const m = new THREE.Mesh(W.boxGeo(w, h, d, opts.tile || 3), mat);
    m.position.set(x, y, z); parent.add(m);
    if (opts.collide !== false) Engine.addBox(x, y, z, w, h, d);
    return m;
  };

  // Instanced mesh from an array of Matrix4 (frustum culling off: r128 would cull by the base geometry)
  W.inst = (parent, geo, mat, mats) => {
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, mats.length));
    mats.forEach((m, i) => im.setMatrixAt(i, m)); im.count = mats.length;
    im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; parent.add(im); return im;
  };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new V3(), _s = new V3();
  W.M = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
    _q.setFromEuler(_e.set(rx, ry, rz)); return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
  };

  W.glowTex = () => {
    if (W.glowCache) return W.glowCache;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return (W.glowCache = new THREE.CanvasTexture(c));
  };
  W.sprite = (parent, color, size, x, y, z, opacity = 0.9) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: W.glowTex(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.set(size, size, 1); s.position.set(x, y, z); parent.add(s); return s;
  };

  // Gradient sky dome + stars (not affected by fog)
  W.sky = (parent, top, bottom, stars = 900) => {
    const c = document.createElement('canvas'); c.width = 4; c.height = 256;
    const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, top); g.addColorStop(0.55, bottom); g.addColorStop(1, bottom);
    x.fillStyle = g; x.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(380, 24, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false }));
    dome.renderOrder = -2; parent.add(dome);
    const r = W.rng(5), pos = new Float32Array(stars * 3);
    for (let i = 0; i < stars; i++) {
      const th = r() * Math.PI * 2, ph = Math.acos(r() * 0.95), R = 360;
      pos[i * 3] = Math.sin(ph) * Math.cos(th) * R; pos[i * 3 + 1] = Math.cos(ph) * R; pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * R;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false, depthWrite: false }));
    pts.renderOrder = -1; parent.add(pts);
    return dome;
  };
  W.moon = (parent, x, y, z, size, color) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(size, 24, 16), new THREE.MeshBasicMaterial({ color, fog: false }));
    m.position.set(x, y, z); parent.add(m);
    W.sprite(parent, color, size * 5, x, y, z, 0.35).material.fog = false;
    return m;
  };

  // Falling snow (or drifting ash/dust) that follows the player
  W.particles = (parent, count, area, fall, color, size) => {
    const pos = new Float32Array(count * 3), r = W.rng(9);
    for (let i = 0; i < count; i++) { pos[i * 3] = (r() - .5) * area; pos[i * 3 + 1] = r() * 22; pos[i * 3 + 2] = (r() - .5) * area; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: W.glowTex(), color, size, transparent: true, depthWrite: false, opacity: 0.9 }));
    pts.frustumCulled = false; parent.add(pts);
    return (dt, t, pp) => {
      const a = geo.attributes.position.array, hx = area / 2;
      for (let i = 0; i < count; i++) {
        const j = i * 3;
        a[j] += Math.sin(t * 0.7 + i) * 0.25 * dt;
        a[j + 1] -= fall * dt;
        if (a[j + 1] < 0) a[j + 1] = 22;
        if (a[j] - pp.x > hx) a[j] -= area; else if (a[j] - pp.x < -hx) a[j] += area;   // world-space snow wraps around the player
        if (a[j + 2] - pp.z > hx) a[j + 2] -= area; else if (a[j + 2] - pp.z < -hx) a[j + 2] += area;
      }
      geo.attributes.position.needsUpdate = true;
    };
  };

  // Flat text sign
  W.sign = (parent, text, w, h, fg, bg, x, y, z, ry = 0, border) => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w);
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    if (border) { g.strokeStyle = border; g.lineWidth = 14; g.strokeRect(10, 10, c.width - 20, c.height - 20); }
    g.fillStyle = fg; g.font = `bold ${Math.round(c.height * 0.36)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    text.split('\n').forEach((l, i, arr) => g.fillText(l, c.width / 2, c.height / 2 + (i - (arr.length - 1) / 2) * c.height * 0.4));
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m;
  };

  // Pick scattered points with minimum spacing, avoiding keep-out circles.
  W.scatter = (rand, count, radius, minDist, avoid, tries = 40) => {
    const pts = [];
    for (let n = 0; n < count; n++) for (let k = 0; k < tries; k++) {
      const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * radius;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (avoid.some(v => Math.hypot(x - v[0], z - v[1]) < v[2])) continue;
      if (pts.some(p => Math.hypot(x - p[0], z - p[1]) < minDist)) continue;
      pts.push([x, z]); break;
    }
    return pts;
  };

  // big ground plane with a tiling texture (tile = metres per texture repeat)
  W.ground = (parent, size, matName, tile, extra) => {
    const m = W.mat(matName, undefined, extra);
    const g = new THREE.PlaneGeometry(size, size); const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * size / tile, uv.getY(i) * size / tile);
    const mesh = new THREE.Mesh(g, m); mesh.rotation.x = -Math.PI / 2; parent.add(mesh); return mesh;
  };

  W.setScene = (bg, fogColor, fogDensity) => {
    Engine.scene.background = new THREE.Color(bg);
    Engine.scene.fog = new THREE.FogExp2(fogColor, fogDensity);
  };

  window.W = W;
})();
