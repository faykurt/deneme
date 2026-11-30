// Ekranlar ve etkileşim.
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { DNAME, SN, L, TOTAL, STRUCT, COLS, RROWS, DIST, MODELS, TOPICS_DEFAULT, leaf, testById } from './data.js';
import * as store from './store.js';
import { photoUrl, cropUrl } from './img.js';
import * as an from './analysis.js';
import { ping, explainError } from './ai.js';

const S = {
  exams: [], settings: null, stack: [{ s: 'list' }], filter: 'TYT', form: null, sheet: null, dialog: null, toast: null,
  cmpType: 'TYT', topType: 'TYT', tlType: 'TYT', tlDers: 'mat', replace: null, fx: null, fxKey: '', fxFull: false, addTest: null, ver: ''
};
let toastTimer = null;

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fdate = d => { if (!d) return 'Tarih yok'; const p = d.split('-'); return p[2] + '.' + p[1] + '.' + p[0]; };
const fnet = n => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',');
const top = () => S.stack[S.stack.length - 1];
const exById = id => S.exams.filter(e => e.id === id)[0] || null;
const byDateDesc = (a, b) => (b.date || '9999').localeCompare(a.date || '9999') || (b.createdAt || 0) - (a.createdAt || 0);
const doneOf = type => S.exams.filter(e => e.type === type && e.state === 'done');
const qLabel = q => DNAME[q.d] + ' · ' + q.no + '. soru';
const pct = e => Math.round((e.pageStatus || []).filter(s => s !== 'pending').length / Math.max(1, (e.pageStatus || []).length) * 100);
const tbd = () => '';

function toast(t) {
  S.toast = t; clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { S.toast = null; renderOverlays(); }, 2600);
  renderOverlays();
}

const IC = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="12" cy="19" r="1.9"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19h16"/><path d="M5 15l4-4 3 3 6-7"/></svg>',
  topic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 6h14M5 12h10M5 18h6"/><circle cx="19" cy="17" r="2.5"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  img: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 9"/></svg>'
};
const TICK = '<svg class="mk" viewBox="0 0 24 24"><path d="M3.5 13.5l5 5L21 5" fill="none" style="stroke:#e9539a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CROSS = '<svg class="mk" viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" fill="none" style="stroke:#ef8a2b" stroke-width="3" stroke-linecap="round"/></svg>';

// Yardım ekranındaki örnek soru çizimi
function qImg(q) {
  const mark = q.st === 'D' ? TICK : '';
  const w = (l, i) => 35 + ((l.charCodeAt(0) * 13 + q.no * 7 + i * 11) % 45);
  const opts = L.map((l, i) => {
    let c = 'opt';
    if (q.user === l) c += ' pencil';
    if (q.st !== 'D' && q.correct === l) c += ' redc';
    return '<span class="' + c + '"><b>' + l + '</b><i style="width:' + w(l, i) + '%"></i></span>';
  }).join('');
  return '<div class="paper"><div class="qhead"><span class="qno' + (q.st === 'B' ? ' blue' : '') + '">' + q.no + '</span>' + mark +
    '<span class="lines"><i></i><i></i><i style="width:' + (50 + q.no % 4 * 10) + '%"></i></span></div><div class="opts">' + opts + '</div></div>';
}

// Gerçek fotoğraf: sayfa ya da kırpılmış soru. Görüntü render sonrası doldurulur.
function photoImg(pid, box, cls) {
  return '<img class="' + (cls || 'phimg') + '" alt="" data-pid="' + esc(pid) + '"' + (box ? ' data-box="' + box.join(',') + '"' : '') + '>';
}
async function hydrate() {
  const imgs = document.querySelectorAll('#app img[data-pid]');
  for (const im of imgs) {
    if (im.dataset.done) continue;
    im.dataset.done = '1';
    try {
      let u = null;
      if (im.dataset.box) u = await cropUrl(im.dataset.pid, im.dataset.box.split(',').map(Number));
      if (!u) u = await photoUrl(im.dataset.pid);
      if (u) im.src = u;
    } catch (e) { /* önemsiz */ }
  }
}

const SC = {};

/* ---------- Deneme listesi ---------- */
SC.list = () => {
  const f = S.filter;
  const ex = S.exams.filter(e => e.type === f).sort(byDateDesc);
  const chips = '<div class="chips" role="tablist"><button class="chip' + (f === 'TYT' ? ' on' : '') + '" data-a="filter" data-v="TYT">TYT</button>' +
    '<button class="chip' + (f === 'AYT' ? ' on' : '') + '" data-a="filter" data-v="AYT">AYT</button></div>';
  const cards = ex.map(e => {
    let side;
    if (e.state === 'done') side = '<span class="net">' + fnet(an.tnet(e)) + '</span><span class="of">net / ' + TOTAL[e.type] + '</span>';
    else if (e.state === 'draft') side = '<span class="pill draft">Taslak</span>';
    else if (e.state === 'paused') side = '<span class="pill fix">Yarım kaldı</span><span class="pgtxt">%' + pct(e) + '</span>';
    else if (e.state === 'fix') side = '<span class="pill fix">Düzeltme bekliyor</span>';
    else side = '<span class="pill run">Analiz ediliyor</span><span class="pgtxt" id="pgl-' + e.id + '">%' + pct(e) + '</span>';
    return '<button class="ecard" data-a="openEx" data-id="' + e.id + '"><span class="ec-main"><span class="ec-name">' + esc(e.name || 'Adsız deneme') + '</span>' +
      '<span class="ec-meta"><span class="tchip ' + e.type + '">' + e.type + '</span>' + fdate(e.date) + '</span></span><span class="ec-side">' + side + '</span></button>';
  }).join('');
  return { title: 'Denemeler', nav: 'list', fab: true,
    body: chips + '<div class="cards">' + (cards || '<p class="empty">Henüz ' + f + ' denemen yok. Sağ alttaki + ile ilk denemeni ekle.</p>') + '</div>' };
};

/* ---------- Yeni deneme ---------- */
const blankForm = type => ({ id: an.newId('e'), type, name: '', date: '', order: STRUCT[type].map(t => t.id), photos: [], draft: false });

SC['new'] = () => {
  const F = S.form;
  const dup = F.date && S.exams.filter(e => e.type === F.type && e.date === F.date && e.id !== F.id)[0];
  const tests = STRUCT[F.type];
  const order = F.order.map((id, i) => {
    const t = tests.filter(x => x.id === id)[0];
    return '<li><span class="on">' + (i + 1) + '</span><span class="nm">' + t.name + '</span>' +
      '<button class="ib" data-a="mv" data-i="' + i + '" data-v="-1" ' + (i === 0 ? 'disabled' : '') + ' aria-label="Yukarı taşı">' + IC.up + '</button>' +
      '<button class="ib" data-a="mv" data-i="' + i + '" data-v="1" ' + (i === F.order.length - 1 ? 'disabled' : '') + ' aria-label="Aşağı taşı">' + IC.down + '</button></li>';
  }).join('');
  const dist = DIST[F.type].map(r => '<span><b>' + r[0] + '</b> · ' + r[1] + '</span>').join('');
  const body =
    '<div class="fld"><span class="lbl">Deneme türü</span><div class="seg"><button class="' + (F.type === 'TYT' ? 'on' : '') + '" data-a="fType" data-v="TYT"' + (F.photos.length ? ' disabled' : '') + '>TYT</button><button class="' + (F.type === 'AYT' ? 'on' : '') + '" data-a="fType" data-v="AYT"' + (F.photos.length ? ' disabled' : '') + '>AYT Sayısal</button></div></div>' +
    '<div class="fld"><label for="fName">Deneme adı</label><input class="inp" id="fName" data-in="fName" value="' + esc(F.name) + '" placeholder="Örn. Atlas TYT Deneme 5" autocomplete="off"><p class="hint">Aynı isimde birden fazla deneme olabilir.</p></div>' +
    '<div class="fld"><label for="fDate">Tarih</label><input class="inp" type="date" id="fDate" data-ch="fDate" value="' + esc(F.date) + '"><p class="hint">Taslak için gerekmez. Analizi başlatmak için tarih gerekir.</p></div>' +
    (dup ? '<div class="warn">Bu tarihte başka bir ' + F.type + ' denemen var: <b>' + esc(dup.name) + '</b>. Yine de kaydedebilirsin.</div>' : '') +
    '<div class="fld"><span class="lbl">Kitapçıktaki test sırası</span><p class="hint">Testleri bu denemenin kitapçığındaki sıraya göre diz.</p><ol class="order">' + order + '</ol></div>' +
    '<div class="fld"><span class="lbl">Soru dağılımı (sabit)</span><div class="card dist">' + dist + '</div></div>' +
    '<div class="actions"><button class="btn primary" data-a="toPhotos">Fotoğraflara geç</button><p class="hint">Analizi başlatmadan çıkarsan deneme taslak olarak kaydedilir.</p></div>';
  return { title: F.draft ? 'Taslak deneme' : 'Yeni deneme', body, nonav: true, menu: true };
};

function thumbHTML(pid, i) {
  return '<figure class="th"><div class="thimg">' + photoImg(pid, null, 'thph') + '</div><figcaption><span>' + (i + 1) + '</span><button class="threp" data-a="repPh" data-i="' + i + '">Değiştir</button></figcaption>' +
    '<button class="thx" data-a="delPh" data-i="' + i + '" aria-label="Fotoğrafı sil">×</button></figure>';
}

