/* src/ içindekileri kütüphanelerle birleştirip tek dosyalık gonder.html ve al.html üretir */
const fs = require('fs'), path = require('path'), oku = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const guvenli = s => s.replace(/<\/script/gi, '<\\/script');
const parca = {
  '/*{{codec}}*/': guvenli(oku('src/codec.js')),
  '/*{{qrcode}}*/': guvenli(oku('node_modules/qrcode-generator/dist/qrcode.js')),
  '/*{{zxing}}*/': guvenli(oku('node_modules/zxing-wasm/dist/iife/reader/index.js')),
  '{{wasm}}': fs.readFileSync(path.join(__dirname, 'node_modules/zxing-wasm/dist/reader/zxing_reader.wasm')).toString('base64'),
};
for (const ad of ['gonder.html', 'al.html']) {
  let h = oku('src/' + ad);
  for (const [k, v] of Object.entries(parca)) h = h.split(k).join(v);
  fs.writeFileSync(path.join(__dirname, ad), h);
  console.log(ad, (h.length / 1024).toFixed(0) + ' KB');
}
