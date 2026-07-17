/** Path 3 · 公司视角效果复盘（与达人单条看板区分） */

export interface CompanyTotalMetric {
  label: string;
  value: string;
  /** 环比 / 同比 */
  delta?: string;
  hint?: string;
}

export interface CampaignPeriodSnapshot {
  period_label: string;
  daily_gmv: string;
  daily_orders: string;
  brand_search_index: string;
  content_mentions: string;
  avg_conversion: string;
}

export interface CampaignLiftRow {
  metric: string;
  before: string;
  after: string;
  lift: string;
  positive: boolean;
}

export interface KolCampaignRollup {
  kol_name: string;
  platform: string;
  content_count: number;
  spend: string;
  gmv: string;
  roi: string;
}

export interface ProductCampaignAnalytics {
  product_id: string;
  product_name: string;
  category: string;
  campaign_label: string;
  campaign_start: string;
  campaign_end: string;
  before: CampaignPeriodSnapshot;
  after: CampaignPeriodSnapshot;
  lift_summary: CampaignLiftRow[];
  kol_rollups: KolCampaignRollup[];
}

export interface CompanyContentRankRow {
  rank: number;
  content_id: string;
  title: string;
  product_name: string;
  kol_name: string;
  platform: string;
  views: string;
  conversion: string;
  gmv: string;
  tag: string;
}

export interface CompanyAnalyticsSnapshot {
  period_label: string;
  period_start: string;
  period_end: string;
  totals: CompanyTotalMetric[];
  products: ProductCampaignAnalytics[];
  top_content: CompanyContentRankRow[];
  executive_insights: string[];
}
