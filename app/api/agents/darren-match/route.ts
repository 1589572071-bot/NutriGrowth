/** POST /api/agents/darren-match — LLM 策略 + KOL Match Engine */
import { runProductionDarrenMatch } from "@/lib/agents/production/darren-handler";
import { DarrenAgentInputError } from "@/lib/darren/upstream-for-darren";
import { LlmNotConfiguredError } from "@/lib/llm/errors";
import type { WorkflowContext } from "@/lib/types";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const ctx = (await request.json()) as WorkflowContext;
    const result = await runProductionDarrenMatch(ctx);
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof LlmNotConfiguredError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 503 });
    }
    if (e instanceof DarrenAgentInputError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 400 });
    }
    const msg = e instanceof Error ? e.message : "达人匹配失败";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
