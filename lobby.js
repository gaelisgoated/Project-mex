// Christmas lobby: a big snowy village square with a giant tree, lodge, pond, sleigh and two portals.
window.Worlds = window.Worlds || {};
Worlds.lobby = function (onPortal) {
  const E = Engine, g = E.world, R = W.rng(2024);
  const M = W.M;
  E.clearColliders();
  W.setScene(0x0b1433, 0x16224a, 0.0048);

  g.add(new THREE.AmbientLight(0x8a9bd0, 0.8));
  const moonLight = new THREE.DirectionalLight(0xa9bcff, 0.85); moonLight.position.set(-60, 90, 40); g.add(moonLight);
  W.sky(g, '#050a22', '#27386e', 1200);
  W.moon(g, -150, 170, -200, 16, 0xf4f1d8);
  W.ground(g, 460, 'snow', 5, { roughness: 0.75 });

  const twinkle = [];                      // glow materials we animate
  const lightMats = [0xff2a2a, 0x2aff55, 0xffd02a, 0x3a8cff].map(c => { const m = W.glow(c, 1.4); twinkle.push(m); return m; });
  const sphereLo = new THREE.SphereGeometry(0.13, 8, 6);
  function lightsInstanced(list) {         // list[i] = array of matrices for colour i
    list.forEach((mats, i) => W.inst(g, sphereLo, lightMats[i], mats));
  }
  const newBuckets = () => [[], [], [], []];

  function coneGeo(r, h, seg) {            // cone with world-scaled UVs so needles stay small
    const geo = new THREE.ConeGeometry(r, h, seg, 1, true), uv = geo.attributes.uv;
    const su = Math.PI * 2 * r / 2.5, sv = Math.hypot(r, h) / 2.5;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    return geo;
  }
  const pine = W.mat('pine', undefined, { side: THREE.DoubleSide, bumpScale: 2.2 });
  const bark = W.mat('bark');

  // ===== giant central tree =====
  const treeLights = newBuckets();
  (function giantTree() {
    const tg = new THREE.Group(); g.add(tg);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.9, 5, 12), bark); trunk.position.y = 2.5; tg.add(trunk);
    E.addCyl(0, 0, 1.6, 6);
    const tiers = [[8.2, 6.5, 3.2], [6.6, 6.2, 8.2], [5.0, 5.8, 13], [3.4, 5.2, 17.6]];
    const ornGroups = [[], [], []];
    tiers.forEach(([r, h, y0], ti) => {
      const cone = new THREE.Mesh(coneGeo(r, h, 28), pine); cone.position.y = y0 + h / 2; tg.add(cone);
      E.addCyl(0, 0, r * 0.5, h * 0.55, y0);
      const n = 80 + ti * -10;
      for (let i = 0; i < n; i++) {                      // spiral string lights
        const f = i / n, y = y0 + 0.4 + f * (h - 0.6), rr = r * (1 - (y - y0) / h) * 0.97;
        const a = f * Math.PI * 2 * 5 + ti;
        treeLights[i % 4].push(M(Math.cos(a) * rr, y, Math.sin(a) * rr));
      }
      for (let i = 0; i < 16; i++) {                     // ornaments
        const y = y0 + 0.8 + R() * (h - 1.6), rr = r * (1 - (y - y0) / h) * 0.9, a = R() * Math.PI * 2;
        ornGroups[i % 3].push(M(Math.cos(a) * rr, y, Math.sin(a) * rr));
      }
    });
    [0xd4af37, 0xcc2222, 0x2b6cdb].forEach((c, i) =>
      W.inst(tg, new THREE.SphereGeometry(0.38, 12, 10), new THREE.MeshStandardMaterial({ color: c, metalness: 0.9, roughness: 0.18 }), ornGroups[i]));
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), W.glow(0xffe27a, 2));
    star.scale.set(1, 1, 0.45); star.position.y = 23.4; tg.add(star);
    W.sprite(tg, 0xffe08a, 11, 0, 23.4, 0, 0.8);
    const l = new THREE.PointLight(0xffd9a0, 1.5, 75); l.position.set(0, 9, 0); tg.add(l);
    E.starMesh = star;
  })();

  // ===== presents around the tree (stackable + climbable) =====
  const hues = [0, 120, 200, 45, 290];
  for (let i = 0; i < 46; i++) {
    const a = R() * Math.PI * 2, d = 10 + R() * 9;
    const w = 0.9 + R() * 1.8, h = 0.7 + R() * 1.6, dd = 0.9 + R() * 1.8, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const b = W.box(g, w, h, dd, 'gift', Math.round(x), h / 2, Math.round(z), { arg: hues[i % 5], tile: Math.max(w, dd, h) });
    b.rotation.y = 0;
    if (R() > 0.5) W.box(g, w * 0.6, h * 0.6, dd * 0.6, 'gift', b.position.x, h + h * 0.3, b.position.z, { arg: hues[(i + 2) % 5], tile: w });
  }

  // ===== decorated pine forest ring =====
  const avoid = [[0, 0, 22], [0, -55, 26], [38, -6, 14], [-38, -6, 14], [28, 28, 14], [-28, 30, 14], [0, 33, 8]];
  const spots = W.scatter(R, 80, 82, 8, avoid);
  const trunkM = [], c1 = [], c2 = [], c3 = [], tl = newBuckets();
  const tiersS = [[2.9, 3.4, 3.6], [2.3, 3.0, 5.8], [1.6, 2.6, 7.9]];
  function smallTree(x, z, s) {
    trunkM.push(M(x, 0, z, s, s, s));
    [c1, c2, c3].forEach((arr, i) => arr.push(M(x, tiersS[i][2] * s, z, s, s, s)));
    E.addCyl(x, z, 0.55 * s, 3 * s);
    tiersS.forEach(([r, h, y], i) => E.addCyl(x, z, r * s * 0.5, h * s * 0.5, (y - h / 2) * s));
    for (let k = 0; k < 28; k++) {
      const ti = k % 3, [r, h, y] = tiersS[ti], f = Math.floor(k / 3) / 9, yy = (y - h / 2 + 0.3 + f * (h - 0.4)) * s;
      const rr = r * (1 - f) * 0.95 * s, a = f * 9 + k;
      tl[k % 4].push(M(x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr));
    }
  }
  spots.forEach(p => smallTree(p[0], p[1], 0.8 + R() * 0.7));
  for (let i = 0; i < 70; i++) {            // big dark border trees so the world feels enclosed
    const a = (i / 70) * Math.PI * 2, d = 90 + R() * 4;
    smallTree(Math.cos(a) * d, Math.sin(a) * d, 2 + R() * 0.8);
  }
  W.inst(g, new THREE.CylinderGeometry(0.4, 0.55, 3, 8).translate(0, 1.5, 0), bark, trunkM);
  [c1, c2, c3].forEach((arr, i) => W.inst(g, coneGeo(tiersS[i][0], tiersS[i][1], 12), pine, arr));
  lightsInstanced(tl);
  lightsInstanced(treeLights);

  // ===== lodge =====
  const lodge = new THREE.Group(); g.add(lodge);
  const LZ = -55, LW = 34, LD = 20, LH = 7.5, T = 0.7;
  W.box(lodge, LW, LH, T, 'wood', 0, LH / 2, LZ - LD / 2, { tile: 4 });                            // back
  W.box(lodge, T, LH, LD, 'wood', -LW / 2, LH / 2, LZ, { tile: 4 });                               // sides
  W.box(lodge, T, LH, LD, 'wood', LW / 2, LH / 2, LZ, { tile: 4 });
  const fz = LZ + LD / 2, doorW = 6, doorH = 4.6, sideW = (LW - doorW) / 2;                          // front with doorway
  W.box(lodge, sideW, LH, T, 'wood', -(doorW / 2 + sideW / 2), LH / 2, fz, { tile: 4 });
  W.box(lodge, sideW, LH, T, 'wood', doorW / 2 + sideW / 2, LH / 2, fz, { tile: 4 });
  W.box(lodge, doorW, LH - doorH, T, 'wood', 0, doorH + (LH - doorH) / 2, fz, { tile: 4 });
  W.box(lodge, LW, 0.4, LD, 'wood', 0, LH + 0.2, LZ, { tile: 4 });                                  // ceiling slab
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(LW, LD), W.mat('wood')); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.03, LZ);
  floor.material = floor.material.clone(); floor.material.map = floor.material.map.clone(); floor.material.map.repeat.set(LW / 4, LD / 4); floor.material.map.needsUpdate = true;
  floor.material.bumpMap = floor.material.map; lodge.add(floor);
  const roofMat = W.mat('snow', undefined, { roughness: 1 });
  for (const s of [-1, 1]) {                                                                         // gable roof
    const r = new THREE.Mesh(W.boxGeo(LW + 3, 0.6, LD / 2 / Math.cos(0.5) + 1, 4), roofMat);
    r.position.set(0, LH + 2.6, LZ + s * LD / 4); r.rotation.x = s * 0.5; lodge.add(r);
  }
  W.sign(lodge, 'HOLIDAY LODGE', 10, 1.6, '#ffe9b0', '#4a1414', 0, doorH + 1.6, fz + 0.45, 0, '#d4af37');
  const warm = W.glow(0xffc46b, 1.6);
  for (const x of [-12, -7, 7, 12]) {                                                                // glowing windows
    const w = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.6), warm); w.position.set(x, 3.8, fz + 0.4); lodge.add(w);
    W.box(lodge, 3.4, 0.2, 0.2, 'wood', x, 5.2, fz + 0.45, { collide: false }); W.box(lodge, 3.4, 0.2, 0.2, 'wood', x, 2.4, fz + 0.45, { collide: false });
    W.box(lodge, 0.15, 2.8, 0.2, 'wood', x, 3.8, fz + 0.45, { collide: false });
  }
  const eaveLights = newBuckets();
  for (let i = 0; i < 60; i++) eaveLights[i % 4].push(M(-LW / 2 + (i / 59) * LW, LH - 0.1 + Math.sin(i) * 0.1, fz + 0.9));
  lightsInstanced(eaveLights);
  // fireplace
  const fp = new THREE.Group(); fp.position.set(0, 0, LZ - LD / 2 + 1.3); lodge.add(fp);
  W.box(fp, 3, 4.5, 2, 'stone', -4.5, 2.25, 0, { tile: 2 }); W.box(fp, 3, 4.5, 2, 'stone', 4.5, 2.25, 0, { tile: 2 });
  W.box(fp, 12, 1.6, 2, 'stone', 0, 5.4, 0, { tile: 2 }); W.box(fp, 6, 0.5, 1.6, 'stone', 0, 0.25, 0, { tile: 2 });
  const fire = [];
  for (let i = 0; i < 5; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.5 - i * 0.04, 1.6, 8), W.glow(i % 2 ? 0xff7a1a : 0xffb02a, 2)); f.position.set(-1.5 + i * 0.75, 1.1, 0); fp.add(f); fire.push(f);
  }
  const fireLight = new THREE.PointLight(0xff8a3a, 2.2, 38); fireLight.position.set(0, 2, 2); fp.add(fireLight);
  for (let i = 0; i < 5; i++) W.box(fp, 0.5, 0.9, 0.2, W.flat(i % 2 ? 0xc41a1a : 0x1f7a3a), -4.5 + i * 2.25, 4.9, 1.1, { collide: false });   // stockings
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(14, 9), W.mat('plaid')); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.06, LZ + 1); lodge.add(rug);
  W.box(lodge, 9, 0.25, 2.4, 'wood', -9, 1.4, LZ + 4, { tile: 2 });                                  // tables + chairs
  W.box(lodge, 9, 0.25, 2.4, 'wood', 9, 1.4, LZ + 4, { tile: 2 });
  for (const sx of [-9, 9]) for (const dx of [-4, 4]) W.box(lodge, 0.3, 1.4, 0.3, 'wood', sx + dx, 0.7, LZ + 4, { collide: false });
  for (const [x, z] of [[-5, -1], [5, -1], [0, 5]]) { W.box(lodge, 2.2, 1.2, 2.2, W.flat(0x8a1c1c), x, 0.6, LZ + z); W.box(lodge, 2.2, 1.6, 0.5, W.flat(0x8a1c1c), x, 1.4, LZ + z - 0.85, { collide: false }); }
  const lodgeTree = [[1.9, 2.4, 1.6], [1.4, 2.2, 3.2], [0.9, 1.8, 4.6]];                                // mini tree
  lodgeTree.forEach(([r, h, y]) => { const c = new THREE.Mesh(coneGeo(r, h, 14), pine); c.position.set(-14, y, LZ - 6); lodge.add(c); });
  E.addCyl(-14, LZ - 6, 1.2, 5); W.sprite(lodge, 0xffd36a, 4, -14, 5.4, LZ - 6, 0.9);
  const lodgeLamp = new THREE.PointLight(0xffd9a0, 1.1, 30); lodgeLamp.position.set(0, 5.5, LZ + 2); lodge.add(lodgeLamp);

  // ===== frozen pond, snowmen, candy canes, ice blocks, lamp posts, sleigh =====
  const pond = new THREE.Mesh(new THREE.CircleGeometry(12, 40), new THREE.MeshStandardMaterial({ color: 0x9fd2ff, roughness: 0.06, metalness: 0.4, transparent: true, opacity: 0.92 }));
  pond.rotation.x = -Math.PI / 2; pond.position.set(-30, 0.05, 30); g.add(pond);

  function snowman(x, z, s) {
    const sm = new THREE.Group(); sm.position.set(x, 0, z); sm.scale.setScalar(s); g.add(sm);
    const white = W.mat('snow', undefined, { roughness: 1 });
    [[1.4, 1.2], [1.0, 3.0], [0.72, 4.45]].forEach(([r, y]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), white); b.position.y = y; sm.add(b); });
    const coal = W.flat(0x111111);
    for (const e of [-0.22, 0.22]) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), coal); c.position.set(e, 4.6, 0.66); sm.add(c); }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.7, 8), W.flat(0xff7a1a)); nose.rotation.x = Math.PI / 2; nose.position.set(0, 4.45, 0.95); sm.add(nose);
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), coal); c.position.set(0, 3.5 - i * 0.45, 0.97 - i * 0.05); sm.add(c); }
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.15, 8, 20), W.flat(0xc41a1a)); scarf.rotation.x = Math.PI / 2; scarf.position.y = 3.85; sm.add(scarf);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.7, 14), coal); hat.position.y = 5.3; sm.add(hat);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 16), coal); brim.position.y = 4.95; sm.add(brim);
    for (const sd of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.8, 6), W.mat('bark')); arm.position.set(sd * 1.3, 3.3, 0); arm.rotation.z = sd * 1.0; sm.add(arm); }
    E.addCyl(x, z, 1.1 * s, 5 * s);
  }
  [[16, 22], [-16, 22], [30, -20], [-30, -22], [-46, 10], [46, 14]].forEach(([x, z], i) => snowman(x, z, 1 + (i % 3) * 0.3));

  const caneC = document.createElement('canvas'); caneC.width = 64; caneC.height = 256;
  { const x = caneC.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 256); x.fillStyle = '#d11f2b'; for (let i = -4; i < 12; i++) { x.beginPath(); x.moveTo(0, i * 32); x.lineTo(64, i * 32 - 22); x.lineTo(64, i * 32 + 2); x.lineTo(0, i * 32 + 24); x.fill(); } }
  const caneT = new THREE.CanvasTexture(caneC); caneT.wrapS = caneT.wrapT = THREE.RepeatWrapping; caneT.encoding = THREE.sRGBEncoding;
  const caneMat = new THREE.MeshStandardMaterial({ map: caneT, roughness: 0.35 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2, d = 30 + (i % 2) * 6, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (avoid.slice(1).some(v => Math.hypot(x - v[0], z - v[1]) < v[2])) continue;
    const s = 3.4 + (i % 3) * 0.8;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, s, 12), caneMat); shaft.position.set(x, s / 2, z); g.add(shaft);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.22, 10, 18, Math.PI), caneMat); hook.position.set(x + 0.8, s, z); g.add(hook);
    E.addCyl(x, z, 0.3, s);
  }
  const iceMat = new THREE.MeshStandardMaterial({ color: 0xaad8ff, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.8 });
  for (let i = 0; i < 14; i++) {         // ice-block jungle gym
    const a = R() * Math.PI * 2, d = 26 + R() * 18, s = 2 + R() * 3.4, x = Math.round(Math.cos(a) * d), z = Math.round(Math.sin(a) * d);
    if (avoid.slice(1).some(v => Math.hypot(x - v[0], z - v[1]) < v[2] + 3)) continue;
    const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), iceMat); m.position.set(x, s / 2, z); g.add(m); E.addBox(x, s / 2, z, s, s, s);
  }
  for (const [x, z] of [[-14, 36], [14, 36], [-20, -22], [20, -22], [-48, -30], [48, -30]]) {   // lamp posts
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 6, 8), W.mat('metal')); pole.position.set(x, 3, z); g.add(pole);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), W.glow(0xffd58a, 2)); lamp.position.set(x, 6.3, z); g.add(lamp);
    W.sprite(g, 0xffcf80, 6, x, 6.3, z, 0.7); E.addCyl(x, z, 0.2, 6.5);
  }
  (function sleigh(x, z) {
    const sg = new THREE.Group(); sg.position.set(x, 0, z); sg.rotation.y = -0.6; g.add(sg);
    const red = W.flat(0xb01818, { roughness: 0.4 }), gold = W.flat(0xd4af37, { metalness: 0.8, roughness: 0.3 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(6, 1.6, 3), red); body.position.y = 1.5; sg.add(body);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.8, 3), red); back.position.set(-3, 2.4, 0); sg.add(back);
    for (const sz of [-1.2, 1.2]) { const r = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.2, 0.2), gold); r.position.set(0.2, 0.4, sz); sg.add(r); const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1, 0.2), gold); p.position.set(-1.5, 0.9, sz); sg.add(p); const p2 = p.clone(); p2.position.x = 1.8; sg.add(p2); }
    for (let i = 0; i < 6; i++) { const gift = new THREE.Mesh(W.boxGeo(1, 1, 1, 1), W.mat('gift', hues[i % 5])); gift.position.set(-2 + (i % 3) * 1.3, 2.8 + (i > 2 ? 1 : 0), (i % 2 - 0.5) * 1.4); sg.add(gift); }
    E.addBox(x, 1.5, z, 6.4, 3, 6.4);
    for (let r = 0; r < 3; r++) {      // reindeer
      const d = new THREE.Group(); d.position.set(5.5 + r * 4, 0, (r % 2 ? 1 : -1) * 1.5); sg.add(d);
      const br = W.flat(0x6b4425);
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 1), br); b.position.y = 2; d.add(b);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.8), br); hd.position.set(1.6, 2.9, 0); d.add(hd);
      for (const lx of [-0.9, 0.9]) for (const lz of [-0.3, 0.3]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.5, 0.25), br); l.position.set(lx, 0.75, lz); d.add(l); }
      for (const az of [-0.3, 0.3]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.2, 5), W.mat('bark')); a.position.set(1.5, 3.7, az * 1.5); a.rotation.z = 0.4; d.add(a); }
      if (r === 0) { const nose = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), W.glow(0xff2020, 2.5)); nose.position.set(2.1, 2.85, 0); d.add(nose); W.sprite(d, 0xff3030, 1.8, 2.1, 2.85, 0, 0.9); }
      E.addBox(x + Math.cos(0.6) * (5.5 + r * 4), 1.6, z + Math.sin(0.6) * (5.5 + r * 4), 2, 3, 2.2);
    }
  })(28, 20);

  // ===== portals =====
  const swirl = document.createElement('canvas'); swirl.width = swirl.height = 256;
  { const x = swirl.getContext('2d'); for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; x.strokeStyle = `rgba(255,255,255,${0.15 + 0.5 * ((i % 6) / 6)})`; x.lineWidth = 6; x.beginPath(); for (let t = 0; t < 1; t += 0.05) { const rr = t * 120, aa = a + t * 3.2; x.lineTo(128 + Math.cos(aa) * rr, 128 + Math.sin(aa) * rr); } x.stroke(); } }
  const swirlT = new THREE.CanvasTexture(swirl);
  const portals = [];
  function portal(x, z, ry, color, label, sub, target) {
    const p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.y = ry; g.add(p);
    const sx = Math.sin(ry), cx = Math.cos(ry);
    const colBox = (lx, lw, y, h) => E.addBox(x + cx * lx, y, z - sx * lx, Math.abs(cx) > 0.5 ? lw : 1.4, h, Math.abs(cx) > 0.5 ? 1.4 : lw);
    for (const s of [-1, 1]) { W.box(p, 1.4, 7, 1.4, 'stone', s * 3.2, 3.5, 0, { tile: 2, collide: false }); colBox(s * 3.2, 1.4, 3.5, 7); }
    W.box(p, 8.2, 1.4, 1.4, 'stone', 0, 7.5, 0, { tile: 2, collide: false }); colBox(0, 8.2, 7.5, 1.4);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(3, 40), new THREE.MeshBasicMaterial({ map: swirlT, color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    disc.scale.set(1, 1.1, 1); disc.position.y = 3.4; p.add(disc);
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 6.6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    fill.position.y = 3.4; p.add(fill);
    const l = new THREE.PointLight(color, 1.4, 30); l.position.set(0, 3.5, 2); p.add(l);
    W.sign(p, label + '\n' + sub, 8, 2.2, '#ffffff', '#101018', 0, 9.5, 0.1, 0, '#' + new THREE.Color(color).getHexString());
    const cp = new V3(x, 3.4, z); portals.push({ disc, pos: cp, target });
  }
  const V3 = THREE.Vector3;
  portal(40, -6, -Math.PI / 2, 0x7dff6a, 'HAUNTED FOREST', 'Collect the relics. Escape.', 'forest');
  portal(-40, -6, Math.PI / 2, 0x4ad8ff, 'ABANDONED LAB', 'Find the power cells. Escape.', 'lab');
  W.sign(g, 'JUMP IN A PORTAL TO START\nTrigger / A = flashlight', 9, 2.4, '#ffe9b0', '#4a1414', 0, 3.2, 34, Math.PI, '#d4af37');
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.2, 0.3), W.mat('wood')); post.position.set(0, 1.6, 34.3); g.add(post);

  const snow = W.particles(g, 3000, 70, 1.7, 0xffffff, 0.22);
  const head = new V3();
  let fired = false;
  return {
    name: 'Lobby', spawn: [0, 30], bounds: { x0: -96, x1: 96, z0: -96, z1: 96 },
    update(dt, t, pp) {
      snow(dt, t, pp);
      twinkle.forEach((m, i) => { m.emissiveIntensity = 0.9 + 0.8 * Math.sin(t * 3 + i * 1.7); });
      if (E.starMesh) E.starMesh.rotation.y = t * 0.8;
      fire.forEach((f, i) => { f.scale.y = 0.8 + 0.35 * Math.sin(t * 9 + i * 2); f.scale.x = f.scale.z = 0.9 + 0.15 * Math.sin(t * 7 + i); });
      fireLight.intensity = 2 + 0.5 * Math.sin(t * 11) * Math.sin(t * 5);
      portals.forEach(p => { p.disc.rotation.z = t * 0.9 * (p.target === 'forest' ? 1 : -1); });
      E.headWorld(head);
      if (!fired) for (const p of portals) if (head.distanceTo(p.pos) < 2.8) { fired = true; onPortal(p.target); }
    },
  };
};
