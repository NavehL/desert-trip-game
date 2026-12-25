// Game rules: the kid, the tent, the campfire, the gear and everything you can do in the desert.
import { VOICE } from './voice.js';
import * as C from './core.js';
import * as G from './gear.js';
import * as Life from './life.js';
import * as Hunt from './hunt.js';
import * as Flora from './flora.js';
import * as Guide from './guide.js';
import * as Peak from './peak.js';
import { tt, initTouch, compactFigure } from './touch.js';
import * as Quest from './quest.js';
const { GEV, OASIS, smooth: smoothC } = C;
const { THREE, scene, camera, controls, renderer, Hm, V, cyl, rr, rnd, fbm, smooth, UP, rockGeos, rockMat, grainBump, barkTex, plankTex, fireG, coals, flames, fireLight, fireFill, env, hooks, solids, POOLS, PLATFORM, TREES } = C;
const FX = C.fx, _tv = new THREE.Vector3(), _tq = new THREE.Vector3();
const CAR = { x: 8.2, z: 8.6, yaw: Math.atan2(8.2, 8.6) };
const S = { trunkOpen: false, everLit: false, tentOnce: false, flashOn: false, kiteOn: false, drawing: false, gems: 0, fedOnce: false, stars: 0, done: {}, maps: 0, rideOK: false, flies: false, inv: { flash: true, map: false, kite: false, binoc: true, food: false, harmonica: false } };   // the torch and the binoculars are always in the kid's backpack
const hudMain = document.getElementById('main'), hudSub = document.getElementById('sub'), hintEl = document.getElementById('hint');
let platLvl = -1, flashLift = 0;
let gliding = null, lookK = 0, lookApplied = 1, tiltApplied = 0, special = null, FIRE = null, fireWhy = null, occK = 0, camY = 0, turnV = 0, idleT = 0, ideaI = 0;
const saidOnce = new Set(), spots = [];
let step = 'bag', hintTimer = 0, bannerT = 0, snapPos = null, riding = false, focus = 'tent', away = false, awayT = 0;
let voiceOn = true, lastSpoken = '', heVoice = null, sugKey = '', sugT = 0, voiceQ = [], voiceA = null, voiceCur = null, voicePend = null;
const saidAt = new Map();
const voiceLog = [];
const pickVoice = () => { heVoice = speechSynthesis.getVoices().find(q => /^(he|iw)/i.test(q.lang)) || null; };
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
// Hebrew narration: recorded clips (audio/vNNN.mp3). A sentence with no clip is shown on screen only, so there is one voice throughout.
const clipOf = t => { t = t.replace(/^\d+ מתוך \d+ · /, ''); if (t.startsWith('זרדים:')) t = 'צריך עשרה זרדים דקים ושמונה ענפים עבים'; return VOICE[t]; };
// tablets only let a sound start from a tap, so there one player is unlocked by the first tap and reused for every clip
const sharedA = C.LITE ? new Audio() : null;
// Safari on an iPad accepts the unlocking only inside a real finger gesture (the end of a touch, or a click), and may refuse the first try:
// so every tap tries again until one play() really starts, and only then the listeners are removed. The sound effects are woken the same way.
let voiceOpen = false, trying = false;
if (sharedA) {
  const EV = ['touchend', 'click', 'pointerup'];
  const unlock = () => {
    try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state !== 'running') AC.resume(); } catch (_) { /* no effects */ }
    if (voiceOpen || voiceA || trying) return;
    trying = true; sharedA.muted = true; sharedA.src = 'audio/v001.mp3';
    const pr = sharedA.play();
    if (pr && pr.then) pr.then(() => { trying = false; voiceOpen = true; if (!voiceA) sharedA.pause(); sharedA.muted = false; for (const n of EV) removeEventListener(n, unlock, true); }, () => { trying = false; sharedA.muted = false; }); else trying = false;
  };
  for (const n of EV) addEventListener(n, unlock, true);
}
function stopVoice() {
  voiceQ.length = 0; voiceCur = voicePend = null; if (voiceA) { voiceA.onended = voiceA.onerror = null; voiceA.pause(); voiceA = null; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
function playNext() {
  const part = voiceQ.shift();
  if (part === undefined) { voiceCur = null; const n = voicePend; voicePend = null; if (n && (n.kind === 'act' || n.sk === sugKey)) startVoice(n); return; }
  const id = clipOf(part);
  if (id === undefined) {
    voiceLog.push('none:' + part); playNext(); return;
  }
  voiceLog.push(id); const src = 'audio/v' + String(id).padStart(3, '0') + '.mp3', a = voiceA = sharedA || new Audio(src); if (sharedA) a.src = src;
  const next = () => { if (voiceA === a) { voiceA = null; playNext(); } };
  a.onended = a.onerror = next; a.play().catch(next);
}
function startVoice(n) { voiceCur = n; lastSpoken = n.key; saidAt.set(n.key, performance.now()); voiceQ = n.parts.slice(); playNext(); }
// kind 'act': a reaction to something the kid did, always said. kind 'sug': a general suggestion, said only if still true when its turn comes
// and not said in the last minute. Nothing is ever cut mid-sentence; while something plays only the latest newcomer waits.
function speak(parts, kind = 'act') {
  parts = (Array.isArray(parts) ? parts : [parts]).filter(Boolean).map(tt); if (!voiceOn || !parts.length) return;
  const key = parts.join('|').replace(/[0-9]+/g, ''), n = { parts, key, kind, sk: sugKey };
  if (kind === 'sug' && performance.now() - (saidAt.get(key) ?? -1e9) < 60000) return;
  if ((voiceCur && voiceCur.key === key) || (voicePend && voicePend.key === key)) return;
  if (!voiceCur) { startVoice(n); return; }
  if (kind === 'sug' && voicePend && voicePend.kind === 'act') return;
  voicePend = n; if (kind === 'act' && voiceCur.kind === 'sug') voiceQ.length = 0;   // a suggestion gives way after its current sentence
}
function say(main, sub = '') { main = tt(main); sub = tt(sub); hudMain.textContent = main; hudSub.textContent = sub; bannerT = 5.5; hintTimer = 0; speak([main, sub]); sugT = 6; }
function hint(sub, secs = 3) { hudSub.textContent = tt(sub); hintTimer = secs; }
const MSG = { tent: 'קרוב מדי לאוהל – התרחקו קצת', tree: 'קרוב מדי לעץ או לסלע – מדורה מדליקים במקום פתוח', far: 'רחוק מדי מהחניון – התקרבו קצת', slope: 'הקרקע כאן משופעת – חפשו מקום שטוח', stones: 'יש כאן אבנים – חפשו מקום נקי, או פנו אותן הצידה', boulder: 'יש כאן סלע או עץ – חפשו מקום פנוי',
  center: 'כאן תהיה המדורה – התרחקו קצת', car: 'קרוב מדי לרכב – התרחקו קצת' };
let AC;
function snd(type) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const c = { pop: [520, 900, .12, 'sine', .16], tok: [210, 90, .08, 'square', .13], bad: [230, 140, .22, 'triangle', .14], zip: [280, 1300, .32, 'sawtooth', .05], ok: [660, 990, .2, 'sine', .16],
      splash: [500, 90, .4, 'sawtooth', .07], hiss: [5000, 900, 1.0, 'sawtooth', .03], eat: [380, 620, .09, 'square', .07], grunt: [130, 70, .45, 'sawtooth', .1], shout: [320, 760, .35, 'sawtooth', .16] }[type];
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
  const yaw = Math.atan2(-cx, -cz), o = { x: 0, z: 0 };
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
  if (FIRE && Math.hypot(cx - FIRE.x, cz - FIRE.z) < 3.6) reason = 'center'; else if (Math.hypot(cx - CAR.x, cz - CAR.z) < 5) reason = 'car';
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
const fireFoot = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.9, 40), new THREE.MeshBasicMaterial({ color: 0x3dff7a, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, fog: false }));
fireFoot.rotation.x = -Math.PI / 2; fireFoot.visible = false; fireFoot.renderOrder = 2; scene.add(fireFoot);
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
  const g = new THREE.Group(), u = { swimHide: [] }, strap = KM(0xf4f4f0);
  const skin = KM(c.skin), shirt = KM(c.shirt), shorts = KM(c.shorts), shoe = KM(c.shoe, 0.6), sock = KM(0x1c1c1e), hair = KM(c.hair, 1), hat = KM(c.hat, 0.95);
  const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); if (mat === hat || mat === strap) u.swimHide.push(m); return m; };
  u.mats = { shirt, shorts, shoe, sock };
  u.legs = [-1, 1].map(s => {
    const p = new THREE.Group(); p.position.set(s * 0.068, 0.37, 0); g.add(p);
    add(p, new THREE.CylinderGeometry(0.066, 0.07, 0.13, 14), shorts, 0, -0.045, 0);
    if (c.stripe) u.swimHide.push(add(p, new THREE.BoxGeometry(0.012, 0.13, 0.05), KM(0xf2f2f2), s * 0.066, -0.045, 0));
    add(p, new THREE.CapsuleGeometry(0.04, 0.16, 4, 10), skin, 0, -0.17, 0);
    add(p, new THREE.CylinderGeometry(0.044, 0.044, 0.055, 12), sock, 0, -0.285, 0);
    const sh = add(p, new THREE.SphereGeometry(0.06, 14, 10), shoe, 0, -0.325, 0.028); sh.scale.set(1, 0.75, 1.6);
    if (c.sole) { const so = add(p, new THREE.CylinderGeometry(0.058, 0.058, 0.018, 14), KM(c.sole), 0, -0.36, 0.028); so.scale.set(1, 1, 1.6); u.swimHide.push(so); }
    return p;
  });
  add(g, new THREE.CylinderGeometry(0.128, 0.14, 0.15, 18), shorts, 0, 0.415, 0).scale.z = 0.8;
  add(g, new THREE.CapsuleGeometry(0.13, 0.15, 6, 18), shirt, 0, 0.6, 0).scale.z = 0.8;
  const pr = add(g, new THREE.CircleGeometry(0.062, 20), KM(c.print), 0, 0.615, 0.106); pr.castShadow = false; pr.scale.set(1, c.printTall || 1, 1); u.swimHide.push(pr);
  if (c.print2) { const p2 = add(g, new THREE.CircleGeometry(0.028, 16), KM(c.print2), 0, 0.625, 0.108); p2.castShadow = false; u.swimHide.push(p2); }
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
    brim.position.y = 0.083; brim.castShadow = true; head.add(brim); u.swimHide.push(brim);
    for (const s of [-1, 1]) { const st = add(head, new THREE.CylinderGeometry(0.005, 0.005, 0.27, 6), strap, s * 0.14, -0.1, 0.06); st.rotation.z = s * 0.22; st.castShadow = false; }
    add(head, new THREE.SphereGeometry(0.014, 8, 6), strap, 0, -0.225, 0.075);
  }
  if (C.LITE) compactFigure([head, ...u.arms], [shirt, shorts, shoe, sock], u.swimHide, [hat, strap]);   // fewer draws on a tablet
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
function addGear(id, o, home, rest, yawOff = 0, pick) {
  Object.assign(o.userData, { kind: 'gear', id, rest, home, yawOff }); scene.add(o); gear[id] = o; items.push(o); stow(o);
  if (pick) { PICK[id] = pick; TRUNK_ORDER.push(id); }
}
bag.userData.home = [0, 1.19, -1.05]; matchbox.userData.home = [-0.48, 1.36, -1.8];
addGear('mat', G.makeMat(), [0, 1.09, -1.42], 0.11);
addGear('cooler', G.makeCooler(), [-0.48, 1.11, -1.8], 0.13, Math.PI);
addGear('pot', G.makePot(), [-0.02, 1.13, -1.82], 0.15);
addGear('kettle', G.makeKettle(), [0.3, 1.08, -1.84], 0.1);
addGear('jerry', G.makeJerry(), [0.63, 1.16, -1.8], 0.18);
addGear('flash', G.makeFlash(), [0.32, 1.23, -1.42], 0.03);
addGear('map', G.makeScroll(), [-0.3, 1.24, -1.42], 0.04);
addGear('binoc', G.makeBinoc(), [0, 1.25, -1.42], 0.04);
stow(bag); stow(matchbox); for (const id of ['map', 'flash', 'binoc']) { items.splice(items.indexOf(gear[id]), 1); scene.remove(gear[id]); }   // the treasure map is a prize now, not boot gear
function toggleTrunk() {
  S.trunkOpen = !S.trunkOpen; snd('tok'); const a0 = car.lid.rotation.x, a1 = S.trunkOpen ? 1.35 : 0;
  if (S.trunkOpen) for (const o of items) if (o.userData.inTrunk) o.visible = true;
  tween(0.5, k => { car.lid.rotation.x = a0 + (a1 - a0) * k; }, () => { if (!S.trunkOpen) for (const o of items) if (o.userData.inTrunk) o.visible = false; });
  S.signRead = true; if (S.trunkOpen) setTimeout(openPicker, 550);
  hint(S.trunkOpen ? "הבגאז' פתוח. בחרו מה להוציא. עם ציוד ביד אפשר להחזיר אותו" : "הבגאז' סגור", 4);
}

// ---------- player state ----------
{ const q = local2world(CAR.x, CAR.z, CAR.yaw, 1.3, -3.4, { x: 0, z: 0 }); player.position.set(q.x, Hm(q.x, q.z), q.z); player.rotation.y = CAR.yaw - 0.35; }
let onTree = null, climbing = false, inTent = false, diveT = 0, eDownAt = -9, tentTap = false, binocPitch = 0, spotT = 0, lastTip = null, swimLook = false, legT = 0, legHtml = '', waveT = 0;
let started = false, cur = 0, goal = null, walkPhase = 0, moveAmt = 0, stuck = 0, hop = 0, downAt = null, busy = false, baseY = player.position.y,
  onPlat = false, inWater = false, swimming = false, jumpT = null, foldT = 0, match = null, binoc = false, clockT = 0, spotKey = '', camSettle = 0, avoid = 0, avoidSide = 1, avoidN = 0, avoidAt = -9, goalAge = 0, ripT = 0;
const carried = [], keys = {}, joy = { x: 0, z: 0 }, lastP = player.position.clone();
const goMark = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }));
goMark.rotation.x = -Math.PI / 2; goMark.renderOrder = 3; scene.add(goMark);
const ripple = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.36, 28), new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
ripple.rotation.x = -Math.PI / 2; ripple.renderOrder = 4; scene.add(ripple);
function snapCam() {
  const tg = player.position.clone().add(V(0, 0.7, 0)), yaw = player.rotation.y;
  controls.target.copy(tg); camera.position.copy(tg).add(V(-Math.sin(yaw) * 6.1, 4.4, -Math.cos(yaw) * 6.1));
  lastP.copy(player.position); camY = player.position.y; lookApplied = 1; tiltApplied = 0; occK = 0;
}
snapCam();
function chooseKid(i) {
  if (started && i !== cur) { Quest.saveNow(); location.reload(); return; }   // each kid has a trip of their own
  cur = i; kidMeshes.forEach((m, j) => { m.visible = j === i && !inTent && !binoc; m.position.x = 0; });
  document.querySelectorAll('#who .kb').forEach((b, j) => b.classList.toggle('on', j === i));
  if (!started) { started = true; document.getElementById('start').style.display = 'none'; document.getElementById('who').style.display = 'flex'; env.target = 1; env.speed = 1 / 900; Quest.start(i); }
  hop = 1; snd('pop');
}
document.querySelectorAll('.kb').forEach(b => b.addEventListener('click', () => { b.blur(); chooseKid(+b.dataset.k); }));
function updateLegend() { legT = 0; }


const dist = o => Math.hypot(o.position.x - player.position.x, o.position.z - player.position.z);
const nearTrunk = () => Math.hypot(trunkPt.x - player.position.x, trunkPt.z - player.position.z) < 2.1;
const fireDist = () => FIRE ? Math.hypot(player.position.x - FIRE.x, player.position.z - FIRE.z) : 1e9;
function facingFire() { if (!FIRE) return -1; const p = player.position, dx = FIRE.x - p.x, dz = FIRE.z - p.z, d = Math.hypot(dx, dz) || 1, yaw = player.rotation.y; return (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d; }
// the kid chooses where the campfire goes: the first stone of the ring decides
function fireSpotAt(x, z) {
  const hs = [0, 1, 2, 3].map(i => Hm(x + Math.cos(i * 1.571) * 0.8, z + Math.sin(i * 1.571) * 0.8));
  if (Math.hypot(x, z) > 43) return 'far';
  if (Math.hypot(x - CAR.x, z - CAR.z) < 5) return 'car';
  if ((tent.visible || step !== 'bag') && Math.hypot(x - tent.position.x, z - tent.position.z) < 3.8) return 'tent';
  if (solids.some(q => Math.hypot(q.x - x, q.z - z) < q.r + 2.2) || POOLS.some(q => Math.hypot(q.x - x, q.z - z) < q.r + 3.5) || stones.some(q => q.userData.big && Math.hypot(q.position.x - x, q.position.z - z) < q.userData.rad + 1.3)) return 'tree';
  return Math.max(...hs) - Math.min(...hs) > 0.24 ? 'slope' : '';
}
function setFire(x, z) {
  FIRE = { x, z, y: Hm(x, z) }; fireG.position.set(x, FIRE.y, z); FX.fpos.set(x, FIRE.y, z); fireSpot.position.set(x, FIRE.y + 0.25, z);
  for (const q of ringSlots) { q.x = x + Math.cos(q.a) * RING_R; q.z = z + Math.sin(q.a) * RING_R; }
}
const woodMid = o => { const d = V(0, 1, 0).applyQuaternion(o.quaternion); return o.position.clone().addScaledVector(d, o.userData.len / 2); };
const isTwig = o => o.userData.kind === 'wood' && !o.userData.thick;
const plain = o => isTwig(o) && !o.userData.marsh && !(o.userData.burning > 0);
function canTake(o) { return !carried.length || (plain(o) && carried.length < 5 && carried.every(plain)); }
function distTo(o) { const q = o.userData.kind === 'wood' ? woodMid(o) : o.position; return Math.hypot(q.x - player.position.x, q.z - player.position.z); }
function takeable(o) {
  const u = o.userData, k = u.kind;
  if (!o.visible || carried.includes(o) || !canTake(o) || (u.inTrunk && !S.trunkOpen) || u.fixed) return false;
  if (k === 'bag') return step === 'bag';
  if (k === 'stone') return !u.big && !u.inRing && !u.above;
  if (k === 'wood') return !u.placed;
  if (k === 'fabric') return step === 'fabric';
  if (k === 'pole') return step === 'poles' && !u.placed;
  if (k === 'peg') return step === 'pegs' && !u.placed;
  if (k === 'hammer') return step === 'pegs' && pegParts.every(q => q.userData.placed);
  return k === 'gear' || k === 'matchbox' || k === 'thorn';
}
const TRUNK_ORDER = ['flash', 'map', 'binoc', 'bag', 'mat', 'cooler', 'matchbox', 'kettle', 'jerry', 'pot'];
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
  if (k === 'gear' && (u.id === 'flash' || u.id === 'map' || u.id === 'binoc')) {
    o.visible = false; S.inv[u.id] = true; updateLegend();
    if (u.id === 'flash') say('יש לכם פנס!', 'לחצו על הפנס בצד המסך כדי להדליק אותו'); else if (u.id === 'binoc') say('יש לכם משקפת!', 'לחצו על המשקפת בצד המסך. החיצים מזיזים את המבט'); else say('יש לכם מפת מטמון!', 'לחצו על המפה בצד המסך כדי לפתוח אותה');
    return;
  }
  carried.push(o);
  if (k === 'stone') {
    if (u.below) { u.below.userData.above = null; u.below = null; }
    if (u.scorp) { u.scorp = false; Life.reveal(o.position.x, o.position.z); } else hint(ringCount() < RING_N ? 'אבן למעגל המדורה, או לרוג\'ום: רווח ליד אבן אחרת מניח אותה מעליה' : "רווח ליד אבן אחרת מניח אותה מעליה – כך בונים רוג'ום", 4);
  } else if (k === 'gear') {
    u.onFire = false; if (u.id === 'mat') G.setMat(o, false);
    hint({ mat: 'המחצלת: רווח פורש אותה על הקרקע', cooler: 'הצידנית: הניחו אותה במחנה ופתחו אותה', pot: 'סיר הפויקה: שימו בו ירקות מהצידנית, והניחו אותו על האש',
      kettle: u.full ? 'קומקום מלא: רווח ליד המדורה מניח אותו על האש' : "קומקום ריק: מלאו אותו ליד הג'ריקן או ליד מים", jerry: "ג'ריקן מים: ליד המדורה הוא מכבה אותה", axe: 'גרזן: עמדו ליד בול עץ גדול וחטבו אותו', potato: u.done ? 'תפוח האדמה מוכן! אפשר לאכול' : 'תפוח אדמה: שימו אותו בגחלים של מדורה דולקת', veg: 'ירקות: שימו אותם בסיר הפויקה', table: 'השולחן: הניחו אותו ליד המדורה', dishes: 'סל הכלים: הביאו אותו אל השולחן' }[u.id] || '', 5);
  } else if (k === 'bag') hint('חפשו מקום שהמלבן בו ירוק, ולחצו רווח', 4);
  else if (k === 'wood') hint(fire.lit ? 'רווח ליד המדורה מדליק את קצה המקל' : (plain(o) && carried.length < 5 ? 'אפשר לאסוף עוד זרדים, או להביא אותם למדורה' : 'הביאו אל המדורה ולחצו רווח'), 3.5);
  else if (k === 'fabric') hint('הביאו את היריעה אל המלבן הצהוב ולחצו רווח', 4);
  else if (k === 'pole') hint('עמדו בדיוק על טבעת בקצה האוהל, עד שהיא ירוקה', 4);
  else if (k === 'peg') { u.inner.rotation.set(0, 0, 0); hint('עמדו בדיוק על טבעת בפינת האוהל, עד שהיא ירוקה', 4); }
  else if (k === 'hammer') hint('עמדו ליד יתד והקישו ברווח 3 פעמים', 4);
  else if (k === 'thorn') hint('קוצים יבשים! זרקו אותם למדורה דולקת: רווח ליד האש', 4.5);
  else if (k === 'matchbox') hint('גפרורים: עמדו מול המדורה ולחצו רווח כדי להצית ולזרוק גפרור', 5);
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
  step = 'done'; S.tentOnce = true; star('tent', 3); finishG.visible = true; hammerHeld = false; carried.length = 0;
  tween(1.2, q => { lampL.intensity = 2.6 * q; fabricMat.emissiveIntensity = fabricMat2.emissiveIntensity = 0.12 + 0.22 * q; });
  [0, 1, 2, 3].forEach(i => setTimeout(() => snd('ok'), i * 150));
  hammer.rotation.set(0, tent.rotation.y, Math.PI / 2); moveTo(hammer, tentPoint(1.6, L + 1.3, 0.04), 0.5, 0.4);
  say('כל הכבוד! האוהל עומד', 'אפשר להיכנס לישון בו, או לקפל אותו בחזרה לתיק');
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
    step = 'bag'; busy = false; snd('ok'); star('fold'); say('האוהל מקופל בתיק', "אפשר להקים אותו במקום אחר, או להחזיר אותו לבגאז'");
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
function dropStone(c, plainDrop) {
  const p = player.position, yaw = player.rotation.y, rC = fireDist() || 1;
  carried.length = 0;
  if (!FIRE && !plainDrop && fireWhy === '') {
    setFire(fireFoot.position.x, fireFoot.position.z); c.position.set(FIRE.x + Math.sin(yaw) * -0.6, 0, FIRE.z + Math.cos(yaw) * -0.6); ringPlace(c);
    say('כאן תהיה המדורה!', 'הביאו עוד שבע אבנים וסגרו את המעגל'); return;
  }
  if (!FIRE && !plainDrop && fireWhy) hint(MSG[fireWhy], 3.5);
  if (FIRE && !plainDrop && rC < 2.2 && ringCount() < RING_N) { c.position.set(FIRE.x + (p.x - FIRE.x) / rC * 0.6, 0, FIRE.z + (p.z - FIRE.z) / rC * 0.6); ringPlace(c); return; }
  const x = p.x + Math.sin(yaw) * 0.5, z = p.z + Math.cos(yaw) * 0.5;
  let base = null, bd = 0.8;
  for (const s of stones) { const u = s.userData; if (s !== c && !u.big && !u.inRing && !u.above) { const d = Math.hypot(s.position.x - x, s.position.z - z); if (d < bd) { bd = d; base = s; } } }
  let n = 1; for (let b = base; b; b = b.userData.below) n++;
  if (base && n <= 6) {
    c.userData.below = base; base.userData.above = c; snd('tok');
    moveTo(c, V(base.position.x + rr(-0.02, 0.02), base.position.y + base.userData.rest * 0.9 + c.userData.rest * 0.9, base.position.z + rr(-0.02, 0.02)), 0.25, 0.2);
    if (n >= 3) { snd('ok'); star('cairn'); say(`רוג'ום של ${n} אבנים!`, n < 6 ? 'אפשר להמשיך ולהגביה אותו' : 'זה הכי גבוה שאפשר'); }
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
  const u = o.userData, y0 = FIRE.y, X = FIRE.x, Z = FIRE.z; let base, top;
  if (u.thick) { const a = nTh * 0.785 + 0.2 + Math.floor(nTh / 8) * 0.4; nTh++; base = V(X + Math.cos(a) * 0.4, y0 + 0.03, Z + Math.sin(a) * 0.4); top = V(X - Math.cos(a) * 0.05, y0 + 0.62, Z - Math.sin(a) * 0.05); }
  else { const a = nTw * 2.4; nTw++; base = V(X + Math.cos(a) * 0.2, y0 + 0.02, Z + Math.sin(a) * 0.2); top = V(X + Math.cos(a + 2.6) * 0.05, y0 + 0.3, Z + Math.sin(a + 2.6) * 0.05); }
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
  if (fireDist() > 2.3) { const hot = carried.length === 1 && c.userData.burning > 0 ? c.userData.burning : 0; groundWood(carried.splice(0), p.x + Math.sin(yaw) * 0.55, p.z + Math.cos(yaw) * 0.55); if (hot) { c.userData.burning = hot; burnOnGround(c); } S.drawing = false; return; }
  if (c.userData.marsh) { hint('החזיקו את המרשמלו ליד האש עד שיזהיב, ואז אכלו אותו', 4); return; }
  if (fire.lit && carried.length === 1 && !(c.userData.burning > 0)) {
    c.userData.burning = 60; snd('pop'); say('המקל בוער!', 'אפשר לטייל איתו כמו עם לפיד. רווח נוסף ליד המדורה זורק אותו לאש'); return;
  }
  carried.splice(0).forEach((o, i) => setTimeout(() => addToFire(o), i * 130));
  if (fire.lit) hint('הוספתם ענפים – האש מתחזקת', 3);
}
function ignite() {
  fire.lit = true; S.everLit = true; star('fire', 3); [0, 1, 2, 3].forEach(i => setTimeout(() => snd('ok'), i * 150));
  actionCam(4);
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
      const gx = p.x + fx * 2.4, gz = p.z + fz * 2.4; m.to = m.hit ? V(FIRE.x, FIRE.y + 0.25, FIRE.z) : V(gx, Hm(gx, gz) + 0.03, gz); m.phase = 'fly'; m.t = 0;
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
    const d = new THREE.Mesh(dropGeo, dropMat), to = V(FIRE.x + rr(-0.2, 0.2), FIRE.y + 0.2, FIRE.z + rr(-0.2, 0.2)); scene.add(d);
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
        if (id === 'kettle') say('המים רותחים!', 'קחו את הקומקום ושתו תה חם'); else say('הפויקה מוכנה!', Quest.dinner() ? 'עמדו ליד הסיר ולחצו רווח כדי להגיש לשולחן' : 'עמדו ליד הסיר ולחצו רווח כדי לאכול');
      }
    }
    u.steam.visible = !!u.done || (hot && u.heat > 5); if (u.steam.visible) G.steamTick(u.steam, t);
  }
}
const FIRE_SLOT = { kettle: [-0.52, 0.2, 0.34], pot: [0.44, 0.2, -0.38] };
function placeOnFire(o) {
  const u = o.userData, s = FIRE_SLOT[u.id]; carried.length = 0; u.onFire = true; snd('tok');
  o.rotation.set(0, Math.atan2(s[0], s[2]), 0); moveTo(o, V(FIRE.x + s[0], FIRE.y + s[1], FIRE.z + s[2]), 0.3, 0.25);
  if (!u.full) hint(u.id === 'kettle' ? 'הקומקום ריק – צריך למלא אותו במים קודם' : 'הסיר ריק – שימו בו ירקות מהצידנית', 4.5);
  else if (!fire.lit) hint('המדורה כבויה – צריך להדליק אותה', 3.5);
  else hint(u.id === 'kettle' ? 'הקומקום על האש. עוד מעט המים ירתחו' : 'הפויקה מתבשלת. אפשר לערבב אותה כדי לזרז', 4);
}
const nearWater = () => POOLS.some(q => Math.hypot(player.position.x - q.x, player.position.z - q.z) < q.r + 1.2);
function fillKettle() { const u = gear.kettle.userData; u.full = true; u.heat = 0; u.done = false; snd('splash'); say('הקומקום מלא במים', 'הניחו אותו על המדורה: רווח ליד האש'); }
function giveMarsh(stick) {
  const m = G.makeMarsh(); m.position.y = stick.userData.len - 0.03; stick.add(m); stick.userData.marsh = { roast: 0, mesh: m };
  snd('pop'); hint(fire.lit ? 'מרשמלו על המקל! החזיקו אותו ליד המדורה' : 'מרשמלו על המקל! עכשיו צריך מדורה דולקת', 4);
}
const RAWS = new THREE.Color(0xc8553e), DONES = new THREE.Color(0x8a3418), WHITE = new THREE.Color(0xfff1dc), GOLD = new THREE.Color(0xd49a3e), BURNT = new THREE.Color(0x1e120c);
function roastTick(dt) {
  const c = carried[0], m = c && c.userData.marsh; if (!m || !fire.lit || fire.k < 0.3 || fireDist() > 2.4) return;
  const r0 = m.roast; m.roast = Math.min(1.2, r0 + dt / 12); const r = m.roast;
  const sg = m.kind === 'sausage', c0 = sg ? RAWS : WHITE, c1 = sg ? DONES : GOLD;
  if (r < 0.5) m.mesh.material.color.lerpColors(c0, c1, r / 0.5); else m.mesh.material.color.lerpColors(c1, BURNT, Math.min(1, (r - 0.5) / 0.5));
  if (r0 < 0.42 && r >= 0.42) { snd('ok'); hint(sg ? 'הנקניקייה מוכנה! אכלו אותה לפני שתישרף' : 'זהוב ומושלם! אכלו אותו לפני שיישרף', 5); }
  if (r0 < 1 && r >= 1) { snd('bad'); hint(sg ? 'אוי, הנקניקייה נשרפה... אפשר עדיין לאכול' : 'אוי, המרשמלו נשרף... אפשר עדיין לאכול', 4); }
}
function eatMarsh(o) {
  const r = o.userData.marsh.roast, sg = o.userData.marsh.kind === 'sausage'; clearMarsh(o); hop = 1; snd('eat'); star(sg ? 'sausage' : 'marsh');
  actionCam(4.5);
  if (sg) { if (r < 0.25) say('נקניקייה קרה...', 'על האש היא הרבה יותר טעימה'); else if (r < 0.8) say('נקניקייה חמה וטעימה!', 'עוד אחת?'); else say('נקניקייה שרופה ופריכה', 'בפעם הבאה מוציאים קצת קודם'); return; }
  if (r < 0.25) say('מרשמלו רך ולבן', 'טעים! אבל צלוי על האש הוא עוד יותר טוב');
  else if (r < 0.8) say('זהוב, חם ונמס – מושלם!', 'עוד אחד?');
  else say('שרוף לגמרי... אבל עדיין מתוק', 'בפעם הבאה מוציאים קצת קודם');
}
const torchFx = new THREE.Group();
{
  const fl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.1, 0.5), fog: false })); fl.scale.set(1, 1.8, 1);
  const li = new THREE.PointLight(0xff9a40, 7, 14, 2); li.position.y = 0.1; torchFx.add(fl, li); torchFx.visible = false; scene.add(torchFx);
}

// ---------- extras: look, food, shouting, trees, drawing, sleeping, thorns, diving ----------
const xcss = document.createElement('style');
xcss.textContent = `#hud{z-index:7} #hint{display:none !important}
#legend{position:fixed;left:12px;bottom:12px;z-index:7;display:flex;flex-direction:column;gap:6px;direction:rtl;pointer-events:none;font-family:-apple-system,"Heebo","Arial Hebrew",sans-serif}
.lg{display:flex;align-items:center;gap:8px;background:rgba(12,10,22,.66);border-radius:13px;padding:5px 12px 5px 8px;color:#fff;font-weight:700;font-size:15px;width:max-content;max-width:62vw}
.lg.hot{background:rgba(230,150,20,.9);color:#201000}
.kc{min-width:30px;height:30px;padding:0 8px;border-radius:8px;background:#fdfdfd;color:#1c1c22;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;box-shadow:0 3px 0 #9a9aa8;direction:ltr;white-space:nowrap}
.lg .ic{font-size:20px;line-height:1}
#binoc{position:fixed;inset:0;z-index:4;pointer-events:none;display:none;background:radial-gradient(circle at 50% 50%,transparent 0,transparent 40vmin,#000 41vmin)}
#sleep{position:fixed;inset:0;z-index:9;pointer-events:none;background:#04050e;opacity:0;transition:opacity 1.2s;display:flex;align-items:center;justify-content:center;font-size:90px}
#dive{position:fixed;inset:0;z-index:3;pointer-events:none;background:radial-gradient(ellipse at 50% 35%,rgba(60,170,190,.16),rgba(8,70,110,.5));opacity:0;transition:opacity .4s;display:flex;align-items:flex-end;justify-content:center;padding-bottom:150px;font-size:30px;letter-spacing:4px;box-sizing:border-box}
#voice{position:fixed;left:12px;top:12px;z-index:8;border:0;border-radius:999px;background:rgba(12,10,22,.66);color:#fff;font-size:20px;width:44px;height:44px;cursor:pointer}`;
document.head.appendChild(xcss);
const mkEl = (id, html = '', tag = 'div') => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; document.body.appendChild(e); return e; };
const legendEl = mkEl('legend'), binocEl = mkEl('binoc'), sleepEl = mkEl('sleep', '💤'), diveEl = mkEl('dive'), voiceEl = mkEl('voice', '🔊', 'button');
voiceEl.title = 'קריינות'; voiceEl.addEventListener('click', () => { voiceEl.blur(); voiceOn = !voiceOn; voiceEl.textContent = voiceOn ? '🔊' : '🔇'; if (!voiceOn) stopVoice(); else { lastSpoken = ''; sugKey = ''; saidAt.clear(); } });

function kidLook(on) {
  if (on === swimLook) return; swimLook = on;
  kidMeshes.forEach((m, i) => {
    const u = m.userData, c = KIDS[i]; u.swimHide.forEach(q => { q.visible = !on; });
    u.mats.shirt.color.set(on ? c.skin : c.shirt); u.mats.shoe.color.set(on ? c.skin : c.shoe); u.mats.sock.color.set(on ? c.skin : 0x1c1c1e); u.mats.shorts.color.set(on ? 0xe9eef5 : c.shorts);
  });
}
function throwFood_gone() {
  return;
  if (!S.inv.food) { hint('אין לכם אוכל לחיות. קחו שקית מהצידנית: ק ליד הצידנית, בידיים ריקות', 4.5); return; }
  const p = player.position, yaw = player.rotation.y, x = p.x + Math.sin(yaw) * 4.2, z = p.z + Math.cos(yaw) * 4.2;
  const f = Life.feed(x, z), from = V(p.x + Math.sin(yaw) * 0.3, p.y + 0.7, p.z + Math.cos(yaw) * 0.3), to = V(x, Hm(x, z) + 0.04, z);
  f.m.position.copy(from); snd('pop'); tween(0.55, k => { f.m.position.lerpVectors(from, to, k); f.m.position.y += Math.sin(Math.PI * k) * 1.1; });
  if (!S.fedOnce) { S.fedOnce = true; say('זרקתם אוכל!', 'עמדו בשקט ותחכו – חיה קרובה תבוא לאכול'); }
}
function sndRrr() {   // a kid going "rrrrr!": a buzzy voice with a fast flutter
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t = AC.currentTime, D = 0.95, o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(), lfo = AC.createOscillator(), lg = AC.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(300, t); o.frequency.linearRampToValueAtTime(370, t + 0.25); o.frequency.linearRampToValueAtTime(290, t + D);
    f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 1.1;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.24, t + 0.06); g.gain.setValueAtTime(0.24, t + D - 0.22); g.gain.linearRampToValueAtTime(0.0001, t + D);
    lfo.type = 'square'; lfo.frequency.value = 23; lg.gain.value = 0.17; lfo.connect(lg); lg.connect(g.gain);
    o.connect(f); f.connect(g); g.connect(AC.destination); o.start(t); lfo.start(t); o.stop(t + D + 0.05); lfo.stop(t + D + 0.05);
  } catch (e) {}
}
const shoutRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }));
shoutRing.rotation.x = -Math.PI / 2; shoutRing.visible = false; scene.add(shoutRing);
function shout() {   // no narration here: just the kid's voice, and the animals running off
  if (busy || inTent) return; hop = 1; sndRrr(); const n = Life.shout(), p = player.position;
  shoutRing.position.set(p.x, p.y + 0.25, p.z); shoutRing.visible = true;
  tween(1.1, k => { shoutRing.scale.setScalar(0.6 + 13 * k); shoutRing.material.opacity = 0.75 * (1 - k); }, () => { shoutRing.visible = false; });
  hudMain.textContent = 'ררררר!'; hudSub.textContent = n ? 'החיות נבהלו ומתרחקות' : 'אין חיות קרובות שישמעו'; bannerT = 3.5; hintTimer = 0; sugT = 6;
}
function tune() {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    [392, 440, 494, 523, 494, 440, 392, 330, 392].forEach((f, i) => {
      const t = AC.currentTime + i * 0.22, o = AC.createOscillator(), g = AC.createGain(); o.type = 'square'; o.frequency.value = f; o.connect(g); g.connect(AC.destination);
      g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.start(t); o.stop(t + 0.22);
    });
  } catch (e) {}
  hop = 1; hint('♪ ♫ מנגנים במפוחית', 3);
}
// trees
const nearTree = () => TREES.find(t => Math.hypot(player.position.x - t[0], player.position.z - t[1]) < 1.3 + 0.5 * t[2]);
function climbTree(tr) { treeGo(tr, 0); }
function climbDown() {
  const p = player.position, tr = onTree.tr, yaw = player.rotation.y, from = p.clone(), d = 0.9 + 0.4 * tr[2];
  const to = V(tr[0] + Math.sin(yaw) * d, 0, tr[1] + Math.cos(yaw) * d); to.y = Hm(to.x, to.z); onTree = null; busy = true; climbing = true; snd('zip');
  tween(1.2, k => { p.lerpVectors(from, to, k); }, () => { baseY = to.y; climbing = false; busy = false; });
}
// drawing in the sand
const trail = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.014, 0.075),
  new THREE.MeshStandardMaterial({ color: 0x4a2c18, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 6000);
trail.count = 0; trail.frustumCulled = false; trail.receiveShadow = true; scene.add(trail);
let trailN = 0; const _o3 = new THREE.Object3D();
function addTrail(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
  _o3.position.set(mx, Hm(mx, mz) + 0.012, mz); _o3.rotation.set(0, -Math.atan2(dz, dx), Math.atan2(Hm(b.x, b.z) - Hm(a.x, a.z), len)); _o3.scale.set(len + 0.05, 1, 1); _o3.updateMatrix();
  trail.setMatrixAt(trailN % 6000, _o3.matrix); trailN++; trail.count = Math.min(6000, trailN); trail.instanceMatrix.needsUpdate = true;
}
const oneTwig = () => carried.length === 1 && plain(carried[0]);
function toggleDraw() {
  if (!oneTwig()) { hint('כדי לצייר בחול צריך זרד אחד ביד', 3.5); return; }
  S.drawing = !S.drawing; lastTip = null; snd('tok');
  if (S.drawing) say('מציירים בחול!', 'לכו, והמקל משאיר קו בחול'); else hint('הפסקתם לצייר. הציור נשאר בחול', 3.5);
}
// the tent
function enterTent() {
  if (fire.lit) { snd('bad'); say('קודם מכבים את המדורה', "לא הולכים לישון כשהאש דולקת. שפכו עליה מים מהג'ריקן"); return; }
  busy = true; inTent = true; goal = null; kidMeshes[cur].visible = false; snd('zip'); sleepEl.style.opacity = 1;
  setTimeout(() => {
    const night = env.tod > 0.5; env.tod = night ? 0 : 1; C.applyTod(env.tod); env.target = 1; env.speed = 1 / 900;
    setTimeout(() => { sleepEl.style.opacity = 0; busy = false; snd('ok'); say(night ? 'בוקר טוב! יום חדש במדבר' : 'התעוררתם באמצע הלילה. כמה כוכבים!', 'לחצו רווח כדי לצאת מהאוהל'); }, 1400);
  }, 1500);
}
function exitTent() {
  const q = tentPoint(0, L + 0.9, 0); player.position.x = q.x; player.position.z = q.z; player.rotation.y = tent.rotation.y + Math.PI;
  inTent = false; kidMeshes[cur].visible = true; hop = 1; snd('zip'); snapCam();
}
// thorn bushes and sparks
scatter(18, 7, 43, (x, z, i) => { const o = G.makeThorn(i); o.userData = { kind: 'thorn', rest: 0.05 }; o.position.set(x, Hm(x, z) + 0.05, z); o.rotation.y = i; scene.add(o); items.push(o); });
const SP_N = 360, spPos = new Float32Array(SP_N * 3).fill(-999), spVel = new Float32Array(SP_N * 3), spLife = new Float32Array(SP_N), spGeo = new THREE.BufferGeometry();
spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
const sparks = new THREE.Points(spGeo, new THREE.PointsMaterial({ color: new THREE.Color(5, 2.4, 0.5), size: 0.07, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
sparks.frustumCulled = false; scene.add(sparks); let spLive = 0;
function sparkBurst() {
  star('thorn');
  const y0 = FIRE.y + 0.4;
  for (let i = 0; i < SP_N; i++) {
    const a = rr(0, 6.283), sp = rr(0.3, 2.4);
    spPos.set([FIRE.x + rr(-0.15, 0.15), y0, FIRE.z + rr(-0.15, 0.15)], i * 3); spVel.set([Math.cos(a) * sp, rr(2.5, 6.5), Math.sin(a) * sp], i * 3); spLife[i] = rr(1.2, 3.2);
  }
  spLive = 3.4; fire.k = Math.min(1.5, fire.k + 0.45); for (let i = 0; i < 7; i++) setTimeout(() => snd('tok'), i * 90 + rr(0, 60));
  say('וואו, איזה גיצים!', 'קוצים יבשים נדלקים בבת אחת');
}
function sparkTick(dt) {
  if (spLive <= 0) return; spLive -= dt;
  for (let i = 0; i < SP_N; i++) if (spLife[i] > 0) {
    spLife[i] -= dt; spVel[i * 3 + 1] -= 2.4 * dt;
    spPos[i * 3] += spVel[i * 3] * dt; spPos[i * 3 + 1] += spVel[i * 3 + 1] * dt; spPos[i * 3 + 2] += spVel[i * 3 + 2] * dt;
    if (spLife[i] <= 0 || spPos[i * 3 + 1] < FIRE.y - 0.5) spPos[i * 3 + 1] = -999;
  }
  spGeo.attributes.position.needsUpdate = true;
}
// smoke puffs, and a burning stick left on the ground
const puffGeo = new THREE.SphereGeometry(0.07, 8, 6);
function puff(x, y, z, n = 7) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: 0xb8b8c0, transparent: true, opacity: 0.55, depthWrite: false })), ox = rr(-0.12, 0.12), oz = rr(-0.12, 0.12), h = rr(0.7, 1.5), d = i * 0.12;
    m.position.set(x, y, z); scene.add(m);
    setTimeout(() => tween(1.6, k => { m.position.set(x + ox * k * 2, y + h * k, z + oz * k * 2); m.scale.setScalar(0.6 + k * 2.2); m.material.opacity = 0.55 * (1 - k); }, () => scene.remove(m)), d * 1000);
  }
}
const groundFires = [];
function groundFlame() {
  const g = new THREE.Group(), fl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.1, 0.5), fog: false })), li = new THREE.PointLight(0xff9a40, 4, 8, 2);
  li.position.y = 0.1; g.add(fl, li); scene.add(g); return g;
}
function burnOnGround(o) { groundFires.push({ o, fx: groundFlame() }); o.userData.burning = Math.min(o.userData.burning, 7); hint('המקל ממשיך לבעור קצת על החול... ועוד מעט יכבה', 4); }
function groundFireTick(dt, t) {
  for (let i = groundFires.length - 1; i >= 0; i--) {
    const g = groundFires[i], u = g.o.userData, m = woodMid(g.o);
    if (carried.includes(g.o) || u.placed) { scene.remove(g.fx); groundFires.splice(i, 1); continue; }
    u.burning -= dt; g.fx.position.set(m.x, m.y + 0.05, m.z); g.fx.children[0].scale.set(1 + 0.2 * Math.sin(t * 20 + i), (1.2 + 0.4 * Math.sin(t * 25)) * Math.min(1, u.burning / 2 + 0.3), 1);
    if (u.burning <= 0) { u.burning = 0; puff(m.x, m.y + 0.05, m.z); scene.remove(g.fx); groundFires.splice(i, 1); }
  }
}
function waveStick(o) { if (waveT > 0) return; waveT = 0.9; snd('zip'); }
// diving
let diveOut = 0, airN = -1;
const TRS = { shell: 'צדף', coin: 'מטבע עתיק', fossil: 'מאובן', jug: 'כד עתיק' };
const trMat = (color, em, o) => new THREE.MeshStandardMaterial(Object.assign({ color, emissive: em, emissiveIntensity: 0.55, roughness: 0.5 }, o || {}));
const treasures = [['shell', 3.3, -0.7], ['shell', -0.7, 3.5], ['shell', 1.3, 0.5], ['coin', -3.7, 1.7], ['coin', -1.7, -1.9], ['coin', 2.3, 3.1], ['fossil', -2.3, 1.0], ['fossil', 1.0, -3.5], ['jug', -3.5, -1.5]].map((q, i) => {
  const g = new THREE.Group(), k = q[0], put = (geo, mat) => { const m = new THREE.Mesh(geo, mat); g.add(m); return m; };
  if (k === 'shell') { put(new THREE.SphereGeometry(0.14, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), trMat(0xf8dcd2, 0xd98a8a)).scale.set(1, 0.5, 1.2); }
  else if (k === 'coin') { const m = put(new THREE.CylinderGeometry(0.1, 0.1, 0.025, 18), trMat(0xf0c040, 0x9a6a00, { metalness: 0.6, roughness: 0.3 })); m.rotation.x = 0.5; m.position.y = 0.05; }
  else if (k === 'fossil') { const mt = trMat(0xc9b998, 0x6a5a40); put(new THREE.TorusGeometry(0.11, 0.05, 8, 18), mt).rotation.x = Math.PI / 2; put(new THREE.TorusGeometry(0.035, 0.03, 6, 12), mt).rotation.x = Math.PI / 2; }
  else { const m = put(new THREE.LatheGeometry([[0.05, 0], [0.12, 0.06], [0.14, 0.16], [0.09, 0.26], [0.05, 0.3], [0.07, 0.34]].map(v => new THREE.Vector2(v[0], v[1])), 14), trMat(0xc06a3a, 0x6a2a10, { side: THREE.DoubleSide })); m.rotation.z = 1.2; m.position.y = 0.1; }
  const x = C.GEV.x + q[1], z = C.GEV.z + q[2]; g.position.set(x, Hm(x, z) + 0.04, z); g.rotation.y = i * 1.7; g.userData = { tr: k, i, taken: false }; scene.add(g); return g;
});
// pebbles and water plants on the bottom: swimming past them is how one feels the movement
const weeds = [];
for (let i = 0; i < 26; i++) {
  const a = i * 2.4, r = 0.6 + Math.sqrt((i * 0.618) % 1) * (C.GEV.r - 1.3), x = C.GEV.x + Math.cos(a) * r, z = C.GEV.z + Math.sin(a) * r, y = Hm(x, z);
  if (i % 3) { const m = new THREE.Mesh(C.rockGeos[i % 3], C.rockMat); m.scale.set(0.14 + (i % 5) * 0.05, 0.1 + (i % 4) * 0.03, 0.14 + (i % 7) * 0.035); m.rotation.y = a; m.position.set(x, y + 0.02, z); scene.add(m); }
  else { const g = new THREE.Group(); for (let j = 0; j < 3; j++) { const h = 0.45 + ((i + j) % 4) * 0.16, m = new THREE.Mesh(new THREE.ConeGeometry(0.035, h, 5), new THREE.MeshStandardMaterial({ color: j % 2 ? 0x3f8f5a : 0x2f7a4a, roughness: 0.8 })); m.position.set((j - 1) * 0.09, h / 2, (j % 2) * 0.07); g.add(m); } g.position.set(x, y, z); scene.add(g); weeds.push(g); }
}
// a diving mask and a snorkel, worn only under the water
kidMeshes.forEach(m => {
  const u = m.userData, g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: 0x1d3f66, roughness: 0.5 });
  const fr = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.1, 0.05), dark); fr.position.set(0, 0.012, 0.165); g.add(fr);
  const gl = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.07, 0.02), new THREE.MeshStandardMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.45, roughness: 0.1 })); gl.position.set(0, 0.012, 0.19); g.add(gl);
  const st = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.014, 6, 24), dark); st.rotation.x = Math.PI / 2; st.position.y = 0.012; g.add(st);
  const sn = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.3, 8), new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.5 })); sn.position.set(0.185, 0.13, 0.02); g.add(sn);
  g.visible = false; u.head.add(g); u.mask = g;
});
const gems = [[2.3, 1.4], [-3.0, -0.5], [0.4, -2.8]].map(q => {
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshStandardMaterial({ color: 0x7ff0ff, emissive: 0x2ad0ff, emissiveIntensity: 1.6, roughness: 0.2 }));
  const x = C.GEV.x + q[0], z = C.GEV.z + q[1]; m.position.set(x, Hm(x, z) + 0.1, z); scene.add(m); return m;
});
const bubbles = [0, 1, 2, 3, 4].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.8 })); m.visible = false; scene.add(m); return m; });

// ---------- what can be done right now: Space does the first thing, the digits do the others ----------
const aCss = document.createElement('style');
aCss.textContent = `#who{bottom:auto !important;top:12px;right:12px;gap:6px !important} #who .kb{padding:4px 8px 3px;font-size:12px;border-radius:14px} #who .face{width:32px;height:32px}
#legend{left:50%;right:auto;bottom:14px;transform:translateX(-50%);flex-direction:row;align-items:flex-end;gap:10px;pointer-events:none;max-width:96vw;justify-content:center}
.ac{display:flex;flex-direction:column;align-items:center;gap:3px;background:rgba(12,10,22,.74);border-radius:16px;padding:8px 12px 7px;color:#fff;font-weight:700;font-size:14px;min-width:84px;max-width:150px;text-align:center;pointer-events:auto;cursor:pointer;border:2px solid rgba(255,255,255,.18)}
.ac .ic{font-size:30px;line-height:1.05}
.ac.hot{background:rgba(236,152,22,.96);color:#201000;font-size:17px;min-width:120px;max-width:200px;padding:10px 16px 9px;border-color:#fff3c4;box-shadow:0 6px 20px rgba(0,0,0,.45)}
.ac.hot .ic{font-size:42px}
.ac .kc{min-width:26px;height:26px;font-size:14px}
.ac.hot .kc{height:30px;font-size:16px;padding:0 12px}
#bub{position:fixed;z-index:6;left:0;top:0;display:none;align-items:center;gap:6px;direction:rtl;padding:5px 10px 5px 8px;border-radius:999px;background:rgba(236,152,22,.96);color:#201000;font:800 15px -apple-system,"Heebo","Arial Hebrew",sans-serif;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.45);transform:translate(-50%,-100%);white-space:nowrap}
#bub .ic{font-size:22px}
#bub:after{content:"";position:absolute;left:50%;bottom:-7px;margin-left:-7px;border:7px solid transparent;border-bottom:0;border-top-color:rgba(236,152,22,.96)}
#tools{position:fixed;right:12px;top:50%;transform:translateY(-50%);z-index:8;display:none;flex-direction:column;gap:9px;direction:rtl}
.tl{width:62px;border:2px solid rgba(255,255,255,.2);border-radius:16px;background:rgba(12,10,22,.72);color:#fff;font:700 11px -apple-system,"Heebo","Arial Hebrew",sans-serif;padding:6px 2px 5px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:1px;user-select:none}
.tl .ic{font-size:27px;line-height:1.1}
.tl.on{background:rgba(236,152,22,.96);color:#201000;border-color:#fff3c4}
#find{position:fixed;z-index:6;left:0;top:0;width:78px;height:78px;margin:-39px 0 0 -39px;border-radius:50%;display:none;align-items:center;justify-content:center;pointer-events:none;font-size:26px}
#find:before{content:"";position:absolute;inset:8px;border-radius:50%;background:rgba(12,10,22,.5)}
#find span{position:relative}
#find{pointer-events:auto !important;cursor:pointer;background:rgba(255,216,74,.32);box-shadow:0 0 0 3px rgba(255,216,74,.85);animation:findP 1.1s ease-in-out infinite}
@keyframes findP{50%{transform:scale(1.18)}}
#panel .ask ~ .px{display:none}
#foundCard{position:fixed;z-index:15;left:50%;top:42%;transform:translate(-50%,-50%) scale(.4);opacity:0;pointer-events:none;direction:rtl;text-align:center;background:#2b2118;border:3px solid #ffd84a;border-radius:20px;padding:12px 22px 14px;color:#fff;font:800 22px -apple-system,"Heebo","Arial Hebrew",sans-serif;transition:transform .55s cubic-bezier(.2,1.3,.4,1),opacity .35s,left .7s ease-in,top .7s ease-in}
#foundCard img{display:block;width:120px;height:120px;margin:0 auto 6px}
#foundCard small{display:block;font-size:15px;color:#ffd84a}
#foundCard.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
#foundCard.fly{opacity:0;left:calc(100% - 44px);top:50%;transform:translate(-50%,-50%) scale(.15)}
#shade{position:fixed;inset:0;z-index:12;pointer-events:none;background:#000;opacity:0;transition:opacity .45s}`;
document.head.appendChild(aCss);
const bubEl = mkEl('bub'), toolsEl = mkEl('tools'), findEl = mkEl('find', '<span>✨</span>'), foundEl = mkEl('foundCard'), shadeEl = mkEl('shade');
const NAMES = { bag: 'את תיק האוהל', stone: 'אבן', fabric: 'את היריעה', pole: 'מוט', peg: 'יתד', hammer: 'את הפטיש', matchbox: 'גפרורים', thorn: 'קוצים', mat: 'את המחצלת', cooler: 'את הצידנית', pot: 'את הסיר', kettle: 'את הקומקום', jerry: "את הג'ריקן", flash: 'פנס', map: 'מפה', binoc: 'משקפת', axe: 'את הגרזן', veg: 'את הירקות', potato: 'תפוח אדמה' };
// what Space does with the hands: [icon, text, where it is]
function spaceLabel() {
  if (riding) return ['🐪', 'לרדת מהגמל'];
  if (inTent) return ['⛺', 'לצאת מהאוהל']; if (onTree) return null; if (onPlat) return ['🤸', 'לקפוץ למים!'];
  const c = carried[0];
  if (!c) {
    if (swimming) return ['🤿', 'לצלול'];
    if (S.trunkOpen && nearTrunk() && items.some(o => o.userData.inTrunk && takeable(o) && PICK[pid(o)])) return ['🚙', "להוציא ציוד מהבגאז'", trunkPt.position];
    const o = nearestTakeable(q => q.userData.kind !== 'stone') || nearestTakeable(); if (!o) return null;
    const u = o.userData; return ['✋', 'להרים ' + (u.kind === 'wood' ? (u.log ? 'בול עץ' : u.thick ? 'ענף' : 'זרד') : NAMES[u.id || u.kind] || ''), u.kind === 'wood' ? woodMid(o) : o.position];
  }
  const u = c.userData, k = u.kind, nf = fireDist();
  if (S.trunkOpen && nearTrunk() && u.home && (k !== 'bag' || step === 'bag')) return ['🚙', "להחזיר לבגאז'", trunkPt.position];
  if (k === 'bag') return ['⛺', 'להניח את התיק כאן'];
  if (k === 'stone') { if (!FIRE) return fireWhy === '' ? ['🔥', 'להתחיל כאן מעגל מדורה', fireFoot.position] : ['🪨', 'להניח אבן']; return nf < 2.2 && ringCount() < RING_N ? ['🪨', 'להניח במעגל המדורה', fireSpot.position] : ['🪨', 'להניח אבן']; }
  if (k === 'wood') {
    if (u.marsh) return null;
    if (nf < 2.3) return fire.lit && carried.length === 1 && !(u.burning > 0) && !u.thick ? ['🔥', 'להדליק את המקל', fireSpot.position] : ['🔥', 'לשים במדורה', fireSpot.position];
    if (plain(c) && carried.length < 5 && nearestTakeable(plain)) return ['✋', 'לאסוף עוד זרד'];
    return ['👇', u.burning > 0 ? 'לזרוק על החול' : 'להניח'];
  }
  if (k === 'fabric') return ['⛺', 'לפרוש את היריעה']; if (k === 'pole' || k === 'peg') return ['📍', 'להציב על הטבעת'];
  if (k === 'hammer') return ['🔨', 'להקיש בפטיש'];
  if (k === 'matchbox') return nf < 3.4 && facingFire() > 0.5 ? ['🔥', 'לזרוק גפרור למדורה', fireSpot.position] : ['👇', 'להניח'];
  if (k === 'thorn') return nf < 2.7 && fire.lit ? ['✨', 'לזרוק קוצים לאש', fireSpot.position] : ['👇', 'להניח'];
  if ((u.id === 'kettle' || u.id === 'pot') && nf < 2.4) return ['🔥', 'לשים על האש', fireSpot.position];
  if (u.id === 'mat') return ['🟥', 'לפרוש מחצלת'];
  return ['👇', 'להניח'];
}
// what can be done with the thing in front of the kid: [icon, text, comes before the hands?, where it is]
function eLabel() {
  if (riding) return null;
  if (inTent) return ['⛺', 'לצאת מהאוהל']; if (onTree) return null;
  if (nearSign() && !carried.length) return ['📋', 'לקרוא את השלט', true, signPt.position];
  if (!carried.length) { const pk = peakNear(); if (pk === 'glider') return ['🪂', 'לגלוש בגלשון', true, Peak.glider.position]; if (pk === 'cairn') return ['🪨', "להוסיף אבן לרוג'ום", true]; }
  const c = carried[0], u = c && c.userData, k = u && u.kind, cooler = gear.cooler, cu = cooler.userData;
  const nearCooler = cooler.visible && !carried.includes(cooler) && dist(cooler) < 1.7 && !cu.inTrunk;
  if (c === matchbox) return fireDist() < 3.4 && facingFire() > 0.5 ? null : ['🔥', 'להדליק גפרור']; if (c === hammer) return null;
  if (u && u.marsh) return ['😋', u.marsh.kind === 'sausage' ? 'לאכול נקניקייה' : 'לאכול מרשמלו', fireDist() > 2.4 || u.marsh.roast > 0.4];
  if (k === 'wood' && u.burning > 0) return ['💨', 'לנופף מהר ולכבות'];
  if (k === 'gear' && u.id === 'jerry') return fireDist() < 2.7 ? ['💦', 'לשפוך מים על האש', true, fireSpot.position] : dist(gear.kettle) < 1.9 && gear.kettle.visible ? ['💧', 'למלא את הקומקום', true, gear.kettle.position] : null;
  if (k === 'gear' && u.id === 'kettle') return u.done ? ['🍵', 'לשתות תה', true] : !u.full && ((gear.jerry.visible && dist(gear.jerry) < 2.3) || nearWater()) ? ['💧', 'למלא מים', true] : null;
  if (nearCooler) {
    if (!c) return ['🧊', 'לפתוח את הצידנית', true, cooler.position];
    if (oneTwig()) return ['🍡', 'מרשמלו על המקל', true, cooler.position];
    if (k === 'gear' && u.id === 'pot') return ['🥕', 'ירקות לסיר', true, cooler.position]; return null;
  }
  if (nearTrunk()) return ['🚙', S.trunkOpen ? "לסגור את הבגאז'" : "לפתוח את הבגאז'", !S.trunkOpen, trunkPt.position];
  const pu = gear.pot.userData; if (!c && pu.onFire && fireDist() < 2.7 && pu.full) return pu.done ? (Quest.dinner() ? ['🍲', 'להגיש לשולחן', true, gear.pot.position] : ['🍲', 'לאכול פויקה', true, gear.pot.position]) : ['🥄', 'לערבב את הסיר', true, gear.pot.position];
  if (Hunt.near()) return ['🎁', 'לפתוח את התיבה', true]; if (Life.near()) return S.rideOK && !c ? ['🐪', 'לרכוב על הגמל', true] : ['🐪', 'ללטף את הגמל', true];
  if (step === 'open' && dist(bag) < 2.4) return ['🤐', 'להחזיק לחוץ: לפתוח רוכסן', true, bag.position];
  if (step === 'done' && !c && dist(tent) < 3.2) return ['⛺', 'להיכנס לאוהל לישון', false, tent.position];
  if (!c && nearTree()) return ['🌳', 'לטפס על העץ'];
  if (!carried.length) { const pl = Flora.near(player.position); if (pl) { const at = { x: pl.x, y: Hm(pl.x, pl.z) + 0.3, z: pl.z }; return Flora.INFO[pl.id].tea && S.plants[pl.id] && !S.herb ? ['🌿', 'לקטוף עלים לתה', false, at] : ['🔍', 'מה הצמח הזה?', false, at]; } }
  return null;
}
function actionList() {
  if (!started || panel) return [];
  if (Hunt.isOpen()) return [{ ic: '🗺️', text: 'לסגור את המפה', run: () => Hunt.toggleMap() }];
  const fa = findCur && { ic: '✨', text: 'מי זה שם?', run: findNow };
  if (binoc) return fa ? [fa, { ic: '👀', text: 'להוריד את המשקפת', run: binocOff }] : [{ ic: '👀', text: 'להוריד את המשקפת', run: binocOff }];
  if (special) { const sa = special.actions ? special.actions() : []; return fa ? [fa, ...sa] : sa; }
  if (busy) return [];
  if (inTent) return [{ ic: '⛺', text: 'לצאת מהאוהל', run: exitTent }];
  if (onTree) return treeActions();
  const A = [], s = spaceLabel(), e = eLabel(), c = carried[0], ex = [];
  const sa = s && { ic: s[0], text: s[1], run: act, at: s[2] }, ea = e && { ic: e[0], text: e[1], run: use, at: e[3] };
  for (const f of spots) { const r = f(c); if (r) ex.push(...(Array.isArray(r) ? r : [r])); }
  for (const x of ex) if (x.first) A.push(x);
  let eFirst = ea && (e[2] || !sa);
  if (sa && ea && sa.at && ea.at) {   // two things side by side: Space does the one the kid is facing
    const p = player.position, yw = player.rotation.y, qx = p.x + Math.sin(yw) * 0.7, qz = p.z + Math.cos(yw) * 0.7, ds = Math.hypot(sa.at.x - qx, sa.at.z - qz), de = Math.hypot(ea.at.x - qx, ea.at.z - qz);
    if (de < ds - 0.15) eFirst = true; else if (ds < de - 0.15) eFirst = false;
  }
  if (eFirst) { A.push(ea); if (sa) A.push(sa); } else { if (sa) A.push(sa); if (ea) A.push(ea); }
  for (const x of ex) if (!x.first) A.push(x);
  if (!riding) {
    if (!c && step === 'done' && dist(tent) < 3.2) A.push({ ic: '🎒', text: 'לקפל את האוהל', run: foldTent });
    if (c && c.userData.kind === 'stone' && !FIRE && fireWhy === '') A.push({ ic: '🪨', text: 'רק להניח את האבן', run: () => dropStone(c, true) });
    if (oneTwig() || S.drawing) A.push({ ic: '✏️', text: S.drawing ? 'להפסיק לצייר' : 'לצייר בחול', run: toggleDraw });
    if (Life.animalNear()) A.push({ ic: '📣', text: 'לצעוק ולהבריח חיה', run: shout });
  }
  if (fa && Quest.zooOn()) { if (!c) A.unshift(fa); else A.splice(1, 0, fa); }   // before the animals chapter the quiet mark over the animal is enough
  return A.slice(0, 5);
}
let curActs = [], touchUI = null;   // touchUI: the joystick and the action button, on touch devices only
function runAction(i) {
  const A = actionList(); idleT = 0;
  if (A[i]) A[i].run(); else if (i === 0) act();
  updateLegend();
}
function buildLegend() {
  curActs = actionList(); if (touchUI) touchUI.setAct(curActs[0], started);
  return curActs.map((a, i) => touchUI && !i ? '' : `<div class="ac${i ? '' : ' hot'}" data-i="${i}"><span class="kc">${i ? i : 'רווח'}</span><span class="ic">${a.ic}</span><span>${a.text}</span></div>`).join('');
}
legendEl.addEventListener('click', e => { const c = e.target.closest('.ac'); if (c) runAction(+c.dataset.i); });
// the tools the kid owns sit at the side of the screen, and are clicked
const TOOLS = [['help', '💡', 'מה עושים?'], ['guide', '📖', 'המגדיר'], ['binoc', '🔭', 'משקפת'], ['sky', '🌠', 'שמיים'], ['world', '🧭', 'מפת האזור'], ['souv', '🎒', 'מזכרות'], ['flash', '🔦', 'פנס'], ['map', '🗺️', 'מפה'], ['journal', '📔', 'יומן'], ['lantern', '🏮', 'פנס קסם'], ['whistle', '🦉', 'משרוקית'], ['scope', '🌌', 'טלסקופ'], ['kite', '🪁', 'עפיפון'], ['harmonica', '🎵', 'מפוחית']];
let toolsHtml = '';
function drawTools() {
  const h = !started ? '' : TOOLS.filter(q => q[0] === 'help' || q[0] === 'guide' || q[0] === 'sky' || q[0] === 'world' || q[0] === 'souv' || S.inv[q[0]]).map(q => `<div class="tl${(q[0] === 'flash' && S.flashOn) || (q[0] === 'kite' && S.kiteOn) || (q[0] === 'binoc' && binoc) || (q[0] === 'sky' && special && special.name === 'sky') ? ' on' : ''}" data-t="${q[0]}"><span class="ic">${q[1]}</span>${q[2]}</div>`).join('');
  if (h !== toolsHtml) { toolsHtml = h; toolsEl.innerHTML = h; toolsEl.style.display = h ? 'flex' : 'none'; }
}
toolsEl.addEventListener('click', e => { const b = e.target.closest('.tl'); if (b) toolRun(b.dataset.t); });
function binocOn() { binoc = true; binocPitch = 0; binocEl.style.display = 'block'; controls.maxPolarAngle = Math.PI - 0.1; goal = null; camera.fov = 13; camera.updateProjectionMatrix(); kidMeshes[cur].visible = false; }
function binocOff() { binoc = false; binocEl.style.display = 'none'; controls.maxPolarAngle = Math.PI / 2 - 0.06; kidMeshes[cur].visible = true; C.resize(); snapCam(); }
function toolRun(id) {
  idleT = 0; if (!started) return;
  if (id === 'guide') { if (panel === 'guide') closePanel(); else if (!panel && !busy && !binoc && !Hunt.isOpen()) openGuide(); }
  else if (panel) return;
  else if (id === 'help') helpNow();
  else if (id === 'world') WMAP.toggle();
  else if (id === 'souv') SOUV.toggle();
  else if (id === 'sky') { if (special && special.name === 'sky') skyOff(); else skyOn(); }
  else if (id === 'binoc') { if (binoc) binocOff(); else if (S.inv.binoc && !busy && !inTent && !special) binocOn(); }
  else if (id === 'flash') { if (S.inv.flash) { S.flashOn = !S.flashOn; flash.intensity = S.flashOn ? 120 : 0; lens.visible = S.flashOn; snd('tok'); } else hint("אין לכם פנס. הוא מחכה בבגאז' של הרכב", 3); }
  else if (id === 'map') Hunt.toggleMap();
  else if (id === 'kite' && S.inv.kite) { S.kiteOn = !S.kiteOn; kite.visible = kiteLine.visible = S.kiteOn; snd('pop'); }
  else if (id === 'harmonica' && S.inv.harmonica) tune();
  else if (S.inv[id] && !busy && !inTent && !binoc && !Hunt.isOpen()) Quest.tool(id);
  updateLegend();
}
// "what can I do?": said only when asked for, or after a long while of standing around
function helpNow() {
  if (!started || panel || special) return; if (Quest.help()) return; const s = suggest(); snd('pop');
  if (s[0] === 'המדבר שלכם!') { say('המדבר שלכם!', 'פתחו את היומן או את המגדיר, וחפשו מה עוד לא מצאתם'); }
  else if (0) { const ideas = IDEAS.filter(q => (S.inv.map || !q.startsWith('חפשו מטמון')) && (S.rideOK || !q.startsWith('רכבו')) && (S.inv.flash || !q.startsWith('קחו פנס'))); say('המדבר שלכם!', ideas[ideaI++ % ideas.length]); bannerT = 9; }
  else say(s[0], s[1]);
}
// looking at an animal for two seconds finds it: a ring fills around it, then its card flies into the guide
let findCur = null, findK = 0, foundTo = 0;
function screenAt(x, y, z, elm) {
  _tv.set(x, y, z).project(camera); if (_tv.z > 1 || Math.abs(_tv.x) > 1.02 || Math.abs(_tv.y) > 1.02) return false;
  elm.style.left = ((_tv.x * 0.5 + 0.5) * innerWidth) + 'px'; elm.style.top = ((-_tv.y * 0.5 + 0.5) * innerHeight) + 'px'; return true;
}
function findTick(dt) {
  let best = null, bd = 1e9; const p = player.position;
  if (special && special.sight && !panel) { best = special.sight(); }
  else if (started && !panel && !special && !inTent && !Hunt.isOpen()) {
    const yaw = player.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw);
    if (binoc) _tq.subVectors(controls.target, camera.position).normalize();
    for (const a of Life.sightings()) {
      if (SEEN[a.tab][a.id]) continue; let ok, d;
      if (binoc) { _tv.set(a.x - camera.position.x, a.y - camera.position.y, a.z - camera.position.z); d = _tv.length(); ok = d > 3 && _tv.dot(_tq) / d > 0.9962; }
      else { const dx = a.x - p.x, dz = a.z - p.z; d = Math.hypot(dx, dz); ok = d < a.r && (dx * fx + dz * fz) / (d || 1) > 0.45; }
      if (ok && d < bd) { bd = d; best = a; }
    }
  }
  if ((best && best.id) !== (findCur && findCur.id)) updateLegend(); findCur = best;
  const on = !!best && screenAt(best.x, best.y, best.z, findEl); findEl.style.display = on ? 'flex' : 'none';
}
function findNow() { const b = findCur; if (!b || panel || busy) return; findCur = null; findEl.style.display = 'none'; discover(b.tab, b.id, false); updateLegend(); }
findEl.addEventListener('click', findNow);
function showFound(tab, id) {
  const inf = GINFO[tab][id];
  foundEl.innerHTML = `<img src="${Guide.thumb(tab + id, () => tab === 'plants' ? Flora.model(id) : Life.model(id))}"><small>${tab === 'plants' ? 'מצאתם צמח!' : tab === 'birds' ? 'מצאתם ציפור!' : 'מצאתם חיה!'}</small>${inf.name}`;
  foundEl.className = 'on'; clearTimeout(foundTo); foundTo = setTimeout(() => { foundEl.className = 'fly'; foundTo = setTimeout(() => { foundEl.className = ''; }, 800); }, 2600);
}
function bubbleTick() {
  const a = curActs[0]; let on = !!a && started && !panel && !binoc && !Hunt.isOpen();
  if (on) {
    const p = player.position, yaw = player.rotation.y, q = a.at;
    on = q ? screenAt(q.x, q.y + 0.55, q.z, bubEl) : screenAt(p.x + Math.sin(yaw) * 0.5, p.y + 1.45 * KIDS[cur].scale, p.z + Math.cos(yaw) * 0.5, bubEl);
    if (on) { const h = `<span class="ic">${a.ic}</span><span class="kc">רווח</span>`; if (bubEl.dataset.h !== h) { bubEl.dataset.h = h; bubEl.innerHTML = h; } }
  }
  bubEl.style.display = on ? 'flex' : 'none';
}

// ---------- space: pick up and put down ----------
function act() {
  if (!started || busy || Hunt.isOpen() || binoc) return;
  if (inTent) { exitTent(); return; }
  if (riding) { dismount(); return; }
  const p = player.position, c = carried[0], yaw = player.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw);
  if (onPlat) { const q = POOLS[0], Lv = Math.max(0, platLvl), pl = C.PLATS[Lv], dl = Math.hypot(pl.x - q.x, pl.z - q.z) || 1; player.rotation.y = Math.atan2(q.x - pl.x, q.z - pl.z); jumpT = { t: 0, from: p.clone(), to: V(q.x + (pl.x - q.x) / dl * Math.max(0.8, dl - 3.4), q.level - 0.6 * KIDS[cur].scale, q.z + (pl.z - q.z) / dl * Math.max(0.8, dl - 3.4)), lvl: Lv, h: 1.2 + Lv * 0.5, dur: 0.95 + Lv * 0.2 }; busy = true; goal = null; snd('pop'); return; }
  if (onTree) { treeJump(); return; }
  if (swimming && !c) { if (diveT <= 0) { diveT = 8; snd('splash'); say('צוללים!', 'חפשו אבנים נוצצות בקרקעית הגב'); } return; }
  if (onTree) return;
  if (!c) {
    if (openPicker()) return;
    const o = nearestTakeable(q => q.userData.kind !== 'stone') || nearestTakeable();
    if (o) { takeObj(o); return; }
    if (step === 'open' && dist(bag) < 2.4) { hint('החזיקו את רווח לחוץ כדי לפתוח את הרוכסן', 3); return; }
    if (!S.trunkOpen && nearTrunk()) { hint("הבגאז' סגור – עמדו מאחורי הרכב ופתחו אותו", 3); return; }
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
  if (k === 'thorn') {
    if (fireDist() < 2.7 && fire.lit) { carried.length = 0; moveTo(c, V(FIRE.x, FIRE.y + 0.3, FIRE.z), 0.4, 0.6, () => { c.visible = false; sparkBurst(); }); }
    else { if (fireDist() < 2.7) hint('הקוצים יעשו גיצים רק במדורה דולקת', 3.5); putDown(c); }
    return;
  }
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
  if (inTent) { exitTent(); return; }
  if (riding) { dismount(); return; }
  if (onTree) { climbDown(); return; }
  if (nearSign() && !carried.length) { snd('tok'); openSign(); return; }
  if (!carried.length) { const pk = peakNear(); if (pk === 'glider') { startGlide(); return; } if (pk === 'cairn') { cairnAdd(); return; } }
  const c = carried[0], u = c && c.userData, k = u && u.kind, cooler = gear.cooler, cu = cooler.userData;
  const nearCooler = cooler.visible && !carried.includes(cooler) && dist(cooler) < 1.7 && !cu.inTrunk;
  if (c === matchbox) { strikeMatch(); return; }
  if (c === hammer) { if (!tapNear()) hint('עמדו ממש ליד יתד כדי להקיש', 3); return; }
  if (u && u.marsh) { eatMarsh(c); return; }
  if (k === 'wood' && u.burning > 0) { waveStick(c); return; }
  if (k === 'gear' && u.id === 'jerry') {
    if (fireDist() < 2.7) pourOnFire(c);
    else if (dist(gear.kettle) < 1.9 && gear.kettle.visible) fillKettle();
    else hint("עם הג'ריקן אפשר למלא את הקומקום או לכבות את המדורה", 4.5);
    return;
  }
  if (k === 'gear' && u.id === 'kettle') {
    if (u.done) { u.full = false; u.done = false; u.heat = 0; hop = 1; snd('eat'); star('tea'); actionCam(4.5); if (S.herb) herbTea(); else say('תה מדברי חם ומתוק!', 'שותים לאט – הוא חם'); }
    else if (!u.full && ((gear.jerry.visible && dist(gear.jerry) < 2.3) || nearWater())) fillKettle();
    else hint(u.full ? 'הקומקום מלא. הניחו אותו על המדורה וחכו שהמים ירתחו' : "הקומקום ריק. מלאו אותו ליד הג'ריקן, בגב או במעיין", 4.5);
    return;
  }
  if (nearCooler) {
    if (!c) { openCooler(); return; }
    if (c && plain(c) && carried.length === 1) { giveMarsh(c); return; }
    if (k === 'gear' && u.id === 'pot' && Quest.needChop()) { hint('קודם חותכים את הירקות על השולחן', 4); return; }
    if (k === 'gear' && u.id === 'pot') { fillPot(); say('ירקות בסיר!', 'הניחו את הסיר על המדורה: רווח ליד האש'); return; }
    hint('קודם הניחו את מה שבידיים, ואז פתחו את הצידנית', 3.5); return;
  }
  if (nearTrunk()) { toggleTrunk(); return; }
  if (!c) { const pl = Flora.near(player.position); if (pl) { plantUse(pl); return; } }
  const pot = gear.pot, pu = pot.userData;
  if (!c && pu.onFire && fireDist() < 2.7) {
    if (pu.done && Quest.dinner()) Quest.servePot();
    else if (pu.done) { pu.full = false; pu.done = false; pu.heat = 0; pu.veg.visible = false; pu.lid.visible = pu.knob.visible = true; hop = 1; snd('eat'); actionCam(4.5); star('poike', 2); say('פויקה מעולה!', 'ארוחת מדבר אמיתית'); }
    else if (pu.full && fire.lit) { pu.heat += 4; snd('tok'); hint('מערבבים... עוד קצת', 2.5); }
    else hint(pu.full ? 'המדורה כבויה – הפויקה לא מתבשלת' : 'הסיר ריק – שימו בו ירקות מהצידנית', 3.5);
    return;
  }
  if (Hunt.use()) return;
  if (S.rideOK && !c && Life.near()) { mount(); return; }
  if (Life.use()) return;
  if (step === 'open' && dist(bag) < 2.4) return;
  if (step === 'done' && !c && dist(tent) < 3.2) { enterTent(); return; }
  const tr = !c && nearTree(); if (tr) { climbTree(tr); return; }
}

// ---------- keys ----------
const KEYMAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
addEventListener('keydown', e => {
  if (panel) { panelKey(e); return; }
  const k = KEYMAP[e.code]; if (k) { keys[k] = true; idleT = 0; e.preventDefault(); if (special && special.key && !e.repeat) special.key(k); if (onTree && !special && !e.repeat && !busy && (k === 'u' || k === 'd')) { treeStep(k === 'u' ? 1 : -1); updateLegend(); } return; }
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { keys.space = true; runAction(0); } return; }
  if (e.repeat || !started) return;
  const dg = /^(Digit|Numpad)([1-4])$/.exec(e.code); if (dg) { runAction(+dg[2]); return; }
  if (e.code === 'Enter') helpNow();
  else if (e.code === 'KeyE') { keys.e = true; if (!special) use(); }
  else if (e.code === 'KeyR') { if (!special) shout(); }
  else if (e.code === 'KeyG') toolRun('guide');
  else if (e.code === 'KeyN' || (e.code === 'Escape' && WMAP.open)) toolRun('world');
  else if (e.code === 'Escape' && SOUV.open) toolRun('souv');
  else if (e.code === 'KeyC') { if (!special) toggleDraw(); }
  else if (e.code === 'KeyH') toolRun('harmonica');
  else if (e.code === 'KeyM' || (e.code === 'Escape' && Hunt.isOpen())) Hunt.toggleMap();
  else if (e.code === 'KeyF') toolRun('flash');
  else if (e.code === 'KeyK') toolRun('kite');
  else if (e.code === 'KeyB') toolRun('binoc');
});
// the joystick pushed in a direction: the same one-time effect as pressing that arrow key
function dirPress(k) { idleT = 0; if (panel) return; if (special && special.key) special.key(k); if (onTree && !special && !busy && (k === 'u' || k === 'd')) { treeStep(k === 'u' ? 1 : -1); updateLegend(); } }
addEventListener('keyup', e => {
  const k = KEYMAP[e.code]; if (k) keys[k] = false;
  if (e.code === 'Space') keys.space = false;
  if (e.code === 'KeyE') keys.e = false;
});
const flash = new THREE.SpotLight(0xfff0cc, 0, 34, 0.42, 0.6, 1.3); scene.add(flash, flash.target);
const lens = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.6, 3.6), fog: false })); lens.visible = false; scene.add(lens);
const kite = G.makeKite(); kite.visible = false; scene.add(kite);
const kiteLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 1, 0)]), new THREE.LineBasicMaterial({ color: 0xffffff })); kiteLine.visible = false; kiteLine.frustumCulled = false; scene.add(kiteLine);

function collide(p) {
  if (special && special.collide) { special.collide(p); return; }
  const push = (cx, cz, r) => { const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz); if (d < r) { const q = d > 1e-4 ? r / d : 1; p.x = cx + (d > 1e-4 ? dx * q : r); p.z = cz + dz * q; } };
  for (const st of stones) if (st.userData.big) push(st.position.x, st.position.z, st.userData.rad * 0.85 + 0.22);
  for (const s of solids) push(s.x, s.z, s.r + 0.2);
  for (const s of Life.blockers()) push(s.x, s.z, s.r);
  for (const f of family) if (f.m.visible) push(f.x, f.z, 0.55);
  C.PLATS.forEach((q, j) => { if (Math.abs(j - platLvl) > 1) push(q.x, q.z, q.r + 0.05); });
  if (tent.visible) push(tent.position.x, tent.position.z, step === 'poles' || step === 'pegs' ? 1.0 : 1.45);
  if (FIRE && (ringCount() || nTw || nTh)) push(FIRE.x, FIRE.z, 1.0);
  keepIn(p);
}
const BAGF = 2.0;
function playerTick(dt, t) {
  const p = player.position, kid = kidMeshes[cur], u = kid.userData, sc = KIDS[cur].scale;
  let dx = 0, dz = 0, dgo = 0, turning = false, byKeys = false, backing = false;
  if (gliding) glideTick(dt, t, p, kid);
  if (special) special.tick(dt, t, p, kid);
  if (jumpT) {
    jumpT.t += dt / (jumpT.dur || 0.95); const k = Math.min(1, jumpT.t);
    p.lerpVectors(jumpT.from, jumpT.to, k); p.y += Math.sin(Math.PI * k) * (jumpT.h || 1.4); kid.rotation.x = k * Math.PI * 2 * (jumpT.lvl >= 2 ? 2 : 1);
    if (k >= 1) {
      kid.rotation.x = 0; baseY = jumpT.to.y; const land = jumpT.land, jl = jumpT.lvl || 0; jumpT = null; busy = false; onPlat = false; platLvl = -1;
      if (land === 'ground') { collide(p); snd('tok'); say('איזו קפיצה!', 'נחתתם על החול'); } else { kidLook(true); snd('splash'); ripT = 1; splashAt(p.x, POOLS[0].level, p.z, 6 + jl * 6); star('jump'); if (jl === 3) star('jumptop', 2); if (jl === 3) say('קפיצת ענק!', 'קפצתם מהסלע הכי גבוה בגב'); else say(['ספלאאאש!', 'קפיצה מהסלע הבינוני!', 'קפיצה מהסלע הגבוה!'][jl], 'אפשר לטפס שוב, ולקפוץ מסלע גבוה יותר'); }
    }
  } else if (started && !busy && !Hunt.isOpen() && !inTent) {
    const kx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + (panel ? 0 : joy.x), kz = (keys.u ? 1 : 0) - (keys.d ? 1 : 0) + (panel ? 0 : joy.z);
    if (binoc) { player.rotation.y -= kx * dt * 0.55; binocPitch = Math.max(-0.2, Math.min(1.25, binocPitch + kz * dt * 0.3)); }
    else if (kx || kz) {
      // left and right turn the kid, up walks forward, down steps back; the camera swings round behind
      goal = null; turning = !!kx; turnV += (kx * 2.3 - turnV) * Math.min(1, dt * 12); player.rotation.y -= turnV * dt;
      if (kz && !onTree) { dx = Math.sin(player.rotation.y) * kz; dz = Math.cos(player.rotation.y) * kz; dgo = 1e9; byKeys = true; backing = kz < 0; }
    } else if (goal) {
      dx = goal.x - p.x; dz = goal.z - p.z; dgo = Math.hypot(dx, dz);
      if (dgo <= goal.reach) { goal = null; dx = dz = 0; } else { dx /= dgo; dz /= dgo; }
    }
  }
  const moving = dx || dz;
  if (!turning) turnV = 0; if (moving || turning) idleT = 0;
  if (moving) {
    if (goal && avoid > 0) { avoid -= dt; const c = Math.cos(1.3), sn = Math.sin(1.3) * avoidSide, ax = dx * c - dz * sn; dz = dx * sn + dz * c; dx = ax; }
    const sl = riding || special ? 0 : (Hm(p.x + dx * 0.6, p.z + dz * 0.6) - Hm(p.x, p.z)) / 0.6;   // uphill is slower, downhill a little faster
    if (sl > 0.2 && !S.peak.slow && Math.hypot(p.x, p.z) > 44) { S.peak.slow = 1; hint('עלייה! בעלייה הולכים לאט יותר', 3.5); }
    const ox = p.x, oz = p.z, stepLen = Math.min((swimming ? 1.7 : 3.4 * (riding ? Math.max(2.4, W4run * 1.5) : W4run)) * (backing ? 0.55 : 1) * Math.max(0.5, Math.min(1.12, 1 - sl * 1.25)) * dt, dgo);
    p.x += dx * stepLen; p.z += dz * stepLen; collide(p);
    // a camel does not swim: on its back, water and the jumping rock push you back
    if (riding && [...POOLS.map(q => [q.x, q.z, q.r + 1.8]), [PLATFORM.x, PLATFORM.z, PLATFORM.r + 1.4]].some(q => { const d = Math.hypot(p.x - q[0], p.z - q[1]); return d < q[2] && d < Math.hypot(ox - q[0], oz - q[1]); })) { p.x = ox; p.z = oz; }
    const made = Math.hypot(p.x - ox, p.z - oz);
    stuck = made < stepLen * 0.25 ? stuck + dt : 0;
    if (goal && stuck > 0.04 && avoid <= 0) { if (clockT - avoidAt < 1.2) { avoidN++; if (avoidN % 2 === 0) avoidSide = -avoidSide; } else avoidN = 0; avoid = 0.4 + 0.25 * Math.min(avoidN, 5); avoidAt = clockT + avoid; stuck = 0; }
    if (goal && (goalAge += dt) > 25) goal = null;
    if (!byKeys) { let da = Math.atan2(dx, dz) - player.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); player.rotation.y += da * Math.min(1, dt * 12); }
    walkPhase += dt * 11;
  }
  if (!moving && started && !jumpT && !onTree && !climbing && !gliding && !special) collide(p);
  moveAmt += ((moving ? 1 : 0) - moveAmt) * Math.min(1, dt * 10);
  hop = Math.max(0, hop - dt * 2.6);
  if (!jumpT && !climbing && !gliding && !special) {
    let ground = Hm(p.x, p.z), water = null;
    for (const q of POOLS) if (Math.hypot(p.x - q.x, p.z - q.z) < q.r + 0.8) water = q;
    if (onTree) { ground = onTree.y; water = null; }
    const wasL = platLvl; platLvl = -1; { let bd = 1e9; C.PLATS.forEach((q, j) => { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < q.r && d < bd && Math.abs(j - wasL) <= 1) { bd = d; platLvl = j; } }); }
    if (riding || onTree) platLvl = -1; onPlat = platLvl >= 0;
    if (onPlat) { ground = C.PLATS[platLvl].top; if (platLvl !== wasL) { if (platLvl > wasL) hop = 1; snd('tok'); hint(['הסלע הנמוך', 'הסלע הבינוני', 'הסלע הגבוה', 'הסלע הכי גבוה'][platLvl] + '! רווח – קפיצה למים' + (platLvl < 3 ? '. הסלע הבא גבוה יותר' : ''), 5); updateLegend(); } }
    const wet = !onPlat && !!water && ground < water.level - 0.06; swimming = wet && ground < water.level - 0.5 * sc;
    if (wet && !inWater) { snd('splash'); hint(water.name === 'gev' ? 'המים בגב קרירים! אפשר לשחות' : 'מעיין הנווה – מים רדודים ונעימים', 3.5); }
    inWater = wet;
    if (!swimming) diveT = 0; else if (diveT > 0) { diveT -= dt; if (diveT <= 0) { snd('splash'); hint('עליתם לנשום אוויר. רווח – לצלול שוב', 3); } }
    const diving = diveT > 0;
    bubbles.forEach((b, i) => { b.visible = diving; if (diving) { const k = (t * 0.9 + i / 5) % 1; b.position.set(p.x + Math.sin(t * 3 + i * 2) * 0.12, p.y + 0.25 + k * 0.7, p.z + Math.cos(t * 2.3 + i) * 0.12); } });
    diveEl.style.opacity = diving ? 1 : 0; kid.userData.mask.visible = diving;
    { const n = diving ? Math.ceil(diveT) : 0; if (n !== airN) { airN = n; diveEl.textContent = '🫧'.repeat(n); } }
    if (water === POOLS[0] || diving) weeds.forEach((w, i) => { w.rotation.z = Math.sin(t * 1.3 + i) * 0.16; w.rotation.x = Math.cos(t * 1.1 + i * 2) * 0.1; });
    if (diving) for (const o of treasures) { const tu = o.userData; if (tu.taken || Math.hypot(o.position.x - p.x, o.position.z - p.z) > 1) continue;
      tu.taken = true; S.treas = (S.treas || 0) + 1; snd('ok'); star('poolfind'); if (S.treas === treasures.length) star('poolall', 2);
      say('מצאתם ' + TRS[tu.tr] + '!', S.treas === treasures.length ? 'הוצאתם את כל האוצרות מקרקעית הגב!' : `אוצרות מהגב: ${S.treas} מתוך ${treasures.length}. הם מחכים לכם על החוף`);
      const a = (-24 + tu.i * 6) * Math.PI / 180, sx = POOLS[0].x + Math.cos(a) * (POOLS[0].r + 1.5), sz = POOLS[0].z + Math.sin(a) * (POOLS[0].r + 1.5);
      moveTo(o, V(sx, Hm(sx, sz) + 0.06, sz), 1.6, 2.2, () => { o.scale.setScalar(1.5); puff(sx, Hm(sx, sz) + 0.1, sz); }); }
    for (const g of gems) { g.rotation.y = t; if (diving && g.visible && Math.hypot(g.position.x - p.x, g.position.z - p.z) < 0.9) { g.visible = false; S.gems++; star('gem' + S.gems); snd('ok'); say(`מצאתם אבן נוצצת בקרקעית! ${S.gems} מתוך 3`, S.gems === 3 ? 'אספתם את כולן!' : 'יש עוד בקרקעית הגב'); } }
    if (wet) kidLook(true); else if (swimLook && !onPlat && POOLS.every(q => Math.hypot(p.x - q.x, p.z - q.z) > q.r + 3.5)) kidLook(false);
    baseY += ((swimming ? Math.max(ground + 0.05, diving ? Math.min(water.level - 0.8, ground + 0.35) : water.level - 0.6 * sc) : ground) - baseY) * Math.min(1, dt * (diving ? 4 : 12));
    p.y = baseY + (swimming ? Math.sin(t * 2.4) * 0.03 : Math.abs(Math.sin(walkPhase)) * 0.03 * moveAmt) + Math.sin(hop * Math.PI) * 0.28 + (riding ? 1.8 : 0);
    kid.rotation.x += ((diving ? 1.35 : swimming ? 0.5 : 0) - kid.rotation.x) * Math.min(1, dt * 8);
    ripT = wet ? (ripT + dt * 0.9) % 1 : Math.max(0, ripT - dt);
    ripple.material.opacity = wet ? (1 - ripT) * 0.7 : 0;
    if (wet) { ripple.position.set(p.x, water.level + 0.02, p.z); ripple.scale.setScalar(1 + ripT * 3); }
  }
  const a = Math.sin(walkPhase) * 0.75 * moveAmt, front = !!gliding || (carried.length && carried[0] !== bag) || !!match;
  u.legs[0].rotation.x = riding ? -1.35 : a; u.legs[1].rotation.x = riding ? -1.35 : -a;
  if (swimming) { u.arms[0].rotation.x = -1.6 + Math.sin(t * 5) * 0.8; u.arms[1].rotation.x = -1.6 - Math.sin(t * 5) * 0.8; const kk = Math.sin(t * (diveT > 0 ? 10 : 6)) * 0.42; u.legs[0].rotation.x = kk; u.legs[1].rotation.x = -kk; }
  else { u.arms[0].rotation.x = front ? -1.25 : -a * 0.8; u.arms[1].rotation.x = front ? -1.25 : a * 0.8; }
  u.head.rotation.z = Math.sin(t * 1.3) * 0.04;
  if (special && special.pose) special.pose(u, t);
  // what the kid is carrying
  const yaw = player.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw);
  let torch = null;
  carried.forEach((o, i) => {
    const ud = o.userData, k = ud.kind, hx = p.x + fx * 0.3, hz = p.z + fz * 0.3;
    if (k === 'bag') { o.position.set(p.x - fx * 0.2, p.y + 0.62 * sc, p.z - fz * 0.2); o.rotation.y = yaw; }
    else if (k === 'pole') { o.rotation.set(-Math.PI / 2, 0, 0); o.position.set(hx, p.y + 0.92, hz); }
    else if (k === 'hammer') { if (!hammerBusy) { o.position.set(hx, p.y + 0.56 * sc, hz); o.rotation.set(0, yaw + Math.PI / 2, -0.5); } }
    else if (k === 'wood' && S.drawing) {
      const tx = p.x + fx * 0.62, tz = p.z + fz * 0.62, ty = Hm(tx, tz) + 0.02;
      _tq.set(tx - (p.x + fx * 0.24), ty - (p.y + 0.5 * sc), tz - (p.z + fz * 0.24)).normalize(); o.quaternion.setFromUnitVectors(UP, _tq);
      o.position.set(tx - _tq.x * ud.len, ty - _tq.y * ud.len, tz - _tq.z * ud.len);
      const dd = lastTip ? Math.hypot(tx - lastTip.x, tz - lastTip.z) : 9;
      if (dd > 0.6) lastTip = { x: tx, z: tz }; else if (dd > 0.09) { if (!inWater) addTrail(lastTip, { x: tx, z: tz }); lastTip = { x: tx, z: tz }; }
    } else if (k === 'wood' && (ud.marsh || ud.burning > 0)) {
      const wv = waveT > 0 && ud.burning > 0 ? Math.sin(t * 34) * 0.9 : 0;
      _tq.set(fx * 0.85 + fz * wv, ud.marsh ? 0.2 : 0.8, fz * 0.85 - fx * wv).normalize(); o.quaternion.setFromUnitVectors(UP, _tq); o.position.set(p.x + fx * 0.26, p.y + 0.56 * sc, p.z + fz * 0.26);
      if (ud.burning > 0) torch = o;
    } else if (k === 'wood') {
      const rt = _tq.set(fz, 0, -fx), hl = ud.len / 2, h = p.y + 0.5 * sc + i * 0.035, f = 0.3 + (i % 2) * 0.05;
      o.quaternion.setFromUnitVectors(UP, rt); o.position.set(p.x + fx * f - rt.x * hl, h, p.z + fz * f - rt.z * hl);
    } else { o.position.set(hx, p.y + 0.48 * sc + ud.rest * 0.5, hz); if (k !== 'stone') o.rotation.y = yaw; }
  });
  if (S.drawing && !oneTwig()) S.drawing = false;
  if (waveT > 0) { waveT -= dt; if (waveT <= 0 && torch) { const ud = torch.userData; _tv.set(0, 1, 0).applyQuaternion(torch.quaternion); ud.burning = 0; puff(torch.position.x + _tv.x * ud.len, torch.position.y + _tv.y * ud.len, torch.position.z + _tv.z * ud.len); torch = null; say('נופפתם מהר והאש כבתה', 'נשאר רק עשן. אפשר להדליק את המקל שוב במדורה'); } }
  torchFx.visible = !!torch;
  if (torch) {
    const ud = torch.userData; ud.burning -= dt; _tv.set(0, 1, 0).applyQuaternion(torch.quaternion);
    torchFx.position.copy(torch.position).addScaledVector(_tv, ud.len); torchFx.children[0].scale.set(1, 1.6 + 0.4 * Math.sin(t * 25), 1);
    if (ud.burning <= 0) { ud.burning = 0; puff(torchFx.position.x, torchFx.position.y, torchFx.position.z, 4); hint('המקל כבה', 2.5); }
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
  { // choosing where the campfire goes: a ring on the sand in front of the kid, green where a fire may be lit
    const on = !FIRE && c0 && c0.userData.kind === 'stone' && !special;
    if (on) { const x = p.x + fx * 1.15, z = p.z + fz * 1.15; fireWhy = fireSpotAt(x, z); fireFoot.position.set(x, Hm(x, z) + 0.07, z); fireFoot.material.color.set(fireWhy ? 0xff4433 : 0x3dff7a); } else fireWhy = null;
    fireFoot.visible = !!on;
  }
  roastTick(dt); matchTick(dt);
  if (S.flashOn) {
    flash.position.set(p.x + fx * 0.25, p.y + 0.66 * sc, p.z + fz * 0.25); flash.target.position.set(p.x + fx * 9, p.y + 0.1 + flashLift, p.z + fz * 9);
    lens.position.set(p.x + fx * 0.22 - fz * 0.16, p.y + 0.5 * sc, p.z + fz * 0.22 + fx * 0.16);
  }
  if (S.kiteOn) {
    kite.position.set(p.x - fx * 2.4 + Math.sin(t * 0.9) * 0.6, p.y + 3.6 + Math.sin(t * 1.4) * 0.3, p.z - fz * 2.4 + Math.cos(t * 0.7) * 0.6); kite.rotation.set(-0.5, yaw, Math.sin(t * 1.2) * 0.25);
    const g = kiteLine.geometry.attributes.position; g.setXYZ(0, p.x + fx * 0.2, p.y + 0.6 * sc, p.z + fz * 0.2); g.setXYZ(1, kite.position.x, kite.position.y - 0.4, kite.position.z); g.needsUpdate = true;
  }
  // camera
  if (binoc) {
    camera.position.set(p.x, p.y + 0.98 * sc, p.z); controls.target.set(p.x + fx * 14, p.y + 0.9 * sc + Math.tan(binocPitch) * 14, p.z + fz * 14); lastP.copy(p); camY = p.y;
    if ((spotT -= dt) <= 0) { spotT = 0.25; _tv.subVectors(controls.target, camera.position).normalize(); const nm = Life.spotted(camera.position, _tv); if (nm) { hint('🔭 ' + nm, 0.7); star('binoc'); } }
  }
  else if (special && special.cam) { special.cam(dt, p); lastP.copy(p); camY = p.y; }
  else if (platLvl >= 0 || (jumpT && jumpT.lvl !== undefined)) {   // on the jumping rocks the cliff would hide the kid, so the camera watches from across the pool
    const q = POOLS[0]; _tv.set(q.x + q.r + 4.2, q.level + 3.3 + 0.55 * Math.max(0, platLvl), q.z); camera.position.lerp(_tv, Math.min(1, dt * 2.5));
    _tv.set(p.x * 0.6 + q.x * 0.4, p.y * 0.6 + q.level * 0.4 + 0.6, p.z * 0.6 + q.z * 0.4); controls.target.lerp(_tv, Math.min(1, dt * 5)); lastP.copy(p); camY = p.y;
  }
  else if (diveT > 0 || diveOut > 0) {   // diving: the camera goes under the water, close behind the diver
    const yaw = player.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw), q = POOLS[Math.hypot(p.x - POOLS[1].x, p.z - POOLS[1].z) < POOLS[1].r + 1 ? 1 : 0];
    if (diveT > 0) {
      diveOut = 1.1; const cx = p.x - fx * 2.5, cz = p.z - fz * 2.5; _tv.set(cx, Math.max(Math.min(q.level - 0.15, p.y + 0.8), Hm(cx, cz) + 0.3), cz); camera.position.lerp(_tv, Math.min(1, dt * 4));
      _tv.set(p.x + fx * 0.9, p.y + 0.2, p.z + fz * 0.9); controls.target.lerp(_tv, Math.min(1, dt * 6));
    } else { diveOut -= dt; _tv.set(p.x - fx * 6.1, p.y + 5.1, p.z - fz * 6.1); camera.position.lerp(_tv, Math.min(1, dt * 4)); _tv.set(p.x, p.y + 0.7, p.z); controls.target.lerp(_tv, Math.min(1, dt * 6)); }
    lastP.copy(p); camY = p.y;
  }
  else {
    // the camera follows the kid's feet, not every bounce of the walk, so the picture stays steady
    const yRef = jumpT || gliding || climbing || special ? p.y : baseY + (riding ? 1.8 : 0);
    camY += (yRef - camY) * Math.min(1, dt * 6);
    _tv.set(p.x - lastP.x, camY - lastP.y, p.z - lastP.z); camera.position.add(_tv); controls.target.add(_tv); lastP.set(p.x, camY, p.z);
    lookoutCam(dt);
    if (moving || turning || gliding) camSettle = 0.8; else camSettle -= dt;
    if (camSettle > 0 && !downAt) {          // ease the camera round to behind the kid
      const ox = camera.position.x - controls.target.x, oz = camera.position.z - controls.target.z;
      let a = player.rotation.y + Math.PI - Math.atan2(ox, oz); a = Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * (goal ? 1.6 : 7));
      const c = Math.cos(a), sn = Math.sin(a);
      camera.position.x = controls.target.x + ox * c + oz * sn; camera.position.z = controls.target.z - ox * sn + oz * c;
    }
    camActTick(dt, moving || turning);
  }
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
el.addEventListener('pointerdown', e => { if (started && !binoc) downAt = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; });
addEventListener('pointercancel', e => { if (downAt && downAt.id === e.pointerId) downAt = null; });
addEventListener('pointerup', e => {
  const dn = downAt; if (dn && e.pointerId !== dn.id) return;   // another finger (joystick, button) was lifted
  downAt = null;
  if (!started || busy || !dn || window.__noClick || onTree || inTent || climbing || Math.hypot(e.clientX - dn.x, e.clientY - dn.y) >= 8 || performance.now() - dn.t >= 450) return;
  const p = groundPoint(e); if (!p) return;
  keepIn(p);
  goal = { type: 'walk', x: p.x, z: p.z, reach: 0.12 }; goalAge = 0;
  goMark.position.set(p.x, Hm(p.x, p.z) + 0.06, p.z); goMark.material.opacity = 0.9;
});

// ---------- stage 1: panels (boot picker, reserve sign), action camera, quiet animals ----------
let panel = null, pickI = 0, pickList = [], camAct = 0, camSave = null, camSide = 1, stillT = 0;
const pCss = document.createElement('style');
pCss.textContent = `#panel{position:fixed;inset:0;z-index:16;display:none;align-items:center;justify-content:center;background:rgba(8,6,4,.6);direction:rtl;font-family:-apple-system,"Heebo","Arial Hebrew",sans-serif;color:#fff}
#panel .box{width:min(92vw,760px);max-height:92vh;overflow:auto;border-radius:22px;padding:20px 26px;background:#2b2118;box-shadow:0 20px 60px rgba(0,0,0,.6);border:3px solid #6b4f33;box-sizing:border-box}
#panel h2{margin:0 0 12px;font-size:28px;text-align:center}
#panel h3{margin:14px 0 6px;font-size:20px;color:#ffd84a}
#panel .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr));gap:12px}
#panel .card{border-radius:16px;padding:12px 8px;text-align:center;background:#3b2e22;border:3px solid transparent;cursor:pointer}
#panel .card.sel{border-color:#ffd84a;background:#55402a}
#panel .card .em{font-size:46px;line-height:1.1}
#panel .card b{display:block;font-size:19px;margin-top:4px}
#panel .card small{display:block;font-size:14px;opacity:.8;margin-top:2px}
#panel .foot{margin-top:14px;text-align:center;font-size:16px;opacity:.9}
#panel .kc{display:inline-block;min-width:26px;padding:2px 8px;margin:0 4px;border-radius:7px;background:#fff;color:#222;font-weight:800}
#panel .li{font-size:18px;line-height:1.7}
#panel .cols{display:grid;grid-template-columns:1fr 1fr;gap:0 22px}
#panel .sign{background:#4a3520;border-color:#8a6a45}
#panel .tabs{display:flex;gap:8px;justify-content:center;margin-bottom:12px}
#panel .tab{padding:8px 14px;border-radius:14px;background:#3b2e22;font-size:19px;font-weight:700;cursor:pointer;border:3px solid transparent}
#panel .tab.sel{border-color:#ffd84a;background:#55402a}
#panel .tab small{opacity:.75;font-weight:400}
#panel .guide .cards{grid-template-columns:repeat(auto-fit,minmax(104px,1fr));gap:9px}
#panel .guide .card{padding:6px 4px 8px}
#panel .guide .card b{font-size:16px}
#panel .card img{display:block;width:100%;max-width:104px;aspect-ratio:1;margin:0 auto}
#panel .card.unk img{filter:brightness(0);opacity:.5}
#panel .info{margin-top:12px;padding:12px 16px;border-radius:14px;background:#3b2e22;font-size:19px;line-height:1.5;min-height:78px}`;
document.head.appendChild(pCss);
const panelEl = document.createElement('div'); panelEl.id = 'panel'; document.body.appendChild(panelEl);
const PICK = { flash: ['🔦', 'פנס', 'לטיול בחושך'], binoc: ['🔭', 'משקפת', 'לראות חיות מרחוק'], bag: ['⛺', 'תיק האוהל', 'להקים אוהל'], mat: ['🧺', 'מחצלת', 'לשבת ליד המדורה'], cooler: ['🧊', 'צידנית', 'כל האוכל לטיול'],
  matchbox: ['🔥', 'גפרורים', 'להדליק מדורה'], kettle: ['🫖', 'קומקום', 'להכין תה'], jerry: ['💧', "ג'ריקן מים", 'לקומקום ולכיבוי האש'], pot: ['🍲', 'סיר פויקה', 'לבשל על האש'] };
const pid = o => o.userData.id || o.userData.kind;
function showPanel(kind, html) { panel = kind; goal = null; keys.u = keys.d = keys.l = keys.r = false; panelEl.innerHTML = touchUI ? tt(html) + touchUI.closeHtml : html; panelEl.style.display = 'flex'; updateLegend(); }
function closePanel() {
  if (panel === 'sign' && !S.signRead) { S.signRead = true; star('sign'); }
  panel = null; panelEl.style.display = 'none'; updateLegend();
}
function renderPick() {
  pickList = items.filter(o => o.userData.inTrunk && takeable(o) && PICK[pid(o)]).sort((a, b) => TRUNK_ORDER.indexOf(pid(a)) - TRUNK_ORDER.indexOf(pid(b)));
  if (!pickList.length) { closePanel(); return; }
  pickI = Math.min(pickI, pickList.length - 1);
  showPanel('pick', `<div class="box"><h2>מה מוציאים מהבגאז'?</h2><div class="cards">${pickList.map((o, i) => { const q = PICK[pid(o)]; return `<div class="card${i === pickI ? ' sel' : ''}" data-i="${i}"><div class="em">${q[0]}</div><b>${q[1]}</b><small>${q[2]}</small></div>`; }).join('')}</div>
<div class="foot"><span class="kc">⬅</span><span class="kc">➡</span> לבחור · <span class="kc">רווח</span> לקחת · <span class="kc">Esc</span> לסגור</div></div>`);
}
function openPicker() { if (carried.length || !S.trunkOpen || !nearTrunk() || busy) return false; pickI = 0; renderPick(); return panel === 'pick'; }
function pickTake() { const o = pickList[pickI]; if (!o) return; takeObj(o); if (carried.length) closePanel(); else renderPick(); }
function openSign() {
  const np = Object.keys(S.plants).length, na = Object.keys(S.animals).length, ok = v => v ? '✅' : '⬜', chest = Object.keys(S.done).some(q => q.startsWith('chest'));
  showPanel('sign', `<div class="box sign"><h2>🏜️ חניון לילה · נחל צאלים</h2>
<h3>שומרים על המדבר</h3><div class="cols"><div class="li">✅ מדורה רק בתוך מעגל אבנים<br>✅ אוספים ענפים יבשים מהקרקע<br>✅ מכבים את האש לפני השינה<br>✅ עומדים בשקט, והחיות מתקרבות<br>✅ בהר הולכים רק בשביל המסומן</div>
<div class="li">🚫 לא שוברים ענפים מעץ חי<br>🚫 לא מאכילים חיות בר<br>🚫 לא נוגעים בנחשים ובעקרבים<br>🚫 לא זורקים אבנים על חיות<br>🚫 לא משאירים אשפה בשטח</div></div>
<h3>המשימות שלכם</h3>${Quest.signHtml()}
<h3>איך משחקים</h3><div class="li">החיצים – הולכים ומסתובבים · <span class="kc">רווח</span> עושה את מה שמצויר בכרטיס הכתום<br>כשיש עוד אפשרויות, הן מופיעות בכרטיסים <span class="kc">1</span> <span class="kc">2</span> <span class="kc">3</span> <span class="kc">4</span>. הכלים שלכם מחכים בצד המסך.<br>כשמסיימים פרק מקבלים כוכב ⭐ ופרס.</div>
<div class="foot"><span class="kc">רווח</span> לסגור</div></div>`);
}
panelEl.addEventListener('click', e => {
  if (panel === 'quest') { Quest.panelClick(e); return; }
  if (panel === 'guide') { const tb = e.target.closest('.tab'), gc = e.target.closest('.card'); if (tb) { gTab = +tb.dataset.t; gI = 0; renderGuide(true); } else if (gc) { gI = +gc.dataset.i; renderGuide(true); } else if (!e.target.closest('.box')) closePanel(); return; }
  const cd = e.target.closest('.card'); if (panel === 'pick' && cd) { pickI = +cd.dataset.i; pickTake(); } else if (panel === 'menu' && cd) { menu.i = +cd.dataset.i; menuTake(); } else if (!e.target.closest('.box') || panel === 'sign') closePanel(); });
function panelKey(e) {
  const k = e.code; e.preventDefault(); if (e.repeat) return;
  if (panel === 'quest') { Quest.panelKey(k); return; }
  if (panel === 'guide') { guideKey(k); return; }
  if (panel === 'menu') { menuKey(k); return; }
  if (panel === 'pick') {
    const n = pickList.length;
    if (k === 'ArrowLeft' || k === 'ArrowDown') { pickI = (pickI + 1) % n; renderPick(); }
    else if (k === 'ArrowRight' || k === 'ArrowUp') { pickI = (pickI + n - 1) % n; renderPick(); }
    else if (k === 'Space' || k === 'Enter') pickTake();
    else if (k === 'KeyE' || k === 'Escape') closePanel();
  } else if (k === 'Space' || k === 'Enter' || k === 'KeyE' || k === 'Escape') closePanel();
}
// the reserve sign beside the car
const signPt = (() => {
  const q = local2world(CAR.x, CAR.z, CAR.yaw, 3.3, -3.3, { x: 0, z: 0 }), y = Hm(q.x, q.z), g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 0.9 });
  for (const sx of [-0.62, 0.62]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.9, 8), wood); p.position.set(sx, 0.95, 0); p.castShadow = true; g.add(p); }
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 340; const x = cv.getContext('2d');
  x.fillStyle = '#6b4a2b'; x.fillRect(0, 0, 512, 340); x.strokeStyle = '#f3ead8'; x.lineWidth = 8; x.strokeRect(12, 12, 488, 316);
  x.fillStyle = '#f3ead8'; x.textAlign = 'center'; x.direction = 'rtl'; x.font = '800 54px -apple-system, "Arial Hebrew", sans-serif'; x.fillText('חניון לילה', 256, 92);
  x.font = '700 44px -apple-system, "Arial Hebrew", sans-serif'; x.fillText('נחל צאלים', 256, 150); x.font = '600 30px -apple-system, "Arial Hebrew", sans-serif'; x.fillText('מה מותר ומה אסור', 256, 222); x.fillText('המשימות שלכם', 256, 268);
  x.font = '40px sans-serif'; x.fillText('🔥  ⛺  🦊  🌿', 256, 316);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.06), [wood, wood, wood, wood, face, face]);
  board.position.y = 1.4; board.castShadow = true; g.add(board);
  g.position.set(q.x, y, q.z); g.rotation.y = CAR.yaw + Math.PI; scene.add(g); solids.push({ x: q.x, z: q.z, r: 0.5 });
  return { x: q.x, z: q.z, position: V(q.x, y + 1.6, q.z) };
})();
const nearSign = () => Math.hypot(signPt.x - player.position.x, signPt.z - player.position.z) < 2.3;
// action camera: swings round to the kid's front-side and comes closer while they do something worth seeing
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
function actionCam(secs = 4) {
  if (binoc || riding || inTent || swimming || onTree) return;
  if (!camSave) {
    const ox = camera.position.x - controls.target.x, oz = camera.position.z - controls.target.z, cur = Math.atan2(ox, oz), yaw = player.rotation.y;
    camSave = { r: Math.hypot(ox, oz), y: camera.position.y - controls.target.y };
    camSide = Math.abs(wrapA(yaw + 0.9 - cur)) < Math.abs(wrapA(yaw - 0.9 - cur)) ? 1 : -1;
  }
  camAct = Math.max(camAct, secs);
}
function camActTick(dt, moving) {
  if (!camSave) return;
  if (downAt || binoc) { camAct = 0; camSave = null; return; }
  if (moving) camAct = 0; else camAct -= dt;
  const on = camAct > 0, tg = controls.target, ox = camera.position.x - tg.x, oz = camera.position.z - tg.z, oy = camera.position.y - tg.y, r = Math.hypot(ox, oz), cur = Math.atan2(ox, oz), k = Math.min(1, dt * (on ? 2.2 : 3));
  const a = on ? cur + wrapA(player.rotation.y + 0.9 * camSide - cur) * k : cur, nr = r + ((on ? 3.3 : camSave.r) - r) * k, ny = oy + ((on ? 1.9 : camSave.y) - oy) * k;
  camera.position.set(tg.x + Math.sin(a) * nr, tg.y + ny, tg.z + Math.cos(a) * nr);
  if (!on && Math.abs(nr - camSave.r) < 0.04) camSave = null;
}
const stillP = V(0, 0, 0); let stillYaw = 0;
function stage1Tick(dt) {
  const p = player.position, yaw = player.rotation.y;
  if (p.distanceToSquared(stillP) > 1e-6 || yaw !== stillYaw || busy || panel) stillT = 0; else stillT += dt;
  stillP.copy(p); stillYaw = yaw;
  if (fire.lit && fireDist() < 3.4 && stillT > 1.5) actionCam(0.5);      // resting by the fire: look at the kid, not at their back
  const quiet = stillT > 3 && !inTent && !swimming && !riding && !onTree;
  if (quiet) Life.lure(p.x + Math.sin(yaw) * 2.2, p.z + Math.cos(yaw) * 2.2); else Life.lure(null);
}
// ---------- stage 2: desert plants ----------
S.plants = {}; S.herb = null;
// ---------- stage 3: the field guide ----------
S.animals = {}; S.birds = {};
const SEEN = { plants: S.plants, animals: S.animals, birds: S.birds }, GINFO = { plants: Flora.INFO, animals: Life.INFO, birds: Life.BIRDS };
const TABS = [['plants', '🌿', 'צמחים'], ['animals', '🦌', 'חיות'], ['birds', '🐦', 'ציפורים']];
let gTab = 0, gI = 0;
function renderGuide(talk) {
  const tab = TABS[gTab][0], ids = Object.keys(GINFO[tab]), seen = SEEN[tab]; gI = Math.max(0, Math.min(gI, ids.length - 1));
  const id = ids[gI], inf = GINFO[tab][id], ok = seen[id];
  showPanel('guide', `<div class="box guide"><h2>📖 המגדיר</h2><div class="tabs">${TABS.map((q, i) => `<div class="tab${i === gTab ? ' sel' : ''}" data-t="${i}">${q[1]} ${q[2]} <small>${Object.keys(SEEN[q[0]]).length}/${Object.keys(GINFO[q[0]]).length}</small></div>`).join('')}</div>
<div class="cards">${ids.map((k, i) => `<div class="card${i === gI ? ' sel' : ''}${seen[k] ? '' : ' unk'}" data-i="${i}"><img src="${Guide.thumb(tab + k, () => tab === 'plants' ? Flora.model(k) : Life.model(k))}"><b>${seen[k] ? GINFO[tab][k].name : '?'}</b></div>`).join('')}</div>
<div class="info"><b>${ok ? inf.name : 'עוד לא מצאתם'}</b><br>${ok ? inf.fact : '💡 ' + inf.where + (tab === 'plants' ? '. עמדו לידו ולחצו רווח' : '. הסתכלו עליה עד שהעיגול מתמלא')}</div>
<div class="foot"><span class="kc">⬅</span><span class="kc">➡</span> לבחור · <span class="kc">⬆</span><span class="kc">⬇</span> להחליף דף · <span class="kc">רווח</span> לסגור</div></div>`);
  if (talk && ok) speak([inf.name, inf.fact]);
}
function openGuide(tab, id) {
  if (tab) { gTab = TABS.findIndex(q => q[0] === tab); gI = Object.keys(GINFO[tab]).indexOf(id); renderGuide(false); } else { star('guide'); renderGuide(true); }
}
function guideKey(k) {
  const n = Object.keys(GINFO[TABS[gTab][0]]).length;
  if (k === 'ArrowLeft') { gI = (gI + 1) % n; renderGuide(true); }
  else if (k === 'ArrowRight') { gI = (gI + n - 1) % n; renderGuide(true); }
  else if (k === 'ArrowDown' || k === 'ArrowUp') { gTab = (gTab + (k === 'ArrowDown' ? 1 : 2)) % 3; gI = 0; renderGuide(true); }
  else if (k === 'KeyG' || k === 'KeyE' || k === 'Escape' || k === 'Space' || k === 'Enter') closePanel();
}
// meeting a plant or an animal for the first time: a star, its name, and its page in the guide
function discover(tab, id, open, quiet) {
  const inf = GINFO[tab][id], seen = SEEN[tab], first = !seen[id]; seen[id] = true;
  if (first) {
    star(tab + '_' + id); showFound(tab, id);
  }
  if (0) {
    if (tab !== 'birds' && Object.keys(seen).length === 5) setTimeout(() => { star('learn_' + tab, 2); say(tab === 'plants' ? 'למדתם על חמישה צמחי בר!' : 'למדתם על חמש חיות בר!', 'משימה הושלמה. כל הכבוד'); }, 9000);
  }
  if (!quiet && (first || open)) { snd('ok'); say(inf.name, inf.fact); }
  if (open) openGuide(tab, id); updateLegend();
}
const unmet = () => Life.nearAnimal((tab, id) => SEEN[tab][id]);

function plantUse(pl) {
  const inf = Flora.INFO[pl.id], first = !S.plants[pl.id];
  if (inf.tea && !first && !S.herb) { S.herb = pl.id; snd('pop'); hop = 1; say('קטפתם כמה עלים', 'הם ייכנסו לתה הבא שתכינו'); updateLegend(); return; }
  discover('plants', pl.id, true);
}
function herbTea() { S.herb = null; star('herbtea', 2); say('תה מצמחי מדבר!', 'יש לו ריח מיוחד. בטבע קוטפים רק עם מבוגר שמכיר את הצמח'); updateLegend(); }
let fadeLeaf = null;
function seeThrough(o) { o.userData.solid = o.userData.solid || o.material; if (!fadeLeaf) { fadeLeaf = o.userData.solid.clone(); fadeLeaf.transparent = true; fadeLeaf.opacity = 0.28; fadeLeaf.depthWrite = false; } return fadeLeaf; }
// ---------- stars and prizes ----------
const starCss = document.createElement('style');
starCss.textContent = `#stars{position:fixed;left:64px;top:12px;z-index:8;height:44px;display:none;align-items:center;gap:10px;padding:0 14px;border-radius:999px;background:rgba(12,10,22,.66);color:#fff;font:700 18px -apple-system,"Heebo","Arial Hebrew",sans-serif;direction:rtl}
#stars .nx{font-size:14px;font-weight:600;opacity:.9;border-right:1px solid rgba(255,255,255,.3);padding-right:10px}
#starPop{position:fixed;left:50%;top:30%;z-index:9;transform:translate(-50%,0) scale(.6);opacity:0;pointer-events:none;font:800 54px -apple-system,sans-serif;color:#ffd84a;text-shadow:0 4px 18px rgba(0,0,0,.6);transition:opacity .35s,transform .35s}
#starPop.on{opacity:1;transform:translate(-50%,-30px) scale(1)}`;
document.head.appendChild(starCss);
const starsEl = mkEl('stars'), starPop = mkEl('starPop');
// every new thing the kid does is worth a star; stars open prizes
const PRIZES = [
  { at: 3, ic: '🗺️', sub: 'מפת מטמון! היא מחכה לכם בצד המסך', fn() { S.inv.map = true; S.maps = 1; } },
  { at: 6, ic: '✨', sub: 'גחליליות! הן ילוו אתכם בחושך', fn() { S.flies = true; } },
  { at: 9, ic: '🗺️', sub: 'מפה למטמון חדש! היא מחכה לכם בצד המסך', fn() { S.inv.map = true; S.maps = 2; } },
  { at: 12, ic: '🐪', sub: 'עכשיו אפשר לרכוב על הגמל! גשו אליו ולחצו רווח', fn() { S.rideOK = true; } },
  { at: 15, ic: '🗺️', sub: 'מפה למטמון חדש! היא מחכה לכם בצד המסך', fn() { S.inv.map = true; S.maps = 3; } },
  { at: 20, ic: '🎆', sub: 'אלופי המדבר! זיקוקים לכבודכם', fn() { showT = 24; env.target = 1; env.speed = 0.3; } }];
let prizeN = 0, popT = 0, showT = 0, nextBoom = 0, annT = 0, starHtml = '';
const annQ = [];
function drawStars() {
  const nx = PRIZES[prizeN], left = nx ? nx.at - S.stars : 0;
  const h = 1 ? '' : `<span>⭐ ${S.stars}</span><span class="nx">${nx ? (left > 0 ? `${nx.ic} בעוד ${left}` : `${nx.ic} 🎁`) : '🏆 אלופי המדבר'}</span>`;
  if (h !== starHtml) { starHtml = h; starsEl.innerHTML = h; starsEl.style.display = h ? 'flex' : 'none'; }
}
function star(id) { if (S.done[id]) return; S.done[id] = true; Quest.onDone(id); }
function star_old(id, n = 1) {
  if (S.done[id]) return; S.done[id] = true; const first = S.stars === 0; S.stars += n; if (n >= 2) famCheer();
  starPop.textContent = `+${n} ⭐`; starPop.classList.add('on'); popT = 1.6; [0, 1].forEach(i => setTimeout(() => snd('ok'), 250 + i * 140));
  if (!annQ.length) annT = 5;
  if (first) annQ.push(['כוכב ראשון!', 'כל דבר חדש שתעשו נותן כוכב. כוכבים נותנים פרסים', null]);
  let q = prizeN + annQ.filter(a => a[2]).length;
  while (PRIZES[q] && S.stars >= PRIZES[q].at) { annQ.push(['קיבלתם פרס!', PRIZES[q].sub, PRIZES[q]]); q++; }
  drawStars();
}
const flyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.8, 0.7), fog: false });
const flies = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), flyMat); m.visible = false; scene.add(m); return { m, sp: rr(0.4, 1.1) * (Math.random() < 0.5 ? -1 : 1), ph: rr(0, 6.28), r: rr(0.7, 2.2), h: rr(0.5, 1.6) }; });
const flyLight = new THREE.PointLight(0xd8ff7a, 0, 7, 1.6); scene.add(flyLight);
const booms = [];
const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
function boom() {
  const n = 80, pos = new Float32Array(n * 3), vel = [], p = player.position, yaw = Math.atan2(p.x - camera.position.x, p.z - camera.position.z) + rr(-0.5, 0.5), d = rr(5, 13);   // always beyond the kid, as the camera sees it
  const o = V(p.x + Math.sin(yaw) * d, p.y + rr(1.5, 4.5), p.z + Math.cos(yaw) * d);
  for (let i = 0; i < n; i++) { const a = rr(0, 6.283), e = Math.acos(rr(-1, 1)), sp = rr(1.6, 3.2); vel.push(Math.sin(e) * Math.cos(a) * sp, Math.cos(e) * sp, Math.sin(e) * Math.sin(a) * sp); pos[i * 3] = o.x; pos[i * 3 + 1] = o.y; pos[i * 3 + 2] = o.z; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color().setHSL(Math.random(), 1, 0.55).multiplyScalar(1.5), size: 0.34, map: dotTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  m.frustumCulled = false; scene.add(m); booms.push({ m, vel, t: 0 }); snd('pop');
}
function starTick(dt, t) {
  if (popT > 0 && (popT -= dt) <= 0) starPop.classList.remove('on');
  if (annQ.length && !busy && (annT -= dt) <= 0) {
    const a = annQ.shift(); annT = 6.5; if (a[2]) { a[2].fn(); prizeN++; [0, 1, 2, 3].forEach(i => setTimeout(() => snd('ok'), i * 130)); updateLegend(); }
    say(a[0], a[1]); drawStars();
  }
  // things that earn a star just by happening
  if (ringCount() >= RING_N) star('ring', 2);
  if (!S.done.wood && fuelCount(false) >= TWIGS && fuelCount(true) >= THICK) star('wood', 2);
  if (swimming) star('swim'); if (onTree) star('tree'); if (inTent) star('sleep'); if (trailN > 25) star('draw');
  if (S.flashOn && env.tod > 0.75 && fireDist() > 14) star('night');
  const p = player.position, glow = S.flies && env.tod > 0.55 && !inTent;
  flyLight.intensity = glow ? 2 : 0; if (glow) flyLight.position.set(p.x, p.y + 2.7, p.z);
  for (const f of flies) {
    f.m.visible = glow; if (!glow) continue; const a = t * f.sp + f.ph;
    f.m.position.set(p.x + Math.sin(a) * f.r, p.y + f.h + Math.sin(t * 1.7 + f.ph) * 0.25, p.z + Math.cos(a) * f.r); f.m.scale.setScalar(0.5 + Math.max(0, Math.sin(t * 3 + f.ph * 5)));
  }
  if (showT > 0) { showT -= dt; if ((nextBoom -= dt) <= 0) { nextBoom = rr(0.25, 0.8); boom(); } }
  for (let i = booms.length - 1; i >= 0; i--) {
    const b = booms[i], a = b.m.geometry.attributes.position; b.t += dt;
    for (let j = 0; j < b.vel.length; j += 3) { b.vel[j + 1] -= 1.4 * dt; a.array[j] += b.vel[j] * dt; a.array[j + 1] += b.vel[j + 1] * dt; a.array[j + 2] += b.vel[j + 2] * dt; }
    a.needsUpdate = true; b.m.material.opacity = Math.max(0, 1 - b.t / 1.9);
    if (b.t > 1.9) { scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); booms.splice(i, 1); }
  }
}
// ---------- riding the camel ----------
function mount() {
  const cm = Life.ride(true); riding = true; goal = null; player.position.x = cm.x; player.position.z = cm.z; player.rotation.y = cm.yaw; snd('grunt'); star('ride');
  say('רוכבים על הגמל!', 'החיצים מובילים אותו. רווח כדי לרדת'); updateLegend();
}
function dismount() {
  const yaw = player.rotation.y; Life.ride(false); riding = false; player.position.x += Math.cos(yaw) * 1.6; player.position.z -= Math.sin(yaw) * 1.6; hop = 1; snd('tok');
  say('ירדתם מהגמל', 'הוא יחכה לכם כאן'); updateLegend();
}

// ---------- what to do next ----------
const IDEAS = ['קחו שיפוד מרשמלו מהצידנית וצלו אותו ליד האש', "הכינו תה: מלאו את הקומקום מהג'ריקן והניחו על האש", 'חפשו מטמון בעזרת המפה שבצד המסך', "בנו רוג'ום: אבן על אבן", 'לכו אל הגב, טפסו על הסלעים וקפצו למים',
  'בקרו את הגמל בנווה המדבר', 'קחו פנס וצאו לטיול לילה', 'הכינו פויקה: ירקות מהצידנית, והסיר על האש', 'עמדו בשקט כמה שניות, וחיות יתקרבו אליכם', 'חפשו שיח כוכב ריחני, קטפו עלים והכינו תה', 'פתחו את המגדיר וחפשו את מי שעוד לא מצאתם', 'טפסו על עץ שיטה, ענף אחרי ענף', 'ציירו בחול עם זרד', 'חפשו קוצים יבשים וזרקו למדורה', 'צללו בגב וחפשו אבנים נוצצות', 'היכנסו לאוהל לישון', 'הסתכלו על החיות במשקפת', 'כל דבר חדש שתעשו נותן כוכב. כוכבים נותנים פרסים', 'רכבו על הגמל בנווה המדבר', 'טפסו בשביל המסומן אל הפסגה, וגלשו ממנה בגלשון',
  'התנדנדו על החבל שתלוי על עץ השיטה הגבוה', 'נוחו בערסל שליד עץ השיטה', 'חפשו את בור המים העתיק ורדו אליו בסולם', 'היכנסו למערה שליד השביל, עם פנס', 'חטבו בול עץ עם הגרזן', 'צלו נקניקייה או תפוח אדמה במדורה'];
const TENT_KINDS = ['bag', 'fabric', 'pole', 'peg', 'hammer'];
function suggest() {
  const p = player.position, c0 = carried[0], k = c0 && c0.userData.kind, tentOpen = !S.tentOnce, fireOpen = !S.everLit;
  away = false;
  if (special && special.sug) return special.sug;
  const qs = Quest.sug(); if (qs && !qs.native && !gliding && !riding) return qs.v;
  if (gliding) return ['גולשים בגלשון!', 'חץ ימינה ושמאלה כדי לפנות. חץ למעלה מאט, חץ למטה צולל'];
  if (riding) return ['רוכבים על הגמל!', 'החיצים מובילים אותו. רווח כדי לרדת'];
  if (p.x > 46 && C.eastEdge(p.x, p.z) < 2) return W4.sug();
  if (Math.hypot(p.x, p.z) > 47) return Math.hypot(p.x - C.SUMMIT.x, p.z - C.SUMMIT.z) < 6 ? quietSug('על הפסגה!', 'גשו אל הגלשון כדי לגלוש למטה. השלט מראה את השביל חזרה לחניון') : quietSug('בשביל אל הפסגה', 'עקבו אחרי הסימון: לבן, אדום, לבן');
  // the kid picks the job: whatever is in the hands decides which one we talk about
  if (k === 'stone' || k === 'wood') focus = 'fire'; else if (TENT_KINDS.includes(k)) focus = 'tent';
  const task = tentOpen && (focus === 'tent' || !fireOpen) ? 'tent' : fireOpen ? 'fire' : null;
  if (!(TENT_KINDS.includes(k) || k === 'stone' || k === 'wood')) {   // hands free of the job: wandering off is fine, the job waits
    if (Math.hypot(p.x - GEV.x, p.z - GEV.z) < GEV.r + 5) { away = !!task; return quietSug('גב המים!', 'אפשר לשחות, או לטפס על הסלעים ולקפוץ. כל סלע גבוה יותר'); }
    if (Math.hypot(p.x - OASIS.x, p.z - OASIS.z) < OASIS.r + 5) { away = !!task; return quietSug('נווה המדבר', 'כאן גר הגמל. אפשר ללטף אותו'); }
    const inBoot = bag.userData.inTrunk, ax = task === 'tent' ? (inBoot ? CAR.x : bag.position.x) : FIRE ? FIRE.x : p.x, az = task === 'tent' ? (inBoot ? CAR.z : bag.position.z) : FIRE ? FIRE.z : p.z;
    const gathering = task === 'fire' && (ringCount() < RING_N || fuelCount(false) < TWIGS || fuelCount(true) < THICK);
    if (task && !gathering && Math.hypot(p.x - ax, p.z - az) > 13) { away = true; return ['מטיילים במדבר', task === 'tent' ? 'האוהל יחכה לכם. אפשר לחזור ולהמשיך מתי שרוצים' : 'המדורה תחכה לכם. אפשר לחזור ולהמשיך מתי שרוצים']; }
  }
  if (task === 'tent') {
    if (bag.userData.inTrunk && !S.signRead) return ['ברוכים הבאים לחניון!', 'גשו אל השלט שליד הרכב ולחצו רווח'];
    if (bag.userData.inTrunk) return S.trunkOpen ? ["הוציאו את תיק האוהל מהבגאז'", 'בחרו מה לקחת. אפשר להביא למחנה גם מחצלת, צידנית, סיר וקומקום'] : ["פתחו את הבגאז' של הרכב", 'עמדו מאחורי הרכב ולחצו רווח'];
    if (step === 'bag') return ['מצאו לאוהל מקום שטוח ונקי מאבנים', carried[0] === bag ? 'כשהמלבן ירוק – רווח מניח את התיק' : 'הרימו את תיק האוהל ברווח'];
    if (step === 'open' || step === 'busy') return ['פתחו את הרוכסן של התיק', 'עמדו ליד התיק והחזיקו את רווח לחוץ'];
    if (step === 'fabric') return ['הביאו את היריעה אל המלבן הצהוב', 'רווח מרים, ורווח נוסף מניח'];
    if (step === 'poles') return ['הציבו את המוטות בשני קצות האוהל', 'הרימו מוט, עמדו בדיוק על טבעת עד שהיא ירוקה, ולחצו רווח'];
    if (step === 'pegs') return ['תקעו יתד בכל פינה של האוהל', 'שימו יתד על כל טבעת. אחר כך קחו את הפטיש ותנו 3 נקישות על כל יתד'];
  }
  if (task === 'fire') {
    if (!FIRE) return ['בחרו מקום למדורה', 'הרימו אבן, לכו למקום פתוח, וכשהעיגול ירוק הניחו אותה'];
    if (ringCount() < RING_N) return ['אספו 8 אבנים למעגל המדורה', `${ringCount()} מתוך ${RING_N} · הביאו כל אבן אל המעגל`];
    const tw = fuelCount(false), th = fuelCount(true);
    if (tw < TWIGS || th < THICK) return ['אספו זרדים וענפים למדורה', `זרדים: ${Math.min(tw, TWIGS)} מתוך ${TWIGS} · ענפים עבים: ${Math.min(th, THICK)} מתוך ${THICK}`];
    return ['הדליקו את המדורה', "קחו את קופסת הגפרורים מהבגאז', עמדו מול הזרדים ולחצו רווח"];
  }
  return ['המדבר שלכם!', ''];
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
  if (bannerT <= 0) { const s = suggest(); hudMain.textContent = tt(s[0]); if (hintTimer <= 0) hudSub.textContent = tt(s[1]); }
  if (started) {
    // the narrator explains each step of a job once; ideas for what else to do come only when asked for, or after a long idle while
    const s = suggest(), key = s[0] + s[1].replace(/[0-9]+/g, ''), quiet = s[0] === 'המדבר שלכם!' || s[0] === 'מטיילים במדבר';
    if (key !== sugKey) { sugKey = key; S.sugSay = !quiet && !saidOnce.has(key) ? [s[0], s[1]] : null; sugT = Math.max(sugT, 2.5); }
    if (!panel && sugT > 0 && (sugT -= dt) <= 0 && S.sugSay) { saidOnce.add(sugKey); speak(S.sugSay, 'sug'); S.sugSay = null; }
    if (panel || special || inTent || busy || riding) idleT = 0; else idleT += dt;
    if (idleT > 90) { idleT = -90; const q = Quest.sug(); if (q && q.native) helpNow(); }
  }
  sparkTick(dt); groundFireTick(dt, t); starTick(dt, t); drawStars(); stage1Tick(dt); stage4Tick(dt, t); findTick(dt); round2Tick(dt, t);
  { // a tree top between the camera and the kid turns see-through, and the camera rises above anything else that hides the kid
    const cp = camera.position, pp = player.position, py = pp.y + 0.7;
    const seg = (ax, ay, az, x, z) => { const sx = pp.x - ax, sz = pp.z - az, k = Math.max(0, Math.min(1, ((x - ax) * sx + (z - az) * sz) / (sx * sx + sz * sz || 1))); return [Math.hypot(ax + sx * k - x, az + sz * k - z), k, ay + (py - ay) * k]; };
    for (const w of C.swayers) {
      const tr = w.o.parent, sc = tr.scale.x, q = seg(cp.x, cp.y, cp.z, tr.position.x, tr.position.z);
      const hide = Math.hypot(tr.position.x - pp.x, tr.position.z - pp.z) < 4.2 * sc || (q[0] < 3.1 * sc && q[1] > 0.02 && q[2] > tr.position.y + 2.7 * sc && q[2] < tr.position.y + 4.5 * sc);
      w.o.material = hide ? seeThrough(w.o) : (w.o.userData.solid || w.o.material);
    }
    let occ = false;
    if (started && !binoc && !special && !gliding && !inTent) {
      // tested from where the camera would stand without the lift, so it does not bob up and down
      const hx = cp.x - controls.target.x, hz = cp.z - controls.target.z, hl = Math.hypot(hx, hz) || 1, k0 = 1 + 0.75 * lookK, ax = pp.x + hx / hl * 6.1 * k0, az = pp.z + hz / hl * 6.1 * k0, ay = pp.y + 0.7 + 4.4 * k0;
      for (const sd of solids) { const q = seg(ax, ay, az, sd.x, sd.z); if (q[0] < sd.r + 0.1 && q[1] > 0.06 && q[1] < 0.9 && q[2] < Hm(sd.x, sd.z) + 2.2) { occ = true; break; } }
      if (!occ && tent.visible) { const q = seg(ax, ay, az, tent.position.x, tent.position.z); occ = q[0] < 1.5 && q[1] > 0.06 && q[1] < 0.9 && q[2] < tent.position.y + 1.7; }
      if (!occ) for (let i = 1; i < 7; i++) { const k = i / 7, x = ax + (pp.x - ax) * k, z = az + (pp.z - az) * k; if (Hm(x, z) > ay + (py - ay) * k - 0.1) { occ = true; break; } }
    }
    occK += ((occ ? 1 : 0) - occK) * Math.min(1, dt * (occ ? 3.5 : 1.3));
  }
  if ((legT -= dt) <= 0) { legT = 0.15; const h = buildLegend(); if (h !== legHtml) { legHtml = h; legendEl.innerHTML = h; } drawTools(); }
  bubbleTick();
  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  for (const s of stones) if (s.userData.glow) s.material.emissiveIntensity = 0.35 + 0.5 * pulse;
  fireTick(dt, t);
  // markers
  let target = null; const spots = [], c0 = carried[0];
  if (!S.tentOnce) {
    if (bag.userData.inTrunk) target = !S.signRead ? signPt : S.trunkOpen ? bag : trunkPt;
    else if (step === 'bag' || step === 'open') target = bag;
    else if (step === 'fabric') target = fabricPart;
    else if (step === 'poles') target = poleParts.find(q => !q.userData.placed) || null;
    else if (step === 'pegs') { const waiting = pegParts.find(q => q.userData.placed && q.userData.taps < 3); target = waiting ? (hammerHeld ? waiting : hammer) : (pegParts.find(q => !q.userData.placed) || null); }
  }
  if (step === 'poles') for (const e of ['F', 'B']) if (!ends[e].used) spots.push(tentPoint(0, ends[e].z, 0.07));
  if (step === 'pegs') for (const c of corners) if (!c.peg) spots.push(tentPoint(c.lx, c.lz, 0.07));
  if (FIRE && c0 && c0.userData.kind === 'stone' && ringCount() < RING_N) { target = fireSpot; if (fireDist() < 6) for (const q of ringSlots) if (!q.stone) spots.push(V(q.x, Hm(q.x, q.z) + 0.07, q.z)); }
  if (FIRE && c0 && c0.userData.kind === 'wood' && !S.everLit) target = fireSpot;
  arrow.visible = started && !!target && !carried.includes(target);
  if (arrow.visible) { const tp = step === 'open' && target === bag ? zipPull.getWorldPosition(_tv) : target.position; arrow.position.set(tp.x, tp.y + (step === 'open' ? 0.3 : 0.62) + 0.09 * Math.sin(t * 4.5), tp.z); }
  rings.forEach((r, i) => {
    r.visible = i < spots.length;
    if (r.visible) {
      r.position.copy(spots[i]); r.scale.setScalar(0.85 + 0.2 * pulse);
      if (snapPos && Math.hypot(r.position.x - snapPos.x, r.position.z - snapPos.z) < 0.05) r.material.color.setRGB(0.3, 2.6, 0.7); else r.material.color.setRGB(2.6, 1.8, 0.3);
    }
  });
  Life.tick(dt, t); Hunt.tick(dt, t); Quest.tick(dt, t);
  hooks.focus.copy(player.position);
}
const ctx = { found: (tab, id, quiet) => discover(tab, id, false, quiet), player, say, hint, snd, tween, S, updateLegend, stones, star, actionCam, flashOn: () => S.flashOn, marks: () => Quest.marks(),
  hopBack() { const yaw = player.rotation.y; hop = 1; goal = null; player.position.x -= Math.sin(yaw) * 0.9; player.position.z -= Math.cos(yaw) * 0.9; } };
Life.init(ctx); Hunt.init(ctx);
// ---------- stage 4: the summit trail, the lookout and the hang-glider ----------
S.peak = {};
function keepIn(p) {   // the kid walks the open plain, the marked trail and the summit; the cliffs are too steep to climb
  const r = Math.hypot(p.x, p.z); if (r <= 46) return;
  if ((p.x > 38 || Math.abs(p.z) > 200) && C.eastEdge(p.x, p.z) < 8) { eastKeep(p); return; }   // the wide desert around
  if (Math.hypot(p.x - C.SUMMIT.x, p.z - C.SUMMIT.z) < C.SUMMIT.r + 0.3) return;
  const q = C.trailAt(p.x, p.z); if (q.d <= 2.3) return;
  if (q.d < 9) { const k = 2.3 / q.d; p.x = q.x + (p.x - q.x) * k; p.z = q.z + (p.z - q.z) * k; }
  else { p.x *= 46 / r; p.z *= 46 / r; }
}
function peakNear() {
  if (gliding || riding) return null; const p = player.position;
  if (Peak.glider.userData.home && Math.hypot(p.x - Peak.GH.x, p.z - Peak.GH.z) < 2.7) return 'glider';
  if (Math.hypot(p.x - Peak.CAIRN.x, p.z - Peak.CAIRN.z) < 2.3) return 'cairn';
  return null;
}
function cairnAdd() {
  if (!Peak.addCairnStone()) { hint("הרוג'ום כבר גבוה מאוד!", 3); return; }
  snd('tok'); star('peakcairn'); say("הוספתם אבן לרוג'ום הפסגה", 'מטיילים מוסיפים אבן כדי לסמן שהגיעו לכאן');
}
function startGlide() {
  const p = player.position;
  gliding = { yaw: Peak.GH.yaw, v: 7, t: 0, bank: 0 }; busy = true; goal = null; Peak.glider.userData.home = false;
  p.x = Peak.GH.x; p.z = Peak.GH.z; p.y = Hm(p.x, p.z) + 1.3; player.rotation.y = Peak.GH.yaw;
  snd('pop'); star('glide', 2); say('ממריאים!', 'חץ ימינה ושמאלה כדי לפנות. נחתו ליד החניון');
  tween(5, () => {}, () => { if (gliding) hint('רואים את העופות שחגים? מתחתם אוויר חם שמרים אתכם למעלה', 6); });
}
function glideTick(dt, t, p, kid) {
  const g = gliding, kx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + (panel ? 0 : joy.x), kz = (keys.u ? 1 : 0) - (keys.d ? 1 : 0) + (panel ? 0 : joy.z), r = Math.hypot(p.x, p.z);
  g.t += dt;
  let turn = -kx * 0.95, dh = Math.atan2(-p.x, -p.z) - g.yaw; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  if (g.t > 20 && r > 42 && p.y < Hm(p.x, p.z) + 4.5) g.home = 1; else if (r < 30) g.home = 0;   // low and outside the plain: the wind carries it home even if a turn key is held
  if (r > 110 || g.home || (!kx && r > 20 && (r > 60 || g.t > 24))) turn = Math.max(-0.7, Math.min(0.7, dh * 1.2));   // a gentle wind always turns the glider back toward the camp
  g.yaw += turn * dt; g.bank += (turn * 0.5 - g.bank) * Math.min(1, dt * 4);
  g.v += ((kz > 0 ? 6.3 : kz < 0 ? 11.5 : 8.5) - g.v) * Math.min(1, dt * 2);
  p.x += Math.sin(g.yaw) * g.v * dt; p.z += Math.cos(g.yaw) * g.v * dt; p.y -= (kz > 0 ? 0.9 : kz < 0 ? 3.2 : 1.7) * dt; thermalLift(g, p, dt);
  const ground = Hm(p.x, p.z), out = Math.hypot(p.x, p.z) > 42;
  if (out) { if (p.y < ground + 3.5) p.y += (ground + 3.5 - p.y) * Math.min(1, dt * 2.5); p.y = Math.max(p.y, ground + 1.5); }   // warm air lifts the glider over the cliffs, so it always lands on the plain
  player.rotation.y = g.yaw; kid.rotation.x += (1.25 - kid.rotation.x) * Math.min(1, dt * 6);
  const gl = Peak.glider, sc = KIDS[cur].scale;
  gl.position.set(p.x + Math.sin(g.yaw) * 0.5, p.y + 1.15 * sc, p.z + Math.cos(g.yaw) * 0.5); gl.rotation.set(-kz * 0.12, g.yaw, -g.bank * 1.1);
  if (!out && p.y <= ground + 0.25) {
    gliding = null; busy = false; baseY = ground; p.y = ground; kid.rotation.x = 0; hop = 1; collide(p); snd('tok');
    { const gx = p.x + Math.cos(g.yaw) * 3.4 + Math.sin(g.yaw) * 2, gz = p.z - Math.sin(g.yaw) * 3.4 + Math.cos(g.yaw) * 2; gl.position.set(gx, Hm(gx, gz) + 1.3, gz); gl.rotation.set(-0.42, g.yaw, 0); }   // it rests beside the kid, out of the camera's way
    star('landed'); say('נחיתה מושלמת!', 'גלשתם מהפסגה עד למטה');
    tween(5, () => {}, () => { if (!gliding) Peak.parkGlider(); });   // the glider goes back up, ready for the next flight
  }
}
function lookoutCam(dt) {   // the camera climbs with the kid; the higher they stand, the further back and the flatter it looks
  const p = player.position, tg = controls.target, ey = p.y + 0.7 - tg.y;
  if (Math.abs(ey) > 1) { const s = (ey - Math.sign(ey)) * Math.min(1, dt * 4); camera.position.y += s; tg.y += s; }
  const want = (1 + 0.75 * lookK) * (1 - 0.2 * occK), tw = 0.3 * lookK - 0.5 * occK;
  if (Math.abs(want - lookApplied) < 1e-4 && Math.abs(tw - tiltApplied) < 1e-4) return;
  const o = _tv.subVectors(camera.position, tg), L = Math.hypot(o.x, o.z) || 1e-6, D = o.length() * want / lookApplied, e = Math.max(0.1, Math.min(1.22, Math.atan2(o.y, L) - (tw - tiltApplied)));
  o.set(o.x / L * Math.cos(e) * D, Math.sin(e) * D, o.z / L * Math.cos(e) * D); camera.position.copy(tg).add(o); lookApplied = want; tiltApplied = tw;
}
function stage4Tick(dt, t) {
  const p = player.position, K = S.peak;
  lookK += ((special ? 0 : C.smooth(7, 22, p.y)) - lookK) * Math.min(1, dt * 2);
  scene.fog.density = (0.0105 - 0.0073 * lookK) * W4fog;   // from high up the haze thins and the far view opens
  Peak.tick(lookK, env.tod, W4.eastK);
  if (!started || gliding || special || Math.hypot(p.x, p.z) < 40 || (p.x > 38 && C.eastEdge(p.x, p.z) < 2)) return;
  const q = C.trailAt(p.x, p.z);
  if (!K.head && q.d < 3 && q.s > 0.02) { K.head = 1; star('trail'); say('שביל מסומן!', 'עקבו אחרי הסימון: לבן, אדום, לבן. הוא מוביל לפסגה'); }
  else if (!K.turn && q.d < 3 && q.s > 0.15) { K.turn = 1; say('השביל פונה', 'כשהסימון נוטה הצידה, פונים לכיוון שלו'); }
  else if (!K.half && q.d < 3 && q.s > 0.5) { K.half = 1; star('half'); say('חצי דרך!', 'הסתכלו אחורה. רואים את החניון מלמעלה'); }
  else if (!K.cave && Math.hypot(p.x - Peak.CAVE.x, p.z - Peak.CAVE.z) < 3.4) { K.cave = 1; star('cave', 2); snd('ok'); say('מצאתם מערה!', 'במערות כאלה במדבר יהודה מצאו מגילות עתיקות'); }
  else if (!K.top && Math.hypot(p.x - C.SUMMIT.x, p.z - C.SUMMIT.z) < 4.5) { K.top = 1; star('summit', 3); snd('ok'); say('הגעתם לפסגה!', 'מכאן רואים את המדורה, את הגב ואת נווה המדבר. במזרח נוצץ ים המלח'); }
}
// ======================= round 2: camp life, trees and water, the cave and the cistern =======================
const M2 = (color, rough = 0.9, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough }, extra));
const near2 = (x, z, r) => Math.hypot(player.position.x - x, player.position.z - z) < r;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function fade(mid, done) {
  if (busy) return; busy = true; goal = null; shadeEl.style.opacity = 1;
  setTimeout(() => { mid(); setTimeout(() => { shadeEl.style.opacity = 0; busy = false; if (done) done(); updateLegend(); }, 250); }, 480);
}
const quietSug = (a, b) => { saidOnce.add(a + b.replace(/[0-9]+/g, '')); return [a, b]; };
function splashAt(x, y, z, n) {
  for (let i = 0; i < n; i++) {
    const d = new THREE.Mesh(dropGeo, dropMat), a = rr(0, 6.283), r = rr(0.3, 1.2), h = rr(0.5, 1.5); scene.add(d);
    tween(rr(0.5, 0.85), k => { d.position.set(x + Math.cos(a) * r * k, y + Math.sin(Math.PI * k) * h, z + Math.sin(a) * r * k); }, () => scene.remove(d));
  }
}

// ---------- a menu of picture cards (the cooler) ----------
let menu = null;
function renderMenu() {
  const m = menu;
  showPanel('menu', `<div class="box"><h2>${m.title}</h2><div class="cards">${m.cards.map((q, i) => `<div class="card${i === m.i ? ' sel' : ''}" data-i="${i}"><div class="em">${q[0]}</div><b>${q[1]}</b><small>${q[2]}</small></div>`).join('')}</div>
<div class="foot"><span class="kc">⬅</span><span class="kc">➡</span> לבחור · <span class="kc">רווח</span> לקחת · <span class="kc">Esc</span> לסגור</div></div>`);
}
function menuTake() { const q = menu.cards[menu.i]; closePanel(); q[3](); updateLegend(); }
function menuKey(k) {
  const n = menu.cards.length;
  if (k === 'ArrowLeft' || k === 'ArrowDown') { menu.i = (menu.i + 1) % n; renderMenu(); }
  else if (k === 'ArrowRight' || k === 'ArrowUp') { menu.i = (menu.i + n - 1) % n; renderMenu(); }
  else if (k === 'Space' || k === 'Enter') menuTake();
  else if (k === 'KeyE' || k === 'Escape') closePanel();
}

// ---------- the cooler: sausages and marshmallows on a skewer, vegetables for the pot, potatoes in foil ----------
function makeSkewer() {
  const g = new THREE.Group(), len = 0.62, m = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, len, 6), twigMat); m.position.y = len / 2; m.castShadow = true; g.add(m);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.26, len, 0.26), hitMat); hit.position.y = len / 2; g.add(hit);
  g.userData = { kind: 'wood', thick: false, len, r: 0.012, placed: false }; scene.add(g); woods.push(g); return g;
}
function foodOnStick(stick, kind) {
  const m = kind === 'sausage' ? new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.15, 4, 10), M2(0xc8553e, 0.55)) : G.makeMarsh();
  m.position.y = stick.userData.len - (kind === 'sausage' ? 0.13 : 0.03); m.castShadow = true; stick.add(m); stick.userData.marsh = { roast: 0, mesh: m, kind };
}
function takeSkewer(kind) {
  const o = makeSkewer(); foodOnStick(o, kind); carried.push(o); snd('pop');
  say(kind === 'sausage' ? 'נקניקייה על שיפוד!' : 'מרשמלו על שיפוד!', fire.lit ? 'החזיקו אותו ליד המדורה עד שיהיה מוכן' : 'עכשיו צריך מדורה דולקת');
}
const vegBowl = new THREE.Group();
{
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.1, 0.09, 16), M2(0xe8e2d2, 0.6)); b.castShadow = true; vegBowl.add(b);
  [[0xe8782a, -0.05, 0.02, 1.6], [0xd03a2e, 0.05, 0.03, 1], [0x5a9a3a, 0, -0.05, 1.5], [0xe8c84a, 0.04, -0.03, 0.9], [0xd03a2e, -0.03, -0.01, 0.8]].forEach(q => { const v = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), M2(q[0], 0.6)); v.position.set(q[1], 0.06, q[2]); v.scale.set(q[3], 0.8, 1); vegBowl.add(v); });
  vegBowl.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), hitMat));
  vegBowl.userData = { kind: 'gear', id: 'veg', rest: 0.05 }; vegBowl.visible = false; scene.add(vegBowl); items.push(vegBowl);
}
function fillPot() { const u = gear.pot.userData; u.full = true; u.heat = 0; u.done = false; u.veg.visible = true; u.lid.visible = u.knob.visible = false; snd('pop'); }
function takeVeg() { vegBowl.visible = true; carried.push(vegBowl); snd('pop'); say('קערת ירקות לפויקה', Quest.needChop() ? 'הביאו אותם אל השולחן וחתכו אותם' : 'שימו את הירקות בסיר, ואת הסיר על האש'); }
const spuds = [], FOIL = new THREE.Color(0xc9ccd2), BAKED = new THREE.Color(0x5a544c);
function takeSpud() {
  let o = spuds.find(q => !q.visible);
  if (!o) {
    if (spuds.length >= 4) { hint('כבר לקחתם את כל תפוחי האדמה', 3); return; }
    o = new THREE.Group(); const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 9), M2(0xc9ccd2, 0.35, { metalness: 0.7 })); m.scale.set(1.35, 0.9, 1); m.castShadow = true; o.add(m, new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), hitMat));
    o.userData = { kind: 'gear', id: 'potato', rest: 0.06, mesh: m }; scene.add(o); items.push(o); spuds.push(o);
  }
  Object.assign(o.userData, { bake: 0, done: false, inCoals: false, onFire: false }); o.userData.mesh.material.color.copy(FOIL); o.visible = true; carried.push(o); snd('pop');
  say('תפוח אדמה בנייר כסף', fire.lit ? 'שימו אותו בגחלים של המדורה' : 'הוא נאפה בגחלים של מדורה דולקת');
}
function openCooler() {
  const cu = gear.cooler.userData; if (!cu.open) { cu.open = true; snd('tok'); tween(0.4, q => { cu.lid.rotation.x = -1.9 * q; }); }
  menu = { title: 'מה לוקחים מהצידנית?', i: 0, cards: [['🌭', 'נקניקייה', 'על שיפוד, לצלייה על האש', () => takeSkewer('sausage')], ['🍡', 'מרשמלו', 'על שיפוד, לצלייה על האש', () => takeSkewer('marsh')],
    ['🥕', 'ירקות', 'לסיר הפויקה', takeVeg], ['🥔', 'תפוח אדמה', 'בנייר כסף, לגחלים', takeSpud]] };
  renderMenu();
}
spots.push(c => {
  if (c !== vegBowl) return; const pot = gear.pot;
  if (pot.visible && !pot.userData.inTrunk && !carried.includes(pot) && dist(pot) < 2.2) return { ic: '🥕', text: 'לשים את הירקות בסיר', first: true, at: pot.position, run() { if (Quest.needChop()) { hint('קודם חותכים את הירקות על השולחן', 4); return; } carried.length = 0; vegBowl.visible = false; fillPot(); if (pot.userData.onFire) say('ירקות בסיר!', 'הפויקה מתבשלת. אפשר לערבב אותה כדי לזרז'); else say('ירקות בסיר!', 'הניחו את הסיר על המדורה: רווח ליד האש'); } };
});
spots.push(c => {
  if (!c || c.userData.id !== 'potato') return; const u = c.userData;
  if (u.done) return { ic: '😋', text: 'לאכול תפוח אדמה', first: true, run() { carried.length = 0; c.visible = false; hop = 1; snd('eat'); star('potato'); actionCam(4.5); say('תפוח אדמה חם מהגחלים!', 'רך, מהביל וטעים'); } };
  if (fireDist() < 2.5) return { ic: '🔥', text: 'לשים בגחלים', first: true, at: fireSpot.position, run() {
    if (!fire.lit) { snd('bad'); hint('המדורה כבויה. תפוח אדמה נאפה רק בגחלים חמות', 4); return; }
    carried.length = 0; u.onFire = true; u.inCoals = true; const a = rr(0, 6.283); moveTo(c, V(FIRE.x + Math.cos(a) * 0.3, FIRE.y + 0.07, FIRE.z + Math.sin(a) * 0.3), 0.35, 0.3); snd('tok');
    say('תפוח האדמה בגחלים', 'הוא צריך זמן. בינתיים אפשר לצלות משהו על שיפוד'); } };
});

// ---------- big logs and the axe, and many more twigs ----------
const axe = new THREE.Group();
{
  const h = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.6, 8), M2(0x9a6a38, 0.8)); h.rotation.x = Math.PI / 2; h.position.z = 0.1; h.castShadow = true;
  const hd = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.17, 0.11), M2(0x9a9da6, 0.35, { metalness: 0.8 })); hd.position.set(0, -0.045, 0.37); hd.castShadow = true;
  const ed = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.19, 0.03), M2(0xe2e5ea, 0.2, { metalness: 0.9 })); ed.position.set(0, -0.14, 0.37);
  axe.add(h, hd, ed, new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), hitMat));
}
addGear('axe', axe, [0.62, 1.27, -1.42], 0.05); PICK.axe = ['🪓', 'גרזן', 'לחטוב בולי עץ']; TRUNK_ORDER.push('axe');
const logs = [];
const woodEnd = M2(0xd9b98a, 0.9, { emissive: 0x4a3622, emissiveIntensity: 0.4 });
function makeLog(x, z, ang) {
  const len = 1.7, r = 0.21, g = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, len, 14), thickMat); m.rotation.z = Math.PI / 2; m.castShadow = true; m.receiveShadow = true; g.add(m);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(r * 1.01, 14), woodEnd); e.position.x = s * (len / 2 + 0.002); e.rotation.y = s * Math.PI / 2; g.add(e); }
  g.position.set(x, Hm(x, z) + r * 0.92, z); g.rotation.y = ang; scene.add(g);
  const s = { x, z, r: 0.5 }; solids.push(s); logs.push({ g, x, z, hits: 0, left: 3, s });
}
scatter(4, 5.5, 13, (x, z) => makeLog(x, z, rr(0, 3.14)));
function makeChunk() {
  const g = new THREE.Group(), len = 0.5, r = 0.085, m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), thickMat); m.position.y = len / 2; m.castShadow = true; g.add(m);
  for (const s of [0, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(r, 10), woodEnd); e.position.y = s * len + (s ? 0.002 : -0.002); e.rotation.x = s ? -Math.PI / 2 : Math.PI / 2; g.add(e); }
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.34, len, 0.34), hitMat); hit.position.y = len / 2; g.add(hit);
  g.userData = { kind: 'wood', thick: true, len, r, placed: false }; scene.add(g); woods.push(g); return g;
}
const nearLog = () => logs.find(l => l.left > 0 && near2(l.x, l.z, 1.75));
function chop(l) {
  if (busy) return; busy = true; goal = null; const p = player.position;
  player.rotation.y = Math.atan2(l.x - p.x, l.z - p.z);
  tween(0.45, k => { axe.rotation.x = k < 0.55 ? -1.5 * (k / 0.55) : -1.5 + 2.3 * ((k - 0.55) / 0.45); }, () => {
    axe.rotation.x = 0; busy = false; snd('tok'); setTimeout(() => snd('tok'), 60); puff(l.x, l.g.position.y + 0.2, l.z, 2); l.hits++;
    if (l.hits % 3) { hint(l.hits % 3 === 1 ? 'טראח! עוד שתי מכות' : 'טראח! עוד מכה אחת', 2.5); return; }
    l.left--; const o = makeChunk(), a = rr(0, 6.283), x = p.x + Math.cos(a) * 0.8, z = p.z + Math.sin(a) * 0.8; layWood(o, x, z, rr(0, 6.283));
    const to = o.position.clone(); o.position.set(l.x, l.g.position.y + 0.3, l.z); moveTo(o, to, 0.4, 0.5);
    l.g.scale.x = Math.max(0.01, l.left / 3); if (!l.left) { l.g.visible = false; solids.splice(solids.indexOf(l.s), 1); }
    if (!S.done.chop) { star('chop', 2); say('חטבתם חתיכת עץ!', 'קחו אותה אל המדורה. היא תבער הרבה זמן'); } else hint(l.left ? 'עוד חתיכת עץ למדורה!' : 'בול העץ נגמר. יש עוד בולי עץ בסביבה', 3.5);
  });
}
spots.push(c => {
  const l = nearLog(); if (!l) return;
  if (c === axe) return { ic: '🪓', text: 'לחטוב בגרזן', first: true, at: l.g.position, run: () => chop(l) };
  if (!c) return { ic: '🪓', text: 'בול עץ: צריך גרזן', at: l.g.position, run() { snd('bad'); hint("בול עץ גדול וכבד. קחו גרזן מהבגאז' וחטבו אותו", 4.5); } };
});
scatter(24, 4, 36, (x, z) => spawnWood(false, x, z));
TREES.slice(1).forEach(t => scatter(2, 1.0, 2.6 + t[2], (x, z) => spawnWood(false, x, z), t[0], t[1]));

// ---------- throwing stones, sticks and thorns ----------
const family = [];
function canThrow() {
  const c = carried[carried.length - 1]; if (!c || busy || riding || swimming || inTent || onTree) return false;
  const k = c.userData.kind; return k === 'stone' || k === 'thorn' || (k === 'wood' && !c.userData.marsh);
}
function throwIt() {
  if (!canThrow()) return;
  const o = carried[carried.length - 1], u = o.userData, k = u.kind, p = player.position, yaw = player.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw);
  let R = k === 'stone' ? 7 : k === 'thorn' ? 4 : u.thick ? 4.5 : 6;
  if (family.some(f => { if (!f.m.visible) return false; const dx = f.x - p.x, dz = f.z - p.z, al = dx * fx + dz * fz; return al > 0 && al < R + 1.5 && Math.abs(dx * fz - dz * fx) < 1.3; })) { snd('bad'); say('לא זורקים לכיוון של אנשים', 'פנו לכיוון אחר, ואז זרקו'); return; }
  const bad = (x, z) => solids.some(s => Math.hypot(s.x - x, s.z - z) < s.r + 0.25) || Math.hypot(x, z) > 45.5 || (tent.visible && Math.hypot(x - tent.position.x, z - tent.position.z) < 1.6);
  while (R > 1.2 && bad(p.x + fx * R, p.z + fz * R)) R -= 0.5;
  const x = p.x + fx * R, z = p.z + fz * R, pool = POOLS.find(q => Math.hypot(q.x - x, q.z - z) < q.r && Hm(x, z) < q.level), nearF = FIRE && Math.hypot(FIRE.x - x, FIRE.z - z) < 1.3;
  carried.pop(); S.drawing = false; busy = true; snd('zip'); hop = 0.6;
  const from = V(p.x + fx * 0.3, p.y + 0.9 * KIDS[cur].scale, p.z + fz * 0.3), to = V(x, (pool && k !== 'stone' ? pool.level : Hm(x, z)) + (u.rest || u.r || 0.03), z), hot = u.burning > 0 ? u.burning : 0;
  const q0 = o.quaternion.clone(), ax = V(fz, 0, -fx);
  tween(0.75, kk => { o.position.lerpVectors(from, to, kk); o.position.y += Math.sin(Math.PI * kk) * (1.2 + R * 0.16); o.quaternion.copy(q0); o.rotateOnWorldAxis(ax, kk * 12); }, () => {
    busy = false; o.quaternion.copy(q0);
    if (k === 'wood') {
      if (nearF) { addToFire(o); if (fire.lit) hint('קליעה יפה! המקל נחת בתוך המדורה', 3.5); }
      else { layWood(o, x, z, yaw + 1.2); if (pool) o.position.y = pool.level + 0.01; if (hot && !pool) { u.burning = hot; burnOnGround(o); } else u.burning = 0; }
    } else if (k === 'thorn' && nearF && fire.lit) { o.visible = false; sparkBurst(); }
    else o.position.copy(to);
    if (pool) { snd('splash'); splashAt(x, pool.level, z, 7); hint(k === 'stone' ? 'פלופ! האבן שקעה במים' : 'פלאש! זה צף על המים', 3); } else snd('tok');
    const n = Life.scareAt(x, z, 5.5);
    if (n) say('החיות נבהלו וברחו', 'לא זורקים על חיות. זורקים רק רחוק מהן');
    else if (!S.done.throw) say('זריקה יפה!', 'אפשר לזרוק אבנים, מקלות וקוצים');
    star('throw'); updateLegend();
  });
}
spots.push(() => canThrow() && { ic: '🤾', text: 'לזרוק רחוק', run: throwIt });

// ---------- the family: mum, dad and the brother who is not playing wander around the camp ----------
const emojiTex = {};
function emoji(ch) {
  if (!emojiTex[ch]) { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.arc(48, 48, 44, 0, 6.3); g.fill(); g.font = '56px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 48, 52); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; emojiTex[ch] = t; }
  return emojiTex[ch];
}
const FAM = [
  { scale: 1.5, head: 0.8, skin: 0xf0c3a2, hair: 0x7a5232, eye: 0x4a6278, shirt: 0x4fa58a, print: 0x4fa58a, shorts: 0x39496b, shoe: 0x7a5a40, hat: 0xeadfc4, hatType: 'bucket', pony: true, speed: 1.15 },
  { scale: 1.62, head: 0.78, skin: 0xe8b894, hair: 0x3a2c20, eye: 0x4a4030, shirt: 0x8d7c4c, print: 0x8d7c4c, shorts: 0x3c3c42, shoe: 0x4a3a2c, hat: 0x55684a, hatType: 'cap', beard: true, speed: 1.2 }];
function addFam(m, speed, i) {
  scene.add(m); m.visible = false; const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: emoji('👋'), transparent: true, depthWrite: false, fog: false, opacity: 0 })); b.scale.setScalar(0.5); scene.add(b);
  const f = { m, b, x: CAR.x * 0.62 + (i - 1) * 1.4, z: CAR.z * 0.62 - (i - 1) * 1.1, yaw: rr(0, 6), tx: 0, tz: 0, wait: 1 + i * 2.5, ph: rr(0, 6), mv: 0, speed, stuck: 0, wave: 0, cool: 0, hop: 0, bt: 0, sayT: rr(10, 25), face: null, h: 1.2 };
  family.push(f); return f;
}
FAM.forEach((c, i) => {
  const m = makeKid(c), hd = m.userData.head; hd.scale.setScalar(1.1 * c.head);
  if (c.pony) { const q = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), KM(c.hair, 1)); q.position.set(0, -0.05, -0.19); q.scale.set(0.8, 1.9, 0.8); hd.add(q); }
  if (c.beard) { const q = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), KM(c.hair, 1)); q.position.set(0, -0.1, 0.075); q.scale.set(1.05, 0.62, 0.72); hd.add(q); }
  addFam(m, c.speed, i).h = 1.1 * c.scale + 0.25;
});
const sibMeshes = KIDS.map(makeKid); sibMeshes.forEach(m => { scene.add(m); m.visible = false; });
const sibF = addFam(sibMeshes[1], 1.7, 2); sibF.sib = true;
function famBubble(f, ch) { f.b.material.map = emoji(ch); f.bt = 2.6; }
function famCheer() { family.forEach((f, i) => setTimeout(() => { f.hop = 1; famBubble(f, '👏'); }, i * 180)); }
function famTarget(f) {
  const hub = FIRE || { x: 1.5, z: 1.5 }, r = Math.random(); let x, z;
  if (FIRE && r < (fire.lit ? 0.6 : 0.3)) { const a = rr(0, 6.283), d = rr(1.8, 2.4); x = FIRE.x + Math.cos(a) * d; z = FIRE.z + Math.sin(a) * d; }
  else if (tent.visible && r < 0.75) { const a = rr(0, 6.283); x = tent.position.x + Math.cos(a) * 2.7; z = tent.position.z + Math.sin(a) * 2.7; }
  else if (r < 0.85) { x = trunkPt.x + rr(-1.6, 1.6); z = trunkPt.z + rr(-1.6, 1.6); }
  else { const a = rr(0, 6.283), d = rr(2.5, 8); x = hub.x + Math.cos(a) * d; z = hub.z + Math.sin(a) * d; }
  f.tx = x; f.tz = z; f.stuck = 0;
}
function famPush(f) {
  const push = (cx, cz, r) => { const dx = f.x - cx, dz = f.z - cz, d = Math.hypot(dx, dz); if (d < r && d > 1e-4) { f.x = cx + dx * r / d; f.z = cz + dz * r / d; } };
  for (const s of solids) push(s.x, s.z, s.r + 0.35);
  for (const st of stones) if (st.userData.big) push(st.position.x, st.position.z, st.userData.rad + 0.3);
  for (const q of POOLS) push(q.x, q.z, q.r + 1.6);
  if (tent.visible) push(tent.position.x, tent.position.z, 1.75);
  if (FIRE) push(FIRE.x, FIRE.z, 1.55);
  for (const o of family) if (o !== f && o.m.visible) push(o.x, o.z, 0.75);
  push(player.position.x, player.position.z, 0.85);
  const r = Math.hypot(f.x, f.z); if (r > 40) { f.x *= 40 / r; f.z *= 40 / r; }
}
function famTick(dt, t) {
  if (!started) return; const p = player.position;
  sibMeshes[cur].visible = false; sibF.m = sibMeshes[1 - cur]; sibF.h = 1.1 * KIDS[1 - cur].scale + 0.25;
  for (const f of family) {
    const u = f.m.userData, dP = Math.hypot(p.x - f.x, p.z - f.z), nearKid = dP < 2.4 && !special && !inTent && !gliding; let mv = 0;
    f.m.visible = true;
    if (f.seat) { f.wait = 0; f.tx = f.seat.x; f.tz = f.seat.z; }
    if (f.wait > 0) { f.wait -= dt; if (f.wait <= 0) famTarget(f); }
    else {
      const dx = f.tx - f.x, dz = f.tz - f.z, d = Math.hypot(dx, dz);
      if (d < 0.3 || f.stuck > 1.2) { f.wait = rr(4, 11); f.face = FIRE && Math.hypot(FIRE.x - f.x, FIRE.z - f.z) < 3.2 ? Math.atan2(FIRE.x - f.x, FIRE.z - f.z) : null; }
      else if (dP > 1.1) {
        const ox = f.x, oz = f.z, st = f.speed * dt; f.x += dx / d * st; f.z += dz / d * st; famPush(f);
        f.stuck = Math.hypot(f.x - ox, f.z - oz) < st * 0.3 ? f.stuck + dt : 0; mv = 1;
        let da = Math.atan2(dx, dz) - f.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); f.yaw += da * Math.min(1, dt * 6);
      }
    }
    if (!mv) { famPush(f); const want = nearKid ? Math.atan2(p.x - f.x, p.z - f.z) : f.face; if (want != null) { let da = want - f.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); f.yaw += da * Math.min(1, dt * 4); } }
    f.mv += (mv - f.mv) * Math.min(1, dt * 8); if (mv) f.ph += dt * 8;
    const a = Math.sin(f.ph) * 0.6 * f.mv, warm = !mv && fire.lit && FIRE && Math.hypot(FIRE.x - f.x, FIRE.z - f.z) < 3.2;
    u.legs[0].rotation.x = a; u.legs[1].rotation.x = -a; f.cool -= dt;
    if (nearKid && !mv && f.wave <= 0 && f.cool <= 0) { f.wave = 1.7; f.cool = 14; famBubble(f, '👋'); }
    if (f.wave > 0) { f.wave -= dt; u.arms[1].rotation.x = 0; u.arms[1].rotation.z = 2.5 + Math.sin(t * 14) * 0.35; u.arms[0].rotation.x = -a * 0.8; }
    else { u.arms[1].rotation.z = 0.16; u.arms[0].rotation.x = warm ? -1.15 : -a * 0.8; u.arms[1].rotation.x = warm ? -1.15 : a * 0.8; }
    if (f.pose) f.pose(u, t);
    if ((f.sayT -= dt) <= 0) { f.sayT = rr(16, 34); if (!mv && f.bt <= 0) famBubble(f, warm ? '🔥' : env.tod > 0.6 ? '✨' : ['😊', '🎵', '🏜️'][Math.floor(Math.random() * 3)]); }
    f.hop = Math.max(0, f.hop - dt * 2.4);
    const y = Hm(f.x, f.z) + Math.abs(Math.sin(f.ph)) * 0.03 * f.mv + Math.sin(f.hop * Math.PI) * 0.25;
    f.m.position.set(f.x, y, f.z); f.m.rotation.y = f.yaw;
    if (f.seat && Math.hypot(f.seat.x - f.x, f.seat.z - f.z) < 0.6) { f.yaw = f.seat.yaw; f.m.rotation.y = f.yaw; f.m.position.y = y - 0.2 * f.m.scale.y; u.legs[0].rotation.x = u.legs[1].rotation.x = -1.45; u.arms[0].rotation.x = -0.5; u.arms[1].rotation.z = 0.16; u.arms[1].rotation.x = -1.2 + Math.sin(t * 5 + f.ph) * 0.5; }
    f.bt = Math.max(0, f.bt - dt); f.b.material.opacity = Math.min(1, f.bt * 2); f.b.position.set(f.x, y + f.h + 0.3, f.z);
  }
}

// ---------- playing with the family: rock-paper-scissors, and "give me five" ----------
const RPS = ['✊', '✋', '✌️'], RPS_WHY = ['אבן שוברת מספריים', 'נייר עוטף אבן', 'מספריים גוזרים נייר'];
const kidB = new THREE.Sprite(new THREE.SpriteMaterial({ map: emoji('✊'), transparent: true, depthWrite: false, fog: false, opacity: 0 })); kidB.scale.setScalar(0.5); scene.add(kidB);
const winEl = document.createElement('div');
winEl.style.cssText = 'position:fixed;left:50%;top:30%;transform:translate(-50%,-50%) scale(0);z-index:6;pointer-events:none;padding:14px 40px;border-radius:28px;background:linear-gradient(#ffd84a,#ff9d1c);color:#3a1c00;font-size:64px;font-weight:900;white-space:nowrap;border:5px solid #fff;box-shadow:0 8px 30px rgba(0,0,0,.45);transition:transform .35s cubic-bezier(.2,1.7,.4,1);direction:rtl';
winEl.textContent = '🎉 ניצחתם! 🏆'; document.body.appendChild(winEl);
function rpsWin() {   // the kid won: nobody can miss it
  hop = 1; [0, 1, 2, 3, 4].forEach(i => setTimeout(() => snd(i === 4 ? 'ok' : 'pop'), i * 110)); setTimeout(() => snd('ok'), 620); showT = Math.max(showT, 2.5);
  winEl.style.transform = 'translate(-50%,-50%) scale(1) rotate(-3deg)'; clearTimeout(winEl.to); winEl.to = setTimeout(() => { winEl.style.transform = 'translate(-50%,-50%) scale(0)'; }, 2300);
}
const famName = f => f.sib ? KIDS[1 - cur].name : family.indexOf(f) === 0 ? 'אמא' : 'אבא';
function famNear() { const p = player.position; let best = null, bd = 1.9; for (const f of family) if (f.m.visible) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < bd) { bd = d; best = f; } } return best; }
function famMsg(a, b) { hudMain.textContent = a; hudSub.textContent = b; bannerT = 6; hintTimer = 0; sugT = 6; }
function famEnd(G) { G.f.pose = null; G.f.wait = 3; kidB.material.opacity = 0; special = null; busy = false; updateLegend(); }
function famPlay(f, type) {
  const p = player.position, name = famName(f), G = { f, type, ph: type === 'rps' ? 'pick' : 'offer', t: 0, beat: 0, k: 0, fk: 0, me: 0, they: 0, stage: 0, win: 0.8, slap: 0, got: false };
  busy = true; goal = null; snd('pop'); player.rotation.y = Math.atan2(f.x - p.x, f.z - p.z); f.wave = 0;
  const kb = ch => { kidB.material.map = emoji(ch); kidB.material.opacity = 1; };
  const score = () => 'אתם ' + G.me + ' : ' + G.they + ' ' + name;
  const five = ['כיף למעלה!', 'כיף למטה!', 'ועכשיו מהר!'];
  const offer = () => { G.ph = 'offer'; G.t = 0; G.got = false; famBubble(f, '🖐️'); f.bt = 30; famMsg(five[G.stage], G.stage === 2 ? 'מהר מהר, לפני שהיד בורחת' : 'לחצו רווח ותנו כיף ל' + name); updateLegend(); };
  const choose = k => { G.k = k; G.fk = Math.floor(Math.random() * 3); G.ph = 'count'; G.t = 0; G.beat = 0; kb('✊'); famBubble(f, '✊'); famMsg('אחת, שתיים, שלוש!', ''); updateLegend(); };
  const slap = () => {
    if (G.ph !== 'offer' || G.got) return; G.got = true; G.slap = 0.35; snd('tok'); snd('pop'); hop = 0.6; f.hop = 0.6; G.ph = 'hit'; G.t = 0; f.bt = 0;
    if (G.stage === 2) { star('five'); famBubble(f, '😮'); famMsg('הספקתם!', 'איזה זריזים. כיף ענק'); }
    updateLegend();
  };
  f.pose = (u, t) => {
    const R = u.arms[1].rotation;
    if (type === 'rps') { if (G.ph === 'count') { R.x = -1.25 + Math.sin(G.t * 12.6) * 0.45; R.z = 0.1; } else if (G.ph === 'show') { R.x = -1.35; R.z = 0.1; } }
    else if (G.ph === 'offer') { R.z = 0.1; R.x = G.stage === 0 ? -2.75 : G.stage === 1 ? -0.75 : -1.6; }
    else if (G.ph === 'late') { R.x = 0; R.z = 2.7; }
  };
  special = { name: 'fam', get sug() { return quietSug(hudMain.textContent, hudSub.textContent); }, sight: () => null,
    tick(dt, t, pp) {
      G.t += dt; G.slap = Math.max(0, G.slap - dt); f.wait = Math.max(f.wait, 1.5);
      let da = Math.atan2(pp.x - f.x, pp.z - f.z) - f.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); f.yaw += da * Math.min(1, dt * 6);
      kidB.position.set(pp.x, pp.y + 1.1 * KIDS[cur].scale + 0.55, pp.z);
      if (G.ph === 'count') {
        const b = Math.floor(G.t / 0.5); if (b > G.beat && b <= 3) { G.beat = b; snd('tok'); }
        if (G.t >= 1.5) {
          G.ph = 'show'; G.t = 0; G.won = 0; kb(RPS[G.k]); famBubble(f, RPS[G.fk]); const r = (G.k - G.fk + 3) % 3;
          if (r === 0) { snd('pop'); famMsg('תיקו!', 'שניכם בחרתם אותו דבר. ' + score()); }
          else if (r === 1) { G.me++; G.won = 2.4; rpsWin(); star('rps'); famMsg('ניצחתם!', RPS_WHY[G.k] + '. ' + score()); }
          else { G.they++; f.hop = 1; snd('bad'); famMsg(name + (f === family[0] ? ' ניצחה' : ' ניצח') + ' הפעם', RPS_WHY[G.fk] + '. ' + score()); }
          updateLegend();
        }
      } else if (G.ph === 'show' && G.t > 2.4) { G.ph = 'pick'; kidB.material.opacity = 0; famMsg('עוד סיבוב?', 'בחרו: אבן, נייר או מספריים'); updateLegend(); }
      else if (G.ph === 'offer' && G.stage === 2 && G.t > G.win) { G.ph = 'late'; G.t = 0; snd('zip'); famBubble(f, '😜'); G.win += 0.2; famMsg('מאוחר מדי!', 'היד ברחה. נסו שוב, אולי תספיקו'); updateLegend(); }
      else if (G.ph === 'hit' && G.t > (G.stage === 2 ? 2.2 : 0.8)) { if (G.stage === 2) famEnd(G); else { G.stage++; offer(); } }
      else if (G.ph === 'late' && G.t > 2.2) offer();
    },
    pose(u) {
      const R = u.arms[1].rotation;
      if (type === 'rps') { if (G.ph === 'count') R.x = -1.25 + Math.sin(G.t * 12.6) * 0.45; else if (G.ph === 'show' && G.won) { u.arms[0].rotation.x = R.x = -2.9 + Math.sin(G.t * 16) * 0.25; if (G.t < 1.8 && hop <= 0) hop = 1; } else if (G.ph === 'show') R.x = -1.35; }
      else if (G.slap > 0) R.x = G.stage === 0 ? -2.75 : G.stage === 1 ? -0.75 : -1.6;
    },
    actions() {
      const out = { ic: '👋', text: 'לסיים את המשחק', run: () => famEnd(G) };
      if (type === 'rps') return G.ph === 'pick' ? [{ ic: '✊', text: 'אבן', run: () => choose(0) }, { ic: '✋', text: 'נייר', run: () => choose(1) }, { ic: '✌️', text: 'מספריים', run: () => choose(2) }, out] : [];
      return G.ph === 'offer' ? [{ ic: '🖐️', text: 'לתת כיף!', at: { x: f.x, y: Hm(f.x, f.z) + f.h - 0.5, z: f.z }, run: slap }, out] : G.ph === 'late' ? [out] : [];
    } };
  if (type === 'rps') famMsg('אבן, נייר ומספריים עם ' + name, 'בחרו: אבן, נייר או מספריים'); else offer();
  updateLegend();
}
spots.push(c => {
  if (c || riding || gliding || swimming || inWater || inTent) return null; const f = famNear(); if (!f) return null;
  const name = famName(f), at = { x: f.x, y: Hm(f.x, f.z) + f.h - 0.5, z: f.z };
  return [{ ic: '✊', text: 'אבן, נייר ומספריים עם ' + name, at, run: () => famPlay(f, 'rps') }, { ic: '🖐️', text: 'לתת כיף ל' + name, at, run: () => famPlay(f, 'five') }];
});

// ---------- climbing a tree branch by branch ----------
const treeG = i => C.swayers[i].o.parent;
const STN = [[0.36, 0.95, 0.08], [-0.34, 1.75, 0.2], [0.24, 2.6, 0.2]];
TREES.forEach((t, i) => { const g = treeG(i), mat = g.children[0].material; STN.slice(0, 2).forEach(q => { const m = cyl(V(q[0] * 0.25, q[1] - 0.12, q[2] * 0.25), V(q[0] * 1.9, q[1] - 0.04, q[2] * 1.9), 0.055, mat, 0.035); m.castShadow = true; g.add(m); }); });
function treePos(tr, lvl) {
  if (lvl >= 3) return V(tr[0], Hm(tr[0], tr[1]) + 3.98 * tr[2], tr[1]);
  const g = treeG(TREES.indexOf(tr)), q = STN[lvl]; g.updateMatrixWorld(); return g.localToWorld(V(q[0] * 1.25, q[1], q[2] * 1.25));
}
function treeGo(tr, lvl) {
  const p = player.position, from = p.clone(), to = treePos(tr, lvl), was = onTree; busy = true; climbing = true; goal = null; snd('zip');
  if (lvl < 3) player.rotation.y = Math.atan2(tr[0] - to.x, tr[1] - to.z);
  tween(0.7, k => { p.lerpVectors(from, to, k); p.y += Math.sin(Math.PI * k) * 0.3; }, () => {
    baseY = to.y; onTree = { y: to.y, tr, lvl }; climbing = false; busy = false; snd('tok');
    if (lvl === 3) { star('treetop', 2); say('הגעתם לצמרת!', 'כל המדבר פרוש מתחתיכם'); }
    else if (!was) say('מטפסים על העץ!', 'ענף אחרי ענף, עד הצמרת. חץ למעלה מטפס, חץ למטה יורד');
    updateLegend();
  });
}
function treeStep(d) {
  if (busy || !onTree) return; const lvl = onTree.lvl + d; if (lvl > 3) return;
  if (lvl < 0) climbDown(); else treeGo(onTree.tr, lvl);
}
function treeJump() {
  const p = player.position, tr = onTree.tr; let dx = p.x - tr[0], dz = p.z - tr[1], d = Math.hypot(dx, dz);
  if (d < 0.1) { dx = Math.sin(player.rotation.y); dz = Math.cos(player.rotation.y); d = 1; }
  const to = V(tr[0] + dx / d * (2.6 + 0.5 * tr[2]), 0, tr[1] + dz / d * (2.6 + 0.5 * tr[2])); to.y = Hm(to.x, to.z);
  player.rotation.y = Math.atan2(dx, dz); jumpT = { t: 0, from: p.clone(), to, land: 'ground', h: 1.0 }; onTree = null; busy = true; goal = null; snd('pop');
}
function treeActions() {
  const L = onTree.lvl, A = [];
  if (L < 3) A.push({ ic: '⬆️', text: 'לטפס לענף הבא', run: () => treeStep(1) });
  A.push({ ic: '🤸', text: 'לקפוץ למטה', run: treeJump }, { ic: '⬇️', text: L ? 'לרדת ענף אחד' : 'לרדת מהעץ', run: () => treeStep(-1) });
  return A;
}

// ---------- the Tarzan rope on the tallest acacia ----------
const ROPE = (() => {
  const tr = TREES[1], L = 5.2, dl = Math.hypot(tr[0], tr[1]), dx = -tr[0] / dl, dz = -tr[1] / dl, x = tr[0] + dx * 3.6, z = tr[1] + dz * 3.6, tx = -dz, tz = dx, ty = Hm(tr[0], tr[1]);
  let y = ty + 6.5; for (let th = -1.15; th <= 1.16; th += 0.115) y = Math.max(y, Hm(x + Math.sin(th) * L * tx, z + Math.sin(th) * L * tz) + 1.35 + L * Math.cos(th));
  const lm = cyl(V(tr[0], ty + 2.7 * tr[2], tr[1]), V(x + dx * 0.5, y + 0.12, z + dz * 0.5), 0.14, treeG(1).children[0].material, 0.08); lm.castShadow = true; scene.add(lm);
  const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
  const rm = M2(0xcdb98c, 1), r = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, L, 8), rm); r.position.y = -L / 2; r.castShadow = true;
  const kn = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), rm); kn.position.y = -L; kn.scale.y = 1.4; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), M2(0x8a5a2c)); st.rotation.x = Math.PI / 2; st.position.y = -L + 0.02; st.castShadow = true; g.add(r, kn, st);
  return { x, y, z, L, tx, tz, g, th: 0, w: 0 };
})();
const _dn = new THREE.Vector3(0, -1, 0);
function ropeSet() { const R = ROPE; _tq.set(Math.sin(R.th) * R.tx, -Math.cos(R.th), Math.sin(R.th) * R.tz); R.g.quaternion.setFromUnitVectors(_dn, _tq); R.g.rotateY(Math.atan2(R.tx, R.tz)); }
function ropePush() {
  const R = ROPE, E = 0.5 * R.w * R.w + (9.8 / R.L) * (1 - Math.cos(R.th));
  if (E < 0.8) { R.w += (R.w >= 0 ? 1 : -1) * 0.3; snd('zip'); hop = 0; } else hint('זה הכי גבוה שאפשר!', 2);
}
function ropeJump() {
  const R = ROPE, p = player.position, dir = R.w >= 0 ? 1 : -1, d = 2 + Math.min(3.2, Math.abs(R.w) * 2.4), to = V(p.x + R.tx * dir * d, 0, p.z + R.tz * dir * d); to.y = Hm(to.x, to.z);
  special = null; kidMeshes[cur].rotation.x = 0; player.rotation.y = Math.atan2(R.tx * dir, R.tz * dir); jumpT = { t: 0, from: p.clone(), to, land: 'ground', h: 1.0 }; snd('pop'); updateLegend();
}
function ropeStart() {
  const R = ROPE, sc = KIDS[cur].scale; R.th = 0.32; R.w = 0; busy = true; goal = null; snd('zip'); kidLook(false);
  special = { name: 'rope', sug: quietSug('מתנדנדים על החבל!', 'לחצו רווח שוב ושוב כדי להתנדנד גבוה יותר'),
    tick(dt, t, p, kid) {
      R.w += (-(9.8 / R.L) * Math.sin(R.th) - 0.1 * R.w) * dt; R.th += R.w * dt;
      const s = Math.sin(R.th), c = Math.cos(R.th), l = R.L + 0.42 * sc;
      p.set(R.x + s * l * R.tx, R.y - c * l, R.z + s * l * R.tz); baseY = p.y; player.rotation.y = Math.atan2(R.tx, R.tz); kid.rotation.x = -R.th;
      if (Math.abs(R.th) > 0.85 && !S.done.tarzan) { star('tarzan', 2); snd('shout'); say('יאהוווו! כמו טרזן!', 'איזו נדנדה גבוהה'); }
    },
    pose(u) { u.arms[0].rotation.x = u.arms[1].rotation.x = -2.9; u.legs[0].rotation.x = 0.55; u.legs[1].rotation.x = 0.3; },
    key(k) { if (k === 'u') ropePush(); },
    actions: () => [{ ic: '💨', text: 'לדחוף חזק!', run: ropePush }, { ic: '🤸', text: 'לקפוץ מהחבל', run: ropeJump }] };
  say('מתנדנדים על החבל!', 'לחצו רווח שוב ושוב כדי להתנדנד גבוה יותר');
}
spots.push(c => !c && !onTree && near2(ROPE.x, ROPE.z, 2.0) && { ic: '🪢', text: 'להתנדנד על החבל', first: true, at: { x: ROPE.x, y: ROPE.y - ROPE.L, z: ROPE.z }, run: ropeStart });

// ---------- the hammock beside an acacia ----------
const HAM = (() => {
  const tr = TREES[3], ty = Hm(tr[0], tr[1]), D = 3.3; let best = 0, bs = 1e9;
  for (let i = 0; i < 12; i++) { const a = i * 0.5236, x = tr[0] + Math.cos(a) * D, z = tr[1] + Math.sin(a) * D, sc = Math.abs(Hm(x, z) - ty) + (solids.some(s => Math.hypot(s.x - x, s.z - z) < s.r + 1.2) ? 5 : 0) + Math.abs(Hm(tr[0] + Math.cos(a) * D / 2, tr[1] + Math.sin(a) * D / 2) - ty); if (sc < bs) { bs = sc; best = a; } }
  const ax = Math.cos(best), az = Math.sin(best), px = tr[0] + ax * D, pz = tr[1] + az * D, mx = tr[0] + ax * (D / 2 + 0.12), mz = tr[1] + az * (D / 2 + 0.12), y = Math.max(ty, Hm(px, pz), Hm(mx, mz)) + 1.12;
  const post = cyl(V(px, Hm(px, pz) - 0.2, pz), V(px, y + 0.25, pz), 0.07, M2(0x7a5230), 0.06); post.castShadow = true; scene.add(post); solids.push({ x: px, z: pz, r: 0.16 });
  const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.position.set(mx, y, mz); g.rotation.y = Math.atan2(-az, ax); scene.add(g);
  const cv = document.createElement('canvas'); cv.width = 8; cv.height = 64; const cx = cv.getContext('2d'); ['#d9623a', '#f2e6c8', '#3a8a9a', '#f2e6c8', '#e8b83a', '#f2e6c8', '#d9623a', '#f2e6c8'].forEach((c, i) => { cx.fillStyle = c; cx.fillRect(0, i * 8, 8, 8); });
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(2.1, 0.95, 14, 6); geo.rotateX(-Math.PI / 2); const ps = geo.attributes.position;
  for (let i = 0; i < ps.count; i++) { const x = ps.getX(i) / 1.05, z = ps.getZ(i) / 0.475; ps.setY(i, -0.42 * (1 - x * x) + 0.16 * z * z * (1 - x * x * 0.6)); }
  geo.computeVertexNormals(); const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tx, roughness: 1, side: THREE.DoubleSide })); cloth.castShadow = true; g.add(cloth);
  const half = D / 2, rm = M2(0xcdb98c, 1);
  for (const s of [-1, 1]) for (const w of [-0.4, 0.4]) g.add(cyl(V(s * 1.05, 0.03, w), V(s * (half + (s < 0 ? 0.0 : -0.12)), 0.2, 0), 0.012, rm));
  return { x: mx, z: mz, y, ax, az, g, sway: 0, sw: 0 };
})();
function hamEnd() {
  const H2 = HAM, p = player.position; special = null; busy = false; kidMeshes[cur].rotation.x = 0; kidMeshes[cur].rotation.y = 0;
  p.x = H2.x - H2.az * 1.0; p.z = H2.z + H2.ax * 1.0; baseY = Hm(p.x, p.z); p.y = baseY; hop = 1; snd('tok'); snapCam(); updateLegend();
}
function hamStart() {
  const H2 = HAM, sc = KIDS[cur].scale; busy = true; goal = null; snd('zip'); H2.sw = 0.5; star('hammock');
  special = { name: 'ham', sug: quietSug('נחים בערסל', 'מסתכלים על השמיים ומקשיבים לשקט של המדבר'),
    tick(dt, t, p, kid) {
      H2.sw += (-3.4 * H2.sway - 0.22 * H2.sw) * dt; H2.sway += H2.sw * dt;
      const s = -Math.sin(H2.sway) * 0.38, c = (1 - Math.cos(H2.sway)) * 0.38;   // the kid hangs under the same axis the cloth turns on
      p.set(H2.x + H2.ax * 0.52 * sc - H2.az * s, H2.y - 0.36 + c, H2.z + H2.az * 0.52 * sc + H2.ax * s); baseY = p.y; player.rotation.y = Math.atan2(H2.ax, H2.az); kid.rotation.x = -1.5; kid.rotation.y = H2.sway;
    },
    pose(u, t) { u.arms[0].rotation.x = u.arms[1].rotation.x = -2.7; u.legs[0].rotation.x = 0.12; u.legs[1].rotation.x = -0.05 + Math.sin(t * 0.8) * 0.05; },
    actions: () => [{ ic: '🙆', text: 'לקום מהערסל', run: hamEnd }, { ic: '💤', text: 'להתנדנד', run() { H2.sw = clamp(H2.sw + (H2.sw >= 0 ? 1 : -1) * 0.5, -0.8, 0.8); snd('zip'); } }] };
  say('נחים בערסל', 'מסתכלים על השמיים ומקשיבים לשקט של המדבר'); actionCam(5);
}
spots.push(c => !c && near2(HAM.x, HAM.z, 1.7) && { ic: '🛌', text: 'לנוח בערסל', first: true, at: { x: HAM.x, y: HAM.y - 0.3, z: HAM.z }, run: hamStart });

// ---------- the cave: a little light at first, then real darkness, and bats on the ceiling ----------
const CAVE = { O: V(Peak.CAVE.x, -90, Peak.CAVE.z), END: 25, back: null, t0: 0, said: {}, batK: 0, fly: 0 };
const caveCx = z => Math.sin(z * 0.33) * 0.9 * smooth(1, 6, z), caveHw = z => 1.35 + 3.0 * smooth(13, 16.5, z) - 3.9 * smooth(22.5, 25, z), caveHt = z => 2.5 + 2.3 * smooth(13, 16.5, z) - 3.6 * smooth(22.5, 25, z);
const caveMat = new THREE.MeshStandardMaterial({ color: 0x9a8262, roughness: 1, side: THREE.BackSide, flatShading: true });
const caveG = new THREE.Group(); caveG.position.copy(CAVE.O); scene.add(caveG);
{
  const NR = 51, NS = 18, pos = [], idx = [];
  for (let i = 0; i < NR; i++) { const z = i * 0.5, hw = caveHw(z), ht = caveHt(z), c = caveCx(z);
    for (let j = 0; j < NS; j++) { const a = j / NS * 6.2832, n = 1 + 0.13 * Math.sin(i * 1.7 + j * 2.3) + 0.08 * Math.sin(i * 0.6 + j * 5.1); pos.push(c + Math.cos(a) * hw * n, Math.max(0, ht * 0.45 + Math.sin(a) * ht * 0.56 * n), z); } }
  for (let i = 0; i < NR - 1; i++) for (let j = 0; j < NS; j++) { const a = i * NS + j, b = i * NS + (j + 1) % NS, c = a + NS, d = b + NS; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const tube = new THREE.Mesh(g, caveMat); tube.receiveShadow = false; caveG.add(tube);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(48, 16, 12), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, fog: false })); shell.position.z = 12; caveG.add(shell);
  CAVE.sky = new THREE.Mesh(new THREE.CircleGeometry(1.7, 20), new THREE.MeshBasicMaterial({ color: 0xcfe6ff, fog: false })); CAVE.sky.position.set(0, 1.2, -0.05); caveG.add(CAVE.sky);
  CAVE.glow = new THREE.PointLight(0xffe8c8, 14, 17, 1.5); CAVE.glow.position.set(0, 1.7, 0.8); caveG.add(CAVE.glow);
  CAVE.fill = new THREE.PointLight(0x8090c0, 0, 5, 1.5); scene.add(CAVE.fill);
  const sm = new THREE.MeshStandardMaterial({ color: 0xa08a68, roughness: 1, flatShading: true });
  for (let i = 0; i < 16; i++) { const z = rr(14.5, 23), x = caveCx(z) + rr(-1, 1) * (caveHw(z) - 0.9), up = i % 3 === 0, h = rr(0.4, 1.1), m = new THREE.Mesh(new THREE.ConeGeometry(rr(0.1, 0.22), h, 6), sm); if (up) m.position.set(x, h / 2, z); else { m.rotation.x = Math.PI; m.position.set(x, caveHt(z) * 0.93 - h / 2, z); } caveG.add(m); }
  const jar = new THREE.Group(), jm = M2(0xb8683a, 0.85); const pts = [[0.001, 0], [0.13, 0], [0.24, 0.18], [0.27, 0.36], [0.2, 0.56], [0.1, 0.66], [0.12, 0.74], [0.14, 0.76]].map(q => new THREE.Vector2(q[0], q[1]));
  const jb = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), jm); jb.material.side = THREE.DoubleSide; jar.add(jb);
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 10, Math.PI), jm); h.position.set(s * 0.17, 0.58, 0); h.rotation.z = -s * Math.PI / 2; jar.add(h); }
  jar.position.set(caveCx(23) + 0.3, 0, 23.2); jar.rotation.z = 0.06; caveG.add(jar); CAVE.jar = { x: CAVE.O.x + jar.position.x, z: CAVE.O.z + 23.2 };
  CAVE.bats = Array.from({ length: 8 }, (_, i) => { const z = 16.5 + (i % 4) * 1.5 + rr(-0.3, 0.3), x = caveCx(z) + (i < 4 ? -1 : 1) * rr(0.4, 1.6), m = Life.makeBat(false); m.rotation.z = Math.PI; const y = caveHt(z) * 0.86; m.position.set(x, y, z); m.scale.setScalar(1.5); caveG.add(m); return { m, x, y, z, k: 0, a: rr(0, 6.28), r: rr(1.4, 2.6), h: rr(2.3, 3.3), sp: rr(1.6, 2.4) * (i % 2 ? 1 : -1) }; });
}
function caveEnter() {
  const p = player.position; CAVE.back = { p: p.clone(), yaw: player.rotation.y };
  fade(() => {
    special = caveMode; p.set(CAVE.O.x + caveCx(1.8), CAVE.O.y, CAVE.O.z + 1.8); player.rotation.y = 0; baseY = CAVE.O.y; CAVE.t0 = clockT; kidMeshes[cur].rotation.x = 0;
    camera.position.set(p.x, p.y + 2.6, p.z - 3.4); controls.target.set(p.x, p.y + 0.8, p.z);
  }, () => { star('cavein'); say('בתוך המערה', 'קריר וחשוך כאן. לכו פנימה לאט'); });
}
function caveExit() {
  fade(() => { const b = CAVE.back; special = null; env.dark = 0; flashLift = 0; CAVE.fill.intensity = 0; flash.intensity = S.flashOn ? 120 : 0; player.position.copy(b.p); baseY = b.p.y; player.rotation.y = b.yaw + Math.PI; snapCam(); });
}
const caveMode = { name: 'cave', sug: quietSug('בתוך המערה', 'קריר וחשוך כאן. לכו פנימה לאט'),
  collide(p) {
    let lx = p.x - CAVE.O.x, lz = p.z - CAVE.O.z; const lim = S.flashOn ? CAVE.END - 1.3 : 10.5;
    if (lz > lim) { lz = lim; if (!S.flashOn && clockT - (CAVE.said.t || -9) > 6) { CAVE.said.t = clockT; snd('bad'); if (S.inv.flash) say('חשוך מדי!', 'בלי אור אי אפשר להמשיך. לחצו על הפנס בצד המסך'); else say('חשוך מדי!', "בלי פנס אי אפשר להמשיך. הפנס מחכה בבגאז' של הרכב"); } }
    lz = Math.max(0.4, lz); const c = caveCx(lz), w = Math.max(0.1, caveHw(lz) - 0.5); lx = clamp(lx, c - w, c + w); p.x = CAVE.O.x + lx; p.z = CAVE.O.z + lz;
  },
  tick(dt, t, p) {
    const lz = p.z - CAVE.O.z, K = CAVE.said, day = 1 - env.tod;
    baseY = CAVE.O.y; p.y = baseY + Math.abs(Math.sin(walkPhase)) * 0.03 * moveAmt + Math.sin(hop * Math.PI) * 0.28;
    env.dark = 0.55 + 0.45 * smooth(1, 9, lz); flashLift = 0.9 + 2.6 * smooth(13, 17, lz);
    CAVE.glow.intensity = 3 + 13 * day; CAVE.sky.material.color.setHex(0x1a2440).lerp(_skyDay, day);
    CAVE.fill.intensity = S.flashOn ? 1.1 + 2.4 * smooth(9, 16, lz) : 1.1; CAVE.fill.distance = S.flashOn ? 9 : 5; CAVE.fill.position.set(p.x + (camera.position.x - p.x) * 0.4, p.y + 1.5, p.z + (camera.position.z - p.z) * 0.4); flash.intensity = S.flashOn ? 40 - 16 * smooth(13, 17, lz) : 0;
    if (lz > 6.5 && !K.dim) { K.dim = 1; if (S.flashOn) say('נהיה חשוך...', 'טוב שיש לכם פנס'); else say('נהיה חשוך...', 'עוד מעט לא רואים כלום. כאן צריך פנס'); }
    if (lz > 15.5 && S.flashOn && !K.hall) { K.hall = 1; say('אולם גדול בתוך ההר!', 'האירו בפנס על התקרה. מי ישן שם?'); }
    if (lz < 0.8 && clockT - CAVE.t0 > 1.5 && !busy) caveExit();
    const lit = S.flashOn && lz > 14; CAVE.fly = lit && S.animals.bat ? Math.min(1, CAVE.fly + dt) : Math.max(0, CAVE.fly - dt * 0.3);
    CAVE.bats.forEach((b, i) => {
      const go = i % 2 === 0 && CAVE.fly > 0.2; b.k += ((go ? 1 : 0) - b.k) * Math.min(1, dt * 1.5);
      if (b.k > 0.02) { b.a += b.sp * dt; const fx = caveCx(19) + Math.cos(b.a) * b.r, fz = 19 + Math.sin(b.a) * b.r, fy = b.h + Math.sin(t * 2 + i) * 0.2; b.m.position.set(b.x + (fx - b.x) * b.k, b.y + (fy - b.y) * b.k, b.z + (fz - b.z) * b.k); b.m.rotation.set(0, -b.a + (b.sp > 0 ? 0 : Math.PI), Math.PI * (1 - b.k)); const fl = Math.sin(t * 22 + i) * 0.9 * b.k; b.m.userData.wings.forEach((w, s) => { w.rotation.y = (s ? 1 : -1) * 1.35 * (1 - b.k); w.rotation.z = (s ? -1 : 1) * fl; }); }
      else { b.m.position.set(b.x, b.y, b.z); b.m.rotation.set(0, 0, Math.PI + Math.sin(t * 1.3 + i) * 0.05); }
    });
  },
  sight() { const p = player.position, lz = p.z - CAVE.O.z; if (S.animals.bat || !S.flashOn || lz < 14.5) return null; const b = CAVE.bats[1]; return { tab: 'animals', id: 'bat', x: CAVE.O.x + b.x, y: CAVE.O.y + b.y - 0.1, z: CAVE.O.z + b.z }; },
  cam(dt, p) {
    const yaw = player.rotation.y; _tv.set(p.x - Math.sin(yaw) * 3.5, baseY + 2.7, p.z - Math.cos(yaw) * 3.5); camera.position.lerp(_tv, Math.min(1, dt * 3.5));
    _tv.set(p.x + Math.sin(yaw) * 0.6, baseY + 0.9, p.z + Math.cos(yaw) * 0.6); controls.target.lerp(_tv, Math.min(1, dt * 7));
  },
  actions() {
    const A = [], p = player.position, lz = p.z - CAVE.O.z;
    if (Math.hypot(p.x - CAVE.jar.x, p.z - CAVE.jar.z) < 1.8) A.push({ ic: '🏺', text: 'להסתכל על הכד', at: { x: CAVE.jar.x, y: CAVE.O.y + 0.6, z: CAVE.jar.z }, run() { snd('ok'); star('jar', 2); say('כד חרס עתיק!', 'בכדים כאלה נשמרו מגילות אלפיים שנה. משאירים אותו במקום'); } });
    if (lz < 4) A.push({ ic: '🌤️', text: 'לצאת מהמערה', run: caveExit });
    if (lz > CAVE.END - 4.2) A.unshift({ ic: '🌤️', text: 'לצאת מהצד השני', run: tunnelExit });
    return A;
  } };
const _skyDay = new THREE.Color(0xcfe6ff);
const TUN = (() => {   // where the tunnel comes out: further up the trail
  const q = C.trailPoint(0.8), x = q.x, z = q.z, g = new THREE.Group(), sx = -q.dz * 3.6, sz = q.dx * 3.6; g.position.set(x + sx, Hm(x + sx, z + sz) - 0.1, z + sz);
  const dark = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshBasicMaterial({ color: 0x060504 })); dark.scale.set(1.1, 1.15, 1.1); dark.position.y = 0.45; g.add(dark);
  for (let i = 0; i < 6; i++) { const a = Math.PI * i / 5, m = new THREE.Mesh(rockGeos[i % rockGeos.length], rockMat); m.scale.setScalar(0.62); m.position.set(Math.cos(a) * 1.35, Math.sin(a) * 1.3 + 0.1, 0); g.add(m); }
  g.rotation.y = Math.atan2(-sx, -sz); scene.add(g);
  const lite = new THREE.Mesh(new THREE.CircleGeometry(0.75, 16), new THREE.MeshBasicMaterial({ color: 0xcfe6ff, fog: false })); lite.position.set(caveCx(24.3), 0.9, 24.3); lite.rotation.y = Math.PI; caveG.add(lite);
  return { x, z, yaw: Math.atan2(q.dx, q.dz) };
})();
function tunnelExit() {
  fade(() => { special = null; env.dark = 0; flashLift = 0; CAVE.fill.intensity = 0; flash.intensity = S.flashOn ? 120 : 0; player.position.set(TUN.x, Hm(TUN.x, TUN.z), TUN.z); baseY = player.position.y; player.rotation.y = TUN.yaw; snapCam(); },
    () => { star('tunnel'); say('עברתם את המנהרה!', 'השביל ממשיך מכאן אל התצפית'); });
}
spots.push(() => !gliding && !riding && near2(Peak.CAVE.x, Peak.CAVE.z, 3.4) && { ic: '🕳️', text: 'להיכנס למנהרה', first: true, at: { x: Peak.CAVE.x, y: Hm(Peak.CAVE.x, Peak.CAVE.z) + 1.3, z: Peak.CAVE.z }, run: caveEnter });

// ---------- the Bedouin water cistern: down the ladder, into cool water ----------
const CIS = (() => {
  const ok = (x, z) => freeSpot(x, z, 2.4) && !fireSpotAt(x, z) && logs.every(l => Math.hypot(l.x - x, l.z - z) > 3) && Math.hypot(x - HAM.x, z - HAM.z) > 5;
  const q = [[15, -21], [14.5, -5], [16, 19], [30, -13], [13, -27], [29, 8], [17, 40]].find(q => ok(q[0], q[1])) || [15, -21];
  return { x: q[0], z: q[1], y: Hm(q[0], q[1]), O: V(q[0], -190, q[1]), LEVEL: 1.25, LEDGE: 1.5, R: 4.4, back: null, wet: false, said: {} };
})();
{
  const g = new THREE.Group(); g.position.set(CIS.x, CIS.y, CIS.z); scene.add(g);
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.2832, m = new THREE.Mesh(rockGeos[i % rockGeos.length], C.paleRock); m.position.set(Math.cos(a) * 1.05, 0.12, Math.sin(a) * 1.05); m.scale.set(0.34, 0.26, 0.3); m.rotation.y = a + i; m.castShadow = true; m.receiveShadow = true; g.add(m); }
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.92, 20), new THREE.MeshBasicMaterial({ color: 0x050403 })); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.06; g.add(hole);
  const wm = M2(0x8a5a2c, 0.9);
  for (const s of [-0.2, 0.2]) g.add(cyl(V(0.55, -0.3, s), V(0.2, 1.0, s), 0.028, wm));
  for (let i = 0; i < 3; i++) g.add(cyl(V(0.5 - i * 0.09, 0.05 + i * 0.3, -0.2), V(0.5 - i * 0.09, 0.05 + i * 0.3, 0.2), 0.02, wm));
  const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.26, 12, 1, true), M2(0x7a7d84, 0.5, { metalness: 0.6, side: THREE.DoubleSide })); bk.position.set(-1.45, 0.14, 0.5); bk.castShadow = true; g.add(bk);
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 14), M2(0xcdb98c, 1)); coil.rotation.x = Math.PI / 2; coil.position.set(-1.5, 0.05, 0.05); g.add(coil);
  solids.push({ x: CIS.x, z: CIS.z, r: 1.25 });
  const ig = new THREE.Group(); ig.position.copy(CIS.O); scene.add(ig);
  const prof = [[0.01, 0], [4.4, 0], [4.55, 1.5], [4.35, 3.0], [3.5, 4.6], [2.1, 5.7], [0.95, 6.3], [0.95, 8.6]].map(q => new THREE.Vector2(q[0], q[1]));
  ig.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 30), new THREE.MeshStandardMaterial({ color: 0xa89474, roughness: 1, side: THREE.BackSide, flatShading: true })));
  const shell = new THREE.Mesh(new THREE.SphereGeometry(34, 16, 12), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, fog: false })); ig.add(shell);
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(2.0, CIS.LEDGE, 3.6), new THREE.MeshStandardMaterial({ color: 0xb09a78, roughness: 1 })); ledge.position.set(3.0, CIS.LEDGE / 2, 0); ig.add(ledge);
  const water = new THREE.Mesh(new THREE.CircleGeometry(4.5, 36), new THREE.MeshStandardMaterial({ color: 0x2f8aa6, transparent: true, opacity: 0.74, roughness: 0.12, emissive: 0x0a3442, emissiveIntensity: 0.5 })); water.rotation.x = -Math.PI / 2; water.position.y = CIS.LEVEL; ig.add(water);
  for (const s of [-0.24, 0.24]) ig.add(cyl(V(3.25, CIS.LEDGE, s), V(0.7, 8.5, s), 0.035, wm));
  for (let i = 1; i < 16; i++) { const k = i / 16; ig.add(cyl(V(3.25 - 2.55 * k, CIS.LEDGE + 7 * k, -0.24), V(3.25 - 2.55 * k, CIS.LEDGE + 7 * k, 0.24), 0.024, wm)); }
  CIS.sky = new THREE.Mesh(new THREE.CircleGeometry(0.95, 18), new THREE.MeshBasicMaterial({ color: 0xcfe6ff, fog: false })); CIS.sky.rotation.x = Math.PI / 2; CIS.sky.position.y = 8.55; ig.add(CIS.sky);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.9, 7.3, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2c8, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); shaft.position.y = 4.9; ig.add(shaft); CIS.shaft = shaft;
  CIS.sun = new THREE.SpotLight(0xfff0d0, 60, 16, 0.42, 0.7, 1.2); CIS.sun.position.set(0, 8.4, 0); CIS.sun.target.position.set(0, 0, 0); ig.add(CIS.sun, CIS.sun.target);
  CIS.amb = new THREE.PointLight(0x7aa6c8, 5, 14, 1.3); CIS.amb.position.set(0, 3, 0); ig.add(CIS.amb);
}
function cisEnter() {
  const p = player.position; CIS.back = { p: p.clone(), yaw: player.rotation.y };
  fade(() => {
    special = cisMode; p.set(CIS.O.x + 3.0, CIS.O.y + CIS.LEDGE, CIS.O.z); player.rotation.y = -Math.PI / 2; baseY = p.y; CIS.wet = false;
    camera.position.set(p.x + 3.2, p.y + 3.4, p.z + 1.5); controls.target.set(p.x - 0.5, p.y + 0.7, p.z);
  }, () => { star('cistern', 2); say('בור מים עתיק!', 'הבדואים חצבו בורות כאלה כדי לאסוף את מי השיטפונות'); });
}
function cisExit() {
  fade(() => { const b = CIS.back; special = null; env.dark = 0; swimming = inWater = false; ripple.material.opacity = 0; kidMeshes[cur].rotation.x = 0; kidLook(false); player.position.copy(b.p); baseY = b.p.y; player.rotation.y = b.yaw + Math.PI; snapCam(); });
}
const cisLedge = (lx, lz) => lx > 2.0 && Math.abs(lz) < 1.8;
const cisMode = { name: 'cis', sug: quietSug('בבור המים', 'אפשר לשחות במים הקרירים. הסולם מחזיר למעלה'),
  collide(p) { const lx = p.x - CIS.O.x, lz = p.z - CIS.O.z, r = Math.hypot(lx, lz), m = 3.95; if (r > m) { p.x = CIS.O.x + lx * m / r; p.z = CIS.O.z + lz * m / r; } },
  tick(dt, t, p, kid) {
    const lx = p.x - CIS.O.x, lz = p.z - CIS.O.z, sc = KIDS[cur].scale, on = cisLedge(lx, lz), day = 1 - env.tod, O = CIS.O;
    if (!on && !CIS.wet) { snd('splash'); splashAt(p.x, O.y + CIS.LEVEL, p.z, 8); if (!CIS.said.swim) { CIS.said.swim = 1; star('cisswim'); say('שוחים בבור המים!', 'המים כאן קרירים גם ביום הכי חם'); } }
    if (on && CIS.wet) hop = 1;
    CIS.wet = !on; swimming = inWater = !on; if (!on) kidLook(true);
    baseY += (O.y + (on ? CIS.LEDGE : CIS.LEVEL - 0.6 * sc) - baseY) * Math.min(1, dt * 10);
    p.y = baseY + (on ? Math.abs(Math.sin(walkPhase)) * 0.03 * moveAmt : Math.sin(t * 2.4) * 0.03) + Math.sin(hop * Math.PI) * 0.28;
    kid.rotation.x += ((on ? 0 : 0.5) - kid.rotation.x) * Math.min(1, dt * 8);
    ripT = on ? 0 : (ripT + dt * 0.9) % 1; ripple.material.opacity = on ? 0 : (1 - ripT) * 0.7; if (!on) { ripple.position.set(p.x, O.y + CIS.LEVEL + 0.02, p.z); ripple.scale.setScalar(1 + ripT * 3); }
    env.dark = 0.85; flashLift = 0; CIS.sun.intensity = 8 + 70 * day; CIS.amb.intensity = 2.5 + 4 * day; CIS.shaft.material.opacity = 0.03 + 0.08 * day; CIS.sky.material.color.setHex(0x1a2440).lerp(_skyDay, day);
  },
  cam(dt, p) {
    const O = CIS.O, lx = p.x - O.x, lz = p.z - O.z; _tv.set(O.x + 2.9 + lx * 0.25, O.y + 5.6, O.z + 3.3 + lz * 0.25); camera.position.lerp(_tv, Math.min(1, dt * 2.5));
    _tv.set(p.x * 0.7 + O.x * 0.3, O.y + 1.5, p.z * 0.7 + O.z * 0.3); controls.target.lerp(_tv, Math.min(1, dt * 5));
  },
  actions() { const p = player.position, lx = p.x - CIS.O.x, lz = p.z - CIS.O.z; return cisLedge(lx, lz) && lx > 2.3 && Math.abs(lz) < 1.3 ? [{ ic: '🪜', text: 'לטפס החוצה בסולם', at: { x: CIS.O.x + 3.1, y: CIS.O.y + 2.6, z: CIS.O.z }, run: cisExit }] : []; } };
spots.push(c => !riding && near2(CIS.x, CIS.z, 2.9) && (c ? { ic: '🪜', text: 'בור מים: קודם להניח את מה שבידיים', run() { hint('קודם הניחו את מה שבידיים, ואז רדו בסולם', 3.5); } } : { ic: '🪜', text: 'לרדת בסולם לבור המים', first: true, at: { x: CIS.x, y: CIS.y + 0.9, z: CIS.z }, run: cisEnter }));

// ---------- the coloured sand corner: fill a bottle with layers of any colours ----------
const SAND = (() => {
  const COLS = [['אדום', 0xc8452f], ['כתום', 0xe58a2b], ['צהוב', 0xf0cf4a], ['ורוד', 0xe79ab0], ['סגול', 0x8a5aa8], ['לבן', 0xf2ead8]], MAXL = 7;
  // a flat, open spot not far from the camp
  let bx = 18, bz = -22, bs = 1e9;
  for (let r = 15; r <= 27; r += 1.5) for (let a = 0; a < 6.283; a += 0.12) {
    const x = Math.cos(a) * r, z = Math.sin(a) * r, far = (qx, qz, d) => Math.hypot(qx - x, qz - z) > d;
    if (!far(CAR.x, CAR.z, 9) || TREES.some(t => !far(t[0], t[1], 6.5 + t[2])) || POOLS.some(q => !far(q.x, q.z, q.r + 8)) || solids.some(q => !far(q.x, q.z, q.r + 4.5))) continue;
    if (stones.some(q => q.userData.big && !far(q.position.x, q.position.z, q.userData.rad + 4)) || C.wadiDist(x, z) < 8 || C.trailAt(x, z).d < 6) continue;
    if (!far(HAM.x, HAM.z, 8) || !far(ROPE.x, ROPE.z, 8) || !far(CIS.x, CIS.z, 9) || !far(Peak.CAVE.x, Peak.CAVE.z, 10)) continue;
    let mn = 1e9, mx = -1e9; for (let i = 0; i < 9; i++) { const h = i ? Hm(x + Math.cos(i * 0.785) * 3.6, z + Math.sin(i * 0.785) * 3.6) : Hm(x, z); mn = Math.min(mn, h); mx = Math.max(mx, h); }
    const sc = mx - mn + r * 0.004; if (sc < bs) { bs = sc; bx = x; bz = z; }
  }
  const y0 = Hm(bx, bz), out = Math.atan2(bz, bx), piles = [], bottles = [];
  COLS.forEach((c, i) => {
    const a = out + (i - 2.5) * 0.74, x = bx + Math.cos(a) * 2.9, z = bz + Math.sin(a) * 2.9, y = Hm(x, z), mat = M2(c[1], 1);
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.78, 20, 12), mat); m.scale.set(1, 0.5, 1); m.position.set(x, y - 0.06, z); m.castShadow = m.receiveShadow = true; scene.add(m);
    const sp = new THREE.Mesh(new THREE.CircleGeometry(1.2, 24), new THREE.MeshStandardMaterial({ color: c[1], roughness: 1, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); sp.rotation.x = -Math.PI / 2; sp.position.set(x, y + 0.03, z); sp.receiveShadow = true; scene.add(sp);
    solids.push({ x, z, r: 0.5 }); piles.push({ x, y, z, name: c[0], color: c[1], mat });
  });
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.5), M2(0x8a6238, 0.9)); crate.position.set(bx, y0 + 0.21, bz); crate.rotation.y = -out + Math.PI / 2; crate.castShadow = true; scene.add(crate); solids.push({ x: bx, z: bz, r: 0.45 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe3ee, roughness: 0.15, transparent: true, opacity: 0.45, depthWrite: false }), cork = M2(0xb98a55, 0.9);
  const lg = new THREE.CylinderGeometry(0.066, 0.066, 1, 14); lg.translate(0, 0.5, 0);
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.26, 16), glass), neck = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.06, 0.08, 12), glass), ck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.05, 10), cork);
    body.position.y = 0.13; neck.position.y = 0.3; ck.position.y = 0.36; ck.visible = false; body.renderOrder = neck.renderOrder = 2; g.add(body, neck, ck);
    const lay = []; for (let j = 0; j < MAXL; j++) { const m = new THREE.Mesh(lg, M2(0xffffff, 1)); m.scale.y = 0.25 / MAXL; m.position.y = 0.005 + j * 0.25 / MAXL; m.visible = false; g.add(m); lay.push(m); }
    g.userData = { kind: 'gear', id: 'sandb', rest: 0, layers: [], lay, cork: ck }; g.scale.setScalar(1.6);
    const sx = Math.cos(out + Math.PI / 2) * (i - 1) * 0.3, sz = Math.sin(out + Math.PI / 2) * (i - 1) * 0.3; g.position.set(bx + sx, y0 + 0.42, bz + sz); scene.add(g); items.push(g); bottles.push(g);
  }
  const blob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), M2(0xffffff, 1)); blob.visible = false; scene.add(blob);
  const hud = document.createElement('div'); hud.style.cssText = 'position:fixed;left:18px;top:124px;width:46px;height:100px;border:3px solid rgba(255,255,255,.9);border-radius:9px 9px 13px 13px;background:rgba(255,255,255,.16);display:none;flex-direction:column-reverse;overflow:hidden;z-index:4;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.35)'; document.body.appendChild(hud);
  return { x: bx, z: bz, y: y0, piles, bottles, blob, hud, MAXL, hudKey: '' };
})();
NAMES.sandb = 'בקבוק';
const sandHex = c => '#' + ('00000' + c.toString(16)).slice(-6);
function sandShow(b) { const u = b.userData; u.lay.forEach((m, j) => { m.visible = j < u.layers.length; if (m.visible) m.material.color.setHex(u.layers[j]); }); u.cork.visible = u.layers.length >= SAND.MAXL; }
function sandAdd(b, pile) {
  const u = b.userData, n = u.layers.length; if (n >= SAND.MAXL) return;
  u.layers.push(pile.color); sandShow(b); snd('hiss'); snd('pop'); const m = u.lay[n], full = 0.25 / SAND.MAXL; tween(0.45, k => { m.scale.y = full * Math.max(0.05, k); });
  SAND.blob.material.color.setHex(pile.color); SAND.blob.visible = true; SAND.blob.position.set(pile.x, pile.y + 0.4, pile.z); moveTo(SAND.blob, b.position.clone().setY(b.position.y + 0.5), 0.35, 0.45, () => { SAND.blob.visible = false; });
  star('sand1');
  if (n + 1 >= SAND.MAXL) { hop = 1; star('sandfull', 2); say('בקבוק חול צבעוני מוכן!', 'אפשר להניח אותו במחנה, או לקחת בקבוק נוסף מהארגז'); }
  else { hudMain.textContent = 'שכבה של חול ' + pile.name; hudSub.textContent = 'עוד ' + (SAND.MAXL - n - 1) + ' שכבות והבקבוק מלא. בחרו את הצבע הבא'; bannerT = 4; hintTimer = 0; sugT = 6; }
  updateLegend();
}
function sandEmpty(b) { b.userData.layers.length = 0; sandShow(b); snd('hiss'); hint('הבקבוק ריק. אפשר להתחיל מחדש', 3); updateLegend(); }
function sandTick() {
  const b = carried[0] && carried[0].userData.id === 'sandb' ? carried[0] : null, key = b ? b.userData.layers.join() + '|' : '';
  if (key !== SAND.hudKey) {
    SAND.hudKey = key; SAND.hud.style.display = b ? 'flex' : 'none';
    if (b) SAND.hud.innerHTML = b.userData.layers.map(c => '<div style="height:' + (100 / SAND.MAXL) + '%;background:' + sandHex(c) + '"></div>').join('');
    if (b && !b.userData.layers.length && !S.done.sandtake) { S.done.sandtake = true; say('בקבוק לחול צבעוני', 'גשו לערימת חול בצבע שבחרתם ולחצו רווח. כל לחיצה מוסיפה שכבה'); }
  }
  if (started && !special && !S.done.sandsee && near2(SAND.x, SAND.z, 6.5)) { star('sandsee'); say('מצאתם את פינת החול הצבעוני!', 'קחו בקבוק מהארגז ומלאו אותו בשכבות של צבעים'); }
}
spots.push(c => {
  if (!c || c.userData.id !== 'sandb') return null; const u = c.userData, p = player.position, A = [];
  if (u.layers.length < SAND.MAXL) { let best = null, bd = 1.75; for (const q of SAND.piles) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = q; } }
    if (best) A.push({ ic: '⏳', text: 'להוסיף חול ' + best.name, first: true, at: { x: best.x, y: best.y + 0.3, z: best.z }, run: () => sandAdd(c, best) }); }
  if (u.layers.length) A.push({ ic: '↩️', text: 'לרוקן את הבקבוק', run: () => sandEmpty(c) });
  return A;
});
IDEAS.push('חפשו את פינת החול הצבעוני ומלאו בקבוק בשכבות של צבעים');

// ======================= round 3: the climbing crag, thermals, sky-gazing and the sounds of the desert =======================
const _r3a = new THREE.Vector3(), _r3b = new THREE.Vector3(), clamp3 = (v, a, b) => Math.max(a, Math.min(b, v));
const lineGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 5);
function mkLine(mat) { const m = new THREE.Mesh(lineGeo, mat); scene.add(m); return m; }
function setLine(m, ax, ay, az, bx, by, bz) {
  _r3a.set(ax, ay, az); _r3b.set(bx, by, bz); const l = Math.max(0.01, _r3a.distanceTo(_r3b));
  m.position.lerpVectors(_r3a, _r3b, 0.5); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, _r3b.sub(_r3a).normalize());
}
function climbGear(m, cfg, col) {   // a helmet and a harness on a figure; returns the parts so they can be shown and hidden
  const u = m.userData, parts = [], hats = u.swimHide.filter(q => q.material && q.material.color && (q.material.color.getHex() === cfg.hat || q.material.color.getHex() === 0xf4f4f0));
  const hm = M2(col, 0.5), dk = M2(0x262b36, 0.8), acc = M2(0xf08a24, 0.7);
  const he = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hm); he.position.y = 0.035; he.castShadow = true; u.head.add(he); parts.push(he);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.196, 0.012, 6, 20), dk); rim.rotation.x = Math.PI / 2; rim.position.y = 0.0; u.head.add(rim); parts.push(rim);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.136, 0.02, 6, 20), dk); belt.rotation.x = Math.PI / 2; belt.scale.y = 0.82; belt.position.y = 0.475; m.add(belt); parts.push(belt);
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 12), acc); loop.position.set(0, 0.45, 0.115); m.add(loop); parts.push(loop);
  u.legs.forEach(lg => { const q = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.015, 6, 16), dk); q.rotation.x = Math.PI / 2; q.position.y = -0.03; lg.add(q); parts.push(q); });
  return { parts, hats, set(on) { parts.forEach(q => { q.visible = on; }); hats.forEach(q => { q.visible = !on; }); } };
}
const CLIFF = (() => {
  const X = -6, ZF = 47, HT = 14, by = Hm(X, ZF - 0.6), W = 20, D = 10, FH = HT + 3;
  const geo = new THREE.BoxGeometry(W, FH, D, 20, 14, 8), ps = geo.attributes.position, col = new Float32Array(ps.count * 3);
  for (let i = 0; i < ps.count; i++) {
    let x = ps.getX(i), y = ps.getY(i), z = ps.getZ(i); const top = y > FH / 2 - 0.01, front = z < -D / 2 + 0.01, tk = 1 - (y + FH / 2) / FH;
    const n1 = fbm(x * 0.45 + 31, y * 0.45 + z * 0.3 + 7, 3) - 0.47, n2 = fbm(y * 0.5 + 3, z * 0.5 + x * 0.3 + 51, 3) - 0.47;
    if (front) { z += n1 * 0.22; }
    else { if (z > 0) z *= 1 + 0.45 * tk; x *= 1 + 0.22 * tk; x += n2 * 2.0; z += n1 * 2.0 * (z > -D / 2 + 1.5 ? 1 : 0.3); }
    if (!top) y += n2 * 0.25;
    ps.setXYZ(i, x, y, z);
    const s = (0.86 + 0.14 * Math.sin(y * 1.85 + n1 * 5)) * (Math.sin(y * 0.9 + 1.3) > 0.8 ? 0.74 : 1) * (top ? 1.08 : 1);
    col.set([0.82 * s, 0.66 * s, 0.5 * s], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, C.LITE ? new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  rock.position.set(X, by + FH / 2 - 3, ZF + D / 2); rock.castShadow = rock.receiveShadow = true; scene.add(rock);
  for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(rockGeos[i % 3], rockMat), sx = i < 4 ? -1 : 1, bx = X + sx * (W / 2 + rr(-0.5, 2.5)), bz = ZF + rr(-1.5, 5); b.position.set(bx, Hm(bx, bz) + 0.3, bz); b.scale.set(rr(1.2, 2.4), rr(0.9, 1.8), rr(1.2, 2.2)); b.rotation.y = rr(0, 6); b.castShadow = true; scene.add(b); }
  const ROUTES = [{ u: -4.7, c: 0x3a8ad0 }, { u: 0, c: 0xe8b02a }, { u: 4.7, c: 0xd0483a }], BULGE = [{ u: -0.55, y: 4.6, r: 0.85 }, { u: 0.8, y: 9.4, r: 0.9 }];
  // coloured holds along each route
  const N = 96, holds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.085, 0), new THREE.MeshStandardMaterial({ roughness: 0.6 }), N), o = new THREE.Object3D(), cc = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const R = ROUTES[i % 3], k = Math.floor(i / 3) / (N / 3 - 1); let hu = R.u + rr(-1.7, 1.7); const hy = 0.5 + k * (HT - 1.0) + rr(-0.15, 0.15);
    if (R.u === 0) for (const b of BULGE) if (Math.hypot(hu - b.u, hy - b.y) < b.r) hu = b.u + (hu < b.u ? -1 : 1) * (b.r + 0.25);
    o.position.set(X + hu, by + hy, ZF - 0.1); o.rotation.set(rr(0, 3), rr(0, 3), rr(0, 3)); o.scale.set(rr(0.8, 1.5), rr(0.7, 1.2), 0.9); o.updateMatrix(); holds.setMatrixAt(i, o.matrix);
    holds.setColorAt(i, cc.setHex(R.c).multiplyScalar(rr(0.8, 1.1)));
  }
  holds.instanceColor.needsUpdate = true; scene.add(holds);
  for (const b of BULGE) { const m = new THREE.Mesh(rockGeos[1], rockMat); m.position.set(X + b.u, by + b.y, ZF + 0.15); m.scale.set(b.r * 1.05, b.r * 0.9, 0.62); m.castShadow = true; scene.add(m); }
  const steel = M2(0xb8bcc4, 0.35, { metalness: 0.8 });
  for (const R of ROUTES) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 6, 14), steel); a.position.set(X + R.u, by + HT - 0.25, ZF - 0.14); scene.add(a); }
  // a small sign at the foot of the crag
  const post = cyl(V(X + 3.0, by - 0.2, ZF - 1.4), V(X + 3.0, by + 1.15, ZF - 1.4), 0.04, M2(0x7a5230)); scene.add(post);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), new THREE.MeshBasicMaterial({ map: C.canvasTex(256, (g, s) => { g.fillStyle = '#f4ead0'; g.fillRect(0, 0, s, s); g.fillStyle = '#7a4a22'; g.fillRect(0, 0, s, 10); g.fillRect(0, s - 10, s, 10); g.fillStyle = '#3a2a1a'; g.textAlign = 'center'; g.font = '800 46px sans-serif'; g.fillText('מצוק טיפוס', s / 2, 92); g.font = '600 25px sans-serif'; g.fillText('מטפסים רק עם', s / 2, 150); g.fillText('חבל, רתמה וקסדה', s / 2, 186); }) }));
  sg.position.set(X + 3.0, by + 1.15, ZF - 1.45); sg.rotation.y = Math.PI; scene.add(sg);
  return { X, ZF, HT, by, ROUTES, BULGE };
})();
const ropeMats = [M2(0x3aa0d8, 0.8), M2(0xe84a2a, 0.8), M2(0x4ab84a, 0.8)];
const CRAG = { npcs: [], lines: [], said: 0 };
{
  const { X, ZF, HT, by, ROUTES } = CLIFF;
  const mkFig = (cfg, helm) => { const m = makeKid(cfg), hd = m.userData.head; hd.scale.setScalar(1.1 * (cfg.head || 1)); scene.add(m); climbGear(m, cfg, helm).set(true); m.rotation.order = 'YXZ'; return m; };
  const adult = (shirt, shorts, hair, skin, scale) => ({ scale, head: 0.8, skin, hair, eye: 0x4a4030, shirt, print: shirt, shorts, shoe: 0x3a3a3e, hat: 0x111111, hatType: 'cap' });
  // the instructor who belays the player
  const ins = mkFig(adult(0xf08a24, 0x30343c, 0x3a2c20, 0xe2b08a, 1.58), 0xf4f4f0); ins.position.set(X + 1.5, Hm(X + 1.5, ZF - 2.1), ZF - 2.1); ins.rotation.y = -0.45; CRAG.ins = ins;
  const cl = [[0, adult(0x8a4ac0, 0x2c3a50, 0x7a4a2a, 0xf0c3a2, 1.42), 0xe84a2a, adult(0x3a9a7a, 0x4a4030, 0x1c1c1e, 0xd9a882, 1.6), 0x3a8ad0]];
  if (!C.LITE) cl.push([2, adult(0x2a9ad0, 0x40302a, 0x1c1c1e, 0xc98f66, 1.5), 0xf2d22a, adult(0xd04a6a, 0x30343c, 0xb08a58, 0xf0c3a2, 1.46), 0x4ab84a]);
  cl.forEach((q, i) => {
    const R = ROUTES[q[0]], m = mkFig(q[1], q[2]), b = mkFig(q[3], q[4]), sc = q[1].scale, bx = X + R.u + (q[0] ? -1.1 : 1.1), bz = ZF - 2.4;
    b.position.set(bx, Hm(bx, bz), bz); b.rotation.y = q[0] ? 0.4 : -0.4;
    CRAG.npcs.push({ m, b, u: R.u, sc, bs: q[3].scale, y: i ? 6 : 2, st: 'up', w: 0, ph: i * 2, l1: mkLine(ropeMats[i ? 2 : 0]), l2: mkLine(ropeMats[i ? 2 : 0]) });
  });
  CRAG.l1 = mkLine(ropeMats[1]); CRAG.l2 = mkLine(ropeMats[1]);
  solids.push({ x: ins.position.x, z: ins.position.z, r: 0.35 }); CRAG.npcs.forEach(n => solids.push({ x: n.b.position.x, z: n.b.position.z, r: 0.35 }));
}
const CL = { u: 0, y: 0, ph: 0, st: '', v: 0, tap: 0, gear: [null, null], tokT: 0, wave: 0 };
function cliffGear(on) { if (!CL.gear[cur]) CL.gear[cur] = climbGear(kidMeshes[cur], KIDS[cur], cur ? 0x35a8dc : 0xd0283a); CL.gear.forEach((g, i) => { if (g) g.set(on && i === cur); }); }
function cliffLand(done) {
  const p = player.position, kid = kidMeshes[cur]; special = null; busy = false; CL.st = ''; cliffGear(false); kid.rotation.x = 0;
  p.set(CLIFF.X + CL.u, 0, CLIFF.ZF - 1.5); p.y = baseY = Hm(p.x, p.z); player.rotation.y = Math.PI; hop = 1; snd('tok'); snapCam(); updateLegend();
  if (done) { star('rappel', 2); snd('ok'); famCheer(); say('נחתתם! גלישת חבל מושלמת', 'המדריך משחרר את הרתמה. אפשר לטפס שוב'); }
  else say('חזרתם לקרקע', 'המדריך הוריד אתכם לאט בחבל. אפשר לנסות שוב');
}
function cliffStart() {
  const p = player.position; busy = true; goal = null; kidLook(false); CL.u = 0; CL.y = 0; CL.ph = 0; CL.st = 'up'; CL.v = 0; cliffGear(true); snd('zip');
  p.set(CLIFF.X, CLIFF.by, CLIFF.ZF - 0.3); baseY = p.y; player.rotation.y = 0; special = climbMode; star('cragjoin'); updateLegend();
  say('קסדה על הראש ורתמה קשורה לחבל', C.LITE ? "המדריך מחזיק את החבל, אז אי אפשר ליפול. הזיזו את הג'ויסטיק למעלה כדי לטפס" : 'המדריך מחזיק את החבל, אז אי אפשר ליפול. חץ למעלה כדי לטפס');
}
function cliffLower() { if (CL.st !== 'up') return; CL.st = 'low'; snd('zip'); hint('המדריך מוריד אתכם לאט', 3); updateLegend(); }
function cliffTop() {
  const p = player.position, y0 = CL.y, z0 = p.z; CL.st = 'mant'; snd('pop'); updateLegend();
  tween(1.0, k => { CL.y = y0 + (CLIFF.HT - y0) * Math.min(1, k * 1.6); p.z = z0 + 1.9 * smooth(0.3, 1, k); CL.ph += 0.12; }, () => {
    CL.st = 'top'; CL.y = CLIFF.HT; player.rotation.y = Math.PI; CL.wave = 3; star('crag', 3); snd('ok'); famCheer(); updateLegend();
    say('הגעתם לראש המצוק!', 'איזה נוף! כל החניון נראה מכאן קטן. עכשיו משתלשלים בחבל למטה');
  });
}
function rapStart() {
  if (CL.st !== 'top') return; const p = player.position, z0 = p.z; CL.st = 'rapgo'; snd('zip'); updateLegend();
  tween(0.9, k => { p.z = z0 + (CLIFF.ZF - 0.22 - z0) * k; CL.y = CLIFF.HT - 1.0 * k; player.rotation.y = Math.PI * (1 - k); }, () => {
    CL.st = 'rap'; CL.v = 0; player.rotation.y = 0; updateLegend(); say('משתלשלים!', C.LITE ? 'החזיקו את הכפתור הכתום כדי לגלוש בחבל. הרגליים דוחפות מהסלע' : 'החזיקו את החץ למטה כדי לגלוש בחבל. הרגליים דוחפות מהסלע');
  });
}
const climbMode = { name: 'climb',
  get sug() { return CL.st === 'top' ? quietSug('על ראש המצוק', 'כשתרצו, משתלשלים בחבל למטה') : CL.st === 'rap' || CL.st === 'rapgo' ? quietSug('משתלשלים!', C.LITE ? 'החזיקו את הכפתור הכתום כדי לגלוש בחבל' : 'החזיקו את החץ למטה כדי לגלוש בחבל') : quietSug('מטפסים על המצוק', C.LITE ? "הג'ויסטיק למעלה כדי לטפס. את הבליטות בסלע עוקפים מהצד" : 'חץ למעלה כדי לטפס. את הבליטות בסלע עוקפים מהצד'); },
  sight: () => null,
  tick(dt, t, p, kid) {
    const { X, ZF, HT, by, BULGE } = CLIFF, sc = KIDS[cur].scale, kx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + (panel ? 0 : joy.x), kz = (keys.u ? 1 : 0) - (keys.d ? 1 : 0) + (panel ? 0 : joy.z);
    CL.wave = Math.max(0, CL.wave - dt); CL.tap = Math.max(0, CL.tap - dt);
    if (CL.st === 'up') {
      let nu = clamp3(CL.u - kx * 1.0 * dt, -1.9, 1.9), ny = Math.max(0, CL.y + kz * 1.3 * dt), hit = false;
      for (const b of BULGE) { const dx = nu - b.u, dy = ny + 0.62 * sc - b.y, d = Math.hypot(dx, dy), m = b.r + 0.42; if (d < m) { hit = true; const k = m / (d || 1e-3); nu = b.u + dx * k; ny = Math.max(0, b.y + dy * k - 0.62 * sc); } }
      if (hit && kz > 0 && !kx) hint('בליטה בסלע! עקפו אותה מהצד', 2);
      const mv = Math.hypot(nu - CL.u, ny - CL.y); CL.u = clamp3(nu, -1.9, 1.9); CL.y = ny;
      if (mv > 1e-4) { CL.ph += dt * 7; if ((CL.tokT -= dt) <= 0) { CL.tokT = 0.45; snd('tok'); } }
      if (!S.done.craghalf && CL.y > HT * 0.5) { star('craghalf'); say('חצי מצוק!', 'מחפשים אחיזה טובה לידיים, ואז דוחפים עם הרגליים'); }
      p.set(X + CL.u, by + CL.y, ZF - 0.3); kid.rotation.x = 0.06;
      if (CL.y >= HT - 1.05 * sc) cliffTop();
    } else if (CL.st === 'mant') { p.x = X + CL.u; p.y = by + CL.y; kid.rotation.x = 0.2 * Math.sin(Math.min(1, (HT - CL.y)) * 1.5);
    } else if (CL.st === 'top') { p.x = X + CL.u; p.y = by + HT; kid.rotation.x = 0; player.rotation.y += -kx * dt * 1.2;
    } else if (CL.st === 'rapgo') { p.x = X + CL.u; p.y = by + CL.y; kid.rotation.x = -0.7 * Math.min(1, (HT - CL.y) * 1.2);
    } else if (CL.st === 'rap' || CL.st === 'low') {
      const go = CL.st === 'low' ? 0.45 : (kz < 0 || keys.space || CL.tap > 0) ? 1 : 0;
      CL.v += (go * 3.3 - CL.v) * Math.min(1, dt * 5); CL.y -= CL.v * dt; CL.ph += CL.v * dt * 1.5;
      const bounce = Math.abs(Math.sin(CL.ph)) * 0.5 * Math.min(1, CL.v / 2);
      p.set(X + CL.u, by + CL.y, ZF - 0.22 - bounce); kid.rotation.x = -0.72; player.rotation.y = 0;
      if (CL.v > 1 && (CL.tokT -= dt) <= 0) { CL.tokT = 0.65; snd('zip'); }
      if (CL.y <= 0.05) { cliffLand(CL.st === 'rap'); return; }
    }
    baseY = p.y;
  },
  pose(u, t) {
    const a = Math.sin(CL.ph);
    if (CL.st === 'up' || CL.st === 'mant') { u.arms[0].rotation.x = -2.75 + a * 0.45; u.arms[1].rotation.x = -2.75 - a * 0.45; u.legs[0].rotation.x = -0.5 - a * 0.45; u.legs[1].rotation.x = -0.5 + a * 0.45; }
    else if (CL.st === 'top') { const w = CL.wave > 0 ? -2.8 + Math.sin(t * 9) * 0.3 : 0; u.arms[0].rotation.x = u.arms[1].rotation.x = w; u.legs[0].rotation.x = u.legs[1].rotation.x = 0; }
    else { u.arms[0].rotation.x = u.arms[1].rotation.x = -1.15; u.legs[0].rotation.x = u.legs[1].rotation.x = -0.95 + Math.abs(a) * 0.35 * Math.min(1, CL.v / 2); }
  },
  cam(dt, p) {
    const k = Math.min(1, dt * 3);
    if (CL.st === 'top' || CL.st === 'mant') { _r3a.set(p.x + 1.6, p.y + 2.7, p.z + 4.6); camera.position.lerp(_r3a, k); _r3a.set(p.x, p.y + 0.4, p.z - 12); controls.target.lerp(_r3a, k); }
    else { _r3a.set(p.x - 2.2, p.y + 1.3, CLIFF.ZF - 8.2); camera.position.lerp(_r3a, k); _r3a.set(p.x, p.y + 0.85, CLIFF.ZF); controls.target.lerp(_r3a, Math.min(1, dt * 6)); }
  },
  actions: () => CL.st === 'up' ? [{ ic: '👋', text: 'לנופף למטה', run: () => { CL.wave = 2; hop = 0; famCheer(); snd('pop'); } }, { ic: '⬇️', text: 'לרדת בחזרה', run: cliffLower }]
    : CL.st === 'top' ? [{ ic: '🧗', text: 'להשתלשל למטה בחבל', run: rapStart }, { ic: '👋', text: 'לנופף למשפחה', run: () => { CL.wave = 3; famCheer(); snd('shout'); } }]
    : CL.st === 'rap' ? [{ ic: '⬇️', text: 'לגלוש למטה', run: () => { CL.tap = 0.6; } }] : [] };
spots.push(c => !c && !onTree && near2(CLIFF.X, CLIFF.ZF - 1.6, 2.8) && { ic: '🧗', text: 'לטפס על המצוק', first: true, at: { x: CLIFF.X, y: CLIFF.by + 1.2, z: CLIFF.ZF - 0.3 }, run: cliffStart });
function cliffTick(dt, t) {
  const { X, ZF, HT, by } = CLIFF, ay = by + HT - 0.25, az = ZF - 0.14;
  for (const n of CRAG.npcs) {
    const u = n.m.userData, top = HT - 1.25 * n.sc; n.w -= dt;
    if (n.st === 'up') { if (n.w <= 0) { n.y += dt * 0.42; n.ph += dt * 3.2; if (Math.sin(n.ph * 0.37) > 0.93) n.w = rr(0.6, 1.6); } if (n.y >= top) { n.st = 'top'; n.w = 2.5; } }
    else if (n.st === 'top') { if (n.w <= 0) n.st = 'down'; }
    else if (n.st === 'down') { n.y -= dt * 1.5; n.ph += dt * 2.4; if (n.y <= 0) { n.y = 0; n.st = 'rest'; n.w = rr(4, 7); } }
    else if (n.w <= 0) n.st = 'up';
    const dn = n.st === 'down', a = Math.sin(n.ph), rest = n.st === 'rest';
    n.m.position.set(X + n.u, by + n.y, ZF - (dn ? 0.24 + Math.abs(a) * 0.3 : rest ? 0.7 : 0.3)); n.m.rotation.x = dn ? -0.7 : 0; n.m.rotation.y = 0;
    u.arms[0].rotation.x = dn ? -1.15 : rest ? 0 : n.st === 'top' ? -2.9 + Math.sin(t * 8) * 0.25 : -2.75 + a * 0.45; u.arms[1].rotation.x = dn ? -1.15 : rest ? 0 : -2.75 - a * 0.45;
    u.legs[0].rotation.x = dn ? -0.9 : rest ? 0 : -0.5 - a * 0.45; u.legs[1].rotation.x = dn ? -0.9 : rest ? 0 : -0.5 + a * 0.45;
    const bu = n.b.userData, bp = n.b.position; bu.arms[0].rotation.x = -1.5 + Math.sin(t * 2 + n.ph) * 0.12; bu.arms[1].rotation.x = -0.9; bu.head.rotation.x = -0.35;
    setLine(n.l1, X + n.u, ay, az, X + n.u, by + n.y + 0.47 * n.sc, n.m.position.z + 0.1);
    setLine(n.l2, X + n.u, ay, az, bp.x, bp.y + 0.62 * n.bs, bp.z + 0.14);
  }
  const ip = CRAG.ins.position, iu = CRAG.ins.userData, on = special === climbMode, p = player.position, sc = KIDS[cur].scale;
  iu.arms[0].rotation.x = on ? -1.5 + Math.sin(t * 2.2) * 0.12 : -0.3; iu.arms[1].rotation.x = on ? -0.9 : -0.3; iu.head.rotation.x = on ? -0.35 : 0;
  if (on && CL.st !== 'top' && CL.st !== 'mant') setLine(CRAG.l1, X, ay, az, p.x, p.y + 0.47 * sc, p.z + (CL.st === 'up' ? 0.12 : 0.05));
  else if (on) setLine(CRAG.l1, X, ay, az, p.x, p.y + 0.47 * sc, p.z);
  else setLine(CRAG.l1, X, ay, az, X + 0.15, by + 0.9, ZF - 0.2);
  setLine(CRAG.l2, X, ay, az, ip.x - 0.1, ip.y + 0.95, ip.z + 0.2);
  if (started && !special && !gliding && !S.done.cragsee && near2(X, ZF - 3, 11)) { star('cragsee'); say('מצוק טיפוס!', 'מטפסים עולים כאן עם חבל, רתמה וקסדה. אפשר להצטרף אליהם'); }
}

// ---------- thermals: warm air rising over sun-baked dark rock keeps the hang-glider up ----------
const THERMS = [{ x: -62, z: -22, r: 12 }, { x: -12, z: -24, r: 10 }, { x: 18, z: 16, r: 10 }];
{
  const pm = new THREE.PointsMaterial({ color: 0xfff0c8, size: 0.5, transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true }), bm = new THREE.MeshBasicMaterial({ color: 0x2a2420, side: THREE.DoubleSide });
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.35, 1.5, 0.12, -0.1, 0, 0, -0.3, 0, 0, 0.35, 0, 0, -0.3, -1.5, 0.12, -0.1], 3));
  THERMS.forEach((T, i) => {
    T.y = Hm(T.x, T.z);
    const patch = new THREE.Mesh(new THREE.CircleGeometry(T.r * 0.55, 20), new THREE.MeshBasicMaterial({ color: 0x4a3a2c, transparent: true, opacity: 0.28, depthWrite: false })); patch.rotation.x = -Math.PI / 2; patch.position.set(T.x, T.y + 0.06, T.z); patch.renderOrder = 1; scene.add(patch);
    for (let k = 0; k < 5; k++) { const a = k * 1.26 + i, d = T.r * rr(0.1, 0.42), b = new THREE.Mesh(rockGeos[k % 3], M2(0x5a4a3c, 1)), bx = T.x + Math.cos(a) * d, bz = T.z + Math.sin(a) * d; b.position.set(bx, Hm(bx, bz) + 0.1, bz); b.scale.set(rr(0.5, 1.1), rr(0.3, 0.6), rr(0.5, 1.1)); scene.add(b); }
    const n = 46, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); T.pts = new THREE.Points(g, pm); T.pts.frustumCulled = false; T.pts.visible = false; scene.add(T.pts);
    T.seed = Array.from({ length: n }, () => [rr(0, 1), rr(0, 6.28), rr(0.2, 1), rr(0.6, 1.3)]);
    T.birds = [0, 1, 2].map(j => { const b = new THREE.Mesh(wing, bm); b.frustumCulled = false; scene.add(b); return { b, a: j * 2.1 + i, h: 24 + j * 4 + i * 2, r: T.r * (0.45 + j * 0.16), s: 0.28 - j * 0.03 }; });
  });
  THERMS.pm = pm;
}
function thermalLift(g, p, dt) {   // called from the glider's tick
  let k = 0; for (const T of THERMS) { const d = Math.hypot(p.x - T.x, p.z - T.z); if (d < T.r) k = Math.max(k, 1 - (d / T.r) * (d / T.r)); }
  g.lift = (g.lift || 0) + (k - (g.lift || 0)) * Math.min(1, dt * 2.5);
  if (g.lift > 0.02 && p.y < 46) p.y += 5.4 * g.lift * dt;
  if (k > 0.3 && !g.thSaid) { g.thSaid = 1; star('thermal', 2); snd('ok'); if (!S.done.thermalSaid) { S.done.thermalSaid = true; say('אוויר חם עולה!', 'הסלעים הכהים התחממו בשמש, והאוויר שמעליהם עולה ומרים אתכם. חוגו בתוכו כמו העופות הדורסים'); } else hint('אוויר חם! חוגו בתוכו כדי לעלות', 3); }
  if (k < 0.05) g.thSaid = 0;
}
function thermalTick(dt, t) {
  const show = !!gliding || (started && player.position.y > 14), pm = THERMS.pm; pm.opacity += ((show ? 0.5 : 0) - pm.opacity) * Math.min(1, dt * 2);
  for (const T of THERMS) {
    for (const q of T.birds) { q.a += q.s * dt; q.b.position.set(T.x + Math.cos(q.a) * q.r, T.y + q.h + Math.sin(q.a * 0.7) * 1.2, T.z + Math.sin(q.a) * q.r); q.b.rotation.set(0, -q.a, -0.35); }
    T.pts.visible = pm.opacity > 0.02; if (!T.pts.visible) continue;
    const ps = T.pts.geometry.attributes.position;
    T.seed.forEach((s, i) => { const k = (s[0] + t * 0.06 * s[3]) % 1, a = s[1] + t * 0.5 + k * 5, r = T.r * 0.6 * s[2] * (0.5 + 0.5 * k); ps.setXYZ(i, T.x + Math.cos(a) * r, T.y + 1 + k * 36, T.z + Math.sin(a) * r); });
    ps.needsUpdate = true;
  }
}

// ---------- looking up at the sky and the stars ----------
const SKY = { yaw: 0, pitch: 0.5, drag: null };
const skyMode = { name: 'sky', sight: () => null,
  get sug() { return quietSug(env.tod > 0.6 ? 'כמה כוכבים!' : 'מסתכלים לשמיים', 'גוררים את המסך כדי להזיז את המבט'); },
  tick(dt) { const kx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + (panel ? 0 : joy.x), kz = (keys.u ? 1 : 0) - (keys.d ? 1 : 0) + (panel ? 0 : joy.z); SKY.yaw -= kx * dt * 0.9; SKY.pitch = clamp3(SKY.pitch + kz * dt * 0.7, -0.3, 1.5); },
  cam(dt, p) { const h = p.y + 0.95 * KIDS[cur].scale, cp = Math.cos(SKY.pitch); camera.position.set(p.x, h, p.z); controls.target.set(p.x + Math.sin(SKY.yaw) * cp * 14, h + Math.sin(SKY.pitch) * 14, p.z + Math.cos(SKY.yaw) * cp * 14); },
  actions: () => [{ ic: '🙂', text: 'לחזור למשחק', run: skyOff }] };
function skyOn() {
  if (special || busy || inTent || binoc || gliding || riding || onTree || swimming || panel || jumpT || Hunt.isOpen()) { hint('כאן אי אפשר. נסו כשעומדים על הקרקע', 2.5); return; }
  SKY.yaw = player.rotation.y; SKY.pitch = 0.6; special = skyMode; busy = true; goal = null; kidMeshes[cur].visible = false; controls.enabled = false; controls.maxPolarAngle = Math.PI - 0.03; snd('pop'); star('skylook'); updateLegend();
  say(env.tod > 0.6 ? 'כמה כוכבים!' : 'מסתכלים לשמיים', 'גוררים את המסך כדי להזיז את המבט');
}
function skyOff() { if (special !== skyMode) return; special = null; busy = false; kidMeshes[cur].visible = true; controls.enabled = true; controls.maxPolarAngle = Math.PI / 2 - 0.06; SKY.drag = null; snapCam(); updateLegend(); }
renderer.domElement.addEventListener('pointerdown', e => { if (special === skyMode) SKY.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => { const d = SKY.drag; if (!d || d.id !== e.pointerId || special !== skyMode) return; SKY.yaw += (e.clientX - d.x) * 0.0045; SKY.pitch = clamp3(SKY.pitch + (e.clientY - d.y) * 0.0045, -0.3, 1.5); d.x = e.clientX; d.y = e.clientY; });
addEventListener('pointerup', e => { if (SKY.drag && SKY.drag.id === e.pointerId) SKY.drag = null; });
addEventListener('pointercancel', () => { SKY.drag = null; });

// ---------- the sounds of the desert: wind, an owl, the fire, water and the glider's rush of air ----------
// no synthesized birds or crickets: short pure high tones sound like a digital watch beeping, above all on an iPad speaker
const AMB = { ok: false, owlT: 20, mute: false };
function ambInit() {
  const n = AC.sampleRate * 2, buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  AMB.out = AC.createGain(); AMB.out.gain.value = 1; AMB.out.connect(AC.destination);
  const ch = (type, f, q) => { const s = AC.createBufferSource(); s.buffer = buf; s.loop = true; const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = AC.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(AMB.out); s.start(); return { fl, g }; };
  AMB.wind = ch('bandpass', 420, 0.5); AMB.fire = ch('highpass', 2200, 0.7); AMB.rumble = ch('lowpass', 170, 0.7); AMB.water = ch('bandpass', 760, 1.1); AMB.air = ch('bandpass', 1100, 0.4);
  AMB.ok = true;
}
function ambChirp(f0, f1, at, dur, vol, type) {
  const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + at; o.type = type || 'sine'; o.connect(g); g.connect(AMB.out);
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.start(t); o.stop(t + dur + 0.05);
}
function ambTick(dt, t) {
  if (!AC || !started) return;
  try {
    if (AC.state !== 'running') return; if (!AMB.ok) ambInit();
    const now = AC.currentTime, set = (c, v, tc) => c.g.gain.setTargetAtTime(Math.max(0, v), now, tc || 0.25), p = player.position;
    const inside = special && (special.name === 'cave' || special.name === 'cis'), open = inside ? 0.12 : inTent ? 0.4 : 1, night = smooth(0.45, 0.8, env.tod);
    AMB.out.gain.setTargetAtTime(AMB.mute ? 0 : 1, now, 0.2);
    const high = smooth(6, 24, p.y);
    set(AMB.wind, open * (0.016 + 0.012 * Math.sin(t * 0.23) + 0.008 * Math.sin(t * 0.61 + 1) + 0.035 * high), 0.6); AMB.wind.fl.frequency.setTargetAtTime(380 + 160 * Math.sin(t * 0.17) + 300 * high, now, 0.8);
    const fk = fire.lit && FIRE ? clamp3(1 - Math.hypot(p.x - FIRE.x, p.z - FIRE.z) / 16, 0, 1) * open : 0;
    set(AMB.fire, fk * fk * 0.05 * (Math.random() < 0.22 ? 2.6 : 0.55), 0.015); set(AMB.rumble, fk * fk * 0.16, 0.3);
    let wk = 0; if (swimming) wk = 0.035 * (0.45 + 0.55 * Math.abs(Math.sin(t * 5))) * (0.4 + moveAmt); else if (!inside) for (const q of POOLS) wk = Math.max(wk, 0.007 * clamp3(1 - (Math.hypot(p.x - q.x, p.z - q.z) - q.r) / 7, 0, 1));
    set(AMB.water, wk, 0.08);
    const gv = gliding ? gliding.v : special === climbMode && CL.st === 'rap' ? CL.v * 1.2 : 0; set(AMB.air, gv ? 0.03 + gv * 0.008 : 0, 0.3); AMB.air.fl.frequency.setTargetAtTime(700 + gv * 90, now, 0.3);
    if ((AMB.owlT -= dt) <= 0) { AMB.owlT = rr(18, 40); if (!inside && night > 0.7 && !AMB.mute) { ambChirp(420, 360, 0, 0.45, 0.02 * open); ambChirp(400, 340, 0.6, 0.6, 0.02 * open); } }
  } catch (e) {}
}
function round3Tick(dt, t) { cliffTick(dt, t); thermalTick(dt, t); ambTick(dt, t); }

// ======================= round 4: the wide east — plateau, slot canyon, dunes, the Dead Sea =======================
const { EAST, CAN } = C;
let W4fog = 1, W4run = 1, W4sky = null;
const W4 = { rs: 987654321, said: {}, board: false, eastK: 0 };
const r4 = () => { W4.rs = (W4.rs * 16807) % 2147483647; return W4.rs / 2147483647; }, r4r = (a, b) => a + (b - a) * r4();
const rockLM = C.LITE ? new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide });
const lam = (color, extra) => C.LITE ? new THREE.MeshLambertMaterial(Object.assign({ color }, extra)) : M2(color, 0.95, extra);
const adult4 = (shirt, shorts, hair, skin, scale) => ({ scale, head: 0.8, skin, hair, eye: 0x4a4030, shirt, print: shirt, shorts, shoe: 0x3a3a3e, hat: 0x111111, hatType: 'cap' });
function flag4(x, z, color, h = 7) {   // a tall flag marks each place from far away
  const y = Hm(x, z); scene.add(cyl(V(x, y - 0.3, z), V(x, y + h, z), 0.05, M2(0xd8d8d8, 0.5)));
  const f = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.05), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })); f.position.set(x + 0.85, y + h - 0.6, z); scene.add(f); return f;
}
function sign4(x, z, yaw, w, h, draw) {
  const y = Hm(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw; scene.add(g);
  const wood = M2(0x7a5230); g.add(cyl(V(-w / 2 + 0.08, -0.2, 0), V(-w / 2 + 0.08, 1.0 + h, 0), 0.04, wood), cyl(V(w / 2 - 0.08, -0.2, 0), V(w / 2 - 0.08, 1.0 + h, 0), 0.04, wood));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: C.canvasTex(512, (c, s) => { c.fillStyle = '#f4ead0'; c.fillRect(0, 0, s, s); c.fillStyle = '#7a4a22'; c.fillRect(0, 0, s, 14); c.fillRect(0, s - 14, s, 14); c.fillStyle = '#3a2a1a'; c.textAlign = 'center'; draw(c, s); }) }));
  m.position.set(0, 1.0 + h / 2, 0.03); g.add(m);
  const bk = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0x8a6238 })); bk.rotation.y = Math.PI; bk.position.set(0, 1.0 + h / 2, 0.02); g.add(bk); solids.push({ x, z, r: 0.5 }); return g;
}
function herd4(list, tint, horns) {   // simple four-legged animals, drawn as three or four instanced meshes
  const n = list.length, o = new THREE.Object3D(), cc = new THREE.Color(), mat = lam(0xffffff);
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.4, 0.86), mat, n), head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.22, 0.34), mat, n), legs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.46, 0.075), mat, n * 4);
  const hr = horns ? new THREE.InstancedMesh(new THREE.TorusGeometry(0.2, 0.025, 5, 10, 2.4), lam(0x4a3a2a), n * 2) : null;
  list.forEach((a, i) => {
    const sc = a.sc || 1, y = Hm(a.x, a.z), cy = Math.cos(a.yaw), sy = Math.sin(a.yaw), put = (m, k, lx, ly, lz, rx = 0, rz = 0) => { o.position.set(a.x + (lx * cy + lz * sy) * sc, y + ly * sc, a.z + (-lx * sy + lz * cy) * sc); o.rotation.set(rx, a.yaw, rz, 'YXZ'); o.scale.setScalar(sc); o.updateMatrix(); m.setMatrixAt(k, o.matrix); };
    put(body, i, 0, 0.66, 0); put(head, i, 0, a.down ? 0.42 : 0.98, 0.52, a.down ? 0.9 : 0.15);
    [[-0.12, 0.3], [0.12, 0.3], [-0.12, -0.3], [0.12, -0.3]].forEach((q, j) => put(legs, i * 4 + j, q[0], 0.23, q[1]));
    if (hr) [-1, 1].forEach((sd, j) => put(hr, i * 2 + j, sd * 0.07, a.down ? 0.55 : 1.13, a.down ? 0.5 : 0.36, a.down ? 2.2 : 1.2, 0));
    cc.setHex(a.c || tint).multiplyScalar(0.85 + 0.3 * r4()); body.setColorAt(i, cc); head.setColorAt(i, cc); for (let j = 0; j < 4; j++) legs.setColorAt(i * 4 + j, cc);
    solids.push({ x: a.x, z: a.z, r: 0.45 * sc });
  });
  [body, head, legs].forEach(m => { m.instanceColor.needsUpdate = true; m.castShadow = true; scene.add(m); }); if (hr) scene.add(hr);
}

// ---------- places on the plateau ----------
const P4 = { rack: { x: 212, z: -40 }, tent: { x: 150, z: -50 }, hide: { x: EAST.POND.x + 11, z: EAST.POND.z }, ruin: { x: EAST.HILL.x, z: EAST.HILL.z }, shore: { x: 0, z: 0 }, post: { x: 61, z: 4 } };
{ let x = EAST.SHORE - 20; while (x < EAST.XMAX && C.H(x, 0) > EAST.SEA) x += 0.5; P4.shore.x = x; }   // where the water line is
const canIn = CAN.at(-2.5);
const eastFree = (x, z, pad = 0) => {
  if (C.eastEdge(x, z) > -3 - pad || x > P4.shore.x - 6 || x < 50) return false;
  if (x > CAN.box[0] - 4 && x < CAN.box[1] + 4 && z > CAN.box[2] - 4 && z < CAN.box[3] + 4) { const q = CAN.near(x, z); if (Math.abs(q.u) < 17 && q.s > -9 && q.s < CAN.END + 17) return false; }
  for (const k in P4) if (Math.hypot(x - P4[k].x, z - P4[k].z) < 9 + pad) return false;
  return Math.hypot(x - EAST.POND.x, z - EAST.POND.z) > 8;
};
{ // rocks, shrubs and acacias across the plateau
  const pick = (n, ok) => { const out = []; for (let i = 0; i < n * 30 && out.length < n; i++) { const x = r4r(50, P4.shore.x), z = r4r(-140, 140); if (ok(x, z)) out.push([x, z]); } return out; };
  const o = new THREE.Object3D(), cc = new THREE.Color();
  const rocks = pick(C.LITE ? 110 : 260, (x, z) => eastFree(x, z) && C.duneK(x, z) < 0.1), rk = new THREE.InstancedMesh(rockGeos[0], rockMat, rocks.length);
  rocks.forEach((q, i) => { const s = r4() < 0.12 ? r4r(1.3, 2.4) : r4r(0.3, 0.9); o.position.set(q[0], Hm(q[0], q[1]) + 0.1 * s, q[1]); o.rotation.set(r4r(0, 6), r4r(0, 6), 0); o.scale.set(s, s * r4r(0.6, 1), s * r4r(0.8, 1.2)); o.updateMatrix(); rk.setMatrixAt(i, o.matrix); if (s > 1.2) solids.push({ x: q[0], z: q[1], r: s * 0.75 }); });
  rk.castShadow = rk.receiveShadow = true; scene.add(rk);
  const shrubs = pick(C.LITE ? 130 : 320, (x, z) => eastFree(x, z, -4) && C.duneK(x, z) < 0.3), sh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), lam(0xffffff, { flatShading: true }), shrubs.length);
  shrubs.forEach((q, i) => { const s = r4r(0.5, 1.3); o.position.set(q[0], Hm(q[0], q[1]) + 0.18 * s, q[1]); o.rotation.set(0, r4r(0, 6), 0); o.scale.set(s, s * 0.62, s); o.updateMatrix(); sh.setMatrixAt(i, o.matrix); sh.setColorAt(i, cc.setHex(r4() < 0.3 ? 0x9a9a62 : 0x6f8050).multiplyScalar(r4r(0.8, 1.15))); });
  sh.instanceColor.needsUpdate = true; scene.add(sh);
  const trees = pick(C.LITE ? 34 : 70, (x, z) => eastFree(x, z, 2) && C.duneK(x, z) < 0.05), tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.2, 1, 6), lam(0x6a4a30), trees.length), cp = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 5), lam(0x5d7a3c, { flatShading: true }), trees.length * 2);
  trees.forEach((q, i) => {
    const h = r4r(2.2, 3.8), s = h / 3, y = Hm(q[0], q[1]); o.rotation.set(0, r4r(0, 6), r4r(-0.12, 0.12)); o.position.set(q[0], y + h / 2 - 0.1, q[1]); o.scale.set(s, h, s); o.updateMatrix(); tr.setMatrixAt(i, o.matrix);
    o.rotation.set(0, 0, 0); o.position.set(q[0], y + h + 0.1, q[1]); o.scale.set(2.3 * s, 0.42 * s, 2.3 * s); o.updateMatrix(); cp.setMatrixAt(i * 2, o.matrix);
    o.position.set(q[0] + r4r(-0.9, 0.9) * s, y + h + 0.45 * s, q[1] + r4r(-0.9, 0.9) * s); o.scale.set(1.4 * s, 0.34 * s, 1.4 * s); o.updateMatrix(); cp.setMatrixAt(i * 2 + 1, o.matrix);
    solids.push({ x: q[0], z: q[1], r: 0.3 });
  });
  tr.castShadow = cp.castShadow = true; scene.add(tr, cp);
}
// the signpost just past the gap, and the flags
sign4(P4.post.x, P4.post.z, -Math.PI / 2, 1.5, 1.5, (c, s) => {
  c.font = '800 62px sans-serif'; c.fillText('המדבר הגדול', s / 2, 96); c.font = '700 44px sans-serif';
  [['#f08a24', 'נחל קניוני'], ['#f2d22a', 'דיונות'], ['#2a8ad8', 'ים המלח'], ['#d0483a', 'מאהל בדואי'], ['#4ab84a', 'מסתור תצפית'], ['#8a4ac0', 'חורבה עתיקה']].forEach((q, i) => { const y = 168 + i * 56; c.fillStyle = q[0]; c.fillRect(s - 96, y - 34, 40, 40); c.fillStyle = '#3a2a1a'; c.textAlign = 'right'; c.fillText(q[1], s - 116, y); });
});
flag4(P4.post.x + 1, P4.post.z - 3, 0xffffff, 8); flag4(canIn.x - 2, canIn.z - 2, 0xf08a24); flag4(P4.rack.x - 2.5, P4.rack.z, 0xf2d22a); flag4(P4.shore.x - 9, 6, 0x2a8ad8); flag4(P4.tent.x - 5, P4.tent.z - 4, 0xd0483a); flag4(P4.hide.x + 2, P4.hide.z + 3, 0x4ab84a); flag4(P4.ruin.x + 3, P4.ruin.z + 3, 0x8a4ac0, 5);
{ // trail marks, white - colour - white, one colour for each place: painted on rocks of all shapes and on tree trunks, and now and then a wooden sign
  const sea = [[P4.post.x + 5, P4.post.z], [180, 35], [260, 62], [345, 70], [430, 40], [P4.shore.x - 10, 3]];
  const TR = [
    { c: '#f08a24', name: 'נחל קניוני', side: 1, pts: [[66, 6], [120, 30], [canIn.x - 3, canIn.z - 3]] },
    { c: '#f2d22a', name: 'דיונות', side: 1, pts: [[66, 1], [130, -20], [P4.rack.x - 4, P4.rack.z + 2]] },
    { c: '#d0483a', name: 'מאהל בדואי', side: -1, pts: [[66, -1], [100, -25], [P4.tent.x - 1, P4.tent.z + 8]] },
    { c: '#4ab84a', name: 'מסתור תצפית', side: -1, pts: [[67, 4], [140, 12], [P4.hide.x + 4, P4.hide.z + 3]] },
    { c: '#2a8ad8', name: 'ים המלח', side: 1, pts: sea },
    { c: '#8a4ac0', name: 'חורבה עתיקה', side: -1, pts: [...sea.slice(0, 4), [400, 88], [P4.ruin.x + 9, P4.ruin.z + 7]] },
    { c: '#e05a9a', name: 'מכתש החולות', side: 1, pts: [[200, -122], [195, -275], [60, -400], [-40, -500]] },
    { c: '#2ab0a0', name: 'הר התצפית', side: -1, pts: [[204, -122], [218, -300], [282, -480], [322, -596]] },
    { c: '#e8e8e8', name: 'המעיין החם', side: 1, pts: [[218, -300], [380, -385], [462, -428]] },
    { c: '#3a5ad0', name: 'הבאר', side: 1, pts: [[200, 122], [215, 280], [322, 388]] },
    { c: '#7a4a2a', name: 'נחל השיטפונות', side: -1, pts: [[215, 280], [150, 400], [104, 500]] },
    { c: '#5a5a5a', name: 'בריכת הבוץ', side: 1, pts: [[330, 392], [430, 352], [490, 332]] },
    { c: '#b08a50', name: 'אתר המאובנים', side: -1, pts: [[60, -400], [-150, -392], [-286, -382]] },
    { c: '#2e8b57', name: 'מטע התמרים', side: 1, pts: [[150, 400], [-50, 382], [-236, 366]] },
    { c: '#ff7043', name: 'קשת הסלע', side: -1, pts: [[334, 400], [384, 530], [414, 610]] }];
  const KIND = ['rock', 'tree', 'rock', 'rock', 'sign'], rocks = [], trees = [], signs = [];
  TR.forEach(tr => {
    tr.m = []; let left = 14 + r4r(0, 8);
    for (let i = 0; i < tr.pts.length - 1; i++) {
      const a = tr.pts[i], b = tr.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; let d = left;
      for (; d < L; d += r4r(27, 38)) { const off = tr.side * r4r(1.8, 3.2), q = { x: a[0] + dx * d - dz * off, z: a[1] + dz * d + dx * off, dx, dz, yaw: Math.atan2(dx, dz) + r4r(-0.3, 0.3), tr }; if (!solids.some(o => Math.hypot(o.x - q.x, o.z - q.z) < o.r + 1)) tr.m.push(q); }
      left = d - L;
    }
    tr.m.forEach((q, i) => { q.kind = i === tr.m.length - 1 ? 'sign' : KIND[(i + TR.indexOf(tr)) % KIND.length]; (q.kind === 'rock' ? rocks : q.kind === 'tree' ? trees : signs).push(q); });
  });
  const o = new THREE.Object3D(), put = (im, k, x, y, z, ry, sx = 1, sy = 1, sz = 1, rx = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); o.scale.set(sx, sy, sz); o.updateMatrix(); im.setMatrixAt(k, o.matrix); };
  // rocks: three shapes, each stretched its own way
  rockGeos.forEach(g => g.computeBoundingBox());
  const ray = new THREE.Raycaster(), rayM = new THREE.Mesh(rockGeos[0], new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const rIM = rockGeos.map((g, gi) => new THREE.InstancedMesh(g, rockMat, rocks.filter((q, i) => i % 3 === gi).length)), rN = [0, 0, 0];
  rocks.forEach((q, i) => {
    const gi = i % 3, bb = rockGeos[gi].boundingBox, W = r4r(0.85, 1.5), Hh = r4r(0.6, 1.05), Dp = r4r(0.5, 0.9), sx = W / (bb.max.x - bb.min.x), sy = Hh / (bb.max.y - bb.min.y), sz = Dp / (bb.max.z - bb.min.z), y = Hm(q.x, q.z) - bb.min.y * sy * 0.72;
    put(rIM[gi], rN[gi]++, q.x, y, q.z, q.yaw, sx, sy, sz); solids.push({ x: q.x, z: q.z, r: Math.max(W, Dp) * 0.5 });
    // where exactly is the rock's face? shoot rays at it, so the paint sits on the stone and is never buried in it
    const cy = (bb.max.y + bb.min.y) / 2 * sy + Hh * 0.08, face = sd => { let best = 0; for (const [ux, uy] of [[0, 0], [-0.17, 0.12], [0.17, 0.12], [-0.17, -0.12], [0.17, -0.12]]) { rayM.geometry = rockGeos[gi]; rayM.scale.set(sx, sy, sz); rayM.updateMatrixWorld(true); ray.set(_r3a.set(ux, cy + uy, sd * 9), _r3b.set(0, 0, -sd)); const h = ray.intersectObject(rayM)[0]; if (h) best = Math.max(best, h.point.z * sd); } return best + 0.012; };
    q.my = y + cy; q.zf = face(1); q.zb = face(-1);
  });
  rIM.forEach(m => { m.castShadow = m.receiveShadow = true; scene.add(m); });
  // trees: a small acacia with the mark painted round its trunk
  const tr2 = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.2, 1, 8), lam(0x6a4a30), trees.length), cp2 = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 5), lam(0x5d7a3c, { flatShading: true }), trees.length * 2);
  trees.forEach((q, i) => {
    const h = r4r(2.4, 3.3), y = Hm(q.x, q.z); q.h = h; put(tr2, i, q.x, y + h / 2 - 0.1, q.z, q.yaw, 1, h, 1);
    put(cp2, i * 2, q.x, y + h + 0.1, q.z, 0, 2.2, 0.4, 2.2); put(cp2, i * 2 + 1, q.x + r4r(-0.8, 0.8), y + h + 0.45, q.z + r4r(-0.8, 0.8), 0, 1.3, 0.32, 1.3); solids.push({ x: q.x, z: q.z, r: 0.3 });
  });
  tr2.castShadow = cp2.castShadow = true; scene.add(tr2, cp2);
  // signs: a post with a small board that names the place
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.055, 1.5, 6), lam(0x7a5230), signs.length);
  signs.forEach((q, i) => { put(posts, i, q.x, Hm(q.x, q.z) + 0.65, q.z, 0); solids.push({ x: q.x, z: q.z, r: 0.25 }); });
  posts.castShadow = true; scene.add(posts);
  const pg = new THREE.PlaneGeometry(0.4, 0.3), band = new THREE.CylinderGeometry(0.185, 0.195, 0.34, 8, 1, true, -0.62, 1.24), bg = new THREE.PlaneGeometry(0.95, 0.5);
  TR.forEach(tr => {
    const stripe = C.canvasTex(64, (g, s) => { g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, s, s); g.fillStyle = tr.c; g.fillRect(0, 21, s, 22); });
    const mat = lam(0xffffff, { map: stripe }), mr = tr.m.filter(q => q.kind === 'rock'), mt = tr.m.filter(q => q.kind === 'tree'), ms = tr.m.filter(q => q.kind === 'sign');
    const a = new THREE.InstancedMesh(pg, mat, mr.length * 2), b = new THREE.InstancedMesh(band, mat, mt.length * 2), c = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ map: C.canvasTex(256, (g, s) => {
      g.fillStyle = '#7a5230'; g.fillRect(0, 0, s, s); g.fillStyle = '#f4ead0'; g.fillRect(6, 12, s - 12, s - 24); g.fillStyle = '#f6f3ea'; g.fillRect(s - 70, 50, 50, 156); g.fillStyle = tr.c; g.fillRect(s - 70, 102, 50, 52); g.strokeStyle = '#3a2a1a'; g.lineWidth = 3; g.strokeRect(s - 70, 50, 50, 156);
      g.fillStyle = '#3a2a1a'; g.font = '800 30px sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.translate(s - 82, s / 2); g.scale(1, 1.9); g.fillText(tr.name, 0, 0, 160); }) }), ms.length * 2);
    mr.forEach((q, i) => [1, -1].forEach((sd, j) => { const zz = sd > 0 ? q.zf : -q.zb; put(a, i * 2 + j, q.x + Math.sin(q.yaw) * zz, q.my, q.z + Math.cos(q.yaw) * zz, sd > 0 ? q.yaw : q.yaw + Math.PI); }));
    mt.forEach((q, i) => [0, 1].forEach(j => put(b, i * 2 + j, q.x, Hm(q.x, q.z) + 1.15, q.z, q.yaw + j * Math.PI)));
    ms.forEach((q, i) => [1, -1].forEach((sd, j) => { const yaw = Math.atan2(q.dx, q.dz); put(c, i * 2 + j, q.x + q.dx * sd * 0.06, Hm(q.x, q.z) + 1.2, q.z + q.dz * sd * 0.06, sd > 0 ? yaw : yaw + Math.PI); }));
    scene.add(a, b, c);
  });
  W4.trails = TR;
}


// ---------- the slot canyon ----------
const CANYON = (() => {
  const ss = []; for (let s = -6; s <= CAN.END + CAN.CAPW; s += 0.75) ss.push(s);
  for (const l of CAN.LIPS) ss.push(l - 0.02, l + 0.27); ss.push(CAN.END + 0.01, CAN.END + 1.2); ss.sort((a, b) => a - b);
  const NC = 17, pos = [], col = [], uvs = [], idx = [], idxCap = [], Dm = s => CAN.D(Math.min(s, CAN.END)) * (1 - smooth(CAN.END, CAN.END + 1.2, s)), topAt = s => CAN.floorY(s) + CAN.D(s);
  ss.forEach(s => {
    const c = CAN.at(s), D = Dm(s), wf = CAN.wf(Math.min(s, CAN.END)), wt = wf + (0.6 + 0.05 * D) * smooth(0, 3, D), fy = topAt(Math.min(s, CAN.LEN)) - D;
    for (let k = 0; k < NC; k++) {
      const side = k < 8 ? -1 : k > 8 ? 1 : 0, m = side < 0 ? k : 16 - k, f = (m - 3) / 4; let u = 0, y = fy, kind = 2;
      if (m === 0) { u = CAN.CAPW; kind = 0; } else if (m === 1) { u = 10.5; kind = 0; } else if (m === 2) { u = wt + 3.2; kind = 0; } else if (m === 3) { u = wt; kind = 0; }
      else if (m === 7) u = wf; else if (k !== 8) { u = wt + (wf - wt) * f + (fbm(s * 0.35 + side * 17, f * D * 0.3 + 3, 3) - 0.5) * 0.6 * Math.min(1, D / 2); kind = 1; }
      u *= side; const x = c.x + c.nx * u, z = c.z + c.nz * u;
      if (kind < 2) { const top = C.H(x, z, true) + 0.1; y = kind ? top + (fy - top) * f : top; }
      pos.push(x, y, z); uvs.push((x + 140) / 280, 1 - (z + 140) / 280);
      const dk = smooth(0, 1.5, D), mix = (r, g, b) => col.push(1 + (r - 1) * dk, 1 + (g - 1) * dk, 1 + (b - 1) * dk);
      if (kind === 0) { if (m === 3) mix(0.9, 0.78, 0.62); else col.push(1, 1, 1); } else if (k === 8) mix(0.92, 0.88, 0.82);
      else if (m === 7) { const q = 0.84 + 0.16 * Math.sin(y * 1.85); mix(0.88 * q, 0.6 * q, 0.42 * q); }
      else { const n1 = fbm(s * 0.3, y * 0.45, 3), q = (0.84 + 0.16 * Math.sin(y * 1.85 + n1 * 5)) * (Math.sin(y * 0.9 + 1.3) > 0.8 ? 0.72 : 1); col.push(0.88 * q, 0.6 * q, 0.42 * q); }
    }
  });
  for (let j = 0; j < ss.length - 1; j++) for (let k = 0; k < NC - 1; k++) { const a = j * NC + k, b = a + 1, c = a + NC, d = c + 1; (k < 3 || k > 12 || k === 7 || k === 8 ? idxCap : idx).push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx.concat(idxCap)); g.addGroup(0, idx.length, 0); g.addGroup(idx.length, idxCap.length, 1); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, [rockLM, EAST.mat]); mesh.receiveShadow = true; scene.add(mesh);
  const steel = M2(0xb8bcc4, 0.35, { metalness: 0.8 }), wm = new THREE.MeshStandardMaterial({ color: 0x2a8c8c, transparent: true, opacity: 0.8, roughness: 0.1, metalness: 0.3, emissive: 0x0a3a44, emissiveIntensity: 0.5 });
  const lips = CAN.LIPS.map((l, i) => {
    const a = CAN.at(l - 0.55), b = CAN.at(l + 0.42), top = CAN.floorY(l - 0.55), bot = CAN.floorY(l + 1.2);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 6, 14), steel); ring.position.set(a.x, top + 0.09, a.z); scene.add(ring);
    const rope = mkLine(ropeMats[1]); setLine(rope, a.x, top + 0.09, a.z, b.x, bot + 0.1, b.z);
    if (i < 2) { const c = CAN.at(l + 2.3), w = new THREE.Mesh(new THREE.CircleGeometry(Math.min(1.7, CAN.wf(l + 2.3) - 0.1), 20), wm); w.rotation.x = -Math.PI / 2; w.position.set(c.x, bot + 0.07, c.z); scene.add(w); }
    return { l, ax: a.x, ay: top + 0.09, az: a.z, top, bot, pool: i < 2 };
  });
  sign4(canIn.x + CAN.at(0).nx * 4.5, canIn.z + CAN.at(0).nz * 4.5, Math.atan2(-CAN.at(0).tx, -CAN.at(0).tz), 1.1, 1.0, (c, s) => { c.font = '800 78px sans-serif'; c.fillText('נחל קניוני', s / 2, 150); c.font = '600 46px sans-serif'; c.fillText('שלושה מפלים יבשים', s / 2, 250); c.fillText('יורדים רק עם חבל,', s / 2, 340); c.fillText('רתמה וקסדה', s / 2, 400); });
  return { lips, line: mkLine(ropeMats[1]), topAt };
})();
CANYON.line.visible = false;
const CN = { s: 0, u: 0, seg: 0, st: '', y: 0, v: 0, ph: 0, tap: 0, mv: 0, dir: 1, tokT: 0 };
const cnMax = () => CN.seg < 3 ? CAN.LIPS[CN.seg] - 0.45 : CAN.END - 2.5, cnMin = () => CN.seg ? CAN.LIPS[CN.seg - 1] + 0.9 : -1.2;
function canPlace() { const p = player.position, c = CAN.at(CN.s); p.x = c.x + c.nx * CN.u; p.z = c.z + c.nz * CN.u; p.y = baseY = CAN.floorY(CN.s); }
function canEnter() {
  const q = CAN.near(player.position.x, player.position.z); busy = true; goal = null; kidLook(false); special = canMode; CN.seg = 0; CN.st = 'walk'; CN.s = Math.max(0.3, q.s); CN.u = clamp(q.u, -1.2, 1.2); CN.dir = 1; CN.mv = 0;
  cliffGear(true); snd('zip'); canPlace(); star('canyonin'); updateLegend();
  say('נכנסים לנחל הקניוני!', 'קסדה ורתמה עליכם. הולכים עד המפל, ושם משתלשלים בחבל');
}
function canLeave(sOut) {
  const p = player.position, c = CAN.at(sOut), kid = kidMeshes[cur]; special = null; busy = false; CN.st = ''; cliffGear(false); kid.rotation.x = 0; CANYON.line.visible = false;
  p.x = c.x; p.z = c.z; p.y = baseY = Hm(p.x, p.z); player.rotation.y = Math.atan2(-c.tx, -c.tz); snapCam(); updateLegend();
}
function canRap() {
  if (CN.st !== 'walk' || CN.seg > 2) return; const L = CANYON.lips[CN.seg], s0 = CN.s, u0 = CN.u, c = CAN.at(L.l), y0 = player.rotation.y, yUp = Math.atan2(-c.tx, -c.tz), da = wrapA(yUp - y0); CN.st = 'rapgo'; snd('zip'); updateLegend();
  tween(0.9, k => { CN.s = s0 + (L.l - 0.3 - s0) * k; CN.u = u0 * (1 - k); canPlace(); player.rotation.y = y0 + da * k; }, () => {
    CN.st = 'rap'; CN.y = L.top; CN.v = 0; CN.ph = 0; CANYON.line.visible = true; updateLegend();
    say(['המפל הראשון!', 'המפל השני, הגבוה ביותר!', 'המפל האחרון!'][CN.seg], C.LITE ? 'החזיקו את הכפתור הכתום כדי לגלוש בחבל. הרגליים דוחפות מהסלע' : 'החזיקו את החץ למטה כדי לגלוש בחבל. הרגליים דוחפות מהסלע');
  });
}
function canLand() {
  const L = CANYON.lips[CN.seg], p = player.position, kid = kidMeshes[cur]; kid.rotation.x = 0; CANYON.line.visible = false; CN.seg++; CN.st = 'walk'; CN.s = L.l + 1.3; CN.u = 0; CN.dir = 1; canPlace();
  { const c = CAN.at(CN.s); player.rotation.y = Math.atan2(c.tx, c.tz); } hop = 1; snd('tok'); updateLegend();
  if (L.pool) { snd('splash'); splashAt(p.x, p.y + 0.1, p.z, 9); }
  if (CN.seg === 3) { star('canyon', 3); snd('ok'); say('ירדתם את כל המפלים!', 'שלושה מפלים בחבל, כמו מטיילים אמיתיים. בסוף הנחל יש שביל שעולה החוצה'); }
  else say(L.pool ? 'נחתתם בגב קטן!' : 'נחתתם!', 'ממשיכים ללכת בתוך הקניון עד המפל הבא');
}
function canOut() { busy = false; fade(() => { canLeave(-3); }, () => { famCheer(); say('יצאתם מהנחל הקניוני!', 'השביל החזיר אתכם לכניסה. אפשר לרדת שוב'); }); }
const canMode = { name: 'canyon', sight: () => null,
  get sug() { return CN.st === 'rap' || CN.st === 'rapgo' ? quietSug('משתלשלים במפל!', C.LITE ? 'החזיקו את הכפתור הכתום כדי לגלוש בחבל' : 'החזיקו את החץ למטה כדי לגלוש בחבל') : CN.seg === 3 ? quietSug('בתחתית הנחל הקניוני', 'לכו עד הסוף. שם יש שביל שעולה החוצה') : quietSug('בנחל הקניוני', 'לכו בין הקירות עד המפל, ושם משתלשלים בחבל'); },
  tick(dt, t, p, kid) {
    const sc = KIDS[cur].scale, kx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + (panel ? 0 : joy.x), kz = (keys.u ? 1 : 0) - (keys.d ? 1 : 0) + (panel ? 0 : joy.z);
    CN.tap = Math.max(0, CN.tap - dt);
    if (CN.st === 'walk') {
      player.rotation.y -= kx * 2.3 * dt; let mv = 0;
      if (kz) {
        const yaw = player.rotation.y, st = 2.8 * (kz < 0 ? -0.55 : 1) * dt, q = CAN.near(p.x + Math.sin(yaw) * st, p.z + Math.cos(yaw) * st), s0 = CN.s, u0 = CN.u;
        CN.s = clamp(q.s, cnMin(), cnMax()); const w = Math.max(0.1, CAN.wf(CN.s) - 0.35); CN.u = clamp(q.u, -w, w); mv = Math.min(1, Math.hypot(CN.s - s0, CN.u - u0) / Math.abs(st));
        const c = CAN.at(CN.s), fw = Math.sin(yaw) * c.tx + Math.cos(yaw) * c.tz; CN.dir += ((fw * kz >= 0 ? 1 : -1) - CN.dir) * Math.min(1, dt * 2);
        if (CN.seg === 0 && q.s < -0.9) { canLeave(-2.4); hint('יצאתם מהנחל הקניוני', 3); return; }
        if (CN.seg < 3 && CN.s > cnMax() - 0.05 && !W4.said['lip' + CN.seg]) { W4.said['lip' + CN.seg] = 1; hint('מפל! מכאן יורדים רק בחבל', 4); updateLegend(); }
      }
      CN.mv += (mv - CN.mv) * Math.min(1, dt * 10); CN.ph += dt * 11 * CN.mv; canPlace(); p.y += Math.abs(Math.sin(CN.ph)) * 0.03 * CN.mv + Math.sin(hop * Math.PI) * 0.28; kid.rotation.x = 0;
    } else if (CN.st === 'rap') {
      const L = CANYON.lips[CN.seg], go = (kz < 0 || keys.space || CN.tap > 0) ? 1 : 0;
      CN.v += (go * 3.3 - CN.v) * Math.min(1, dt * 5); CN.y -= CN.v * dt; CN.ph += CN.v * dt * 1.5;
      const bounce = Math.abs(Math.sin(CN.ph)) * 0.5 * Math.min(1, CN.v / 2), c = CAN.at(L.l + 0.45 + bounce);
      p.set(c.x, CN.y, c.z); baseY = p.y; kid.rotation.x = -0.72; player.rotation.y = Math.atan2(-c.tx, -c.tz);
      setLine(CANYON.line, L.ax, L.ay, L.az, p.x - c.tx * 0.05, p.y + 0.47 * sc, p.z - c.tz * 0.05);
      if (CN.v > 1 && (CN.tokT -= dt) <= 0) { CN.tokT = 0.65; snd('zip'); }
      if (CN.y <= L.bot + 0.05) canLand();
    }
  },
  pose(u, t) {
    const a = Math.sin(CN.ph);
    if (CN.st === 'rap') { u.arms[0].rotation.x = u.arms[1].rotation.x = -1.15; u.legs[0].rotation.x = u.legs[1].rotation.x = -0.95 + Math.abs(a) * 0.35 * Math.min(1, CN.v / 2); }
    else { u.legs[0].rotation.x = a * 0.75 * CN.mv; u.legs[1].rotation.x = -a * 0.75 * CN.mv; u.arms[0].rotation.x = -a * 0.6 * CN.mv; u.arms[1].rotation.x = a * 0.6 * CN.mv; }
  },
  cam(dt, p) {
    const k = Math.min(1, dt * 3);
    if (CN.st === 'rap') { const L = CANYON.lips[CN.seg], c = CAN.at(L.l + 6.5); _r3a.set(c.x, Math.max(L.bot + 1.4, p.y - 0.6), c.z); camera.position.lerp(_r3a, k); _r3a.set(p.x, p.y + 0.8, p.z); controls.target.lerp(_r3a, Math.min(1, dt * 6)); return; }
    const cs = clamp(CN.s - 5.4 * CN.dir, -5, CAN.END - 1), c = CAN.at(cs); _r3a.set(c.x, Math.max(CAN.floorY(clamp(cs, 0, CAN.END - 1)), p.y) + 2.7, c.z); camera.position.lerp(_r3a, k);
    _r3a.set(p.x, p.y + 0.8, p.z); controls.target.lerp(_r3a, Math.min(1, dt * 6));
  },
  actions: () => CN.st === 'rap' ? [{ ic: '⬇️', text: 'לגלוש למטה', run: () => { CN.tap = 0.6; } }]
    : CN.st !== 'walk' ? [] : CN.seg < 3 && CN.s > cnMax() - 2.2 ? [{ ic: '🧗', text: 'להשתלשל במפל', run: canRap }]
    : CN.seg === 3 && CN.s > CAN.END - 9 ? [{ ic: '🥾', text: 'לעלות בשביל החוצה', run: canOut }] : [] };

// ---------- the dunes and the sandboard ----------
const BOARD = (() => {
  const { x, z } = P4.rack, y = Hm(x, z), wood = M2(0x7a5230), g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
  g.add(cyl(V(-1.1, -0.2, 0), V(-1.1, 1.15, 0), 0.05, wood), cyl(V(1.1, -0.2, 0), V(1.1, 1.15, 0), 0.05, wood), cyl(V(-1.2, 1.05, 0), V(1.2, 1.05, 0), 0.04, wood));
  const geo = new THREE.BoxGeometry(0.36, 0.04, 1.3), cols = [0xe8482a, 0x2a9ad0, 0xf2c22a];
  cols.forEach((c, i) => { const b = new THREE.Mesh(geo, M2(c, 0.6)); b.position.set(-0.7 + i * 0.7, 0.62, 0.2); b.rotation.x = -1.2; b.castShadow = true; g.add(b); });
  const mine = new THREE.Mesh(geo, M2(0xe8482a, 0.6)); mine.castShadow = true; mine.visible = false; mine.scale.setScalar(0.72); mine.rotation.order = 'YXZ'; scene.add(mine);
  solids.push({ x, z, r: 1.3 });
  sign4(x + 2.6, z - 1, -Math.PI / 2, 1.0, 0.8, (c, s) => { c.font = '800 80px sans-serif'; c.fillText('מגלשות חול', s / 2, 190); c.font = '600 48px sans-serif'; c.fillText('קחו מגלשה, טפסו', s / 2, 300); c.fillText('לראש הדיונה והתגלשו', s / 2, 364); });
  return { mine, yaw: 0, v: 0, t: 0, dist: 0, pt: 0, top: 0 };
})();
const slope4 = p => { const gx = (Hm(p.x + 1.5, p.z) - Hm(p.x - 1.5, p.z)) / 3, gz = (Hm(p.x, p.z + 1.5) - Hm(p.x, p.z - 1.5)) / 3; return { gx, gz, m: Math.hypot(gx, gz) }; };
function boardStart() {
  const p = player.position, g = slope4(p); busy = true; goal = null; special = boardMode; BOARD.yaw = Math.atan2(-g.gx, -g.gz); BOARD.v = 2.2; BOARD.t = 0; BOARD.dist = 0; BOARD.top = 0; snd('hiss'); star('dunego'); updateLegend();
  say('מתגלשים!', C.LITE ? "הג'ויסטיק ימינה ושמאלה כדי לפנות" : 'חץ ימינה ושמאלה כדי לפנות. חץ למטה בולם');
}
function boardEnd() {
  const kid = kidMeshes[cur], long = BOARD.dist > 70; special = null; busy = false; kid.rotation.x = 0; kid.rotation.z = 0; player.rotation.y = BOARD.yaw; hop = 1; snd('tok'); star('dune', 2); if (long) star('dunelong', 2); if (long) famCheer(); snapCam(); updateLegend();
  if (long) say('גלישת ענק!', 'ירדתם את כל הדיונה. מטפסים שוב למעלה ומתגלשים שוב'); else say('איזו גלישה!', 'ככל שמטפסים גבוה יותר, הגלישה ארוכה ומהירה יותר');
}
const boardMode = { name: 'board', sight: () => null, sug: quietSug('מתגלשים במורד הדיונה!', C.LITE ? "הג'ויסטיק ימינה ושמאלה כדי לפנות" : 'חץ ימינה ושמאלה כדי לפנות. חץ למטה בולם'),
  tick(dt, t, p, kid) {
    const B = BOARD, kx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + (panel ? 0 : joy.x), kz = (keys.u ? 1 : 0) - (keys.d ? 1 : 0) + (panel ? 0 : joy.z), g = slope4(p);
    if (kx) B.yaw -= kx * 1.5 * dt; else if (g.m > 0.05) B.yaw += wrapA(Math.atan2(-g.gx, -g.gz) - B.yaw) * Math.min(1, dt * 0.9);
    const fx = Math.sin(B.yaw), fz = Math.cos(B.yaw), down = -(g.gx * fx + g.gz * fz);
    B.v = clamp(B.v + (9.5 * down - 0.2 * B.v - 0.55 - (kz < 0 ? 7 : 0)) * dt, 0, 20); B.t += dt; B.dist += B.v * dt; B.top = Math.max(B.top, B.v);
    p.x += fx * B.v * dt; p.z += fz * B.v * dt; keepIn(p); p.y = baseY = Hm(p.x, p.z) + 0.07;
    player.rotation.y = B.yaw + 1.15; kid.rotation.x = 0.12; kid.rotation.z = -0.1 - kx * 0.25;
    B.mine.position.set(p.x, p.y - 0.03, p.z); B.mine.rotation.set(-Math.atan(-down), B.yaw, 0);
    if (B.v > 3 && (B.pt -= dt) <= 0) { B.pt = 0.11; puff(p.x - fx * 0.6, p.y + 0.08, p.z - fz * 0.6, 2); }
    if ((B.t > 1.2 && B.v < 0.7) || C.duneK(p.x, p.z) <= 0.01) boardEnd();
  },
  pose(u, t) { u.legs[0].rotation.x = 0.45; u.legs[1].rotation.x = -0.45; u.arms[0].rotation.x = -1.2 + Math.sin(t * 3) * 0.1; u.arms[1].rotation.x = 0.9; },
  cam(dt, p) { const fx = Math.sin(BOARD.yaw), fz = Math.cos(BOARD.yaw), k = Math.min(1, dt * 3.5); _r3a.set(p.x - fx * 7.2, p.y + 3.6, p.z - fz * 7.2); camera.position.lerp(_r3a, k); _r3a.set(p.x + fx * 1.5, p.y + 0.6, p.z + fz * 1.5); controls.target.lerp(_r3a, Math.min(1, dt * 7)); },
  actions: () => [{ ic: '✋', text: 'לעצור', run: () => { BOARD.v = 0; BOARD.t = 2; } }] };
spots.push(c => !c && !riding && near2(P4.rack.x, P4.rack.z, 3) && (W4.board
  ? { ic: '↩️', text: 'להחזיר את המגלשה', at: { x: P4.rack.x, y: Hm(P4.rack.x, P4.rack.z) + 1, z: P4.rack.z }, run: () => { W4.board = false; BOARD.mine.visible = false; snd('tok'); hint('החזרתם את המגלשה למתקן', 3); updateLegend(); } }
  : { ic: '🏂', text: 'לקחת מגלשת חול', first: true, at: { x: P4.rack.x, y: Hm(P4.rack.x, P4.rack.z) + 1, z: P4.rack.z }, run: () => { W4.board = true; BOARD.mine.visible = true; snd('pop'); star('boardtake'); updateLegend(); say('לקחתם מגלשת חול!', 'טפסו איתה לראש דיונה גבוהה. משם מתגלשים למטה'); } }));
spots.push(c => W4.board && !riding && !onTree && C.duneK(player.position.x, player.position.z) > 0.12 && slope4(player.position).m > 0.16 && { ic: '🏂', text: 'להתגלש במורד הדיונה', first: true, at: { x: player.position.x, y: player.position.y + 1, z: player.position.z }, run: boardStart });

// ---------- the Dead Sea ----------
{ // salt lumps along the water line
  const n = C.LITE ? 40 : 90, m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.3, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, emissive: 0x9aa0a8, emissiveIntensity: 0.45, flatShading: true }), n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const z = r4r(-128, 128); let x = EAST.SHORE - 15; while (x < EAST.XMAX && Hm(x, z) > EAST.SEA + 0.12) x += 0.6; x += r4r(-2.5, 7); const s = r4r(0.5, 1.6); o.position.set(x, Math.max(Hm(x, z), EAST.SEA - 0.25) + 0.05, z); o.rotation.set(r4r(0, 3), r4r(0, 3), 0); o.scale.set(s, s * r4r(0.5, 1.1), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
  scene.add(m);
  sign4(P4.shore.x - 9, -3, -Math.PI / 2, 1.2, 0.9, (c, s) => { c.font = '800 84px sans-serif'; c.fillText('ים המלח', s / 2, 170); c.font = '600 46px sans-serif'; c.fillText('המקום הנמוך בעולם', s / 2, 268); c.fillText('צפים על הגב.', s / 2, 344); c.fillText('לא מכניסים את הראש למים', s / 2, 404); });
}
function floatStart() {
  busy = true; goal = null; special = floatMode; kidLook(true); snd('splash'); splashAt(player.position.x, EAST.SEA, player.position.z, 8); updateLegend();
  if (!S.done.deadsea) { star('deadsea', 3); famCheer(); say('צפים בים המלח!', 'המים כל כך מלוחים, שאי אפשר לשקוע בהם. זה המקום הנמוך ביותר בעולם'); } else hint('צפים על הגב. המים המלוחים מחזיקים אתכם למעלה', 4);
}
function floatEnd() { const kid = kidMeshes[cur]; special = null; busy = false; kid.rotation.x = 0; baseY = Hm(player.position.x, player.position.z); snd('splash'); hint('יצאתם מהמים. המלח מתייבש לבן על העור', 3.5); updateLegend(); }
const floatMode = { name: 'float', sight: () => null, sug: quietSug('צפים בים המלח', 'שוכבים על הגב ונחים. כדי לצאת, חוזרים אל החוף'),
  tick(dt, t, p, kid) {
    const sc = KIDS[cur].scale, kx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + (panel ? 0 : joy.x), kz = (keys.u ? 1 : 0) - (keys.d ? 1 : 0) + (panel ? 0 : joy.z);
    player.rotation.y -= kx * 1.4 * dt;
    if (kz) {
      const yaw = player.rotation.y, st = 1.35 * (kz < 0 ? -0.6 : 1) * dt, nx = Math.min(EAST.XMAX, p.x + Math.sin(yaw) * st), zw = C.eastZW(nx) - 3, nz = clamp(p.z + Math.cos(yaw) * st, -zw, zw);
      p.x = nx; p.z = nz; if (Hm(nx, nz) > EAST.SEA - 0.36 * sc) { floatEnd(); return; }
    }
    p.y = baseY = EAST.SEA - 0.2 + Math.sin(t * 1.6) * 0.04; kid.rotation.x += (-1.42 - kid.rotation.x) * Math.min(1, dt * 5);
    ripple.material.opacity = 0.5 * (1 - (t * 0.6) % 1); ripple.position.set(p.x - Math.sin(player.rotation.y) * 0.5, EAST.SEA + 0.02, p.z - Math.cos(player.rotation.y) * 0.5); ripple.scale.setScalar(1.5 + ((t * 0.6) % 1) * 3);
  },
  pose(u, t) { u.arms[0].rotation.x = -0.5 + Math.sin(t * 1.4) * 0.25; u.arms[1].rotation.x = -0.5 - Math.sin(t * 1.4) * 0.25; u.legs[0].rotation.x = Math.sin(t * 1.8) * 0.12; u.legs[1].rotation.x = -Math.sin(t * 1.8) * 0.12; },
  cam(dt, p) { const yaw = player.rotation.y, k = Math.min(1, dt * 3); _r3a.set(p.x - Math.sin(yaw) * 5.6, p.y + 4.6, p.z - Math.cos(yaw) * 5.6); camera.position.lerp(_r3a, k); _r3a.set(p.x, p.y + 0.3, p.z); controls.target.lerp(_r3a, Math.min(1, dt * 6)); },
  actions: () => [{ ic: '👋', text: 'לנופף מהמים', run: () => { snd('shout'); famCheer(); hint('איזה כיף לצוף!', 2.5); } }] };
spots.push(c => !c && !riding && !S.done.salt && player.position.x > P4.shore.x - 5 && player.position.x < P4.shore.x + 2 && { ic: '🧂', text: 'לאסוף גביש מלח', at: { x: player.position.x, y: player.position.y + 0.6, z: player.position.z }, run: () => { star('salt'); snd('ok'); say('גביש מלח!', 'כשמי ים המלח מתאדים בשמש, המלח נשאר ומתגבש על החוף'); updateLegend(); } });

// ---------- the Bedouin tent, the hide by the water hole and the old ruin ----------
{
  const { x, z } = P4.tent, y = Hm(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = 0.5; scene.add(g);
  const cloth = new THREE.MeshStandardMaterial({ color: 0x3a2e28, roughness: 1, side: THREE.DoubleSide }), pole = M2(0x6a4a30);
  const roof = new THREE.PlaneGeometry(7.4, 4.6, 6, 4); roof.rotateX(-Math.PI / 2); { const ps = roof.attributes.position; for (let i = 0; i < ps.count; i++) { const px = ps.getX(i), pz = ps.getZ(i); ps.setY(i, 2.25 - Math.abs(pz) * 0.36 - 0.14 * Math.cos(px * 2.55) - 0.1); } roof.computeVertexNormals(); }
  const rf = new THREE.Mesh(roof, cloth); rf.castShadow = true; g.add(rf);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 1.5), cloth); back.position.set(0, 0.72, -2.3); g.add(back);
  for (const px of [-3.6, -1.2, 1.2, 3.6]) { g.add(cyl(V(px, 0, 0), V(px, 2.2, 0), 0.05, pole)); for (const pz of [-2.3, 2.3]) g.add(cyl(V(px, 0, pz), V(px, 1.42, pz), 0.04, pole)); }
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 3), new THREE.MeshBasicMaterial({ map: C.canvasTex(128, (c, s) => { for (let i = 0; i < 16; i++) { c.fillStyle = ['#a8322a', '#2a2a40', '#e8d8b0', '#c8862a'][i % 4]; c.fillRect(0, i * s / 16, s, s / 16); } }) })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.04, -0.3); g.add(rug);
  for (const q of [[-2, -1.4, 0xa8322a], [0, -1.6, 0xc8862a], [2, -1.4, 0x2a5a8a]]) { const cu = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.6), M2(q[2])); cu.position.set(q[0], 0.15, q[1]); g.add(cu); }
  const pit = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.12, 14), M2(0x2a2420)); pit.position.set(1.2, 0.07, 1.2); g.add(pit);
  const saj = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 6, 0, Math.PI * 2, 0, 0.6), M2(0x1c1c1e, 0.5, { metalness: 0.6 })); saj.position.set(1.2, -0.12, 1.2); g.add(saj);
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), M2(0xc8a23a, 0.4, { metalness: 0.7 })); pot.position.set(0.5, 0.2, 1.0); g.add(pot);
  const host = makeKid(adult4(0xf0ece0, 0xf0ece0, 0x2a2420, 0xb8845a, 1.6)); host.position.set(x + 0.2, y, z + 1.6); host.rotation.y = 2.6; scene.add(host); W4.host = host;
  solids.push({ x: host.position.x, z: host.position.z, r: 0.4 }, { x: x - 2.6, z: z - 1.6, r: 1.3 }, { x: x + 2.4, z: z + 0.2, r: 1.3 });
  herd4((C.LITE ? [[-9, 5], [-11, 2], [-7, 8]] : [[-9, 5], [-11, 2], [-7, 8], [-13, 6], [-10, 9], [-6, 4]]).map((q, i) => ({ x: x + q[0], z: z + q[1], yaw: r4r(0, 6), sc: r4r(0.7, 0.95), down: i % 2 === 0, c: [0x2a2420, 0x6a4a30, 0xe8e0d0][i % 3] })), 0x6a4a30, false);
  herd4([{ x: x + 7, z: z - 5, yaw: 1.2, sc: 1.25, c: 0x8a8078 }], 0x8a8078, false);   // the donkey
  spots.push(c => !c && !riding && near2(x, z, 4.6) && { ic: '🫖', text: 'לשתות תה עם המארח', first: true, at: { x: host.position.x, y: y + 1.9, z: host.position.z }, run: () => { snd('eat'); star('bedouin', 2); famCheer(); say('אהלן וסהלן, ברוכים הבאים!', 'במדבר מכבדים כל אורח בתה מתוק ובפיתה חמה מהסאג׳'); updateLegend(); } });
}
{
  const q = EAST.POND, wy = Hm(q.x, q.z) + 0.42, w = new THREE.Mesh(new THREE.CircleGeometry(q.r, 28), new THREE.MeshStandardMaterial({ color: 0x1f7f8c, transparent: true, opacity: 0.82, roughness: 0.1, metalness: 0.3, emissive: 0x0a3a44, emissiveIntensity: 0.5 })); w.rotation.x = -Math.PI / 2; w.position.set(q.x, wy, q.z); scene.add(w);
  herd4([{ x: q.x - 4.6, z: q.z - 1.5, yaw: 1.3, down: true, sc: 1.05 }, { x: q.x - 3.4, z: q.z + 3.6, yaw: 2.3, down: true, sc: 0.9 }, { x: q.x - 6.5, z: q.z + 2, yaw: 1.0, sc: 1.1 }, { x: q.x - 1, z: q.z - 5.2, yaw: 0.2, down: true, sc: 0.75 }], 0xb08a5a, true);
  const { x, z } = P4.hide, y = Hm(x, z), g = new THREE.Group(), pl = new THREE.MeshStandardMaterial({ map: plankTex, color: 0xb89a6a, roughness: 0.95, side: THREE.DoubleSide }); g.position.set(x, y, z); scene.add(g);
  for (const b of [[0, 0.45, 0.9], [0, 1.6, 0.6]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, b[2], 3.4), pl); m.position.set(-0.6, b[1], 0); m.castShadow = true; g.add(m); }
  const rf = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 3.6), pl); rf.position.set(0.25, 1.95, 0); rf.rotation.z = -0.12; rf.castShadow = true; g.add(rf);
  for (const pz of [-1.7, 1.7]) g.add(cyl(V(-0.6, 0, pz), V(-0.6, 1.95, pz), 0.05, pl), cyl(V(1.1, 0, pz), V(1.1, 1.75, pz), 0.05, pl));
  solids.push({ x: x - 0.6, z: z - 1.1, r: 0.6 }, { x: x - 0.6, z, r: 0.6 }, { x: x - 0.6, z: z + 1.1, r: 0.6 });
  spots.push(c => !c && !riding && near2(x + 0.3, z, 2.4) && { ic: '👀', text: 'להציץ מהמסתור', first: true, at: { x: x - 0.6, y: y + 1.3, z }, run: () => { player.rotation.y = -Math.PI / 2; snd('pop'); star('hide', 2); say('יעלים באו לשתות!', 'במסתור יושבים בשקט, כדי שהחיות לא ייבהלו ויברחו'); if (!binoc) toolRun('binoc'); updateLegend(); } });
}
{
  const { x, z } = P4.ruin, o = new THREE.Object3D(), cc = new THREE.Color(), blocks = [], R = 6.2;
  for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283; if (a > 0.4 && a < 1.0) continue; const hN = 1 + Math.floor(r4() * 3.4); for (let k = 0; k < hN; k++) blocks.push([x + Math.cos(a) * R + r4r(-0.1, 0.1), z + Math.sin(a) * R + r4r(-0.1, 0.1), k, -a + r4r(-0.08, 0.08)]); }
  for (let i = 0; i < 12; i++) blocks.push([x + r4r(-10, 10), z + r4r(-10, 10), 0, r4r(0, 6), 1]);
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1.25, 0.55, 0.75), lam(0xffffff, { flatShading: true }), blocks.length);
  blocks.forEach((b, i) => { o.position.set(b[0], Hm(b[0], b[1]) + 0.25 + b[2] * 0.55, b[1]); o.rotation.set(b[4] ? r4r(-0.3, 0.3) : 0, b[3], 0); o.scale.set(1, 1, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, cc.setHex(0xe2cfa6).multiplyScalar(r4r(0.82, 1.05))); if (!b[2]) solids.push({ x: b[0], z: b[1], r: 0.6 }); });
  m.instanceColor.needsUpdate = true; m.castShadow = m.receiveShadow = true; scene.add(m);
  const dig = { x: x - 1.6, z: z + 1.2 }, pile = new THREE.Mesh(rockGeos[0], rockMat); pile.position.set(dig.x, Hm(dig.x, dig.z) + 0.05, dig.z); pile.scale.set(0.5, 0.25, 0.5); scene.add(pile);
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 14), M2(0xd8a83a, 0.3, { metalness: 0.9, emissive: 0x6a4a10, emissiveIntensity: 0.6 })); coin.visible = false; scene.add(coin);
  spots.push(c => !c && !riding && !S.done.ruin && near2(dig.x, dig.z, 2) && { ic: '⛏️', text: 'לחפש בין האבנים', first: true, at: { x: dig.x, y: Hm(dig.x, dig.z) + 0.8, z: dig.z }, run: () => {
    busy = true; snd('tok'); tween(1.4, k => { pile.position.y = Hm(dig.x, dig.z) + 0.05 + Math.abs(Math.sin(k * 9)) * 0.08; }, () => { busy = false; coin.visible = true; coin.position.set(dig.x + 0.5, Hm(dig.x + 0.5, dig.z) + 0.35, dig.z); coin.rotation.x = 1.2; star('ruin', 2); snd('ok'); famCheer(); say('מצאתם מטבע עתיק!', 'לפני אלפיים שנה שמרו מהמצודה הזאת על הדרך אל ים המלח'); updateLegend(); }); } });
}
// ---------- round 5: the desert grows ten times - hills, a crater and a lookout in the north, a wide wadi with flash floods and a well in the south, the long Dead Sea shore, and a quad bike to cross it all ----------
const W5 = { sand: {}, flood: { s: 0, t: 0, cool: 0, front: 0, x0: 0 }, mudT: 0, mudCols: null, well: false, said: {} };
const P5 = { crater: { x: EAST.CRATER.x, z: EAST.CRATER.z }, look: { x: EAST.LOOK.x, z: EAST.LOOK.z }, spring: { x: 470, z: -430 }, well: { x: EAST.WELL.x, z: EAST.WELL.z }, wadi: { x: 104, z: C.wadiZ(104) - 34 }, mud: { x: EAST.MUD.x, z: EAST.MUD.z }, atv: { x: 74, z: -8 } };
const wadiD = (x, z) => z > 360 && z < 720 ? Math.abs(z - C.wadiZ(x)) : 999;
{ // rocks, shrubs and acacias over the new land; more acacias along the wadi
  const free = (x, z, pad = 0) => { if (C.eastEdge(x, z) > -4 || x > P4.shore.x - 8) return false; for (const k in P5) if (Math.hypot(x - P5[k].x, z - P5[k].z) < (k === 'crater' ? 0 : 8) + pad) return false; return wadiD(x, z) > 19 + pad; };
  const pick = (n, ok) => { const out = []; for (let i = 0; i < n * 30 && out.length < n; i++) { const x = r4r(-395, P4.shore.x), z = r4r(150, 795) * (r4() < 0.5 ? -1 : 1); if (ok(x, z)) out.push([x, z]); } return out; };
  const o = new THREE.Object3D(), cc = new THREE.Color();
  const rocks = pick(C.LITE ? 170 : 520, (x, z) => free(x, z)), rk = new THREE.InstancedMesh(rockGeos[0], rockMat, rocks.length);
  rocks.forEach((q, i) => { const s = r4() < 0.14 ? r4r(1.3, 2.8) : r4r(0.3, 0.9); o.position.set(q[0], Hm(q[0], q[1]) + 0.1 * s, q[1]); o.rotation.set(r4r(0, 6), r4r(0, 6), 0); o.scale.set(s, s * r4r(0.6, 1), s * r4r(0.8, 1.2)); o.updateMatrix(); rk.setMatrixAt(i, o.matrix); if (s > 1.2) solids.push({ x: q[0], z: q[1], r: s * 0.75 }); });
  rk.castShadow = rk.receiveShadow = true; scene.add(rk);
  const shrubs = pick(C.LITE ? 200 : 620, (x, z) => free(x, z, -3) && Math.hypot(x - P5.crater.x, z - P5.crater.z) > 104), sh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), lam(0xffffff, { flatShading: true }), shrubs.length);
  shrubs.forEach((q, i) => { const s = r4r(0.5, 1.3); o.position.set(q[0], Hm(q[0], q[1]) + 0.18 * s, q[1]); o.rotation.set(0, r4r(0, 6), 0); o.scale.set(s, s * 0.62, s); o.updateMatrix(); sh.setMatrixAt(i, o.matrix); sh.setColorAt(i, cc.setHex(r4() < 0.3 ? 0x9a9a62 : 0x6f8050).multiplyScalar(r4r(0.8, 1.15))); });
  sh.instanceColor.needsUpdate = true; scene.add(sh);
  const trees = pick(C.LITE ? 40 : 110, (x, z) => free(x, z, 2) && Math.hypot(x - P5.crater.x, z - P5.crater.z) > 110);
  for (let i = 0, n = C.LITE ? 22 : 56; i < n; i++) { const x = r4r(-380, 480), z = C.wadiZ(x) + (r4() < 0.5 ? -1 : 1) * r4r(22, 36); if (C.eastEdge(x, z) < -4) trees.push([x, z]); }   // a line of acacias on both banks
  const tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.2, 1, 6), lam(0x6a4a30), trees.length), cp = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 5), lam(0x5d7a3c, { flatShading: true }), trees.length * 2);
  trees.forEach((q, i) => {
    const h = r4r(2.4, 4.4), s = h / 3, y = Hm(q[0], q[1]); o.rotation.set(0, r4r(0, 6), r4r(-0.12, 0.12)); o.position.set(q[0], y + h / 2 - 0.1, q[1]); o.scale.set(s, h, s); o.updateMatrix(); tr.setMatrixAt(i, o.matrix);
    o.rotation.set(0, 0, 0); o.position.set(q[0], y + h + 0.1, q[1]); o.scale.set(2.3 * s, 0.42 * s, 2.3 * s); o.updateMatrix(); cp.setMatrixAt(i * 2, o.matrix);
    o.position.set(q[0] + r4r(-0.9, 0.9) * s, y + h + 0.45 * s, q[1] + r4r(-0.9, 0.9) * s); o.scale.set(1.4 * s, 0.34 * s, 1.4 * s); o.updateMatrix(); cp.setMatrixAt(i * 2 + 1, o.matrix);
    solids.push({ x: q[0], z: q[1], r: 0.3 });
  });
  tr.castShadow = cp.castShadow = true; scene.add(tr, cp);
  // salt "mushrooms" standing in the shallow water all along the shore
  const nS = C.LITE ? 18 : 46, stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.4, 1, 7), lam(0xf2f0ea), nS), cap = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 5), lam(0xfbfaf6, { flatShading: true }), nS);
  for (let i = 0; i < nS; i++) { const x = P4.shore.x + r4r(3, 16), z = r4r(40, 780) * (i % 2 ? -1 : 1), s = r4r(0.7, 1.5); o.rotation.set(0, r4r(0, 6), 0); o.position.set(x, EAST.SEA - 0.1, z); o.scale.set(s, 1.1, s); o.updateMatrix(); stem.setMatrixAt(i, o.matrix); o.position.set(x, EAST.SEA + 0.5, z); o.scale.set(0.95 * s, 0.26, 0.95 * s); o.updateMatrix(); cap.setMatrixAt(i, o.matrix); }
  scene.add(stem, cap);
}
// signposts where the two new parts begin, and a flag on every place
sign4(202, -118, 0, 1.6, 1.3, (c, s) => { c.font = '800 60px sans-serif'; c.fillText('צפון המדבר', s / 2, 100); c.font = '700 46px sans-serif'; [['#e05a9a', 'מכתש החולות'], ['#2ab0a0', 'הר התצפית'], ['#b8b8b8', 'המעיין החם']].forEach((q, i) => { const y = 200 + i * 78; c.fillStyle = q[0]; c.fillRect(s - 100, y - 36, 44, 44); c.fillStyle = '#3a2a1a'; c.textAlign = 'right'; c.fillText(q[1], s - 122, y); }); });
sign4(202, 118, Math.PI, 1.6, 1.3, (c, s) => { c.font = '800 60px sans-serif'; c.fillText('דרום המדבר', s / 2, 100); c.font = '700 46px sans-serif'; [['#3a5ad0', 'הבאר'], ['#7a4a2a', 'נחל השיטפונות'], ['#5a5a5a', 'בריכת הבוץ']].forEach((q, i) => { const y = 200 + i * 78; c.fillStyle = q[0]; c.fillRect(s - 100, y - 36, 44, 44); c.fillStyle = '#3a2a1a'; c.textAlign = 'right'; c.fillText(q[1], s - 122, y); }); });
flag4(-36, -498, 0xe05a9a, 8); flag4(P5.look.x + 2, P5.look.z + 2, 0x2ab0a0, 6); flag4(P5.spring.x - 4, P5.spring.z + 3, 0xe8e8e8); flag4(P5.well.x - 4, P5.well.z - 3, 0x3a5ad0); flag4(P5.wadi.x + 3, P5.wadi.z - 2, 0x7a4a2a); flag4(P5.mud.x - 11, P5.mud.z + 2, 0x5a5a5a);
{ // the crater of coloured sands: three heaps to fill a bottle from
  const cs = [['red', 0xc8503c, 'אדום', 38, 6], ['yellow', 0xe8c040, 'צהוב', -22, 34], ['purple', 0x9a62c0, 'סגול', -30, -36]];
  cs.forEach(q => {
    const x = P5.crater.x + q[3], z = P5.crater.z + q[4], y = Hm(x, z), m = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.1, 14), lam(q[1])); m.position.set(x, y + 0.5, z); m.castShadow = true; scene.add(m); solids.push({ x, z, r: 1.2 });
    spots.push(c => !c && !riding && !W5.sand[q[0]] && near2(x, z, 3.2) && { ic: '🧪', text: 'למלא חול ' + q[2] + ' בבקבוק', first: true, at: { x, y: y + 1.5, z }, run: () => {
      W5.sand[q[0]] = true; snd('pop'); const n = Object.keys(W5.sand).length;
      if (n === 3) { star('sands'); snd('ok'); famCheer(); say('בקבוק חול צבעוני!', 'שלוש שכבות: אדום, צהוב וסגול. הצבעים באים ממתכות שבסלע'); } else hint('שכבה ' + n + ' מתוך 3. חפשו במכתש עוד ערימות חול בצבע אחר', 4);
    } });
  });
}
{ // the lookout hill: a cairn and a bench on top
  const x = P5.look.x, z = P5.look.z, y = Hm(x, z), st = lam(0xb09a80);
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(rockGeos[i % 3], st), s = 0.62 - i * 0.1; m.position.set(x - 1.6, y + 0.2 + i * 0.36, z - 1); m.scale.set(s, s * 0.55, s); m.rotation.y = i * 1.3; scene.add(m); }
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 0.45), M2(0x7a5230)); bench.position.set(x + 1.2, y + 0.45, z); scene.add(bench, cyl(V(x + 0.5, y, z), V(x + 0.5, y + 0.45, z), 0.05, M2(0x7a5230)), cyl(V(x + 1.9, y, z), V(x + 1.9, y + 0.45, z), 0.05, M2(0x7a5230)));
  solids.push({ x: x - 1.6, z: z - 1, r: 0.7 }, { x: x + 1.2, z, r: 0.8 });
  herd4([{ x: x - 38, z: z + 30, yaw: 0.6, sc: 1.1 }, { x: x - 41, z: z + 33, yaw: 1.9, sc: 0.95, down: true }, { x: x - 36, z: z + 35, yaw: -0.8, sc: 0.75 }], 0xa8845a, true);   // ibexes on the slope
}
{ // the hot spring: a small steaming pool ringed with stones
  const x = P5.spring.x, z = P5.spring.z, y = Hm(x, z);
  const w = new THREE.Mesh(new THREE.CircleGeometry(2.6, 20), new THREE.MeshBasicMaterial({ color: 0x58c0b0, transparent: true, opacity: 0.85 })); w.rotation.x = -Math.PI / 2; w.position.set(x, y + 0.22, z); scene.add(w);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.42, 6, 18), lam(0xcfc6b4, { flatShading: true })); rim.rotation.x = Math.PI / 2; rim.position.set(x, y + 0.12, z); scene.add(rim);
  W5.springAt = { x, y, z };
  spots.push(c => !c && !riding && near2(x, z, 4.6) && { ic: '♨️', text: 'לטבול רגליים במים החמים', first: true, at: { x, y: y + 1.4, z }, run: () => { snd('splash'); star('spring'); say('מעיין חם!', 'המים מתחממים עמוק באדמה ועולים למעלה. נעים לטבול בהם את הרגליים'); } });
}
{ // the well and the trough
  const x = P5.well.x, z = P5.well.z, y = Hm(x, z), st = lam(0xc0b49a, { flatShading: true }), wood = M2(0x6a4a30);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.9, 12, 1, true), st); ring.material.side = THREE.DoubleSide; ring.position.set(x, y + 0.4, z); ring.castShadow = true; scene.add(ring);
  const dark = new THREE.Mesh(new THREE.CircleGeometry(1.08, 12), new THREE.MeshBasicMaterial({ color: 0x1a2a34 })); dark.rotation.x = -Math.PI / 2; dark.position.set(x, y + 0.35, z); scene.add(dark);
  scene.add(cyl(V(x - 1.2, y, z), V(x - 1.2, y + 2.2, z), 0.07, wood), cyl(V(x + 1.2, y, z), V(x + 1.2, y + 2.2, z), 0.07, wood), cyl(V(x - 1.3, y + 2.1, z), V(x + 1.3, y + 2.1, z), 0.06, wood), cyl(V(x, y + 2.1, z), V(x, y + 1.1, z), 0.015, M2(0xd8c8a0)));
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.3, 10), M2(0x8a8a90, 0.5)); bucket.position.set(x, y + 1.0, z); scene.add(bucket); W5.bucket = bucket; W5.bucketY = y + 1.0;
  const tx = x + 4.2, ty = Hm(tx, z + 1), tr = new THREE.Mesh(new THREE.BoxGeometry(3, 0.5, 0.9), st); tr.position.set(tx, ty + 0.25, z + 1); tr.castShadow = true; scene.add(tr);
  const wt = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.65), new THREE.MeshBasicMaterial({ color: 0x4aa0c8 })); wt.rotation.x = -Math.PI / 2; wt.position.set(tx, ty + 0.51, z + 1); wt.visible = false; scene.add(wt); W5.troughW = wt;
  solids.push({ x, z, r: 1.5 }, { x: tx - 0.8, z: z + 1, r: 0.8 }, { x: tx + 0.8, z: z + 1, r: 0.8 });
  herd4([{ x: tx - 0.9, z: z + 2.3, yaw: Math.PI, down: true, c: 0x3a3230 }, { x: tx + 0.3, z: z + 2.4, yaw: Math.PI, down: true, sc: 0.85, c: 0xd8cdb8 }, { x: tx + 1.4, z: z - 0.4, yaw: 0, down: true, c: 0x8a6a4a }, { x: tx + 4, z: z + 3, yaw: -1.2, sc: 0.8 }, { x: tx + 5.5, z: z + 1, yaw: 2.4, sc: 1.5, c: 0x9a9088 }], 0x6a5a4a, false);
  spots.push(c => !c && !riding && near2(x, z, 3.4) && { ic: '🪣', text: W5.well ? 'לשאוב עוד מים מהבאר' : 'לשאוב מים מהבאר אל השוקת', first: true, at: { x, y: y + 2.4, z }, run: () => {
    snd('splash'); W5.bucketT = 2.2; W5.well = true; wt.visible = true; if (!S.done.well) { star('well'); say('מילאתם את השוקת!', 'העיזים והחמור באים לשתות. במדבר, הבאר היא המקום הכי חשוב'); } else hint('עוד דלי מים קרים מהבאר העמוקה', 3);
  } });
}
{ // the mud pool by the sea
  const x = P5.mud.x, z = P5.mud.z, y = Hm(x, z), m = new THREE.Mesh(new THREE.CircleGeometry(EAST.MUD.r * 0.62, 22), lam(0x3a302a)); m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.2, z); scene.add(m);
  spots.push(c => !c && !riding && !W5.mudT && near2(x, z, 6.5) && { ic: '🖐️', text: 'להתמרח בבוץ של ים המלח', first: true, at: { x, y: y + 1.4, z }, run: () => {
    const cols = []; kidMeshes[cur].traverse(o => { if (o.isMesh && o.material && o.material.color && !cols.some(q => q[0] === o.material)) cols.push([o.material, o.material.color.getHex()]); });
    cols.forEach(q => q[0].color.lerp(new THREE.Color(0x3a302a), 0.72)); W5.mudCols = cols; W5.mudT = 90; snd('splash'); hop = 1; star('mud'); say('מרוחים בבוץ!', 'הבוץ השחור של ים המלח מלא במינרלים. נכנסים לים כדי לשטוף אותו');
  } });
}
function mudOff() { if (W5.mudCols) W5.mudCols.forEach(q => q[0].color.setHex(q[1])); W5.mudCols = null; W5.mudT = 0; }
// the flash flood: brown water that comes rushing down the dry wadi
const FLOODW = (() => {
  const xs = []; for (let x = -410; x <= P4.shore.x + 6; x += 8) xs.push(x);
  const pos = new Float32Array(xs.length * 6), idx = []; xs.forEach((x, i) => { const z = C.wadiZ(x); pos.set([x, 0, z - 23, x, 0, z + 23], i * 6); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xa5855c, transparent: true, opacity: 0.94 })); m.visible = false; m.frustumCulled = false; scene.add(m); m.userData.x0 = xs[0]; return m;
})();
function floodTick(dt, t, p) {
  const F = W5.flood, d = wadiD(p.x, p.z); F.cool = Math.max(0, F.cool - dt);
  if (F.s === 0) { if (d < 55 && !F.cool && started && !panel) { F.s = 1; F.t = 9; F.x0 = Math.max(-410, p.x - 190); snd('grunt'); say('שיטפון מתקרב!', 'שומעים רעם מרחוק. יוצאים מהר מערוץ הנחל ועולים אל הגדה'); } return; }
  F.t -= dt;
  if (F.s === 1) { if (F.t <= 0) { F.s = 2; F.t = 42; F.front = F.x0; FLOODW.visible = true; FLOODW.position.y = -0.75; snd('hiss'); } else if (Math.floor(F.t * 0.5) !== Math.floor((F.t + dt) * 0.5)) snd('grunt'); return; }
  if (F.s === 2) {
    F.front += 30 * dt; const i0 = Math.max(0, Math.floor((F.x0 - FLOODW.userData.x0) / 8)), n = Math.max(0, Math.floor((F.front - F.x0) / 8)); FLOODW.geometry.setDrawRange(i0 * 6, n * 6); FLOODW.position.y = -0.75 + Math.sin(t * 2.2) * 0.05;
    if (Math.floor(F.t / 3) !== Math.floor((F.t + dt) / 3) && d < 120) snd('hiss');
    if (d < 16 && p.x < F.front) { const sg = p.z < C.wadiZ(p.x) ? -1 : 1; p.z += sg * 7 * dt; p.x += 2.5 * dt; if (!W5.said.swept) { W5.said.swept = true; say('המים דוחפים אתכם אל הגדה!', 'בשיטפון לא נשארים בנחל. מסתכלים עליו רק מלמעלה, מהגדה'); } }
    else if (d < 90 && p.x < F.front && !S.done.flood) { star('flood'); snd('ok'); say('שיטפון במדבר!', 'גשם שירד רחוק בהרים זורם עכשיו בנחל היבש. עוד מעט המים ייעלמו'); }
    if (F.t <= 0) { F.s = 3; F.t = 7; } return;
  }
  FLOODW.position.y -= 0.14 * dt; if (F.t <= 0) { F.s = 0; F.cool = 200; FLOODW.visible = false; W5.said.swept = false; }
}
// the quad bike: fast enough to cross the whole desert
const ATV = (() => {
  const g = new THREE.Group(), red = M2(0xd0382c, 0.5), dark = M2(0x2a2a2e, 0.8), tyre = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 12); tyre.rotateZ(Math.PI / 2);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 1.5), red); body.position.y = 0.58; const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.7), dark); seat.position.set(0, 0.82, -0.25);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.5), red); nose.position.set(0, 0.74, 0.62); const rack = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.4), dark); rack.position.set(0, 0.74, -0.72);
  const bar = cyl(V(-0.42, 1.08, 0.36), V(0.42, 1.08, 0.36), 0.03, dark), post = cyl(V(0, 0.7, 0.5), V(0, 1.08, 0.36), 0.035, dark), lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff2c0 })); lamp.position.set(0, 0.82, 0.9);
  g.add(body, seat, nose, rack, bar, post, lamp); g.userData.wheels = [[-0.5, 0.56], [0.5, 0.56], [-0.5, -0.56], [0.5, -0.56]].map(q => { const w = new THREE.Mesh(tyre, dark); w.position.set(q[0], 0.34, q[1]); g.add(w); return w; });
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g);
  const A = { g, x: P5.atv.x, z: P5.atv.z, yaw: Math.PI / 2, v: 0, pt: 0, st: 0, dist: 0 }; g.position.set(A.x, Hm(A.x, A.z), A.z); g.rotation.y = A.yaw; return A;
})();
function atvStart() {
  const p = player.position; busy = true; goal = null; special = atvMode; ATV.v = 0; ATV.dist = 0; p.x = ATV.x; p.z = ATV.z; player.rotation.y = ATV.yaw; snd('grunt'); star('atv'); snapCam(); updateLegend();
  say('על הטרקטורון!', C.LITE ? "הג'ויסטיק קדימה כדי לנסוע, ולצדדים כדי לפנות" : 'חץ למעלה כדי לנסוע, חץ למטה כדי לבלום. חצים לצדדים כדי לפנות');
}
function atvEnd() {
  const kid = kidMeshes[cur], p = player.position, yaw = ATV.yaw; special = null; busy = false; ATV.v = 0; kid.rotation.x = 0; p.x += Math.cos(yaw) * 1.3; p.z -= Math.sin(yaw) * 1.3; keepIn(p); baseY = Hm(p.x, p.z); hop = 1; snd('tok'); snapCam(); updateLegend();
  if (ATV.dist > 800 && !S.done.atvfar) { star('atvfar'); say('נסיעה ארוכה!', 'חציתם חלק גדול מהמדבר. הטרקטורון מחכה לכם כאן'); }
}
const atvMode = { name: 'atv', sight: () => null, sug: quietSug('נוסעים בטרקטורון!', C.LITE ? "הג'ויסטיק קדימה כדי לנסוע, ולצדדים כדי לפנות" : 'חץ למעלה כדי לנסוע, חץ למטה כדי לבלום. חצים לצדדים כדי לפנות'),
  tick(dt, t, p, kid) {
    const A = ATV, kx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + (panel ? 0 : joy.x), kz = (keys.u ? 1 : 0) - (keys.d ? 1 : 0) + (panel ? 0 : joy.z);
    const fx0 = Math.sin(A.yaw), fz0 = Math.cos(A.yaw), up = (Hm(p.x + fx0 * 1.2, p.z + fz0 * 1.2) - Hm(p.x - fx0 * 1.2, p.z - fz0 * 1.2)) / 2.4;
    A.v = clamp(A.v + (kz > 0 ? 4.5 : kz < 0 ? (A.v > 0.5 ? -14 : -4) : -Math.sign(A.v) * Math.min(Math.abs(A.v) / dt, 3.5)) * dt - up * 10 * dt - 0.012 * A.v * Math.abs(A.v) * dt, -3, 11);   // about 40 km/h at most
    A.yaw -= kx * 1.7 * dt * clamp(A.v / 4, -1, 1); const fx = Math.sin(A.yaw), fz = Math.cos(A.yaw), ox = p.x, oz = p.z;
    p.x += fx * A.v * dt; p.z += fz * A.v * dt; keepIn(p); floodTick0(p);
    for (const o of solids) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), R = o.r + 0.75; if (d < R && d > 0.01) { p.x = o.x + dx / d * R; p.z = o.z + dz / d * R; if (A.v > 6) { snd('tok'); A.v *= 0.6; } } }   // it slides around rocks and trees
    if (Hm(p.x, p.z) < EAST.SEA + 0.25) { p.x = ox; p.z = oz; A.v *= -0.2; }
    A.dist += Math.hypot(p.x - ox, p.z - oz); A.x = p.x; A.z = p.z; const y = Hm(p.x, p.z); p.y = baseY = y + 0.42;
    player.rotation.y = A.yaw; kid.rotation.x = 0; A.g.position.set(p.x, y, p.z); A.g.rotation.set(-Math.atan(up), A.yaw, 0, 'YXZ'); A.g.userData.wheels.forEach(w => { w.rotation.x += A.v * dt / 0.34; });
    if (Math.abs(A.v) > 4 && (A.pt -= dt) <= 0) { A.pt = 0.16; puff(p.x - fx * 1.0, y + 0.15, p.z - fz * 1.0, 1); }
    if (Math.abs(A.v) > 1 && (A.st -= dt) <= 0) { A.st = 0.62 - Math.abs(A.v) * 0.03; snd('grunt'); }
  },
  pose(u, t) { u.legs[0].rotation.x = u.legs[1].rotation.x = -1.25; u.arms[0].rotation.x = u.arms[1].rotation.x = -1.15; },
  cam(dt, p) { const fx = Math.sin(ATV.yaw), fz = Math.cos(ATV.yaw), k = Math.min(1, dt * 3.2), d = 8 + Math.abs(ATV.v) * 0.12; _r3a.set(p.x - fx * d, Math.max(p.y + 3.9, Hm(p.x - fx * d, p.z - fz * d) + 1.6), p.z - fz * d); camera.position.lerp(_r3a, k); _r3a.set(p.x + fx * 2, p.y + 0.9, p.z + fz * 2); controls.target.lerp(_r3a, Math.min(1, dt * 7)); },
  actions: () => [{ ic: '🛑', text: 'לרדת מהטרקטורון', run: () => { if (Math.abs(ATV.v) < 4) atvEnd(); else { ATV.v *= 0.3; hint('קודם בולמים, ואז יורדים', 2.5); } } }] };
function floodTick0(p) { const F = W5.flood; if (F.s === 2 && p.x < F.front && wadiD(p.x, p.z) < 16) { p.z += (p.z < C.wadiZ(p.x) ? -1 : 1) * 0.25; ATV.v *= 0.9; } }
spots.push(c => !c && !riding && !special && near2(ATV.x, ATV.z, 2.8) && { ic: '🏍️', text: 'לנסוע בטרקטורון', first: true, at: { x: ATV.x, y: Hm(ATV.x, ATV.z) + 1.7, z: ATV.z }, run: atvStart });
// the flying buggy: a little car under a paraglider wing, for hopping quickly from one part of the desert to another
const FLY = (() => {
  const g = new THREE.Group(), blue = M2(0x2a6ad0, 0.5), dark = M2(0x2a2a2e, 0.8), tyre = new THREE.CylinderGeometry(0.3, 0.3, 0.22, 12); tyre.rotateZ(Math.PI / 2);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 1.7), blue); body.position.y = 0.52; const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.16), dark); seat.position.set(0, 0.92, -0.5);
  const cage = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.03, 6, 20), dark); cage.position.set(0, 1.05, -0.95); const prop = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 0.03), M2(0xd8d8d8, 0.4)); prop.position.set(0, 1.05, -0.93);
  const bar = cyl(V(-0.38, 0.98, 0.45), V(0.38, 0.98, 0.45), 0.03, dark), post = cyl(V(0, 0.6, 0.6), V(0, 0.98, 0.45), 0.035, dark);
  g.add(body, seat, cage, prop, bar, post); [[-0.52, 0.6], [0.52, 0.6], [-0.52, -0.6], [0.52, -0.6]].forEach(q => { const w = new THREE.Mesh(tyre, dark); w.position.set(q[0], 0.3, q[1]); g.add(w); });
  const wing = new THREE.Group(), cols = [0xf08a24, 0xffffff, 0xf08a24, 0xffffff, 0xf08a24, 0xffffff, 0xf08a24];   // the wing: seven panels on an arc, with lines down to the buggy
  cols.forEach((c, i) => { const a = (i - 3) * 0.24, m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 1.9), lam(c)); m.position.set(Math.sin(a) * 3.9, Math.cos(a) * 3.9 - 3.9, 0); m.rotation.z = -a; wing.add(m); if (i % 3 === 0) wing.add(cyl(V(Math.sin(a) * 3.9, Math.cos(a) * 3.9 - 3.95, 0), V(Math.sign(a) * 0.3, -3.3, -0.4), 0.012, M2(0xe8e8e8))); });
  wing.position.set(0, 4.6, -0.3); g.add(wing); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g);
  const A = { g, prop, wing, x: P5.atv.x + 7, z: P5.atv.z - 7, yaw: Math.PI / 2, v: 0, alt: 0, gy: 0, st: 0, dist: 0, warn: 0 }; A.gy = Hm(A.x, A.z); g.position.set(A.x, A.gy, A.z); g.rotation.y = A.yaw; return A;
})();
const flyLand = (x, z) => Math.hypot(x, z) < 42 || ((x > 38 || Math.abs(z) > 200) && C.eastEdge(x, z) < -3 && x < P4.shore.x - 5);
const flyKeys = C.LITE ? "הג'ויסטיק קדימה כדי להמריא ולעלות, אחורה כדי לרדת ולנחות" : 'חץ למעלה כדי להמריא ולעלות. חץ למטה כדי לרדת ולנחות. חצים לצדדים כדי לפנות';
function flyStart() {
  const p = player.position; busy = true; goal = null; special = flyMode; FLY.v = 0; FLY.alt = 0; FLY.dist = 0; p.x = FLY.x; p.z = FLY.z; FLY.gy = Hm(p.x, p.z); player.rotation.y = FLY.yaw; snd('grunt'); star('fly'); snapCam(); updateLegend(); say('באגי מעופף!', flyKeys);
}
function flyEnd() {
  const kid = kidMeshes[cur], p = player.position, yaw = FLY.yaw; special = null; busy = false; FLY.v = 0; FLY.alt = 0; kid.rotation.x = 0; p.x += Math.cos(yaw) * 1.4; p.z -= Math.sin(yaw) * 1.4; keepIn(p); baseY = Hm(p.x, p.z); hop = 1; snd('tok'); snapCam(); updateLegend();
  if (FLY.dist > 900 && !S.done.flyfar) { star('flyfar'); say('טיסה ארוכה!', 'עפתם מעל חלק גדול מהמדבר. הבאגי מחכה לכם כאן'); }
}
const flyMode = { name: 'fly', sight: () => null, sug: quietSug('עפים בבאגי המעופף!', flyKeys),
  tick(dt, t, p, kid) {
    const A = FLY, kx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + (panel ? 0 : joy.x), kz = (keys.u ? 1 : 0) - (keys.d ? 1 : 0) + (panel ? 0 : joy.z), air = A.alt > 0.05;
    A.v = clamp(A.v + (kz > 0 ? 4.5 : air ? (A.v > 12 ? -2 : 2) : kz < 0 ? -12 : -4) * dt, 0, 16);   // a gentle glide: about 45 to 55 km/h
    if (kz > 0 && A.v > 7) A.alt = Math.min(60, A.alt + 4 * dt); else if (kz < 0 && air) A.alt -= 6 * dt;
    A.yaw -= kx * (air ? 1.1 : 1.6) * dt * Math.min(1, A.v / 4); const fx = Math.sin(A.yaw), fz = Math.cos(A.yaw), ox = p.x, oz = p.z;
    p.x = clamp(p.x + fx * A.v * dt, -470, 575); p.z = clamp(p.z + fz * A.v * dt, -870, 870);
    const ok = flyLand(p.x, p.z);
    if (A.alt < 3 && !ok) { if (air || flyLand(ox, oz)) { if (air) { A.alt = 3; if (kz < 0 && (A.warn -= dt) <= 0) { A.warn = 5; hint('כאן אי אפשר לנחות. מחפשים מקום שטוח ופתוח', 3); } } else { p.x = ox; p.z = oz; A.v = 0; } } }
    if (A.alt <= 0) { A.alt = 0; if (ok) keepIn(p); }
    const h = Hm(p.x, p.z); A.gy = air ? Math.max(h, A.gy + (h - A.gy) * Math.min(1, dt * 2.5)) : h; const y = A.gy + A.alt;
    A.dist += Math.hypot(p.x - ox, p.z - oz); A.x = p.x; A.z = p.z; p.y = baseY = y + 0.45; player.rotation.y = A.yaw; kid.rotation.x = 0;
    A.g.position.set(p.x, y, p.z); A.g.rotation.set(0, A.yaw, air ? -kx * 0.3 : 0, 'YXZ'); A.prop.rotation.z += (6 + A.v) * dt * 3; A.wing.rotation.x = Math.sin(t * 1.3) * 0.04;
    if (A.v > 1 && (A.st -= dt) <= 0) { A.st = 0.34; snd('grunt'); }
  },
  pose(u, t) { u.legs[0].rotation.x = u.legs[1].rotation.x = -1.3; u.arms[0].rotation.x = u.arms[1].rotation.x = -1.15; },
  cam(dt, p) { const fx = Math.sin(FLY.yaw), fz = Math.cos(FLY.yaw), k = Math.min(1, dt * 3.2), d = 12; _r3a.set(p.x - fx * d, Math.max(p.y + 5, Hm(p.x - fx * d, p.z - fz * d) + 2), p.z - fz * d); camera.position.lerp(_r3a, k); _r3a.set(p.x + fx * 3, p.y + 1.6, p.z + fz * 3); controls.target.lerp(_r3a, Math.min(1, dt * 7)); },
  actions: () => FLY.alt > 0.05 ? [{ ic: '⬇️', text: 'לרדת ולנחות', run: () => hint(C.LITE ? "מושכים את הג'ויסטיק אחורה כדי לרדת" : 'חץ למטה כדי לרדת ולנחות', 3) }] : [{ ic: '🛑', text: 'לרדת מהבאגי', run: () => { if (FLY.v < 4) flyEnd(); else { FLY.v *= 0.3; hint('קודם עוצרים, ואז יורדים', 2.5); } } }] };
spots.push(c => !c && !riding && !special && near2(FLY.x, FLY.z, 3) && { ic: '🪂', text: 'לעוף בבאגי המעופף', first: true, at: { x: FLY.x, y: Hm(FLY.x, FLY.z) + 1.9, z: FLY.z }, run: flyStart });
// ---------- more places: a zip line off the lookout hill, a fossil dig, a date grove and a rock arch with an echo ----------
Object.assign(P5, { zip: { x: P5.look.x + 4, z: P5.look.z + 3 }, fossil: { x: -300, z: -380 }, dates: { x: -250, z: 362 }, arch: { x: 420, z: 620 } });
flag4(P5.fossil.x + 9, P5.fossil.z + 2, 0xb08a50); flag4(P5.dates.x + 12, P5.dates.z + 2, 0x2e8b57); flag4(P5.arch.x - 7, P5.arch.z - 4, 0xff7043);
const OMEGA = (() => {   // the cable runs from a post on the hilltop down to a post on the plain
  const a = P5.zip, b = { x: a.x + 104, z: a.z + 52 }, ya = Hm(a.x, a.z), yb = Hm(b.x, b.z) + 3.2; let hT = 3.4;
  for (; hT < 14; hT += 0.6) { let ok = true; for (let k = 1; k < 40; k++) { const u = k / 40, x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u; if (ya + hT + (yb - ya - hT) * u - Hm(x, z) < 3) { ok = false; break; } } if (ok) break; }
  const A = V(a.x, ya + hT, a.z), B = V(b.x, yb, b.z), wood = M2(0x6a4a30); scene.add(cyl(V(a.x, ya - 0.3, a.z), A, 0.11, wood), cyl(V(b.x, yb - 3.6, b.z), B, 0.11, wood), cyl(A, B, 0.025, M2(0x3a3a40, 0.4)));
  for (let i = 1; i < 8 && i * 0.45 < hT - 0.8; i++) scene.add(cyl(V(a.x - 0.25, ya + i * 0.45, a.z + 0.14), V(a.x + 0.25, ya + i * 0.45, a.z + 0.14), 0.025, wood));   // rungs up the post
  const handle = cyl(V(-0.22, 0, 0), V(0.22, 0, 0), 0.03, M2(0xd0382c, 0.5)); handle.position.copy(A).y -= 0.35; scene.add(handle); solids.push({ x: a.x, z: a.z, r: 0.5 }, { x: b.x, z: b.z, r: 0.5 });
  return { A, B, L: A.distanceTo(B), u: 0, v: 0, handle };
})();
function omegaStart() { busy = true; goal = null; special = omegaMode; OMEGA.u = 0; OMEGA.v = 3; snd('hiss'); star('omega'); updateLegend(); say('אומגה!', 'מחזיקים חזק וגולשים על הכבל עד למטה'); }
function omegaEnd() { const p = player.position; special = null; busy = false; OMEGA.handle.position.copy(OMEGA.A).y -= 0.35; p.x = OMEGA.B.x - 1.2; p.z = OMEGA.B.z + 1.2; baseY = Hm(p.x, p.z); hop = 1; snd('tok'); famCheer(); snapCam(); updateLegend(); say('איזו אומגה!', 'גלשתם מראש ההר עד למישור. אפשר לטפס שוב ולגלוש עוד פעם'); }
const omegaMode = { name: 'omega', sight: () => null, sug: quietSug('גולשים באומגה!', 'מחזיקים חזק עד למטה'),
  tick(dt, t, p, kid) {
    const Z = OMEGA, sc = KIDS[cur].scale; Z.v = Math.min(15, Z.v + 5 * dt) * (Z.u > 0.86 ? 1 - dt * 2.2 : 1); Z.u = Math.min(1, Z.u + Math.max(2.5, Z.v) * dt / Z.L);
    _r3b.lerpVectors(Z.A, Z.B, Z.u); Z.handle.position.copy(_r3b).y -= 0.35; p.x = _r3b.x; p.z = _r3b.z; p.y = baseY = _r3b.y - 0.35 - 1.42 * sc; player.rotation.y = Math.atan2(Z.B.x - Z.A.x, Z.B.z - Z.A.z); kid.rotation.x = 0.18;
    if (Z.u >= 1) { kid.rotation.x = 0; omegaEnd(); }
  },
  pose(u, t) { u.arms[0].rotation.x = u.arms[1].rotation.x = -3.05; u.legs[0].rotation.x = 0.5 + Math.sin(t * 5) * 0.15; u.legs[1].rotation.x = 0.3 - Math.sin(t * 5) * 0.15; },
  cam(dt, p) { const yaw = player.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw); _r3a.set(p.x - fx * 6.5 + fz * 4, p.y + 3.4, p.z - fz * 6.5 - fx * 4); camera.position.lerp(_r3a, Math.min(1, dt * 3.5)); _r3a.set(p.x + fx * 2, p.y + 1, p.z + fz * 2); controls.target.lerp(_r3a, Math.min(1, dt * 7)); },
  actions: () => [] };
spots.push(c => !c && !riding && !special && near2(P5.zip.x, P5.zip.z, 2.6) && { ic: '🚡', text: 'לגלוש באומגה', first: true, at: { x: P5.zip.x, y: Hm(P5.zip.x, P5.zip.z) + 2, z: P5.zip.z }, run: omegaStart });
{ // the fossil dig: three marked squares; in each one a different fossil hides under the sand
  const kinds = [['ammonite', 'אמוניט', 'שבלול ים ענק שחי כאן כשהמדבר היה ים', 6, 3], ['shell', 'צדפה', 'צדפה מאובנת. פעם כל האזור היה מכוסה מים', -5, 6], ['tooth', 'שן כריש', 'שן של כריש קדום שהפכה לאבן', -2, -7]], st = lam(0xd8cdb4), W = W5.fossils = {};
  kinds.forEach((q, i) => {
    const x = P5.fossil.x + q[3], z = P5.fossil.z + q[4], y = Hm(x, z), wood = M2(0x7a5230);
    [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]].forEach(e => scene.add(cyl(V(x + e[0], y + 0.12, z + e[1]), V(x + e[2], y + 0.12, z + e[3]), 0.03, wood)));
    const m = i === 0 ? new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.11, 6, 14), st) : i === 1 ? new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 5, 0, Math.PI), st) : new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 4), st);
    m.rotation.x = -Math.PI / 2; m.position.set(x, y - 0.4, z); scene.add(m);
    spots.push(c => !c && !riding && !W[q[0]] && near2(x, z, 2.2) && { ic: '⛏️', text: 'לחפור בזהירות', first: true, at: { x, y: y + 1.3, z }, run: () => {
      W[q[0]] = (W[q[0]] || 0); const n = (W['_' + q[0]] = (W['_' + q[0]] || 0) + 1); snd('tok'); puff(x, y + 0.2, z, 4); m.position.y = y - 0.4 + n * 0.17;
      if (n < 3) { hint('משהו מציץ מהחול... חופרים עוד', 2.5); return; }
      W[q[0]] = true; snd('ok'); const all = kinds.every(k => W[k[0]] === true); say('מצאתם ' + q[1] + '!', q[2]); if (all) { star('fossils'); famCheer(); }
    } });
  });
  sign4(P5.fossil.x + 9, P5.fossil.z - 3, -Math.PI / 2, 1.4, 0.9, (c, s) => { c.font = '800 70px sans-serif'; c.fillText('אתר מאובנים', s / 2, 230); c.font = '700 44px sans-serif'; c.fillText('חופרים בעדינות בריבועים', s / 2, 320); });
}
{ // the date grove: shake a palm and the dates fall
  const trunk = lam(0x7a5a3a), leaf = lam(0x4e8a3a, { side: THREE.DoubleSide }), dateM = lam(0x6a3a1a), palms = [];
  for (let i = 0; i < (C.LITE ? 6 : 9); i++) {
    const a = i * 2.4, r = 3 + (i % 3) * 3.4, x = P5.dates.x + Math.cos(a) * r, z = P5.dates.z + Math.sin(a) * r, y = Hm(x, z), h = 4.2 + (i % 4) * 0.5, g = new THREE.Group(); g.position.set(x, y, z);
    g.add(cyl(V(0, -0.2, 0), V(0.25, h, 0), 0.2, trunk)); for (let k = 0; k < 7; k++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 2.6), leaf), b = k * 0.9; l.position.set(0.25 + Math.sin(b) * 1.15, h - 0.25, Math.cos(b) * 1.15); l.rotation.set(0.5, b, 0, 'YXZ'); g.add(l); }
    const bunch = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), dateM); bunch.position.set(0.25, h - 0.55, 0.3); g.add(bunch); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g); solids.push({ x, z, r: 0.45 }); palms.push({ x, z, y, h, g, bunch, t: 0 });
  }
  W5.palms = palms; W5.dates = [];
  spots.push(c => { if (c || riding) return null; const q = palms.find(q => near2(q.x, q.z, 1.9)); return q && { ic: '🌴', text: 'לנער את הדקל', first: true, at: { x: q.x, y: q.y + 2, z: q.z }, run: () => {
    q.t = 1.2; snd('tok'); for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), dateM); m.position.set(q.x + 0.25 + (Math.random() - 0.5) * 1.6, q.y + q.h - 0.6, q.z + 0.3 + (Math.random() - 0.5) * 1.6); scene.add(m); W5.dates.push({ m, gy: q.y + 0.07, vy: 0, life: 14 }); }
    if (!S.done.dates) { star('dates'); say('תמרים!', 'ניערתם את הדקל והתמרים נפלו. מתוקים כמו דבש'); } else hint('עוד תמרים נופלים מהדקל. אוספים וטועמים', 3);
  } }; });
}
{ // the rock arch, and its echo
  const x = P5.arch.x, z = P5.arch.z, y = Hm(x, z), st = lam(0xb8876a, { flatShading: true });
  [[-6.5, 0, 2.6, 12.5], [6.5, 0, 2.8, 12]].forEach(q => { const m = new THREE.Mesh(rockGeos[0], st); m.position.set(x + q[0], y + q[3] / 2 - 0.4, z); m.scale.set(q[2], q[3] * 0.62, 2.2); m.castShadow = true; scene.add(m); solids.push({ x: x + q[0], z, r: 2 }); });
  const top = new THREE.Mesh(rockGeos[1 % rockGeos.length], st); top.position.set(x, y + 12.6, z); top.scale.set(11.5, 1.6, 2.2); top.castShadow = true; scene.add(top);
  spots.push(c => !c && !riding && near2(x, z, 6) && { ic: '📣', text: 'לצעוק ולשמוע הד', first: true, at: { x, y: y + 1.8, z }, run: () => { snd('shout'); hop = 1; [0.7, 1.3, 1.8].forEach(d => setTimeout(() => snd('shout'), d * 1000)); if (!S.done.arch) { star('arch'); say('קשת סלע והד!', 'הרוח והמים פיסלו את הקשת במשך אלפי שנים. הקול חוזר מהסלע כמו הד'); } else hint('הההד... הד... ד...', 3); } });
}
// ---------- more to do at the places that had a single action ----------
spots.push(c => !c && !riding && FLOCK.near && { ic: '🐑', text: 'ללטף את הכבשים', at: { x: FLOCK.x - 1.5, y: Hm(FLOCK.x, FLOCK.z) + 1.2, z: FLOCK.z - 1.5 }, run: () => { FLOCK.pet = 2.5; snd('grunt'); setTimeout(() => snd('grunt'), 500); if (!S.done.petsheep) { star('petsheep'); say('מֶה! מֶה!', 'הכבשים קופצות משמחה. הצמר שלהן רך וחם'); } else hint('הכבשים קופצות ופועות: מֶה!', 3); } });
{ // baking pita on the saj by the Bedouin tent
  const x = P4.tent.x + 6, z = P4.tent.z + 7, y = Hm(x, z), B = W5.saj = { s: 0, t: 0 };
  for (let i = 0; i < 7; i++) { const a = i * 0.9, m = new THREE.Mesh(rockGeos[i % 3], lam(0x6a625a)); m.position.set(x + Math.cos(a) * 0.62, y + 0.1, z + Math.sin(a) * 0.62); m.scale.setScalar(0.2); scene.add(m); }
  const saj = new THREE.Mesh(new THREE.SphereGeometry(0.6, 14, 6, 0, Math.PI * 2, 0, 1.0), M2(0x2a2a2e, 0.5)); saj.position.set(x, y + 0.05, z); scene.add(saj);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 12), new THREE.MeshBasicMaterial({ color: 0xff7a20 })); glow.rotation.x = -Math.PI / 2; glow.position.set(x, y + 0.08, z); scene.add(glow);
  const pita = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 14), lam(0xf0dcae)); pita.position.set(x, y + 0.67, z); pita.visible = false; scene.add(pita); solids.push({ x, z, r: 0.7 });
  const T = ['ללוש בצק לפיתה', 'לשטח ולהניח על הסאג\'', 'להפוך את הפיתה', 'לאכול פיתה חמה'], IC = ['🫓', '🫓', '🔄', '😋'];
  spots.push(c => !c && !riding && near2(x, z, 2.6) && { ic: IC[B.s], text: T[B.s], first: true, at: { x, y: y + 1.4, z }, run: () => {
    if (B.s === 0) { snd('pop'); hop = 1; hint('לשים קמח ומים, וללוש טוב טוב', 3); }
    else if (B.s === 1) { snd('hiss'); pita.visible = true; pita.material.color.setHex(0xf0dcae); hint('הפיתה נאפית על הסאג\' החם', 3); }
    else if (B.s === 2) { snd('tok'); pita.material.color.setHex(0xd8a868); puff(x, y + 0.8, z, 3); hint('ריח של פיתה טרייה!', 3); }
    else { snd('eat'); pita.visible = false; if (!S.done.pita) { star('pita'); famCheer(); say('פיתה מהסאג\'!', 'ככה הבדואים אופים לחם במדבר: בצק דק על מחבת קמורה מעל האש'); } else hint('טעים! אפשר לאפות עוד אחת', 3); }
    B.s = (B.s + 1) % 4;
  } });
}
{ // a photo from the hide
  const fl = document.createElement('div'); fl.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:55'; document.body.appendChild(fl); W5.flashEl = fl;
  spots.push(c => !c && !riding && near2(P4.hide.x + 0.3, P4.hide.z, 2.4) && { ic: '📷', text: 'לצלם את היעלים', at: { x: P4.hide.x + 0.4, y: Hm(P4.hide.x, P4.hide.z) + 1.9, z: P4.hide.z + 0.6 }, run: () => { player.rotation.y = -Math.PI / 2; snd('tok'); W5.flash = 0.9; fl.style.opacity = 0.9; W5.photos = (W5.photos || 0) + 1; if (!S.done.photo) { star('photo'); say('תמונה מעולה!', 'צילמתם את היעלים שותים, בלי להפריע להם. ככה מתנהגים חוקרי טבע'); } else hint('עוד תמונה. צילמתם כבר ' + W5.photos + ' תמונות', 3); } });
}
// ---------- keepsakes: every place gives something to take home, and the bag keeps them all (saved on this device, for each kid) ----------
const SOUV = (() => {
  const LIST = [
    ['canyon', '🪨', 'חלוק נחל חלק', 'הנחל הקניוני', 'יורדים את כל המפלים'], ['dune', '⏳', 'בקבוקון חול זהוב', 'הדיונות', 'מתגלשים בדיונה'], ['dunelong', '🏅', 'מדליית גלישה', 'הדיונות', 'גלישה ארוכה מאוד'],
    ['salt', '🧂', 'גביש מלח', 'ים המלח', 'אוספים על החוף'], ['paper', '📰', 'עיתון מים המלח', 'ים המלח', 'קוראים עיתון כשצפים'], ['mud', '🏺', 'צנצנת בוץ', 'בריכת הבוץ', 'מתמרחים בבוץ'],
    ['bedouin', '🫖', 'כוס תה קטנה', 'המאהל הבדואי', 'שותים תה עם המארח'], ['pita', '📿', 'צמיד חרוזים', 'המאהל הבדואי', 'אופים פיתה'], ['photo', '📷', 'תמונת יעלים', 'מסתור התצפית', 'מצלמים מהמסתור'],
    ['ruin', '🪙', 'מטבע עתיק', 'החורבה', 'מחפשים בין האבנים'], ['petsheep', '🔔', 'פעמון כבשים', 'הרועה', 'מלטפים את הכבשים'], ['sands', '🧪', 'בקבוק חול צבעוני', 'מכתש החולות', 'ממלאים שלושה צבעים'],
    ['bell', '🛎️', 'גלויה מהפסגה', 'הר התצפית', 'מצלצלים בפעמון הפסגה'], ['omega', '🎖️', 'תעודת אומץ', 'האומגה', 'גולשים באומגה'], ['spring', '🌡️', 'אבן חמימה', 'המעיין החם', 'טובלים רגליים'],
    ['well', '🪣', 'דלי קטן', 'הבאר', 'שואבים מים לשוקת'], ['pebble', '🌊', 'אבן שהשיטפון הביא', 'נחל השיטפונות', 'אוספים בנחל אחרי השיטפון'], ['f_ammonite', '🐚', 'אמוניט', 'אתר המאובנים', 'חופרים בריבוע'],
    ['f_shell', '🦪', 'צדפה מאובנת', 'אתר המאובנים', 'חופרים בריבוע'], ['f_tooth', '🦷', 'שן כריש', 'אתר המאובנים', 'חופרים בריבוע'], ['basket', '🧺', 'סלסלת תמרים', 'מטע התמרים', 'אוספים חמישה תמרים'],
    ['archpic', '🖼️', 'תמונה מתחת לקשת', 'קשת הסלע', 'מצטלמים מתחת לקשת'], ['atvfar', '🪪', 'רישיון טרקטורון', 'הטרקטורון', 'נסיעה ארוכה'], ['flyfar', '🪽', 'כנפי טייס', 'הבאגי המעופף', 'טיסה ארוכה']];
  const KEY = 'desert-souvenirs-v1'; let DB = { 0: {}, 1: {} }; try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d[0] && d[1]) DB = d; } catch (e) { /* no storage: the bag lasts for this visit */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { /* no storage */ } };
  const el = document.createElement('div'); el.style.cssText = 'position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(20,14,8,.55);direction:rtl';
  el.innerHTML = '<div style="background:#f4ead0;border:5px solid #7a5230;border-radius:16px;padding:12px 14px;box-shadow:0 10px 40px rgba(0,0,0,.5);width:min(94vw,860px);max-height:90vh;overflow:auto"><div style="display:flex;justify-content:space-between;align-items:center;font:800 22px sans-serif;color:#3a2a1a;margin-bottom:8px"><span>תיק המזכרות</span><span id="svN" style="font:700 17px sans-serif"></span><span id="svX" style="cursor:pointer;background:#7a5230;color:#fff;border-radius:10px;padding:2px 12px">✕</span></div><div id="svG" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:8px"></div></div>';
  document.body.appendChild(el); const grid = el.querySelector('#svG'), cnt = el.querySelector('#svN');
  const M = { open: false, LIST, has: k => !!DB[cur][k], count: () => LIST.filter(q => DB[cur][q[0]]).length };
  function draw() {
    cnt.textContent = M.count() + ' מתוך ' + LIST.length;
    grid.innerHTML = LIST.map(q => { const h = DB[cur][q[0]]; return '<div style="background:' + (h ? '#fff8e4' : '#e4d8bc') + ';border:2px solid ' + (h ? '#c89a3a' : '#c8b898') + ';border-radius:12px;padding:8px 6px;text-align:center;min-height:118px"><div style="font-size:40px;line-height:48px;' + (h ? '' : 'filter:grayscale(1);opacity:.28') + '">' + q[1] + '</div><div style="font:800 15px sans-serif;color:#3a2a1a">' + (h ? q[2] : '???') + '</div><div style="font:600 12.5px sans-serif;color:#7a6548;margin-top:2px">' + q[3] + (h ? '' : '<br>' + q[4]) + '</div></div>'; }).join('');
  }
  M.give = k => { if (DB[cur][k]) return false; const q = LIST.find(a => a[0] === k); if (!q) return false; DB[cur][k] = 1; save(); snd('ok'); M.newT = 5; M.newTxt = 'מזכרת חדשה לתיק: ' + q[1] + ' ' + q[2]; if (M.count() === LIST.length) M.all = true; return true; };
  M.toggle = () => { M.open = !M.open; el.style.display = M.open ? 'flex' : 'none'; if (M.open) { snd('pop'); draw(); } };
  el.querySelector('#svX').addEventListener('click', e => { e.stopPropagation(); M.toggle(); });
  el.addEventListener('pointerdown', e => { e.stopPropagation(); if (e.target === el) M.toggle(); }); el.addEventListener('pointerup', e => e.stopPropagation()); el.addEventListener('click', e => e.stopPropagation());
  const AUTO = ['canyon', 'dune', 'dunelong', 'salt', 'mud', 'bedouin', 'pita', 'photo', 'ruin', 'petsheep', 'sands', 'omega', 'spring', 'well', 'atvfar', 'flyfar']; let tk = 0;
  M.tick = dt => {
    if (M.newT > 0 && !special && (M.newT -= dt) < 3.6 && M.newTxt) { hint(M.newTxt, 4.5); M.newTxt = null; if (M.all) { M.all = false; famCheer(); say('כל המזכרות אצלכם!', 'אספתם מזכרת מכל מקום במדבר. איזה טיול!'); } }   // shown a moment later, so it does not hide the place's own message
    if ((tk -= dt) > 0) return; tk = 0.5;
    for (const k of AUTO) if (S.done[k] && !DB[cur][k]) { M.give(k); return; }
    for (const k of ['ammonite', 'shell', 'tooth']) if (W5.fossils[k] === true && !DB[cur]['f_' + k]) { M.give('f_' + k); return; }
  };
  return M;
})();
// ---------- more to do at every place ----------
{ // reading a newspaper while floating in the Dead Sea
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.42), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: C.canvasTex(256, (c, s) => { c.fillStyle = '#f2efe6'; c.fillRect(0, 0, s, s); c.fillStyle = '#222'; c.font = '800 44px sans-serif'; c.textAlign = 'center'; c.fillText('חדשות המדבר', s / 2, 52); c.fillStyle = '#777'; for (let i = 0; i < 9; i++) c.fillRect(16 + (i % 2) * 118, 78 + Math.floor(i / 2) * 36, 104, 8 + (i % 3) * 5); }) })); paper.visible = false; scene.add(paper); W5.paper = paper;
  const fa = floatMode.actions; floatMode.actions = () => [...(fa ? fa.call(floatMode) : []), { ic: '📰', text: paper.visible ? 'לקפל את העיתון' : 'לקרוא עיתון על המים', run: () => { paper.visible = !paper.visible; snd('pop'); if (paper.visible) { SOUV.give('paper'); hint('בים המלח צפים כל כך טוב, שאפשר לקרוא עיתון!', 4); } } }];
}
{ // the bell on the lookout hill
  const x = P5.look.x - 0.4, z = P5.look.z + 2.2, y = Hm(x, z), wood = M2(0x6a4a30); scene.add(cyl(V(x - 0.6, y - 0.2, z), V(x - 0.6, y + 2.2, z), 0.06, wood), cyl(V(x + 0.6, y - 0.2, z), V(x + 0.6, y + 2.2, z), 0.06, wood), cyl(V(x - 0.7, y + 2.15, z), V(x + 0.7, y + 2.15, z), 0.05, wood));
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 0.42, 12), M2(0xd0a030, 0.35)); bell.position.set(x, y + 1.8, z); scene.add(bell); W5.bell = bell; solids.push({ x, z, r: 0.8 });
  spots.push(c => !c && !riding && near2(x, z, 2.4) && { ic: '🛎️', text: 'לצלצל בפעמון הפסגה', at: { x, y: y + 2.5, z }, run: () => { W5.bellT = 2; snd('ok'); setTimeout(() => snd('ok'), 380); hop = 1; if (SOUV.give('bell')) say('הגעתם לפסגה!', 'מי שמגיע לראש ההר מצלצל בפעמון. הצלצול נשמע בכל המדבר'); else hint('דינג דונג! כל המדבר שומע', 3); } });
}
spots.push(c => !c && !riding && W5.springAt && near2(W5.springAt.x, W5.springAt.z, 4.6) && { ic: '💦', text: 'להתיז מים חמים', at: { x: W5.springAt.x, y: W5.springAt.y + 1, z: W5.springAt.z + 1 }, run: () => { snd('splash'); hop = 1; for (let i = 0; i < 5; i++) puff(W5.springAt.x + (Math.random() - 0.5) * 3, W5.springAt.y + 0.4, W5.springAt.z + (Math.random() - 0.5) * 3, 2); hint('שפריץ! המים חמים כמו באמבטיה', 3); } });
spots.push(c => !c && !riding && W5.well && near2(P5.well.x + 4.2, P5.well.z + 1, 2.6) && { ic: '🥤', text: 'לשתות מים קרים מהבאר', at: { x: P5.well.x + 4.2, y: Hm(P5.well.x + 4.2, P5.well.z + 1) + 1.3, z: P5.well.z + 1 }, run: () => { snd('eat'); hint('מים קרים וטעימים מעומק האדמה. במדבר שותים הרבה!', 3.5); } });
spots.push(c => !c && !riding && !special && !SOUV.has('pebble') && W5.flood.s === 0 && W5.flood.cool > 0 && wadiD(player.position.x, player.position.z) < 12 && { ic: '🌊', text: 'לאסוף אבן שהשיטפון הביא', first: true, at: { x: player.position.x, y: player.position.y + 0.5, z: player.position.z }, run: () => { snd('pop'); SOUV.give('pebble'); say('אבן חלקה מהשיטפון!', 'המים גלגלו אותה מההרים עד לכאן, ולכן היא עגולה וחלקה'); } });
spots.push(c => { if (c || riding || special) return null; const p = player.position, near = W5.dates.filter(q => q.m.position.y <= q.gy + 0.02 && Math.hypot(q.m.position.x - p.x, q.m.position.z - p.z) < 2.6); return near.length ? { ic: '🧺', text: 'לאסוף תמרים', at: { x: near[0].m.position.x, y: near[0].gy + 0.6, z: near[0].m.position.z }, run: () => { near.forEach(q => { q.life = 0; }); W5.dateN = (W5.dateN || 0) + near.length; snd('eat'); if (W5.dateN >= 5 && SOUV.give('basket')) say('סלסלה מלאה תמרים!', 'אספתם ' + W5.dateN + ' תמרים. אחד לטעום, והשאר למשפחה'); else hint('אספתם ' + W5.dateN + ' תמרים. ' + (W5.dateN < 5 ? 'עוד ' + (5 - W5.dateN) + ' וממלאים סלסלה' : 'מתוק!'), 3.5); } } : null; });
spots.push(c => !c && !riding && near2(P5.arch.x, P5.arch.z, 6) && { ic: '📸', text: 'להצטלם מתחת לקשת', at: { x: P5.arch.x + 1.5, y: Hm(P5.arch.x, P5.arch.z) + 1.4, z: P5.arch.z }, run: () => { snd('tok'); W5.flash = 0.9; W5.flashEl.style.opacity = 0.9; hop = 1; if (SOUV.give('archpic')) famCheer(); else hint('עוד תמונה מתחת לקשת הענקית', 3); } });
function moreTick(dt, t) {
  SOUV.tick(dt);
  if (W5.bellT > 0) { W5.bellT -= dt; W5.bell.rotation.z = Math.sin(W5.bellT * 14) * 0.45 * Math.min(1, W5.bellT); }
  if (W5.paper.visible) { if (special !== floatMode) W5.paper.visible = false; else { const p = player.position, yaw = player.rotation.y; W5.paper.position.set(p.x, p.y + 0.62, p.z); W5.paper.rotation.set(-0.5, yaw, 0, 'YXZ'); } }
  if (special === boardMode) W5.wasBoard = true; else if (W5.wasBoard) { W5.wasBoard = false; const dd = Math.round(BOARD.dist); if (dd > (W5.bestDune || 0)) { W5.bestDune = dd; SOUV.newT = 4.6; SOUV.newTxt = SOUV.newTxt || ('שיא גלישה חדש: ' + dd + ' מטר, במהירות ' + Math.round(BOARD.top * 3.6) + ' קמ"ש'); } }
  if (W5.flash > 0) { W5.flash = Math.max(0, W5.flash - dt * 2.2); W5.flashEl.style.opacity = W5.flash; }
  for (const q of W5.palms) if (q.t > 0) { q.t -= dt; q.g.rotation.z = Math.sin(q.t * 22) * 0.05 * q.t; }
  for (let i = W5.dates.length - 1; i >= 0; i--) { const q = W5.dates[i]; q.vy -= 9 * dt; q.m.position.y = Math.max(q.gy, q.m.position.y + q.vy * dt); if ((q.life -= dt) <= 0) { scene.remove(q.m); W5.dates.splice(i, 1); } }
}
function round5Tick(dt, t, east) {
  const p = player.position; moreTick(dt, t);
  if (W5.mudT && ((W5.mudT -= dt) <= 0 || special === floatMode)) { const washed = special === floatMode; mudOff(); if (washed) hint('הים שטף את הבוץ. העור חלק ונעים', 3.5); }
  if (W5.bucketT > 0) { W5.bucketT -= dt; W5.bucket.position.y = W5.bucketY - Math.sin(Math.min(1, (2.2 - W5.bucketT) / 2.2) * Math.PI) * 1.4; }
  if (W5.springAt && Math.hypot(p.x - W5.springAt.x, p.z - W5.springAt.z) < 45 && (W5.stT = (W5.stT || 0) - dt) <= 0) { W5.stT = 0.7; puff(W5.springAt.x + (Math.random() - 0.5) * 3, W5.springAt.y + 0.3, W5.springAt.z + (Math.random() - 0.5) * 3, 1); }
  if (Math.abs(p.z) > 230 || W5.flood.s) floodTick(dt, t, p);
  if (!started || special || busy || gliding || jumpT || !east || Math.abs(p.z) < 150) return;
  const once = (id, r, q, a, b) => { if (!S.done[id] && near2(q.x, q.z, r)) { star(id); snd('ok'); say(a, b); return true; } return false; };
  if (!S.done.north && p.z < -262) { star('north'); snd('ok'); say('צפון המדבר!', 'גבעות, מכתש של חולות צבעוניים והר תצפית. השבילים הצבעוניים מובילים לכל מקום'); return; }
  if (!S.done.south && p.z > 262) { star('south'); snd('ok'); say('דרום המדבר!', 'מישור רחב עם נחל גדול, באר ועצי שיטה. לים המלח מגיעים מזרחה'); return; }
  if (once('cratersee', 104, P5.crater, 'מכתש החולות הצבעוניים!', 'בתחתית המכתש יש ערימות חול בשלושה צבעים. ממלאים מהן בקבוק')) return;
  if (once('lookout', 9, P5.look, 'הר התצפית!', 'מכאן רואים את כל המדבר: הדיונות, ים המלח והמכתש')) return;
  if (once('wellsee', 14, P5.well, 'באר במדבר!', 'מכאן שואבים מים בדלי וממלאים את השוקת לחיות')) return;
  if (once('mudsee', 16, P5.mud, 'בריכת בוץ!', 'הבוץ השחור של ים המלח. אפשר להתמרח בו')) return;
  if (once('fossilsee', 14, P5.fossil, 'אתר מאובנים!', 'בשלושת הריבועים מסתתרים מאובנים. חופרים בעדינות כדי לגלות אותם')) return;
  if (once('datesee', 15, P5.dates, 'מטע תמרים!', 'מנערים דקל, והתמרים נופלים למטה')) return;
  if (once('archsee', 14, P5.arch, 'קשת סלע!', 'עמדו מתחת לקשת וצעקו. הסלע יחזיר לכם הד')) return;
}
// ---------- a shepherd and his flock, wandering the whole desert ----------
const FLOCK = (() => {
  const pts = [[85, -8], [140, -22], [180, 42], [255, 57], [345, 64], [440, 32], [485, -30]], N = C.LITE ? 6 : 9, o = new THREE.Object3D();
  const man = makeKid(adult4(0x7a6a52, 0x4a4038, 0x2a2420, 0xb8845a, 1.55)); man.add(cyl(V(0.3, 0, 0.12), V(0.3, 1.02, 0.12), 0.018, M2(0x6a4a30))); scene.add(man);
  const wool = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.36, 1), lam(0xf4ecda, { flatShading: true }), N), head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, 0.19, 0.27), lam(0x3a3230), N), legs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.36, 0.06), lam(0x3a3230), N * 4);
  [wool, head, legs].forEach(m => { m.castShadow = true; m.frustumCulled = false; scene.add(m); });
  const F = { x: pts[0][0], z: pts[0][1], yaw: 0, i: 0, dir: 1, wait: 0, ph: 0, near: false, man };
  const sheep = []; for (let k = 0; k < N; k++) sheep.push({ x: F.x - 2 - (k % 3) * 1.5, z: F.z + (k - N / 2) * 0.9, yaw: 0, ph: r4r(0, 6), row: 2.4 + Math.floor(k / 3) * 1.7 + r4r(0, 0.6), lat: ((k % 3) - 1) * 1.5 + r4r(-0.4, 0.4), sc: r4r(0.8, 1.05), mv: 0, w: r4r(0, 6) });
  const put = (im, k, a, lx, ly, lz, rx, sx, sy, sz) => { const cy = Math.cos(a.yaw), sy2 = Math.sin(a.yaw); o.position.set(a.x + (lx * cy + lz * sy2) * a.sc, a.gy + ly * a.sc, a.z + (-lx * sy2 + lz * cy) * a.sc); o.rotation.set(rx, a.yaw, 0, 'YXZ'); o.scale.set(sx * a.sc, sy * a.sc, sz * a.sc); o.updateMatrix(); im.setMatrixAt(k, o.matrix); };
  F.tick = (dt, t) => {
    const p = player.position, dP = Math.hypot(p.x - F.x, p.z - F.z); F.near = dP < 7 && !special; let mv = 0;
    if (F.near) F.yaw += wrapA(Math.atan2(p.x - F.x, p.z - F.z) - F.yaw) * Math.min(1, dt * 4);   // he stops and turns to greet whoever comes close
    else if (F.wait > 0) F.wait -= dt;
    else {
      const q = pts[F.i + F.dir], dx = q[0] - F.x, dz = q[1] - F.z, L = Math.hypot(dx, dz);
      if (L < 0.4) { F.i += F.dir; if (F.i === 0 || F.i === pts.length - 1) { F.dir = -F.dir; F.wait = 8; } }
      else { F.x += dx / L * 1.25 * dt; F.z += dz / L * 1.25 * dt; F.yaw += wrapA(Math.atan2(dx, dz) - F.yaw) * Math.min(1, dt * 3); mv = 1; }
    }
    F.ph += dt * 6 * mv; const u = man.userData, a = Math.sin(F.ph) * 0.5 * mv;
    man.position.set(F.x, Hm(F.x, F.z), F.z); man.rotation.y = F.yaw; u.legs[0].rotation.x = a; u.legs[1].rotation.x = -a; u.arms[1].rotation.x = -a * 0.6; u.arms[0].rotation.x = F.near ? -2.6 + Math.sin(t * 6) * 0.3 : -0.35;
    const fx = Math.sin(F.yaw), fz = Math.cos(F.yaw);
    sheep.forEach((sh, k) => {
      const tx = F.x - fx * sh.row + fz * sh.lat + Math.sin(t * 0.21 + sh.w) * 0.9, tz = F.z - fz * sh.row - fx * sh.lat + Math.cos(t * 0.17 + sh.w) * 0.9, dx = tx - sh.x, dz = tz - sh.z, L = Math.hypot(dx, dz), v = L < 0.5 ? 0 : Math.min(2.4, L * 1.2);
      if (v) { sh.x += dx / L * v * dt; sh.z += dz / L * v * dt; sh.yaw += wrapA(Math.atan2(dx, dz) - sh.yaw) * Math.min(1, dt * 5); }
      sh.mv += ((v ? 1 : 0) - sh.mv) * Math.min(1, dt * 4); sh.ph += dt * (4 + v * 5) * sh.mv; sh.gy = Hm(sh.x, sh.z);
      const g = 1 - sh.mv, bob = Math.abs(Math.sin(sh.ph)) * 0.03 * sh.mv + (F.pet > 0 ? Math.abs(Math.sin(t * 9 + k)) * 0.14 : 0);   // standing still, the sheep lowers its head to graze
      put(wool, k, sh, 0, 0.56 + bob, 0, 0, 1, 0.82, 1.3); put(head, k, sh, 0, 0.66 - 0.36 * g + bob, 0.5 - 0.06 * g, 0.2 + 0.9 * g, 1, 1, 1);
      [[-0.14, 0.24], [0.14, 0.24], [-0.14, -0.24], [0.14, -0.24]].forEach((q, j) => put(legs, k * 4 + j, sh, q[0], 0.18, q[1], Math.sin(sh.ph + (j % 3 ? Math.PI : 0)) * 0.5 * sh.mv, 1, 1, 1));
    });
    if (F.pet > 0) F.pet -= dt;
    wool.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = legs.instanceMatrix.needsUpdate = true;
    if (F.near && started && !S.done.shepherd) { star('shepherd', 2); snd('ok'); say('רועה צאן!', 'הוא מוביל את הכבשים שלו אל המרעה ואל המים. הכבשים הולכות אחריו לכל מקום'); }
  };
  return F;
})();
spots.push(c => !c && !riding && FLOCK.near && { ic: '👋', text: 'להגיד שלום לרועה', at: { x: FLOCK.x, y: Hm(FLOCK.x, FLOCK.z) + 1.9, z: FLOCK.z }, run: () => { snd('shout'); hop = 1; hint('הרועה מנופף לכם: שלום! הכבשים שלי אוהבות אורחים', 4); } });
// ---------- the map of the whole area: always in the tool bar, with a "you are here" arrow ----------
const WMAP = (() => {
  const X0 = -420, X1 = 590, Z0 = -820, Z1 = 820, PX = 3, W = Math.round((X1 - X0) / PX), Hh = Math.round((Z1 - Z0) / PX), K = 3;
  const el = document.createElement('div'); el.style.cssText = 'position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(20,14,8,.55);direction:rtl';
  el.innerHTML = '<div style="position:relative;background:#f4ead0;border:5px solid #7a5230;border-radius:16px;padding:10px 12px 8px;box-shadow:0 10px 40px rgba(0,0,0,.5);max-width:96vw"><div style="display:flex;justify-content:space-between;align-items:center;font:800 20px sans-serif;color:#3a2a1a;margin-bottom:6px"><span>מפת האזור</span><span id="wmInfo" style="font:600 15px sans-serif"></span><span id="wmX" style="cursor:pointer;background:#7a5230;color:#fff;border-radius:10px;padding:2px 12px">✕</span></div><canvas id="wmC" style="display:block;width:auto;height:auto;max-width:92vw;max-height:80vh;border-radius:8px;touch-action:none"></canvas><div style="font:600 14px sans-serif;color:#5a4630;margin-top:5px;text-align:center">החץ האדום – אתם. לחצו על מקום במפה כדי לראות את הכיוון והמרחק אליו</div></div>';
  document.body.appendChild(el);
  const cv = el.querySelector('#wmC'), g = cv.getContext('2d'), info = el.querySelector('#wmInfo'); cv.width = W * K; cv.height = Hh * K;
  const M = { open: false, base: null, dest: null, t: 0 }, sx = x => (x - X0) / PX * K, sz = z => (z - Z0) / PX * K;
  const places = () => [
    { n: 'החניון', ic: '⛺', x: 0, z: 0 }, { n: 'הפסגה', ic: '⛰️', x: C.SUMMIT.x, z: C.SUMMIT.z }, { n: 'הגב', ic: '💧', x: GEV.x, z: GEV.z, live: true }, { n: 'נווה מדבר', ic: '🌴', x: OASIS.x, z: OASIS.z, live: true },
    { n: 'נחל קניוני', ic: '🧗', x: canIn.x, z: canIn.z, c: '#f08a24' }, { n: 'דיונות', ic: '🏂', x: EAST.DUNE.x, z: EAST.DUNE.z, c: '#c9a21a' }, { n: 'ים המלח', ic: '🌊', x: P4.shore.x + 22, z: 0, c: '#2a8ad8' },
    { n: 'מאהל בדואי', ic: '🛖', x: P4.tent.x, z: P4.tent.z, c: '#d0483a' }, { n: 'מסתור תצפית', ic: '👀', x: P4.hide.x, z: P4.hide.z, c: '#3a9a3a' }, { n: 'חורבה עתיקה', ic: '🏛️', x: P4.ruin.x, z: P4.ruin.z, c: '#8a4ac0' },
    { n: 'מכתש החולות', ic: '🧪', x: P5.crater.x, z: P5.crater.z, c: '#e05a9a' }, { n: 'הר התצפית', ic: '🔭', x: P5.look.x, z: P5.look.z, c: '#2ab0a0' }, { n: 'המעיין החם', ic: '♨️', x: P5.spring.x, z: P5.spring.z, c: '#9a9a9a' },
    { n: 'הבאר', ic: '🪣', x: P5.well.x, z: P5.well.z, c: '#3a5ad0' }, { n: 'נחל השיטפונות', ic: '🌧️', x: P5.wadi.x, z: P5.wadi.z, c: '#7a4a2a' }, { n: 'בריכת הבוץ', ic: '🖐️', x: P5.mud.x, z: P5.mud.z, c: '#5a5a5a' },
    { n: 'אתר המאובנים', ic: '🦴', x: P5.fossil.x, z: P5.fossil.z, c: '#b08a50' }, { n: 'מטע התמרים', ic: '🌴', x: P5.dates.x, z: P5.dates.z, c: '#2e8b57' }, { n: 'קשת הסלע', ic: '📣', x: P5.arch.x, z: P5.arch.z, c: '#ff7043' },
    { n: 'הטרקטורון', ic: '🏍️', x: ATV.x, z: ATV.z, live: true }, { n: 'הבאגי המעופף', ic: '🪂', x: FLY.x, z: FLY.z, live: true }, { n: 'הרועה והכבשים', ic: '🐑', x: FLOCK.x, z: FLOCK.z, live: true }, { n: 'הגמל', ic: '🐪', x: Life.dbg.CAMEL.x, z: Life.dbg.CAMEL.z, live: true }];
  function paintBase() {   // the ground, coloured by what it is: sand, dunes, mountains, water
    const c = document.createElement('canvas'); c.width = W; c.height = Hh; const b = c.getContext('2d'), im = b.createImageData(W, Hh), d = im.data;
    for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
      const x = X0 + (i + 0.5) * PX, z = Z0 + (j + 0.5) * PX, h = C.H(x, z, true), e = Math.min(Math.hypot(x, z) - 46, C.eastEdge(x, z)), sh = Math.max(-0.35, Math.min(0.35, (C.H(x + 2, z + 2, true) - h) * 0.12));
      let r = 232, gg = 208, bl = 160; const mk = smooth(0, 30, e), dk = C.duneK(x, z);
      if (dk > 0) { r += (246 - r) * dk; gg += (200 - gg) * dk; bl += (110 - bl) * dk; }
      if (z < -230) { const q = EAST.CRATER, dq = Math.hypot(x - q.x, z - q.z); if (dq < q.r) { const cq = [[214, 120, 100], [236, 200, 110], [176, 130, 200], [240, 232, 214]][Math.floor((h + 30) * 0.42 + 40) & 3], a = 0.75 * (1 - smooth(0.8, 1, dq / q.r)); r += (cq[0] - r) * a; gg += (cq[1] - gg) * a; bl += (cq[2] - bl) * a; } }
      else if (z > 380) { const a = 0.6 * (1 - smooth(12, 24, Math.abs(z - C.wadiZ(x)))); if (a > 0 && e < 0) { r += (250 - r) * a; gg += (244 - gg) * a; bl += (226 - bl) * a; } }
      r += (150 - r) * mk; gg += (112 - gg) * mk; bl += (80 - bl) * mk;
      const lt = 1 - sh * (0.5 + mk); r *= lt; gg *= lt; bl *= lt;
      if (x > EAST.SHORE && h < EAST.SEA && e < 6) { const dp = smooth(0, 4, EAST.SEA - h); r = 96 - 40 * dp; gg = 190 - 40 * dp; bl = 214 - 20 * dp; }
      const k = (i + j * W) * 4; d[k] = r; d[k + 1] = gg; d[k + 2] = bl; d[k + 3] = 255;
    }
    b.putImageData(im, 0, 0); return c;
  }
  function draw() {
    if (!M.base) M.base = paintBase();
    const p = player.position; g.imageSmoothingEnabled = true; g.drawImage(M.base, 0, 0, W * K, Hh * K);
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const q of POOLS) { g.fillStyle = '#3a9ac8'; g.beginPath(); g.arc(sx(q.x), sz(q.z), Math.max(5, q.r / PX * K), 0, 7); g.fill(); }
    g.fillStyle = '#3a9ac8'; g.beginPath(); g.arc(sx(EAST.POND.x), sz(EAST.POND.z), 6, 0, 7); g.fill();
    { g.strokeStyle = '#6a4a30'; g.lineWidth = 5; g.beginPath(); for (let s = 0; s <= CAN.END; s += 2) { const c = CAN.at(s); s ? g.lineTo(sx(c.x), sz(c.z)) : g.moveTo(sx(c.x), sz(c.z)); } g.stroke(); }   // the slot canyon
    const line = (pts, col, w, dash) => { g.setLineDash(dash || []); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(sx(q[0]), sz(q[1])) : g.moveTo(sx(q[0]), sz(q[1]))); g.stroke(); g.setLineDash([]); };
    line(C.TRAIL.map(q => [q.x !== undefined ? q.x : q[0], q.z !== undefined ? q.z : q[1]]), '#ffffff', 6); line(C.TRAIL.map(q => [q.x !== undefined ? q.x : q[0], q.z !== undefined ? q.z : q[1]]), '#d3261c', 3, [10, 8]);
    (W4.trails || []).forEach(tr => { line(tr.pts, '#ffffff', 6); line(tr.pts, tr.c, 3.5, [12, 8]); });
    const pl = places(); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const q of pl) {
      const X = sx(q.x), Y = sz(q.z); g.fillStyle = 'rgba(255,250,235,.92)'; g.strokeStyle = q.c || '#7a5230'; g.lineWidth = 3; g.beginPath(); g.arc(X, Y, q.live ? 17 : 23, 0, 7); g.fill(); g.stroke();
      g.font = (q.live ? 21 : 29) + 'px sans-serif'; g.fillStyle = '#000'; g.fillText(q.ic, X, Y + 1);
      if (!q.live && !q.sm) { g.font = '800 27px sans-serif'; g.lineWidth = 6; g.strokeStyle = 'rgba(255,250,235,.9)'; g.strokeText(q.n, X, Y + 40); g.fillStyle = '#3a2a1a'; g.fillText(q.n, X, Y + 40); }
    }
    const X = sx(p.x), Y = sz(p.z), yaw = player.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw);
    if (M.dest) {
      const q = pl.find(a => a.n === M.dest) || pl[0], dd = Math.round(Math.hypot(q.x - p.x, q.z - p.z)); line([[p.x, p.z], [q.x, q.z]], '#d0201a', 3, [6, 9]);
      info.textContent = dd < 6 ? 'הגעתם: ' + q.n : q.n + ' – ' + dd + ' מטר';
    } else info.textContent = '';
    const pulse = 1 + 0.12 * Math.sin(performance.now() / 180);
    g.fillStyle = 'rgba(208,32,26,.25)'; g.beginPath(); g.arc(X, Y, 22 * pulse, 0, 7); g.fill();
    g.fillStyle = '#d0201a'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(X + fx * 19, Y + fz * 19); g.lineTo(X - fx * 11 + fz * 11, Y - fz * 11 - fx * 11); g.lineTo(X - fx * 4, Y - fz * 4); g.lineTo(X - fx * 11 - fz * 11, Y - fz * 11 + fx * 11); g.closePath(); g.fill(); g.stroke();
    // north arrow
    g.fillStyle = '#3a2a1a'; g.font = '800 30px sans-serif'; g.fillText('צ', 40, 30); g.beginPath(); g.moveTo(40, 50); g.lineTo(28, 84); g.lineTo(52, 84); g.closePath(); g.fill();
  }
  M.toggle = () => { M.open = !M.open; el.style.display = M.open ? 'flex' : 'none'; if (M.open) { snd('pop'); draw(); star('worldmap'); } };
  M.tick = dt => { if (M.open && (M.t += dt) > 0.08) { M.t = 0; draw(); } };
  el.querySelector('#wmX').addEventListener('click', e => { e.stopPropagation(); M.toggle(); });
  el.addEventListener('pointerdown', e => { e.stopPropagation(); if (e.target === el) M.toggle(); });
  el.addEventListener('pointerup', e => e.stopPropagation()); el.addEventListener('click', e => e.stopPropagation());
  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width * cv.width, my = (e.clientY - r.top) / r.height * cv.height; let best = null, bd = 60;
    for (const q of places()) { const dd = Math.hypot(sx(q.x) - mx, sz(q.z) - my); if (dd < bd) { bd = dd; best = q; } }
    M.dest = best ? best.n : null; draw();
  });
  M.draw = draw;
  return M;
})();
W4.sug = () => {
  const p = player.position;
  if (C.duneK(p.x, p.z) > 0.2) return W4.board ? quietSug('בדיונות', 'טפסו לראש דיונה גבוהה, והתגלשו למטה במגלשת החול') : quietSug('בדיונות', 'מגלשות החול מחכות ליד הדגל הצהוב');
  if (p.x > P4.shore.x - 30) return quietSug('חוף ים המלח', 'היכנסו למים וצופו על הגב. לא מכניסים את הראש למים');
  return quietSug('המדבר הגדול', 'עקבו אחרי סימון השביל בצבע של המקום: כתום לנחל הקניוני, צהוב לדיונות, כחול לים המלח');
};
function eastKeep(p) {   // inside the open east: its edges, the canyon's rim and the deep water
  for (let i = 0; i < 3; i++) { const e = C.eastEdge(p.x, p.z); if (e <= -1.5) break; const gx = C.eastEdge(p.x + 0.5, p.z) - C.eastEdge(p.x - 0.5, p.z), gz = C.eastEdge(p.x, p.z + 0.5) - C.eastEdge(p.x, p.z - 0.5), L = Math.hypot(gx, gz) || 1; p.x -= gx / L * (e + 1.5); p.z -= gz / L * (e + 1.5); }   // back inside the open land
  p.x = Math.min(p.x, riding || special === atvMode ? P4.shore.x - 4 : EAST.XMAX);
  if (p.x > CAN.box[0] && p.x < CAN.box[1] && p.z > CAN.box[2] && p.z < CAN.box[3]) {
    const q = CAN.near(p.x, p.z), w = CAN.wt(Math.min(q.s, CAN.END)) + 0.9;
    if (q.s > 1.8 && q.s < CAN.END + 2 && Math.abs(q.u) < w) { const c = CAN.at(q.s), u = (q.u < 0 ? -1 : 1) * w; p.x = c.x + c.nx * u; p.z = c.z + c.nz * u; }
  }
}
function round4Tick(dt, t) {
  S.rideOK = true;   // the camel can be ridden from the very start
  const p = player.position, sc = KIDS[cur].scale, east = (p.x > 46 || Math.abs(p.z) > 200) && C.eastEdge(p.x, p.z) < 0;
  W4.eastK += ((east && (p.x > 70 || Math.abs(p.z) > 200) ? 1 : 0) - W4.eastK) * Math.min(1, dt * 0.8); W4fog = 1 - 0.7 * W4.eastK; W4run = 1 + 1.1 * W4.eastK;
  if (!W4sky) W4sky = scene.children.find(o => o.geometry && o.geometry.parameters && o.geometry.parameters.radius === 900); if (W4sky) { W4sky.position.x = p.x > 0 ? Math.max(0, p.x - 60) : Math.min(0, p.x + 60); W4sky.position.z = Math.sign(p.z) * Math.max(0, Math.abs(p.z) - 150); }
  if (W4.board && special !== boardMode) { const yaw = player.rotation.y; BOARD.mine.position.set(p.x - Math.sin(yaw) * 0.19 * sc, p.y + 0.62 * sc, p.z - Math.cos(yaw) * 0.19 * sc); BOARD.mine.rotation.set(1.42, yaw, 0); BOARD.mine.visible = !inWater && special !== floatMode; }
  FLOCK.tick(dt, t); WMAP.tick(dt); round5Tick(dt, t, east);
  if (W4.host) { const u = W4.host.userData; u.arms[0].rotation.x = near2(P4.tent.x, P4.tent.z, 7) ? -2.6 + Math.sin(t * 6) * 0.3 : -0.2; u.head.rotation.y = Math.sin(t * 0.5) * 0.3; }
  if (!started || special || busy || gliding || jumpT || !east) return;
  if (!riding && p.x > P4.shore.x - 2 && Hm(p.x, p.z) < EAST.SEA - 0.45 * sc) { floatStart(); return; }
  if (!riding && p.x > CAN.box[0] && p.x < CAN.box[1] && p.z > CAN.box[2] && p.z < CAN.box[3]) { const q = CAN.near(p.x, p.z); if (q.s > 0.3 && q.s < 1.8 && Math.abs(q.u) < 1.7) { canEnter(); return; } }
  const once = (id, r, x, z, a, b, n) => { if (!S.done[id] && near2(x, z, r)) { star(id, n); say(a, b); return true; } return false; };
  if (!S.done.east && p.x > 62) { star('east', 2); snd('ok'); say('המדבר הגדול!', 'מכאן אפשר להגיע לנחל הקניוני, לדיונות ולים המלח. הדגלים הגבוהים מסמנים כל מקום'); return; }
  if (once('canyonsee', 13, canIn.x, canIn.z, 'נחל קניוני!', 'ערוץ צר וחצוב בסלע, עם מפלים יבשים. נכנסים אליו ליד הדגל הכתום')) return;
  if (!S.done.dunesee && C.duneK(p.x, p.z) > 0.25) { star('dunesee'); say('דיונות ענק!', 'הרוח בנתה כאן הרי חול. אפשר להתגלש עליהם במגלשת חול'); return; }
  if (!S.done.seasee && p.x > P4.shore.x - 40) { star('seasee', 2); snd('ok'); say('ים המלח!', 'המלח הלבן מנצנץ על החוף. היכנסו למים ותראו מה קורה'); return; }
  if (once('tentsee', 13, P4.tent.x, P4.tent.z, 'מאהל בדואי!', 'אוהל ארוג משיער עיזים, עדר קטן וחמור. המארח מזמין אתכם לתה')) return;
  if (once('hidesee', 13, P4.hide.x, P4.hide.z, 'מקור מים במדבר!', 'חיות באות לכאן לשתות. מהמסתור אפשר לצפות בהן בלי להפריע')) return;
  once('ruinsee', 16, P4.ruin.x, P4.ruin.z, 'חורבה עתיקה!', 'שרידי מצודה על הגבעה. אולי נשאר משהו בין האבנים');
}

function round2Tick(dt, t) {
  for (const o of spuds) { const u = o.userData; if (!o.visible) continue; if (carried.includes(o)) u.inCoals = false; else if (u.inCoals && fire.lit) { u.bake += dt; u.mesh.material.color.lerpColors(FOIL, BAKED, Math.min(1, u.bake / 25)); if (!u.done && u.bake > 25) { u.done = true; snd('ok'); say('תפוח האדמה מוכן!', 'הוציאו אותו מהגחלים ואכלו'); } } }
  famTick(dt, t); sandTick(); round3Tick(dt, t); round4Tick(dt, t);
  const R = ROPE; if (!special || special.name !== 'rope') { R.w += (-(9.8 / R.L) * Math.sin(R.th) - 0.9 * R.w) * dt; R.th += R.w * dt; if (Math.abs(R.th) < 0.02 && Math.abs(R.w) < 0.02) R.th = Math.sin(t * 0.7) * 0.02; }
  ropeSet();
  const H2 = HAM; if (!special || special.name !== 'ham') { H2.sw += (-3.4 * H2.sway - 1.2 * H2.sw) * dt; H2.sway += H2.sw * dt; }
  H2.g.rotation.x = H2.sway;
  if (started && !special && !CIS.said.see && near2(CIS.x, CIS.z, 5)) { CIS.said.see = 1; star('cisfind'); say('מצאתם בור מים!', 'אפשר לרדת אליו בסולם'); }
  if (started && !special && !S.done.ropesee && near2(ROPE.x, ROPE.z, 4.5)) { star('ropesee'); say('חבל טרזן!', 'הוא תלוי על העץ הכי גבוה במדבר. אפשר להתנדנד עליו'); }
  if (started && !special && !S.done.hamsee && near2(HAM.x, HAM.z, 4)) { star('hamsee'); say('ערסל!', 'אפשר לשכב בו ולנוח'); }
}

Flora.init({ avoid: [{ x: CIS.x, z: CIS.z, r: 3.5 }, { x: HAM.x, z: HAM.z, r: 2.5 }, { x: ROPE.x, z: ROPE.z, r: 2.5 }, { x: CAR.x, z: CAR.z, r: 6.5 }, { x: signPt.x, z: signPt.z, r: 3 }, ...Peak.trailPts] });
hooks.tick = gameTick;
if (C.LITE) { // no shadow maps here, so everyone gets a soft dark spot on the ground instead
  const tex = C.canvasTex(64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const mk = sc => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); m.scale.setScalar(sc); m.renderOrder = 1; scene.add(m); return m; };
  const blobs = [{ o: player, m: mk(0.95) }, ...family.map(f => ({ o: f.m, m: mk(1.3) }))], bp = new THREE.Vector3();
  hooks.tick = (dt, t) => { gameTick(dt, t); for (const b of blobs) { b.o.getWorldPosition(bp); const gy = Hm(bp.x, bp.z); b.m.visible = b.o.visible && Math.abs(bp.y - gy) < 0.5; if (b.m.visible) b.m.position.set(bp.x, gy + 0.04, bp.z); } };
}
window.__dbg = { get voiceOpen() { return voiceOpen; }, voiceLog, C, S, fire, gear, items, act, use, keys, matchbox, player, carried, chooseKid, woods, stones, bag, tent, camera, fabricPart, poleParts, pegParts, corners, hammer, ringSlots, checkSpot, tentPoint, Hm, CAR, trunkPt, Life, Hunt, env, FX,
  get goal() { return goal; }, set goal(v) { goal = v; goalAge = 0; }, get step() { return step; }, get swimming() { return swimming; }, get onPlat() { return onPlat; }, get inWater() { return inWater; }, get match() { return match; }, get onTree() { return onTree; }, get inTent() { return inTent; }, get diveT() { return diveT; }, get swimLook() { return swimLook; }, get trailN() { return trailN; }, gems, groundFires, speak, star, PRIZES, annQ, booms, flies, mount, dismount, get riding() { return riding; }, get away() { return away; }, get focus() { return focus; }, voiceLog, VOICE, get lastSpoken() { return lastSpoken; }, get heVoice() { return heVoice && heVoice.name; }, get legend() { return legendEl.innerText; },
  api: { addToFire, ignite, toggleTrunk, foldTent, dropPart, tapPeg, openBag, fuelCount, ringCount, suggest, ringPlace } };
Object.defineProperties(window.__dbg, { gliding: { get: () => gliding }, lookK: { get: () => lookK }, panel: { get: () => panel }, camAct: { get: () => camAct }, stillT: { get: () => stillT }, voiceCur: { get: () => voiceCur }, voicePend: { get: () => voicePend } });
Object.defineProperties(window.__dbg, { FIRE: { get: () => FIRE }, special: { get: () => special }, acts: { get: () => actionList().map(a => a.text) }, occK: { get: () => occK }, findK: { get: () => findK }, idleT: { get: () => idleT, set: v => { idleT = v; } } });
Object.assign(window.__dbg, { SAND, family, logs, ROPE, HAM, CAVE, CIS, spuds, axe, vegBowl, treeStep, throwIt, caveEnter, cisEnter, ropeStart, hamStart, openCooler, chop, get platLvl() { return platLvl; }, get menu() { return menu; }, runAction, toolRun, helpNow, setFire, spots, Peak, startGlide, keepIn, Flora, plantUse, discover, openGuide, Guide, SEEN, openPicker, openSign, closePanel, actionCam, signPt, speak, pickList: () => pickList });

// ---------- the trip: chapters, riddles, prizes (quest.js) ----------
function sitAt(seat, secs, cb) {   // the kid sits down by the table for a while
  goal = null; carried.length = 0;
  special = { name: 'sit', sug: quietSug('בתיאבון!', 'כל המשפחה אוכלת יחד'), actions: () => [],
    tick(dt, t, p, kid) {
      p.x = seat.x; p.z = seat.z; baseY = Hm(seat.x, seat.z); p.y = baseY - 0.2 * KIDS[cur].scale; player.rotation.y = seat.yaw; kid.rotation.x = 0;
      if ((secs -= dt) <= 0) { special = null; p.y = baseY; hop = 1; snapCam(); updateLegend(); cb(); }
    },
    cam(dt) { _tv.set(seat.cx, baseY + 3.4, seat.cz); camera.position.lerp(_tv, Math.min(1, dt * 2.5)); _tv.set(seat.lx, baseY + 0.5, seat.lz); controls.target.lerp(_tv, Math.min(1, dt * 5)); },
    pose(u, t) { u.legs[0].rotation.x = u.legs[1].rotation.x = -1.45; u.arms[0].rotation.x = -0.5; u.arms[1].rotation.x = -1.2 + Math.sin(t * 5) * 0.5; } };
  updateLegend();
}
function campInfo() { return step === 'done' && FIRE ? { tx: tent.position.x, tz: tent.position.z, fx: FIRE.x, fz: FIRE.z } : null; }
function restoreCamp(c, lit) {   // a kid who comes back to the game finds the camp standing
  if (step !== 'bag' || FIRE) return;
  if (!c) {   // no saved place: a flat spot near the car
    let t = null, f = null;
    for (let r = 7; r < 20 && !t; r += 1.5) for (let a = 0; a < 6.28 && !t; a += 0.4) { const x = CAR.x - 6 + Math.cos(a) * r, z = CAR.z - 6 + Math.sin(a) * r; if (Math.hypot(x, z) < 30 && checkSpot(x, z).ok) t = { x, z }; }
    if (!t) return; tent.position.set(t.x, 0, t.z); step = 'open';
    for (let r = 4.5; r < 12 && !f; r += 1) for (let a = 0; a < 6.28 && !f; a += 0.4) { const x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r; if (fireSpotAt(x, z) === '') f = { x, z }; }
    step = 'bag'; if (!f) return; c = { tx: t.x, tz: t.z, fx: f.x, fz: f.z };
  }
  const k = checkSpot(c.tx, c.tz); tent.position.set(c.tx, k.y + 0.04, c.tz); tent.rotation.y = k.yaw;
  for (const st of k.inside) if (!st.userData.big) { st.position.x += 3; st.position.y = Hm(st.position.x, st.position.z) + st.userData.rest; }
  hF = hB = Ht; buildShell(); tent.visible = true;
  for (const e of ['F', 'B']) { ends[e].used = true; tentPoles[e].visible = true; }
  corners.forEach((cn, i) => { const o = pegParts[i]; cn.peg = o; Object.assign(o.userData, { placed: true, taps: 3, corner: cn, inTrunk: false }); o.visible = true; o.position.copy(tentPoint(cn.lx, cn.lz, 0.14)); o.position.y -= 0.18; o.userData.inner.rotation.set(0.12, 0, 0.1); cn.rope.visible = true; });
  poleParts.forEach(o => { o.userData.placed = true; o.visible = false; }); fabricPart.visible = false; foot.visible = false;
  finishG.visible = true; lampL.intensity = 2.6; fabricMat.emissiveIntensity = fabricMat2.emissiveIntensity = 0.34;
  hammer.visible = true; hammer.rotation.set(0, tent.rotation.y, Math.PI / 2); hammer.position.copy(tentPoint(1.6, L + 1.3, 0.04));
  bag.userData.inTrunk = false; bag.visible = true; bag.scale.set(1, 0.55, 1); bag.position.copy(tentPoint(-2.35, L + 1.3, bag.userData.rest)); bag.rotation.y = tent.rotation.y;
  step = 'done'; S.tentOnce = true; S.signRead = true;
  setFire(c.fx, c.fz);
  const pool = stones.filter(q => !q.userData.big && !q.userData.inRing && !q.userData.above && !q.userData.below).sort((a, b) => Math.hypot(a.position.x - c.fx, a.position.z - c.fz) - Math.hypot(b.position.x - c.fx, b.position.z - c.fz));
  ringSlots.forEach((q, i) => { const o = pool[i]; if (!o) return; const f = Math.max(1, 0.2 / (o.userData.rad / 1.15)); o.scale.multiplyScalar(f); o.userData.rest *= f; o.rotation.y = -q.a; o.position.set(q.x, Hm(q.x, q.z) + o.userData.rest * 0.8, q.z); q.stone = o; o.userData.inRing = true; o.userData.scorp = false; });
  const free = woods.filter(w => !w.userData.placed && !w.userData.log && w.visible !== false);
  free.filter(w => !w.userData.thick).slice(0, 7).forEach(addToFire); free.filter(w => w.userData.thick).slice(0, 5).forEach(addToFire);
  Object.assign(S.done, { tent: true, ring: true, wood: true, fire: true, sign: true }); S.everLit = true; fire.lit = !!lit;
}
let hikerOn = false;
function hikerGear() {   // the last prize: a backpack on the back and hiking boots
  if (hikerOn) return; hikerOn = true; const m = kidMeshes[cur], u = m.userData, bm = KM(0x2f7a4a), sm = KM(0xe0a030), boot = KM(0x6b4423);
  const pk = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.11), bm); pk.position.set(0, 0.6, -0.15); pk.castShadow = true; m.add(pk);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 10), sm); top.rotation.z = Math.PI / 2; top.position.set(0, 0.75, -0.15); m.add(top);
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.04), sm); pocket.position.set(0, 0.55, -0.22); m.add(pocket);
  for (const sx of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.26, 0.02), sm); st.position.set(sx * 0.085, 0.62, 0.1); m.add(st); }
  u.legs.forEach(p => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.1, 12), boot); b.position.set(0, -0.28, 0.005); p.add(b); const sh = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 8), boot); sh.scale.set(1, 0.8, 1.65); sh.position.set(0, -0.325, 0.03); p.add(sh); });
}
Quest.init({ S, player, showPanel, closePanel, speak, snd, say, hint, famCheer, tween, puff, moveTo, updateLegend, addGear, spots, gear, carried, fire, family, KIDS, CAR, CIS, Peak, Hunt, signPt, trunkPt, bag, tent, ringCount,
  note(a, b) { hudMain.textContent = a; hudSub.textContent = b; bannerT = 4; hintTimer = 0; },
  get FIRE() { return FIRE; }, get tentStep() { return step; }, get stillT() { return stillT; }, get special() { return special; }, get started() { return started; }, get inTent() { return inTent; }, get busy() { return busy; }, get gliding() { return !!gliding; },
  pegs: () => pegParts.filter(q => q.userData.taps >= 3).length, snake: () => Life.dbg.snakes[0], hop() { hop = 1; }, drop(o) { const i = carried.indexOf(o); if (i >= 0) carried.splice(i, 1); },
  free: () => started && !panel && !busy && !special && !inTent && !binoc && !gliding && !riding && !onTree && !Hunt.isOpen() && !jumpT && !swimming,
  fireworks(secs) { showT = secs; }, audio() { if (!AC) snd('tok'); return AC; }, sit: sitAt, campInfo, restoreCamp, hikerGear,
  sendDad(q) { const f = family[1]; f.tx = q.x; f.tz = q.z; f.wait = 0; f.stuck = 0; famBubble(f, '👉'); } });
Object.assign(NAMES, { table: 'את השולחן', dishes: 'את סל הכלים' });
window.__dbg.Quest = Quest;
if (C.LITE) touchUI = initTouch({ joy, keys, runAction, dirPress, panelEl, closePanel, isPanel: () => panel });
C.start();
Object.assign(window.__dbg, { CLIFF, CL, CRAG, cliffStart, rapStart, cliffTop, THERMS, skyOn, skyOff, SKY, AMB });
Object.assign(window.__dbg, { W4, CN, BOARD, P4, CANYON, canEnter, canRap, canLand, boardStart, boardEnd, floatStart, floatEnd, keepIn, round4Tick, snapCam, sp: () => special, canOut, FLOCK, WMAP, toolRun, W5, ATV, atvStart, atvEnd, eastKeep, FLY, flyStart, flyEnd, OMEGA, omegaStart, P5, SOUV, floatMode });
