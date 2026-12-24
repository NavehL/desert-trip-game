// Game rules: the kid, the tent, the campfire, the gear and everything you can do in the desert.
import * as C from './core.js';
import * as G from './gear.js';
import * as Life from './life.js';
import * as Hunt from './hunt.js';
const { THREE, scene, camera, controls, renderer, Hm, V, cyl, rr, rnd, fbm, smooth, UP, rockGeos, rockMat, grainBump, barkTex, plankTex, fireG, coals, flames, fireLight, fireFill, env, hooks, solids, POOLS, PLATFORM, TREES } = C;
const FX = C.fx, _tv = new THREE.Vector3(), _tq = new THREE.Vector3();
const CAR = { x: 8.2, z: 8.6, yaw: Math.atan2(8.2, 8.6) };
const S = { trunkOpen: false, everLit: false, tentOnce: false, flashOn: false, kiteOn: false, inv: { flash: false, map: false, kite: false, binoc: false } };
const hudMain = document.getElementById('main'), hudSub = document.getElementById('sub'), hintEl = document.getElementById('hint');
let step = 'bag', hintTimer = 0, bannerT = 0, snapPos = null;
function say(main, sub = '') { hudMain.textContent = main; hudSub.textContent = sub; bannerT = 5.5; hintTimer = 0; }
function hint(sub, secs = 3) { hudSub.textContent = sub; hintTimer = secs; }
const MSG = { slope: 'הקרקע כאן משופעת – חפשו מקום שטוח', stones: 'יש כאן אבנים – חפשו מקום נקי, או פנו אותן הצידה', boulder: 'יש כאן סלע או עץ – חפשו מקום פנוי',
  center: 'כאן תהיה המדורה – התרחקו קצת', car: 'קרוב מדי לרכב – התרחקו קצת' };
let AC;
function snd(type) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const c = { pop: [520, 900, .12, 'sine', .16], tok: [210, 90, .08, 'square', .13], bad: [230, 140, .22, 'triangle', .14], zip: [280, 1300, .32, 'sawtooth', .05], ok: [660, 990, .2, 'sine', .16],
      splash: [500, 90, .4, 'sawtooth', .07], hiss: [5000, 900, 1.0, 'sawtooth', .03], eat: [380, 620, .09, 'square', .07], grunt: [130, 70, .45, 'sawtooth', .1] }[type];
    const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
    o.connect(g); g.connect(AC.destination); o.type = c[3];
    o.frequency.setValueAtTime(c[0], t); o.frequency.exponentialRampToValueAtTime(c[1], t + c[2]);
    g.gain.setValueAtTime(c[4], t); g.gain.exponentialRampToValueAtTime(0.001, t + c[2] + 0.06);
    o.start(t); o.stop(t + c[2] + 0.1);
  } catch (e) {}
}
const L = 1.35, W = 1.15, Ht = 1.5;
const tweens = [];
function tween(dur, fn, done) { tweens.push({ t: 0, dur, fn, done }); }
function moveTo(o, target, dur, arc = 0, done) {
  const from = o.position.clone();
  tween(dur, k => { o.position.lerpVectors(from, target, k); o.position.y += Math.sin(Math.PI * k) * arc; }, done);
}
function rest(o, x, z) { o.position.set(x, Hm(x, z) + o.userData.rest, z); }
function local2world(cx, cz, yaw, lx, lz, out) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  out.x = cx + lx * c + lz * s; out.z = cz - lx * s + lz * c; return out;
}
const stones = [];
function addStone(x, z, s, big) {
  const m = new THREE.Mesh(rockGeos[stones.length % 3], rockMat.clone());
  const sy = s * rr(0.6, 0.85);
  m.scale.set(s * rr(0.9, 1.25), sy, s * rr(0.9, 1.2));
  m.rotation.y = rr(0, 6);
  m.userData = { kind: 'stone', big, rad: s * 1.15, rest: sy * 0.45 };
  rest(m, x, z); m.castShadow = m.receiveShadow = true; scene.add(m); stones.push(m); return m;
}
function glowStones(list) {
  for (const s of stones) {
    const on = list.includes(s);
    s.material.emissive.setHex(on ? 0xff2a00 : 0x000000); s.userData.glow = on;
  }
}
const tent = new THREE.Group(); tent.visible = false; scene.add(tent);
const shell = new THREE.Group(); tent.add(shell);
const fabricMat = new THREE.MeshStandardMaterial({ color: 0xd9622a, roughness: 0.82, side: THREE.DoubleSide,
  bumpMap: grainBump, bumpScale: 0.6, emissive: 0xa23a0c, emissiveIntensity: 0.12 });
const fabricMat2 = fabricMat.clone(); fabricMat2.color.set(0xb84a1e);
const tentCenter = V(0, 0.45, 0);
function panelGeo(a, b, c, d, n, sag) {
  const pos = [], uv = [], idx = [], p = new THREE.Vector3(), q = new THREE.Vector3(), t = new THREE.Vector3();
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const u = i / n, v = j / n;
    p.lerpVectors(a, b, u); q.lerpVectors(d, c, u); p.lerp(q, v);
    t.subVectors(tentCenter, p).normalize();
    p.addScaledVector(t, sag * Math.sin(Math.PI * u) * Math.sin(Math.PI * v));
    pos.push(p.x, p.y, p.z); uv.push(u * 3, v * 3);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * (n + 1) + i; idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
let hF = 0.05, hB = 0.05;
function buildShell() {
  for (const m of [...shell.children]) { m.geometry.dispose(); shell.remove(m); }
  const sag = 0.07 * Math.min(hF, hB) / Ht, b = 0.025;
  const RB = V(0, hB, -L), RF = V(0, hF, L);
  const add = (g, mat) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; shell.add(m); };
  add(panelGeo(RB, RF, V(-W, b, L), V(-W, b, -L), 14, sag), fabricMat);
  add(panelGeo(RF, RB, V(W, b, -L), V(W, b, L), 14, sag), fabricMat);
  add(panelGeo(RB, RB, V(W, b, -L), V(-W, b, -L), 6, 0), fabricMat2);
  add(panelGeo(RF, RF, V(-0.42, b, L), V(-W, b, L), 6, 0), fabricMat2);
  add(panelGeo(RF, RF, V(W, b, L), V(0.42, b, L), 6, 0), fabricMat2);
}
const poleMat = new THREE.MeshStandardMaterial({ color: 0x9aa0ab, roughness: 0.4, metalness: 0.7 });
const ropeMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 1 });
const tentPoles = { F: cyl(V(0, 0, L), V(0, Ht + 0.1, L), 0.018, poleMat), B: cyl(V(0, 0, -L), V(0, Ht + 0.1, -L), 0.018, poleMat) };
tentPoles.F.visible = tentPoles.B.visible = false; tent.add(tentPoles.F, tentPoles.B);
const ends = { F: { z: L, used: false }, B: { z: -L, used: false } };
{
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, L * 2), new THREE.MeshStandardMaterial({ color: 0x3b3f52, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.012; floor.receiveShadow = true; tent.add(floor);
}
const corners = [];
for (const z of [L, -L]) for (const x of [-W, W]) {
  const s = Math.sign(z), rope = cyl(V(x, 0.03, z), V(x * 1.45, 0.03, z + s * 0.46), 0.006, ropeMat, 0.006, 5);
  rope.visible = false; tent.add(rope);
  corners.push({ lx: x * 1.45, lz: z + s * 0.46, rope, peg: null });
}
const finishG = new THREE.Group(); finishG.visible = false; tent.add(finishG);
const lampL = new THREE.PointLight(0xffc27a, 0, 7, 2);
{
  const roll = new THREE.MeshStandardMaterial({ color: 0xe8793a, roughness: 0.8 });
  finishG.add(cyl(V(-0.05, Ht - 0.12, L + 0.03), V(-0.47, 0.05, L + 0.05), 0.045, roll));
  finishG.add(cyl(V(0.05, Ht - 0.12, L + 0.03), V(0.47, 0.05, L + 0.05), 0.045, roll));
  const sb = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 1.3, 6, 14), new THREE.MeshStandardMaterial({ color: 0x2f76c4, roughness: 0.75 }));
  sb.rotation.x = Math.PI / 2; sb.position.set(-0.3, 0.2, 0.1); finishG.add(sb);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3, 1.6) }));
  lamp.position.set(0.1, 1.05, 0.2); finishG.add(lamp);
  lampL.position.copy(lamp.position); finishG.add(lampL);
  for (const z of [-L, L]) {
    const s = Math.sign(z);
    finishG.add(cyl(V(0, Ht + 0.06, z), V(0, 0.03, z + s * 1.35), 0.006, ropeMat, 0.006, 5));
    finishG.add(cyl(V(0, -0.05, z + s * 1.38), V(0, 0.12, z + s * 1.33), 0.012, poleMat));
  }
}
const hitMat = new THREE.MeshBasicMaterial({ visible: false });
const ZIP = 0.36; let zipT = -ZIP, zipPull, zipOpen;
const bag = new THREE.Group();
{
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.7, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0x1f9a82, roughness: 0.7, bumpMap: grainBump, bumpScale: 0.5 }));
  body.rotation.z = Math.PI / 2; body.castShadow = true; bag.add(body);
  const strap = new THREE.MeshStandardMaterial({ color: 0x20242b, roughness: 0.8 });
  for (const x of [-0.22, 0.22]) {
    const s = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.018, 8, 24), strap); s.rotation.y = Math.PI / 2; s.position.x = x; bag.add(s);
  }
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.014, 6, 20, Math.PI), strap); h.position.y = 0.17; bag.add(h);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), hitMat); bag.add(hit);
  const zl = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.012, 0.022), new THREE.MeshStandardMaterial({ color: 0xd8c27a, roughness: 0.4, metalness: 0.6 }));
  zl.position.y = 0.19; bag.add(zl);
  zipOpen = new THREE.Mesh(new THREE.BoxGeometry(1, 0.016, 0.1), new THREE.MeshStandardMaterial({ color: 0x06090c, roughness: 1 }));
  zipOpen.position.y = 0.193; bag.add(zipOpen);
  zipPull = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.05, 0.1), new THREE.MeshStandardMaterial({ color: 0xffc83a, roughness: 0.3, metalness: 0.7, emissive: 0xffa010, emissiveIntensity: 0.6 }));
  zipPull.position.y = 0.215; bag.add(zipPull);
}
function setZip(t) { zipT = t; zipPull.position.x = t; zipOpen.scale.x = Math.max(0.001, t + ZIP); zipOpen.position.x = (t - ZIP) / 2; }
function zipParam() {
  const yaw = bag.rotation.y, ux = Math.cos(yaw), uz = -Math.sin(yaw), o = ray.ray.origin, v = ray.ray.direction;
  const wx = bag.position.x - o.x, wy = bag.position.y - o.y, wz = bag.position.z - o.z;
  const b = ux * v.x + uz * v.z, d = ux * wx + uz * wz, e = v.x * wx + v.y * wy + v.z * wz, den = 1 - b * b;
  return den < 1e-4 ? zipT : (b * e - d) / den;
}
bag.userData = { kind: 'bag', rest: 0.2 }; rest(bag, 2.0, 1.5); bag.rotation.y = 0.6; scene.add(bag); setZip(-ZIP);

