"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ClaimTextWithConfidence,
  EditableField,
} from "@/components/workbench/nutrition/editable-field";
import { ExpandablePanel } from "@/components/workbench/nutrition/expandable-panel";
import { NutritionAssistantPanel } from "@/components/workbench/nutrition/nutrition-assistant-panel";
import { NutritionComplianceResults } from "@/components/workbench/nutrition/nutrition-compliance-panel";
import { PainSolutionMappingBoard } from "@/components/workbench/nutrition/pain-solution-mapping-board";
import { SelectionAddToChat } from "@/components/workbench/nutrition/selection-add-to-chat";
import { nutritionComplianceStatusLabel } from "@/lib/nutrition/claim-compliance";
import {
  formatNutritionChatRefLink,
  resolveNutritionChatRef,
  type NutritionChatRefTarget,
} from "@/lib/nutrition/chat-refs";
import type { NutritionCopilotActionId } from "@/lib/nutrition/copilot-actions";
import {
  nutritionConfidenceDotClass,
  nutritionConfidenceLabel,
  nutritionConfidenceLevel,
  parseRedlineText,
  redlineClaimsToText,
} from "@/lib/nutrition/utils";
import type {
  NutritionComplianceReport,
  NutritionComplianceStatus,
  NutritionData,
  NutritionDraftState,
} from "@/lib/types/nutrition";
import type { WorkflowContext } from "@/lib/types";

interface NutritionWorkbenchProps {
  ctx: WorkflowContext;
  isRunning: boolean;
  agentRunBlocked?: boolean;
  nutritionConfirmed?: boolean;
  complianceReport?: NutritionComplianceReport;
  complianceStatus?: NutritionComplianceStatus;
  onRunNutrition: () => void;
  onRunComplianceCheck: () => void;
  onRunCopilotAction: (
    action: NutritionCopilotActionId,
    payload: { painId?: string; instruction?: string; refs?: NutritionChatRefTarget[] }
  ) => Promise<string | null>;
  onUpdateDraft: (patch: Partial<NutritionDraftState>) => void;
  onUpdateData: (updater: (data: NutritionData) => NutritionData) => void;
  onConfirm: () => void;
}

