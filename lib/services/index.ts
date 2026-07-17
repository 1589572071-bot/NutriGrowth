import type { AgentExecutionMode } from "@/lib/config/agent-execution";
import { ApiAgentService } from "@/lib/services/api-agent-service";
import { MockAgentService } from "@/lib/services/mock-agent-service";
import type { AgentService } from "@/lib/services/agent-service";
import {
  assertManualAgentExecutionAllowed,
  isClientLlmConfigured,
  isPipelineForcedDemo,
  MANUAL_AGENT_REQUIRES_LLM_MESSAGE,
  ManualAgentRequiresLlmError,
  setClientLlmConfigured,
  setPipelineForcedDemo,
} from "@/lib/services/manual-agent-guard";

const mockService = new MockAgentService();
const apiService = new ApiAgentService();

/** 临时强制模式（仅「一键跑通 Demo」使用 mock） */
let forcedMode: AgentExecutionMode | null = null;

export function withAgentExecutionMode<T>(
  mode: AgentExecutionMode,
  fn: () => T | Promise<T>
): Promise<T> {
  const prev = forcedMode;
  forcedMode = mode;
  setPipelineForcedDemo(mode === "demo");
  return Promise.resolve(fn()).finally(() => {
    forcedMode = prev;
    setPipelineForcedDemo(prev === "demo");
  });
}

function resolveMode(): AgentExecutionMode {
  if (forcedMode) return forcedMode;
  return "production";
}

export function getAgentService(): AgentService {
  return resolveMode() === "production" ? apiService : mockService;
}

export function getAgentExecutionMode(): AgentExecutionMode {
  return getAgentService().mode;
}

/** @deprecated 手动步骤固定走 production；请用 setClientLlmConfigured */
export function setClientAgentExecutionMode(_mode: AgentExecutionMode | null) {
  /* no-op：保留 import 兼容 */
}

export type { AgentService } from "@/lib/services/agent-service";
export {
  assertManualAgentExecutionAllowed,
  isClientLlmConfigured,
  isPipelineForcedDemo,
  MANUAL_AGENT_REQUIRES_LLM_MESSAGE,
  ManualAgentRequiresLlmError,
  setClientLlmConfigured,
};
