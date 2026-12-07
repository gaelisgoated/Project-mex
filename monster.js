// Monster: a tall original creature that hunts you using a flow-field (BFS) over a grid built from the map's colliders.
(function () {
  const V3 = THREE.Vector3;

  const Nav = {
    build(b, colliders) {
      const n = { x0: b.x0 - 4, z0: b.z0 - 4 };
      n.w = Math.ceil(b.x1 - b.x0 + 8); n.h = Math.ceil(b.z1 - b.z0 + 8);
      n.blocked = new Uint8Array(n.w * n.h);
      const R = 0.6;                                        // monster radius
      const mark = (x0, x1, z0, z1) => {
        const i0 = Math.max(0, Math.floor(x0 - R - n.x0)), i1 = Math.min(n.w - 1, Math.floor(x1 + R - n.x0));
        const j0 = Math.max(0, Math.floor(z0 - R - n.z0)), j1 = Math.min(n.h - 1, Math.floor(z1 + R - n.z0));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) n.blocked[j * n.w + i] = 1;
      };
      for (const c of colliders) {
        if (c.y0 > 2.6 || c.y1 < 0.35) continue;            // ceilings, lintels and low debris don't block
        if (c.t === 'b') mark(c.x0, c.x1, c.z0, c.z1); else mark(c.x - c.r, c.x + c.r, c.z - c.r, c.z + c.r);
      }
      n.dist = new Int32Array(n.w * n.h).fill(-1);
      n.queue = new Int32Array(n.w * n.h);
      return n;
    },
    cell(n, x, z) { return [Math.max(0, Math.min(n.w - 1, Math.floor(x - n.x0))), Math.max(0, Math.min(n.h - 1, Math.floor(z - n.z0)))]; },
    flow(n, tx, tz) {                                       // BFS distances from the target cell
      n.dist.fill(-1);
      const [ci, cj] = Nav.cell(n, tx, tz), q = n.queue; let head = 0, tail = 0;
      n.dist[cj * n.w + ci] = 0; q[tail++] = cj * n.w + ci;
      while (head < tail) {
        const cur = q[head++], i = cur % n.w, j = (cur / n.w) | 0, d = n.dist[cur] + 1;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ni = i + di, nj = j + dj;
          if (ni < 0 || nj < 0 || ni >= n.w || nj >= n.h) continue;
          const id = nj * n.w + ni;
          if (n.dist[id] !== -1 || n.blocked[id]) continue;
          if (di && dj && (n.blocked[j * n.w + ni] || n.blocked[nj * n.w + i])) continue;   // no corner cutting
          n.dist[id] = d; q[tail++] = id;
        }
      }
    },
    // centre of the neighbouring cell with the smallest distance
    next(n, x, z, out) {
      const [i, j] = Nav.cell(n, x, z); let best = n.dist[j * n.w + i], bx = i, bz = j;
      if (best < 0) best = 1e9;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= n.w || nj >= n.h) continue;
        const d = n.dist[nj * n.w + ni]; if (d < 0) continue;
        if (di && dj && (n.blocked[j * n.w + ni] || n.blocked[nj * n.w + i])) continue;
        if (d < best) { best = d; bx = ni; bz = nj; }
      }
      return out.set(n.x0 + bx + 0.5, 0, n.z0 + bz + 0.5);
    },
  };

  function buildMesh() {
    const g = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: 0x15110f, roughness: 0.9 });
    const bone = new THREE.MeshStandardMaterial({ color: 0xcfc8b4, roughness: 0.6 });
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.5, 8), skin); torso.position.y = 2.0; g.add(torso);
    const head = new THREE.Group(); head.position.y = 3.05; g.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), bone); skull.scale.set(0.85, 1.25, 0.9); head.add(skull);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff1a1a })); eye.position.set(s * 0.13, 0.08, -0.27); head.add(eye);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: W.glowTex(), color: 0xff2020, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.scale.set(0.6, 0.6, 1); sp.position.copy(eye.position); head.add(sp);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.6, 6), bone); horn.position.set(s * 0.22, 0.4, 0); horn.rotation.z = -s * 0.5; head.add(horn);
    }
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.3), bone); jaw.position.set(0, -0.3, -0.12); head.add(jaw);
    const arms = [], legs = [];
    for (const s of [-1, 1]) {
      const arm = new THREE.Group(); arm.position.set(s * 0.5, 2.6, 0); g.add(arm);
      const a = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 2.0, 6), skin); a.position.y = -1.0; arm.add(a);
      for (let f = -1; f <= 1; f++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.5, 5), bone); c.position.set(f * 0.07, -2.2, 0); c.rotation.x = Math.PI; arm.add(c); }
      arms.push(arm);
      const leg = new THREE.Group(); leg.position.set(s * 0.25, 1.3, 0); g.add(leg);
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 1.4, 6), skin); l.position.y = -0.65; leg.add(l); legs.push(leg);
    }
    g.userData = { head, arms, legs, torso };
    return g;
  }

  class Monster {
    constructor(parent, world) {
      this.mesh = buildMesh(); parent.add(this.mesh);
      this.nav = Nav.build(world.bounds, Engine.colliders);
      this.speed = world.monsterSpeed; this.base = world.monsterSpeed;
      this.pos = new V3(world.monsterSpawn[0], 0, world.monsterSpawn[1]);
      this.tmp = new V3(); this.timer = 0; this.t = 0; this.grace = 10; this.dir = new V3(0, 0, -1);
      this.mesh.position.copy(this.pos);
    }
    bump(n) { this.speed = this.base + n * 0.35; }
    // returns true if the player was caught
    update(dt, head) {
      this.t += dt;
      if (this.grace > 0) { this.grace -= dt; this.animate(0); return false; }
      this.timer -= dt;
      if (this.timer <= 0) { Nav.flow(this.nav, head.x, head.z); this.timer = 0.35; }
      const dx = head.x - this.pos.x, dz = head.z - this.pos.z, flat = Math.hypot(dx, dz);
      let sp = this.speed * (flat < 8 ? 1.2 : 1);
      if (flat < 1.2) this.dir.set(dx, 0, dz).normalize();
      else {
        Nav.next(this.nav, this.pos.x, this.pos.z, this.tmp);
        this.dir.set(this.tmp.x - this.pos.x, 0, this.tmp.z - this.pos.z);
        if (this.dir.lengthSq() < 0.01) this.dir.set(dx, 0, dz);
        this.dir.normalize();
      }
      this.pos.addScaledVector(this.dir, sp * dt);
      this.mesh.position.copy(this.pos);
      this.mesh.rotation.y = Math.atan2(-this.dir.x, -this.dir.z) + Math.PI;
      this.animate(sp);
      const dy = head.y - 1.8;
      return Math.sqrt(flat * flat + dy * dy) < 2.1;
    }
    animate(sp) {
      const { arms, legs, head } = this.mesh.userData, k = this.t * (sp > 0 ? 7 : 1.5), a = sp > 0 ? 0.9 : 0.08;
      legs[0].rotation.x = Math.sin(k) * a; legs[1].rotation.x = -Math.sin(k) * a;
      arms[0].rotation.x = -Math.sin(k) * a + (sp > 0 ? -0.5 : 0); arms[1].rotation.x = Math.sin(k) * a + (sp > 0 ? -0.5 : 0);
      head.rotation.z = Math.sin(this.t * 2) * 0.1;
    }
    distTo(p) { return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }
  }
  window.Nav = Nav; window.Monster = Monster;
})();
