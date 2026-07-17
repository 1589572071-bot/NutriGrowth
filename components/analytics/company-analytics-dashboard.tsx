"use client";

import { useMemo } from "react";
import {
  AnalyticsTableSection,
  slicePreviewRows,
} from "@/components/analytics/analytics-table-expand";
import type {
  CampaignLiftRow,
  CompanyAnalyticsSnapshot,
  CompanyContentRankRow,
  KolCampaignRollup,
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

function BeforeAfterTable({ rows, bordered = false }: { rows: CampaignLiftRow[]; bordered?: boolean }) {
  return (
    <div className={`overflow-x-auto ${bordered ? "rounded-lg border border-slate-200" : ""}`}>
      <table className="w-full min-w-[480px] text-left text-xs">
        <thead className="bg-slate-50 text-slate-500">
          <tr>
            <th className="px-3 py-1.5 font-medium">指标</th>
            <th className="px-3 py-1.5 font-medium">投放前</th>
            <th className="px-3 py-1.5 font-medium">投放后</th>
            <th className="px-3 py-1.5 font-medium">变化</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.metric} className="border-t border-slate-100">
              <td className="px-3 py-1.5 font-medium text-slate-900">{row.metric}</td>
              <td className="px-3 py-1.5 text-slate-600">{row.before}</td>
              <td className="px-3 py-1.5 text-slate-900">{row.after}</td>
              <td className="px-3 py-1.5">
                <LiftCell value={row.lift} positive={row.positive} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function KolRollupTable({ rows, bordered = false }: { rows: KolCampaignRollup[]; bordered?: boolean }) {
  return (
    <div className={`overflow-x-auto ${bordered ? "rounded-lg border border-slate-200" : ""}`}>
      <table className="w-full min-w-[520px] text-left text-xs">
        <thead className="bg-slate-50 text-slate-500">
          <tr>
            <th className="px-3 py-1.5 font-medium">达人</th>
            <th className="px-3 py-1.5 font-medium">平台</th>
            <th className="px-3 py-1.5 font-medium">内容</th>
            <th className="px-3 py-1.5 font-medium">消耗</th>
            <th className="px-3 py-1.5 font-medium">GMV</th>
            <th className="px-3 py-1.5 font-medium">ROI</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((k) => (
            <tr key={`${k.kol_name}-${k.platform}`} className="border-t border-slate-100">
              <td className="px-3 py-1.5 font-medium text-slate-900">{k.kol_name}</td>
              <td className="px-3 py-1.5">{k.platform}</td>
              <td className="px-3 py-1.5">{k.content_count}</td>
              <td className="px-3 py-1.5">{k.spend}</td>
              <td className="px-3 py-1.5 text-brand-700">{k.gmv}</td>
              <td className="px-3 py-1.5 font-medium">{k.roi}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ContentRankTable({ rows, bordered = false }: { rows: CompanyContentRankRow[]; bordered?: boolean }) {
  return (
    <div className={`overflow-x-auto ${bordered ? "rounded-lg border border-slate-200" : ""}`}>
      <table className="w-full min-w-[600px] text-left text-xs">
        <thead className="bg-slate-50 text-slate-500">
          <tr>
            <th className="px-3 py-1.5 font-medium">#</th>
            <th className="px-3 py-1.5 font-medium">内容</th>
            <th className="px-3 py-1.5 font-medium">产品</th>
            <th className="px-3 py-1.5 font-medium">达人</th>
            <th className="px-3 py-1.5 font-medium">播放</th>
            <th className="px-3 py-1.5 font-medium">转化</th>
            <th className="px-3 py-1.5 font-medium">GMV</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.content_id} className="border-t border-slate-100">
              <td className="px-3 py-1.5 text-slate-400">{r.rank}</td>
              <td className="px-3 py-1.5 font-medium text-slate-900">{r.title}</td>
              <td className="px-3 py-1.5 text-slate-600">{r.product_name}</td>
              <td className="px-3 py-1.5">
                {r.kol_name}
                <span className="ml-1 text-slate-400">{r.platform}</span>
              </td>
              <td className="px-3 py-1.5">{r.views}</td>
              <td className="px-3 py-1.5">{r.conversion}</td>
              <td className="px-3 py-1.5 font-medium text-brand-700">{r.gmv}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AnalyticsSummarySidebar({
  snapshot,
  product,
}: {
  snapshot: CompanyAnalyticsSnapshot;
  product: ProductCampaignAnalytics;
}) {
  const headlineTotals = snapshot.totals.slice(0, 4);
  const topContent = snapshot.top_content.slice(0, 2);
  const topKol = [...product.kol_rollups].sort(
    (a, b) => parseFloat(b.roi) - parseFloat(a.roi)
  )[0];

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto border-r border-slate-200 bg-white p-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">复盘摘要</h2>
        <p className="mt-0.5 text-xs text-slate-500">{snapshot.period_label}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {headlineTotals.map((m) => (
          <div key={m.label} className="rounded-lg bg-slate-50 px-3 py-2">
            <p className="text-[11px] text-slate-500">{m.label}</p>
            <p className="mt-0.5 text-lg font-bold text-slate-900">{m.value}</p>
            {m.delta && <p className="text-[11px] text-brand-600">{m.delta}</p>}
          </div>
        ))}
      </div>

      <div className="border-t border-slate-100 pt-3">
        <p className="text-xs font-medium text-slate-900">{product.product_name}</p>
        <div className="mt-2 space-y-1.5">
          {product.lift_summary.slice(0, 3).map((row) => (
            <div key={row.metric} className="flex items-center justify-between text-xs">
              <span className="text-slate-600">{row.metric}</span>
              <LiftCell value={row.lift} positive={row.positive} />
            </div>
          ))}
        </div>
        {topKol && (
          <p className="mt-2 text-[11px] text-slate-500">
            Top · {topKol.kol_name} · ROI {topKol.roi}
          </p>
        )}
      </div>

      <div className="border-t border-slate-100 pt-3">
        <p className="text-xs font-medium text-slate-800">内容 TOP</p>
        <ul className="mt-2 space-y-1.5">
          {topContent.map((r) => (
            <li key={r.content_id} className="text-xs leading-snug">
              <span className="font-medium text-slate-900">{r.rank}. {r.title}</span>
              <span className="ml-1 text-brand-700">{r.gmv}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="border-t border-slate-100 pt-3">
        <ul className="space-y-1.5">
          {snapshot.executive_insights.slice(0, 2).map((item) => (
            <li key={item} className="text-[11px] leading-relaxed text-slate-600">
              · {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function AnalyticsDataBoard({
  snapshot,
  product,
  productContent,
  onProductChange,
  workflowProductId,
}: {
  snapshot: CompanyAnalyticsSnapshot;
  product: ProductCampaignAnalytics;
  productContent: CompanyContentRankRow[];
  onProductChange: (id: string) => void;
  workflowProductId?: string;
}) {
  const liftPreview = slicePreviewRows(product.lift_summary);
  const kolPreview = slicePreviewRows(product.kol_rollups);
  const contentPreview = slicePreviewRows(productContent);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
        <h2 className="text-sm font-semibold text-slate-900">数据看板</h2>
        <div className="flex flex-wrap gap-1">
          {snapshot.products.map((p) => {
            const isWorkflowAligned = !!workflowProductId && p.product_id === workflowProductId;
            return (
              <button
                key={p.product_id}
                type="button"
                onClick={() => onProductChange(p.product_id)}
                className={`rounded-full px-2.5 py-0.5 text-[10px] transition ${
                  p.product_id === product.product_id
                    ? "bg-brand-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {p.product_name}
                {p.product_id === DEMO_PRIMARY_PRODUCT_ID && (
                  <span className="ml-1 opacity-80">· 主推</span>
                )}
                {isWorkflowAligned && p.product_id !== product.product_id && (
                  <span className="ml-1 opacity-70">· 协同</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        <AnalyticsTableSection
          title="投放前后"
          rowsCount={product.lift_summary.length}
          fullContent={<BeforeAfterTable rows={product.lift_summary} bordered />}
        >
          <BeforeAfterTable rows={liftPreview} />
        </AnalyticsTableSection>

        <AnalyticsTableSection
          title="达人贡献"
          rowsCount={product.kol_rollups.length}
          fullContent={<KolRollupTable rows={product.kol_rollups} bordered />}
        >
          <KolRollupTable rows={kolPreview} />
        </AnalyticsTableSection>

        <AnalyticsTableSection
          title="内容排行"
          rowsCount={productContent.length}
          fullContent={<ContentRankTable rows={productContent} bordered />}
        >
          <ContentRankTable rows={contentPreview} />
        </AnalyticsTableSection>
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

  const productContent = useMemo(() => {
    if (!product) return snapshot.top_content;
    const filtered = snapshot.top_content.filter(
      (row) => row.product_name === product.product_name
    );
    return filtered.length > 0 ? filtered : snapshot.top_content;
  }, [product, snapshot.top_content]);

  if (!product) return null;

  return (
    <>
      <AnalyticsSummarySidebar snapshot={snapshot} product={product} />
      <AnalyticsDataBoard
        snapshot={snapshot}
        product={product}
        productContent={productContent}
        onProductChange={onProductChange}
        workflowProductId={workflowProductId}
      />
    </>
  );
}
