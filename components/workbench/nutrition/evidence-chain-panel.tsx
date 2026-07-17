"use client";

import { EditableField } from "@/components/workbench/nutrition/editable-field";
import type { NutritionData, NutritionDraftState } from "@/lib/types/nutrition";

export function EvidenceChainPanel({
  data,
  draft,
  onUpdateSellingPoint,
  onUpdateReference,
}: {
  data: NutritionData;
  draft: NutritionDraftState;
  onUpdateSellingPoint?: (
    id: string,
    patch: { headline?: string; scientific_basis?: string }
  ) => void;
  onUpdateReference?: (id: string, patch: { source?: string; evidence?: string }) => void;
}) {
  const selected = data.selling_points.filter((sp) =>
    draft.selected_selling_point_ids.includes(sp.id)
  );

  if (selected.length === 0) {
    return <p className="text-[11px] text-slate-400">勾选卖点后展示证据链</p>;
  }

  return (
    <div className="space-y-3">
      {selected.map((sp, idx) => {
        const ref =
          data.scientific_backup.find((s) =>
            sp.scientific_basis?.includes(s.source.slice(0, 4))
          ) ?? data.scientific_backup[idx % data.scientific_backup.length];

        return (
          <div key={sp.id} className="relative pl-4">
            {idx < selected.length - 1 && (
              <span className="absolute bottom-0 left-1.5 top-6 w-px bg-slate-200" />
            )}
            <span className="absolute left-0 top-1 flex h-3 w-3 items-center justify-center rounded-full bg-brand-600 text-[8px] text-white">
              {idx + 1}
            </span>
            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
              {onUpdateSellingPoint ? (
                <EditableField
                  value={sp.headline}
                  onSave={(headline) => onUpdateSellingPoint(sp.id, { headline })}
                  placeholder="卖点标题"
                />
              ) : (
                <p className="text-[11px] font-semibold text-slate-900">{sp.headline}</p>
              )}
              <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-500">
                <span className="shrink-0">依据 ·</span>
                {onUpdateSellingPoint ? (
                  <EditableField
                    value={sp.scientific_basis ?? ""}
                    onSave={(scientific_basis) =>
                      onUpdateSellingPoint(sp.id, { scientific_basis })
                    }
                    inline
                    placeholder="科学依据"
                  />
                ) : (
                  <span>{sp.scientific_basis ?? "—"}</span>
                )}
              </div>
              {ref && (
                <div className="mt-1 text-[10px] text-brand-700">
                  <span className="text-slate-500">出处 · </span>
                  {onUpdateReference ? (
                    <EditableField
                      value={ref.source}
                      onSave={(source) => onUpdateReference(ref.id, { source })}
                      inline
                      placeholder="引用源"
                    />
                  ) : ref.url ? (
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      {ref.source}
                    </a>
                  ) : (
                    ref.source
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
