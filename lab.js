// Map 2: Abandoned laboratory. A 90 x 90 m building: 5 x 5 rooms joined by doorways, flickering lights, grime everywhere.
window.Worlds = window.Worlds || {};
Worlds.lab = function () {
  const E = Engine, g = E.world, R = W.rng(777), M = W.M, V3 = THREE.Vector3;
  E.clearColliders();
  W.setScene(0x020403, 0x040705, 0.02);

  g.add(new THREE.AmbientLight(0x30463c, 1.05));
  g.add(new THREE.HemisphereLight(0x405a4c, 0x0b0f0c, 0.35));

  const N = 5, S = 18, H0 = -N * S / 2, WH = 5.2, T = 0.5, DOOR_H = 3.5;
  const cxOf = (i) => H0 + S / 2 + i * S, czOf = (j) => H0 + S / 2 + j * S;

  // outside ground + floor
  W.ground(g, 260, 'dirt', 6, { roughness: 1 });
  const fl = W.ground(g, N * S + 0.2, 'labTile', 3, { roughness: 0.55, metalness: 0.1, bumpScale: 2.2 }); fl.position.y = 0.01;

  // ---------- walls with doorways ----------
  const labWall = 'labWall';
  function wallSeg(alongZ, fixed, start, len, door) {
    const place = (a, l, y0, y1) => {           // piece from a..a+l along the wall axis, height y0..y1
      if (l <= 0.01) return;
      const h = y1 - y0, c = a + l / 2, cy = y0 + h / 2;
      if (alongZ) W.box(g, T, h, l, labWall, fixed, cy, c, { tile: 3 }); else W.box(g, l, h, T, labWall, c, cy, fixed, { tile: 3 });
    };
    if (!door) return place(start, len, 0, WH);
    place(start, door.off, 0, WH);
    place(start + door.off + door.w, len - door.off - door.w, 0, WH);
    place(start + door.off, door.w, DOOR_H, WH);
    // door frame trim
    const trim = (a) => alongZ ? W.box(g, T + 0.2, DOOR_H, 0.2, 'metal', fixed, DOOR_H / 2, a, { collide: false }) : W.box(g, 0.2, DOOR_H, T + 0.2, 'metal', a, DOOR_H / 2, fixed, { collide: false });
    trim(start + door.off); trim(start + door.off + door.w);
  }
  function doorFor(len) {
    if (R() < 0.12) return { off: 1.2, w: len - 2.4 };                 // collapsed wall / wide opening
    const w = R() < 0.25 ? 4.8 : 3.4;
    return { off: 2 + R() * (len - w - 4), w };
  }
  for (let i = 0; i <= N; i++) for (let j = 0; j < N; j++)               // walls running along z
    wallSeg(true, H0 + i * S, H0 + j * S, S, (i === 0 || i === N) ? null : doorFor(S));
  for (let j = 0; j <= N; j++) for (let i = 0; i < N; i++)               // walls running along x
    wallSeg(false, H0 + j * S, H0 + i * S, S, (j === 0 || j === N) ? null : doorFor(S));

  // ---------- ceilings + flickering fixtures ----------
  const fixtures = [];
  const fixMatAlive = W.glow(0xcfeedd, 1.1);
  const fixMatDead = W.flat(0x1b1f1c);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    W.box(g, S, 0.4, S, 'concrete', cxOf(i), WH + 0.2, czOf(j), { tile: 4 });
    for (const [dx, dz] of [[-4.5, -4.5], [4.5, 4.5]]) {
      const alive = R() > 0.35;
      const f = W.box(g, 3.2, 0.12, 0.7, alive ? fixMatAlive.clone() : fixMatDead, cxOf(i) + dx, WH - 0.15, czOf(j) + dz, { collide: false });
      fixtures.push({ x: cxOf(i) + dx, z: czOf(j) + dz, alive, mesh: f, phase: R() * 20, flicker: R() < 0.55 });
    }
  }
  const lightPool = [];
  for (let k = 0; k < 5; k++) { const l = new THREE.PointLight(0xcfeedd, 1.3, 17, 2); l.position.set(0, WH - 0.8, 0); g.add(l); lightPool.push(l); }

  // ---------- decorations ----------
  const metal = 'metal';
  const glass = new THREE.MeshStandardMaterial({ color: 0x4aa070, emissive: 0x0d3a22, emissiveIntensity: 0.9, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.2 });
  const blobMat = new THREE.MeshStandardMaterial({ color: 0x1a3a22, emissive: 0x06200c, roughness: 0.9 });
  const barrelMats = [W.flat(0xb8a020, { roughness: 0.6 }), W.flat(0x2a4aa0, { roughness: 0.6 }), W.flat(0x8a2a1a, { roughness: 0.7 })];
  const spawnRoom = [0, 0], exitRoom = [4, 4];
  const cellRooms = [[3, 0], [0, 3], [2, 2], [4, 1]];
  const labels = ['SPECIMEN', 'CONTAINMENT', 'GENETICS', 'STORAGE', 'GENERATOR', 'SURGERY', 'ARCHIVE', 'OBSERVATION'];

  function decorate(i, j) {
    const cx = cxOf(i), cz = czOf(j), k = j * N + i, rnd = W.rng(k * 97 + 3);
    const placed = [];
    const spot = (r) => {
      for (let n = 0; n < 25; n++) {
        const x = cx + (rnd() - .5) * (S - 11), z = cz + (rnd() - .5) * (S - 11);
        if (placed.every(p => Math.hypot(p[0] - x, p[1] - z) > p[2] + r)) { placed.push([x, z, r]); return [x, z]; }
      }
      return null;
    };
    // wall sign
    W.sign(g, labels[k % labels.length] + '\nROOM ' + String.fromCharCode(65 + j) + (i + 1), 3.4, 1.2, '#d8e6c8', '#2b3a2f', cx + (rnd() - .5) * 8, 3.4, cz - S / 2 + T / 2 + 0.02, 0, '#8a2a1a');
    if ((i === spawnRoom[0] && j === spawnRoom[1]) || (i === exitRoom[0] && j === exitRoom[1])) return;
    const type = k % 5;
    if (type === 0) {                      // lab benches
      for (let n = 0; n < 4; n++) { const p = spot(2.6); if (!p) continue; const alongX = rnd() < 0.5, bw = alongX ? 4 : 1.4, bd = alongX ? 1.4 : 4;
        W.box(g, bw, 0.95, bd, metal, p[0], 0.475, p[1], { tile: 1.5 });
        W.box(g, bw + 0.1, 0.1, bd + 0.1, 'concrete', p[0], 1.0, p[1], { collide: false, tile: 2 });
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), W.glow(rnd() < 0.5 ? 0x40ff90 : 0x3090ff, 1.3)); scr.position.set(p[0], 1.55, p[1]); scr.rotation.y = rnd() * 6; g.add(scr);
        W.box(g, 0.15, 0.5, 0.15, metal, p[0], 1.3, p[1], { collide: false }); }
    } else if (type === 1) {               // specimen tanks
      for (let n = 0; n < 4; n++) { const p = spot(2.2); if (!p) continue;
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 3.6, 18, 1, true), n === 3 ? new THREE.MeshStandardMaterial({ color: 0x223322, transparent: true, opacity: 0.12 }) : glass); tank.position.set(p[0], 2.1, p[1]); g.add(tank);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.4, 18), W.mat(metal)); base.position.set(p[0], 0.2, p[1]); g.add(base);
        const top = base.clone(); top.position.y = 4.0; g.add(top);
        if (n !== 3) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 1), blobMat); b.position.set(p[0], 1.8 + rnd(), p[1]); b.scale.set(0.8, 1.6, 0.8); g.add(b); }
        E.addCyl(p[0], p[1], 1.35, 4.2); }
    } else if (type === 2) {               // storage: crate stacks and barrels
      for (let n = 0; n < 5; n++) { const p = spot(2.2); if (!p) continue; const s = 1.4 + rnd() * 0.8;
        W.box(g, s, s, s, rnd() < 0.5 ? 'wood' : metal, p[0], s / 2, p[1], { tile: 1.5 });
        if (rnd() < 0.7) W.box(g, s * 0.8, s * 0.8, s * 0.8, 'wood', p[0] + 0.2, s + s * 0.4, p[1], { tile: 1.5 }); }
      for (let n = 0; n < 5; n++) { const p = spot(0.9); if (!p) continue; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.2, 14), barrelMats[n % 3]); b.position.set(p[0], 0.6, p[1]); g.add(b); E.addCyl(p[0], p[1], 0.5, 1.2); }
    } else if (type === 3) {               // generators + pipes
      for (let n = 0; n < 2; n++) { const p = spot(3.4); if (!p) continue; W.box(g, 4, 3, 2.2, metal, p[0], 1.5, p[1], { tile: 2 }); W.box(g, 3.4, 0.3, 1.6, metal, p[0], 3.15, p[1], { tile: 2 });
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), W.glow(0xff2020, 2)); lamp.position.set(p[0] + 1.5, 2.4, p[1] + 1.15); g.add(lamp); W.sprite(g, 0xff2020, 1.2, p[0] + 1.5, 2.4, p[1] + 1.2, 0.8); }
      for (let n = 0; n < 3; n++) { const p = spot(1); if (!p) continue; const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, WH, 12), W.mat(metal)); pipe.position.set(p[0], WH / 2, p[1]); g.add(pipe); E.addCyl(p[0], p[1], 0.38, WH); }
    } else {                               // collapsed pillars and rubble
      for (let n = 0; n < 3; n++) { const p = spot(1.8); if (!p) continue; W.box(g, 1.2, WH, 1.2, 'concrete', p[0], WH / 2, p[1], { tile: 2 }); }
      for (let n = 0; n < 6; n++) { const p = spot(1.4); if (!p) continue; const s = 0.6 + rnd() * 1.2; const c = W.box(g, s * 1.5, s * 0.7, s, 'concrete', p[0], s * 0.35, p[1], { tile: 1.5 }); c.rotation.y = 0; }
    }
    // wall pipes (decor)
    if (rnd() < 0.7) { const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, S - 1, 10), W.mat(metal)); pp.rotation.z = Math.PI / 2; pp.position.set(cx, 4.5, cz + S / 2 - T - 0.2); g.add(pp); }
    if (rnd() < 0.5) { const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, S - 1, 8), W.mat(metal)); pp.rotation.x = Math.PI / 2; pp.position.set(cx - S / 2 + T + 0.2, 4.1, cz); g.add(pp); }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) decorate(i, j);

  // spawn crates + hint of the way out
  W.box(g, 1.4, 1.4, 1.4, 'wood', cxOf(0) + 5, 0.7, czOf(0) + 4, { tile: 1.5 }); W.box(g, 1.2, 1.2, 1.2, 'wood', cxOf(0) + 5.1, 2, czOf(0) + 4, { tile: 1.5 });
  W.sign(g, 'EXIT ->\nSOUTH-EAST', 4, 1.4, '#ff6a4a', '#1a0d0b', cxOf(0) + 8.7, 3.2, czOf(0) - 2, -Math.PI / 2, '#ff6a4a');

  // ---------- power cells ----------
  const relics = [];
  cellRooms.forEach(([i, j], n) => {
    const x = cxOf(i) + (n % 2 ? 2 : -2), z = czOf(j) + (n < 2 ? 2 : -2);
    W.box(g, 1.2, 1.0, 1.2, metal, x, 0.5, z, { tile: 1.2 });
    const grp = new THREE.Group(); grp.position.set(x, 1.7, z); g.add(grp);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.55, 14), W.glow(0x40e8ff, 2.4)); grp.add(core);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 14), W.mat(metal)); cap.position.y = 0.32; grp.add(cap); const cap2 = cap.clone(); cap2.position.y = -0.32; grp.add(cap2);
    W.sprite(grp, 0x40e8ff, 3, 0, 0, 0, 0.8);
    const lt = new THREE.PointLight(0x40e8ff, 0.8, 8); grp.add(lt);
    const shell = core;                      // main.js spins .core/.shell
    relics.push({ pos: new V3(x, 1.7, z), group: grp, core, shell, beam: null, got: false, light: lt });
  });

  // ---------- exit hatch ----------
  const exit = (function () {
    const x = cxOf(4), z = czOf(4) + 2;
    W.box(g, 7, 0.3, 7, metal, x, 0.15, z, { tile: 2 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.18, 10, 32), W.glow(0xff2a1a, 1.8)); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.5, z); g.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.1, 32), new THREE.MeshBasicMaterial({ color: 0x661111, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.set(x, 0.42, z); g.add(disc);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 5, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x66ffaa, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    col.position.set(x, 2.5, z); col.visible = false; g.add(col);
    const lt = new THREE.PointLight(0xff3030, 1.2, 16); lt.position.set(x, 2, z); g.add(lt);
    W.sign(g, 'ESCAPE HATCH\nNEEDS 4 POWER CELLS', 5.4, 1.6, '#ffdf9a', '#201008', x, 3.4, czOf(4) + S / 2 - T / 2 - 0.05, Math.PI, '#ff6a4a');
    return { pos: new V3(x, 1.2, z), active: false, radius: 3,
      activate() { this.active = true; ring.material.emissive.set(0x40ff90); disc.material.color.set(0x66ffaa); lt.color.set(0x66ffaa); col.visible = true; } };
  })();

  const dust = W.particles(g, 900, 40, 0.04, 0xc0d0c0, 0.12);
  let acc = 0;
  const _v = new V3();
  return {
    name: 'Abandoned Lab', spawn: [cxOf(0), czOf(0)], bounds: { x0: -43.5, x1: 43.5, z0: -43.5, z1: 43.5 },
    relics, exit, monsterSpawn: [cxOf(4), czOf(0)], objective: 'cells', ambience: 'lab', monsterSpeed: 5.4,
    update(dt, t, pp) {
      dust(dt, t, pp);
      relics.forEach((r, i) => { if (r.got) return; r.group.rotation.y = t * 1.3; r.group.position.y = 1.7 + Math.sin(t * 2 + i) * 0.08; });
      fixtures.forEach(f => {            // flicker
        if (!f.alive) return;
        const n = Math.sin(t * 37 + f.phase) * Math.sin(t * 11.3 + f.phase * 2);
        f.mesh.material.emissiveIntensity = f.flicker ? (n > 0.55 ? 0.05 : (Math.sin(t * 3 + f.phase) > 0.8 ? 0.3 : 1.1)) : 1.1;
      });
      acc += dt;
      if (acc > 0.3) {                   // move the few real lights to the nearest working fixtures
        acc = 0;
        const live = fixtures.filter(f => f.alive).map(f => [f, (f.x - pp.x) ** 2 + (f.z - pp.z) ** 2]).sort((a, b) => a[1] - b[1]);
        lightPool.forEach((l, k) => { const f = live[k] && live[k][0]; if (f) { l.position.set(f.x, WH - 0.8, f.z); l.visible = true; l.userData.f = f; } else l.visible = false; });
      }
      lightPool.forEach(l => { const f = l.userData.f; if (f) l.intensity = 1.3 * Math.min(1, f.mesh.material.emissiveIntensity / 1.0); });
    },
  };
};
