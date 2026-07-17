import {
  buildUpstreamForContent,
  resolveContentDarrenStyle,
  resolveContentLegalNotice,
  resolveContentPlatform,
} from "@/lib/content/upstream-for-content";
import { runContentScoringEngine } from "@/lib/content/scoring-engine";
import type { WorkflowContext } from "@/lib/types";
import type { ContentData, ContentSemanticDraft } from "@/lib/types/content";

/** 语义脚本 + 上游上下文 + 计分引擎 → 完整 ContentData */
export function finalizeContentFromSemantic(
  semantic: ContentSemanticDraft,
  ctx: WorkflowContext,
  seedBaseline?: ContentData
): ContentData {
  const platform = resolveContentPlatform(ctx);
  const darren_style = resolveContentDarrenStyle(ctx);
  const upstream = buildUpstreamForContent(ctx);

  const scored = runContentScoringEngine({
    semantic,
    upstream,
    platform,
    darren_style,
  });

  return {
    platform,
    darren_style,
    confidence_overall: scored.confidence_overall,
    versions: scored.versions,
    tags_summary: scored.tags_summary,
    legal_notice:
      semantic.legal_notice ??
      resolveContentLegalNotice(ctx, seedBaseline?.legal_notice),
    upstream_tags: upstream.upstream_tags,
    generated_at: new Date().toISOString(),
    alternative_platforms_preview:
      semantic.alternative_platforms_preview ?? seedBaseline?.alternative_platforms_preview,
    scoring_trace: scored.scoring_trace,
  };
}
