"use client";

import { ClaimTextWithConfidence, EditableField } from "@/components/workbench/nutrition/editable-field";
import type { NutritionData } from "@/lib/types/nutrition";

export function ClaimBoundaryChart({
  data,
  onUpdateClaim,
  onUpdateRedline,
}: {
  data: NutritionData;
  onUpdateClaim?: (id: string, text: string) => void;
  onUpdateRedline?: (id: string, text: string) => void;
}) {
  const registered = data.compliant_claims.filter((c) => c.type === "registered");
  const scientific = data.compliant_claims.filter((c) => c.type === "scientific");

  return (
    <div className="grid gap-2 lg:grid-cols-3">
      <div className="rounded-lg border border-emerald-200 bg-emerald-50/30 p-2">
        <p className="mb-2 text-[10px] font-semibold text-emerald-800">备案允许</p>
        <div className="space-y-1.5">
          {registered.map((c) => (
            <ClaimTextWithConfidence
              key={c.id}
              text={c.text}
              confidence={c.confidence}
              tone="registered"
              onSaveText={(text) => onUpdateClaim?.(c.id, text)}
            />
          ))}
        </div>
      </div>
      <div className="rounded-lg border border-sky-200 bg-sky-50/30 p-2">
        <p className="mb-2 text-[10px] font-semibold text-sky-800">科学表述</p>
        <div className="space-y-1.5">
          {scientific.map((c) => (
            <ClaimTextWithConfidence
              key={c.id}
              text={c.text}
              confidence={c.confidence}
              tone="scientific"
              onSaveText={(text) => onUpdateClaim?.(c.id, text)}
            />
          ))}
        </div>
      </div>
      <div className="rounded-lg border border-red-200 bg-red-50/30 p-2">
        <p className="mb-2 text-[10px] font-semibold text-red-800">红线禁区</p>
        <div className="space-y-1.5">
          {data.redline_claims.map((r) => (
            <div
              key={r.id}
              className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-red-900"
            >
              {onUpdateRedline ? (
                <EditableField
                  value={r.text}
                  onSave={(text) => onUpdateRedline(r.id, text)}
                  inline
                  placeholder="禁用词"
                />
              ) : (
                <span className="min-w-0 flex-1 text-[11px] font-medium">{r.text}</span>
              )}
              <span className="shrink-0 text-[10px] opacity-70">
                {r.tags?.violation_type ?? "禁用"}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
