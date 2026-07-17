"use client";

import { nutritionComplianceStatusLabel } from "@/lib/nutrition/claim-compliance";
import type {
  NutritionComplianceReport,
  NutritionComplianceStatus,
} from "@/lib/types/nutrition";

export function NutritionComplianceResults({
  report,
  status,
}: {
  report?: NutritionComplianceReport;
  status?: NutritionComplianceStatus;
}) {
  const score = report?.score ?? 0;
  const label = nutritionComplianceStatusLabel(status, score);
  const tone =
    status === "passed"
      ? "text-emerald-700"
      : status === "blocked"
        ? "text-red-700"
        : "text-amber-700";

  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/50 p-2">
      <div className="flex flex-wrap items-center gap-3">
        <div
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
          style={{
            background: `conic-gradient(#059669 ${score * 3.6}deg, #e2e8f0 0deg)`,
          }}
        >
          <div className="flex h-7 w-7 flex-col items-center justify-center rounded-full bg-white text-[9px]">
            <span className="font-bold text-slate-900">{report ? score : "—"}</span>
            <span className="text-slate-400">C</span>
          </div>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-slate-900">门禁扫描结果</p>
          <p className={`text-[10px] font-medium ${tone}`}>{label}</p>
        </div>
      </div>

      {status === "passed" && (
        <p className="rounded-md border border-emerald-200 bg-emerald-50/80 px-2 py-1.5 text-[10px] text-emerald-800">
          已通过严禁话术门禁，可沉淀至百科
        </p>
      )}

      {report && report.hits.length > 0 ? (
        <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
          <table className="w-full min-w-[400px] text-left text-[10px]">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-2 py-1.5 font-medium">来源</th>
                <th className="px-2 py-1.5 font-medium">命中</th>
                <th className="px-2 py-1.5 font-medium">等级</th>
                <th className="px-2 py-1.5 font-medium">建议</th>
              </tr>
            </thead>
            <tbody>
              {report.hits.map((h) => (
                <tr key={h.id} className="border-t border-slate-100">
                  <td className="px-2 py-1.5 text-slate-700">{h.source_label}</td>
                  <td className="px-2 py-1.5 font-medium text-slate-900">{h.keyword}</td>
                  <td className="px-2 py-1.5">
                    <span
                      className={
                        h.level === "high"
                          ? "text-red-700"
                          : h.level === "medium"
                            ? "text-amber-700"
                            : "text-slate-500"
                      }
                    >
                      {h.level === "high" ? "P0/high" : h.level === "medium" ? "P1/medium" : h.level}
                    </span>
                  </td>
                  <td className="px-2 py-1.5 text-slate-600">{h.suggestion}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : report ? (
        <p className="text-[10px] text-emerald-600">未发现违规表述</p>
      ) : null}

    </div>
  );
}

/** @deprecated 合规已改为 footer 按钮 + NutritionComplianceResults */
export function NutritionCompliancePanel({
  report,
  status,
  isRunning,
  onRunCheck,
}: {
  report?: NutritionComplianceReport;
  status?: NutritionComplianceStatus;
  isRunning: boolean;
  onRunCheck: () => void;
}) {
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={isRunning}
        onClick={onRunCheck}
        className="rounded-md bg-brand-600 px-4 py-2 text-xs text-white hover:bg-brand-700 disabled:opacity-50"
      >
        {isRunning ? "审核中…" : "运行宣称合规审核"}
      </button>
      <NutritionComplianceResults report={report} status={status} />
    </div>
  );
}
