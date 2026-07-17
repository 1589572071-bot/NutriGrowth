/** Agent 执行模式：demo=Mock 种子 · production=LLM+规则引擎 */
export type AgentExecutionMode = "demo" | "production";

export interface AgentRuntimeStatus {
  mode: AgentExecutionMode;
  llm_configured: boolean;
  model: string | null;
  provider: string;
}

export function getDefaultExecutionMode(): AgentExecutionMode {
  return "production";
}

/** 服务端 LLM Key（DeepSeek / 通用 LLM / OpenAI 任一即可） */
export function resolveLlmApiKey(): string | null {
  return (
    process.env.DEEPSEEK_API_KEY?.trim() ||
    process.env.LLM_API_KEY?.trim() ||
    process.env.OPENAI_API_KEY?.trim() ||
    null
  );
}

export function isServerLlmConfigured(): boolean {
  return Boolean(resolveLlmApiKey());
}

/** OpenAI 兼容 Chat Completions 根地址（不含 /chat/completions） */
export function resolveLlmBaseUrl(): string {
  const explicit =
    process.env.LLM_BASE_URL?.trim() ||
    process.env.DEEPSEEK_BASE_URL?.trim() ||
    process.env.OPENAI_BASE_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, "");
  if (process.env.DEEPSEEK_API_KEY?.trim()) return "https://api.deepseek.com";
  return "https://api.openai.com/v1";
}

export function getLlmModelName(): string {
  if (process.env.LLM_MODEL?.trim()) return process.env.LLM_MODEL.trim();
  if (process.env.DEEPSEEK_API_KEY?.trim()) return "deepseek-v4-flash";
  return "gpt-4o-mini";
}

export function getLlmProviderName(): string {
  if (process.env.LLM_PROVIDER?.trim()) return process.env.LLM_PROVIDER.trim();
  if (process.env.DEEPSEEK_API_KEY?.trim()) return "deepseek";
  return "openai";
}