const fabricPart = new THREE.Group();
{
  const r = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.75, 18), fabricMat); r.rotation.z = Math.PI / 2; r.castShadow = true; fabricPart.add(r);
  fabricPart.add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), hitMat));
}
fabricPart.userData = { kind: 'fabric', rest: 0.13 };
const poleParts = [0, 1].map(() => {
  const mat = poleMat.clone(), g = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 8), mat);
  m.rotation.x = Math.PI / 2; m.castShadow = true; g.add(m);
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 1.7), hitMat));
  g.userData = { kind: 'pole', rest: 0.03, placed: false, mat }; return g;
});
const pegParts = [0, 1, 2, 3].map(() => {
  const mat = poleMat.clone(), g = new THREE.Group(), inner = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.007, 0.3, 8), mat); shaft.castShadow = true; inner.add(shaft);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 6, 12), mat); hook.position.y = 0.16; inner.add(hook);
  inner.rotation.x = Math.PI / 2; g.add(inner);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), hitMat));
  g.userData = { kind: 'peg', rest: 0.03, placed: false, taps: 0, inner, mat }; return g;
});
const hammer = new THREE.Group();
{
  const wood = new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.8 });
  const h = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.38, 8), wood); h.position.y = 0.19; h.castShadow = true; hammer.add(h);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.075, 0.075), new THREE.MeshStandardMaterial({ color: 0x555b66, roughness: 0.35, metalness: 0.8 }));
  head.position.y = 0.38; head.castShadow = true; hammer.add(head);
  hammer.rotation.z = Math.PI / 2;
}
hammer.add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), hitMat));
hammer.userData = { kind: 'hammer', rest: 0.04 };
let hammerHeld = false, hammerBusy = false;
const parts = [fabricPart, ...poleParts, ...pegParts, hammer];
for (const o of parts) { o.visible = false; scene.add(o); }
const FW = W + 0.3, FL = L + 0.4, FN = 12;
const footGeo = new THREE.PlaneGeometry(1, 1, FN, FN);
const footMat = new THREE.MeshBasicMaterial({ color: 0x3dff7a, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide, fog: false });
const foot = new THREE.Mesh(footGeo, footMat); foot.visible = false; foot.frustumCulled = false; foot.renderOrder = 2; scene.add(foot);
function setFoot(cx, cz) {
  const yaw = Math.atan2(-cx, -cz), p = footGeo.attributes.position, o = { x: 0, z: 0 }; let k = 0;
  for (let j = 0; j <= FN; j++) for (let i = 0; i <= FN; i++, k++) {
    local2world(cx, cz, yaw, (i / FN * 2 - 1) * FW, (j / FN * 2 - 1) * FL, o);
    p.setXYZ(k, o.x, Hm(o.x, o.z) + 0.05, o.z);
  }
  p.needsUpdate = true;
}
function checkSpot(cx, cz) {
  const r = Math.hypot(cx, cz), yaw = Math.atan2(-cx, -cz), o = { x: 0, z: 0 };
  let mn = 1e9, mx = -1e9, sum = 0;
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
    local2world(cx, cz, yaw, (i / 2 - 1) * FW, (j / 2 - 1) * FL, o);
    const h = Hm(o.x, o.z); mn = Math.min(mn, h); mx = Math.max(mx, h); sum += h;
  }
  const c = Math.cos(yaw), s = Math.sin(yaw), inside = [];
  for (const st of stones) {
    const dx = st.position.x - cx, dz = st.position.z - cz, lx = dx * c - dz * s, lz = dx * s + dz * c, m = st.userData.rad * 0.6;
    if (Math.abs(lx) < FW + m && Math.abs(lz) < FL + m) inside.push(st);
  }
  let reason = '';
  if (r < 3.6) reason = 'center'; else if (Math.hypot(cx - CAR.x, cz - CAR.z) < 5) reason = 'car';
  else if (solids.some(q => Math.hypot(q.x - cx, q.z - cz) < q.r + 1.9) || POOLS.some(q => Math.hypot(q.x - cx, q.z - cz) < q.r + 3)) reason = 'boulder';
  else if (inside.some(q => q.userData.big)) reason = 'boulder';
  else if (inside.length) reason = 'stones';
  else if (mx - mn > 0.2) reason = 'slope';
  return { ok: !reason, reason, inside, yaw, y: sum / 25 };
}
function tentPoint(lx, lz, lift = 0) {
  const v = local2world(tent.position.x, tent.position.z, tent.rotation.y, lx, lz, { x: 0, z: 0 });
  return V(v.x, Hm(v.x, v.z) + lift, v.z);
}
const fireSpot = { position: new THREE.Vector3(0, Hm(0, 0) + 0.25, 0) };
const markMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.8, 0.3), fog: false });
const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 14), markMat); arrow.rotation.x = Math.PI; scene.add(arrow);
const rings = [0, 1, 2, 3, 4, 5, 6, 7].map(() => {
  const m = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 8, 28), markMat.clone()); m.rotation.x = Math.PI / 2; m.visible = false; scene.add(m); return m;
});
const TWIGS = 10, THICK = 8, woods = [];
const twigMat = new THREE.MeshStandardMaterial({ color: 0xd9c7a4, roughness: 1, emissive: 0x6b5a40, emissiveIntensity: 0.55 });
const thickMat = new THREE.MeshStandardMaterial({ map: barkTex, bumpMap: grainBump, bumpScale: 2.5, color: 0xd0b592, roughness: 0.95, emissive: 0x4a3622, emissiveIntensity: 0.5 });
function branchGeo(len, r0, r1, bend, seed) {
  const g = new THREE.CylinderGeometry(r1, r0, len, 9, 14, false); g.translate(0, len / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), u = y / len; let x = p.getX(i), z = p.getZ(i);
    const rad = Math.hypot(x, z) || 1, k = 1 + (fbm(u * 7 + seed + x / rad * 0.8, z / rad * 0.8 + seed, 3) - 0.5) * 0.7;
    x = x * k + bend * len * (Math.sin(u * Math.PI * 1.3 + seed) - Math.sin(seed));
    z = z * k + bend * len * 0.6 * (Math.sin(u * Math.PI * 2.1 + seed * 2) - Math.sin(seed * 2));
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); return g;
}
function makeWood(thick, i) {
  const g = new THREE.Group(), len = thick ? rr(0.75, 1.2) : rr(0.32, 0.55), r0 = thick ? 0.03 + i / (THICK - 1) * 0.055 : rr(0.012, 0.02);
  const mat = thick ? thickMat : twigMat;
  const main = new THREE.Mesh(branchGeo(len, r0, r0 * rr(0.45, 0.7), rr(0.03, 0.09), rr(0, 50)), mat); main.castShadow = true; g.add(main);
  const n = thick ? (rnd() < 0.7 ? 1 : 0) + (rnd() < 0.4 ? 1 : 0) : 1 + (rnd() < 0.5 ? 1 : 0);
  for (let j = 0; j < n; j++) {
    const sl = len * rr(0.18, 0.4), sm = new THREE.Mesh(branchGeo(sl, r0 * 0.5, r0 * 0.2, 0.08, rr(0, 50)), mat);
    sm.position.y = len * rr(0.3, 0.75); sm.rotation.set(rr(-0.3, 0.3), rr(0, 6.28), rr(0.5, 1.0)); sm.castShadow = true; g.add(sm);
  }
  const w = thick ? 0.32 : 0.26, hit = new THREE.Mesh(new THREE.BoxGeometry(w, len, w), hitMat); hit.position.y = len / 2; g.add(hit);
  g.userData = { kind: 'wood', thick, len, r: r0, placed: false };
  return g;
}
function layWood(o, x, z, ang) {
  const d = V(Math.cos(ang), 0, Math.sin(ang));
  o.quaternion.setFromUnitVectors(UP, d);
  o.position.set(x - d.x * o.userData.len / 2, Hm(x, z) + o.userData.r + 0.005, z - d.z * o.userData.len / 2);
}
const KM = (color, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough });
function makeKid(c) {
  const g = new THREE.Group(), u = {};
  const skin = KM(c.skin), shirt = KM(c.shirt), shorts = KM(c.shorts), shoe = KM(c.shoe, 0.6), sock = KM(0x1c1c1e), hair = KM(c.hair, 1), hat = KM(c.hat, 0.95);
  const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  u.legs = [-1, 1].map(s => {
    const p = new THREE.Group(); p.position.set(s * 0.068, 0.37, 0); g.add(p);
    add(p, new THREE.CylinderGeometry(0.066, 0.07, 0.13, 14), shorts, 0, -0.045, 0);
    if (c.stripe) add(p, new THREE.BoxGeometry(0.012, 0.13, 0.05), KM(0xf2f2f2), s * 0.066, -0.045, 0);
    add(p, new THREE.CapsuleGeometry(0.04, 0.16, 4, 10), skin, 0, -0.17, 0);
    add(p, new THREE.CylinderGeometry(0.044, 0.044, 0.055, 12), sock, 0, -0.285, 0);
    const sh = add(p, new THREE.SphereGeometry(0.06, 14, 10), shoe, 0, -0.325, 0.028); sh.scale.set(1, 0.75, 1.6);
    if (c.sole) { const so = add(p, new THREE.CylinderGeometry(0.058, 0.058, 0.018, 14), KM(c.sole), 0, -0.36, 0.028); so.scale.set(1, 1, 1.6); }
    return p;
  });
  add(g, new THREE.CylinderGeometry(0.128, 0.14, 0.15, 18), shorts, 0, 0.415, 0).scale.z = 0.8;
  add(g, new THREE.CapsuleGeometry(0.13, 0.15, 6, 18), shirt, 0, 0.6, 0).scale.z = 0.8;
  const pr = add(g, new THREE.CircleGeometry(0.062, 20), KM(c.print), 0, 0.615, 0.106); pr.castShadow = false; pr.scale.set(1, c.printTall || 1, 1);
  if (c.print2) add(g, new THREE.CircleGeometry(0.028, 16), KM(c.print2), 0, 0.625, 0.108).castShadow = false;
  u.arms = [-1, 1].map(s => {
    const p = new THREE.Group(); p.position.set(s * 0.15, 0.715, 0); p.rotation.z = s * 0.16; g.add(p);
    add(p, new THREE.CapsuleGeometry(0.047, 0.05, 4, 10), shirt, 0, -0.045, 0);
    add(p, new THREE.CapsuleGeometry(0.034, 0.15, 4, 10), skin, 0, -0.17, 0);
    add(p, new THREE.SphereGeometry(0.042, 12, 10), skin, 0, -0.285, 0);
    return p;
  });
  const head = new THREE.Group(); head.position.y = 0.945; head.scale.setScalar(1.1); g.add(head); u.head = head;
  add(head, new THREE.SphereGeometry(0.17, 28, 20), skin, 0, 0, 0);
  for (const s of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.032, 10, 8), skin, s * 0.168, -0.01, 0);
    add(head, new THREE.SphereGeometry(0.024, 12, 10), KM(0xffffff, 0.3), s * 0.062, 0.012, 0.152);
    add(head, new THREE.SphereGeometry(0.016, 12, 10), KM(c.eye, 0.3), s * 0.062, 0.012, 0.168);
    const ch = add(head, new THREE.SphereGeometry(0.03, 10, 8), KM(0xf2a08c), s * 0.098, -0.04, 0.128); ch.scale.set(1, 0.7, 0.4); ch.castShadow = false;
  }
  const smile = add(head, new THREE.TorusGeometry(0.042, 0.008, 8, 18, Math.PI), KM(0x8a3a30), 0, -0.035, 0.158); smile.rotation.z = Math.PI; smile.castShadow = false;
  add(head, new THREE.SphereGeometry(0.014, 8, 6), KM(0xe9b596), 0, -0.012, 0.172);
  add(head, new THREE.SphereGeometry(0.177, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), hair, 0, 0, -0.006).rotation.x = -0.3;
  if (c.fringe) add(head, new THREE.SphereGeometry(0.05, 12, 8), hair, 0, 0.078, 0.148).scale.set(2.0, 0.4, 0.5);
  if (c.hatType === 'cap') {
    add(head, new THREE.SphereGeometry(0.186, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), hat, 0, 0.085, 0).scale.y = 0.72;
    add(head, new THREE.CylinderGeometry(0.135, 0.135, 0.014, 24), hat, 0, 0.082, 0.2).rotation.x = 0.38;
    add(head, new THREE.SphereGeometry(0.016, 8, 6), hat, 0, 0.222, 0);
  } else {
    add(head, new THREE.CylinderGeometry(0.15, 0.185, 0.125, 28), hat, 0, 0.16, 0);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.285, 0.05, 32, 1, true), new THREE.MeshStandardMaterial({ color: c.hat, roughness: 0.95, side: THREE.DoubleSide }));
    brim.position.y = 0.083; brim.castShadow = true; head.add(brim);
    for (const s of [-1, 1]) { const st = add(head, new THREE.CylinderGeometry(0.005, 0.005, 0.27, 6), KM(0xf4f4f0), s * 0.14, -0.1, 0.06); st.rotation.z = s * 0.22; st.castShadow = false; }
    add(head, new THREE.SphereGeometry(0.014, 8, 6), KM(0xf4f4f0), 0, -0.225, 0.075);
  }
  g.scale.setScalar(c.scale); g.userData = u;
  return g;
}
const KIDS = [
  { name: 'עומר', scale: 1.0, skin: 0xf0c3a2, hair: 0x9a7248, eye: 0x4a6278, shirt: 0xc2283a, print: 0xcfd0d2, printTall: 1.25, shorts: 0x232a44, shoe: 0x1a1a1c, hat: 0xf0e29a, hatType: 'cap', fringe: true },
  { name: 'אלון', scale: 0.93, skin: 0xf2c8a8, hair: 0xb08a58, eye: 0x4f6a80, shirt: 0x35a8dc, print: 0xd5454c, print2: 0xffffff, shorts: 0x232c5c, stripe: true, shoe: 0x9a9a98, sole: 0xf0f0ee, hat: 0xcfc6b6, hatType: 'bucket' },
];
const kidMeshes = KIDS.map(makeKid), player = new THREE.Group();
kidMeshes.forEach((m, i) => { m.position.x = i ? 0.35 : -0.35; player.add(m); });
player.position.set(3.4, Hm(3.4, 3.1), 3.1); player.rotation.y = -2.4; scene.add(player);
const matchbox = new THREE.Group();
{
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.19), new THREE.MeshStandardMaterial({ color: 0xe2b93a, roughness: 0.7, emissive: 0x7a5a10, emissiveIntensity: 0.5 }));
  body.castShadow = true; matchbox.add(body);
  const lab = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.004, 0.11), new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.7, emissive: 0x5a1008, emissiveIntensity: 0.5 }));
  lab.position.y = 0.052; matchbox.add(lab);
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.004), new THREE.MeshStandardMaterial({ color: 0x4a2c1c, roughness: 1 })); st.position.z = s * 0.097; matchbox.add(st); }
  matchbox.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), hitMat));
}
matchbox.userData = { kind: 'matchbox', rest: 0.06 }; matchbox.visible = false; scene.add(matchbox);
const matchG = new THREE.Group();
{
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.16, 6), new THREE.MeshStandardMaterial({ color: 0xe8cf9a, roughness: 0.9 })); stick.position.y = 0.08; matchG.add(stick);
  const fl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.1, 0.5), fog: false })); fl.position.y = 0.2; fl.scale.set(1, 1.9, 1); matchG.add(fl);
  const li = new THREE.PointLight(0xffa040, 4, 7, 2); li.position.y = 0.22; matchG.add(li);
  matchG.userData = { fl, li };
}
matchG.visible = false; scene.add(matchG);

