// Desert animals: hyraxes, birds, a fox, snakes, scorpions and a camel.
import { THREE, scene, Hm, V, cyl, rr, env, TREES, HYRAX, OASIS, WADI, GEV, SUMMIT, trailAt, trailPoint } from './core.js';

let ctx;
const M = (color, rough = 0.9, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough }, extra));
const SPH = new THREE.SphereGeometry(1, 14, 10), CYL = new THREE.CylinderGeometry(1, 1, 1, 8), CONE = new THREE.ConeGeometry(1, 1, 8);
function part(parent, geo, mat, x, y, z, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m;
}
// a four-legged animal; its head points to local +z
function quad(o) {
  const g = new THREE.Group(), mat = M(o.col), u = { legs: [] }, top = o.leg + o.bw;
  part(g, SPH, mat, 0, top, 0, o.bw, o.bw * (o.flat || 1), o.len / 2);
  u.head = new THREE.Group(); u.head.position.set(0, top + o.neck, o.len / 2 + o.neckF); g.add(u.head);
  part(u.head, SPH, mat, 0, 0, 0, o.hd, o.hd * 0.9, o.hd * 1.15);
  part(u.head, SPH, mat, 0, -o.hd * 0.2, o.hd * (o.snout || 0.9), o.hd * 0.5, o.hd * 0.42, o.hd * 0.7);
  part(u.head, SPH, M(0x1a1412, 0.5), 0, -o.hd * 0.15, o.hd * ((o.snout || 0.9) + 0.62), o.hd * 0.17);
  u.eyeMat = M(0x14100c, 0.3, { emissive: o.glow || 0x000000, emissiveIntensity: 0 });
  for (const s of [-1, 1]) {
    part(u.head, SPH, u.eyeMat, s * o.hd * 0.48, o.hd * 0.22, o.hd * 0.7, o.hd * 0.15);
    if (o.ears === 'point') part(u.head, CONE, mat, s * o.hd * 0.5, o.hd * 1.05, -o.hd * 0.15, o.hd * 0.3, o.hd * 0.9, o.hd * 0.18);
    else part(u.head, SPH, mat, s * o.hd * 0.62, o.hd * 0.55, -o.hd * 0.1, o.hd * 0.26, o.hd * 0.26, o.hd * 0.1);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const pv = new THREE.Group(); pv.position.set(sx * o.bw * 0.55, top - o.bw * 0.3, sz * o.len * 0.32); g.add(pv);
    part(pv, CYL, mat, 0, -(o.leg + o.bw * 0.3) / 2, 0, o.legR, o.leg + o.bw * 0.3, o.legR); u.legs.push(pv);
  }
  if (o.tail === 'bushy') { part(g, SPH, mat, 0, top + o.bw * 0.2, -o.len / 2 - o.len * 0.28, o.bw * 0.5, o.bw * 0.5, o.len * 0.36); part(g, SPH, M(0xf4efe6), 0, top + o.bw * 0.25, -o.len / 2 - o.len * 0.6, o.bw * 0.34); }
  if (o.tail === 'thin') g.add(cyl(V(0, top, -o.len / 2), V(0, top - o.leg * 0.6, -o.len / 2 - 0.12), o.legR * 0.4, mat));
  g.userData = u; return g;
}
const walkLegs = (u, ph, amp) => u.legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI)) * amp; });
const pd = (o) => Math.hypot(o.position.x - ctx.player.position.x, o.position.z - ctx.player.position.z);

const hyraxes = [], birds = [], perched = [], snakes = [], scorps = [], foods = [];
let scare = 0;
const foodGeo = new THREE.SphereGeometry(0.06, 8, 6), foodMat = M(0xe8c98a, 0.8, { emissive: 0x6a4a1a, emissiveIntensity: 0.5 });
export function feed(x, z) {
  const m = new THREE.Mesh(foodGeo, foodMat); m.scale.set(1.3, 0.6, 1); m.castShadow = true; scene.add(m);
  const f = { x, z, m, age: 0 }; foods.push(f); return f;
}
function nearFood(x, z, r) {
  if (scare > 0) return null; let best = null, bd = r;
  for (const f of foods) if (f.age > 0.6) { const d = Math.hypot(f.x - x, f.z - z); if (d < bd) { bd = d; best = f; } }
  return best;
}
let lureF = null;
// standing still and quiet draws a nearby animal over (nobody feeds wild animals here)
export function lure(x, z) {
  if (x === null) { if (lureF) { foods.splice(foods.indexOf(lureF), 1); lureF = null; } return; }
  if (!lureF) { lureF = { x, z, m: null, age: 0, lure: true }; foods.push(lureF); } lureF.x = x; lureF.z = z;
}
function eat(f, who) {
  if (f.lure) { f.age = -14; ctx.star('quiet'); ctx.hint(who + ', כי עמדתם בשקט', 4.5); return; }
  const i = foods.indexOf(f); if (i < 0) return; foods.splice(i, 1); scene.remove(f.m); ctx.snd('eat'); ctx.star('feed'); ctx.hint(who + ' – יאמי!', 3.5);
}
// a loud shout: every animal close by runs away
export function shout() {
  const p = ctx.player.position, near = (x, z) => Math.hypot(x - p.x, z - p.z) < 13; let n = 0;
  scare = 5;
  if (fox.visible && near(fox.userData.st.x, fox.userData.st.z)) { fox.userData.st.flee = 3.5; n++; }
  for (const h of hyraxes) if (near(h.g.position.x, h.g.position.z)) { h.hide = 5; n++; }
  for (const b of perched) if (near(b.g.position.x, b.g.position.z)) { b.away = 14; n++; }
  for (const s of snakes) if (near(s.x, s.z)) { s.run = 4; s.cool = 6; s.a = Math.atan2(s.x - p.x, s.z - p.z); n++; }
  if (near(CAMEL.x, CAMEL.z)) { camelBack = 1.6; ctx.snd('grunt'); n++; }
  for (const r of roamers) if (r.g.visible && Math.hypot(r.x - p.x, r.z - p.z) < 20) { r.flee = 6.5; n++; }
  return n;
}
// what the binoculars are pointing at
export function spotted(o, d) {
  let best = null, ba = 0.075, bid = null;
  const test = (x, y, z, name, id) => {
    const vx = x - o.x, vy = y - o.y, vz = z - o.z, n = Math.hypot(vx, vy, vz); if (n < 3) return;
    const a = Math.acos(Math.min(1, (vx * d.x + vy * d.y + vz * d.z) / n)); if (a < ba) { ba = a; best = name + ' · ' + Math.round(n) + ' מטר'; bid = id; }
  };
  const g = (obj, id, h = 0.2) => test(obj.position.x, obj.position.y + h, obj.position.z, (INFO[id] || BIRDS[id]).name, id);
  if (fox.visible) g(fox, 'fox'); g(camel, 'camel', 1.5);
  for (const h of hyraxes) if (h.k > 0.5) g(h.g, 'hyrax', 0.1);
  for (const b of birds) if (b.g.visible) g(b.g, 'tristram', 0); for (const b of perched) g(b.g, 'babbler', 0);
  for (const s of snakes) test(s.x, Hm(s.x, s.z), s.z, INFO.snake.name, 'snake');
  for (const r of roamers) if (r.g.visible) g(r.g, r.id, 0.4); for (const b of ibexes) g(b.g, 'ibex', 0.5);
  for (const r of raptors) g(r.g, r.id, 0);
  return best;
}
let fox, foxSeen = false, camel, camelNeck = 0, camelBack = 0, camelPh = 0;
const CAMEL = { x: OASIS.x + 6.5, z: OASIS.z + 5.5, r: 1.2 };

