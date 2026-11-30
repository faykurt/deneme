// Yapay zekâ (Anthropic Claude) ile deneme sayfası okuma.
import Anthropic from '@anthropic-ai/sdk';
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { toApiImage } from './img.js';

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

const SYSTEM = `Sen, YKS (TYT/AYT) deneme sınavı kitapçığı sayfalarının fotoğraflarını okuyan bir asistansın. Fotoğrafta basılı sorular ve öğrencinin ELLE yaptığı işaretler vardır. Görevin yalnızca el işaretlerini ve soru numaralarını doğru okumaktır. Soruları ÇÖZME, doğru cevabı kendin bulmaya çalışma; fotoğrafta işaretli olanı raporla.

Önemli: İşaretleri RENGİNE göre değil ŞEKLİNE göre tanı. Fotoğrafta pembe, kırmızı, turuncu gibi renkler birbirine çok benzeyebilir.
Önemli: El yazısıyla yazılmış kelimeleri, notları, sayıları, hesapları ve karalamaları (ör. "BOŞ", "Yanlış", kenara yapılan işlemler) DİKKATE ALMA. Sadece şu işaretlere bak: tik, yuvarlak içine alınmış şık, yuvarlak içine alınmış soru numarası, şık üstü çizgisi.

El işaretleri:
- Öğrenci, seçtiği şıkkı KURŞUN KALEMLE (gri) yuvarlak içine alır. Elediği şıkların üstünü çizgiyle karalar. Üstü çizili şık seçim DEĞİLDİR; yuvarlak içine alınmış şık seçimdir.
- TİK: "V" ya da onay işareti şeklindeki işaret. Soru numarasının yanında ya da üstünde olur, bazen büyük çizilip sorunun üzerine yayılır; hangi soruya ait olduğunu konumundan anla (sayfa genelde iki sütunludur, her tik kendi sütunundaki soruya aittir). Tik varsa soru DOĞRUDUR.
- BOŞ soru: öğrenci kurşun kalemle (gri) hiçbir şık yuvarlamamıştır ve tik yoktur. Soru numarası yuvarlak içine alınmış olabilir, ama bu şart değildir. Doğru şık başka bir renkli kalemle yuvarlak içine alınmış olabilir. Soruda hiçbir işaret yoksa da soru BOŞTUR.
- YANLIŞ soru: tik yoktur; öğrencinin kurşun kalemle (gri) yuvarladığı şıkka ek olarak FARKLI bir şık, gri dışında bir renkle (kırmızı, mavi, turuncu, pembe, yeşil, siyah tükenmez vb.) yuvarlak içine alınmıştır. Bu renkli şık doğru şıktır. Yanlış sorulara çarpı atılmaz; yine de X şeklinde bir çarpı görürsen mark='carpi' yaz.
- Doğru sorularda genelde sadece öğrencinin şıkkı yuvarlaktır.
Şıklar A, B, C, D, E harfleridir.

Kurallar:
1. Sayfadaki her soru için bir kayıt yaz. Soru numarasını sayfada basılı olduğu gibi yaz.
2. mark alanı: soruda tik varsa 'tik'; numara yuvarlak içindeyse 'numara_daire'; çarpı varsa 'carpi'; bunlardan hiçbiri yoksa 'yok' (hiçbir şık yuvarlak değilse de 'yok' yaz ve şık alanlarını boş bırak); işaretleri anlayamıyorsan ya da çelişkili görüyorsan 'belirsiz' (nedenini note alanına yaz). Tahmin etme.
3. user_choice: öğrencinin kurşun kalemle (gri) yuvarladığı şık harfi (yoksa boş metin). correct_choice: gri dışında bir renkle yuvarlanmış, öğrencinin şıkkından FARKLI şık harfi (yoksa boş metin). Aynı şık hem öğrencinin seçimi hem doğruysa sadece user_choice'a yaz, correct_choice boş kalsın.
4. Fotoğrafta komşu sayfanın kenarı ya da başka cisimler görünebilir. Yalnızca ana sayfayı (ortadaki, tamamı görünen sayfa) oku. Komşu sayfaya ait yarım soruları YOK SAY ve bunlar yüzünden page_ok=false yapma.
5. Ana sayfadaki bir soru kesikse, bulanıksa ya da işaretleri okunamıyorsa page_ok=false yap ve problem alanına kısa, Türkçe bir açıklama yaz (hangi soru, ne sorun). Sorun yoksa problem boş metin olsun.
6. Sayfada soru yoksa (kapak, boş sayfa, cevap anahtarı gibi) page_ok=false yap, questions boş olsun, problem alanına sayfanın ne olduğunu yaz.
7. topics: Yalnızca tik OLMAYAN sorular için (yanlış ve boş sorular), sorunun hangi konulardan olduğunu verilen konu listesinden seç. Soru metnini oku. Soruyu çözmek için gerçekten gerekli olan HER konuyu yaz (sınır yok) ve listedeki adları AYNEN kullan. Uyan konu yoksa boş liste bırak. Tikli sorularda topics boş olsun.
8. box: sorunun (numarasından son şıkka kadar) kapladığı alanı [sol, üst, sağ, alt] olarak, görselin genişlik ve yüksekliğine oranla 0 ile 1 arasında yaz. Emin değilsen boş liste.`;

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['page_ok', 'problem', 'questions'],
  properties: {
    page_ok: { type: 'boolean' },
    problem: { type: 'string' },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['no', 'mark', 'user_choice', 'correct_choice', 'topics', 'box', 'note'],
        properties: {
          no: { type: 'integer' },
          mark: { type: 'string', enum: ['tik', 'carpi', 'numara_daire', 'yok', 'belirsiz'] },
          user_choice: { type: 'string', enum: ['A', 'B', 'C', 'D', 'E', ''] },
          correct_choice: { type: 'string', enum: ['A', 'B', 'C', 'D', 'E', ''] },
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

// Ayarlardaki "Anahtarı dene" düğmesi için küçük bir çağrı.
export async function ping(apiKey, model) {
  const client = makeClient(apiKey);
  const r = await client.messages.create({
    model, max_tokens: 1000, messages: [{ role: 'user', content: 'Sadece "tamam" yaz.' }]
  });
  return textOf(r).trim() || 'yanıt geldi';
}
