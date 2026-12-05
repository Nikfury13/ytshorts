import * as THREE from 'three';
import { glowSprite, sparks } from './props.js';
import { kf, lerp, smooth, easeOut, easeIn, easeInOut, range, clamp, V, cam, place, shake } from './anim.js';

export const DURATION = 31.37;
export const CAPTIONS = [
  [0.24, 'What happens if'],
  [0.88, 'you don\'t poop'],
  [1.60, 'for thirty days?'],
  [2.80, 'You\'d think it just'],
  [3.60, 'piles up and waits'],
  [5.12, 'But your colon'],
  [6.00, 'keeps pulling water'],
  [6.96, 'out of it'],
  [7.60, 'The stool turns'],
  [8.48, 'hard and dry'],
  [9.76, 'until it jams'],
  [10.96, 'in place'],
  [11.92, 'Doctors call that'],
  [12.96, 'a fecal impaction'],
  [14.40, 'Now the colon'],
  [15.36, 'stretches like a balloon'],
  [16.72, 'In the worst'],
  [17.36, 'cases'],
  [18.16, 'the pressure tears'],
  [19.20, 'the bowel wall'],
  [20.56, 'spilling bacteria into'],
  [21.92, 'your belly and causing'],
  [23.04, 'sepsis'],
  [23.92, 'So if days'],
  [24.56, 'pass with pain'],
  [25.44, 'or vomiting'],
  [26.48, 'see a doctor'],
  [27.36, 'Your gut isn\'t'],
  [28.24, 'a storage room'],
  [29.36, 'It\'s a conveyor'],
  [30.24, 'belt', 31.17],
];
// dip to black on the "But" turn
export const FADES = [[4.88, 5.02, 5.1, 5.26]];

// ================= helpers =================
const rnd = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
function mesh(geo, m, p = [0, 0, 0], s = [1, 1, 1]) { const x = new THREE.Mesh(geo, m); x.position.set(p[0], p[1], p[2]); x.scale.set(s[0], s[1], s[2]); x.castShadow = true; return x; }
const sph = (r, m, p, s) => mesh(new THREE.SphereGeometry(r, 28, 18), m, p, s);
const box = (w, h, d, m, p) => mesh(new THREE.BoxGeometry(w, h, d), m, p);
const cyl = (rt, rb, h, m, p, seg = 32) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, p);
function limb(r, len, m) { const g = new THREE.Group(); g.add(cyl(r, r, len, m, [0, -len / 2, 0], 16)); g.add(sph(r, m, [0, -len, 0])); g.add(sph(r, m, [0, 0, 0])); return g; }
function tint(scene, top, mid, hor, flo) { const u = scene.userData.sky.material.uniforms; u.top.value.set(top); u.mid.value.set(mid); u.horizon.value.set(hor); u.floorC.value.set(flo); }
function hideGround(scene) { scene.traverse(o => { if (o.material && o.material.type === 'ShadowMaterial') o.visible = false; }); }
function orbit(c, ctr, dist, az = 0, el = 0.08, frac = 0.14) {
  const H = 2 * dist * Math.tan(THREE.MathUtils.degToRad(c.fov / 2));
  place(c, [ctr.x + Math.sin(az) * Math.cos(el) * dist, ctr.y + Math.sin(el) * dist, ctr.z + Math.cos(az) * Math.cos(el) * dist], [ctr.x, ctr.y - frac * H, ctr.z]);
}
function textTex(draw, w = 512, h = 256) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const ctx = cv.getContext('2d'); draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.userData = { cv, ctx }; return tex;
}
const FONT = (px) => `bold ${px}px "Arial Black", Arial, Helvetica, sans-serif`;
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
const flat = (tex, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false })); return m; };

