// Fotoğraf işleme: yapay zekâya gidecek küçültülmüş kopya ve soru kırpma.
import { getPhoto } from './store.js';

async function bitmapOf(blob) {
  try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
  catch (e) { return await createImageBitmap(blob); }
}

export async function toApiImage(blob, maxSide = 1568) {
  const bmp = await bitmapOf(blob);
  const sc = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * sc)), h = Math.max(1, Math.round(bmp.height * sc));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(bmp, 0, 0, w, h);
  if (bmp.close) bmp.close();
  const url = c.toDataURL('image/jpeg', 0.85);
  return { media_type: 'image/jpeg', data: url.slice(url.indexOf(',') + 1), w, h };
}

export function validBox(b) {
  if (!Array.isArray(b) || b.length !== 4) return null;
  const [x0, y0, x1, y1] = b.map(Number);
  if ([x0, y0, x1, y1].some(v => !isFinite(v))) return null;
  if (x0 < -0.01 || y0 < -0.01 || x1 > 1.01 || y1 > 1.01) return null;
  if (x1 - x0 < 0.1 || y1 - y0 < 0.03) return null;
  return [Math.max(0, x0), Math.max(0, y0), Math.min(1, x1), Math.min(1, y1)];
}

const urlCache = new Map();
export async function photoUrl(id) {
  if (urlCache.has(id)) return urlCache.get(id);
  const rec = await getPhoto(id);
  if (!rec || !rec.blob) return null;
  const u = URL.createObjectURL(rec.blob);
  urlCache.set(id, u);
  return u;
}
export function forgetPhotoUrl(id) {
  const u = urlCache.get(id);
  if (u) { URL.revokeObjectURL(u); urlCache.delete(id); }
}

const cropCache = new Map();
export async function cropUrl(id, box) {
  const key = id + '|' + box.join(',');
  if (cropCache.has(key)) return cropCache.get(key);
  const rec = await getPhoto(id);
  if (!rec || !rec.blob) return null;
  const bmp = await bitmapOf(rec.blob);
  const pad = 0.015;
  const x0 = Math.max(0, box[0] - pad), y0 = Math.max(0, box[1] - pad), x1 = Math.min(1, box[2] + pad), y1 = Math.min(1, box[3] + pad);
  const sw = (x1 - x0) * bmp.width, sh = (y1 - y0) * bmp.height;
  const sc = Math.min(1, 1100 / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * sc)); c.height = Math.max(1, Math.round(sh * sc));
  c.getContext('2d').drawImage(bmp, x0 * bmp.width, y0 * bmp.height, sw, sh, 0, 0, c.width, c.height);
  if (bmp.close) bmp.close();
  const u = await new Promise(res => c.toBlob(b => res(b ? URL.createObjectURL(b) : null), 'image/jpeg', 0.9));
  if (u) cropCache.set(key, u);
  return u;
}

// Sorunun yakın kırpması (yapay zekâya gönderilecek). Küçük şık işaretlerinin net görünmesi için büyük çözünürlük.
export async function cropApiImage(blob, box, maxSide = 1600) {
  const bmp = await bitmapOf(blob);
  const pad = 0.03;
  const x0 = Math.max(0, box[0] - pad), y0 = Math.max(0, box[1] - pad), x1 = Math.min(1, box[2] + pad), y1 = Math.min(1, box[3] + pad);
  const sw = (x1 - x0) * bmp.width, sh = (y1 - y0) * bmp.height;
  const sc = Math.min(1, maxSide / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * sc)); c.height = Math.max(1, Math.round(sh * sc));
  c.getContext('2d').drawImage(bmp, x0 * bmp.width, y0 * bmp.height, sw, sh, 0, 0, c.width, c.height);
  if (bmp.close) bmp.close();
  const url = c.toDataURL('image/jpeg', 0.9);
  return { media_type: 'image/jpeg', data: url.slice(url.indexOf(',') + 1) };
}
