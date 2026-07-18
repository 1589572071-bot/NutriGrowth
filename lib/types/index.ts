export type Platform = "xiaohongshu" | "douyin" | "live" | "all";
export type DarrenStyle = "professional" | "seeding" | "drama";
export type RiskLevel = "high" | "medium" | "low";
export type StepStatus = "pending" | "running" | "done" | "blocked" | "error";

export type ProductStatus = "active" | "draft" | "archived";

/** 产品主数据 · mock/agent-db/library/products.json */
export interface Product {
  product_id: string;
  sku_code: string;
  product_name: string;
  brand: string;
  category: string;
  product_type: string;
  status: ProductStatus;
  /** 是否已配置 insight / nutrition / content 等 Agent 种子 */
  agent_pipeline_ready: boolean;
  list_price?: string;
  updated_at?: string;
  ingredients: Array<{ name: string; amount: string }>;
  allowed_claims: string[];
  forbidden_claims: string[];
  mandatory_labels: string[];
  target_audience_tags: string[];
  scenes: string[];
  description: string;
}

export interface TargetAudience {
  segment: string;
  age_range: string;
  identity: string;
  traits: string[];
  core_needs: string[];
}

export interface InsightOutput {
  target_audience: TargetAudience;
  pain_points: string[];
  content_opportunities: string[];
  audience_tags: string[];
  /** V2 标签化洞察完整数据 */
  data?: import("@/lib/types/insight").InsightData;
  product_tags?: import("@/lib/types/insight").ProductTags;
}

export interface ScientificBackup {
  source: string;
  citation: string;
  url?: string;
}

export interface NutritionOutput {
  compliant_claims: string[];
  forbidden_claims: string[];
  scenario_copy: string[];
  scientific_backup: ScientificBackup[];
  /** V2 标签化营养知识完整数据 */
  data?: import("@/lib/types/nutrition").NutritionData;
}

export interface RiskItem {
  level: RiskLevel;
  original: string;
  position?: string;
  rule: string;
}

export interface ModificationSuggestion {
  risk_index: number;
  suggestion: string;
}

export interface ComplianceReport {
  compliance_score: number;
  blocked_flag: boolean;
  risk_items: RiskItem[];
  modification_suggestions: ModificationSuggestion[];
  compliant_version: string;
  ai_label_required: boolean;
}

export type MarketingGoal = "conversion" | "exposure";
export type ComplianceTarget = "scripts" | "claims";
export type ComplianceStrictness = "standard" | "strict";

export interface GeneratedScripts {
  xiaohongshu_copy?: string;
  douyin_script?: DouyinScript;
  live_script?: LiveScript;
}

export interface DouyinScript {
  title: string;
  duration: string;
  scenes: Array<{
    time: string;
    visual: string;
    copy: string;
  }>;
  compliance_label: string;
  ai_label: string;
}

export interface LiveScript {
  duration: string;
  segments: Array<{
    time: string;
    content: string;
    interaction?: string;
  }>;
  compliance_label: string;
  ai_label: string;
}

export interface ContentOutput {
  xiaohongshu_copy: string;
  douyin_script: DouyinScript;
  live_script: LiveScript;
  content_tags: string[];
  /** V2 标签化内容创意完整数据 */
  data?: import("@/lib/types/content").ContentData;
}

export interface RecommendedDarren {
  type: string;
  match_score: number;
  reason: string;
}

export interface DarrenMatchOutput {
  recommended_darrens: RecommendedDarren[];
  darren_brief: string;
  brief_id: string;
  /** V2 标签化达人匹配完整数据 */
  data?: import("@/lib/types/darren").DarrenData;
}

export interface CampaignData {
  total_content: number;
  avg_views: number;
  avg_engagement_rate: number;
  top_conversion_rate: number;
}

export interface ReviewOutput {
  top_performers: string[];
  optimization_suggestions: string[];
  problem_diagnosis: Record<string, string[]>;
  asset_tags: string[];
  /** 归因：达人剧本对比 → 达人匹配 / 剧本生成 */
  kol_script_attribution?: {
    best_kol: string;
    primary_driver: string;
    comparison: Array<{
      kol_name: string;
      rank: number;
      attributed_gmv: string;
      conversion_rate: string;
      hook_type: string;
      narrative_logic: string;
      cut_pace: string;
      gap_or_win: string;
    }>;
    winning_factors: string[];
    darren_selection_hints: string[];
    content_generation_bias: string[];
  };
  /** 归因：人群视频反应 → 用户洞察迭代 */
  audience_reaction_attribution?: {
    segments: Array<{
      segment: string;
      completion: string;
      conversion: string;
      best_hook: string;
      drop_off: string;
      insight_iteration_hints: string[];
    }>;
    cross_segment_summary: string[];
    insight_patches: string[];
  };
  /** 跨模块联动建议 */
  cross_link_actions?: Array<{
    target: "insight" | "darren" | "content" | "nutrition";
    action: string;
  }>;
  /** 本次拼装使用的 Prompt（Demo 追溯） */
  prompt_document?: string;
}

