import * as THREE from 'three';
import { glowSprite, sparks } from './props.js';
import { rng } from './textures.js';
import { lerp, smooth, easeOut, easeIn, easeInOut, range, clamp, V, cam, place } from './anim.js';

export const DURATION = 32.89;
export const CAPTIONS = [
  [0.16, 'Who powers Earth\'s'], [1.04, 'spin?'], [1.76, 'Nobody'], [2.48, 'Nothing pushes it'],
  [3.68, 'Billions of years'], [4.56, 'ago'], [5.20, 'a collapsing cloud'], [6.48, 'of gas and dust'],
  [7.60, 'began to turn'], [8.88, 'and our planet'], [9.68, 'inherited that spin'], [11.04, 'In space there\'s'],
  [11.92, 'almost no friction'], [13.28, 'so it just'], [13.84, 'keeps going'], [14.72, 'Its orbit works'],
  [15.76, 'the same way'], [16.88, 'The Sun\'s gravity'], [18.08, 'doesn\'t push Earth'], [19.28, 'it only bends'],
  [20.16, 'its path'], [20.88, 'But there\'s a brake'], [22.16, 'Moon-driven tides slow'], [23.84, 'the spin'],
  [24.80, 'adding about two'], [25.60, 'milliseconds to the day'], [26.88, 'every century'], [27.92, 'So Earth isn\'t'],
  [28.88, 'powered'], [29.68, 'It\'s coasting on the'], [30.80, 'energy it was'], [31.60, 'born with', 32.69],
];
export const FADES = [[4.95, 5.15, 5.25, 5.45]];

