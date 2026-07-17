import {
  getAgentDbAudienceVideoReactions,
  getAgentDbKolScriptAttribution,
} from "@/lib/agent-db";
import type { ReviewOutput } from "@/lib/types";

/** 基于 agent-db 归因数据生成复盘结果（Mock 确定性引擎，对应 review prompt 输出 schema） */
export function runReviewAttributionEngine(productId: string): ReviewOutput {
  const scripts = getAgentDbKolScriptAttribution(productId);
  const audience = getAgentDbAudienceVideoReactions(productId);
  const best = scripts.kol_scripts.find((k) => k.rank === 1)!;
  const others = scripts.kol_scripts.filter((k) => k.rank !== 1);

  const kol_script_attribution = {
    best_kol: scripts.attribution_summary.best_kol,
    primary_driver: scripts.attribution_summary.primary_driver,
    comparison: scripts.kol_scripts.map((k) => ({
      kol_name: k.kol_name,
      rank: k.rank,
      attributed_gmv: k.attributed_gmv,
      conversion_rate: k.conversion_rate,
      hook_type: k.script_profile.hook_type,
      narrative_logic: k.script_profile.narrative_logic,
      cut_pace: k.script_profile.cut_pace,
      gap_or_win: k.winning_factors?.join("；") ?? k.gap_vs_best ?? "",
    })),
    winning_factors: best.winning_factors ?? [],
    darren_selection_hints: scripts.attribution_summary.darren_selection_hints,
    content_generation_bias: scripts.attribution_summary.content_generation_bias,
  };

  const audience_reaction_attribution = {
    segments: audience.segments.map((s) => ({
      segment: s.segment_label,
      completion: s.video_completion,
      conversion: s.conversion_rate,
      best_hook: s.best_responding_hook,
      drop_off: s.drop_off_segment,
      insight_iteration_hints: s.insight_iteration_hints,
    })),
    cross_segment_summary: audience.cross_segment_summary,
    insight_patches: audience.segments.flatMap((s) => s.insight_iteration_hints),
  };

  const cross_link_actions = [
    ...scripts.attribution_summary.darren_selection_hints.map((action) => ({
      target: "darren" as const,
      action,
    })),
    ...scripts.attribution_summary.content_generation_bias.map((action) => ({
      target: "content" as const,
      action,
    })),
    ...audience.segments.flatMap((s) =>
      s.insight_iteration_hints.map((action) => ({
        target: "insight" as const,
        action,
      }))
    ),
  ];

  const top_performers = [
    `Top 达人 ${best.kol_name}：${best.script_profile.narrative_logic}（${best.script_profile.cut_pace}）`,
    ...(best.winning_factors?.slice(0, 2) ?? []),
  ];

  const optimization_suggestions = [
    ...scripts.attribution_summary.content_generation_bias,
    ...audience.cross_segment_summary.slice(0, 1),
  ];

  const problem_diagnosis: Record<string, string[]> = {
    达人剧本差异: others.map(
      (k) =>
        `${k.kol_name}：${k.script_profile.hook_type}（${k.script_profile.hook_sec}s）· ${k.gap_vs_best ?? "完播/转化低于 Top1"}`
    ),
    人群反应分化: audience.segments.map(
      (s) => `${s.segment_label}：${s.reaction_insight}（流失段 ${s.drop_off_segment}）`
    ),
  };

  const asset_tags = [
    `#${best.script_profile.hook_type.replace(/\s/g, "")}`,
    `#切镜${best.script_profile.cut_pace.includes("快") ? "快切" : "中切"}`,
    "#分人群钩子",
  ];

  return {
    top_performers,
    optimization_suggestions,
    problem_diagnosis,
    asset_tags,
    kol_script_attribution,
    audience_reaction_attribution,
    cross_link_actions,
  };
}
