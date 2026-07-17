/**
 * Agent 2 · Nutrition Compliance 规则计分引擎
 * score / blocked 仅由此模块计算，LLM 不得覆写
 */
import type {
  NutritionComplianceHit,
  NutritionComplianceReport,
  NutritionComplianceScoringTrace,
  NutritionComplianceSemanticDraft,
} from "@/lib/types/nutrition";

const SCORE_PASS_THRESHOLD = 60;

const LEVEL_PENALTY = {
  high: 25,
  medium: 10,
  low: 3,
} as const;

function ensureHitIds(
  hits: NutritionComplianceSemanticDraft["hits"]
): NutritionComplianceHit[] {
  return hits.map((h, i) => ({
    ...h,
    id: h.id || `hit-${h.source_id}-${h.keyword}-${i}`,
  }));
}

function dedupeHits(hits: NutritionComplianceHit[]): NutritionComplianceHit[] {
  return hits.filter((h, i, arr) => arr.findIndex((x) => x.id === h.id) === i);
}

/** 由 LLM / Mock 语义层 hits → 完整 NutritionComplianceReport */
export function applyComplianceScoringMetrics(
  draft: NutritionComplianceSemanticDraft
): NutritionComplianceReport {
  const hits = dedupeHits(ensureHitIds(draft.hits));
  const highCount = hits.filter((h) => h.level === "high").length;
  const mediumCount = hits.filter((h) => h.level === "medium").length;
  const lowCount = hits.filter((h) => h.level === "low").length;

  const highPenalty = highCount * LEVEL_PENALTY.high;
  const mediumPenalty = mediumCount * LEVEL_PENALTY.medium;
  const lowPenalty = lowCount * LEVEL_PENALTY.low;

  let score = 100 - highPenalty - mediumPenalty - lowPenalty;
  score = Math.max(0, Math.min(100, score));

  const blocked = highCount > 0 || score < SCORE_PASS_THRESHOLD;

  const factors = [
    { rule: "base", value: 100, note: "起始分" },
    ...(highCount > 0
      ? [{ rule: "high_hits", value: -highPenalty, note: `${highCount}×P0/high` }]
      : []),
    ...(mediumCount > 0
      ? [{ rule: "medium_hits", value: -mediumPenalty, note: `${mediumCount}×P1/medium` }]
      : []),
    ...(lowCount > 0
      ? [{ rule: "low_hits", value: -lowPenalty, note: `${lowCount}×low` }]
      : []),
    ...(score < SCORE_PASS_THRESHOLD
      ? [{ rule: "score_gate", value: 0, note: `score=${score} < ${SCORE_PASS_THRESHOLD}` }]
      : []),
  ];

  const scoring_trace: NutritionComplianceScoringTrace = {
    score,
    blocked,
    high_count: highCount,
    medium_count: mediumCount,
    low_count: lowCount,
    pass_threshold: SCORE_PASS_THRESHOLD,
    factors,
  };

  return {
    score,
    blocked,
    hits,
    checked_at: draft.checked_at ?? new Date().toISOString(),
    scoring_trace,
  };
}

export function nutritionComplianceStatusFromReport(
  report: NutritionComplianceReport
): "passed" | "blocked" {
  return report.blocked ? "blocked" : "passed";
}
