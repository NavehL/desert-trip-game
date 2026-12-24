// Treasure hunts: a drawn map, three hidden chests and a surprise in each.
import { THREE, scene, camera, Hm, rr, env, TREES, HYRAX, OASIS, GEV, CAIRN, WADI } from './core.js';
import { makeChest } from './gear.js';

let ctx, open = false, showMe = 0;
const avail = () => Math.min(SPOTS.length, ctx.S.maps);   // each map prize shows one more treasure
const SPOTS = [[-27, -25], [25, 22], [36, -12]];
const chest = makeChest(); chest.visible = false; scene.add(chest);
const st = { idx: 0, found: false, opened: false, near: false };
const meteors = []; let shower = 0, nextMeteor = 0;

const css = document.createElement('style');
css.textContent = `#map{position:fixed;inset:0;z-index:15;display:none;align-items:center;justify-content:center;background:rgba(8,6,4,.55);font-family:-apple-system,"Heebo","Arial Hebrew",sans-serif}
#map .sheet{background:#ead9ae;border-radius:10px;padding:14px 14px 10px;box-shadow:0 20px 60px rgba(0,0,0,.6);text-align:center;color:#4a3518}
#map canvas{display:block;width:min(74vh,88vw);height:min(74vh,88vw);border:3px solid #8a6a3a;border-radius:6px}
#map h2{margin:0 0 8px;font-size:20px} #map button{margin:10px 6px 0;font:700 15px inherit;padding:8px 18px;border-radius:999px;border:0;background:#8a5a2a;color:#fff;cursor:pointer}`;
document.head.appendChild(css);
const el = document.createElement('div'); el.id = 'map';
el.innerHTML = '<div class="sheet"><h2 id="mapTitle"></h2><canvas width="640" height="640"></canvas><button id="mapMe">איפה אני?</button><button id="mapClose">סגירה (צ)</button></div>';
document.body.appendChild(el);
const cv = el.querySelector('canvas'), g = cv.getContext('2d'), S = 640, K = S / 100;
const mx = x => (x + 50) * K, my = z => (z + 50) * K;
el.querySelector('#mapClose').addEventListener('click', () => toggleMap());
el.querySelector('#mapMe').addEventListener('click', e => { e.target.blur(); showMe = 4; draw(); });

function icon(x, z, ch, size = 26) { g.font = size + 'px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, mx(x), my(z)); }
function label(x, z, text) { g.font = '600 15px -apple-system, Arial Hebrew, sans-serif'; g.fillStyle = '#4a3518'; g.textAlign = 'center'; g.fillText(text, mx(x), my(z) + 24); }
function draw() {
  g.fillStyle = '#ead9ae'; g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(120,90,50,.25)'; g.lineWidth = 1;
  for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(rr(0, S), rr(0, S), rr(20, 90), 0, 7); g.stroke(); }
  g.strokeStyle = '#8a6a3a'; g.lineWidth = 3; g.setLineDash([10, 7]); g.beginPath(); g.arc(S / 2, S / 2, 46 * K, 0, 7); g.stroke(); g.setLineDash([]);
  g.strokeStyle = '#b9a47a'; g.lineWidth = 5.2 * K; g.lineCap = g.lineJoin = 'round'; g.beginPath(); WADI.forEach((q, i) => i ? g.lineTo(mx(q[0]), my(q[1])) : g.moveTo(mx(q[0]), my(q[1]))); g.stroke();
  g.strokeStyle = '#f4ead0'; g.lineWidth = 2; g.setLineDash([4, 6]); g.beginPath(); WADI.forEach((q, i) => i ? g.lineTo(mx(q[0]), my(q[1])) : g.moveTo(mx(q[0]), my(q[1]))); g.stroke(); g.setLineDash([]);
  label(22, 4, 'נחל יבש');
  for (const q of [GEV, OASIS]) { g.fillStyle = '#3f8fa8'; g.beginPath(); g.arc(mx(q.x), my(q.z), (q.r + 0.6) * K, 0, 7); g.fill(); }
  label(GEV.x, GEV.z, 'גב מים'); icon(OASIS.x - 5, OASIS.z - 2, '🌴'); icon(OASIS.x + 5, OASIS.z - 1, '🌴'); label(OASIS.x, OASIS.z + 2, 'נווה מדבר'); icon(OASIS.x + 6.5, OASIS.z + 5.5, '🐪', 24);
  TREES.forEach((t, i) => icon(t[0], t[1], '🌳', 12 + t[2] * 12)); label(-30, -22 + 2, 'השיטה הגדולה');
  icon(HYRAX.x, HYRAX.z, '🪨', 30); label(HYRAX.x, HYRAX.z + 1, 'סלעי השפנים');
  icon(CAIRN.x, CAIRN.z, '🗿', 22); label(CAIRN.x, CAIRN.z, "רוג'ום עתיק");
  icon(0, 0, '🔥', 22); icon(8.2, 8.6, '🚙', 24); label(3, 6, 'החניון');
  g.fillStyle = '#4a3518'; g.font = '700 22px serif'; g.fillText('צ', S - 40, 34); g.beginPath(); g.moveTo(S - 40, 46); g.lineTo(S - 48, 70); g.lineTo(S - 32, 70); g.closePath(); g.fill();
  if (st.idx < avail()) {
    const q = SPOTS[st.idx]; g.strokeStyle = '#c0281e'; g.lineWidth = 6; g.beginPath();
    g.moveTo(mx(q[0]) - 12, my(q[1]) - 12); g.lineTo(mx(q[0]) + 12, my(q[1]) + 12); g.moveTo(mx(q[0]) + 12, my(q[1]) - 12); g.lineTo(mx(q[0]) - 12, my(q[1]) + 12); g.stroke();
  }
  for (const m of ctx.marks ? ctx.marks() : []) { g.strokeStyle = m.ok ? '#2f8a3a' : '#c0281e'; g.lineWidth = 5; g.beginPath(); g.arc(mx(m.x), my(m.z), 26, 0, 7); g.stroke(); if (m.label) label(m.x, m.z, m.label); if (m.ok) icon(m.x + 4, m.z - 4, '✅', 20); }
  if (showMe > 0) { const p = ctx.player.position; g.fillStyle = '#1f6fd0'; g.beginPath(); g.arc(mx(p.x), my(p.z), 9, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); }
  el.querySelector('#mapTitle').textContent = st.idx >= SPOTS.length ? 'מצאתם את כל המטמונים!' : st.idx < avail() ? `מפת המטמון · מטמון ${st.idx + 1} מתוך ${SPOTS.length}` : 'מפת האזור';
}
export function toggleMap() {
  if (!ctx.S.inv.map) { ctx.hint('אין לכם מפה עדיין. אספו 3 כוכבים כדי לקבל אותה', 3); return; }
  open = !open; el.style.display = open ? 'flex' : 'none'; if (open) { showMe = 0; draw(); ctx.snd('pop'); }
}
export const isOpen = () => open;
export function meteors2(s) { shower = s; }
export function init(c) { ctx = c; }