SC.photos = cur => {
  const add = cur.mode === 'add';
  const F = add ? S.addForm : S.form, n = F.photos.length;
  let body = '<p class="lead">' + (n ? n + ' fotoğraf seçildi. Analizden önce kontrol et: yanlış olanı sil ya da değiştir.' : 'Galeriden bu denemenin sayfalarını seç. Bir fotoğrafta tek sayfa olsun, sırayla yükle.') + '</p>';
  if (add) {
    const e = exById(F.id);
    body += '<div class="fld"><span class="lbl">Bu fotoğraflar hangi testin?</span><div class="chips">' + STRUCT[e.type].filter(t => e.order.indexOf(t.id) >= 0).map(t =>
      '<button class="chip' + (S.addTest === t.id ? ' on' : '') + '" data-a="addTest" data-v="' + t.id + '">' + t.name.replace(' Testi', '') + '</button>').join('') + '</div></div>';
  }
  body += '<div class="pbtns"><button class="btn primary" data-a="pick">' + IC.img + ' Galeriden seç</button><button class="btn" data-a="cam">' + IC.cam + ' Fotoğraf çek</button></div>' +
    '<p class="hint">Fotoğraf çekerken sayfayı düz tut, ışık yeterli olsun, sayfanın tamamı görünsün. Her dokunuşta bir fotoğraf çekilir, sırayla çek.</p>' +
    (n ? '<p class="hint">Fotoğraflar yükleme sırasına göre okunur. Yanlış olanı silip yeniden ekleyebilirsin.</p>' : '') +
    '<div class="thumbs">' + F.photos.map(thumbHTML).join('') + '</div>' +
    '<div class="actions">' + (add ? '<button class="btn primary" data-a="addAnalyze" ' + (n && S.addTest ? '' : 'disabled') + '>Yeni fotoğrafları analiz et</button><p class="hint">Sadece yeni eklenen sayfalar okunur.</p>'
      : '<button class="btn primary" data-a="startAn" ' + (n ? '' : 'disabled') + '>Analizi başlat</button>') + '</div>';
  return { title: add ? 'Fotoğraf ekle' : 'Fotoğraflar', body, nonav: true, menu: !add };
};

/* ---------- Analiz ilerleme ---------- */
SC.progress = cur => {
  const e = exById(cur.id);
  if (!e) return { title: 'Analiz', body: '<p class="empty">Deneme bulunamadı.</p>', nonav: true };
  const p = pct(e), page = Math.min(e.photos.length, (e.cur || 0) + 1);
  let body;
  if (e.state === 'paused') {
    body = '<div class="card" style="display:flex;flex-direction:column;gap:10px"><b>' + esc(e.name) + '</b><div class="bar"><i style="width:' + p + '%"></i></div>' +
      '<p class="hint" style="margin:0">Yarım kaldı. ' + (e.pageStatus.filter(s => s !== 'pending').length) + ' / ' + e.photos.length + ' sayfa okundu ve kaydedildi. Devam et dersen kalan sayfalardan sürer.</p></div>' +
      (e.error ? '<div class="warn">' + esc(e.error) + '</div>' : '') +
      '<div class="actions"><button class="btn primary" data-a="resumeAn" data-id="' + e.id + '">Devam et</button><button class="btn ghost" data-a="toList">Denemelere dön</button></div>';
  } else {
    body = '<div class="card" style="display:flex;flex-direction:column;gap:10px"><div style="font-weight:600">' + esc(e.name) + '</div>' +
      '<div class="bar"><i id="pgb-' + e.id + '" style="width:' + p + '%"></i></div>' +
      '<div class="prow"><span id="pg-' + e.id + '">%' + p + '</span><span id="pgp-' + e.id + '">Sayfa ' + page + ' / ' + e.photos.length + ' okunuyor</span></div></div>' +
      '<p class="hint">Analiz sürerken uygulamayı açık tut. Ekran kapanmaz. Başka uygulamaya geçersen durur, dönünce kaldığı yerden sürer. Emin olamadığı bir şey olursa durur ve düzeltme ekranı açılır.</p>' +
      '<div class="actions"><button class="btn" data-a="toList">Denemelere dön</button><button class="btn danger" data-a="cancelAn" data-id="' + e.id + '">Analizi iptal et</button></div>';
  }
  return { title: 'Analiz', body, nonav: true, menu: true };
};

/* ---------- Düzeltme ---------- */
function fxInit(e) {
  const p = e.pending;
  if (!p || p.kind !== 'q') return;
  const key = e.id + ':' + p.page + ':' + p.issueIdx;
  if (S.fxKey === key) return;
  S.fxKey = key; S.fxFull = false;
  const q = p.questions[p.issues[p.issueIdx].qi];
  S.fx = { st: q.st === 'U' ? null : q.st, user: q.user, correct: q.correct };
}

SC.fix = cur => {
  const e = exById(cur.id);
  const p = e && e.pending;
  if (!p) return { title: 'Düzeltme', body: '<p class="empty">Düzeltilecek bir şey kalmadı.</p>', nonav: true };
  if (p.kind === 'page') {
    const body = '<div class="issue"><b>Sayfa ' + (p.page + 1) + ' okunamadı</b><p>' + esc(p.problem) + '</p></div>' +
      '<div class="page">' + photoImg(e.photos[p.page], null, 'fullimg') + '</div>' +
      '<div class="actions"><button class="btn primary" data-a="fixCam">' + IC.cam + ' Kamerayla yeniden çek</button><button class="btn" data-a="fixPick">' + IC.img + ' Galeriden değiştir</button>' +
      '<button class="btn ghost" data-a="fixSkipPage">Bu sayfayı atla, soruları sonra elle girerim</button></div>';
    return { title: 'Düzeltme gerekiyor', body, nonav: true, menu: true };
  }
  fxInit(e);
  const iss = p.issues[p.issueIdx], q = p.questions[iss.qi], s = S.fx;
  const letters = (v, act) => '<div class="letters">' + L.map(l => '<button class="lt' + (v === l ? ' on' : '') + '" data-a="' + act + '" data-v="' + l + '">' + l + '</button>').join('') + '<button class="lt wide' + (v === '?' ? ' on' : '') + '" data-a="' + act + '" data-v="?">Bilmiyorum</button></div>';
  let ok = false;
  if (s.st === 'D') ok = !!s.user;
  else if (s.st === 'Y') ok = !!(s.user && s.correct && (s.user === '?' || s.correct === '?' || s.user !== s.correct));
  else if (s.st === 'B') ok = true;
  const hasBox = !!q.box && !S.fxFull;
  const body = '<div class="issue"><b>' + (p.issueIdx + 1) + ' / ' + p.issues.length + ' · ' + qLabel(q) + '</b><p>' + esc(iss.reason) + '</p></div>' +
    '<div class="cropcap">' + (hasBox ? 'Fotoğraftan kırpılan soru' : 'Sayfa ' + (p.page + 1)) + (q.box ? ' <button class="threp" data-a="fxFull" style="margin-left:8px">' + (S.fxFull ? 'Soruya yaklaş' : 'Tam sayfa') + '</button>' : '') + '</div>' +
    '<div class="page">' + photoImg(e.photos[p.page], hasBox ? q.box : null, 'fullimg') + '</div>' +
    '<div class="fld"><span class="lbl">Durum</span><div class="seg3">' + ['D', 'Y', 'B'].map(x => '<button class="sbtn ' + x + (s.st === x ? ' on' : '') + '" data-a="fxSt" data-v="' + x + '">' + SN[x] + '</button>').join('') + '</div></div>' +
    (s.st && s.st !== 'B' ? '<div class="fld"><span class="lbl">Senin şıkkın</span>' + letters(s.user, 'fxUser') + '</div>' : '') +
    (s.st && s.st !== 'D' ? '<div class="fld"><span class="lbl">Doğru şık (diğer yuvarlak)</span>' + letters(s.correct, 'fxCorr') + '</div>' : (s.st === 'D' ? '<p class="hint">Doğru soruda senin şıkkın doğru şık sayılır.</p>' : '')) +
    (s.st === 'Y' && s.user && s.user !== '?' && s.user === s.correct ? '<div class="warn">Yanlış soruda senin şıkkın ile doğru şık aynı olamaz.</div>' : '') +
    '<div class="actions"><button class="btn primary" data-a="fxSave" ' + (ok ? '' : 'disabled') + '>Kaydet ve devam et</button>' +
    '<button class="btn ghost" data-a="fxLater">Okunmadı say, sonra elle girerim</button></div>';
  return { title: 'Düzeltme gerekiyor', body, nonav: true, menu: true };
};

/* ---------- Sonuç ---------- */
function resultTable(e) {
  const row = (label, s, cls) => '<tr class="' + (cls || '') + '"><th scope="row">' + label + '</th><td>' + s.D + '</td><td>' + s.Y + '</td><td>' + s.B + '</td><td class="n">' + fnet(s.net) + '</td></tr>';
  let h = '<div class="tblwrap"><table class="rt"><thead><tr><th>Ders</th><th>Doğru</th><th>Yanlış</th><th>Boş</th><th>Net</th></tr></thead><tbody>';
  RROWS[e.type].forEach(k => {
    if (k === 'MAT') {
      h += row('Matematik', an.stat(an.qsOf(e, ['mat', 'geo'])));
      h += row('Matematik (1–30)', an.stat(an.qsOf(e, ['mat'])), 'sub');
      h += row('Geometri (31–40)', an.stat(an.qsOf(e, ['geo'])), 'sub');
    } else h += row(DNAME[k], an.stat(an.qsOf(e, [k])));
  });
  const t = an.stat(an.allQuestions(e));
  h += '<tr class="total"><th scope="row">Toplam</th><td>' + t.D + '</td><td>' + t.Y + '</td><td>' + t.B + '</td><td class="n">' + fnet(t.net) + ' <span class="ofs">/ ' + TOTAL[e.type] + '</span></td></tr>';
  return h + '</tbody></table></div>';
}

