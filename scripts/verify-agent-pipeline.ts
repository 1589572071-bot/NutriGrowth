/**
 * 无 API Key 的 Agent 链路验收脚本
 *
 * 验证：Prompt 组装 · Mock 种子 · 规则引擎 · 硬门禁 · 生产引擎干跑
 *
 * 运行：npm run verify:agents
 */
import { readFileSync } from "fs";
import { join } from "path";
import { getAgentDbDarrenAssets, getAgentDbInsight, getAgentDbNutrition, getAgentDbProduct, sliceAgentDbForPrompt } from "@/lib/agent-db";
import { finalizeContentFromSemantic } from "@/lib/content/finalize-content";
import { buildContentSemanticDraft } from "@/lib/content/semantic-draft";
import {
  buildContentAssemblyInput,
  ContentAgentInputError,
} from "@/lib/content/upstream-for-content";
import { finalizeDarrenFromSemantic } from "@/lib/darren/finalize-darren";
import { buildDarrenSemanticDraft } from "@/lib/darren/semantic-draft";
import {
  buildDarrenAssemblyInput,
  DarrenAgentInputError,
} from "@/lib/darren/upstream-for-darren";
import { initDarrenDraft } from "@/lib/darren/utils";
import { runInsightScoringEngine, semanticFromInsightSeed } from "@/lib/insight/scoring-engine";
import { buildConfirmedInsightPayload, initInsightDraft, productToTags } from "@/lib/insight/utils";
import { applyComplianceScoringMetrics } from "@/lib/nutrition/compliance-scoring-engine";
import {
  buildNutritionComplianceCheckInput,
  NutritionComplianceInputError,
} from "@/lib/nutrition/compliance-input";
import { scanNutritionComplianceHits } from "@/lib/nutrition/claim-compliance";
import { initNutritionDraft } from "@/lib/nutrition/utils";
import {
  assertNutritionInsightInput,
  finalizeNutritionFromSemantic,
  NutritionAgentInputError,
  runPainSolutionTargetedRetrieval,
} from "@/lib/nutrition/pain-solution-engine";
import { buildUpstreamFromAgent1 } from "@/lib/nutrition/upstream-from-agent1";
import { fillPromptTemplate, jsonBlock } from "@/lib/prompts/template-vars";
import {
  formatContentAssetsScriptPreview,
  formatContentSeedShotTemplate,
} from "@/lib/content/format-script";
import type { ContentAsset } from "@/lib/types/library";
import type { ContentData } from "@/lib/types/content";
import { parsePromptMarkdown } from "@/prompts/parse-prompt-md";
import { DEFAULT_DARREN_FILTER } from "@/lib/types/darren";
import type { WorkflowContext } from "@/lib/types";

const PRODUCT_ID = "ntl-calcium-iron-zinc";
const ROOT = process.cwd();

type Check = { name: string; pass: boolean; detail?: string };
const checks: Check[] = [];

function ok(name: string, pass: boolean, detail?: string) {
  checks.push({ name, pass, detail });
  console.log(`${pass ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`);
}

function loadPrompt(name: string) {
  const raw = readFileSync(join(ROOT, "prompts/agents", `${name}.prompt.md`), "utf-8");
  return parsePromptMarkdown(raw);
}

function assertNoTemplateLeaks(text: string, label: string) {
  const leaks = text.match(/\{\{[a-z_]+\}\}/gi);
  ok(`${label} 无未替换变量`, !leaks?.length, leaks?.join(", ") ?? "OK");
}

function buildBaseCtx(partial?: Partial<WorkflowContext>): WorkflowContext {
  const product = getAgentDbProduct(PRODUCT_ID)!;
  return {
    session_id: "verify-session",
    product_id: PRODUCT_ID,
    product_name: product.product_name,
    category: product.category,
    platform: "all",
    marketing_goal: "conversion",
    current_step: 1,
    updated_at: new Date().toISOString(),
    ...partial,
  } as WorkflowContext;
}

function runMockInsight(ctx: WorkflowContext) {
  const seed = getAgentDbInsight(PRODUCT_ID);
  const product = getAgentDbProduct(PRODUCT_ID);
  const dbSlice = sliceAgentDbForPrompt("insight", PRODUCT_ID);
  return runInsightScoringEngine(seed, {
    product_id: PRODUCT_ID,
    product: product ?? null,
    marketing_goal: ctx.marketing_goal ?? "conversion",
    violation_cases: (dbSlice.library_violations ?? []) as import("@/lib/types/library").ViolationCase[],
  });
}

