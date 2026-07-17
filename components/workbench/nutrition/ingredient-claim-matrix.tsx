"use client";

import type { NutritionData, NutritionDraftState } from "@/lib/types/nutrition";

function hasLink(ingredient: string, related?: string[]) {
  if (!related?.length) return false;
  return related.some(
    (r) => r.includes(ingredient) || ingredient.includes(r)
  );
}

export function IngredientClaimMatrix({
  data,
  draft,
}: {
  data: NutritionData;
  draft: NutritionDraftState;
}) {
  const selectedPoints = data.selling_points.filter((sp) =>
    draft.selected_selling_point_ids.includes(sp.id)
  );

  const columns: { id: string; label: string; related?: string[] }[] = [
    ...data.compliant_claims.map((c) => ({
      id: c.id,
      label: c.text.slice(0, 8),
      related: c.tags?.related_ingredient,
    })),
    ...selectedPoints.map((sp) => ({
      id: sp.id,
      label: sp.headline.slice(0, 8),
      related: sp.tags?.related_ingredient,
    })),
  ];

  if (columns.length === 0) {
    return <p className="text-[11px] text-slate-400">请先勾选卖点以生成矩阵</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full min-w-[480px] text-left text-[10px]">
        <thead className="bg-slate-50 text-slate-500">
          <tr>
            <th className="px-2 py-1.5 font-medium">成分</th>
            {columns.map((col) => (
              <th key={col.id} className="px-2 py-1.5 font-medium">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.ocr_ingredients.map((ing) => (
            <tr key={ing} className="border-t border-slate-100">
              <td className="px-2 py-1.5 font-medium text-slate-800">{ing}</td>
              {columns.map((col) => {
                const linked = hasLink(ing, col.related);
                return (
                  <td key={col.id} className="px-2 py-1.5 text-center">
                    <span
                      className={`inline-block h-2.5 w-2.5 rounded-full ${
                        linked ? "bg-brand-500 ring-2 ring-brand-100" : "bg-slate-200"
                      }`}
                      title={linked ? "有关联" : "无关联"}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
