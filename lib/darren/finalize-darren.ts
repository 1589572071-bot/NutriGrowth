import type {
  DarrenBriefStructured,
  DarrenData,
  DarrenScoringTrace,
  DarrenSemanticDraft,
  RecommendedInfluencer,
} from "@/lib/types/darren";
import type { WorkflowContext } from "@/lib/types";
import {
  buildDarrenBrief,
  runDarrenMatchEngine,
  type MatchEngineInput,
} from "@/lib/darren/match-engine";

const W = { persona: 0.4, content: 0.35, roi: 0.25 };

export function formatBriefFromStructured(
  structured: DarrenBriefStructured,
  ctx: WorkflowContext,
  primary?: RecommendedInfluencer,
  platform?: string
): string {
  const dirs = structured.content_directions.map((d) => `- ${d}`).join("\n");
  const redlines = structured.script_guidelines.compliance_redlines
    .map((r) => `- ${r}`)
    .join("\n");

  return `【合作 Brief · ${structured.title}】
（确认初选后将同步至达人创作台）

核心卖点（合规）：${structured.core_selling_point}
合作平台：${platform ?? "—"}
主推达人：${primary?.kol_name ?? "待选定"}

内容方向：
${dirs}

脚本刚性要求：
- 黄金开头：${structured.script_guidelines.hook_seconds}
- 科学翻译：${structured.script_guidelines.scientific_explain}

严禁口播触及：
${redlines}

产品：${ctx.product_name} · ${ctx.category ?? ""}

【AI 辅助生成 · 内部协同 Brief】`;
}

function buildScoringTrace(data: DarrenData, scanned: number): DarrenScoringTrace {
  return {
    weights: W,
    candidates_scanned: scanned,
    candidates_filtered: data.filtered_candidates,
    match_scores: data.recommended_influencers.map((k) => ({
      kol_id: k.kol_id,
      kol_name: k.kol_name,
      persona_fit: k.match_scores.persona_fit,
      content_fit: k.match_scores.content_fit,
      roi_predict: k.match_scores.roi_predict,
      composite_score: k.match_scores.composite_score,
      tier_label: k.match_scores.tier_label,
      factors: k.reasoning_trace ? [k.reasoning_trace] : [],
    })),
  };
}

/** 语义策略 + KOL Match Engine → 完整 DarrenData */
export function finalizeDarrenFromSemantic(
  semantic: DarrenSemanticDraft,
  input: MatchEngineInput
): DarrenData {
  const engineData = runDarrenMatchEngine(input);
  const platform = engineData.tags_summary.platform;

  const enrichedRecommended = engineData.recommended_influencers.map((kol, i) => {
    const personaHint = semantic.strategy_personas?.[i];
    if (!personaHint) return kol;
    return {
      ...kol,
      reasoning_trace: personaHint.reasoning_trace || kol.reasoning_trace,
    };
  });

  const briefStructured = semantic.brief_structured;
  const brief =
    briefStructured != null
      ? formatBriefFromStructured(
          briefStructured,
          input.ctx,
          enrichedRecommended[0],
          platform
        )
      : engineData.brief;

  const tagList = semantic.tags_summary ?? [];
  const briefId =
    semantic.brief_id ??
    `brief-${input.ctx.product_id}-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`;

  const data: DarrenData = {
    ...engineData,
    strategy_applied: semantic.strategy_applied ?? engineData.strategy_applied,
    recommended_influencers: enrichedRecommended,
    brief,
    brief_id: briefId,
    brief_structured: briefStructured,
    tags_summary: {
      ...engineData.tags_summary,
      platform,
    },
    scoring_trace: buildScoringTrace(
      { ...engineData, recommended_influencers: enrichedRecommended },
      semantic.runtime_meta?.pool_size_processed ?? engineData.total_candidates_scanned
    ),
  };

  return data;
}

export { W as DARREN_MATCH_WEIGHTS };
