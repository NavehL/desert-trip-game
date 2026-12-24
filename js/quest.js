// The trip as a story: five chapters in a straight line, one step at a time. Riddles (sums, reading, open choices),
// a star and a prize at the end of each chapter, the journal, and the game saved for each kid on this device.
import { THREE, scene, camera, Hm, env, GEV, OASIS, HYRAX, SUMMIT, applyTod } from './core.js';

let g = null, P = null, kid = 0;
const KEY = 'desert-trip-v1';
const blank = () => ({ chap: 0, step: 0, stars: 0, prizes: [], seen: { plants: {}, animals: {}, birds: {} }, done: {}, pick: {}, camp: null, intro: -1 });
function load() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.kids && d.kids.length === 2) return d; } catch (e) { /* a private tab: play without saving */ } return { kids: [blank(), blank()] }; }
const DB = load();
function persist() { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { /* no storage */ } }
function save() {
  if (!P) return; const S = g.S;
  P.seen = { plants: { ...S.plants }, animals: { ...S.animals }, birds: { ...S.birds } }; P.done = { ...S.done }; P.camp = g.campInfo() || P.camp; persist();
}
export const summary = () => DB.kids.map(k => ({ stars: k.stars, chap: k.chap }));
export function reset(i) { DB.kids[i] = blank(); persist(); }

// ---------- look ----------
const css = document.createElement('style');
css.textContent = `#qchip{position:fixed;left:64px;top:12px;z-index:8;height:44px;display:none;align-items:center;gap:10px;padding:0 14px;border-radius:999px;background:rgba(12,10,22,.66);color:#fff;font:700 17px -apple-system,"Heebo","Arial Hebrew",sans-serif;direction:rtl;white-space:nowrap;transition:background .4s}
#qchip.pop{background:rgba(236,152,22,.96);color:#201000}
#qchip .sep{opacity:.35}
#qchip .dots{letter-spacing:2px;font-size:13px}
#qchip .ar{display:inline-block;font-size:20px;line-height:1}
#panel .quiz{max-width:min(680px,92vw);text-align:center}
#panel .quiz .qk{font-size:15px;opacity:.8;margin-bottom:6px}
#panel .quiz h2{font-size:26px;line-height:1.35;margin:6px 0 10px}
#panel .quiz .note{background:#f3e6c4;color:#3a2a14;border-radius:14px;padding:16px 20px;font-size:27px;line-height:1.5;font-weight:700;margin:6px 0 14px;box-shadow:inset 0 0 0 3px #c9a868}
#panel .quiz .pic{font-size:40px;line-height:1.3;letter-spacing:4px;margin:4px 0 12px;direction:ltr}
#panel .quiz .pic i{font-style:normal;display:inline-block;transition:transform .2s}
#panel .quiz .pic i.on{transform:scale(1.35)}
#panel .quiz .opts{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}
#panel .quiz .opt{min-width:120px;padding:14px 18px;border-radius:18px;background:#3b2e22;border:3px solid rgba(255,255,255,.2);font-size:25px;font-weight:800;cursor:pointer;position:relative}
#panel .quiz .opt .kc{position:absolute;top:-10px;right:-8px;font-size:13px;min-width:22px;padding:1px 6px}
@media (pointer:coarse){#panel .quiz .opt .kc{display:none}}
#panel .quiz .opt.no{opacity:.25;pointer-events:none}
#panel .quiz .opt.yes{background:#3f8a3a;border-color:#c8ffb0}
#panel .quiz .opt.sel{background:#8a5a1a;border-color:#ffd84a}
#panel .quiz .fb{min-height:34px;margin-top:14px;font-size:21px;color:#ffd98a;font-weight:700}
#panel .quiz .go{display:inline-block;margin-top:14px;padding:12px 34px;border-radius:999px;background:#ec9816;color:#201000;font-size:22px;font-weight:800;cursor:pointer}
#panel .quiz .go.off{opacity:.35;pointer-events:none}
#panel .quiz .big{font-size:74px;line-height:1.1}
#panel .quiz .row{display:flex;gap:10px;justify-content:center;align-items:center;font-size:19px;margin:5px 0;flex-wrap:wrap}
#panel .quiz .lk{opacity:.45}
#panel .quiz canvas{display:block;width:min(640px,86vw);border-radius:14px;margin:8px auto;cursor:pointer;touch-action:manipulation}
#tools{flex-wrap:wrap;max-height:calc(100vh - 170px)}
#start .kb small{display:block;font-size:14px;font-weight:600;opacity:.85;min-height:18px}
#start .new{margin-top:16px;font-size:13px;opacity:.6;cursor:pointer;text-decoration:underline}`;
document.head.appendChild(css);
const chip = document.createElement('div'); chip.id = 'qchip'; document.body.appendChild(chip);
// the start card shows what each kid already has
function startCard() {
  document.querySelectorAll('#start .kb').forEach(b => { const k = DB.kids[+b.dataset.k]; let s = b.querySelector('small'); if (!s) { s = document.createElement('small'); b.appendChild(s); } s.textContent = k.chap >= CH.length ? '⭐'.repeat(k.stars) + ' · סיימתי!' : k.stars || k.step ? ('⭐'.repeat(k.stars) || '') + ' פרק ' + (k.chap + 1) : 'טיול חדש'; });
  const card = document.querySelector('#start .card');
  if (card && !card.querySelector('.new')) { const n = document.createElement('div'); n.className = 'new'; n.textContent = 'להתחיל את הטיול מההתחלה'; card.appendChild(n);
    n.addEventListener('click', () => { if (confirm('למחוק את היומנים של שני הילדים ולהתחיל מחדש?')) { reset(0); reset(1); startCard(); } }); }
}