SC.result = cur => {
  const e = exById(cur.id);
  if (!e || e.state !== 'done') return { title: 'Sonuç', body: '<p class="empty">Bu deneme silinmiş ya da analizi bitmemiş.</p>' };
  const all = an.allQuestions(e);
  const unread = all.filter(q => q.st === 'U').length;
  const wrong = all.filter(q => q.st === 'Y' || q.st === 'B');
  const chk = all.filter(q => q.chk);
  const chkHtml = chk.length ? '<h3 class="sec">Bir kontrol et <span class="cnt">' + chk.length + '</span></h3><p class="hint">Bu sorulara uygulama sana sormadan karar verdi ama kanıt zayıftı. Dokunup fotoğrafa bak, yanlışsa düzelt.</p>' +
    chk.map(q => '<button class="wrow" data-a="openQ" data-id="' + e.id + '" data-t="' + q.t + '" data-no="' + q.no + '"><span class="no">' + q.no + '</span><span class="wb"><span class="wl"><span class="pill ' + q.st + '">' + SN[q.st] + '</span><span>' + DNAME[q.d] + '</span></span><span class="hint">' + esc(q.chk) + '</span></span></button>').join('') : '';
  const groups = COLS[e.type].map(d => {
    const items = wrong.filter(q => q.d === d);
    if (!items.length) return '';
    return '<div class="group"><div class="gh">' + DNAME[d] + ' · ' + items.length + '</div>' + items.map(q =>
      '<button class="wrow" data-a="openQ" data-id="' + e.id + '" data-t="' + q.t + '" data-no="' + q.no + '"><span class="no">' + q.no + '</span><span class="wb">' +
      '<span class="wl"><span class="pill ' + q.st + '">' + SN[q.st] + '</span><span>Senin: <b>' + (q.user || '–') + '</b></span><span>Doğru: <b>' + (q.correct || '?') + '</b></span></span>' +
      '<span class="tags">' + (q.topics.length ? q.topics.map(t => '<span class="tag">' + esc(leaf(t)) + '</span>').join('') : '<span class="hint">Konu seçilmedi</span>') + '</span></span></button>').join('') + '</div>';
  }).join('');
  const agg = {};
  wrong.forEach(q => q.topics.forEach(t => { const k = q.d + '|' + t; agg[k] = agg[k] || { d: q.d, t, n: 0 }; agg[k].n++; }));
  const al = Object.keys(agg).map(k => agg[k]).sort((a, b) => b.n - a.n || leaf(a.t).localeCompare(leaf(b.t), 'tr'));
  const body = '<div class="ec-meta"><span class="tchip ' + e.type + '">' + e.type + '</span>' + fdate(e.date) + ' · ' + e.photos.length + ' fotoğraf</div>' +
    (unread ? '<div class="warn"><b>' + unread + ' soru okunmadı.</b> Gözden geçir ekranından elle girebilir ya da üstteki menüden fotoğraf ekleyebilirsin. Net, okunan sorulara göre hesaplandı.</div>' : '') +
    '<h3 class="sec">Ders netleri</h3>' + resultTable(e) +
    '<button class="btn ghost wide" data-a="toReview" data-id="' + e.id + '">Okunan cevapları gözden geçir</button>' + chkHtml +
    '<h3 class="sec">Yanlış ve boş sorular <span class="cnt">' + wrong.length + '</span></h3>' + (groups || '<p class="hint">Yanlış ya da boş soru yok.</p>') +
    '<h3 class="sec">Bu denemede çalışman gereken konular</h3>' +
    (al.length ? '<div class="card" style="padding:4px 14px"><ul class="agg" style="list-style:none;margin:0;padding:0">' + al.map(a => '<li><span>' + esc(leaf(a.t)) + ' <small>· ' + DNAME[a.d] + '</small></span><span>' + a.n + ' soru</span></li>').join('') + '</ul></div>' : '<p class="hint">Konu etiketi yok.</p>');
  return { title: e.name, body, menu: true };
};

SC.review = cur => {
  const e = exById(cur.id);
  if (!e) return { title: 'Gözden geçir', body: '' };
  const all = an.allQuestions(e);
  let body = '<p class="hint">Fotoğraflardan okunanlar bunlar. Yanlış okunan varsa dokunup düzelt; değişiklik anında kaydedilir.</p>';
  STRUCT[e.type].filter(t => e.order.indexOf(t.id) >= 0).forEach(t => {
    body += '<div class="rv"><div class="rvh">' + t.name + '</div>';
    all.filter(q => q.t === t.id).forEach(q => {
      body += '<button class="rvr" data-a="qEdit" data-id="' + e.id + '" data-t="' + q.t + '" data-no="' + q.no + '"><span class="rn">' + q.no + '</span><span><span class="pill ' + q.st + '">' + SN[q.st] + '</span></span>' +
        '<span><span class="k">Senin </span>' + (q.user || '–') + '</span><span><span class="k">Doğru </span>' + (q.correct || '?') + '</span><span class="dn">' + DNAME[q.d] + '</span></button>';
    });
    body += '</div>';
  });
  return { title: 'Gözden geçir', body, nonav: true };
};

function findQ(e, t, no) { return an.allQuestions(e).filter(q => q.t === t && q.no === no)[0]; }

SC.question = cur => {
  const e = exById(cur.id);
  if (!e) return { title: 'Soru', body: '' };
  const q = findQ(e, cur.t, cur.no);
  if (!q) return { title: 'Soru', body: '' };
  const body = (q.page != null ? '<div class="cropcap">Fotoğraftan kırpılan soru</div><div class="page">' + photoImg(e.photos[q.page], q.box, 'fullimg') + '</div>' : '<p class="hint">Bu sorunun fotoğrafı yok.</p>') +
    '<div class="tblwrap"><table class="rt"><tbody>' +
    '<tr><th scope="row">Ders</th><td>' + DNAME[q.d] + '</td></tr><tr><th scope="row">Soru</th><td>' + q.no + '</td></tr>' +
    '<tr><th scope="row">Durum</th><td><span class="pill ' + q.st + '">' + SN[q.st] + '</span></td></tr>' +
    '<tr><th scope="row">Senin şıkkın</th><td>' + (q.user || '–') + '</td></tr><tr><th scope="row">Doğru şık</th><td>' + (q.correct || '?') + '</td></tr></tbody></table></div>' +
    (q.st === 'Y' || q.st === 'B' ? '<div class="fld"><span class="lbl">Bu soru için çalışman gereken konular</span><div class="tags">' + (q.topics.map(t => '<span class="tag">' + esc(leaf(t)) + '</span>').join('') || '<span class="hint">Konu seçilmedi</span>') + '</div></div>' : '') +
    '<div class="actions"><button class="btn" data-a="qEdit" data-id="' + e.id + '" data-t="' + q.t + '" data-no="' + q.no + '">Düzenle</button></div>';
  return { title: qLabel(q), body, nonav: true };
};