function makeBird(col, kind) {
  const g = new THREE.Group(), mat = M(col);
  part(g, SPH, mat, 0, 0, 0, 0.06, 0.055, 0.12); part(g, SPH, mat, 0, 0.03, 0.11, 0.045); part(g, CONE, M(0xe8a82a), 0, 0.02, 0.17, 0.014, 0.05, 0.014).rotation.x = Math.PI / 2;
  g.userData.wings = [-1, 1].map(s => { const pv = new THREE.Group(); g.add(pv); part(pv, SPH, mat, s * 0.11, 0, 0, 0.12, 0.008, 0.06); if (kind === 'tristram') part(pv, SPH, M(0xf08a2a, 0.8, { emissive: 0x703000, emissiveIntensity: 0.5 }), s * 0.17, 0.004, 0, 0.055, 0.009, 0.04); return pv; });
  if (kind === 'babbler') part(g, SPH, mat, 0, 0.005, -0.18, 0.018, 0.012, 0.11);
  return g;
}
function makeSnake(x, z, loose) {
  const g = new THREE.Group(), mat = M(0xb89a5a, 0.6), dark = M(0x6a4a2a, 0.6);
  for (let i = 0; i < 14; i++) part(g, SPH, i % 3 === 1 ? dark : mat, 0, 0, 0, i ? 0.034 - i * 0.0016 : 0.042, 0.026, 0.045);
  if (!loose) scene.add(g); return { g, x, z, hx: x, hz: z, a: rr(0, 6), cool: 0, run: 0 };
}
function makeScorpion(loose) {
  const g = new THREE.Group(), mat = M(0x8a6a2a, 0.5, { emissive: 0x30ffd0, emissiveIntensity: 0 });
  part(g, SPH, mat, 0, 0.025, 0, 0.045, 0.02, 0.07);
  for (let i = 0; i < 5; i++) { const a = i * 0.5; part(g, SPH, mat, 0, 0.03 + Math.sin(a) * 0.09, -0.07 - Math.cos(a) * 0.05 + i * 0.012, 0.016); }
  for (const s of [-1, 1]) { g.add(cyl(V(s * 0.03, 0.025, 0.05), V(s * 0.07, 0.025, 0.11), 0.008, mat)); part(g, SPH, mat, s * 0.075, 0.025, 0.13, 0.018, 0.012, 0.028); }
  g.userData.mat = mat; g.visible = false; if (!loose) scene.add(g); return { g, t: 0, a: 0 };
}

export function init(c) {
  ctx = c;
  HYRAX.perches.slice(0, 5).forEach((p, i) => {
    const g = MK.hyrax();
    g.position.set(p.x, p.y, p.z); g.rotation.y = i * 1.9; scene.add(g); hyraxes.push({ g, y: p.y, hx: p.x, hz: p.z, x: p.x, z: p.z, ph: 0, hide: 0, k: 1 });
  });
  for (let i = 0; i < 6; i++) birds.push({ g: scene.add(makeBird(0x26262c, 'tristram')).children.slice(-1)[0], a: i * 1.05, r: 7 + i * 0.9, h: 13 + (i % 3) * 1.6, sp: 0.22 + i * 0.012 });
  [0, 2, 3, 5].forEach(k => { const t = TREES[k], y = Hm(t[0], t[1]) + 3.95 * t[2]; perched.push({ g: scene.add(makeBird(0x8a6a4a, 'babbler')).children.slice(-1)[0], x: t[0] + 0.8 * t[2], y, z: t[1] + 0.5 * t[2], away: 0, a: 0 }); });
  fox = MK.fox();
  fox.userData.st = { x: 14, z: 12, tx: 14, tz: 12, flee: 0, ph: 0 }; fox.visible = false; scene.add(fox);
  [[25, -2], [21, 12], [23, 30]].forEach(q => snakes.push(makeSnake(q[0] + 1, q[1])));
  for (let i = 0; i < 2; i++) scorps.push(makeScorpion());
  let n = 0;
  for (const s of ctx.stones) if (!s.userData.big && Math.hypot(s.position.x, s.position.z) > 11 && n < 7 && (ctx.stones.indexOf(s) % 5 === 0)) { s.userData.scorp = true; n++; }
  camel = MK.camel(); initWild(); initRaptors();
  camel.position.set(CAMEL.x, Hm(CAMEL.x, CAMEL.z), CAMEL.z); camel.rotation.y = -2.2; scene.add(camel);
}
let riding = false;
// the kid climbs on: from now on the camel goes wherever the kid steers it
export function ride(on) { riding = on; return { x: CAMEL.x, z: CAMEL.z, yaw: camel.rotation.y }; }
export const blockers = () => riding ? [] : [CAMEL];
export function use() {
  if (!camel || pd(camel) > 3.2) return false;
  camelNeck = 1; ctx.snd('grunt'); ctx.star('camel'); ctx.found('animals', 'camel', true); ctx.actionCam(4); ctx.say('הגמל אוהב ליטופים!', 'הוא שותה מהמעיין ונח בצל הדקלים'); return true;
}
export function reveal(x, z) {
  const s = scorps.find(q => !q.g.visible) || scorps[0];
  s.g.visible = true; s.g.scale.setScalar(1.6); s.g.position.set(x, Hm(x, z), z); s.t = 9; s.a = Math.atan2(x - ctx.player.position.x, z - ctx.player.position.z);
  ctx.found('animals', 'scorpion', true); ctx.hopBack(); ctx.snd('bad'); ctx.say('עקרב!', 'הוא התחבא מתחת לאבן. לא נוגעים – מתרחקים, והוא ילך לבד');
}

