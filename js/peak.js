// The summit: painted trail marks, signposts, a cave, the summit cairn, the hang-glider and the far view of the Dead Sea.
import { THREE, scene, Hm, V, cyl, rockGeos, rockMat, plankTex, SUMMIT, trailPoint, solids } from './core.js';

const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const stone = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, bumpMap: rockMat.bumpMap, bumpScale: 1.2 }), pale = stone(0xdccfb6), mid = stone(0xb7a78c);   // the pale limestone of the Judean Desert
const rock = (i, s, x, y, z, parent, sy = 0.75, mat = pale) => { const m = new THREE.Mesh(rockGeos[i % 3], mat); m.scale.set(s, s * sy, s); m.position.set(x, y, z); m.rotation.set(i * 1.3, i * 2.1, i * 0.7); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

// ---------- trail marks: white, red, white, painted on rocks ----------
const stripes = tex(64, 64, g => { g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#d3261c'; g.fillRect(0, 21, 64, 22); });
const markMat = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.85, emissive: 0xffffff, emissiveMap: stripes, emissiveIntensity: 0.1 });
const SLAB = new THREE.BoxGeometry(1, 1, 1), MARK = new THREE.PlaneGeometry(0.5, 0.38);
const wood = new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.85 });
export const marks = [];
function addMark(q, side, tilt) {
  const px = -q.dz * side, pz = q.dx * side, x = q.x + px * 2.9, z = q.z + pz * 2.9, g = new THREE.Group();   // beside the trail
  g.position.set(x, Hm(x, z) - 0.08, z); g.rotation.y = Math.atan2(-px - q.dx * 0.9, -pz - q.dz * 0.9);          // the painted face looks down the trail, at whoever climbs up
  const lean = new THREE.Group(); lean.rotation.x = -0.2; g.add(lean);
  const slab = new THREE.Mesh(SLAB, pale); slab.scale.set(0.8, 0.75, 0.45); slab.position.y = 0.33; slab.castShadow = slab.receiveShadow = true; lean.add(slab);
  const m = new THREE.Mesh(MARK, markMat); m.position.set(0, 0.4, 0.228); m.rotation.z = tilt; lean.add(m);
  rock(marks.length, 0.42, -0.6, 0.12, -0.1, g);
  scene.add(g); marks.push({ x, z, tilt });
}
{
  const cum = [0.18, 0.363, 0.6, 0.803];   // where the trail turns (as a fraction of its length)
  for (let k = 0; k < 4; k++) {
    const a = trailPoint(cum[k] - 0.02), b = trailPoint(cum[k] + 0.02), right = a.dx * b.dz - a.dz * b.dx > 0;
    addMark(trailPoint(cum[k]), right ? -1 : 1, right ? -0.62 : 0.62);   // at a turn the mark leans the way the trail goes
  }
  [0.06, 0.12, 0.27, 0.45, 0.52, 0.68, 0.74, 0.88, 0.94].forEach((s, i) => addMark(trailPoint(s), i % 2 ? 1 : -1, 0));
}
export const trailPts = Array.from({ length: 26 }, (_, i) => { const q = trailPoint(i / 25); return { x: q.x, z: q.z, r: 3.4 }; });

// ---------- signposts ----------
function signpost(x, z, dx, dz, text, withMark) {
  const g = new THREE.Group(); g.position.set(x, Hm(x, z), z);
  const post = cyl(V(0, -0.2, 0), V(0, 1.75, 0), 0.06, wood, 0.06, 8); post.castShadow = true; g.add(post);
  const sh = new THREE.Shape(); sh.moveTo(-0.65, -0.2); sh.lineTo(0.4, -0.2); sh.lineTo(0.68, 0); sh.lineTo(0.4, 0.2); sh.lineTo(-0.65, 0.2); sh.closePath();
  const b = new THREE.Group(); b.position.y = 1.45; b.rotation.y = Math.atan2(-dz, dx); g.add(b);   // the pointed end shows the way
  const board = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }), wood); board.position.z = -0.025; board.castShadow = true; b.add(board);
  const t = tex(256, 96, c => { c.fillStyle = '#fff4d6'; c.font = 'bold 60px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.fillText(text, 128, 50); });
  const tm = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 1, emissive: 0xfff4d6, emissiveIntensity: 0.3 });
  [1, -1].forEach(s => { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.315), tm); f.position.set(-0.1, 0, s * 0.031); if (s < 0) f.rotation.y = Math.PI; b.add(f); });
  if (withMark) [1, -1].forEach(s => { const m = new THREE.Mesh(MARK, markMat); m.scale.setScalar(0.62); m.position.set(0, 0.95, s * 0.062); if (s < 0) m.rotation.y = Math.PI; m.rotation.order = 'YXZ'; const h = new THREE.Group(); h.rotation.y = b.rotation.y; h.add(m); g.add(h); });
  scene.add(g); solids.push({ x, z, r: 0.25 });
}
{
  const a = trailPoint(0.02); signpost(a.x - a.dz * 2.7, a.z + a.dx * 2.7, a.dx, a.dz, 'לפסגה', true);
  const e = trailPoint(0.99); signpost(SUMMIT.x - e.dx * 3.6 + e.dz * 2.3, SUMMIT.z - e.dz * 3.6 - e.dx * 2.3, -e.dx, -e.dz, 'לחניון', true);
}

