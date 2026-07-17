import { INTERNAL_WORKFLOW_STEPS, type StepState, type WorkflowStep } from "@/lib/types";

export type InternalProductProgressStatus = "pending" | "in_progress" | "completed";

export interface InternalProductProgress {
  status: InternalProductProgressStatus;
  /** 卡片右上角徽章 */
  label: string;
  /** 当前所在步骤（进行中时） */
  currentStep?: WorkflowStep;
  currentStepLabel?: string;
}

const INTERNAL_STEP_ORDER: WorkflowStep[] = [
  "insight",
  "nutrition",
  "darren",
  "darren_confirm",
];

function stepLabel(id: WorkflowStep): string {
  return INTERNAL_WORKFLOW_STEPS.find((s) => s.id === id)?.label ?? id;
}

/** 根据内部协同 stepStates 解析产品进度 */
export function resolveInternalProductProgress(
  stepStates: Partial<Record<WorkflowStep, StepState>> | undefined,
  hasWorkspace: boolean
): InternalProductProgress {
  if (!hasWorkspace || !stepStates) {
    return { status: "pending", label: "待开始" };
  }

  if (stepStates.darren_confirm?.confirmed) {
    return { status: "completed", label: "已完成" };
  }

  const started = stepStates.select?.status === "done";
  if (!started) {
    return { status: "pending", label: "待开始" };
  }

  for (const stepId of INTERNAL_STEP_ORDER) {
    const st = stepStates[stepId];
    if (!st?.confirmed) {
      const insightDone = stepStates.insight?.confirmed;
      const nutritionDone = stepStates.nutrition?.confirmed;
      if (stepId === "insight" || stepId === "nutrition") {
        if (!insightDone && !nutritionDone) {
          return {
            status: "in_progress",
            label: "洞察 / 营养",
            currentStep: stepId,
            currentStepLabel: "用户洞察 / 营养知识",
          };
        }
      }
      const name = stepLabel(stepId);
      return {
        status: "in_progress",
        label: name,
        currentStep: stepId,
        currentStepLabel: name,
      };
    }
  }

  return { status: "in_progress", label: "交付审核", currentStep: "darren_confirm" };
}

export const INTERNAL_PROGRESS_CLASS: Record<InternalProductProgressStatus, string> = {
  pending: "bg-slate-100 text-slate-600",
  in_progress: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  completed: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
};
