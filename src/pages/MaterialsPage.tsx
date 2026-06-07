import { useMemo, useState } from "preact/hooks";
import { rehabMaterials } from "@/domain/materials";
import { REGION_LABELS, FOCUS_LABELS, type Region } from "@/domain/types";

const REGIONS: (Region | "all")[] = ["all", "knee", "hip", "pelvis", "foot", "ankle"];

/** 素材库浏览页：按部位筛选可推荐训练动作。 */
export function MaterialsPage() {
  const [filter, setFilter] = useState<Region | "all">("all");

  const list = useMemo(
    () => (filter === "all" ? rehabMaterials : rehabMaterials.filter((m) => m.region === filter)),
    [filter],
  );

  const approved = rehabMaterials.filter((m) => m.sourceTag === "custom_verified").length;

  return (
    <div class="page">
      <div class="card">
        <div class="card-title">训练素材库</div>
        <div class="card-subtitle">
          共 {rehabMaterials.length} 个动作 · {approved} 个严格审核 · 覆盖 5 个部位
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
        {list.map((m) => (
          <div key={m.id} class="exercise-item">
            <h4>
              {m.title}
              <span class="badge badge-pending">
                {m.sourceTag === "custom_verified" ? "严格审核" : "暂定验证"}
              </span>
            </h4>
            <div class="dosage">{m.dosage}</div>
            <div class="meta">
              <span>{REGION_LABELS[m.region]}</span>
              <span>目标：{FOCUS_LABELS[m.focus]}</span>
              <span>置信度 {(m.confidence * 100).toFixed(0)}%</span>
              <a href={m.videoUrl} target="_blank" rel="noopener noreferrer">
                示范 ↗
              </a>
            </div>
          </div>
        ))}
      </div>

      <p class="disclaimer">
        素材来源经人工复核，标注可追溯视频证据与置信度。
        训练前请阅读每个动作的剂量与安全提示。
      </p>
    </div>
  );
}
