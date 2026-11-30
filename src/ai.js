// Yapay zekâ (Anthropic Claude) ile deneme sayfası okuma.
import Anthropic from '@anthropic-ai/sdk';
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { toApiImage, cropApiImage } from './img.js';

export class AiError extends Error {
  constructor(kind, message) { super(message); this.kind = kind; }
}

// Telefonda istekler Capacitor'un yerel HTTP'si ile gider (tarayıcı kısıtlarına takılmaz).
async function nativeFetch(url, init = {}) {
  const headers = {};
  const src = init.headers;
  if (src) {
    if (Array.isArray(src)) src.forEach(([k, v]) => { headers[k] = v; });
    else if (typeof src.forEach === 'function') src.forEach((v, k) => { headers[k] = v; });
    else Object.assign(headers, src);
  }
  let data;
  if (init.body != null) { try { data = JSON.parse(init.body); } catch (e) { data = init.body; } }
  const res = await CapacitorHttp.request({
    url: String(url), method: String(init.method || 'GET').toUpperCase(), headers, data,
    responseType: 'text', readTimeout: 240000, connectTimeout: 30000
  });
  const body = typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
  return new Response(body, { status: res.status, headers: res.headers || {} });
}

function makeClient(apiKey) {
  return new Anthropic({
    apiKey, dangerouslyAllowBrowser: true, maxRetries: 2,
    fetch: Capacitor.isNativePlatform() ? nativeFetch : window.fetch.bind(window)
  });
}

export function explainError(e) {
  if (e instanceof AiError) return { kind: e.kind, text: e.message };
  const st = e && e.status;
  const msg = String((e && e.message) || e || '');
  if (st === 401) return { kind: 'key', text: 'API anahtarı geçersiz. Ayarlar bölümünden yeniden gir.' };
  if (st === 403) return { kind: 'key', text: 'Bu anahtarın bu işlem için izni yok.' };
  if ((st === 400 || st === 402) && /credit|balance|billing/i.test(msg)) return { kind: 'credit', text: 'Hesabında kredi yok ya da bitmiş olabilir. Anthropic hesabından kredi yükle.' };
  if (st === 404) return { kind: 'model', text: 'Seçili model bulunamadı. Ayarlar bölümünden başka bir model seç.' };
  if (st === 429) return { kind: 'rate', text: 'Çok fazla istek gitti. Biraz bekleyip Devam et.' };
  if (st && st >= 500) return { kind: 'server', text: 'Yapay zekâ servisi şu an yanıt vermiyor (' + st + '). Biraz sonra Devam et.' };
  if (st) return { kind: 'api', text: 'Yapay zekâ isteği reddedildi (' + st + '): ' + msg.slice(0, 200) };
  if (/connection|network|fetch|timeout|failed/i.test(msg)) return { kind: 'net', text: 'İnternet bağlantısı yok ya da kesildi.' };
  return { kind: 'other', text: 'Beklenmeyen hata: ' + msg.slice(0, 200) };
}

