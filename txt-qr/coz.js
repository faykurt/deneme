/* Fotoğrafları komut satırında çözer: node coz.js foto1.jpg foto2.jpg ...  (TXT'ler bulunulan klasöre yazılır) */
const fs = require('fs'), path = require('path'), T = require('./src/codec.js');
(async () => {
  const { readBarcodes, prepareZXingModule } = require('zxing-wasm/reader');
  prepareZXingModule({ overrides: { wasmBinary: fs.readFileSync(path.join(__dirname, 'node_modules/zxing-wasm/dist/reader/zxing_reader.wasm')) } });
  const t = T.Toplayici();
  for (const f of process.argv.slice(2)) {
    const okunan = new Set();
    for (const binarizer of ['LocalAverage', 'GlobalHistogram'])
      for (const r of await readBarcodes(new Uint8Array(fs.readFileSync(f)), { formats: ['QRCode'], maxNumberOfSymbols: 255, tryHarder: true, binarizer }))
        if (r.isValid && t.ekle(r.bytes)) okunan.add(r.bytes[14] << 8 | r.bytes[15]);
    console.log(`${f}: ${okunan.size} QR`);
  }
  for (const s of Object.values(t.setler)) {
    const c = t.coz(s);
    if (!c) { console.log(`EKSİK: ${s.n - s.adet} QR daha gerekli. ` + t.sayfalar(s).map(p => `sayfa ${p.no}: ${p.okunan}/${p.toplam}`).join(', ')); process.exitCode = 1; continue; }
    const ad = path.basename(c.ad.replace(/\\/g, '/')) || 'metin.txt';
    if (fs.existsSync(ad)) { console.log(`${ad} zaten var, üzerine yazılmadı`); process.exitCode = 1; continue; }
    fs.writeFileSync(ad, c.veri); console.log(`YAZILDI: ${ad} (${c.veri.length} bayt, doğrulandı)`);
  }
})();
