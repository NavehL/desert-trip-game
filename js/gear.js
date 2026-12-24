// The car and the camping gear: models only, no game rules.
import { THREE, V, cyl, canvasTex } from './core.js';

const M = (color, rough = 0.7, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough }, extra));
function box(parent, w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
const hitMat = new THREE.MeshBasicMaterial({ visible: false });

// A family car. Front is local +z; the boot opens at the back (-z). Boot floor is at y = 0.97.
export function makeCar() {
  const g = new THREE.Group();
  const paint = M(0x2f6fb0, 0.35, { metalness: 0.45 }), dark = M(0x15191f, 0.5), glass = M(0x1a2733, 0.08, { metalness: 0.8 }), chrome = M(0xc8ccd2, 0.25, { metalness: 0.9 });
  box(g, 1.75, 0.62, 4.2, paint, 0, 0.66, 0);
  box(g, 1.62, 0.56, 1.75, paint, 0, 1.25, 0.15);                       // cabin
  box(g, 1.5, 0.4, 0.05, glass, 0, 1.27, 1.04).rotation.x = -0.25;       // windscreen
  for (const s of [-1, 1]) {
    box(g, 0.04, 0.34, 1.4, glass, s * 0.815, 1.3, 0.15);
    box(g, 0.05, 0.56, 1.35, paint, s * 0.8, 1.25, -1.4);                // boot sides
    box(g, 0.04, 0.3, 0.9, glass, s * 0.83, 1.3, -1.4);
    box(g, 0.3, 0.14, 0.06, M(0xfff6d8, 0.3, { emissive: 0xfff0c0, emissiveIntensity: 0.6 }), s * 0.62, 0.74, 2.11);
    box(g, 0.26, 0.12, 0.06, M(0xc01818, 0.4, { emissive: 0xa00808, emissiveIntensity: 0.7 }), s * 0.66, 0.84, -2.11);
    g.add(cyl(V(s * 0.6, 1.58, -1.9), V(s * 0.6, 1.58, 0.9), 0.025, chrome));
    for (const z of [-1.35, 1.35]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 20), dark); w.rotation.z = Math.PI / 2; w.position.set(s * 0.84, 0.34, z); w.castShadow = true; g.add(w);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 14), chrome); hub.rotation.z = Math.PI / 2; hub.position.copy(w.position); g.add(hub);
    }
  }
  box(g, 1.62, 0.05, 1.38, paint, 0, 1.53, -1.4);                        // boot roof
  box(g, 1.5, 0.02, 1.3, dark, 0, 0.975, -1.4);                          // boot floor
  box(g, 1.8, 0.16, 0.12, dark, 0, 0.42, 2.12); box(g, 1.8, 0.16, 0.12, dark, 0, 0.42, -2.12);
  const lid = new THREE.Group(); lid.position.set(0, 1.55, -2.08); g.add(lid);
  box(lid, 1.62, 0.58, 0.05, paint, 0, -0.29, 0); box(lid, 1.35, 0.3, 0.02, glass, 0, -0.2, -0.03);
  return { group: g, lid };
}

const stripes = canvasTex(128, (c, s) => {
  ['#c9482f', '#f1e2c2', '#2f7d8a', '#f1e2c2', '#e0a13a', '#f1e2c2', '#c9482f', '#2f7d8a'].forEach((col, i) => { c.fillStyle = col; c.fillRect(0, i * s / 8, s, s / 8 + 1); });
});
export function makeMat() {
  const g = new THREE.Group(), mat = M(0xffffff, 0.95, { map: stripes });
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.2, 16), mat); roll.rotation.z = Math.PI / 2; roll.castShadow = true; g.add(roll);
  const flat = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.025, 1.9), mat); flat.receiveShadow = true; flat.visible = false; g.add(flat);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.4, 6, 5), hitMat));
  g.userData = { roll, flat }; return g;
}
export function setMat(g, open) { g.userData.roll.visible = !open; g.userData.flat.visible = open; g.userData.rest = open ? 0.02 : 0.11; }

