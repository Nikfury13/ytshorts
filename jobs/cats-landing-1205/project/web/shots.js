// ---------- cat story: why cats land on their feet ----------
const CAT = { fur: '#f29a45', belly: '#fff0d4', stripe: '#d97a2b' };
const C = (base, extra) => Object.assign({}, base, extra);
const SK = { cols: PAL.navy, shadow: true };
function bgRoom(ctx, t, cam, o = {}) {
  applyCam(ctx, cam, .25);
  const g = ctx.createLinearGradient(0, -200, 0, 1200); g.addColorStop(0, o.top || '#ffe9c9'); g.addColorStop(1, o.bot || '#ffd3a6');
  ctx.fillStyle = g; ctx.fillRect(-700, -700, 2500, 2100);
  // window
  rrect(ctx, 700, 260, 330, 420, 24); fillStroke(ctx, '#bfe6f8', 10);
  drawCloud(ctx, 820 + (t * 6) % 40, 380, 70, 2);
  line(ctx, 865, 260, 865, 680, 10); line(ctx, 700, 470, 1030, 470, 10);
  applyCam(ctx, cam, 1);
  // floor + baseboard
  ctx.fillStyle = o.floor || '#c98a5a'; ctx.fillRect(-700, 1150, 2500, 1100);
  ctx.fillStyle = '#a56a42'; for (let i = 0; i < 9; i++) ctx.fillRect(-700, 1150 + i * 90, 2500, 5);
  ctx.fillStyle = '#fff6e6'; ctx.fillRect(-700, 1110, 2500, 44); line(ctx, -700, 1110, 1800, 1110, 6);
  if (o.couch !== false) {
    const cx = o.couchX == null ? 170 : o.couchX;
    rrect(ctx, cx - 190, 930, 470, 210, 50); fillStroke(ctx, '#7a4bc4', 8);
    rrect(ctx, cx - 230, 880, 120, 280, 40); fillStroke(ctx, '#8d62d6', 8);
    rrect(ctx, cx - 110, 1010, 380, 130, 30); fillStroke(ctx, '#6a3fb0', 8);
  }
}
function shadow(ctx, x, y, w, a = .25) { ctx.save(); ellipse(ctx, x, y, w, w * .16); ctx.fillStyle = `rgba(40,20,30,${a})`; ctx.fill(); ctx.restore(); }
function leg(ctx, x0, y0, ang, len, lw) { // ang 0 = straight down; positive swings toward front (+x)
  const x1 = x0 + Math.sin(ang) * len, y1 = y0 + Math.cos(ang) * len;
  line(ctx, x0, y0, x1, y1, lw + .03, INK); line(ctx, x0, y0, x1, y1, lw, CAT.fur);
  circle(ctx, x1, y1, lw * .62); fillStroke(ctx, CAT.belly, .012);
}
// o: x,y,s (body length unit), rot, fRot, bRot (half rotations about the spine joint), fTuck/bTuck 0..1, tail (angle), face {eyes,mouth}, glasses, flip
function drawCat(ctx, o) {
  const s = o.s || 600, face = o.face || {};
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.rot || 0); ctx.scale(s * (o.flip || 1), s);
  const ft = o.fTuck || 0, bt = o.bTuck || 0, tail = o.tail == null ? .5 : o.tail;
  // back half
  ctx.save(); ctx.rotate(o.bRot || 0);
  // tail
  ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-.4, -.02);
  ctx.bezierCurveTo(-.62, -.02 - tail * .1, -.7, -.3 - tail * .25, -.55 + Math.sin(tail * 3) * .05, -.5 - tail * .15);
  ctx.lineWidth = .1; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = .075; ctx.strokeStyle = CAT.fur; ctx.stroke();
  leg(ctx, -.34, .1, lerp(-.15, -1.3, bt), lerp(.3, .13, bt), .07);
  leg(ctx, -.22, .12, lerp(.05, -1.0, bt), lerp(.3, .13, bt), .07);
  ellipse(ctx, -.2, 0, .27, .18); fillStroke(ctx, CAT.fur, .014);
  ellipse(ctx, -.2, .06, .2, .1); ctx.fillStyle = CAT.belly; ctx.fill();
  for (let i = 0; i < 3; i++) line(ctx, -.34 + i * .1, -.15, -.32 + i * .1, -.07, .018, CAT.stripe);
  ctx.restore();
  // front half
  ctx.save(); ctx.rotate(o.fRot || 0);
  leg(ctx, .3, .1, lerp(.1, 1.2, ft), lerp(.3, .13, ft), .07);
  leg(ctx, .18, .12, lerp(-.05, 1.0, ft), lerp(.3, .13, ft), .07);
  ellipse(ctx, .18, 0, .27, .18); fillStroke(ctx, CAT.fur, .014);
  ellipse(ctx, .2, .06, .2, .1); ctx.fillStyle = CAT.belly; ctx.fill();
  // head
  const hx = .5, hy = -.12;
  path(ctx, [[hx - .13, hy - .08], [hx - .09, hy - .27], [hx - .01, hy - .12]]); fillStroke(ctx, CAT.fur, .014);
  path(ctx, [[hx + .13, hy - .08], [hx + .09, hy - .27], [hx + .01, hy - .12]]); fillStroke(ctx, CAT.fur, .014);
  circle(ctx, hx, hy, .17); fillStroke(ctx, CAT.fur, .014);
  const ek = face.eyes || 'normal';
  for (const sx of [-1, 1]) {
    const ex = hx + sx * .065, ey = hy - .015;
    if (ek === 'squint') { line(ctx, ex - .03, ey, ex + .03, ey, .014); }
    else if (ek === 'spiral') { circle(ctx, ex, ey, .035); fillStroke(ctx, '#fff', .01); circle(ctx, ex, ey, .012); fillStroke(ctx, INK, .006); }
    else { const r = ek === 'wide' ? .045 : .034; circle(ctx, ex, ey, r); fillStroke(ctx, '#fff', .01); circle(ctx, ex + .008, ey, r * .5); ctx.fillStyle = INK; ctx.fill(); }
  }
  if (o.glasses) { for (const sx of [-1, 1]) { circle(ctx, hx + sx * .065, hy - .015, .056); ctx.lineWidth = .012; ctx.strokeStyle = INK; ctx.stroke(); } line(ctx, hx - .01, hy - .015, hx + .01, hy - .015, .012); }
  path(ctx, [[hx - .018, hy + .035], [hx + .018, hy + .035], [hx, hy + .055]]); fillStroke(ctx, '#ff8fa3', .008);
  const mk = face.mouth || 'smile';
  ctx.beginPath(); if (mk === 'o') ctx.ellipse(hx, hy + .09, .02, .026, 0, 0, TAU); else if (mk === 'grin') { ctx.arc(hx, hy + .06, .05, .15, Math.PI - .15); } else { ctx.arc(hx - .02, hy + .06, .02, .2, Math.PI * .9); ctx.moveTo(hx + .02 + .02, hy + .075); ctx.arc(hx + .02, hy + .06, .02, Math.PI * .1, Math.PI - .2); }
  ctx.lineWidth = .009; ctx.strokeStyle = INK; ctx.stroke();
  for (const sy of [-1, 1]) { line(ctx, hx + .08, hy + .05 + sy * .01, hx + .2, hy + .035 + sy * .04, .005); line(ctx, hx - .08, hy + .05 + sy * .01, hx - .2, hy + .035 + sy * .04, .005); }
  ctx.restore();
  ctx.restore();
}
const cam0 = (lt, z0 = 1, dz = .02, t = 0) => { const h = shake(t * .35, 4, 1, 2); return { x: 540 + h[0], y: 960 + h[1], z: z0 + lt * dz, r: Math.sin(t * .5) * .004 }; };
const labelBox = (ctx, str, x, y, col = '#fff') => { rrect(ctx, x - 250, y - 48, 500, 96, 40); fillStroke(ctx, col, 8); text(ctx, str, x, y + 2, 46, INK, INK, 0); };