export function tick(dt, t) {
  const p = ctx.player.position, night = env.tod > 0.55;
  scare = Math.max(0, scare - dt);
  for (let i = foods.length - 1; i >= 0; i--) { const f = foods[i]; f.age += dt; if (f.age > 90 && !f.lure) { scene.remove(f.m); foods.splice(i, 1); } }
  for (const h of hyraxes) {
    const d = pd(h.g), food = nearFood(h.hx, h.hz, 12), home = Math.hypot(h.x - h.hx, h.z - h.hz);
    if (food || home > 0.05) {   // run down to the food, or back up to the rock
      const tx = food ? food.x : h.hx, tz = food ? food.z : h.hz, dx = tx - h.x, dz = tz - h.z, n = Math.hypot(dx, dz) || 1, st = Math.min(n, 2.4 * dt);
      h.x += dx / n * st; h.z += dz / n * st; h.ph += dt * 16; h.hide = 0; h.k = 1; h.g.scale.setScalar(1);
      const back = Math.hypot(h.x - h.hx, h.z - h.hz);
      h.g.position.set(h.x, back < 0.6 ? h.y : Hm(h.x, h.z), h.z); h.g.rotation.y = Math.atan2(dx, dz); walkLegs(h.g.userData, h.ph, 0.7);
      if (food && n < 0.35) eat(food, 'שפן הסלע התקרב אליכם');
      continue;
    }
    if (d < 5 && h.hide <= 0) { h.hide = 4; if (!h.said) { h.said = true; ctx.hint('שפני סלע! הם מתחבאים כשמתקרבים – הסתכלו עליהם מרחוק', 4); } }
    if (h.hide > 0 && d > 8) h.hide -= dt;
    h.k += ((h.hide > 0 ? 0.02 : 1) - h.k) * Math.min(1, dt * 6);
    h.g.scale.setScalar(Math.max(0.02, h.k)); h.g.position.y = h.y - (1 - h.k) * 0.25;
    h.g.userData.head.rotation.y = Math.sin(t * 0.7 + h.y * 9) * 0.6;
  }
  for (const b of birds) {
    b.a += dt * b.sp; const cx = Math.sin(t * 0.02) * 14, cz = Math.cos(t * 0.017) * 14;
    b.g.position.set(cx + Math.cos(b.a) * b.r, b.h + Math.sin(t * 0.5 + b.r) * 0.8, cz + Math.sin(b.a) * b.r); b.g.rotation.y = -b.a;
    b.g.userData.wings.forEach((w, i) => { w.rotation.z = Math.sin(t * 9 + b.r) * 0.7 * (i ? 1 : -1); });
    b.g.visible = !night;
  }
  for (const b of perched) {
    const d = Math.hypot(b.x - p.x, b.z - p.z), food = b.away > 0 ? null : nearFood(b.x, b.z, 13), bp = b.g.position;
    if (food || (b.away <= 0 && Math.hypot(bp.x - b.x, bp.y - b.y, bp.z - b.z) > 0.05 && b.flown)) {   // fly down to the food, or back to the branch
      const tx = food ? food.x : b.x, ty = food ? Hm(food.x, food.z) + 0.06 : b.y, tz = food ? food.z : b.z;
      const dx = tx - bp.x, dy = ty - bp.y, dz = tz - bp.z, n = Math.hypot(dx, dy, dz) || 1, st = Math.min(n, 5 * dt);
      bp.set(bp.x + dx / n * st, bp.y + dy / n * st, bp.z + dz / n * st); b.g.rotation.y = Math.atan2(dx, dz); b.flown = n > 0.06;
      b.g.userData.wings.forEach((w, i) => { w.rotation.z = Math.sin(t * 14) * 0.8 * (i ? 1 : -1); });
      if (food && n < 0.15) eat(food, 'הציפור התקרבה אליכם');
      continue;
    }
    if (d < 6 && b.away <= 0) { b.away = 14; }
    if (b.away > 0) {
      if (d > 9) b.away -= dt; b.a += dt * 1.3; const k = Math.min(1, (14 - b.away) * 0.8 + 0.2);
      b.g.position.set(b.x + Math.cos(b.a) * 4 * k, b.y + 2.5 * k + Math.sin(t) * 0.4, b.z + Math.sin(b.a) * 4 * k); b.g.rotation.y = -b.a;
      b.g.userData.wings.forEach((w, i) => { w.rotation.z = Math.sin(t * 12) * 0.8 * (i ? 1 : -1); });
      b.flown = true;
    } else { b.g.position.set(b.x, b.y, b.z); b.g.rotation.y = Math.sin(t * 0.4 + b.x) * 1.5; b.g.userData.wings.forEach(w => { w.rotation.z = 0; }); }
  }
  // the fox comes out at dusk and keeps its distance
  const f = fox.userData.st, on = env.tod > 0.4; fox.visible = on;
  if (on) {
    const d = Math.hypot(f.x - p.x, f.z - p.z), food = f.flee > 0 ? null : nearFood(f.x, f.z, 20);
    if (d < (food ? 1.6 : 5.5)) f.flee = 2.5;
    if (d < 13 && !foxSeen) { foxSeen = true; ctx.hint('שועל! הוא ביישן – אם מתקרבים אליו הוא בורח', 4.5); }
    if (f.flee > 0) { f.flee -= dt; const n = d || 1; f.tx = f.x + (f.x - p.x) / n * 6; f.tz = f.z + (f.z - p.z) / n * 6; }
    else if (food) { f.tx = food.x; f.tz = food.z; if (Math.hypot(f.tx - f.x, f.tz - f.z) < 0.45) eat(food, 'השועל התקרב אליכם'); }
    else if (Math.hypot(f.tx - f.x, f.tz - f.z) < 0.5 || d > 22) { const a = rr(0, 6.283), r = rr(9, 14); f.tx = p.x + Math.cos(a) * r; f.tz = p.z + Math.sin(a) * r; }
    const dx = f.tx - f.x, dz = f.tz - f.z, n = Math.hypot(dx, dz) || 1, sp = f.flee > 0 ? 5 : food ? 3 : 1.5;
    f.x += dx / n * sp * dt; f.z += dz / n * sp * dt; const rr0 = Math.hypot(f.x, f.z); if (rr0 > 45) { f.x *= 45 / rr0; f.z *= 45 / rr0; f.tx = 0; f.tz = 0; }
    f.ph += dt * sp * 6; fox.position.set(f.x, Hm(f.x, f.z), f.z);
    let da = Math.atan2(dx, dz) - fox.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); fox.rotation.y += da * Math.min(1, dt * 8);
    walkLegs(fox.userData, f.ph, 0.6); fox.userData.eyeMat.emissiveIntensity = night ? 2.5 : 0;
  }
  for (const s of snakes) {
    const d = Math.hypot(s.x - p.x, s.z - p.z); s.cool -= dt;
    if (d < 2.3 && s.cool <= 0) { s.cool = 7; s.run = 3; s.a = Math.atan2(s.x - p.x, s.z - p.z); ctx.found('animals', 'snake', true); ctx.hopBack(); ctx.snd('bad'); ctx.say('זהירות, נחש!', 'לא נוגעים ולא מתקרבים. מתרחקים לאט ונותנים לו ללכת'); }
    if (s.run > 0) s.run -= dt; else { s.a += Math.sin(t * 0.3 + s.hx) * dt * 0.6; if (Math.hypot(s.x - s.hx, s.z - s.hz) > 4) s.a = Math.atan2(s.hx - s.x, s.hz - s.z); }
    const sp = s.run > 0 ? 1.8 : 0.22; s.x += Math.sin(s.a) * sp * dt; s.z += Math.cos(s.a) * sp * dt;
    s.g.children.forEach((m, i) => {
      const back = i * 0.07, w = Math.sin(t * (s.run > 0 ? 14 : 4) - i * 0.75) * 0.045 * Math.min(1, i * 0.4);
      const x = s.x - Math.sin(s.a) * back + Math.cos(s.a) * w, z = s.z - Math.cos(s.a) * back - Math.sin(s.a) * w;
      m.position.set(x, Hm(x, z) + 0.026, z); m.rotation.y = s.a;
    });
  }
  for (const s of scorps) if (s.g.visible) {
    s.t -= dt; const x = s.g.position.x + Math.sin(s.a) * 0.45 * dt, z = s.g.position.z + Math.cos(s.a) * 0.45 * dt;
    s.g.position.set(x, Hm(x, z), z); s.g.rotation.y = s.a; s.g.scale.setScalar(1.6 * Math.min(1, s.t));
    s.g.userData.mat.emissiveIntensity = ctx.flashOn() ? 1.6 : 0;
    if (s.t <= 0) s.g.visible = false;
  }
  if (riding) {
    const moved = Math.hypot(p.x - CAMEL.x, p.z - CAMEL.z); CAMEL.x = p.x; CAMEL.z = p.z; camelBack = 0;
    camel.position.set(p.x, Hm(p.x, p.z), p.z); camel.rotation.y = ctx.player.rotation.y; camelPh += moved * 2.6; walkLegs(camel.userData, camelPh, moved > 1e-4 ? 0.35 : 0);
  } else { // the camel walks over to food, and backs off when shouted at
    const food = nearFood(CAMEL.x, CAMEL.z, 15), far = food && Math.hypot(food.x - OASIS.x, food.z - OASIS.z) > OASIS.r + 2.2;
    let dx = 0, dz = 0, sp = 0;
    if (camelBack > 0) { camelBack -= dt; dx = CAMEL.x - p.x; dz = CAMEL.z - p.z; sp = 1.6; }
    else if (far) { dx = food.x - CAMEL.x; dz = food.z - CAMEL.z; if (Math.hypot(dx, dz) < 1.9) { eat(food, 'הגמל התקרב אליכם'); camelNeck = 1; } else sp = 1.2; }
    if (sp) {
      const n = Math.hypot(dx, dz) || 1, nx = CAMEL.x + dx / n * sp * dt, nz = CAMEL.z + dz / n * sp * dt;
      if (Math.hypot(nx - OASIS.x, nz - OASIS.z) > OASIS.r + 1.5 && Math.hypot(nx, nz) < 44) { CAMEL.x = nx; CAMEL.z = nz; }
      camel.position.set(CAMEL.x, Hm(CAMEL.x, CAMEL.z), CAMEL.z); camelPh += dt * 5; walkLegs(camel.userData, camelPh, 0.35);
      if (camelBack <= 0) { let da = Math.atan2(dx, dz) - camel.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); camel.rotation.y += da * Math.min(1, dt * 3); }
    } else walkLegs(camel.userData, 0, 0);
  }
  tickWild(dt, t, p, night); tickRaptors(dt, t);
  camelNeck = Math.max(0, camelNeck - dt * 0.7);
  const ch = camel.userData.head; ch.rotation.x = Math.sin(t * 0.8) * 0.06 + Math.sin(camelNeck * Math.PI) * 0.5; ch.rotation.y = Math.sin(t * 0.33) * 0.4;
}
export const dbg = { get fox() { return fox; }, snakes, scorps, hyraxes, CAMEL, get roamers() { return roamers; }, get ibexes() { return ibexes; }, birds, perched };

