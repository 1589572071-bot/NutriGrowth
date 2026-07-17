import {
  getDefaultExecutionMode,
  getLlmModelName,
  getLlmProviderName,
  isServerLlmConfigured,
} from "@/lib/config/agent-execution";
import { NextResponse } from "next/server";

/** GET /api/agents/status — 客户端探测生产链路是否可用（不暴露 Key） */
export async function GET() {
  const llmConfigured = isServerLlmConfigured();
  const defaultMode = getDefaultExecutionMode();

  return NextResponse.json({
    llm_configured: llmConfigured,
    default_mode: defaultMode,
    /** 手动单步固定走生产链路；未配置 Key 时 API 会返回 503 */
    effective_manual_mode: "production" as const,
    model: llmConfigured ? getLlmModelName() : null,
    provider: getLlmProviderName(),
  });
}
