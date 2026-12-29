/* Sıkıştırıcı ve paket biçimi testleri: node test.js [dosya...] */
const T = require('./src/codec.js'), fs = require('fs'), assert = require('assert');
const kod = (kutu, at) => {
  const n0 = Math.ceil(kutu.length / 700), l = T.parcala(kutu, 700, 8, Math.ceil((n0 + 1) / 8)), t = T.Toplayici();
  const n = l[0][10] << 8 | l[0][11], yedek = l.length - n;
  let s; l.filter((_, i) => !at(i, n, yedek)).reverse().forEach(p => { s = t.ekle(p); });
  return { s, t, n, yedek };
};
const esit = (a, b) => assert(Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0);
let g = 12345; const r = () => (g = Math.imul(g, 1103515245) + 12345 >>> 0) / 2 ** 32;
const ornek = {
  bos: new Uint8Array(0), tek: T.utf8('ş'), tekrar: new Uint8Array(50000).fill(65),
  rastgele: Uint8Array.from({ length: 40000 }, () => r() * 256),
  turkce: T.utf8(Array.from({ length: 1500 }, (_, i) => `${i};Sonuç ${(r() * 100).toFixed(2)};ğüşıöçİĞÜŞÖÇ;${r() < .9 ? 'GEÇTİ' : 'KALDI'}`).join('\r\n')),
};
for (const f of process.argv.slice(2)) ornek[f] = new Uint8Array(fs.readFileSync(f));
for (const [ad, v] of Object.entries(ornek)) {
  const kutu = T.kutula(ad, v), a = kod(kutu, () => false);
  let c = a.t.coz(a.s); esit(c.veri, v); assert(a.t.sayfalar(a.s).every(x => x.okunan === x.toplam)); assert(c.ad === ad.slice(-60));
  // yedek sayısı kadar veri parçası kaybolsa da çözülmeli, bir fazlasında "eksik" demeli
  const b = kod(kutu, (i, n, y) => i < Math.min(n, y)); c = b.t.coz(b.s); esit(c.veri, v);
  if (a.n > a.yedek) { const d = kod(kutu, (i, n, y) => i <= y); assert(d.t.coz(d.s) === null); }
  console.log('tamam', ad.split('/').pop(), v.length, 'bayt ->', a.n, 'veri +', a.yedek, 'yedek parça');
}
assert(T.metin(Uint8Array.from([0xde, 0xfd, 0xf0])) === 'Şığ'); // Windows-1254
console.log('Hepsi geçti.');
