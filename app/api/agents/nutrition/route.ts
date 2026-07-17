import { runProductionNutrition } from "@/lib/agents/production/nutrition-handler";
import { NutritionAgentInputError } from "@/lib/nutrition/pain-solution-engine";
import { LlmNotConfiguredError } from "@/lib/llm/errors";
import type { WorkflowContext } from "@/lib/types";
import { NextResponse } from "next/server";

/** POST /api/agents/nutrition — LLM 语义层 + pain-solution 规则引擎 */
export async function POST(req: Request) {
  try {
    const ctx = (await req.json()) as WorkflowContext;
    const result = await runProductionNutrition(ctx);
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof LlmNotConfiguredError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 503 });
    }
    if (e instanceof NutritionAgentInputError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 400 });
    }
    const message = e instanceof Error ? e.message : "Nutrition Agent 执行失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