// ---------- the riddle panel ----------
let quiz = null, pend = null, wrong = 0, lock = false;
const KIND = { math: '🔢 חידת חשבון', read: '📖 קוראים', idea: '💡 מה דעתכם?' };
function ask(q, cb) { pend = { q: typeof q === 'function' ? q() : q, cb }; }
function openQuiz() {
  quiz = pend; pend = null; wrong = 0; lock = false; const q = quiz.q; q.sel = [];
  let h = `<div class="box quiz${q.info ? '' : ' ask'}">`;
  if (q.info) h += q.html + `<div class="go">${q.btn || 'ממשיכים'}</div>`;
  else {
    h += `<div class="qk">${KIND[q.k] || ''}</div>`;
    if (q.note) h += `<div class="note">${q.note}</div>`;
    h += `<h2>${q.q}</h2>`;
    if (q.pic) h += `<div class="pic">${[...q.pic].map(c => c === ' ' ? ' &nbsp; ' : `<i>${c}</i>`).join('')}</div>`;
    h += `<div class="opts">${q.o.map((t, i) => `<div class="opt" data-o="${i}"><span class="kc">${i + 1}</span>${t}</div>`).join('')}</div><div class="fb"></div>`;
    if (q.multi) h += `<div class="go off">זהו, יוצאים</div>`;
  }
  g.showPanel('quest', h + '</div>');
  if (!q.info && !q.note) g.speak([q.q]); else if (q.say) g.speak(q.say);
  if (q.draw) q.draw(document.querySelector('#panel canvas'));
}
// the younger kid (the second one on the start card) plays the whole trip without riddles: each one answers itself
function skipQuiz() {
  const n = pend, q = n.q; pend = null; let v;
  if (q.multi) { v = q.need !== undefined ? [q.need] : []; for (let i = 0; i < q.o.length && v.length < q.multi; i++) if (!v.includes(i)) v.push(i); }
  else v = q.a === undefined ? Math.floor(Math.random() * q.o.length) : Array.isArray(q.a) ? q.a[0] : q.a;
  if (n.cb) n.cb(v);
}
function closeQuiz(v) { const q = quiz; quiz = null; g.closePanel(); if (q && q.cb) q.cb(v); }
function fb(t) { const e = document.querySelector('#panel .fb'); if (e) e.textContent = t; }
function countPic() { const els = [...document.querySelectorAll('#panel .pic i')]; els.forEach((e, i) => setTimeout(() => { e.classList.add('on'); g.snd('tok'); setTimeout(() => e.classList.remove('on'), 260); }, i * 300)); }
function choose(i) {
  if (!quiz || lock) return; const q = quiz.q, el = document.querySelector(`#panel .opt[data-o="${i}"]`); if (!el || el.classList.contains('no')) return;
  if (q.multi) {
    const k = q.sel.indexOf(i); if (k >= 0) q.sel.splice(k, 1); else if (q.sel.length < q.multi) q.sel.push(i);
    document.querySelectorAll('#panel .opt').forEach((e, j) => e.classList.toggle('sel', q.sel.includes(j)));
    document.querySelector('#panel .go').classList.toggle('off', q.sel.length !== q.multi); g.snd('pop'); return;
  }
  const good = q.a === undefined || q.a === i || (Array.isArray(q.a) && q.a.includes(i));
  if (good) {
    lock = true; el.classList.add('yes'); g.snd('ok'); if (q.a !== undefined) g.famCheer();
    fb(q.re ? (Array.isArray(q.re) ? q.re[i] : q.re) : 'נכון! 👏'); setTimeout(() => closeQuiz(i), q.re ? 2600 : 1500);
  } else {
    el.classList.add('no'); g.snd('tok'); wrong++; fb(q.pic ? 'בואו נספור יחד...' : 'כמעט. ננסה שוב 🙂'); if (q.pic) countPic();
  }
}
function goBtn() {
  if (!quiz) return; const q = quiz.q;
  if (q.info) { g.snd('pop'); closeQuiz(); return; }
  if (q.multi && q.sel.length === q.multi) { if (q.need !== undefined && !q.sel.includes(q.need)) { fb(q.needMsg); g.snd('bad'); return; } g.snd('ok'); closeQuiz(q.sel.slice()); }
}
export function panelClick(e) {
  if (!quiz) return; const o = e.target.closest('.opt'); if (o) { choose(+o.dataset.o); return; }
  if (e.target.closest('.go')) { goBtn(); return; }
  if (quiz.q.tap && e.target.tagName === 'CANVAS') { const r = e.target.getBoundingClientRect(); quiz.q.tap((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); return; }
  if (quiz.q.info && e.target.closest('.px')) goBtn();
}
export function panelKey(code) {
  if (!quiz) return; const d = /^(Digit|Numpad)([1-6])$/.exec(code);
  if (d) choose(+d[2] - 1); else if (code === 'Space' || code === 'Enter') goBtn(); else if (code === 'Escape' && quiz.q.info) goBtn();
}

// ---------- the chapters ----------
const near = (q, r) => { const p = g.player.position; return !!q && Math.hypot(p.x - q.x, p.z - q.z) < r; };
const n = o => Object.keys(o).length;
const RAPTORS = ['vulture', 'eagle', 'buzzard', 'kestrel', 'rakham'];
const D = { table: false, set: false, chopN: 0, chopped: false, served: false, ate: false, trash: 0, slept: false, mapSeen: false, packed: false, back: false };   // what happened in this visit
const camp = () => g.FIRE || g.CAR;
const CH = [
  { name: 'מקימים מחנה', ic: '⛺', story: 'הגענו למדבר! לפני שמחשיך צריך אוהל ומדורה',
    prize: { id: 'lantern', ic: '🏮', name: 'פנס קסם', text: 'הוא מחליף צבעים. לחצו עליו בתרמיל, והוא יאיר איפה שתניחו אותו' },
    steps: [
      { t: 'קוראים את שלט החניון', native: 1, done: () => g.S.signRead, at: () => g.signPt,
        post: { k: 'read', note: 'מדורה מדליקים רק בתוך מעגל אבנים.', q: 'מה מותר לעשות בחניון?', o: ['🔥 מדורה במעגל אבנים', '🍞 להאכיל חיות', '🌳 לשבור ענפים'], a: 0, re: 'נכון! כך האש לא בורחת' } },
      { t: "פורקים את הבגאז'", native: 1, done: () => !g.bag.userData.inTrunk, at: () => g.trunkPt,
        pre: { k: 'idea', q: "מה הכי חשוב להוציא קודם מהבגאז'?", o: ['⛺ האוהל', '🧊 הצידנית', '🧺 המחצלת'], re: ['אבא: רעיון טוב. שיהיה איפה לישון!', 'אמא: נכון, שהאוכל לא יתחמם', 'אבא: יפה, שיהיה איפה לשבת'], save: 'first' } },
      { t: 'בוחרים מקום לאוהל', native: 1, done: () => g.tentStep !== 'bag', at: () => g.bag.position,
        post: { k: 'idea', q: 'למה בחרתם דווקא במקום הזה?', o: ['🌳 יש כאן צל', '🔥 קרוב למדורה', '🏜️ נוף יפה'], re: 'אמא: מקום מצוין!', save: 'spot' } },
      { t: 'מקימים את האוהל', native: 1, done: () => g.S.tentOnce, at: () => g.tent.position,
        mid: { when: () => g.pegs() === 2, q: () => ({ k: 'math', q: 'תקעתם 2 יתדות. לאוהל יש 4 פינות. כמה יתדות חסרות?', pic: '📍📍 ❔❔', o: ['1', '2', '3'], a: 1 }) } },
      { t: 'בונים מעגל אבנים למדורה', native: 1, done: () => g.ringCount() >= 8, at: () => g.FIRE,
        mid: { when: () => g.ringCount() >= 4 && g.ringCount() <= 6, q: () => { const c = g.ringCount(), o = [8 - c - 1, 8 - c, 8 - c + 1]; return { k: 'math', q: `במעגל יש ${c} אבנים. צריך 8. כמה אבנים עוד להביא?`, pic: '🪨'.repeat(c) + ' ' + '❔'.repeat(8 - c), o: o.map(String), a: 1 }; } } },
      { t: 'אוספים זרדים וענפים', native: 1, done: () => g.S.done.wood || g.S.everLit, at: () => g.FIRE,
        pre: { k: 'read', note: 'אוספים רק ענפים יבשים מהאדמה. לא שוברים ענף מעץ חי.', q: 'מאיפה לוקחים עצים למדורה?', o: ['🌳 שוברים מהעץ', '🪵 אוספים מהאדמה'], a: 1, re: 'נכון. עץ חי צריך את הענפים שלו' } },
      { t: 'מדליקים את המדורה', native: 1, done: () => g.S.everLit, at: () => g.FIRE },
    ] },
  { name: 'ארוחת ערב', ic: '🍲', story: 'ערב יורד וכולם רעבים. מכינים פויקה לכל המשפחה',
    prize: { id: 'whistle', ic: '🦉', name: 'משרוקית ינשוף', text: 'נשפו לתוכה, ותשמעו קול של ינשוף. בלילה אולי ינשוף יענה' },
    steps: [
      { t: 'פותחים את השולחן המתקפל', s: "הוציאו את השולחן מהבגאז' והניחו אותו ליד המדורה", done: () => tableOut() && !g.carried.includes(g.gear.table), at: () => tableOut() ? g.gear.table.position : g.trunkPt,
        h1: "השולחן מחכה בבגאז' של הרכב", h2: 'הרימו את השולחן ברווח, לכו אל המדורה, ולחצו רווח שוב כדי להניח' },
      { t: 'עורכים את השולחן', s: "הביאו את סל הכלים מהבגאז' אל השולחן", done: () => D.set, at: () => g.carried.includes(g.gear.dishes) ? g.gear.table.position : gearAt('dishes'),
        h1: "סל הכלים מחכה בבגאז'", h2: 'עמדו עם הסל ליד השולחן ולחצו רווח' },
      { t: 'קוראים את המתכון ולוקחים ירקות', s: 'פתחו את הצידנית וקחו ירקות', done: () => g.carried.some(o => o.userData.id === 'veg') || D.chopped, at: () => gearAt('cooler'),
        pre: { k: 'read', note: 'פויקה: 3 גזרים, 2 תפוחי אדמה ובצל אחד.', q: 'מה שמים בפויקה?', o: ['🥕🥕🥕 🥔🥔 🧅', '🥕🥕 🥔🥔🥔 🧅', '🥕 🥔 🧅🧅🧅'], a: 0, re: 'קראתם נכון!' },
        h1: "הצידנית צריכה להיות במחנה. אם היא בבגאז', הוציאו אותה", h2: 'עמדו ליד הצידנית בידיים ריקות, לחצו רווח, ובחרו ירקות' },
      { t: 'חותכים את הירקות', s: 'הביאו את הירקות אל השולחן וחתכו אותם', done: () => D.chopped, at: () => g.gear.table.position,
        post: { k: 'math', q: 'חתכנו כל גזר ל-2 חתיכות. יש 3 גזרים. כמה חתיכות גזר יש?', pic: '🥕🥕 🥕🥕 🥕🥕', o: ['5', '6', '8'], a: 1 },
        h1: 'עמדו עם קערת הירקות ליד השולחן', h2: 'לחצו רווח כמה פעמים כדי לחתוך' },
      { t: 'מבשלים את הפויקה', s: 'שימו את הירקות בסיר, ואת הסיר על האש', done: () => g.gear.pot.userData.done || D.served, at: () => g.gear.pot.userData.full ? g.FIRE : gearAt('pot'),
        mid: { when: () => g.gear.pot.userData.full && g.gear.pot.userData.onFire, q: () => ({ k: 'idea', q: 'איזה תבלין נוסיף לפויקה?', o: ['🌿 עלי נענע', '🌶️ פפריקה', '🧄 שום'], re: ['ריח רענן עולה מהסיר!', 'הפויקה נהיית אדומה!', 'ריח חזק וטעים!'], save: 'spice' }) },
        h1: 'הסיר מחכה בבגאז\'. שימו בו את הירקות', h2: 'הניחו את הסיר על מדורה דולקת, וחכו. אפשר לערבב' },
      { t: 'מגישים לשולחן', s: 'הפויקה מוכנה! הביאו את הסיר אל השולחן', done: () => D.served, at: () => g.FIRE,
        post: { k: 'math', q: 'בסיר יש 8 כפות פויקה. אנחנו 4. כמה כפות לכל אחד?', pic: '🥄🥄 🥄🥄 🥄🥄 🥄🥄', o: ['2', '3', '4'], a: 0 },
        h1: 'הסיר על המדורה', h2: 'עמדו ליד הסיר ולחצו רווח' },
      { t: 'אוכלים יחד', s: 'כולם ליד השולחן. שבו לאכול איתם', done: () => D.ate, at: () => g.gear.table.position, h1: 'המשפחה מחכה לכם ליד השולחן', h2: 'עמדו ליד השולחן ולחצו רווח' },
      { t: 'קינוח: מרשמלו', s: 'קחו זרד, שימו עליו מרשמלו מהצידנית, וצלו ליד האש', done: () => g.S.done.marsh || g.S.done.sausage, at: () => gearAt('cooler'),
        pre: { k: 'math', q: 'בשקית יש 12 מרשמלו. אנחנו 4. כמה מרשמלו לכל אחד?', pic: '⚪⚪⚪ ⚪⚪⚪ ⚪⚪⚪ ⚪⚪⚪', o: ['2', '3', '4'], a: 1 },
        h1: 'צריך זרד אחד ביד, ואז ללכת אל הצידנית', h2: 'החזיקו את המרשמלו ליד האש עד שיזהיב, ואז אכלו אותו' },
      { t: 'מנקים את המחנה', s: 'אספו את האשפה שנשארה ליד השולחן', done: () => D.trash >= 3, at: () => { const t = trash.find(o => o.visible); return t ? t.position : g.gear.table.position; },
        pre: { k: 'read', note: 'אוכל של בני אדם מזיק לחיות. לא משאירים אשפה בשטח.', q: 'מה עושים עם האשפה?', o: ['🗑️ אוספים לשקית', '🏜️ משאירים בחול', '🦊 נותנים לשועל'], a: 0, re: 'נכון. משאירים את המדבר נקי' },
        h1: 'יש שלוש פיסות אשפה ליד השולחן', h2: 'עמדו ליד כל אחת ולחצו רווח' },
      { t: 'מכבים את המדורה', s: "לפני השינה מכבים את האש. שפכו עליה מים מהג'ריקן", done: () => !g.fire.lit, at: () => g.carried.includes(g.gear.jerry) ? g.FIRE : gearAt('jerry'),
        h1: "הג'ריקן מחכה בבגאז' של הרכב", h2: "עמדו עם הג'ריקן ליד המדורה ולחצו רווח" },
      { t: 'הולכים לישון', s: 'היכנסו לאוהל. לילה טוב!', done: () => D.slept, at: () => g.tent.position, h1: 'האוהל מחכה לכם', h2: 'עמדו ליד האוהל ולחצו רווח' },
    ] },
  { name: 'מכירים את הסביבה', ic: '🗺️', story: 'בוקר טוב! אבא פרש מפה. יש כאן שלושה מקומות שכדאי להכיר',
    prize: { id: 'ride', ic: '🐪', name: 'רכיבה על הגמל', text: 'עכשיו אפשר לרכוב על הגמל! גשו אליו ולחצו רווח' },
    steps: [
      { t: 'פותחים את המפה', s: 'המפה בתרמיל שלכם. לחצו עליה', done: () => D.mapSeen, h1: 'המפה נמצאת בצד המסך', h2: 'לחצו על ציור המפה בצד המסך',
        on: () => { g.S.inv.map = true; g.updateLegend(); } },
      { t: 'הולכים אל גב המים', s: 'חפשו במפה את גב המים, ולכו אליו', done: () => near(GEV, GEV.r + 4), at: () => GEV,
        post: { k: 'math', q: 'הסלע הנמוך בגובה 1 מטר. הסלע הגבוה בגובה 4 מטרים. בכמה מטרים הוא גבוה יותר?', o: ['2', '3', '5'], a: 1 },
        h1: 'גב המים מסומן במפה בכחול', h2: 'לכו אחרי עמוד האור' },
      { t: 'נכנסים למים', s: 'אפשר לשחות, או לטפס על סלע ולקפוץ', done: () => g.S.done.swim || g.S.done.jump, at: () => GEV, h1: 'היכנסו למים של הגב', h2: 'פשוט לכו לתוך המים' },
      { t: 'מבקרים את הגמל בנווה המדבר', s: 'לכו אל נווה המדבר ולטפו את הגמל', done: () => g.S.done.camel, at: () => ({ x: OASIS.x + 6.5, z: OASIS.z + 5.5 }),
        post: { k: 'idea', q: 'איזה שם ניתן לגמל?', o: ['גמלון', 'דבשת', 'שוקו', 'נסיך'], re: 'שם נהדר! הגמל מהנהן', save: 'camel' },
        h1: 'נווה המדבר מסומן במפה, ליד הדקלים', h2: 'עמדו ליד הגמל ולחצו רווח' },
      { t: 'מכירים שלושה צמחי בר', s: 'עמדו ליד צמח ולחצו רווח', done: () => n(g.S.plants) >= 3, chip: () => `🌿 ${Math.min(3, n(g.S.plants))}/3`,
        h1: 'צמחים גדלים ליד הנחל היבש וליד נווה המדבר', h2: 'עמדו ממש ליד שיח או עץ, ולחצו רווח' },
      { t: 'מוצאים את בור המים', s: 'בור מים עתיק מסומן במפה. רדו אליו בסולם', done: () => g.S.done.cistern, at: () => g.CIS,
        post: { k: 'math', q: 'בסולם יש 10 שלבים. ירדתם 6. כמה שלבים נשארו?', pic: '🪜', o: ['3', '4', '5'], a: 1 },
        h1: 'בור המים מסומן במפה', h2: 'עמדו ליד פתח הבור בידיים ריקות ולחצו רווח' },
      { t: 'חוזרים למחנה', s: 'חזרו אל המחנה. המפה תעזור', done: () => near(g.CAR, 11), at: () => g.CAR,
        post: { k: 'idea', q: 'איך מסמנים את הדרך למי שיבוא אחרינו?', o: ["🪨 בונים רוג'ום", '➡️ חץ מאבנים', '🎗️ סרט על ענף'], re: "מטיילים במדבר בונים רוג'ום: אבן על אבן", save: 'mark' },
        h1: 'החניון מסומן במפה', h2: 'לכו אחרי עמוד האור' },
    ] },
  { name: 'חיות הבר', ic: '🦌', story: 'אמא נותנת לכם פנקס. הולכים בשקט, ומי שרואה חיה לוחץ עליה',
    prize: { id: 'scope', ic: '🌌', name: 'טלסקופ', text: 'בלילה לחצו עליו בתרמיל, והסתכלו על הכוכבים' },
    steps: [
      { t: 'מי אני? חיה ראשונה', s: 'כשרואים חיה, לוחצים עליה', done: () => g.S.animals.hyrax, at: () => HYRAX, chip: () => zoo(),
        pre: { k: 'read', note: 'אני גר בין הסלעים ואוהב להתחמם בשמש. מי אני?', q: 'מי אני?', o: ['🐪 גמל', '🪨 שפן סלע', '🦊 שועל'], a: 1, re: 'נכון! חפשו אותו בסלעי השפנים' },
        h1: 'השפנים גרים בין הסלעים הגדולים', h2: 'כשמופיע סימן מעל החיה, לחצו עליו. או לחצו רווח' },
      { t: 'מי אני? חיה על המצוק', s: 'הרימו את המשקפת וחפשו על המצוקים', done: () => g.S.animals.ibex, chip: () => zoo(),
        pre: { k: 'read', note: 'יש לי קרניים ארוכות, ואני מטפס על מצוקים בלי ליפול. מי אני?', q: 'מי אני?', o: ['🐐 יעל', '🐍 נחש', '🦇 עטלף'], a: 0, re: 'נכון! היעלים עומדים על המצוקים. צריך משקפת' },
        h1: 'לחצו על המשקפת בצד המסך', h2: 'כוונו את המשקפת אל המצוקים שמסביב, וכשהיעל במרכז לחצו רווח' },
      { t: 'עומדים בשקט', s: 'התרחקו מהמחנה, ועמדו בלי לזוז כמה שניות', done: () => g.stillT > 5 && !near(g.CAR, 14), chip: () => zoo(),
        post: { k: 'idea', q: 'למה לא רצים אל החיות?', o: ['🤫 כדי שלא ייבהלו', '🏠 זה הבית שלהן', '🍞 כדי לתת להן אוכל'], a: [0, 1], re: 'נכון. אנחנו אורחים בבית שלהן' },
        h1: 'חיות מתקרבות למי שעומד בשקט', h2: 'לכו רחוק מהרכב ואל תזוזו' },
      { t: 'מוצאים חמש חיות', s: 'חפשו ברגל ובמשקפת, ולחצו על כל חיה שרואים', done: () => n(g.S.animals) >= 5, chip: () => zoo(),
        mid: { when: () => n(g.S.animals) >= 3, q: () => ({ k: 'math', q: 'על הסלע יושבים 3 שפנים, ועוד 2 מתחבאים. כמה שפנים יש?', pic: '🐹🐹🐹 🐹🐹', o: ['4', '5', '6'], a: 1 }) },
        h1: 'צבאים מסתובבים במישור. הגמל בנווה המדבר', h2: 'פתחו את המגדיר. כתוב שם איפה כל חיה מסתתרת' },
      { t: 'פוגשים נחש', s: 'ליד הנחל היבש זוחל נחש. מסתכלים רק מרחוק', done: () => g.S.animals.snake || g.S.animals.scorpion, at: () => g.snake(), chip: () => zoo(),
        pre: { k: 'read', note: 'נחש או עקרב: לא נוגעים. מתרחקים לאט.', q: 'ראיתם נחש. מה עושים?', o: ['✋ נוגעים בו', '🚶 מתרחקים לאט', '🪨 זורקים אבן'], a: 1, re: 'נכון. נותנים לו ללכת לדרכו' },
        post: { k: 'math', q: 'לעקרב יש 8 רגליים. כמה רגליים יש לשני עקרבים?', pic: '🦂 🦂', o: ['10', '16', '18'], a: 1 },
        h1: 'הנחש זוחל ליד הנחל היבש', h2: 'התקרבו לאט. כשמופיע סימן מעליו, לחצו עליו' },
      { t: 'מוצאים עוף דורס', s: 'הרימו את המשקפת אל השמיים', done: () => RAPTORS.some(r => g.S.birds[r]), chip: () => zoo(),
        post: { k: 'math', q: 'מוטת הכנפיים של הנשר היא 2 מטרים וחצי. האוהל ברוחב 2 מטרים. מי רחב יותר?', o: ['🦅 הנשר', '⛺ האוהל'], a: 0 },
        h1: 'דורסים חגים גבוה בשמיים', h2: 'במשקפת, הזיזו את המבט למעלה. כשהציפור במרכז לחצו רווח' },
    ] },
  { name: 'המסלול אל התצפית', ic: '🥾', story: 'היום עולים לתצפית. הולכים רק בשביל המסומן',
    prize: { id: 'hiker', ic: '🎒', name: 'ציוד מטיילים', text: 'תרמיל על הגב ונעלי הרים. עכשיו אתם מטיילים אמיתיים' },
    steps: [
      { t: 'מתארגנים ליציאה', s: 'בוחרים מה לקחת בתרמיל', done: () => D.packed,
        pre: { k: 'idea', q: 'הפנס והמשקפת כבר בתרמיל. בחרו עוד 3 דברים', o: ['💧 מים', '🧢 כובע', '🍎 חטיף', '⚽ כדור', '🍡 מרשמלו', '📖 המגדיר'], multi: 3, need: 0, needMsg: 'אבא: בלי מים לא יוצאים למדבר!', save: 'pack', then: () => { D.packed = true; } } },
      { t: 'מוצאים את תחילת השביל', s: 'חפשו את הסימון: לבן, אדום, לבן', done: () => g.S.done.trail, at: () => g.Peak.trailPts[0],
        post: { k: 'read', note: 'לתצפית ←', q: 'לאן מוביל השביל?', o: ['🏔️ לתצפית', '🌊 לים', '🚙 לחניון'], a: 0 },
        h1: 'השביל מתחיל בקצה המישור', h2: 'לכו אחרי עמוד האור' },
      { t: 'עולים בשביל המסומן', s: 'עקבו אחרי הסימון: לבן, אדום, לבן', done: () => g.S.done.half, at: () => g.Peak.trailPts[13],
        post: { k: 'math', q: 'עברתם 4 סימונים. עד המנהרה יש 10. כמה סימונים נשארו?', o: ['5', '6', '7'], a: 1 },
        h1: 'הסימון צבוע על הסלעים שלצד השביל', h2: 'המשיכו לעלות. אי אפשר לצאת מהשביל' },
      { t: 'עוברים במנהרה', s: 'היכנסו לפתח שבסלע, וצאו מהצד השני', done: () => g.S.done.tunnel, at: () => g.Peak.CAVE,
        pre: { k: 'idea', q: 'בתוך המנהרה חושך. מה יעזור לנו?', o: ['🔦 הפנס', '🕶️ משקפי שמש', '🪁 עפיפון'], a: 0, re: 'נכון! הפנס בתרמיל. הדליקו אותו בפנים' },
        h1: 'פתח המנהרה נמצא בסלע שלצד השביל', h2: 'הדליקו את הפנס, לכו עד הסוף, ולחצו רווח כדי לצאת' },
      { t: 'מגיעים לתצפית', s: 'עוד קצת! התצפית בראש ההר', done: () => g.S.done.summit, at: () => SUMMIT,
        post: { k: 'read', note: 'במזרח: ים המלח. למטה: החניון, גב המים ונווה המדבר.', q: 'מה רואים במזרח, גדול וכחול?', o: ['🌴 נווה המדבר', '🌊 ים המלח', '💧 גב המים'], a: 1 },
        h1: 'המשיכו בשביל עד הסוף', h2: 'לכו אחרי עמוד האור' },
      { t: "מוסיפים אבן לרוג'ום", s: "גשו אל הרוג'ום שבפסגה ולחצו רווח", done: () => g.S.done.peakcairn, at: () => g.Peak.CAIRN,
        post: { k: 'math', q: "ברוג'ום היו 7 אבנים. הוספתם אחת. כמה אבנים יש עכשיו?", pic: '🪨🪨🪨🪨🪨🪨🪨 🪨', o: ['6', '8', '9'], a: 1 },
        h1: "הרוג'ום עומד בראש הפסגה", h2: "עמדו ליד הרוג'ום בידיים ריקות ולחצו רווח" },
      { t: 'חוזרים לחניון', s: 'אפשר לרדת בשביל, או לגלוש בגלשון', done: () => D.back && !g.gliding && Math.hypot(g.player.position.x, g.player.position.z) < 44, at: () => near(SUMMIT, 14) ? g.Peak.GH : g.CAR,
        pre: { k: 'idea', q: 'איך חוזרים לחניון?', o: ['🪂 בגלשון', '🥾 ברגל, בשביל'], re: ['הגלשון מחכה בצד המזרחי של הפסגה', 'השלט מראה את הדרך למטה'], save: 'home', then: () => { D.back = true; } },
        h1: 'הגלשון מחכה על הפסגה', h2: 'עמדו ליד הגלשון ולחצו רווח' },
    ] },
];
const zoo = () => `🦌 ${Math.min(5, n(g.S.animals))}/5`;
const gearAt = id => { const o = g.gear[id]; return o.userData.inTrunk ? g.trunkPt : o.position; };
const tableOut = () => { const o = g.gear.table; return o && !o.userData.inTrunk; };
// every line the narrator may say, for the recording list
export function lines() {
  const L = [];
  for (const c of CH) { L.push('פרק חדש: ' + c.name, c.story, 'קיבלתם כוכב!', c.prize.name + '!', c.prize.text);
    for (const s of c.steps) { L.push(s.t); if (s.s) L.push(s.s); if (s.h1) L.push(s.h1); if (s.h2) L.push(s.h2);
      for (const k of ['pre', 'post']) if (s[k] && !s[k].note) L.push(s[k].q); if (s.mid) { const q = s.mid.q(); if (!q.note) L.push(q.q); } } }
  return L.concat(EXTRA);
}
const EXTRA = ['את זה כבר עשיתם!', 'השולחן ערוך!', 'צלחת וכוס לכל אחד', 'הירקות חתוכים!', 'עכשיו שימו אותם בסיר', 'הפויקה על השולחן!', 'קראו לכולם לאכול', 'בתיאבון!', 'כל המשפחה אוכלת יחד', 'איזו ארוחה טעימה!', 'המחנה נקי!', 'כל הכבוד. כך שומרים על המדבר',
  'סיימתם את כל הטיול!', 'עכשיו המדבר כולו שלכם', 'הטלסקופ עובד רק בלילה', 'מחכים שיחשיך...', 'פנס הקסם דולק', 'לחצו עליו שוב כדי לאסוף אותו', 'ינשוף עונה לכם מרחוק!', 'עברתם את המנהרה!', 'השביל ממשיך מכאן אל התצפית'];

// ---------- the beacon over the place to go to ----------
const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 34, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.3, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
beacon.visible = false; beacon.renderOrder = 5; scene.add(beacon);
const _v = new THREE.Vector3();

// ---------- chapter 2: the table, the dishes, chopping, serving, cleaning up ----------
const M = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
const box = (w, h, d, m, x, y, z, p) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
const TH = 0.44;   // the table top
const plates = [], foods = [], trash = [];
function buildDinner() {
  const t = new THREE.Group(), wood = M(0xb98a52), leg = M(0x8a8f96, 0.5);
  box(1.3, 0.04, 0.8, wood, 0, TH, 0, t); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.04, TH, 0.04, leg, sx * 0.58, TH / 2, sz * 0.33, t);
  g.addGear('table', t, [0.32, 1.1, -1.42], 0, 0, ['🪑', 'שולחן מתקפל', 'לארוחת הערב']);
  const d = new THREE.Group(), wick = M(0xc9a060, 1); box(0.36, 0.2, 0.26, wick, 0, 0.1, 0, d); for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 14), M(0xf4f0e6, 0.5)); p.position.set(0, 0.21 + i * 0.014, 0); d.add(p); }
  g.addGear('dishes', d, [0, 1.12, -1.42], 0, 0, ['🍽️', 'סל כלים', 'צלחות וכוסות']);
  const pm = M(0xf4f0e6, 0.5), cm = M(0x4a9ad0, 0.5), fm = M(0xc8782a, 0.7), tm = M(0xe9e4d6, 1);
  [[-0.38, -0.22], [0.38, -0.22], [-0.38, 0.22], [0.38, 0.22]].forEach(q => {
    const p = new THREE.Group(); const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.025, 16), pm); p.add(dish);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.08, 10), cm); cup.position.set(0.17 * Math.sign(q[0]) * -1, 0.03, 0); p.add(cup);
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 6, 0, 6.3, 0, 1.4), fm); f.scale.y = 0.5; f.position.y = 0.012; f.visible = false; p.add(f); foods.push(f);
    p.position.set(q[0], TH + 0.035, q[1]); p.visible = false; t.add(p); plates.push(p);
  });
  for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), tm); o.visible = false; scene.add(o); trash.push(o); }
  // what the kid can do around the table
  g.spots.push(c => {
    const T = g.gear.table; if (!tableOut() || g.carried.includes(T)) return null; const nt = near(T.position, 2.1), at = { x: T.position.x, y: T.position.y + TH + 0.4, z: T.position.z };
    if (nt && c === g.gear.dishes && !D.set) return { ic: '🍽️', text: 'לערוך את השולחן', first: true, at, run: setTable };
    if (nt && c && c.userData.id === 'veg' && !D.chopped) return { ic: '🔪', text: 'לחתוך את הירקות', first: true, at, run: chop };
    if (nt && !c && D.served && !D.ate) return { ic: '🍽️', text: 'לשבת לאכול עם כולם', first: true, at, run: dine };
    if (!c) { const o = trash.find(q => q.visible && near(q.position, 1.3)); if (o) return { ic: '🗑️', text: 'לאסוף את האשפה', first: true, at: o.position, run() { o.visible = false; D.trash++; g.snd('pop'); g.hop(); if (D.trash >= 3) g.say('המחנה נקי!', 'כל הכבוד. כך שומרים על המדבר'); else g.hint(`אספתם ${D.trash} מתוך 3`, 2.5); } }; }
    return null;
  });
}
function setTable() {
  ask({ k: 'math', q: 'אנחנו 4. לכל אחד צלחת אחת וכוס אחת. כמה כלים צריך בסך הכול?', pic: '🍽️🍽️🍽️🍽️ 🥤🥤🥤🥤', o: ['4', '6', '8'], a: 2 }, () => {
    g.drop(g.gear.dishes); g.gear.dishes.visible = false; D.set = true; g.gear.table.userData.fixed = true;
    plates.forEach((p, i) => setTimeout(() => { p.visible = true; g.snd('tok'); g.tween(0.25, k => p.scale.setScalar(0.2 + 0.8 * k)); }, i * 260));
    g.say('השולחן ערוך!', 'צלחת וכוס לכל אחד');
  });
}
function chop() {
  D.chopN++; g.snd('tok'); g.hop(); const T = g.gear.table.position; g.puff(T.x, T.y + TH + 0.1, T.z);
  if (D.chopN >= 6) { D.chopped = true; g.snd('ok'); g.say('הירקות חתוכים!', 'עכשיו שימו אותם בסיר'); } else g.hint(`חותכים... ${D.chopN} מתוך 6`, 2);
  g.updateLegend();
}
export const dinner = () => !!P && P.chap === 1 && D.set && !D.served;
export const needChop = () => !!P && P.chap === 1 && !D.chopped;
export const zooOn = () => !!P && P.chap >= 3;
export const saveNow = () => save();
export function servePot() {
  const pot = g.gear.pot, u = pot.userData, T = g.gear.table; u.onFire = false; u.done = false; u.full = false; u.heat = 0; u.steam.visible = false; g.snd('pop');
  g.moveTo(pot, new THREE.Vector3(T.position.x, T.position.y + TH + 0.02 + u.rest, T.position.z), 0.7, 0.9);
  foods.forEach((f, i) => setTimeout(() => { f.visible = true; g.snd('tok'); }, 900 + i * 250));
  D.served = true; seatFamily(true); g.say('הפויקה על השולחן!', 'קראו לכולם לאכול');
}
function seatOf(i) {   // four sides of the table; the kid gets side 3
  const T = g.gear.table, yaw = T.rotation.y, d = [[0, -0.95], [0.5, 0.95], [-0.5, 0.95], [1.2, 0]][i], c = Math.cos(yaw), s = Math.sin(yaw);
  const x = T.position.x + d[0] * c + d[1] * s, z = T.position.z - d[0] * s + d[1] * c; return { x, z, yaw: Math.atan2(T.position.x - x, T.position.z - z), lx: T.position.x, lz: T.position.z, cx: T.position.x - 4.6 * c, cz: T.position.z + 4.6 * s };
}
function seatFamily(on) { g.family.forEach((f, i) => { f.seat = on ? seatOf(i) : null; f.sat = false; }); }
function dine() {
  g.sit(seatOf(3), 8, () => {
    D.ate = true; const u = g.gear.pot.userData; u.veg.visible = false; u.lid.visible = u.knob.visible = true; foods.forEach(f => { f.visible = false; });
    g.say('איזו ארוחה טעימה!', ''); g.famCheer(); seatFamily(false);
    const T = g.gear.table.position; trash.forEach((o, i) => { const a = i * 2.1 + 0.6, x = T.x + Math.cos(a) * 1.5, z = T.z + Math.sin(a) * 1.5; o.position.set(x, Hm(x, z) + 0.06, z); o.visible = true; });
  });
  g.say('בתיאבון!', 'כל המשפחה אוכלת יחד');
}