// ================= cartoon person =================
function person({ shirt = 0x2fb5a8, pants = 0x35507a, skin = 0xf0b48a, hair = 0x4a2f1c, coat = false } = {}) {
  const M = { skin: mat(skin, { roughness: 0.6 }), shirt: mat(shirt, { roughness: 0.7 }), pants: mat(pants, { roughness: 0.75 }), hair: mat(hair, { roughness: 0.8 }),
    white: mat(0xffffff, { roughness: 0.25 }), dark: mat(0x16161c, { roughness: 0.3 }), mouth: mat(0x5a1418, { roughness: 0.6 }), cheek: mat(0xff8f86, { roughness: 0.7 }), shoe: mat(0x25262c) };
  const root = new THREE.Group();
  const hips = new THREE.Group(); hips.position.y = 0.81; root.add(hips);
  hips.add(sph(0.19, M.pants, [0, 0, 0], [1, 0.8, 0.85]));
  const torso = new THREE.Group(); hips.add(torso);
  const body = sph(0.18, M.shirt, [0, 0.26, 0], [1, 1.75, 0.95]); torso.add(body);
  if (coat) {
    torso.add(box(0.05, 0.016, 0.01, mat(0xe5243b), [0.09, 0.4, 0.178]));
    torso.add(box(0.016, 0.05, 0.01, mat(0xe5243b), [0.09, 0.4, 0.178]));
    const st = mesh(new THREE.TorusGeometry(0.12, 0.012, 8, 28), M.dark, [0, 0.5, 0.02]); st.rotation.x = Math.PI / 2.4; torso.add(st);
  }
  const neck = new THREE.Group(); neck.position.y = 0.56; torso.add(neck);
  const head = new THREE.Group(); head.position.y = 0.17; neck.add(head);
  head.add(sph(0.215, M.skin, [0, 0, 0], [1, 1.04, 1]));
  const hr = mesh(new THREE.SphereGeometry(0.225, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), M.hair, [0, 0.012, -0.012]); hr.rotation.x = -0.25; head.add(hr);
  head.add(sph(0.028, M.skin, [0, -0.015, 0.21]));
  const eyeW = [], pup = [], brow = [];
  for (const s of [1, -1]) {
    const e = sph(0.052, M.white, [s * 0.082, 0.03, 0.178], [1, 1.15, 0.55]); head.add(e); eyeW.push(e);
    const p = sph(0.026, M.dark, [s * 0.082, 0.03, 0.205], [1, 1, 0.5]); head.add(p); pup.push(p);
    const b = box(0.085, 0.017, 0.016, M.hair, [s * 0.082, 0.112, 0.2]); head.add(b); brow.push(b);
    head.add(sph(0.034, M.cheek, [s * 0.135, -0.04, 0.16], [1, 0.7, 0.4]));
  }
  const mouth = sph(0.04, M.mouth, [0, -0.09, 0.19], [1.2, 0.5, 0.35]); head.add(mouth);
  const sh = {}, el = {}, hip = {}, kn = {};
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r';
    const S = new THREE.Group(); S.position.set(s * 0.225, 0.45, 0); torso.add(S);
    S.add(limb(0.055, 0.26, M.shirt));
    const E = new THREE.Group(); E.position.y = -0.26; S.add(E);
    E.add(limb(0.05, 0.24, coat ? M.shirt : M.skin));
    E.add(sph(0.062, M.skin, [0, -0.28, 0]));
    S.rotation.z = s * 0.12; sh[k] = S; el[k] = E;
    const Hp = new THREE.Group(); Hp.position.set(s * 0.09, -0.05, 0); hips.add(Hp);
    Hp.add(limb(0.078, 0.34, M.pants));
    const Kn = new THREE.Group(); Kn.position.y = -0.34; Hp.add(Kn);
    Kn.add(limb(0.068, 0.4, M.pants));
    Kn.add(sph(0.075, M.shoe, [0, -0.43, 0.045], [0.8, 0.55, 1.5]));
    hip[k] = Hp; kn[k] = Kn;
  }
  return { root, hips, torso, neck, head, sh, el, hip, kn, eyeW, pup, brow, mouth, M };
}
function express(p, { squint = 0, tilt = 0, browY = 0, mw = 1.2, mh = 0.5 } = {}) {
  p.eyeW.forEach(e => { e.scale.y = lerp(1.15, 0.18, squint); });
  p.pup.forEach(e => { e.scale.y = lerp(1, 0.25, squint); });
  p.brow.forEach((b, i) => { b.rotation.z = (i === 0 ? 1 : -1) * tilt; b.position.y = 0.112 + browY; });
  p.mouth.scale.set(mw, mh, 0.35);
}
function sitPose(p) {
  p.hips.position.set(0, 0.535, 0.02);
  for (const k of ['l', 'r']) { p.hip[k].rotation.set(-Math.PI / 2, 0, 0); p.kn[k].rotation.set(Math.PI / 2, 0, 0); }
}

// ================= props =================
function toilet() {
  const g = new THREE.Group();
  const cer = new THREE.MeshPhysicalMaterial({ color: 0xf4f7fb, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.12 });
  const seatM = mat(0xdfe8f5, { roughness: 0.3 });
  g.add(cyl(0.15, 0.19, 0.27, cer, [0, 0.135, 0]));
  g.add(cyl(0.27, 0.17, 0.14, cer, [0, 0.31, 0]));
  const ring = mesh(new THREE.TorusGeometry(0.225, 0.04, 14, 40), seatM, [0, 0.385, 0]); ring.rotation.x = Math.PI / 2; g.add(ring);
  g.add(box(0.44, 0.44, 0.16, cer, [0, 0.58, -0.3]));
  g.add(box(0.46, 0.04, 0.18, seatM, [0, 0.81, -0.3]));
  g.add(cyl(0.03, 0.03, 0.05, mat(0xb8c4d6, { metalness: 0.8, roughness: 0.3 }), [0.12, 0.85, -0.3]));
  return g;
}
function calendar() {
  const g = new THREE.Group();
  const tex = textTex(() => {});
  const draw = (n) => {
    const { ctx } = tex.userData; const w = 256, h = 256;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e5243b'; ctx.fillRect(0, 0, w, 76);
    ctx.fillStyle = '#ffffff'; ctx.font = FONT(52); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('DAY', w / 2, 40);
    ctx.fillStyle = '#1d2433'; ctx.font = FONT(n > 9 ? 120 : 140); ctx.fillText(String(n), w / 2, 160);
    tex.needsUpdate = true;
  };
  tex.userData.cv.width = 256; tex.userData.cv.height = 256; draw(1);
  g.add(box(0.54, 0.54, 0.03, mat(0xcfd6e2), [0, 0, -0.02]));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); g.add(face);
  g.setDay = draw;
  return g;
}

