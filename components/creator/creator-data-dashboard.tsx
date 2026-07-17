"use client";

import type { CreatorPerformanceSnapshot } from "@/lib/collaboration/creator-performance";

function metricTone(status?: CreatorPerformanceSnapshot["metrics"][0]["status"]) {
  if (status === "above") return "text-brand-700 bg-brand-50 ring-brand-100";
  if (status === "below") return "text-red-700 bg-red-50 ring-red-100";
  return "text-slate-700 bg-slate-50 ring-slate-100";
}

export function CreatorDataDashboard({
  data,
  videoUnlocked: analyticsUnlocked,
}: {
  data: CreatorPerformanceSnapshot | null;
  videoUnlocked: boolean;
}) {
  if (!analyticsUnlocked) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center">
        <p className="text-sm font-semibold text-slate-900">未解锁</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center">
        <p className="text-sm font-semibold text-slate-900">暂无数据</p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-4">
      <div className="shrink-0">
        <p className="text-sm font-semibold text-slate-900">{data.product_name}</p>
        <p className="mt-1 text-[11px] text-slate-600">
          {data.kol_name ?? "达人"} · {data.platform} · 数据更新{" "}
          {new Date(data.published_at).toLocaleDateString("zh-CN")}
        </p>
        <p className="mt-0.5 font-mono text-[10px] text-slate-400">{data.brief_id}</p>
      </div>

      <div className="grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {data.metrics.map((m) => (
          <div
            key={m.label}
            className={`rounded-lg border p-2.5 ring-1 ${metricTone(m.status)}`}
          >
            <p className="text-[10px] opacity-80">{m.label}</p>
            <p className="mt-1 text-lg font-bold">{m.value}</p>
            <p className="mt-0.5 text-[10px] opacity-70">
              目标 {m.target}
              {m.delta ? ` · ${m.delta}` : ""}
            </p>
          </div>
        ))}
      </div>

      {data.content_rows.length > 0 && (
        <div className="shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-100 bg-slate-50/80 px-3 py-2">
            <p className="text-xs font-semibold text-slate-800">内容表现</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-[11px]">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">内容</th>
                  <th className="px-3 py-2 font-medium">播放</th>
                  <th className="px-3 py-2 font-medium">完播</th>
                  <th className="px-3 py-2 font-medium">互动</th>
                  <th className="px-3 py-2 font-medium">转化</th>
                </tr>
              </thead>
              <tbody>
                {data.content_rows.map((row) => (
                  <tr key={row.title} className="border-t border-slate-100">
                    <td className="px-3 py-2 font-medium text-slate-900">{row.title}</td>
                    <td className="px-3 py-2">{row.views}</td>
                    <td className="px-3 py-2">{row.completion_rate}</td>
                    <td className="px-3 py-2">{row.engagement_rate}</td>
                    <td className="px-3 py-2 text-brand-700">{row.conversion_rate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="grid shrink-0 gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-brand-100 bg-brand-50/40 p-3">
          <p className="text-xs font-semibold text-brand-800">数据洞察</p>
          <ul className="mt-2 space-y-1.5">
            {data.insights.map((item) => (
              <li key={item} className="text-[11px] leading-relaxed text-slate-700">
                · {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3">
          <p className="text-xs font-semibold text-slate-800">下次创作建议</p>
          <ul className="mt-2 space-y-1.5">
            {data.next_actions.map((item) => (
              <li key={item} className="text-[11px] leading-relaxed text-slate-700">
                · {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
