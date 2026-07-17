import painSolutionTemplates from "@/mock/agent-db/nutrition/pain-solution-templates.json";
import { getOrderedPains } from "@/lib/insight/utils";
import type { WorkflowContext } from "@/lib/types";
import type { InsightPainPoint } from "@/lib/types/insight";
import type {
  NutritionData,
  PainSolutionConfidenceLabel,
  PainSolutionMapping,
} from "@/lib/types/nutrition";

type PainTemplate = (typeof painSolutionTemplates)[keyof typeof painSolutionTemplates];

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

export function buildMappingForPain(pain: InsightPainPoint): PainSolutionMapping | null {
  const template = (painSolutionTemplates as Record<string, PainTemplate>)[pain.id];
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
    confidence_score: template.confidence_score,
    confidence_label: template.confidence_label as PainSolutionConfidenceLabel,
    related_selling_point_id: template.related_selling_point_id,
  };
}

/** 以 Agent 1 确认痛点为检索原点，生成 pain_solution_mapping 并回写关联卖点 */
export function runPainSolutionTargetedRetrieval(
  ctx: WorkflowContext,
  base: NutritionData
): NutritionData {
  const pains = assertNutritionInsightInput(ctx);
  const mappings: PainSolutionMapping[] = [];

  for (const pain of pains) {
    const mapping = buildMappingForPain(pain);
    if (mapping) mappings.push(mapping);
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

  const coverage = pains.length > 0 ? mappings.length / pains.length : 0;
  const avgConfidence =
    mappings.length > 0
      ? mappings.reduce((s, m) => s + m.confidence_score, 0) / mappings.length
      : base.confidence_overall / 100;

  return {
    ...base,
    selling_points,
    pain_solution_mapping: mappings,
    retrieval_mode: "TARGETED_BY_PAIN",
    pain_count_processed: pains.length,
    mapping_coverage_rate: Math.round(coverage * 100) / 100,
    confidence_overall: Math.min(
      99,
      Math.round(base.confidence_overall * 0.4 + avgConfidence * 100 * 0.6)
    ),
    warnings:
      mappings.length < pains.length
        ? [
            ...(base.warnings ?? []),
            `部分痛点暂无预置靶向模板，覆盖率 ${Math.round(coverage * 100)}%`,
          ]
        : base.warnings,
  };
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
