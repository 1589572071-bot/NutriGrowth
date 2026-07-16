import type { AgentService } from "@/lib/services/agent-service";
import type {
  CampaignData,
  ComplianceReport,
  ContentOutput,
  DarrenMatchOutput,
  InsightOutput,
  NutritionOutput,
  ReviewOutput,
  WorkflowContext,
} from "@/lib/types";

/**
 * 后端 API 接入空壳。
 * 后续实现时填充各 route，UI 无需改动。
 * 期望类型见 lib/types/index.ts
 */
async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new Error(`API ${path} failed: ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export class ApiAgentService implements AgentService {
  runInsight(ctx: WorkflowContext) {
    return post<InsightOutput>("/api/agents/insight", ctx);
  }

  runNutrition(ctx: WorkflowContext) {
    return post<NutritionOutput>("/api/agents/nutrition", ctx);
  }

  runCompliance(text: string, ctx: WorkflowContext) {
    return post<ComplianceReport>("/api/agents/compliance", { text, ctx });
  }

  runContent(ctx: WorkflowContext) {
    return post<ContentOutput>("/api/agents/content", ctx);
  }

  runDarrenMatch(ctx: WorkflowContext) {
    return post<DarrenMatchOutput>("/api/agents/darren-match", ctx);
  }

  runReview(data: CampaignData, ctx: WorkflowContext) {
    return post<ReviewOutput>("/api/agents/review", { data, ctx });
  }
}