// ======================= the open-world game =======================
// ---------- stones and wood scattered over the desert ----------
[[-2.5, 4.6, .6], [2.2, -5.0, .7], [6.4, 0.6, .55], [-7.0, 1.2, .75], [3.0, 6.0, .6], [-4.0, -5.4, .65]].forEach(b => addStone(b[0], b[1], b[2], true));
function freeSpot(x, z, pad) {
  return Math.hypot(x - CAR.x, z - CAR.z) > 4.2 && Math.hypot(x + 5, z + 1.6) > 2.7 && Math.hypot(x, z) < 45 && Math.hypot(x, z) > 1.25 &&
    stones.every(s => Math.hypot(s.position.x - x, s.position.z - z) > s.userData.rad + pad) &&
    solids.every(s => Math.hypot(s.x - x, s.z - z) > s.r + pad) && POOLS.every(q => Math.hypot(q.x - x, q.z - z) > q.r + 1.6) &&
    Math.hypot(x - PLATFORM.x, z - PLATFORM.z) > 2.5;
}
function scatter(n, r0, r1, fn, cx = 0, cz = 0) {
  for (let i = 0; i < n; i++) {
    let x, z, g = 0;
    do { const a = rr(0, 6.283), r = rr(r0, r1); x = cx + Math.cos(a) * r; z = cz + Math.sin(a) * r; } while (!freeSpot(x, z, 0.35) && ++g < 200);
    fn(x, z, i);
  }
}
scatter(38, 1.3, 9.2, (x, z) => addStone(x, z, rr(0.1, 0.19), false));
scatter(80, 10, 44, (x, z) => addStone(x, z, rr(0.1, 0.2), false));
function spawnWood(thick, x, z) { const o = makeWood(thick, rnd() * 7); layWood(o, x, z, rr(0, 6.283)); scene.add(o); woods.push(o); return o; }
scatter(8, 1.3, 3.6, (x, z, i) => spawnWood(i >= 5, x, z), TREES[0][0], TREES[0][1]);
scatter(14, 3.5, 12, (x, z, i) => spawnWood(i >= 8, x, z));
TREES.slice(1).forEach(t => scatter(2, 1.2, 2.2 + 1.6 * t[2], (x, z, i) => spawnWood(i === 1, x, z), t[0], t[1]));

// ---------- the car and the gear in its boot ----------
const car = G.makeCar(); car.group.position.set(CAR.x, Hm(CAR.x, CAR.z), CAR.z); car.group.rotation.y = CAR.yaw; scene.add(car.group);
for (const lz of [-1.25, 0, 1.25]) { const q = local2world(CAR.x, CAR.z, CAR.yaw, 0, lz, { x: 0, z: 0 }); solids.push({ x: q.x, z: q.z, r: 1.08 }); }
const trunkPt = local2world(CAR.x, CAR.z, CAR.yaw, 0, -2.45, { x: 0, z: 0 }); trunkPt.position = V(trunkPt.x, car.group.position.y + 1.0, trunkPt.z);
const gear = {}, items = [bag, fabricPart, hammer, matchbox, ...poleParts, ...pegParts];
function stow(o) {
  const h = o.userData.home, q = local2world(CAR.x, CAR.z, CAR.yaw, h[0], h[2], { x: 0, z: 0 });
  o.position.set(q.x, car.group.position.y + h[1], q.z); o.rotation.set(0, CAR.yaw + (o.userData.yawOff || 0), 0); o.userData.inTrunk = true; o.visible = S.trunkOpen;
}
function addGear(id, o, home, rest, yawOff = 0) {
  Object.assign(o.userData, { kind: 'gear', id, rest, home, yawOff }); scene.add(o); gear[id] = o; items.push(o); stow(o);
}
bag.userData.home = [0, 1.19, -1.05]; matchbox.userData.home = [-0.48, 1.36, -1.8];
addGear('mat', G.makeMat(), [0, 1.09, -1.42], 0.11);
addGear('cooler', G.makeCooler(), [-0.48, 1.11, -1.8], 0.13, Math.PI);
addGear('pot', G.makePot(), [-0.02, 1.13, -1.82], 0.15);
addGear('kettle', G.makeKettle(), [0.3, 1.08, -1.84], 0.1);
addGear('jerry', G.makeJerry(), [0.63, 1.16, -1.8], 0.18);
addGear('flash', G.makeFlash(), [0.32, 1.23, -1.42], 0.03);
addGear('map', G.makeScroll(), [-0.3, 1.24, -1.42], 0.04);
stow(bag); stow(matchbox);
function toggleTrunk() {
  S.trunkOpen = !S.trunkOpen; snd('tok'); const a0 = car.lid.rotation.x, a1 = S.trunkOpen ? 1.35 : 0;
  if (S.trunkOpen) for (const o of items) if (o.userData.inTrunk) o.visible = true;
  tween(0.5, k => { car.lid.rotation.x = a0 + (a1 - a0) * k; }, () => { if (!S.trunkOpen) for (const o of items) if (o.userData.inTrunk) o.visible = false; });
  hint(S.trunkOpen ? "הבגאז' פתוח. רווח מוציא ציוד, ורווח עם ציוד ביד מחזיר אותו" : "הבגאז' סגור", 4);
}

// ---------- player state ----------
{ const q = local2world(CAR.x, CAR.z, CAR.yaw, 1.3, -3.4, { x: 0, z: 0 }); player.position.set(q.x, Hm(q.x, q.z), q.z); player.rotation.y = CAR.yaw - 0.35; }
let started = false, cur = 0, goal = null, walkPhase = 0, moveAmt = 0, stuck = 0, hop = 0, downAt = null, busy = false, baseY = player.position.y,
  onPlat = false, inWater = false, swimming = false, jumpT = null, foldT = 0, match = null, binoc = false, clockT = 0, spotKey = '', avoid = 0, avoidSide = 1, avoidN = 0, avoidAt = -9, goalAge = 0, ripT = 0;
const carried = [], keys = {}, lastP = player.position.clone();
const goMark = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }));
goMark.rotation.x = -Math.PI / 2; goMark.renderOrder = 3; scene.add(goMark);
const ripple = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.36, 28), new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
ripple.rotation.x = -Math.PI / 2; ripple.renderOrder = 4; scene.add(ripple);
function snapCam() {
  const tg = player.position.clone().add(V(0, 0.7, 0)), yaw = player.rotation.y;
  controls.target.copy(tg); camera.position.copy(tg).add(V(-Math.sin(yaw) * 5.6 + Math.cos(yaw) * 2.4, 4.4, -Math.cos(yaw) * 5.6 - Math.sin(yaw) * 2.4));
  lastP.copy(player.position);
}
snapCam();
function chooseKid(i) {
  cur = i; kidMeshes.forEach((m, j) => { m.visible = j === i; m.position.x = 0; });
  document.querySelectorAll('#who .kb').forEach((b, j) => b.classList.toggle('on', j === i));
  if (!started) { started = true; document.getElementById('start').style.display = 'none'; document.getElementById('who').style.display = 'flex'; env.target = 1; env.speed = 1 / 900; }
  hop = 1; snd('pop');
}
document.querySelectorAll('.kb').forEach(b => b.addEventListener('click', () => { b.blur(); chooseKid(+b.dataset.k); }));
function updateLegend() {
  hintEl.textContent = 'חיצים: ללכת · רווח: להרים ולהניח · E: להשתמש' + (S.inv.flash ? ' · F: פנס' : '') + (S.inv.map ? ' · M: מפה' : '') + (S.inv.kite ? ' · K: עפיפון' : '') + (S.inv.binoc ? ' · B: משקפת' : '');
}
updateLegend();

