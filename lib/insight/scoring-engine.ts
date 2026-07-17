/**
 * Agent 1 洞察 · 规则计分引擎
 * 输入：语义草稿（Mock 种子 / LLM 输出）+ 产品 + 营销目标 + 违规案例
 * 输出：带 confidence / weight / confidence_overall 的 InsightData
 */
import type { MarketingGoal, Product } from "@/lib/types";
import type { ViolationCase } from "@/lib/types/library";
import type {
  InsightAudience,
  InsightContentHook,
  InsightData,
  InsightPainPoint,
  InsightScoringInput,
  InsightScoringTrace,
  InsightScoreFactorTrace,
  InsightSeedRecord,
  InsightSemanticDraft,
  PainEmotion,
} from "@/lib/types/insight";

const FREQUENCY_SCORE: Record<string, number> = {
  高频: 100,
  中频: 65,
  低频: 35,
};

const INTENSITY_SCORE: Record<string, number> = {
  强: 85,
  中: 65,
  弱: 45,
};

const EMOTION_GOAL_BOOST: Record<
  MarketingGoal,
  Partial<Record<PainEmotion, number>>
> = {
  conversion: { 痛点: 12, 痒点: 4, 爽点: 6 },
  exposure: { 痛点: 6, 痒点: 10, 爽点: 8 },
};

const PAIN_TYPE_GOAL_BOOST: Record<MarketingGoal, Record<string, number>> = {
  conversion: {
    剂型痛点: 10,
    使用痛点: 10,
    效果痛点: 8,
    安全痛点: 6,
  },
  exposure: {
    配方顾虑: 6,
    信任痛点: 5,
  },
};

function clamp(n: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, Math.round(n)));
}

function factor(rule: string, value: number, note?: string): InsightScoreFactorTrace {
  return { rule, value, note };
}

function collectViolationKeywords(cases: ViolationCase[] | undefined): string[] {
  if (!cases?.length) return [];
  const keys = new Set<string>();
  for (const c of cases) {
    for (const r of c.risk_items ?? []) {
      if (r.original) keys.add(r.original);
    }
    for (const word of c.original_text.match(/[\u4e00-\u9fa5]{2,8}/g) ?? []) {
      if (/治疗|预防|增强免疫|长高|最好|第一/.test(word)) keys.add(word);
    }
  }
  return Array.from(keys);
}

function textHitsViolation(text: string, keywords: string[]): string[] {
  return keywords.filter((k) => k.length >= 2 && text.includes(k));
}

function ingredientNames(product: Product | null | undefined): string[] {
  return product?.ingredients.map((i) => i.name) ?? [];
}

function audienceMatchScore(
  pain: InsightSemanticDraft["pain_points"][number],
  audiences: InsightSemanticDraft["audiences"],
  product: Product | null | undefined
): { score: number; factors: InsightScoreFactorTrace[] } {
  const factors: InsightScoreFactorTrace[] = [];
  const related = pain.tags.related_audience ?? [];
  const core = audiences.filter((a) => a.is_core).map((a) => a.name);
  const allNames = audiences.map((a) => a.name);

  let overlap = 0;
  for (const name of related) {
    if (core.some((c) => name.includes(c) || c.includes(name))) overlap += 1;
    else if (allNames.some((n) => name.includes(n) || n.includes(name))) overlap += 0.5;
  }
  const audiencePart = clamp(related.length ? (overlap / related.length) * 100 : 50);
  factors.push(
    factor("audience_overlap", audiencePart, `related_audience×${related.length}`)
  );

  const productTags = product?.target_audience_tags ?? [];
  let productOverlap = 0;
  for (const tag of productTags) {
    if (related.some((r) => tag.includes(r) || r.includes(tag))) productOverlap += 1;
  }
  const productPart = clamp(
    productTags.length ? (productOverlap / productTags.length) * 100 : 40
  );
  factors.push(factor("product_audience_fit", productPart));

  return {
    score: clamp(audiencePart * 0.7 + productPart * 0.3),
    factors,
  };
}