const SYSTEM = `Sen, YKS (TYT/AYT) deneme sınavı kitapçığı sayfalarının fotoğraflarını okuyan bir asistansın. Fotoğrafta basılı sorular ve öğrencinin ELLE yaptığı işaretler vardır. Görevin yalnızca GÖRDÜĞÜN işaretleri raporlamaktır. Soruları ÇÖZME, doğru ya da yanlış olduğuna KARAR VERME, tahmin etme. Doğru/yanlış/boş kararını uygulama senin raporuna bakarak kendisi verir.

Renk uyarısı: Pembe, kırmızı ve turuncu fotoğrafta birbirine çok benzeyebilir. İşareti önce ŞEKLİNE göre tanı: tik mi, daire mi, çizgi mi. Gri ile gri olmayanı ayırt et: gri = kurşun kalem; gri olmayan = pembe, kırmızı, turuncu, mavi ya da yeşil kalem.

Raporlayacağın işaretler:
1. user_choices: Öğrencinin KURŞUN KALEMLE (gri) yuvarlak içine aldığı şıkların harfleri. Çoğu zaman bir tanedir. Yuvarlak (oval) eğri ya da kaymış çizilmiş olabilir; yuvarlağın İÇİNE ALDIĞI şık seçilmiş şıktır, yanına taşan ya da yakınında kalan başka şık seçilmiş sayılmaz. Hiçbir şık gri yuvarlak içinde değilse boş liste yaz.
2. red_choices: Gri OLMAYAN bir kalemle (kırmızı, pembe, turuncu, mavi vb.) yuvarlak içine alınmış ya da çizgiyle işaretlenmiş şıkların harfleri (doğru şık işareti). Tikin ucundaki ilmek ya da kıvrım bir şıkkın yanında kalıyorsa onu da buraya yaz ve note alanına "tik ilmeği olabilir" diye belirt. Hiçbiri yoksa boş liste.
3. ticks: Sayfadaki HER tik (V ya da onay işareti) için, soruların içine değil bu ayrı listeye bir kayıt yaz. Her kayıtta: qno = tikin ait olduğu sorunun numarası; tip = tikin sivri ALT ucunun [x, y] konumu; box = tikin tamamını saran kutu [sol, üst, sağ, alt]. Konumlar görselin genişlik ve yüksekliğine oranla 0 ile 1 arasındadır.
   solid: Tik net, canlı renkli ve metnin ÜSTÜNE çizilmişse true. Sayfanın arkasından görünen, soluk, bulanık, saydam iz ise false (bu bir tik değildir; yine de listeye yaz ve solid=false işaretle).
   KURAL: Tikin SİVRİ ALT UCU hangi sorunun alanının (numarasından son şıkkına kadar) içindeyse tik o soruya aittir. Tikin yukarı uzanan kolu sayfa başlığına, boşluğa, bir önceki sorunun üstüne ya da sayfa ortasındaki çizgiye taşabilir; buna BAKMA, yalnızca alt uca bak. Tik soru numarasının yanında olmak zorunda değildir; soru metninin ya da şıkların üzerinde, sorunun başında ya da içinde herhangi bir yerde, çoğu zaman büyük ve belirgin çizilmiş olabilir. Sayfa genelde iki sütunludur, her tik kendi sütunundaki soruya aittir. Tik bazen soluk pembe olabilir, dikkatli bak. Soruların içine tik bilgisi yazma.
4. unclear: Gri ya da kırmızı şık işaretlerini okuyamıyorsan true (tikin hangi soruya ait olduğu için unclear YAZMA, onu uygulama kendisi bulur) (nedenini note alanına yaz). Tahmin etme.

Yok say (rapora YAZMA):
- Soru numarasının etrafındaki daire ya da oval.
- Şıkların üzerine ya da önüne çekilen çizgiler (elenen şıklardır, seçim DEĞİLDİR). Çapraz ya da uzun karalama çizgileri de seçim değildir.
- El yazısıyla yazılmış kelimeler, notlar, sayılar, hesaplar ve karalamalar (ör. "BOŞ", "Yanlış", kenara yapılan işlemler).
- Önermelerin (I, II, III) yanındaki küçük kurşun kalem tikleri.
- Sayfanın arkasından görünen silik, saydam izler.
- Komşu sayfanın kenarı ya da başka cisimler.

Kurallar:
1. Sayfadaki her soru için bir kayıt yaz. Soru numarasını sayfada basılı olduğu gibi yaz. Sosyal Bilimler testinde 21-25. sorular alternatif sorulardır; bunları YAZMA.
2. Fotoğrafta komşu sayfanın kenarı görünebilir. Yalnızca ana sayfayı (ortadaki, tamamı görünen sayfa) oku. Komşu sayfaya ait yarım soruları YOK SAY ve bunlar yüzünden page_ok=false yapma.
3. Ana sayfadaki bir soru kesikse, bulanıksa ya da işaretleri okunamıyorsa page_ok=false yap ve problem alanına kısa, Türkçe bir açıklama yaz (hangi soru, ne sorun). Sorun yoksa problem boş metin olsun.
4. Sayfada soru yoksa (kapak, boş sayfa, cevap anahtarı gibi) page_ok=false yap, questions boş olsun, problem alanına sayfanın ne olduğunu yaz.
5. topics: Tikli ve gri şıkkı olan sorular dışındaki her soru için (tik olmayan, hiçbir şıkkı gri yuvarlak olmayan ya da belirsiz sorular) sorunun hangi konulardan olduğunu verilen konu listesinden seç. Soru metnini oku. Soruyu çözmek için gerçekten gerekli olan HER konuyu yaz (sınır yok) ve listedeki adları AYNEN kullan. Uyan konu yoksa boş liste bırak. Tikli ve gri şıkkı olan sorularda topics boş olsun.
6. box: sorunun (numarasından son şıkka kadar) kapladığı alanı [sol, üst, sağ, alt] olarak, görselin genişlik ve yüksekliğine oranla 0 ile 1 arasında yaz. Emin değilsen boş liste.`;

