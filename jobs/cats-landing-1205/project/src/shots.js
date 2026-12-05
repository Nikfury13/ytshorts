import * as THREE from 'three';
import { glowSprite, sparks } from './props.js';
import { makeCat, arcArrow, downArrow, textSprite } from './cat.js';
import { kf, lerp, smooth, easeOut, easeIn, easeInOut, range, clamp, V, cam, place, shake } from './anim.js';

export const DURATION = 26.85;

// [start, text, end?]
export const CAPTIONS = [
  [0.00, 'Drop a cat'],
  [0.72, 'upside down'],
  [1.52, 'and it still'],
  [2.08, 'lands on its'],
  [2.72, 'feet'],
  [3.20, 'Is it the tail?'],
  [4.16, 'No'],
  [4.48, 'Tailless cats do'],
  [5.60, 'it too'],
  [6.16, 'First'],
  [6.56, 'its inner ear'],
  [7.44, 'and eyes work'],
  [8.24, 'out which way'],
  [8.88, 'is down'],
  [9.44, 'Then it bends'],
  [10.08, 'mid-body'],
  [11.04, 'because its spine'],
  [11.92, 'is super flexible'],
  [13.12, 'Front legs tucked'],
  [14.24, 'back legs stretched'],
  [15.52, 'the front half'],
  [16.24, 'turns a lot'],
  [16.96, 'the back barely'],
  [17.68, 'moves'],
  [18.32, 'Then it swaps'],
  [19.04, 'the legs'],
  [19.76, 'and the back'],
  [20.24, 'half catches up'],
  [21.28, 'Twist'],
  [21.68, 'swap'],
  [22.08, 'twist'],
  [22.64, 'Done in a blink'],
  [23.60, 'Paws down'],
  [24.56, 'Legs ready to cushion'],
  [25.76, 'the landing', 26.65],
];
export const FADES = [];

const PI = Math.PI;
// leg states: [fore/aft angle, sideways spread, length]
const NEUT = [0.0, 0.3, 1.0];
const TUCK_F = [1.95, 0.0, 0.55], TUCK_B = [1.8, 0.0, 0.6];
const STR_F = [0.35, 1.25, 1.0], STR_B = [-0.4, 1.25, 1.0];
const STAND = [0, 0.05, 1];
const mixL = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
// roll angles (0 = belly down, PI = belly up)
const A1 = 1.75, F1 = PI - A1, B1 = PI + 0.12, MID = 1.5;

// whole righting sequence, p = 0..3 (twist, swap, twist)
function rightingPose(p) {
  let F, B, fl, bl;
  if (p < 1) {
    const k = smooth(range(p, 0.1, 0.95)), lk = smooth(range(p, 0, 0.2));
    F = lerp(PI, F1, k); B = lerp(PI, B1, k);
    fl = mixL(NEUT, TUCK_F, lk); bl = mixL(NEUT, STR_B, lk);
  } else if (p < 2) {
    const sk = smooth(range(p, 1, 1.35)), k = smooth(range(p, 1.15, 1.95));
    F = lerp(F1, MID, k); B = lerp(B1, MID, k);
    fl = mixL(TUCK_F, STR_F, sk); bl = mixL(STR_B, TUCK_B, sk);
  } else {
    const sk = smooth(range(p, 2, 2.6)), kf3 = smooth(range(p, 2.05, 2.9)), kb3 = smooth(range(p, 2.2, 3));
    F = lerp(MID, 0, kf3); B = lerp(MID, 0, kb3);
    fl = mixL(STR_F, STAND, sk); bl = mixL(TUCK_B, STAND, sk);
  }
  return { F, B, fl, bl, bend: 0.25 * Math.sin(PI * (p % 1)) };
}

const addShadowed = (scene, o) => { scene.add(o); return o; };