function placeChest() {
  const q = SPOTS[st.idx]; chest.position.set(q[0], Hm(q[0], q[1]) - 0.5, q[1]); chest.rotation.y = rr(0, 6); chest.userData.lid.rotation.x = 0; chest.userData.glow.intensity = 0;
  chest.visible = true; st.found = true; st.opened = false; ctx.snd('ok');
  ctx.tween(0.8, k => { chest.position.y = Hm(q[0], q[1]) - 0.5 + 0.5 * k; });
  ctx.say('מצאתם את המטמון!', 'גשו אל התיבה וגלו מה יש בפנים');
}
export function use() {
  if (!st.found || st.opened) return false;
  const p = ctx.player.position; if (Math.hypot(p.x - chest.position.x, p.z - chest.position.z) > 2.2) return false;
  st.opened = true; ctx.snd('ok'); ctx.tween(0.6, k => { chest.userData.lid.rotation.x = -1.9 * k; chest.userData.glow.intensity = 6 * k; });
  const i = st.idx; st.idx++; ctx.star('chest' + i, 2);
  setTimeout(() => {
    if (i === 0) { ctx.S.inv.kite = true; ctx.say('בתיבה היה עפיפון!', 'הוא מחכה לכם בצד המסך'); }
    else if (i === 1) { ctx.S.inv.harmonica = true; ctx.say('בתיבה הייתה מפוחית!', 'היא מחכה לכם בצד המסך'); }
    else { ctx.say('טלסקופ! הסתכלו על השמיים...', 'מטר של כוכבים נופלים'); shower = 45; env.target = 1; env.speed = 0.3; }
    ctx.updateLegend(); st.found = false;
    [0, 1, 2, 3].forEach(n => setTimeout(() => ctx.snd('ok'), n * 150));
  }, 700);
  return true;
}
const metGeo = new THREE.CylinderGeometry(0.4, 0.05, 1, 5), metMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.6, 2), fog: false, transparent: true });
export function tick(dt, t) {
  if (ctx.S.inv.map && st.idx < avail() && !st.found) {
    const p = ctx.player.position, q = SPOTS[st.idx], d = Math.hypot(p.x - q[0], p.z - q[1]);
    if (d < 9 && !st.near) { st.near = true; ctx.hint('מתחמם... המטמון קרוב מאוד!', 4); }
    if (d > 14) st.near = false;
    if (d < 2.6) placeChest();
  }
  if (open && showMe > 0) { showMe -= dt; if (showMe <= 0) draw(); }
  if (st.opened && chest.visible) chest.userData.glow.intensity = 5 + Math.sin(t * 5) * 1.5;
  if (shower > 0) {
    shower -= dt; nextMeteor -= dt;
    if (nextMeteor <= 0 && env.tod > 0.8) {
      nextMeteor = rr(0.15, 0.7);
      const m = new THREE.Mesh(metGeo, metMat.clone()), a = rr(0, 6.283), el0 = rr(0.35, 1.1), R = 600;
      const pos = new THREE.Vector3(Math.cos(a) * Math.cos(el0), Math.sin(el0), Math.sin(a) * Math.cos(el0)).multiplyScalar(R).add(camera.position);
      const dir = new THREE.Vector3(rr(-1, 1), rr(-0.7, -0.25), rr(-1, 1)).normalize();
      m.position.copy(pos); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate()); m.scale.set(1.6, 60, 1.6); scene.add(m);
      meteors.push({ m, dir, t: 0 });
    }
  }
  for (let i = meteors.length - 1; i >= 0; i--) {
    const q = meteors[i]; q.t += dt; q.m.position.addScaledVector(q.dir, dt * 420); q.m.material.opacity = Math.sin(Math.min(1, q.t / 0.9) * Math.PI);
    if (q.t > 0.9) { scene.remove(q.m); meteors.splice(i, 1); }
  }
}
export const dbg = { st, SPOTS, chest, get shower() { return shower; }, meteors };

export const near = () => st.found && !st.opened && Math.hypot(ctx.player.position.x - chest.position.x, ctx.player.position.z - chest.position.z) < 2.2;
