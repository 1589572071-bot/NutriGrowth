import type {
  WorkflowContext,
  InsightOutput,
  NutritionOutput,
  ComplianceReport,
  ContentOutput,
  DarrenMatchOutput,
  ReviewOutput,
  CampaignData,
} from "@/lib/types";

export interface AgentService {
  runInsight(ctx: WorkflowContext): Promise<InsightOutput>;
  runNutrition(ctx: WorkflowContext): Promise<NutritionOutput>;
  runCompliance(text: string, ctx: WorkflowContext): Promise<ComplianceReport>;
  runContent(ctx: WorkflowContext): Promise<ContentOutput>;
  runDarrenMatch(ctx: WorkflowContext): Promise<DarrenMatchOutput>;
  runReview(data: CampaignData, ctx: WorkflowContext): Promise<ReviewOutput>;
}