const SHOTS = [];
// 0 hook: cat flips and lands (0 - 2.27)
SHOTS.push({ start: 0, end: 2.27, tr: 'whip', draw(ctx, lt, t) {
  const cam = cam0(lt, 1.02, .02, t); bgRoom(ctx, t, cam, { couchX: -120 }); applyCam(ctx, cam, 1);
  const y = kf(lt, [[0, 380], [1.5, 1050, easeIn], [1.62, 1090, easeOut]]);
  const rot = kf(lt, [[0, Math.PI], [1.2, 0.05, backOut]]);
  const sq = lt > 1.5 ? 1 - .12 * Math.sin(inv(1.5, 1.9, lt) * Math.PI) : 1;
  shadow(ctx, 600, 1150, 220, .2 + inv(0, 1.5, lt) * .1);
  ctx.save(); ctx.translate(600, y); ctx.scale(1 / sq, sq); ctx.translate(-600, -y);
  drawCat(ctx, { x: 600, y, s: 620, rot, tail: .4 + .5 * Math.sin(lt * 9), face: { eyes: lt < 1.4 ? 'wide' : 'normal', mouth: lt < 1.4 ? 'o' : 'smile' } });
  ctx.restore();
  if (lt > 1.5) { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; puff(ctx, 600 + Math.cos(a) * (60 + (lt - 1.5) * 200), 1150 + Math.sin(a) * 14, 22, t, '#f3efe6', i, Math.max(0, 1 - (lt - 1.5) * 2)); } }
} });
// 1 impossible (2.27 - 6.31)
SHOTS.push({ start: 2.27, end: 6.31, tr: 'whip', draw(ctx, lt, t) {
  const cam = cam0(lt, 1, .02, t); bgRoom(ctx, t, cam, { couch: false, top: '#d9ecff', bot: '#b9d9f6' }); applyCam(ctx, cam, 1);
  const flip = kf(lt, [[0, Math.PI], [2.2, Math.PI], [3.4, 0.0, backOut]]);
  const y = 760 + Math.sin(t * 2.5) * 12;
  shadow(ctx, 540, 1150, 200, .15);
  drawCat(ctx, { x: 540, y, s: 620, rot: flip, tail: .5 + .3 * Math.sin(t * 4), face: { eyes: lt < 2.2 ? 'squint' : 'wide', mouth: lt < 2.2 ? 'smile' : 'o' } });
  for (let i = 0; i < 3; i++) { const k = inv(.3 + i * .35, .8 + i * .35, lt); if (k > 0) text(ctx, '?', 200 + i * 340, 420 + (i % 2) * 90 - k * 20, 150 * (.7 + .3 * backOut(k)), '#fff', INK, 16); }
  if (lt > 2.2 && lt < 3.7) { ctx.save(); ctx.globalAlpha = Math.sin(inv(2.2, 3.7, lt) * Math.PI); for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(540, y, 460 + i * 6, i * 1.05 + lt * 6, i * 1.05 + lt * 6 + .6); ctx.lineWidth = 12; ctx.strokeStyle = '#fff'; ctx.stroke(); } ctx.restore(); }
} });
// 2 scientist, 1894 (6.31 - 11.30)
SHOTS.push({ start: 6.31, end: 11.3, tr: 'whip', draw(ctx, lt, t) {
  const cam = cam0(lt, 1, .018, t); ctx.save(); bgRoom(ctx, t, cam, { couch: false, top: '#f5e6c8', bot: '#e8cf9f', floor: '#b88a5a' }); applyCam(ctx, cam, 1);
  text(ctx, '1894', 540, 330, 190, '#ffd23a', INK, 22);
  // film strip of falling cat frames
  const n = 4; for (let i = 0; i < n; i++) {
    const k = inv(1.0 + i * .45, 1.4 + i * .45, lt); if (k <= 0) continue;
    const x = 640 + (i % 2) * 250, y = 560 + Math.floor(i / 2) * 330;
    rrect(ctx, x - 110, y - 120, 220, 240, 14); fillStroke(ctx, '#fffdf4', 8);
    drawCat(ctx, { x: x + 10, y: y + 10, s: 150, rot: [Math.PI * .9, Math.PI * .5, Math.PI * .2, 0][i] * (1 - 0), fRot: [0, .5, 1, 0][i] * .4 * 0, tail: .5 });
  }
  // scientist with camera
  drawStick(ctx, C(SK, { x: 250, y: 1130, s: 560, arms: { L: [.5, -.5], R: [1.2, -.2] }, face: { eyes: 'normal', mouth: 'smile', look: [.7, 0] } }));
  rrect(ctx, 230, 760, 170, 120, 20); fillStroke(ctx, '#3a3a44', 8); circle(ctx, 395, 820, 48); fillStroke(ctx, '#9ad0ee', 8);
  if (lt > 2.6 && lt < 3.0) { burst(ctx, 470, 820, 150 + (lt - 2.6) * 300, 11, '#fff7b0', 5); }
  ctx.restore();
} });
// 3 flexible spine (11.30 - 15.54)
SHOTS.push({ start: 11.3, end: 15.54, tr: 'whip', draw(ctx, lt, t) {
  const cam = cam0(lt, 1, .02, t); bgRoom(ctx, t, cam, { couch: false, top: '#d8f2ec', bot: '#b0e0d4' }); applyCam(ctx, cam, 1);
  const tw = Math.sin(lt * 3) * .5;
  shadow(ctx, 540, 1150, 240, .15);
  drawCat(ctx, { x: 540, y: 800, s: 700, fRot: tw * .35, bRot: -tw * .35, tail: .4 + .3 * Math.sin(t * 3), face: { eyes: 'normal', mouth: 'smile' } });
  // spine overlay
  ctx.save(); ctx.translate(540, 800); ctx.scale(700, 700);
  for (let i = 0; i < 9; i++) { const u = i / 8; const x = lerp(-.45, .45, u), ang = tw * .35 * (u < .5 ? -1 : 1) * Math.abs(u - .5) * 2; circle(ctx, x, -.02 + Math.sin(ang) * .05, .028); fillStroke(ctx, '#fffdf4', .008); }
  ctx.restore();
  const k = inv(.4, .9, lt); ctx.save(); ctx.globalAlpha = k; labelBox(ctx, 'super bendy spine', 540, 330, '#fff7b0'); ctx.restore();
} });
function step(ctx, lt, t, o) {
  const cam = cam0(lt, 1, .02, t); bgRoom(ctx, t, cam, { couch: false, top: o.top, bot: o.bot }); applyCam(ctx, cam, 1);
  shadow(ctx, 540, 1150, 240, .12);
  drawCat(ctx, Object.assign({ x: 540, y: 760, s: 680, tail: .3 }, o.cat(lt, t)));
  labelBox(ctx, o.label, 540, 330, o.col);
}
// 4 front tucks, spins fast (15.54 - 19.42)
SHOTS.push({ start: 15.54, end: 19.42, tr: 'whip', draw(ctx, lt, t) { step(ctx, lt, t, { top: '#e3e0ff', bot: '#c3bcf5', col: '#fff7b0', label: 'step 1: front tucks in',
  cat: (lt) => ({ fTuck: inv(.2, .7, lt), bTuck: 0, fRot: kf(lt, [[.3, 0], [2.4, TAU * 1.0]], easeOut), bRot: kf(lt, [[.3, 0], [2.4, -.25]], easeOut), rot: .1, face: { eyes: 'wide', mouth: 'o' } }) }); } });
