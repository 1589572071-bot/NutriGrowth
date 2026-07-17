import type { AgentService, NutritionComplianceAgentOutput } from "@/lib/services/agent-service";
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

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const payload = (await res.json().catch(() => ({}))) as { error?: string; code?: string };

  if (!res.ok) {
    const detail = payload.error ?? `HTTP ${res.status}`;
    const err = new Error(detail);
    (err as Error & { status?: number; code?: string }).status = res.status;
    (err as Error & { status?: number; code?: string }).code = payload.code;
    throw err;
  }

  return payload as T;
}

/** 生产链路：Prompt 组装 → API Route → LLM + 规则引擎 */
export class ApiAgentService implements AgentService {
  readonly mode = "production" as const;

  runInsight(ctx: WorkflowContext) {
    return post<InsightOutput>("/api/agents/insight", ctx);
  }

  runNutrition(ctx: WorkflowContext) {
    return post<NutritionOutput>("/api/agents/nutrition", ctx);
  }

  runNutritionComplianceCheck(ctx: WorkflowContext) {
    return post<NutritionComplianceAgentOutput>("/api/agents/nutrition-compliance", ctx);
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
