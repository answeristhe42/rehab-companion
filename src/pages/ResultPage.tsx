import { useEffect, useState } from "preact/hooks";
import type { RehabCase, ReassessmentAction } from "@/domain/types";
import { REGION_LABELS, SEVERITY_LABELS, FOCUS_LABELS, douyinSearchUrl } from "@/domain/types";
import { store, useCases } from "@/app/store";

interface Props {
  caseId: number;
  onBack: () => void;
}

const SEVERITY_BADGE: Record<string, string> = {
  low: "badge-low",
  moderate: "badge-moderate",
  high: "badge-high",
};

/** 方案结果页：展示评估结论、训练计划、安全与随访，并可记录复评。 */
export function ResultPage({ caseId, onBack }: Props) {
  const { addReassessment } = useCases();
  const [record, setRecord] = useState<RehabCase | null>(null);
  const [reassessOpen, setReassessOpen] = useState(false);
  const [note, setNote] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    void store.get(caseId).then(setRecord);
  }, [caseId]);

  if (!record) {
    return (
      <div class="page">
        <div class="empty">
          <div class="emoji">⏳</div>
          <p>加载中…</p>
        </div>
      </div>
    );
  }

  const { result } = record;
  const { assessment, plan, risk } = result;
  const isRefer = plan.action === "refer";

  async function logReassessment(action: ReassessmentAction) {
    const updated = await addReassessment(caseId, action, note);
    if (updated) {
      setRecord(updated);
      setReassessOpen(false);
      setNote("");
      setToast("已记录复评");
      setTimeout(() => setToast(null), 1800);
    }
  }

  return (
    <div class="page">
      <div class={`plan-summary`} style={isRefer ? { background: "linear-gradient(135deg,#ef4444,#b91c1c)" } : {}}>
        <h2>{isRefer ? "建议先线下就医" : `${REGION_LABELS[assessment.region]}部位康复方案`}</h2>
        <p>{plan.summary}</p>
      </div>

      <div class="card">
        <div class="card-title">评估结论</div>
        <div class="kv">
          <span class="k">部位</span>
          <span class="v">{REGION_LABELS[assessment.region]}</span>
        </div>
        <div class="kv">
          <span class="k">严重程度</span>
          <span class="v">
            <span class={`badge ${SEVERITY_BADGE[assessment.severity]}`}>
              {SEVERITY_LABELS[assessment.severity]}
            </span>
          </span>
        </div>
        <div class="kv">
          <span class="k">首要目标</span>
          <span class="v">{FOCUS_LABELS[assessment.primaryDeficit]}</span>
        </div>
        <div class="kv">
          <span class="k">稳定度评分</span>
          <span class="v">{assessment.stabilityScore} / 3</span>
        </div>
        <div class="kv">
          <span class="k">活动度评分</span>
          <span class="v">{assessment.mobilityScore} / 3</span>
        </div>
        <div class="kv">
          <span class="k">最高疼痛</span>
          <span class="v">{assessment.maxPain} / 10</span>
        </div>
      </div>

      {risk.redFlags.length > 0 && (
        <div class="callout callout-danger">
          <strong>检测到风险信号：</strong>
          {risk.redFlags.join("、")}。{risk.note}
        </div>
      )}

      {isRefer ? (
        <div class="callout callout-warn">{risk.note}</div>
      ) : (
        <div class="card">
          <div class="card-title">训练计划</div>
          <div class="card-subtitle">按动作要领练习，注意安全提示</div>
          {plan.items.map((item) => (
            <div key={item.evidenceId} class="exercise-item">
              <h4>
                {item.title}
                <span class="badge badge-pending">
                  {item.sourceTag === "custom_verified" ? "基础稳妥" : "进阶"}
                </span>
              </h4>
              <div class="dosage">{item.dosage}</div>
              <ol class="cues">
                {item.cues.map((cue, i) => (
                  <li key={i}>{cue}</li>
                ))}
              </ol>
              <div class="precautions">⚠️ {item.precautions}</div>
              <div class="meta">
                <span>目标：{FOCUS_LABELS[item.focus]}</span>
                <a
                  href={douyinSearchUrl(item.demoSearch)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  搜索示范视频 ↗
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      <div class="card">
        <div class="card-title">安全边界</div>
        <div class="callout callout-info" style={{ marginBottom: 0 }}>
          <div style={{ marginBottom: "6px" }}>
            <strong>疼痛上限：</strong>
            {plan.safety.painLimit} / 10
          </div>
          <div style={{ marginBottom: "6px" }}>
            <strong>何时停止：</strong>
            {plan.safety.stopWhen}
          </div>
          <div>
            <strong>何时降级：</strong>
            {plan.safety.regressWhen}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-title">随访建议</div>
        {plan.followUp.reassessInDays > 0 ? (
          <p style={{ fontSize: "14px", color: "var(--slate-600)" }}>
            建议 {plan.followUp.reassessInDays} 天后复评。达标标准：
            {plan.followUp.successMetric}
          </p>
        ) : (
          <p style={{ fontSize: "14px", color: "var(--slate-600)" }}>
            {plan.followUp.successMetric}
          </p>
        )}
        <p style={{ fontSize: "13px", color: "var(--muted)", marginTop: "8px" }}>
          升级条件：{plan.followUp.escalateWhen}
        </p>

        {record.reassessments.length > 0 && (
          <div style={{ marginTop: "14px" }}>
            <div style={{ fontSize: "13px", fontWeight: 600, marginBottom: "8px" }}>
              复评记录（{record.reassessments.length}）
            </div>
            {record.reassessments.map((r) => (
              <div key={r.id} class="kv">
                <span class="k">
                  {r.action === "continue"
                    ? "继续"
                    : r.action === "regress"
                      ? "降级"
                      : "转诊"}
                  {r.note ? ` · ${r.note}` : ""}
                </span>
                <span class="v" style={{ fontWeight: 400, color: "var(--muted)" }}>
                  {r.createdAt.slice(0, 10)}
                </span>
              </div>
            ))}
          </div>
        )}

        {reassessOpen ? (
          <div style={{ marginTop: "14px" }}>
            <textarea
              placeholder="复评备注（选填）"
              value={note}
              onInput={(e) => setNote((e.target as HTMLTextAreaElement).value)}
            />
            <div class="btn-row" style={{ marginTop: "10px" }}>
              <button class="btn btn-ghost" onClick={() => logReassessment("continue")}>
                继续
              </button>
              <button class="btn btn-ghost" onClick={() => logReassessment("regress")}>
                降级
              </button>
              <button class="btn btn-ghost" onClick={() => logReassessment("refer")}>
                转诊
              </button>
            </div>
          </div>
        ) : (
          <button
            class="btn btn-primary"
            style={{ marginTop: "14px" }}
            onClick={() => setReassessOpen(true)}
          >
            记录一次复评
          </button>
        )}
      </div>

      <button class="btn btn-ghost" onClick={onBack}>
        返回
      </button>

      <p class="disclaimer">
        本工具提供的是基于通用康复知识的训练建议，不构成医疗诊断。
      </p>

      {toast && <div class="toast">{toast}</div>}
    </div>
  );
}