const dist = o => Math.hypot(o.position.x - player.position.x, o.position.z - player.position.z);
const nearTrunk = () => Math.hypot(trunkPt.x - player.position.x, trunkPt.z - player.position.z) < 2.1;
const fireDist = () => Math.hypot(player.position.x, player.position.z);
function facingFire() { const p = player.position, d = Math.hypot(p.x, p.z) || 1, yaw = player.rotation.y; return (-p.x * Math.sin(yaw) - p.z * Math.cos(yaw)) / d; }
const woodMid = o => { const d = V(0, 1, 0).applyQuaternion(o.quaternion); return o.position.clone().addScaledVector(d, o.userData.len / 2); };
const isTwig = o => o.userData.kind === 'wood' && !o.userData.thick;
const plain = o => isTwig(o) && !o.userData.marsh && !(o.userData.burning > 0);
function canTake(o) { return !carried.length || (plain(o) && carried.length < 5 && carried.every(plain)); }
function distTo(o) { const q = o.userData.kind === 'wood' ? woodMid(o) : o.position; return Math.hypot(q.x - player.position.x, q.z - player.position.z); }
function takeable(o) {
  const u = o.userData, k = u.kind;
  if (!o.visible || carried.includes(o) || !canTake(o) || (u.inTrunk && !S.trunkOpen)) return false;
  if (k === 'bag') return step === 'bag';
  if (k === 'stone') return !u.big && !u.inRing && !u.above;
  if (k === 'wood') return !u.placed;
  if (k === 'fabric') return step === 'fabric';
  if (k === 'pole') return step === 'poles' && !u.placed;
  if (k === 'peg') return step === 'pegs' && !u.placed;
  if (k === 'hammer') return step === 'pegs' && pegParts.every(q => q.userData.placed);
  return k === 'gear' || k === 'matchbox';
}
const TRUNK_ORDER = ['flash', 'map', 'bag', 'mat', 'cooler', 'matchbox', 'kettle', 'jerry', 'pot'];
function nearestTakeable(filter) {
  let best = null, bd = 1e9;
  const test = o => {
    if (!takeable(o) || (filter && !filter(o))) return;
    let d = distTo(o); if (o.userData.inTrunk ? !nearTrunk() : d >= (o.userData.onFire ? 2.0 : 1.25)) return;
    if (o.userData.inTrunk) d = -1 + TRUNK_ORDER.indexOf(o.userData.id || o.userData.kind) * 0.01;   // from the boot: a fixed, sensible order
    if (d < bd) { bd = d; best = o; }
  };
  items.forEach(test); woods.forEach(test); stones.forEach(test);
  return best;
}
function takeObj(o) {
  const u = o.userData, k = u.kind; snd('pop'); goal = null; u.inTrunk = false;
  if (k === 'gear' && (u.id === 'flash' || u.id === 'map')) {
    o.visible = false; S.inv[u.id] = true; updateLegend();
    if (u.id === 'flash') say('יש לכם פנס!', 'מקש F מדליק ומכבה אותו'); else say('יש לכם מפת מטמון!', 'מקש M פותח וסוגר את המפה');
    return;
  }
  carried.push(o);
  if (k === 'stone') {
    if (u.below) { u.below.userData.above = null; u.below = null; }
    if (u.scorp) { u.scorp = false; Life.reveal(o.position.x, o.position.z); } else hint(ringCount() < RING_N ? 'אבן למעגל המדורה, או לרוג\'ום: רווח ליד אבן אחרת מניח אותה מעליה' : "רווח ליד אבן אחרת מניח אותה מעליה – כך בונים רוג'ום", 4);
  } else if (k === 'gear') {
    u.onFire = false; if (u.id === 'mat') G.setMat(o, false);
    hint({ mat: 'המחצלת: רווח פורש אותה על הקרקע', cooler: 'הצידנית: הניחו אותה במחנה. E פותח אותה ומוציא מרשמלו', pot: 'סיר הפויקה: E ליד הצידנית ממלא ירקות, רווח ליד המדורה מניח על האש',
      kettle: u.full ? 'קומקום מלא: רווח ליד המדורה מניח אותו על האש' : "קומקום ריק: E ליד הג'ריקן או ליד מים ממלא אותו", jerry: "ג'ריקן מים: E ליד המדורה שופך ומכבה אותה" }[u.id] || '', 5);
  } else if (k === 'bag') hint('חפשו מקום שהמלבן בו ירוק, ולחצו רווח', 4);
  else if (k === 'wood') hint(fire.lit ? 'רווח ליד המדורה מדליק את קצה המקל' : (plain(o) && carried.length < 5 ? 'אפשר לאסוף עוד זרדים, או להביא אותם למדורה' : 'הביאו אל המדורה ולחצו רווח'), 3.5);
  else if (k === 'fabric') hint('הביאו את היריעה אל המלבן הצהוב ולחצו רווח', 4);
  else if (k === 'pole') hint('עמדו בדיוק על טבעת בקצה האוהל, עד שהיא ירוקה', 4);
  else if (k === 'peg') { u.inner.rotation.set(0, 0, 0); hint('עמדו בדיוק על טבעת בפינת האוהל, עד שהיא ירוקה', 4); }
  else if (k === 'hammer') hint('עמדו ליד יתד והקישו ברווח 3 פעמים', 4);
  else if (k === 'matchbox') hint('גפרורים: עמדו מול המדורה ולחצו E כדי להצית ולזרוק גפרור', 5);
}
function putDown(o, d = 0.5) {
  const p = player.position, yaw = player.rotation.y, x = p.x + Math.sin(yaw) * d, z = p.z + Math.cos(yaw) * d, i = carried.indexOf(o);
  if (i >= 0) carried.splice(i, 1);
  o.rotation.set(0, yaw, 0); o.position.set(x, Hm(x, z) + o.userData.rest, z); snd('tok');
}

// ---------- the tent ----------
function dropBag() {
  const x = bag.position.x, z = bag.position.z, c = checkSpot(x, z); glowStones([]);
  if (!c.ok) { snd('bad'); foot.visible = false; hint(MSG[c.reason], 3.5); carried.push(bag); return; }
  snd('pop'); tent.position.set(x, c.y + 0.04, z); tent.rotation.y = c.yaw; rest(bag, x, z); bag.rotation.y = c.yaw;
  footMat.color.set(0xffd24a); footMat.opacity = 0.22; setFoot(x, z); foot.visible = true; step = 'open'; hintTimer = 0; spotKey = '';
}
function openBag() {
  step = 'busy'; snd('zip');
  const z0 = L + 1.3, origin = bag.position.clone();
  const list = [[bag, -2.35], [fabricPart, -1.3], [poleParts[0], -0.55], [poleParts[1], -0.2], [pegParts[0], 0.35], [pegParts[1], 0.6], [pegParts[2], 0.85], [pegParts[3], 1.1], [hammer, 1.6]];
  list.forEach(([o, lx], i) => {
    const target = tentPoint(lx, z0, o.userData.rest);
    if (o !== bag) { o.visible = true; o.position.copy(origin); o.rotation.set(0, tent.rotation.y, o === hammer ? Math.PI / 2 : 0); o.scale.setScalar(0.01); }
    setTimeout(() => { if (o !== bag) { snd('pop'); tween(0.5, k => o.scale.setScalar(Math.max(0.01, k))); } moveTo(o, target, 0.5, 0.7); }, i * 110);
  });
  tween(0.4, k => bag.scale.set(1, 1 - 0.45 * k, 1));
  setTimeout(() => { step = 'fabric'; }, 1500);
}
function nearestSpot(o, x, z) {
  let best = null;
  const test = (pos, ref, lim) => { const d = Math.hypot(x - pos.x, z - pos.z); if (d < lim && (!best || d < best.d)) best = { d, pos, ref }; };
  if (o.userData.kind === 'pole') { for (const e of ['F', 'B']) if (!ends[e].used) test(tentPoint(0, ends[e].z, 0.07), e, 0.4); }
  else for (const c of corners) if (!c.peg) test(tentPoint(c.lx, c.lz, 0.07), c, 0.32);
  return best;
}
function dropPart(o) {
  const k = o.userData.kind, x = o.position.x, z = o.position.z;
  if (k === 'fabric') {
    o.visible = false; foot.visible = false; snd('pop'); hF = hB = 0.05; buildShell(); tent.visible = true;
    tween(0.6, q => tent.scale.set(0.1 + 0.9 * q, 1, 0.1 + 0.9 * q)); step = 'poles'; return;
  }
  const sp = nearestSpot(o, x, z); snapPos = null; o.userData.mat.emissive.setHex(0x000000);
  if (sp && k === 'pole') {
    const best = sp.ref; ends[best].used = true; o.userData.placed = true; o.visible = false; tentPoles[best].visible = true; snd('pop');
    tween(0.9, q => { const h = 0.05 + (Ht - 0.05) * q; if (best === 'F') hF = h; else hB = h; buildShell(); }, () => { if (ends.F.used && ends.B.used && step === 'poles') step = 'pegs'; });
  } else if (sp) {
    const best = sp.ref; best.peg = o; o.userData.placed = true; o.userData.corner = best;
    o.position.copy(tentPoint(best.lx, best.lz, 0.14)); o.userData.inner.rotation.set(0.12, 0, 0.1); snd('pop'); hint('יופי! כשכל היתדות במקום, הרימו את הפטיש', 4);
  }
}
function tapPeg(o) {
  o.userData.taps++; snd('tok'); hammerBusy = true;
  const yaw = tent.rotation.y, top = o.position.clone(); top.y += 0.16;
  hammer.position.set(top.x - Math.cos(yaw) * 0.38, top.y, top.z + Math.sin(yaw) * 0.38); hammer.rotation.set(0, yaw, -0.5);
  tween(0.12, q => { hammer.rotation.z = -0.5 - 1.05 * q; }, () => {
    o.position.y -= 0.06;
    tween(0.2, q => { hammer.rotation.z = -1.55 + 1.05 * q; }, () => { hammerBusy = false; });
    if (o.userData.taps === 3) { o.userData.corner.rope.visible = true; snd('ok'); if (corners.every(c => c.peg && c.peg.userData.taps >= 3)) setTimeout(finish, 450); }
  });
}
function finish() {
  step = 'done'; S.tentOnce = true; finishG.visible = true; hammerHeld = false; carried.length = 0;
  tween(1.2, q => { lampL.intensity = 2.6 * q; fabricMat.emissiveIntensity = fabricMat2.emissiveIntensity = 0.12 + 0.22 * q; });
  [0, 1, 2, 3].forEach(i => setTimeout(() => snd('ok'), i * 150));
  hammer.rotation.set(0, tent.rotation.y, Math.PI / 2); moveTo(hammer, tentPoint(1.6, L + 1.3, 0.04), 0.5, 0.4);
  say('כל הכבוד! האוהל עומד', 'כדי לקפל אותו בחזרה לתיק: עמדו לידו והחזיקו את E');
}
function foldTent() {
  snd('zip'); busy = true;
  tween(0.9, k => tent.scale.setScalar(1 - 0.92 * k), () => {
    tent.visible = false; tent.scale.set(1, 1, 1); finishG.visible = false; lampL.intensity = 0; fabricMat.emissiveIntensity = fabricMat2.emissiveIntensity = 0.12;
    for (const e of ['F', 'B']) { ends[e].used = false; tentPoles[e].visible = false; }
    for (const c of corners) { c.peg = null; c.rope.visible = false; }
    for (const o of poleParts) { o.userData.placed = false; o.visible = false; }
    for (const o of pegParts) { Object.assign(o.userData, { placed: false, taps: 0, corner: null }); o.visible = false; o.userData.inner.rotation.set(Math.PI / 2, 0, 0); }
    hammer.visible = false; fabricPart.visible = false; hF = hB = 0.05; foot.visible = false;
    bag.scale.set(1, 1, 1); setZip(-ZIP); rest(bag, tent.position.x, tent.position.z); bag.visible = true;
    step = 'bag'; busy = false; snd('ok'); say('האוהל מקופל בתיק', "אפשר להקים אותו במקום אחר, או להחזיר אותו לבגאז'");
  });
}

