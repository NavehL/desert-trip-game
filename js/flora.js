// Desert plants of the Judean Desert (Nahal Tze'elim area). Everything is drawn with a few instanced meshes.
import { THREE, scene, Hm, solids, GEV, OASIS, WADI } from './core.js';

let seed = 90210;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, rr = (a, b) => a + (b - a) * rnd();
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, ...o });
const stemGeo = (() => { const g = new THREE.CylinderGeometry(0.35, 1, 1, 5); g.translate(0, 0.5, 0); return g; })();   // base at the origin, 1 tall
const blob = new THREE.IcosahedronGeometry(1, 1), dot = new THREE.IcosahedronGeometry(1, 0), leafGeo = (() => { const g = new THREE.SphereGeometry(1, 7, 5); g.scale(1, 0.16, 0.72); return g; })();

export const INFO = {
  rotem: { name: 'רותם המדבר', fact: 'שיח גבוה עם ענפים דקים. באביב הוא מתכסה בפרחים לבנים', reach: 1.7, where: 'שיח גבוה ודק שגדל ליד הנחל היבש' },
  maluach: { name: 'מלוח קיפח', fact: 'העלים שלו אפורים ומלוחים, כך הוא שומר על המים', reach: 1.4, where: 'שיח אפור ועגול שגדל בכל המישור' },
  zugan: { name: 'זוגן השיח', fact: 'העלים שלו שמנמנים ומלאים מים, כמו בקבוקים קטנים', reach: 1.3, where: 'שיח קטן וירוק שגדל בכל המישור' },
  eshel: { name: 'אשל', fact: 'עץ שגדל בערוצי הנחלים ונותן צל טוב ביום חם', reach: 2.6, where: 'עץ ירוק שגדל על גדות הנחל היבש' },
  moringa: { name: 'מורינגה רותמית', fact: 'עץ נדיר עם ענפים ארוכים ותלויים ופרחים ורודים', reach: 2.6, where: 'עץ עם ענפים תלויים, ליד הגב ולמרגלות המצוקים' },
  sdom: { name: 'תפוח סדום', fact: 'הפרי שלו נראה כמו תפוח, אבל בפנים יש רק אוויר וסיבים. הוא רעיל, לא נוגעים', reach: 1.8, where: 'שיח עם עלים גדולים ופרי ירוק, בתוך הנחל היבש' },
  kochav: { name: 'כוכב ריחני', fact: 'שיח קטן עם פרחים צהובים וריח חזק. מהעלים שלו מכינים תה', reach: 1.3, tea: true, where: 'שיח נמוך עם פרחים צהובים, לא רחוק מהמחנה' },
  laana: { name: 'לענת המדבר', fact: 'שיח אפור וריחני. הבדואים מכינים ממנו תה נגד כאב בטן', reach: 1.3, tea: true, where: 'שיח קטן ואפור-לבן, לא רחוק מהמחנה' },
};
export const plants = [];

