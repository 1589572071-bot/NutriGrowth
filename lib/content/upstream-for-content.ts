/**
 * Agent 1/2/3 → Agent 4 Content 上游数据契约
 */
import { getAgentDbContent, getAgentDbProduct } from "@/lib/agent-db";
import { buildUpstreamTags } from "@/lib/content/utils";
import { getPrimaryKol } from "@/lib/darren/utils";
import type { Product, WorkflowContext } from "@/lib/types";
import type { ContentPlatformKey, ContentStyleKey } from "@/lib/types/content";
import type { PainSolutionMapping } from "@/lib/types/nutrition";
import { DEFAULT_DARREN_DRAFT } from "@/lib/types/darren";

export interface UpstreamForContent {
  product_id: string;
  platform: ContentPlatformKey;
  darren_style: ContentStyleKey;
  upstream_tags: string[];
  target_audience?: {
    segment: string;
    identity: string;
    age_range: string;
  };
  confirmed_pain_points: Array<{
    pain_id: string;
    pain_text: string;
    emotion?: string;
  }>;
  content_hooks: Array<{ hook_id: string; text: string; style?: string }>;
  content_opportunities: string[];
  pain_solution_mapping: PainSolutionMapping[];
  compliant_claims: Array<{ id: string; text: string; type?: string }>;
  forbidden_claims: string[];
  primary_kol?: {
    kol_id: string;
    kol_name: string;
    platform: string;
    tier_label?: string;
  };
  brief_excerpt?: string;
  content_directions?: string[];
  script_guidelines?: {
    hook_seconds?: string;
    scientific_explain?: string;
    compliance_redlines?: string[];
  };
  optimization_feedback?: unknown;
}

export interface ContentAssemblyInput {
  product: Product;
  platform: ContentPlatformKey;
  darren_style: ContentStyleKey;
  content_seed: unknown;
  content_assets: unknown[];
  upstream: UpstreamForContent;
}

export class ContentAgentInputError extends Error {
  readonly code = 4009;

  constructor(message = "内容生成需先完成洞察、营养与达人初选并确认主推") {
    super(message);
    this.name = "ContentAgentInputError";
  }
}

const DEFAULT_LEGAL =
  "保健食品不是药物，不能代替药物治疗疾病。";

export function resolveContentPlatform(ctx: WorkflowContext): ContentPlatformKey {
  if (
    ctx.platform === "douyin" ||
    ctx.platform === "xiaohongshu" ||
    ctx.platform === "live"
  ) {
    return ctx.platform;
  }
  return getAgentDbContent(ctx.product_id).platform;
}

export function resolveContentDarrenStyle(ctx: WorkflowContext): ContentStyleKey {
  const style = ctx.darren_style ?? getAgentDbContent(ctx.product_id).darren_style;
  if (style === "professional" || style === "seeding" || style === "drama") {
    return style;
  }
  return "seeding";
}

function buildContentUpstreamTags(ctx: WorkflowContext): string[] {
  const base = buildUpstreamTags(ctx);
  const tags = [...base];
  if (ctx.darren_data) {
    const primary = getPrimaryKol(ctx.darren_data, ctx.darren_draft ?? DEFAULT_DARREN_DRAFT);
    if (primary) {
      if (primary.kol_name && !tags.includes(primary.kol_name)) tags.push(primary.kol_name);
      if (primary.platform && !tags.includes(primary.platform)) tags.push(primary.platform);
      if (primary.match_scores.tier_label) {
        const tierTag = `${primary.match_scores.tier_label}级达人`;
        if (!tags.includes(tierTag)) tags.push(tierTag);
      }
    }
  }
  return tags.filter(Boolean);
}