// ================= colon rig =================
const CPTS = [V(0.40, -0.30, 0), V(0.42, 0.0, 0), V(0.40, 0.30, 0), V(0.20, 0.40, 0), V(-0.05, 0.38, 0), V(-0.30, 0.40, 0), V(-0.42, 0.30, 0), V(-0.42, 0.0, 0), V(-0.38, -0.30, 0), V(-0.20, -0.42, 0), V(0.0, -0.33, 0), V(0.05, -0.52, 0), V(0.03, -0.70, 0)];
const baseR = (u) => 0.074 * (1 + 0.08 * Math.sin(u * 72)) * (0.7 + 0.3 * smooth(u / 0.02)) * lerp(1, 0.78, smooth(range(u, 0.84, 0.9))) * lerp(1, 1.15, smooth(range(u, 0.97, 1)));
function colonRig(scene, color = 0xff8fa3) {
  const curve = new THREE.CatmullRomCurve3(CPTS, false, 'centripetal');
  const SEG = 170, RAD = 22;
  const frames = curve.computeFrenetFrames(SEG, false);
  const P = []; for (let i = 0; i <= SEG; i++) P.push(curve.getPoint(i / SEG));
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array((SEG + 1) * (RAD + 1) * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const idx = [];
  for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) { const a = i * (RAD + 1) + j, b = (i + 1) * (RAD + 1) + j; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  geo.setIndex(idx);
  const mt = new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.15, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
  const m = new THREE.Mesh(geo, mt); m.frustumCulled = false; m.renderOrder = 2;
  const group = new THREE.Group(); group.add(m); scene.add(group);
  const setRadius = (fn) => {
    for (let i = 0; i <= SEG; i++) {
      const r = fn(i / SEG), N = frames.normals[i], B = frames.binormals[i];
      for (let j = 0; j <= RAD; j++) {
        const a = j / RAD * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r, o = (i * (RAD + 1) + j) * 3;
        pos[o] = P[i].x + N.x * c + B.x * s; pos[o + 1] = P[i].y + N.y * c + B.y * s; pos[o + 2] = P[i].z + N.z * c + B.z * s;
      }
    }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  };
  return { group, mt, curve, setRadius, at: (u) => curve.getPointAt(clamp(u, 0, 1)), tan: (u) => curve.getTangentAt(clamp(u, 0, 1)) };
}
// balloon swelling envelope along the colon
const swellEnv = (u) => smooth(range(u, 0.38, 0.52)) * (1 - smooth(range(u, 0.93, 0.99)));
function lumpSet(scene, n, hard, color) {
  const r = rnd(11);
  let geo;
  if (hard) {
    geo = new THREE.IcosahedronGeometry(1, 1); const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = 1 + 0.16 * Math.sin(x * 9.1 + y * 5.3 + z * 7.7); p.setXYZ(i, x * f, y * f, z * f); }
    geo.computeVertexNormals();
  } else geo = new THREE.SphereGeometry(1, 26, 18);
  const mt = new THREE.MeshStandardMaterial({ color, roughness: hard ? 0.9 : 0.55, flatShading: hard, emissive: 0x2a1204, emissiveIntensity: 0.9 });
  const ms = [], sv = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mt); m.castShadow = true; scene.add(m); ms.push(m); sv.push([1 + 0.12 * r(), 0.88 + 0.12 * r(), 1 + 0.1 * r()]); }
  const put = (rig, i, u, s) => { const m = ms[i]; m.position.copy(rig.at(u)); m.scale.set(sv[i][0], sv[i][1], sv[i][2]).multiplyScalar(0.052 * s); m.rotation.set(i * 1.7, i * 2.3, i * 0.9); m.visible = s > 0.01; };
  return { ms, mt, put };
}
const NL = 14;
const targetU = (k) => 0.95 - 0.04 * k;
const packedU = (k) => 0.955 - 0.0285 * k;

// ================= SHOT 1: straining on the toilet, calendar counts =================
function shotToilet({ makeStage }) {
  const scene = makeStage({ shadowSize: 2.5 });
  const grp = new THREE.Group(); grp.rotation.y = -0.35; scene.add(grp);
  grp.add(toilet());
  const p = person(); grp.add(p.root); sitPose(p);
  const cal = calendar(); cal.position.set(0.4, 1.7, -0.25); grp.add(cal);
  const drops = []; for (let i = 0; i < 4; i++) { const d = sph(0.02, mat(0x8fd3ff, { emissive: 0x2a7fb8, emissiveIntensity: 0.4 }), [0, 0, 0], [0.8, 1.3, 0.8]); grp.add(d); drops.push(d); }
  const c = cam(34); const skin0 = new THREE.Color(0xf0b48a), skin1 = new THREE.Color(0xe0654f);
  let lastDay = 0;
  return {
    scene, camera: c,
    update(t) {
      const n = Math.min(30, 1 + Math.floor(range(t, 0.15, 2.5) * 30));
      if (n !== lastDay) { cal.setDay(n); lastDay = n; }
      cal.scale.setScalar(1 + 0.05 * (1 - ((range(t, 0.15, 2.5) * 30) % 1)));
      const k = smooth(range(t, 0.2, 2.6));
      p.M.skin.color.lerpColors(skin0, skin1, k);
      sitPose(p);
      p.torso.rotation.x = 0.28 + 0.08 * k; p.torso.position.x = Math.sin(t * 38) * 0.004 * (0.4 + k);
      p.head.rotation.x = 0.12;
      for (const kk of ['l', 'r']) { const s = kk === 'l' ? 1 : -1; p.sh[kk].rotation.set(-0.85, 0, s * 0.1); p.el[kk].rotation.set(-0.6, 0, 0); }
      express(p, { squint: 0.8, tilt: 0.38, browY: -0.006, mw: 1.45, mh: 0.32 });
      for (let i = 0; i < drops.length; i++) { const tt = (t * 1.3 + i / drops.length) % 1; drops[i].position.set((i - 1.5) * 0.09 + 0.02, 1.2 - tt * 0.28, 0.17 + (i % 2) * 0.03); drops[i].scale.setScalar(Math.sin(Math.PI * tt)); }
      const e = easeInOut(range(t, 0, 2.8));
      orbit(c, V(0.05, 0.95, 0), lerp(5.2, 4.1, e), lerp(0.5, 0.15, e), 0.06, 0.05);
      const s = shake(t, 0.5); c.position.x += s[0]; c.position.y += s[1];
      return { dof: { focus: c.position.distanceTo(V(0, 1.0, 0)), aperture: 0.002, maxblur: 0.005 }, bloom: 0.3 };
    },
  };
}

