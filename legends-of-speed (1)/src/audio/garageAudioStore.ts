const DB_NAME = 'legends_of_speed_media';
const STORE_NAME = 'garage_audio';
const RECORD_KEY = 'custom_track';

export interface StoredGarageTrack {
  name: string;
  blob: Blob;
}

interface StoredGarageTrackRecord {
  name: string;
  mimeType?: string;
  data?: ArrayBuffer;
  blob?: Blob;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open media DB'));
  });
}

export async function saveCustomGarageTrack(file: File): Promise<StoredGarageTrack> {
  const buffer = await file.arrayBuffer();
  const mimeType = file.type || 'audio/mpeg';
  const name = file.name.replace(/\.[^/.]+$/, '');
  const db = await openDb();
  const record: StoredGarageTrackRecord = {
    name,
    mimeType,
    data: buffer,
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record, RECORD_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save track'));
  });
  db.close();
  return {
    name,
    blob: new Blob([buffer], { type: mimeType }),
  };
}

export async function loadCustomGarageTrack(): Promise<StoredGarageTrack | null> {
  try {
    const db = await openDb();
    const result = await new Promise<StoredGarageTrackRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      req.onsuccess = () => resolve((req.result as StoredGarageTrackRecord | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('Failed to read track'));
    });
    db.close();
    if (!result) return null;
    if (result.data) {
      return {
        name: result.name,
        blob: new Blob([result.data], { type: result.mimeType || 'audio/mpeg' }),
      };
    }
    if (result.blob) {
      return {
        name: result.name,
        blob: result.blob,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function clearCustomGarageTrack(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear track'));
    });
    db.close();
  } catch {
    // Ignore storage cleanup errors
  }
}
