import { getAgentDbComplianceSamples, getAgentDbDarrenAssets, getAgentDbProduct, getAgentDbProductOutputs, getAgentDbInsight, getAgentDbNutrition, getAgentDbContent } from "@/lib/agent-db";
import { runDarrenMatchEngine } from "@/lib/darren/match-engine";
import { initDarrenDraft, getPrimaryKol, mapDarrenToLegacy } from "@/lib/darren/utils";
import { DEFAULT_DARREN_FILTER } from "@/lib/types/darren";
import { initNutritionDraft, mapNutritionToLegacy } from "@/lib/nutrition/utils";
import {
  getConfirmedPainPoints,
  NutritionAgentInputError,
  runPainSolutionTargetedRetrieval,
} from "@/lib/nutrition/pain-solution-engine";
import { buildUpstreamTags, initContentDraft, mapContentToLegacy } from "@/lib/content/utils";
import { initInsightDraft, mapInsightToLegacy, productToTags } from "@/lib/insight/utils";
import { hasViolationKeywords } from "@/lib/compliance/keyword-matcher";
import { flattenScriptsForAudit } from "@/lib/utils";
import { assembleAgentPrompt, formatPromptDocument, tracePrompt } from "@/lib/prompts";
import { runReviewAttributionEngine } from "@/lib/review/attribution-engine";
import type { AgentService } from "@/lib/services/agent-service";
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
import type { ContentData } from "@/lib/types/content";

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomDelay() {
  return delay(800 + Math.random() * 700);
}

function buildInsightOutput(ctx: WorkflowContext): InsightOutput {
  const prompt = assembleAgentPrompt("insight", {
    product_id: ctx.product_id,
    product_name: ctx.product_name,
    category: ctx.category,
    upstream_summary: { session_id: ctx.session_id },
  });
  tracePrompt(prompt);

  const data = getAgentDbInsight(ctx.product_id);
  const draft = initInsightDraft(data);
  const legacy = mapInsightToLegacy(data, draft);
  const product = getAgentDbProduct(ctx.product_id);
  const product_tags = product ? productToTags(product) : ctx.product_tags;

  return {
    ...legacy,
    data,
    product_tags,
  };
}

function buildNutritionOutput(ctx: WorkflowContext): NutritionOutput {
  const confirmedPains = getConfirmedPainPoints(ctx);
  const hooks =
    ctx.insight_confirmed?.confirmed_hook_ids?.map((id) => {
      const hook = ctx.insight_data?.content_hooks.find((h) => h.id === id);
      return hook ? { id: hook.id, text: hook.text, related_pain_id: hook.related_pain_id } : null;
    }).filter(Boolean) ?? [];

  const prompt = assembleAgentPrompt("nutrition", {
    product_id: ctx.product_id,
    product_name: ctx.product_name,
    category: ctx.category,
    upstream_summary: {
      confirmed_pain_points: confirmedPains.map((p) => ({
        pain_id: p.id,
        text: p.text,
        emotion: p.emotion,
        related_ingredient: p.tags.related_ingredient,
      })),
      confirmed_audience_tags: ctx.insight_confirmed?.confirmed_audience_tags,
      content_hooks: hooks,
      product_tags: ctx.product_tags,
      retrieval_mode: "TARGETED_BY_PAIN",
    },
  });
  tracePrompt(prompt);

  const base = getAgentDbNutrition(ctx.product_id);
  const data = runPainSolutionTargetedRetrieval(ctx, base);
  const draft = initNutritionDraft(data);
  return { ...mapNutritionToLegacy(data, draft), data };
}

function buildContentOutput(ctx: WorkflowContext): ContentOutput {
  const upstream = buildUpstreamTags(ctx);
  const kolTags: string[] = [];
  if (ctx.darren_data && ctx.darren_draft) {
    const primary = getPrimaryKol(ctx.darren_data, ctx.darren_draft);
    if (primary) {
      kolTags.push(primary.kol_name, primary.platform);
      if (primary.match_scores.tier_label) {
        kolTags.push(`${primary.match_scores.tier_label}级达人`);
      }
    }
  }

  const prompt = assembleAgentPrompt("content", {
    product_id: ctx.product_id,
    platform: ctx.platform,
    upstream_summary: {
      upstream_tags: [...upstream, ...kolTags],
      darren_style: ctx.darren_style,
      optimization_feedback: ctx.optimization_feedback?.kol_script_attribution?.content_generation_bias,
      pain_solution_mapping: ctx.nutrition_data?.pain_solution_mapping,
    },
  });
  tracePrompt(prompt);

  const base = getAgentDbContent(ctx.product_id);
  const data: ContentData = {
    ...base,
    platform:
      ctx.platform === "xiaohongshu" || ctx.platform === "live" || ctx.platform === "douyin"
        ? ctx.platform
        : base.platform,
    darren_style: (ctx.darren_style as ContentData["darren_style"]) ?? base.darren_style,
    upstream_tags: [...upstream, ...kolTags.filter((t) => !upstream.includes(t))],
    legal_notice:
      ctx.nutrition_data?.compliant_claims[0]?.text
        ? "保健食品不是药物，不能代替药物治疗疾病。"
        : base.legal_notice,
  };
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

export class MockAgentService implements AgentService {
  async runInsight(ctx: WorkflowContext): Promise<InsightOutput> {
    await randomDelay();
    return buildInsightOutput(ctx);
  }

  async runNutrition(ctx: WorkflowContext): Promise<NutritionOutput> {
    await randomDelay();
    try {
      return buildNutritionOutput(ctx);
    } catch (e) {
      if (e instanceof NutritionAgentInputError) {
        throw e;
      }
      throw e;
    }
  }

  async runCompliance(
    text: string,
    ctx: WorkflowContext
  ): Promise<ComplianceReport> {
    await randomDelay();

    const prompt = assembleAgentPrompt("compliance", {
      product_id: ctx.product_id,
      upstream_summary: { audit_text_length: text.length },
    });
    tracePrompt(prompt);

    const auditText =
      text.trim().length > 0
        ? text
        : flattenScriptsForAudit(ctx.generated_scripts);

    const samples = getAgentDbComplianceSamples();

    if (await hasViolationKeywords(auditText)) {
      return samples.violation_sample as ComplianceReport;
    }

    if (auditText.trim().length === 0) {
      return getAgentDbProductOutputs(ctx.product_id).compliance;
    }

    return samples.pass_sample as ComplianceReport;
  }

  async runContent(ctx: WorkflowContext): Promise<ContentOutput> {
    await randomDelay();
    return buildContentOutput(ctx);
  }

  async runDarrenMatch(ctx: WorkflowContext): Promise<DarrenMatchOutput> {
    await randomDelay();

    const darrenAssets = getAgentDbDarrenAssets();
    const prompt = assembleAgentPrompt("darren", {
      product_id: ctx.product_id,
      platform: ctx.platform,
      upstream_summary: {
        content_tags: ctx.content_tags,
        optimization_feedback: ctx.optimization_feedback?.kol_script_attribution?.darren_selection_hints,
      },
    });
    tracePrompt(prompt);

    const data = runDarrenMatchEngine({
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

  async runReview(
    data: CampaignData,
    ctx: WorkflowContext
  ): Promise<ReviewOutput> {
    await randomDelay();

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
}
