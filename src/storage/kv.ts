import type { RehabCase } from "@/domain/types";

/**
 * 极简 KV 后端接口。LocalStore 通过它读写，方便在测试中用内存实现替换 IndexedDB。
 */
export interface KvBackend {
  getAll(): Promise<RehabCase[]>;
  put(value: RehabCase): Promise<void>;
  delete(id: number): Promise<void>;
  /** 读取元数据（如 nextId），不存在返回 null。 */
  getMeta(key: string): Promise<number | null>;
  setMeta(key: string, value: number): Promise<void>;
}

const DB_NAME = "rehab-companion";
const DB_VERSION = 1;
const CASE_STORE = "cases";
const META_STORE = "meta";

/** 基于 IndexedDB 的 KV 后端。仅在浏览器环境可用。 */
export class IndexedDbBackend implements KvBackend {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(CASE_STORE)) {
          db.createObjectStore(CASE_STORE, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(META_STORE)) {
          db.createObjectStore(META_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return this.dbPromise;
  }

  private async tx<T>(
    store: string,
    mode: IDBTransactionMode,
    fn: (s: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(store, mode);
      const request = fn(transaction.objectStore(store));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getAll(): Promise<RehabCase[]> {
    return this.tx(CASE_STORE, "readonly", (s) => s.getAll() as IDBRequest<RehabCase[]>);
  }

  async put(value: RehabCase): Promise<void> {
    await this.tx(CASE_STORE, "readwrite", (s) => s.put(value));
  }

  async delete(id: number): Promise<void> {
    await this.tx(CASE_STORE, "readwrite", (s) => s.delete(id));
  }

  async getMeta(key: string): Promise<number | null> {
    const value = await this.tx(META_STORE, "readonly", (s) => s.get(key) as IDBRequest<number | undefined>);
    return value ?? null;
  }

  async setMeta(key: string, value: number): Promise<void> {
    await this.tx(META_STORE, "readwrite", (s) => s.put(value, key));
  }
}

/** 内存 KV 后端，用于测试与 SSR 占位。 */
export class MemoryBackend implements KvBackend {
  private cases = new Map<number, RehabCase>();
  private meta = new Map<string, number>();

  async getAll(): Promise<RehabCase[]> {
    return [...this.cases.values()].map((c) => structuredClone(c));
  }
  async put(value: RehabCase): Promise<void> {
    this.cases.set(value.id, structuredClone(value));
  }
  async delete(id: number): Promise<void> {
    this.cases.delete(id);
  }
  async getMeta(key: string): Promise<number | null> {
    return this.meta.get(key) ?? null;
  }
  async setMeta(key: string, value: number): Promise<void> {
    this.meta.set(key, value);
  }
}
