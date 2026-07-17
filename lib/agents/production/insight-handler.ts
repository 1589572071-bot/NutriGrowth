import { getAgentDbInsight, getAgentDbNutrition, getAgentDbProduct, sliceAgentDbForPrompt } from "@/lib/agent-db";
import { runInsightScoringEngine } from "@/lib/insight/scoring-engine";
import { initInsightDraft, mapInsightToLegacy, productToTags } from "@/lib/insight/utils";
import { assembleAgentPrompt } from "@/lib/prompts";
import { completeJson } from "@/lib/llm/client";
import type { InsightOutput, WorkflowContext } from "@/lib/types";
import type { InsightSemanticDraft } from "@/lib/types/insight";
import type { ViolationCase } from "@/lib/types/library";

export async function runProductionInsight(ctx: WorkflowContext): Promise<InsightOutput> {
  const prompt = assembleAgentPrompt("insight", {
    product_id: ctx.product_id,
    product_name: ctx.product_name,
    category: ctx.category,
    session_id: ctx.session_id,
    marketing_goal: ctx.marketing_goal ?? "conversion",
    upstream_summary: {
      session_id: ctx.session_id,
      marketing_goal: ctx.marketing_goal ?? "conversion",
    },
  });

  const semantic = await completeJson<InsightSemanticDraft>({
    system: prompt.system,
    user: prompt.user,
  });

  const seed = getAgentDbInsight(ctx.product_id);
  const product = getAgentDbProduct(ctx.product_id);
  const dbSlice = sliceAgentDbForPrompt("insight", ctx.product_id);

  const data = runInsightScoringEngine(
    { ...seed, ...semantic, tags_summary: semantic.tags_summary ?? seed.tags_summary },
    {
      product_id: ctx.product_id,
      product: product ?? null,
      marketing_goal: ctx.marketing_goal ?? "conversion",
      violation_cases: (dbSlice.library_violations ?? []) as ViolationCase[],
    }
  );

  const draft = initInsightDraft(data);
  const legacy = mapInsightToLegacy(data, draft);
  const product_tags = product ? productToTags(product) : ctx.product_tags;

  return {
    ...legacy,
    data,
    product_tags,
  };
}
