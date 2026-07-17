/** 单步运行 Agent 须配置 LLM；一键跑通 Demo 期间跳过 */
export const MANUAL_AGENT_REQUIRES_LLM_MESSAGE =
  "单步运行需要配置 LLM API Key（.env.local 中 DEEPSEEK_API_KEY 等）并重启 dev；完整 Mock 体验请使用「一键跑通全链路 Demo」。";

export class ManualAgentRequiresLlmError extends Error {
  readonly code = "MANUAL_REQUIRES_LLM";

  constructor(message = MANUAL_AGENT_REQUIRES_LLM_MESSAGE) {
    super(message);
    this.name = "ManualAgentRequiresLlmError";
  }
}

let pipelineForcedDemo = false;
let clientLlmConfigured = false;

export function setPipelineForcedDemo(forced: boolean) {
  pipelineForcedDemo = forced;
}

export function setClientLlmConfigured(configured: boolean) {
  clientLlmConfigured = configured;
}

export function isClientLlmConfigured(): boolean {
  return clientLlmConfigured;
}

export function isPipelineForcedDemo(): boolean {
  return pipelineForcedDemo;
}

export function assertManualAgentExecutionAllowed(): void {
  if (pipelineForcedDemo) return;
  if (!clientLlmConfigured) {
    throw new ManualAgentRequiresLlmError();
  }
}
