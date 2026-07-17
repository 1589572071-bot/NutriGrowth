import strategyTemplates from "@/mock/agent-db/darren/strategy-templates.json";
import type { WorkflowContext } from "@/lib/types";
import type { DarrenSemanticDraft } from "@/lib/types/darren";

type ProductStrategy = (typeof strategyTemplates)[keyof typeof strategyTemplates];

export function buildDarrenSemanticDraft(ctx: WorkflowContext): DarrenSemanticDraft {
  const tpl = (strategyTemplates as Record<string, ProductStrategy>)[ctx.product_id];
  if (!tpl) {
    return {
      strategy_applied: "基于上游 content_tags 的默认腰部达人策略",
      strategy_personas: [
        {
          kol_id: "tpl_kol_01",
          kol_name: "垂类种草达人",
          reasoning_trace: "承接 upstream 内容标签进行场景化转化",
        },
      ],
      tags_summary: ctx.content_tags?.slice(0, 3) ?? ["种草"],
    };
  }
  return {
    ...tpl,
    brief_id: `brief-${ctx.product_id}-${Date.now()}`,
    runtime_meta: { baseline_version: "2026_V1" },
  };
}
