import { describe, it, expect } from "vitest";
import { LocalStore } from "./local-store";
import { MemoryBackend } from "./kv";
import { evaluateCase, getTestsForRegion } from "@/domain/engine";
import type { CaseInput, Region } from "@/domain/types";

function makeInput(region: Region): CaseInput {
  return {
    intake: {
      ageRange: "adult",
      symptomDays: 10,
      maxPain: 2,
      triggers: [],
      redFlags: [],
      symptomRegions: [region],
    },
    confirmedRegion: region,
    tests: getTestsForRegion(region).map((t) => ({ id: t.id, score: 2, pain: 1 })),
  };
}

function newStore() {
  return new LocalStore(new MemoryBackend());
}

async function seed(store: LocalStore, region: Region) {
  const input = makeInput(region);
  const result = evaluateCase(input);
  return store.create(input, result);
}

describe("LocalStore", () => {
  it("创建病例分配递增 id 并初始化生命周期字段", async () => {
    const store = newStore();
    const a = await seed(store, "knee");
    const b = await seed(store, "hip");
    expect(a.id).toBe(1);
    expect(b.id).toBe(2);
    expect(a.rev).toBe(1);
    expect(a.reassessments).toEqual([]);
    expect(a.createdAt).toBe(a.updatedAt);
  });

  it("list 按创建时间倒序返回", async () => {
    const store = newStore();
    await seed(store, "knee");
    await seed(store, "hip");
    const list = await store.list();
    expect(list.map((c) => c.id)).toEqual([2, 1]);
  });

  it("追加复评累积 id 并提升 rev", async () => {
    const store = newStore();
    const c = await seed(store, "ankle");
    const r1 = await store.appendReassessment(c.id, "continue", "继续训练");
    const r2 = await store.appendReassessment(c.id, "regress", "降级");
    expect(r1!.reassessments).toHaveLength(1);
    expect(r2!.reassessments).toHaveLength(2);
    expect(r2!.reassessments.map((r) => r.id)).toEqual([1, 2]);
    expect(r2!.rev).toBe(3);
    expect(r2!.updatedAt >= c.createdAt).toBe(true);
  });

  it("对不存在的病例追加复评返回 null", async () => {
    const store = newStore();
    expect(await store.appendReassessment(999, "continue", "")).toBeNull();
  });

  it("返回防御性拷贝，外部修改不影响存储", async () => {
    const store = newStore();
    const c = await seed(store, "foot");
    c.result.plan.summary = "TAMPERED";
    const fresh = await store.get(c.id);
    expect(fresh!.result.plan.summary).not.toBe("TAMPERED");
  });

  it("删除病例后不可再读取", async () => {
    const store = newStore();
    const c = await seed(store, "pelvis");
    await store.remove(c.id);
    expect(await store.get(c.id)).toBeNull();
  });

  it("导入按 rev 高者胜合并", async () => {
    const store = newStore();
    const c = await seed(store, "knee");
    const higher = { ...structuredClone(c), rev: 5, result: { ...c.result } };
    higher.result.plan.summary = "云端更新版";
    await store.importAll([higher]);
    const merged = await store.get(c.id);
    expect(merged!.rev).toBe(5);
    expect(merged!.result.plan.summary).toBe("云端更新版");
  });

  it("导入后新建 id 不与导入数据冲突", async () => {
    const store = newStore();
    const c = await seed(store, "knee");
    const remote = structuredClone(c);
    remote.id = 50;
    await store.importAll([remote]);
    const created = await seed(store, "hip");
    expect(created.id).toBeGreaterThan(50);
  });
});