/* ---------- Kıyaslama ---------- */
function chartSVG(list, type) {
  const W = 330, H = 210, pl = 32, pr = 16, pt = 22, pb = 58, vals = list.map(an.tnet), step = type === 'TYT' ? 20 : 10;
  const mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals.concat([0]));
  let max = Math.ceil(mx / step) * step; if (max - mx < step * .35) max += step;
  const min = Math.floor(mn / step) * step;
  const x = i => list.length === 1 ? (pl + (W - pl - pr) / 2) : pl + i * (W - pl - pr) / (list.length - 1);
  const y = v => pt + (max - v) / (max - min) * (H - pt - pb);
  let g = '';
  for (let v = min; v <= max; v += step) g += '<line class="gl" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="ax" x="' + (pl - 6) + '" y="' + (y(v) + 3.5) + '" text-anchor="end">' + v + '</text>';
  const pts = list.map((e, i) => x(i).toFixed(1) + ',' + y(vals[i]).toFixed(1));
  const area = 'M' + x(0) + ',' + y(min) + ' L' + pts.join(' L') + ' L' + x(list.length - 1) + ',' + y(min) + ' Z';
  const marks = list.map((e, i) => {
    const nm = e.name.length > 13 ? e.name.slice(0, 12) + '…' : e.name;
    return '<text class="vl" x="' + x(i) + '" y="' + (y(vals[i]) - 10) + '">' + fnet(vals[i]) + '</text>' +
      '<circle class="pt" cx="' + x(i) + '" cy="' + y(vals[i]) + '" r="5"/>' +
      '<circle class="hit" cx="' + x(i) + '" cy="' + y(vals[i]) + '" r="16" data-a="openRes" data-id="' + e.id + '"><title>' + esc(e.name) + '</title></circle>' +
      '<text class="xl" transform="translate(' + (x(i) + 3) + ',' + (H - pb + 14) + ') rotate(-32)" text-anchor="end">' + esc(nm) + '</text>';
  }).join('');
  return '<div class="card chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + type + ' toplam net grafiği">' + g + '<path class="ar" d="' + area + '"/><polyline class="ln" points="' + pts.join(' ') + '"/>' + marks + '</svg>' +
    '<p class="hint">Toplam net. Bir noktaya dokununca o denemenin sonucu açılır.</p></div>';
}
function cmpTable(list, type) {
  const cols = COLS[type];
  let h = '<div class="tblwrap"><table class="ct"><thead><tr><th class="stk" rowspan="2">Deneme</th>' +
    cols.map(c => '<th colspan="4">' + type + ' ' + DNAME[c] + (c === 'mat' ? ' (1–30)' : c === 'geo' ? ' (31–40)' : '') + '</th>').join('') + '<th rowspan="2" style="border-left:1px solid var(--line)">Toplam net</th></tr><tr>' +
    cols.map(() => '<th>D</th><th>Y</th><th>B</th><th>Net</th>').join('') + '</tr></thead><tbody>';
  list.slice().reverse().sort(byDateDesc).forEach(e => {
    h += '<tr><td class="stk"><button class="rowbtn" data-a="openRes" data-id="' + e.id + '"><span>' + esc(e.name) + '</span><small>' + fdate(e.date) + '</small></button></td>';
    cols.forEach(c => { const s = an.stat(an.qsOf(e, [c])); h += '<td>' + s.D + '</td><td>' + s.Y + '</td><td>' + s.B + '</td><td class="n">' + fnet(s.net) + '</td>'; });
    h += '<td class="tot">' + fnet(an.tnet(e)) + '</td></tr>';
  });
  return h + '</tbody></table></div>';
}
SC.compare = () => {
  const type = S.cmpType, list = doneOf(type).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  let body = '<div class="seg"><button class="' + (type === 'TYT' ? 'on' : '') + '" data-a="cmpType" data-v="TYT">TYT</button><button class="' + (type === 'AYT' ? 'on' : '') + '" data-a="cmpType" data-v="AYT">AYT</button></div>';
  if (!list.length) body += '<p class="empty">Henüz analizi biten ' + type + ' denemesi yok.</p>';
  else {
    body += '<h3 class="sec">Toplam net gelişimi</h3>';
    body += list.length >= 3 ? chartSVG(list, type) : '<div class="card"><b>Grafik 3. denemeden sonra açılır</b><p class="hint">Şu an ' + list.length + ' ' + type + ' denemen var.</p></div>';
    body += '<h3 class="sec">Tüm denemeler</h3>' + cmpTable(list, type) + '<p class="hint">En yeni tarihli deneme üstte. Tablo yana kayar. Deneme adına dokununca sonucu açılır.</p>';
  }
  return { title: 'Kıyaslama', body, nav: 'compare' };
};

function weak(type) {
  const m = {};
  doneOf(type).forEach(e => e.questions.forEach(q => {
    if (q.st !== 'Y' && q.st !== 'B') return;
    q.topics.forEach(t => {
      const k = q.d + '|' + t;
      const o = m[k] || (m[k] = { k, d: q.d, name: t, y: 0, b: 0, ey: {}, eb: {}, occ: [] });
      if (q.st === 'Y') { o.y++; o.ey[e.id] = 1; } else { o.b++; o.eb[e.id] = 1; }
      o.occ.push({ id: e.id, t: q.t, no: q.no });
    });
  }));
  return Object.keys(m).map(k => { const o = m[k]; o.ny = Object.keys(o.ey).length; o.nb = Object.keys(o.eb).length; return o; })
    .sort((a, b) => (b.y + b.b) - (a.y + a.b) || leaf(a.name).localeCompare(leaf(b.name), 'tr'));
}
SC.topics = () => {
  const type = S.topType, w = weak(type);
  let body = '<div class="seg"><button class="' + (type === 'TYT' ? 'on' : '') + '" data-a="topType" data-v="TYT">TYT</button><button class="' + (type === 'AYT' ? 'on' : '') + '" data-a="topType" data-v="AYT">AYT</button></div>' +
    '<p class="hint">Tüm ' + type + ' denemelerindeki yanlış ve boşlara göre, en çoktan aza.</p>';
  body += w.length ? w.map((o, i) => {
    let notes = '';
    if (o.ny >= 3) notes += '<span class="note y">' + o.ny + ' denemedir yanlış yapıyorsun</span>';
    if (o.nb >= 3) notes += '<span class="note b">' + o.nb + ' denemedir boş bırakıyorsun</span>';
    return '<button class="wk" data-a="openTopic" data-k="' + esc(o.k) + '"><span class="rk">' + (i + 1) + '</span><span class="wb"><span class="nm">' + esc(leaf(o.name)) + '</span>' +
      '<span class="cn"><span>' + DNAME[o.d] + '</span><span class="y">' + o.y + ' yanlış</span><span class="b">' + o.b + ' boş</span></span>' + notes + '</span></button>';
  }).join('') : '<p class="empty">Henüz analizi biten ' + type + ' denemesi yok.</p>';
  if (w.length) body += '<p class="hint">“3 denemedir” notu, bir konu en az 3 farklı denemede yanlış ya da boş çıkınca görünür.</p>';
  return { title: 'Eksik Konular', body, nav: 'topics' };
};
SC.topic = cur => {
  const o = weak(cur.type).filter(x => x.k === cur.k)[0];
  if (!o) return { title: 'Konu', body: '<p class="empty">Bu konuda yanlış ya da boş kalmadı.</p>', nonav: true };
  const rows = o.occ.map(x => ({ e: exById(x.id), x })).filter(r => r.e).sort((a, b) => byDateDesc(a.e, b.e)).map(r => {
    const q = r.e.questions.filter(z => z.t === r.x.t && z.no === r.x.no)[0];
    return '<button class="wrow" data-a="openQ" data-id="' + r.e.id + '" data-t="' + q.t + '" data-no="' + q.no + '"><span class="no">' + q.no + '</span><span class="wb"><span style="font-weight:600">' + esc(r.e.name) + '</span>' +
      '<span class="wl"><span>' + fdate(r.e.date) + '</span><span>' + DNAME[q.d] + '</span><span class="pill ' + q.st + '">' + SN[q.st] + '</span></span></span></button>';
  }).join('');
  return { title: leaf(o.name), body: '<p class="hint">' + DNAME[o.d] + ' · ' + o.y + ' yanlış, ' + o.b + ' boş</p>' + rows, nonav: true };
};

/* ---------- Ayarlar ---------- */
SC.settings = () => {
  const m = MODELS.filter(x => x.id === S.settings.model)[0];
  const body = '<div class="list">' +
    '<button class="li" data-a="goS" data-v="topiclist"><span class="lt2"><b>Konu listesi</b><small>TYT ve AYT konularını ekle, sil, adını değiştir</small></span>' + IC.chev + '</button>' +
    '<button class="li" data-a="goS" data-v="help"><span class="lt2"><b>Yardım: işaretler</b><small>Hangi renk ve işaret ne anlama geliyor</small></span>' + IC.chev + '</button>' +
    '<button class="li" data-a="goS" data-v="ai"><span class="lt2"><b>Yapay zekâ</b><small>' + (S.settings.apiKey ? 'Anahtar girildi' : 'Anahtar girilmedi') + ' · ' + (m ? m.name : S.settings.model) + '</small></span>' + IC.chev + '</button>' +
    '</div><p class="hint">Veriler ve fotoğraflar sadece bu telefonda durur. Yedek ya da dışa aktarma yok. Uygulamayı silersen hepsi gider.</p>' +
    '<p class="hint">Sürüm ' + esc(S.ver || '') + '</p>';
  return { title: 'Ayarlar', body, nav: 'settings' };
};

SC.ai = () => {
  const k = S.settings.apiKey;
  const body = '<p class="lead">Anahtarı bir kez gir. Sadece bu telefonda saklanır ve yalnızca analiz sırasında yapay zekâ servisine (Anthropic) gönderilir.</p>' +
    '<div class="fld"><label for="kInp">API anahtarı</label><input class="inp" id="kInp" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + (k ? 'Kayıtlı: ••••' + esc(k.slice(-4)) : 'Anahtarı buraya yapıştır') + '"></div>' +
    '<div class="actions"><button class="btn primary" data-a="keySave">Kaydet</button><button class="btn" data-a="keyTest">Anahtarı dene</button>' + (k ? '<button class="btn danger" data-a="keyDel">Anahtarı sil</button>' : '') + '</div>' +
    '<div class="fld"><span class="lbl">Model</span><div class="list">' + MODELS.map(m => '<button class="li" data-a="model" data-v="' + m.id + '"><span class="lt2"><b>' + m.name + (S.settings.model === m.id ? ' ✓' : '') + '</b><small>' + m.note + '</small></span></button>').join('') + '</div></div>' +
    '<p class="hint">Maliyetler kabaca tahmindir. Gerçek harcamayı Anthropic hesabından görürsün.</p>';
  return { title: 'Yapay zekâ', body, nonav: true };
};

