import type {
  CaseInput,
  CaseResult,
  Focus,
  Material,
  PlanItem,
  Region,
  RegionTest,
  Severity,
  TestResult,
} from "./types";
import { REGION_LABELS } from "./types";
import { rehabMaterials, supportedRegions } from "./materials";

const SUPPORTED_AGE_RANGES = new Set(["adult", "teen", "senior"]);

/** 输入校验失败时抛出，带 statusCode 便于上层统一处理。 */
export class CaseValidationError extends Error {
  readonly statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = "CaseValidationError";
  }
}

/**
 * 返回某部位的标准四项测试题目。
 *
 * 足/踝有部位专属题面，其余部位走通用模板。
 * 题目 id 统一以 `${region}_` 前缀，供输入校验匹配。
 */
export function getTestsForRegion(region: Region): RegionTest[] {
  const specific = REGION_SPECIFIC_TESTS[region];
  const label = REGION_LABELS[region] ?? region;
  const specs = specific ?? [
    { idSuffix: "single_leg_balance", label: `${label}单腿稳定`, kind: "stability" as const },
    { idSuffix: "bridge_control", label: `${label}支撑控制`, kind: "stability" as const },
    { idSuffix: "rotation_mobility", label: `${label}旋转活动度`, kind: "mobility" as const },
    { idSuffix: "flexor_length", label: `${label}链路活动度`, kind: "mobility" as const },
  ];
  return specs.map((spec) => ({
    id: `${region}_${spec.idSuffix}`,
    label: spec.label,
    kind: spec.kind,
  }));
}

interface TestSpec {
  idSuffix: string;
  label: string;
  kind: "stability" | "mobility";
}

const REGION_SPECIFIC_TESTS: Partial<Record<Region, TestSpec[]>> = {
  foot: [
    { idSuffix: "single_leg_balance", label: "足弓短足控制", kind: "stability" },
    { idSuffix: "bridge_control", label: "足趾支撑控制", kind: "stability" },
    { idSuffix: "rotation_mobility", label: "足底筋膜活动度", kind: "mobility" },
    { idSuffix: "flexor_length", label: "足弓-小腿链路活动度", kind: "mobility" },
  ],
  ankle: [
    { idSuffix: "single_leg_balance", label: "踝单腿平衡控制", kind: "stability" },
    { idSuffix: "bridge_control", label: "踝稳定支撑控制", kind: "stability" },
    { idSuffix: "rotation_mobility", label: "踝旋转控制", kind: "mobility" },
    { idSuffix: "flexor_length", label: "踝背屈活动度", kind: "mobility" },
  ],
};

/**
 * 核心评估：根据用户主诉与分区测试结果，生成可追溯的康复方案。
 *
 * 全程不自动补测，所有分数来自用户填写。出现红旗风险、剧痛或重度
 * 评级时建议转线下就医而非给训练方案。
 */
export function evaluateCase(input: CaseInput): CaseResult {
  validateCaseInput(input);

  const region = input.confirmedRegion;
  const tests = input.tests;

  const stability = averageScore(
    tests.filter((t) => /stability|squat|step|balance|bridge|control/i.test(t.id)),
  );
  const mobility = averageScore(
    tests.filter((t) => /mobility|length|rotation|chain/i.test(t.id)),
  );
  const maxPain = Math.max(input.intake.maxPain, ...tests.map((t) => Number(t.pain)));
  const primaryDeficit: Focus = stability <= mobility ? "stability" : "mobility";
  const severity = severityFrom(maxPain, Math.min(stability, mobility));
  const referralSuggested =
    input.intake.redFlags.length > 0 || maxPain >= 8 || severity === "high";

  const materials = referralSuggested ? [] : selectMaterials(region, primaryDeficit);
  const retestIds = tests.map((t) => String(t.id));

  const items: PlanItem[] = materials.map((m) => ({
    evidenceId: m.id,
    title: m.title,
    focus: m.focus,
    stage: m.stage,
    dosage: m.dosage,
    sourceTag: m.sourceTag,
    cues: m.cues,
    precautions: m.precautions,
    demoSearch: m.demoSearch,
    confidence: m.confidence,
  }));

  return {
    assessment: {
      region,
      severity,
      primaryDeficit,
      stabilityScore: round2(stability),
      mobilityScore: round2(mobility),
      maxPain,
    },
    hierarchy: {
      region,
      focus: primaryDeficit,
      stage: severity === "high" ? "protect" : "early",
      rationale: "由用户填写的疼痛、稳定度和活动度测试分数计算，不自动补测。",
    },
    risk: {
      redFlags: input.intake.redFlags,
      referralSuggested,
      note: "若出现急性外伤、夜间痛、麻木放射痛或持续加重，应先线下就医。",
    },
    evidence: materials.map((m) => ({
      id: m.id,
      title: m.title,
      demoSearch: m.demoSearch,
      sourceTag: m.sourceTag,
      confidence: m.confidence,
    })),
    plan: {
      action: referralSuggested ? "refer" : "exercise",
      summary: referralSuggested
        ? "暂停训练并优先线下就医，待红旗风险排除后再进入康复计划。"
        : `${REGION_LABELS[region] ?? region}部位以${
            primaryDeficit === "stability" ? "稳定控制" : "活动度"
          }为首要目标。`,
      safety: referralSuggested ? referralSafety() : exerciseSafety(),
      followUp: referralSuggested
        ? {
            reassessInDays: 0,
            successMetric: "完成线下风险排查并获得可训练建议。",
            escalateWhen: "未完成线下评估前不进入训练计划。",
            retestIds,
          }
        : {
            reassessInDays: 7,
            successMetric: "疼痛不超过 3/10，稳定度或活动度测试至少提升 1 分。",
            escalateWhen: "连续 7 天无改善、疼痛升高或出现红旗风险时，转线下评估。",
            retestIds,
          },
      items,
    },
  };
}

