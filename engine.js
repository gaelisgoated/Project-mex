// Engine: renderer, VR rig, collision, gorilla-style arm locomotion, flashlight, avatars, HUD.
(function () {
  const V3 = THREE.Vector3;
  const E = {
    ARM: 1.35,          // how far your virtual arms reach compared to your real ones
    HAND_R: 0.1,
    GRAVITY: 9.8,
    JUMP_MULT: 1.2,     // release-speed multiplier (the "gorilla tag" fling)
    MAX_SPEED: 9,
    colliders: [],
    vel: new V3(),
    hist: [],
    wasTouching: false,
    inVR: false,
    hands: [],
    keys: {},
    yaw: 0, pitch: 0,
    flashOn: true,
    onFrame: null,
  };

  // ---------- setup ----------
  E.init = function () {
    const r = E.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.setSize(innerWidth, innerHeight);
    r.outputEncoding = THREE.sRGBEncoding;
    r.xr.enabled = true;
    r.xr.setReferenceSpaceType('local-floor');
    document.body.appendChild(r.domElement);

    E.scene = new THREE.Scene();
    E.camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 500);
    E.rig = new THREE.Group();
    E.rig.add(E.camera);
    E.scene.add(E.rig);
    E.world = new THREE.Group();          // everything belonging to the current map lives here
    E.scene.add(E.world);

    for (let i = 0; i < 2; i++) {
      const grip = r.xr.getControllerGrip(i);
      E.rig.add(grip);
      const h = {
        grip, side: i === 0 ? 'left' : 'right',
        group: new THREE.Group(), eff: new V3(), last: new V3(), world: new V3(),
        touching: false, src: null, init: false,
      };
      h.fist = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), E.furMat(215));
      h.fist.scale.set(1.1, 0.9, 1.2);
      h.group.add(h.fist);
      E.scene.add(h.group);
      grip.addEventListener('connected', (ev) => {
        h.src = ev.data;
        if (ev.data && ev.data.handedness && ev.data.handedness !== 'none') h.side = ev.data.handedness;
        E.attachGear();
      });
      grip.addEventListener('disconnected', () => { h.src = null; });
      E.hands.push(h);
    }
    E.buildFlashlight();
    E.buildHud();
    E.attachGear();

    E.avatar = E.makeAvatar(215, true);
    E.scene.add(E.avatar.group);

    r.xr.addEventListener('sessionstart', () => { E.inVR = true; E.hands.forEach(h => h.init = false); });
    r.xr.addEventListener('sessionend', () => { E.inVR = false; });
    addEventListener('resize', () => {
      E.camera.aspect = innerWidth / innerHeight; E.camera.updateProjectionMatrix();
      r.setSize(innerWidth, innerHeight);
    });
    E.setupDesktop();
    E.clock = new THREE.Clock();
    r.setAnimationLoop(E.frame);
  };

  E.furMat = (hue) => Tex.mat('fur', { arg: hue, roughness: 1, bumpScale: 2 });

  E.enterVR = async function () {
    if (!navigator.xr) throw new Error('WebXR not available in this browser');
    const session = await navigator.xr.requestSession('immersive-vr', {
      optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
    });
    await E.renderer.xr.setSession(session);
  };

  // ---------- collision ----------
  E.clearColliders = () => { E.colliders.length = 0; };
  E.addBox = (cx, cy, cz, sx, sy, sz) => {
    E.colliders.push({ t: 'b', x0: cx - sx / 2, x1: cx + sx / 2, y0: cy - sy / 2, y1: cy + sy / 2, z0: cz - sz / 2, z1: cz + sz / 2 });
  };
  E.addCyl = (x, z, rad, h, y0 = 0) => { E.colliders.push({ t: 'c', x, z, r: rad, y0, y1: y0 + h }); };

  // Push sphere (p, r) out of everything. Modifies p. Returns true if anything touched it.
  E.resolve = function (p, r) {
    let hit = false;
    if (p.y < r) { p.y = r; hit = true; }   // ground plane at y = 0
    const cs = E.colliders;
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      if (c.t === 'b') {
        if (p.x < c.x0 - r || p.x > c.x1 + r || p.y < c.y0 - r || p.y > c.y1 + r || p.z < c.z0 - r || p.z > c.z1 + r) continue;
        const qx = Math.max(c.x0, Math.min(p.x, c.x1));
        const qy = Math.max(c.y0, Math.min(p.y, c.y1));
        const qz = Math.max(c.z0, Math.min(p.z, c.z1));
        let dx = p.x - qx, dy = p.y - qy, dz = p.z - qz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= r * r) continue;
        hit = true;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2), k = (r - d) / d;
          p.x += dx * k; p.y += dy * k; p.z += dz * k;
        } else { // centre is inside the box: leave through the nearest face
          const m = [p.x - c.x0, c.x1 - p.x, p.y - c.y0, c.y1 - p.y, p.z - c.z0, c.z1 - p.z];
          let mi = 0; for (let k = 1; k < 6; k++) if (m[k] < m[mi]) mi = k;
          const e = m[mi] + r;
          if (mi === 0) p.x -= e; else if (mi === 1) p.x += e; else if (mi === 2) p.y -= e;
          else if (mi === 3) p.y += e; else if (mi === 4) p.z -= e; else p.z += e;
        }
      } else {
        if (p.y < c.y0 - r || p.y > c.y1 + r) continue;
        const dx = p.x - c.x, dz = p.z - c.z, rr = r + c.r;
        const d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr) continue;
        hit = true;
        if (p.y > c.y1) { p.y = c.y1 + r; continue; }   // landed on a flat top
        const d = Math.sqrt(d2) || 1e-4, k = rr / d;
        p.x = c.x + dx * k; p.z = c.z + dz * k;
      }
    }
    return hit;
  };
  const _t = new V3();
  E.isHit = (p, r) => { _t.copy(p); return E.resolve(_t, r); };

  // ---------- gear: flashlight + wrist HUD ----------
  E.buildFlashlight = function () {
    const g = E.flash = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.2, 12), new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.8, roughness: 0.4 }));
    body.rotation.x = Math.PI / 2; body.position.z = -0.02;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.035, 0.07, 16), new THREE.MeshStandardMaterial({ color: 0xb02020, metalness: 0.6, roughness: 0.4 }));
    head.rotation.x = Math.PI / 2; head.position.z = -0.15;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), new THREE.MeshBasicMaterial({ color: 0xfff4c8 }));
    lens.position.z = -0.186; lens.rotation.y = Math.PI;
    g.add(body, head, lens);
    const beam = E.beam = new THREE.Mesh(
      new THREE.ConeGeometry(4.2, 12, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfff1c0, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    beam.geometry.translate(0, -6, 0); beam.rotation.x = -Math.PI / 2; beam.position.z = -0.19;   // tip at the lens, widening forward
    g.add(beam);
    const sl = E.spot = new THREE.SpotLight(0xfff0d0, 2.6, 45, 0.36, 0.55, 1.4);
    sl.position.set(0, 0, -0.19);
    sl.target.position.set(0, 0, -6);
    g.add(sl, sl.target);
    g.rotation.x = -0.25;
  };
  E.setFlash = (on) => { E.flashOn = on; E.spot.visible = on; E.beam.visible = on; };

  E.buildHud = function () {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    E.hud = { c, t, ctx: c.getContext('2d'), lines: [] };
    E.hudMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.11), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    E.hudMesh.position.set(0, 0.1, 0.02); E.hudMesh.rotation.x = -1.0;
    // toast: big text in front of the face
    const tc = document.createElement('canvas'); tc.width = 1024; tc.height = 256;
    const tt = new THREE.CanvasTexture(tc); tt.encoding = THREE.sRGBEncoding;
    E.toastC = { c: tc, t: tt, ctx: tc.getContext('2d'), until: 0 };
    E.toastMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ map: tt, transparent: true, depthTest: false }));
    E.toastMesh.position.set(0, -0.15, -1.5); E.toastMesh.renderOrder = 999; E.toastMesh.visible = false;
    E.camera.add(E.toastMesh);
  };
  E.setHud = function (lines) {
    const { ctx, c, t } = E.hud;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = 'rgba(5,10,20,0.78)'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#7fe0ff'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, c.width - 6, c.height - 6);
    ctx.fillStyle = '#e8f8ff'; ctx.font = 'bold 40px sans-serif';
    lines.forEach((l, i) => ctx.fillText(l, 22, 62 + i * 52));
    t.needsUpdate = true;
  };
  E.toast = function (text, secs = 3, color = '#ffffff') {
    const { ctx, c, t } = E.toastC;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 40, c.width, 176);
    ctx.fillStyle = color; ctx.font = 'bold 64px sans-serif'; ctx.textAlign = 'center';
    const lines = text.split('\n');
    lines.forEach((l, i) => ctx.fillText(l, c.width / 2, 130 + (i - (lines.length - 1) / 2) * 70));
    ctx.textAlign = 'left'; t.needsUpdate = true;
    E.toastC.until = performance.now() + secs * 1000; E.toastMesh.visible = true;
  };
  E.attachGear = function () {
    const right = E.hands.find(h => h.side === 'right') || E.hands[1];
    const left = E.hands.find(h => h.side === 'left') || E.hands[0];
    if (E.flash.parent !== right.group) right.group.add(E.flash);
    if (E.hudMesh.parent !== left.group) left.group.add(E.hudMesh);
    E.rightHand = right; E.leftHand = left;
  };

  // ---------- gorilla-shaped avatar (original design: frosty fur, glowing visor, Santa hat) ----------
  const _up = new V3(0, 1, 0);
  function limb(mesh, a, b) {
    const d = new V3().subVectors(b, a), len = d.length() || 1e-3;
    mesh.position.copy(a).addScaledVector(d, 0.5);
    mesh.scale.set(1, len, 1);
    mesh.quaternion.setFromUnitVectors(_up, d.multiplyScalar(1 / len));
  }
  E.makeAvatar = function (hue, isSelf) {
    const g = new THREE.Group();
    const fur = E.furMat(hue);
    const head = new THREE.Group(); g.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), fur); skull.scale.set(0.95, 1.05, 1.0); head.add(skull);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.12), fur); brow.position.set(0, 0.05, -0.15); head.add(brow);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshStandardMaterial({ color: 0x8aa0aa, roughness: 0.8 }));
    face.scale.set(1.1, 0.9, 0.8); face.position.set(0, -0.04, -0.16); head.add(face);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.03), new THREE.MeshBasicMaterial({ color: 0x40ffe0 }));
    visor.position.set(0, 0.02, -0.215); head.add(visor);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.3, 16), new THREE.MeshStandardMaterial({ color: 0xc41a1a, roughness: 0.8 }));
    hat.position.set(0.04, 0.3, 0.02); hat.rotation.z = -0.35; head.add(hat);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    pom.position.set(0.14, 0.43, 0.02); head.add(pom);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 20), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    trim.rotation.x = Math.PI / 2; trim.position.y = 0.16; head.add(trim);
    if (isSelf) head.visible = false;         // camera is inside it

    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 16), fur); torso.scale.set(1.05, 1.15, 0.8); g.add(torso);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), new THREE.MeshStandardMaterial({ color: 0x9fb3bd, roughness: 1 }));
    belly.scale.set(1, 1.1, 0.5); belly.position.set(0, -0.04, -0.17); torso.add(belly);
    const legL = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), fur), legR = legL.clone();
    g.add(legL, legR);
    const armGeo = new THREE.CylinderGeometry(0.075, 0.095, 1, 10);
    const armL = new THREE.Mesh(armGeo, fur), armR = new THREE.Mesh(armGeo, fur);
    g.add(armL, armR);
    const fists = [new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), fur), new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), fur)];
    if (!isSelf) g.add(fists[0], fists[1]);   // self uses the hand groups

    const yawQ = new THREE.Quaternion(), e = new THREE.Euler(), tmp = new V3(), shL = new V3(), shR = new V3();
    return {
      group: g, head, isSelf,
      // headPos, headQuat, left/right hand world positions
      update(hp, hq, lp, rp) {
        head.position.copy(hp); head.quaternion.copy(hq);
        e.setFromQuaternion(hq, 'YXZ'); e.x = 0; e.z = 0; yawQ.setFromEuler(e);
        torso.quaternion.copy(yawQ);
        torso.position.copy(hp).add(tmp.set(0, -0.5, 0.06).applyQuaternion(yawQ));
        legL.position.copy(torso.position).add(tmp.set(-0.17, -0.38, 0.0).applyQuaternion(yawQ));
        legR.position.copy(torso.position).add(tmp.set(0.17, -0.38, 0.0).applyQuaternion(yawQ));
        shL.copy(torso.position).add(tmp.set(-0.3, 0.2, 0).applyQuaternion(yawQ));
        shR.copy(torso.position).add(tmp.set(0.3, 0.2, 0).applyQuaternion(yawQ));
        limb(armL, shL, lp); limb(armR, shR, rp);
        fists[0].position.copy(lp); fists[1].position.copy(rp);
      },
    };
  };

  // ---------- movement ----------
  const _head = new V3(), _hw = new V3(), _move = new V3(), _tm = new V3();
  E.headWorld = (out) => out.copy(E.camera.position).add(E.rig.position);

  E.teleport = function (x, y, z) {   // y = floor height; you will settle onto the ground
    E.rig.position.set(x, y + 0.2, z);
    E.vel.set(0, 0, 0); E.hist.length = 0; E.wasTouching = false;
    E.hands.forEach(h => { h.init = false; });
  };

  function haptic(h) {
    try { const a = h.src && h.src.gamepad && h.src.gamepad.hapticActuators; if (a && a[0]) a[0].pulse(0.4, 30); } catch (e) { /* ignore */ }
  }

  E.updateMovement = function (dt) {
    if (!E.inVR) return E.updateDesktop(dt);
    const head = E.camera.position;
    let touchCount = 0; _move.set(0, 0, 0);
    for (const h of E.hands) {
      const raw = h.grip.position;
      h.eff.copy(raw).sub(head).multiplyScalar(E.ARM).add(head);          // extended hand, rig space
      _hw.copy(h.eff).add(E.rig.position);
      if (!h.init) { h.last.copy(_hw); h.init = true; }
      const was = h.touching;
      h.touching = E.isHit(_hw, E.HAND_R);
      if (h.touching) {
        _move.add(_tm.subVectors(h.last, _hw).setY(h.last.y - _hw.y));      // pull rig so the hand stays planted
        touchCount++;
        if (!was) haptic(h);
      }
      h.cur = _hw.clone();
    }
    const before = E.rig.position.clone();
    if (touchCount > 0) {
      _move.multiplyScalar(1 / touchCount);
      E.rig.position.add(_move);
      E.vel.set(0, 0, 0);
      E.hist.push(_move.clone().multiplyScalar(1 / Math.max(dt, 1e-3)));
      if (E.hist.length > 6) E.hist.shift();
    } else {
      if (E.wasTouching && E.hist.length) {   // let go: launch with the recent arm speed
        const s = new V3(); E.hist.forEach(v => s.add(v)); s.multiplyScalar(E.JUMP_MULT / E.hist.length);
        if (s.length() > E.MAX_SPEED) s.setLength(E.MAX_SPEED);
        E.vel.copy(s);
      }
      E.hist.length = 0;
      E.vel.y -= E.GRAVITY * dt;
      E.vel.multiplyScalar(1 - 0.05 * dt);
      E.rig.position.addScaledVector(E.vel, dt);
    }
    E.wasTouching = touchCount > 0;
    E.bodyCollide();
    const disp = _tm.subVectors(E.rig.position, before);
    for (const h of E.hands) {
      if (!h.touching) {
        const np = h.cur.clone().add(disp);
        h.last.copy(E.isHit(np, E.HAND_R) ? h.cur : np);
      }
    }
  };

  // keep head/body spheres out of walls and floor
  E.bodyCollide = function () {
    for (let it = 0; it < 2; it++) {
      for (const off of [0, -0.45]) {
        _head.copy(E.camera.position).add(E.rig.position); _head.y += off;
        _tm.copy(_head);
        if (E.resolve(_tm, 0.28)) {
          _tm.sub(_head);
          E.rig.position.add(_tm);
          const l = _tm.length();
          if (l > 1e-5) { _tm.multiplyScalar(1 / l); const d = E.vel.dot(_tm); if (d < 0) E.vel.addScaledVector(_tm, -d); }
        }
      }
    }
    if (E.rig.position.y < -60) { E.teleport(0, 0, 0); if (E.onFell) E.onFell(); }
  };

  // ---------- desktop fallback (WASD + mouse) so you can preview without a headset ----------
  E.setupDesktop = function () {
    addEventListener('keydown', e => { E.keys[e.code] = true; if (e.code === 'KeyF') E.setFlash(!E.flashOn); });
    addEventListener('keyup', e => { E.keys[e.code] = false; });
    E.renderer.domElement.addEventListener('click', () => { if (!E.inVR) E.renderer.domElement.requestPointerLock && E.renderer.domElement.requestPointerLock(); });
    addEventListener('mousemove', e => {
      if (document.pointerLockElement !== E.renderer.domElement || E.inVR) return;
      E.yaw -= e.movementX * 0.0022; E.pitch = Math.max(-1.4, Math.min(1.4, E.pitch - e.movementY * 0.0022));
    });
  };
  E.updateDesktop = function (dt) {
    const cam = E.camera;
    cam.position.set(0, 1.6, 0);
    cam.quaternion.setFromEuler(new THREE.Euler(E.pitch, E.yaw, 0, 'YXZ'));
    const f = (E.keys.KeyW ? 1 : 0) - (E.keys.KeyS ? 1 : 0), s = (E.keys.KeyD ? 1 : 0) - (E.keys.KeyA ? 1 : 0);
    const sp = (E.keys.ShiftLeft ? 7 : 3.8) * dt;
    const sin = Math.sin(E.yaw), cos = Math.cos(E.yaw);
    E.rig.position.x += (-sin * f + cos * s) * sp;
    E.rig.position.z += (-cos * f - sin * s) * sp;
    const onGround = E.rig.position.y <= 0.001;
    if (E.keys.Space && onGround) E.vel.y = 5.2;
    E.vel.y -= E.GRAVITY * dt; E.rig.position.y += E.vel.y * dt;
    if (E.rig.position.y < 0) { E.rig.position.y = 0; E.vel.y = 0; }
    for (let it = 0; it < 2; it++) for (const y of [0.35, 0.95, 1.55]) {   // three body spheres
      _head.copy(E.rig.position); _head.y += y; _tm.copy(_head);
      if (E.resolve(_tm, 0.3)) { _tm.sub(_head); _tm.y = Math.max(_tm.y, 0) * (y > 0.5 ? 0 : 1); E.rig.position.add(_tm); }
    }
    // pretend hands hang in front of you
    for (const h of E.hands) {
      const sgn = h === E.leftHand ? -1 : 1;
      h.grip.position.set(sgn * 0.25, 0.9, -0.35).applyAxisAngle(_up, E.yaw);
      h.grip.quaternion.setFromEuler(new THREE.Euler(E.pitch, E.yaw, 0, 'YXZ'));
      h.eff.copy(h.grip.position);
    }
  };

  // ---------- frame ----------
  E.frame = function () {
    const dt = Math.min(E.clock.getDelta(), 0.05);
    E.updateMovement(dt);

    // hands: draw at the (surface-clamped) extended position
    for (const h of E.hands) {
      h.world.copy(h.eff).add(E.rig.position);
      E.resolve(h.world, E.HAND_R);
      h.group.position.copy(h.world);
      h.group.quaternion.copy(h.grip.quaternion);
    }
    // buttons (VR): trigger or A/X toggles flashlight, B/Y calls onMenu
    if (E.inVR) {
      const s = E.renderer.xr.getSession();
      if (s) for (const src of s.inputSources) {
        const gp = src.gamepad; if (!gp) continue;
        const key = src.handedness;
        const prev = (E._prev = E._prev || {})[key] || [];
        const pressed = (i) => gp.buttons[i] && gp.buttons[i].pressed && !prev[i];
        if (key === 'right' && (pressed(0) || pressed(4))) E.setFlash(!E.flashOn);
        if (pressed(5) && E.onMenu) E.onMenu(key);
        E._prev[key] = gp.buttons.map(b => b.pressed);
      }
    } else if (E.hands[1]) { E.rightHand = E.hands[1]; }

    // self avatar
    const hp = E.headWorld(new V3());
    const l = (E.leftHand || E.hands[0]).world, r = (E.rightHand || E.hands[1]).world;
    const hq = new THREE.Quaternion(); E.camera.getWorldQuaternion(hq);
    E.avatar.update(hp, hq, l, r);
    if (!E.inVR) { E.flash.visible = true; }
    if (E.toastMesh.visible && performance.now() > E.toastC.until) E.toastMesh.visible = false;

    if (E.onFrame) E.onFrame(dt);
    E.renderer.render(E.scene, E.camera);
  };

  window.Engine = E;
})();
