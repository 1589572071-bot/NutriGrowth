"use client";

import type { ReviewOutput } from "@/lib/types";

const LINK_LABEL: Record<string, string> = {
  insight: "用户洞察",
  darren: "达人匹配",
  content: "剧本生成",
  nutrition: "营养知识",
};

export function ReviewAttributionPanel({ review }: { review: ReviewOutput }) {
  const kol = review.kol_script_attribution;
  const audience = review.audience_reaction_attribution;

  return (
    <div className="mt-4 space-y-4">
      {kol && (
        <section className="rounded-lg border border-slate-200 p-3">
          <h3 className="text-xs font-semibold text-slate-900">达人剧本归因</h3>
          <p className="mt-1 text-[11px] text-brand-700">
            Top · {kol.best_kol} · {kol.primary_driver}
          </p>
          <div className="mt-3 space-y-2">
            {kol.comparison.map((row) => (
              <div
                key={row.kol_name}
                className={`rounded-md border px-2.5 py-2 text-[11px] ${
                  row.rank === 1
                    ? "border-brand-200 bg-brand-50/50"
                    : "border-slate-100 bg-slate-50/30"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-medium text-slate-900">
                    #{row.rank} {row.kol_name}
                  </span>
                  <span className="text-brand-700">
                    {row.attributed_gmv} · 转化 {row.conversion_rate}
                  </span>
                </div>
                <p className="mt-1 text-slate-600">
                  {row.hook_type} · {row.narrative_logic} · {row.cut_pace}
                </p>
                <p className="mt-0.5 text-slate-500">{row.gap_or_win}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {audience && (
        <section className="rounded-lg border border-slate-200 p-3">
          <h3 className="text-xs font-semibold text-slate-900">人群反应归因</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {audience.segments.map((seg) => (
              <div key={seg.segment} className="rounded-md bg-slate-50 px-2.5 py-2 text-[11px]">
                <p className="font-medium text-slate-900">{seg.segment}</p>
                <p className="mt-1 text-slate-600">
                  完播 {seg.completion} · 转化 {seg.conversion}
                </p>
                <p className="mt-1 text-brand-700">最优钩子 · {seg.best_hook}</p>
                <p className="mt-0.5 text-slate-500">流失 · {seg.drop_off}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {review.cross_link_actions && review.cross_link_actions.length > 0 && (
        <section className="rounded-lg border border-amber-100 bg-amber-50/40 p-3">
          <h3 className="text-xs font-semibold text-amber-900">联动迭代</h3>
          <ul className="mt-2 space-y-1">
            {review.cross_link_actions.slice(0, 8).map((item, i) => (
              <li key={`${item.target}-${i}`} className="text-[11px] text-slate-700">
                <span className="mr-1.5 rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-amber-800 ring-1 ring-amber-200">
                  {LINK_LABEL[item.target] ?? item.target}
                </span>
                {item.action}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        {review.asset_tags.map((t) => (
          <span
            key={t}
            className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[10px] text-brand-700"
          >
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}