// ---------- stones: the fire ring and cairns ----------
const RING_N = 8, RING_R = 0.62, ringSlots = [];
for (let i = 0; i < RING_N; i++) { const a = i / RING_N * Math.PI * 2; ringSlots.push({ a, x: Math.cos(a) * RING_R, z: Math.sin(a) * RING_R, stone: null }); }
const ringCount = () => ringSlots.filter(q => q.stone).length;
function ringPlace(o) {
  const x = o.position.x, z = o.position.z; let best = null, bd = 1e9;
  for (const q of ringSlots) if (!q.stone) { const d = Math.hypot(x - q.x, z - q.z); if (d < bd) { bd = d; best = q; } }
  best.stone = o; o.userData.inRing = true; snd('tok');
  const f = Math.max(1, 0.2 / (o.userData.rad / 1.15)), s0 = o.scale.clone(), s1 = s0.clone().multiplyScalar(f);
  o.userData.rest *= f; o.rotation.y = -best.a;
  moveTo(o, V(best.x, Hm(best.x, best.z) + o.userData.rest * 0.8, best.z), 0.3, 0.25); tween(0.3, k => o.scale.lerpVectors(s0, s1, k));
  if (ringCount() === RING_N) { say('מעגל האבנים מוכן!', 'עכשיו צריך זרדים וענפים'); ringSlots.forEach((q, i) => setTimeout(() => { snd('ok'); moveTo(q.stone, q.stone.position.clone(), 0.3, 0.14); }, 400 + i * 90)); }
}
function dropStone(c) {
  const p = player.position, yaw = player.rotation.y, rC = fireDist() || 1;
  carried.length = 0;
  if (rC < 2.2 && ringCount() < RING_N) { c.position.set(p.x / rC * 0.6, 0, p.z / rC * 0.6); ringPlace(c); return; }
  const x = p.x + Math.sin(yaw) * 0.5, z = p.z + Math.cos(yaw) * 0.5;
  let base = null, bd = 0.8;
  for (const s of stones) { const u = s.userData; if (s !== c && !u.big && !u.inRing && !u.above) { const d = Math.hypot(s.position.x - x, s.position.z - z); if (d < bd) { bd = d; base = s; } } }
  let n = 1; for (let b = base; b; b = b.userData.below) n++;
  if (base && n <= 6) {
    c.userData.below = base; base.userData.above = c; snd('tok');
    moveTo(c, V(base.position.x + rr(-0.02, 0.02), base.position.y + base.userData.rest * 0.9 + c.userData.rest * 0.9, base.position.z + rr(-0.02, 0.02)), 0.25, 0.2);
    if (n >= 3) { snd('ok'); say(`רוג'ום של ${n} אבנים!`, n < 6 ? 'אפשר להמשיך ולהגביה אותו' : 'זה הכי גבוה שאפשר'); }
    return;
  }
  c.position.set(x, Hm(x, z) + c.userData.rest, z); snd('tok');
}

// ---------- the campfire ----------
const fire = { lit: false, k: 0 };
let nTw = 0, nTh = 0;
const [embPts, smokePts] = fireG.children.filter(c => c.isPoints);
const fuelCount = thick => woods.filter(w => w.userData.placed && w.userData.fuel > 0 && w.userData.thick === thick).length;
function clearMarsh(o) { const m = o.userData.marsh; if (m) { o.remove(m.mesh); o.userData.marsh = null; } }
function addToFire(o) {
  const u = o.userData, y0 = Hm(0, 0); let base, top;
  if (u.thick) { const a = nTh * 0.785 + 0.2 + Math.floor(nTh / 8) * 0.4; nTh++; base = V(Math.cos(a) * 0.4, y0 + 0.03, Math.sin(a) * 0.4); top = V(-Math.cos(a) * 0.05, y0 + 0.62, -Math.sin(a) * 0.05); }
  else { const a = nTw * 2.4; nTw++; base = V(Math.cos(a) * 0.2, y0 + 0.02, Math.sin(a) * 0.2); top = V(Math.cos(a + 2.6) * 0.05, y0 + 0.3, Math.sin(a + 2.6) * 0.05); }
  u.placed = true; u.fuel = u.thick ? 70 : 25; u.burning = 0; clearMarsh(o); snd('tok');
  const q0 = o.quaternion.clone(), q1 = new THREE.Quaternion().setFromUnitVectors(UP, top.sub(base).normalize());
  moveTo(o, base, 0.35, 0.2); tween(0.35, k => o.quaternion.slerpQuaternions(q0, q1, k));
}
function groundWood(list, x, z) {
  list.forEach((o, i) => { o.userData.burning = 0; layWood(o, x + (i % 3 - 1) * 0.12, z + (i > 2 ? 0.14 : 0), player.rotation.y + Math.PI / 2 + i * 0.3); });
  snd('tok');
}
function dropWood() {
  const p = player.position, yaw = player.rotation.y, c = carried[0];
  if (fireDist() > 2.3) { groundWood(carried.splice(0), p.x + Math.sin(yaw) * 0.55, p.z + Math.cos(yaw) * 0.55); return; }
  if (c.userData.marsh) { hint('החזיקו את המרשמלו ליד האש עד שיזהיב, ואז לחצו E כדי לאכול', 4); return; }
  if (fire.lit && carried.length === 1 && !(c.userData.burning > 0)) {
    c.userData.burning = 60; snd('pop'); say('המקל בוער!', 'אפשר לטייל איתו כמו עם לפיד. רווח נוסף ליד המדורה זורק אותו לאש'); return;
  }
  carried.splice(0).forEach((o, i) => setTimeout(() => addToFire(o), i * 130));
  if (fire.lit) hint('הוספתם ענפים – האש מתחזקת', 3);
}
function ignite() {
  fire.lit = true; S.everLit = true; [0, 1, 2, 3].forEach(i => setTimeout(() => snd('ok'), i * 150));
  say('המדורה דולקת!', 'צלו מרשמלו, הכינו תה או פויקה, או צאו לטייל');
}
function tryIgnite() {
  if (fire.lit) { hint('האש כבר דולקת', 2.5); return; }
  if (fuelCount(false) < 3) { snd('bad'); hint('הגפרור כבה. צריך לפחות 3 זרדים דקים במדורה כדי שהאש תיתפס', 4.5); return; }
  ignite();
}
function strikeMatch() {
  if (match) return;
  snd('zip'); match = { phase: 'hand', t: 0 }; matchG.visible = true; matchG.rotation.set(0, 0, 0);
  matchG.userData.fl.visible = false; matchG.userData.fl.scale.set(1, 1.9, 1); matchG.userData.li.intensity = 0;
}
function matchTick(dt) {
  if (!match) return;
  const m = match, p = player.position, yaw = player.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw), fl = matchG.userData.fl, li = matchG.userData.li;
  m.t += dt;
  if (m.phase === 'hand') {
    matchG.position.set(p.x + fx * 0.36 + fz * 0.14, p.y + 0.62 * KIDS[cur].scale, p.z + fz * 0.36 - fx * 0.14);
    if (m.t > 0.3 && !fl.visible) { fl.visible = true; li.intensity = 4; snd('pop'); }
    if (m.t > 0.85) {
      m.hit = fireDist() < 3.4 && facingFire() > 0.5; m.from = matchG.position.clone();
      const gx = p.x + fx * 2.4, gz = p.z + fz * 2.4; m.to = m.hit ? V(0, Hm(0, 0) + 0.25, 0) : V(gx, Hm(gx, gz) + 0.03, gz); m.phase = 'fly'; m.t = 0;
    }
  } else if (m.phase === 'fly') {
    const k = Math.min(1, m.t / 0.55); matchG.position.lerpVectors(m.from, m.to, k); matchG.position.y += Math.sin(Math.PI * k) * 0.7; matchG.rotation.z = k * 9;
    if (k >= 1) { if (m.hit) { matchG.visible = false; match = null; tryIgnite(); } else { m.phase = 'ground'; m.t = 0; matchG.rotation.set(0, 0, 1.45); } }
  } else {
    const q = 1 - m.t / 1.6; fl.scale.set(Math.max(0.01, q), Math.max(0.01, 1.9 * q), Math.max(0.01, q)); li.intensity = 4 * Math.max(0, q);
    if (q <= 0) { matchG.visible = false; match = null; hint('הגפרור כבה על החול. התקרבו אל המדורה וכוונו אל הזרדים', 4); }
  }
}
const dropGeo = new THREE.SphereGeometry(0.035, 8, 6), dropMat = new THREE.MeshStandardMaterial({ color: 0x7fd0ee, roughness: 0.1, emissive: 0x2a6a8a, emissiveIntensity: 0.6 });
function pourOnFire(o) {
  busy = true; snd('splash'); const from = o.position.clone(); from.y += 0.15;
  for (let i = 0; i < 8; i++) setTimeout(() => {
    const d = new THREE.Mesh(dropGeo, dropMat), to = V(rr(-0.2, 0.2), Hm(0, 0) + 0.2, rr(-0.2, 0.2)); scene.add(d);
    tween(0.45, k => { d.position.lerpVectors(from, to, k); d.position.y += Math.sin(Math.PI * k) * 0.5; }, () => scene.remove(d));
  }, i * 90);
  tween(1.1, k => { o.rotation.z = -1.2 * Math.sin(Math.PI * k); }, () => {
    busy = false; o.rotation.z = 0;
    if (fire.lit) { fire.lit = false; FX.steam = 1; snd('hiss'); say('המדורה כבתה', 'אפשר להדליק אותה שוב עם גפרור'); } else hint('המדורה כבר כבויה', 2.5);
  });
}
function fireTick(dt, t) {
  let total = 0, first = null;
  for (const w of woods) { const u = w.userData; if (u.placed && u.fuel > 0) { total += u.fuel; if (!first || (first.userData.thick && !u.thick)) first = w; } }
  if (fire.lit) {
    if (first) { first.userData.fuel -= dt; if (first.userData.fuel <= 0) first.visible = false; }
    if (total <= 0) { fire.lit = false; say('המדורה כבתה', 'הוסיפו זרדים וענפים, והדליקו אותה שוב'); }
  }
  const target = fire.lit ? Math.min(1, 0.4 + total / 500) : 0;
  fire.k += (target - fire.k) * Math.min(1, dt * (fire.lit ? 0.45 : 1.8)); FX.fireK = fire.k;
  const on = fire.k > 0.02, st = FX.steam > 0.02;
  fireG.visible = on || st; coals.visible = on; embPts.visible = on; for (const f of flames) f.visible = on;
  fireG.scale.setScalar(0.12 + 0.62 * (st ? Math.max(fire.k, 0.7) : fire.k)); fireLight.visible = fireFill.visible = on;
  // kettle and pot
  for (const id of ['kettle', 'pot']) {
    const o = gear[id], u = o.userData, hot = u.onFire && fire.lit && fire.k > 0.3 && u.full;
    if (hot && !u.done) {
      u.heat = (u.heat || 0) + dt;
      if (u.heat > (id === 'kettle' ? 18 : 30)) {
        u.done = true; snd('ok');
        if (id === 'kettle') say('המים רותחים!', 'הרימו את הקומקום ולחצו E כדי למזוג תה'); else say('הפויקה מוכנה!', 'עמדו ליד הסיר ולחצו E כדי לאכול');
      }
    }
    u.steam.visible = !!u.done || (hot && u.heat > 5); if (u.steam.visible) G.steamTick(u.steam, t);
  }
}
const FIRE_SLOT = { kettle: [-0.52, 0.2, 0.34], pot: [0.44, 0.2, -0.38] };
function placeOnFire(o) {
  const u = o.userData, s = FIRE_SLOT[u.id]; carried.length = 0; u.onFire = true; snd('tok');
  o.rotation.set(0, Math.atan2(s[0], s[2]), 0); moveTo(o, V(s[0], Hm(0, 0) + s[1], s[2]), 0.3, 0.25);
  if (!u.full) hint(u.id === 'kettle' ? 'הקומקום ריק – צריך למלא אותו במים קודם' : 'הסיר ריק – שימו בו ירקות מהצידנית (E ליד הצידנית)', 4.5);
  else if (!fire.lit) hint('המדורה כבויה – צריך להדליק אותה', 3.5);
  else hint(u.id === 'kettle' ? 'הקומקום על האש. עוד מעט המים ירתחו' : 'הפויקה מתבשלת. E ליד הסיר מערבב ומזרז', 4);
}
const nearWater = () => POOLS.some(q => Math.hypot(player.position.x - q.x, player.position.z - q.z) < q.r + 1.2);
function fillKettle() { const u = gear.kettle.userData; u.full = true; u.heat = 0; u.done = false; snd('splash'); say('הקומקום מלא במים', 'הניחו אותו על המדורה: רווח ליד האש'); }
function giveMarsh(stick) {
  const m = G.makeMarsh(); m.position.y = stick.userData.len - 0.03; stick.add(m); stick.userData.marsh = { roast: 0, mesh: m };
  snd('pop'); hint(fire.lit ? 'מרשמלו על המקל! החזיקו אותו ליד המדורה' : 'מרשמלו על המקל! עכשיו צריך מדורה דולקת', 4);
}
const WHITE = new THREE.Color(0xfff1dc), GOLD = new THREE.Color(0xd49a3e), BURNT = new THREE.Color(0x1e120c);
function roastTick(dt) {
  const c = carried[0], m = c && c.userData.marsh; if (!m || !fire.lit || fire.k < 0.3 || fireDist() > 2.4) return;
  const r0 = m.roast; m.roast = Math.min(1.2, r0 + dt / 12); const r = m.roast;
  if (r < 0.5) m.mesh.material.color.lerpColors(WHITE, GOLD, r / 0.5); else m.mesh.material.color.lerpColors(GOLD, BURNT, Math.min(1, (r - 0.5) / 0.5));
  if (r0 < 0.42 && r >= 0.42) { snd('ok'); hint('זהוב ומושלם! לחצו E כדי לאכול, לפני שיישרף', 5); }
  if (r0 < 1 && r >= 1) { snd('bad'); hint('אוי, המרשמלו נשרף... אפשר עדיין לאכול (E)', 4); }
}
function eatMarsh(o) {
  const r = o.userData.marsh.roast; clearMarsh(o); hop = 1; snd('eat');
  if (r < 0.25) say('מרשמלו רך ולבן', 'טעים! אבל צלוי על האש הוא עוד יותר טוב');
  else if (r < 0.8) say('זהוב, חם ונמס – מושלם!', 'עוד אחד?');
  else say('שרוף לגמרי... אבל עדיין מתוק', 'בפעם הבאה מוציאים קצת קודם');
}
const torchFx = new THREE.Group();
{
  const fl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.1, 0.5), fog: false })); fl.scale.set(1, 1.8, 1);
  const li = new THREE.PointLight(0xff9a40, 7, 14, 2); li.position.y = 0.1; torchFx.add(fl, li); torchFx.visible = false; scene.add(torchFx);
}

