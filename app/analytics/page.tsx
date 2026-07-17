"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CompanyAnalyticsDashboard } from "@/components/analytics/company-analytics-dashboard";
import { ReviewAttributionPanel } from "@/components/analytics/review-attribution-panel";
import {
  buildCampaignDataFromProduct,
  getCompanyAnalyticsSnapshot,
  getProductCampaignAnalytics,
} from "@/lib/analytics/company-analytics";
import { getAgentService } from "@/lib/services";
import type { ReviewOutput } from "@/lib/types";

export default function AnalyticsPage() {
  const snapshot = useMemo(() => getCompanyAnalyticsSnapshot(), []);
  const [selectedProductId, setSelectedProductId] = useState(
    snapshot.products[0]?.product_id ?? ""
  );
  const [review, setReview] = useState<ReviewOutput | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);

  const selectedProduct = useMemo(
    () => getProductCampaignAnalytics(selectedProductId),
    [selectedProductId]
  );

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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">效果数据复盘</h1>
        <Link
          href="/workflow/internal"
          className="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
        >
          ← 返回内部协同
        </Link>
      </div>

      <CompanyAnalyticsDashboard
        snapshot={snapshot}
        selectedProductId={selectedProductId}
        onProductChange={setSelectedProductId}
      />

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-slate-900">复盘 Agent</h2>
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
