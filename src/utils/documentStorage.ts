import { StoredDocument } from '../types';

const DB_NAME = 'kakutei_vault_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const DOCS_KEY = 'stored_documents';
const LEGACY_LOCALSTORAGE_KEY = 'aoiro_stored_documents';

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function saveStoredDocuments(docs: StoredDocument[]): Promise<void> {
  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(docs, DOCS_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    // Free heavy receipt blobs from localStorage so journal entries never hit quota
    try {
      localStorage.removeItem(LEGACY_LOCALSTORAGE_KEY);
    } catch {
      // ignore
    }
  } catch (err) {
    console.warn('IndexedDB save failed, falling back to localStorage metadata:', err);
    try {
      localStorage.setItem(LEGACY_LOCALSTORAGE_KEY, JSON.stringify(docs));
    } catch {
      // Strip binary payloads if localStorage quota is exceeded
      try {
        const lightweight = docs.map(({ fileData: _ignored, ...rest }) => rest);
        localStorage.setItem(LEGACY_LOCALSTORAGE_KEY, JSON.stringify(lightweight));
      } catch {
        // ignore
      }
    }
  }
}

export async function loadStoredDocuments(): Promise<StoredDocument[] | null> {
  try {
    const db = await openVaultDb();
    const fromIdb = await new Promise<StoredDocument[] | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(DOCS_KEY);
      req.onsuccess = () => resolve(req.result as StoredDocument[] | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();

    if (Array.isArray(fromIdb)) {
      return fromIdb;
    }

    // One-time migration from legacy localStorage key into IndexedDB
    const legacyRaw = localStorage.getItem(LEGACY_LOCALSTORAGE_KEY);
    if (legacyRaw) {
      try {
        const parsed = JSON.parse(legacyRaw);
        if (Array.isArray(parsed)) {
          await saveStoredDocuments(parsed);
          return parsed;
        }
      } catch {
        // ignore corrupt legacy payload
      }
    }
    return null;
  } catch (err) {
    console.warn('IndexedDB load failed, checking localStorage fallback:', err);
    try {
      const legacyRaw = localStorage.getItem(LEGACY_LOCALSTORAGE_KEY);
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return null;
  }
}

export interface PreparedDocumentPayload {
  dataUrl: string;
  base64: string;
  mimeType: string;
  sizeBytes: number;
  wasCompressed: boolean;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = src;
  });
}

/**
 * Compresses large receipt photos (JPEG/PNG/WebP) to max 1600px JPEG (0.82 quality)
 * so AI scanning is faster and IndexedDB / mobile uploads stay well within limits.
 */
export async function prepareDocumentPayload(file: File, lowerName: string): Promise<PreparedDocumentPayload> {
  const originalDataUrl = await readFileAsDataUrl(file);
  const originalMime = file.type || (lowerName.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
  const isCompressibleImage =
    originalMime === 'image/jpeg' || originalMime === 'image/png' || originalMime === 'image/webp';

  if (isCompressibleImage && typeof document !== 'undefined') {
    try {
      const img = await loadImageElement(originalDataUrl);
      const maxDim = 1600;
      const needsResize = img.naturalWidth > maxDim || img.naturalHeight > maxDim;
      const needsCompress = file.size > 450 * 1024 || needsResize;

      if (needsCompress && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const scale = needsResize ? Math.min(maxDim / img.naturalWidth, maxDim / img.naturalHeight) : 1;
        const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
        const targetH = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
          const compressedBase64 = compressedDataUrl.split(',')[1] || '';
          const estimatedBytes = Math.round((compressedBase64.length * 3) / 4);
          if (compressedBase64 && estimatedBytes < file.size) {
            return {
              dataUrl: compressedDataUrl,
              base64: compressedBase64,
              mimeType: 'image/jpeg',
              sizeBytes: estimatedBytes,
              wasCompressed: true,
            };
          }
        }
      }
    } catch (err) {
      console.warn('Receipt image compression skipped, using original file:', err);
    }
  }

  const base64 = originalDataUrl.split(',')[1] || '';
  return {
    dataUrl: originalDataUrl,
    base64,
    mimeType: originalMime,
    sizeBytes: file.size,
    wasCompressed: false,
  };
}