// ---------- space: pick up and put down ----------
function act() {
  if (!started || busy || Hunt.isOpen() || binoc) return;
  const p = player.position, c = carried[0], yaw = player.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw);
  if (onPlat) { const q = POOLS[0]; jumpT = { t: 0, from: p.clone(), to: V(q.x - 0.5, q.level - 0.6 * KIDS[cur].scale, q.z) }; busy = true; goal = null; snd('pop'); return; }
  if (!c) {
    const o = nearestTakeable(q => q.userData.kind !== 'stone') || nearestTakeable();
    if (o) { takeObj(o); return; }
    if (step === 'open' && dist(bag) < 2.4) { hint('החזיקו את E לחוץ כדי לפתוח את הרוכסן', 3); return; }
    if (!S.trunkOpen && nearTrunk()) { hint("הבגאז' סגור – לחצו E כדי לפתוח אותו", 3); return; }
    if (step === 'pegs' && hammer.visible && distTo(hammer) < 1.25) { snd('bad'); hint('קודם מניחים את כל היתדות על הטבעות, ורק אז מרימים את הפטיש', 4); return; }
    for (const st of stones) if (st.userData.big && Math.hypot(st.position.x - p.x, st.position.z - p.z) < st.userData.rad + 0.75) { snd('bad'); hint('הסלע הזה כבד מדי, אי אפשר להרים אותו', 3); return; }
    for (const t of TREES) if (Math.hypot(p.x - t[0], p.z - t[1]) < 1.6 + t[2]) { snd('bad'); hint('לא שוברים ענפים מעץ חי – מחפשים ענפים יבשים על הקרקע', 4); return; }
    return;
  }
  const u = c.userData, k = u.kind;
  if (plain(c) && carried.length < 5) { const o = nearestTakeable(plain); if (o) { takeObj(o); return; } }
  if (S.trunkOpen && nearTrunk() && u.home && (k !== 'bag' || step === 'bag')) {
    carried.length = 0; if (u.id === 'mat') G.setMat(c, false); stow(c); c.visible = true; snd('tok'); hint("חזר לבגאז'", 2); return;
  }
  if (k === 'bag') { const x = p.x + fx * BAGF, z = p.z + fz * BAGF; carried.length = 0; bag.position.set(x, Hm(x, z) + u.rest, z); dropBag(); return; }
  if (k === 'stone') { dropStone(c); return; }
  if (k === 'wood') { dropWood(); return; }
  if (k === 'fabric') {
    if (Math.hypot(p.x - tent.position.x, p.z - tent.position.z) < 1.8) { carried.length = 0; c.position.copy(tent.position); dropPart(c); }
    else { snd('bad'); hint('עוד לא – הביאו את היריעה אל המלבן הצהוב', 3); }
    return;
  }
  if (k === 'pole' || k === 'peg') {
    const sp = nearestSpot(c, p.x, p.z);
    if (sp) { carried.length = 0; c.position.set(sp.pos.x, sp.pos.y, sp.pos.z); dropPart(c); }
    else { snd('bad'); hint('כמעט! עמדו בדיוק על הטבעת, עד שהיא נצבעת ירוק', 3.5); }
    return;
  }
  if (k === 'hammer') { if (!tapNear()) { hammer.rotation.set(0, yaw, Math.PI / 2); carried.length = 0; rest(hammer, p.x + fx * 0.45, p.z + fz * 0.45); snd('tok'); hint('הנחתם את הפטיש. כדי להקיש, עמדו ממש ליד יתד', 3.5); } return; }
  if (k === 'matchbox') { if (fireDist() < 3.4 && facingFire() > 0.5) strikeMatch(); else putDown(c); return; }
  if (k === 'gear') {
    if ((u.id === 'kettle' || u.id === 'pot') && fireDist() < 2.4) { placeOnFire(c); return; }
    if (u.id === 'mat') {
      if (fireDist() < 3.6) { snd('bad'); hint('לא פורשים מחצלת על המדורה – התרחקו קצת', 3); return; }
      G.setMat(c, true); putDown(c, 1.25); hint('המחצלת פרושה', 2); return; }
    putDown(c);
  }
}
function tapNear() {
  if (hammerBusy) return true;
  let best = null, bd = 1.0; const p = player.position;
  for (const q of pegParts) if (q.userData.placed && q.userData.taps < 3) { const d = Math.hypot(q.position.x - p.x, q.position.z - p.z); if (d < bd) { bd = d; best = q; } }
  if (best) tapPeg(best); return !!best;
}

// ---------- E: use ----------
function use() {
  if (!started || busy || Hunt.isOpen() || binoc) return;
  const c = carried[0], u = c && c.userData, k = u && u.kind, cooler = gear.cooler, cu = cooler.userData;
  const nearCooler = cooler.visible && !carried.includes(cooler) && dist(cooler) < 1.7 && (!cu.inTrunk || S.trunkOpen);
  if (c === matchbox) { strikeMatch(); return; }
  if (c === hammer) { if (!tapNear()) hint('עמדו ממש ליד יתד כדי להקיש', 3); return; }
  if (u && u.marsh) { eatMarsh(c); return; }
  if (k === 'gear' && u.id === 'jerry') {
    if (fireDist() < 2.7) pourOnFire(c);
    else if (dist(gear.kettle) < 1.9 && gear.kettle.visible) fillKettle();
    else hint("עם הג'ריקן אפשר למלא את הקומקום (E לידו) או לכבות את המדורה (E לידה)", 4.5);
    return;
  }
  if (k === 'gear' && u.id === 'kettle') {
    if (u.done) { u.full = false; u.done = false; u.heat = 0; hop = 1; snd('eat'); say('תה מדברי חם ומתוק!', 'שותים לאט – הוא חם'); }
    else if (!u.full && ((gear.jerry.visible && dist(gear.jerry) < 2.3) || nearWater())) fillKettle();
    else hint(u.full ? 'הקומקום מלא. הניחו אותו על המדורה (רווח ליד האש) וחכו שהמים ירתחו' : "הקומקום ריק. מלאו אותו ליד הג'ריקן, בגב או במעיין", 4.5);
    return;
  }
  if (nearCooler) {
    if (!cu.open) { cu.open = true; snd('tok'); tween(0.4, q => { cu.lid.rotation.x = -1.9 * q; }); hint('הצידנית פתוחה: יש בה מרשמלו וירקות לפויקה', 4); return; }
    if (c && plain(c) && carried.length === 1) { giveMarsh(c); return; }
    if (k === 'gear' && u.id === 'pot') { u.full = true; u.heat = 0; u.done = false; u.veg.visible = true; u.lid.visible = u.knob.visible = false; snd('pop'); say('ירקות בסיר!', 'הניחו את הסיר על המדורה: רווח ליד האש'); return; }
    if (!c) { hop = 1; snd('eat'); say('מרשמלו ישר מהשקית!', 'על מקל מעל המדורה הוא טעים עוד יותר – הביאו זרד דק ולחצו כאן E'); return; }
    hint('כדי לצלות מרשמלו צריך זרד דק אחד ביד', 3.5); return;
  }
  if (nearTrunk()) { toggleTrunk(); return; }
  const pot = gear.pot, pu = pot.userData;
  if (!c && pu.onFire && fireDist() < 2.7) {
    if (pu.done) { pu.full = false; pu.done = false; pu.heat = 0; pu.veg.visible = false; pu.lid.visible = pu.knob.visible = true; hop = 1; snd('eat'); say('פויקה מעולה!', 'ארוחת מדבר אמיתית'); }
    else if (pu.full && fire.lit) { pu.heat += 4; snd('tok'); hint('מערבבים... עוד קצת', 2.5); }
    else hint(pu.full ? 'המדורה כבויה – הפויקה לא מתבשלת' : 'הסיר ריק – שימו בו ירקות מהצידנית', 3.5);
    return;
  }
  if (Hunt.use() || Life.use()) return;
  if (step === 'open' && dist(bag) < 2.4) return;
  if (step === 'done' && !c && dist(tent) < 3.2) return;
  hint('אין כאן במה להשתמש. E פועל ליד הרכב, הצידנית, המדורה, הגמל או תיבת מטמון', 3.5);
}

