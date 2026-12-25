import * as THREE from '../vendor/three/three.module.js';
import { OrbitControls } from '../vendor/three/addons/controls/OrbitControls.js';
import { EffectComposer } from '../vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/three/addons/postprocessing/OutputPass.js';
// light graphics for tablets and phones: no shadow maps, no bloom, lower resolution. ?lite=1 / ?lite=0 force it, ?pr=0.75 sets the resolution, ?fps=1 shows the counter
const _q = location.search, _prq = /[?&]pr=([\d.]+)/.exec(_q);
const LITE = /[?&]lite=1/.test(_q) || (!/[?&]lite=0/.test(_q) && (navigator.maxTouchPoints > 1 || 'ontouchstart' in window));
const SHOWFPS = LITE || /[?&]fps=1/.test(_q);

// ---------- noise ----------
function hash2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let xf = x - xi, yf = y - yi;
  xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}
function fbm(x, y, o = 5) {
  let a = 0.5, s = 0;
  for (let i = 0; i < o; i++) { s += a * vnoise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= 0.5; }
  return s;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let seedN = 7;
const rnd = () => { seedN = (seedN * 16807) % 2147483647; return seedN / 2147483647; };
const rr = (a, b) => a + (b - a) * rnd();

const GLSL_NOISE = `
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+vec2(17.,9.); a*=.5; } return s; }
`;

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: !LITE, powerPreference: 'high-performance' });
let PR = _prq ? Math.min(2, Math.max(0.4, +_prq[1])) : LITE ? 1 : Math.min(devicePixelRatio || 1, 2);
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !LITE;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0b1126, 0.0105);

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 1200);
camera.position.set(7, 6.4, 9);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.2, 0);
controls.enableDamping = true;
controls.minDistance = 2.5; controls.maxDistance = 26;
controls.maxPolarAngle = Math.PI / 2 - 0.06; controls.minPolarAngle = 0.3;
controls.autoRotate = false;
controls.enablePan = false;

