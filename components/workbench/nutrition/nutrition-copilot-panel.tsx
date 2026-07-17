"use client";

import type { NutritionData } from "@/lib/types/nutrition";

export function NutritionCopilotPanel({
  data,
  onAdoptSuggestion,
}: {
  data: NutritionData;
  onAdoptSuggestion: (sellingPointId: string, headline: string, desc: string) => void;
}) {
  const mappings = data.pain_solution_mapping ?? [];
  const primary = mappings[0];

  if (mappings.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-violet-200 bg-violet-50/30 p-3">
        <p className="text-[10px] font-semibold text-violet-900">Nutri-Copilot · 牵线助手</p>
        <p className="mt-1 text-[10px] leading-relaxed text-violet-800/80">
          确认 Agent 1 痛点并运行营养 Agent 后，将在此展示痛点—科学依据关联与话术改写建议。
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col rounded-lg border border-violet-200 bg-violet-50/30">
      <div className="shrink-0 border-b border-violet-100 px-2.5 py-2">
        <p className="text-[10px] font-semibold text-violet-900">Nutri-Copilot · 牵线机制</p>
        <p className="mt-0.5 text-[9px] text-violet-700/80">
          自动关联 Agent 1 痛点与靶向科学依据
        </p>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
        {mappings.map((m) => (
          <div
            key={m.pain_id}
            className="rounded-md border border-violet-100 bg-white/90 p-2 text-[10px]"
          >
            <p className="font-medium text-slate-900">📌 {m.pain_text}</p>
            <p className="mt-1 text-sky-800">
              🧪 {m.targeted_scientific_evidence.summary.slice(0, 56)}…
            </p>
            <p className="mt-1 text-brand-800">💡 {m.translated_selling_point}</p>
            {m.related_selling_point_id && (
              <button
                type="button"
                onClick={() =>
                  onAdoptSuggestion(
                    m.related_selling_point_id!,
                    m.translated_selling_point.slice(0, 24),
                    m.translated_selling_point
                  )
                }
                className="mt-1.5 rounded border border-violet-200 bg-violet-50 px-2 py-0.5 text-[9px] font-medium text-violet-900 hover:bg-violet-100"
              >
                一键采纳此建议
              </button>
            )}
          </div>
        ))}
      </div>
      {primary && (
        <div className="shrink-0 border-t border-violet-100 bg-white/60 px-2.5 py-2 text-[9px] leading-relaxed text-violet-900">
          <span className="font-medium">Nutri-Copilot 提示：</span>
          已将 TOP 痛点「{primary.pain_text.slice(0, 20)}…」与靶向依据锁定，左侧卖点话术已对齐。
        </div>
      )}
    </div>
  );
}
