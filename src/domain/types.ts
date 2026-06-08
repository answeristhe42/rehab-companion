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

/** 素材来源可信层级。custom_verified 为基础稳妥动作，优先推荐；provisional_verified 为进阶动作。 */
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
  confidence: number;
  stage: Stage;
  /** 训练剂量（做几组几次）。 */
  dosage: string;
  /** 动作要领，分步骤说明怎么做。 */
  cues: string[];
  /** 注意事项与禁忌。 */
  precautions: string;
  /** 抖音示范搜索关键词，用于生成可点开的搜索链接。 */
  demoSearch: string;
}

/** 由搜索关键词生成抖音搜索链接，点开即可找到相关示范视频。 */
export function douyinSearchUrl(query: string): string {
  return `https://www.douyin.com/search/${encodeURIComponent(query)}`;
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
  cues: string[];
  precautions: string;
  demoSearch: string;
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
    demoSearch: string;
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