// ---------- textures ----------
function canvasTex(size, draw, srgb = true, repeat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const sandColor = canvasTex(512, (g, s) => {
  const img = g.createImageData(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const n = fbm(x * 0.03, y * 0.03, 4), k = (Math.random() - 0.5) * 26, i = (y * s + x) * 4;
    const v = 0.82 + n * 0.36;
    img.data[i] = Math.min(255, 226 * v + k); img.data[i + 1] = Math.min(255, 210 * v + k * 0.97);
    img.data[i + 2] = Math.min(255, 180 * v + k * 0.9); img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(120,104,84,.5)' : 'rgba(245,236,214,.55)';
    g.beginPath(); g.arc(Math.random() * s, Math.random() * s, Math.random() * 2.2 + 0.5, 0, 7); g.fill();
  }
}, true, 56);
const sandBump = canvasTex(512, (g, s) => {
  const img = g.createImageData(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const rip = Math.sin((y + 9 * Math.sin(x * 2 * Math.PI / s * 3) + 30 * fbm(x * 0.012, y * 0.012, 3)) * 2 * Math.PI / s * 26);
    const v = 128 + rip * 34 + (Math.random() - 0.5) * 70, i = (y * s + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}, false, 56);
const grainBump = canvasTex(256, (g, s) => {
  const img = g.createImageData(s, s);
  for (let i = 0; i < s * s; i++) { const v = 90 + Math.random() * 130; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
}, false, 3);
const rockTex = canvasTex(256, (g, s) => {
  const img = g.createImageData(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const n = fbm(x * 0.05, y * 0.05, 5), k = (Math.random() - 0.5) * 30, i = (y * s + x) * 4, v = 0.6 + n * 0.75;
    img.data[i] = 150 * v + k; img.data[i + 1] = 132 * v + k; img.data[i + 2] = 112 * v + k; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}, true, 2);
function woodTex(r, gC, b) {
  return canvasTex(256, (g, s) => {
    g.fillStyle = `rgb(${r},${gC},${b})`; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 420; i++) {
      const d = Math.random() < 0.6;
      g.strokeStyle = d ? `rgba(30,18,10,${0.1 + Math.random() * 0.3})` : `rgba(255,220,170,${Math.random() * 0.16})`;
      g.lineWidth = Math.random() * 2 + 0.4;
      const x = Math.random() * s; g.beginPath(); g.moveTo(x, 0);
      g.bezierCurveTo(x + rr(-6, 6), s * 0.3, x + rr(-6, 6), s * 0.6, x + rr(-4, 4), s); g.stroke();
    }
  });
}
const barkTex = woodTex(78, 54, 36), plankTex = woodTex(168, 124, 78);

// ---------- terrain ----------
// the marked trail from the camp up to the summit
const TRAIL = [[-38, -22], [-50, -30], [-58, -18], [-68, -34], [-76, -20], [-88, -30]], SUMMIT = { x: -88, z: -30, r: 5, h: 25 };
const trailCum = [0]; for (let i = 1; i < TRAIL.length; i++) trailCum.push(trailCum[i - 1] + Math.hypot(TRAIL[i][0] - TRAIL[i - 1][0], TRAIL[i][1] - TRAIL[i - 1][1]));
const TRAIL_LEN = trailCum[trailCum.length - 1];
function trailAt(x, z) {   // the nearest point of the trail: how far it is, and how far along the trail (0 at the camp, 1 on the summit)
  let d = 1e9, s = 0, nx = 0, nz = 0;
  for (let i = 0; i < TRAIL.length - 1; i++) {
    const ax = TRAIL[i][0], az = TRAIL[i][1], bx = TRAIL[i + 1][0] - ax, bz = TRAIL[i + 1][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz))), qx = ax + bx * t, qz = az + bz * t, q = Math.hypot(x - qx, z - qz);
    if (q < d) { d = q; s = (trailCum[i] + t * (trailCum[i + 1] - trailCum[i])) / TRAIL_LEN; nx = qx; nz = qz; }
  }
  return { d, s, x: nx, z: nz };
}
function trailPoint(s) {
  const L = Math.max(0, Math.min(1, s)) * TRAIL_LEN; let i = 0; while (i < TRAIL.length - 2 && trailCum[i + 1] < L) i++;
  const t = (L - trailCum[i]) / (trailCum[i + 1] - trailCum[i]), dx = TRAIL[i + 1][0] - TRAIL[i][0], dz = TRAIL[i + 1][1] - TRAIL[i][1], n = Math.hypot(dx, dz);
  return { x: TRAIL[i][0] + dx * t, z: TRAIL[i][1] + dz * t, dx: dx / n, dz: dz / n };
}
// ---------- the wide east: a plateau, a slot canyon, a dune field and the Dead Sea ----------
const EAST = { X0: 140, XMAX: 556, SEA: -2.6, SHORE: 500, DUNE: { x: 330, z: -40, r: 120 }, HILL: { x: 430, z: 95, h: 9, s: 17 }, POND: { x: 210, z: 20, r: 4.2 }, ZN: 800, XW: -400, CRATER: { x: -130, z: -540, r: 100 }, LOOK: { x: 330, z: -620, h: 24, s: 45 }, MUD: { x: 499, z: 330, r: 8 }, WELL: { x: 330, z: 395 } };
const eastZW = x => 24 + 116 * smooth(60, 200, x);
// below zero inside the open land: the corridor and plateau east of the camp, the big block along the Dead Sea, and the wide bands north and south of the camp's mountains
const eastEdge = (x, z) => { const az = Math.abs(z); return Math.min(Math.max(az - eastZW(x), 38 - x), Math.max(175 - x, az - EAST.ZN), Math.max(255 - az, az - EAST.ZN, EAST.XW - x)); };
const wadiZ = x => 520 + 60 * Math.sin(x * 0.011) + 25 * Math.sin(x * 0.027 + 1);   // the wide wadi of the south runs east, down to the sea
const duneK = (x, z) => 1 - smooth(0.62, 1, Math.hypot(x - EAST.DUNE.x, z - EAST.DUNE.z) / EAST.DUNE.r);
function duneH(x, z) {
  const a = fbm(x * 0.014 + 40, z * 0.014 + 9, 3), rid = 1 - Math.abs(2 * a - 1), dx = x - EAST.DUNE.x, dz = z - EAST.DUNE.z;
  return Math.max(0, 19 * Math.pow(rid, 1.9) + 3.2 * (fbm(x * 0.05 + 7, z * 0.05 + 70, 2) - 0.3) + 27 * Math.exp(-(dx * dx + dz * dz) / (2 * 30 * 30)));
}
const CAN = (() => {   // the slot canyon: a curve on the plateau, and how deep the floor is along it
  const cv = new THREE.CatmullRomCurve3([[188, 72], [205, 86], [222, 84], [240, 98], [258, 96], [274, 110], [290, 108], [302, 118]].map(q => new THREE.Vector3(q[0], 0, q[1])), false, 'catmullrom', 0.5);
  const LEN = cv.getLength(), n = Math.floor(LEN / 0.5), pts = cv.getSpacedPoints(n), ds = LEN / n, END = 102, LIPS = [32, 56, 80], DROPS = [12, 18, 10], CAPW = 14;
  const at = s => {
    const f = Math.max(0, Math.min(n - 1e-6, s / ds)), i = Math.floor(f), a = pts[i], b = pts[i + 1], k = f - i, tx = (b.x - a.x) / ds, tz = (b.z - a.z) / ds, ex = s < 0 ? s : 0;
    return { x: a.x + (b.x - a.x) * k + tx * ex, z: a.z + (b.z - a.z) * k + tz * ex, tx, tz, nx: tz, nz: -tx };
  };
  const near = (x, z) => {
    let bi = 0, bd = 1e18; for (let i = 0; i <= n; i += 2) { const d = (pts[i].x - x) ** 2 + (pts[i].z - z) ** 2; if (d < bd) { bd = d; bi = i; } }
    let best = null;
    for (let i = Math.max(0, bi - 2); i < Math.min(n, bi + 2); i++) {
      const a = pts[i], b = pts[i + 1], bx = b.x - a.x, bz = b.z - a.z; let t = ((x - a.x) * bx + (z - a.z) * bz) / (bx * bx + bz * bz);
      if (i > 0) t = Math.max(0, t); t = Math.min(1, t);
      const qx = a.x + bx * t, qz = a.z + bz * t, d = Math.hypot(x - qx, z - qz);
      if (!best || d < best.d) best = { d, s: (i + t) * ds, u: ((x - qx) * bz - (z - qz) * bx) / ds };
    }
    return best;
  };
  const D = s => 2.4 * smooth(0, 14, s) + LIPS.reduce((a, l, i) => a + DROPS[i] * Math.max(0, Math.min(1, (s - l) / 0.25)), 0);
  const Denv = s => s <= END + 6 ? D(Math.min(s + 5, END)) : D(END) * (1 - smooth(END + 6, END + 12, s));
  const wf = s => (1.9 + 0.5 * Math.sin(s * 0.21)) * (1 - 0.85 * smooth(END - 6, END, s)), wt = s => wf(s) + (0.6 + 0.05 * D(s)) * smooth(0, 3, D(s));
  return { LEN, END, LIPS, DROPS, CAPW, at, near, D, Denv, wf, wt, ds, n, topS: new Float32Array(n + 1), box: [170, 320, 50, 138] };
})();
function Heast(x, z, h, plain) {   // everything the east adds to the bare ground
  const dk = duneK(x, z); if (dk > 0) h += dk * duneH(x, z);
  { const q = EAST.HILL, dx = x - q.x, dz = z - q.z, d2 = dx * dx + dz * dz; if (d2 < 3600) h += q.h * Math.exp(-d2 / (2 * q.s * q.s)); }
  { const q = EAST.POND, d = Math.hypot(x - q.x, z - q.z); if (d < 14) h -= 0.9 * (1 - smooth(q.r * 0.4, q.r + 5, d)); }
  if (z < -230) {   // the north: rolling desert hills, a crater and a lookout hill
    const nk = smooth(280, 400, -z) * (1 - smooth(430, 480, x)); if (nk > 0) h += 9 * Math.pow(1 - Math.abs(2 * fbm(x * 0.007 + 11, z * 0.007 + 5, 3) - 1), 2) * nk;
    { const q = EAST.CRATER, d = Math.hypot(x - q.x, z - q.z); if (d < q.r * 1.5) { const ck = 1 - smooth(0.6, 1, d / q.r); h = h * (1 - 0.9 * ck) - 2.1 * ck + 7 * Math.exp(-(((d - q.r) / 16) ** 2)); } }
    { const q = EAST.LOOK, dx = x - q.x, dz = z - q.z, d2 = dx * dx + dz * dz; if (d2 < 30000) h += q.h * Math.exp(-d2 / (2 * q.s * q.s)); }
  } else if (z > 380 && z < 700 && x > EAST.XW - 30) { const d = Math.abs(z - wadiZ(x)); if (d < 26) h += (-1.6 - h) * (1 - smooth(13, 25, d)); }   // the south: a wide, flat wadi bed
  const w = smooth(EAST.SHORE - 45, EAST.SHORE + 25, x) * (1 - smooth(0, 25, eastEdge(x, z)));
  if (w > 0) h += (EAST.SEA + 1.2 - 5.5 * smooth(EAST.SHORE - 5, EAST.SHORE + 60, x) - h) * w;
  if (!plain && x > CAN.box[0] && x < CAN.box[1] && z > CAN.box[2] && z < CAN.box[3]) {
    const q = CAN.near(x, z), au = Math.abs(q.u);
    if (au < 12.5 && q.s > -6 && q.s < CAN.END + 12.5) { const de = CAN.Denv(q.s); h -= (de + 1.2 * smooth(0, 0.5, de)) * (1 - smooth(9, 12.5, au)); }
  }
  return h;
}
const MOUNDS = [[-5, 4, 0.8, 1.5], [5.5, -3.5, 0.9, 1.6], [0.5, 7, 0.7, 1.5], [-1.5, -7.2, -0.6, 1.6], [7.5, 3, 0.6, 1.4]];
function Hbase(x, z) {
  const r = Math.hypot(x, z);
  let h = (fbm(x * 0.045 + 10, z * 0.045 + 4) - 0.5) * 5.2 * smooth(8, 34, r);
  h += (fbm(x * 0.5, z * 0.5, 3) - 0.5) * 0.12 * smooth(1.6, 5, r);
  const ridge = 1 - Math.abs(2 * fbm(x * 0.016 + 3, z * 0.016 + 8, 5) - 1);
  let m = smooth(2, 59, Math.min(r - 46, eastEdge(x, z))) * (2.5 + 15 * ridge * ridge + 3 * fbm(x * 0.09, z * 0.09, 4));
  m *= 1 - 0.8 * smooth(0.72, 0.95, x / (r + 1e-6)) * (1 - smooth(60, 150, x));                                 // the canyon opens to the east, toward the Dead Sea
  m += 11 * (1 - smooth(3, 50, Math.hypot(x - SUMMIT.x, z - SUMMIT.z)));              // the one peak that can be climbed
  const st = m / 3.4, f = Math.floor(st); m = (f + smooth(0.5, 0.95, st - f)) * 3.4 * 0.72 + m * 0.28;   // rock benches with cliffs between them, like the canyon walls of the Judean Desert
  h += m;
  for (const m of MOUNDS) { const dx = x - m[0], dz = z - m[1]; h += m[2] * Math.exp(-(dx * dx + dz * dz) / (2 * m[3] * m[3])); }
  return h;
}
let TRAIL_H0 = 0;
function H0(x, z) {
  let h = Hbase(x, z);
  if (x < -28 && x > -105 && z > -50 && z < -4) {   // the trail is a ramp cut into the slope, and the summit is flat
    const q = trailAt(x, z), w = 1 - smooth(2.6, 6, q.d);
    if (w > 0) h += (TRAIL_H0 + (SUMMIT.h - TRAIL_H0) * Math.pow(q.s, 1.35) - h) * w;
    h += (SUMMIT.h - h) * (1 - smooth(SUMMIT.r, SUMMIT.r + 4.5, Math.hypot(x - SUMMIT.x, z - SUMMIT.z)));
  }
  return h;
}
TRAIL_H0 = Hbase(TRAIL[0][0], TRAIL[0][1]); SUMMIT.h = Math.max(24, Hbase(SUMMIT.x, SUMMIT.z) + 0.5);
const WADI = [[34, -46], [27, -30], [20, -16], [25, -2], [21, 12], [26, 24], [20, 36], [24, 48]];
function wadiDist(x, z) {
  let best = 1e9;
  for (let i = 0; i < WADI.length - 1; i++) {
    const ax = WADI[i][0], az = WADI[i][1], bx = WADI[i + 1][0] - ax, bz = WADI[i + 1][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)));
    best = Math.min(best, Math.hypot(x - ax - bx * t, z - az - bz * t));
  }
  return best;
}
const GEV = { x: -27, z: 14, r: 5.6, depth: 1.15, name: 'gev', pits: [{ x: -2.7, z: 0.2, r: 3.1, d: 1.7 }, { x: 1.7, z: 2.5, r: 1.9, d: 0.75 }, { x: 0.8, z: -2.9, r: 1.5, d: 0.45 }] }, OASIS = { x: 9, z: -35, r: 2.7, depth: 0.55, name: 'oasis' };
GEV.base = H0(GEV.x, GEV.z); GEV.level = GEV.base - 0.28; OASIS.base = H0(OASIS.x, OASIS.z); OASIS.level = OASIS.base - 0.12;
function H(x, z, plain) {
  let h = H0(x, z);
  if (x > 46 || z > 200 || z < -200) h = Heast(x, z, h, plain);
  const wd = wadiDist(x, z); if (wd < 5.6) h -= 0.85 * (1 - smooth(2.0, 5.6, wd));
  for (const q of [GEV, OASIS]) {
    const d = Math.hypot(x - q.x, z - q.z);
    if (d < 11) { h += (q.base - h) * (1 - smooth(q.r + 1.2, 11, d)); h -= q.depth * (1 - smooth(q.r * 0.45, q.r + 0.5, d)); if (q.pits) for (const k of q.pits) h -= k.d * (1 - smooth(k.r * 0.3, k.r, Math.hypot(x - q.x - k.x, z - q.z - k.z))); }
  }
  return h;
}
const GN = 340, GS = 280, heights = new Float32Array((GN + 1) * (GN + 1));
const KE = LITE ? 4 : 2, DXE = GS / GN * KE, NXE = Math.round(440 / DXE), PZE = Math.ceil(70 / DXE), NZE = GN / KE + 2 * PZE, ZE0 = -GS / 2 - PZE * DXE, heightsE = new Float32Array((NXE + 1) * (NZE + 1));
const XE1 = EAST.X0 + NXE * DXE, MO = LITE ? 12 : 4, SO = GS / GN * MO;
// the outer lines sit on the same lattice as the fine sheets' vertices, so along every border the coarse corners meet fine ones and no crack opens
const lines = (a, b, must) => { const d = GS / GN, out = must.slice(); for (let k = Math.ceil((a / d - 2) / MO); (MO * k + 2) * d < b + 1e-6; k++) { const v = (MO * k + 2) * d; if (!must.some(q => Math.abs(q - v) < SO * 0.45)) out.push(v); } return Float64Array.from(out.sort((p, q) => p - q)); };
const XO = lines(-520, XE1 - SO * 0.45, [-GS / 2, GS / 2, XE1]), ZO = lines(-920, 920, [-GS / 2, GS / 2, ZE0, -ZE0]), NOX = XO.length, NOZ = ZO.length, heightsO = new Float32Array(NOX * NOZ);
for (let j = 0; j < NOZ; j++) for (let i = 0; i < NOX; i++) heightsO[i + NOX * j] = H(XO[i], ZO[j]);
const cellOf = (A, v) => { let lo = 0, hi = A.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (A[m] <= v) lo = m; else hi = m - 1; } return lo; };
function HmO(x, z) {
  const ix = cellOf(XO, x), iz = cellOf(ZO, z), u = Math.max(0, Math.min(1, (x - XO[ix]) / (XO[ix + 1] - XO[ix]))), v = Math.max(0, Math.min(1, (z - ZO[iz]) / (ZO[iz + 1] - ZO[iz])));
  const a = heightsO[ix + NOX * iz], b = heightsO[ix + NOX * (iz + 1)], c = heightsO[ix + 1 + NOX * (iz + 1)], d = heightsO[ix + 1 + NOX * iz];
  return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
}
function Hm(x, z) {
  if (x > EAST.X0 ? (x >= XE1 || z <= ZE0 || z >= -ZE0) : (x < -GS / 2 || z < -GS / 2 || z > GS / 2)) return HmO(x, z);
  if (x > EAST.X0) {
    if (x > CAN.box[0] && x < CAN.box[1] && z > CAN.box[2] && z < CAN.box[3]) { const q = CAN.near(x, z); if (Math.abs(q.u) < CAN.CAPW - 0.5 && q.s > -6 && q.s < CAN.END + CAN.CAPW - 0.5) return H(x, z, true) + 0.1; }
    const fx = (x - EAST.X0) / DXE, fz = (z - ZE0) / DXE, n = NXE + 1, ix = Math.max(0, Math.min(NXE - 1, Math.floor(fx))), iz = Math.max(0, Math.min(NZE - 1, Math.floor(fz)));
    const u = Math.min(1, fx - ix), v = Math.max(0, Math.min(1, fz - iz)), a = heightsE[ix + n * iz], b = heightsE[ix + n * (iz + 1)], c = heightsE[ix + 1 + n * (iz + 1)], d = heightsE[ix + 1 + n * iz];
    return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
  }
  const fx = (x + GS / 2) / GS * GN, fz = (z + GS / 2) / GS * GN, n = GN + 1;
  const ix = Math.max(0, Math.min(GN - 1, Math.floor(fx))), iz = Math.max(0, Math.min(GN - 1, Math.floor(fz)));
  const u = fx - ix, v = fz - iz;
  const a = heights[ix + n * iz], b = heights[ix + n * (iz + 1)], c = heights[ix + 1 + n * (iz + 1)], d = heights[ix + 1 + n * iz];
  return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
}
{
  const g = new THREE.PlaneGeometry(GS, GS, GN, GN);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); heights[i] = H(x, z); p.setY(i, heights[i]);
    let r = 1, gg = 1, b = 1;
    const wk = 1 - smooth(1.5, 5.2, wadiDist(x, z)); r += 0.1 * wk; gg += 0.16 * wk; b += 0.26 * wk;
    const ok = (1 - smooth(3, 9.5, Math.hypot(x - OASIS.x, z - OASIS.z))) * 0.8; r += (0.5 - r) * ok; gg += (0.8 - gg) * ok; b += (0.4 - b) * ok;
    const gk = (1 - smooth(GEV.r - 0.7, GEV.r + 2.3, Math.hypot(x - GEV.x, z - GEV.z))) * 0.8; r += (0.66 - r) * gk; gg += (0.66 - gg) * gk; b += (0.7 - b) * gk;
    const mk = smooth(0, 12, Math.min(Math.hypot(x, z) - 46, eastEdge(x, z)));   // rock layers on the canyon walls
    if (mk > 0) { const hh = heights[i], w = Math.sin(hh * 1.85 + fbm(x * 0.03, z * 0.03, 3) * 4), dk = Math.sin(hh * 0.9 + 1.3) > 0.8 ? 0.7 : 1, s = (0.9 + 0.13 * w) * dk; r *= 1 + (s * 1.03 - 1) * mk; gg *= 1 + (s * 0.96 - 1) * mk; b *= 1 + (s * 0.86 - 1) * mk; }
    if (x < -30 && x > -100) { const tk = (1 - smooth(0.7, 2.2, trailAt(x, z).d)) * 0.85; if (tk > 0) { r += (1.34 - r) * tk; gg += (1.32 - gg) * tk; b += (1.27 - b) * tk; } }   // the trodden path is paler
    col.set([r, gg, b], i * 3);
  }
  for (let i = 0; i < p.count; i++) { const ix = i % (GN + 1), iz = (i - ix) / (GN + 1); if (ix === 0 || iz === 0 || iz === GN) { heights[i] = HmO(p.getX(i), p.getZ(i)); p.setY(i, heights[i]); } }   // the outer edges sit on the coarse outer ground
  for (let iz = 0; iz <= GN; iz++) {   // the east ground is coarser: along the seam this edge follows its straight lines, so no crack shows
    const k0 = Math.floor(iz / KE) * KE, k1 = Math.min(GN, k0 + KE), i = GN + (GN + 1) * iz, z0 = -GS / 2 + k0 * GS / GN, z1 = -GS / 2 + k1 * GS / GN;
    heights[i] = k1 === k0 ? H(GS / 2, z0) : H(GS / 2, z0) + (H(GS / 2, z1) - H(GS / 2, z0)) * (iz - k0) / (k1 - k0); p.setY(i, heights[i]);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = LITE ? new THREE.MeshLambertMaterial({ map: sandColor, vertexColors: true })
    : new THREE.MeshStandardMaterial({ map: sandColor, bumpMap: sandBump, bumpScale: 0.35, roughness: 0.96, metalness: 0, vertexColors: true });
  let gg2 = g;
  if (LITE) { // tablets draw every second vertex: a quarter of the triangles. Hm() still reads the full grid, so nothing moves
    const N2 = GN / 2, n2 = N2 + 1, n = GN + 1; gg2 = new THREE.PlaneGeometry(GS, GS, N2, N2); gg2.rotateX(-Math.PI / 2);
    const p2 = gg2.attributes.position, c2 = new Float32Array(p2.count * 3);
    for (let j = 0; j < p2.count; j++) { const i = (j % n2) * 2 + n * Math.floor(j / n2) * 2; p2.setY(j, heights[i]); c2[j * 3] = col[i * 3]; c2[j * 3 + 1] = col[i * 3 + 1]; c2[j * 3 + 2] = col[i * 3 + 2]; }
    gg2.setAttribute('color', new THREE.BufferAttribute(c2, 3)); gg2.computeVertexNormals(); g.dispose();
  }
  const ground = new THREE.Mesh(gg2, m);
  ground.receiveShadow = true;
  scene.add(ground);
  // the east ground: one more sheet from the seam out to the Dead Sea
  const nx = NXE + 1, nz = NZE + 1, pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), cE = new Float32Array(nx * nz * 3), cD = new Float32Array(nx * nz * 4), uvD = new Float32Array(nx * nz * 2), idx = new Uint32Array(NXE * NZE * 6);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = i + nx * j, x = EAST.X0 + i * DXE, z = ZE0 + j * DXE, h = j === 0 || j === NZE || i === NXE || (i === 0 && Math.abs(z) > GS / 2 + 1e-4) ? HmO(x, z) : H(x, z); heightsE[k] = h; pos.set([x, h, z], k * 3); uv.set([(x + GS / 2) / GS, 1 - (z + GS / 2) / GS], k * 2);
    let r = 1, gg = 1, b = 1;
    const mk = smooth(0, 12, eastEdge(x, z));
    if (mk > 0) { const w = Math.sin(h * 1.85 + fbm(x * 0.03, z * 0.03, 3) * 4), dk = Math.sin(h * 0.9 + 1.3) > 0.8 ? 0.7 : 1, s = (0.9 + 0.13 * w) * dk; r *= 1 + (s * 1.03 - 1) * mk; gg *= 1 + (s * 0.96 - 1) * mk; b *= 1 + (s * 0.86 - 1) * mk; }
    const dn = smooth(0, 0.3, duneK(x, z)) * (1 - mk);
    if (dn > 0) {   // golden dune sand: fine wind ripples, a bright windward side and a darker lee side
      const rp = Math.sin((x * 0.75 + z * 0.4) * 2.6 + fbm(x * 0.05, z * 0.05, 2) * 10), gx = (H(x + 1.5, z) - H(x - 1.5, z)) / 3, gz = (H(x, z + 1.5) - H(x, z - 1.5)) / 3;
      const lt = (1 + 0.2 * Math.tanh((gx * 0.8 + gz * 0.45) * 2.2)) * (1 + 0.05 * rp);
      r += (1.62 * lt - r) * dn; gg += (1.3 * lt - gg) * dn; b += (0.8 * lt - b) * dn;
      cD.set([1.04 * lt, 0.99 * lt, 0.9 * lt, smooth(0, 0.6, dn)], k * 4); uvD.set([x / 7, z / 7], k * 2);
    }
    const sh = (1 - smooth(0.25, 2.2, Math.abs(h - EAST.SEA))) * smooth(EAST.SHORE - 30, EAST.SHORE, x) * (1 - mk); if (sh > 0) { r += (1.55 - r) * sh; gg += (1.55 - gg) * sh; b += (1.5 - b) * sh; }   // white salt along the water line
    { const d = Math.hypot(x - EAST.POND.x, z - EAST.POND.z), pk = (1 - smooth(3, 10, d)) * 0.7; if (pk > 0) { r += (0.55 - r) * pk; gg += (0.8 - gg) * pk; b += (0.45 - b) * pk; } }
    cE.set([r, gg, b], k * 3);
  }
  for (let j = 0, q = 0; j < NZE; j++) for (let i = 0; i < NXE; i++) { const a = i + nx * j, b = a + nx, c = b + 1, d = a + 1; idx.set([a, b, d, b, c, d], q); q += 6; }
  const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(pos, 3)); ge.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); ge.setAttribute('color', new THREE.BufferAttribute(cE, 3)); ge.setIndex(new THREE.BufferAttribute(idx, 1)); ge.computeVertexNormals();
  const east = new THREE.Mesh(ge, m); east.receiveShadow = true; scene.add(east); EAST.mat = m;
  { // the dunes get their own smooth sand skin, with wind ripples and no pebbles
    const di = []; for (let j = 0; j < NZE; j++) for (let i = 0; i < NXE; i++) { const a = i + nx * j, b = a + nx, c = b + 1, d = a + 1; if (cD[a * 4 + 3] + cD[b * 4 + 3] + cD[c * 4 + 3] + cD[d * 4 + 3] > 0) di.push(a, b, d, b, c, d); }
    const gd = new THREE.BufferGeometry(); gd.setAttribute('position', ge.attributes.position); gd.setAttribute('normal', ge.attributes.normal); gd.setAttribute('uv', new THREE.BufferAttribute(uvD, 2)); gd.setAttribute('color', new THREE.BufferAttribute(cD, 4)); gd.setIndex(di);
    const rip = canvasTex(256, (c, s) => {
      c.fillStyle = '#efd49a'; c.fillRect(0, 0, s, s);
      for (let k = 0; k < 16; k++) for (const [dy, col, w, al] of [[0, '#d9b877', 5, 0.55], [6, '#fff0c4', 4, 0.5]]) {
        c.strokeStyle = col; c.lineWidth = w; c.globalAlpha = al; c.beginPath();
        for (let x = -4; x <= s + 4; x += 4) { const y = k * 16 + dy + 3.2 * Math.sin(x / s * Math.PI * 4 + k * 1.7) + 1.6 * Math.sin(x / s * Math.PI * 10 + k); x < 0 ? c.moveTo(x, y) : c.lineTo(x, y); }
        c.stroke();
      }
      c.globalAlpha = 1;
    });
    rip.wrapS = rip.wrapT = THREE.RepeatWrapping;
    const opt = { map: rip, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    const dune = new THREE.Mesh(gd, LITE ? new THREE.MeshLambertMaterial(opt) : new THREE.MeshStandardMaterial(Object.assign({ roughness: 1 }, opt)));
    dune.position.y = 0.03; dune.receiveShadow = true; dune.renderOrder = -1; scene.add(dune);
  }
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 2400), LITE ? new THREE.MeshLambertMaterial({ color: 0x3fb7c2, transparent: true, opacity: 0.86 }) : new THREE.MeshStandardMaterial({ color: 0x2f9fb0, transparent: true, opacity: 0.84, roughness: 0.12, metalness: 0.3, emissive: 0x0a3a44, emissiveIntensity: 0.35 }));
  sea.material.polygonOffset = true; sea.material.polygonOffsetFactor = -2; sea.material.polygonOffsetUnits = -4;
  sea.rotation.x = -Math.PI / 2; sea.position.set(EAST.SHORE + 440, EAST.SEA, 0); scene.add(sea);
  { // the outer ground: north, south, the long shore and all the mountains around
    const po = new Float32Array(NOX * NOZ * 3), uo = new Float32Array(NOX * NOZ * 2), co = new Float32Array(NOX * NOZ * 3), io = [];
    for (let j = 0; j < NOZ; j++) for (let i = 0; i < NOX; i++) {
      const k = i + NOX * j, x = XO[i], z = ZO[j], h = heightsO[k]; po.set([x, h, z], k * 3); uo.set([(x + GS / 2) / GS, 1 - (z + GS / 2) / GS], k * 2);
      let r = 1, gg = 1, b = 1; const e = Math.min(Math.hypot(x, z) - 46, eastEdge(x, z)), mk = smooth(0, 12, e), mix = (R, G, B, a) => { r += (R - r) * a; gg += (G - gg) * a; b += (B - b) * a; };
      if (mk > 0) { const w = Math.sin(h * 1.85 + fbm(x * 0.03, z * 0.03, 3) * 4), dk = Math.sin(h * 0.9 + 1.3) > 0.8 ? 0.7 : 1, q = (0.9 + 0.13 * w) * dk; r *= 1 + (q * 1.03 - 1) * mk; gg *= 1 + (q * 0.96 - 1) * mk; b *= 1 + (q * 0.86 - 1) * mk; }
      else {
        if (z < -230) {
          const q = EAST.CRATER, d = Math.hypot(x - q.x, z - q.z);
          if (d < q.r * 1.15) { const band = ((h + 30) * 0.42 + fbm(x * 0.02, z * 0.02, 2) * 1.5) % 4, a = (1 - smooth(0.85, 1.15, d / q.r)) * 0.85; const cs = [[1.25, 0.62, 0.5], [1.4, 1.15, 0.6], [0.95, 0.7, 1.15], [1.45, 1.4, 1.3]][Math.floor(band) & 3]; mix(cs[0], cs[1], cs[2], a); }   // the crater's coloured sands, in layers
          else mix(1.06, 0.93, 0.84, 0.5 * smooth(280, 400, -z));
        } else if (z > 380 && z < 700) { const a = 1 - smooth(11, 24, Math.abs(z - wadiZ(x))); if (a > 0) mix(1.22, 1.2, 1.14, a * 0.8); }   // pale gravel in the wadi bed
        const sh = (1 - smooth(0.25, 2.2, Math.abs(h - EAST.SEA))) * smooth(EAST.SHORE - 30, EAST.SHORE, x); if (sh > 0) mix(1.55, 1.55, 1.5, sh);
        const md = (1 - smooth(EAST.MUD.r * 0.6, EAST.MUD.r + 2, Math.hypot(x - EAST.MUD.x, z - EAST.MUD.z))); if (md > 0) mix(0.42, 0.36, 0.32, md);
      }
      co.set([r, gg, b], k * 3);
    }
    const hole = (x, z) => (Math.abs(x) < GS / 2 && Math.abs(z) < GS / 2) || (x > EAST.X0 && x < XE1 && z > ZE0 && z < -ZE0);
    for (let j = 0; j < NOZ - 1; j++) for (let i = 0; i < NOX - 1; i++) { if (hole((XO[i] + XO[i + 1]) / 2, (ZO[j] + ZO[j + 1]) / 2)) continue; const a = i + NOX * j, b = a + NOX, c = b + 1, d = a + 1; io.push(a, b, d, b, c, d); }
    const go = new THREE.BufferGeometry(); go.setAttribute('position', new THREE.BufferAttribute(po, 3)); go.setAttribute('uv', new THREE.BufferAttribute(uo, 2)); go.setAttribute('color', new THREE.BufferAttribute(co, 3)); go.setIndex(io); go.computeVertexNormals();
    const outer = new THREE.Mesh(go, m); outer.receiveShadow = true; scene.add(outer);
  }
  for (let i = 0; i <= CAN.n; i++) { const q = CAN.at(i * CAN.ds); CAN.topS[i] = H(q.x, q.z, true) + 0.1; }
  CAN.floorY = s => { const f = Math.max(0, Math.min(CAN.n - 1e-6, s / CAN.ds)), i = Math.floor(f); return CAN.topS[i] + (CAN.topS[i + 1] - CAN.topS[i]) * (f - i) - CAN.D(s); };
}

