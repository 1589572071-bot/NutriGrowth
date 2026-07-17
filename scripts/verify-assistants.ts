/**
 * 助手面板逻辑干跑（无需 LLM · 无需 .md webpack loader）
 */
import { getCompanyAnalyticsSnapshot, getProductCampaignAnalytics } from "@/lib/analytics/company-analytics";
import { answerAnalyticsQuery } from "@/lib/analytics/review-copilot";
import { getAgentDbInsight, getAgentDbNutrition, getAgentDbProduct } from "@/lib/agent-db";
import { buildConfirmedInsightPayload, initInsightDraft } from "@/lib/insight/utils";
import { executeNutritionCopilotAction } from "@/lib/nutrition/copilot-actions";
import { runPainSolutionTargetedRetrieval } from "@/lib/nutrition/pain-solution-engine";
import { initNutritionDraft } from "@/lib/nutrition/utils";
import type { WorkflowContext } from "@/lib/types";

const PRODUCT_ID = "ntl-calcium-iron-zinc";

function main() {
  const product = getAgentDbProduct(PRODUCT_ID)!;
  const insightSeed = getAgentDbInsight(PRODUCT_ID);
  const draft = initInsightDraft(insightSeed);
  const confirmed = buildConfirmedInsightPayload(insightSeed, draft);
  let ctx: WorkflowContext = {
    session_id: "assistant-verify",
    product_id: PRODUCT_ID,
    product_name: product.product_name,
    category: product.category,
    ingredients: product.ingredients,
    current_step: 2,
    updated_at: new Date().toISOString(),
    insight_data: insightSeed,
    insight_draft: draft,
    insight_confirmed: confirmed,
  };

  const nutrition = runPainSolutionTargetedRetrieval(ctx, getAgentDbNutrition(PRODUCT_ID));
  ctx = { ...ctx, nutrition_data: nutrition, nutrition_draft: initNutritionDraft(nutrition) };

  const painId = nutrition.pain_solution_mapping?.[0]?.pain_id ?? "pp_01";
  const copilot = executeNutritionCopilotAction(ctx, "rewrite_copy", {
    painId,
    instruction: "改成更口语的抖音话术",
  });

  const productAnalytics = getProductCampaignAnalytics(PRODUCT_ID)!;
  const reviewReply = answerAnalyticsQuery(
    "当前 SKU ROI 表现",
    getCompanyAnalyticsSnapshot(),
    productAnalytics
  );

  const ok =
    copilot.message.length > 10 &&
    reviewReply.length > 10 &&
    Boolean(copilot.data.pain_solution_mapping?.length);

  console.log("— 助手面板逻辑 —");
  console.log(`营养助手 rewrite_copy: ${copilot.message.slice(0, 48)}…`);
  console.log(`复盘 Agent 查数: ${reviewReply.slice(0, 56)}…`);
  console.log(ok ? "\n✓ 通过" : "\n✗ 失败");
  process.exit(ok ? 0 : 1);
}

main();