function buildConfirmedCtx(): WorkflowContext {
  const insightData = runMockInsight(buildBaseCtx());
  const draft = initInsightDraft(insightData);
  const confirmed = buildConfirmedInsightPayload(insightData, draft);

  return buildBaseCtx({
    insight_data: insightData,
    insight_draft: draft,
    product_tags: productToTags(getAgentDbProduct(PRODUCT_ID)!),
    insight_confirmed: confirmed,
    pain_points: insightData.pain_points.map((p) => p.text),
    content_opportunities: insightData.content_hooks.slice(0, 3).map((h) => h.text),
  });
}

function withNutritionCtx(
  base: WorkflowContext,
  nutritionData: import("@/lib/types/nutrition").NutritionData,
  nutritionDraft: import("@/lib/types/nutrition").NutritionDraftState
): WorkflowContext {
  return {
    ...base,
    nutrition_data: nutritionData,
    nutrition_draft: nutritionDraft,
    compliant_claims: nutritionData.compliant_claims.map((c) => c.text),
    forbidden_claims: nutritionData.redline_claims.map((r) => r.text),
  };
}

console.log("\n=== NutriGrowth Agent 链路验收（无需 API Key）===\n");

// 1. Prompt 组装
console.log("— Prompt 组装 —");
const insightTpl = loadPrompt("insight");
const dbInsight = sliceAgentDbForPrompt("insight", PRODUCT_ID);
const insightUser = fillPromptTemplate(insightTpl.userTasks, {
  product: jsonBlock(dbInsight.product),
  insight_seed: jsonBlock(dbInsight.insight_seed),
  violation_context: jsonBlock(dbInsight.library_violations ?? []),
  session_id: "verify-session",
  product_id: PRODUCT_ID,
  marketing_goal: "conversion",
});
ok("Insight Prompt 生成", insightUser.includes("pain_points") || insightUser.includes("audiences"));
assertNoTemplateLeaks(insightUser, "Insight User");

const confirmedCtx = buildConfirmedCtx();
const upstream = buildUpstreamFromAgent1(confirmedCtx);
const nutritionTpl = loadPrompt("nutrition");
const dbNutrition = sliceAgentDbForPrompt("nutrition", PRODUCT_ID);
const nutritionUser = fillPromptTemplate(nutritionTpl.userTasks, {
  product: jsonBlock(dbNutrition.product),
  nutrition_seed: jsonBlock(dbNutrition.nutrition_seed),
  compliance_rules_sample: jsonBlock(dbNutrition.compliance_rules ?? []),
  upstream_from_agent1: jsonBlock(upstream),
  copilot_request: jsonBlock({}),
  product_id: PRODUCT_ID,
});
ok("Nutrition upstream 痛点数", (upstream.confirmed_pain_points?.length ?? 0) > 0);
assertNoTemplateLeaks(nutritionUser, "Nutrition User");

const nutritionSeed = getAgentDbNutrition(PRODUCT_ID);
const nutritionData = runPainSolutionTargetedRetrieval(confirmedCtx, nutritionSeed);
const nutritionDraft = initNutritionDraft(nutritionData);
const darrenCtx = withNutritionCtx(confirmedCtx, nutritionData, nutritionDraft);
nutritionDraft.selected_selling_point_ids = ["sp_04"];

const compliancePayload = buildNutritionComplianceCheckInput(
  nutritionData,
  nutritionDraft,
  PRODUCT_ID
);
const complianceTpl = loadPrompt("nutrition_compliance");
const complianceUser = fillPromptTemplate(complianceTpl.userTasks, {
  product: jsonBlock(compliancePayload.product),
  compliance_rules_sample: jsonBlock(compliancePayload.compliance_rules_sample),
  selected_selling_points: jsonBlock(compliancePayload.selected_selling_points),
  compliant_claims: jsonBlock(compliancePayload.compliant_claims),
  redline_claims: jsonBlock(compliancePayload.redline_claims),
  product_id: PRODUCT_ID,
});
ok("Compliance 待审卖点", compliancePayload.selected_selling_points.length === 1);
assertNoTemplateLeaks(complianceUser, "Compliance User");

