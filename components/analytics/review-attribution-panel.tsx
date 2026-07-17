"use client";

import Link from "next/link";
import {
  CROSS_LINK_WRITEBACK_CARDS,
} from "@/lib/demo/path-chain-copy";
import type { ReviewOutput } from "@/lib/types";

const LINK_LABEL: Record<string, string> = {
  insight: "用户洞察",
  darren: "达人匹配",
  content: "剧本生成",
  nutrition: "营养知识",
};

const LINK_WRITEBACK: Record<string, string> = {
  insight: "下轮洞察种子 / 人群权重",
  darren: "达人初选权重与匹配规则",
  content: "剧本生成模板与 hook 偏好",
  nutrition: "营养卖点优先级",
};

export function ReviewAttributionPanel({
  review,
  compact = false,
}: {
  review: ReviewOutput;
  compact?: boolean;
}) {
  const kol = review.kol_script_attribution;
  const audience = review.audience_reaction_attribution;

  const sectionPad = compact ? "p-2" : "p-3";
  const titleClass = compact ? "text-[10px] font-semibold" : "text-xs font-semibold";
  const bodyClass = compact ? "text-[10px]" : "text-[11px]";

  return (
    <div className={compact ? "space-y-2" : "space-y-3"}>
      {kol && (
        <section className={`rounded-lg border border-slate-200 ${sectionPad}`}>
          <h3 className={`${titleClass} text-slate-900`}>达人剧本归因</h3>
          <p className={`mt-1 ${bodyClass} text-brand-700`}>
            Top · {kol.best_kol} · {kol.primary_driver}
          </p>
          <div className={`mt-2 ${compact ? "space-y-1.5" : "space-y-2"}`}>
            {kol.comparison.slice(0, compact ? 2 : undefined).map((row) => (
              <div
                key={row.kol_name}
                className={`rounded-md border px-2 py-1.5 ${bodyClass} ${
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
        <section className={`rounded-lg border border-slate-200 ${sectionPad}`}>
          <h3 className={`${titleClass} text-slate-900`}>人群反应归因</h3>
          <div className={`mt-2 grid gap-2 ${compact ? "grid-cols-1" : "sm:grid-cols-3"}`}>
            {audience.segments.slice(0, compact ? 2 : undefined).map((seg) => (
              <div key={seg.segment} className={`rounded-md bg-slate-50 px-2 py-1.5 ${bodyClass}`}>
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
        <section className={`rounded-lg border border-amber-100 bg-amber-50/40 ${sectionPad}`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className={`${titleClass} text-amber-900`}>Path 3 → Path 1 · 联动回写</h3>
              {!compact && (
                <p className="mt-1 max-w-xl text-[10px] leading-relaxed text-amber-800/90">
                  复盘 Agent 输出的 cross_link_actions 将在<strong>下一轮 Path 1</strong>
                  生效（Mock 演示闭环）。
                </p>
              )}
            </div>
            <Link
              href="/workflow/internal"
              className="shrink-0 rounded-md border border-amber-200 bg-white px-2 py-0.5 text-[9px] font-medium text-amber-900 hover:bg-amber-50"
            >
              前往 Path 1 →
            </Link>
          </div>

          {!compact && (
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {CROSS_LINK_WRITEBACK_CARDS.map((card) => (
                <div
                  key={card.target}
                  className="rounded-md border border-amber-100 bg-white/80 px-2.5 py-2"
                >
                  <p className="text-[10px] font-semibold text-amber-900">{card.title}</p>
                  <p className="mt-0.5 text-[10px] text-slate-600">{card.desc}</p>
                </div>
              ))}
            </div>
          )}

          <ul className={`mt-2 ${compact ? "space-y-1" : "space-y-1.5"}`}>
            {review.cross_link_actions.slice(0, compact ? 4 : 8).map((item, i) => (
              <li key={`${item.target}-${i}`} className={`${bodyClass} text-slate-700`}>
                <span className="mr-1.5 rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-amber-800 ring-1 ring-amber-200">
                  {LINK_LABEL[item.target] ?? item.target}
                </span>
                <span className="text-[10px] text-slate-400">
                  → {LINK_WRITEBACK[item.target] ?? "工作流模块"}
                </span>
                <p className="mt-0.5 pl-0.5">{item.action}</p>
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