export const near = () => !!camel && pd(camel) < 3.2;
export function animalNear() {
  const p = ctx.player.position, n = (x, z, r) => Math.hypot(x - p.x, z - p.z) < r;
  return (fox.visible && n(fox.position.x, fox.position.z, 13)) || n(CAMEL.x, CAMEL.z, 9) || hyraxes.some(h => h.k > 0.5 && n(h.g.position.x, h.g.position.z, 12)) ||
    perched.some(b => n(b.g.position.x, b.g.position.z, 9)) || snakes.some(s => n(s.x, s.z, 7)) || roamers.some(r => r.g.visible && n(r.x, r.z, 14));
}

// ---------- stage 3: the field guide's animals ----------
export const INFO = {
  hyrax: { name: 'שפן סלע', fact: 'הוא גר בין הסלעים ואוהב להתחמם בשמש. כשמתקרבים הוא מתחבא', where: 'מסתתר בין הסלעים הגדולים. הסתכלו מרחוק' },
  camel: { name: 'גמל', fact: 'הוא יכול ללכת ימים רבים בלי לשתות. בדבשת שלו יש שומן, לא מים', where: 'גר בנווה המדבר, ליד הדקלים' },
  gazelle: { name: 'צבי הנגב', fact: 'הוא רץ מהר מאוד וחי במדבר. הוא קטן ובהיר יותר מהצבי הארץ ישראלי, שחי בצפון ובמרכז הארץ', where: 'מסתובב במישור. עמדו בשקט והוא יתקרב' },
  ibex: { name: 'יעל', fact: 'הוא מטפס על מצוקים תלולים בלי ליפול. לזכר יש קרניים ארוכות ומעוקלות', where: 'עומד על המצוקים שמסביב. המשקפת תעזור' },
  fox: { name: 'שועל', fact: 'הוא יוצא לקראת ערב ויש לו זנב עבה. הוא ביישן מאוד', where: 'יוצא כשהשמש שוקעת, ושומר מרחק' },
  jackal: { name: 'תן זהוב', fact: 'הוא דומה לכלב קטן, ובלילה אפשר לשמוע אותו מיילל', where: 'יוצא רק בלילה, רחוק מהמחנה. המשקפת תעזור' },
  hyena: { name: 'צבוע מפוספס', fact: 'הוא יוצא רק בלילה ומנקה את המדבר משאריות. הוא מפחד מבני אדם', where: 'יוצא רק בלילה, רחוק מאוד מהמחנה. המשקפת תעזור' },
  snake: { name: 'נחש', fact: 'לא נוגעים ולא מתקרבים. מתרחקים לאט ונותנים לו ללכת', where: 'זוחל ליד הנחל היבש. שומרים מרחק' },
  bat: { name: 'עטלף חרקים', fact: 'ביום הוא ישן תלוי הפוך בתקרת המערה. בלילה הוא יוצא לצוד חרקים, ומוצא אותם בעזרת הד', where: 'ישן בתקרה של מערה חשוכה. צריך פנס' },
  scorpion: { name: 'עקרב', fact: 'הוא מתחבא מתחת לאבנים. לא נוגעים בו, והוא הולך לבד', where: 'מתחבא מתחת לאבנים קטנות' },
};
export const BIRDS = {
  tristram: { name: 'טריסטרמית', fact: 'ציפור שחורה עם כתם כתום בכנף. היא שורקת יפה ועפה בלהקה', where: 'להקה שחגה בשמיים ביום' },
  babbler: { name: 'זנבן', fact: 'ציפור חומה עם זנב ארוך. היא גרה על עצי השיטה, תמיד עם המשפחה', where: 'יושב על ענפי עצי השיטה' },
};
const dark = M(0x3a2e26), cream = M(0xf2ead8);
const neckOf = (g, o, r) => g.add(cyl(V(0, o.leg + o.bw, o.len / 2 - o.bw * 0.4), V(0, o.leg + o.bw + o.neck, o.len / 2 + o.neckF), r, M(o.col), r * 0.8));
const MK = {
  hyrax: () => quad({ col: 0x7a5a3c, len: 0.42, bw: 0.105, leg: 0.05, legR: 0.025, hd: 0.08, neck: 0.03, neckF: 0.02, ears: 'round', snout: 0.7 }),
  fox: () => quad({ col: 0xc8743a, len: 0.62, bw: 0.1, leg: 0.2, legR: 0.022, hd: 0.085, neck: 0.07, neckF: 0.05, ears: 'point', tail: 'bushy', glow: 0xffe08a, snout: 1.0 }),
  camel: () => {
    const g = quad({ col: 0xc9a46a, len: 1.9, bw: 0.42, leg: 1.05, legR: 0.105, hd: 0.2, neck: 1.0, neckF: 0.45, ears: 'round', tail: 'thin', snout: 1.25 });
    part(g, SPH, M(0xc9a46a), 0, 1.05 + 0.42 + 0.4, -0.1, 0.36, 0.4, 0.5); g.add(cyl(V(0, 1.5, 0.8), V(0, 2.4, 1.35), 0.15, M(0xc9a46a), 0.11)); return g;
  },
  gazelle: () => {
    const o = { col: 0xcfa878, len: 0.8, bw: 0.15, leg: 0.5, legR: 0.022, hd: 0.08, neck: 0.2, neckF: 0.12, ears: 'point', tail: 'thin', snout: 1.0 }, g = quad(o);
    neckOf(g, o, 0.04); part(g, SPH, cream, 0, o.leg + o.bw * 0.72, 0, o.bw * 0.86, o.bw * 0.7, o.len * 0.42); part(g, SPH, cream, 0, o.leg + o.bw * 1.1, -o.len / 2, o.bw * 0.6, o.bw * 0.6, 0.06);
    for (const s of [-1, 1]) { const h = part(g.userData.head, CONE, dark, s * 0.035, 0.16, -0.04, 0.013, 0.22, 0.013); h.rotation.x = -0.35; h.rotation.z = -s * 0.12; }
    return g;
  },
  ibex: () => {
    const o = { col: 0xa98458, len: 0.95, bw: 0.2, leg: 0.42, legR: 0.036, hd: 0.11, neck: 0.26, neckF: 0.12, ears: 'round', tail: 'thin', snout: 1.0 }, g = quad(o), hd = g.userData.head;
    neckOf(g, o, 0.085); part(hd, CONE, dark, 0, -0.16, 0.09, 0.025, 0.12, 0.025).rotation.x = Math.PI;
    const pt = (s, a) => V(s * (0.045 + a * 0.035), 0.09 + 0.34 * Math.sin(a), -0.34 * (1 - Math.cos(a)));
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) hd.add(cyl(pt(s, i * 0.33), pt(s, (i + 1) * 0.33), 0.03 - i * 0.003, dark, 0.027 - i * 0.003, 6));
    return g;
  },
  hyena: () => {
    const o = { col: 0xa39884, len: 0.95, bw: 0.2, leg: 0.44, legR: 0.04, hd: 0.13, neck: 0.15, neckF: 0.12, ears: 'point', tail: 'thin', glow: 0xd8ffb0, snout: 1.0 }, g = quad(o), top = o.leg + o.bw;
    neckOf(g, o, 0.1); for (const z of [-0.27, -0.1, 0.07, 0.24]) part(g, SPH, dark, 0, top, z, o.bw * 1.03, o.bw * 1.02, 0.028);
    part(g, SPH, dark, 0, top + o.bw * 0.9, 0.06, 0.035, 0.07, o.len * 0.42); part(g, SPH, dark, 0, top - 0.1, -o.len / 2 - 0.12, 0.05, 0.14, 0.06);
    g.userData.legs.forEach(l => part(l, SPH, dark, 0, -0.25, 0, o.legR * 1.08, 0.02, o.legR * 1.08)); return g;
  },
  jackal: () => {
    const o = { col: 0xb9985e, len: 0.7, bw: 0.115, leg: 0.27, legR: 0.024, hd: 0.09, neck: 0.1, neckF: 0.06, ears: 'point', tail: 'thin', glow: 0xffe08a, snout: 1.05 }, g = quad(o), top = o.leg + o.bw;
    neckOf(g, o, 0.06); part(g, SPH, M(0x5a5248), 0, top + o.bw * 0.4, -0.02, o.bw * 0.8, o.bw * 0.62, o.len * 0.4);
    part(g, SPH, M(0xb9985e), 0, top - 0.06, -o.len / 2 - 0.14, 0.045, 0.045, 0.16); part(g, SPH, dark, 0, top - 0.1, -o.len / 2 - 0.27, 0.035, 0.035, 0.06); return g;
  },
  snake: () => { const s = makeSnake(0, 0, true); s.g.children.forEach((m, i) => m.position.set(Math.sin(i * 0.75) * 0.05, 0.026, -i * 0.07)); return s.g; },
  scorpion: () => { const s = makeScorpion(true); s.g.visible = true; return s.g; },
  bat: () => { const g = makeBat(true); g.scale.setScalar(2.4); g.position.y = 0.1; return g; },
  tristram: () => makeBird(0x26262c, 'tristram'),
  babbler: () => makeBird(0x8a6a4a, 'babbler'),
};
export const model = id => MK[id]();
export function makeBat(spread) {
  const g = new THREE.Group(), m = M(0x4a3c34), wm = new THREE.MeshStandardMaterial({ color: 0x33291f, roughness: 1, side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), m); body.scale.set(0.8, 1.3, 0.8); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), m); head.position.y = 0.075; g.add(head); g.userData.wings = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.045, 6), m); e.position.set(s * 0.02, 0.112, 0); g.add(e);
    const pv = new THREE.Group(); pv.position.set(s * 0.03, 0.02, 0); const w = new THREE.Mesh(new THREE.CircleGeometry(0.15, 5, 0, Math.PI), wm); w.rotation.z = -s * Math.PI / 2; w.scale.y = 1.25; pv.add(w);
    pv.rotation.y = spread ? 0 : s * 1.35; g.add(pv); g.userData.wings.push(pv);
  }
  return g;
}