// 2. Mock 链路
console.log("\n— Mock 演示链路 —");
const mockInsightData = runMockInsight(buildBaseCtx());
ok(
  "Mock Insight 计分",
  (mockInsightData.confidence_overall ?? 0) > 0,
  `overall=${mockInsightData.confidence_overall}`
);
ok("Mock Insight scoring_trace", Boolean(mockInsightData.scoring_trace?.pain_weights?.length));

ok(
  "Mock Nutrition 靶向映射",
  (nutritionData.pain_solution_mapping?.length ?? 0) > 0,
  `mappings=${nutritionData.pain_solution_mapping?.length}`
);
ok(
  "Mock Nutrition 覆盖率",
  (nutritionData.mapping_coverage_rate ?? 0) > 0,
  `rate=${nutritionData.mapping_coverage_rate}`
);

// 3. 生产引擎干跑
console.log("\n— 生产引擎干跑（LLM=种子 JSON）—");
const seed = getAgentDbInsight(PRODUCT_ID);
const product = getAgentDbProduct(PRODUCT_ID);
const semanticDraft = semanticFromInsightSeed(seed);
const prodInsightData = runInsightScoringEngine(semanticDraft, {
  product_id: PRODUCT_ID,
  product: product ?? null,
  marketing_goal: "conversion",
  violation_cases: [],
});
ok(
  "生产 Insight 引擎",
  prodInsightData.pain_points.every((p) => typeof p.weight === "number" && p.weight > 0),
  `pains=${prodInsightData.pain_points.length}`
);

const prodNutritionData = finalizeNutritionFromSemantic(confirmedCtx, nutritionSeed, nutritionSeed);
ok(
  "生产 Nutrition 引擎",
  prodNutritionData.retrieval_mode === "TARGETED_BY_PAIN",
  `trace=${Boolean(prodNutritionData.scoring_trace)}`
);

const blockedReport = applyComplianceScoringMetrics(
  scanNutritionComplianceHits(nutritionData, nutritionDraft, PRODUCT_ID)
);
ok(
  "生产 Compliance 红线拦截 sp_04",
  blockedReport.blocked === true && blockedReport.hits.length > 0,
  `score=${blockedReport.score}, hits=${blockedReport.hits.length}`
);

const safeDraft = { ...nutritionDraft, selected_selling_point_ids: ["sp_01"] };
const passReport = applyComplianceScoringMetrics(
  scanNutritionComplianceHits(nutritionData, safeDraft, PRODUCT_ID)
);
ok(
  "生产 Compliance 安全卖点通过",
  passReport.blocked === false && passReport.score >= 60,
  `score=${passReport.score}`
);

// 4. 硬门禁
console.log("\n— 硬门禁 —");
let gate4006 = false;
try {
  assertNutritionInsightInput(buildBaseCtx());
} catch (e) {
  gate4006 = e instanceof NutritionAgentInputError && e.code === 4006;
}
ok("4006 未确认洞察阻断 Nutrition", gate4006);

let gate4007 = false;
try {
  buildNutritionComplianceCheckInput(
    nutritionData,
    { selected_selling_point_ids: [], feedback_by_sp: {} },
    PRODUCT_ID
  );
} catch (e) {
  gate4007 = e instanceof NutritionComplianceInputError && e.code === 4007;
}
ok("4007 未勾选卖点阻断 Compliance", gate4007);

// 4b. Darren
console.log("\n— Agent 3 Darren —");
const darrenTpl = loadPrompt("darren");
const darrenDb = sliceAgentDbForPrompt("darren", PRODUCT_ID);
const darrenAssets = getAgentDbDarrenAssets();
const darrenAssembly = buildDarrenAssemblyInput(
  darrenCtx,
  darrenAssets,
  (darrenDb.roi_history as unknown[]) ?? []
);
const darrenUser = fillPromptTemplate(darrenTpl.userTasks, {
  product: jsonBlock(darrenAssembly.product),
  target_baseline: jsonBlock(darrenAssembly.target_baseline),
  roi_history_sample: jsonBlock(darrenAssembly.roi_history_sample),
  external_pool_meta: jsonBlock(darrenAssembly.external_pool_meta),
  upstream: jsonBlock(darrenAssembly.upstream),
  pool_size: String(darrenAssembly.external_pool_meta.pool_size),
  product_id: PRODUCT_ID,
});
assertNoTemplateLeaks(darrenUser, "Darren User");
ok("Darren pool_size Meta", darrenAssembly.external_pool_meta.pool_size > 0);

