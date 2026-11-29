import { type Store } from "./types";
import { initialStore } from "./seed";
const KEY = "zubaan-v1";
export function loadStore(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s.schema === 1 && Array.isArray(s.promises)) return s;
    }
  } catch {
    /* recoverable */
  }
  return initialStore();
}
export function saveStore(s: Store) {
  localStorage.setItem(KEY, JSON.stringify(s));
}
const db = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("zubaan-audio", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("clips");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
export async function saveAudio(key: string, blob: Blob) {
  const d = await db();
  await new Promise<void>((resolve, reject) => {
    const t = d.transaction("clips", "readwrite");
    t.objectStore("clips").put(blob, key);
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
  });
  d.close();
}
export async function getAudio(key: string): Promise<Blob | undefined> {
  const d = await db();
  try {
    return await new Promise((resolve, reject) => {
      const r = d.transaction("clips").objectStore("clips").get(key);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  } finally {
    d.close();
  }
}
export async function deleteAudio(prefix: string) {
  const d = await db();
  await new Promise<void>((resolve, reject) => {
    const t = d.transaction("clips", "readwrite"),
      s = t.objectStore("clips"),
      r = s.openCursor();
    r.onsuccess = () => {
      const c = r.result;
      if (c) {
        if (String(c.key).startsWith(prefix)) c.delete();
        c.continue();
      }
    };
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
  });
  d.close();
}
export async function playAudio(key: string) {
  const blob = await getAudio(key);
  if (!blob) return false;
  const url = URL.createObjectURL(blob),
    audio = new Audio(url);
  audio.onended = () => URL.revokeObjectURL(url);
  audio.onerror = () => URL.revokeObjectURL(url);
  await audio.play();
  await new Promise<void>((r) => {
    audio.onended = () => {
      URL.revokeObjectURL(url);
      r();
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      r();
    };
  });
  return true;
}
