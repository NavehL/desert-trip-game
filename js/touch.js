// Touch layer: only on a touch device (LITE). An on-screen joystick, one big action button, touch wording for the texts.
// On a computer nothing here runs: tt() returns its text unchanged and initTouch() is never called.
import { LITE, THREE } from './core.js';

const BTN = 'הכפתור הכתום', JOY = "הג'ויסטיק";
// first the whole sentences that need different grammar, then the general patterns; the bare word comes last
const RULES = [
  ['החיצים – הולכים ומסתובבים · <span class="kc">רווח</span> עושה את מה שמצויר בכרטיס הכתום<br>כשיש עוד אפשרויות, הן מופיעות בכרטיסים <span class="kc">1</span> <span class="kc">2</span> <span class="kc">3</span> <span class="kc">4</span>.',
    JOY + ' (העיגול בצד שמאל) – הולכים ומסתובבים · ' + BTN + ' עושה את מה שמצויר עליו<br>כשיש עוד אפשרויות, הן מופיעות בכרטיסים למטה, ולוחצים עליהן. נגיעה בחול – הולכים לשם. גרירה על המסך מסובבת את המבט.'],
  ['רווח מרים, ורווח נוסף מניח', 'לחיצה על ' + BTN + ' מרימה, ולחיצה נוספת מניחה'],
  ['רווח נוסף ליד המדורה זורק אותו', 'לחיצה נוספת ליד המדורה זורקת אותו'],
  ['רווח ליד אבן אחרת מניח אותה', 'לחיצה על ' + BTN + ' ליד אבן אחרת מניחה אותה'],
  ['רווח ליד המדורה מניח אותו', 'לחיצה על ' + BTN + ' ליד המדורה מניחה אותו'],
  ['רווח ליד המדורה מדליק את', 'לחיצה על ' + BTN + ' ליד המדורה מדליקה את'],
  ['החיצים מובילים אותו', JOY + ' מוביל אותו'],
  ['החיצים מזיזים את המבט', JOY + ' מזיז את המבט'],
  ['ק ליד הצידנית', 'לחצו על ' + BTN + ' ליד הצידנית'],
  ['החזיקו את רווח לחוץ', 'החזיקו את ' + BTN + ' לחוץ'],
  ['הקישו ברווח', 'הקישו על ' + BTN],
  ['ברווח', 'ב' + BTN.slice(1)],
  ['לחצו רווח', 'לחצו על ' + BTN],
  ['רווח ליד', 'לחצו על ' + BTN + ' ליד'],
  ['רווח כדי', 'לחצו על ' + BTN + ' כדי'],
  ['רווח', BTN],
];
const WORDS = ['רווח', 'החיצים', 'ק ליד הצידנית'];
export const tt = !LITE ? s => s : s => {
  if (typeof s !== 'string' || !WORDS.some(w => s.indexOf(w) >= 0)) return s;
  for (const r of RULES) if (s.indexOf(r[0]) >= 0) s = s.split(r[0]).join(r[1]);
  return s;
};

const CSS = `html,body{position:fixed;left:0;top:0;width:100%;height:100%;touch-action:none;overscroll-behavior:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
#panel .box{touch-action:pan-y;-webkit-overflow-scrolling:touch}
#map,#map *{touch-action:manipulation}
#panel .foot{display:none}
#panel .px{position:fixed;top:14px;left:14px;width:66px;height:66px;border-radius:50%;background:#ec9816;border:3px solid #fff3c4;color:#201000;font:800 32px/1 -apple-system,sans-serif;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,0,0,.5);box-sizing:border-box}
#panel .card{padding:14px 8px}
#panel .tab{padding:12px 18px}
#legend .kc,#bub .kc{display:none}
#legend{bottom:20px;max-width:calc(100vw - 440px);flex-wrap:wrap}
.ac{min-width:104px;font-size:16px;padding:10px 12px 9px}
.ac .ic{font-size:36px}
#tools{top:108px;transform:none;max-height:calc(100vh - 108px - 190px);flex-wrap:wrap;gap:8px}
.tl{width:74px;font-size:12px;padding:8px 2px 6px}
.tl .ic{font-size:32px}
#voice{width:58px;height:58px;font-size:26px}
#who{right:12px;top:26px !important}
#who .kb{padding:6px 10px 4px;font-size:13px}
#who .face{width:40px;height:40px}
#hud{max-width:58vw}
#joy{position:fixed;left:18px;bottom:18px;width:184px;height:184px;z-index:14;border-radius:50%;background:rgba(12,10,22,.36);border:3px solid rgba(255,255,255,.32);box-sizing:border-box;touch-action:none;display:none}
#joy b{position:absolute;left:50%;top:50%;width:82px;height:82px;margin:-41px 0 0 -41px;border-radius:50%;background:rgba(255,255,255,.78);box-shadow:0 4px 12px rgba(0,0,0,.45);pointer-events:none}
#joy.dn b{background:#ffd24a}
#abtn{position:fixed;right:18px;bottom:18px;width:172px;height:152px;z-index:14;border-radius:46px;background:rgba(236,152,22,.97);border:4px solid #fff3c4;color:#201000;display:none;flex-direction:column;align-items:center;justify-content:center;gap:2px;font:800 16px/1.15 -apple-system,"Heebo","Arial Hebrew",sans-serif;text-align:center;direction:rtl;touch-action:none;box-shadow:0 8px 24px rgba(0,0,0,.5);padding:6px 10px;box-sizing:border-box;overflow:hidden}
#abtn .ic{font-size:54px;line-height:1.08;pointer-events:none}
#abtn span{pointer-events:none}
#abtn.dn{transform:scale(.93);background:#ffbe3a}
#abtn.off{opacity:.5}
@media (orientation:portrait){#legend{bottom:226px;max-width:94vw}}
@media (max-height:560px){#joy{width:150px;height:150px}#joy b{width:66px;height:66px;margin:-33px 0 0 -33px}#abtn{width:140px;height:124px;font-size:14px}#abtn .ic{font-size:42px}.tl{width:62px}.tl .ic{font-size:26px}}`;

