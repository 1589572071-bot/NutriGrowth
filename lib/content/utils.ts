import type { GeneratedScripts } from "@/lib/types";
import type {
  ContentData,
  ContentDraftState,
  ContentPlatformKey,
  ContentStyleKey,
  DouyinScene,
  DouyinScriptContent,
  LiveScriptContent,
  ScriptVersion,
  XiaohongshuScriptContent,
} from "@/lib/types/content";

const PLATFORM_LABEL: Record<ContentPlatformKey, string> = {
  douyin: "抖音",
  xiaohongshu: "小红书",
  live: "直播",
};

const STYLE_LABEL: Record<ContentStyleKey, string> = {
  professional: "专业型",
  seeding: "种草型",
  drama: "剧情型",
};

export function contentPlatformLabel(key: ContentPlatformKey): string {
  return PLATFORM_LABEL[key];
}

export function contentStyleLabel(key: ContentStyleKey): string {
  return STYLE_LABEL[key];
}

export function ctxPlatformToContentKey(
  platform?: string
): ContentPlatformKey {
  if (platform === "xiaohongshu" || platform === "live" || platform === "douyin") {
    return platform;
  }
  return "douyin";
}

export function contentConfidenceLevel(
  score: number | null
): "high" | "medium" | "low" {
  if (score === null) return "medium";
  if (score >= 85) return "high";
  if (score >= 60) return "medium";
  return "low";
}

export function contentConfidenceLabel(level: "high" | "medium" | "low"): string {
  if (level === "high") return "高匹配度";
  if (level === "medium") return "中匹配度";
  return "建议人工调整";
}

export function contentConfidenceColor(level: "high" | "medium" | "low"): string {
  if (level === "high") return "bg-emerald-100 text-emerald-800";
  if (level === "medium") return "bg-amber-100 text-amber-800";
  return "bg-orange-100 text-orange-800";
}

export function estimateSpeechSeconds(text: string): number {
  if (!text.trim()) return 0;
  const chars = text.replace(/\s/g, "").length;
  return Math.round((chars / 4.5) * 10) / 10;
}

export interface NormalizedDouyinScene extends DouyinScene {
  camera: string;
  scene_setting: string;
  narrative: string;
  voice_type: string;
  dialogue: string;
  sfx: string;
  on_screen_text: string;
}

/** 将旧版 visual/audio 迁移为细化分镜字段 */
export function normalizeDouyinScene(scene: DouyinScene): NormalizedDouyinScene {
  const hasDetailed =
    !!scene.camera || !!scene.scene_setting || !!scene.narrative;

  if (hasDetailed) {
    return {
      ...scene,
      camera: scene.camera ?? "",
      scene_setting: scene.scene_setting ?? "",
      narrative: scene.narrative ?? "",
      voice_type: scene.voice_type ?? "",
      dialogue: scene.dialogue ?? "",
      sfx: scene.sfx ?? "",
      on_screen_text: scene.on_screen_text ?? "",
    };
  }

  return {
    ...scene,
    camera: scene.camera ?? "中景跟拍",
    scene_setting: scene.scene_setting ?? "",
    narrative: scene.narrative ?? "",
    voice_type: scene.voice_type ?? (scene.audio ? "画外音" : ""),
    dialogue: scene.dialogue ?? scene.audio ?? "",
    sfx: scene.sfx ?? "",
    on_screen_text: scene.on_screen_text ?? "",
  };
}

