import {
  ASSET_CATALOG,
  AssetSpec,
  matchFilenameToAssetKey,
  ResolvedAssetStatus,
} from './AssetCatalog';

const DB_NAME = 'island_watch_assets_db';
const DB_VERSION = 1;
const STORE_NAME = 'png_assets';

interface StoredAssetRecord {
  key: string;
  filename: string;
  blob: Blob;
  updatedAt: number;
}

export class AssetStorage {
  private static objectUrls = new Map<string, string>();

  private static openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  public static async getAllStored(): Promise<Map<string, StoredAssetRecord>> {
    const map = new Map<string, StoredAssetRecord>();
    try {
      const db = await this.openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          const rows = (req.result || []) as StoredAssetRecord[];
          for (const row of rows) {
            map.set(row.key, row);
          }
          resolve();
        };
        req.onerror = () => reject(req.error);
      });
      db.close();
    } catch {
      // IndexedDB unavailable or empty
    }
    return map;
  }

  public static async importFiles(files: FileList | File[]): Promise<{
    matched: Array<{ key: string; filename: string; label: string }>;
    unmatched: string[];
  }> {
    const matched: Array<{ key: string; filename: string; label: string }> = [];
    const unmatched: string[] = [];
    const toStore: StoredAssetRecord[] = [];

    for (const file of Array.from(files)) {
      const spec = matchFilenameToAssetKey(file.name);
      if (!spec) {
        unmatched.push(file.name);
        continue;
      }
      toStore.push({
        key: spec.key,
        filename: file.name,
        blob: file,
        updatedAt: Date.now(),
      });
      matched.push({ key: spec.key, filename: file.name, label: spec.label });
    }

    if (toStore.length > 0) {
      const db = await this.openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        for (const rec of toStore) {
          store.put(rec);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    }

    return { matched, unmatched };
  }

  public static async clearImportedAssets(): Promise<void> {
    for (const url of this.objectUrls.values()) {
      URL.revokeObjectURL(url);
    }
    this.objectUrls.clear();
    try {
      const db = await this.openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {
      // Ignore
    }
  }

  private static async checkUrlExists(url: string): Promise<boolean> {
    try {
      const res = await fetch(url, { method: 'HEAD' });
      if (!res.ok) return false;
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('text/html')) return false;
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Resolves all 33 asset slots in permanent-first order:
   * 1) Permanent files in public/art (/art/<canonicalFilename>)
   * 2) IndexedDB fallback imports (used only if missing from public/art)
   * 3) Missing
   */
  public static async resolveAllAssets(): Promise<ResolvedAssetStatus[]> {
    const storedMap = await this.getAllStored();

    const results = await Promise.all(
      ASSET_CATALOG.map(async (spec: AssetSpec): Promise<ResolvedAssetStatus> => {
        const publicArtUrl = `/art/${encodeURIComponent(spec.canonicalFilename)}`;
        if (await this.checkUrlExists(publicArtUrl)) {
          return {
            spec,
            source: 'public_art',
            url: publicArtUrl,
          };
        }

        const stored = storedMap.get(spec.key);
        if (stored) {
          const prev = this.objectUrls.get(spec.key);
          if (prev) URL.revokeObjectURL(prev);
          const objUrl = URL.createObjectURL(stored.blob);
          this.objectUrls.set(spec.key, objUrl);
          return {
            spec,
            source: 'indexeddb',
            url: objUrl,
            importedFilename: stored.filename,
          };
        }

        return {
          spec,
          source: 'missing',
          url: null,
        };
      })
    );

    return results;
  }
}
