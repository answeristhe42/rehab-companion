import { useState } from "preact/hooks";
import type {
  AgeRange,
  CaseInput,
  Region,
  TestResult,
} from "@/domain/types";
import { REGION_LABELS } from "@/domain/types";
import { getTestsForRegion, evaluateCase, CaseValidationError } from "@/domain/engine";
import { useCases } from "@/app/store";

const REGIONS: Region[] = ["knee", "hip", "pelvis", "foot", "ankle"];
const AGE_OPTIONS: { value: AgeRange; label: string }[] = [
  { value: "teen", label: "青少年" },
  { value: "adult", label: "成人" },
  { value: "senior", label: "中老年" },
];
const TRIGGER_OPTIONS = ["久坐", "运动后", "上下楼梯", "晨起僵硬", "负重", "受凉"];
const RED_FLAG_OPTIONS = [
  "急性外伤",
  "夜间痛",
  "麻木放射痛",
  "持续加重",
  "关节肿胀发热",
  "无法负重",
];

interface Props {
  onComplete: (caseId: number) => void;
}

/** 评估向导：主诉 → 测试 → 生成方案。 */
export function AssessPage({ onComplete }: Props) {
  const { create } = useCases();
  const [step, setStep] = useState(0);

  // 主诉状态
  const [ageRange, setAgeRange] = useState<AgeRange>("adult");
  const [symptomDays, setSymptomDays] = useState("");
  const [maxPain, setMaxPain] = useState(2);
  const [triggers, setTriggers] = useState<string[]>([]);
  const [redFlags, setRedFlags] = useState<string[]>([]);
  const [region, setRegion] = useState<Region | null>(null);

  // 测试状态
  const [scores, setScores] = useState<Record<string, { score: number; pain: number }>>({});
  const [error, setError] = useState<string | null>(null);

  const tests = region ? getTestsForRegion(region) : [];

  function toggle(list: string[], setList: (v: string[]) => void, value: string) {
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  }

  const intakeValid =
    region !== null && symptomDays.trim() !== "" && Number(symptomDays) >= 0;
  const testsComplete = tests.every((t) => scores[t.id] !== undefined);

  async function submit() {
    if (!region) return;
    setError(null);
    const testResults: TestResult[] = tests.map((t) => ({
      id: t.id,
      score: scores[t.id]?.score ?? 0,
      pain: scores[t.id]?.pain ?? 0,
    }));
    const input: CaseInput = {
      intake: {
        ageRange,
        symptomDays: Number(symptomDays),
        maxPain,
        triggers,
        redFlags,
        symptomRegions: [region],
      },
      confirmedRegion: region,
      tests: testResults,
    };
    try {
      const result = evaluateCase(input);
      const created = await create(input, result);
      onComplete(created.id);
    } catch (e) {
      setError(e instanceof CaseValidationError ? e.message : "评估失败，请检查输入");
    }
  }

  return (
    <div class="page">
      <div class="steps">
        {[0, 1, 2].map((i) => (
          <div key={i} class={`step-dot ${i <= step ? "active" : ""}`} />
        ))}
      </div>

      {step === 0 && (
        <div class="card">
          <div class="card-title">第一步 · 基本情况</div>
          <div class="card-subtitle">填写主诉，帮助我们理解你的不适</div>

          <div class="field">
            <label>年龄段</label>
            <div class="chips">
              {AGE_OPTIONS.map((o) => (
                <div
                  key={o.value}
                  class={`chip ${ageRange === o.value ? "selected" : ""}`}
                  onClick={() => setAgeRange(o.value)}
                >
                  {o.label}
                </div>
              ))}
            </div>
          </div>

          <div class="field">
            <label>不适部位</label>
            <div class="chips">
              {REGIONS.map((r) => (
                <div
                  key={r}
                  class={`chip ${region === r ? "selected" : ""}`}
                  onClick={() => setRegion(r)}
                >
                  {REGION_LABELS[r]}
                </div>
              ))}
            </div>
          </div>

          <div class="field">
            <label>
              症状持续天数
              <span class="hint">大约多少天，填数字即可</span>
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={symptomDays}
              placeholder="例如 14"
              onInput={(e) => setSymptomDays((e.target as HTMLInputElement).value)}
            />
          </div>

          <div class="field">
            <label>最高疼痛程度：{maxPain} / 10</label>
            <input
              type="range"
              min={0}
              max={10}
              value={maxPain}
              onInput={(e) => setMaxPain(Number((e.target as HTMLInputElement).value))}
              style={{ width: "100%" }}
            />
          </div>

          <div class="field">
            <label>
              诱发因素
              <span class="hint">可多选</span>
            </label>
            <div class="chips">
              {TRIGGER_OPTIONS.map((t) => (
                <div
                  key={t}
                  class={`chip ${triggers.includes(t) ? "selected" : ""}`}
                  onClick={() => toggle(triggers, setTriggers, t)}
                >
                  {t}
                </div>
              ))}
            </div>
          </div>

          <div class="field">
            <label>
              风险信号
              <span class="hint">出现以下任一情况建议先线下就医</span>
            </label>
            <div class="chips">
              {RED_FLAG_OPTIONS.map((t) => (
                <div
                  key={t}
                  class={`chip danger ${redFlags.includes(t) ? "selected" : ""}`}
                  onClick={() => toggle(redFlags, setRedFlags, t)}
                >
                  {t}
                </div>
              ))}
            </div>
          </div>

          <button
            class="btn btn-primary"
            disabled={!intakeValid}
            onClick={() => setStep(1)}
          >
            下一步
          </button>
        </div>
      )}

      {step === 1 && region && (
        <div class="card">
          <div class="card-title">第二步 · {REGION_LABELS[region]}部位测试</div>
          <div class="card-subtitle">
            完成 4 项动作，为每项打分。完成质量 0-3，疼痛 0-10
          </div>

          {tests.map((t) => (
            <div key={t.id} class="field">
              <label>{t.label}</label>
              <div style={{ marginBottom: "8px" }}>
                <div class="hint" style={{ marginBottom: "4px" }}>
                  完成质量（0=做不到，3=轻松标准）
                </div>
                <div class="score-pills">
                  {[0, 1, 2, 3].map((s) => (
                    <button
                      key={s}
                      class={`score-pill ${scores[t.id]?.score === s ? "selected" : ""}`}
                      onClick={() =>
                        setScores((prev) => ({
                          ...prev,
                          [t.id]: { score: s, pain: prev[t.id]?.pain ?? 0 },
                        }))
                      }
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div class="hint" style={{ marginBottom: "4px" }}>
                  动作时疼痛
                </div>
                <div class="score-pills" style={{ flexWrap: "wrap", gap: "5px" }}>
                  {[0, 2, 4, 6, 8, 10].map((p) => (
                    <button
                      key={p}
                      class={`score-pill pain ${scores[t.id]?.pain === p ? "selected" : ""}`}
                      onClick={() =>
                        setScores((prev) => ({
                          ...prev,
                          [t.id]: { score: prev[t.id]?.score ?? 0, pain: p },
                        }))
                      }
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}

          <div class="btn-row">
            <button class="btn btn-ghost" onClick={() => setStep(0)}>
              上一步
            </button>
            <button
              class="btn btn-primary"
              disabled={!testsComplete}
              onClick={() => {
                setStep(2);
                void submit();
              }}
            >
              生成方案
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div class="card">
          {error ? (
            <>
              <div class="callout callout-danger">{error}</div>
              <button class="btn btn-ghost" onClick={() => setStep(1)}>
                返回修改
              </button>
            </>
          ) : (
            <div class="empty">
              <div class="emoji">⏳</div>
              <p>正在生成你的康复方案…</p>
            </div>
          )}
        </div>
      )}

      <p class="disclaimer">
        本工具提供的是基于通用康复知识的训练建议，不构成医疗诊断。
        如有急性损伤或持续加重，请及时线下就医。
      </p>
    </div>
  );
}