// ============ SHOT 1: drop a cat upside down, it lands on its feet ============
function shot1({ makeStage }) {
  const scene = makeStage({ shadowSize: 2.5 });
  const cat = makeCat(); scene.add(cat.root);
  const dust = sparks(60, { speed: 0.5, spread: 2.4, gravity: -0.3, life: 0.9, size: 0.014, seed: 9, dir: V(0, 1, 0), color: [1, 1, 1] });
  dust.position.set(0, 0.02, 0); scene.add(dust);
  const c = cam(36);
  const TL = 2.78, yL = 0.29, H = 1.35;
  return {
    scene, camera: c,
    update(t) {
      const fall = t < 0.45 ? 0 : t < TL ? (t - 0.45) / (TL - 0.45) : 1;
      const comp = t > TL ? Math.sin(PI * range(t, TL, TL + 0.5)) : 0;
      const y = yL + H * (1 - fall * fall) - 0.05 * comp;
      const p = kf(t, [[0.9, 0], [1.4, 1], [1.8, 2], [2.4, 3]], x => x);
      const rp = rightingPose(p);
      const fl = mixL(rp.fl, [0.2, 0.45, 0.75], comp), bl = mixL(rp.bl, [0.2, 0.45, 0.75], comp);
      cat.root.position.set(0, y, 0);
      cat.pose({ F: rp.F, B: rp.B, fl, bl, bend: rp.bend, tail: [0.25 * Math.sin(t * 6), 0.1] });
      dust.update(t - TL);
      const lookY = 0.34 + 0.65 * (y - 0.29);
      const s = shake(t, 0.8);
      place(c, [0.35 + s[0], lookY + 0.12 + s[1], 3.0], [0.0, lookY, 0]);
      return { dof: { focus: 3.0, aperture: 0.002, maxblur: 0.006 }, bloom: 0.35 };
    },
  };
}

// ============ SHOT 2: not the tail. tail pops off, tailless cat still rights itself ============
function shot2({ makeStage }) {
  const scene = makeStage({ shadowSize: 3 });
  const cat = makeCat(); scene.add(cat.root);
  const q = textSprite('?', '#ffe14d', 0.32); scene.add(q);
  const ringG = glowSprite(0xffd23f, 0.3); scene.add(ringG);
  const pop = sparks(45, { speed: 0.9, spread: 1.8, gravity: -1.2, life: 0.8, size: 0.014, seed: 7, dir: V(-1, 0.6, 0), color: [1, 0.85, 0.3] });
  scene.add(pop);
  const c = cam(38);
  const TP = 0.96;
  return {
    scene, camera: c,
    update(t) {
      const Y = t < 1.15 ? 1.0 + 0.02 * Math.sin(t * 3) : 1.0 - 0.45 * easeIn(range(t, 1.15, 2.94));
      cat.root.position.set(0, Y, 0);
      const tailScale = 1 - easeIn(range(t, TP, TP + 0.12));
      const pre = smooth(range(t, 1.1, 1.45));
      let F, B, fl, bl, bend = 0;
      if (t < 1.9) { F = B = pre * PI; fl = mixL(STAND, NEUT, pre); bl = fl; }
      else {
        const p = kf(t, [[1.9, 0], [2.2, 1], [2.5, 2], [2.9, 3]], x => x);
        const rp = rightingPose(p); F = rp.F; B = rp.B; fl = rp.fl; bl = rp.bl; bend = rp.bend;
      }
      const wag = t < TP ? 0.7 * Math.sin(t * 7) : 0;
      cat.pose({ F, B, fl, bl, bend, tail: [wag, 0.1 * Math.sin(t * 5)], tailScale });
      // "?" over the tail, then it is gone
      const qa = t < TP ? clamp(range(t, 0.05, 0.3)) : 0;
      q.material.opacity = qa; q.position.set(-0.38, Y + 0.68 + 0.03 * Math.sin(t * 6), 0);
      ringG.position.set(-0.42, Y + 0.3, 0.02);
      ringG.material.opacity = t < TP ? 0.25 + 0.2 * Math.sin(t * 9) : 0; ringG.scale.setScalar(0.3);
      pop.position.set(-0.22, Y + 0.02, 0); pop.update(t - TP);
      const k = smooth(range(t, 0.9, 1.6));
      const P = [lerp(-1.4, 0.3, k), lerp(1.35, Y + 0.12, k), lerp(1.8, 2.7, k)];
      const L = [lerp(-0.2, 0.0, k), lerp(0.98, Y - 0.08, k), 0];
      const s = shake(t, 0.7);
      place(c, [P[0] + s[0], P[1] + s[1], P[2]], L);
      return { dof: { focus: Math.hypot(P[0], P[2]), aperture: 0.002, maxblur: 0.006 }, bloom: 0.4 };
    },
  };
}

