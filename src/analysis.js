// Deneme verisi ve analiz akışı: sayfa sayfa okuma, soruların derslere ve testlere yerleştirilmesi, düzeltme gerektiren durumlar.
import { STRUCT, DNAME, dersOf, testMax, testById } from './data.js';
import { validBox } from './img.js';
import { putExam, getPhoto, putPhoto, delPhoto } from './store.js';
import { readPage, explainError } from './ai.js';

export const hooks = {
  settings: () => ({ apiKey: '', model: '', topics: {} }),
  onProgress: () => {}, onFix: () => {}, onPause: () => {}, onDone: () => {}, onChange: () => {}
};

let running = null;
export const isRunning = () => running;

export function newId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

/* ---------- hesaplama ---------- */
export function stat(qs) {
  let D = 0, Y = 0, B = 0;
  qs.forEach(q => { if (q.st === 'D') D++; else if (q.st === 'Y') Y++; else if (q.st === 'B') B++; });
  return { D, Y, B, net: D - Y / 4 };
}

export function allQuestions(e) {
  const have = new Map((e.questions || []).map(q => [q.t + ':' + q.no, q]));
  const out = [];
  e.order.forEach(t => {
    const max = testMax(e.type, t);
    for (let no = 1; no <= max; no++) {
      const k = t + ':' + no;
      out.push(have.get(k) || { t, no, d: dersOf(e.type, t, no), st: 'U', user: null, correct: null, topics: [], page: null, box: null, ph: true });
    }
  });
  return out;
}
export const qsOf = (e, ds) => allQuestions(e).filter(q => ds.indexOf(q.d) >= 0);
export const tnet = e => stat(allQuestions(e)).net;
export function ensureStored(e, q) { if (q.ph) { delete q.ph; e.questions.push(q); } }

/* ---------- sayfa bağlamı ---------- */
export function expectedTests(exam) {
  const order = exam.order, asm = exam.asm;
  const ids = [order[asm.ti]];
  if (asm.lastNo >= testMax(exam.type, order[asm.ti]) - 2 && asm.ti + 1 < order.length) ids.push(order[asm.ti + 1]);
  return ids;
}

export function contextFor(exam, i, topics) {
  const forced = (exam.pageTest || {})[i];
  const ids = forced ? [forced] : expectedTests(exam);
  const lines = [];
  const allowed = new Set();
  lines.push('Sınav türü: ' + (exam.type === 'TYT' ? 'TYT' : 'AYT Sayısal') + '.');
  ids.forEach(id => {
    const t = testById(exam.type, id);
    lines.push('Bu sayfa şu testten olabilir: ' + t.name + '. Soru aralıkları: ' + t.ders.map(d => DNAME[d[0]] + ' ' + d[1] + '-' + d[2]).join(', ') + '.');
    t.ders.forEach(d => {
      const list = (topics[exam.type] && topics[exam.type][d[0]]) || [];
      list.forEach(x => allowed.add(x));
      lines.push('Konu listesi (' + DNAME[d[0]] + '): ' + (list.join(' | ') || '(boş)'));
    });
  });
  if (!forced && exam.asm.lastNo > 0) lines.push('Önceki sayfadaki son soru numarası: ' + exam.asm.lastNo + '.');
  lines.push('Konuları yalnızca yukarıdaki listelerden seç, adlarını aynen yaz.');
  return { ctxText: lines.join('\n'), allowed };
}

/* ---------- sayfa sonucunu sorulara çevirme ---------- */
const uniq = a => (a || []).filter((x, i, l) => x && l.indexOf(x) === i);

// Eski kayıtlar (mark/user_choice/correct_choice biçimi) için dönüştürücü.
function norm(rq) {
  if (Array.isArray(rq.user_choices)) {
    return { tick: !!rq.tick, grays: uniq(rq.user_choices), reds: uniq(rq.red_choices), unclear: !!rq.unclear, note: rq.note || '' };
  }
  return { tick: rq.mark === 'tik', grays: uniq([rq.user_choice]), reds: uniq([rq.correct_choice]), unclear: rq.mark === 'belirsiz', note: rq.note || '' };
}

// Karar tablosu. Şüphe durumunda tahmin yok: sebep metni döner, soru sana sorulur.
function applyMark(q, rq) {
  const r = norm(rq);
  const g = r.grays, c = r.reds;
  if (r.unclear) return r.note ? 'Emin olunamadı: ' + r.note : 'İşaret okunamadı.';
  if (g.length > 1) return 'Birden fazla şık işaretli görünüyor (' + g.join(', ') + ').';
  // Hiçbir şık gri işaretli değil -> boş (tik, numara dairesi, çizgi olsa bile).
  if (!g.length) { q.st = 'B'; q.correct = c.length === 1 ? c[0] : null; return null; }
  const u = g[0];
  if (r.tick) {
    if (c.length) return 'Tik var ama kırmızı bir işaret de görünüyor (' + c.join(', ') + '). Hangisi doğru?';
    q.st = 'D'; q.user = u; q.correct = u; return null;
  }
  if (!c.length) return 'Bir şık işaretli (' + u + ') ama tik de, doğru şık işareti de yok.';
  if (c.length === 1 && c[0] !== u) { q.st = 'Y'; q.user = u; q.correct = c[0]; return null; }
  return 'Senin şıkkın ile doğru şık işareti çelişiyor (' + u + ' / ' + c.join(', ') + ').';
}


