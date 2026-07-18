/** Agent 1 用户洞察 · 标签体系 V2 */

export type PainEmotion = "痛点" | "痒点" | "爽点";
export type FrequencyTag = "高频" | "中频" | "低频";
export type HookIntensity = "强" | "中" | "弱";
export type InsightGenerationMode = "ai" | "manual";

export interface ProductTags {
  category: string[];
  formulation?: string[];
  ingredient: string[];
  target_audience: string[];
  price_tier?: string;
  selling_point?: string[];
  registration_type?: string;
}

export interface AudienceTags {
  identity: string[];
  age_range?: string;
  city_tier?: string[];
  consumer_trait?: string[];
  decision_role?: string;
  info_channel?: string[];
  emotion_type?: string;
  /** Prompt V2 扩展：人口统计标签 */
  demographics?: string[];
  /** Prompt V2 扩展：生命周期阶段 */
  lifecycle?: string;
}

export interface InsightAudience {
  id: string;
  name: string;
  desc: string;
  is_core: boolean;
  confidence: number;
  tags: AudienceTags;
}

export interface PainPointTags {
  pain_type: string[];
  emotion: PainEmotion;
  scenario: string[];
  source_type: string[];
  frequency: FrequencyTag;
  source_detail?: string;
  related_category?: string[];
  related_ingredient?: string[];
  related_audience?: string[];
  /** Prompt V2 扩展：痛点分类简写 */
  category?: string;
}

export interface InsightPainPoint {
  id: string;
  weight: number;
  text: string;
  emotion: string;
  tags: PainPointTags;
}

export interface ContentHookTags {
  hook_style: string;
  platform: string[];
  intensity: HookIntensity;
  related_pain_id: string[];
  related_selling_point?: string[];
  /** Prompt V2 扩展：平台偏好描述 */
  platform_preference?: string;
}

export interface InsightContentHook {
  id: string;
  related_pain_id: string;
  text: string;
  style: string;
  confidence: number;
  tags: ContentHookTags;
  version_label?: string;
}

export interface InsightTagsSummary {
  category: string[];
  core_audience: string[];
  top_pain_type: string[];
  top_scenario: string[];
  hook_styles: string[];
}

/** LLM / Mock 种子语义层 · 不含由规则引擎计算的数值字段 */
export interface InsightSemanticDraft {
  insight_id?: string;
  generated_at?: string;
  generation_mode?: InsightGenerationMode;
  audiences: Array<Omit<InsightAudience, "confidence">>;
  pain_points: Array<Omit<InsightPainPoint, "weight">>;
  content_hooks: Array<Omit<InsightContentHook, "confidence">>;
  tags_summary: InsightTagsSummary;
  warnings?: string[];
}

/** 规则引擎单条计分追溯（Demo 可展示） */
export interface InsightScoreFactorTrace {
  rule: string;
  value: number;
  note?: string;
}

export interface InsightAudienceScoreTrace {
  audience_id: string;
  confidence: number;
  factors: InsightScoreFactorTrace[];
}

export interface InsightPainWeightTrace {
  pain_id: string;
  weight: number;
  factors: InsightScoreFactorTrace[];
}

export interface InsightHookScoreTrace {
  hook_id: string;
  confidence: number;
  factors: InsightScoreFactorTrace[];
}

export interface InsightScoringTrace {
  marketing_goal: import("@/lib/types").MarketingGoal;
  audience_scores: InsightAudienceScoreTrace[];
  pain_weights: InsightPainWeightTrace[];
  hook_scores: InsightHookScoreTrace[];
  overall_factors: InsightScoreFactorTrace[];
}

export type InsightSeedRecord = InsightSemanticDraft & {
  insight_id: string;
  generated_at: string;
};

export interface InsightScoringInput {
  draft: InsightSemanticDraft;
  product_id: string;
  product?: import("@/lib/types").Product | null;
  marketing_goal?: import("@/lib/types").MarketingGoal;
  violation_cases?: import("@/lib/types/library").ViolationCase[];
}

export interface InsightData {
  audiences: InsightAudience[];
  pain_points: InsightPainPoint[];
  content_hooks: InsightContentHook[];
  confidence_overall: number | null;
  insight_id: string;
  generated_at: string;
  generation_mode?: InsightGenerationMode;
  tags_summary: InsightTagsSummary;
  warnings?: string[];
  /** 规则引擎计分追溯（非 LLM 产出） */
  scoring_trace?: InsightScoringTrace;
}

export type InsightReviewStatus = "idle" | "sent" | "approved" | "rejected";

/** 飞书审核态：发送卡片 → 系统内确认 / 驳回 */
export interface InsightReviewState {
  status: InsightReviewStatus;
  contact_id?: string;
  contact_name?: string;
  sent_at?: string;
  decided_at?: string;
}

export interface InsightConfirmedPayload {
  confirmed_audience_ids: string[];
  confirmed_pain_point_ids: string[];
  confirmed_hook_ids: string[];
  pain_order: string[];
  hook_selection_by_pain: Record<string, string>;
  confirmed_audience_name?: string;
  confirmed_audience_tags?: AudienceTags;
  confidence_overall: number | null;
  human_confirmed_at: string;
}

export interface InsightDraftState {
  selected_audience_ids: string[];
  pain_order: string[];
  removed_pain_ids: string[];
  hook_selection_by_pain: Record<string, string>;
}

export const DEFAULT_INSIGHT_DRAFT: InsightDraftState = {
  selected_audience_ids: [],
  pain_order: [],
  removed_pain_ids: [],
  hook_selection_by_pain: {},
};