// ---------- sky ----------
const moonDir = new THREE.Vector3(-0.5, 0.25, -0.83).normalize();
const sunDir = new THREE.Vector3(0.78, 0.2, -0.6).normalize();
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { uMoon: { value: moonDir }, uSun: { value: sunDir }, uT: { value: 0 } },
  vertexShader: `varying vec3 vDir; void main(){ vDir=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `varying vec3 vDir; uniform vec3 uMoon; uniform vec3 uSun; uniform float uT; ${GLSL_NOISE}
  void main(){
    vec3 d=normalize(vDir); float h=clamp(d.y,0.,1.);
    vec3 night=mix(vec3(.040,.060,.150),vec3(.004,.007,.022),pow(h,.42));
    night+=vec3(.10,.055,.045)*pow(1.-h,9.);
    vec3 n=normalize(vec3(.55,.42,-.72)); float b=dot(d,n);
    vec2 q=d.xz/(abs(d.y)+.45);
    float band=exp(-b*b*11.);
    float cl=fbm(q*3.2+vec2(4.,1.)); float dust=fbm(q*6.5-vec2(2.,7.));
    night+=band*(.012+.11*cl*cl)*vec3(.62,.70,1.)*smoothstep(.0,.25,d.y);
    night-=band*.03*smoothstep(.5,.75,dust)*vec3(.6,.7,1.);
    float m=max(dot(d,normalize(uMoon)),0.);
    night+=vec3(.55,.65,1.)*(pow(m,24.)*.03+pow(m,260.)*.3);

    vec3 sn=normalize(uSun); float sd=max(dot(d,sn),0.);
    float az=max(dot(normalize(d.xz+vec2(1e-5)),normalize(sn.xz)),0.);
    vec3 hz=mix(vec3(.50,.30,.40),vec3(1.05,.50,.16),az*az);
    vec3 sunset=mix(hz,vec3(.62,.36,.50),smoothstep(0.,.22,h));
    sunset=mix(sunset,vec3(.13,.19,.44),smoothstep(.12,.7,h));
    vec2 cp=d.xz/(max(d.y,0.)+.22);
    float cc=smoothstep(.48,.72,fbm(vec2(cp.x*.55+3.,cp.y*1.6)))*smoothstep(.03,.12,d.y)*smoothstep(.6,.25,d.y);
    vec3 ccol=mix(vec3(.42,.26,.40),vec3(1.2,.55,.25),pow(az,3.));
    sunset=mix(sunset,ccol,cc*.75);
    sunset+=vec3(1.5,.75,.28)*(pow(sd,900.)*4.+pow(sd,60.)*.55+pow(sd,7.)*.18);

    vec3 dusk=mix(mix(vec3(.20,.14,.26),vec3(.55,.24,.16),az*az*az),vec3(.022,.032,.10),smoothstep(0.,.5,h));
    dusk=mix(dusk,ccol*.25,cc*.5);
    dusk+=night*.35;
    vec3 col=uT<.5?mix(sunset,dusk,uT*2.):mix(dusk,night,(uT-.5)*2.);
    gl_FragColor=vec4(max(col,0.),1.);
  }`
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), skyMat);
sky.renderOrder = -10; scene.add(sky);

// stars
let starMat;
{
  const N = 6500, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), sz = new Float32Array(N), ph = new Float32Array(N);
  const bn = new THREE.Vector3(0.55, 0.42, -0.72).normalize(), v = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    do {
      v.set(rr(-1, 1), rr(-0.05, 1), rr(-1, 1));
      if (i % 3 === 0) v.addScaledVector(bn, -v.dot(bn) * rr(0.6, 1));
    } while (v.lengthSq() < 0.05 || v.lengthSq() > 1.2 || v.y < -0.02);
    v.normalize().multiplyScalar(820);
    pos.set([v.x, v.y, v.z], i * 3);
    const t = Math.random(), w = 0.6 + Math.random() * 0.9;
    col.set([w * (t < 0.2 ? 1 : 0.82), w * 0.88, w * (t > 0.75 ? 1 : 0.8)], i * 3);
    sz[i] = 1 + Math.pow(Math.random(), 7) * 3.6 + Math.random() * 0.7; ph[i] = Math.random() * 100;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
  starMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPR: { value: PR }, uFade: { value: 0 } },
    vertexShader: `attribute vec3 aCol; attribute float aSize; attribute float aPh; uniform float uTime; uniform float uPR; uniform float uFade; varying vec3 vC;
      void main(){ float tw=.72+.28*sin(uTime*(1.2+fract(aPh)*2.5)+aPh); vC=aCol*tw*uFade*smoothstep(-.01,.12,normalize(position).y);
      gl_PointSize=aSize*uPR; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.05,d); gl_FragColor=vec4(vC*a*1.5,1.); }`
  });
  const stars = new THREE.Points(g, starMat); stars.renderOrder = -9; stars.frustumCulled = false; scene.add(stars);
}

// moon
let moonMat;
{
  const tex = canvasTex(256, (g, s) => {
    g.fillStyle = '#f3ecd8'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 46; i++) {
      g.fillStyle = `rgba(150,140,125,${rr(0.12, 0.4)})`;
      g.beginPath(); g.ellipse(rr(0, s), rr(0, s), rr(4, 24), rr(3, 14), rr(0, 3), 0, 7); g.fill();
    }
  });
  moonMat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(2.2, 2.1, 1.85), fog: false });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(26, 32, 24), moonMat);
  moon.position.copy(moonDir).multiplyScalar(800); scene.add(moon);
}

// ---------- lights ----------
const hemi = new THREE.HemisphereLight(0x5068c4, 0x2a2018, 1.5); scene.add(hemi);
const moonLight = new THREE.DirectionalLight(0x9db4ff, 2.4);
moonLight.position.copy(moonDir).multiplyScalar(40);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(2048, 2048);
Object.assign(moonLight.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 });
moonLight.shadow.bias = -0.0006; moonLight.shadow.normalBias = 0.03;
scene.add(moonLight);

const fireLight = new THREE.PointLight(0xff8a3a, 26, 40, 2);
fireLight.position.set(0, 0.7, 0);
fireLight.castShadow = true;
fireLight.shadow.mapSize.set(1024, 1024);
fireLight.shadow.bias = -0.0015; fireLight.shadow.normalBias = 0.012;
fireLight.shadow.camera.near = 0.15; fireLight.shadow.camera.far = 30;
scene.add(fireLight);
const fireFill = new THREE.PointLight(0xff5a1c, 5, 12, 2);
fireFill.position.set(0, 0.25, 0); scene.add(fireFill);
fireLight.visible = fireFill.visible = false;

// time of day: 0 = sunset, 0.5 = dusk, 1 = night
const C3 = a => a.map(c => new THREE.Color(c));
const TOD = { dirCol: C3([0xffab66, 0xb98aa8, 0x9db4ff]), dirInt: [3.4, 0.9, 2.4], hemiSky: C3([0xb9a0d0, 0x8f80c8, 0x5068c4]),
  hemiGnd: C3([0x6a4630, 0x3c2c2c, 0x2a2018]), hemiInt: [1.05, 1.5, 1.5], fog: C3([0xc48a70, 0x3b3050, 0x0b1126]) };
const env = { tod: 0, target: 0, speed: 0.16 }, lightDir = sunDir.clone();
const _tv = new THREE.Vector3();
const k3 = (a, t, out) => t < 0.5 ? out.lerpColors(a[0], a[1], t * 2) : out.lerpColors(a[1], a[2], (t - 0.5) * 2);
const n3 = (a, t) => t < 0.5 ? a[0] + (a[1] - a[0]) * t * 2 : a[1] + (a[2] - a[1]) * (t - 0.5) * 2;
function applyTod(t) {
  skyMat.uniforms.uT.value = t; starMat.uniforms.uFade.value = smooth(0.35, 0.95, t);
  moonMat.color.setRGB(2.2, 2.1, 1.85).multiplyScalar(0.3 + 0.7 * t);
  k3(TOD.dirCol, t, moonLight.color); moonLight.intensity = n3(TOD.dirInt, t);
  _tv.lerpVectors(sunDir, moonDir, smooth(0.25, 0.75, t)).normalize(); lightDir.copy(_tv);
  k3(TOD.hemiSky, t, hemi.color); k3(TOD.hemiGnd, t, hemi.groundColor); hemi.intensity = n3(TOD.hemiInt, t);
  k3(TOD.fog, t, scene.fog.color);
  const lit = 1 - (env.dark || 0); moonLight.intensity *= lit; hemi.intensity *= lit;
}
applyTod(0);

// ---------- helpers ----------
const UP = new THREE.Vector3(0, 1, 0);
function cyl(a, b, r, mat, r2 = r, seg = 10) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, len, seg, 1), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  m.castShadow = m.receiveShadow = true;
  return m;
}
function rockGeo(seed) {
  const g = new THREE.SphereGeometry(1, LITE ? 7 : 20, LITE ? 5 : 14), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = fbm(v.x * 1.25 + seed + v.z * 0.9, v.y * 1.25 + seed * 2 - v.z * 0.7, 4);
    const n2 = fbm(v.x * 4.5 + seed, v.y * 4.5 + v.z * 3.1, 3);
    v.multiplyScalar(0.7 + n * 0.55 + n2 * 0.1);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rockMat = new THREE.MeshStandardMaterial({ map: rockTex, bumpMap: grainBump, bumpScale: 1.2, roughness: 0.93, color: 0xbfb3a4 });
const rockGeos = [rockGeo(1.3), rockGeo(5.1), rockGeo(9.7)];
const fireG = new THREE.Group(); fireG.visible = false; scene.add(fireG);

// scattered rocks; the bigger ones block the way
const solids = [];
const farFrom = (x, z, q, d) => Math.hypot(x - q.x, z - q.z) > d;
{
  const N = 260, im = new THREE.InstancedMesh(rockGeos[0], rockMat, N), o = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    let x, z, r, g = 0;
    do { const a = rr(0, 6.283); r = 12 + Math.pow(rnd(), 1.5) * 56; x = Math.cos(a) * r; z = Math.sin(a) * r; }
    while (!(farFrom(x, z, GEV, GEV.r + 4.3) && farFrom(x, z, OASIS, 7) && farFrom(x, z, { x: 8.2, z: 8.6 }, 6)) && ++g < 50);
    const s = Math.pow(rnd(), 3) * 1.1 * smooth(6, 30, r) + 0.05 + rnd() * 0.09;
    o.position.set(x, H(x, z) + s * 0.15, z); o.scale.set(s * rr(0.8, 1.4), s * rr(0.5, 0.9), s * rr(0.8, 1.3));
    o.rotation.set(rr(-0.4, 0.4), rr(0, 6), rr(-0.4, 0.4)); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    if (s > 0.38 && r < 50) solids.push({ x, z, r: s * 0.9 });
  }
  im.castShadow = im.receiveShadow = true; scene.add(im);
}

// ---------- campfire ----------
const coalMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `varying vec2 vUv; uniform float uTime; ${GLSL_NOISE}
    void main(){ vec2 p=(vUv-.5)*2.; float r=length(p);
      float n=fbm(p*5.+vec2(0.,uTime*.12)); float c=smoothstep(.38,.75,n+.25*sin(uTime*1.7+n*9.)*.3);
      vec3 col=mix(vec3(.05,.02,.01),vec3(3.2,.9,.12),c)*smoothstep(1.,.35,r);
      gl_FragColor=vec4(col,1.); }`
});
const coals = new THREE.Mesh(new THREE.CircleGeometry(0.62, 32), coalMat);
coals.rotation.x = -Math.PI / 2; coals.position.y = 0.035; fireG.add(coals);

const flameMats = [];
function flame(w, h, seed, gain, y) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uSeed: { value: seed }, uGain: { value: gain } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime,uSeed,uGain; ${GLSL_NOISE}
    void main(){
      float x=(vUv.x-.5)*2., y=vUv.y, t=uTime;
      float n1=fbm(vec2(x*1.7+uSeed, y*2.1-t*1.9));
      float n2=fbm(vec2(x*4.2+uSeed*2., y*5.-t*3.3));
      float n3=fbm(vec2(x*9.+uSeed*3., y*11.-t*5.));
      float wob=(n1-.5)*1.25*y;
      float w=mix(.78,.07,pow(y,.6));
      float shape=1.-abs(x+wob)/w;
      float f=shape*1.05+(n2-.5)*1.5*(.3+y)+(n3-.5)*.45-y*.6;
      float i=smoothstep(0.,.95,f);
      i*=smoothstep(0.,.05,y)*smoothstep(1.,.7,y);
      vec3 c=mix(vec3(.75,.05,.0),vec3(1.,.36,.02),smoothstep(.08,.4,i));
      c=mix(c,vec3(1.,.74,.22),smoothstep(.4,.75,i));
      c=mix(c,vec3(1.,.93,.7),smoothstep(.9,1.,i));
      float a=smoothstep(.02,.4,i);
      gl_FragColor=vec4(c*a*uGain,1.);
    }`
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(0, y + h / 2, 0); m.renderOrder = 5; fireG.add(m); flameMats.push(mat); return m;
}
const flames = [flame(1.8, 1.8, 0.0, 1.5, 0.05), flame(1.35, 1.4, 3.7, 1.15, 0.07), flame(0.95, 1.0, 8.2, 1.0, 0.09)];

