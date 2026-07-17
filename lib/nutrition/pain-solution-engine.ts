import painSolutionTemplates from "@/mock/agent-db/nutrition/pain-solution-templates.json";
import { getAgentDbProduct } from "@/lib/agent-db";
import { getOrderedPains } from "@/lib/insight/utils";
import {
  applyNutritionScoringMetrics,
  scoreCompliantClaims,
  scorePainSolutionMapping,
} from "@/lib/nutrition/scoring-engine";
import type { WorkflowContext } from "@/lib/types";
import type { InsightPainPoint } from "@/lib/types/insight";
import type { PainSolutionTemplateEntry } from "@/lib/types/agent-db";
import type {
  NutritionData,
  NutritionSeedRecord,
  NutritionSemanticDraft,
  PainSolutionConfidenceLabel,
  PainSolutionMapping,
  PainSolutionMappingSemantic,
} from "@/lib/types/nutrition";

type PainTemplate = PainSolutionTemplateEntry;

function getProductPainTemplates(productId: string): Record<string, PainTemplate> {
  const all = painSolutionTemplates as Record<string, Record<string, PainTemplate>>;
  return all[productId] ?? all["ntl-calcium-iron-zinc"] ?? {};
}

export class NutritionAgentInputError extends Error {
  readonly code = 4006;

  constructor(message = "缺少 Agent 1 确认的痛点数据，无法执行靶向检索") {
    super(message);
    this.name = "NutritionAgentInputError";
  }
}

export function getConfirmedPainPoints(ctx: WorkflowContext): InsightPainPoint[] {
  if (!ctx.insight_confirmed?.confirmed_pain_point_ids.length) return [];
  if (!ctx.insight_data || !ctx.insight_draft) return [];

  const ordered = getOrderedPains(ctx.insight_data, ctx.insight_draft);
  const idSet = new Set(ctx.insight_confirmed.confirmed_pain_point_ids);
  return ordered.filter((p) => idSet.has(p.id));
}

export function assertNutritionInsightInput(ctx: WorkflowContext): InsightPainPoint[] {
  const pains = getConfirmedPainPoints(ctx);
  if (pains.length === 0) {
    throw new NutritionAgentInputError();
  }
  if (!ctx.product_tags?.ingredient?.length && !ctx.insight_data) {
    throw new NutritionAgentInputError("缺少产品成分标签，无法构造靶向检索 Query");
  }
  return pains;
}

/** 语义层靶向映射（不含 confidence，计分见 scoring-engine） */
export function buildMappingForPain(
  pain: InsightPainPoint,
  productId: string
): PainSolutionMappingSemantic | null {
  const templates = getProductPainTemplates(productId);
  const template = templates[pain.id];
  if (!template) return null;

  const ingredients =
    pain.tags.related_ingredient && pain.tags.related_ingredient.length > 0
      ? pain.tags.related_ingredient
      : template.query_ingredients;

  return {
    pain_id: pain.id,
    pain_text: pain.text,
    query_ingredients: ingredients,
    targeted_scientific_evidence: template.targeted_scientific_evidence,
    translated_selling_point: template.translated_selling_point,
    related_selling_point_id: template.related_selling_point_id,
  };
}

function nutritionBaseFromSeed(seed: NutritionSeedRecord): NutritionData {
  return {
    knowledge_id: seed.knowledge_id,
    generated_at: seed.generated_at,
    compliant_claims: seed.compliant_claims.map((c) => ({ ...c, confidence: 0 })),
    redline_claims: seed.redline_claims,
    selling_points: seed.selling_points,
    scientific_backup: seed.scientific_backup,
    ocr_ingredients: seed.ocr_ingredients,
    tags_summary: seed.tags_summary,
    warnings: seed.warnings,
    confidence_overall: 0,
  };
}

/** 以 Agent 1 确认痛点为检索原点 → 语义映射 → 规则引擎计分 */
export function runPainSolutionTargetedRetrieval(
  ctx: WorkflowContext,
  baseSeed: NutritionSeedRecord
): NutritionData {
  const base = nutritionBaseFromSeed(baseSeed);
  const pains = assertNutritionInsightInput(ctx);
  const product = getAgentDbProduct(ctx.product_id) ?? null;
  const mappings: PainSolutionMapping[] = [];
  const traces = [];

  for (const pain of pains) {
    const semantic = buildMappingForPain(pain, ctx.product_id);
    if (!semantic) continue;
    const scored = scorePainSolutionMapping(semantic, pain, product);
    mappings.push(scored.mapping);
    traces.push(scored.trace);
  }

  const selling_points = base.selling_points.map((sp) => {
    const linked = mappings.find((m) => m.related_selling_point_id === sp.id);
    if (!linked) return sp;
    return {
      ...sp,
      desc: linked.translated_selling_point,
      scientific_basis: linked.targeted_scientific_evidence.summary.slice(0, 48),
      tags: {
        ...sp.tags,
        related_pain_id: [...(sp.tags?.related_pain_id ?? []), linked.pain_id].filter(
          (id, i, arr) => arr.indexOf(id) === i
        ),
      },
    };
  });

  let data: NutritionData = {
    ...base,
    selling_points,
    pain_solution_mapping: mappings,
    warnings:
      mappings.length < pains.length
        ? [
            ...(base.warnings ?? []),
            `部分痛点暂无预置靶向模板，覆盖率 ${Math.round((mappings.length / pains.length) * 100)}%`,
          ]
        : base.warnings,
  };

  data = scoreCompliantClaims(data, product);
  data = applyNutritionScoringMetrics(data, pains.length, traces, product);

  return data;
}

/** 合并 LLM 语义草稿与 Mock 种子，再走靶向检索 + 计分 */
export function finalizeNutritionFromSemantic(
  ctx: WorkflowContext,
  semantic: NutritionSemanticDraft,
  baseSeed: NutritionSeedRecord
): NutritionData {
  const mergedSeed: NutritionSeedRecord = {
    ...baseSeed,
    knowledge_id: semantic.knowledge_id ?? baseSeed.knowledge_id,
    generated_at: semantic.generated_at ?? baseSeed.generated_at,
    compliant_claims: semantic.compliant_claims?.length
      ? semantic.compliant_claims
      : baseSeed.compliant_claims,
    redline_claims: semantic.redline_claims?.length
      ? semantic.redline_claims
      : baseSeed.redline_claims,
    selling_points: semantic.selling_points?.length
      ? semantic.selling_points
      : baseSeed.selling_points,
    scientific_backup: semantic.scientific_backup?.length
      ? semantic.scientific_backup
      : baseSeed.scientific_backup,
    ocr_ingredients: semantic.ocr_ingredients?.length
      ? semantic.ocr_ingredients
      : baseSeed.ocr_ingredients,
    tags_summary: semantic.tags_summary ?? baseSeed.tags_summary,
    warnings: semantic.warnings ?? baseSeed.warnings,
  };

  return runPainSolutionTargetedRetrieval(ctx, mergedSeed);
}

export function confidenceBadgeLabel(label: PainSolutionConfidenceLabel): string {
  if (label === "HIGH") return "高置信度";
  if (label === "MEDIUM") return "中置信度";
  return "低置信度";
}

export function confidenceBadgeTone(label: PainSolutionConfidenceLabel): string {
  if (label === "HIGH") return "bg-emerald-100 text-emerald-800";
  if (label === "MEDIUM") return "bg-amber-100 text-amber-800";
  return "bg-orange-100 text-orange-800";
}