export function NutritionWorkbench({
  ctx,
  isRunning,
  agentRunBlocked = false,
  nutritionConfirmed = false,
  complianceReport,
  complianceStatus,
  onRunNutrition,
  onRunComplianceCheck,
  onRunCopilotAction,
  onUpdateData,
  onConfirm,
}: NutritionWorkbenchProps) {
  const data = ctx.nutrition_data;
  const draft = ctx.nutrition_draft;
  const [copied, setCopied] = useState(false);
  const [complianceExpanded, setComplianceExpanded] = useState(false);
  const [focusedPainId, setFocusedPainId] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState("");
  const workbenchRef = useRef<HTMLDivElement>(null);

  const appendToChat = useCallback(
    ({ refKey, selectedSnippet }: { refKey: string; selectedSnippet: string }) => {
      if (!data) return;
      const resolved = resolveNutritionChatRef(refKey, data, selectedSnippet);
      if (!resolved) return;

      const link = formatNutritionChatRefLink(resolved);
      setChatInput((prev) => (prev.trim() ? `${prev.trimEnd()} ${link} ` : `${link} `));

      if (resolved.painId) setFocusedPainId(resolved.painId);

      requestAnimationFrame(() => {
        document.querySelector<HTMLTextAreaElement>("[data-chat-input]")?.focus();
      });
    },
    [data]
  );

  useEffect(() => {
    const first = data?.pain_solution_mapping?.[0]?.pain_id;
    if (first && !focusedPainId) setFocusedPainId(first);
  }, [data?.pain_solution_mapping, focusedPainId]);

  const updateClaim = (id: string, text: string) => {
    onUpdateData((d) => ({
      ...d,
      compliant_claims: d.compliant_claims.map((c) => (c.id === id ? { ...c, text } : c)),
    }));
  };

  const updateRedlinesFromText = (text: string) => {
    onUpdateData((d) => ({
      ...d,
      redline_claims: parseRedlineText(text, d.redline_claims),
    }));
  };

  const updatePainSolutionMapping = (
    painId: string,
    patch: {
      translated_selling_point?: string;
      evidence_summary?: string;
      evidence_title?: string;
    }
  ) => {
    onUpdateData((d) => {
      const mapping = d.pain_solution_mapping?.find((m) => m.pain_id === painId);
      const nextMappings = d.pain_solution_mapping?.map((m) => {
        if (m.pain_id !== painId) return m;
        return {
          ...m,
          ...(patch.translated_selling_point && {
            translated_selling_point: patch.translated_selling_point,
          }),
          targeted_scientific_evidence: {
            ...m.targeted_scientific_evidence,
            ...(patch.evidence_title && { source_title: patch.evidence_title }),
            ...(patch.evidence_summary && { summary: patch.evidence_summary }),
          },
        };
      });

      let selling_points = d.selling_points;
      if (mapping?.related_selling_point_id) {
        const updated = nextMappings?.find((m) => m.pain_id === painId);
        if (updated) {
          selling_points = d.selling_points.map((sp) =>
            sp.id === mapping.related_selling_point_id
              ? {
                  ...sp,
                  ...(patch.translated_selling_point && {
                    desc: patch.translated_selling_point,
                  }),
                  ...(patch.evidence_summary && {
                    scientific_basis: patch.evidence_summary.slice(0, 48),
                  }),
                  ...(!patch.evidence_summary &&
                    patch.translated_selling_point && {
                      scientific_basis: updated.targeted_scientific_evidence.summary.slice(
                        0,
                        48
                      ),
                    }),
                }
              : sp
          );
        }
      }

      return {
        ...d,
        pain_solution_mapping: nextMappings,
        selling_points,
      };
    });
  };

  const handleCopyJson = async () => {
    if (!data || !draft) return;
    await navigator.clipboard.writeText(JSON.stringify({ data, draft }, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleComplianceCheck = async () => {
    setComplianceExpanded(true);
    await onRunComplianceCheck();
  };

  const handleCopilotAction = async (
    action: NutritionCopilotActionId,
    instruction?: string,
    refs?: NutritionChatRefTarget[]
  ) => {
    const painId = refs?.find((r) => r.painId)?.painId ?? focusedPainId;
    if (!painId) return null;
    return onRunCopilotAction(action, { painId, instruction, refs });
  };

  const overallLevel = nutritionConfidenceLevel(data?.confidence_overall ?? null);
  const selectedCount = draft?.selected_selling_point_ids.length ?? 0;
  const canConfirm =
    selectedCount > 0 &&
    !!data &&
    complianceStatus === "passed" &&
    !complianceReport?.blocked;

  const complianceLabel = nutritionComplianceStatusLabel(
    complianceStatus,
    complianceReport?.score
  );

  const confirmLabel = nutritionConfirmed ? "已沉淀" : "确认并沉淀百科";
  const insightReady = (ctx.insight_confirmed?.confirmed_pain_point_ids.length ?? 0) > 0;

  return (
    <div
      ref={workbenchRef}
      className="relative flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <SelectionAddToChat containerRef={workbenchRef} onAdd={appendToChat} />
      <header className="shrink-0 border-b border-slate-100 px-4 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900">营养知识</h2>
            <span className="text-xs text-slate-500">{ctx.product_name}</span>
            {data && (
              <span
                className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${nutritionConfidenceDotClass(overallLevel)}`}
                title={nutritionConfidenceLabel(overallLevel)}
                aria-label={nutritionConfidenceLabel(overallLevel)}
              />
            )}
            {data?.retrieval_mode && (
              <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[10px] text-violet-700">
                {data.retrieval_mode}
              </span>
            )}
          </div>
        </div>
        {data?.warnings && data.warnings.length > 0 && (
          <div className="mt-1.5 rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] text-amber-900">
            {data.warnings.join(" · ")}
          </div>
        )}
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {!data && (
            <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center">
              {isRunning ? (
                <>
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-500" />
                  </span>
                  <p className="text-xs font-medium text-slate-700">营养知识 Agent 运行中…</p>
                  <p className="text-[10px] text-slate-500">确认洞察后将自动进入本步</p>
                </>
              ) : (
                <>
                  <p className="text-xs text-slate-600">
                    {insightReady
                      ? "等待上一步确认后自动运行"
                      : "请先确认用户洞察（≥1 痛点）"}
                  </p>
                  {insightReady && agentRunBlocked && (
                    <p className="text-[10px] text-amber-700">请配置 LLM API Key</p>
                  )}
                </>
              )}
            </div>
          )}

          {data && draft && (
            <div className="space-y-2">
              <ExpandablePanel
                title="痛点—依据映射"
                badge={`${data.pain_solution_mapping?.length ?? 0} 痛点`}
                previewMaxClass="max-h-52"
              >
                <PainSolutionMappingBoard
                  data={data}
                  editableFields={["copy"]}
                  onUpdateMapping={updatePainSolutionMapping}
                  focusedPainId={focusedPainId}
                  onFocusPain={setFocusedPainId}
                />
              </ExpandablePanel>

              <div className="grid gap-2 md:grid-cols-2">
                <ExpandablePanel title="备案允许" badge={`${data.compliant_claims.length} 条`}>
                  <ul className="space-y-2">
                    {data.compliant_claims.map((c) => (
                      <li key={c.id}>
                      <ClaimTextWithConfidence
                        text={c.text}
                        confidence={c.confidence}
                        tone={c.type === "registered" ? "registered" : "scientific"}
                        onSaveText={(text) => updateClaim(c.id, text)}
                        chatRef={`claim/${c.id}`}
                      />
                      </li>
                    ))}
                  </ul>
                </ExpandablePanel>

                <ExpandablePanel title="严禁表述" badge="红线">
                  <EditableField
                    value={redlineClaimsToText(data.redline_claims)}
                    onSave={updateRedlinesFromText}
                    multiline
                    rows={5}
                    chatRef="redline/list"
                    placeholder="每行一词 · 合规门禁将扫描已选卖点是否命中"
                    className="!border-red-200 !bg-red-50/40 focus:!border-red-300 focus:!ring-red-100"
                  />
                </ExpandablePanel>
              </div>

              {complianceExpanded && (complianceReport || complianceStatus) && (
                <NutritionComplianceResults
                  report={complianceReport}
                  status={complianceStatus}
                />
              )}
            </div>
          )}
        </div>

        {data && draft && (
          <aside className="min-h-[240px] w-full shrink-0 border-t border-violet-100 lg:min-h-0 lg:w-[300px] lg:border-l lg:border-t-0">
            <NutritionAssistantPanel
              data={data}
              focusedPainId={focusedPainId}
              isRunning={isRunning}
              input={chatInput}
              onInputChange={setChatInput}
              onRunAction={handleCopilotAction}
            />
          </aside>
        )}
      </div>

      {data && draft && (
        <footer className="shrink-0 border-t border-slate-100 px-4 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[10px] text-slate-500">
              已选 P0 卖点 {selectedCount} 条 · C {complianceReport?.score ?? "—"} ·{" "}
              {complianceLabel}
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={isRunning || agentRunBlocked}
                title={agentRunBlocked ? "请配置 OPENAI_API_KEY，或使用顶栏「一键跑通 Demo」" : undefined}
                onClick={onRunNutrition}
                className="rounded-md border border-slate-300 px-2.5 py-1 text-[10px] hover:bg-slate-50 disabled:opacity-50"
              >
                重新生成
              </button>
              <button
                type="button"
                onClick={handleCopyJson}
                className="rounded-md border border-slate-300 px-2.5 py-1 text-[10px] hover:bg-slate-50"
              >
                {copied ? "已复制 ✓" : "复制 JSON"}
              </button>
              <button
                type="button"
                disabled={isRunning || selectedCount === 0 || agentRunBlocked}
                onClick={handleComplianceCheck}
                title={
                  agentRunBlocked
                    ? "请配置 OPENAI_API_KEY，或使用顶栏「一键跑通 Demo」"
                    : selectedCount === 0
                      ? "暂无已选卖点"
                      : "对接严禁话术词库，扫描已选卖点与白名单表述"
                }
                className={`rounded-md px-3 py-1.5 text-xs disabled:opacity-50 ${
                  complianceStatus === "passed"
                    ? "border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : complianceStatus === "blocked"
                      ? "border border-red-300 bg-red-50 text-red-800 hover:bg-red-100"
                      : "border border-brand-300 bg-brand-600 text-white hover:bg-brand-700"
                }`}
              >
                {isRunning ? "检查中…" : "合规检查"}
              </button>
              <button
                type="button"
                disabled={!canConfirm || nutritionConfirmed}
                onClick={onConfirm}
                className={`rounded-md px-3 py-1.5 text-xs disabled:opacity-50 ${
                  nutritionConfirmed
                    ? "cursor-default bg-emerald-600 text-white"
                    : "bg-brand-600 text-white hover:bg-brand-700"
                }`}
              >
                {confirmLabel}
              </button>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