const LETTERS = { type: 'array', items: { type: 'string', enum: ['A', 'B', 'C', 'D', 'E'] } };
const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['page_ok', 'problem', 'questions', 'ticks'],
  properties: {
    page_ok: { type: 'boolean' },
    problem: { type: 'string' },
    ticks: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['qno', 'tip', 'box', 'solid'],
        properties: { solid: { type: 'boolean' }, qno: { type: 'integer' }, tip: { type: 'array', items: { type: 'number' } }, box: { type: 'array', items: { type: 'number' } } }
      }
    },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['no', 'user_choices', 'red_choices', 'unclear', 'topics', 'box', 'note'],
        properties: {
          no: { type: 'integer' },
          user_choices: LETTERS,
          red_choices: LETTERS,
          unclear: { type: 'boolean' },
          topics: { type: 'array', items: { type: 'string' } },
          box: { type: 'array', items: { type: 'number' } },
          note: { type: 'string' }
        }
      }
    }
  }
};

const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

async function createMessage(client, params, model) {
  const useFallback = model !== 'claude-haiku-5-5';
  if (!useFallback) return client.messages.create(params);
  try {
    return await client.beta.messages.create({ ...params, betas: [FALLBACK_BETA], fallbacks: 'default' });
  } catch (e) {
    if (e && e.status === 400 && /fallback|beta/i.test(String(e.message))) return client.messages.create(params);
    throw e;
  }
}

function textOf(r) { return (r.content || []).filter(b => b.type === 'text').map(b => b.text).join(''); }

// Tek sayfayı okur. ctxText: sınav türü, test adı, soru aralıkları, konu listeleri.
export async function readPage({ apiKey, model, blob, ctxText }) {
  const img = await toApiImage(blob);
  const client = makeClient(apiKey);
  const params = {
    model, max_tokens: 16000, system: SYSTEM,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: img.media_type, data: img.data } },
        { type: 'text', text: ctxText }
      ]
    }]
  };
  const r = await createMessage(client, params, model);
  if (r.stop_reason === 'refusal') throw new AiError('refusal', 'Model bu sayfayı okumayı reddetti. Başka bir model deneyebilirsin.');
  if (r.stop_reason === 'max_tokens') throw new AiError('truncated', 'Yanıt yarıda kesildi. Tekrar dene.');
  let out;
  try { out = JSON.parse(textOf(r)); } catch (e) { throw new AiError('parse', 'Yapay zekânın yanıtı okunamadı. Tekrar dene.'); }
  if (!out || !Array.isArray(out.questions)) throw new AiError('parse', 'Yapay zekânın yanıtı beklenen biçimde değil. Tekrar dene.');
  return { out, usage: r.usage || null, model: r.model || model };
}

