import {
  applyComplianceScoringMetrics,
  nutritionComplianceStatusFromReport,
} from "@/lib/nutrition/compliance-scoring-engine";
import {
  buildNutritionComplianceCheckInput,
  NutritionComplianceInputError,
} from "@/lib/nutrition/compliance-input";
import { scanNutritionComplianceHits } from "@/lib/nutrition/claim-compliance";
import { initNutritionDraft, mapNutritionToLegacy } from "@/lib/nutrition/utils";
import {
  NutritionAgentInputError,
  finalizeNutritionFromSemantic,
  runPainSolutionTargetedRetrieval,
} from "@/lib/nutrition/pain-solution-engine";
import { buildUpstreamFromAgent1 } from "@/lib/nutrition/upstream-from-agent1";
import { assembleAgentPrompt, tracePrompt } from "@/lib/prompts";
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

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomDelay() {
  return delay(800 + Math.random() * 700);
}

export class MockAgentService implements AgentService {
  readonly mode = "demo" as const;

  async runInsight(ctx: WorkflowContext): Promise<InsightOutput> {
    await randomDelay();
    const { buildInsightOutput } = await import("@/lib/services/mock-agent-builders");
    return buildInsightOutput(ctx);
  }

  async runNutrition(ctx: WorkflowContext): Promise<NutritionOutput> {
    await randomDelay();
    try {
      const { buildNutritionOutput } = await import("@/lib/services/mock-agent-builders");
      return buildNutritionOutput(ctx);
    } catch (e) {
      if (e instanceof NutritionAgentInputError) throw e;
      throw e;
    }
  }

  async runNutritionComplianceCheck(ctx: WorkflowContext) {
    await randomDelay();
    if (!ctx.nutrition_data) {
      throw new Error("请先生成营养知识卡片");
    }
    const draft = ctx.nutrition_draft ?? initNutritionDraft(ctx.nutrition_data);
    const payload = buildNutritionComplianceCheckInput(
      ctx.nutrition_data,
      draft,
      ctx.product_id
    );

    tracePrompt(
      assembleAgentPrompt("nutrition_compliance", {
        product_id: ctx.product_id,
        product_name: ctx.product_name,
        compliance_check: payload,
      })
    );

    const semantic = scanNutritionComplianceHits(ctx.nutrition_data, draft, ctx.product_id);
    const report = applyComplianceScoringMetrics(semantic);
    return {
      report,
      status: nutritionComplianceStatusFromReport(report),
    };
  }

  async runCompliance(text: string, ctx: WorkflowContext): Promise<ComplianceReport> {
    await randomDelay();
    const { buildComplianceOutput } = await import("@/lib/services/mock-agent-builders");
    return buildComplianceOutput(text, ctx);
  }

  async runContent(ctx: WorkflowContext): Promise<ContentOutput> {
    await randomDelay();
    const { buildContentOutput } = await import("@/lib/services/mock-agent-builders");
    return buildContentOutput(ctx);
  }

  async runDarrenMatch(ctx: WorkflowContext): Promise<DarrenMatchOutput> {
    await randomDelay();
    const { buildDarrenOutput } = await import("@/lib/services/mock-agent-builders");
    return buildDarrenOutput(ctx);
  }

  async runReview(data: CampaignData, ctx: WorkflowContext): Promise<ReviewOutput> {
    await randomDelay();
    const { buildReviewOutput } = await import("@/lib/services/mock-agent-builders");
    return buildReviewOutput(data, ctx);
  }
}

export { NutritionComplianceInputError };