export function makeCooler() {
  const g = new THREE.Group(), blue = M(0x2a78c8, 0.5), white = M(0xf2f2ee, 0.5);
  box(g, 0.5, 0.26, 0.34, blue, 0, 0, 0);
  const lid = new THREE.Group(); lid.position.set(0, 0.13, -0.17); g.add(lid);
  box(lid, 0.52, 0.07, 0.36, white, 0, 0.035, 0.17);
  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), M(0xfff1dc, 0.8)); bag.scale.set(1.3, 0.5, 0.9); bag.position.y = 0.1; g.add(bag);
  g.userData = { lid }; return g;
}
export function makeMarsh() {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.045, 6, 12), M(0xfff1dc, 0.6, { emissive: 0x3a1c08, emissiveIntensity: 0.4 })); m.castShadow = true; return m;
}
export function makeSteam() {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });
  for (let i = 0; i < 3; i++) g.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat));
  g.visible = false; return g;
}
export function steamTick(g, t) {
  g.children.forEach((m, i) => { const k = (t * 0.5 + i / 3) % 1; m.position.set(Math.sin(t * 2 + i * 2) * 0.05, k * 0.55, Math.cos(t * 1.7 + i) * 0.05); m.scale.setScalar(0.5 + k * 1.6); });
}
export function makePot() {
  const g = new THREE.Group(), iron = M(0x1c1c20, 0.55, { metalness: 0.6 });
  const pts = [[0, 0], [0.13, 0.01], [0.2, 0.1], [0.21, 0.2], [0.18, 0.28]].map(p => new THREE.Vector2(p[0], p[1]));
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), iron); body.position.y = -0.1; body.castShadow = true; g.add(body);
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 8, 0, 6.283, 0, 1.2), iron); lid.scale.y = 0.4; lid.position.y = 0.16; g.add(lid);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), iron); knob.position.y = 0.25; g.add(knob);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; g.add(cyl(V(Math.cos(a) * 0.12, -0.08, Math.sin(a) * 0.12), V(Math.cos(a) * 0.15, -0.15, Math.sin(a) * 0.15), 0.014, iron)); }
  const veg = new THREE.Group(); [0xd9632a, 0x4c9a3a, 0xe8c84a, 0xb23a2a].forEach((c, i) => { const v = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), M(c)); v.position.set(Math.cos(i * 1.6) * 0.08, 0.2, Math.sin(i * 1.6) * 0.08); veg.add(v); });
  veg.visible = false; g.add(veg);
  const steam = makeSteam(); steam.position.y = 0.3; g.add(steam);
  g.userData = { veg, lid, knob, steam }; return g;
}
export function makeKettle() {
  const g = new THREE.Group(), en = M(0x2c6e8c, 0.35, { metalness: 0.5 }), dark = M(0x1a1a1c, 0.5);
  const pts = [[0, 0], [0.11, 0], [0.13, 0.07], [0.1, 0.17], [0.05, 0.2]].map(p => new THREE.Vector2(p[0], p[1]));
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), en); body.position.y = -0.1; body.castShadow = true; g.add(body);
  g.add(cyl(V(0.1, -0.03, 0), V(0.21, 0.07, 0), 0.02, en, 0.012));
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.01, 6, 16, Math.PI), dark); h.position.y = 0.1; g.add(h);
  const steam = makeSteam(); steam.position.set(0.21, 0.1, 0); steam.scale.setScalar(0.7); g.add(steam);
  g.userData = { steam }; return g;
}
export function makeJerry() {
  const g = new THREE.Group(), pl = M(0x2f9a8a, 0.45, { transparent: true, opacity: 0.9 });
  box(g, 0.2, 0.36, 0.3, pl, 0, 0, 0);
  box(g, 0.05, 0.05, 0.14, M(0x1d5a52), 0, 0.2, -0.02);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 10), M(0xf0f0f0)); cap.position.set(0, 0.2, 0.11); g.add(cap);
  return g;
}
export function makeFlash() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.17, 10), M(0xe8b21e, 0.4, { emissive: 0x6a4a00, emissiveIntensity: 0.6 })); b.rotation.x = Math.PI / 2; g.add(b);
  const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.028, 0.06, 12), M(0x22252b, 0.4)); hd.rotation.x = Math.PI / 2; hd.position.z = 0.11; g.add(hd);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), hitMat)); return g;
}
export function makeScroll() {
  const g = new THREE.Group();
  const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 12), M(0xe9d7a6, 0.8, { emissive: 0x5a4a20, emissiveIntensity: 0.5 })); r.rotation.z = Math.PI / 2; g.add(r);
  const rb = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.04, 12), M(0xc0281e)); rb.rotation.z = Math.PI / 2; g.add(rb);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), hitMat)); return g;
}
export function makeKite() {
  const g = new THREE.Group(), sh = new THREE.Shape();
  sh.moveTo(0, 0.55); sh.lineTo(0.38, 0.1); sh.lineTo(0, -0.6); sh.lineTo(-0.38, 0.1); sh.closePath();
  const k = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: 0xe8432a, roughness: 0.7, side: THREE.DoubleSide, emissive: 0x7a1808, emissiveIntensity: 0.5 })); g.add(k);
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.01), M(i % 2 ? 0xf2d23a : 0x2f8ad0)); b.position.set(0, -0.75 - i * 0.2, 0); g.add(b); }
  return g;
}
export function makeChest() {
  const g = new THREE.Group(), wood = M(0x7a4a22, 0.8), gold = M(0xe2b23a, 0.3, { metalness: 0.8, emissive: 0x7a5a10, emissiveIntensity: 0.6 });
  box(g, 0.6, 0.3, 0.4, wood, 0, 0.15, 0); box(g, 0.62, 0.05, 0.42, gold, 0, 0.3, 0);
  const lid = new THREE.Group(); lid.position.set(0, 0.32, -0.2); g.add(lid);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 14, 1, false, 0, Math.PI), wood); top.rotation.z = Math.PI / 2; top.rotation.y = Math.PI / 2; top.position.set(0, 0, 0.2); top.castShadow = true; lid.add(top);
  box(lid, 0.1, 0.1, 0.03, gold, 0, 0.02, 0.41);
  const glow = new THREE.PointLight(0xffd070, 0, 6, 2); glow.position.y = 0.5; g.add(glow);
  g.userData = { lid, glow }; return g;
}

export function makeBinoc() {
  const g = new THREE.Group(), blk = M(0x22252b, 0.4, { emissive: 0x30343c, emissiveIntensity: 0.5 });
  for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 0.12, 12), blk); c.rotation.x = Math.PI / 2; c.position.x = sx * 0.04; g.add(c); }
  box(g, 0.05, 0.02, 0.04, blk, 0, 0, 0);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), hitMat)); return g;
}
export function makeThorn(seed) {
  const g = new THREE.Group(), mat = M(0xb9a27a, 1);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4 + seed, e = (i % 5) * 0.32 - 0.2, d = V(Math.cos(a) * Math.cos(e), Math.abs(Math.sin(e)) + 0.15, Math.sin(a) * Math.cos(e)).normalize();
    g.add(cyl(V(0, 0, 0), d.clone().multiplyScalar(0.2 + (i % 3) * 0.05), 0.008, mat, 0.003));
    if (i % 2) g.add(cyl(d.clone().multiplyScalar(0.12), d.clone().multiplyScalar(0.12).add(V(Math.sin(a) * 0.08, 0.06, Math.cos(a) * 0.08)), 0.005, mat, 0.002));
  }
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 5), hitMat)); return g;
}