SC.topiclist = () => {
  const type = S.tlType, cols = COLS[type];
  if (cols.indexOf(S.tlDers) < 0) S.tlDers = cols[0];
  const list = S.settings.topics[type][S.tlDers];
  const body = '<div class="seg"><button class="' + (type === 'TYT' ? 'on' : '') + '" data-a="tlType" data-v="TYT">TYT</button><button class="' + (type === 'AYT' ? 'on' : '') + '" data-a="tlType" data-v="AYT">AYT</button></div>' +
    '<div class="chips">' + cols.map(c => '<button class="chip' + (S.tlDers === c ? ' on' : '') + '" data-a="tlDers" data-v="' + c + '">' + DNAME[c] + '</button>').join('') + '</div>' +
    '<p class="hint">Bu liste benim bilgimle yazılmış taslaktır, resmî müfredattan alınmadı. Eksik ya da yanlış olanı düzelt. Alt başlık için “Üst › Alt” yazabilirsin; listelerde sadece son kısım görünür. Sildiğin ya da adını değiştirdiğin konu eski denemelerde eski haliyle kalır, sonraki denemelerde yeni hali kullanılır.</p>' +
    '<div class="fld">' + list.map((t, i) => '<div class="tl"><input class="inp" aria-label="Konu adı" data-ch="tlRename" data-i="' + i + '" value="' + esc(t) + '"><button class="btn sm danger" data-a="tlDel" data-i="' + i + '">Sil</button></div>').join('') + '</div>' +
    '<div class="tl"><input class="inp" id="tlNew" placeholder="Yeni konu adı" autocomplete="off"><button class="btn sm primary" data-a="tlAdd">Ekle</button></div>' +
    '<div class="actions"><button class="btn ghost" data-a="tlReset">Bu dersin listesini ilk haline döndür</button></div>';
  return { title: 'Konu listesi', body, nonav: true };
};

SC.help = () => {
  const body = '<p class="lead">Denemeyi kontrol ederken bu işaretleri kullan. Uygulama renge değil şekle bakar. Emin olamazsa tahmin etmez, sana sorar.</p><div class="legend">' +
    '<div class="card lg"><h4><span class="sw" style="background:#e9539a"></span>Doğru soru</h4><ul><li>Seçtiğin şıkkı kurşun kalemle (gri) <b>yuvarlak içine</b> al.</li><li>Soruya <b>tik (V)</b> at.</li><li>Elediğin şıkların üstünü çizebilirsin, uygulama bunları seçim saymaz.</li></ul>' + qImg({ no: 7, st: 'D', user: 'C', correct: 'C' }) + '</div>' +
    '<div class="card lg"><h4><span class="sw" style="background:#9aa3b2"></span>Yanlış soru</h4><ul><li>Seçtiğin şıkkı kurşun kalemle (gri) yuvarlak içine al.</li><li>Doğru şıkkı <b>gri dışında bir renkle</b> (ör. kırmızı) yuvarlak içine al.</li><li>Tik atma. Tik yoksa, gri şıktan başka renkli bir şık yuvarlaksa soru yanlış sayılır.</li></ul>' + qImg({ no: 8, st: 'Y', user: 'B', correct: 'E' }) + '</div>' +
    '<div class="card lg"><h4><span class="sw" style="background:#2d63d8"></span>Boş soru</h4><ul><li><b>Hiçbir şık gri (kurşun kalem) yuvarlak içinde değilse soru boştur.</b> Tik, numara dairesi, çizgi ya da kırmızı işaret olsa bile.</li><li>İstersen doğru şıkkı renkli kalemle yuvarlak içine al.</li><li>Soru numarasının etrafındaki daire ve el yazısı notlar okunmaz.</li></ul>' + qImg({ no: 9, st: 'B', user: null, correct: 'D' }) + '</div>' +
    '<div class="card"><h4>Uygulama sana sorar</h4><ul class="hint"><li>Tik var ama kırmızı bir işaret de varsa.</li><li>Birden fazla şık yuvarlaksa.</li><li>Bir şık yuvarlak ama tik de, kırmızı doğru şık da yoksa.</li><li>İşaret okunamazsa.</li></ul><p class="hint">Hatırlamıyorsan şık seçerken <b>Bilmiyorum</b> diyebilirsin, soru yine de sayılır. Sosyal Bilimler 21-25 (alternatif sorular) hiçbir şeye sayılmaz.</p></div></div>';
  return { title: 'Yardım: işaretler', body, nonav: true };
};

SC.editExam = cur => {
  const e = exById(cur.id);
  const dup = S.exams.filter(x => x.id !== e.id && x.type === e.type && x.date === e.date).length;
  const body = '<div class="fld"><label for="eName">Deneme adı</label><input class="inp" id="eName" data-in="eName" data-id="' + e.id + '" value="' + esc(e.name) + '" autocomplete="off"></div>' +
    '<div class="fld"><label for="eDate">Tarih</label><input class="inp" type="date" id="eDate" data-ch="eDate" data-id="' + e.id + '" value="' + esc(e.date) + '"></div>' +
    (dup ? '<div class="warn">Bu tarihte başka bir ' + e.type + ' denemen var. Yine de kaydedebilirsin.</div>' : '') +
    '<div class="fld"><span class="lbl">Deneme türü</span><div class="seg"><button class="' + (e.type === 'TYT' ? 'on' : '') + '" disabled>TYT</button><button class="' + (e.type === 'AYT' ? 'on' : '') + '" disabled>AYT Sayısal</button></div><p class="hint">Tür değiştirilemez. Yanlış seçtiysen denemeyi silip yeniden ekle.</p></div>' +
    '<p class="hint">Değişiklikler anında kaydedilir.</p>';
  return { title: 'Denemeyi düzenle', body, nonav: true };
};

/* ---------- Alt paneller ve diyaloglar ---------- */
function sheetHTML() {
  const sh = S.sheet;
  if (!sh) return '';
  let inner = '';
  if (sh.kind === 'menu') {
    inner = '<div class="sh-h"><b>' + esc(exById(sh.id).name) + '</b><button class="ib" data-a="closeSheet" aria-label="Kapat">' + IC.close + '</button></div><div class="list">' +
      '<button class="li" data-a="menuEdit"><span class="lt2"><b>Adı ve tarihi düzenle</b></span></button>' +
      '<button class="li" data-a="menuAdd"><span class="lt2"><b>Fotoğraf ekle</b><small>Eksik kalan sayfaları ekle</small></span></button>' +
      '<button class="li" data-a="menuDel"><span class="lt2"><b style="color:var(--red)">Denemeyi sil</b></span></button></div>';
  } else if (sh.kind === 'delmenu') {
    inner = '<div class="sh-h"><b>' + esc(exById(sh.id).name) + '</b><button class="ib" data-a="closeSheet" aria-label="Kapat">' + IC.close + '</button></div><div class="list">' +
      '<button class="li" data-a="menuDel"><span class="lt2"><b style="color:var(--red)">Denemeyi sil</b><small>Deneme ve fotoğrafları silinir</small></span></button></div>';
  } else if (sh.kind === 'draftmenu') {
    inner = '<div class="sh-h"><b>Taslak</b><button class="ib" data-a="closeSheet" aria-label="Kapat">' + IC.close + '</button></div><div class="list">' +
      '<button class="li" data-a="draftDel"><span class="lt2"><b style="color:var(--red)">Taslağı sil</b><small>Taslak ve eklenen fotoğraflar silinir</small></span></button></div>';
  } else if (sh.kind === 'qedit') {
    const e = exById(sh.id), q = findQ(e, sh.t, sh.no), dr = sh.draft;
    const letters = (v, act) => '<div class="letters">' + L.map(l => '<button class="lt' + (v === l ? ' on' : '') + '" data-a="' + act + '" data-v="' + l + '">' + l + '</button>').join('') + '<button class="lt wide' + (v === '?' ? ' on' : '') + '" data-a="' + act + '" data-v="?">Bilmiyorum</button></div>';
    const st = dr.st;
    let ok = false;
    if (st === 'D') ok = !!dr.user;
    else if (st === 'Y') ok = !!(dr.user && dr.correct && (dr.user === '?' || dr.correct === '?' || dr.user !== dr.correct));
    else if (st === 'B') ok = true;
    inner = '<div class="sh-h"><b>' + qLabel(q) + '</b><button class="ib" data-a="closeSheet" aria-label="Kapat">' + IC.close + '</button></div>' +
      '<div class="fld"><span class="lbl">Durum</span><div class="seg3">' + ['D', 'Y', 'B'].map(x => '<button class="sbtn ' + x + (st === x ? ' on' : '') + '" data-a="qSt" data-v="' + x + '">' + SN[x] + '</button>').join('') + '</div></div>' +
      (st && st !== 'B' ? '<div class="fld"><span class="lbl">Senin şıkkın</span>' + letters(dr.user, 'qUser') + '</div>' : '') +
      (st === 'D' ? '<p class="hint">Doğru soruda senin şıkkın doğru şık sayılır.</p>' : (st ? '<div class="fld"><span class="lbl">Doğru şık</span>' + letters(dr.correct, 'qCorr') + '</div>' : '')) +
      (st === 'Y' && dr.user && dr.user !== '?' && dr.user === dr.correct ? '<div class="warn">Yanlış soruda senin şıkkın ile doğru şık aynı olamaz.</div>' : '') +
      (st === 'Y' || st === 'B' ? '<div class="fld"><span class="lbl">Konular</span><div class="tags">' + dr.topics.map(t => '<span class="tag">' + esc(leaf(t)) + '<button data-a="qTopDel" data-v="' + esc(t) + '" aria-label="Kaldır">×</button></span>').join('') + '</div>' +
        (dr.topics.length ? '' : '<div class="warn">Bu soru için konu listesinden konu seç.</div>') + '<button class="btn sm" data-a="openPicker">+ Konu seç</button></div>' : '') +
      '<div class="actions"><button class="btn primary" data-a="qSave" ' + (ok ? '' : 'disabled') + '>Kaydet</button><button class="btn ghost" data-a="closeSheet">Vazgeç</button></div>' +
      '<p class="hint">Değişiklikler sadece Kaydet\'e basınca kaydedilir.</p>';
  } else if (sh.kind === 'picker') {
    const e = exById(sh.id), q = findQ(e, sh.t, sh.no), dr = sh.draft;
    const pool = S.settings.topics[e.type][q.d] || [];
    const extra = dr.topics.filter(t => pool.indexOf(t) < 0);
    let last = null, rows = '';
    const row = t => {
      const g = t.indexOf(' › ') > 0 ? t.split(' › ')[0] : '';
      let h = '';
      if (g !== last) { if (g) h = '<div class="gh" style="padding:10px 14px 0">' + esc(g) + '</div>'; last = g; }
      return h + '<label class="li" data-name="' + esc(leaf(t).toLocaleLowerCase('tr')) + '"><input type="checkbox" data-ch="pickToggle" data-v="' + esc(t) + '" ' + (dr.topics.indexOf(t) >= 0 ? 'checked' : '') + '><span class="lt2">' + esc(leaf(t)) + '</span></label>';
    };
    if (extra.length) rows += '<div class="gh" style="padding:10px 14px 0">Listeden silinmiş konular</div>' + extra.map(t => '<label class="li"><input type="checkbox" data-ch="pickToggle" data-v="' + esc(t) + '" checked><span class="lt2">' + esc(leaf(t)) + '</span></label>').join('');
    rows += pool.map(row).join('');
    inner = '<div class="sh-h"><b>' + DNAME[q.d] + ' konuları</b><button class="btn sm primary" data-a="pickDone">Bitti</button></div>' +
      '<input class="inp" data-in="pickSearch" placeholder="Konu ara" autocomplete="off"><div class="list" id="pickList">' + rows + '</div>';
  }
  return '<div class="scrim" data-a="closeSheet"></div><div class="sheet" role="dialog"><div class="grab"></div>' + inner + '</div>';
}

