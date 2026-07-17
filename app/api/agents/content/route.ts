/** POST /api/agents/content — LLM 脚本语义 + Content 计分引擎 */
import { runProductionContent } from "@/lib/agents/production/content-handler";
import { ContentAgentInputError } from "@/lib/content/upstream-for-content";
import { LlmNotConfiguredError } from "@/lib/llm/errors";
import type { WorkflowContext } from "@/lib/types";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const ctx = (await request.json()) as WorkflowContext;
    const result = await runProductionContent(ctx);
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof LlmNotConfiguredError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 503 });
    }
    if (e instanceof ContentAgentInputError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 400 });
    }
    const msg = e instanceof Error ? e.message : "内容创意生成失败";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
