// TV ve kumandanın ortak kodu. Eski TV tarayıcıları için sade JavaScript.
var CARK_MS = 5000, CARK_BEKLE = 1200, KELIME_MS = 4000, KELIME_N = 16, SISE_MS = 120000, YAKALA_MS = 60000, GIZLI_MIN = 90000, GIZLI_MAX = 180000, GERI_MS = 4000, KILIT_MS = 400;
var OYUNLAR = [
  ['perde', 'Perde Oyunu'], ['ciz', 'Çizdiğini Hatırla'], ['sise', 'Şişe Sıralamaca'], ['yakala', 'Attığını Yakala'],
  ['top', 'Tabağın Altındaki Renkli Top'], ['harf', 'Harfle Eşya Bul'], ['vur', 'Gözü Kapalı Vur'], ['oreo', 'Oreo Yemece']];
function oyunAdi(id) { for (var i = 0; i < OYUNLAR.length; i++) if (OYUNLAR[i][0] === id) return OYUNLAR[i][1]; return ''; }

// Telefon ve TV saatleri farklı olabilir, ikisi de sunucu saatine göre çalışır.
var saatFarki = 0;
function saatAyarla(sunucu, t0) { saatFarki = sunucu - (t0 + Date.now()) / 2; }
function simdi() { return Date.now() + saatFarki; }

function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
// Herkesin kendi rengi: hediyeler TV'de ve telefonda aynı renkte görünür.
var RENK = ['#ffe14d', '#5fb8ff', '#ff9a2e', '#5ad469', '#ff9fdc', '#ffffff', '#b98cff', '#cda06a', '#35dcd0', '#b3bcc6', '#d3f26a', '#ff7f6e'];
function renk(kisiler, ad) { for (var i = 0; i < kisiler.length; i++) if (kisiler[i].ad === ad) return RENK[i % RENK.length]; return '#fff6f1'; }
// Paket açılınca numarası gider, hediye yazılan isimden tanınır. Örnek: "38 numarayı (figür)"
function hediyeAdi(h, no) { return h.ad && h.ad[no] || ''; }
function hediyeYaz(h, no, ek) { var a = hediyeAdi(h, no); return no + ' numara' + (ek || '') + (a ? ' (' + a + ')' : ''); }
function sureYaz(ms, ondalik) {
  var t = ondalik ? Math.round(ms / 100) : Math.floor(ms / 1000) * 10, sn = Math.floor(t / 10), s = sn % 60;
  return Math.floor(sn / 60) + ':' + (s < 10 ? '0' : '') + s + (ondalik ? ',' + t % 10 : '');
}
// 3, 2, 1, BAŞLA! ya da boş
function geriSay(ts) { var k = ts - simdi(); return k > 0 ? String(Math.min(3, Math.ceil(k / 1000))) : k > -900 ? 'BAŞLA!' : ''; }

function siseSirala(o) {
  return o.sira.filter(function (n) { return n in o.sure; }).sort(function (a, b) {
    var x = o.sure[a], y = o.sure[b]; return (x === null) - (y === null) || x - y;
  });
}
function yakalaSirala(o) {
  var a = o.sira.map(function (c, i) { return { c: c, s: o.skor[i], i: i }; }).filter(function (x) { return x.s !== undefined && (x.i < o.t || o.asama === 'son'); });
  a.sort(function (x, y) { return y.s - x.s; });
  a.forEach(function (x) { x.yer = 1 + a.filter(function (y) { return y.s > x.s; }).length; });
  return a;
}

// Bu turda bir kez çalınan ve yeni çalan kişiden tekrar çalınamaz.
function slotKorunan(s, ad) { return s.calinan.some(function (c) { return c.kimden === ad || c.kime === ad; }); }
function carkBitti(c) { return simdi() >= c.basla + c.sure; }
function carkCiz(cv, c) {
  var n = c.liste.length, x = cv.getContext('2d'), w = cv.width, r = w / 2, dilim = 2 * Math.PI / n, i;
  var p = Math.max(0, Math.min(1, (simdi() - c.basla) / c.sure)), e = 1 - Math.pow(1 - p, 3);
  // İbre üstte: seçilen dilim tam oraya gelir.
  var son = c.secim ? c.tur * 2 * Math.PI - (c.liste.indexOf(c.secim) + .5 + (c.kay || 0)) * dilim : 0, aci = son * e - Math.PI / 2;
  var R = ['#ffe14d', '#fff6f1', '#ff8b9a'];
  x.clearRect(0, 0, w, w);
  for (i = 0; i < n; i++) {
    x.beginPath(); x.moveTo(r, r); x.arc(r, r, r * .97, aci + i * dilim, aci + (i + 1) * dilim); x.closePath();
    x.fillStyle = R[i === n - 1 && n % 3 === 1 && n > 1 ? 1 : i % 3]; x.fill();
    x.strokeStyle = '#7c0a21'; x.lineWidth = w / 180; x.stroke();
    x.save(); x.translate(r, r); x.rotate(aci + (i + .5) * dilim); x.fillStyle = '#17090c'; x.textAlign = 'right'; x.textBaseline = 'middle';
    x.font = '800 ' + Math.round(w / 19) + 'px Figtree, Arial, sans-serif'; x.fillText(c.liste[i], r * .92, 0, r * .68); x.restore();
  }
  x.beginPath(); x.arc(r, r, r * .13, 0, 7); x.fillStyle = '#17090c'; x.fill();
  x.beginPath(); x.moveTo(r - w * .04, 0); x.lineTo(r + w * .04, 0); x.lineTo(r, w * .085); x.closePath(); x.fillStyle = '#17090c'; x.fill(); x.strokeStyle = '#fff6f1'; x.stroke();
}
// Uzun sürelerde ekran kendiliğinden kapanmasın (destekleyen tarayıcılarda).
var uyanik = null;
function uyanikKal() {
  try { if (uyanik || document.hidden || !navigator.wakeLock) return; uyanik = true;
    navigator.wakeLock.request('screen').then(function (k) { uyanik = k; k.addEventListener('release', function () { uyanik = null; }); }, function () { uyanik = null; }); } catch (e) { uyanik = null; }
}
document.addEventListener('visibilitychange', uyanikKal);
document.addEventListener('click', uyanikKal);
var sesC;
function sesAc() { try { sesC = sesC || new (window.AudioContext || window.webkitAudioContext)(); if (sesC.resume) sesC.resume(); } catch (e) {} }
function bip() {
  try { for (var i = 0; i < 4; i++) { var o = sesC.createOscillator(), g = sesC.createGain(), t = sesC.currentTime + i * .3; o.frequency.value = 880; g.gain.value = .5; o.connect(g); g.connect(sesC.destination); o.start(t); o.stop(t + .18); } } catch (e) {}
}