// ---------- the cave, in the rock wall above the trail ----------
export const CAVE = (() => {
  const q = trailPoint(0.7), s = Math.hypot(q.x - q.dz * 3 - SUMMIT.x, q.z + q.dx * 3 - SUMMIT.z) < Math.hypot(q.x + q.dz * 3 - SUMMIT.x, q.z - q.dx * 3 - SUMMIT.z) ? 1 : -1;
  const px = -q.dz * s, pz = q.dx * s, x = q.x + px * 3.9, z = q.z + pz * 3.9, g = new THREE.Group();
  g.position.set(x, Hm(x, z) - 0.15, z); g.rotation.y = Math.atan2(-px, -pz);   // the mouth faces the trail
  const dark = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0x060504 })); dark.scale.set(1.25, 1.2, 1.3); dark.position.set(0, 0.5, -0.95); g.add(dark);
  for (let i = 0; i < 7; i++) { const a = Math.PI * i / 6; rock(i, 0.55 + (i % 3) * 0.08, Math.cos(a) * 1.5, Math.sin(a) * 1.4 + 0.1, -0.15 - (i % 2) * 0.15, g, 0.9, mid); }
  [[-1.1, 1.1, -1.3, 1.3], [1.1, 1.1, -1.3, 1.3], [0, 1.9, -1.2, 1.45], [0, 0.9, -2.4, 1.7], [-1.9, 0.4, -1.1, 1.05], [1.9, 0.4, -1.1, 1.05], [-1, 1.7, -2.1, 1.2], [1, 1.7, -2.1, 1.2]].forEach((r, i) => rock(i + 1, r[3], r[0], r[1], r[2], g, 0.85, mid));
  scene.add(g); return { x, z };
})();

// ---------- the summit cairn ----------
export const CAIRN = { x: SUMMIT.x - 1.5, z: SUMMIT.z + 0.8, n: 0, top: 0 };
const cairnG = new THREE.Group(); cairnG.position.set(CAIRN.x, Hm(CAIRN.x, CAIRN.z), CAIRN.z); scene.add(cairnG); solids.push({ x: CAIRN.x, z: CAIRN.z, r: 0.6 });
function cairnStone(r) { rock(CAIRN.n * 2 + 1, r, (CAIRN.n % 3 - 1) * 0.04, CAIRN.top + r * 0.3, (CAIRN.n % 2) * 0.05, cairnG, 0.55); CAIRN.top += r * 0.56; CAIRN.n++; }
[0.6, 0.5, 0.42, 0.34, 0.27].forEach(cairnStone);
export function addCairnStone() { if (CAIRN.n >= 11) return false; cairnStone(Math.max(0.12, 0.24 - (CAIRN.n - 5) * 0.02)); return true; }

