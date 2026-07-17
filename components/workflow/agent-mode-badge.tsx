"use client";

import { useAgentRuntimeStatus } from "@/lib/hooks/use-agent-runtime-status";

export function AgentModeBadge() {
  const status = useAgentRuntimeStatus();
  const isProductionReady = status.llm_configured;

  return (
    <span
      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
        isProductionReady
          ? "bg-violet-100 text-violet-800"
          : "bg-amber-100 text-amber-900"
      }`}
      title={
        isProductionReady
          ? `单步运行 · ${status.provider} · ${status.model ?? "LLM"}`
          : "未配置 LLM API Key · 单步不可用 · 请用「一键跑通全链路 Demo」"
      }
    >
      {isProductionReady ? "生产 LLM 就绪" : "单步需 API · 一键可 Mock"}
    </span>
  );
}