// 5 back stays out (19.42 - 23.43)
SHOTS.push({ start: 19.42, end: 23.43, tr: 'whip', draw(ctx, lt, t) { step(ctx, lt, t, { top: '#ffe0e0', bot: '#f5bcbc', col: '#fff7b0', label: 'step 2: back legs stay out',
  cat: (lt) => ({ fTuck: 1, bTuck: 0, fRot: TAU * 1.0 + kf(lt, [[0, 0], [3, .6]]), bRot: -.25 - kf(lt, [[0, 0], [3, .12]]), rot: .1, face: { eyes: 'normal', mouth: 'grin' } }) }); } });
// 6 swap (23.43 - 28.21)
SHOTS.push({ start: 23.43, end: 28.21, tr: 'whip', draw(ctx, lt, t) { step(ctx, lt, t, { top: '#dff7e0', bot: '#b7e6bc', col: '#fff7b0', label: 'step 3: swap and finish',
  cat: (lt) => { const sw = inv(.3, .8, lt); return { fTuck: 1 - sw, bTuck: sw, fRot: TAU - kf(lt, [[.3, 0], [3.4, TAU - .0]], easeOut) * 0 , bRot: kf(lt, [[.3, -.3], [3.6, -TAU]], easeOut), rot: kf(lt, [[0, .1], [3.8, 0]]), face: { eyes: 'wide', mouth: 'grin' } }; } }); } });