// ================= SHOT 2: stool piles up, then the colon drains the water =================
function shotGutA({ makeStage }) {
  const scene = makeStage({ shadowSize: 3 });
  tint(scene, 0x3b1a3f, 0x74305a, 0xb8586a, 0x74305a); hideGround(scene);
  const rig = colonRig(scene);
  const L = lumpSet(scene, NL, false, 0x8b5a2b);
  const c = cam(34);
  const c0 = new THREE.Color(0x8b5a2b), c1 = new THREE.Color(0x4a2e18);
  // water droplets
  const dr = rnd(5), drops = [];
  const wm = new THREE.MeshStandardMaterial({ color: 0x4db8ff, emissive: 0x2a9bff, emissiveIntensity: 1.6, roughness: 0.2 });
  for (let i = 0; i < 26; i++) {
    const li = i % NL, u = targetU(li), T = rig.tan(u), side = V(-T.y, T.x, 0).normalize().multiplyScalar(i % 2 ? 1 : -1);
    const dir = side.multiplyScalar(0.8).add(V(0, 0, (dr() - 0.5) * 1.2)).normalize();
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10), wm); d.scale.set(0.8, 1.3, 0.8); scene.add(d);
    drops.push({ d, base: rig.at(u), dir, ph: dr() });
  }
  const rim = glowSprite(0xff9ab0, 0.0); scene.add(rim);
  return {
    scene, camera: c,
    update(t) {
      rig.setRadius(baseR);
      const part2 = t >= 2.26;
      for (let k = 0; k < NL; k++) {
        if (!part2) {
          const t0 = 0.08 + 0.105 * k, e = easeOut(range(t, t0, t0 + 0.75));
          L.put(rig, k, lerp(0.03, targetU(k), e), smooth(range(t, t0, t0 + 0.12)));
        } else {
          const sh = lerp(1, 0.88, smooth(range(t, 2.4, 4.6)));
          L.put(rig, k, targetU(k), sh);
        }
      }
      L.mt.color.lerpColors(c0, c1, smooth(range(t, 2.4, 4.7)));
      for (const o of drops) {
        const tt = (t * 1.0 + o.ph) % 1, vis = part2 && t > 2.45 ? Math.sin(Math.PI * tt) : 0;
        o.d.position.copy(o.base).addScaledVector(o.dir, 0.07 + 0.24 * tt); o.d.scale.set(0.8 * vis, 1.3 * vis, 0.8 * vis);
      }
      if (!part2) {
        const e = easeInOut(range(t, 0, 2.2));
        orbit(c, V(0, -0.08, 0), lerp(4.3, 3.8, e), 0.2 * Math.sin(t * 0.7), 0.05, 0.14);
      } else {
        const e = range(t, 2.26, 4.8);
        orbit(c, V(lerp(-0.1, -0.28, e), lerp(-0.3, -0.12, e), 0), lerp(2.5, 2.0, easeInOut(e)), lerp(-0.25, 0.22, e), 0.03, 0.14);
      }
      return { dof: { focus: c.position.distanceTo(V(0, -0.2, 0)), aperture: 0.0015, maxblur: 0.004 }, bloom: 0.7 };
    },
  };
}

// ================= SHOT 3: lumps harden and jam in the rectum, then the label =================
function shotGutB({ makeStage }) {
  const scene = makeStage({ shadowSize: 3 });
  tint(scene, 0x3b1a3f, 0x74305a, 0xb8586a, 0x74305a); hideGround(scene);
  const rig = colonRig(scene);
  const L = lumpSet(scene, NL, true, 0x4a2e18);
  const c = cam(34);
  const cA = new THREE.Color(0x4a2e18), cB = new THREE.Color(0x2b190d);
  const glow = glowSprite(0xff2a3a, 0.0); scene.add(glow);
  const ring = mesh(new THREE.TorusGeometry(1, 0.012, 8, 40), new THREE.MeshBasicMaterial({ color: 0xfff1d0, transparent: true, toneMapped: false }), [0, 0, 0]); scene.add(ring);
  const dust = sparks(70, { speed: 0.35, spread: 1.4, gravity: -0.2, life: 0.8, size: 0.02, seed: 8, dir: V(0, 0, 1), color: [0.9, 0.7, 0.4] }); scene.add(dust);
  const neck = rig.at(0.9); dust.position.copy(neck).add(V(0, 0, 0.08)); ring.position.copy(neck);
  const card = flat(textTex((ctx, w, h) => {
    ctx.fillStyle = '#ffffff'; rr(ctx, 6, 6, w - 12, h - 12, 34); ctx.fill();
    ctx.lineWidth = 12; ctx.strokeStyle = '#e5243b'; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#e5243b'; ctx.font = FONT(104); ctx.fillText('FECAL', w / 2, 100);
    ctx.fillStyle = '#1d2433'; ctx.font = FONT(84); ctx.fillText('IMPACTION', w / 2, 205);
  }, 640, 320), 0.74, 0.37);
  card.position.set(0, 0.06, 0.2); scene.add(card);
  const TJ = 3.3;
  return {
    scene, camera: c,
    update(t) {
      const jam = t - TJ;
      const bulge = jam > 0 ? Math.exp(-jam * 2.5) * 0.35 + 0.18 : 0.18 * smooth(range(t, 2.2, TJ));
      rig.setRadius((u) => baseR(u) * (1 + bulge * Math.exp(-(((u - 0.9) / 0.035) ** 2))));
      const p1 = easeIn(range(t, 0.4, TJ));
      for (let k = 0; k < NL; k++) {
        const pulse = jam > 0 ? 1 + 0.12 * Math.exp(-jam * 4) * Math.sin(jam * 30 - k) : 1;
        L.put(rig, k, lerp(targetU(k), packedU(k), p1), 0.88 * pulse);
      }
      L.mt.color.lerpColors(cA, cB, smooth(range(t, 0, 3)));
      const g = jam > 0 ? 0.35 + 0.1 * Math.sin(jam * 6) : 0;
      glow.position.copy(neck).add(V(0, 0, 0.1)); glow.scale.setScalar(0.5 * smooth(range(jam, 0, 0.3))); glow.material.opacity = g * 1.4;
      const rt = range(jam, 0, 0.6); ring.scale.setScalar(0.02 + easeOut(rt) * 0.15); ring.material.opacity = jam > 0 ? 1 - rt : 0; ring.visible = jam > 0 && rt < 1;
      dust.update(jam);
      const ct = easeOut(range(t, 4.4, 4.9)), over = 1 + 0.12 * Math.sin(range(t, 4.4, 5.1) * Math.PI);
      card.scale.setScalar(Math.max(0.001, ct * over)); card.lookAt(c.position);
      const K = [[0, [-0.12, -0.18, 3.0]], [1.6, [-0.05, -0.3, 2.6]], [3.2, [0.02, -0.5, 1.8]], [3.9, [0.02, -0.48, 1.9]], [5.0, [0, -0.08, 3.9]], [6.8, [0, -0.08, 3.9]]];
      const v = kf(t, K, smooth);
      const sk = jam > 0 ? Math.exp(-jam * 3) : 0, s = shake(t * 6, 2.5);
      orbit(c, V(v[0] + s[0] * sk * 4, v[1] + s[1] * sk * 4, 0), v[2], lerp(-0.3, 0.12, range(t, 0, 6.8)), 0.04, 0.14);
      return { dof: { focus: c.position.distanceTo(V(0, -0.3, 0)), aperture: 0.0012, maxblur: 0.004 }, bloom: 0.8 };
    },
  };
}