// particles
const partScale = { value: 1 };
function particleSystem(n, blending) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 4), sz = new Float32Array(n);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 4));
  g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending, uniforms: { uScale: partScale },
    vertexShader: `attribute vec4 aColor; attribute float aSize; uniform float uScale; varying vec4 vC;
      void main(){ vC=aColor; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=aSize*uScale/(-mv.z); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,0.,d); gl_FragColor=vec4(vC.rgb,vC.a*a); }`
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 6; fireG.add(pts);
  return { n, pos, col, sz, g, life: new Float32Array(n), max: new Float32Array(n).fill(1), vel: new Float32Array(n * 3), seed: Float32Array.from({ length: n }, () => Math.random() * 100) };
}
const embers = particleSystem(90, THREE.AdditiveBlending);
const smoke = particleSystem(36, THREE.NormalBlending);
for (const s of [embers, smoke]) for (let i = 0; i < s.n; i++) s.life[i] = Math.random() * 3;

// ---------- seats, planks, marshmallow, finjan ----------
const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, bumpMap: grainBump, bumpScale: 2, roughness: 0.95 });
const plankMat = new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.85 });

// ---------- the wider world ----------
const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, color: 0x9a8370, roughness: 1 });
const leafMat = new THREE.MeshStandardMaterial({ color: 0x3c4f2a, roughness: 1, bumpMap: grainBump, bumpScale: 2 });
const greenMat = new THREE.MeshStandardMaterial({ color: 0x6f9a44, roughness: 1 });
const swayers = [], fronds = [];
function acacia(x, z, s, low) {
  const tree = new THREE.Group();
  const limb = (points, r) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 20, r, 7), trunkMat); m.castShadow = true; tree.add(m); };
  limb([V(0, -0.2, 0), V(0.15, 1.2, 0.05), V(-0.1, 2.3, 0.1), V(0.1, 3.1, 0)], 0.16);
  limb([V(-0.05, 2.2, 0.1), V(-0.9, 3.0, 0.4), V(-1.9, 3.5, 0.6)], 0.075);
  limb([V(0.05, 2.5, 0), V(0.9, 3.2, -0.5), V(1.8, 3.55, -0.9)], 0.07);
  limb([V(0, 2.8, 0), V(0.3, 3.4, 0.9), V(0.4, 3.7, 1.7)], 0.06);
  limb([V(0, 2.9, 0), V(-0.5, 3.4, -0.8), V(-0.9, 3.7, -1.6)], 0.055);
  const N = 60, im = new THREE.InstancedMesh(rockGeos[1], leafMat, N), o = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const a = rr(0, 6.283), r = Math.sqrt(rnd()) * 2.9;
    o.position.set(Math.cos(a) * r, 3.75 + rr(-0.15, 0.25) - r * r * 0.035, Math.sin(a) * r);
    const q = rr(0.45, 0.95); o.scale.set(q, q * rr(0.22, 0.36), q);
    o.rotation.set(rr(-0.2, 0.2), rr(0, 6), rr(-0.2, 0.2)); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
  }
  im.castShadow = true; im.receiveShadow = true; tree.add(im); swayers.push({ o: im, ph: x * 1.7 + z });
  if (low) {
    limb([V(0.1, 1.25, 0.05), V(0.8, 1.5, 0.45), V(1.5, 1.42, 0.85)], 0.04);
    for (const q of [[1.5, 1.45, 0.85, 0.3], [1.15, 1.56, 0.62, 0.22], [1.75, 1.36, 1.0, 0.2]]) {
      const lf = new THREE.Mesh(rockGeos[2], greenMat); lf.position.set(q[0], q[1], q[2]); lf.scale.set(q[3], q[3] * 0.45, q[3]); lf.castShadow = true; tree.add(lf);
    }
  } else tree.rotation.y = rr(0, 6.28);
  tree.position.set(x, H(x, z), z); tree.scale.setScalar(s); scene.add(tree);
  solids.push({ x, z, r: 0.3 * s + 0.1 });
}
const TREES = [[-7.5, -7.8, 1.15], [-30, -22, 2.1], [16, -10, 0.8], [23, 6, 1.3], [19, 30, 0.9], [-12, 22, 1.0], [-20, -38, 1.4], [33, 18, 0.7], [-38, 2, 1.2], [4, 24, 0.6], [-16, -18, 0.75], [30, -28, 1.0], [-34, 30, 0.9]];
TREES.forEach((t, i) => acacia(t[0], t[1], t[2], i === 0));