// ---------- keys ----------
const KEYMAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
addEventListener('keydown', e => {
  const k = KEYMAP[e.code]; if (k) { keys[k] = true; e.preventDefault(); return; }
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { keys.space = true; act(); } return; }
  if (e.repeat || !started) return;
  if (e.code === 'KeyE') { keys.e = true; use(); }
  else if (e.code === 'KeyM' || (e.code === 'Escape' && Hunt.isOpen())) Hunt.toggleMap();
  else if (e.code === 'KeyF') { if (S.inv.flash) { S.flashOn = !S.flashOn; flash.intensity = S.flashOn ? 120 : 0; lens.visible = S.flashOn; snd('tok'); } else hint("אין לכם פנס. הוא מחכה בבגאז' של הרכב", 3); }
  else if (e.code === 'KeyK' && S.inv.kite) { S.kiteOn = !S.kiteOn; kite.visible = kiteLine.visible = S.kiteOn; snd('pop'); }
  else if (e.code === 'KeyB' && S.inv.binoc && !busy) { binoc = true; goal = null; camera.fov = 13; camera.updateProjectionMatrix(); kidMeshes[cur].visible = false; }
});
addEventListener('keyup', e => {
  const k = KEYMAP[e.code]; if (k) keys[k] = false;
  if (e.code === 'Space') keys.space = false; if (e.code === 'KeyE') keys.e = false;
  if (e.code === 'KeyB' && binoc) { binoc = false; kidMeshes[cur].visible = true; C.resize(); snapCam(); }
});
const flash = new THREE.SpotLight(0xfff0cc, 0, 34, 0.42, 0.6, 1.3); scene.add(flash, flash.target);
const lens = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.6, 3.6), fog: false })); lens.visible = false; scene.add(lens);
const kite = G.makeKite(); kite.visible = false; scene.add(kite);
const kiteLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 1, 0)]), new THREE.LineBasicMaterial({ color: 0xffffff })); kiteLine.visible = false; kiteLine.frustumCulled = false; scene.add(kiteLine);

function collide(p) {
  const push = (cx, cz, r) => { const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz); if (d < r) { const q = d > 1e-4 ? r / d : 1; p.x = cx + (d > 1e-4 ? dx * q : r); p.z = cz + dz * q; } };
  for (const st of stones) if (st.userData.big) push(st.position.x, st.position.z, st.userData.rad * 0.85 + 0.22);
  for (const s of solids) push(s.x, s.z, s.r + 0.2);
  for (const s of Life.blockers()) push(s.x, s.z, s.r);
  if (tent.visible) push(tent.position.x, tent.position.z, step === 'poles' || step === 'pegs' ? 1.0 : 1.45);
  if (ringCount() || nTw || nTh) push(0, 0, 1.0);
  const r = Math.hypot(p.x, p.z); if (r > 46) { p.x *= 46 / r; p.z *= 46 / r; }
}
const BAGF = 2.0;
function playerTick(dt, t) {
  const p = player.position, kid = kidMeshes[cur], u = kid.userData, sc = KIDS[cur].scale;
  let dx = 0, dz = 0, dgo = 0;
  if (jumpT) {
    jumpT.t += dt / 0.95; const k = Math.min(1, jumpT.t);
    p.lerpVectors(jumpT.from, jumpT.to, k); p.y += Math.sin(Math.PI * k) * 1.4; kid.rotation.x = k * Math.PI * 2;
    if (k >= 1) { kid.rotation.x = 0; baseY = jumpT.to.y; jumpT = null; busy = false; onPlat = false; snd('splash'); ripT = 1; say('ספלאאאש!', 'אפשר לטפס שוב על הסלע ולקפוץ'); }
  } else if (started && !busy && !Hunt.isOpen()) {
    const kx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), kz = (keys.u ? 1 : 0) - (keys.d ? 1 : 0);
    if (binoc) player.rotation.y -= kx * dt * 1.2;
    else if (kx || kz) {
      goal = null; camera.getWorldDirection(_tv); const fx = _tv.x, fz = _tv.z, n = Math.hypot(fx, fz) || 1;
      dx = fx / n * kz - fz / n * kx; dz = fz / n * kz + fx / n * kx; const m = Math.hypot(dx, dz); dx /= m; dz /= m; dgo = 1e9;
    } else if (goal) {
      dx = goal.x - p.x; dz = goal.z - p.z; dgo = Math.hypot(dx, dz);
      if (dgo <= goal.reach) { goal = null; dx = dz = 0; } else { dx /= dgo; dz /= dgo; }
    }
  }
  const moving = dx || dz;
  if (moving) {
    if (goal && avoid > 0) { avoid -= dt; const c = Math.cos(1.3), sn = Math.sin(1.3) * avoidSide, ax = dx * c - dz * sn; dz = dx * sn + dz * c; dx = ax; }
    const ox = p.x, oz = p.z, stepLen = Math.min((swimming ? 1.7 : 3.4) * dt, dgo);
    p.x += dx * stepLen; p.z += dz * stepLen; collide(p);
    const made = Math.hypot(p.x - ox, p.z - oz);
    stuck = made < stepLen * 0.25 ? stuck + dt : 0;
    if (goal && stuck > 0.04 && avoid <= 0) { if (clockT - avoidAt < 1.2) { avoidN++; if (avoidN % 2 === 0) avoidSide = -avoidSide; } else avoidN = 0; avoid = 0.4 + 0.25 * Math.min(avoidN, 5); avoidAt = clockT + avoid; stuck = 0; }
    if (goal && (goalAge += dt) > 25) goal = null;
    let da = Math.atan2(dx, dz) - player.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
    player.rotation.y += da * Math.min(1, dt * 12); walkPhase += dt * 11;
  }
  if (!moving && started && !jumpT) collide(p);
  moveAmt += ((moving ? 1 : 0) - moveAmt) * Math.min(1, dt * 10);
  hop = Math.max(0, hop - dt * 2.6);
  if (!jumpT) {
    let ground = Hm(p.x, p.z), water = null;
    for (const q of POOLS) if (Math.hypot(p.x - q.x, p.z - q.z) < q.r + 0.8) water = q;
    const was = onPlat; onPlat = Math.hypot(p.x - PLATFORM.x, p.z - PLATFORM.z) < PLATFORM.r;
    if (onPlat) { ground = PLATFORM.top; if (!was) { hop = 1; hint('אתם על סלע הקפיצה! רווח – קפיצה למים', 5); } }
    const wet = !onPlat && !!water && ground < water.level - 0.06; swimming = wet && ground < water.level - 0.5 * sc;
    if (wet && !inWater) { snd('splash'); hint(water.name === 'gev' ? 'המים בגב קרירים! אפשר לשחות' : 'מעיין הנווה – מים רדודים ונעימים', 3.5); }
    inWater = wet;
    baseY += ((swimming ? water.level - 0.6 * sc : ground) - baseY) * Math.min(1, dt * 12);
    p.y = baseY + (swimming ? Math.sin(t * 2.4) * 0.03 : Math.abs(Math.sin(walkPhase)) * 0.03 * moveAmt) + Math.sin(hop * Math.PI) * 0.28;
    kid.rotation.x += ((swimming ? 0.5 : 0) - kid.rotation.x) * Math.min(1, dt * 8);
    ripT = wet ? (ripT + dt * 0.9) % 1 : Math.max(0, ripT - dt);
    ripple.material.opacity = wet ? (1 - ripT) * 0.7 : 0;
    if (wet) { ripple.position.set(p.x, water.level + 0.02, p.z); ripple.scale.setScalar(1 + ripT * 3); }
  }
  const a = Math.sin(walkPhase) * 0.75 * moveAmt, front = (carried.length && carried[0] !== bag) || !!match;
  u.legs[0].rotation.x = a; u.legs[1].rotation.x = -a;
  if (swimming) { u.arms[0].rotation.x = -1.6 + Math.sin(t * 5) * 0.8; u.arms[1].rotation.x = -1.6 - Math.sin(t * 5) * 0.8; }
  else { u.arms[0].rotation.x = front ? -1.25 : -a * 0.8; u.arms[1].rotation.x = front ? -1.25 : a * 0.8; }
  u.head.rotation.z = Math.sin(t * 1.3) * 0.04;
  // what the kid is carrying
  const yaw = player.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw);
  let torch = null;
  carried.forEach((o, i) => {
    const ud = o.userData, k = ud.kind, hx = p.x + fx * 0.3, hz = p.z + fz * 0.3;
    if (k === 'bag') { o.position.set(p.x - fx * 0.2, p.y + 0.62 * sc, p.z - fz * 0.2); o.rotation.y = yaw; }
    else if (k === 'pole') { o.rotation.set(-Math.PI / 2, 0, 0); o.position.set(hx, p.y + 0.92, hz); }
    else if (k === 'hammer') { if (!hammerBusy) { o.position.set(hx, p.y + 0.56 * sc, hz); o.rotation.set(0, yaw + Math.PI / 2, -0.5); } }
    else if (k === 'wood' && (ud.marsh || ud.burning > 0)) {
      _tq.set(fx * 0.85, ud.marsh ? 0.2 : 0.8, fz * 0.85).normalize(); o.quaternion.setFromUnitVectors(UP, _tq); o.position.set(p.x + fx * 0.26, p.y + 0.56 * sc, p.z + fz * 0.26);
      if (ud.burning > 0) torch = o;
    } else if (k === 'wood') {
      const rt = _tq.set(fz, 0, -fx), hl = ud.len / 2, h = p.y + 0.5 * sc + i * 0.035, f = 0.3 + (i % 2) * 0.05;
      o.quaternion.setFromUnitVectors(UP, rt); o.position.set(p.x + fx * f - rt.x * hl, h, p.z + fz * f - rt.z * hl);
    } else { o.position.set(hx, p.y + 0.48 * sc + ud.rest * 0.5, hz); if (k !== 'stone') o.rotation.y = yaw; }
  });
  torchFx.visible = !!torch;
  if (torch) {
    const ud = torch.userData; ud.burning -= dt; _tv.set(0, 1, 0).applyQuaternion(torch.quaternion);
    torchFx.position.copy(torch.position).addScaledVector(_tv, ud.len); torchFx.children[0].scale.set(1, 1.6 + 0.4 * Math.sin(t * 25), 1);
    if (ud.burning <= 0) { ud.burning = 0; hint('המקל כבה', 2.5); }
  }
  const c0 = carried[0]; hammerHeld = c0 === hammer; snapPos = null;
  if (c0 && (c0.userData.kind === 'pole' || c0.userData.kind === 'peg')) {
    const sp = nearestSpot(c0, p.x, p.z); snapPos = sp ? sp.pos : null;
    c0.userData.mat.emissive.setHex(sp ? 0x22ff55 : 0x000000); c0.userData.mat.emissiveIntensity = 0.9;
  }
  if (c0 === bag && step === 'bag' && !(S.trunkOpen && nearTrunk())) {
    const x = p.x + fx * BAGF, z = p.z + fz * BAGF, c = checkSpot(x, z), key = c.ok ? 'ok' : c.reason;
    foot.visible = true; setFoot(x, z); footMat.opacity = 0.34; footMat.color.set(c.ok ? 0x3dff7a : 0xff4433); glowStones(c.inside);
    if (key !== spotKey) { spotKey = key; hint(c.ok ? 'מקום מצוין! לחצו רווח כדי להניח כאן את התיק' : MSG[c.reason], 30); }
  } else if (step === 'bag' && foot.visible) { foot.visible = false; glowStones([]); spotKey = ''; }
  if (step === 'open' && (keys.e || keys.space) && !carried.length && dist(bag) <= 2.4) {
    const nt = Math.min(ZIP, zipT + dt * 0.5); if (Math.floor(nt * 12) !== Math.floor(zipT * 12)) snd('zip');
    setZip(nt); if (nt >= ZIP - 0.003) openBag();
  }
  if (step === 'done' && keys.e && !carried.length && !busy && dist(tent) < 3.2) {
    foldT += dt; hint(`מקפלים את האוהל... ${Math.min(100, Math.round(foldT / 1.6 * 100))}%`, 0.6); if (foldT >= 1.6) { foldT = 0; foldTent(); }
  } else foldT = 0;
  roastTick(dt); matchTick(dt);
  if (S.flashOn) {
    flash.position.set(p.x + fx * 0.25, p.y + 0.66 * sc, p.z + fz * 0.25); flash.target.position.set(p.x + fx * 9, p.y + 0.1, p.z + fz * 9);
    lens.position.set(p.x + fx * 0.22 - fz * 0.16, p.y + 0.5 * sc, p.z + fz * 0.22 + fx * 0.16);
  }
  if (S.kiteOn) {
    kite.position.set(p.x - fx * 2.4 + Math.sin(t * 0.9) * 0.6, p.y + 3.6 + Math.sin(t * 1.4) * 0.3, p.z - fz * 2.4 + Math.cos(t * 0.7) * 0.6); kite.rotation.set(-0.5, yaw, Math.sin(t * 1.2) * 0.25);
    const g = kiteLine.geometry.attributes.position; g.setXYZ(0, p.x + fx * 0.2, p.y + 0.6 * sc, p.z + fz * 0.2); g.setXYZ(1, kite.position.x, kite.position.y - 0.4, kite.position.z); g.needsUpdate = true;
  }
  // camera
  if (binoc) { camera.position.set(p.x, p.y + 0.98 * sc, p.z); controls.target.set(p.x + fx * 14, p.y + 0.7, p.z + fz * 14); lastP.copy(p); }
  else { _tv.subVectors(p, lastP); _tv.y *= 0.5; camera.position.add(_tv); controls.target.add(_tv); lastP.copy(p); }
  if (goMark.material.opacity > 0) goMark.material.opacity = Math.max(0, goMark.material.opacity - dt * 1.2);
}

