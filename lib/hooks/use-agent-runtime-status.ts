"use client";

import { useEffect, useState } from "react";
import type { AgentExecutionMode } from "@/lib/config/agent-execution";

export interface AgentRuntimeStatus {
  llm_configured: boolean;
  default_mode: AgentExecutionMode;
  effective_manual_mode: AgentExecutionMode;
  model: string | null;
  provider: string;
}

const FALLBACK: AgentRuntimeStatus = {
  llm_configured: false,
  default_mode: "production",
  effective_manual_mode: "production",
  model: null,
  provider: "openai",
};

export function useAgentRuntimeStatus() {
  const [status, setStatus] = useState<AgentRuntimeStatus>(FALLBACK);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/agents/status")
      .then((res) => (res.ok ? res.json() : FALLBACK))
      .then((data: AgentRuntimeStatus) => {
        if (!cancelled) setStatus(data);
      })
      .catch(() => {
        if (!cancelled) setStatus(FALLBACK);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return status;
}
