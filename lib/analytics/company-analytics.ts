import companyDashboardJson from "@/mock/agent-db/analytics/company-dashboard.json";
import type { CompanyAnalyticsSnapshot } from "@/lib/types/analytics";

const SNAPSHOT = companyDashboardJson as CompanyAnalyticsSnapshot;

/** Demo 主推 SKU：与 Path 1 选品、一键跑通默认产品一致 */
export const DEMO_PRIMARY_PRODUCT_ID = "ntl-calcium-iron-zinc";
export const DEMO_PRIMARY_PRODUCT_NAME = "诺特兰德钙铁锌直饮包";
export const DEMO_CAMPAIGN_LABEL = "2026 Q2 · 诺特兰德钙铁锌直饮包达人种草投放";

export function getCompanyAnalyticsSnapshot(): CompanyAnalyticsSnapshot {
  return SNAPSHOT;
}

export function getProductCampaignAnalytics(productId: string) {
  return SNAPSHOT.products.find((p) => p.product_id === productId) ?? SNAPSHOT.products[0];
}

/** 由产品数据汇总为 Review Agent 输入 */
export function buildCampaignDataFromProduct(
  product: CompanyAnalyticsSnapshot["products"][0]
) {
  const parseNum = (s: string) => {
    const n = parseFloat(s.replace(/[^\d.]/g, ""));
    return Number.isFinite(n) ? n : 0;
  };

  const contentCount = product.kol_rollups.reduce((sum, k) => sum + k.content_count, 0);
  const avgConversion = parseNum(product.after.avg_conversion);

  return {
    total_content: contentCount,
    avg_views: 120000,
    avg_engagement_rate: 4.8,
    top_conversion_rate: avgConversion,
  };
}
