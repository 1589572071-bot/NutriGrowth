"use client";

import {
  EditableField,
  LabeledField,
} from "@/components/workbench/nutrition/editable-field";
import type { NutritionData, PainSolutionMapping } from "@/lib/types/nutrition";

export function PainSolutionMappingBoard({
  data,
  onUpdateMapping,
  editableFields = ["copy"],
  focusedPainId,
  onFocusPain,
}: {
  data: NutritionData;
  onUpdateMapping?: (
    painId: string,
    patch: Partial<Pick<PainSolutionMapping, "translated_selling_point">> & {
      evidence_summary?: string;
      evidence_title?: string;
    }
  ) => void;
  editableFields?: ("copy" | "evidence")[];
  focusedPainId?: string | null;
  onFocusPain?: (painId: string) => void;
}) {
  const mappings = data.pain_solution_mapping ?? [];
  const canEditCopy = editableFields.includes("copy") && !!onUpdateMapping;
  const canEditEvidence = editableFields.includes("evidence") && !!onUpdateMapping;

  if (mappings.length === 0) {
    return (
      <p className="text-[11px] text-slate-400">
        运行营养 Agent 后将展示 Agent 1 痛点 → 靶向科学依据 → 转化话术映射
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-lg border border-brand-200 bg-brand-50/20">
        <table className="w-full min-w-[640px] text-left text-[10px]">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="px-2 py-1.5 font-medium">来自 Agent 1 的痛点</th>
              <th className="px-2 py-1.5 font-medium">
                科学依据
                <span className="ml-1 font-normal text-slate-400">非话术</span>
              </th>
              <th className="px-2 py-1.5 font-medium">
                场景话术
                {canEditCopy ? (
                  <span className="ml-1 font-normal text-brand-500">可编辑</span>
                ) : (
                  <span className="ml-1 font-normal text-slate-400">Agent 草案</span>
                )}
              </th>
            </tr>
          </thead>
          <tbody>
            {mappings.map((row) => {
              const focused = focusedPainId === row.pain_id;
              return (
                <tr
                  key={row.pain_id}
                  className={`border-t border-slate-100 align-top transition ${
                    focused ? "bg-brand-50/60" : "hover:bg-slate-50/50"
                  }`}
                  onClick={() => onFocusPain?.(row.pain_id)}
                >
                  <td className="px-2 py-2 text-slate-800" data-chat-ref={`pain/${row.pain_id}/pain_text`}>
                    <span className="font-medium">{row.pain_text}</span>
                    <p className="mt-0.5 text-[9px] text-slate-400">
                      Query · {row.query_ingredients.join(" + ")}
                    </p>
                  </td>
                  <td className="px-2 py-2 text-slate-700">
                    {canEditEvidence ? (
                      <>
                        <LabeledField label="依据标题" hint="非话术" tone="science">
                          <EditableField
                            value={row.targeted_scientific_evidence.source_title}
                            onSave={(evidence_title) =>
                              onUpdateMapping!(row.pain_id, { evidence_title })
                            }
                            className="font-medium text-sky-800"
                            placeholder="文献 / 机制名称"
                          />
                        </LabeledField>
                        <LabeledField label="依据摘要" hint="RTB · 非话术" tone="science">
                          <EditableField
                            value={row.targeted_scientific_evidence.summary}
                            onSave={(evidence_summary) =>
                              onUpdateMapping!(row.pain_id, { evidence_summary })
                            }
                            multiline
                            rows={2}
                            className="!border-sky-100 !bg-sky-50/30 focus:!border-sky-300 focus:!ring-sky-100"
                            placeholder="机制与数据支撑"
                          />
                        </LabeledField>
                      </>
                    ) : (
                      <>
                        <p
                          className="font-medium text-sky-800"
                          data-chat-ref={`pain/${row.pain_id}/evidence_title`}
                        >
                          {row.targeted_scientific_evidence.source_title}
                        </p>
                        <p
                          className="mt-0.5 leading-relaxed"
                          data-chat-ref={`pain/${row.pain_id}/evidence_summary`}
                        >
                          {row.targeted_scientific_evidence.summary}
                        </p>
                      </>
                    )}
                    <p className="mt-0.5 text-[9px] text-slate-400">
                      {row.targeted_scientific_evidence.citation_id}
                    </p>
                  </td>
                  <td
                    className="px-2 py-2 text-brand-800"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {canEditCopy ? (
                      <EditableField
                        value={row.translated_selling_point}
                        onSave={(translated_selling_point) =>
                          onUpdateMapping!(row.pain_id, { translated_selling_point })
                        }
                        multiline
                        rows={2}
                        chatRef={`pain/${row.pain_id}/copy`}
                        placeholder="痛点 → 卖点的转化表述"
                      />
                    ) : (
                      row.translated_selling_point
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
