"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AnalyticsDataBoard,
  AnalyticsSummarySidebar,
} from "@/components/analytics/company-analytics-dashboard";
import { ReviewAgentSidebar } from "@/components/analytics/review-agent-sidebar";
import {
  buildCampaignDataFromProduct,
  DEMO_PRIMARY_PRODUCT_ID,
  getCompanyAnalyticsSnapshot,
  getProductCampaignAnalytics,
} from "@/lib/analytics/company-analytics";
import { getAgentService } from "@/lib/services";
import { useWorkflowStore } from "@/lib/store/workflow-store";
import type { ReviewOutput } from "@/lib/types";

export default function AnalyticsPage() {
  const snapshot = useMemo(() => getCompanyAnalyticsSnapshot(), []);
  const workflowProductId = useWorkflowStore((s) => s.ctx?.product_id);

  const [selectedProductId, setSelectedProductId] = useState(DEMO_PRIMARY_PRODUCT_ID);
  const [review, setReview] = useState<ReviewOutput | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);

  useEffect(() => {
    if (!workflowProductId) return;
    const exists = snapshot.products.some((p) => p.product_id === workflowProductId);
    if (exists) setSelectedProductId(workflowProductId);
  }, [workflowProductId, snapshot.products]);

  const selectedProduct = useMemo(
    () => getProductCampaignAnalytics(selectedProductId),
    [selectedProductId]
  );

  const productContent = useMemo(() => {
    if (!selectedProduct) return snapshot.top_content;
    const filtered = snapshot.top_content.filter(
      (row) => row.product_name === selectedProduct.product_name
    );
    return filtered.length > 0 ? filtered : snapshot.top_content;
  }, [selectedProduct, snapshot.top_content]);

  const handleReview = async () => {
    if (!selectedProduct) return;
    setReviewLoading(true);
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
      setReviewLoading(false);
    }
  };

  if (!selectedProduct) return null;

  return (
    <div className="flex h-full min-h-0 w-full">
      <aside className="hidden h-full w-[min(280px,24vw)] shrink-0 lg:block">
        <AnalyticsSummarySidebar snapshot={snapshot} product={selectedProduct} />
      </aside>

      <main className="min-h-0 min-w-0 flex-1 overflow-hidden">
        <AnalyticsDataBoard
          snapshot={snapshot}
          product={selectedProduct}
          productContent={productContent}
          onProductChange={setSelectedProductId}
          workflowProductId={workflowProductId}
        />
      </main>

      <aside className="h-full w-[min(300px,26vw)] shrink-0">
        <ReviewAgentSidebar
          snapshot={snapshot}
          product={selectedProduct}
          review={review}
          reviewLoading={reviewLoading}
          onRunReview={() => void handleReview()}
        />
      </aside>
    </div>
  );
}
