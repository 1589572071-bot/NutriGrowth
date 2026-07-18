import type { DarrenData, DarrenDraftState, KolDeliveries } from "@/lib/types/darren";
import type { ContentData } from "@/lib/types/content";
import type {
  InsightConfirmedPayload,
  InsightData,
  InsightDraftState,
  ProductTags,
} from "@/lib/types/insight";
import type { NutritionData, NutritionDraftState } from "@/lib/types/nutrition";
import type { TargetAudience } from "@/lib/types";

/**
 * Agent 1–3 已确认的上游上下文，随 Brief 一起下发给达人创作台（Path 2），
 * 供生产内容 Agent 通过 assertContentUpstream() 门禁。
 */
export interface BriefUpstreamContext {
  product_tags?: ProductTags;
  insight_data?: InsightData;
  insight_draft?: InsightDraftState;
  insight_confirmed?: InsightConfirmedPayload;
  nutrition_data?: NutritionData;
  nutrition_draft?: NutritionDraftState;
  darren_data?: DarrenData;
  darren_draft?: DarrenDraftState;
  target_audience?: TargetAudience;
  marketing_goal?: import("@/lib/types").MarketingGoal;
}

/** 达人侧成片拍摄与对标数据（Mock · 来自品牌/媒介） */
export interface VideoShootBriefing {
  aspect_ratio: string;
  target_duration_sec: number;
  hook_window: string;
  recommended_format: string;
  /** 同品类对标视频表现（Mock） */
  benchmark: {
    label: string;
    completion_rate: string;
    avg_watch_sec: number;
    like_rate: string;
    share_rate: string;
    sample_count: number;
  };
  /** 分镜拍摄建议 */
  scene_shots: {
    scene_index: number;
    shot_type: string;
    duration_hint: string;
    note: string;
  }[];
  delivery_checklist: string[];
}

/** 内部 Path 发布给达人创作台的 Brief 快照 */
export interface BriefPackageSnapshot {
  session_id: string;
  brief_id: string;
  product_id: string;
  product_name: string;
  category: string;
  primary_kol_id: string | null;
  primary_kol_name: string | null;
  platform: string;
  darren_brief: string;
  compliant_claims: string[];
  forbidden_claims: string[];
  scenario_copy: string[];
  target_audience?: string;
  target_audience_identity?: string;
  target_audience_age_range?: string;
  pain_points?: string[];
  content_opportunities?: string[];
  published_at: string;
  /** 合作截止（展示用） */
  deadline?: string;
  video_briefing?: VideoShootBriefing;
  /** Agent 1–3 已确认上下文，供生产内容 Agent 门禁 */
  upstream_context?: BriefUpstreamContext;
}

export type CreatorBriefStatus = "pending" | "in_progress" | "submitted";

export interface BriefInboxItem extends BriefPackageSnapshot {
  status: CreatorBriefStatus;
}

/** 达人创作台回传的交付物 */
export interface CreatorSubmission {
  brief_id: string;
  product_id: string;
  session_id: string;
  submitted_at: string;
  kol_deliveries: KolDeliveries;
  creator_self_check_score?: number;
}

/** 每个 Brief 独立的创作进度（localStorage） */
export interface CreatorWorkspaceState {
  brief_id: string;
  phase: "create" | "video" | "analytics";
  active_platform: "douyin" | "xiaohongshu" | "live";
  active_style: "professional" | "seeding" | "drama";
  draft: { selected_version_id: string };
  content_data: ContentData | null;
  video_url: string;
  video_voiceover: string;
  preview_scene_index: number;
  compliance_score: number | null;
  blocked: boolean;
  submitted: boolean;
  updated_at: string;
}