// animals that wander: gazelles by day, the jackals and the hyena only at night and far from people
const roamers = [], ibexes = [];
const freeAt = (x, z) => { const r = Math.hypot(x, z); return r > 9 && r < 44 && Math.hypot(x - GEV.x, z - GEV.z) > GEV.r + 3.5 && Math.hypot(x - OASIS.x, z - OASIS.z) > OASIS.r + 4; };
function addRoamer(id, x, z, o) { const g = MK[id](); g.visible = false; scene.add(g); roamers.push(Object.assign({ id, g, x, z, tx: x, tz: z, flee: 0, ph: 0, wait: 0 }, o)); }
function initWild() {
  addRoamer('gazelle', 24, 22, { shy: 7, sp: 1.3, run: 6.5, night: false, tame: true });
  addRoamer('gazelle', 27, 24, { shy: 7, sp: 1.3, run: 6.5, night: false, tame: true });
  addRoamer('gazelle', -20, -28, { shy: 7, sp: 1.3, run: 6.5, night: false, tame: true });
  addRoamer('jackal', -34, -8, { shy: 13, sp: 1.6, run: 5.5, night: true });
  addRoamer('jackal', 30, -20, { shy: 13, sp: 1.6, run: 5.5, night: true });
  addRoamer('hyena', -8, 38, { shy: 17, sp: 1.1, run: 4.5, night: true });
  // two ibexes stand on the rocks beside the summit trail
  for (const s of [0.5, 0.86]) for (let k = 0; k < 40; k++) {
    const q = trailPoint(s + (k % 5) * 0.012), a0 = k * 1.1, d = 6.5 + (k % 4) * 1.2, x = q.x + Math.cos(a0) * d, z = q.z + Math.sin(a0) * d;
    if (trailAt(x, z).d < 5.2 || Math.hypot(x - SUMMIT.x, z - SUMMIT.z) < 11 || Math.abs(Hm(x + 0.8, z) - Hm(x - 0.8, z)) + Math.abs(Hm(x, z + 0.8) - Hm(x, z - 0.8)) > 0.7) continue;
    const g = MK.ibex(); g.scale.setScalar(s > 0.6 ? 1.25 : 1.05); scene.add(g); ibexes.push({ g, x, z, a: Math.atan2(z, x), r: Math.hypot(x, z), ph: k * 1.7, wph: 0 }); break;
  }
  // ibexes stand on flat rock benches up on the canyon walls
  for (let k = 0; k < 90 && ibexes.length < 5; k++) {
    const a = 0.7 + k * 2.4, r = 57 + (k % 8) * 2.3, x = Math.cos(a) * r, z = Math.sin(a) * r, h = Hm(x, z);
    if (h < 2.6 || Math.abs(Hm(Math.cos(a) * (r + 0.8), Math.sin(a) * (r + 0.8)) - Hm(Math.cos(a) * (r - 0.8), Math.sin(a) * (r - 0.8))) > 0.5) continue;
    if (ibexes.some(q => Math.hypot(q.x - x, q.z - z) < 14)) continue;
    const g = MK.ibex(); g.scale.setScalar(k % 2 ? 1.25 : 1.05); scene.add(g); ibexes.push({ g, x, z, a, r, ph: k * 1.7, wph: 0 });
  }
}
function tickWild(dt, t, p, night) {
  for (const r of roamers) {
    const on = r.night ? night : true; r.g.visible = on; if (!on) continue;
    const d = Math.hypot(r.x - p.x, r.z - p.z), food = r.tame && r.flee <= 0 ? nearFood(r.x, r.z, 18) : null;
    if (d < (food ? 1.3 : r.shy)) r.flee = 2.5;
    if (r.flee > 0) { r.flee -= dt; r.wait = 0; const n = d || 1; r.tx = r.x + (r.x - p.x) / n * 8; r.tz = r.z + (r.z - p.z) / n * 8; }
    else if (food) { r.tx = food.x; r.tz = food.z; r.wait = 0; if (Math.hypot(r.tx - r.x, r.tz - r.z) < 0.9) { eat(food, 'הצבי התקרב אליכם'); ctx.found('animals', r.id); } }
    else if (r.wait > 0) r.wait -= dt;
    else if (Math.hypot(r.tx - r.x, r.tz - r.z) < 0.6) {
      r.wait = rr(2, 7);
      for (let k = 0; k < 8; k++) { const a = rr(0, 6.283), q = rr(4, 12), x = r.x + Math.cos(a) * q, z = r.z + Math.sin(a) * q; if (freeAt(x, z) && Math.hypot(x - p.x, z - p.z) > r.shy + 3) { r.tx = x; r.tz = z; break; } }
    }
    const dx = r.tx - r.x, dz = r.tz - r.z, n = Math.hypot(dx, dz), sp = r.flee > 0 ? r.run : food ? 2.2 : r.sp, go = r.wait <= 0 && n > 0.1;
    if (go) {
      r.x += dx / n * sp * dt; r.z += dz / n * sp * dt; const q = Math.hypot(r.x, r.z); if (q > 44) { r.x *= 44 / q; r.z *= 44 / q; r.tx = r.x * 0.6; r.tz = r.z * 0.6; }
      r.ph += dt * sp * 6; let da = Math.atan2(dx, dz) - r.g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); r.g.rotation.y += da * Math.min(1, dt * 7);
    }
    r.g.position.set(r.x, Hm(r.x, r.z), r.z); walkLegs(r.g.userData, r.ph, go ? 0.55 : 0);
    r.g.userData.head.rotation.y = go ? 0 : Math.sin(t * 0.6 + r.tx) * 0.7; r.g.userData.eyeMat.emissiveIntensity = night ? 2.5 : 0;
  }
  for (const b of ibexes) {
    const w = Math.sin(t * 0.05 + b.ph), a = b.a + w * 2.2 / b.r, x = Math.cos(a) * b.r, z = Math.sin(a) * b.r, mv = Math.abs(Math.cos(t * 0.05 + b.ph)) > 0.35;
    b.x = x; b.z = z; b.g.position.set(x, Hm(x, z), z); b.wph += mv ? dt * 5 : 0; walkLegs(b.g.userData, b.wph, mv ? 0.4 : 0);
    b.g.rotation.y = mv ? Math.atan2(-Math.sin(a), Math.cos(a)) + (Math.cos(t * 0.05 + b.ph) > 0 ? 0 : Math.PI) : Math.atan2(-x, -z); b.g.userData.head.rotation.y = Math.sin(t * 0.4 + b.ph) * 0.6;
  }
}
// every animal that can be seen right now, and from how far the kid can make it out
export function sightings() {
  const out = [], add = (tab, id, o, h, r) => out.push({ tab, id, x: o.x, y: o.y + h, z: o.z, r });
  if (fox.visible) add('animals', 'fox', fox.position, 0.3, 15);
  if (camel) add('animals', 'camel', camel.position, 1.5, 9);
  for (const h of hyraxes) if (h.k > 0.5) add('animals', 'hyrax', h.g.position, 0.15, 13);
  for (const r of roamers) if (r.g.visible) add('animals', r.id, r.g.position, 0.5, r.id === 'gazelle' ? 18 : 30);
  for (const b of ibexes) add('animals', 'ibex', b.g.position, 0.6, 40);
  for (const s of snakes) out.push({ tab: 'animals', id: 'snake', x: s.x, y: Hm(s.x, s.z) + 0.1, z: s.z, r: 7 });
  for (const b of perched) add('birds', 'babbler', b.g.position, 0, 10);
  for (const b of birds) if (b.g.visible) add('birds', 'tristram', b.g.position, 0, 14);
  for (const r of raptors) add('birds', r.id, r.g.position, 0, r.see);
  return out;
}
// something landed with a thud: the animals around it run off
export function scareAt(x, z, rad) {
  const near = (ax, az) => Math.hypot(ax - x, az - z) < rad; let n = 0;
  if (fox.visible && near(fox.userData.st.x, fox.userData.st.z)) { fox.userData.st.flee = 3.5; n++; }
  for (const h of hyraxes) if (near(h.g.position.x, h.g.position.z)) { h.hide = 5; n++; }
  for (const b of perched) if (near(b.g.position.x, b.g.position.z)) { b.away = 14; n++; }
  for (const s of snakes) if (near(s.x, s.z)) { s.run = 4; s.cool = 6; s.a = Math.atan2(s.x - x, s.z - z); n++; }
  for (const r of roamers) if (r.g.visible && near(r.x, r.z)) { r.flee = 4; n++; }
  return n;
}
// the closest animal the kid has not met yet, for "what is this animal?"
export function nearAnimal(seen) {
  const p = ctx.player.position; let best = null, bd = 1e9;
  const t = (tab, id, x, z, r) => { const d = Math.hypot(x - p.x, z - p.z); if (d < r && d < bd && !seen(tab, id)) { bd = d; best = [tab, id]; } };
  if (fox.visible) t('animals', 'fox', fox.position.x, fox.position.z, 15);
  for (const h of hyraxes) if (h.k > 0.5) t('animals', 'hyrax', h.g.position.x, h.g.position.z, 13);
  for (const r of roamers) if (r.g.visible) t('animals', r.id, r.x, r.z, r.id === 'gazelle' ? 18 : 30);
  for (const b of ibexes) t('animals', 'ibex', b.x, b.z, 40);
  for (const s of snakes) t('animals', 'snake', s.x, s.z, 7);
  for (const b of perched) t('birds', 'babbler', b.g.position.x, b.g.position.z, 9);
  for (const b of birds) if (b.g.visible) t('birds', 'tristram', b.g.position.x, b.g.position.z, 11);
  for (const r of raptors) t('birds', r.id, r.g.position.x, r.g.position.z, r.see);
  return best;
}

