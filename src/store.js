// Telefondaki kalıcı depolama: IndexedDB (denemeler, fotoğraflar) ve localStorage (ayarlar).
import { TOPICS_DEFAULT, DEFAULT_MODEL } from './data.js';

let db = null;

export function openDb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('denemeanalizi', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('exams')) d.createObjectStore('exams', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('photos')) d.createObjectStore('photos', { keyPath: 'id' });
    };
    r.onsuccess = () => { db = r.result; res(); };
    r.onerror = () => rej(r.error);
  });
}

function run(store, mode, fn) {
  return new Promise((res, rej) => {
    const t = db.transaction(store, mode);
    const r = fn(t.objectStore(store));
    t.oncomplete = () => res(r ? r.result : undefined);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });
}

export const allExams = () => run('exams', 'readonly', s => s.getAll());
export const putExam = e => run('exams', 'readwrite', s => s.put(JSON.parse(JSON.stringify(e))));
export const delExamRec = id => run('exams', 'readwrite', s => s.delete(id));
export const putPhoto = (id, examId, blob) => run('photos', 'readwrite', s => s.put({ id, examId, blob }));
export const getPhoto = id => run('photos', 'readonly', s => s.get(id));
export const delPhoto = id => run('photos', 'readwrite', s => s.delete(id));

export async function persistRequest() {
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* önemsiz */ }
}

const KEY = 'denemeanalizi.ayarlar';
export function loadSettings() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { s = {}; }
  return {
    apiKey: s.apiKey || '',
    model: s.model || DEFAULT_MODEL,
    topics: s.topics || JSON.parse(JSON.stringify(TOPICS_DEFAULT))
  };
}
export function saveSettings(st) {
  try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* önemsiz */ }
}
