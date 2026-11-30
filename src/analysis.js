// Deneme verisi ve analiz akışı: sayfa sayfa okuma, soruların derslere ve testlere yerleştirilmesi, düzeltme gerektiren durumlar.
import { STRUCT, DNAME, dersOf, testMax, testById } from './data.js';
import { validBox } from './img.js';
import { putExam, getPhoto, putPhoto, delPhoto } from './store.js';
import { readPage, readQuestion, explainError } from './ai.js';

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
  // Hiçbir şık gri işaretli değil.
  if (!g.length) {
    // Hiçbir işaret yok (numara dairesi, çizgi gibi yok sayılanlar hariç) -> kesin boş.
    if (!r.tick && !c.length) { q.st = 'B'; q.correct = null; return null; }
    // Tik var ama gri şık görünmüyor: yapay zekâ gri ovali kaçırmış olabilir, sana sorulur.
    if (r.tick) return 'Tik var ama gri (senin) şık işareti görünmüyor. Boş mu, doğru mu?';
    // Sadece kırmızı işaret var: boş olabilir, ama gri ovali kaçırmış olabiliriz; ikinci bakışla doğrulanır.
    q.weak = true;
    return 'Gri işaretli şık görünmüyor, yalnızca kırmızı işaret var (' + c.join(', ') + '). Boş mu?';
  }
  const u = g[0];
  if (r.tick) {
    if (c.length) return 'Tik var ama kırmızı bir işaret de görünüyor (' + c.join(', ') + '). Hangisi doğru?';
    q.st = 'D'; q.user = u; q.correct = u; return null;
  }
  if (!c.length) return 'Bir şık işaretli (' + u + ') ama tik de, doğru şık işareti de yok.';
  if (c.length === 1 && c[0] !== u) { q.st = 'Y'; q.user = u; q.correct = c[0]; return null; }
  return 'Senin şıkkın ile doğru şık işareti çelişiyor (' + u + ' / ' + c.join(', ') + ').';
}


/* ---------- tikin hangi soruya ait olduğunu sivri alt uca göre bulma ---------- */
function distToBox(pt, b) {
  const dx = Math.max(b[0] - pt[0], 0, pt[0] - b[2]);
  const dy = Math.max(b[1] - pt[1], 0, pt[1] - b[3]);
  return Math.hypot(dx, dy);
}
// Tik ipuçlarını "veya" mantığıyla birleştirir: yapay zekânın yazdığı numara, sivri alt ucun düştüğü soru, en yakın soru.
// Soluk (arkadan görünen) tikler sayılmaz. İpuçları birbiriyle çelişirse soru "ambiguous" olur (kırpmadan yeniden okunur).
function tickedNumbers(raw) {
  const set = new Set(), amb = new Set();
  const qs = (raw.questions || []).map(rq => ({ no: rq.no, box: validBox(rq.box) }));
  const nos = new Set(qs.map(x => x.no));
  (raw.ticks || []).forEach(tk => {
    if (tk.solid === false) return;
    const claimed = nos.has(tk.qno) ? tk.qno : null;
    const tip = Array.isArray(tk.tip) && tk.tip.length === 2 && tk.tip.every(v => isFinite(Number(v))) ? tk.tip.map(Number) : null;
    const boxed = qs.filter(x => x.box);
    if (!tip || !boxed.length) { if (claimed != null) set.add(claimed); return; }
    const sc = boxed.map(x => ({ no: x.no, d: distToBox(tip, x.box) })).sort((a, b) => a.d - b.d);
    const inside = sc.filter(x => x.d <= 0.01).map(x => x.no);
    if (inside.length === 1) {
      if (claimed != null && claimed !== inside[0]) { amb.add(claimed); amb.add(inside[0]); }
      else set.add(inside[0]);
    } else if (inside.length > 1) {
      if (claimed != null && inside.indexOf(claimed) >= 0) set.add(claimed);
      else inside.forEach(n => amb.add(n));
    } else if (claimed != null && sc.some(x => x.no === claimed && x.d <= sc[0].d + 0.06)) set.add(claimed);
    else if (sc[0].d < 0.1) set.add(sc[0].no);
    else if (claimed != null) set.add(claimed);
  });
  return { set, amb };
}

