/** Agent 5 达人匹配与分发 · Mock 驱动 V2 */

export type DarrenDataSource = "MOCK_MODE" | "PRODUCTION";
export type KolTierLabel = "S" | "A" | "B";
export type HistoricalTag = "HIGH_REPURCHASE" | "CRITICAL_BLACKLIST" | null;
export type DarrenPlatform = "抖音" | "小红书" | "直播";

export interface MatchScores {
  composite_score: number;
  persona_fit: number;
  content_fit: number;
  roi_predict: number;
  tier_label: KolTierLabel;
}

export interface CommercialQuote {
  duration_15s_video?: number;
  duration_30s_video?: number;
  duration_图文?: number;
  duration_视频?: number;
  amount?: number;
  currency?: "CNY";
  confirmed?: boolean;
}

export interface RecommendedInfluencer {
  kol_id: string;
  kol_name: string;
  kol_uid: string;
  avatar?: string;
  platform: DarrenPlatform;
  fans_count: number;
  tier: string;
  match_scores: MatchScores;
  spt_exclusive_insight: string;
  historical_tag: HistoricalTag;
  commercial_quote: CommercialQuote;
  estimated_cpm?: number;
  reasoning_trace: string;
  /** Mock UID 映射后的生产 UID（待品牌方替换为真实值） */
  production_uid?: string;
  /** 近 6 个月 Mock ROI 均值 */
  roi_avg_6m?: number;
}

export interface BackupCandidate {
  kol_id: string;
  kol_name: string;
  platform: DarrenPlatform;
  fans_count: number;
  match_scores: MatchScores;
  commercial_quote: CommercialQuote;
  reason: string;
}

export interface DataAssetStatus {
  id: string;
  label: string;
  status: "mock_connected" | "production_ready" | "missing";
  mock_record_count?: number;
  source?: string;
  note?: string;
}

export interface DataCoverageReport {
  mock_data_used: boolean;
  /** 仍待生产环境替换的字段（Mock 已接入时为空或仅提示替换） */
  missing_real_data_fields: string[];
  /** 各数据资产接入状态 */
  connected_mock_assets: DataAssetStatus[];
  data_readiness_score: number;
}

export interface DarrenFilterConfig {
  use_mock_baseline: boolean;
  use_mock_historical_pool: boolean;
  use_mock_brand_gate: boolean;
  max_kol_budget: number;
  min_match_score: number;
}

export interface DarrenData {
  strategy_applied: string;
  total_candidates_scanned: number;
  filtered_candidates: number;
  recommended_influencers: RecommendedInfluencer[];
  backup_candidates: BackupCandidate[];
  data_coverage_report: DataCoverageReport;
  generated_at: string;
  tags_summary: {
    platform: string;
    candidates_recommended: number;
    top_tier: KolTierLabel;
    avg_match_score: number;
  };
  brief: string;
  brief_id: string;
  runtime_data_source: DarrenDataSource;
  /** LLM 结构化 Brief（可选，brief 字符串由引擎/format 生成） */
  brief_structured?: DarrenBriefStructured;
  /** 规则引擎计分追溯（非 LLM） */
  scoring_trace?: DarrenScoringTrace;
}

/** LLM 结构化 Brief 语义层 */
export interface DarrenBriefStructured {
  title: string;
  core_selling_point: string;
  content_directions: string[];
  script_guidelines: {
    hook_seconds: string;
    scientific_explain: string;
    compliance_redlines: string[];
  };
}

/** LLM 输出的达人画像策略模板（非真实 KOL，计分为 0） */
export interface DarrenPersonaTemplate {
  kol_id: string;
  kol_name: string;
  tier_label_hint?: string;
  commercial_quote_hint?: string;
  reasoning_trace: string;
}

/** LLM / Mock 语义层 · match_scores 由引擎覆写 */
export interface DarrenSemanticDraft {
  strategy_applied?: string;
  strategy_personas?: DarrenPersonaTemplate[];
  backup_persona_hints?: Array<{ kol_id: string; kol_name: string; reason?: string }>;
  brief_id?: string;
  brief_structured?: DarrenBriefStructured;
  tags_summary?: string[];
  data_coverage_report_note?: string;
  runtime_meta?: { baseline_version?: string; pool_size_processed?: number };
}

export interface DarrenMatchScoreTrace {
  kol_id: string;
  kol_name: string;
  persona_fit: number;
  content_fit: number;
  roi_predict: number;
  composite_score: number;
  tier_label: KolTierLabel;
  factors: string[];
}

export interface DarrenScoringTrace {
  weights: { persona: number; content: number; roi: number };
  candidates_scanned: number;
  candidates_filtered: number;
  match_scores: DarrenMatchScoreTrace[];
}

export type KolDeliveryReviewStatus = "empty" | "submitted" | "approved" | "rejected";

export type KolDeliveryKind = "shooting_script" | "xiaohongshu_copy" | "video";

export interface KolDeliverySlot {
  text: string;
  video_url?: string;
  /** 剧本所属平台（抖音 / 小红书 / 直播） */
  platform?: string;
  review_status: KolDeliveryReviewStatus;
  compliance_score?: number;
  blocked_flag?: boolean;
  submitted_at?: string;
  reviewed_at?: string;
}

export interface KolDeliveries {
  shooting_script: KolDeliverySlot;
  xiaohongshu_copy: KolDeliverySlot;
  video: KolDeliverySlot;
}