// ---------- the prizes ----------
const lantern = new THREE.Group(), lanMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff8844, emissiveIntensity: 2, roughness: 0.4 }), lanLight = new THREE.PointLight(0xff8844, 0, 11, 1.4);
{ const b = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.24, 12), lanMat); b.position.y = 0.16; lantern.add(b);
  const cap = M(0x3a3a40, 0.5); for (const y of [0.02, 0.3]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.04, 12), cap); c.position.y = y; lantern.add(c); }
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.008, 6, 14, Math.PI), cap); h.position.y = 0.32; lantern.add(h); lanLight.position.y = 1.0; lantern.add(lanLight); lantern.visible = false; scene.add(lantern); }
const has = id => !!P && P.prizes.includes(id);
function grant(id) {
  const S = g.S;
  if (id === 'lantern') S.inv.lantern = true; else if (id === 'whistle') S.inv.whistle = true; else if (id === 'scope') S.inv.scope = true;
  else if (id === 'ride') { S.rideOK = true; S.inv.map = true; S.maps = 3; } else if (id === 'hiker') g.hikerGear();
}
function hoot(vol, at) {
  const A = g.audio(); if (!A) return; const t0 = A.currentTime + at;
  [[0, 0.42, 392], [0.62, 0.2, 370], [0.9, 0.5, 349]].forEach(q => { const o = A.createOscillator(), v = A.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(q[2], t0 + q[0]); o.frequency.linearRampToValueAtTime(q[2] * 0.9, t0 + q[0] + q[1]);
    v.gain.setValueAtTime(0, t0 + q[0]); v.gain.linearRampToValueAtTime(vol, t0 + q[0] + 0.06); v.gain.linearRampToValueAtTime(0, t0 + q[0] + q[1]); o.connect(v); v.connect(A.destination); o.start(t0 + q[0]); o.stop(t0 + q[0] + q[1] + 0.05); });
}
const SKY = [{ n: 'הירח', f: 'הירח מאיר כי אור השמש מוחזר ממנו', x: 0.82, y: 0.24, r: 0.09 }, { n: 'העגלה הגדולה', f: 'שבעה כוכבים בצורת עגלה. היא עוזרת למצוא את הצפון', x: 0.27, y: 0.3, r: 0.16, p: [[0.12, 0.3], [0.19, 0.26], [0.26, 0.28], [0.32, 0.33], [0.33, 0.42], [0.42, 0.44], [0.43, 0.34], [0.32, 0.33]] },
  { n: 'כוכב הצפון', f: 'הוא תמיד מראה איפה הצפון. כך מנווטים בלילה', x: 0.58, y: 0.13, r: 0.06 }, { n: 'אוריון הצייד', f: 'שלושה כוכבים בשורה הם החגורה של הצייד', x: 0.6, y: 0.66, r: 0.17, p: [[0.52, 0.5], [0.68, 0.52], [0.63, 0.65], [0.6, 0.66], [0.57, 0.67], [0.5, 0.82], [0.7, 0.8], [0.63, 0.65]] }];
