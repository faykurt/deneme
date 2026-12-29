# txt-qr: uzun TXT'yi 1-5 fotoğrafla taşı

İnternete kapalı bir bilgisayardaki metin dosyasını, ekrandan birkaç fotoğraf çekerek birebir dışarı aktarır.
OCR yoktur: metin sıkıştırılır, QR sayfalarına basılır, fotoğraftan geri açılır ve CRC ile doğrulanır.

| Dosya | Nerede açılır |
|---|---|
| `gonder.html` | İç ağdaki bilgisayarda (tek dosya, 78 KB, kurulum ve internet gerekmez; Edge, Chrome veya Firefox) |
| `al.html` | Telefonda ya da internetli bilgisayarda (tek dosya; fotoğraflar cihazdan çıkmaz) |
| `coz.js` | İsteğe bağlı komut satırı çözücü: `npm i && node coz.js foto1.jpg foto2.jpg` |

## Kullanım

1. `gonder.html` dosyasını iç ağa bir kez aktar, tarayıcıda aç, TXT'yi üstüne bırak.
2. "Tam ekran"a bas. Sol üstte "1 / 3" gibi sayfa sayısı yazar; her sayfanın bir fotoğrafını çek (sağ ok tuşu sonraki sayfa).
3. Telefonda `al.html` sayfasını aç, fotoğrafları seç, "Metni kopyala" ya da "TXT olarak kaydet".

Fotoğraf okunmuyorsa: telefonu ekrana paralel tut, yansımayı önle, "Kare boyu"nu büyüt.
Fotoğrafları küçülten uygulamalardan (WhatsApp vb.) geçirme; geçirdiysen "Büyük" seç.

## Ne kadar sığar?

1920×950 pencere, "Orta" kare boyu:

| Örnek | Boyut | Sıkışmış | Fotoğraf |
|---|---|---|---|
| 2.000 satır kaynak kod | 71 KB | 12 KB | 1 |
| 1.500 satır rastgele ondalık sayı tablosu | 114 KB | 22 KB | 2 |
| 2.000 satır ayrıntılı log | 215 KB | 29 KB | 3 |

## Geliştirme

Kaynaklar `src/` içinde. `npm i && npm run build` iki HTML'yi yeniden üretir, `npm test` sıkıştırıcıyı ve paket biçimini sınar.
`gonder.html` ile `al.html` aynı `codec.js`'i kullanır; biçim değişirse ikisi birlikte yenilenmelidir.
Gömülü kütüphaneler: qrcode-generator (MIT), zxing-wasm / zxing-cpp (MIT / Apache-2.0).