function dialogHTML() {
  const d = S.dialog;
  if (!d) return '';
  return '<div class="scrim"></div><div class="dialog" role="alertdialog"><h3>' + d.title + '</h3><p>' + d.text + '</p><div class="row">' +
    (d.cancel === false ? '' : '<button class="btn ghost sm" data-a="dlgNo">' + (d.cancelText || 'Vazgeç') + '</button>') +
    '<button class="btn sm ' + (d.danger ? 'danger' : 'primary') + '" data-a="dlgOk">' + d.ok + '</button></div></div>';
}

/* ---------- Çizim ---------- */
let lastKey = '';
function render() {
  const cur = top();
  let scr;
  try { scr = SC[cur.s](cur); }
  catch (err) { console.error(err); scr = { title: 'Hata', body: '<div class="warn">Bir hata oluştu: ' + esc(err && err.message) + '</div><div class="actions"><button class="btn" data-a="toList">Denemelere dön</button></div>', nonav: true }; }
  const app = document.getElementById('app');
  const c = document.getElementById('content');
  const key = JSON.stringify(cur) + '|' + S.fxKey;
  const keep = (key === lastKey && c) ? c.scrollTop : 0;
  lastKey = key;
  const navItems = [['list', 'Denemeler', IC.list], ['compare', 'Kıyaslama', IC.chart], ['topics', 'Eksik Konular', IC.topic], ['settings', 'Ayarlar', IC.gear]];
  app.innerHTML =
    '<header class="abar">' + (S.stack.length > 1 ? '<button class="ib" data-a="back" aria-label="Geri">' + IC.back + '</button>' : '') +
    '<h1>' + esc(scr.title) + '</h1>' + (scr.menu ? '<button class="ib" data-a="menu" aria-label="Menü">' + IC.more + '</button>' : '') + '</header>' +
    '<main class="content' + (scr.nav ? '' : ' nonav') + '" id="content">' + scr.body + '</main>' +
    (scr.nav ? '<nav class="bnav">' + navItems.map(n => '<button class="' + (scr.nav === n[0] ? 'on' : '') + '" data-a="tab" data-v="' + n[0] + '"><span class="ic">' + n[2] + '</span>' + n[1] + '</button>').join('') + '</nav>' : '') +
    (scr.fab ? '<button class="fab" data-a="newExam" aria-label="Yeni deneme">' + IC.plus + '</button>' : '') +
    '<div id="ov"></div>';
  document.getElementById('content').scrollTop = keep;
  renderOverlays();
  hydrate();
}
function renderOverlays() {
  const ov = document.getElementById('ov');
  if (!ov) return;
  ov.innerHTML = sheetHTML() + dialogHTML() + (S.toast ? '<div class="toast" role="status">' + esc(S.toast) + '</div>' : '');
}
function go(s, extra) { const o = { s }; if (extra) Object.assign(o, extra); S.stack.push(o); S.sheet = null; render(); }

/* ---------- Taslak ---------- */
async function saveDraft() {
  const F = S.form;
  if (!F) return;
  if (!F.name && !F.date && !F.photos.length && !F.draft) { S.form = null; return; }
  let e = exById(F.id);
  const fresh = an.newExam(F, F.photos);
  if (!e) { e = fresh; S.exams.push(e); }
  else Object.assign(e, { type: F.type, name: F.name || 'Adsız deneme', date: F.date, order: F.order.slice(), photos: F.photos.slice(), pageStatus: F.photos.map(() => 'pending') });
  e.name = F.name || 'Adsız deneme';
  e.state = 'draft';
  await an.persist(e);
  S.form = null;
  toast('Taslak olarak kaydedildi.');
}

/* ---------- Analiz bağlantıları ---------- */
function updateProgressDom(e) {
  const p = pct(e);
  const set = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
  const b = document.getElementById('pgb-' + e.id); if (b) b.style.width = p + '%';
  set('pg-' + e.id, '%' + p);
  set('pgp-' + e.id, 'Sayfa ' + Math.min(e.photos.length, (e.cur || 0) + 1) + ' / ' + e.photos.length + ' okunuyor');
  set('pgl-' + e.id, '%' + p);
}
an.hooks.settings = () => S.settings;
an.hooks.onProgress = e => updateProgressDom(e);
an.hooks.onChange = () => { if (top().s === 'list') render(); };
an.hooks.onFix = e => {
  const cur = top();
  if (cur.s === 'progress' && cur.id === e.id) { S.stack.push({ s: 'fix', id: e.id }); render(); }
  else {
    S.dialog = { title: 'Düzeltme gerekiyor', text: esc(e.name) + ': bir yerde emin olamadım, senin bakman gerekiyor.', ok: 'Düzelt', cancelText: 'Sonra', onOk: () => go('fix', { id: e.id }) };
    render();
  }
};
an.hooks.onPause = e => {
  const cur = top();
  if (cur.s === 'progress' && cur.id === e.id) render();
  else { S.dialog = { title: 'Analiz durdu', text: esc(e.error || ''), ok: 'Tamam', cancel: false, onOk: () => render() }; render(); }
};
an.hooks.onDone = e => {
  const cur = top();
  if (cur.s === 'progress' && cur.id === e.id) { S.stack[S.stack.length - 1] = { s: 'result', id: e.id }; render(); toast('Analiz bitti.'); }
  else { render(); toast(e.name + ' analizi bitti.'); }
};

/* ---------- Eylemler ---------- */
const A = {};
const $ = id => document.getElementById(id);

A.back = async () => {
  const cur = top();
  if (cur.s === 'new') await saveDraft();
  if (cur.s === 'photos' && cur.mode === 'add') S.addForm = null;
  if (S.stack.length > 1) S.stack.pop();
  S.sheet = null; render();
};
A.tab = d => { S.stack = [{ s: d.v }]; S.sheet = null; render(); };
A.goS = d => go(d.v);
A.filter = d => { S.filter = d.v; render(); };
A.toList = () => { S.stack = [{ s: 'list' }]; render(); };
A.newExam = () => { S.form = blankForm(S.filter); go('new'); };
A.openEx = d => {
  const e = exById(d.id);
  if (e.state === 'done') go('result', { id: e.id });
  else if (e.state === 'draft') { S.form = { id: e.id, type: e.type, name: e.name === 'Adsız deneme' ? '' : e.name, date: e.date, order: e.order.slice(), photos: e.photos.slice(), draft: true }; go('new'); }
  else if (e.state === 'fix') go('fix', { id: e.id });
  else go('progress', { id: e.id });
};
A.fType = d => { if (S.form.photos.length) return; S.form.type = d.v; S.form.order = STRUCT[d.v].map(t => t.id); render(); };
A.mv = d => { const i = +d.i, j = i + (+d.v), o = S.form.order, t = o[i]; o[i] = o[j]; o[j] = t; render(); };
A.toPhotos = () => go('photos');
A.pick = () => { S.replace = null; $('fileMany').click(); };
A.delPh = async d => {
  const F = top().mode === 'add' ? S.addForm : S.form;
  const id = F.photos[+d.i];
  F.photos.splice(+d.i, 1);
  try { await store.delPhoto(id); } catch (e) { /* önemsiz */ }
  render();
};
A.repPh = d => { S.replace = { kind: 'photo', i: +d.i }; $('fileOne').click(); };
A.addTest = d => { S.addTest = d.v; render(); };

