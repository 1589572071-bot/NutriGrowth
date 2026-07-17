/**
 * Agent 2/3 → Agent 3 Darren 上游数据契约
 */
import { getAgentDbProduct } from "@/lib/agent-db";
import { buildUpstreamTags } from "@/lib/content/utils";
import type { Product, WorkflowContext } from "@/lib/types";
import type { SptTargetBaseline } from "@/lib/types/darren";

export interface UpstreamForDarren {
  content_tags: string[];
  compliant_claims: string[];
  forbidden_claims: string[];
  pain_points: string[];
  content_opportunities: string[];
  target_audience?: {
    segment: string;
    identity: string;
    age_range: string;
  };
  nutrition_selling_point_ids?: string[];
  pain_solution_mapping_count?: number;
  darren_selection_hints?: string[];
  optimization_feedback?: unknown;
  platform: string;
}

export interface DarrenExternalPoolMeta {
  pool_size: number;
  platform?: string;
  fetched_at?: string;
}

export interface DarrenAssemblyInput {
  product: Product;
  target_baseline: SptTargetBaseline;
  roi_history_sample: unknown[];
  external_pool_meta: DarrenExternalPoolMeta;
  upstream: UpstreamForDarren;
}

export class DarrenAgentInputError extends Error {
  readonly code = 4008;

  constructor(message = "请先确认用户洞察与营养知识后再运行达人匹配") {
    super(message);
    this.name = "DarrenAgentInputError";
  }
}

export function buildUpstreamForDarren(ctx: WorkflowContext): UpstreamForDarren {
  const contentTags =
    ctx.content_tags && ctx.content_tags.length > 0
      ? ctx.content_tags
      : buildUpstreamTags(ctx);

  return {
    content_tags: contentTags,
    compliant_claims: ctx.compliant_claims ?? [],
    forbidden_claims: ctx.forbidden_claims ?? [],
    pain_points: ctx.pain_points ?? [],
    content_opportunities: ctx.content_opportunities ?? [],
    target_audience: ctx.target_audience
      ? {
          segment: ctx.target_audience.segment,
          identity: ctx.target_audience.identity,
          age_range: ctx.target_audience.age_range,
        }
      : undefined,
    nutrition_selling_point_ids: ctx.nutrition_draft?.selected_selling_point_ids,
    pain_solution_mapping_count: ctx.nutrition_data?.pain_solution_mapping?.length,
    darren_selection_hints:
      ctx.optimization_feedback?.kol_script_attribution?.darren_selection_hints,
    optimization_feedback: ctx.optimization_feedback?.kol_script_attribution,
    platform: ctx.platform ?? "all",
  };
}

export function assertDarrenUpstream(ctx: WorkflowContext): void {
  if (!ctx.insight_confirmed?.confirmed_pain_point_ids?.length) {
    throw new DarrenAgentInputError("缺少已确认的用户洞察");
  }
  if (!ctx.nutrition_data) {
    throw new DarrenAgentInputError("缺少营养知识卡片，请先完成 Agent 2");
  }
}

export function buildDarrenAssemblyInput(
  ctx: WorkflowContext,
  assets: {
    baseline: SptTargetBaseline;
    external: { candidates?: unknown[]; platform?: string; fetched_at?: string };
  },
  roiHistorySample: unknown[]
): DarrenAssemblyInput {
  assertDarrenUpstream(ctx);
  const product = getAgentDbProduct(ctx.product_id);
  if (!product) {
    throw new Error(`未找到产品 ${ctx.product_id}`);
  }

  return {
    product,
    target_baseline: assets.baseline,
    roi_history_sample: roiHistorySample,
    external_pool_meta: {
      pool_size: assets.external.candidates?.length ?? 0,
      platform: assets.external.platform,
      fetched_at: assets.external.fetched_at,
    },
    upstream: buildUpstreamForDarren(ctx),
  };
}
