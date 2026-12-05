import * as THREE from 'three';
import { glowSprite } from './props.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...o });
const lerp = (a, b, t) => a + (b - a) * t;

// A poseable cartoon cat. Long axis = +x (head), up = +y. Two halves (front, back) roll independently about the x axis.
export function makeCat() {
  const M = {
    fur: std(0xe9883a), dark: std(0xb4601f), belly: std(0xffeed2),
    pink: std(0xf4a0ae, { roughness: 0.6 }), white: std(0xffffff, { roughness: 0.35 }),
    iris: std(0x5cc46a, { roughness: 0.3 }), pupil: std(0x0b0b0b, { roughness: 0.2 }),
    pawF: std(0xffeed2, { emissive: 0xffc830, emissiveIntensity: 0 }),
    pawB: std(0xffeed2, { emissive: 0xffc830, emissiveIntensity: 0 }),
    bead: new THREE.MeshBasicMaterial({ color: 0xbfeaff }),
    whisker: std(0xffffff, { roughness: 0.5 }),
  };
  const bodyMats = [M.fur, M.dark, M.belly];

  const root = new THREE.Group();
  const front = new THREE.Group(), back = new THREE.Group();
  root.add(front, back);

  const ell = (r, sx, sy, sz, mat, p) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), mat);
    m.scale.set(sx, sy, sz); m.position.set(...p); return m;
  };

  // ---- torso ----
  front.add(ell(0.14, 1.15, 0.95, 0.95, M.fur, [0.1, 0, 0]));
  front.add(ell(0.145, 1.0, 0.7, 0.88, M.belly, [0.1, -0.045, 0]));
  back.add(ell(0.14, 1.35, 0.95, 0.95, M.fur, [-0.12, 0, 0]));
  back.add(ell(0.145, 1.15, 0.7, 0.88, M.belly, [-0.12, -0.045, 0]));
  const ring = (group, cx, semi, x) => {
    const u = (x - cx) / semi;
    const r = 0.133 * Math.sqrt(Math.max(0.05, 1 - u * u)) - 0.002;
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.011, 8, 40), M.dark);
    m.rotation.y = Math.PI / 2; m.position.set(x, 0, 0); group.add(m);
  };
  for (const x of [0.04, 0.12, 0.2]) ring(front, 0.1, 0.161, x);
  for (const x of [-0.06, -0.15, -0.24]) ring(back, -0.12, 0.189, x);

  // ---- head ----
  const headG = new THREE.Group(); headG.position.set(0.26, 0.04, 0); front.add(headG);
  headG.add(ell(0.12, 1.05, 1.0, 1.12, M.fur, [0.05, 0.02, 0]));
  headG.add(ell(0.05, 0.8, 0.7, 1.1, M.belly, [0.15, -0.015, 0]));      // muzzle
  headG.add(ell(0.014, 1, 0.8, 1.2, M.pink, [0.188, 0.0, 0]));         // nose
  const earGlows = [];
  for (const s of [1, -1]) {
    const e = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 4), M.fur);
    e.position.set(0.03, 0.135, s * 0.07); e.rotation.set(-s * 0.28, 0.78, -0.12); headG.add(e);
    const ei = new THREE.Mesh(new THREE.ConeGeometry(0.031, 0.07, 4), M.pink);
    ei.position.set(0.04, 0.13, s * 0.068); ei.rotation.set(-s * 0.28, 0.78, -0.12); headG.add(ei);
    const g = glowSprite(0xffe066, 0.2); g.position.set(0.03, 0.15, s * 0.07); g.material.opacity = 0; headG.add(g); earGlows.push(g);
  }
  const eyes = [];
  for (const s of [1, -1]) {
    const eg = new THREE.Group(); eg.position.set(0.125, 0.045, s * 0.06); headG.add(eg);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.03, 24, 18), M.white);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.02, 20, 14), M.iris);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 16, 12), M.pupil);
    iris.position.set(0.016, 0, 0); pupil.position.set(0.026, 0, 0);
    eg.add(ball, iris, pupil);
    eg.userData = { iris, pupil };
    eyes.push(eg);
  }
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 0.13, 5), M.whisker);
    const wg = new THREE.Group(); wg.position.set(0.17, -0.03 + i * 0.012, s * 0.05);
    wg.rotation.y = s * (-0.2 - i * 0.18); wg.rotation.x = 0;
    w.rotation.x = Math.PI / 2; w.position.z = s * 0.065; wg.add(w); headG.add(wg);
  }

  // ---- legs ----
  const leg = (parent, pos, pawMat) => {
    const g = new THREE.Group(); g.position.set(...pos);
    const cap = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.12, 6, 14), M.fur); cap.position.y = -0.095; g.add(cap);
    g.add(ell(0.044, 1.25, 0.8, 1, pawMat, [0.012, -0.205, 0]));
    parent.add(g); return g;
  };
  const legs = {
    fl: [leg(front, [0.12, -0.07, 0.085], M.pawF), 1], fr: [leg(front, [0.12, -0.07, -0.085], M.pawF), -1],
    bl: [leg(back, [-0.16, -0.06, 0.09], M.pawB), 1], br: [leg(back, [-0.16, -0.06, -0.09], M.pawB), -1],
  };
  const setLeg = (key, [th, spread, len]) => {
    const [g, side] = legs[key];
    g.rotation.set(-side * spread, 0, th); g.scale.set(1, len, 1);
  };

  // ---- tail ----
  const tailG = new THREE.Group(); tailG.position.set(-0.2, 0.0, 0); back.add(tailG);
  const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [-0.14, 0.03, 0], [-0.26, 0.12, 0], [-0.3, 0.26, 0], [-0.26, 0.38, 0]].map(p => new THREE.Vector3(...p)));
  tailG.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.024, 10, false), M.fur));
  tailG.add(ell(0.026, 1, 1, 1, M.dark, [-0.26, 0.385, 0]));
  for (const t of [0.35, 0.55, 0.75]) {
    const p = curve.getPoint(t), tg = curve.getTangent(t);
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.007, 6, 16), M.dark);
    r.position.copy(p); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tg); tailG.add(r);
  }

  // ---- spine beads (x-ray) ----
  const beads = new THREE.Group(); beads.visible = false; root.add(beads);
  for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10), M.bead); b.position.set(i * 0.04, 0.0, 0); front.add(b); }
  for (let i = 1; i < 8; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10), M.bead); b.position.set(-i * 0.04, 0.0, 0); back.add(b); }
  const beadMeshes = [];
  front.children.concat(back.children).forEach(c => { if (c.material === M.bead) beadMeshes.push(c); });
  beadMeshes.forEach(b => { b.visible = false; });

  root.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });

  let xr = -1;
  const setXray = (a) => {
    if (a === xr) return; xr = a;
    for (const m of bodyMats) {
      m.transparent = a > 0.001; m.opacity = 1 - 0.72 * a; m.depthWrite = a < 0.001; m.needsUpdate = true;
    }
    beadMeshes.forEach(b => { b.visible = a > 0.05; });
  };

  const cat = {
    root, front, back, headG, tailG, earGlows, eyes, materials: M, setXray,
    pose(o = {}) {
      const F = o.F ?? 0, B = o.B ?? 0, bend = o.bend ?? 0, yaw = o.yaw ?? 0;
      front.rotation.set(F, yaw * 0.5, bend);
      back.rotation.set(B, -yaw * 0.5, -bend * 0.6);
      const STAND = [0, 0.05, 1];
      setLeg('fl', o.fl ?? STAND); setLeg('fr', o.fl ?? STAND);
      setLeg('bl', o.bl ?? STAND); setLeg('br', o.bl ?? STAND);
      const [wag, lift] = o.tail ?? [0, 0];
      tailG.rotation.set(0, wag, lift);
      tailG.scale.setScalar(Math.max(0.0001, o.tailScale ?? 1));
      const [hx, hy, hz] = o.head ?? [0, 0, 0];
      headG.rotation.set(hx, hy, hz);
      const [ly, lz] = o.look ?? [0, 0];
      const blink = o.blink ?? 0;
      for (const e of eyes) {
        e.userData.iris.position.set(0.016, ly * 0.009, lz * 0.009);
        e.userData.pupil.position.set(0.026 - 0.002 * Math.abs(ly), ly * 0.011, lz * 0.011);
        e.scale.set(1, Math.max(0.08, 1 - blink), 1);
      }
      M.pawF.emissiveIntensity = o.pawGlowF ?? 0;
      M.pawB.emissiveIntensity = o.pawGlowB ?? 0;
      setXray(o.xray ?? 0);
    },
  };
  cat.pose();
  return cat;
}

