import type { CaseInput, CaseResult, RehabCase, Reassessment } from "@/domain/types";
import type { CaseStore } from "./types";
import { type KvBackend, IndexedDbBackend, MemoryBackend } from "./kv";

const NEXT_ID_KEY = "nextId";

/**
 * 本地病例存储，基于可替换的 KV 后端。
 *
 * 默认在浏览器使用 IndexedDB，在非浏览器环境（测试/SSR）退回内存后端。
 * 所有写操作维护单调递增的 nextId，并更新 rev / updatedAt 供后续云同步。
 */
export class LocalStore implements CaseStore {
  private backend: KvBackend;

  constructor(backend?: KvBackend) {
    this.backend = backend ?? defaultBackend();
  }

  async list(): Promise<RehabCase[]> {
    const all = await this.backend.getAll();
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
  }

  async get(id: number): Promise<RehabCase | null> {
    const all = await this.backend.getAll();
    return all.find((c) => c.id === id) ?? null;
  }

  async create(input: CaseInput, result: CaseResult): Promise<RehabCase> {
    const id = await this.allocateId();
    const now = new Date().toISOString();
    const record: RehabCase = {
      id,
      input: structuredClone(input),
      result: structuredClone(result),
      reassessments: [],
      createdAt: now,
      updatedAt: now,
      rev: 1,
    };
    await this.backend.put(record);
    return structuredClone(record);
  }

  async appendReassessment(
    caseId: number,
    action: Reassessment["action"],
    note: string,
  ): Promise<RehabCase | null> {
    const record = await this.get(caseId);
    if (!record) return null;
    const nextReassessId =
      record.reassessments.reduce((max, r) => Math.max(max, r.id), 0) + 1;
    const reassessment: Reassessment = {
      id: nextReassessId,
      action,
      note,
      createdAt: new Date().toISOString(),
    };
    const updated: RehabCase = {
      ...record,
      reassessments: [...record.reassessments, reassessment],
      updatedAt: reassessment.createdAt,
      rev: record.rev + 1,
    };
    await this.backend.put(updated);
    return structuredClone(updated);
  }

  async remove(id: number): Promise<void> {
    await this.backend.delete(id);
  }

  async exportAll(): Promise<RehabCase[]> {
    return this.list();
  }

  /** 按 id 合并导入数据，rev 高者胜（last-write-wins 的基础）。 */
  async importAll(cases: RehabCase[]): Promise<void> {
    const existing = new Map((await this.backend.getAll()).map((c) => [c.id, c]));
    let maxId = (await this.backend.getMeta(NEXT_ID_KEY)) ?? 1;
    for (const incoming of cases) {
      const current = existing.get(incoming.id);
      if (!current || incoming.rev > current.rev) {
        await this.backend.put(structuredClone(incoming));
      }
      maxId = Math.max(maxId, incoming.id + 1);
    }
    await this.backend.setMeta(NEXT_ID_KEY, maxId);
  }

  /** 分配下一个病例 id，从已有数据的最大 id 之后继续，避免冲突。 */
  private async allocateId(): Promise<number> {
    const stored = await this.backend.getMeta(NEXT_ID_KEY);
    const all = await this.backend.getAll();
    const maxExisting = all.reduce((max, c) => Math.max(max, c.id), 0);
    const next = Math.max(stored ?? 1, maxExisting + 1);
    await this.backend.setMeta(NEXT_ID_KEY, next + 1);
    return next;
  }
}

function defaultBackend(): KvBackend {
  if (typeof indexedDB !== "undefined") {
    return new IndexedDbBackend();
  }
  return new MemoryBackend();
}
