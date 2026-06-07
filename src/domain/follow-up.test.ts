import { describe, it, expect } from "vitest";
import { computeFollowUp } from "./follow-up";
import { evaluateCase, getTestsForRegion } from "./engine";
import type { CaseInput, RehabCase, Region } from "./types";

function makeCase(region: Region, opts: { refer?: boolean; createdDaysAgo?: number } = {}): RehabCase {
  const input: CaseInput = {
    intake: {
      ageRange: "adult",
      symptomDays: 10,
      maxPain: opts.refer ? 9 : 2,
      triggers: [],
      redFlags: [],
      symptomRegions: [region],
    },
    confirmedRegion: region,
    tests: getTestsForRegion(region).map((t) => ({ id: t.id, score: 2, pain: 1 })),
  };
  const result = evaluateCase(input);
  const created = new Date(Date.now() - (opts.createdDaysAgo ?? 0) * 86_400_000);
  return {
    id: 1,
    input,
    result,
    reassessments: [],
    createdAt: created.toISOString(),
    updatedAt: created.toISOString(),
    rev: 1,
  };
}

describe("computeFollowUp", () => {
  it("转诊病例无随访计划，下一步为转线下", () => {
    const info = computeFollowUp(makeCase("foot", { refer: true }));
    expect(info.status).toBe("none");
    expect(info.nextOperation).toBe("offline_referral");
  });

  it("训练病例未到期为 pending", () => {
    const info = computeFollowUp(makeCase("knee", { createdDaysAgo: 2 }));
    expect(info.status).toBe("pending");
    expect(info.nextOperation).toBe("prepare_reassessment");
    expect(info.dueDate).not.toBeNull();
  });

  it("训练病例超过 7 天未复评为 overdue 并计算逾期天数", () => {
    const info = computeFollowUp(makeCase("knee", { createdDaysAgo: 10 }));
    expect(info.status).toBe("overdue");
    expect(info.daysOverdue).toBe(3);
    expect(info.nextOperation).toBe("contact_reassessment");
  });

  it("已复评 continue 映射为继续计划", () => {
    const c = makeCase("knee", { createdDaysAgo: 10 });
    c.reassessments.push({ id: 1, action: "continue", note: "", createdAt: new Date().toISOString() });
    const info = computeFollowUp(c);
    expect(info.status).toBe("completed");
    expect(info.nextOperation).toBe("continue_plan");
  });

  it("已复评 regress 映射为降级计划", () => {
    const c = makeCase("knee", { createdDaysAgo: 10 });
    c.reassessments.push({ id: 1, action: "regress", note: "", createdAt: new Date().toISOString() });
    expect(computeFollowUp(c).nextOperation).toBe("downgrade_plan");
  });

  it("已复评 refer 映射为转线下", () => {
    const c = makeCase("knee", { createdDaysAgo: 10 });
    c.reassessments.push({ id: 1, action: "refer", note: "", createdAt: new Date().toISOString() });
    expect(computeFollowUp(c).nextOperation).toBe("offline_referral");
  });
});
