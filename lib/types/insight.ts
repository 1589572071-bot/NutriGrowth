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
