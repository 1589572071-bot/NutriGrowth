import type {
  NutritionCopilotRequestPayload,
  UpstreamFromAgent1,
} from "@/lib/nutrition/upstream-from-agent1";
import type { NutritionComplianceCheckInput } from "@/lib/nutrition/compliance-input";
import type { DarrenAssemblyInput } from "@/lib/darren/upstream-for-darren";
import type { ContentAssemblyInput } from "@/lib/content/upstream-for-content";

export type AgentPromptKind =
  | "insight"
  | "nutrition"
  | "nutrition_compliance"
  | "content"
  | "darren"
  | "review"
  | "compliance";

export interface AssembledPrompt {
  agent: AgentPromptKind;
  product_id: string;
  system: string;
  user: string;
  /** 注入的 DB 切片键名，便于追溯 */
  db_slices: string[];
}

export interface PromptContextInput {
  product_id: string;
  product_name?: string;
  category?: string;
  platform?: string;
  session_id?: string;
  marketing_goal?: import("@/lib/types").MarketingGoal;
  /** Agent 2 · Agent 1 确认后的上游包 */
  upstream_from_agent1?: UpstreamFromAgent1;
  /** Agent 2 · Copilot 动态指令（空对象表示常规流） */
  copilot_request?: NutritionCopilotRequestPayload | Record<string, never>;
  /** Agent 2 · 宣称合规校验输入包（优先于 upstream_summary 碎片字段） */
  compliance_check?: NutritionComplianceCheckInput;
  /** Agent 3 · 达人匹配组装输入包 */
  darren_assembly?: DarrenAssemblyInput;
  /** Agent 4 · 内容创意组装输入包 */
  content_assembly?: ContentAssemblyInput;
  /** 工作流已确认的上游摘要（兼容旧字段，优先 upstream_from_agent1） */
  upstream_summary?: Record<string, unknown>;
  campaign_data?: Record<string, unknown>;
}
