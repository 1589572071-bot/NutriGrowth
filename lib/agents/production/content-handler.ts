import { getAgentDbContent, sliceAgentDbForPrompt } from "@/lib/agent-db";
import { finalizeContentFromSemantic } from "@/lib/content/finalize-content";
import {
  buildContentAssemblyInput,
  ContentAgentInputError,
} from "@/lib/content/upstream-for-content";
import { initContentDraft, mapContentToLegacy } from "@/lib/content/utils";
import { assembleAgentPrompt } from "@/lib/prompts";
import { completeJson } from "@/lib/llm/client";
import type { ContentOutput, WorkflowContext } from "@/lib/types";
import type { ContentSemanticDraft } from "@/lib/types/content";

export async function runProductionContent(ctx: WorkflowContext): Promise<ContentOutput> {
  const dbSlice = sliceAgentDbForPrompt("content", ctx.product_id);
  const assembly = buildContentAssemblyInput(ctx, {
    content_seed: dbSlice.content_seed,
    content_assets: (dbSlice.content_assets as unknown[]) ?? [],
  });

  const prompt = assembleAgentPrompt("content", {
    product_id: ctx.product_id,
    platform: ctx.platform,
    content_assembly: assembly,
  });

  const seed = getAgentDbContent(ctx.product_id);
  const semantic = await completeJson<ContentSemanticDraft>({
    system: prompt.system,
    user: prompt.user,
  });

  const data = finalizeContentFromSemantic(semantic, ctx, seed);
  const draft = initContentDraft(data);
  const legacy = mapContentToLegacy(data, draft);
  return {
    xiaohongshu_copy: legacy.xiaohongshu_copy ?? "",
    douyin_script: legacy.douyin_script!,
    live_script: legacy.live_script!,
    content_tags: legacy.content_tags,
    data,
  };
}

export { ContentAgentInputError };
