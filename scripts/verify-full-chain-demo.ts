/**
 * 全链路 Demo 干跑（无需浏览器 · 无需 LLM）
 * 模拟 Path 1 数据 + runDemoCrossPathChain
 */
import { getAgentDbDarrenAssets, getAgentDbInsight, getAgentDbNutrition, getAgentDbProduct } from "@/lib/agent-db";
import { runDemoCrossPathChain } from "@/lib/demo/full-chain-demo";
import { finalizeDarrenFromSemantic } from "@/lib/darren/finalize-darren";
import { buildDarrenSemanticDraft } from "@/lib/darren/semantic-draft";
import { initDarrenDraft } from "@/lib/darren/utils";
import { buildConfirmedInsightPayload, initInsightDraft } from "@/lib/insight/utils";
import { initNutritionDraft } from "@/lib/nutrition/utils";
import { runPainSolutionTargetedRetrieval } from "@/lib/nutrition/pain-solution-engine";
import { DEFAULT_DARREN_FILTER } from "@/lib/types/darren";
import type { WorkflowContext } from "@/lib/types";

const PRODUCT_ID = "ntl-calcium-iron-zinc";

function buildCtx(): WorkflowContext {
  const product = getAgentDbProduct(PRODUCT_ID)!;
  const insightSeed = getAgentDbInsight(PRODUCT_ID);
  const draft = initInsightDraft(insightSeed);
  const confirmed = buildConfirmedInsightPayload(insightSeed, draft);
  let ctx: WorkflowContext = {
    session_id: "full-chain-verify",
    product_id: PRODUCT_ID,
    product_name: product.product_name,
    category: product.category,
    ingredients: product.ingredients,
    platform: "douyin",
    darren_style: "seeding",
    current_step: 4,
    updated_at: new Date().toISOString(),
    insight_data: insightSeed,
    insight_draft: draft,
    insight_confirmed: confirmed,
    pain_points: insightSeed.pain_points.map((p) => p.text),
    content_opportunities: insightSeed.content_hooks.slice(0, 3).map((h) => h.text),
  };
  const nutrition = runPainSolutionTargetedRetrieval(ctx, getAgentDbNutrition(PRODUCT_ID));
  const nutritionDraft = initNutritionDraft(nutrition);
  nutritionDraft.selected_selling_point_ids = ["sp_01"];
  ctx = {
    ...ctx,
    nutrition_data: nutrition,
    nutrition_draft: nutritionDraft,
    compliant_claims: nutrition.compliant_claims.map((c) => c.text),
    forbidden_claims: nutrition.redline_claims.map((r) => r.text),
  };
  const darrenAssets = getAgentDbDarrenAssets();
  const semantic = buildDarrenSemanticDraft(ctx);
  const darrenData = finalizeDarrenFromSemantic(semantic, {
    ctx,
    baseline: darrenAssets.baseline,
    historical: darrenAssets.historical,
    external: darrenAssets.external,
    brandGate: darrenAssets.brandGate,
    filter: { ...DEFAULT_DARREN_FILTER },
  });
  const darrenDraft = initDarrenDraft(darrenData);
  return {
    ...ctx,
    darren_data: darrenData,
    darren_draft: darrenDraft,
    darren_brief: darrenData.brief,
    brief_id: `BRIEF-${PRODUCT_ID.toUpperCase()}`,
  };
}

async function main() {
  const logs: string[] = [];
  const ctx = buildCtx();
  const next = await runDemoCrossPathChain({
    ctx,
    addLog: (agent, msg) => {
      logs.push(`[${agent}] ${msg}`);
    },
  });

  const ok =
    !!next.content_data?.versions?.length &&
    !!next.optimization_feedback?.kol_script_attribution &&
    !!next.campaign_data;

  console.log("— 全链路 Demo 干跑 —");
  logs.forEach((l) => console.log(l));
  console.log(
    ok
      ? `\n✓ 通过 · content_versions=${next.content_data?.versions.length} · 复盘=${Boolean(next.optimization_feedback)}`
      : "\n✗ 失败"
  );
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
