/** Agent 3 内容创意 · 标签体系 V2 */

export type ContentPlatformKey = "douyin" | "xiaohongshu" | "live";
export type ContentStyleKey = "professional" | "seeding" | "drama";
export type HookStyle =
  | "直击痛点型"
  | "情感共鸣型"
  | "功效陈述型"
  | "场景代入型"
  | "对比冲击型";

export interface SceneTag {
  scene_type?: string;
  hook_id?: string;
  selling_point_id?: string;
  backup_id?: string;
  section_type?: string;
}

export interface DouyinScene {
  scene_id: number;
  /** 时间轴，如 0-3s */
  time_range: string;
  /** 镜头语言，如：快切 + 浅景深 */
  camera: string;
  /** 场景 / 背景环境 */
  scene_setting: string;
  /** 叙事内容：剧本叙述句（非镜头动作描述） */
  narrative: string;
  /** 人声类型（画外音/现场收音等），无则留空 */
  voice_type?: string;
  /** 人物所说台词，无则留空 */
  dialogue?: string;
  /** 音效，无则留空 */
  sfx?: string;
  /** 花字 / 屏幕文字，无则留空 */
  on_screen_text?: string;
  /** 人声角色，如「妈妈」 */
  voice_character?: string;
  tags?: SceneTag;
  /** @deprecated 旧版字段，读取时自动迁移 */
  visual?: string;
  /** @deprecated 旧版字段，读取时自动迁移 */
  audio?: string;
}

export interface DouyinScriptContent {
  title: string;
  duration_seconds: number;
  scenes: DouyinScene[];
  legal_notice: string;
  ai_tag: string;
  hashtags: string[];
}

export interface XiaohongshuScriptContent {
  title: string;
  body: string;
  image_suggestions?: string[];
  hashtags: string[];
  legal_notice: string;
  ai_tag: string;
}

export interface LiveSegment {
  scene_id: number;
  time_range: string;
  content: string;
  interaction?: string;
  tags?: SceneTag;
}

export interface LiveScriptContent {
  title: string;
  duration_seconds: number;
  segments: LiveSegment[];
  legal_notice: string;
  ai_tag: string;
}

export type ScriptContent =
  | DouyinScriptContent
  | XiaohongshuScriptContent
  | LiveScriptContent;

export interface ScriptVersionTags {
  hook_style?: HookStyle | string;
  platform?: string[];
  content_type?: string;
  intensity?: string;
  related_pain?: string[];
  related_selling_point?: string[];
  template_source?: string;
}

export interface ScriptVersion {
  version_id: string;
  version_name: string;
  confidence: number;
  is_recommended?: boolean;
  platform: ContentPlatformKey;
  tags: ScriptVersionTags;
  content: ScriptContent;
}

export interface ContentTagsSummary {
  platform: string;
  styles_generated: string[];
  total_versions: number;
  template_matches: number;
}

/** LLM 语义层版本（confidence 由计分引擎覆写） */
export type ContentSemanticVersion = Omit<ScriptVersion, "confidence"> & {
  confidence?: number;
};

/** LLM / Mock 语义草稿 → finalize + scoring → ContentData */
export interface ContentSemanticDraft {
  platform?: ContentPlatformKey;
  darren_style?: ContentStyleKey;
  legal_notice?: string;
  upstream_tags?: string[];
  alternative_platforms_preview?: ContentData["alternative_platforms_preview"];
  versions: ContentSemanticVersion[];
  tags_summary?: Partial<ContentTagsSummary>;
}

export interface ContentVersionScoreTrace {
  version_id: string;
  version_name: string;
  confidence: number;
  factors: Array<{ rule: string; value: number; note?: string }>;
}

export interface ContentScoringTrace {
  platform: ContentPlatformKey;
  darren_style: ContentStyleKey;
  version_scores: ContentVersionScoreTrace[];
  overall_factors: Array<{ rule: string; value: number; note?: string }>;
}

export interface ContentData {
  platform: ContentPlatformKey;
  darren_style: ContentStyleKey;
  confidence_overall: number;
  versions: ScriptVersion[];
  alternative_platforms_preview?: Record<
    string,
    { title: string; body_preview: string }
  >;
  tags_summary: ContentTagsSummary;
  legal_notice: string;
  upstream_tags: string[];
  generated_at: string;
  scoring_trace?: ContentScoringTrace;
}

export interface ContentDraftState {
  selected_version_id: string;
  expanded_scene_ids?: number[];
}

export const DEFAULT_CONTENT_DRAFT: ContentDraftState = {
  selected_version_id: "",
};