export function buildUpstreamForContent(ctx: WorkflowContext): UpstreamForContent {
  const insight = ctx.insight_data;
  const confirmedIds = ctx.insight_confirmed?.confirmed_pain_point_ids ?? [];
  const confirmedPains = confirmedIds.map((id) => {
    const pain = insight?.pain_points.find((p) => p.id === id);
    return {
      pain_id: id,
      pain_text: pain?.text ?? id,
      emotion: pain?.emotion,
    };
  });

  const hooks =
    insight?.content_hooks?.slice(0, 5).map((h) => ({
      hook_id: h.id,
      text: h.text,
      style: h.style,
    })) ?? [];

  const nutrition = ctx.nutrition_data;
  const compliant =
    nutrition?.compliant_claims?.map((c) => ({
      id: c.id,
      text: c.text,
      type: c.type,
    })) ??
    (ctx.compliant_claims ?? []).map((text, i) => ({ id: `claim_${i}`, text }));

  const primary = ctx.darren_data
    ? getPrimaryKol(ctx.darren_data, ctx.darren_draft ?? DEFAULT_DARREN_DRAFT)
    : undefined;

  const structured = ctx.darren_data?.brief_structured;

  return {
    product_id: ctx.product_id,
    platform: resolveContentPlatform(ctx),
    darren_style: resolveContentDarrenStyle(ctx),
    upstream_tags: buildContentUpstreamTags(ctx),
    target_audience: ctx.target_audience
      ? {
          segment: ctx.target_audience.segment,
          identity: ctx.target_audience.identity,
          age_range: ctx.target_audience.age_range,
        }
      : undefined,
    confirmed_pain_points: confirmedPains,
    content_hooks: hooks,
    content_opportunities: ctx.content_opportunities ?? [],
    pain_solution_mapping: nutrition?.pain_solution_mapping ?? [],
    compliant_claims: compliant,
    forbidden_claims:
      nutrition?.redline_claims?.map((r) => r.text) ?? ctx.forbidden_claims ?? [],
    primary_kol: primary
      ? {
          kol_id: primary.kol_id,
          kol_name: primary.kol_name,
          platform: primary.platform,
          tier_label: primary.match_scores.tier_label,
        }
      : undefined,
    brief_excerpt: ctx.darren_brief?.slice(0, 400) ?? ctx.darren_data?.brief?.slice(0, 400),
    content_directions: structured?.content_directions,
    script_guidelines: structured?.script_guidelines,
    optimization_feedback:
      ctx.optimization_feedback?.kol_script_attribution?.content_generation_bias,
  };
}

export function assertContentUpstream(ctx: WorkflowContext): void {
  if (!ctx.insight_confirmed?.confirmed_pain_point_ids?.length) {
    throw new ContentAgentInputError("缺少已确认的用户洞察");
  }
  if (!ctx.nutrition_data?.pain_solution_mapping?.length) {
    throw new ContentAgentInputError("缺少营养知识卡片与 pain_solution_mapping，请先完成 Agent 2");
  }
  if (!ctx.darren_data?.recommended_influencers?.length) {
    throw new ContentAgentInputError("缺少达人匹配结果，请先完成 Agent 3 Darren");
  }
  const tags = buildContentUpstreamTags(ctx);
  if (!tags.length) {
    throw new ContentAgentInputError("upstream_tags 为空，无法组装内容 Prompt");
  }
}

export function buildContentAssemblyInput(
  ctx: WorkflowContext,
  assets: { content_seed: unknown; content_assets: unknown[] }
): ContentAssemblyInput {
  assertContentUpstream(ctx);
  const product = getAgentDbProduct(ctx.product_id);
  if (!product) {
    throw new Error(`未找到产品 ${ctx.product_id}`);
  }

  return {
    product,
    platform: resolveContentPlatform(ctx),
    darren_style: resolveContentDarrenStyle(ctx),
    content_seed: assets.content_seed,
    content_assets: assets.content_assets,
    upstream: buildUpstreamForContent(ctx),
  };
}

export function resolveContentLegalNotice(ctx: WorkflowContext, fallback?: string): string {
  const fromNutrition = ctx.nutrition_data?.compliant_claims?.[0]?.text;
  if (fromNutrition) return DEFAULT_LEGAL;
  return fallback ?? DEFAULT_LEGAL;
}