const palmLeaf = new THREE.MeshStandardMaterial({ color: 0x4f7a2c, roughness: 0.9, side: THREE.DoubleSide });
const frond = (() => {
  const g = new THREE.PlaneGeometry(0.55, 2.6, 2, 8); g.translate(0, 1.3, 0); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), u = y / 2.6, x = p.getX(i) * (1 - u * 0.85); p.setXYZ(i, x, y * 0.92, u * u * 1.5 + Math.abs(x) * 0.4); }
  g.computeVertexNormals(); return g;
})();
function palm(x, z, h) {
  const g = new THREE.Group(), lean = rr(-0.5, 0.5);
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -0.2, 0), V(lean * 0.3, h * 0.5, 0), V(lean, h, 0)]), 14, 0.16, 8), trunkMat); m.castShadow = true; g.add(m);
  for (let i = 0; i < 10; i++) {
    const pv = new THREE.Group(); pv.position.set(lean, h, 0); pv.rotation.y = i / 10 * 6.283 + rr(-0.2, 0.2);
    const f = new THREE.Mesh(frond, palmLeaf); f.rotation.x = rr(0.6, 1.15); f.castShadow = true; pv.add(f); g.add(pv); fronds.push({ o: f, base: f.rotation.x, ph: x + i * 2.1 });
  }
  g.position.set(x, H(x, z), z); g.rotation.y = rr(0, 6.28); scene.add(g); solids.push({ x, z, r: 0.35 });
}
for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + rr(-0.3, 0.3), r = OASIS.r + rr(1.3, 4.2); palm(OASIS.x + Math.cos(a) * r, OASIS.z + Math.sin(a) * r, rr(3.2, 5.2)); }

