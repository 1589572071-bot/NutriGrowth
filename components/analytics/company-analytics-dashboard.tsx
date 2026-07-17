"use client";

import { useMemo } from "react";
import type {
  CampaignLiftRow,
  CompanyAnalyticsSnapshot,
  ProductCampaignAnalytics,
} from "@/lib/types/analytics";
import { DEMO_PRIMARY_PRODUCT_ID } from "@/lib/analytics/company-analytics";

function LiftCell({ value, positive }: { value: string; positive: boolean }) {
  return (
    <span className={positive ? "font-medium text-brand-700" : "font-medium text-red-600"}>
      {value}
    </span>
  );
}

function BeforeAfterTable({ rows }: { rows: CampaignLiftRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[480px] text-left text-xs">
        <thead className="bg-slate-50 text-slate-500">
          <tr>
            <th className="px-3 py-2 font-medium">指标</th>
            <th className="px-3 py-2 font-medium">投放前</th>
            <th className="px-3 py-2 font-medium">投放后</th>
            <th className="px-3 py-2 font-medium">变化</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.metric} className="border-t border-slate-100">
              <td className="px-3 py-2 font-medium text-slate-900">{row.metric}</td>
              <td className="px-3 py-2 text-slate-600">{row.before}</td>
              <td className="px-3 py-2 text-slate-900">{row.after}</td>
              <td className="px-3 py-2">
                <LiftCell value={row.lift} positive={row.positive} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AnalyticsSummary({
  snapshot,
  product,
}: {
  snapshot: CompanyAnalyticsSnapshot;
  product: ProductCampaignAnalytics;
}) {
  const headlineTotals = snapshot.totals;
  const topContent = snapshot.top_content.slice(0, 3);
  const topKol = [...product.kol_rollups].sort(
    (a, b) => parseFloat(b.roi) - parseFloat(a.roi)
  )[0];

  return (
    <div className="flex h-full flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">复盘摘要</h2>
        <p className="mt-0.5 text-[11px] text-slate-500">{snapshot.period_label}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {headlineTotals.map((m) => (
          <div key={m.label} className="rounded-lg bg-slate-50 px-2.5 py-2">
            <p className="text-[10px] text-slate-500">{m.label}</p>
            <p className="mt-0.5 text-base font-bold text-slate-900">{m.value}</p>
            {m.delta && <p className="text-[10px] text-brand-600">{m.delta}</p>}
          </div>
        ))}
      </div>

      <div className="border-t border-slate-100 pt-3">
        <p className="text-[11px] font-medium text-slate-900">{product.product_name}</p>
        <div className="mt-2 space-y-1.5">
          {product.lift_summary.slice(0, 3).map((row) => (
            <div key={row.metric} className="flex items-center justify-between text-[11px]">
              <span className="text-slate-600">{row.metric}</span>
              <LiftCell value={row.lift} positive={row.positive} />
            </div>
          ))}
        </div>
        {topKol && (
          <p className="mt-2 text-[10px] text-slate-500">
            Top · {topKol.kol_name} · ROI {topKol.roi}
          </p>
        )}
      </div>

      <div className="border-t border-slate-100 pt-3">
        <p className="text-[11px] font-medium text-slate-800">内容 TOP 3</p>
        <ul className="mt-2 space-y-2">
          {topContent.map((r) => (
            <li key={r.content_id} className="text-[11px]">
              <span className="font-medium text-slate-900">{r.rank}. {r.title}</span>
              <span className="ml-1 text-brand-700">{r.gmv}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-auto border-t border-slate-100 pt-3">
        <ul className="space-y-1.5">
          {snapshot.executive_insights.slice(0, 3).map((item) => (
            <li key={item} className="text-[11px] leading-relaxed text-slate-600">
              · {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function CompanyAnalyticsDashboard({
  snapshot,
  selectedProductId,
  onProductChange,
  workflowProductId,
}: {
  snapshot: CompanyAnalyticsSnapshot;
  selectedProductId: string;
  onProductChange: (id: string) => void;
  workflowProductId?: string;
}) {
  const product = useMemo(
    () =>
      snapshot.products.find((p) => p.product_id === selectedProductId) ??
      snapshot.products[0],
    [snapshot.products, selectedProductId]
  );

  if (!product) return null;

  return (
    <div className="grid min-h-[520px] gap-4 lg:grid-cols-[minmax(260px,320px)_1fr] lg:items-start">
      <div className="lg:sticky lg:top-4">
        <AnalyticsSummary snapshot={snapshot} product={product} />
      </div>

      <div className="flex min-h-0 flex-col gap-4 rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">数据看板</h2>
            <p className="mt-0.5 text-[10px] text-slate-500">
              Path 3 数据看板 · 按 SKU 切换专项投放（推荐从钙铁锌开始，与 Path 1 选品同款）
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {snapshot.products.map((p) => {
              const isDemoPrimary = p.product_id === DEMO_PRIMARY_PRODUCT_ID;
              const isWorkflowAligned = !!workflowProductId && p.product_id === workflowProductId;
              return (
              <button
                key={p.product_id}
                type="button"
                onClick={() => onProductChange(p.product_id)}
                className={`rounded-full px-3 py-1 text-xs transition ${
                  p.product_id === product.product_id
                    ? "bg-brand-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {p.product_name}
                {isDemoPrimary && (
                  <span className="ml-1 opacity-80">· Path 1 同款</span>
                )}
                {isWorkflowAligned && p.product_id !== product.product_id && (
                  <span className="ml-1 text-[10px] opacity-70">· 协同在选</span>
                )}
              </button>
            );
            })}
          </div>
        </div>

        <div className="space-y-4 p-4">
          <div>
            <p className="mb-2 text-xs font-semibold text-slate-800">投放前后</p>
            <BeforeAfterTable rows={product.lift_summary} />
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-slate-800">达人贡献</p>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">达人</th>
                    <th className="px-3 py-2 font-medium">平台</th>
                    <th className="px-3 py-2 font-medium">内容</th>
                    <th className="px-3 py-2 font-medium">消耗</th>
                    <th className="px-3 py-2 font-medium">GMV</th>
                    <th className="px-3 py-2 font-medium">ROI</th>
                  </tr>
                </thead>
                <tbody>
                  {product.kol_rollups.map((k) => (
                    <tr key={`${k.kol_name}-${k.platform}`} className="border-t border-slate-100">
                      <td className="px-3 py-2 font-medium text-slate-900">{k.kol_name}</td>
                      <td className="px-3 py-2">{k.platform}</td>
                      <td className="px-3 py-2">{k.content_count}</td>
                      <td className="px-3 py-2">{k.spend}</td>
                      <td className="px-3 py-2 text-brand-700">{k.gmv}</td>
                      <td className="px-3 py-2 font-medium">{k.roi}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-slate-800">内容排行</p>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">#</th>
                    <th className="px-3 py-2 font-medium">内容</th>
                    <th className="px-3 py-2 font-medium">产品</th>
                    <th className="px-3 py-2 font-medium">达人</th>
                    <th className="px-3 py-2 font-medium">播放</th>
                    <th className="px-3 py-2 font-medium">转化</th>
                    <th className="px-3 py-2 font-medium">GMV</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.top_content.map((r) => (
                    <tr key={r.content_id} className="border-t border-slate-100">
                      <td className="px-3 py-2 text-slate-400">{r.rank}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">{r.title}</td>
                      <td className="px-3 py-2 text-slate-600">{r.product_name}</td>
                      <td className="px-3 py-2">
                        {r.kol_name}
                        <span className="ml-1 text-slate-400">{r.platform}</span>
                      </td>
                      <td className="px-3 py-2">{r.views}</td>
                      <td className="px-3 py-2">{r.conversion}</td>
                      <td className="px-3 py-2 font-medium text-brand-700">{r.gmv}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