// ---------------------------------------------------------------- helpers
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
let _dot = null, _earth = null, _cloud = null, _moon = null, _stars = null;
function dotTex() {
  if (_dot) return _dot;
  const [c, g] = cv(64, 64); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); _dot = new THREE.CanvasTexture(c); return _dot;
}
function earthTex() {
  if (_earth) return _earth;
  const r = rng(7); const [c, g] = cv(1024, 512);
  const og = g.createLinearGradient(0, 0, 0, 512); og.addColorStop(0, '#2b7bcb'); og.addColorStop(0.5, '#1a62b8'); og.addColorStop(1, '#2b7bcb');
  g.fillStyle = og; g.fillRect(0, 0, 1024, 512);
  // [x, y, radius, count, xStretch, yStretch]
  const land = [[227, 125, 60, 16, 1.2, 1], [262, 190, 18, 5, 1, 1], [345, 305, 34, 13, 0.55, 1.5], [572, 240, 50, 15, 0.8, 1.2],
    [690, 108, 55, 18, 1.9, 0.8], [775, 150, 38, 10, 1.3, 1], [734, 196, 20, 6, 0.8, 1.2], [893, 330, 30, 9, 1.3, 0.8], [398, 52, 20, 5, 1, 1],
    [505, 105, 26, 7, 1.2, 1], [830, 250, 18, 5, 1, 1], [610, 175, 22, 5, 1.2, 0.8]];
  const greens = ['#4aa84a', '#3d9642', '#5db752', '#7fb855'];
  for (const pass of [0, 1]) for (const [cx, cy, rad, n, sx, sy] of land) for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = r() * rad * 0.9, x = cx + Math.cos(a) * d * sx, y = cy + Math.sin(a) * d * sy, rr = rad * (0.35 + r() * 0.4);
    g.fillStyle = pass === 0 ? '#2f7f3a' : (r() < 0.14 ? '#d6b86c' : greens[(r() * 4) | 0]);
    g.beginPath(); g.arc(x, y, pass === 0 ? rr + 3 : rr, 0, 7); g.fill();
  }
  let pg = g.createLinearGradient(0, 0, 0, 40); pg.addColorStop(0, '#fff'); pg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = pg; g.fillRect(0, 0, 1024, 40);
  pg = g.createLinearGradient(0, 512, 0, 462); pg.addColorStop(0, '#fff'); pg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = pg; g.fillRect(0, 462, 1024, 50);
  _earth = new THREE.CanvasTexture(c); _earth.colorSpace = THREE.SRGBColorSpace; _earth.anisotropy = 8; return _earth;
}
function cloudTex() {
  if (_cloud) return _cloud;
  const r = rng(21); const [c, g] = cv(1024, 512);
  for (let i = 0; i < 55; i++) {
    const x = r() * 1024, y = 40 + r() * 430, rad = 10 + r() * 28, sx = 1.4 + r() * 2.2;
    for (const dx of [-1024, 0, 1024]) {
      g.save(); g.translate(x + dx, y); g.scale(sx, 1);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad); gr.addColorStop(0, 'rgba(255,255,255,0.62)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rad, 0, 7); g.fill(); g.restore();
    }
  }
  _cloud = new THREE.CanvasTexture(c); _cloud.colorSpace = THREE.SRGBColorSpace; return _cloud;
}
function moonTex() {
  if (_moon) return _moon;
  const r = rng(33); const [c, g] = cv(512, 256);
  g.fillStyle = '#b9b9c0'; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 90; i++) {
    const x = r() * 512, y = r() * 256, rad = 4 + r() * 20;
    g.fillStyle = 'rgba(70,70,82,0.55)'; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    g.fillStyle = 'rgba(205,205,212,0.9)'; g.beginPath(); g.arc(x - rad * 0.12, y - rad * 0.12, rad * 0.82, 0, 7); g.fill();
  }
  _moon = new THREE.CanvasTexture(c); _moon.colorSpace = THREE.SRGBColorSpace; return _moon;
}
function starLayers() {
  if (_stars) return _stars;
  const r = rng(5);
  const mk = (n, size) => {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u), d = 45 + r() * 20;
      pos[i * 3] = Math.cos(a) * s * d; pos[i * 3 + 1] = u * d; pos[i * 3 + 2] = Math.sin(a) * s * d;
      const b = 0.35 + r() * 0.65, tn = r();
      col[i * 3] = b * (tn < 0.3 ? 1 : 0.8); col[i * 3 + 1] = b * 0.9; col[i * 3 + 2] = b * (tn > 0.6 ? 1 : 0.85);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return [geo, new THREE.PointsMaterial({ size, map: dotTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })];
  };
  _stars = [mk(1100, 0.22), mk(160, 0.5)]; return _stars;
}
// dark space version of the studio stage
function space(makeStage, { sunDir = [-4, 2.2, 5], sun = 2.6, ambient = 0.3 } = {}) {
  const scene = makeStage({ shadowSize: 3, sunDir, sun });
  scene.traverse(o => {
    if (o.material && o.material.type === 'ShadowMaterial') o.visible = false;
    if (o.isHemisphereLight) o.intensity = ambient;
    if (o.isDirectionalLight) { o.castShadow = false; if (o !== scene.userData.key) o.intensity = 0.45; }
  });
  const u = scene.userData.sky.material.uniforms;
  u.top.value.set(0x02030a); u.mid.value.set(0x050818); u.horizon.value.set(0x0a1230); u.floorC.value.set(0x02030a);
  for (const [geo, mat] of starLayers()) { const p = new THREE.Points(geo, mat); p.frustumCulled = false; scene.add(p); }
  return scene;
}
function makeEarth(R = 1) {
  const g = new THREE.Group();
  const tilt = new THREE.Group(); tilt.rotation.z = 0.41; g.add(tilt);
  const mat = new THREE.MeshStandardMaterial({ map: earthTex(), roughness: 0.78, metalness: 0, emissive: new THREE.Color(0, 0, 0), emissiveIntensity: 0 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), mat); tilt.add(body);
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(R * 1.02, 72, 48), new THREE.MeshStandardMaterial({ map: cloudTex(), transparent: true, depthWrite: false, roughness: 1 }));
  tilt.add(clouds);
  const atm = new THREE.Mesh(new THREE.SphereGeometry(R * 1.07, 48, 32), new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(0.3, 0.62, 1.0) } },
    vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 c; varying vec3 vN; void main(){ float i = pow(clamp(0.62 - dot(vN, vec3(0.0,0.0,1.0)), 0.0, 2.0), 2.5); gl_FragColor = vec4(c * i * 0.32, 1.0); }',
    side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
  }));
  g.add(atm);
  Object.assign(g, { body, clouds, atm, tilt, R, spin(a) { body.rotation.y = a; clouds.rotation.y = a * 1.05 + 0.6; } });
  return g;
}
function textSprite(txt, { w = 512, h = 256, font = 'bold 170px sans-serif', color = '#ffffff', stroke = '#0c1a33' } = {}) {
  const [c, g] = cv(w, h); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthTest: false, toneMapped: false }));
  m.renderOrder = 20; let cur = null;
  m.setText = (s) => {
    if (s === cur) return; cur = s; g.clearRect(0, 0, w, h); g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = stroke; g.strokeText(s, w / 2, h / 2); g.fillStyle = color; g.fillText(s, w / 2, h / 2); tx.needsUpdate = true;
  };
  m.setText(txt); return m;
}
function arrowVec(color = 0xffffff) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 14), mat);
  const head = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 18), mat);
  g.add(shaft, head);
  const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
  g.set = (a, b, w = 0.03) => {
    d.subVectors(b, a); const L = d.length(); g.visible = L > 1e-4; if (!g.visible) return;
    d.normalize(); g.position.copy(a); g.quaternion.setFromUnitVectors(up, d);
    const hl = Math.min(L * 0.4, w * 5), sl = L - hl;
    shaft.scale.set(w, Math.max(sl, 1e-4), w); shaft.position.y = sl / 2;
    head.scale.set(w * 2.4, hl, w * 2.4); head.position.y = sl + hl / 2;
  };
  g.opacity = (o) => { mat.opacity = o; };
  return g;
}
const _tv = new THREE.Vector3();
function dotLine(n = 40, color = 0xffffff, size = 0.07, fade = false) {
  const geo = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: dotTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  p.frustumCulled = false; const C = new THREE.Color(color);
  p.setPath = (fn, gain = 1) => {
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1); fn(u, _tv); pos[i * 3] = _tv.x; pos[i * 3 + 1] = _tv.y; pos[i * 3 + 2] = _tv.z;
      const f = (fade ? Math.pow(1 - u, 1.3) : 1) * gain; col[i * 3] = C.r * f; col[i * 3 + 1] = C.g * f; col[i * 3 + 2] = C.b * f;
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
  };
  return p;
}
function spinArrow(R, color = 0x59e0ff) {
  const g = new THREE.Group(); const r = R * 1.38;
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true });
  const arc = new THREE.Mesh(new THREE.TorusGeometry(r, R * 0.016, 10, 96, Math.PI * 1.5), mat);
  const head = new THREE.Mesh(new THREE.ConeGeometry(R * 0.07, R * 0.24, 16), mat);
  head.position.set(r, 0, 0); head.rotation.z = Math.PI;
  const inner = new THREE.Group(); inner.add(arc, head); inner.rotation.x = Math.PI / 2; g.add(inner);
  g.mat = mat; return g;
}
// spin angle of Earth as a function of global time: steady, then tidal braking slows it after ~23 s
const SPIN = (() => { const a = [0]; for (let i = 1; i <= 4200; i++) { const t = i * 0.01; a.push(a[i - 1] + (t < 23 ? 1.3 : 1.3 - 1.0 * smooth((t - 23) / 2.2)) * 0.01); } return a; })();
const spinAt = (t) => { const x = Math.max(0, t) / 0.01, i = Math.min(4198, Math.floor(x)); return SPIN[i] + (SPIN[i + 1] - SPIN[i]) * (x - i); };

