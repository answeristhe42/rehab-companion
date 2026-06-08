import { describe, it, expect } from "vitest";
import { evaluateCase, getTestsForRegion, CaseValidationError } from "./engine";
import type { CaseInput, Region } from "./types";

/** 构造一个合法的评估输入，可覆盖部分字段。 */
function makeInput(region: Region, overrides: Partial<CaseInput> = {}): CaseInput {
  const tests = getTestsForRegion(region).map((t) => ({
    id: t.id,
    score: 2,
    pain: 1,
  }));
  return {
    intake: {
      ageRange: "adult",
      symptomDays: 14,
      maxPain: 3,
      triggers: ["久坐"],
      redFlags: [],
      symptomRegions: [region],
    },
    confirmedRegion: region,
    tests,
    ...overrides,
  };
}

describe("getTestsForRegion", () => {
  it("每个部位返回 4 项测试，且 id 带部位前缀", () => {
    for (const region of ["knee", "hip", "pelvis", "foot", "ankle"] as Region[]) {
      const tests = getTestsForRegion(region);
      expect(tests).toHaveLength(4);
      for (const t of tests) {
        expect(t.id.startsWith(`${region}_`)).toBe(true);
      }
    }
  });

  it("足与踝有部位专属题面", () => {
    expect(getTestsForRegion("foot")[0]!.label).toContain("足");
    expect(getTestsForRegion("ankle")[3]!.label).toContain("踝");
  });
});

describe("evaluateCase 正常训练路径", () => {
  it("低疼痛、良好分数生成 exercise 方案", () => {
    const result = evaluateCase(makeInput("knee"));
    expect(result.plan.action).toBe("exercise");
    expect(result.assessment.region).toBe("knee");
    expect(result.assessment.severity).toBe("low");
    expect(result.plan.items.length).toBeGreaterThan(0);
    expect(result.plan.items.length).toBeLessThanOrEqual(3);
  });

  it("方案项均带可追溯证据", () => {
    const result = evaluateCase(makeInput("hip"));
    for (const item of result.plan.items) {
      expect(item.demoSearch).toBeTruthy();
      expect(item.cues.length).toBeGreaterThan(0);
      expect(item.precautions).toBeTruthy();
      expect(item.confidence).toBeGreaterThan(0);
    }
  });

  it("稳定度低于活动度时首要目标为 stability", () => {
    const input = makeInput("knee");
    // 稳定类题目（balance/bridge）打低分
    input.tests = input.tests.map((t) =>
      /balance|bridge/.test(t.id) ? { ...t, score: 1 } : t,
    );
    const result = evaluateCase(input);
    expect(result.assessment.primaryDeficit).toBe("stability");
  });

  it("严格审核素材优先于暂定素材", () => {
    const result = evaluateCase(makeInput("knee"));
    const tags = result.plan.items.map((i) => i.sourceTag);
    const firstProvisional = tags.indexOf("provisional_verified");
    const lastStrict = tags.lastIndexOf("custom_verified");
    if (firstProvisional !== -1 && lastStrict !== -1) {
      expect(lastStrict).toBeLessThan(firstProvisional);
    }
  });
});

describe("evaluateCase 转诊路径", () => {
  it("存在红旗风险时建议转诊且不给训练", () => {
    const result = evaluateCase(
      makeInput("ankle", {
        intake: {
          ageRange: "adult",
          symptomDays: 3,
          maxPain: 5,
          triggers: [],
          redFlags: ["夜间痛"],
          symptomRegions: ["ankle"],
        },
      }),
    );
    expect(result.plan.action).toBe("refer");
    expect(result.risk.referralSuggested).toBe(true);
    expect(result.plan.items).toHaveLength(0);
    expect(result.plan.followUp.reassessInDays).toBe(0);
  });

  it("最高疼痛 >= 8 强制转诊", () => {
    const input = makeInput("foot");
    input.intake.maxPain = 9;
    const result = evaluateCase(input);
    expect(result.plan.action).toBe("refer");
  });

  it("重度评级（疼痛 >= 7）转诊", () => {
    const input = makeInput("foot");
    input.intake.maxPain = 7;
    const result = evaluateCase(input);
    expect(result.assessment.severity).toBe("high");
    expect(result.plan.action).toBe("refer");
  });
});

describe("evaluateCase 输入校验", () => {
  it("缺少 intake 报错", () => {
    expect(() => evaluateCase({} as CaseInput)).toThrow(CaseValidationError);
  });

  it("confirmedRegion 不在 symptomRegions 内报错", () => {
    const input = makeInput("knee");
    input.intake.symptomRegions = ["hip"];
    expect(() => evaluateCase(input)).toThrow(/symptomRegions/);
  });

  it("不支持的部位报错", () => {
    const input = makeInput("knee");
    (input as { confirmedRegion: string }).confirmedRegion = "shoulder";
    expect(() => evaluateCase(input)).toThrow(/unsupported region/);
  });

  it("测试题目不匹配预期集合报错", () => {
    const input = makeInput("knee");
    input.tests = input.tests.slice(0, 3);
    expect(() => evaluateCase(input)).toThrow(/four structured region tests/);
  });

  it("分数超出范围报错", () => {
    const input = makeInput("knee");
    input.tests[0] = { ...input.tests[0]!, score: 5 };
    expect(() => evaluateCase(input)).toThrow(/score out of range/);
  });

  it("疼痛超出范围报错", () => {
    const input = makeInput("knee");
    input.tests[0] = { ...input.tests[0]!, pain: 99 };
    expect(() => evaluateCase(input)).toThrow(/pain out of range/);
  });

  it("测试 id 部位前缀不符报错", () => {
    const input = makeInput("knee");
    input.tests[0] = { ...input.tests[0]!, id: "hip_single_leg_balance" };
    expect(() => evaluateCase(input)).toThrow(/mismatch|match expected/);
  });
});
