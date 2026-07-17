import { getAgentDbNutrition } from "@/lib/agent-db";
import { initNutritionDraft, mapNutritionToLegacy } from "@/lib/nutrition/utils";
import {
  finalizeNutritionFromSemantic,
  NutritionAgentInputError,
} from "@/lib/nutrition/pain-solution-engine";
import { buildUpstreamFromAgent1 } from "@/lib/nutrition/upstream-from-agent1";
import { assembleAgentPrompt } from "@/lib/prompts";
import { completeJson } from "@/lib/llm/client";
import type { NutritionOutput, WorkflowContext } from "@/lib/types";
import type { NutritionSemanticDraft } from "@/lib/types/nutrition";

export async function runProductionNutrition(ctx: WorkflowContext): Promise<NutritionOutput> {
  const upstream = buildUpstreamFromAgent1(ctx);
  if (!upstream.confirmed_pain_points.length) {
    throw new NutritionAgentInputError();
  }

  const prompt = assembleAgentPrompt("nutrition", {
    product_id: ctx.product_id,
    product_name: ctx.product_name,
    category: ctx.category,
    upstream_from_agent1: upstream,
    copilot_request: {},
  });

  const semantic = await completeJson<NutritionSemanticDraft>({
    system: prompt.system,
    user: prompt.user,
  });

  const baseSeed = getAgentDbNutrition(ctx.product_id);
  const data = finalizeNutritionFromSemantic(ctx, semantic, baseSeed);
  const draft = initNutritionDraft(data);
  return { ...mapNutritionToLegacy(data, draft), data };
}