// A figure is built from some 35 small meshes, each one a separate draw. On a tablet the parts of the head, of each arm and of the hat
// that never change on their own are welded into one mesh each, with the colours baked into the vertices (about 19 draws a figure).
// keep: materials whose colour the game changes later (swim look). hide: the list of meshes hidden while swimming (hat, straps).
export function compactFigure(parents, keep, hide, hatMats) {
  const weld = list => {
    const pos = [], nor = [], col = [];
    for (const m of list) {
      const g0 = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); m.updateMatrix(); g0.applyMatrix4(m.matrix);
      const p = g0.attributes.position.array, n = g0.attributes.normal.array, c = m.material.color;
      for (let i = 0; i < p.length; i += 3) { pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r, c.g, c.b); }
      g0.dispose(); m.geometry.dispose(); m.parent.remove(m);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
  };
  for (const par of parents) {
    const ok = par.children.filter(m => m.isMesh && !m.children.length && m.material.side !== THREE.DoubleSide && !m.material.transparent && keep.indexOf(m.material) < 0 && m.geometry.attributes.normal);
    const body = ok.filter(m => hide.indexOf(m) < 0), hat = ok.filter(m => hide.indexOf(m) >= 0 && hatMats.indexOf(m.material) >= 0);
    if (body.length > 1) par.add(weld(body));
    if (hat.length > 1) { for (const m of hat) hide.splice(hide.indexOf(m), 1); const w = weld(hat); par.add(w); hide.push(w); }
  }
}

// g: { joy, keys, runAction, dirPress, panelEl, closePanel, isPanel }
export function initTouch(g) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const mk = (id, html) => { const e = document.createElement('div'); e.id = id; e.innerHTML = html; document.body.appendChild(e); return e; };
  const joyEl = mk('joy', '<b></b>'), knob = joyEl.firstChild, btn = mk('abtn', '');
  const pd = e => { e.preventDefault(); };
  for (const n of ['gesturestart', 'gesturechange', 'gestureend', 'contextmenu', 'dblclick', 'selectstart']) document.addEventListener(n, pd, { passive: false });

  // joystick: sideways turns (gently near the middle), up walks forward, down steps back
  let jid = null, held = { u: false, d: false, l: false, r: false };
  const edge = (k, on) => { if (on && !held[k]) g.dirPress(k); held[k] = on; };
  function joyMove(e) {
    const r = joyEl.getBoundingClientRect(), R = r.width * 0.34;
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    knob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
    const nx = dx / R, ny = dy / R, ax = Math.abs(nx);
    g.joy.x = ax < 0.22 ? 0 : (nx < 0 ? -1 : 1) * Math.min(1, (ax - 0.22) / 0.6);
    g.joy.z = ny < -0.35 ? 1 : ny > 0.5 ? -1 : 0;
    edge('u', ny < -0.55); edge('d', ny > 0.55); edge('l', nx < -0.6); edge('r', nx > 0.6);
  }
  function joyEnd(e) {
    if (e.pointerId !== jid) return;
    jid = null; g.joy.x = g.joy.z = 0; held = { u: false, d: false, l: false, r: false }; knob.style.transform = ''; joyEl.classList.remove('dn');
  }
  joyEl.addEventListener('pointerdown', e => {
    e.preventDefault(); if (jid !== null) return;
    jid = e.pointerId; try { joyEl.setPointerCapture(jid); } catch (_) { /* older Safari */ } joyEl.classList.add('dn'); joyMove(e);
  });
  joyEl.addEventListener('pointermove', e => { if (e.pointerId === jid) { e.preventDefault(); joyMove(e); } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) joyEl.addEventListener(n, joyEnd);

  // the action button does what Space does: a tap runs the orange action, holding keeps it "pressed" (the bag's zipper)
  let bid = null;
  const btnEnd = e => { if (e.pointerId !== bid) return; bid = null; g.keys.space = false; btn.classList.remove('dn'); };
  btn.addEventListener('pointerdown', e => {
    e.preventDefault(); if (bid !== null) return;
    bid = e.pointerId; try { btn.setPointerCapture(bid); } catch (_) { /* older Safari */ } btn.classList.add('dn');
    g.keys.space = true; g.runAction(0);
  });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(n, btnEnd);
  // if the page loses the fingers (home button, a system gesture), nothing stays stuck
  const reset = () => { jid = bid = null; g.joy.x = g.joy.z = 0; g.keys.space = false; knob.style.transform = ''; joyEl.classList.remove('dn'); btn.classList.remove('dn'); };
  addEventListener('blur', reset); document.addEventListener('visibilitychange', reset);

  g.panelEl.addEventListener('click', e => { if (g.isPanel() && e.target.closest('.px')) g.closePanel(); });

  let shown = null, key = '';
  return {
    closeHtml: '<div class="px">✕</div>',
    setAct(a, on) {
      if (on !== shown) { shown = on; joyEl.style.display = on ? 'block' : 'none'; btn.style.display = on ? 'flex' : 'none'; if (!on) reset(); }
      const k = a ? a.ic + '|' + a.text : '';
      if (k !== key) { key = k; btn.innerHTML = a ? '<span class="ic">' + a.ic + '</span><span>' + a.text + '</span>' : '<span class="ic">✋</span>'; btn.classList.toggle('off', !a); }
    },
  };
}