// ---------- the hang-glider ----------
export const GH = { x: SUMMIT.x + 2.6, z: SUMMIT.z - 2.9, yaw: Math.PI / 2 };   // it waits on the east side, nose toward the Dead Sea
export const glider = new THREE.Group(); glider.rotation.order = 'YXZ';
{
  const N = [0, 0, 1.35], L = [-2.7, -0.42, -0.9], A = [-1.35, -0.3, -0.72], K = [0, 0.02, -1.02], B = [1.35, -0.3, -0.72], R = [2.7, -0.42, -0.9];
  const tris = [[N, L, A, 0xf2762e], [N, A, K, 0xf7d046], [N, K, B, 0xf7d046], [N, B, R, 0xf2762e]], pos = [], col = [], c = new THREE.Color();
  for (const t of tris) { c.set(t[3]); for (let i = 0; i < 3; i++) { pos.push(...t[i]); col.push(c.r, c.g, c.b); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const sail = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 })); sail.castShadow = true; glider.add(sail);
  const tube = new THREE.MeshStandardMaterial({ color: 0xe4e8ec, roughness: 0.5 }), v = a => V(a[0], a[1] + 0.02, a[2]);
  for (const [a, b] of [[N, L], [N, R], [N, K], [[-1.5, -0.22, 0.1], [1.5, -0.22, 0.1]]]) glider.add(cyl(v(a), v(b), 0.028, tube, 0.028, 6));
  const top = [0, 0, 0.25], bl = [-0.6, -1.15, 0.35], br = [0.6, -1.15, 0.35];
  for (const [a, b] of [[top, bl], [top, br], [bl, br]]) glider.add(cyl(v(a), v(b), 0.024, tube, 0.024, 6));
  scene.add(glider);
}
export function parkGlider() { glider.position.set(GH.x, Hm(GH.x, GH.z) + 1.3, GH.z); glider.rotation.set(-0.42, GH.yaw, 0); glider.userData.home = true; }
parkGlider();

// ---------- the far view: the plain beyond the canyon, the Dead Sea and the mountains of Moab ----------
const flat = g => { g.rotateX(-Math.PI / 2); return g; };
const landMat = new THREE.MeshStandardMaterial({ color: 0xcdb990, roughness: 1 });
{
  const s = new THREE.Shape(); s.moveTo(-200, -200); s.lineTo(200, -200); s.lineTo(200, 200); s.lineTo(-200, 200); s.closePath();
  const h = new THREE.Path(); h.moveTo(-139.4, -139.4); h.lineTo(-139.4, 139.4); h.lineTo(139.4, 139.4); h.lineTo(139.4, -139.4); h.closePath(); s.holes.push(h);
  const skirt = new THREE.Mesh(flat(new THREE.ShapeGeometry(s)), landMat); skirt.position.y = -2.9; skirt.receiveShadow = false; scene.add(skirt);
  const far = new THREE.Mesh(flat(new THREE.RingGeometry(199, 880, 72, 1, 1.0, Math.PI * 2 - 2.0)), landMat); far.position.y = -2.7; scene.add(far);
}
const seaMat = new THREE.MeshBasicMaterial({ color: 0x86b6c2, transparent: true, opacity: 0, fog: false, depthWrite: false });
const sea = new THREE.Mesh(flat(new THREE.RingGeometry(200, 846, 64, 1, -1.0, 2.0)), seaMat); sea.position.y = -2.85; sea.renderOrder = 1; scene.add(sea);
const moabMat = new THREE.MeshBasicMaterial({ color: 0xd9a0a0, transparent: true, opacity: 0, fog: false, side: THREE.DoubleSide, depthWrite: false });
const moab = (() => {
  const n = 80, pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const a = -1.0 + 2.0 * i / n, x = Math.cos(a) * 845, z = -Math.sin(a) * 845;
    const h = 62 + 26 * Math.sin(i * 0.31) + 16 * Math.sin(i * 0.83 + 1) + 9 * Math.sin(i * 1.9 + 2);
    pos.push(x, -2.6, z, x, h, z); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, moabMat); m.renderOrder = 1; scene.add(m); return m;
})();
const C3 = a => a.map(c => new THREE.Color(c)), SEA = C3([0x9cc4c8, 0x4f7896, 0x122036]), MOAB = C3([0xe0a59c, 0x6c5c8a, 0x161c30]);
const mix = (a, t, out) => t < 0.5 ? out.lerpColors(a[0], a[1], t * 2) : out.lerpColors(a[1], a[2], (t - 0.5) * 2);
// k: how high the kid stands (0 in the camp, 1 on the summit); tod: time of day
export function tick(k, tod, east = 0) {
  const o = Math.min(1, k * 1.7);
  moab.visible = o > 0.02; sea.visible = o > 0.02 && east < 0.5;   // out in the east the real Dead Sea is there: two sheets of water at one height would flicker seaMat.opacity = o * 0.95; moabMat.opacity = o * 0.9;
  mix(SEA, tod, seaMat.color); mix(MOAB, tod, moabMat.color);
}