const waterMat = new THREE.MeshStandardMaterial({ color: 0x1f7f8c, transparent: true, opacity: 0.8, roughness: 0.08, metalness: 0.35, emissive: 0x0a3a44, emissiveIntensity: 0.5, side: THREE.DoubleSide });
const POOLS = [GEV, OASIS];
for (const q of POOLS) { const w = new THREE.Mesh(new THREE.CircleGeometry(q.r + 0.4, 40), waterMat); w.rotation.x = -Math.PI / 2; w.position.set(q.x, q.level, q.z); w.receiveShadow = true; scene.add(w); }

const bigRock = (x, z, s, sy = 0.8) => {
  const m = new THREE.Mesh(rockGeos[solids.length % 3], rockMat); m.scale.set(s * rr(0.9, 1.2), s * sy, s * rr(0.9, 1.2)); m.rotation.y = rr(0, 6);
  m.position.set(x, H(x, z) + s * sy * 0.3, z); m.castShadow = m.receiveShadow = true; scene.add(m); solids.push({ x, z, r: s * 0.85 }); return m;
};
// the gev is a pool carved in pale limestone: a low rim, a cliff on its west side and four ledges to jump from
const paleRock = new THREE.MeshStandardMaterial({ color: 0xd9ccb2, roughness: 0.95, bumpMap: rockMat.bumpMap, bumpScale: 1.2 });
const gevRock = (a, r, sx, top, solid = 1.2) => {
  const x = GEV.x + Math.cos(a) * r, z = GEV.z + Math.sin(a) * r, y0 = GEV.level - 1.2, hy = (top - y0) / 2;
  const m = new THREE.Mesh(rockGeos[Math.round(a * 7) % 3], paleRock); m.scale.set(sx * rr(0.95, 1.15), hy * 1.08, sx * rr(0.95, 1.15)); m.rotation.y = a * 3;
  m.position.set(x, y0 + hy, z); m.castShadow = m.receiveShadow = true; scene.add(m); if (solid) solids.push({ x, z, r: solid });
};
const D2R = Math.PI / 180;
for (const d of [48, 68, 90, 112, 130, 256, 276, 296, 318]) gevRock(d * D2R, GEV.r + 1.2, rr(0.9, 1.2), GEV.level + rr(0.45, 0.75), 0.95);
[[140, 2.2], [154, 3.0], [168, 3.6], [182, 4.2], [196, 5.0], [210, 5.4], [224, 4.6], [238, 3.4]].forEach(q => gevRock(q[0] * D2R, GEV.r + 2.75, 1.75, GEV.level + q[1], 1.25));
const PLATS = [[151.5, 0.75], [170.5, 1.6], [189.5, 2.6], [208.5, 3.8]].map(q => ({ x: GEV.x + Math.cos(q[0] * D2R) * (GEV.r + 1.0), z: GEV.z + Math.sin(q[0] * D2R) * (GEV.r + 1.0), r: 1.3, top: GEV.level + q[1] }));
const PLATFORM = PLATS[0];
for (const q of PLATS) {
  const hgt = q.top - GEV.level + 1.6, g = new THREE.CylinderGeometry(1.3, 1.65, hgt, 12, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < hgt / 2 - 0.01) { const k = 1 + (fbm(p.getX(i) * 2 + 3 + q.top, p.getZ(i) * 2 + y, 3) - 0.5) * 0.3; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, paleRock); m.position.set(q.x, q.top - hgt / 2, q.z); m.castShadow = m.receiveShadow = true; scene.add(m);
}
const HYRAX = { x: -13, z: 31, perches: [] };
for (let i = 0; i < 7; i++) {
  const a = i * 0.9, r = i ? rr(1.8, 4.4) : 0, x = HYRAX.x + Math.cos(a) * r, z = HYRAX.z + Math.sin(a) * r, s = rr(0.9, 1.6);
  const m = bigRock(x, z, s, 0.75); HYRAX.perches.push({ x, y: m.position.y + s * 0.75 * 0.85, z });
}
const CAIRN = { x: 35, z: -9 };
{
  let y = H(CAIRN.x, CAIRN.z);
  for (let i = 0; i < 5; i++) { const s = 0.42 - i * 0.07, m = new THREE.Mesh(rockGeos[i % 3], rockMat); m.scale.set(s, s * 0.55, s); m.rotation.y = i * 1.3; y += s * 0.42; m.position.set(CAIRN.x, y, CAIRN.z); y += s * 0.38; m.castShadow = true; scene.add(m); }
  solids.push({ x: CAIRN.x, z: CAIRN.z, r: 0.5 });
}
{
  const N = 260, im = new THREE.InstancedMesh(rockGeos[2], rockMat, N), o = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const k = Math.floor(rnd() * (WADI.length - 1)), u = rnd(), ax = WADI[k][0], az = WADI[k][1], dx = WADI[k + 1][0] - ax, dz = WADI[k + 1][1] - az;
    const n = Math.hypot(dx, dz), off = rr(-2.6, 2.6), x = ax + dx * u - dz / n * off, z = az + dz * u + dx / n * off, s = rr(0.05, 0.2);
    o.position.set(x, H(x, z) + s * 0.2, z); o.scale.set(s * rr(0.8, 1.5), s * 0.55, s * rr(0.8, 1.4)); o.rotation.set(0, rr(0, 6), 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
  }
  im.receiveShadow = true; scene.add(im);
}
{
  const N = 220, im = new THREE.InstancedMesh(new THREE.ConeGeometry(0.05, 0.5, 4), greenMat, N), o = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const a = rr(0, 6.283), r = OASIS.r - 0.3 + Math.pow(rnd(), 1.6) * 6, x = OASIS.x + Math.cos(a) * r, z = OASIS.z + Math.sin(a) * r, s = rr(0.6, 1.5);
    o.position.set(x, H(x, z) + 0.2 * s, z); o.scale.set(s, s, s); o.rotation.set(rr(-0.25, 0.25), rr(0, 6), rr(-0.25, 0.25)); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
  }
  scene.add(im);
}
scene.add(moonLight.target);
const hooks = { tick: null, focus: new THREE.Vector3() }, fx = { fireK: 0, steam: 0, fpos: new THREE.Vector3() };
const _sr = new THREE.Vector3(), _su = new THREE.Vector3(), _sf = new THREE.Vector3();

