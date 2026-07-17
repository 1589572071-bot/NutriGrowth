import { runProductionNutritionCompliance } from "@/lib/agents/production/nutrition-compliance-handler";
import { NutritionComplianceInputError } from "@/lib/nutrition/compliance-input";
import { LlmNotConfiguredError } from "@/lib/llm/errors";
import type { WorkflowContext } from "@/lib/types";
import { NextResponse } from "next/server";

/** POST /api/agents/nutrition-compliance — LLM hits + 合规计分引擎 */
export async function POST(req: Request) {
  try {
    const ctx = (await req.json()) as WorkflowContext;
    const result = await runProductionNutritionCompliance(ctx);
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof LlmNotConfiguredError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 503 });
    }
    if (e instanceof NutritionComplianceInputError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 400 });
    }
    const message = e instanceof Error ? e.message : "Nutrition Compliance 执行失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