function ingredientMatchScore(
  pain: InsightSemanticDraft["pain_points"][number],
  product: Product | null | undefined
): { score: number; factors: InsightScoreFactorTrace[] } {
  const names = ingredientNames(product);
  const related = pain.tags.related_ingredient ?? [];
  if (!names.length || !related.length) {
    return { score: 45, factors: [factor("ingredient_match", 45, "缺少成分对照")] };
  }
  let hits = 0;
  for (const ing of related) {
    if (names.some((n) => n.includes(ing) || ing.includes(n))) hits += 1;
  }
  const score = clamp((hits / related.length) * 100);
  return {
    score,
    factors: [factor("ingredient_match", score, `${hits}/${related.length} 成分命中`)],
  };
}

function scoreAudience(
  audience: InsightSemanticDraft["audiences"][number],
  product: Product | null | undefined,
  marketingGoal: MarketingGoal
): { confidence: number; factors: InsightScoreFactorTrace[] } {
  const factors: InsightScoreFactorTrace[] = [];
  let base = 52;

  if (audience.is_core) {
    base += 12;
    factors.push(factor("is_core", 12));
  }

  const tagFields = [
    audience.tags.identity?.length,
    audience.tags.age_range,
    audience.tags.info_channel?.length,
    audience.tags.consumer_trait?.length,
  ].filter(Boolean).length;
  const tagBonus = tagFields * 4;
  base += tagBonus;
  factors.push(factor("tag_completeness", tagBonus, `${tagFields}/4 标签维度`));

  const productTags = product?.target_audience_tags ?? [];
  const nameHit = productTags.some(
    (t) =>
      audience.name.includes(t) ||
      t.includes(audience.name) ||
      audience.tags.identity?.some((id) => t.includes(id) || id.includes(t))
  );
  if (nameHit) {
    base += 14;
    factors.push(factor("product_persona_match", 14));
  }

  if (marketingGoal === "exposure" && /焦虑|向往|情感/.test(audience.tags.emotion_type ?? "")) {
    base += 6;
    factors.push(factor("exposure_emotion_fit", 6));
  }
  if (marketingGoal === "conversion" && audience.tags.decision_role === "决策购买者") {
    base += 5;
    factors.push(factor("conversion_decision_role", 5));
  }

  const sourceDetail = audience.desc?.length ?? 0;
  if (sourceDetail >= 20) {
    base += 4;
    factors.push(factor("desc_richness", 4));
  }

  return { confidence: clamp(base), factors };
}

function scorePainWeight(
  pain: InsightSemanticDraft["pain_points"][number],
  audiences: InsightSemanticDraft["audiences"],
  product: Product | null | undefined,
  marketingGoal: MarketingGoal
): { weight: number; factors: InsightScoreFactorTrace[] } {
  const freqScore = FREQUENCY_SCORE[pain.tags.frequency] ?? 50;
  const { score: audScore, factors: audFactors } = audienceMatchScore(
    pain,
    audiences,
    product
  );
  const { score: ingScore, factors: ingFactors } = ingredientMatchScore(pain, product);

  let weight = freqScore * 0.5 + audScore * 0.3 + ingScore * 0.2;

  const factors: InsightScoreFactorTrace[] = [
    factor("frequency", freqScore * 0.5, pain.tags.frequency),
    ...audFactors.map((f) => ({ ...f, value: f.value * 0.3 })),
    ...ingFactors.map((f) => ({ ...f, value: f.value * 0.2 })),
  ];

  const emotionBoost = EMOTION_GOAL_BOOST[marketingGoal][pain.tags.emotion] ?? 0;
  if (emotionBoost) {
    weight += emotionBoost;
    factors.push(factor("emotion_goal_boost", emotionBoost, pain.tags.emotion));
  }

  const painType = pain.tags.pain_type?.[0] ?? pain.tags.category;
  if (painType) {
    const typeBoost = PAIN_TYPE_GOAL_BOOST[marketingGoal][painType] ?? 0;
    if (typeBoost) {
      weight += typeBoost;
      factors.push(factor("pain_type_goal_boost", typeBoost, painType));
    }
  }

  if (pain.tags.source_detail && /\d+/.test(pain.tags.source_detail)) {
    weight += 5;
    factors.push(factor("source_evidence", 5, pain.tags.source_detail.slice(0, 24)));
  }

  return { weight: clamp(weight), factors };
}

