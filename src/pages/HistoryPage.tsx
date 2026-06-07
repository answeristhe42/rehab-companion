import { REGION_LABELS, SEVERITY_LABELS } from "@/domain/types";
import {
  computeFollowUp,
  FOLLOW_UP_STATUS_LABELS,
  NEXT_OPERATION_LABELS,
} from "@/domain/follow-up";
import { useCases } from "@/app/store";

interface Props {
  onOpen: (caseId: number) => void;
  onNew: () => void;
}

const STATUS_BADGE: Record<string, string> = {
  pending: "badge-pending",
  overdue: "badge-overdue",
  completed: "badge-completed",
  none: "badge-none",
};

/** 历史病例与随访列表。逾期优先排序。 */
export function HistoryPage({ onOpen, onNew }: Props) {
  const { cases, loading } = useCases();

  if (loading) {
    return (
      <div class="page">
        <div class="empty">
          <div class="emoji">⏳</div>
          <p>加载中…</p>
        </div>
      </div>
    );
  }

  if (cases.length === 0) {
    return (
      <div class="page">
        <div class="empty">
          <div class="emoji">📋</div>
          <p>还没有评估记录。开始第一次评估，了解你的康复方向。</p>
          <button class="btn btn-primary" onClick={onNew}>
            开始评估
          </button>
        </div>
      </div>
    );
  }

  // 计算随访并按操作紧急度排序：逾期 > 待随访 > 已复评 > 无。
  const urgency: Record<string, number> = { overdue: 0, pending: 1, completed: 2, none: 3 };
  const rows = cases
    .map((c) => ({ c, follow: computeFollowUp(c) }))
    .sort((a, b) => urgency[a.follow.status]! - urgency[b.follow.status]!);

  const overdueCount = rows.filter((r) => r.follow.status === "overdue").length;
  const pendingCount = rows.filter((r) => r.follow.status === "pending").length;

  return (
    <div class="page">
      <div class="card">
        <div class="row-between" style={{ marginBottom: "10px" }}>
          <div class="card-title" style={{ marginBottom: 0 }}>
            随访概览
          </div>
          <button
            class="btn btn-primary"
            style={{ width: "auto", padding: "8px 16px", fontSize: "14px" }}
            onClick={onNew}
          >
            ＋ 新评估
          </button>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          <div class="callout callout-danger" style={{ flex: 1, marginBottom: 0, textAlign: "center" }}>
            <div style={{ fontSize: "24px", fontWeight: 700 }}>{overdueCount}</div>
            <div style={{ fontSize: "12px" }}>已逾期</div>
          </div>
          <div class="callout callout-info" style={{ flex: 1, marginBottom: 0, textAlign: "center" }}>
            <div style={{ fontSize: "24px", fontWeight: 700 }}>{pendingCount}</div>
            <div style={{ fontSize: "12px" }}>待随访</div>
          </div>
          <div class="callout" style={{ flex: 1, marginBottom: 0, textAlign: "center", background: "var(--slate-100)" }}>
            <div style={{ fontSize: "24px", fontWeight: 700 }}>{cases.length}</div>
            <div style={{ fontSize: "12px", color: "var(--muted)" }}>总病例</div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-title">病例记录</div>
        {rows.map(({ c, follow }) => (
          <div key={c.id} class="case-row" onClick={() => onOpen(c.id)}>
            <div class="case-main">
              <h4>
                {REGION_LABELS[c.result.assessment.region]}部位 ·{" "}
                {SEVERITY_LABELS[c.result.assessment.severity]}
              </h4>
              <div class="sub">
                {c.createdAt.slice(0, 10)} ·{" "}
                {follow.status === "overdue"
                  ? `逾期 ${follow.daysOverdue} 天`
                  : NEXT_OPERATION_LABELS[follow.nextOperation]}
              </div>
            </div>
            <span class={`badge ${STATUS_BADGE[follow.status]}`}>
              {FOLLOW_UP_STATUS_LABELS[follow.status]}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