export interface WorkflowContext {
  product_id: string;
  product_name: string;
  category: string;
  ingredients: Array<{ name: string; amount: string }>;
  platform?: Platform;
  darren_style?: DarrenStyle;
  marketing_goal?: MarketingGoal;
  reference_asset_id?: string;
  compliance_target?: ComplianceTarget;
  compliance_strictness?: ComplianceStrictness;
  audit_platforms?: Platform[];
  budget_range?: string;
  priority_darren_type?: string;

  target_audience?: TargetAudience;
  pain_points?: string[];
  content_opportunities?: string[];
  audience_tags?: string[];

  /** Agent 1 V2 */
  product_tags?: import("@/lib/types/insight").ProductTags;
  insight_data?: import("@/lib/types/insight").InsightData;
  insight_draft?: import("@/lib/types/insight").InsightDraftState;
  insight_confirmed?: import("@/lib/types/insight").InsightConfirmedPayload;
  /** 飞书审核态（发送卡片 → 系统内确认/驳回） */
  insight_review?: import("@/lib/types/insight").InsightReviewState;

  /** Agent 2 V2 */
  nutrition_data?: import("@/lib/types/nutrition").NutritionData;
  nutrition_draft?: import("@/lib/types/nutrition").NutritionDraftState;
  nutrition_compliance?: import("@/lib/types/nutrition").NutritionComplianceReport;
  nutrition_compliance_status?: import("@/lib/types/nutrition").NutritionComplianceStatus;

  /** Agent 3 V2 */
  content_data?: import("@/lib/types/content").ContentData;
  content_draft?: import("@/lib/types/content").ContentDraftState;

  compliant_claims?: string[];
  forbidden_claims?: string[];
  scenario_copy?: string[];
  scientific_backup?: ScientificBackup[];

  compliance_score?: number;
  risk_items?: RiskItem[];
  modification_suggestions?: ModificationSuggestion[];
  compliant_version?: string;
  blocked_flag?: boolean;
  /** 内容步提交送审后：pending → 待法务复核 */
  compliance_review_status?: "none" | "pending" | "approved" | "rejected";
  content_submitted_at?: string;

  generated_scripts?: GeneratedScripts;
  script_draft?: GeneratedScripts;
  content_tags?: string[];

  recommended_darrens?: RecommendedDarren[];
  darren_brief?: string;
  brief_id?: string;
  /** 合作 Brief 强制合规底条（达人创作必读） */
  brief_legal_notice?: string;

  /** Agent 5 V2 */
  darren_data?: import("@/lib/types/darren").DarrenData;
  darren_draft?: import("@/lib/types/darren").DarrenDraftState;

  campaign_data?: CampaignData;
  optimization_feedback?: ReviewOutput;

  session_id: string;
  current_step: number;
  version_id?: string;
  updated_at: string;
}

export interface PipelineLogEntry {
  id: string;
  agent: string;
  message: string;
  timestamp: string;
  status: "info" | "success" | "warning" | "error";
}

export type WorkflowStep =
  | "select"
  | "insight"
  | "nutrition"
  | "compliance"
  | "content"
  | "darren"
  | "darren_confirm";

export const WORKFLOW_STEPS: Array<{
  id: WorkflowStep;
  label: string;
  agent: string;
  owner: string;
}> = [
  { id: "select", label: "选择产品", agent: "系统", owner: "内容运营" },
  { id: "insight", label: "用户洞察", agent: "用户洞察 Agent", owner: "内容运营 / 品牌增长" },
  { id: "nutrition", label: "营养知识", agent: "营养知识 Agent", owner: "品牌 / 产品运营" },
  { id: "darren", label: "达人初选", agent: "达人匹配 Agent", owner: "媒介运营" },
  {
    id: "content",
    label: "内容创意",
    agent: "内容创意 + 合规审核 Agent",
    owner: "内容运营 / 合规审核",
  },
  { id: "darren_confirm", label: "合作分发", agent: "媒介协同", owner: "媒介运营" },
];

/** Path 1 · 内部协同（无品牌侧内容创意步） */
export const INTERNAL_WORKFLOW_STEPS: Array<{
  id: WorkflowStep;
  label: string;
  agent: string;
  owner: string;
}> = [
  { id: "select", label: "选择产品", agent: "系统", owner: "内容运营" },
  { id: "insight", label: "用户洞察", agent: "用户洞察 Agent", owner: "内容运营 / 品牌增长" },
  { id: "nutrition", label: "营养知识", agent: "营养知识 Agent", owner: "品牌 / 产品运营" },
  { id: "darren", label: "达人初选", agent: "达人匹配 Agent", owner: "媒介运营" },
  { id: "darren_confirm", label: "交付审核", agent: "媒介协同", owner: "媒介运营" },
];

export interface StepState {
  status: StepStatus;
  confirmed?: boolean;
}