function exerciseSafety() {
  return {
    painLimit: 3,
    stopWhen: "训练中疼痛超过 3/10、出现麻木放射痛、夜间痛或症状持续加重时停止。",
    regressWhen: "动作不稳定或疼痛接近上限时，减少次数、缩小幅度，并退回上一阶段。",
  };
}

function referralSafety() {
  return {
    painLimit: 0,
    stopWhen: "暂停训练，优先线下就医或由专业人员排除风险后再恢复。",
    regressWhen: "不要自行降级训练；先完成风险排查。",
  };
}

function validateCaseInput(input: CaseInput): void {
  if (!input || typeof input !== "object") {
    throw new CaseValidationError("case input is required");
  }
  const intake = input.intake;
  if (!intake || typeof intake !== "object") {
    throw new CaseValidationError("structured intake is required");
  }
  if (
    !Array.isArray(intake.triggers) ||
    !Array.isArray(intake.redFlags) ||
    !Array.isArray(intake.symptomRegions)
  ) {
    throw new CaseValidationError("intake list fields must be arrays");
  }
  if (!isFiniteNumber(intake.symptomDays) || !isFiniteNumber(intake.maxPain)) {
    throw new CaseValidationError("numeric intake values are required");
  }
  if (!isWithinRange(intake.symptomDays, 0, Number.POSITIVE_INFINITY)) {
    throw new CaseValidationError("symptomDays out of range");
  }
  if (!isWithinRange(intake.maxPain, 0, 10)) {
    throw new CaseValidationError("maxPain out of range");
  }
  if (!SUPPORTED_AGE_RANGES.has(intake.ageRange)) {
    throw new CaseValidationError(`unsupported ageRange: ${intake.ageRange}`);
  }
  if (!input.confirmedRegion) {
    throw new CaseValidationError("confirmedRegion is required");
  }
  if (!supportedRegions.has(input.confirmedRegion)) {
    throw new CaseValidationError(`unsupported region: ${input.confirmedRegion}`);
  }
  if (!intake.symptomRegions.includes(input.confirmedRegion)) {
    throw new CaseValidationError("confirmedRegion must be included in symptomRegions");
  }
  if (!Array.isArray(input.tests) || input.tests.length < 4) {
    throw new CaseValidationError("four structured region tests are required");
  }
  for (const test of input.tests) {
    if (!test || typeof test !== "object") {
      throw new CaseValidationError("each test must be an object");
    }
    if (!isFiniteNumber(test.score) || !isFiniteNumber(test.pain)) {
      throw new CaseValidationError("each test needs numeric score and pain");
    }
    if (!isWithinRange(test.score, 0, 3)) {
      throw new CaseValidationError("test score out of range");
    }
    if (!isWithinRange(test.pain, 0, 10)) {
      throw new CaseValidationError("test pain out of range");
    }
    if (!String(test.id ?? "").startsWith(`${input.confirmedRegion}_`)) {
      throw new CaseValidationError(`test region mismatch: ${test.id}`);
    }
  }
  const expected = getTestsForRegion(input.confirmedRegion)
    .map((t) => t.id)
    .sort();
  const submitted = input.tests.map((t) => String(t.id ?? "")).sort();
  if (
    submitted.length !== expected.length ||
    submitted.some((id, i) => id !== expected[i])
  ) {
    throw new CaseValidationError("structured region tests must match expected test set");
  }
}

function isFiniteNumber(value: unknown): boolean {
  return String(value ?? "").trim() !== "" && Number.isFinite(Number(value));
}

function isWithinRange(value: number, min: number, max: number): boolean {
  const n = Number(value);
  return n >= min && n <= max;
}

function averageScore(items: TestResult[]): number {
  const source = items.length > 0 ? items : [{ id: "", score: 2, pain: 0 }];
  return source.reduce((sum, item) => sum + Number(item.score), 0) / source.length;
}

function severityFrom(maxPain: number, minScore: number): Severity {
  if (maxPain >= 7 || minScore <= 0.75) return "high";
  if (maxPain >= 4 || minScore <= 1.75) return "moderate";
  return "low";
}

/** 按来源层级与缺陷匹配度排序，取前 3 条素材。 */
function selectMaterials(region: Region, focus: Focus): Material[] {
  const strict = rehabMaterials.filter(
    (m) => m.region === region && m.sourceTag === "custom_verified",
  );
  const provisional = rehabMaterials.filter(
    (m) => m.region === region && m.sourceTag === "provisional_verified",
  );
  return [...strict, ...provisional]
    .sort((a, b) => {
      const aFocus = a.focus === focus ? 0 : 1;
      const bFocus = b.focus === focus ? 0 : 1;
      return aFocus - bFocus || b.confidence - a.confidence;
    })
    .slice(0, 3);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
