import { useMemo, useState } from "preact/hooks";
import { rehabMaterials } from "@/domain/materials";
import { REGION_LABELS, FOCUS_LABELS, douyinSearchUrl, type Region } from "@/domain/types";

const REGIONS: (Region | "all")[] = ["all", "knee", "hip", "pelvis", "foot", "ankle"];

/** 素材库浏览页：按部位筛选训练动作，查看完整要领。 */
export function MaterialsPage() {
  const [filter, setFilter] = useState<Region | "all">("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  const list = useMemo(
    () => (filter === "all" ? rehabMaterials : rehabMaterials.filter((m) => m.region === filter)),
    [filter],
  );

  const basic = rehabMaterials.filter((m) => m.sourceTag === "custom_verified").length;

  return (
    <div class="page">
      <div class="card">
        <div class="card-title">训练素材库</div>
        <div class="card-subtitle">
          共 {rehabMaterials.length} 个动作 · {basic} 个基础动作 · 覆盖 5 个部位
        </div>
        <div class="chips">
          {REGIONS.map((r) => (
            <div
              key={r}
              class={`chip ${filter === r ? "selected" : ""}`}
              onClick={() => setFilter(r)}
            >
              {r === "all" ? "全部" : REGION_LABELS[r]}
            </div>
          ))}
        </div>
      </div>

      <div class="card">
        {list.map((m) => {
          const open = expanded === m.id;
          return (
            <div key={m.id} class="exercise-item">
              <h4 onClick={() => setExpanded(open ? null : m.id)} style={{ cursor: "pointer" }}>
                {m.title}
                <span class="badge badge-pending">
                  {m.sourceTag === "custom_verified" ? "基础稳妥" : "进阶"}
                </span>
              </h4>
              <div class="dosage">{m.dosage}</div>
              {open && (
                <>
                  <ol class="cues">
                    {m.cues.map((cue, i) => (
                      <li key={i}>{cue}</li>
                    ))}
                  </ol>
                  <div class="precautions">⚠️ {m.precautions}</div>
                </>
              )}
              <div class="meta">
                <span>{REGION_LABELS[m.region]}</span>
                <span>目标：{FOCUS_LABELS[m.focus]}</span>
                <a
                  href={douyinSearchUrl(m.demoSearch)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  示范 ↗
                </a>
                <span
                  style={{ cursor: "pointer", color: "var(--primary)" }}
                  onClick={() => setExpanded(open ? null : m.id)}
                >
                  {open ? "收起" : "查看要领"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <p class="disclaimer">
        本素材库为通用康复训练参考，不替代医生或康复师的个体化诊断。
        训练前请阅读每个动作的剂量与安全提示，量力而行。
      </p>
    </div>
  );
}