// ================= SHOT 4: the colon stretches like a balloon =================
function shotBalloon({ makeStage }) {
  const scene = makeStage({ shadowSize: 3 });
  tint(scene, 0x3b1a3f, 0x74305a, 0xb8586a, 0x74305a); hideGround(scene);
  const rig = colonRig(scene);
  const L = lumpSet(scene, NL, true, 0x2b190d);
  const c = cam(34);
  const col0 = new THREE.Color(0xff8fa3), col1 = new THREE.Color(0xff5f7e);
  return {
    scene, camera: c,
    update(t) {
      const k = 2.4 * easeInOut(range(t, 0.1, 2.0)), wob = 1 + 0.03 * Math.sin(t * 9) * range(t, 0.5, 2);
      rig.setRadius((u) => baseR(u) * (1 + k * swellEnv(u) * wob));
      for (let i = 0; i < NL; i++) L.put(rig, i, packedU(i), 0.88);
      rig.mt.color.lerpColors(col0, col1, smooth(range(t, 0.2, 2.2))); rig.mt.opacity = 0.26;
      const e = easeInOut(range(t, 0, 2.3));
      orbit(c, V(-0.06, -0.1, 0), lerp(4.1, 3.4, e), lerp(0.4, -0.1, e), 0.05, 0.14);
      return { dof: { focus: c.position.distanceTo(V(0, -0.1, 0)), aperture: 0.0012, maxblur: 0.004 }, bloom: 0.9 };
    },
  };
}

