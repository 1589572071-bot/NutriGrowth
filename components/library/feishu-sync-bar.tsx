"use client";

import { useCallback, useEffect, useState } from "react";

interface FeishuStatus {
  configured: boolean;
  connected: boolean;
}

export function FeishuSyncBar() {
  const [status, setStatus] = useState<FeishuStatus | null>(null);
  const [syncing, setSyncing] = useState(false);

  const loadStatus = useCallback(async () => {
    const res = await fetch("/api/feishu/status");
    const data = await res.json();
    setStatus({ configured: !!data.configured, connected: !!data.connected });
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/feishu/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tables: ["products", "compliance_rules", "rag_chunks", "user_research"],
        }),
      });
      if (res.ok) {
        await loadStatus();
      }
    } finally {
      setSyncing(false);
    }
  };

  const disabled = !status?.configured || syncing;

  return (
    <button
      type="button"
      disabled={disabled}
      title={status?.configured ? undefined : "未配置飞书凭证"}
      onClick={() => void handleSync()}
      className="shrink-0 rounded-md bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700 disabled:opacity-40"
    >
      {syncing ? "同步中…" : "从飞书拉取"}
    </button>
  );
}
