import type { AgentPromptKind } from "@/lib/prompts/types";

/**
 * 单 Agent Prompt 模板
 * - system + userTasks：运行时拼装进 AssembledPrompt（发给 LLM）
 * - role / cotSteps / inputSpec / outputSpec / frontendMapping：文档与调优参考（亦可在 userTasks 中摘要引用）
 */
export interface AgentPromptTemplate {
  agent: AgentPromptKind;
  /** 角色定位（人读摘要） */
  role: string;
  system: string;
  /** CoT 思维链步骤（Markdown） */
  cotSteps: string;
  /** 输入字段说明 */
  inputSpec: string;
  /** 输出 JSON 结构说明 */
  outputSpec: string;
  /** 输出 → 前端组件/字段映射 */
  frontendMapping: string;
  /** 注入 DB 后的 User 段模板（json_blocks 模式为任务正文；variable 模式含 {{变量}}） */
  userTasks: string;
  dbSlices: string[];
  /** variable：User 段用 {{key}} 替换；json_blocks（默认）：append formatJsonBlock */
  assembly?: "json_blocks" | "variable";
}