const SYSTEM_CROP = `Sen, YKS deneme kitapçığındaki TEK bir sorunun yakın kırpmasını okuyan bir asistansın. Görevin yalnızca GÖRDÜĞÜN el işaretlerini raporlamaktır. Soruyu ÇÖZME, doğru ya da yanlış olduğuna KARAR VERME, tahmin etme.

Renk uyarısı: Pembe, kırmızı ve turuncu birbirine benzeyebilir. İşareti şekline göre tanı. Gri = kurşun kalem; gri olmayan = pembe, kırmızı, turuncu, mavi ya da yeşil kalem.

Raporla:
1. user_choices: Kurşun kalemle (gri) yuvarlak içine alınmış şıkların harfleri. Oval eğri ya da kaymış olabilir; yuvarlağın İÇİNE aldığı şık seçilmiştir. Şıklar tablo ya da küçük şekil de olabilir. Hiçbiri yoksa boş liste.
2. red_choices: Gri OLMAYAN bir kalemle yuvarlak içine alınmış ya da çizgiyle işaretlenmiş şıkların harfleri. Hiçbiri yoksa boş liste.
3. tick: Bu soruya ait NET tik (V ya da onay işareti) varsa true. Tik büyük olabilir, soru metninin ya da şıkların üstüne yayılabilir, kolu görselin kenarına ya da dışarıya taşabilir. Tikin sivri ucu bu sorunun içindeyse bu sorunundur. Sayfanın arkasından görünen soluk, saydam izler tik DEĞİLDİR. Kenarda görünen komşu sorulara ait tikler ya da parçaları sayılmaz.
4. unclear: Gri ya da kırmızı şık işaretlerini okuyamıyorsan true ve nedenini note alanına yaz.

Yok say: soru numarasının etrafındaki daire, şıkların üstüne ya da önüne çekilen çizgiler (elenen şıklar), çapraz karalamalar, el yazısı notlar ve hesaplar, önermelerin yanındaki küçük kurşun kalem tikleri, arkadan görünen silik izler, komşu soruların parçaları.`;

const SCHEMA_CROP = {
  type: 'object', additionalProperties: false,
  required: ['tick', 'user_choices', 'red_choices', 'unclear', 'note'],
  properties: { tick: { type: 'boolean' }, user_choices: LETTERS, red_choices: LETTERS, unclear: { type: 'boolean' }, note: { type: 'string' } }
};

// Belirsiz kalan soruyu kırpılmış yakın görüntüden yeniden okur.
export async function readQuestion({ apiKey, model, blob, box, no }) {
  const img = await cropApiImage(blob, box);
  const client = makeClient(apiKey);
  const params = {
    model, max_tokens: 4000, system: SYSTEM_CROP,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA_CROP } },
    messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: img.media_type, data: img.data } },
      { type: 'text', text: 'Bu görselde ' + no + '. sorunun yakın kırpması var. İşaretleri raporla.' }
    ] }]
  };
  const r = await createMessage(client, params, model);
  if (r.stop_reason === 'refusal' || r.stop_reason === 'max_tokens') throw new AiError('other', 'Yeniden okuma yapılamadı.');
  let out;
  try { out = JSON.parse(textOf(r)); } catch (e) { throw new AiError('parse', 'Yanıt okunamadı.'); }
  return { out, usage: r.usage || null };
}

// Ayarlardaki "Anahtarı dene" düğmesi için küçük bir çağrı.
export async function ping(apiKey, model) {
  const client = makeClient(apiKey);
  const r = await client.messages.create({
    model, max_tokens: 1000, messages: [{ role: 'user', content: 'Sadece "tamam" yaz.' }]
  });
  return textOf(r).trim() || 'yanıt geldi';
}
