import {
  applyComplianceScoringMetrics,
  nutritionComplianceStatusFromReport,
} from "@/lib/nutrition/compliance-scoring-engine";
import {
  buildNutritionComplianceCheckInput,
  NutritionComplianceInputError,
} from "@/lib/nutrition/compliance-input";
import { initNutritionDraft } from "@/lib/nutrition/utils";
import { assembleAgentPrompt } from "@/lib/prompts";
import { completeJson } from "@/lib/llm/client";
import type { WorkflowContext } from "@/lib/types";
import type {
  NutritionComplianceReport,
  NutritionComplianceSemanticDraft,
  NutritionComplianceStatus,
} from "@/lib/types/nutrition";

export interface NutritionComplianceAgentResult {
  report: NutritionComplianceReport;
  status: NutritionComplianceStatus;
}

export async function runProductionNutritionCompliance(
  ctx: WorkflowContext
): Promise<NutritionComplianceAgentResult> {
  if (!ctx.nutrition_data) {
    throw new Error("请先生成营养知识卡片");
  }

  const draft = ctx.nutrition_draft ?? initNutritionDraft(ctx.nutrition_data);
  const payload = buildNutritionComplianceCheckInput(
    ctx.nutrition_data,
    draft,
    ctx.product_id
  );

  const prompt = assembleAgentPrompt("nutrition_compliance", {
    product_id: ctx.product_id,
    product_name: ctx.product_name,
    compliance_check: payload,
  });

  const semantic = await completeJson<NutritionComplianceSemanticDraft>({
    system: prompt.system,
    user: prompt.user,
  });

  const report = applyComplianceScoringMetrics({
    score: 100,
    blocked: false,
    hits: semantic.hits ?? [],
    checked_at: semantic.checked_at,
  });

  return {
    report,
    status: nutritionComplianceStatusFromReport(report),
  };
}

export { NutritionComplianceInputError };