const darrenSemantic = buildDarrenSemanticDraft(darrenCtx);
const darrenData = finalizeDarrenFromSemantic(darrenSemantic, {
  ctx: darrenCtx,
  baseline: darrenAssets.baseline,
  historical: darrenAssets.historical,
  external: darrenAssets.external,
  brandGate: darrenAssets.brandGate,
  filter: { ...DEFAULT_DARREN_FILTER },
});
ok(
  "Darren 引擎真实 KOL + 计分",
  darrenData.recommended_influencers.length > 0 &&
    darrenData.recommended_influencers[0].match_scores.composite_score > 0,
  `kols=${darrenData.recommended_influencers.length}`
);
ok("Darren brief_structured", Boolean(darrenData.brief_structured?.content_directions?.length));
ok("Darren scoring_trace", Boolean(darrenData.scoring_trace?.match_scores?.length));

let gate4008 = false;
try {
  buildDarrenAssemblyInput(buildBaseCtx(), darrenAssets, []);
} catch (e) {
  gate4008 = e instanceof DarrenAgentInputError && e.code === 4008;
}
ok("4008 未确认营养阻断 Darren", gate4008);

// 4c. Content
console.log("\n— Agent 4 Content —");
const contentTpl = loadPrompt("content");
const contentDb = sliceAgentDbForPrompt("content", PRODUCT_ID);
const contentDarrenDraft = initDarrenDraft(darrenData);
const contentCtx = {
  ...darrenCtx,
  darren_data: darrenData,
  darren_draft: contentDarrenDraft,
  platform: "douyin" as const,
  darren_style: "seeding" as const,
};
const contentAssembly = buildContentAssemblyInput(contentCtx, {
  content_seed: contentDb.content_seed,
  content_assets: (contentDb.content_assets as unknown[]) ?? [],
});
const contentAssetsList = (contentDb.content_assets as ContentAsset[]) ?? [];
const contentSeedData = contentDb.content_seed as ContentData;
const contentUser = fillPromptTemplate(contentTpl.userTasks, {
  platform: contentAssembly.platform,
  darren_style: contentAssembly.darren_style,
  content_seed: jsonBlock(contentSeedData),
  content_seed_shot_template: formatContentSeedShotTemplate(
    contentSeedData,
    contentAssembly.platform
  ),
  content_assets: jsonBlock(contentAssetsList),
  content_assets_script_preview: formatContentAssetsScriptPreview(contentAssetsList, {
    platform: contentAssembly.platform,
    limit: 3,
  }),
  upstream: jsonBlock(contentAssembly.upstream),
  upstream_tags: jsonBlock(contentAssembly.upstream.upstream_tags),
  product_id: PRODUCT_ID,
});
ok("Content upstream_tags", contentAssembly.upstream.upstream_tags.length > 0);
ok(
  "Content pain_solution_mapping",
  contentAssembly.upstream.pain_solution_mapping.length > 0
);
assertNoTemplateLeaks(contentUser, "Content User");

const contentSemantic = buildContentSemanticDraft(contentCtx);
const contentData = finalizeContentFromSemantic(contentSemantic, contentCtx);
ok(
  "Content 引擎计分",
  contentData.confidence_overall > 0 &&
    contentData.versions.every((v) => v.confidence > 0),
  `overall=${contentData.confidence_overall}, versions=${contentData.versions.length}`
);
ok("Content scoring_trace", Boolean(contentData.scoring_trace?.version_scores?.length));

let gate4009 = false;
try {
  buildContentAssemblyInput(buildBaseCtx(), {
    content_seed: contentDb.content_seed,
    content_assets: [],
  });
} catch (e) {
  gate4009 = e instanceof ContentAgentInputError && e.code === 4009;
}
ok("4009 未确认上游阻断 Content", gate4009);

// 5. 汇总
console.log("\n— 汇总 —");
const failed = checks.filter((c) => !c.pass);
if (failed.length === 0) {
  console.log(`全部通过 (${checks.length}/${checks.length})\n`);
  console.log("UI 手测：Path 1 → 选品 → 一键跑通 Demo → 达人确认 → 内容创意步\n");
  process.exit(0);
} else {
  console.error(`失败 ${failed.length}/${checks.length}：`);
  failed.forEach((f) => console.error(`  - ${f.name}${f.detail ? `: ${f.detail}` : ""}`));
  process.exit(1);
}
