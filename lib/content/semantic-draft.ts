import { getAgentDbContent } from "@/lib/agent-db";
import type { WorkflowContext } from "@/lib/types";
import type { ContentData, ContentSemanticDraft } from "@/lib/types/content";

/** 从 ContentData 种子剥离计分字段，供 Mock / LLM 语义层使用 */
export function semanticFromContentSeed(seed: ContentData): ContentSemanticDraft {
  const { confidence_overall: _o, scoring_trace: _t, generated_at: _g, ...rest } = seed;
  return {
    ...rest,
    versions: seed.versions.map(({ confidence: _c, ...v }) => v),
  };
}

/** Mock 演示：从 agent-db 种子生成语义草稿 */
export function buildContentSemanticDraft(ctx: WorkflowContext): ContentSemanticDraft {
  const seed = getAgentDbContent(ctx.product_id);
  const draft = semanticFromContentSeed(seed);
  if (ctx.darren_style) {
    draft.darren_style = ctx.darren_style as ContentSemanticDraft["darren_style"];
  }
  return draft;
}
