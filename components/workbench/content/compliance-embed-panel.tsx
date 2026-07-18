"use client";

import type { FieldComplianceHit } from "@/lib/content/scene-compliance";
import type { RiskItem } from "@/lib/types";

interface ComplianceEmbedPanelProps {
  score: number;
  hits: FieldComplianceHit[];
  focusedSceneId: number | null;
  onLocateScene: (sceneId: number, field?: FieldComplianceHit["field"]) => void;
  onFixAll: () => void;
  readOnly?: boolean;
  auditMode?: boolean;
  agentScore?: number;
  riskItems?: RiskItem[];
  modificationSuggestions?: { risk_index: number; suggestion: string }[];
  onConfirmReview?: () => void;
  onRejectReview?: () => void;
  onRunAgentCheck?: () => void;
  agentCheckRunning?: boolean;
  agentCheckDisabled?: boolean;
  agentCheckLabel?: string;
}

function countSeverity(hits: FieldComplianceHit[], severity: string) {
  return hits.filter((h) => h.severity === severity && !h.confirmed).length;
}

export function ComplianceEmbedPanel({
  score,
  hits,
  focusedSceneId,
  onLocateScene,
  onFixAll,
  readOnly = false,
  auditMode = false,
  agentScore,
  riskItems = [],
  modificationSuggestions = [],
  onConfirmReview,
  onRejectReview,
  onRunAgentCheck,
  agentCheckRunning = false,
  agentCheckDisabled = false,
  agentCheckLabel = "严禁词合规检查",
}: ComplianceEmbedPanelProps) {
  const openHits = hits.filter((h) => !h.confirmed && h.status !== "whitelist");
  const displayScore = agentScore ?? score;
  const statusLabel =
    displayScore >= 95 ? "✅ 可分发" : displayScore >= 70 ? "⚠️ 待复核" : "🔴 需修改";

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="shrink-0 border-b border-slate-100 bg-slate-50 px-2 py-1.5">
        <p className="text-[10px] font-semibold text-slate-800">⚖️ 合规审核</p>
        {auditMode && (
          <p className="mt-0.5 text-[10px] text-amber-700">@王法务</p>
        )}
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
        <div className="rounded border border-slate-100 bg-slate-50/80 p-2">
          <p className="text-[10px] font-medium text-slate-700">合规状态总览</p>
          <p className="mt-1 text-xs text-slate-800">
            状态：{statusLabel} · C_score：{displayScore}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            风险：P0[{countSeverity(openHits, "P0")}] P1[{countSeverity(openHits, "P1")}] P2[
            {countSeverity(openHits, "P2")}]
          </p>
        </div>

        {auditMode && riskItems.length > 0 && (
          <div className="rounded border border-slate-100 p-2">
            <p className="text-[10px] font-medium text-slate-700">审计报告</p>
            <ul className="mt-1 space-y-1">
              {riskItems.map((r, i) => (
                <li key={i} className="rounded border border-slate-100 px-2 py-1 text-[10px]">
                  <span className={r.level === "high" ? "text-red-700" : "text-amber-700"}>
                    [{r.level}] {r.original}
                  </span>
                  {modificationSuggestions.find((m) => m.risk_index === i)?.suggestion && (
                    <span className="mt-0.5 block text-slate-500">
                      建议：
                      {modificationSuggestions.find((m) => m.risk_index === i)?.suggestion}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="rounded border border-slate-100 p-2">
          <p className="text-[10px] font-medium text-slate-700">违规详情</p>
          {openHits.length === 0 ? (
            <p className="mt-1 text-[10px] text-emerald-600">🟢 当前版本分镜均通过校验</p>
          ) : (
            <ul className="mt-1 space-y-1">
              {openHits.map((h) => (
                <li key={h.id}>
                  <button
                    type="button"
                    onClick={() => onLocateScene(h.scene_id, h.field)}
                    className={`w-full rounded border px-2 py-1 text-left text-[10px] hover:bg-slate-50 ${
                      focusedSceneId === h.scene_id
                        ? "border-brand-300 bg-brand-50/50"
                        : "border-slate-100"
                    }`}
                  >
                    <span className={h.status === "blocked" ? "text-red-700" : "text-amber-700"}>
                      分镜{h.scene_id} ·{" "}
                      {h.field === "dialogue" ? "台词" : h.field === "narrative" ? "叙事" : "花字"}
                    </span>
                    <span className="mt-0.5 block text-slate-600">{h.message}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="shrink-0 space-y-1 border-t border-slate-100 p-2">
        {auditMode ? (
          <>
            <button
              type="button"
              onClick={onConfirmReview}
              className="w-full rounded-md bg-emerald-600 px-2 py-1.5 text-[10px] text-white hover:bg-emerald-700"
            >
              ✅ 审核通过
            </button>
            <button
              type="button"
              onClick={onRejectReview}
              className="w-full rounded-md border border-red-200 bg-red-50 px-2 py-1.5 text-[10px] text-red-700 hover:bg-red-100"
            >
              🔴 驳回并通知运营
            </button>
          </>
        ) : (
          <>
            {onRunAgentCheck && (
              <button
                type="button"
                onClick={onRunAgentCheck}
                disabled={agentCheckDisabled || agentCheckRunning}
                className="w-full rounded-md border border-brand-300 bg-brand-50 px-2 py-1.5 text-[10px] font-medium text-brand-800 hover:bg-brand-100 disabled:opacity-40"
              >
                {agentCheckRunning ? "检测中…" : agentCheckLabel}
              </button>
            )}
            {!readOnly && (
              <button
                type="button"
                onClick={onFixAll}
                disabled={!openHits.some((h) => h.status === "blocked" && h.suggestion)}
                className="w-full rounded-md bg-brand-600 px-2 py-1.5 text-[10px] text-white hover:bg-brand-700 disabled:opacity-40"
              >
                ✨ 一键修复 P0 违规词
              </button>
            )}
            <button
              type="button"
              className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-[10px] text-slate-600 hover:bg-slate-50"
            >
              📋 完整审计报告
            </button>
          </>
        )}
      </div>
    </div>
  );
}
