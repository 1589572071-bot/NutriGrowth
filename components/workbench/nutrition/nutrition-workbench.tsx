"use client";

import { useEffect, useState } from "react";
import {
  nutritionConfidenceColor,
  nutritionConfidenceLabel,
  nutritionConfidenceLevel,
} from "@/lib/nutrition/utils";
import type { NutritionData, NutritionDraftState } from "@/lib/types/nutrition";
import type { WorkflowContext } from "@/lib/types";

interface NutritionWorkbenchProps {
  ctx: WorkflowContext;
  isRunning: boolean;
  onRunNutrition: () => void;
  onUpdateDraft: (patch: Partial<NutritionDraftState>) => void;
  onUpdateData: (updater: (data: NutritionData) => NutritionData) => void;
  onConfirm: () => void;
}

const LEVEL_STYLE: Record<string, string> = {
  P0: "bg-brand-100 text-brand-800",
  P1: "bg-slate-100 text-slate-700",
  P2: "bg-slate-50 text-slate-500",
};

function Panel({
  title,
  subtitle,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex min-h-0 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white ${className}`}
    >
      <div className="shrink-0 border-b border-slate-100 bg-slate-50 px-2.5 py-1.5">
        <h3 className="text-xs font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="text-[10px] text-slate-500">{subtitle}</p>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">{children}</div>
    </div>
  );
}

function EditableField({
  value,
  onSave,
  multiline = false,
  rows = 2,
  className = "",
  placeholder = "",
}: {
  value: string;
  onSave: (value: string) => void;
  multiline?: boolean;
  rows?: number;
  className?: string;
  placeholder?: string;
}) {
  const [local, setLocal] = useState(value);

  useEffect(() => {
    setLocal(value);
  }, [value]);

  const commit = () => {
    const trimmed = local.trim();
    if (trimmed !== value) onSave(trimmed || value);
  };

  const baseClass =
    "w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 shadow-sm transition focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-200";

  if (multiline) {
    return (
      <textarea
        value={local}
        rows={rows}
        placeholder={placeholder}
        onChange={(e) => setLocal(e.target.value)}
        onBlur={commit}
        className={`${baseClass} resize-none ${className}`}
      />
    );
  }

  return (
    <input
      type="text"
      value={local}
      placeholder={placeholder}
      onChange={(e) => setLocal(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
          (e.target as HTMLInputElement).blur();
        }
      }}
      className={`${baseClass} ${className}`}
    />
  );
}

export function NutritionWorkbench({
  ctx,
  isRunning,
  onRunNutrition,
  onUpdateDraft,
  onUpdateData,
  onConfirm,
}: NutritionWorkbenchProps) {
  const data = ctx.nutrition_data;
  const draft = ctx.nutrition_draft;
  const [copied, setCopied] = useState(false);
  const [synced, setSynced] = useState(false);

  const toggleSellingPoint = (id: string) => {
    if (!draft) return;
    const selected = draft.selected_selling_point_ids.includes(id)
      ? draft.selected_selling_point_ids.filter((x) => x !== id)
      : [...draft.selected_selling_point_ids, id];
    onUpdateDraft({ selected_selling_point_ids: selected });
  };

  const voteSellingPoint = (id: string, feedback: "positive" | "negative") => {
    if (!draft) return;
    const current = draft.feedback_by_sp[id];
    onUpdateDraft({
      feedback_by_sp: {
        ...draft.feedback_by_sp,
        [id]: current === feedback ? undefined : feedback,
      },
    });
  };

  const updateClaim = (id: string, text: string) => {
    onUpdateData((d) => ({
      ...d,
      compliant_claims: d.compliant_claims.map((c) => (c.id === id ? { ...c, text } : c)),
    }));
  };

  const updateSellingPoint = (
    id: string,
    patch: { headline?: string; desc?: string; scientific_basis?: string }
  ) => {
    onUpdateData((d) => ({
      ...d,
      selling_points: d.selling_points.map((sp) =>
        sp.id === id ? { ...sp, ...patch } : sp
      ),
    }));
  };

  const updateRedline = (id: string, patch: { text?: string; reason?: string }) => {
    onUpdateData((d) => ({
      ...d,
      redline_claims: d.redline_claims.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const handleCopyJson = async () => {
    if (!data || !draft) return;
    await navigator.clipboard.writeText(JSON.stringify({ data, draft }, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleConfirm = () => {
    setSynced(true);
    onConfirm();
    setTimeout(() => setSynced(false), 2000);
  };

  const overallLevel = nutritionConfidenceLevel(data?.confidence_overall ?? null);
  const canConfirm = (draft?.selected_selling_point_ids.length ?? 0) > 0 && !!data;

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="shrink-0 border-b border-slate-100 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-900">营养知识</h2>
          <span className="text-xs text-slate-500">· {ctx.product_name}</span>
          {data && (
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${nutritionConfidenceColor(overallLevel)}`}
            >
              置信度 {data.confidence_overall}% · {nutritionConfidenceLabel(overallLevel)}
            </span>
          )}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {ctx.audience_tags?.slice(0, 3).map((t) => (
            <span key={t} className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] text-brand-700">
              {t}
            </span>
          ))}
          {data?.ocr_ingredients.map((ing) => (
            <span key={ing} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
              #{ing}
            </span>
          ))}
          <span className="text-[10px] text-slate-400">KG-RAG：标签过滤 → 图谱检索 → 向量补充</span>
        </div>
      </header>

      <div className="min-h-0 flex-1 p-2">
        {!data && (
          <div className="flex h-full flex-col items-center justify-center rounded-lg border border-dashed border-slate-200">
            <p className="text-sm text-slate-500">尚未生成营养知识卡片</p>
            <button
              type="button"
              disabled={isRunning}
              onClick={onRunNutrition}
              className="mt-3 rounded-md bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {isRunning ? "提取中…" : "运行营养 Agent"}
            </button>
          </div>
        )}

        {data && draft && (
          <div className="grid h-full min-h-0 grid-rows-[auto_1fr_1fr_auto] grid-cols-2 gap-2">
            {/* OCR 成分解析条 */}
            <div className="col-span-2 flex items-center gap-2 rounded-lg border border-dashed border-slate-200 bg-slate-50/80 px-3 py-2">
              <span className="text-[10px] text-slate-500">📁 OCR Mock</span>
              <span className="text-xs text-slate-700">已识别成分标签</span>
              <div className="flex flex-wrap gap-1">
                {data.ocr_ingredients.map((ing) => (
                  <span
                    key={ing}
                    className="rounded bg-white px-1.5 py-0.5 text-[10px] text-slate-600 ring-1 ring-slate-200"
                  >
                    {ing}
                  </span>
                ))}
              </div>
            </div>

            {/* 白名单 | 红线 */}
            <Panel title="备案允许表述" subtitle="合规白名单 · 可直接编辑">
              <ul className="space-y-2">
                {data.compliant_claims.map((c) => (
                  <li
                    key={c.id}
                    className="rounded border border-emerald-100 bg-emerald-50/50 px-2 py-2"
                  >
                    <div className="mb-1 flex items-center justify-between gap-1">
                      <span className="text-[10px] text-emerald-700">
                        {c.type === "registered" ? "备案" : "科学"}
                      </span>
                      <span className="text-[10px] text-slate-500">{c.confidence}%</span>
                    </div>
                    <EditableField
                      value={c.text}
                      onSave={(text) => updateClaim(c.id, text)}
                      multiline
                      rows={2}
                    />
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel title="严禁涉及表述" subtitle="红线词清单 · 可直接编辑">
              <ul className="space-y-2">
                {data.redline_claims.map((r) => (
                  <li
                    key={r.id}
                    className="rounded border border-red-100 bg-red-50/50 px-2 py-2"
                  >
                    <EditableField
                      value={r.text}
                      onSave={(text) => updateRedline(r.id, { text })}
                      placeholder="红线表述"
                    />
                    <EditableField
                      value={r.reason}
                      onSave={(reason) => updateRedline(r.id, { reason })}
                      multiline
                      rows={2}
                      className="mt-1.5"
                      placeholder="违规原因"
                    />
                  </li>
                ))}
              </ul>
            </Panel>

            {/* 科学依据 | 场景卖点 */}
            <Panel title="专业成分 / 科学依据" subtitle="可直接编辑">
              <ul className="space-y-2">
                {data.selling_points.map((sp) => (
                  <li key={sp.id} className="rounded border border-slate-100 bg-slate-50 px-2 py-2">
                    <span
                      className={`rounded px-1 py-0.5 text-[10px] font-medium ${LEVEL_STYLE[sp.level]}`}
                    >
                      {sp.level}
                    </span>
                    <EditableField
                      value={sp.scientific_basis ?? sp.tags?.related_ingredient?.join("、") ?? ""}
                      onSave={(scientific_basis) => updateSellingPoint(sp.id, { scientific_basis })}
                      multiline
                      rows={2}
                      className="mt-1.5"
                      placeholder="科学依据 / 成分说明"
                    />
                    {sp.tags?.related_pain_id && (
                      <p className="mt-1 text-[10px] text-slate-400">
                        关联痛点：{sp.tags.related_pain_id.join("、")}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel title="场景化卖点话术" subtitle="勾选 · 反馈 · 可直接编辑">
              <ul className="space-y-2">
                {data.selling_points.map((sp) => {
                  const selected = draft.selected_selling_point_ids.includes(sp.id);
                  const feedback = draft.feedback_by_sp[sp.id];
                  return (
                    <li
                      key={sp.id}
                      className={`rounded-lg border p-2 ${
                        selected ? "border-brand-300 bg-brand-50/40" : "border-slate-200"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => toggleSellingPoint(sp.id)}
                          className="text-[10px] text-brand-600 hover:underline"
                        >
                          {selected ? "✓ 已选" : "○ 选择"}
                        </button>
                        <span
                          className={`rounded px-1 py-0.5 text-[10px] font-medium ${LEVEL_STYLE[sp.level]}`}
                        >
                          {sp.level}
                        </span>
                      </div>
                      <EditableField
                        value={sp.headline}
                        onSave={(headline) => updateSellingPoint(sp.id, { headline })}
                        placeholder="卖点标题"
                      />
                      <EditableField
                        value={sp.desc}
                        onSave={(desc) => updateSellingPoint(sp.id, { desc })}
                        multiline
                        rows={2}
                        className="mt-1.5"
                        placeholder="场景化描述"
                      />
                      <div className="mt-1 flex gap-1">
                        <button
                          type="button"
                          onClick={() => voteSellingPoint(sp.id, "positive")}
                          className={`rounded px-1.5 py-0.5 text-[10px] ${
                            feedback === "positive"
                              ? "bg-emerald-100 text-emerald-700"
                              : "text-slate-400 hover:bg-slate-100"
                          }`}
                        >
                          👍
                        </button>
                        <button
                          type="button"
                          onClick={() => voteSellingPoint(sp.id, "negative")}
                          className={`rounded px-1.5 py-0.5 text-[10px] ${
                            feedback === "negative"
                              ? "bg-red-100 text-red-700"
                              : "text-slate-400 hover:bg-slate-100"
                          }`}
                        >
                          👎
                        </button>
                        {sp.tags?.platform && (
                          <span className="ml-auto text-[10px] text-slate-400">
                            {sp.tags.platform.join("/")}
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Panel>

            {/* 引用源 — 只读，链接跳转原文 */}
            <div className="col-span-2 rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2">
              <p className="text-[10px] font-semibold text-slate-700">科学依据引用源</p>
              <p className="text-[10px] text-slate-500">知识输出依据 · 点击链接查看原文，不可编辑</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {data.scientific_backup.map((ref) => (
                  <div key={ref.id} className="rounded border border-slate-200 bg-white p-2.5">
                    {ref.url ? (
                      <a
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 underline decoration-brand-300 underline-offset-2 hover:text-brand-700 hover:decoration-brand-500"
                      >
                        <span aria-hidden>📄</span>
                        {ref.source}
                        <span className="text-[10px] text-brand-400" aria-hidden>
                          ↗
                        </span>
                      </a>
                    ) : (
                      <p className="text-xs font-medium text-slate-800">📄 {ref.source}</p>
                    )}
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">{ref.evidence}</p>
                    {ref.tags?.source_type && (
                      <span className="mt-1.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                        #{ref.tags.source_type}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {data && draft && (
        <footer className="shrink-0 flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5">
          <p className="text-[10px] text-slate-400">
            已选 {draft.selected_selling_point_ids.length} 条卖点 · 白名单{" "}
            {data.compliant_claims.length} 条 · 红线 {data.redline_claims.length} 条
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isRunning}
              onClick={onRunNutrition}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-xs hover:bg-slate-50 disabled:opacity-50"
            >
              重新翻译
            </button>
            <button
              type="button"
              onClick={handleCopyJson}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-xs hover:bg-slate-50"
            >
              {copied ? "已复制 ✓" : "复制 JSON"}
            </button>
            <button
              type="button"
              disabled={!canConfirm}
              onClick={handleConfirm}
              className="rounded-md bg-brand-600 px-3 py-1.5 text-xs text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {synced ? "已沉淀 ✓" : "确认卖点并沉淀百科"}
            </button>
          </div>
        </footer>
      )}
    </div>
  );
}