// ================= SHOT 5: pressure builds, wall tears, bacteria spill, sepsis =================
function shotBurst({ makeStage }) {
  const scene = makeStage({ shadowSize: 3 });
  tint(scene, 0x3b1a3f, 0x74305a, 0xb8586a, 0x74305a); hideGround(scene);
  const rig = colonRig(scene);
  const L = lumpSet(scene, NL, true, 0x2b190d);
  const c = cam(34);
  const col0 = new THREE.Color(0xff5f7e), col1 = new THREE.Color(0xc4223c);
  const sky0 = [new THREE.Color(0x3b1a3f), new THREE.Color(0x74305a), new THREE.Color(0xb8586a)], sky1 = [new THREE.Color(0x4a0710), new THREE.Color(0x8a1624), new THREE.Color(0xd23a3a)];
  const uT = 0.64, TT = 2.3;
  // tear
  const zig = (amp) => { const s = new THREE.Shape(); const n = 9; const r = rnd(4);
    for (let i = 0; i <= n; i++) s.lineTo(-0.1 + 0.2 * i / n, (i % 2 ? 1 : -1) * amp * (0.5 + r() * 0.8) + 0.0);
    for (let i = n; i >= 0; i--) s.lineTo(-0.1 + 0.2 * i / n, (i % 2 ? -1 : 1) * amp * (0.4 + r() * 0.5) - 0.012);
    return new THREE.ShapeGeometry(s); };
  const tearG = new THREE.Group(); scene.add(tearG);
  tearG.add(new THREE.Mesh(zig(0.05), new THREE.MeshBasicMaterial({ color: 0xff8a2a, toneMapped: false })));
  const inner = new THREE.Mesh(zig(0.03), new THREE.MeshBasicMaterial({ color: 0x2a0008, toneMapped: false })); inner.position.z = 0.002; tearG.add(inner);
  const tglow = glowSprite(0xff7a30, 0.0); scene.add(tglow);
  const flash = glowSprite(0xfff0c0, 0.0); scene.add(flash);
  const burst = sparks(110, { speed: 0.9, spread: 1.4, gravity: -0.3, life: 1.0, size: 0.03, seed: 21, dir: V(0, 0, 1), color: [1, 0.5, 0.35] }); scene.add(burst);
  const germs = sparks(120, { speed: 0.45, spread: 1.6, gravity: -0.05, life: 3.5, size: 0.028, seed: 33, dir: V(0, 0, 1), color: [0.35, 1, 0.2] }); scene.add(germs);
  // bacteria
  const br = rnd(77), bugs = [];
  const gm = mat(0x6ddb3a, { emissive: 0x2a8a10, emissiveIntensity: 0.5, roughness: 0.35 }), wm = mat(0xffffff), dm = mat(0x111111);
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group(); g.add(sph(0.05, gm, [0, 0, 0], [1.15, 0.95, 1]));
    for (const s of [1, -1]) { g.add(sph(0.017, wm, [s * 0.02, 0.012, 0.043])); g.add(sph(0.009, dm, [s * 0.02, 0.012, 0.057])); }
    g.add(box(0.04, 0.008, 0.008, dm, [0, -0.02, 0.05]));
    scene.add(g);
    const d = V((br() - 0.5) * 1.5, (br() - 0.5) * 1.0, 0.5 + br() * 0.9).normalize();
    bugs.push({ g, d, sp: 0.35 + br() * 0.5, t0: TT + 0.05 + br() * 0.5, ph: br() * 6 });
  }
  const warn = flat(textTex((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#ffd400'; ctx.beginPath(); ctx.moveTo(w / 2, 14); ctx.lineTo(w - 14, h - 24); ctx.lineTo(14, h - 24); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 16; ctx.strokeStyle = '#e5243b'; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = '#1d2433'; ctx.font = FONT(150); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', w / 2, h * 0.64);
  }, 256, 256), 0.38, 0.38); warn.position.set(0.18, 0.5, 0.35); scene.add(warn);
  return {
    scene, camera: c,
    update(t) {
      const bt = t - TT;
      const kk = bt < 0 ? lerp(2.4, 3.2, smooth(range(t, 0, TT))) : lerp(3.2, 2.2, smooth(range(bt, 0, 0.7)));
      const pulse = bt < 0 ? 1 + (0.025 + 0.03 * range(t, 0, TT)) * Math.sin(t * (10 + 8 * range(t, 0, TT))) : 1;
      rig.setRadius((u) => baseR(u) * (1 + kk * swellEnv(u) * pulse));
      for (let i = 0; i < NL; i++) L.put(rig, i, packedU(i), 0.88);
      rig.mt.color.lerpColors(col0, col1, smooth(range(t, 0, 2.4))); rig.mt.opacity = 0.26;
      const Rt = baseR(uT) * (1 + 3.2 * swellEnv(uT));
      const P = rig.at(uT), T = rig.tan(uT);
      tearG.position.set(P.x, P.y, P.z + Rt + 0.004); tearG.rotation.z = Math.atan2(T.y, T.x);
      const ts = easeOut(range(bt, 0, 0.25)); tearG.scale.setScalar(Math.max(0.0001, ts * (1 + 0.5 * smooth(range(bt, 0.2, 1.5)))));
      tglow.position.set(P.x, P.y, P.z + Rt + 0.02); tglow.scale.setScalar(bt > 0 ? 0.35 + 0.1 * Math.sin(bt * 6) : 0.001); tglow.material.opacity = bt > 0 ? 0.7 : 0;
      const fl = bt > 0 ? Math.exp(-bt * 5) : 0; flash.position.set(P.x, P.y, P.z + Rt + 0.05); flash.scale.setScalar(0.1 + fl * 1.6); flash.material.opacity = fl;
      burst.position.set(P.x, P.y, P.z + Rt); burst.update(bt); germs.position.copy(burst.position); germs.update(bt - 0.1);
      for (const o of bugs) {
        const tau = t - o.t0, s = clamp(tau, 0, 99);
        const dist = o.sp * (1 - Math.exp(-1.5 * s)) / 1.5 + 0.05 * s;
        o.g.position.set(P.x + o.d.x * dist, P.y + o.d.y * dist - 0.015 * s * s, P.z + Rt + o.d.z * dist);
        const w = 1 + 0.12 * Math.sin(s * 9 + o.ph), pop = easeOut(range(tau, 0, 0.35));
        o.g.scale.set(w * pop * 0.65, (2 - w) * pop * 0.65, w * pop * 0.65); o.g.visible = tau > 0; o.g.lookAt(c.position);
      }
      const wk = range(t, 4.4, 5.8), sk = range(t, 6.3, 6.7);
      const u = scene.userData.sky.material.uniforms;
      u.top.value.lerpColors(sky0[0], sky1[0], wk); u.mid.value.lerpColors(sky0[1], sky1[1], wk); u.horizon.value.lerpColors(sky0[2], sky1[2], wk); u.floorC.value.copy(u.mid.value);
      const wp = easeOut(range(t, 6.3, 6.8)) * (1 + 0.06 * Math.sin(t * 8)); warn.scale.setScalar(Math.max(0.001, wp)); warn.lookAt(c.position);
      // camera
      const sk2 = bt > 0 ? Math.exp(-bt * 2.2) : 0, sh = shake(t * 7, 1);
      const cc = V(P.x, P.y, 0), K = [[0, [-0.06, -0.1, 3.9]], [TT, [P.x * 0.6, P.y * 0.6 - 0.05, 3.0]], [TT + 0.6, [P.x * 0.5, P.y * 0.4 - 0.05, 3.1]], [4.3, [-0.1, -0.1, 3.7]], [7.2, [0, -0.05, 4.1]]];
      const v = kf(t, K, smooth);
      orbit(c, V(v[0] + sh[0] * (0.7 * sk2 + 0.2 * range(t, 0, TT)) * 3, v[1] + sh[1] * (0.7 * sk2 + 0.2 * range(t, 0, TT)) * 3, 0), v[2], lerp(0.1, -0.2, range(t, 0, 7.2)), 0.04, 0.14);
      return { dof: { focus: c.position.distanceTo(V(P.x, P.y, 0)), aperture: 0.001, maxblur: 0.003 }, bloom: 0.9 + 0.8 * fl, exposure: 1 + 0.15 * fl };
    },
  };
}