// ---------- post ----------
let composer = null;
if (!LITE) {
  const rt = new THREE.WebGLRenderTarget(innerWidth * PR, innerHeight * PR, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.42, 0.7, 0.92));
  composer.addPass(new OutputPass());
}
let fpsEl = null, jsMs = 0, lowN = 0, prSum = 0, prTry = null, prStop = false, fpsN = 0, fpsT = 0, frameN = 0; const _lp = new THREE.Vector3();
if (SHOWFPS) { fpsEl = document.createElement('div'); fpsEl.style.cssText = 'position:fixed;top:6px;right:8px;z-index:30;font:700 13px monospace;color:#9f9;background:rgba(0,0,0,.55);padding:3px 7px;border-radius:6px;direction:ltr;pointer-events:none'; document.body.appendChild(fpsEl); }

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h); if (composer) composer.setSize(w, h);
  camera.aspect = w / h; camera.fov = w < h ? 62 : 42; camera.updateProjectionMatrix();
  partScale.value = h * PR * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
}
addEventListener('resize', resize); resize();
renderer.domElement.addEventListener('pointerdown', () => { controls.autoRotate = false; });

// ---------- loop ----------
const clock = new THREE.Clock();
function spawnEmber(i) {
  const a = Math.random() * 6.283, r = Math.random() * 0.28;
  embers.pos.set([Math.cos(a) * r, 0.35 + Math.random() * 0.7, Math.sin(a) * r], i * 3);
  embers.vel.set([(Math.random() - 0.5) * 0.5, 0.9 + Math.random() * 1.3, (Math.random() - 0.5) * 0.5], i * 3);
  embers.max[i] = 1.4 + Math.random() * 2.2; embers.life[i] = 0;
  embers.sz[i] = 0.025 + Math.random() * 0.03;
}
function spawnSmoke(i) {
  const a = Math.random() * 6.283, r = Math.random() * 0.2;
  smoke.pos.set([Math.cos(a) * r, 1.5 + Math.random() * 0.4, Math.sin(a) * r], i * 3);
  smoke.vel.set([0.12 + Math.random() * 0.12, 0.55 + Math.random() * 0.3, 0.04 + Math.random() * 0.1], i * 3);
  smoke.max[i] = 5 + Math.random() * 3; smoke.life[i] = 0;
}
function tick() {
  const _t0 = fpsEl ? performance.now() : 0;
  const dt0 = clock.getDelta(), dt = Math.min(dt0, 0.05), t = clock.elapsedTime;
  controls.update();
  starMat.uniforms.uTime.value = t; coalMat.uniforms.uTime.value = t;
  for (const m of flameMats) m.uniforms.uTime.value = t;
  for (const f of flames) f.rotation.y = Math.atan2(camera.position.x - f.position.x, camera.position.z - f.position.z);

  const fl = 0.78 + 0.34 * fbm(t * 3.1, 2.3, 3) + 0.08 * Math.sin(t * 23);
  fireLight.intensity = 26 * fl * fx.fireK; fireFill.intensity = 5 * fl * fx.fireK;
  fireLight.position.set(fx.fpos.x + (fbm(t * 2.2, 9, 2) - 0.5) * 0.16, fx.fpos.y + 0.68 + (fbm(t * 2.6, 4, 2) - 0.5) * 0.14, fx.fpos.z + (fbm(t * 2.4, 1, 2) - 0.5) * 0.16);
  fireFill.position.set(fx.fpos.x, fx.fpos.y + 0.25, fx.fpos.z);

  for (let i = 0; i < embers.n; i++) {
    embers.life[i] += dt;
    if (embers.life[i] > embers.max[i]) spawnEmber(i);
    const k = i * 3, f = embers.life[i] / embers.max[i], s = embers.seed[i];
    embers.vel[k] += Math.sin(t * 3 + s) * dt * 0.9; embers.vel[k + 2] += Math.cos(t * 2.6 + s * 1.7) * dt * 0.9;
    embers.vel[k + 1] -= dt * 0.25;
    embers.pos[k] += embers.vel[k] * dt; embers.pos[k + 1] += embers.vel[k + 1] * dt; embers.pos[k + 2] += embers.vel[k + 2] * dt;
    const b = (1 - f) * (0.6 + 0.4 * Math.sin(t * 20 + s));
    embers.col.set([4.5 * b, 1.5 * b, 0.25 * b, 1], i * 4);
  }
  for (let i = 0; i < smoke.n; i++) {
    smoke.life[i] += dt;
    if (smoke.life[i] > smoke.max[i]) spawnSmoke(i);
    const k = i * 3, f = smoke.life[i] / smoke.max[i];
    smoke.pos[k] += smoke.vel[k] * dt * (0.4 + f); smoke.pos[k + 1] += smoke.vel[k + 1] * dt; smoke.pos[k + 2] += smoke.vel[k + 2] * dt;
    smoke.sz[i] = 0.7 + f * 2.6;
    const warm = Math.max(0, 1 - f * 2.2);
    const st = fx.steam; smoke.col.set([0.13 + warm * 0.22 + st * 0.6, 0.13 + warm * 0.09 + st * 0.6, 0.15 + warm * 0.02 + st * 0.6, (0.03 + 0.2 * st) * Math.sin(Math.PI * f)], i * 4);
  }
  for (const s of [embers, smoke]) { s.g.attributes.position.needsUpdate = true; s.g.attributes.aColor.needsUpdate = true; s.g.attributes.aSize.needsUpdate = true; }

  fx.steam = Math.max(0, fx.steam - dt * 0.3);
  { // a light breeze in the trees
    const gust = 0.55 + 0.45 * Math.sin(t * 0.21) * Math.sin(t * 0.13 + 1);
    for (const w of swayers) w.o.rotation.set(Math.sin(t * 0.9 + w.ph) * 0.016 * gust, 0, Math.sin(t * 0.7 + w.ph * 1.3) * 0.022 * gust);
    for (const w of fronds) w.o.rotation.x = w.base + Math.sin(t * 1.5 + w.ph) * 0.08 * gust;
  }
  if (hooks.tick) hooks.tick(dt, t);
  if (Math.abs(env.tod - env.target) > 0.0005) { env.tod += Math.sign(env.target - env.tod) * Math.min(Math.abs(env.target - env.tod), dt * env.speed); applyTod(env.tod); }
  if (env.dark !== env.darkWas) { env.darkWas = env.dark; applyTod(env.tod); }
  { // the shadow box moves in whole texels, so shadows do not shimmer while the kid walks
    const f = hooks.focus, tx = 48 / 2048; _sr.crossVectors(UP, lightDir).normalize(); _su.crossVectors(lightDir, _sr).normalize();
    _sf.set(0, 0, 0).addScaledVector(_sr, Math.round(f.dot(_sr) / tx) * tx).addScaledVector(_su, Math.round(f.dot(_su) / tx) * tx).addScaledVector(lightDir, f.dot(lightDir));
    moonLight.target.position.copy(_sf); moonLight.position.copy(_sf).addScaledVector(lightDir, 40);
  }
  if (LITE && frameN++ % 20 === 0) scene.traverse(o => { // lights that are off or far away cost nothing
    if (o.isPointLight || o.isSpotLight) { o.getWorldPosition(_lp); o.visible = o.intensity > 0.01 && (!o.distance || _lp.distanceTo(camera.position) < o.distance + 25); } });
  if (composer) composer.render(); else renderer.render(scene, camera);
  if (fpsEl) { fpsN++; fpsT += dt0; jsMs += performance.now() - _t0; if (fpsT >= 1) { fpsEl.textContent = Math.round(fpsN / fpsT) + ' fps · ' + Math.round(innerWidth * PR) + 'x' + Math.round(innerHeight * PR) + (LITE ? ' · lite · js ' + Math.round(jsMs / fpsN) + 'ms · ' + renderer.info.render.calls + ' dc' : ''); jsMs = 0;
    // a slow tablet gets a softer picture instead of a jerky one: after 4 slow seconds in a row the resolution drops a step (never below 0.7).
    // If a step did not make it faster, the slowness is not the picture: the step is undone and the resolution is left alone.
    if (LITE && !_prq && t > 8 && !prStop) {
      const f = fpsN / fpsT, setPR = v => { PR = v; renderer.setPixelRatio(PR); resize(); };
      if (prTry) { prSum += f; if (++lowN >= 4) { if (prSum / 4 < prTry.f + 2) { setPR(prTry.pr); prStop = true; } prTry = null; lowN = 0; prSum = 0; } }
      else { if (f < 27) { lowN++; prSum += f; } else { lowN = 0; prSum = 0; } if (lowN >= 4) { if (PR > 0.71) { prTry = { pr: PR, f: prSum / 4 }; setPR(Math.max(0.7, PR - 0.15)); } else prStop = true; lowN = 0; prSum = 0; } }
    }
    fpsN = 0; fpsT = 0; } }
  requestAnimationFrame(tick);
}
function start() {
  // tablets: no bump maps (they cost a lot per pixel and are barely seen at this size)
  if (LITE) scene.traverse(o => { for (const m of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []) if (m.bumpMap) { m.bumpMap = null; m.needsUpdate = true; } });
  tick();
}
export { EAST, CAN, eastEdge, eastZW, duneK, wadiZ, LITE, TRAIL, SUMMIT, trailAt, trailPoint, THREE, scene, camera, controls, renderer, Hm, H, V, cyl, rr, rnd, fbm, smooth, UP, canvasTex, rockGeos, rockMat, grainBump, barkTex, plankTex, fireG, coals, flames, fireLight, fireFill, env, fx, hooks, solids, swayers, POOLS, GEV, OASIS, PLATFORM, PLATS, paleRock, TREES, HYRAX, CAIRN, WADI, wadiDist, resize, start, applyTod };