A.startAn = async () => {
  const F = S.form;
  if (!F.date) { S.dialog = { title: 'Tarih gerekli', text: 'Analizi başlatmak için deneme tarihini gir. İstersen önce taslak olarak kaydedebilirsin.', ok: 'Tamam', cancel: false, onOk: () => { S.stack.pop(); render(); } }; renderOverlays(); return; }
  if (!S.settings.apiKey) { S.dialog = { title: 'Yapay zekâ anahtarı yok', text: 'Analiz için Ayarlar bölümünden yapay zekâ anahtarını girmen gerekir. Deneme taslak olarak kaydedilir.', ok: 'Ayarlara git', cancelText: 'Sonra', onOk: async () => { await saveDraft(); S.stack = [{ s: 'settings' }, { s: 'ai' }]; render(); } }; renderOverlays(); return; }
  if (!navigator.onLine) { S.dialog = { title: 'İnternet bağlantısı yok', text: 'Analiz başlatılmadı. Deneme taslak olarak kaydedildi. İnternete bağlanınca bu taslağı açıp analizi başlatabilirsin.', ok: 'Tamam', cancel: false, onOk: async () => { await saveDraft(); S.stack = [{ s: 'list' }]; render(); } }; renderOverlays(); return; }
  if (an.isRunning() || S.exams.some(x => x.id !== F.id && (x.state === 'analyzing' || x.state === 'fix'))) { S.dialog = { title: 'Başka bir deneme analiz ediliyor', text: 'Önce onu bitir ya da iptal et. Bu deneme taslak olarak kaydedildi.', ok: 'Tamam', cancel: false, onOk: async () => { await saveDraft(); S.stack = [{ s: 'list' }]; render(); } }; renderOverlays(); return; }
  const rec = an.newExam(F, F.photos);
  const i = S.exams.findIndex(x => x.id === F.id);
  if (i >= 0) S.exams[i] = rec; else S.exams.push(rec);
  S.form = null;
  S.stack = [{ s: 'list' }, { s: 'progress', id: rec.id }];
  render();
  an.runAnalysis(rec);
};
A.resumeAn = d => {
  const e = exById(d.id);
  if (!navigator.onLine) { S.dialog = { title: 'İnternet bağlantısı yok', text: 'Devam etmek için internete bağlan.', ok: 'Tamam', cancel: false, onOk: () => render() }; renderOverlays(); return; }
  if (!S.settings.apiKey) { toast('Önce Ayarlar bölümünden yapay zekâ anahtarını gir.'); return; }
  render(); an.runAnalysis(e);
};
A.cancelAn = d => {
  S.dialog = { title: 'Analiz iptal edilsin mi?', text: 'Okunan sayfalar kalır. Sonra Devam et ile kaldığın yerden sürdürebilirsin.', ok: 'İptal et', danger: true,
    onOk: () => { const e = exById(d.id); e.state = 'paused'; e.error = null; an.persist(e); S.stack = [{ s: 'list' }]; render(); toast('Analiz durdu. Okunanlar kaydedildi.'); } };
  renderOverlays();
};

/* düzeltme */
A.fxSt = d => { S.fx.st = d.v; if (d.v === 'B') S.fx.user = null; if (d.v === 'D') S.fx.correct = null; render(); };
A.fxUser = d => { S.fx.user = d.v; render(); };
A.fxCorr = d => { S.fx.correct = d.v; render(); };
A.fxFull = () => { S.fxFull = !S.fxFull; render(); };
async function fixNext(e) {
  const p = e.pending;
  p.issueIdx++;
  if (p.issueIdx >= p.issues.length) {
    an.finishPending(e);
    await an.persist(e);
    S.stack.pop();
    const c = top();
    if (!(c.s === 'progress' && c.id === e.id)) S.stack.push({ s: 'progress', id: e.id });
    render();
    an.runAnalysis(e);
  } else { await an.persist(e); render(); }
}
A.fxSave = async () => {
  const e = exById(top().id), p = e.pending, q = p.questions[p.issues[p.issueIdx].qi], s = S.fx;
  q.st = s.st; q.user = s.st === 'B' ? null : s.user; q.correct = s.st === 'D' ? s.user : s.correct;
  if ((q.st === 'Y' || q.st === 'B') && !q.topics.length && q.cand) q.topics = q.cand.slice();
  if (q.st === 'D') q.topics = [];
  await fixNext(e);
};
A.fxLater = async () => {
  const e = exById(top().id), p = e.pending, q = p.questions[p.issues[p.issueIdx].qi];
  q.st = 'U'; q.user = null; q.correct = null; q.topics = [];
  await fixNext(e);
};
A.fixPick = () => { S.replace = { kind: 'fix' }; $('fileOne').click(); };
A.fixCam = () => { S.replace = { kind: 'fix' }; $('fileCam').click(); };
A.cam = () => { S.replace = { kind: 'append' }; $('fileCam').click(); };
A.fixSkipPage = async () => {
  const e = exById(top().id);
  an.skipPage(e, e.pending ? e.pending.page : 0);
  await an.persist(e);
  S.stack.pop();
  const c = top();
  if (!(c.s === 'progress' && c.id === e.id)) S.stack.push({ s: 'progress', id: e.id });
  render(); an.runAnalysis(e);
};

/* sonuç ve gözden geçirme */
A.openRes = d => go('result', { id: d.id });
A.openQ = d => go('question', { id: d.id, t: d.t, no: +d.no });
A.toReview = d => go('review', { id: d.id });
A.menu = () => {
  const cur = top();
  if (cur.s === 'progress' || cur.s === 'fix') { S.sheet = { kind: 'delmenu', id: cur.id }; renderOverlays(); return; }
  if (cur.s === 'new' || cur.s === 'photos') { S.sheet = { kind: 'draftmenu', id: S.form.id }; renderOverlays(); return; }
  S.sheet = { kind: 'menu', id: cur.id }; renderOverlays();
};
A.draftDel = () => {
  const F = S.form;
  S.sheet = null;
  S.dialog = { title: 'Taslak silinsin mi?', text: '“' + esc(F.name || 'Adsız deneme') + '” taslağı ve eklediğin fotoğraflar silinir. Galerindeki orijinal fotoğraflar kalır. Bu geri alınamaz.', ok: 'Sil', danger: true,
    onOk: async () => {
      const id = F.id, e = exById(id);
      const all = new Set((e ? e.photos : []).concat(F.photos));
      S.form = null;
      for (const pid of all) { try { await store.delPhoto(pid); } catch (x) { /* önemsiz */ } }
      try { await store.delExamRec(id); } catch (x) { /* önemsiz */ }
      S.exams = S.exams.filter(x => x.id !== id);
      S.stack = [{ s: 'list' }]; render(); toast('Taslak silindi.');
    } };
  render();
};
A.closeSheet = () => {
  const sh = S.sheet;
  if (sh && sh.kind === 'picker') { sh.kind = 'qedit'; render(); return; }
  if (sh && sh.kind === 'qedit' && qDirty(sh)) {
    S.dialog = { title: 'Kaydedilmedi', text: 'Değişiklikler kaydedilmedi. Çıkarsan kaybolur.', ok: 'Çık', cancelText: 'Düzenlemeye dön', danger: true, onOk: () => { S.sheet = null; render(); } };
    renderOverlays(); return;
  }
  S.sheet = null; render();
};
A.menuEdit = () => { const id = S.sheet.id; S.sheet = null; go('editExam', { id }); };
A.menuAdd = () => { const id = S.sheet.id; S.sheet = null; S.addForm = { id, photos: [] }; S.addTest = null; go('photos', { mode: 'add', id }); };
A.menuDel = () => {
  const id = S.sheet.id, e = exById(id); S.sheet = null;
  if (an.isRunning() === id) { render(); toast('Analiz sürerken silinemez. Önce iptal et.'); return; }
  S.dialog = { title: 'Deneme silinsin mi?', text: '“' + esc(e.name) + '” ve uygulamadaki fotoğrafları silinir. Galerindeki orijinal fotoğraflar kalır. Bu geri alınamaz.', ok: 'Sil', danger: true,
    onOk: async () => {
      for (const pid of e.photos) { try { await store.delPhoto(pid); } catch (x) { /* önemsiz */ } }
      try { await store.delExamRec(id); } catch (x) { /* önemsiz */ }
      S.exams = S.exams.filter(x => x.id !== id);
      S.stack = [{ s: 'list' }]; render(); toast('Deneme silindi.');
    } };
  render();
};
A.addAnalyze = async () => {
  const F = S.addForm, e = exById(F.id);
  if (!S.settings.apiKey) { toast('Önce Ayarlar bölümünden yapay zekâ anahtarını gir.'); return; }
  if (!navigator.onLine) { toast('İnternet bağlantısı yok.'); return; }
  if (an.isRunning()) { toast('Başka bir analiz sürüyor.'); return; }
  an.addPhotoIds(e, F.photos, S.addTest);
  S.addForm = null;
  S.stack = [{ s: 'list' }, { s: 'progress', id: e.id }];
  render();
  an.runAnalysis(e);
};
A.dlgOk = () => { const d = S.dialog; S.dialog = null; if (d && d.onOk) d.onOk(); else renderOverlays(); };
A.dlgNo = () => { S.dialog = null; renderOverlays(); };

