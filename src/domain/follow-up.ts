import type { RehabCase } from "@/domain/types";

/** 随访状态。 */
export type FollowUpStatus = "none" | "pending" | "overdue" | "completed";

export interface FollowUpInfo {
  status: FollowUpStatus;
  /** 计划复评日期（ISO date，无则 null）。 */
  dueDate: string | null;
  /** 逾期天数，未逾期为 0。 */
  daysOverdue: number;
  /** 下一步操作建议。 */
  nextOperation: NextOperation;
}

export type NextOperation =
  | "contact_reassessment"
  | "prepare_reassessment"
  | "continue_plan"
  | "downgrade_plan"
  | "offline_referral"
  | "review_case";

export const NEXT_OPERATION_LABELS: Record<NextOperation, string> = {
  contact_reassessment: "尽快联系复评",
  prepare_reassessment: "准备复评",
  continue_plan: "继续当前计划",
  downgrade_plan: "降级训练计划",
  offline_referral: "转线下处理",
  review_case: "回顾病例",
};

export const FOLLOW_UP_STATUS_LABELS: Record<FollowUpStatus, string> = {
  none: "无需随访",
  pending: "待随访",
  overdue: "已逾期",
  completed: "已复评",
};

/**
 * 根据病例的随访建议、复评历史和当前日期，计算随访状态与下一步操作。
 *
 * @param today 当前日期，传入便于测试；默认取系统当天。
 */
export function computeFollowUp(rehabCase: RehabCase, today = new Date()): FollowUpInfo {
  const latest = rehabCase.reassessments.at(-1) ?? null;

  // 已完成复评：按最近一次动作决定下一步。
  if (latest) {
    const next: NextOperation =
      latest.action === "continue"
        ? "continue_plan"
        : latest.action === "regress"
          ? "downgrade_plan"
          : "offline_referral";
    return { status: "completed", dueDate: null, daysOverdue: 0, nextOperation: next };
  }

  // 转诊病例无训练随访计划。
  const reassessInDays = rehabCase.result.plan.followUp.reassessInDays;
  if (rehabCase.result.plan.action === "refer" || reassessInDays <= 0) {
    return {
      status: "none",
      dueDate: null,
      daysOverdue: 0,
      nextOperation: "offline_referral",
    };
  }

  const created = new Date(rehabCase.createdAt);
  const due = new Date(created.getTime() + reassessInDays * 86_400_000);
  const dueDate = due.toISOString().slice(0, 10);
  const dayMs = 86_400_000;
  const diffDays = Math.floor(
    (startOfDay(today).getTime() - startOfDay(due).getTime()) / dayMs,
  );

  if (diffDays > 0) {
    return {
      status: "overdue",
      dueDate,
      daysOverdue: diffDays,
      nextOperation: "contact_reassessment",
    };
  }
  return {
    status: "pending",
    dueDate,
    daysOverdue: 0,
    nextOperation: "prepare_reassessment",
  };
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
