import {
  getAgentDbComplianceSamples,
  getAgentDbContent,
  getAgentDbDarrenAssets,
  getAgentDbInsight,
  getAgentDbNutrition,
  getAgentDbProduct,
  getAgentDbProductOutputs,
  sliceAgentDbForPrompt,
} from "@/lib/agent-db";
import { finalizeDarrenFromSemantic } from "@/lib/darren/finalize-darren";
import { buildDarrenSemanticDraft } from "@/lib/darren/semantic-draft";
import { buildDarrenAssemblyInput } from "@/lib/darren/upstream-for-darren";
import { initDarrenDraft, getPrimaryKol, mapDarrenToLegacy } from "@/lib/darren/utils";
import { DEFAULT_DARREN_FILTER } from "@/lib/types/darren";
import { runInsightScoringEngine } from "@/lib/insight/scoring-engine";
import { initInsightDraft, mapInsightToLegacy, productToTags } from "@/lib/insight/utils";
import { buildUpstreamFromAgent1 } from "@/lib/nutrition/upstream-from-agent1";
import { initNutritionDraft, mapNutritionToLegacy } from "@/lib/nutrition/utils";
import { runPainSolutionTargetedRetrieval } from "@/lib/nutrition/pain-solution-engine";
import { finalizeContentFromSemantic } from "@/lib/content/finalize-content";
import { hydrateContentContextFromMockDb } from "@/lib/content/hydrate-context";
import { buildContentSemanticDraft } from "@/lib/content/semantic-draft";
import { buildContentAssemblyInput } from "@/lib/content/upstream-for-content";
import { initContentDraft, mapContentToLegacy } from "@/lib/content/utils";
import { hasViolationKeywords } from "@/lib/compliance/keyword-matcher";
import { flattenScriptsForAudit } from "@/lib/utils";
import { assembleAgentPrompt, formatPromptDocument, tracePrompt } from "@/lib/prompts";
import { runReviewAttributionEngine } from "@/lib/review/attribution-engine";
import type {
  CampaignData,
  ComplianceReport,
  ContentOutput,
  DarrenMatchOutput,
  InsightOutput,
  NutritionOutput,
  ReviewOutput,
  WorkflowContext,
} from "@/lib/types";
import type { ViolationCase } from "@/lib/types/library";

export function buildInsightOutput(ctx: WorkflowContext): InsightOutput {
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
  tracePrompt(prompt);

  const seed = getAgentDbInsight(ctx.product_id);
  const product = getAgentDbProduct(ctx.product_id);
  const dbSlice = sliceAgentDbForPrompt("insight", ctx.product_id);
  const data = runInsightScoringEngine(seed, {
    product_id: ctx.product_id,
    product: product ?? null,
    marketing_goal: ctx.marketing_goal ?? "conversion",
    violation_cases: (dbSlice.library_violations ?? []) as ViolationCase[],
  });
  const draft = initInsightDraft(data);
  const legacy = mapInsightToLegacy(data, draft);
  const product_tags = product ? productToTags(product) : ctx.product_tags;

  return {
    ...legacy,
    data,
    product_tags,
  };
}

export function buildNutritionOutput(ctx: WorkflowContext): NutritionOutput {
  const upstream = buildUpstreamFromAgent1(ctx);

  const prompt = assembleAgentPrompt("nutrition", {
    product_id: ctx.product_id,
    product_name: ctx.product_name,
    category: ctx.category,
    upstream_from_agent1: upstream,
    copilot_request: {},
  });
  tracePrompt(prompt);

  const base = getAgentDbNutrition(ctx.product_id);
  const data = runPainSolutionTargetedRetrieval(ctx, base);
  const draft = initNutritionDraft(data);
  return { ...mapNutritionToLegacy(data, draft), data };
}

export function buildContentOutput(ctx: WorkflowContext): ContentOutput {
  const hydrated = hydrateContentContextFromMockDb(ctx);
  const dbSlice = sliceAgentDbForPrompt("content", hydrated.product_id);
  const assembly = buildContentAssemblyInput(hydrated, {
    content_seed: dbSlice.content_seed,
    content_assets: (dbSlice.content_assets as unknown[]) ?? [],
  });

  const prompt = assembleAgentPrompt("content", {
    product_id: hydrated.product_id,
    platform: hydrated.platform,
    content_assembly: assembly,
  });
  tracePrompt(prompt);

  const seed = getAgentDbContent(hydrated.product_id);
  const semantic = buildContentSemanticDraft(hydrated);
  const data = finalizeContentFromSemantic(semantic, hydrated, seed);
  const draft = initContentDraft(data);
  const legacy = mapContentToLegacy(data, draft);
  return {
    xiaohongshu_copy: legacy.xiaohongshu_copy ?? "",
    douyin_script: legacy.douyin_script!,
    live_script: legacy.live_script!,
    content_tags: legacy.content_tags,
    data,
  };
}

export async function buildComplianceOutput(
  text: string,
  ctx: WorkflowContext
): Promise<ComplianceReport> {
  const prompt = assembleAgentPrompt("compliance", {
    product_id: ctx.product_id,
    upstream_summary: { audit_text_length: text.length },
  });
  tracePrompt(prompt);

  const auditText =
    text.trim().length > 0 ? text : flattenScriptsForAudit(ctx.generated_scripts);

  const samples = getAgentDbComplianceSamples();

  if (await hasViolationKeywords(auditText)) {
    return samples.violation_sample as ComplianceReport;
  }

  if (auditText.trim().length === 0) {
    return getAgentDbProductOutputs(ctx.product_id).compliance;
  }

  return samples.pass_sample as ComplianceReport;
}

export function buildDarrenOutput(ctx: WorkflowContext): DarrenMatchOutput {
  const darrenAssets = getAgentDbDarrenAssets();
  const dbSlice = sliceAgentDbForPrompt("darren", ctx.product_id);
  const assembly = buildDarrenAssemblyInput(
    ctx,
    darrenAssets,
    (dbSlice.roi_history as unknown[]) ?? []
  );

  const prompt = assembleAgentPrompt("darren", {
    product_id: ctx.product_id,
    platform: ctx.platform,
    darren_assembly: assembly,
  });
  tracePrompt(prompt);

  const semantic = buildDarrenSemanticDraft(ctx);
  semantic.runtime_meta = {
    ...semantic.runtime_meta,
    baseline_version: "2026_V1",
    pool_size_processed: assembly.external_pool_meta.pool_size,
  };

  const data = finalizeDarrenFromSemantic(semantic, {
    ctx,
    baseline: darrenAssets.baseline,
    historical: darrenAssets.historical,
    external: darrenAssets.external,
    brandGate: darrenAssets.brandGate,
    filter: { ...DEFAULT_DARREN_FILTER },
  });
  const draft = initDarrenDraft(data);
  const legacy = mapDarrenToLegacy(data, draft);
  return { ...legacy, data };
}

export function buildReviewOutput(data: CampaignData, ctx: WorkflowContext): ReviewOutput {
  const prompt = assembleAgentPrompt("review", {
    product_id: ctx.product_id,
    product_name: ctx.product_name,
    category: ctx.category,
    campaign_data: data as unknown as Record<string, unknown>,
  });
  tracePrompt(prompt);

  const result = runReviewAttributionEngine(ctx.product_id);
  return {
    ...result,
    prompt_document: formatPromptDocument(prompt),
  };
}