function telescope() {
  if (env.tod < 0.75) { g.say('הטלסקופ עובד רק בלילה', 'מחכים שיחשיך...'); nightFor = 8; return; }
  const seen = {}; let cv = null;
  const draw = c => { cv = c || cv; const W = cv.width, H = cv.height, x = cv.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#050816'); gr.addColorStop(1, '#16204a'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 170; i++) { const a = Math.sin(i * 91.7) * 0.5 + 0.5, b = Math.sin(i * 37.3 + 2) * 0.5 + 0.5; x.fillStyle = `rgba(255,255,255,${0.3 + 0.7 * (i % 5) / 5})`; x.fillRect(a * W, b * H, 1 + i % 3, 1 + i % 3); }
    for (const s of SKY) {
      if (s.p) { x.strokeStyle = seen[s.n] ? '#ffd84a' : 'rgba(255,255,255,.28)'; x.lineWidth = 2; x.beginPath(); s.p.forEach((q, i) => i ? x.lineTo(q[0] * W, q[1] * H) : x.moveTo(q[0] * W, q[1] * H)); x.stroke(); x.fillStyle = '#fff'; s.p.forEach(q => { x.beginPath(); x.arc(q[0] * W, q[1] * H, 5, 0, 7); x.fill(); }); }
      else if (s.n === 'הירח') { x.fillStyle = '#f4f0dc'; x.beginPath(); x.arc(s.x * W, s.y * H, 38, 0, 7); x.fill(); x.fillStyle = 'rgba(160,160,150,.5)'; [[-12, -8, 9], [10, 6, 7], [-4, 14, 5]].forEach(q => { x.beginPath(); x.arc(s.x * W + q[0], s.y * H + q[1], q[2], 0, 7); x.fill(); }); }
      else { x.fillStyle = '#fff8c0'; x.beginPath(); x.arc(s.x * W, s.y * H, 8, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,248,192,.5)'; x.beginPath(); x.arc(s.x * W, s.y * H, 15, 0, 7); x.stroke(); }
      if (seen[s.n]) { x.fillStyle = '#ffd84a'; x.font = '700 22px -apple-system, Arial Hebrew, sans-serif'; x.textAlign = 'center'; x.fillText(s.n, s.x * W, (s.y + s.r) * H + 22); }
    } };
  ask({ info: true, btn: 'לסגור את הטלסקופ', html: '<div class="qk">🌌 הטלסקופ</div><h2>לחצו על מה שרואים בשמיים</h2><canvas width="960" height="600"></canvas><div class="fb"></div>', draw,
    tap(u, v) { const s = SKY.find(q => Math.hypot(q.x - u, (q.y - v) * 0.62) < q.r); if (!s) return; seen[s.n] = 1; g.snd('ok'); draw(); fb(s.n + ': ' + s.f); g.speak([s.n, s.f]); } }, () => { g.Hunt.meteors2(40); g.hint('הסתכלו למעלה: כוכבים נופלים!', 5); });
}
let nightFor = 0;
export function tool(id) {
  if (!P) return; const p = g.player.position;
  if (id === 'journal') journal();
  else if (id === 'lantern') {
    if (lantern.visible && near(lantern.position, 3)) { lantern.visible = false; lanLight.intensity = 0; g.snd('pop'); g.hint('פנס הקסם חזר לתרמיל', 2.5); }
    else { const yaw = g.player.rotation.y, x = p.x + Math.sin(yaw) * 0.8, z = p.z + Math.cos(yaw) * 0.8; lantern.position.set(x, g.special ? p.y : Hm(x, z), z); lantern.visible = true; g.snd('ok'); g.say('פנס הקסם דולק', 'לחצו עליו שוב כדי לאסוף אותו'); }
  } else if (id === 'whistle') { hoot(0.35, 0); g.hop(); if (env.tod > 0.6) { hoot(0.1, 2.6); setTimeout(() => g.hint('ינשוף עונה לכם מרחוק!', 4), 2800); } }
  else if (id === 'scope') telescope();
}
function journal() {
  const S = g.S, pk = P.pick, rows = CH.map((c, i) => `<div class="row${i > P.chap ? ' lk' : ''}"><b>${i < P.chap ? '⭐' : i === P.chap ? '▶️' : '🔒'} פרק ${i + 1}: ${c.name}</b>${i < P.chap ? ` · ${c.prize.ic} ${c.prize.name}` : ''}</div>`).join('');
  const mine = [pk.camel && `🐪 הגמל שלי: ${CH[2].steps[3].post.o[pk.camel[0]]}`, pk.spice && `🍲 התבלין שלי: ${['נענע', 'פפריקה', 'שום'][pk.spice[0]]}`].filter(Boolean).join(' · ');
  ask({ info: true, btn: 'לסגור', html: `<div class="qk">📔 יומן הטיול של ${g.KIDS[kid].name}</div><div class="big">${'⭐'.repeat(P.stars) || '🏜️'}</div>${rows}
<div class="row">🦌 חיות: ${n(S.animals)} · 🌿 צמחים: ${n(S.plants)} · 🐦 ציפורים: ${n(S.birds)}</div>${mine ? `<div class="row">${mine}</div>` : ''}` });
}
export function signHtml() {
  if (!P) return ''; const c = CH[P.chap]; if (!c) return '<div class="li">⭐⭐⭐⭐⭐ סיימתם את כל הטיול! המדבר כולו שלכם.</div>';
  return `<div class="li"><b>${c.ic} פרק ${P.chap + 1}: ${c.name}</b><br>${c.steps.map((s, i) => (i < P.step ? '✅ ' : i === P.step ? '👉 ' : '⬜ ') + s.t).join('<br>')}</div>`;
}
export const marks = () => !P || P.chap !== 2 ? [] : [{ x: GEV.x, z: GEV.z, ok: P.step > 2 }, { x: OASIS.x, z: OASIS.z, ok: P.step > 3 }, { x: g.CIS.x, z: g.CIS.z, ok: P.step > 5, label: 'בור מים' }];

// ---------- the engine ----------
let phase = 'new', stepT = 0, hintN = 0, askedMid = false, chipHtml = '', popT = 0, saveT = 0, lastChap = -1;
const cur = () => { const c = P && CH[P.chap]; return c ? c.steps[P.step] : null; };
export function sug() { const s = cur(); return s && phase !== 'new' ? { native: !!s.native, v: [s.t, s.s || ''] } : null; }
export function help() {
  const s = cur(); if (!s || s.native) return false; const h = [[s.t, s.s || ''], [s.t, s.h1 || s.s || ''], [s.t, s.h2 || s.h1 || s.s || '']][Math.min(hintN, 2)]; hintN = (hintN + 1) % 3; g.snd('pop'); g.say(h[0], h[1]); return true;
}
export function onDone() { saveT = Math.min(saveT, 0.5); }
function setTime() {
  const c = P.chap; if (nightFor > 0) { env.target = 1; env.speed = 0.25; return; }
  if (c === 0) { env.target = 0.5; env.speed = env.tod > 0.5 ? 1 / 30 : 1 / 600; }
  else if (c === 1) { env.target = 1; env.speed = P.step >= 9 ? 1 / 6 : env.tod < 0.55 ? 1 / 60 : 1 / 500; }   // dinner at dusk; dark by bedtime
  else if (c < CH.length) { env.target = 1; env.speed = 1 / 1800; }
}
function answer(q, v) { if (q.save && v !== undefined) P.pick[q.save] = Array.isArray(v) ? v : [v]; if (q.then) q.then(v); }
function chapterEnd() {
  const c = CH[P.chap], last = P.chap === CH.length - 1; P.stars++; g.S.stars = P.stars; P.prizes.push(c.prize.id); grant(c.prize.id); P.chap++; P.step = 0; phase = 'new'; save();
  g.updateLegend();
  ask({ info: true, btn: 'יש!', say: ['קיבלתם כוכב!', c.prize.name + '!', c.prize.text], html: `<div class="big">⭐</div><h2>סיימתם את פרק ${P.chap}: ${c.name}</h2><div class="row">${'⭐'.repeat(P.stars)}${'☆'.repeat(CH.length - P.stars)}</div><div class="note">${c.prize.ic} ${c.prize.name}<br><span style="font-size:19px;font-weight:600">${c.prize.text}</span></div>` },
    () => { g.fireworks(last ? 26 : 7); g.famCheer(); if (last) ask({ info: true, btn: 'יוצאים לטייל', say: ['סיימתם את כל הטיול!', 'עכשיו המדבר כולו שלכם'], html: '<div class="big">🏆</div><h2>סיימתם את כל הטיול!</h2><div class="row">עכשיו המדבר כולו שלכם: מטמונים במפה, חבל טרזן, ערסל, חיות לילה ועוד הפתעות.</div>' }); });
}
export function tick(dt, t) {
  if (!P || !g.started) return;
  if (D.mapSeen === false && g.Hunt.isOpen()) D.mapSeen = true;
  if (g.inTent && P.chap === 1 && P.step === CH[1].steps.length - 1 && !g.busy) D.slept = true;
  if (nightFor > 0) nightFor -= dt;
  setTime();
  if (lantern.visible) { const h = (t * 0.07) % 1; lanMat.emissive.setHSL(h, 1, 0.5); lanLight.color.setHSL(h, 1, 0.55); lanLight.intensity = 1.2 + 9 * Math.max(env.tod, env.dark || 0); lantern.rotation.y = t * 0.5; }
  if ((saveT -= dt) <= 0) { saveT = 20; save(); }
  if (pend && !quiz && g.free()) { if (kid === 1 && !pend.q.info) skipQuiz(); else openQuiz(); }
  drawChip(t, dt);
  const s = cur(); if (!s) { beacon.visible = false; return; }
  if (quiz || pend) { beacon.visible = false; return; }
  if (phase === 'new') {
    if (!g.free()) return;
    if (P.intro < P.chap) { P.intro = P.chap; const c = CH[P.chap]; ask({ info: true, btn: 'יוצאים לדרך', say: ['פרק חדש: ' + c.name, c.story], html: `<div class="big">${c.ic}</div><div class="qk">פרק ${P.chap + 1} מתוך ${CH.length}</div><h2>${c.name}</h2><div class="row" style="font-size:22px">${c.story}</div>` }); return; }
    stepT = 0; hintN = 0; askedMid = false; if (s.on) s.on();
    if (s.done()) { if (s.pre && s.pre.then) s.pre.then(); phase = 'end'; g.note('✓ ' + s.t, 'את זה כבר עשיתם!'); }
    else if (s.pre) { phase = 'wait'; ask(s.pre, v => { answer(s.pre, v); phase = 'run'; }); } else phase = 'run';
    return;
  }
  if (phase === 'run') {
    if (s.done()) phase = s.post ? 'post' : 'end';
    else {
      if (s.mid && !askedMid && g.free() && s.mid.when()) { askedMid = true; const q = s.mid.q(); ask(q, v => answer(q, v)); }
      if (g.free()) {
        stepT += dt;
        if (!s.native) { if (stepT > 90 && hintN === 0) { hintN = 1; if (s.h1) g.say(s.t, s.h1); } else if (stepT > 180 && hintN === 1) { hintN = 2; if (s.h2) g.say(s.t, s.h2); } }
        if (stepT > 300 && hintN < 3 && s.at) { const q = s.at(); hintN = 3; if (q && near(q, 60) && Math.hypot(q.x, q.z) < 38) g.sendDad(q); }
      }
    }
  }
  if (phase === 'post' && g.free()) { phase = 'wait'; ask(s.post, v => { answer(s.post, v); phase = 'end'; }); }
  if (phase === 'end') {
    g.snd('ok'); popT = 1.6; P.step++; phase = 'new';
    if (P.step >= CH[P.chap].steps.length) chapterEnd(); else save();
    return;
  }
  // the beacon
  const q = s.at && phase === 'run' ? s.at() : null, p = g.player.position;
  beacon.visible = !!q && !g.special && Math.hypot(q.x - p.x, q.z - p.z) > 6;
  if (beacon.visible) { beacon.position.set(q.x, Hm(q.x, q.z) + 17, q.z); beacon.material.opacity = stepT > 45 ? 0.3 + 0.25 * Math.sin(t * 5) : 0.26 + 0.06 * Math.sin(t * 2); }
}
function drawChip(t, dt) {
  const c = CH[P.chap], s = cur(); let h = `<span>${'⭐'.repeat(P.stars) || '☆'}</span>`;
  if (popT > 0) popT -= dt; chip.classList.toggle('pop', popT > 0);
  if (c && s) {
    h += `<span class="sep">|</span><span>${c.ic} פרק ${P.chap + 1}</span><span class="dots">${'●'.repeat(P.step)}${'○'.repeat(c.steps.length - P.step)}</span>`;
    if (s.chip) h += `<span class="sep">|</span><span>${s.chip()}</span>`;
    const q = s.at && phase === 'run' && !g.special ? s.at() : null, p = g.player.position;
    if (q) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 6) { camera.getWorldDirection(_v); const rel = Math.atan2(q.x - p.x, q.z - p.z) - Math.atan2(_v.x, _v.z); h += `<span class="sep">|</span><span class="ar" style="transform:rotate(${Math.round(-rel * 57.3 / 15) * 15}deg)">⬆</span><span>${Math.round(d / 5) * 5} מ'</span>`; } }
  } else h += '<span class="sep">|</span><span>🏆 המדבר שלכם</span>';
  if (h !== chipHtml) { chipHtml = h; chip.innerHTML = h; } chip.style.display = 'flex';
}

