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
function applyMark(q, rq) {
  const u = rq.user_choice || '', c = rq.correct_choice || '';
  switch (rq.mark) {
    case 'tik':
      if (!u) return 'Tik var ama işaretlediğin şık okunamadı.';
      if (c && c !== u) return 'Tik var ama farklı bir şık da yuvarlak içinde görünüyor.';
      q.st = 'D'; q.user = u; q.correct = u; return null;
    case 'numara_daire':
      if (u) return 'Soru numarası yuvarlak ama bir şık da işaretli görünüyor.';
      q.st = 'B'; q.correct = c || null; return null;
    case 'carpi':
      if (u && c && u !== c) { q.st = 'Y'; q.user = u; q.correct = c; return null; }
      return 'Çarpı var ama şıklar okunamadı ya da aynı görünüyor.';
    case 'yok':
      // Tik yok.
      // Gri (kurşun kalem) şıktan başka, farklı renkte bir şık yuvarlaksa: yanlış.
      if (u && c && u !== c) { q.st = 'Y'; q.user = u; q.correct = c; return null; }
      if (u && c && u === c) return 'Senin şıkkın ile doğru şık aynı görünüyor.';
      // Gri şık var ama başka renkli şık yok: emin olunamaz, sor.
      if (u && !c) return 'Tik yok ve farklı renkte bir doğru şık görünmüyor.';
      // Gri şık yok: hiçbir şey işaretlenmemiş (ya da sadece doğru şık yuvarlak) -> boş.
      q.st = 'B'; q.correct = c || null; return null;
    default:
      return rq.note ? 'Emin olunamadı: ' + rq.note : 'İşaret okunamadı.';
  }
}

export function digestPage(exam, raw, pageIdx, allowed) {
  const asm = { ti: exam.asm.ti, lastNo: exam.asm.lastNo };
  const forced = (exam.pageTest || {})[pageIdx];
  const seen = new Set((exam.questions || []).map(q => q.t + ':' + q.no));
  const questions = [], issues = [];
  (raw.questions || []).forEach(rq => {
    const no = rq.no;
    let t;
    if (forced) t = forced;
    else {
      if (asm.lastNo > 0 && no < asm.lastNo && asm.ti + 1 < exam.order.length &&
        (no <= 5 || asm.lastNo >= testMax(exam.type, exam.order[asm.ti]) - 5)) { asm.ti++; asm.lastNo = 0; }
      t = exam.order[asm.ti];
    }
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
    if (reason) issues.push({ qi: questions.length - 1, reason });
  });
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