// ============ SHOT 3: inner ear and eyes work out which way is down ============
function shot3({ makeStage }) {
  const scene = makeStage({ shadowSize: 2 });
  const cat = makeCat(); scene.add(cat.root);
  const arrow = downArrow(0.3); scene.add(arrow);
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      const Y = 1.0 + 0.015 * Math.sin(t * 2);
      cat.root.position.set(0, Y, 0);
      const earK = range(t, 0.3, 1.4), eyeK = smooth(range(t, 1.0, 1.8));
      const tilt = -0.35 * smooth(range(t, 2.4, 3.0));
      cat.pose({
        F: PI, B: PI, fl: NEUT, bl: NEUT, tail: [0.2 * Math.sin(t * 3), 0.1],
        head: [tilt, 0.1 * Math.sin(t * 1.5), 0.05], look: [eyeK, 0], blink: t > 0.2 && t < 0.35 ? 0.9 : 0,
      });
      const pulse = 0.5 + 0.5 * Math.sin(t * 10);
      for (const g of cat.earGlows) { g.material.opacity = earK > 0 && earK < 1 ? 0.35 + 0.5 * pulse : 0; g.scale.setScalar(0.2 + 0.05 * pulse); }
      const ak = smooth(range(t, 2.1, 2.5));
      const ap = 1 + 0.12 * Math.sin(t * 9) * (t > 2.7 ? 1 : 0);
      arrow.visible = ak > 0.01;
      arrow.scale.setScalar(ak * ap);
      arrow.position.set(0.74, Y - 0.34 + 0.18 * (1 - ak) , 0.12);
      const k = easeInOut(range(t, 0, 3.28));
      const s = shake(t, 0.6);
      place(c, [lerp(1.15, 0.95, k) + s[0], lerp(1.12, 1.05, k) + s[1], lerp(1.75, 1.5, k)], [0.42, Y - 0.1, 0.02]);
      return { dof: { focus: Math.hypot(lerp(1.15, 0.95, k) - 0.36, lerp(1.75, 1.5, k)), aperture: 0.004, maxblur: 0.01 }, bloom: 0.55 };
    },
  };
}

// ============ SHOT 4: the spine bends (x-ray) ============
function shot4({ makeStage }) {
  const scene = makeStage({ shadowSize: 2 });
  const cat = makeCat(); scene.add(cat.root);
  const c = cam(34);
  return {
    scene, camera: c,
    update(t) {
      const Y = 1.0 + 0.012 * Math.sin(t * 2);
      cat.root.position.set(0, Y, 0);
      const xr = 0.9 * smooth(range(t, 0.5, 1.3));
      const amp = smooth(range(t, 0.45, 1.1));
      const bend = 0.5 * Math.sin((t - 0.5) * 2.4) * amp;
      const yaw = 0.4 * Math.sin((t - 0.5) * 1.7 + 1.0) * amp;
      cat.pose({ F: PI, B: PI, fl: NEUT, bl: NEUT, bend, yaw, tail: [0.3 * Math.sin(t * 2.2), 0.1], xray: xr, look: [0.6, 0] });
      const k = easeInOut(range(t, 0, 3.68));
      const d = lerp(3.0, 2.5, k);
      const s = shake(t, 0.5);
      place(c, [0.05 + s[0], Y + 0.04 + s[1], d], [-0.02, Y - 0.04, 0]);
      return { dof: { focus: d, aperture: 0.0015, maxblur: 0.006 }, bloom: 0.45 };
    },
  };
}