export function sceneToLegacyVisual(scene: DouyinScene): string {
  const s = normalizeDouyinScene(scene);
  return [
    s.camera && `【镜头】${s.camera}`,
    s.scene_setting && `【场景】${s.scene_setting}`,
    s.narrative && `【叙事】${s.narrative}`,
    s.on_screen_text && `【花字】${s.on_screen_text}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function sceneToLegacyCopy(scene: DouyinScene): string {
  const s = normalizeDouyinScene(scene);
  const parts: string[] = [];
  if (s.voice_type) parts.push(`(${s.voice_type})`);
  if (s.dialogue) parts.push(s.dialogue);
  if (s.sfx) parts.push(`[音效：${s.sfx}]`);
  return parts.join(" ");
}

export function initContentDraft(data: ContentData): ContentDraftState {
  const platformVersions = data.versions.filter((v) => v.platform === data.platform);
  const recommended =
    platformVersions.find((v) => v.is_recommended) ??
    platformVersions.sort((a, b) => b.confidence - a.confidence)[0];
  return {
    selected_version_id: recommended?.version_id ?? platformVersions[0]?.version_id ?? "",
  };
}

function isDouyinContent(content: ScriptVersion["content"]): content is DouyinScriptContent {
  return "scenes" in content && Array.isArray((content as DouyinScriptContent).scenes);
}

function isXhsContent(content: ScriptVersion["content"]): content is XiaohongshuScriptContent {
  return "body" in content && !("scenes" in content) && !("segments" in content);
}

function isLiveContent(content: ScriptVersion["content"]): content is LiveScriptContent {
  return "segments" in content;
}

function mapDouyinToLegacy(content: DouyinScriptContent): GeneratedScripts["douyin_script"] {
  return {
    title: content.title,
    duration: `${content.duration_seconds}s`,
    scenes: content.scenes.map((s) => ({
      time: s.time_range,
      visual: sceneToLegacyVisual(s),
      copy: sceneToLegacyCopy(s),
    })),
    compliance_label: content.legal_notice,
    ai_label: content.ai_tag,
  };
}

function mapXhsToLegacy(content: XiaohongshuScriptContent): string {
  const tags = content.hashtags.join(" ");
  return `标题：${content.title}\n\n${content.body}\n\n${tags}\n\n【合规标注】${content.legal_notice}\n【AI辅助生成】${content.ai_tag}`;
}

function mapLiveToLegacy(content: LiveScriptContent): GeneratedScripts["live_script"] {
  return {
    duration: `${Math.round(content.duration_seconds / 60)}min`,
    segments: content.segments.map((s) => ({
      time: s.time_range,
      content: s.content,
      interaction: s.interaction,
    })),
    compliance_label: content.legal_notice,
    ai_label: content.ai_tag,
  };
}

function pickBestVersion(
  versions: ScriptVersion[],
  platform: ContentPlatformKey,
  preferredId?: string
): ScriptVersion | undefined {
  const pool = versions.filter((v) => v.platform === platform);
  if (preferredId) {
    const hit = pool.find((v) => v.version_id === preferredId);
    if (hit) return hit;
  }
  return (
    pool.find((v) => v.is_recommended) ??
    pool.sort((a, b) => b.confidence - a.confidence)[0]
  );
}

export function mapContentToLegacy(
  data: ContentData,
  draft: ContentDraftState
): Pick<GeneratedScripts, "xiaohongshu_copy" | "douyin_script" | "live_script"> & {
  content_tags: string[];
} {
  const activePlatform = data.platform;
  const active = pickBestVersion(data.versions, activePlatform, draft.selected_version_id);
  const xhs = pickBestVersion(data.versions, "xiaohongshu");
  const douyin = pickBestVersion(data.versions, "douyin");
  const live = pickBestVersion(data.versions, "live");

  const douyinSource =
    activePlatform === "douyin" && active && isDouyinContent(active.content)
      ? active
      : douyin;
  const xhsSource =
    activePlatform === "xiaohongshu" && active && isXhsContent(active.content)
      ? active
      : xhs;
  const liveSource =
    activePlatform === "live" && active && isLiveContent(active.content) ? active : live;

  const content_tags = [
    active?.tags.hook_style,
    active?.tags.intensity ? `${active.tags.intensity}转化` : undefined,
    ...data.upstream_tags.slice(0, 3),
  ].filter((t): t is string => !!t);

  return {
    xiaohongshu_copy:
      xhsSource && isXhsContent(xhsSource.content)
        ? mapXhsToLegacy(xhsSource.content)
        : undefined,
    douyin_script:
      douyinSource && isDouyinContent(douyinSource.content)
        ? mapDouyinToLegacy(douyinSource.content)
        : undefined,
    live_script:
      liveSource && isLiveContent(liveSource.content)
        ? mapLiveToLegacy(liveSource.content)
        : undefined,
    content_tags,
  };
}

export function getVersionsForPlatform(
  data: ContentData,
  platform: ContentPlatformKey
): ScriptVersion[] {
  return data.versions
    .filter((v) => v.platform === platform)
    .sort((a, b) => b.confidence - a.confidence);
}

export function buildUpstreamTags(ctx: {
  insight_confirmed?: import("@/lib/types/insight").InsightConfirmedPayload;
  insight_data?: import("@/lib/types/insight").InsightData;
  nutrition_draft?: { selected_selling_point_ids: string[] };
}): string[] {
  const tags: string[] = [];
  if (ctx.insight_confirmed?.confirmed_audience_name) {
    tags.push(ctx.insight_confirmed.confirmed_audience_name);
  }
  ctx.insight_confirmed?.confirmed_pain_point_ids?.slice(0, 2).forEach((id) => {
    const pain = ctx.insight_data?.pain_points.find((p) => p.id === id);
    tags.push(pain?.text ?? id);
  });
  ctx.nutrition_draft?.selected_selling_point_ids
    .slice(0, 1)
    .forEach((id) => tags.push(`#${id}`));
  return tags;
}
