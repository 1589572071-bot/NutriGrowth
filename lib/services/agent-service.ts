import type { AgentExecutionMode } from "@/lib/config/agent-execution";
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
import type {
  NutritionComplianceReport,
  NutritionComplianceStatus,
} from "@/lib/types/nutrition";

export interface NutritionComplianceAgentOutput {
  report: NutritionComplianceReport;
  status: NutritionComplianceStatus;
}

export interface AgentService {
  readonly mode: AgentExecutionMode;
  runInsight(ctx: WorkflowContext): Promise<InsightOutput>;
  runNutrition(ctx: WorkflowContext): Promise<NutritionOutput>;
  runNutritionComplianceCheck(ctx: WorkflowContext): Promise<NutritionComplianceAgentOutput>;
  runCompliance(text: string, ctx: WorkflowContext): Promise<ComplianceReport>;
  runContent(ctx: WorkflowContext): Promise<ContentOutput>;
  runDarrenMatch(ctx: WorkflowContext): Promise<DarrenMatchOutput>;
  runReview(data: CampaignData, ctx: WorkflowContext): Promise<ReviewOutput>;
}
