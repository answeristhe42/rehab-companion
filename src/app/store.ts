import { useState, useEffect, useCallback } from "preact/hooks";
import { LocalStore } from "@/storage/local-store";
import type { CaseStore } from "@/storage/types";
import type { CaseInput, CaseResult, RehabCase, Reassessment } from "@/domain/types";

// 单例本地存储。后续接云同步时，这里替换为带 CloudAdapter 的复合 store。
const store: CaseStore = new LocalStore();

/**
 * 病例数据的全局 hook。
 *
 * 维护内存中的病例列表并与底层存储同步。所有组件共享同一份数据视图，
 * 写操作后自动刷新。
 */
export function useCases() {
  const [cases, setCases] = useState<RehabCase[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const list = await store.list();
    setCases(list);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const create = useCallback(
    async (input: CaseInput, result: CaseResult) => {
      const created = await store.create(input, result);
      await refresh();
      return created;
    },
    [refresh],
  );

  const addReassessment = useCallback(
    async (caseId: number, action: Reassessment["action"], note: string) => {
      const updated = await store.appendReassessment(caseId, action, note);
      await refresh();
      return updated;
    },
    [refresh],
  );

  const remove = useCallback(
    async (id: number) => {
      await store.remove(id);
      await refresh();
    },
    [refresh],
  );

  return { cases, loading, create, addReassessment, remove, refresh };
}

export { store };
