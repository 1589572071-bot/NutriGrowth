"use client";

import type { NutritionComplianceStatus } from "@/lib/types/nutrition";

const STEPS = [
  {
    id: "graph" as const,
    label: "知识图谱",
    hint: "只读 · 看懂链路",
    output: "痛点→依据→草案",
  },
  {
    id: "copy" as const,
    label: "卖点话术",
    hint: "定稿并勾选",
    output: "→ 合规扫描输入",
  },
  {
    id: "compliance" as const,
    label: "合规审核",
    hint: "宣称级门禁",
    output: "→ 通过后可沉淀",
  },
];

export function NutritionFlowStrip({
  activeTab,
  selectedCount,
  complianceStatus,
  onTabChange,
}: {
  activeTab: "graph" | "copy" | "compliance";
  selectedCount: number;
  complianceStatus?: NutritionComplianceStatus;
  onTabChange: (tab: "graph" | "copy" | "compliance") => void;
}) {
  return (
    <div className="shrink-0 border-b border-slate-100 bg-slate-50/60 px-3 py-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {STEPS.map((step, i) => {
          const active = activeTab === step.id;
          const done =
            step.id === "graph"
              ? true
              : step.id === "copy"
                ? selectedCount > 0
                : complianceStatus === "passed";
          return (
            <div key={step.id} className="flex items-center gap-1.5">
              {i > 0 && <span className="text-[10px] text-slate-300">→</span>}
              <button
                type="button"
                onClick={() => onTabChange(step.id)}
                className={`rounded-lg border px-2 py-1 text-left transition ${
                  active
                    ? "border-brand-300 bg-white shadow-sm"
                    : "border-transparent hover:border-slate-200 hover:bg-white/80"
                }`}
              >
                <span className="flex items-center gap-1">
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${
                      done ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {done ? "✓" : i + 1}
                  </span>
                  <span
                    className={`text-[11px] font-medium ${active ? "text-brand-700" : "text-slate-700"}`}
                  >
                    {step.label}
                  </span>
                </span>
                <span className="mt-0.5 block pl-5 text-[9px] text-slate-500">
                  {step.hint} · {step.output}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
