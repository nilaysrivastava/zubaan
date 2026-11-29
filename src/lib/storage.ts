import { apiFetch } from "./http";
let audioScope: string | null = null;
export function setAudioScope(id: string | null) {
  audioScope = id;
}
import { type Store } from "./types";
import { initialStore } from "./seed";
const storageKey = () =>
  `zubaan-v2:${sessionStorage.getItem("zubaan-storage-scope") ?? "guest"}`;
export function loadStore(): Store {
  try {
    const raw = localStorage.getItem(storageKey());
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
  localStorage.setItem(storageKey(), JSON.stringify(s));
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
  if (audioScope) {
    const data = new FormData();
    data.append("key", key);
    data.append("file", blob, "voice.webm");
    const r = await apiFetch(`/api/cloud/${audioScope}/audio`, {
      method: "POST",
      body: data,
    });
    if (!r.ok)
      throw Error(
        "Audio is saved locally, but its private cloud backup failed. Retry before continuing.",
      );
  }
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
  if (!blob && audioScope) {
    const r = await apiFetch(
      `/api/cloud/${audioScope}/audio?key=${encodeURIComponent(key)}`,
    );
    if (!r.ok) return false;
    const url = URL.createObjectURL(await r.blob());
    const audio = new Audio(url);
    await audio.play();
    await new Promise<void>((resolve) => {
      audio.onended = () => {
        URL.revokeObjectURL(url);
        resolve();
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        resolve();
      };
    });
    return true;
  }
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
