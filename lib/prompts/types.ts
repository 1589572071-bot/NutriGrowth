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
  /** 工作流已确认的上游摘要 */
  upstream_summary?: Record<string, unknown>;
  campaign_data?: Record<string, unknown>;
}
