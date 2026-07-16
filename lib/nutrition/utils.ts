import type { NutritionOutput } from "@/lib/types";
import type { NutritionData, NutritionDraftState } from "@/lib/types/nutrition";

export function nutritionConfidenceLevel(score: number | null): "high" | "medium" | "low" {
  if (score === null) return "medium";
  if (score >= 90) return "high";
  if (score >= 70) return "medium";
  return "low";
}

export function nutritionConfidenceLabel(level: "high" | "medium" | "low"): string {
  if (level === "high") return "备案验证";
  if (level === "medium") return "科学背书";
  return "建议人工核实";
}

export function nutritionConfidenceColor(level: "high" | "medium" | "low"): string {
  if (level === "high") return "bg-emerald-100 text-emerald-800";
  if (level === "medium") return "bg-amber-100 text-amber-800";
  return "bg-orange-100 text-orange-800";
}

export function initNutritionDraft(data: NutritionData): NutritionDraftState {
  const p0Ids = data.selling_points.filter((sp) => sp.level === "P0").map((sp) => sp.id);
  const selected =
    p0Ids.length > 0 ? p0Ids : data.selling_points.slice(0, 2).map((sp) => sp.id);
  return {
    selected_selling_point_ids: selected,
    feedback_by_sp: {},
  };
}

export function mapNutritionToLegacy(
  data: NutritionData,
  draft: NutritionDraftState
): NutritionOutput {
  const selected = data.selling_points.filter((sp) =>
    draft.selected_selling_point_ids.includes(sp.id)
  );

  return {
    compliant_claims: data.compliant_claims.map((c) => c.text),
    forbidden_claims: data.redline_claims.map((r) => r.text),
    scenario_copy: selected.map((sp) => `${sp.headline}：${sp.desc}`),
    scientific_backup: data.scientific_backup.map((s) => ({
      source: s.source,
      citation: s.evidence,
      url: s.url,
    })),
  };
}
