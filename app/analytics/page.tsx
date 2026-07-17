"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PathChainStepper } from "@/components/demo/path-chain-stepper";
import { CompanyAnalyticsDashboard } from "@/components/analytics/company-analytics-dashboard";
import { ReviewAttributionPanel } from "@/components/analytics/review-attribution-panel";
import {
  buildCampaignDataFromProduct,
  DEMO_CAMPAIGN_LABEL,
  DEMO_PRIMARY_PRODUCT_ID,
  DEMO_PRIMARY_PRODUCT_NAME,
  getCompanyAnalyticsSnapshot,
  getProductCampaignAnalytics,
} from "@/lib/analytics/company-analytics";
import {
  FULL_LOOP_ONE_LINER,
  PATH3_HEADER_LINES,
  PATH_LABELS,
} from "@/lib/demo/path-chain-copy";
import { getAgentService } from "@/lib/services";
import { useWorkflowStore } from "@/lib/store/workflow-store";
import type { ReviewOutput } from "@/lib/types";

export default function AnalyticsPage() {
  const snapshot = useMemo(() => getCompanyAnalyticsSnapshot(), []);
  const workflowProductId = useWorkflowStore((s) => s.ctx?.product_id);
  const workflowProductName = useWorkflowStore((s) => s.ctx?.product_name);

  const [selectedProductId, setSelectedProductId] = useState(DEMO_PRIMARY_PRODUCT_ID);
  const [review, setReview] = useState<ReviewOutput | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    if (!workflowProductId) return;
    const exists = snapshot.products.some((p) => p.product_id === workflowProductId);
    if (exists) setSelectedProductId(workflowProductId);
  }, [workflowProductId, snapshot.products]);

  const selectedProduct = useMemo(
    () => getProductCampaignAnalytics(selectedProductId),
    [selectedProductId]
  );

  const alignedWithWorkflow =
    !!workflowProductId && selectedProductId === workflowProductId;
  const isDemoPrimarySku = selectedProductId === DEMO_PRIMARY_PRODUCT_ID;

  const handleReview = async () => {
    if (!selectedProduct) return;
    setLoading(true);
    try {
      const service = getAgentService();
      const result = await service.runReview(
        buildCampaignDataFromProduct(selectedProduct),
        {
          session_id: "analytics-demo",
          product_id: selectedProduct.product_id,
          product_name: selectedProduct.product_name,
          category: selectedProduct.category,
          ingredients: [],
          current_step: 0,
          updated_at: new Date().toISOString(),
        }
      );
      setReview(result);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              Path 3
            </span>
            <h1 className="text-2xl font-bold text-slate-900">效果数据复盘</h1>
          </div>

          <PathChainStepper activeStep={5} />

          <p className="text-xs leading-relaxed text-slate-500">{FULL_LOOP_ONE_LINER}</p>

          <div className="space-y-1 text-sm leading-relaxed text-slate-600">
            {PATH3_HEADER_LINES.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>

          {isDemoPrimarySku && (
            <p className="inline-flex items-center gap-1.5 rounded-md border border-brand-200 bg-brand-50/60 px-2.5 py-1 text-[11px] text-brand-800">
              <span className="font-medium">Demo 主推</span>
              · 对应 Path 1「一键跑通」默认产品 · {DEMO_CAMPAIGN_LABEL}
            </p>
          )}
          {alignedWithWorkflow && workflowProductName && (
            <p className="text-[11px] text-emerald-700">
              ✓ 当前与 {PATH_LABELS.path1} 选品一致：{workflowProductName}
            </p>
          )}
        </div>
        <Link
          href="/workflow/internal"
          className="shrink-0 rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
        >
          ← 返回 {PATH_LABELS.path1}
        </Link>
      </div>

      <CompanyAnalyticsDashboard
        snapshot={snapshot}
        selectedProductId={selectedProductId}
        onProductChange={setSelectedProductId}
        workflowProductId={workflowProductId}
      />

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-slate-900">复盘 Agent</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              分析 {selectedProduct?.product_name ?? "—"} 投放表现 · 生成 Path 3 → Path 1
              联动建议
            </p>
          </div>
          <div className="flex gap-2">
            {review?.prompt_document && (
              <button
                type="button"
                onClick={() => setShowPrompt((v) => !v)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs hover:bg-slate-50"
              >
                {showPrompt ? "收起 Prompt" : "查看 Prompt"}
              </button>
            )}
            <button
              type="button"
              disabled={loading || !selectedProduct}
              onClick={handleReview}
              className="rounded-md bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {loading ? "分析中…" : "运行复盘 Agent"}
            </button>
          </div>
        </div>

        {!review && !loading && (
          <p className="mt-3 rounded-md border border-dashed border-slate-200 bg-slate-50/80 px-3 py-2 text-[11px] text-slate-500">
            运行后将展示 Path 3 → Path 1 联动建议（用户洞察 / 达人匹配 / 剧本生成）
          </p>
        )}

        {showPrompt && review?.prompt_document && (
          <pre className="mt-3 max-h-64 overflow-auto rounded-lg bg-slate-900 p-3 text-[10px] leading-relaxed text-slate-100">
            {review.prompt_document}
          </pre>
        )}

        {review && <ReviewAttributionPanel review={review} />}
      </div>
    </div>
  );
}