// ---------- stage 4: birds of prey over the cliffs ----------
Object.assign(BIRDS, {
  vulture: { name: 'נשר מקראי', fact: 'העוף הדורס הגדול בארץ. מוטת הכנפיים שלו יותר משני מטרים וחצי, והוא דואה כמעט בלי לנפנף', where: 'חג גבוה מעל הפסגה' },
  eagle: { name: 'עיט זהוב', fact: 'צייד חזק עם ראייה חדה מאוד. הוא רואה טרף קטן ממרחק גדול', where: 'חג מעל המצוקים שבצפון' },
  buzzard: { name: 'עקב עיטי', fact: 'עוף דורס בצבע חום כתום. הוא צד מכרסמים ולטאות במדבר', where: 'דואה מעל הנחל היבש' },
  kestrel: { name: 'בז אדום', fact: 'בז קטן שיודע לרחף במקום אחד באוויר, כמו מסוק, ולחפש אוכל למטה', where: 'מרחף מעל המישור, לא רחוק מהחניון' },
  rakham: { name: 'רחם', fact: 'נשר קטן ולבן עם פנים צהובות. הוא יודע לשבור ביצים בעזרת אבן', where: 'חג ליד הפסגה' },
});
const RBOX = new THREE.BoxGeometry(1, 1, 1);
const RAP = {
  vulture: { s: 3.0, body: 0xb08a5a, flight: 0x33271f, head: 0xece4d2, tail: 0x33271f, beak: 0x6a6a5a, tl: 0.16, ch: 1.25, dih: 0.13 },
  eagle: { s: 2.4, body: 0x4a3424, flight: 0x2a1d14, head: 0xc79a4a, tail: 0x3a2a1c, beak: 0xe0b020, tl: 0.2, ch: 1.05, dih: 0.1 },
  buzzard: { s: 1.8, body: 0xb8703a, flight: 0x3a2a20, head: 0xe0c9a0, tail: 0xe8b98a, beak: 0x4a4a4a, tl: 0.19, ch: 1, dih: 0.12 },
  kestrel: { s: 1.0, body: 0xa8552c, flight: 0x2e2a2a, head: 0x8a94a0, tail: 0x8a94a0, beak: 0x4a4a4a, tl: 0.3, ch: 0.7, dih: 0.04, pointed: true },
  rakham: { s: 2.0, body: 0xf2ecdc, flight: 0x1c1c1c, head: 0xf0c020, tail: 0xf2ecdc, beak: 0x3a3a3a, tl: 0.2, ch: 1, dih: 0.08 },
};
function makeRaptor(id) {
  const q = RAP[id], s = q.s, g = new THREE.Group(), body = M(q.body), fl = M(q.flight); g.rotation.order = 'YXZ';
  part(g, SPH, body, 0, 0, 0, 0.055 * s, 0.048 * s, 0.17 * s); part(g, SPH, M(q.head), 0, 0.014 * s, 0.17 * s, 0.04 * s);
  part(g, CONE, M(q.beak), 0, 0.006 * s, 0.218 * s, 0.013 * s, 0.045 * s, 0.013 * s).rotation.x = Math.PI / 2;
  part(g, RBOX, M(q.tail), 0, 0, -(0.14 + q.tl / 2) * s, 0.1 * s, 0.008 * s, q.tl * s);
  if (id === 'kestrel') part(g, RBOX, M(0x1c1c1c), 0, 0.001, -(0.14 + q.tl) * s, 0.102 * s, 0.009 * s, 0.04 * s);   // the dark band at the end of its tail
  g.userData.wings = [-1, 1].map(sd => {
    const pv = new THREE.Group(); pv.position.set(sd * 0.04 * s, 0.012 * s, 0.02 * s); g.add(pv);
    part(pv, RBOX, body, sd * 0.23 * s, 0, 0.035 * s, 0.46 * s, 0.012 * s, 0.1 * s * q.ch); part(pv, RBOX, fl, sd * 0.235 * s, -0.001, -0.06 * s * q.ch, 0.47 * s, 0.01 * s, 0.12 * s * q.ch);
    if (q.pointed) part(pv, RBOX, fl, sd * 0.5 * s, 0, 0, 0.12 * s, 0.009 * s, 0.07 * s).rotation.y = sd * 0.5;
    else for (let i = 0; i < 4; i++) part(pv, RBOX, fl, sd * 0.5 * s, 0, (0.07 - i * 0.05) * s * q.ch, 0.11 * s, 0.008 * s, 0.026 * s).rotation.y = sd * (0.25 - i * 0.2);   // the spread "fingers" at the wing tip
    return pv;
  });
  g.userData.dih = q.dih; g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  return g;
}
for (const id in RAP) MK[id] = () => makeRaptor(id);
const raptors = [];
function initRaptors() {
  const add = (id, o) => { const g = MK[id](); scene.add(g); raptors.push(Object.assign({ id, g, a: raptors.length * 1.9, x: o.cx, z: o.cz, yaw: 0, w: 0, tx: o.cx, tz: o.cz }, o)); };
  add('vulture', { cx: SUMMIT.x + 8, cz: SUMMIT.z + 10, R: 22, y: SUMMIT.h + 15, sp: 0.2, see: 36 });
  add('vulture', { cx: SUMMIT.x - 2, cz: SUMMIT.z - 4, R: 33, y: SUMMIT.h + 21, sp: -0.15, see: 36 });
  add('rakham', { cx: -68, cz: -12, R: 17, y: SUMMIT.h + 6, sp: 0.27, see: 30 });
  add('eagle', { cx: -42, cz: 52, R: 28, y: 30, sp: -0.18, see: 34 });
  add('buzzard', { cx: 26, cz: 6, R: 20, y: 19, sp: 0.24, see: 27 });
  add('kestrel', { cx: -8, cz: -24, R: 9, y: 9, sp: 0, hover: true, see: 17 });
}
function tickRaptors(dt, t) {
  for (const r of raptors) {
    let flap, bank = 0, y = r.y;
    if (r.hover) {   // the kestrel hangs in one place on fast wings, then slips over to a new spot
      if ((r.w -= dt) <= 0) { r.w = 6 + Math.random() * 4; const a = Math.random() * 6.28, d = Math.random() * r.R; r.tx = r.cx + Math.cos(a) * d; r.tz = r.cz + Math.sin(a) * d; }
      const dx = r.tx - r.x, dz = r.tz - r.z, n = Math.hypot(dx, dz), mv = n > 0.3;
      if (mv) { const st = Math.min(n, 5 * dt); r.x += dx / n * st; r.z += dz / n * st; r.yaw = Math.atan2(dx, dz); }
      y += Math.sin(t * 1.3) * 0.25; flap = mv ? Math.sin(t * 14) * 0.4 : Math.sin(t * 34) * 0.38;
    } else {         // the big ones circle on the warm air, wings held still
      r.a += r.sp * dt; r.x = r.cx + Math.cos(r.a) * r.R; r.z = r.cz + Math.sin(r.a) * r.R;
      const sg = Math.sign(r.sp); r.yaw = Math.atan2(-Math.sin(r.a) * sg, Math.cos(r.a) * sg); bank = sg * 0.3;
      y += Math.sin(t * 0.21 + r.a) * 1.6; const beat = Math.sin(t * 0.13 + r.R); flap = Math.sin(t * 0.7 + r.R) * 0.03 + (beat > 0.93 ? Math.sin(t * 7) * 0.3 : 0);
    }
    r.g.position.set(r.x, y, r.z); r.g.rotation.set(0, r.yaw, bank);
    r.g.userData.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (r.g.userData.dih + flap); });
  }
}