// ---------- pointer: click the ground to walk ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), el = renderer.domElement;
function groundPoint(e) {
  const r = el.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
  const o = ray.ray.origin, d = ray.ray.direction; let prev = 0;
  for (let t = 0.3; t < 120; t += 0.25) {
    if (o.y + d.y * t < Hm(o.x + d.x * t, o.z + d.z * t)) {
      let a = prev, b = t;
      for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (o.y + d.y * m < Hm(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; }
      return { x: o.x + d.x * b, z: o.z + d.z * b };
    }
    prev = t;
  }
  return null;
}
el.addEventListener('pointerdown', e => { if (started && !binoc) downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; });
addEventListener('pointerup', e => {
  const dn = downAt; downAt = null;
  if (!started || busy || !dn || window.__noClick || Math.hypot(e.clientX - dn.x, e.clientY - dn.y) >= 8 || performance.now() - dn.t >= 450) return;
  const p = groundPoint(e); if (!p) return;
  const r = Math.hypot(p.x, p.z); if (r > 46) { p.x *= 46 / r; p.z *= 46 / r; }
  goal = { type: 'walk', x: p.x, z: p.z, reach: 0.12 }; goalAge = 0;
  goMark.position.set(p.x, Hm(p.x, p.z) + 0.06, p.z); goMark.material.opacity = 0.9;
});

// ---------- what to do next ----------
const IDEAS = ['צלו מרשמלו: זרד דק + E ליד הצידנית, ואז ליד האש', "הכינו תה: מלאו את הקומקום מהג'ריקן והניחו על האש", 'חפשו מטמון: מקש M פותח את המפה', "בנו רוג'ום: אבן על אבן", 'לכו אל הגב, טפסו על הסלע וקפצו למים',
  'בקרו את הגמל בנווה המדבר', 'קחו פנס (F) וצאו לטיול לילה', 'הכינו פויקה: ירקות מהצידנית, והסיר על האש'];
function suggest() {
  if (!S.tentOnce) {
    if (bag.userData.inTrunk) return S.trunkOpen ? ["הוציאו את תיק האוהל מהבגאז'", 'רווח מרים ומניח. אפשר להביא למחנה גם מחצלת, צידנית, סיר וקומקום'] : ["פתחו את הבגאז' של הרכב", 'עמדו מאחורי הרכב ולחצו E'];
    if (step === 'bag') return ['מצאו לאוהל מקום שטוח ונקי מאבנים', carried[0] === bag ? 'כשהמלבן ירוק – רווח מניח את התיק' : 'הרימו את תיק האוהל ברווח'];
    if (step === 'open' || step === 'busy') return ['פתחו את הרוכסן של התיק', 'עמדו ליד התיק והחזיקו את E לחוץ'];
    if (step === 'fabric') return ['הביאו את היריעה אל המלבן הצהוב', 'רווח מרים, ורווח נוסף מניח'];
    if (step === 'poles') return ['הציבו את המוטות בשני קצות האוהל', 'הרימו מוט, עמדו בדיוק על טבעת עד שהיא ירוקה, ולחצו רווח'];
    if (step === 'pegs') return ['תקעו יתד בכל פינה של האוהל', 'הניחו יתד על כל טבעת. אחר כך הרימו את הפטיש והקישו 3 פעמים על כל יתד'];
  }
  if (!S.everLit) {
    if (ringCount() < RING_N) return ['אספו 8 אבנים למעגל המדורה', `${ringCount()} מתוך ${RING_N} · רווח עם אבן ביד, ליד מרכז המחנה`];
    const tw = fuelCount(false), th = fuelCount(true);
    if (tw < TWIGS || th < THICK) return ['אספו זרדים וענפים למדורה', `זרדים: ${Math.min(tw, TWIGS)} מתוך ${TWIGS} · ענפים עבים: ${Math.min(th, THICK)} מתוך ${THICK}`];
    return ['הדליקו את המדורה', "קחו את קופסת הגפרורים מהבגאז', עמדו מול הזרדים ולחצו E"];
  }
  return ['המדבר שלכם!', IDEAS[Math.floor(clockT / 10) % IDEAS.length]];
}
function gameTick(dt, t) {
  clockT += dt;
  playerTick(dt, t);
  for (let i = tweens.length - 1; i >= 0; i--) {
    const w = tweens[i]; w.t += dt; const k = Math.min(1, w.t / w.dur);
    w.fn(k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
    if (k >= 1) { tweens.splice(i, 1); if (w.done) w.done(); }
  }
  if (bannerT > 0) bannerT -= dt; if (hintTimer > 0) hintTimer -= dt;
  if (bannerT <= 0) { const s = suggest(); hudMain.textContent = s[0]; if (hintTimer <= 0) hudSub.textContent = s[1]; }
  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  for (const s of stones) if (s.userData.glow) s.material.emissiveIntensity = 0.35 + 0.5 * pulse;
  fireTick(dt, t);
  // markers
  let target = null; const spots = [], c0 = carried[0];
  if (!S.tentOnce) {
    if (bag.userData.inTrunk) target = S.trunkOpen ? bag : trunkPt;
    else if (step === 'bag' || step === 'open') target = bag;
    else if (step === 'fabric') target = fabricPart;
    else if (step === 'poles') target = poleParts.find(q => !q.userData.placed) || null;
    else if (step === 'pegs') { const waiting = pegParts.find(q => q.userData.placed && q.userData.taps < 3); target = waiting ? (hammerHeld ? waiting : hammer) : (pegParts.find(q => !q.userData.placed) || null); }
  }
  if (step === 'poles') for (const e of ['F', 'B']) if (!ends[e].used) spots.push(tentPoint(0, ends[e].z, 0.07));
  if (step === 'pegs') for (const c of corners) if (!c.peg) spots.push(tentPoint(c.lx, c.lz, 0.07));
  if (c0 && c0.userData.kind === 'stone' && ringCount() < RING_N) { target = fireSpot; if (fireDist() < 6) for (const q of ringSlots) if (!q.stone) spots.push(V(q.x, Hm(q.x, q.z) + 0.07, q.z)); }
  if (c0 && c0.userData.kind === 'wood' && !S.everLit) target = fireSpot;
  arrow.visible = started && !!target && !carried.includes(target);
  if (arrow.visible) { const tp = step === 'open' && target === bag ? zipPull.getWorldPosition(_tv) : target.position; arrow.position.set(tp.x, tp.y + (step === 'open' ? 0.3 : 0.62) + 0.09 * Math.sin(t * 4.5), tp.z); }
  rings.forEach((r, i) => {
    r.visible = i < spots.length;
    if (r.visible) {
      r.position.copy(spots[i]); r.scale.setScalar(0.85 + 0.2 * pulse);
      if (snapPos && Math.hypot(r.position.x - snapPos.x, r.position.z - snapPos.z) < 0.05) r.material.color.setRGB(0.3, 2.6, 0.7); else r.material.color.setRGB(2.6, 1.8, 0.3);
    }
  });
  Life.tick(dt, t); Hunt.tick(dt, t);
  hooks.focus.copy(player.position);
}
const ctx = { player, say, hint, snd, tween, S, updateLegend, stones, flashOn: () => S.flashOn,
  hopBack() { const yaw = player.rotation.y; hop = 1; goal = null; player.position.x -= Math.sin(yaw) * 0.9; player.position.z -= Math.cos(yaw) * 0.9; } };
Life.init(ctx); Hunt.init(ctx);
hooks.tick = gameTick;
window.__dbg = { C, S, fire, gear, items, act, use, keys, matchbox, player, carried, chooseKid, woods, stones, bag, tent, camera, fabricPart, poleParts, pegParts, corners, hammer, ringSlots, checkSpot, tentPoint, Hm, CAR, trunkPt, Life, Hunt, env, FX,
  get goal() { return goal; }, set goal(v) { goal = v; goalAge = 0; }, get step() { return step; }, get swimming() { return swimming; }, get onPlat() { return onPlat; }, get inWater() { return inWater; }, get match() { return match; },
  api: { addToFire, ignite, toggleTrunk, foldTent, dropPart, tapPeg, openBag, fuelCount, ringCount, suggest, ringPlace } };
C.start();