export const DEFAULT_KOL_DELIVERIES: KolDeliveries = {
  shooting_script: { text: "", review_status: "empty" },
  xiaohongshu_copy: { text: "", review_status: "empty" },
  video: { text: "", video_url: "", review_status: "empty" },
};

export interface DarrenDraftState {
  primary_kol_id: string | null;
  standby_kol_ids: string[];
  filter_config: DarrenFilterConfig;
  data_source: DarrenDataSource;
  quotation_sent: boolean;
  brief_package_sent: boolean;
  distribution_confirmed: boolean;
  kol_deliveries: KolDeliveries;
}

export const DEFAULT_DARREN_FILTER: DarrenFilterConfig = {
  use_mock_baseline: true,
  use_mock_historical_pool: true,
  use_mock_brand_gate: true,
  max_kol_budget: 50000,
  min_match_score: 0.6,
};

export const DEFAULT_DARREN_DRAFT: DarrenDraftState = {
  primary_kol_id: null,
  standby_kol_ids: [],
  filter_config: { ...DEFAULT_DARREN_FILTER },
  data_source: "MOCK_MODE",
  quotation_sent: false,
  brief_package_sent: false,
  distribution_confirmed: false,
  kol_deliveries: {
    shooting_script: { text: "", review_status: "empty" },
    xiaohongshu_copy: { text: "", review_status: "empty" },
    video: { text: "", video_url: "", review_status: "empty" },
  },
};

/** Mock Schema：品牌人群 Baseline */
export interface SptTargetBaseline {
  baseline_id: string;
  product_line: string;
  product_tags: Record<string, string[]>;
  core_demographics: Record<string, { value: string; weight: number }>;
  behavioral_tags: string[];
  negative_tags: string[];
  source: string;
  data_ready: boolean;
}

/** Mock Schema：历史投放库 */
export interface HistoricalKolRecord {
  mock_kol_id: string;
  platform: string;
  kol_name: string;
  kol_uid: string;
  historical_metrics: {
    total_cooperations: number;
    average_roi: number;
    average_gpm: number;
    cpa_status: string;
    last_cooperation_date: string;
  };
  spt_brand_tag: "HIGH_REPURCHASE" | "CRITICAL_BLACKLIST" | "NEUTRAL";
  content_style_tags: string[];
}

export interface HistoricalPool {
  pool_id: string;
  last_updated: string;
  records: HistoricalKolRecord[];
  source: string;
  data_ready: boolean;
}

/** Mock Schema：外部达人候选池 */
export interface ExternalKolCandidate {
  mock_kol_id: string;
  kol_name: string;
  kol_uid: string;
  avatar?: string;
  fans_count: number;
  follower_demographics: {
    gender_female_ratio: number;
    age_30_39_ratio: number;
    tier_1_city_ratio: number;
    purchasing_power_high_ratio: number;
  };
  behavioral_tags: string[];
  recent_content_tags: string[];
  avg_play_count_30d: number;
  engagement_rate_30d: number;
  commercial_quote: Record<string, number>;
  platform: DarrenPlatform;
}

export interface ExternalPool {
  pool_id: string;
  platform: string;
  fetched_at: string;
  candidates: ExternalKolCandidate[];
  source: string;
  data_ready: boolean;
}

export interface BrandGate {
  gate_id: string;
  forbidden_kol_types: string[];
  tier_preference_weight: Record<string, number>;
  industry_restrictions: string[];
  source: string;
  data_ready: boolean;
}

/** Mock Schema：达人 UID 映射表 */
export interface KolUidMapping {
  mock_kol_id: string;
  mock_uid: string;
  production_uid: string;
  platform: string;
  kol_name: string;
  profile_url?: string;
  media_contact?: string | null;
  verified: boolean;
  source: string;
  blacklist_flag?: boolean;
}

export interface KolUidRegistry {
  registry_id: string;
  last_synced: string;
  description?: string;
  mappings: KolUidMapping[];
  source: string;
  data_ready: boolean;
}

/** Mock Schema：近 6 个月 ROI */
export interface RoiMonthlyRecord {
  month: string;
  roi: number;
  spend: number;
  gmv: number;
  orders?: number;
}

export interface RoiHistoryRecord {
  production_uid: string;
  mock_uid: string;
  kol_name: string;
  platform: string;
  product_lines?: string[];
  monthly: RoiMonthlyRecord[];
  avg_roi_6m: number;
  avg_gpm_6m?: number;
  cooperation_count: number;
  source: string;
  blacklist_flag?: boolean;
}

export interface RoiHistory6m {
  pool_id: string;
  period_start: string;
  period_end: string;
  description?: string;
  records: RoiHistoryRecord[];
  source: string;
  data_ready: boolean;
}

/** Mock Schema：品牌人群包 API 授权 */
export interface AudiencePackage {
  provider: string;
  provider_code: string;
  package_id: string;
  package_name: string;
  product_line: string;
  status: string;
  auth_token: string;
  token_expires_at: string;
  coverage_estimate: number;
  overlap_with_baseline: number;
  api_endpoint: string;
  last_sync_at: string;
  source: string;
  data_ready: boolean;
}

export interface AudiencePackageAuth {
  auth_id: string;
  description?: string;
  packages: AudiencePackage[];
  baseline_binding?: {
    baseline_id: string;
    primary_package_id: string;
    sync_mode: string;
  };
  source: string;
  data_ready: boolean;
}

export interface DarrenProductionMockAssets {
  uidRegistry: KolUidRegistry;
  roiHistory: RoiHistory6m;
  audienceAuth: AudiencePackageAuth;
}