// 7 skater (28.21 - 32.25)
SHOTS.push({ start: 28.21, end: 32.25, tr: 'whip', draw(ctx, lt, t) {
  const cam = cam0(lt, 1, .02, t); applyCam(ctx, cam, .25);
  const g = ctx.createLinearGradient(0, -200, 0, 1400); g.addColorStop(0, '#d9f1ff'); g.addColorStop(1, '#a8dcf5'); ctx.fillStyle = g; ctx.fillRect(-700, -700, 2500, 2400);
  applyCam(ctx, cam, 1);
  ctx.fillStyle = '#e9f8ff'; ctx.fillRect(-700, 1150, 2500, 1100); line(ctx, -700, 1150, 1800, 1150, 8);
  for (let i = 0; i < 5; i++) line(ctx, 100 + i * 220, 1200 + (i % 2) * 70, 260 + i * 220, 1230 + (i % 2) * 70, 6, '#bfe3f5');
  const tuck = inv(1.2, 2.2, lt), spin = kf(lt, [[0, 0], [1.2, 6], [3.6, 40]], x => x * x * .9 + x * .1);
  const arm = lerp(1.35, .1, tuck);
  shadow(ctx, 540, 1170, 140, .2);
  drawStick(ctx, C(SK, { x: 540, y: 1150, s: 560, flip: Math.cos(spin), arms: { L: [arm, -.2], R: [arm, -.2] }, face: { eyes: 'normal', mouth: 'grin' }, shadow: false }));
  if (tuck > .3) for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(540, 800, 210 + i * 14, i * 1.5 + lt * 9, i * 1.5 + lt * 9 + .7); ctx.lineWidth = 10; ctx.strokeStyle = '#fff'; ctx.stroke(); }
  labelBox(ctx, 'arms in = spin faster', 540, 330, '#fff7b0');
} });
// 8 tail + under a second (32.25 - 36.01)
SHOTS.push({ start: 32.25, end: 36.01, tr: 'whip', draw(ctx, lt, t) {
  const cam = cam0(lt, 1, .02, t); bgRoom(ctx, t, cam, { couch: false, top: '#ffeaa8', bot: '#ffd36b' }); applyCam(ctx, cam, 1);
  shadow(ctx, 540, 1150, 200, .12);
  drawCat(ctx, { x: 540, y: 760, s: 640, rot: kf(lt, [[0, Math.PI * .8], [2.4, 0]], easeOut), tail: .5 + .5 * Math.sin(lt * 9), face: { eyes: 'wide', mouth: 'grin' } });
  // stopwatch
  const k = inv(.4, 3.0, lt);
  circle(ctx, 860, 400, 100); fillStroke(ctx, '#fffdf4', 10); rrect(ctx, 835, 270, 50, 36, 8); fillStroke(ctx, '#e0392f', 8);
  ctx.beginPath(); ctx.moveTo(860, 400); ctx.arc(860, 400, 84, -Math.PI / 2, -Math.PI / 2 + k * TAU * .8); ctx.closePath(); ctx.fillStyle = '#7fd3e0'; ctx.fill();
  text(ctx, '<1s', 860, 400, 60, INK, '#fff', 8);
} });
// 9 couch tumble, not clumsy (36.01 - 39.29)
SHOTS.push({ start: 36.01, end: 39.29, tr: 'whip', draw(ctx, lt, t) {
  const cam = cam0(lt, 1, .018, t); bgRoom(ctx, t, cam, { couchX: 230 }); applyCam(ctx, cam, 1);
  const fall = inv(.7, 1.7, lt), x = lerp(260, 480, fall), y = kf(lt, [[0, 900], [.7, 900], [1.2, 760, easeOut], [1.7, 1075, easeIn]]);
  drawStick(ctx, C(SK, { x: 120, y: 1140, s: 430, arms: { L: [.4, -.2], R: [1.5, -.3] }, face: { eyes: lt < 1.7 ? 'wide' : 'normal', mouth: lt < 1.7 ? 'o' : 'smile' }, shadow: false }));
  shadow(ctx, x, 1150, 180, .18);
  drawCat(ctx, { x, y, s: 560, rot: kf(lt, [[.7, -.2], [1.4, -Math.PI * .6], [1.75, 0, backOut]]), tail: .4 + .5 * Math.sin(lt * 8), face: { eyes: lt < 1.7 ? 'wide' : 'normal', mouth: lt < 1.7 ? 'o' : 'smile' } });
  if (lt > 1.75) { sparkle(ctx, 300, 800, 60, inv(1.75, 2.1, lt)); sparkle(ctx, 780, 760, 46, inv(1.85, 2.2, lt)); }
} });
// 10 doing physics (39.29 - 41)
SHOTS.push({ start: 39.29, end: 41.0, tr: 'cut', draw(ctx, lt, t) {
  const cam = cam0(lt, 1.02, .03, t); applyCam(ctx, cam, .25); ctx.fillStyle = '#2f5b4a'; ctx.fillRect(-700, -700, 2500, 2400);
  applyCam(ctx, cam, 1);
  ctx.fillStyle = '#7a5130'; ctx.fillRect(-700, 1150, 2500, 1100);
  text(ctx, 'angular', 540, 330, 100, '#fff', '#fff', 0, 'Poppins', 700); text(ctx, 'momentum', 540, 440, 100, '#fff', '#fff', 0, 'Poppins', 700);
  line(ctx, 260, 520, 820, 520, 10, '#fff');
  shadow(ctx, 540, 1150, 220, .2);
  drawCat(ctx, { x: 540, y: 1000, s: 640, tail: .4 + .15 * Math.sin(t * 3), glasses: true, face: { eyes: 'normal', mouth: 'grin' } });
  burst(ctx, 880, 300, 70 + Math.sin(t * 8) * 6, 9, '#ffd23a', 4); star5(ctx, 180, 300, 40, t, '#ffd23a');
} });
