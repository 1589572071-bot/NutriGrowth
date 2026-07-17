import type { Product } from "@/lib/types";
import type { InsightConfirmedPayload, InsightContentHook, InsightData, InsightDraftState, InsightPainPoint, ProductTags } from "@/lib/types/insight";
import type { InsightOutput, TargetAudience } from "@/lib/types";

export function confidenceLevel(score: number | null): "high" | "medium" | "low" {
  if (score === null) return "medium";
  if (score >= 85) return "high";
  if (score >= 60) return "medium";
  return "low";
}

export function confidenceLabel(level: "high" | "medium" | "low"): string {
  if (level === "high") return "高置信度";
  if (level === "medium") return "中置信度";
  return "低置信度";
}

export function confidenceColor(level: "high" | "medium" | "low"): string {
  if (level === "high") return "bg-emerald-100 text-emerald-800";
  if (level === "medium") return "bg-amber-100 text-amber-800";
  return "bg-red-100 text-red-800";
}

export function confidenceDotClass(level: "high" | "medium" | "low"): string {
  if (level === "high") return "bg-emerald-500";
  if (level === "medium") return "bg-amber-500";
  return "bg-red-500";
}

export function productToTags(product: Product): ProductTags {
  return {
    category: [product.category],
    formulation: product.product_type.includes("饮") ? ["液态饮"] : ["胶囊"],
    ingredient: product.ingredients.map((i) => i.name),
    target_audience: product.target_audience_tags,
    price_tier: "中端",
    selling_point: product.scenes.slice(0, 3),
    registration_type: product.product_type,
  };
}

export function initInsightDraft(data: InsightData): InsightDraftState {
  const coreIds = data.audiences.filter((a) => a.is_core).map((a) => a.id);
  const selected =
    coreIds.length > 0 ? coreIds : data.audiences[0] ? [data.audiences[0].id] : [];
  const usePercentWeight = data.pain_points.some((p) => p.weight > 10);
  const pain_order = [...data.pain_points]
    .sort((a, b) =>
      usePercentWeight ? b.weight - a.weight : a.weight - b.weight
    )
    .map((p) => p.id);
  const hook_selection_by_pain: Record<string, string> = {};
  for (const pain of data.pain_points) {
    const hooks = data.content_hooks.filter((h) => h.related_pain_id === pain.id);
    if (hooks[0]) hook_selection_by_pain[pain.id] = hooks[0].id;
  }
  return {
    selected_audience_ids: selected,
    pain_order,
    removed_pain_ids: [],
    hook_selection_by_pain,
  };
}

export function getOrderedPains(
  data: InsightData,
  draft: InsightDraftState
): InsightPainPoint[] {
  const map = new Map(data.pain_points.map((p) => [p.id, p]));
  return draft.pain_order
    .filter((id) => !draft.removed_pain_ids.includes(id))
    .map((id) => map.get(id))
    .filter((p): p is InsightPainPoint => !!p);
}

export function getHooksForPain(data: InsightData, painId: string): InsightContentHook[] {
  return data.content_hooks.filter((h) => h.related_pain_id === painId);
}

export function mapInsightToLegacy(
  data: InsightData,
  draft: InsightDraftState
): Pick<InsightOutput, "target_audience" | "pain_points" | "content_opportunities" | "audience_tags"> {
  const audiences = data.audiences.filter((a) =>
    draft.selected_audience_ids.includes(a.id)
  );
  const core =
    audiences.find((a) => a.is_core) ?? audiences[0] ?? data.audiences[0];

  const target_audience: TargetAudience = {
    segment: core?.name ?? "未指定人群",
    age_range: core?.tags.age_range ?? "",
    identity: core?.tags.identity?.[0] ?? core?.name ?? "",
    traits: core?.tags.consumer_trait ?? [],
    core_needs: core?.desc ? [core.desc] : [],
  };

  const pains = getOrderedPains(data, draft);
  const pain_points = pains.map((p) => p.text);
  const content_opportunities = pains.flatMap((pain) => {
    const hookId = draft.hook_selection_by_pain[pain.id];
    const hook = data.content_hooks.find((h) => h.id === hookId);
    return hook ? [`${hook.style}：${hook.text}`] : [];
  });

  const audience_tags = Array.from(
    new Set(
      audiences.flatMap((a) => [
        `#${a.name}`,
        ...(a.tags.consumer_trait?.map((t) => `#${t}`) ?? []),
      ])
    )
  );

  return { target_audience, pain_points, content_opportunities, audience_tags };
}

export function buildConfirmedInsightPayload(
  data: InsightData,
  draft: InsightDraftState
): InsightConfirmedPayload {
  const pains = getOrderedPains(data, draft);
  const confirmed_hook_ids = pains
    .map((p) => draft.hook_selection_by_pain[p.id])
    .filter(Boolean);
  const coreAudience = data.audiences.find((a) =>
    draft.selected_audience_ids.includes(a.id)
  );

  return {
    confirmed_audience_ids: draft.selected_audience_ids,
    confirmed_pain_point_ids: pains.map((p) => p.id),
    confirmed_hook_ids,
    pain_order: draft.pain_order.filter((id) => !draft.removed_pain_ids.includes(id)),
    hook_selection_by_pain: draft.hook_selection_by_pain,
    confirmed_audience_name: coreAudience?.name,
    confirmed_audience_tags: coreAudience?.tags,
    confidence_overall: data.confidence_overall,
    human_confirmed_at: new Date().toISOString(),
  };
}