/* ---------- tikin hangi soruya ait olduğunu konumla doğrulama ---------- */
function tickBox(b) {
  if (!Array.isArray(b) || b.length !== 4) return null;
  const [x0, y0, x1, y1] = b.map(Number);
  if ([x0, y0, x1, y1].some(v => !isFinite(v))) return null;
  if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return null;
  return [Math.max(0, x0), Math.max(0, y0), Math.min(1, x1), Math.min(1, y1)];
}
function overlapFrac(t, q) { // tik alanının ne kadarı bu sorunun alanının içinde
  const w = Math.min(t[2], q[2]) - Math.max(t[0], q[0]);
  const h = Math.min(t[3], q[3]) - Math.max(t[1], q[1]);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / ((t[2] - t[0]) * (t[3] - t[1]));
}
// Tik ile soru alanları çakışmıyorsa karışmaz (tik sorunun üstündeki boşlukta olabilir).
// İki soruya benzer oranda oturuyorsa ya da başka bir soruya daha çok oturuyorsa tahmin etmez, sorar.
function checkTicks(questions, issues, meta) {
  const bad = new Map();
  const flag = (qi, reason) => { if (!bad.has(qi)) bad.set(qi, reason); };
  const claimed = new Map();
  meta.forEach(m => {
    if (!m.tick || !m.tbox) return;
    const sc = meta.filter(o => o.box).map(o => ({ o, f: overlapFrac(m.tbox, o.box) })).filter(x => x.f > 0.05).sort((a, b) => b.f - a.f);
    if (!sc.length) return;
    const best = sc[0], second = sc[1];
    const own = (sc.filter(x => x.o === m)[0] || { f: 0 }).f;
    if (best.o !== m && best.f > 0.3 && best.f > 2 * own) {
      flag(m.qi, 'Tikin bu soruya mı, ' + questions[best.o.qi].no + '. soruya mı ait olduğu belli değil.');
      flag(best.o.qi, 'Bu sorunun üstündeki tik başka bir soruya (' + questions[m.qi].no + ') ait olabilir.');
    } else if (best.o === m && second && second.f >= 0.7 * best.f) {
      flag(m.qi, 'Tik ' + questions[m.qi].no + '. soru ile ' + questions[second.o.qi].no + '. soru arasında kalıyor, hangisine ait olduğu belli değil.');
      flag(second.o.qi, 'Bu sorunun yanındaki tik ' + questions[m.qi].no + '. soruya ait olabilir.');
    }
    claimed.set(best.o.qi, (claimed.get(best.o.qi) || 0) + 1);
  });
  claimed.forEach((n, qi) => { if (n > 1) flag(qi, 'Bu soruda birden fazla tik görünüyor.'); });
  bad.forEach((reason, qi) => {
    const q = questions[qi];
    q.st = 'U'; q.user = null; q.correct = null; q.topics = [];
    const ex = issues.filter(x => x.qi === qi)[0];
    if (ex) ex.reason = reason + ' ' + ex.reason; else issues.push({ qi, reason });
  });
}

export function digestPage(exam, raw, pageIdx, allowed) {
  const asm = { ti: exam.asm.ti, lastNo: exam.asm.lastNo };
  const forced = (exam.pageTest || {})[pageIdx];
  const seen = new Set((exam.questions || []).map(q => q.t + ':' + q.no));
  const questions = [], issues = [], meta = [];
  (raw.questions || []).forEach(rq => {
    const no = rq.no;
    let t;
    if (forced) t = forced;
    else {
      if (asm.lastNo > 0 && no < asm.lastNo && asm.ti + 1 < exam.order.length &&
        (no <= 5 || asm.lastNo >= testMax(exam.type, exam.order[asm.ti]) - 5)) { asm.ti++; asm.lastNo = 0; }
      t = exam.order[asm.ti];
    }
    if (exam.type === 'TYT' && t === 'sos' && no >= 21 && no <= 25) { asm.lastNo = no; return; } // alternatif Felsefe soruları: sayılmaz
    const d = dersOf(exam.type, t, no);
    const q = { t, no, d, st: 'U', user: null, correct: null, topics: [], page: pageIdx, box: validBox(rq.box) };
    let reason = null;
    if (!d) reason = 'Soru numarası bu testin aralığında değil (' + no + ').';
    else if (seen.has(t + ':' + no)) reason = 'Bu soru daha önce okunmuş (aynı numara tekrar çıktı).';
    else reason = applyMark(q, rq);
    const cand = (rq.topics || []).filter(x => allowed.has(x)).filter((x, i, a) => a.indexOf(x) === i);
    if (cand.length) q.cand = cand;
    if (q.st === 'Y' || q.st === 'B') q.topics = cand.slice();
    if (!forced) asm.lastNo = no;
    if (d) seen.add(t + ':' + no);
    questions.push(q);
    meta.push({ qi: questions.length - 1, box: q.box, tick: !!rq.tick, tbox: tickBox(rq.tick_box) });
    if (reason) issues.push({ qi: questions.length - 1, reason });
  });
  checkTicks(questions, issues, meta);
  return { questions, issues, asm };
}

