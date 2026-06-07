import type { RehabCase, CaseInput, CaseResult, Reassessment } from "@/domain/types";

/**
 * 病例存储接口。
 *
 * 这是数据层的核心抽象：UI 只依赖此接口，不关心数据存在本地还是云端。
 * 首版用 IndexedDB 实现（{@link LocalStore}），后续接入云同步时只需提供
 * 另一个实现或在 LocalStore 之上叠加 {@link CloudAdapter}，UI 无需改动。
 */
export interface CaseStore {
  /** 列出全部病例，按创建时间倒序。 */
  list(): Promise<RehabCase[]>;
  /** 按 id 读取单个病例，不存在返回 null。 */
  get(id: number): Promise<RehabCase | null>;
  /** 用评估输入与结果创建新病例，返回完整记录。 */
  create(input: CaseInput, result: CaseResult): Promise<RehabCase>;
  /** 向指定病例追加一条复评记录，返回更新后的病例；病例不存在返回 null。 */
  appendReassessment(
    caseId: number,
    action: Reassessment["action"],
    note: string,
  ): Promise<RehabCase | null>;
  /** 删除单个病例。 */
  remove(id: number): Promise<void>;
  /** 导出全部数据（用于备份 / 后续云同步上行）。 */
  exportAll(): Promise<RehabCase[]>;
  /** 导入数据（用于恢复备份 / 后续云同步下行），按 id 合并，rev 高者胜。 */
  importAll(cases: RehabCase[]): Promise<void>;
}

/**
 * 云同步适配器接口（首版预留，不实现）。
 *
 * 后续接入 Supabase / Cloudflare 时实现此接口，配合本地 store 做
 * 双向同步。基于 RehabCase.rev 与 updatedAt 做 last-write-wins 冲突解决。
 */
export interface CloudAdapter {
  /** 拉取自指定时间戳以来云端变更的病例。 */
  pull(since: string | null): Promise<RehabCase[]>;
  /** 推送本地变更到云端，返回服务端确认后的记录。 */
  push(cases: RehabCase[]): Promise<RehabCase[]>;
}