// ---------------------------------------------------------------- shots
// 1: Earth spins, "who powers it?"
function shot1({ makeStage }) {
  const scene = space(makeStage); const E = makeEarth(1); scene.add(E);
  const q = textSprite('?', { font: 'bold 230px sans-serif', color: '#ffe066' }); scene.add(q);
  const q2 = textSprite('?', { font: 'bold 230px sans-serif', color: '#ffffff' }); scene.add(q2);
  const c = cam(35);
  return { scene, camera: c, update(t, T) {
    E.spin(spinAt(T));
    const k = easeOut(range(t, 0, 1.76)); place(c, [lerp(-0.4, 0.1, k), 0.3, lerp(8.6, 7.3, k)], [0, -0.45, 0]);
    const p1 = easeOut(range(t, 0.15, 0.55)), p2 = easeOut(range(t, 0.5, 0.9));
    q.position.set(0.85, 1.15 + Math.sin(T * 3) * 0.05, 0.8); q.scale.set(1.3 * p1, 0.65 * p1, 1);
    q2.position.set(-0.85, 0.55 + Math.sin(T * 3 + 1) * 0.05, 0.9); q2.scale.set(0.8 * p2, 0.4 * p2, 1);
    return { bloom: 0.5 };
  } };
}
// 2: pull back: empty space, nothing pushing
function shot2({ makeStage }) {
  const scene = space(makeStage); const E = makeEarth(1); scene.add(E); const c = cam(35);
  return { scene, camera: c, update(t, T) {
    E.spin(spinAt(T)); const k = easeInOut(range(t, 0, 1.92));
    place(c, [lerp(0.1, 2.2, k), lerp(0.3, 1.2, k), lerp(7.3, 17, k)], [0, lerp(-0.45, -1.0, k), 0]);
    return { bloom: 0.5 };
  } };
}
// 3: "billions of years ago": Earth rewinds into a molten ball
function shot3({ makeStage }) {
  const scene = space(makeStage); const E = makeEarth(1); scene.add(E);
  const glow = glowSprite(0xff6a1a, 4); glow.material.opacity = 0; scene.add(glow); const c = cam(35);
  return { scene, camera: c, update(t, T) {
    E.spin(spinAt(T) * 1.0 + t * 2.0);
    const k = easeInOut(range(t, 0, 1.4));
    E.body.material.color.setRGB(lerp(1, 0.28, k), lerp(1, 0.1, k), lerp(1, 0.07, k)); E.body.material.emissive.setRGB(1, 0.3, 0.05); E.body.material.emissiveIntensity = 0.75 * k;
    E.clouds.visible = k < 0.35; E.atm.material.uniforms.c.value.setRGB(lerp(0.3, 1, k), lerp(0.62, 0.35, k), lerp(1, 0.08, k));
    glow.material.opacity = 0.45 * k; glow.scale.setScalar(3.0 + 1.5 * k);
    place(c, [lerp(1.2, 0, k), 0.4, lerp(14, 7.5, k)], [0, -0.45, 0]);
    return { bloom: 0.5 + 0.25 * k };
  } };
}
// nebula particle cloud
function nebula(N = 9000, seed = 11) {
  const r = rng(seed); const A = [], H = [], RH = []; const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u), rr = 2.7 * Math.cbrt(r());
    RH.push(rr * s); H.push(rr * u); A.push(Math.atan2(Math.sin(a), Math.cos(a)));
    const f = clamp(rr / 2.7), tn = r();
    const cr = lerp(1, 0.55, f) * (0.8 + 0.2 * tn), cg = lerp(0.8, 0.4, f) * (0.7 + 0.3 * tn), cb = lerp(0.5, 1.0, f) * (0.6 + 0.4 * tn);
    col[i * 3] = cr * 0.42; col[i * 3 + 1] = cg * 0.42; col[i * 3 + 2] = cb * 0.42;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.15, map: dotTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  pts.frustumCulled = false;
  pts.update = (k, ph) => {
    const e = smooth(k);
    for (let i = 0; i < N; i++) {
      const rho = RH[i] * lerp(1, 0.8, e), y = H[i] * lerp(1, 0.05, e), ang = A[i] + ph * 2.2 / (0.35 + rho);
      pos[i * 3] = Math.cos(ang) * rho; pos[i * 3 + 1] = y; pos[i * 3 + 2] = -Math.sin(ang) * rho;
    }
    geo.attributes.position.needsUpdate = true;
  };
  return pts;
}
// 4: collapsing cloud starts to spin
function shot4({ makeStage }) {
  const scene = space(makeStage); const n = nebula(); scene.add(n);
  const sg = glowSprite(0xffc46a, 1); scene.add(sg); const sg2 = glowSprite(0xffffff, 0.5); scene.add(sg2); const c = cam(38);
  return { scene, camera: c, update(t) {
    const k = range(t, 0, 3.68); n.update(k, 0.35 * t * t);
    const s = lerp(0.4, 2.6, easeIn(k)); sg.scale.setScalar(s); sg.material.opacity = 0.35 + 0.5 * k; sg2.scale.setScalar(s * 0.35); sg2.material.opacity = 0.2 + 0.7 * k;
    const phi = 0.6 + 0.28 * t, el = lerp(0.7, 0.62, easeInOut(k)), D = 14.5;
    place(c, [D * Math.cos(phi) * Math.cos(el), D * Math.sin(el), D * Math.sin(phi) * Math.cos(el)], [0, -0.9, 0]);
    return { bloom: 0.8 };
  } };
}
// 5: young planet inherits the spin
function shot5({ makeStage }) {
  const scene = space(makeStage, { sunDir: [-6, 1, 0.5], sun: 2.4 });
  const n = nebula(); scene.add(n); n.update(1, 0.35 * 3.68 * 3.68 + 2.58 * 0);
  const sg = glowSprite(0xffc46a, 2.4); sg.material.opacity = 0.6; scene.add(sg); const sg2 = glowSprite(0xffffff, 0.9); scene.add(sg2);
  const E = makeEarth(0.34); E.body.material.color.setRGB(1, 0.8, 0.65); E.body.material.emissive.setRGB(1, 0.3, 0.05); E.body.material.emissiveIntensity = 0.1; E.clouds.visible = false; scene.add(E);
  const arrow = spinArrow(0.34, 0x59e0ff); E.tilt.add(arrow); const c = cam(35); const key = scene.userData.key;
  return { scene, camera: c, update(t, T) {
    n.update(1, 4.74 + 2.58 * t);
    const th = 0.5 + 0.28 * t, P = V(2.2 * Math.cos(th), 0, -2.2 * Math.sin(th)), Ph = P.clone().normalize(), Tn = V(-Math.sin(th), 0, -Math.cos(th));
    E.position.copy(P); E.spin(1.3 * t + 1.6 * (1 - Math.exp(-t * 1.6))); arrow.rotation.y = E.body.rotation.y;
    key.position.set(0, 0, 0); key.target.position.copy(P); key.target.updateMatrixWorld();
    arrow.mat.opacity = easeOut(range(t, 0.2, 0.6));
    const C = P.clone().addScaledVector(Tn, -3.4).addScaledVector(Ph, 1.6).add(V(0, 1.7, 0));
    place(c, [C.x, C.y, C.z], [P.x, P.y - 0.2, P.z]);
    return { bloom: 0.7 };
  } };
}
// 6: a spinning top on a table slows down (friction), contrast shot in daylight
function shot6({ makeStage }) {
  const scene = makeStage({ shadowSize: 1.6 });
  const prof = [[0, 0], [0.03, 0.01], [0.12, 0.12], [0.27, 0.28], [0.33, 0.4], [0.3, 0.46], [0.06, 0.48], [0.04, 0.78], [0, 0.78]].map(([x, y]) => new THREE.Vector2(x * 0.85, y * 0.85));
  const outer = new THREE.Group(), inner = new THREE.Group(), spinG = new THREE.Group();
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), new THREE.MeshStandardMaterial({ color: 0xe23b3b, roughness: 0.4 }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.33 * 0.85, 0.035, 12, 48), new THREE.MeshStandardMaterial({ color: 0xffd23a, roughness: 0.4 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.4 * 0.85; body.castShadow = ring.castShadow = true;
  spinG.add(body, ring); inner.add(spinG); outer.add(inner); scene.add(outer);
  const sp = sparks(40, { speed: 0.5, spread: 1.5, gravity: -1.2, life: 0.35, size: 0.02, seed: 4, dir: V(0.3, 1, 0), color: [1, 0.6, 0.2] }); scene.add(sp);
  const c = cam(32);
  return { scene, camera: c, update(t) {
    const spin = 46 * t - 7.6 * t * t, fall = easeIn(range(t, 0.7, 2.1));
    const th = 0.05 + 0.04 * Math.sin(9 * t) + 1.15 * fall; outer.rotation.y = 3 * t + 3 * fall;
    inner.rotation.z = th; spinG.rotation.y = spin;
    outer.position.y = Math.max(0, 0.33 * 0.85 * Math.sin(th) - 0.4 * 0.85 * Math.cos(th)) + 0.0;
    sp.position.set(0, 0.01, 0); sp.update(((t * 4) % 0.5) * (t < 1.9 ? 1 : 0) - (t < 1.9 ? 0 : 1));
    place(c, [0.1, 0.55, 3.0], [0, 0.34, 0]);
    return { bloom: 0.35 };
  } };
}
// 7: Earth in space keeps spinning
function shot7({ makeStage }) {
  const scene = space(makeStage); const E = makeEarth(1); scene.add(E);
  const arrow = spinArrow(1, 0x59e0ff); E.tilt.add(arrow); const c = cam(35);
  return { scene, camera: c, update(t, T) {
    E.spin(spinAt(T)); arrow.rotation.y = E.body.rotation.y; const k = easeInOut(range(t, 0, 1.44)), ph = lerp(-0.5, 0.5, k);
    place(c, [7.4 * Math.sin(ph), 0.5, 7.4 * Math.cos(ph)], [0, -0.45, 0]);
    return { bloom: 0.5 };
  } };
}
// ---- orbit helpers
const RO = 2.7;
const orbP = (th, o = new THREE.Vector3()) => o.set(RO * Math.cos(th), 0, -RO * Math.sin(th));
const orbT = (th) => V(-Math.sin(th), 0, -Math.cos(th));
const thAt = (T) => 0.3 + 0.5 * (T - 14.72);
function orbitScene(makeStage) {
  const scene = space(makeStage, { sunDir: [0.01, 0, 0.01], sun: 3.2, ambient: 0.22 }); const key = scene.userData.key;
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.55, 48, 32), new THREE.MeshBasicMaterial({ color: 0xffd45a, toneMapped: false })); scene.add(sun);
  const g1 = glowSprite(0xff9e2c, 3.0); g1.material.opacity = 0.4; scene.add(g1); const g2 = glowSprite(0xffe9a8, 1.8); scene.add(g2);
  const E = makeEarth(0.28); scene.add(E);
  const ring = dotLine(170, 0x7e9cf0, 0.05); ring.setPath((u, o) => orbP(u * Math.PI * 2, o), 0.8); scene.add(ring);
  const setTh = (th) => { const p = orbP(th); E.position.copy(p); key.position.set(0, 0, 0); key.target.position.copy(p); key.target.updateMatrixWorld(); };
  return { scene, E, setTh };
}
// 8: Earth orbits the Sun
function shot8({ makeStage }) {
  const { scene, E, setTh } = orbitScene(makeStage); const trail = dotLine(46, 0x9fd0ff, 0.07, true); scene.add(trail); const c = cam(42);
  return { scene, camera: c, update(t, T) {
    const th = thAt(T); setTh(th); E.spin(spinAt(T)); trail.setPath((u, o) => orbP(th - u * 1.2, o), 1);
    const k = easeInOut(range(t, 0, 2.16)); place(c, [lerp(3.5, 0, k), lerp(5.6, 7.6, k), lerp(9.5, 12.2, k)], [0, -0.9, 0]);
    return { bloom: 0.6 };
  } };
}
// 9: gravity pulls sideways, nothing pushes forward
function shot9({ makeStage }) {
  const { scene, E, setTh } = orbitScene(makeStage); const c = cam(35);
  const vel = arrowVec(0x4de0ff), grav = arrowVec(0xffc83a), push = arrowVec(0xff3b3b); scene.add(vel, grav, push);
  const X = new THREE.Group(); for (const a of [Math.PI / 4, -Math.PI / 4]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.03), new THREE.MeshBasicMaterial({ color: 0xff2020, toneMapped: false })); b.rotation.z = a; X.add(b); } scene.add(X);
  return { scene, camera: c, update(t, T) {
    const th = thAt(T); setTh(th); E.spin(spinAt(T));
    const P = orbP(th), Ph = P.clone().normalize(), Tn = orbT(th), up = V(0, 0.0, 0);
    vel.set(P.clone().addScaledVector(Tn, 0.38), P.clone().addScaledVector(Tn, 1.35), 0.02);
    const gp = easeOut(range(t, 0.15, 0.55)); grav.set(P.clone().addScaledVector(Ph, -0.36), P.clone().addScaledVector(Ph, -0.36 - 0.9 * gp), 0.028); grav.visible = gp > 0.02;
    const pp = range(t, 1.2, 1.5) * (1 - range(t, 2.1, 2.4)); push.visible = pp > 0.01; X.visible = push.visible;
    push.set(P.clone().addScaledVector(Tn, -1.1), P.clone().addScaledVector(Tn, -0.4), 0.028); push.opacity(pp);
    X.position.copy(P).addScaledVector(Tn, -0.75).add(V(0, 0.05, 0)); X.scale.setScalar(0.6 * (0.5 + 0.5 * easeOut(range(t, 1.35, 1.7))));
    const C = P.clone().addScaledVector(Tn, -1.0).addScaledVector(Ph, 0.5).add(V(0, 6.0, 0));
    c.position.copy(C); c.up.copy(Tn); c.lookAt(P.x - Tn.x * 0.35 - Ph.x * 0.3, 0, P.z - Tn.z * 0.35 - Ph.z * 0.3); c.updateMatrixWorld(true); X.quaternion.copy(c.quaternion);
    return { bloom: 0.6 };
  } };
}
// 10: the straight path vs the bent path
function shot10({ makeStage }) {
  const { scene, E, setTh } = orbitScene(makeStage); const c = cam(42);
  const line = dotLine(30, 0xffffff, 0.08); scene.add(line); const ahead = dotLine(40, 0x59e0ff, 0.09); scene.add(ahead);
  const lbl = textSprite('straight', { font: 'bold 120px sans-serif', color: '#ffffff' }); scene.add(lbl);
  return { scene, camera: c, update(t, T) {
    const th = 4.3 + 0.35 * t; setTh(th); E.spin(spinAt(T)); const P = orbP(th), Tn = orbT(th);
    line.setPath((u, o) => o.copy(P).addScaledVector(Tn, 0.4 + u * 3.0), easeOut(range(t, 0.1, 0.5)));
    ahead.setPath((u, o) => orbP(th + 0.1 + u * 1.5, o), easeOut(range(t, 0.35, 0.8)));
    lbl.position.copy(P).addScaledVector(Tn, 2.1).add(V(0, 0.2, -0.7)); lbl.scale.set(1.5, 0.75, 1); lbl.material.opacity = easeOut(range(t, 0.2, 0.6));
    const k = easeInOut(range(t, 0, 1.6)); place(c, [lerp(0, -0.5, k), lerp(11.2, 11.8, k), lerp(5.2, 4.4, k)], [0, 0, lerp(2.2, 2.5, k)]);
    return { bloom: 0.6 };
  } };
}
// 11: tides: the Moon's pull makes a tidal bulge that drags on the spin
function shot11({ makeStage }) {
  const scene = space(makeStage, { sunDir: [-6, 4, 3], sun: 2.8 }); const E = makeEarth(0.62); E.tilt.rotation.z = 0.1; scene.add(E);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.3, 48, 32), new THREE.MeshStandardMaterial({ map: moonTex(), roughness: 1 })); scene.add(moon);
  const shellG = new THREE.Group(); scene.add(shellG);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.62 * 1.04, 48, 32), new THREE.MeshStandardMaterial({ color: 0x1f6fe0, transparent: true, opacity: 0.5, roughness: 0.2, depthWrite: false })); shellG.add(shell);
  const pull = arrowVec(0xffc83a), brake = arrowVec(0xff4040); scene.add(pull, brake);
  const bg = glowSprite(0xff3030, 0.8); scene.add(bg); const c = cam(35); const delta = 0.3;
  return { scene, camera: c, update(t, T) {
    E.spin(spinAt(T)); const ent = easeOut(range(t, 0, 0.9)), grow = easeOut(range(t, 0.2, 1.3));
    moon.position.set(lerp(1.2, 0, ent), 0, -2.6 - lerp(1.0, 0, ent)); moon.rotation.y = T * 0.2;
    shellG.rotation.y = Math.PI + delta; const zs = lerp(1, 1.5, grow), xs = lerp(1, 0.96, grow); shell.scale.set(xs, xs, zs);
    const bd = V(-Math.sin(delta), 0, -Math.cos(delta)), tip = bd.clone().multiplyScalar(0.62 * 1.04 * zs);
    const pa = easeOut(range(t, 0.7, 1.1)); const dirM = moon.position.clone().sub(tip).normalize();
    pull.set(tip.clone().addScaledVector(dirM, 0.06), tip.clone().addScaledVector(dirM, 0.06 + 0.95 * pa), 0.035); pull.visible = pa > 0.02;
    const ba = easeOut(range(t, 0.9, 1.3)); const b0 = tip.clone().add(V(-0.45, 0.4, 0.28));
    brake.set(b0, b0.clone().add(V(0.9 * ba, 0, 0)), 0.04); brake.visible = ba > 0.02;
    bg.position.copy(tip).add(V(0, 0.05, 0.1)); bg.material.opacity = ba * (0.55 + 0.35 * Math.sin(T * 7));
    const k = easeInOut(range(t, 0, 3.92)); place(c, [0, lerp(7.4, 6.8, k), lerp(5.0, 4.4, k)], [0, 0, lerp(-0.3, -0.1, k)]);
    return { bloom: 0.55 };
  } };
}
// 12: the day gets longer: a clock gains a sliver of time
function shot12({ makeStage }) {
  const scene = space(makeStage, { sunDir: [-3, 3, 6], sun: 2.2, ambient: 0.8 });
  const clock = new THREE.Group(); scene.add(clock);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.12, 64), new THREE.MeshStandardMaterial({ color: 0xf4f2ea, roughness: 0.5 })); face.rotation.x = Math.PI / 2; clock.add(face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.08, 16, 64), new THREE.MeshStandardMaterial({ color: 0x2457a8, roughness: 0.4 })); rim.position.z = 0.0; clock.add(rim);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, b = new THREE.Mesh(new THREE.BoxGeometry(0.06, i % 3 === 0 ? 0.2 : 0.11, 0.03), new THREE.MeshBasicMaterial({ color: 0x1a2a44 })); b.position.set(Math.sin(a) * 0.93, Math.cos(a) * 0.93, 0.07); b.rotation.z = -a; clock.add(b); }
  const hg = new THREE.Group(); const hand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.04), new THREE.MeshBasicMaterial({ color: 0xd8352a })); hand.position.y = 0.425; hg.add(hand); hg.position.z = 0.1; clock.add(hg);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: 0x1a2a44 })); hub.position.z = 0.1; clock.add(hub);
  const wedges = []; for (let i = 0; i < 12; i++) { const w = new THREE.Mesh(new THREE.CircleGeometry(1.0, 6, Math.PI / 2 - (i + 1) * 0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0xff2e63, toneMapped: false })); w.position.z = 0.075; w.visible = false; clock.add(w); wedges.push(w); }
  clock.scale.setScalar(0.62); clock.position.set(0, 0.85, 0);
  const plus = textSprite('+2 ms', { font: 'bold 190px sans-serif', color: '#ff5a86' }); scene.add(plus);
  const yrs = textSprite('0 years', { font: 'bold 140px sans-serif', color: '#ffffff' }); scene.add(yrs); const c = cam(35);
  return { scene, camera: c, update(t) {
    hg.rotation.z = -(t * Math.PI * 2 / 1.7);
    const kw = range(t, 0.8, 1.6); const nW = Math.floor(12 * easeOut(kw)); wedges.forEach((w, i) => { w.visible = i < nW; });
    const pp = easeOut(range(t, 0.8, 1.2)); plus.position.set(0, 1.85, 0); plus.scale.set(1.15 * pp, 0.58 * pp, 1); plus.setText('+2 ms');
    const yv = Math.round(100 * easeInOut(range(t, 1.6, 2.9))); yrs.setText(yv + (yv === 1 ? ' year' : ' years')); yrs.position.set(0, -0.08, 0.2); yrs.scale.set(0.95, 0.47, 1);
    const k = easeOut(range(t, 0, 3.12)); place(c, [lerp(0.3, 0, k), 0.5, lerp(7.4, 6.8, k)], [0, 0.45, 0]);
    return { bloom: 0.3 };
  } };
}
// 13: no battery, no fuel: Earth is not powered
function shot13({ makeStage }) {
  const scene = space(makeStage); const E = makeEarth(0.75); E.position.y = -0.05; scene.add(E);
  const bat = new THREE.Group();
  const bb = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.15, 0.5), new THREE.MeshStandardMaterial({ color: 0x35c06a, roughness: 0.4 }));
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.14, 20), new THREE.MeshStandardMaterial({ color: 0xcfd3da, metalness: 0.8, roughness: 0.3 })); cap.position.y = 0.64;
  const shp = new THREE.Shape(); [[0.1, 0.42], [-0.2, 0.0], [0.0, 0.0], [-0.1, -0.42], [0.22, 0.05], [0.02, 0.05]].forEach(([x, y], i) => i ? shp.lineTo(x, y) : shp.moveTo(x, y)); shp.closePath();
  const bolt = new THREE.Mesh(new THREE.ExtrudeGeometry(shp, { depth: 0.05, bevelEnabled: false }), new THREE.MeshBasicMaterial({ color: 0xffe14a, toneMapped: false })); bolt.position.z = 0.26;
  bat.add(bb, cap, bolt); bat.position.set(0, 1.4, 0); bat.scale.setScalar(0.85); scene.add(bat);
  const X = new THREE.Group(); for (const a of [Math.PI / 4, -Math.PI / 4]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.18, 0.04), new THREE.MeshBasicMaterial({ color: 0xff2020, toneMapped: false })); b.rotation.z = a; X.add(b); } X.position.set(0, 1.4, 0.5); X.scale.setScalar(0.85); scene.add(X);
  const c = cam(35);
  return { scene, camera: c, update(t, T) {
    E.spin(spinAt(T)); bat.rotation.y = Math.sin(t * 1.5) * 0.35; bat.position.y = 1.4 + Math.sin(t * 2.2) * 0.04;
    const xp = easeOut(range(t, 0.95, 1.2)); X.scale.setScalar(Math.max(0.001, 0.85 * xp)); X.visible = xp > 0.01;
    const k = easeInOut(range(t, 0, 1.76)); place(c, [lerp(1.0, -0.4, k), 0.3, lerp(7.4, 6.8, k)], [0, 0.15, 0]);
    return { bloom: 0.5 };
  } };
}
// 14: coasting: Earth glides away with its inherited spin
function shot14({ makeStage }) {
  const scene = space(makeStage); const E = makeEarth(1); scene.add(E);
  const arrow = spinArrow(1, 0xffa23a); E.tilt.add(arrow); const trail = dotLine(70, 0xffd9a0, 0.09, true); scene.add(trail);
  const sg = glowSprite(0xffa23a, 5); scene.add(sg); const c = cam(35);
  return { scene, camera: c, update(t, T) {
    const k = easeInOut(range(t, 0, 3.4)); E.position.set(lerp(0, -0.9, k), lerp(0, 0.9, k), 0);
    E.spin(spinAt(T)); arrow.rotation.y = E.body.rotation.y; arrow.mat.opacity = 0.9 * (1 - range(t, 0.4, 2.4));
    sg.position.copy(E.position); sg.material.opacity = 0.18 * (1 - k * 0.6); sg.scale.setScalar(5 - 1.5 * k);
    trail.setPath((u, o) => o.set(E.position.x + u * 4.6 * (0.2 + k), E.position.y - u * 2.0 * (0.2 + k), E.position.z - u * 0.5), 0.9 * easeOut(range(t, 0.2, 1.5)));
    place(c, [0.3, 0.3, lerp(6.6, 21, easeInOut(range(t, 0, 3.4)))], [lerp(0, -0.5, k), lerp(-0.4, 0.6, k), 0]);
    return { bloom: 0.55 };
  } };
}

export const SHOTS = [
  { start: 0.0, end: 1.76, build: shot1 },
  { start: 1.76, end: 3.68, build: shot2 },
  { start: 3.68, end: 5.2, build: shot3 },
  { start: 5.2, end: 8.88, build: shot4 },
  { start: 8.88, end: 11.04, build: shot5 },
  { start: 11.04, end: 13.28, build: shot6 },
  { start: 13.28, end: 14.72, build: shot7 },
  { start: 14.72, end: 16.88, build: shot8 },
  { start: 16.88, end: 19.28, build: shot9 },
  { start: 19.28, end: 20.88, build: shot10 },
  { start: 20.88, end: 24.8, build: shot11 },
  { start: 24.8, end: 27.92, build: shot12 },
  { start: 27.92, end: 29.68, build: shot13 },
  { start: 29.68, end: DURATION + 1, build: shot14 },
];
