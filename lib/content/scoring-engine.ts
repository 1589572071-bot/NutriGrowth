/**
 * Agent 4 内容创意 · 规则计分引擎
 */
import type { UpstreamForContent } from "@/lib/content/upstream-for-content";
import type {
  ContentPlatformKey,
  ContentScoringTrace,
  ContentSemanticDraft,
  ContentSemanticVersion,
  ContentStyleKey,
  ContentTagsSummary,
  DouyinScriptContent,
  LiveScriptContent,
  ScriptContent,
  ScriptVersion,
  XiaohongshuScriptContent,
} from "@/lib/types/content";

function clamp(n: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, Math.round(n)));
}

function extractText(content: ScriptContent): string {
  if ("scenes" in content) {
    const c = content as DouyinScriptContent;
    return [
      c.title,
      ...c.scenes.map(
        (s) =>
          [s.narrative, s.dialogue, s.on_screen_text, s.scene_setting].filter(Boolean).join(" ")
      ),
    ].join(" ");
  }
  if ("body" in content && !("segments" in content)) {
    const c = content as XiaohongshuScriptContent;
    return [c.title, c.body, ...(c.hashtags ?? [])].join(" ");
  }
  const c = content as LiveScriptContent;
  return [c.title, ...c.segments.map((s) => [s.content, s.interaction].filter(Boolean).join(" "))].join(
    " "
  );
}

