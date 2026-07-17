import type { PipelineLogEntry, StepState, WorkflowContext, WorkflowStep } from "@/lib/types";

export interface ProductWorkspaceSnapshot {
  ctx: WorkflowContext;
  stepStates: Partial<Record<WorkflowStep, StepState>>;
  activeStep: WorkflowStep;
  pipelineLogs: PipelineLogEntry[];
  updated_at: string;
}

export type ProductWorkspaceMap = Record<string, ProductWorkspaceSnapshot>;

export function snapshotFromStore(state: {
  ctx: WorkflowContext | null;
  stepStates: Partial<Record<WorkflowStep, StepState>>;
  activeStep: WorkflowStep;
  pipelineLogs: PipelineLogEntry[];
}): ProductWorkspaceSnapshot | null {
  if (!state.ctx?.product_id) return null;
  return {
    ctx: state.ctx,
    stepStates: state.stepStates,
    activeStep: state.activeStep,
    pipelineLogs: state.pipelineLogs,
    updated_at: new Date().toISOString(),
  };
}

export function mergeProductWorkspaces(
  workspaces: ProductWorkspaceMap,
  snapshot: ProductWorkspaceSnapshot | null
): ProductWorkspaceMap {
  if (!snapshot?.ctx.product_id) return workspaces;
  return {
    ...workspaces,
    [snapshot.ctx.product_id]: snapshot,
  };
}
