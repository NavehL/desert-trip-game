// Field-guide pictures: each one is a small render of the game's own model.
import { THREE } from './core.js';

let R, sc, cam; const cache = {}, box = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3();
export function thumb(key, make) {
  if (cache[key]) return cache[key];
  if (!R) {
    R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setPixelRatio(1); R.setSize(220, 220, false);
    sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x9a8a72, 2.4));
    const d = new THREE.DirectionalLight(0xfff2dd, 2.6); d.position.set(2, 4, 3); sc.add(d);
    cam = new THREE.PerspectiveCamera(30, 1, 0.01, 200);
  }
  const g = make(); sc.add(g); g.updateMatrixWorld(true); box.setFromObject(g); box.getCenter(c); box.getSize(s);
  const m = Math.max(s.x, s.y, s.z) || 1;
  cam.position.set(c.x + m * 1.25, c.y + m * 0.55, c.z + m * 1.55); cam.lookAt(c); R.render(sc, cam);
  sc.remove(g); return (cache[key] = R.domElement.toDataURL('image/png'));
}