let batches = new Map(); const o3 = new THREE.Object3D(), base = new THREE.Object3D();
function put(key, geo, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  let b = batches.get(key); if (!b) batches.set(key, b = { geo, mat, ms: [] });
  o3.position.set(x, y, z); o3.rotation.set(rx, ry, rz); o3.scale.set(sx, sy, sz); o3.updateMatrix();
  b.ms.push(base.matrix.clone().multiply(o3.matrix));
}
// a stem leaning by `lean` towards the compass direction `a`; returns its tip
function stem(key, mat, x, y, z, len, rad, lean, a) {
  const rx = lean * Math.cos(a), rz = -lean * Math.sin(a);
  put(key, stemGeo, mat, x, y, z, rad, len, rad, rx, 0, rz);
  return [x - len * Math.sin(rz), y + len * Math.cos(rx) * Math.cos(rz), z + len * Math.sin(rx)];
}
const MAT = {
  rotem: M(0x7d8f6a), white: M(0xffffff, { emissive: 0x555555 }), maluach: M(0xaab4a2), zugan: M(0x86a04e), bark: M(0x6f5a44), eshel: M(0x6f9166),
  moringa: M(0x8c9a72), pink: M(0xf08fb0, { emissive: 0x401020 }), sdomStem: M(0xb8b09c), sdomLeaf: M(0x93a886), sdomFruit: M(0xa8c070),
  kochav: M(0x8f9c78), yellow: M(0xffd23c, { emissive: 0x554000 }), laana: M(0xc3c9bd),
};
const BUILD = {
  rotem() {
    for (let i = 0; i < 18; i++) {
      const a = rr(0, 6.283), t = stem('rotem', MAT.rotem, rr(-0.12, 0.12), 0, rr(-0.12, 0.12), rr(0.9, 1.6), 0.014, rr(0.08, 0.6), a);
      if (i % 2 === 0) for (let k = 0; k < 2; k++) put('white', dot, MAT.white, t[0] * (1 - k * 0.25) + rr(-0.03, 0.03), t[1] * (1 - k * 0.2), t[2] * (1 - k * 0.25) + rr(-0.03, 0.03), 0.035, 0.035, 0.035);
    }
  },
  maluach() {
    for (let i = 0; i < 8; i++) { const a = rr(0, 6.283), r = rr(0, 0.38), q = rr(0.22, 0.4); put('maluach', blob, MAT.maluach, Math.cos(a) * r, q * 0.6 + rr(0, 0.15), Math.sin(a) * r, q, q * 0.75, q, 0, rr(0, 6), 0); }
  },
  zugan() {
    for (let i = 0; i < 11; i++) { const a = rr(0, 6.283), r = rr(0, 0.3), q = rr(0.07, 0.13); put('zugan', blob, MAT.zugan, Math.cos(a) * r, q + rr(0, 0.1), Math.sin(a) * r, q, q * 1.2, q, 0, rr(0, 6), 0); }
  },
  eshel() {
    const tops = [];
    for (let i = 0; i < 3; i++) tops.push(stem('bark', MAT.bark, rr(-0.1, 0.1), -0.1, rr(-0.1, 0.1), rr(1.9, 2.6), 0.12 - i * 0.02, rr(0.1, 0.45), i * 2.1 + rr(0, 0.6)));
    for (let i = 0; i < 36; i++) { const t = tops[i % 3], a = rr(0, 6.283), r = rr(0.1, 1.25), q = rr(0.17, 0.3); put('eshel', blob, MAT.eshel, t[0] + Math.cos(a) * r, t[1] + rr(-0.5, 0.7) - r * 0.25, t[2] + Math.sin(a) * r, q, q * rr(1.3, 1.9), q, rr(-0.2, 0.2), rr(0, 6), rr(-0.2, 0.2)); }
  },
  moringa() {
    const top = stem('bark', MAT.bark, 0, -0.1, 0, 2.3, 0.1, 0.12, rr(0, 6));
    for (let i = 0; i < 26; i++) {
      const a = rr(0, 6.283), r = rr(0.1, 1.15), x = top[0] + Math.cos(a) * r, y = top[1] + rr(0, 0.9) - r * 0.2, z = top[2] + Math.sin(a) * r, len = rr(0.9, 1.7);
      if (i < 6) stem('bark', MAT.bark, top[0], top[1] - 0.3, top[2], Math.hypot(r, 0.9), 0.035, 0.9, a);
      put('moringa', stemGeo, MAT.moringa, x, y, z, 0.014, len, 0.014, Math.PI + rr(-0.22, 0.22), 0, rr(-0.22, 0.22));
      put('pink', dot, MAT.pink, x + rr(-0.06, 0.06), y - len * rr(0.3, 0.95), z + rr(-0.06, 0.06), 0.04, 0.04, 0.04);
    }
  },
  sdom() {
    for (let i = 0; i < 4; i++) {
      const a = i * 1.6 + rr(0, 0.5), len = rr(1.0, 1.7), lean = rr(0.15, 0.5), t = stem('sdomStem', MAT.sdomStem, 0, 0, 0, len, 0.05, lean, a);
      for (let k = 0; k < 5; k++) { const u = 0.35 + k * 0.15; put('sdomLeaf', leafGeo, MAT.sdomLeaf, t[0] * u + rr(-0.1, 0.1), t[1] * u, t[2] * u + rr(-0.1, 0.1), 0.24, 0.24, 0.24, rr(-0.5, 0.5), rr(0, 6), rr(-0.5, 0.5)); }
      put('sdomFruit', dot, MAT.sdomFruit, t[0] * 0.9, t[1] * 0.92, t[2] * 0.9, 0.1, 0.11, 0.1);
    }
  },
  kochav() {
    for (let i = 0; i < 7; i++) {
      const a = rr(0, 6.283), r = rr(0, 0.22), q = rr(0.1, 0.17), x = Math.cos(a) * r, z = Math.sin(a) * r, y = q * 0.7;
      put('kochav', blob, MAT.kochav, x, y, z, q, q * 0.8, q, 0, rr(0, 6), 0);
      for (let k = 0; k < 2; k++) put('yellow', dot, MAT.yellow, x + rr(-0.08, 0.08), y + q * 0.72, z + rr(-0.08, 0.08), 0.032, 0.032, 0.032);
    }
  },
  laana() {
    for (let i = 0; i < 12; i++) stem('laana', MAT.laana, rr(-0.08, 0.08), 0, rr(-0.08, 0.08), rr(0.25, 0.42), 0.022, rr(0.1, 0.7), rr(0, 6.283));
    for (let i = 0; i < 5; i++) { const a = rr(0, 6.283), r = rr(0, 0.16), q = rr(0.08, 0.12); put('laanaB', blob, MAT.laana, Math.cos(a) * r, 0.16 + rr(0, 0.1), Math.sin(a) * r, q, q, q); }
  },
};
const wadiPt = (off) => { const i = Math.floor(rr(0, WADI.length - 1)), t = rnd(), a = WADI[i], b = WADI[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], n = Math.hypot(dx, dz), s = (rnd() < 0.5 ? -1 : 1) * off; return [a[0] + dx * t - dz / n * s, a[1] + dz * t + dx / n * s]; };
const ring = (r0, r1) => { const a = rr(0, 6.283), r = rr(r0, r1); return [Math.cos(a) * r, Math.sin(a) * r]; };

