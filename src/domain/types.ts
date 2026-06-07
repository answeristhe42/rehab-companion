/**
 * 领域核心类型定义。
 *
 * 这一层不依赖任何 UI 或存储实现，是产品的「规则中心」：
 * 评估引擎、素材库、病例存储都围绕这些类型协作。
 */

/** 支持的身体部位。后续扩展新部位只需在此追加。 */
export type Region = "knee" | "hip" | "pelvis" | "foot" | "ankle";

/** 训练首要目标维度。 */
export type Focus = "stability" | "mobility" | "strength" | "chain";

/** 训练阶段，由轻到重。 */
export type Stage = "protect" | "early" | "support" | "progression";

/** 素材来源可信层级。strict 为人工严格审核，provisional 为暂定验证。 */
export type SourceTag = "custom_verified" | "provisional_verified";

/** 年龄段，影响后续个性化（首版仅作记录与校验）。 */
export type AgeRange = "teen" | "adult" | "senior";

/** 严重程度分级。 */
export type Severity = "low" | "moderate" | "high";

/** 方案动作：训练 or 转线下就医。 */
export type PlanAction = "exercise" | "refer";

/** 单条康复素材（训练动作）。 */
export interface Material {
  id: string;
  region: Region;
  focus: Focus;
  title: string;
  sourceTag: SourceTag;
  /** 可追溯的视频证据来源标识。 */
  awemeId: string;
  videoUrl: string;
  /** 置信度 0-1，用于排序。 */
  confidence: number;
  stage: Stage;
  /** 训练剂量与安全提示文本。 */
  dosage: string;
}

/** 单项分区测试定义（题目）。 */
export interface RegionTest {
  id: string;
  label: string;
  kind: "stability" | "mobility";
}

/** 用户填写的单项测试结果。 */
export interface TestResult {
  id: string;
  /** 动作完成质量 0-3。 */
  score: number;
  /** 该动作引发的疼痛 0-10。 */
  pain: number;
}

/** 结构化主诉录入。 */
export interface Intake {
  ageRange: AgeRange;
  /** 症状持续天数。 */
  symptomDays: number;
  /** 最高疼痛 0-10。 */
  maxPain: number;
  /** 诱发因素自由标签。 */
  triggers: string[];
  /** 红旗风险信号（出现任一即建议转诊）。 */
  redFlags: string[];
  /** 用户主观感觉不适的部位集合。 */
  symptomRegions: Region[];
}

/** 一次评估的完整输入。 */
export interface CaseInput {
  intake: Intake;
  /** 经确认聚焦的主部位，必须包含于 symptomRegions。 */
  confirmedRegion: Region;
  /** 该部位的四项结构化测试结果。 */
  tests: TestResult[];
}

/** 评估方案中的单条训练项。 */
export interface PlanItem {
  evidenceId: string;
  title: string;
  focus: Focus;
  stage: Stage;
  dosage: string;
  sourceTag: SourceTag;
  awemeId: string;
  videoUrl: string;
  confidence: number;
}

/** 安全边界提示。 */
export interface SafetyGuidance {
  painLimit: number;
  stopWhen: string;
  regressWhen: string;
}

/** 随访建议。 */
export interface FollowUpGuidance {
  reassessInDays: number;
  successMetric: string;
  escalateWhen: string;
  retestIds: string[];
}

/** 评估结果（由 evaluateCase 生成）。 */
export interface CaseResult {
  assessment: {
    region: Region;
    severity: Severity;
    primaryDeficit: Focus;
    stabilityScore: number;
    mobilityScore: number;
    maxPain: number;
  };
  hierarchy: {
    region: Region;
    focus: Focus;
    stage: Stage;
    rationale: string;
  };
  risk: {
    redFlags: string[];
    referralSuggested: boolean;
    note: string;
  };
  evidence: Array<{
    id: string;
    title: string;
    awemeId: string;
    videoUrl: string;
    sourceTag: SourceTag;
    confidence: number;
  }>;
  plan: {
    action: PlanAction;
    summary: string;
    safety: SafetyGuidance;
    followUp: FollowUpGuidance;
    items: PlanItem[];
  };
}

/** 复评动作。 */
export type ReassessmentAction = "continue" | "regress" | "refer";

/** 一次复评记录。 */
export interface Reassessment {
  id: number;
  action: ReassessmentAction;
  note: string;
  /** 记录创建时间（ISO 字符串）。 */
  createdAt: string;
}

/** 持久化的病例。包含输入、评估结果、随访历史与同步元数据。 */
export interface RehabCase {
  id: number;
  input: CaseInput;
  result: CaseResult;
  reassessments: Reassessment[];
  /** 创建时间 ISO。 */
  createdAt: string;
  /** 最后更新时间 ISO，用于云同步冲突解决。 */
  updatedAt: string;
  /** 数据版本号，每次本地修改自增，供后续同步使用。 */
  rev: number;
}

/** 区域中文标签。 */
export const REGION_LABELS: Record<Region, string> = {
  knee: "膝",
  hip: "髋",
  pelvis: "骨盆",
  foot: "足",
  ankle: "踝",
};

/** 缺陷维度中文标签。 */
export const FOCUS_LABELS: Record<Focus, string> = {
  stability: "稳定控制",
  mobility: "活动度",
  strength: "力量",
  chain: "链路联动",
};

/** 严重度中文标签。 */
export const SEVERITY_LABELS: Record<Severity, string> = {
  low: "轻度",
  moderate: "中度",
  high: "重度",
};