function curQ() {
  const sh = S.sheet, e = exById(sh.id), q = findQ(e, sh.t, sh.no);
  an.ensureStored(e, q);
  return { e, q };
}
function qDirty(sh) {
  const e = exById(sh.id), q = findQ(e, sh.t, sh.no), dr = sh.draft;
  return (q.st === 'U' ? null : q.st) !== dr.st || (q.user || null) !== (dr.user || null) || (q.correct || null) !== (dr.correct || null) ||
    JSON.stringify(q.topics) !== JSON.stringify(dr.topics);
}
A.qEdit = d => {
  const e = exById(d.id), q = findQ(e, d.t, +d.no);
  S.sheet = { kind: 'qedit', id: d.id, t: d.t, no: +d.no, draft: { st: q.st === 'U' ? null : q.st, user: q.user, correct: q.correct, topics: q.topics.slice() } };
  renderOverlays();
};
A.qSt = d => {
  const dr = S.sheet.draft;
  dr.st = d.v;
  if (d.v === 'D') { dr.correct = dr.user; dr.topics = []; }
  if (d.v === 'B') dr.user = null;
  if (d.v === 'Y' && dr.correct === dr.user && dr.user !== '?') dr.correct = null;
  renderOverlays();
};
A.qUser = d => { const dr = S.sheet.draft; dr.user = d.v; if (dr.st === 'D') dr.correct = d.v; renderOverlays(); };
A.qCorr = d => { S.sheet.draft.correct = d.v; renderOverlays(); };
A.qTopDel = d => { const dr = S.sheet.draft; dr.topics = dr.topics.filter(t => t !== d.v); renderOverlays(); };
A.qSave = async () => {
  const dr = S.sheet.draft;
  const { e, q } = curQ();
  q.st = dr.st;
  q.user = dr.st === 'B' ? null : dr.user;
  q.correct = dr.st === 'D' ? dr.user : dr.correct;
  q.topics = dr.st === 'D' ? [] : dr.topics.slice();
  delete q.chk;
  await an.persist(e);
  S.sheet = null; render(); toast('Kaydedildi');
};
A.openPicker = () => { S.sheet.kind = 'picker'; renderOverlays(); };
A.pickDone = () => { S.sheet.kind = 'qedit'; render(); };

/* kıyaslama, konular */
A.cmpType = d => { S.cmpType = d.v; render(); };
A.topType = d => { S.topType = d.v; render(); };
A.openTopic = d => go('topic', { type: S.topType, k: d.k });

/* ayarlar */
A.tlType = d => { S.tlType = d.v; render(); };
A.tlDers = d => { S.tlDers = d.v; render(); };
A.tlDel = d => { const l = S.settings.topics[S.tlType][S.tlDers], t = l[+d.i]; l.splice(+d.i, 1); store.saveSettings(S.settings); render(); toast('“' + leaf(t) + '” silindi. Eski denemeler değişmedi.'); };
A.tlAdd = () => { const v = $('tlNew').value.trim(); if (!v) return; S.settings.topics[S.tlType][S.tlDers].push(v); store.saveSettings(S.settings); render(); toast('Konu eklendi'); };
A.tlReset = () => { S.settings.topics[S.tlType][S.tlDers] = JSON.parse(JSON.stringify(TOPICS_DEFAULT[S.tlType][S.tlDers])); store.saveSettings(S.settings); render(); toast('Liste ilk haline döndü'); };
A.keySave = () => {
  const v = $('kInp').value.trim();
  if (!v) { toast('Anahtar boş olamaz.'); return; }
  S.settings.apiKey = v; store.saveSettings(S.settings);
  S.stack.pop(); render(); toast('Kaydedildi');
};
A.keyDel = () => { S.settings.apiKey = ''; store.saveSettings(S.settings); render(); toast('Anahtar silindi'); };
A.model = d => { S.settings.model = d.v; store.saveSettings(S.settings); render(); };
A.keyTest = async () => {
  const v = $('kInp').value.trim() || S.settings.apiKey;
  if (!v) { toast('Önce anahtarı yaz.'); return; }
  if (!navigator.onLine) { toast('İnternet bağlantısı yok.'); return; }
  toast('Deneniyor…');
  try {
    const r = await ping(v, S.settings.model);
    S.dialog = { title: 'Anahtar çalışıyor', text: 'Model yanıt verdi: “' + esc(r) + '”. Anahtarı kaydetmeyi unutma.', ok: 'Tamam', cancel: false }; renderOverlays();
  } catch (err) {
    const ex = explainError(err);
    S.dialog = { title: 'Çalışmadı', text: esc(ex.text), ok: 'Tamam', cancel: false }; renderOverlays();
  }
};

/* ---------- Girdi olayları ---------- */
const IN = {
  fName: v => { S.form.name = v; },
  eName: (v, el) => { const e = exById(el.dataset.id); e.name = v; an.persist(e); },
  pickSearch: v => {
    const s = v.toLocaleLowerCase('tr');
    document.querySelectorAll('#pickList [data-name]').forEach(li => { li.hidden = !!s && li.dataset.name.indexOf(s) < 0; });
  }
};
const CH = {
  fDate: v => { S.form.date = v; render(); },
  eDate: (v, el) => { const e = exById(el.dataset.id); e.date = v; an.persist(e); render(); toast('Kaydedildi'); },
  tlRename: (v, el) => { const l = S.settings.topics[S.tlType][S.tlDers], t = v.trim(); if (t) { l[+el.dataset.i] = t; store.saveSettings(S.settings); toast('Kaydedildi'); } else render(); },
  pickToggle: (v, el) => {
    const dr = S.sheet.draft, t = el.dataset.v;
    if (el.checked) { if (dr.topics.indexOf(t) < 0) dr.topics.push(t); } else dr.topics = dr.topics.filter(x => x !== t);
  }
};

async function storeFiles(list, examId) {
  const ids = [];
  for (const f of list) {
    const id = an.newId('p');
    await store.putPhoto(id, examId, f);
    ids.push(id);
  }
  return ids;
}

async function replaceFixPhoto(f) {
  const e = exById(top().id);
  await an.replacePhoto(e, e.pending.page, f);
  await an.persist(e);
  S.stack.pop();
  const c = top();
  if (!(c.s === 'progress' && c.id === e.id)) S.stack.push({ s: 'progress', id: e.id });
  render(); an.runAnalysis(e);
}

function bind() {
  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-a]');
    if (!t || t.disabled) return;
    const f = A[t.dataset.a];
    if (f) { ev.preventDefault(); f(t.dataset, t); }
  });
  document.addEventListener('input', ev => { const t = ev.target; if (t.dataset && t.dataset['in'] && IN[t.dataset['in']]) IN[t.dataset['in']](t.value, t); });
  document.addEventListener('change', ev => { const t = ev.target; if (t.dataset && t.dataset.ch && CH[t.dataset.ch]) CH[t.dataset.ch](t.value, t); });
  $('fileMany').addEventListener('change', async function () {
    const inp = this, list = Array.prototype.slice.call(inp.files || []);
    inp.value = '';
    if (!list.length) return;
    const add = top().mode === 'add';
    const F = add ? S.addForm : S.form;
    if (!F) return;
    const ids = await storeFiles(list, F.id);
    ids.forEach(id => F.photos.push(id));
    render();
  });
  $('fileOne').addEventListener('change', async function () {
    const inp = this, f = inp.files && inp.files[0], rep = S.replace;
    inp.value = ''; S.replace = null;
    if (!f || !rep) return;
    if (rep.kind === 'photo') {
      const add = top().mode === 'add';
      const F = add ? S.addForm : S.form;
      const [nid] = await storeFiles([f], F.id);
      const old = F.photos[rep.i];
      F.photos[rep.i] = nid;
      try { await store.delPhoto(old); } catch (e) { /* önemsiz */ }
      render();
    } else if (rep.kind === 'fix') await replaceFixPhoto(f);
  });
  $('fileCam').addEventListener('change', async function () {
    const inp = this, f = inp.files && inp.files[0], rep = S.replace;
    inp.value = ''; S.replace = null;
    if (!f || !rep) return;
    if (rep.kind === 'fix') { await replaceFixPhoto(f); return; }
    const add = top().mode === 'add';
    const F = add ? S.addForm : S.form;
    if (!F) return;
    const [nid] = await storeFiles([f], F.id);
    F.photos.push(nid);
    render();
  });
}

export async function start() {
  const app = $('app');
  try { await store.openDb(); }
  catch (err) { app.innerHTML = '<div class="content"><div class="warn">Depolama açılamadı: ' + esc(err && err.message) + '</div></div>'; return; }
  S.settings = store.loadSettings();
  S.exams = await store.allExams();
  an.resetInterrupted(S.exams);
  bind();
  render();
  store.persistRequest();
  try { const info = await App.getInfo(); S.ver = info.version + ' (derleme ' + info.build + ')'; } catch (e) { S.ver = ''; }
  try {
    App.addListener('backButton', () => {
      if (S.dialog) { A.dlgNo(); return; }
      if (S.sheet) { A.closeSheet(); return; }
      if (S.stack.length > 1) A.back(); else App.minimizeApp();
    });
  } catch (e) { /* tarayıcıda yok */ }
}

// Sınama için dışarıya açık
if (typeof window !== 'undefined') window.__DA = { S, A, an };
