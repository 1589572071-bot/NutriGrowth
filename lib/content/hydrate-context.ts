/**
 * Demo · 达人创作台等轻量 ctx 补齐 Content 上游（无需 LLM / 外部 API）
 */
import {
  getAgentDbDarrenAssets,
  getAgentDbInsight,
  getAgentDbNutrition,
  getAgentDbProduct,
} from "@/lib/agent-db";
import { finalizeDarrenFromSemantic } from "@/lib/darren/finalize-darren";
import { buildDarrenSemanticDraft } from "@/lib/darren/semantic-draft";
import { initDarrenDraft } from "@/lib/darren/utils";
import { runInsightScoringEngine } from "@/lib/insight/scoring-engine";
import { buildConfirmedInsightPayload, initInsightDraft } from "@/lib/insight/utils";
import { runPainSolutionTargetedRetrieval } from "@/lib/nutrition/pain-solution-engine";
import { initNutritionDraft } from "@/lib/nutrition/utils";
import type { WorkflowContext } from "@/lib/types";
import { DEFAULT_DARREN_FILTER } from "@/lib/types/darren";
import { assertContentUpstream } from "@/lib/content/upstream-for-content";

/** Brief 快照 ctx 缺 Agent 1–3 字段时，用 Mock DB 补齐（仅 Demo） */
export function hydrateContentContextFromMockDb(ctx: WorkflowContext): WorkflowContext {
  try {
    assertContentUpstream(ctx);
    return ctx;
  } catch {
    /* fall through */
  }

  const product = getAgentDbProduct(ctx.product_id);
  if (!product) return ctx;

  let next: WorkflowContext = {
    ...ctx,
    product_name: ctx.product_name || product.product_name,
    category: ctx.category || product.category,
    ingredients: ctx.ingredients?.length ? ctx.ingredients : product.ingredients,
  };

  if (!next.insight_data) {
    const productForInsight = getAgentDbProduct(ctx.product_id);
    const insightSeed = getAgentDbInsight(ctx.product_id);
    next.insight_data = runInsightScoringEngine(insightSeed, {
      product_id: ctx.product_id,
      product: productForInsight ?? null,
      marketing_goal: ctx.marketing_goal ?? "conversion",
      violation_cases: [],
    });
  }

  if (!next.insight_confirmed?.confirmed_pain_point_ids?.length && next.insight_data) {
    const draft = initInsightDraft(next.insight_data);
    next.insight_draft = draft;
    next.insight_confirmed = buildConfirmedInsightPayload(next.insight_data, draft);
    next.pain_points = next.insight_data.pain_points.map((p) => p.text);
    next.content_opportunities = next.insight_data.content_hooks.slice(0, 3).map((h) => h.text);
  }

  if (!next.nutrition_data) {
    const nutritionSeed = getAgentDbNutrition(ctx.product_id);
    next.nutrition_data = runPainSolutionTargetedRetrieval(next, nutritionSeed);
    next.nutrition_draft = initNutritionDraft(next.nutrition_data);
    next.compliant_claims = next.nutrition_data.compliant_claims.map((c) => c.text);
    next.forbidden_claims = next.nutrition_data.redline_claims.map((r) => r.text);
  }

  if (!next.darren_data?.recommended_influencers?.length) {
    const darrenAssets = getAgentDbDarrenAssets();
    const semantic = buildDarrenSemanticDraft(next);
    next.darren_data = finalizeDarrenFromSemantic(semantic, {
      ctx: next,
      baseline: darrenAssets.baseline,
      historical: darrenAssets.historical,
      external: darrenAssets.external,
      brandGate: darrenAssets.brandGate,
      filter: { ...DEFAULT_DARREN_FILTER },
    });
    next.darren_draft = initDarrenDraft(next.darren_data);
    next.darren_brief = next.darren_brief ?? next.darren_data.brief;
  }

  return next;
}
