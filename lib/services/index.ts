import { ApiAgentService } from "@/lib/services/api-agent-service";
import { MockAgentService } from "@/lib/services/mock-agent-service";
import type { AgentService } from "@/lib/services/agent-service";

let instance: AgentService | null = null;

export function getAgentService(): AgentService {
  if (!instance) {
    const useMock = process.env.NEXT_PUBLIC_USE_MOCK !== "false";
    instance = useMock ? new MockAgentService() : new ApiAgentService();
  }
  return instance;
}

export type { AgentService } from "@/lib/services/agent-service";
