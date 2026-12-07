// Map 1: Haunted forest. 160 x 160 m of dead trees, fog, graveyard, ruined cabin, stone circle and swamp.
window.Worlds = window.Worlds || {};
Worlds.forest = function () {
  const E = Engine, g = E.world, R = W.rng(1313), M = W.M, V3 = THREE.Vector3;
  E.clearColliders();
  W.setScene(0x05080f, 0x0a111b, 0.026);

  g.add(new THREE.AmbientLight(0x3b4a6e, 0.55));
  const moonL = new THREE.DirectionalLight(0x86a2e0, 0.6); moonL.position.set(40, 80, -50); g.add(moonL);
  W.sky(g, '#02040a', '#0c1626', 700);
  W.moon(g, -130, 150, -250, 20, 0xdfe8ff);
  W.ground(g, 220, 'dirt', 4, { roughness: 1, bumpScale: 2.5 });

  const SPAWN = [0, 62], EXIT = [0, -66];
  const RELICS = [[-48, 30], [45, 22], [-20, -10], [30, -45], [-55, -40]];
  const keep = [[SPAWN[0], SPAWN[1], 10], [EXIT[0], EXIT[1], 12], [45, 22, 17], [-48, 30, 11], [-20, -10, 9], [30, -45, 13], [-55, -40, 8]];

  const bark = W.mat('bark', undefined, { bumpScale: 2.5 });
  const stone = W.mat('stone');
  function uvScale(geo, su, sv) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; }

  // ---- dead trees (instanced: trunks + branches) ----
  const trunks = [], br1 = [];
  function deadTree(x, z, s, wall) {
    const h = (7 + R() * 6) * s, r = (0.35 + R() * 0.3) * s;
    trunks.push(M(x, 0, z, r, h, r, (R() - .5) * 0.06, R() * 6.28, (R() - .5) * 0.06));
    E.addCyl(x, z, r * 0.9 + 0.12, Math.min(h, 7));
    const nb = wall ? 3 : 2 + Math.floor(R() * 3);
    for (let i = 0; i < nb; i++) {
      const y = h * (0.4 + R() * 0.5), len = 2 + R() * 3.2 * s, tilt = (R() < .5 ? -1 : 1) * (0.8 + R() * 0.5), a = R() * 6.28;
      br1.push(M(x, y, z, s, len, s, 0, a, tilt));
    }
  }
  const spots = W.scatter(R, 520, 76, 4.2, keep, 30);
  spots.forEach(p => deadTree(p[0], p[1], 0.85 + R() * 0.5, false));
  for (let i = 0; i < 90; i++) {     // thick outer wall of trees
    const a = (i / 90) * Math.PI * 2, d = 80 + R() * 5;
    deadTree(Math.cos(a) * d, Math.sin(a) * d, 1.5 + R() * 0.5, true);
  }
  W.inst(g, uvScale(new THREE.CylinderGeometry(0.55, 1, 1, 8, 4).translate(0, 0.5, 0), 2, 3), bark, trunks);
  W.inst(g, uvScale(new THREE.CylinderGeometry(0.12, 0.35, 1, 5).translate(0, 0.5, 0), 1, 1), bark, br1);

  // ---- fallen logs, rocks, stumps ----
  for (let i = 0; i < 30; i++) {
    const x = (R() - .5) * 150, z = (R() - .5) * 150;
    if (keep.some(k => Math.hypot(x - k[0], z - k[1]) < k[2])) continue;
    const len = 5 + R() * 5, alongX = R() < 0.5, r = 0.45 + R() * 0.25;
    const geo = uvScale(new THREE.CylinderGeometry(r, r * 1.1, len, 9), 2, len / 2);
    const log = new THREE.Mesh(geo, bark); log.position.set(x, r, z);
    if (alongX) log.rotation.z = Math.PI / 2; else log.rotation.x = Math.PI / 2;
    g.add(log); E.addBox(x, r, z, alongX ? len : r * 2, r * 2, alongX ? r * 2 : len);
  }
  const rocks = [];
  for (let i = 0; i < 55; i++) {
    const x = (R() - .5) * 150, z = (R() - .5) * 150;
    if (keep.some(k => Math.hypot(x - k[0], z - k[1]) < k[2] - 3)) continue;
    const s = 0.8 + R() * 2.2; rocks.push(M(x, s * 0.35, z, s, s * 0.8, s, 0, R() * 6, 0));
    E.addCyl(x, z, s * 0.85, s * 0.9);
  }
  W.inst(g, uvScale(new THREE.IcosahedronGeometry(1, 1), 3, 3), W.mat('stone', undefined, { bumpScale: 3 }), rocks);

  // ---- helpers for landmarks ----
  function relicAt(x, y, z, color) {
    const grp = new THREE.Group(); grp.position.set(x, y, z); g.add(grp);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), W.glow(color, 2.4)); grp.add(core);
    const shell = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshBasicMaterial({ color, wireframe: true, fog: false }));
    grp.add(shell);
    W.sprite(grp, color, 3.2, 0, 0, 0, 0.8);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 40, 10, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    beam.position.y = 20; grp.add(beam);
    return { pos: new V3(x, y, z), group: grp, core, shell, beam, got: false };
  }
  const relics = [];

  // (0) ruined cabin with the first relic
  (function cabin(cx, cz) {
    const W_ = 10, D = 8, H = 3.6, T = 0.4;
    W.box(g, W_, H, T, 'wood', cx, H / 2, cz - D / 2, { tile: 3 });
    W.box(g, T, H, D, 'wood', cx - W_ / 2, H / 2, cz, { tile: 3 });
    W.box(g, T, 1.4, D, 'wood', cx + W_ / 2, 0.7, cz, { tile: 3 });                         // collapsed east wall
    W.box(g, T, 1.2, 2.6, 'wood', cx + W_ / 2, 3.0, cz - 2.7, { tile: 3 });
    W.box(g, 3.2, H, T, 'wood', cx - 3.4, H / 2, cz + D / 2, { tile: 3 });
    W.box(g, 3.2, H, T, 'wood', cx + 3.4, H / 2, cz + D / 2, { tile: 3 });
    W.box(g, 3.6, 0.9, T, 'wood', cx, H - 0.45, cz + D / 2, { tile: 3 });
    const roof = W.box(g, W_ + 1, 0.3, D / 2 + 1, 'wood', cx, H + 0.9, cz - D / 4 - 0.2, { tile: 3 }); roof.rotation.x = 0.35;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(W_, D), W.mat('wood')); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, 0.04, cz); g.add(fl);
    W.box(g, 2.2, 0.9, 1, 'wood', cx - 3, 0.45, cz - 2.5, { tile: 2 }); W.box(g, 1.4, 1.2, 1.4, 'wood', cx + 2.5, 0.6, cz - 1, { tile: 2 });
    relics.push(relicAt(cx, 1.5, cz - 0.5, 0x9a6bff));
  })(-48, 30);

  // (1) graveyard + mausoleum
  (function graveyard(cx, cz) {
    for (let i = 0; i < 34; i++) {
      const a = R() * 6.28, d = 7 + R() * 9, x = Math.round(cx + Math.cos(a) * d), z = Math.round(cz + Math.sin(a) * d);
      const h = 1 + R() * 1.3;
      const t = W.box(g, 0.9, h, 0.3, 'stone', x, h / 2, z, { tile: 1.5 }); t.rotation.z = (R() - .5) * 0.15;
      if (R() < 0.3) { W.box(g, 0.2, 1.4, 0.2, 'stone', x + 1.5, 1.7, z, { tile: 1, collide: false }); W.box(g, 0.9, 0.2, 0.2, 'stone', x + 1.5, 2.1, z, { tile: 1, collide: false }); }
    }
    const MW = 8, MD = 10, MH = 6, T = 0.6;
    W.box(g, MW, MH, T, 'stone', cx, MH / 2, cz - MD / 2, { tile: 2.5 });
    W.box(g, T, MH, MD, 'stone', cx - MW / 2, MH / 2, cz, { tile: 2.5 }); W.box(g, T, MH, MD, 'stone', cx + MW / 2, MH / 2, cz, { tile: 2.5 });
    W.box(g, 2.5, MH, T, 'stone', cx - 2.75, MH / 2, cz + MD / 2, { tile: 2.5 }); W.box(g, 2.5, MH, T, 'stone', cx + 2.75, MH / 2, cz + MD / 2, { tile: 2.5 });
    W.box(g, 3, MH - 3.6, T, 'stone', cx, 3.6 + (MH - 3.6) / 2, cz + MD / 2, { tile: 2.5 });
    W.box(g, MW + 1, 0.8, MD + 1, 'stone', cx, MH + 0.4, cz, { tile: 2.5 });
    for (const s of [-1, 1]) { const r = new THREE.Mesh(W.boxGeo(MW + 1.4, 0.5, MD / 2 + 0.8, 2.5), stone); r.position.set(cx, MH + 1.6, cz + s * MD / 4); r.rotation.x = s * 0.0; g.add(r); }
    W.box(g, 1.6, 0.9, 3, 'stone', cx, 0.45, cz - 1, { tile: 1.5 });       // sarcophagus
    W.sprite(g, 0x6bff9a, 2.6, cx, 1.8, cz + MD / 2 + 0.4, 0.5);
    relics.push(relicAt(cx, 1.8, cz + 1.5, 0x4ae0ff));
  })(45, 22);

  // (2) stone circle with altar
  (function circle(cx, cz) {
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28, x = cx + Math.cos(a) * 5, z = cz + Math.sin(a) * 5; const m = W.box(g, 1.3, 3.6 + (i % 3) * 0.6, 0.9, 'stone', x, 2, z, { tile: 1.8, collide: false }); m.rotation.y = -a; E.addCyl(x, z, 0.8, 4); }
    W.box(g, 2.2, 1.1, 2.2, 'stone', cx, 0.55, cz, { tile: 1.5 });
    relics.push(relicAt(cx, 2.0, cz, 0xff6a5a));
  })(-20, -10);

  // (3) swamp with a dead tree island
  (function swamp(cx, cz) {
    const water = new THREE.Mesh(new THREE.CircleGeometry(11, 36), new THREE.MeshStandardMaterial({ color: 0x0f2a22, roughness: 0.15, metalness: 0.5, emissive: 0x03140c, transparent: true, opacity: 0.93 }));
    water.rotation.x = -Math.PI / 2; water.position.set(cx, 0.05, cz); g.add(water);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, d = 3 + R() * 6; const s = W.box(g, 1.2, 1.6 + R(), 1.2, 'stone', cx + Math.cos(a) * d, 0.8, cz + Math.sin(a) * d, { tile: 1.5 }); } // stepping stones
    W.box(g, 3, 1.4, 3, 'stone', cx, 0.7, cz, { tile: 2 });
    relics.push(relicAt(cx, 2.2, cz, 0x7dff6a));
  })(30, -45);

  // (4) gallows
  (function gallows(cx, cz) {
    W.box(g, 0.5, 6, 0.5, 'wood', cx - 2.5, 3, cz, { tile: 2 }); W.box(g, 0.5, 6, 0.5, 'wood', cx + 2.5, 3, cz, { tile: 2 });
    W.box(g, 6.4, 0.5, 0.5, 'wood', cx, 6, cz, { tile: 2 }); W.box(g, 3, 0.3, 3, 'wood', cx, 0.6, cz, { tile: 2 });
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 5), W.flat(0x4a3a22)); rope.position.set(cx, 4.7, cz); g.add(rope);
    relics.push(relicAt(cx, 3.4, cz, 0xffc44a));
  })(-55, -40);

  // ---- exit gate (locked until all relics are collected) ----
  const exit = (function () {
    const x = EXIT[0], z = EXIT[1], gp = new THREE.Group(); gp.position.set(x, 0, z); g.add(gp);
    for (const s of [-1, 1]) { W.box(gp, 1.6, 8, 1.6, 'stone', s * 4, 4, 0, { tile: 2, collide: false }); E.addBox(x + s * 4, 4, z, 1.6, 8, 1.6); }
    W.box(gp, 9.6, 1.4, 1.6, 'stone', 0, 8.4, 0, { tile: 2, collide: false }); E.addBox(x, 8.4, z, 9.6, 1.4, 1.6);
    const mat = new THREE.MeshBasicMaterial({ color: 0x661111, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const field = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 7.6), mat); field.position.y = 3.8; gp.add(field);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 60, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0x66ffaa, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    beam.position.y = 30; beam.visible = false; gp.add(beam);
    const lt = new THREE.PointLight(0xff3030, 1.2, 25); lt.position.set(0, 4, 3); gp.add(lt);
    return {
      pos: new V3(x, 3.5, z), active: false, radius: 3.4,
      activate() { this.active = true; mat.color.set(0x66ffaa); lt.color.set(0x66ffaa); beam.visible = true; },
    };
  })();

  // ---- wisps + drifting mist ----
  const wisps = [];
  for (let i = 0; i < 22; i++) { const x = (R() - .5) * 140, z = (R() - .5) * 140; const s = W.sprite(g, 0x7dffb0, 1.6, x, 1.2 + R() * 2, z, 0.55); s.userData = { x, z, p: R() * 6, y: s.position.y }; wisps.push(s); }
  const mist = W.particles(g, 1400, 60, 0.15, 0x9fb4cc, 0.5);

  return {
    name: 'Haunted Forest', spawn: SPAWN, bounds: { x0: -78, x1: 78, z0: -78, z1: 78 },
    relics, exit, monsterSpawn: [-30, -30], objective: 'relics', ambience: 'forest', monsterSpeed: 5.0,
    update(dt, t, pp) {
      mist(dt, t, pp);
      relics.forEach((r, i) => { if (r.got) return; r.core.rotation.y = t * 1.5; r.shell.rotation.y = -t * 1.1; r.shell.rotation.x = t * 0.7; r.group.position.y = r.pos.y + Math.sin(t * 2 + i) * 0.12; });
      wisps.forEach(w => { const d = w.userData; w.position.x = d.x + Math.sin(t * 0.4 + d.p) * 2; w.position.z = d.z + Math.cos(t * 0.3 + d.p) * 2; w.position.y = d.y + Math.sin(t + d.p) * 0.4; });
    },
  };
};