function upstreamCoverageBonus(text: string, upstream: UpstreamForContent): { bonus: number; note: string } {
  let hits = 0;
  for (const tag of upstream.upstream_tags) {
    const needle = tag.replace(/^#/, "").slice(0, Math.min(6, tag.length));
    if (needle.length >= 2 && text.includes(needle)) hits += 1;
  }
  for (const m of upstream.pain_solution_mapping) {
    const sp = m.translated_selling_point.slice(0, 8);
    if (sp.length >= 4 && text.includes(sp)) hits += 1;
  }
  return { bonus: Math.min(18, hits * 4), note: `upstream_hits=${hits}` };
}

function scoreDouyinContent(content: DouyinScriptContent): { bonus: number; note: string } {
  let bonus = 0;
  const scenes = content.scenes ?? [];
  if (scenes.length >= 3) bonus += 10;
  if (scenes.length >= 5) bonus += 4;
  const first = scenes[0];
  if (first?.dialogue && first.dialogue.length >= 12) bonus += 12;
  if (first?.on_screen_text) bonus += 4;
  if (content.legal_notice) bonus += 5;
  if (content.duration_seconds >= 15 && content.duration_seconds <= 60) bonus += 3;
  return { bonus, note: `scenes=${scenes.length}` };
}

function scoreXhsContent(content: XiaohongshuScriptContent): { bonus: number; note: string } {
  let bonus = 0;
  if (content.title.length >= 10) bonus += 8;
  if (content.body.length >= 120) bonus += 12;
  if ((content.hashtags?.length ?? 0) >= 2) bonus += 5;
  if (content.legal_notice) bonus += 5;
  return { bonus, note: `body_len=${content.body.length}` };
}

function scoreLiveContent(content: LiveScriptContent): { bonus: number; note: string } {
  let bonus = 0;
  const segs = content.segments ?? [];
  if (segs.length >= 3) bonus += 10;
  if (segs.some((s) => s.interaction)) bonus += 8;
  if (content.legal_notice) bonus += 5;
  return { bonus, note: `segments=${segs.length}` };
}

function scoreVersion(
  version: ContentSemanticVersion,
  upstream: UpstreamForContent
): { confidence: number; factors: ContentScoringTrace["version_scores"][0]["factors"] } {
  const factors: ContentScoringTrace["version_scores"][0]["factors"] = [];
  let score = 52;

  const text = extractText(version.content);
  const coverage = upstreamCoverageBonus(text, upstream);
  score += coverage.bonus;
  factors.push({ rule: "upstream_coverage", value: coverage.bonus, note: coverage.note });

  if ("scenes" in version.content) {
    const platformBonus = scoreDouyinContent(version.content as DouyinScriptContent);
    score += platformBonus.bonus;
    factors.push({ rule: "douyin_structure", value: platformBonus.bonus, note: platformBonus.note });
  } else if ("body" in version.content && !("segments" in version.content)) {
    const platformBonus = scoreXhsContent(version.content as XiaohongshuScriptContent);
    score += platformBonus.bonus;
    factors.push({ rule: "xhs_structure", value: platformBonus.bonus, note: platformBonus.note });
  } else if ("segments" in version.content) {
    const platformBonus = scoreLiveContent(version.content as LiveScriptContent);
    score += platformBonus.bonus;
    factors.push({ rule: "live_structure", value: platformBonus.bonus, note: platformBonus.note });
  }

  if (version.tags?.hook_style) {
    score += 5;
    factors.push({ rule: "hook_style_tag", value: 5 });
  }
  if (version.tags?.related_pain?.length) {
    score += 4;
    factors.push({ rule: "pain_ref", value: 4 });
  }

  return { confidence: clamp(score), factors };
}

function buildTagsSummary(
  versions: ScriptVersion[],
  platform: ContentPlatformKey,
  darrenStyle: ContentStyleKey
): ContentTagsSummary {
  const hookStyles = versions
    .map((v) => v.tags?.hook_style)
    .filter(Boolean)
    .map(String);
  const platformLabel =
    platform === "douyin" ? "抖音" : platform === "xiaohongshu" ? "小红书" : "直播";

  return {
    platform: platformLabel,
    styles_generated: hookStyles.length ? hookStyles : [darrenStyle],
    total_versions: versions.length,
    template_matches: versions.filter((v) => v.tags?.template_source).length,
  };
}

export interface ContentScoringInput {
  semantic: ContentSemanticDraft;
  upstream: UpstreamForContent;
  platform: ContentPlatformKey;
  darren_style: ContentStyleKey;
}

export function runContentScoringEngine(input: ContentScoringInput): {
  versions: ScriptVersion[];
  confidence_overall: number;
  tags_summary: ContentTagsSummary;
  scoring_trace: ContentScoringTrace;
} {
  const { semantic, upstream, platform, darren_style } = input;
  let pool = semantic.versions.filter((v) => v.platform === platform);
  if (!pool.length) {
    pool = semantic.versions.map((v) => ({ ...v, platform }));
  }

  const versionScores = pool.map((v) => {
    const { confidence, factors } = scoreVersion(v, upstream);
    return {
      version: { ...v, confidence, platform: v.platform ?? platform } as ScriptVersion,
      trace: { version_id: v.version_id, version_name: v.version_name, confidence, factors },
    };
  });

  versionScores.sort((a, b) => b.trace.confidence - a.trace.confidence);
  const versions = versionScores.map((vs, i) => ({
    ...vs.version,
    is_recommended: semantic.versions.some((s) => s.version_id === vs.version.version_id && s.is_recommended)
      ? vs.version.is_recommended
      : i === 0,
  }));

  const avg =
    versions.length > 0
      ? versions.reduce((s, v) => s + v.confidence, 0) / versions.length
      : 0;
  const recommended = versions.find((v) => v.is_recommended);
  const confidence_overall = clamp(recommended ? recommended.confidence * 0.6 + avg * 0.4 : avg);

  const overall_factors = [
    { rule: "recommended_weight", value: recommended?.confidence ?? 0 },
    { rule: "average_versions", value: clamp(avg) },
    { rule: "version_count", value: versions.length, note: `count=${versions.length}` },
  ];

  return {
    versions,
    confidence_overall,
    tags_summary:
      semantic.tags_summary && semantic.tags_summary.platform
        ? (semantic.tags_summary as ContentTagsSummary)
        : buildTagsSummary(versions, platform, darren_style),
    scoring_trace: {
      platform,
      darren_style,
      version_scores: versionScores.map((vs) => vs.trace),
      overall_factors,
    },
  };
}