/* ---------- ikinci bakış: belirsiz soruyu kırpılmış yakın görüntüden yeniden oku ---------- */
const NO_REFINE = /aralığında|daha önce okunmuş|Tik var ama gri/;
async function refine(exam, i, res, dg, blob, st) {
  res.refined = res.refined || {};
  let changed = false, calls = 0;
  const keep = [];
  for (const is of dg.issues) {
    const q = dg.questions[is.qi];
    if (!q.box || !q.d || NO_REFINE.test(is.reason)) { keep.push(is); continue; }
    let r2 = res.refined[q.no];
    if (!r2) {
      if (calls >= 10) { keep.push(is); continue; }
      calls++;
      try {
        const r = await readQuestion({ apiKey: st.apiKey, model: st.model, blob, box: q.box, no: q.no });
        r2 = r.out; res.refined[q.no] = r2; exam.usage = addUsage(exam.usage, r.usage); changed = true;
      } catch (e) { keep.push(is); continue; }
    }
    const t = { t: q.t, no: q.no, d: q.d, st: 'U', user: null, correct: null };
    if (q.weak) {
      // Sadece kırmızı işaret vardı. İki okuma da "gri yok, tik yok" derse boş kabul edilir; çelişirse sana sorulur.
      const n2 = norm(r2);
      if (n2.unclear || n2.tick || n2.grays.length) { is.reason = 'İki okuma çelişiyor: ilk okumada gri şık yoktu, yakın görüntüde ' + (n2.unclear ? 'işaretler okunamadı' : n2.grays.length ? 'gri şık (' + n2.grays.join(', ') + ') görünüyor' : 'tik görünüyor') + '.'; keep.push(is); continue; }
      const first = norm(res.questions.filter(x => x.no === q.no)[0] || {});
      q.st = 'B'; q.user = null; q.correct = first.reds.length === 1 ? first.reds[0] : (norm(r2).reds.length === 1 ? norm(r2).reds[0] : null);
      q.chk = 'Boş sayıldı: gri işaret görünmüyor, yalnızca kırmızı işaret var.';
      delete q.weak;
      if (q.st === 'B') q.topics = (q.cand || []).slice();
      continue;
    }
    const reason = applyMark(t, r2);
    if (reason) { keep.push(is); continue; }
    q.st = t.st; q.user = t.user; q.correct = t.correct; q.chk = 'İkinci bakışla (yakın görüntüden) belirlendi.';
    if (q.st === 'Y' || q.st === 'B') q.topics = (q.cand || []).slice();
  }
  dg.issues = keep;
  if (changed) { exam.raw[i] = res; await persist(exam); }
}

export function digestPage(exam, raw, pageIdx, allowed) {
  const asm = { ti: exam.asm.ti, lastNo: exam.asm.lastNo };
  const forced = (exam.pageTest || {})[pageIdx];
  const seen = new Set((exam.questions || []).map(q => q.t + ':' + q.no));
  const questions = [], issues = [];
  const tk = Array.isArray(raw.ticks) ? tickedNumbers(raw) : null;
  const ticked = tk && tk.set;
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
    else if (tk && tk.amb.has(no)) reason = 'Tikin hangi soruya ait olduğu belli değil.';
    else reason = applyMark(q, ticked ? { ...rq, tick: ticked.has(no) } : rq);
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
  qs.forEach(q => { delete q.cand; delete q.weak; exam.questions.push(q); });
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
        try { const rec2 = await getPhoto(exam.photos[i]); if (rec2 && rec2.blob) await refine(exam, i, res, dg, rec2.blob, st); } catch (e) { /* ikinci bakış olmadı, sorular sana sorulur */ }
      }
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