function scoreHook(
  hook: InsightSemanticDraft["content_hooks"][number],
  painWeightById: Map<string, number>,
  violationKeywords: string[]
): { confidence: number; factors: InsightScoreFactorTrace[] } {
  const factors: InsightScoreFactorTrace[] = [];
  const painWeight = painWeightById.get(hook.related_pain_id) ?? 50;
  let score = painWeight * 0.55;

  factors.push(factor("linked_pain_weight", painWeight * 0.55));

  const intensity = hook.tags?.intensity ?? "中";
  const intScore = (INTENSITY_SCORE[intensity] ?? 65) * 0.25;
  score += intScore;
  factors.push(factor("hook_intensity", intScore, intensity));

  const styleBonus = hook.style ? 8 : 0;
  score += styleBonus;
  if (styleBonus) factors.push(factor("style_defined", styleBonus));

  const platformCount = hook.tags?.platform?.length ?? 0;
  if (platformCount >= 2) {
    score += 5;
    factors.push(factor("multi_platform", 5));
  }

  const hits = textHitsViolation(hook.text, violationKeywords);
  if (hits.length) {
    const penalty = hits.length * 18;
    score -= penalty;
    factors.push(factor("violation_penalty", -penalty, hits.join("、")));
  }

  return { confidence: clamp(score), factors };
}

function buildWarnings(
  audiences: InsightAudience[],
  painPoints: InsightPainPoint[],
  hooks: InsightContentHook[],
  violationKeywords: string[]
): string[] {
  const warnings: string[] = [];

  for (const a of audiences) {
    if (a.confidence < 60) {
      warnings.push(`人群「${a.name}」置信度 ${a.confidence}%，建议人工确认或补充数据源`);
    }
  }

  for (const p of painPoints) {
    const hookCount = hooks.filter((h) => h.related_pain_id === p.id).length;
    if (hookCount < 2) {
      warnings.push(`痛点「${p.text.slice(0, 16)}…」仅 ${hookCount} 条钩子，建议补至 ≥2`);
    }
    const hits = textHitsViolation(p.text, violationKeywords);
    if (hits.length) {
      warnings.push(`痛点文案含合规敏感表述：${hits.join("、")}`);
    }
  }

  for (const h of hooks) {
    const hits = textHitsViolation(h.text, violationKeywords);
    if (hits.length) {
      warnings.push(`钩子「${h.text.slice(0, 12)}…」含合规敏感词：${hits.join("、")}`);
    }
  }

  return warnings;
}

/** 从完整 InsightData / Mock 种子提取语义层（剥离旧分数） */
export function semanticFromInsightSeed(
  seed: InsightData | InsightSeedRecord | InsightSemanticDraft
): InsightSemanticDraft {
  return {
    insight_id: seed.insight_id,
    generated_at: seed.generated_at,
    generation_mode: seed.generation_mode,
    tags_summary: seed.tags_summary,
    warnings: seed.warnings ? [...seed.warnings] : undefined,
    audiences: seed.audiences.map((a) => {
      const { confidence: _removed, ...rest } = a as InsightAudience;
      return rest;
    }),
    pain_points: seed.pain_points.map((p) => {
      const { weight: _removed, ...rest } = p as InsightPainPoint;
      return rest;
    }),
    content_hooks: seed.content_hooks.map((h) => {
      const { confidence: _removed, ...rest } = h as InsightContentHook;
      return rest;
    }),
  };
}

