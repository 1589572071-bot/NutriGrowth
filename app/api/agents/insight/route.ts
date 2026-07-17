import { runProductionInsight } from "@/lib/agents/production/insight-handler";
import { LlmNotConfiguredError } from "@/lib/llm/errors";
import type { WorkflowContext } from "@/lib/types";
import { NextResponse } from "next/server";

/** POST /api/agents/insight — LLM 语义层 + 规则计分引擎 */
export async function POST(req: Request) {
  try {
    const ctx = (await req.json()) as WorkflowContext;
    const result = await runProductionInsight(ctx);
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof LlmNotConfiguredError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 503 });
    }
    const message = e instanceof Error ? e.message : "Insight Agent 执行失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