// ================= SHOT 6: see a doctor =================
function shotDoctor({ makeStage }) {
  const scene = makeStage({ shadowSize: 3 });
  const panel = box(1.5, 2.1, 0.05, mat(0xf7fbff, { roughness: 0.4 }), [0, 1.05, -0.85]); scene.add(panel);
  scene.add(box(0.5, 0.15, 0.02, mat(0xe5243b, { emissive: 0x5a0a14, emissiveIntensity: 0.4 }), [0, 1.35, -0.81]));
  scene.add(box(0.15, 0.5, 0.02, mat(0xe5243b, { emissive: 0x5a0a14, emissiveIntensity: 0.4 }), [0, 1.35, -0.81]));
  const pat = person({ shirt: 0xf2a33a, pants: 0x4a4f66 }); pat.root.position.set(-0.4, 0, 0); pat.root.rotation.y = 0.3; scene.add(pat.root);
  const doc = person({ shirt: 0xffffff, pants: 0x2d3a5a, hair: 0x9a9aa2, coat: true }); doc.root.position.set(0.3, 0, 0); doc.root.rotation.y = -0.3; scene.add(doc.root);
  const sweat = []; for (let i = 0; i < 3; i++) { const d = sph(0.02, mat(0x8fd3ff, { emissive: 0x2a7fb8, emissiveIntensity: 0.4 }), [0, 0, 0], [0.8, 1.3, 0.8]); pat.root.add(d); sweat.push(d); }
  const c = cam(34);
  const sick = new THREE.Color(0x9fcf7a), ok = new THREE.Color(0xf0b48a);
  const TD = 2.5;
  return {
    scene, camera: c,
    update(t) {
      const rel = smooth(range(t, TD + 0.1, TD + 0.7)), s = Math.sin(t * 3);
      pat.M.skin.color.lerpColors(sick, ok, rel);
      pat.torso.rotation.x = lerp(0.34 + 0.03 * s, 0.02, rel); pat.head.rotation.x = lerp(0.18, 0, rel); pat.head.rotation.z = lerp(0.1 * s, 0, rel);
      for (const k of ['l', 'r']) { const sg = k === 'l' ? 1 : -1;
        pat.sh[k].rotation.set(lerp(-0.75, 0, rel), 0, lerp(-sg * 0.38, sg * 0.12, rel)); pat.el[k].rotation.set(lerp(-1.45, -0.1, rel), 0, 0);
        pat.hip[k].rotation.set(0, 0, 0); pat.kn[k].rotation.set(0, 0, 0); doc.hip[k].rotation.set(0, 0, 0); doc.kn[k].rotation.set(0, 0, 0); }
      express(pat, { squint: lerp(0.5, 0, rel), tilt: lerp(-0.4, 0.05, rel), mw: lerp(0.9, 1.6, rel), mh: lerp(1.0, 0.6, rel) });
      for (let i = 0; i < 3; i++) { const tt = (t * 1.1 + i / 3) % 1; sweat[i].position.set((i - 1) * 0.1 - 0.02, 1.5 - tt * 0.22 - pat.torso.rotation.x * 0.0, 0.16); sweat[i].scale.setScalar(Math.sin(Math.PI * tt) * (1 - rel)); }
      const dp = easeOut(range(t, TD, TD + 0.35)) * (1 + 0.1 * Math.sin(range(t, TD, TD + 0.5) * Math.PI));
      doc.root.scale.setScalar(Math.max(0.001, dp));
      doc.sh.l.rotation.set(0, 0, 2.2 + 0.2 * Math.sin(t * 9)); doc.el.l.rotation.set(0, 0, 0.3 * Math.sin(t * 9 + 1)); doc.sh.r.rotation.set(0, 0, -0.12); doc.torso.rotation.x = 0;
      express(doc, { squint: 0.05, tilt: 0.05, mw: 1.6, mh: 0.65 });
      const e = easeInOut(range(t, 0, 3.5));
      orbit(c, V(0, 0.95, 0), lerp(5.0, 4.4, e), lerp(-0.2, 0.1, e), 0.05, 0.0);
      return { dof: { focus: c.position.distanceTo(V(0, 1, 0)), aperture: 0.0012, maxblur: 0.004 }, bloom: 0.3 };
    },
  };
}

// ================= SHOT 7: a gut is not a storage room =================
function crate(g, x, y) {
  const w = mat(0xb07a3e, { roughness: 0.8 }), d = mat(0x7a5226, { roughness: 0.8 });
  g.add(box(0.56, 0.04, 0.46, d, [x, y - 0.18, 0])); g.add(box(0.56, 0.4, 0.04, w, [x, y, 0.21])); g.add(box(0.56, 0.4, 0.04, w, [x, y, -0.21]));
  g.add(box(0.04, 0.4, 0.46, w, [x - 0.26, y, 0])); g.add(box(0.04, 0.4, 0.46, w, [x + 0.26, y, 0]));
}
function shotStorage({ makeStage }) {
  const scene = makeStage({ shadowSize: 3 });
  const g = new THREE.Group(); scene.add(g);
  crate(g, -0.3, 0.2); crate(g, 0.3, 0.2); crate(g, 0, 0.62);
  const sm = mat(0x8b5a2b, { roughness: 0.55 }), spots = [[-0.45, 0.45, 0.05], [-0.15, 0.46, 0.0], [0.15, 0.46, 0.02], [0.45, 0.45, -0.03], [-0.2, 0.9, 0.0], [0.05, 0.93, 0.03], [0.25, 0.88, -0.02], [0.0, 1.02, 0.0], [-0.7, 0.07, 0.35], [0.72, 0.07, 0.3], [-0.55, 0.07, 0.6], [0.5, 0.07, 0.65]];
  for (const s of spots) g.add(sph(0.09, sm, s, [1, 0.85, 1]));
  const rm = mat(0xe5243b, { emissive: 0x7a0a18, emissiveIntensity: 0.6 });
  const x1 = box(1.25, 0.1, 0.05, rm, [0, 0.55, 0.55]), x2 = box(1.25, 0.1, 0.05, rm, [0, 0.55, 0.55]); x1.rotation.z = Math.PI / 4; x2.rotation.z = -Math.PI / 4; scene.add(x1, x2);
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      const xs = easeOut(range(t, 1.0, 1.3)) * (1 + 0.12 * Math.sin(range(t, 1.0, 1.4) * Math.PI));
      x1.scale.set(Math.max(0.001, xs), 1, 1); x2.scale.set(Math.max(0.001, xs), 1, 1);
      g.position.x = Math.sin(t * 30) * 0.004 * range(t, 0, 1);
      const e = easeInOut(range(t, 0, 2.1));
      orbit(c, V(0, 0.6, 0), lerp(5.4, 4.5, e), lerp(0.4, -0.12, e), 0.08, 0.06);
      return { dof: { focus: c.position.distanceTo(V(0, 0.6, 0)), aperture: 0.0012, maxblur: 0.004 }, bloom: 0.35 };
    },
  };
}