// ============ SHOT 5: front legs tucked, back stretched, front half turns a lot ============
function shot5({ makeStage }) {
  const scene = makeStage({ shadowSize: 2 });
  const cat = makeCat(); scene.add(cat.root);
  const aF = arcArrow(0.27, 1.75, 0x4aa8ff, -1); aF.position.set(0.12, 0, 0);
  const aB = arcArrow(0.27, 0.45, 0xff5a5a, +1); aB.position.set(-0.16, 0, 0);
  const root = cat.root; root.add(aF, aB);
  const c = cam(40);
  return {
    scene, camera: c,
    update(t) {
      const Y = 1.0 + 0.012 * Math.sin(t * 2);
      root.position.set(0, Y, 0);
      const tk = smooth(range(t, 0.1, 1.0)), st = smooth(range(t, 1.2, 2.2)), q = smooth(range(t, 2.4, 4.6));
      const fl = mixL(NEUT, TUCK_F, tk), bl = mixL(NEUT, STR_B, st);
      const glowF = tk > 0 && tk < 1 ? 0.6 + 0.4 * Math.sin(t * 14) : 0.0;
      const glowB = st > 0 && st < 1 ? 0.6 + 0.4 * Math.sin(t * 14) : 0.0;
      cat.pose({ F: lerp(PI, F1, q), B: lerp(PI, B1, q), fl, bl, bend: 0.12 * Math.sin(PI * q), tail: [0.15 * Math.sin(t * 3), 0.1], pawGlowF: glowF, pawGlowB: glowB });
      aF.setProgress(q); aB.setProgress(q);
      const k = easeInOut(range(t, 0, 5.2));
      const s = shake(t, 0.5);
      place(c, [lerp(1.9, 1.7, k) + s[0], lerp(1.4, 1.3, k) + s[1], lerp(1.5, 1.8, k)], [0.0, Y - 0.06, 0]);
      return { dof: { focus: 2.5, aperture: 0.0015, maxblur: 0.006 }, bloom: 0.45 };
    },
  };
}

// ============ SHOT 6: swap the legs, the back half catches up ============
function shot6({ makeStage }) {
  const scene = makeStage({ shadowSize: 2 });
  const cat = makeCat(); scene.add(cat.root);
  const aF = arcArrow(0.27, 0.3, 0x4aa8ff, +1); aF.position.set(0.12, 0, 0);
  const aB = arcArrow(0.27, 1.76, 0xff5a5a, -1); aB.position.set(-0.16, 0, 0);
  const root = cat.root; root.add(aF, aB);
  const c = cam(40);
  return {
    scene, camera: c,
    update(t) {
      const Y = 1.0 + 0.012 * Math.sin(t * 2 + 1);
      root.position.set(0, Y, 0);
      const sw = smooth(range(t, 0.05, 0.9)), cu = smooth(range(t, 1.3, 2.7));
      const fl = mixL(TUCK_F, STR_F, sw), bl = mixL(STR_B, TUCK_B, sw);
      const gl = sw > 0 && sw < 1 ? 0.6 + 0.4 * Math.sin(t * 14) : 0;
      cat.pose({ F: lerp(F1, MID, cu), B: lerp(B1, MID, cu), fl, bl, bend: -0.12 * Math.sin(PI * cu), tail: [0.15 * Math.sin(t * 3), 0.1], pawGlowF: gl, pawGlowB: gl });
      aF.setProgress(cu); aB.setProgress(cu);
      const k = easeInOut(range(t, 0, 2.96));
      const s = shake(t, 0.5);
      place(c, [lerp(1.6, 1.9, k) + s[0], lerp(1.3, 1.4, k) + s[1], lerp(1.9, 1.5, k)], [0.0, Y - 0.06, 0]);
      return { dof: { focus: 2.5, aperture: 0.0015, maxblur: 0.006 }, bloom: 0.45 };
    },
  };
}