/** 规则引擎：语义草稿 → 带数值的 InsightData */
export function scoreInsightDraft(input: InsightScoringInput): InsightData {
  const marketingGoal = input.marketing_goal ?? "conversion";
  const violationKeywords = [
    ...collectViolationKeywords(input.violation_cases),
    ...(input.product?.forbidden_claims ?? []),
  ];

  const audienceTraces = input.draft.audiences.map((a) => {
    const { confidence, factors } = scoreAudience(a, input.product, marketingGoal);
    return { audience_id: a.id, confidence, factors };
  });

  const painTraces = input.draft.pain_points.map((p) => {
    const { weight, factors } = scorePainWeight(
      p,
      input.draft.audiences,
      input.product,
      marketingGoal
    );
    return { pain_id: p.id, weight, factors };
  });

  const painWeightById = new Map(painTraces.map((t) => [t.pain_id, t.weight]));

  const hookTraces = input.draft.content_hooks.map((h) => {
    const { confidence, factors } = scoreHook(h, painWeightById, violationKeywords);
    return { hook_id: h.id, confidence, factors };
  });

  const audiences: InsightAudience[] = input.draft.audiences.map((a, i) => ({
    ...a,
    confidence: audienceTraces[i].confidence,
  }));

  const pain_points: InsightPainPoint[] = input.draft.pain_points.map((p, i) => ({
    ...p,
    weight: painTraces[i].weight,
  }));

  const content_hooks: InsightContentHook[] = input.draft.content_hooks.map((h, i) => ({
    ...h,
    confidence: hookTraces[i].confidence,
  }));

  const coreAudiences = audiences.filter((a) => a.is_core);
  const avgAudience =
    coreAudiences.length > 0
      ? coreAudiences.reduce((s, a) => s + a.confidence, 0) / coreAudiences.length
      : audiences.reduce((s, a) => s + a.confidence, 0) / Math.max(audiences.length, 1);

  const topPains = [...pain_points].sort((a, b) => b.weight - a.weight).slice(0, 3);
  const avgPain =
    topPains.length > 0
      ? topPains.reduce((s, p) => s + p.weight, 0) / topPains.length
      : 0;

  const avgHook =
    content_hooks.length > 0
      ? content_hooks.reduce((s, h) => s + h.confidence, 0) / content_hooks.length
      : 0;

  const overallFactors: InsightScoreFactorTrace[] = [
    factor("avg_core_audience_confidence", avgAudience * 0.35),
    factor("avg_top3_pain_weight", avgPain * 0.45),
    factor("avg_hook_confidence", avgHook * 0.2),
  ];

  let confidence_overall = clamp(avgAudience * 0.35 + avgPain * 0.45 + avgHook * 0.2);

  const engineWarnings = buildWarnings(
    audiences,
    pain_points,
    content_hooks,
    violationKeywords
  );
  const warnings = Array.from(
    new Set([...(input.draft.warnings ?? []), ...engineWarnings])
  );

  if (warnings.length >= 3) {
    confidence_overall = clamp(confidence_overall - 8);
    overallFactors.push(factor("warnings_penalty", -8, `${warnings.length} 条警告`));
  }

  const scoring_trace: InsightScoringTrace = {
    marketing_goal: marketingGoal,
    audience_scores: audienceTraces,
    pain_weights: painTraces,
    hook_scores: hookTraces,
    overall_factors: overallFactors,
  };

  const now = new Date().toISOString();
  return {
    insight_id:
      input.draft.insight_id ??
      `insight-${input.product_id}-v2-${now.slice(0, 10).replace(/-/g, "")}`,
    generated_at: input.draft.generated_at ?? now,
    generation_mode: input.draft.generation_mode ?? "ai",
    tags_summary: input.draft.tags_summary,
    audiences,
    pain_points,
    content_hooks,
    confidence_overall,
    warnings,
    scoring_trace,
  };
}

/** Mock / 生产统一入口：种子 JSON → 规则计分 → InsightData */
export function runInsightScoringEngine(
  seed: InsightSeedRecord | InsightSemanticDraft,
  options: Omit<InsightScoringInput, "draft">
): InsightData {
  return scoreInsightDraft({
    ...options,
    draft: semanticFromInsightSeed(seed),
  });
}
