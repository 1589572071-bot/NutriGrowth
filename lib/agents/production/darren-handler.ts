import { getAgentDbDarrenAssets, sliceAgentDbForPrompt } from "@/lib/agent-db";
import { finalizeDarrenFromSemantic } from "@/lib/darren/finalize-darren";
import { buildDarrenSemanticDraft } from "@/lib/darren/semantic-draft";
import {
  buildDarrenAssemblyInput,
  DarrenAgentInputError,
} from "@/lib/darren/upstream-for-darren";
import { initDarrenDraft, mapDarrenToLegacy } from "@/lib/darren/utils";
import { assembleAgentPrompt } from "@/lib/prompts";
import { completeJson } from "@/lib/llm/client";
import { DEFAULT_DARREN_FILTER } from "@/lib/types/darren";
import type { DarrenMatchOutput, WorkflowContext } from "@/lib/types";
import type { DarrenSemanticDraft } from "@/lib/types/darren";

export async function runProductionDarrenMatch(ctx: WorkflowContext): Promise<DarrenMatchOutput> {
  const darrenAssets = getAgentDbDarrenAssets();
  const dbSlice = sliceAgentDbForPrompt("darren", ctx.product_id);
  const assembly = buildDarrenAssemblyInput(
    ctx,
    darrenAssets,
    (dbSlice.roi_history as unknown[]) ?? []
  );

  const prompt = assembleAgentPrompt("darren", {
    product_id: ctx.product_id,
    platform: ctx.platform,
    darren_assembly: assembly,
  });

  const semantic = await completeJson<DarrenSemanticDraft>({
    system: prompt.system,
    user: prompt.user,
  });

  semantic.runtime_meta = {
    ...semantic.runtime_meta,
    pool_size_processed: assembly.external_pool_meta.pool_size,
    baseline_version: semantic.runtime_meta?.baseline_version ?? "2026_V1",
  };

  const data = finalizeDarrenFromSemantic(semantic, {
    ctx,
    baseline: darrenAssets.baseline,
    historical: darrenAssets.historical,
    external: darrenAssets.external,
    brandGate: darrenAssets.brandGate,
    filter: { ...DEFAULT_DARREN_FILTER },
  });

  const draft = initDarrenDraft(data);
  return { ...mapDarrenToLegacy(data, draft), data };
}

export { DarrenAgentInputError };
