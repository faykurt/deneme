// Gecenin durumu tek bir JSON olarak Redis'te durur.
//   acik : TV'nin gördüğü her şey. Adresi bilen herkes okuyabilir.
//   gizli: kelimeler, şişe sırası, gizli bitiş anı. Yalnızca PIN ile okunur.
const KEY = 'yilbasi:v2';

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
const nesne = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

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
    let d = ham ? JSON.parse(ham) : { rev: 0, acik: {}, gizli: {} };

    if (req.method === 'POST') {
      const b = req.body;
      if (!nesne(b) || !nesne(b.acik) || !nesne(b.gizli) || typeof b.id !== 'string') {
        return res.status(400).json({ hata: 'gecersiz-istek' });
      }
      // Aynı istek ikinci kez geldiyse zaten yazılmıştır.
      if (d.son !== b.id) {
        // İki telefon aynı anda yazdıysa sürüm numarası aynı kalır; son yazan kimliği farkı gösterir.
        const ezilmis = !!b.onceki && !!d.son && b.onceki !== d.son;
        if (b.rev !== d.rev || ezilmis) return res.status(409).json({ hata: 'eski-surum', simdi: Date.now(), rev: d.rev, son: d.son, acik: d.acik, gizli: d.gizli });
        d = { rev: d.rev + 1, son: b.id, acik: b.acik, gizli: b.gizli };
        const yeni = JSON.stringify(d);
        if (yeni.length > 200000) return res.status(400).json({ hata: 'gecersiz-istek' });
        await redis(['SET', KEY, yeni]);
      }
      return res.status(200).json({ simdi: Date.now(), rev: d.rev });
    }
    const simdi = Date.now();
    const yanit = { simdi, rev: d.rev, son: d.son, acik: d.acik };
    if (yetkili) yanit.gizli = d.gizli;
    // Gizli sürenin kendisi TV'ye gitmez, yalnızca dolduğu bilgisi gider.
    else yanit.bitti = !!(d.gizli.bitis && simdi >= d.gizli.bitis);
    return res.status(200).json(yanit);
  } catch (e) {
    return res.status(503).json({ hata: e.kod || 'sunucu-hatasi' });
  }
};