function commitPage(exam, i, qs, asm) {
  qs.forEach(q => { delete q.cand; exam.questions.push(q); });
  exam.asm = asm;
  exam.pageStatus[i] = 'done';
  delete exam.raw[i];
}

export function finishPending(exam) {
  const p = exam.pending;
  if (!p) return;
  if (p.kind === 'q') commitPage(exam, p.page, p.questions, p.asm);
  else if (p.kind === 'skip') exam.pageStatus[p.page] = 'skipped';
  exam.pending = null;
}

export function skipPage(exam, i) {
  exam.pageStatus[i] = 'skipped';
  delete exam.raw[i];
  exam.pending = null;
}

export async function replacePhoto(exam, i, blob) {
  const id = newId('p');
  await putPhoto(id, exam.id, blob);
  const old = exam.photos[i];
  exam.photos[i] = id;
  try { await delPhoto(old); } catch (e) { /* önemsiz */ }
  delete exam.raw[i];
  exam.pageStatus[i] = 'pending';
  exam.pending = null;
}

export function addPhotoIds(exam, ids, testId) {
  exam.pageTest = exam.pageTest || {};
  ids.forEach(id => {
    exam.photos.push(id);
    exam.pageStatus.push('pending');
    exam.pageTest[exam.photos.length - 1] = testId;
  });
}

export function newExam(form, photoIds) {
  return {
    id: form.id, type: form.type, name: form.name || 'Adsız deneme', date: form.date, order: form.order.slice(),
    state: 'draft', photos: photoIds.slice(), pageStatus: photoIds.map(() => 'pending'), pageTest: {}, raw: {},
    asm: { ti: 0, lastNo: 0 }, questions: [], pending: null, error: null, cur: 0, usage: null, createdAt: Date.now()
  };
}

export const persist = e => putExam(e);

/* ---------- çalıştırıcı ---------- */
let wake = null;
async function acquireWake() { try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (e) { wake = null; } }
function releaseWake() { try { if (wake) wake.release(); } catch (e) { /* önemsiz */ } wake = null; }

function waitVisible() {
  if (!document.hidden) return Promise.resolve();
  return new Promise(res => {
    const f = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', f); acquireWake().then(res); } };
    document.addEventListener('visibilitychange', f);
  });
}

function addUsage(a, b) {
  if (!b) return a;
  const o = a || { input: 0, output: 0 };
  return { input: o.input + (b.input_tokens || 0), output: o.output + (b.output_tokens || 0) };
}

export async function runAnalysis(exam) {
  if (running) return;
  running = exam.id;
  exam.state = 'analyzing'; exam.error = null;
  await persist(exam);
  hooks.onChange();
  await acquireWake();
  try {
    for (;;) {
      const i = exam.pageStatus.indexOf('pending');
      if (i < 0) break;
      await waitVisible();
      exam.cur = i;
      hooks.onProgress(exam);
      const st = hooks.settings();
      let res = exam.raw[i];
      if (!res) {
        try {
          const rec = await getPhoto(exam.photos[i]);
          const { ctxText } = contextFor(exam, i, st.topics);
          const r = await readPage({ apiKey: st.apiKey, model: st.model, blob: rec.blob, ctxText });
          res = r.out; exam.raw[i] = res; exam.usage = addUsage(exam.usage, r.usage);
          await persist(exam);
        } catch (err) {
          const ex = explainError(err);
          if (ex.kind === 'net' && document.hidden) continue;
          exam.state = 'paused'; exam.error = ex.text;
          await persist(exam); hooks.onPause(exam);
          return;
        }
      }
      const { allowed } = contextFor(exam, i, st.topics);
      if (!res.page_ok) {
        exam.pending = { page: i, kind: 'page', problem: res.problem || 'Sayfa okunamadı.' };
        exam.state = 'fix'; await persist(exam); hooks.onFix(exam); return;
      }
      const dg = digestPage(exam, res, i, allowed);
      if (dg.issues.length) {
        exam.pending = { page: i, kind: 'q', questions: dg.questions, issues: dg.issues, issueIdx: 0, asm: dg.asm };
        exam.state = 'fix'; await persist(exam); hooks.onFix(exam); return;
      }
      commitPage(exam, i, dg.questions, dg.asm);
      await persist(exam);
    }
    exam.state = 'done'; exam.pending = null; exam.cur = exam.photos.length;
    await persist(exam);
    hooks.onDone(exam);
  } finally {
    releaseWake();
    running = null;
  }
}

export function resetInterrupted(exams) {
  exams.forEach(e => { if (e.state === 'analyzing') { e.state = 'paused'; e.error = 'Uygulama kapandığı için analiz yarıda kaldı.'; persist(e); } });
}
