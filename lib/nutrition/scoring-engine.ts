/**
 * Agent 2 营养 · 规则计分引擎
 */
import type { Product } from "@/lib/types";
import type { InsightPainPoint } from "@/lib/types/insight";
import type {
  NutritionData,
  NutritionMappingScoreTrace,
  NutritionScoreFactorTrace,
  NutritionScoringTrace,
  PainSolutionConfidenceLabel,
  PainSolutionMapping,
  PainSolutionMappingSemantic,
} from "@/lib/types/nutrition";

const SOURCE_BONUS: Record<string, number> = {
  SGS: 18,
  PubMed: 15,
  CLIN: 14,
  DRI: 10,
};

const FREQUENCY_BONUS: Record<string, number> = {
  高频: 10,
  中频: 5,
  低频: 0,
};

function clamp(n: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, Math.round(n)));
}

function factor(rule: string, value: number, note?: string): NutritionScoreFactorTrace {
  return { rule, value, note };
}

function labelFromScore(score: number): PainSolutionConfidenceLabel {
  if (score >= 85) return "HIGH";
  if (score >= 60) return "MEDIUM";
  return "LOW";
}

function evidenceSourceBonus(citationId: string, title: string): number {
  const key = `${citationId} ${title}`.toUpperCase();
  if (/SGS/.test(key)) return SOURCE_BONUS.SGS;
  if (/PUBMED|PMID/.test(key)) return SOURCE_BONUS.PubMed;
  if (/CLIN|临床/.test(key)) return SOURCE_BONUS.CLIN;
  if (/DRI|膳食/.test(key)) return SOURCE_BONUS.DRI;
  return 8;
}

function ingredientOverlapScore(
  queryIngredients: string[],
  product: Product | null | undefined
): { score: number; factors: NutritionScoreFactorTrace[] } {
  const names = product?.ingredients.map((i) => i.name) ?? [];
  if (!names.length || !queryIngredients.length) {
    return { score: 40, factors: [factor("ingredient_overlap", 40, "缺少对照")] };
  }
  let hits = 0;
  for (const q of queryIngredients) {
    if (names.some((n) => n.includes(q) || q.includes(n))) hits += 1;
  }
  const score = clamp((hits / queryIngredients.length) * 100);
  return {
    score,
    factors: [factor("ingredient_overlap", score, `${hits}/${queryIngredients.length}`)],
  };
}

export function scorePainSolutionMapping(
  mapping: PainSolutionMappingSemantic,
  pain: InsightPainPoint | undefined,
  product: Product | null | undefined
): { mapping: PainSolutionMapping; trace: NutritionMappingScoreTrace } {
  const factors: NutritionScoreFactorTrace[] = [];
  let score = 48;

  if (mapping.translated_selling_point.length >= 8) {
    score += 22;
    factors.push(factor("template_match", 22));
  }

  const evBonus = evidenceSourceBonus(
    mapping.targeted_scientific_evidence.citation_id,
    mapping.targeted_scientific_evidence.source_title
  );
  score += evBonus;
  factors.push(factor("evidence_source", evBonus, mapping.targeted_scientific_evidence.citation_id));

  const { score: ingScore, factors: ingFactors } = ingredientOverlapScore(
    mapping.query_ingredients,
    product
  );
  score += ingScore * 0.2;
  factors.push(...ingFactors.map((f) => ({ ...f, value: f.value * 0.2 })));

  if (pain?.tags.frequency) {
    const fb = FREQUENCY_BONUS[pain.tags.frequency] ?? 0;
    score += fb;
    factors.push(factor("pain_frequency", fb, pain.tags.frequency));
  }

  if (pain?.tags.source_detail && /\d+/.test(pain.tags.source_detail)) {
    score += 6;
    factors.push(factor("source_evidence", 6));
  }

  if (mapping.targeted_scientific_evidence.summary.length >= 24) {
    score += 4;
    factors.push(factor("summary_richness", 4));
  }

  const confidence_score = clamp(score);
  return {
    mapping: { ...mapping, confidence_score, confidence_label: labelFromScore(confidence_score) },
    trace: {
      pain_id: mapping.pain_id,
      confidence_score,
      confidence_label: labelFromScore(confidence_score),
      factors,
    },
  };
}

export function applyNutritionScoringMetrics(
  data: NutritionData,
  painsProcessed: number,
  mappingTraces: NutritionMappingScoreTrace[],
  product: Product | null | undefined
): NutritionData {
  const mappings = data.pain_solution_mapping ?? [];
  const coverage =
    painsProcessed > 0 ? Math.round((mappings.length / painsProcessed) * 100) / 100 : 0;

  const avgMapping =
    mappings.length > 0
      ? mappings.reduce((s, m) => s + m.confidence_score, 0) / mappings.length
      : 0;

  const registeredClaims = data.compliant_claims.filter((c) => c.type === "registered").length;
  const claimBonus = Math.min(registeredClaims * 4, 16);
  const refBonus = Math.min(data.scientific_backup.length * 3, 12);

  const overallFactors: NutritionScoreFactorTrace[] = [
    factor("avg_mapping_confidence", avgMapping * 0.55),
    factor("mapping_coverage", coverage * 100 * 0.25),
    factor("registered_claims", claimBonus * 0.1),
    factor("scientific_backup", refBonus * 0.1),
  ];

  let confidence_overall = clamp(
    avgMapping * 0.55 + coverage * 100 * 0.25 + claimBonus * 0.1 + refBonus * 0.1
  );

  if (coverage < 1 && painsProcessed > 0) {
    const penalty = Math.round((1 - coverage) * 15);
    confidence_overall = clamp(confidence_overall - penalty);
    overallFactors.push(factor("coverage_penalty", -penalty, `${Math.round(coverage * 100)}%`));
  }

  return {
    ...data,
    retrieval_mode: "TARGETED_BY_PAIN",
    pain_count_processed: painsProcessed,
    mapping_coverage_rate: coverage,
    confidence_overall,
    scoring_trace: {
      pain_count_processed: painsProcessed,
      mapping_coverage_rate: coverage,
      confidence_overall,
      mapping_scores: mappingTraces,
      overall_factors: overallFactors,
    },
  };
}

export function scoreCompliantClaims(
  data: NutritionData,
  product: Product | null | undefined
): NutritionData {
  const compliant_claims = data.compliant_claims.map((c) => {
    if (c.type === "registered") {
      const inAllowed = product?.allowed_claims.some(
        (a) => a.includes(c.text) || c.text.includes(a)
      );
      return { ...c, confidence: inAllowed ? 95 : 72 };
    }
    return { ...c, confidence: 82 };
  });
  return { ...data, compliant_claims };
}
