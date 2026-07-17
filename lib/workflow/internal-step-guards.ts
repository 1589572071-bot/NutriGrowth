import type { StepState, WorkflowStep } from "@/lib/types";

/** 内部协同：是否可进入该步骤（导航 / 展示） */
export function canAccessInternalStep(
  step: WorkflowStep,
  stepStates: Partial<Record<WorkflowStep, StepState>>
): boolean {
  switch (step) {
    case "select":
      return true;
    case "insight":
      return stepStates.select?.status === "done";
    case "nutrition":
      return (
        stepStates.select?.status === "done" && stepStates.insight?.confirmed === true
      );
    case "darren":
      return (
        stepStates.insight?.confirmed === true &&
        stepStates.nutrition?.confirmed === true
      );
    case "darren_confirm":
      return stepStates.darren?.confirmed === true;
    default:
      return false;
  }
}

export function getInternalStepLockReason(
  step: WorkflowStep,
  stepStates: Partial<Record<WorkflowStep, StepState>>
): string | null {
  if (canAccessInternalStep(step, stepStates)) return null;

  switch (step) {
    case "insight":
      return "请先选择产品";
    case "nutrition":
      if (stepStates.select?.status !== "done") return "请先选择产品";
      return "请先确认用户洞察";
    case "darren":
      if (!stepStates.insight?.confirmed && !stepStates.nutrition?.confirmed) {
        return "请先确认用户洞察与营养知识";
      }
      if (!stepStates.insight?.confirmed) return "请先确认用户洞察";
      return "请先确认营养知识";
    case "darren_confirm":
      return "请先完成达人初选并确认主推";
    default:
      return "前序步骤尚未完成";
  }
}

/** 当前步骤不可访问时，回退到最近可访问步骤 */
export function resolveFallbackInternalStep(
  stepStates: Partial<Record<WorkflowStep, StepState>>
): WorkflowStep {
  if (stepStates.select?.status !== "done") return "select";
  if (!stepStates.insight?.confirmed) return "insight";
  if (!stepStates.nutrition?.confirmed) return "nutrition";
  if (!stepStates.darren?.confirmed) return "darren";
  return "darren_confirm";
}
