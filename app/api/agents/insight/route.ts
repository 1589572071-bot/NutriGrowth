/**
 * POST /api/agents/insight
 * Request: WorkflowContext
 * Response: InsightOutput
 * @see lib/types/index.ts
 */
import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Not Implemented", message: "后端 Agent 逻辑待接入，当前请使用 Mock 模式" },
    { status: 501 }
  );
}