// ============ SHOT 7: twist, swap, twist at full speed ============
function shot7({ makeStage }) {
  const scene = makeStage({ shadowSize: 3 });
  const cat = makeCat(); scene.add(cat.root);
  const c = cam(38);
  return {
    scene, camera: c,
    update(t) {
      const Y = 1.55 - 0.65 * easeIn(range(t, 0, 2.32));
      cat.root.position.set(0, Y, 0);
      const p = kf(t, [[0.02, 0], [0.42, 1], [0.82, 2], [1.4, 3]], x => x);
      const rp = rightingPose(p);
      cat.pose({ F: rp.F, B: rp.B, fl: rp.fl, bl: rp.bl, bend: rp.bend, tail: [0.3 * Math.sin(t * 8), 0.1] });
      const s = shake(t, 1.4, 3);
      const ang = lerp(0.1, 0.55, easeInOut(range(t, 0, 2.32)));
      const d = lerp(3.0, 2.5, range(t, 0, 2.32));
      place(c, [Math.sin(ang) * d + s[0], Y - 0.05 + s[1], Math.cos(ang) * d], [0, Y - 0.1, 0]);
      return { dof: { focus: d, aperture: 0.002, maxblur: 0.006 }, bloom: 0.45 };
    },
  };
}

// ============ SHOT 8: paws down, legs cushion the landing ============
function shot8({ makeStage }) {
  const scene = makeStage({ shadowSize: 2.5 });
  const cat = makeCat(); scene.add(cat.root);
  const dust = sparks(70, { speed: 0.55, spread: 2.4, gravity: -0.3, life: 1.0, size: 0.014, seed: 11, dir: V(0, 1, 0), color: [1, 1, 1] });
  dust.position.set(0, 0.02, 0); scene.add(dust);
  const c = cam(34);
  const TL = 1.1, yL = 0.29, H = 0.75;
  return {
    scene, camera: c,
    update(t) {
      const f = clamp(t / TL);
      const comp = t > TL ? Math.sin(PI * range(t, TL, TL + 0.9)) : 0;
      const y = yL + H * (1 - f * f) - 0.06 * comp;
      const air = 1 - smooth(range(t, TL - 0.15, TL));
      const prep = mixL(STAND, [0.2, 0.2, 1.0], air);
      const fl = mixL(prep, [0.25, 0.5, 0.7], comp), bl = mixL(prep, [-0.2, 0.45, 0.7], comp);
      const look = smooth(range(t, 1.9, 2.5));
      const blink = (t > 2.6 && t < 2.72) ? 0.9 : 0;
      cat.root.position.set(0, y, 0);
      cat.root.rotation.y = lerp(0, 0.7, smooth(range(t, 1.8, 2.6)));
      cat.pose({
        F: 0, B: 0, fl, bl, bend: -0.1 * comp, tail: [0.35 * Math.sin(t * 2.5), 0.15 + 0.15 * smooth(range(t, 2, 3))],
        head: [0, -0.5 * look, 0.0], blink,
      });
      dust.update(t - TL);
      const lookY = lerp(0.55, 0.22, smooth(range(t, 0, TL + 0.3)));
      const s = shake(t, 0.5);
      place(c, [lerp(0.7, 0.9, smooth(range(t, 0, 3.25))) + s[0], lookY + 0.2 + s[1], 2.7], [0.0, lookY, 0]);
      return { dof: { focus: 2.7, aperture: 0.002, maxblur: 0.006 }, bloom: 0.35 };
    },
  };
}

export const SHOTS = [
  { start: 0.0, end: 3.2, build: shot1 },
  { start: 3.2, end: 6.14, build: shot2 },
  { start: 6.14, end: 9.42, build: shot3 },
  { start: 9.42, end: 13.1, build: shot4 },
  { start: 13.1, end: 18.3, build: shot5 },
  { start: 18.3, end: 21.26, build: shot6 },
  { start: 21.26, end: 23.58, build: shot7 },
  { start: 23.58, end: DURATION + 1, build: shot8 },
];