// ---- rotation arrow: an arc that draws itself and ends in an arrow head. dir=+1 positive roll about +x, -1 negative ----
class ArcCurve extends THREE.Curve {
  constructor(R, arc) { super(); this.R = R; this.arc = arc; }
  getPoint(t, target = new THREE.Vector3()) { const a = t * this.arc; return target.set(this.R * Math.cos(a), this.R * Math.sin(a), 0); }
}
export function arcArrow(R, arc, color, dir, start = 0.4) {
  const g = new THREE.Group(); g.rotation.y = dir * Math.PI / 2;
  const inner = new THREE.Group(); inner.rotation.z = start; g.add(inner);
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const SEG = 64;
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new ArcCurve(R, arc), SEG, 0.014, 8, false), mat);
  inner.add(tube);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 14), mat); inner.add(head);
  g.setProgress = (p) => {
    p = Math.min(1, Math.max(0, p));
    const n = Math.floor(p * SEG);
    tube.geometry.setDrawRange(0, n * 8 * 6);
    const a = p * arc;
    head.position.set(R * Math.cos(a), R * Math.sin(a), 0); head.rotation.z = a;
    g.visible = p > 0.01;
  };
  g.setProgress(0);
  return g;
}

// ---- arrow pointing down, tip at origin ----
export function downArrow(len = 0.35, color = 0xffd23f) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.14, 16), mat); head.rotation.x = Math.PI; head.position.y = 0.07; g.add(head);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, len, 14), mat); shaft.position.y = 0.14 + len / 2; g.add(shaft);
  return g;
}

// ---- outlined text sprite ("?") ----
export function textSprite(text, color = '#ffe14d', size = 0.25) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'); x.font = 'bold 200px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 20; x.lineJoin = 'round'; x.strokeStyle = '#1a2a4a'; x.strokeText(text, 128, 140);
  x.fillStyle = color; x.fillText(text, 128, 140);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false }));
  s.scale.set(size, size, 1); s.renderOrder = 10; return s;
}