// ================= SHOT 8: a gut is a conveyor belt =================
function shotConveyor({ makeStage }) {
  const scene = makeStage({ shadowSize: 3.5 });
  const BY = 0.78, BL = 2.0, X0 = -0.9, SP = 0.55, NB = 7;
  const g = new THREE.Group(); scene.add(g);
  g.add(box(2.1, 0.14, 0.5, mat(0x3a3f4c, { roughness: 0.6 }), [0.15, BY - 0.1, 0]));
  g.add(box(2.1, 0.04, 0.06, mat(0xd9dee8, { metalness: 0.6, roughness: 0.3 }), [0.15, BY - 0.02, 0.27])); g.add(box(2.1, 0.04, 0.06, mat(0xd9dee8, { metalness: 0.6, roughness: 0.3 }), [0.15, BY - 0.02, -0.27]));
  for (const x of [-0.85, 0.15, 1.1]) for (const z of [-0.2, 0.2]) g.add(box(0.06, BY - 0.17, 0.06, mat(0x5b6273, { metalness: 0.5, roughness: 0.4 }), [x, (BY - 0.17) / 2, z]));
  for (const x of [-0.9, 1.1]) { const r = cyl(0.085, 0.085, 0.5, mat(0x9aa3b5, { metalness: 0.8, roughness: 0.3 }), [x, BY - 0.07, 0]); r.rotation.x = Math.PI / 2; g.add(r); }
  const stripe = textTex((ctx, w, h) => { ctx.fillStyle = '#2a2e38'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#f0b429'; ctx.fillRect(0, 0, w / 2, h); }, 128, 16);
  stripe.wrapS = THREE.RepeatWrapping; stripe.repeat.set(14, 1);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.44), new THREE.MeshBasicMaterial({ map: stripe, toneMapped: false })); top.rotation.x = -Math.PI / 2; top.position.set(0.1, BY - 0.0, 0); g.add(top);
  const tg = new THREE.Group(); tg.position.set(1.62, 0, 0); tg.rotation.y = -Math.PI / 2; tg.scale.setScalar(0.9); tg.add(toilet()); scene.add(tg);
  const lm = mat(0x8b5a2b, { roughness: 0.55 }), lumps = [];
  for (let i = 0; i < NB; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 14), lm); m.scale.set(1.2, 0.9, 1); m.castShadow = true; scene.add(m); lumps.push(m); }
  const chk = flat(textTex((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#2fbf5b'; ctx.beginPath(); ctx.arc(w / 2, h / 2, 118, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 34; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(70, 132); ctx.lineTo(112, 176); ctx.lineTo(190, 84); ctx.stroke();
  }, 256, 256), 0.32, 0.32); chk.position.set(1.55, 1.3, 0.1); scene.add(chk);
  const spk = sparks(60, { speed: 0.6, spread: 1.3, gravity: -0.8, life: 0.9, size: 0.03, seed: 9, dir: V(0, 1, 0), color: [1, 0.85, 0.3] }); spk.position.set(1.55, 1.2, 0.12); scene.add(spk);
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      stripe.offset.x = -(t * SP) / (2.0 / 14);
      for (let i = 0; i < NB; i++) {
        const s = (t * SP + i * 0.32) % (BL + 0.25 * SP * 2), m = lumps[i];
        if (s <= BL) { m.position.set(X0 + s, BY + 0.06, 0.02 * Math.sin(i * 5)); m.rotation.z = -s * 8; m.visible = true; }
        else { const tau = (s - BL) / SP; m.position.set(X0 + BL + 1.7 * tau, BY + 0.06 - 4.9 * tau * tau, 0.0); m.rotation.z = -tau * 5; m.visible = m.position.y > 0.33; }
      }
      const cp = easeOut(range(t, 1.7, 2.1)) * (1 + 0.1 * Math.sin(range(t, 1.7, 2.3) * Math.PI)); chk.scale.setScalar(Math.max(0.001, cp)); chk.lookAt(c.position);
      spk.update(t - 1.75);
      const K = [[0, [0.1, 0.82, 2.9]], [1.3, [0.9, 0.85, 2.7]], [2.0, [1.5, 0.9, 3.2]], [3.2, [1.55, 0.85, 3.6]]];
      const v = kf(t, K, smooth);
      orbit(c, V(v[0], v[1], 0), v[2], lerp(0.45, -0.1, easeInOut(range(t, 0, 3.2))), 0.1, 0.12);
      return { dof: { focus: c.position.distanceTo(V(v[0], v[1], 0)), aperture: 0.0015, maxblur: 0.004 }, bloom: 0.4 };
    },
  };
}

export const SHOTS = [
  { start: 0.0, end: 2.8, build: shotToilet },
  { start: 2.8, end: 7.6, build: shotGutA },
  { start: 7.6, end: 14.4, build: shotGutB },
  { start: 14.4, end: 16.7, build: shotBalloon },
  { start: 16.7, end: 23.9, build: shotBurst },
  { start: 23.9, end: 27.3, build: shotDoctor },
  { start: 27.3, end: 29.3, build: shotStorage },
  { start: 29.3, end: DURATION + 1, build: shotConveyor },
];