// ---------- start ----------
export function init(ctx) { g = ctx; buildDinner(); startCard(); addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); }); }
export function start(i) {
  kid = i; P = DB.kids[i]; const S = g.S;
  if (P.chap <= 1) { P.step = 0; P.done = P.chap === 0 ? {} : Object.fromEntries(Object.entries(P.done).filter(e => !['marsh', 'sausage', 'sleep', 'poike', 'douse'].includes(e[0]))); }
  if (P.chap === 0) P.intro = -1;
  Object.assign(S.done, P.done); Object.assign(S.plants, P.seen.plants); Object.assign(S.animals, P.seen.animals); Object.assign(S.birds, P.seen.birds);
  S.stars = P.stars; S.inv.journal = true; P.prizes.forEach(grant);
  if (P.chap >= 1) { g.restoreCamp(P.camp, P.chap === 1); S.signRead = true; }
  if (P.chap === 1) { env.tod = 0.55; applyTod(env.tod); } else if (P.chap >= CH.length) { env.target = 1; env.speed = 1 / 900; }
  phase = 'new'; lastChap = P.chap; g.updateLegend();
}
export const dbg = { get g() { return g; }, get pend() { return pend; }, get P() { return P; }, D, CH, get phase() { return phase; }, get quiz() { return quiz; }, choose, goBtn, skip() { phase = 'end'; }, DB, lantern, plates, trash, seatOf };
