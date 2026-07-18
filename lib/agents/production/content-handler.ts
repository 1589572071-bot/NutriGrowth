import { getAgentDbContent, sliceAgentDbForPrompt } from "@/lib/agent-db";
import { finalizeContentFromSemantic } from "@/lib/content/finalize-content";
import { hydrateContentContextFromMockDb } from "@/lib/content/hydrate-context";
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
  // Path 2 Brief 旧快照可能缺 insight_confirmed；用 Mock DB 补齐后再过门禁
  const hydrated = hydrateContentContextFromMockDb(ctx);
  const dbSlice = sliceAgentDbForPrompt("content", hydrated.product_id);
  const assembly = buildContentAssemblyInput(hydrated, {
    content_seed: dbSlice.content_seed,
    content_assets: (dbSlice.content_assets as unknown[]) ?? [],
  });

  const prompt = assembleAgentPrompt("content", {
    product_id: hydrated.product_id,
    platform: hydrated.platform,
    content_assembly: assembly,
  });

  const seed = getAgentDbContent(hydrated.product_id);
  const semantic = await completeJson<ContentSemanticDraft>({
    system: prompt.system,
    user: prompt.user,
  });

  const data = finalizeContentFromSemantic(semantic, hydrated, seed);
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
