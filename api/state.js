// Gecenin durumu tek bir JSON olarak Redis'te durur.
// GET: herkes isim ve puanları okur. Oyun dağılımı ve tüm yazmalar PIN ister.
const KEY = 'yilbasi:durum';

function env(re) {
  const k = Object.keys(process.env).find((k) => re.test(k) && process.env[k]);
  return k && process.env[k];
}

async function redis(cmd) {
  const url = env(/(REST_API_URL|REDIS_REST_URL)$/);
  const token = env(/(REST_API_TOKEN|REDIS_REST_TOKEN)$/);
  if (!url || !token) throw Object.assign(new Error('db'), { kod: 'veritabani-yok' });
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token },
    body: JSON.stringify(cmd),
  });
  const j = await r.json();
  if (!r.ok || j.error) throw Object.assign(new Error('db'), { kod: 'veritabani-hatasi' });
  return j.result;
}

// Başlıklar yalnızca ASCII taşır, bu yüzden PIN kodlanmış gelir.
function coz(s) {
  try { return s === undefined ? s : decodeURIComponent(s); } catch (e) { return ''; }
}

const temiz = (s) => String(s).trim().slice(0, 24);

// Her işlem son değeri yazar; aynı istek iki kez gelse de sonuç değişmez.
const islemler = {
  isimler(d, b) {
    if (!Array.isArray(b.isimler)) return false;
    const isimler = [...new Set(b.isimler.map(temiz).filter(Boolean))].slice(0, 30);
    d.kisiler = isimler.map((ad) => d.kisiler.find((k) => k.ad === ad) || { ad, puan: 0 });
    for (const o of Object.keys(d.oyunlar)) d.oyunlar[o] = d.oyunlar[o].filter((ad) => isimler.includes(ad));
  },
  puan(d, b) {
    const k = d.kisiler.find((k) => k.ad === b.ad);
    if (!k || !Number.isSafeInteger(b.puan) || Math.abs(b.puan) > 99999) return false;
    k.puan = b.puan;
  },
  oyun(d, b) {
    if (!/^[a-z]{1,20}$/.test(b.oyun) || !Array.isArray(b.kisiler)) return false;
    d.oyunlar[b.oyun] = d.kisiler.map((k) => k.ad).filter((ad) => b.kisiler.includes(ad));
  },
  sifirla(d) {
    d.kisiler.forEach((k) => { k.puan = 0; });
  },
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const pin = coz(req.headers['x-pin']);
    const yetkili = !!process.env.PIN && pin === process.env.PIN;
    if (pin !== undefined || req.method !== 'GET') {
      if (!process.env.PIN) return res.status(503).json({ hata: 'pin-ayarlanmamis' });
      if (!yetkili) return res.status(401).json({ hata: 'pin-yanlis' });
    }
    if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ hata: 'yontem' });

    const ham = await redis(['GET', KEY]);
    const d = ham ? JSON.parse(ham) : { kisiler: [], oyunlar: {} };

    if (req.method === 'POST') {
      const b = req.body || {};
      if (!Object.prototype.hasOwnProperty.call(islemler, b.islem) || islemler[b.islem](d, b) === false) {
        return res.status(400).json({ hata: 'gecersiz-istek' });
      }
      await redis(['SET', KEY, JSON.stringify(d)]);
    }
    return res.status(200).json(yetkili ? d : { kisiler: d.kisiler });
  } catch (e) {
    return res.status(503).json({ hata: e.kod || 'sunucu-hatasi' });
  }
};