export function init({ avoid = [] } = {}) {
  const ok = (x, z, pad) => {
    const r = Math.hypot(x, z); if (r > 45 || r < 8) return false;
    for (const q of [GEV, OASIS]) if (Math.hypot(x - q.x, z - q.z) < q.r + 2.2) return false;
    for (const q of avoid) if (Math.hypot(x - q.x, z - q.z) < q.r) return false;
    for (const q of solids) if (Math.hypot(x - q.x, z - q.z) < q.r + pad) return false;
    for (const q of plants) if (Math.hypot(x - q.x, z - q.z) < 2.2) return false;
    return true;
  };
  const grow = (id, n, pick, s0 = 0.85, s1 = 1.25) => {
    for (let i = 0; i < n; i++) {
      let p, g = 0; do p = pick(i); while (!ok(p[0], p[1], 0.9) && ++g < 80); if (g >= 80) continue;
      const s = rr(s0, s1); base.position.set(p[0], Hm(p[0], p[1]), p[1]); base.rotation.set(0, rr(0, 6.283), 0); base.scale.setScalar(s); base.updateMatrix();
      BUILD[id](); plants.push({ id, x: p[0], z: p[1], reach: INFO[id].reach * (0.6 + 0.4 * s) });
      if (id === 'eshel' || id === 'moringa') solids.push({ x: p[0], z: p[1], r: 0.3 });
    }
  };
  grow('kochav', 7, i => i === 0 ? ring(10, 12.5) : ring(13, 40));
  grow('laana', 6, i => i === 0 ? ring(11, 14) : ring(14, 42));
  grow('eshel', 5, () => wadiPt(rr(2.6, 5)), 0.9, 1.4);
  grow('sdom', 5, () => wadiPt(rr(0.5, 4)));
  grow('rotem', 9, i => i < 5 ? wadiPt(rr(3, 9)) : ring(12, 44));
  grow('moringa', 3, i => i === 0 ? [GEV.x + rr(-9, 9), GEV.z + rr(-9, 9)] : ring(37, 44), 0.9, 1.3);
  grow('maluach', 11, () => ring(9, 44));
  grow('zugan', 11, () => ring(9, 44));
  for (const b of batches.values()) {
    const im = new THREE.InstancedMesh(b.geo, b.mat, b.ms.length); b.ms.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
  }
}
// one plant on its own, for the field-guide picture
export function model(id) {
  const keep = batches; batches = new Map(); base.position.set(0, 0, 0); base.rotation.set(0, 0, 0); base.scale.setScalar(1); base.updateMatrix(); BUILD[id]();
  const g = new THREE.Group();
  for (const b of batches.values()) { const im = new THREE.InstancedMesh(b.geo, b.mat, b.ms.length); b.ms.forEach((m, i) => im.setMatrixAt(i, m)); g.add(im); }
  batches = keep; return g;
}
export function near(p) {
  let best = null, bd = 1e9;
  for (const q of plants) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < q.reach && d < bd) { bd = d; best = q; } }
  return best;
}
