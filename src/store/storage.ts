/**
 * 存檔：IndexedDB（正式）和記憶體（測試）。
 * IndexedDB 名稱固定用 PROGRESS_DB，改了舊進度會讀不到。
 */
import { openDB } from 'idb';
import type { IDBPDatabase } from 'idb';
import type { ProgressSnapshot, ProgressStorage } from '@/contracts/progress';
import { PROGRESS_DB, ProgressSnapshotSchema } from '@/contracts/progress';

/** 讀到格式不對的存檔時，先搬到這個 key 留底，不直接丟掉 */
export const CORRUPT_BACKUP_KEY = 'snapshot-invalid';

export function createMemoryStorage(initial: ProgressSnapshot | null = null): ProgressStorage {
  let data = initial ? structuredClone(initial) : null;
  return {
    load: async () => (data ? structuredClone(data) : null),
    save: async (s) => {
      data = structuredClone(s);
    },
    clear: async () => {
      data = null;
    },
  };
}

export function createIndexedDbStorage(): ProgressStorage {
  let dbp: Promise<IDBPDatabase> | null = null;
  const db = () =>
    (dbp ??= openDB(PROGRESS_DB.name, 1, {
      upgrade(d) {
        if (!d.objectStoreNames.contains(PROGRESS_DB.store)) d.createObjectStore(PROGRESS_DB.store);
      },
    }));

  return {
    async load() {
      const d = await db();
      const raw: unknown = await d.get(PROGRESS_DB.store, PROGRESS_DB.key);
      if (raw == null) return null;
      const r = ProgressSnapshotSchema.safeParse(raw);
      if (r.success) return r.data;
      await d.put(PROGRESS_DB.store, raw, CORRUPT_BACKUP_KEY);
      return null;
    },
    async save(s) {
      const d = await db();
      // structuredClone：去掉 Zustand / Proxy 之類存不進 IndexedDB 的東西
      await d.put(PROGRESS_DB.store, structuredClone(s), PROGRESS_DB.key);
    },
    async clear() {
      const d = await db();
      await d.delete(PROGRESS_DB.store, PROGRESS_DB.key);
    },
  };
}
