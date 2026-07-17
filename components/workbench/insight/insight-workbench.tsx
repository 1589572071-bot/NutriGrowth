"use client";

import { useEffect, useRef, useState } from "react";
import {
  confidenceDotClass,
  confidenceLabel,
  confidenceLevel,
  getHooksForPain,
  getOrderedPains,
} from "@/lib/insight/utils";
import type { InsightData, InsightContentHook, InsightPainPoint } from "@/lib/types/insight";
import type { InsightDraftState } from "@/lib/types/insight";
import type { WorkflowContext } from "@/lib/types";

interface InsightWorkbenchProps {
  ctx: WorkflowContext;
  isRunning: boolean;
  /** 未配置 LLM 时禁用单步运行 */
  agentRunBlocked?: boolean;
  onRunInsight: () => void;
  onUpdateDraft: (patch: Partial<InsightDraftState>) => void;
  onUpdateData: (updater: (data: InsightData) => InsightData) => void;
  onConfirm: () => void;
}

function ConfidenceDot({ score }: { score: number | null }) {
  const level = confidenceLevel(score);
  return (
    <span
      className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${confidenceDotClass(level)}`}
      title={confidenceLabel(level)}
      aria-label={confidenceLabel(level)}
    />
  );
}

function SourcePopover({ detail, sources }: { detail?: string; sources: string[] }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (btnRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = btnRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = 224;
    let left = rect.left;
    if (left + width > window.innerWidth - 8) left = window.innerWidth - width - 8;
    left = Math.max(8, left);
    setPos({ top: rect.bottom + 4, left });
    setOpen(true);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={toggle}
        className="rounded px-1 text-[10px] text-brand-600 hover:bg-brand-50"
        title="数据溯源"
        aria-expanded={open}
      >
        ⓘ
      </button>
      {open && pos && (
        <div
          className="fixed z-[100] w-56 rounded-lg border border-slate-200 bg-white p-2 text-[10px] shadow-lg"
          style={{ top: pos.top, left: pos.left }}
        >
          <p className="font-medium text-slate-900">数据溯源</p>
          <p className="mt-1 text-slate-600">来源：{sources.join("、")}</p>
          {detail && <p className="mt-1 text-slate-500">{detail}</p>}
        </div>
      )}
    </>
  );
}

function InlineEdit({
  value,
  onSave,
  multiline = false,
  className = "",
  inputClassName = "",
  placeholder = "点击编辑",
}: {
  value: string;
  onSave: (value: string) => void;
  multiline?: boolean;
  className?: string;
  inputClassName?: string;
  placeholder?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== value) onSave(trimmed);
    else setDraft(value);
    setEditing(false);
  };

  const cancel = () => {
    setDraft(value);
    setEditing(false);
  };

  if (editing) {
    const sharedProps = {
      ref: inputRef as React.RefObject<HTMLInputElement & HTMLTextAreaElement>,
      value: draft,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setDraft(e.target.value),
      onBlur: commit,
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !multiline) {
          e.preventDefault();
          commit();
        }
        if (e.key === "Escape") cancel();
      },
      className: `w-full rounded border border-brand-300 bg-white px-1.5 py-1 text-xs outline-none ring-2 ring-brand-100 ${inputClassName}`,
    };

    return multiline ? (
      <textarea {...sharedProps} rows={3} />
    ) : (
      <input type="text" {...sharedProps} />
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
      className={`group w-full rounded px-1 py-0.5 text-left transition hover:bg-brand-50/60 hover:ring-1 hover:ring-brand-200 ${className}`}
      title="点击编辑"
    >
      <span className={value ? "" : "text-slate-400"}>{value || placeholder}</span>
      <span className="ml-1 inline text-[10px] text-brand-500 opacity-0 group-hover:opacity-100">
        ✎
      </span>
    </button>
  );
}

function Panel({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-0 flex-col rounded-lg border border-slate-200 bg-white">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2">
        <div className="min-w-0">
          <h3 className="text-xs font-semibold text-slate-900">{title}</h3>
          {subtitle && <p className="text-[10px] text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">{children}</div>
    </div>
  );
}

function PanelAddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-200 bg-white text-sm leading-none text-slate-600 hover:border-brand-300 hover:text-brand-700"
      title={label}
      aria-label={label}
    >
      +
    </button>
  );
}

export function InsightWorkbench({
  ctx,
  isRunning,
  agentRunBlocked = false,
  onRunInsight,
  onUpdateDraft,
  onUpdateData,
  onConfirm,
}: InsightWorkbenchProps) {
  const data = ctx.insight_data;
  const draft = ctx.insight_draft;
  const [copied, setCopied] = useState(false);
  const synced = !!ctx.insight_confirmed;

  const toggleAudience = (id: string) => {
    if (!draft) return;
    const selected = draft.selected_audience_ids.includes(id)
      ? draft.selected_audience_ids.filter((x) => x !== id)
      : [...draft.selected_audience_ids, id];
    onUpdateDraft({ selected_audience_ids: selected });
  };

  const movePain = (painId: string, dir: -1 | 1) => {
    if (!draft) return;
    const order = [...draft.pain_order];
    const idx = order.indexOf(painId);
    if (idx < 0) return;
    const next = idx + dir;
    if (next < 0 || next >= order.length) return;
    [order[idx], order[next]] = [order[next], order[idx]];
    onUpdateDraft({ pain_order: order });
  };

  const removePain = (painId: string) => {
    if (!draft) return;
    onUpdateDraft({ removed_pain_ids: [...draft.removed_pain_ids, painId] });
  };

  const selectHook = (painId: string, hookId: string) => {
    if (!draft) return;
    onUpdateDraft({
      hook_selection_by_pain: { ...draft.hook_selection_by_pain, [painId]: hookId },
    });
  };

  const updateAudience = (id: string, patch: { name?: string; desc?: string; traits?: string }) => {
    onUpdateData((d) => ({
      ...d,
      audiences: d.audiences.map((a) => {
        if (a.id !== id) return a;
        const next = { ...a };
        if (patch.name !== undefined) next.name = patch.name;
        if (patch.desc !== undefined) next.desc = patch.desc;
        if (patch.traits !== undefined) {
          next.tags = {
            ...next.tags,
            consumer_trait: patch.traits
              .split(/[,，、]/)
              .map((t) => t.trim())
              .filter(Boolean),
          };
        }
        return next;
      }),
    }));
  };

  const updatePain = (id: string, text: string) => {
    onUpdateData((d) => ({
      ...d,
      pain_points: d.pain_points.map((p) => (p.id === id ? { ...p, text } : p)),
    }));
  };

  const updateHook = (id: string, patch: { text?: string; version_label?: string }) => {
    onUpdateData((d) => ({
      ...d,
      content_hooks: d.content_hooks.map((h) => (h.id === id ? { ...h, ...patch } : h)),
      generation_mode: "manual",
    }));
  };

  const addPain = () => {
    if (!data || !draft) return;
    const painId = `pain_manual_${Date.now().toString(36)}`;
    const hookId = `hook_manual_${Date.now().toString(36)}`;
    const newPain: InsightPainPoint = {
      id: painId,
      text: "请编辑新痛点",
      weight: 50,
      emotion: "焦虑",
      tags: {
        pain_type: ["人工录入"],
        emotion: "痛点",
        scenario: [],
        source_type: ["人工录入"],
        frequency: "中频",
        source_detail: "",
      },
    };
    const newHook: InsightContentHook = {
      id: hookId,
      related_pain_id: painId,
      text: "请编辑内容钩子",
      style: "种草向",
      confidence: 70,
      version_label: "A版",
      tags: {
        hook_style: "痛点共鸣",
        platform: ["抖音", "小红书"],
        intensity: "中",
        related_pain_id: [painId],
      },
    };
    onUpdateData((d) => ({
      ...d,
      pain_points: [...d.pain_points, newPain],
      content_hooks: [...d.content_hooks, newHook],
      generation_mode: "manual",
    }));
    onUpdateDraft({
      pain_order: [...draft.pain_order, painId],
      hook_selection_by_pain: { ...draft.hook_selection_by_pain, [painId]: hookId },
    });
  };

  const addHook = () => {
    if (!data || !draft) return;
    const pains = getOrderedPains(data, draft);
    if (pains.length === 0) return;
    const pain = pains[pains.length - 1];
    const existing = getHooksForPain(data, pain.id);
    const versionLabels = ["A版", "B版", "C版", "D版"];
    const hookId = `hook_manual_${Date.now().toString(36)}`;
    const newHook: InsightContentHook = {
      id: hookId,
      related_pain_id: pain.id,
      text: "请编辑内容钩子",
      style: "种草向",
      confidence: 70,
      version_label: versionLabels[existing.length] ?? `${existing.length + 1}版`,
      tags: {
        hook_style: "痛点共鸣",
        platform: ["抖音", "小红书"],
        intensity: "中",
        related_pain_id: [pain.id],
      },
    };
    onUpdateData((d) => ({
      ...d,
      content_hooks: [...d.content_hooks, newHook],
      generation_mode: "manual",
    }));
    onUpdateDraft({
      hook_selection_by_pain: { ...draft.hook_selection_by_pain, [pain.id]: hookId },
    });
  };

  const handleCopyJson = async () => {
    if (!data || !draft) return;
    const payload = { data, draft, product_tags: ctx.product_tags };
    await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFeishuSync = () => {
    onConfirm();
  };

  const canConfirm = (draft?.selected_audience_ids.length ?? 0) > 0 && !!data;
  const orderedPains = data && draft ? getOrderedPains(data, draft) : [];
  const isManuallyEdited = data?.generation_mode === "manual";

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="shrink-0 border-b border-slate-100 px-4 py-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">用户洞察</h2>
              <span className="text-xs text-slate-500">· {ctx.product_name}</span>
              {data && <ConfidenceDot score={data.confidence_overall} />}
              {isManuallyEdited && (
                <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-medium text-purple-700">
                  已人工编辑
                </span>
              )}
            </div>
            {ctx.product_tags && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                  {ctx.product_tags.category.join("/")}
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                  {ctx.product_tags.ingredient.slice(0, 3).join("、")}
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                  {ctx.product_tags.target_audience[0]}
                </span>
              </div>
            )}
          </div>
        </div>

        {data?.warnings && data.warnings.length > 0 && (
          <div className="mt-2 rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] text-amber-900">
            {data.warnings.join(" · ")}
          </div>
        )}
        {data && data.confidence_overall !== null && data.confidence_overall <= 60 && (
          <div className="mt-2 rounded border border-red-200 bg-red-50 px-2 py-1 text-[10px] text-red-800">
            置信度过低
          </div>
        )}
      </header>

      <div className="min-h-0 flex-1 p-2">
        {!data && (
          <div className="flex h-full flex-col items-center justify-center rounded-lg border border-dashed border-slate-200">
            <button
              type="button"
              disabled={isRunning || agentRunBlocked}
              title={agentRunBlocked ? "请配置 OPENAI_API_KEY，或使用顶栏「一键跑通 Demo」" : undefined}
              onClick={onRunInsight}
              className="mt-3 rounded-md bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {isRunning ? "分析中…" : "运行洞察 Agent"}
            </button>
          </div>
        )}

        {data && draft && (
          <div className="grid h-full min-h-0 grid-cols-3 gap-2">
            <Panel title="目标人群">
              <div className="space-y-2">
                {data.audiences.map((aud) => {
                  const selected = draft.selected_audience_ids.includes(aud.id);
                  return (
                    <div
                      key={aud.id}
                      className={`rounded-lg border p-2.5 transition ${
                        selected
                          ? "border-brand-500 bg-brand-50 ring-1 ring-brand-200"
                          : "border-slate-200"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => toggleAudience(aud.id)}
                          className="shrink-0 text-xs text-brand-600 hover:underline"
                        >
                          {selected ? "✓ 已选" : "○ 选择"}
                        </button>
                        <ConfidenceDot score={aud.confidence} />
                      </div>
                      <InlineEdit
                        value={aud.name}
                        onSave={(name) => updateAudience(aud.id, { name })}
                        className="text-xs font-medium text-slate-900"
                      />
                      <InlineEdit
                        value={aud.desc}
                        onSave={(desc) => updateAudience(aud.id, { desc })}
                        multiline
                        className="mt-1 text-[10px] text-slate-600"
                      />
                      <div className="mt-1.5">
                        <InlineEdit
                          value={aud.tags.consumer_trait?.join("、") ?? ""}
                          onSave={(traits) => updateAudience(aud.id, { traits })}
                          className="text-[10px] text-slate-600"
                          placeholder="添加特征标签"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Panel>

            <Panel
              title="场景痛点"
              action={<PanelAddButton label="添加痛点" onClick={addPain} />}
            >
              <ul className="space-y-1.5">
                {orderedPains.map((pain, i) => (
                  <li
                    key={pain.id}
                    className="flex items-start gap-1.5 rounded-lg border border-slate-100 bg-slate-50/80 p-2"
                  >
                    <span className="mt-0.5 shrink-0 font-mono text-[10px] text-slate-400">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <InlineEdit
                        value={pain.text}
                        onSave={(text) => updatePain(pain.id, text)}
                        multiline
                        className="text-xs leading-snug text-slate-800"
                      />
                      <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                        <span className="rounded bg-red-50 px-1 py-0.5 text-red-700">
                          {pain.tags.emotion}
                        </span>
                        <span className="text-slate-500">{pain.tags.frequency}</span>
                        <SourcePopover
                          detail={pain.tags.source_detail}
                          sources={pain.tags.source_type}
                        />
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col gap-0.5">
                      <button
                        type="button"
                        onClick={() => movePain(pain.id, -1)}
                        className="rounded border border-slate-200 px-1.5 text-[10px] hover:bg-white"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => movePain(pain.id, 1)}
                        className="rounded border border-slate-200 px-1.5 text-[10px] hover:bg-white"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => removePain(pain.id)}
                        className="rounded border border-red-200 px-1.5 text-[10px] text-red-600 hover:bg-red-50"
                      >
                        ✕
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel
              title="内容钩子"
              action={<PanelAddButton label="添加钩子" onClick={addHook} />}
            >
              <div className="space-y-2">
                {orderedPains.map((pain) => {
                  const hooks = getHooksForPain(data, pain.id);
                  const selectedId = draft.hook_selection_by_pain[pain.id] ?? hooks[0]?.id;
                  const selected = hooks.find((h) => h.id === selectedId) ?? hooks[0];
                  return (
                    <div
                      key={pain.id}
                      className="rounded-lg border border-brand-100 bg-brand-50/40 p-2"
                    >
                      <div className="flex items-center gap-1.5">
                        <p className="min-w-0 flex-1 truncate text-[10px] leading-4 text-slate-500">
                          痛点：{pain.text}
                        </p>
                        {hooks.length > 1 ? (
                          <select
                            value={selectedId}
                            onChange={(e) => selectHook(pain.id, e.target.value)}
                            className="h-4 w-11 shrink-0 cursor-pointer rounded border border-slate-200 bg-white px-0.5 text-[9px] leading-4 text-slate-500"
                            aria-label="选择钩子版本"
                          >
                            {hooks.map((h) => (
                              <option key={h.id} value={h.id}>
                                {h.version_label ?? h.style}
                              </option>
                            ))}
                          </select>
                        ) : (
                          selected && (
                            <span className="shrink-0 text-[9px] leading-4 text-slate-400">
                              {selected.version_label ?? selected.style}
                            </span>
                          )
                        )}
                      </div>
                      {selected && (
                        <div className="mt-1.5">
                          <div className="flex items-start gap-1.5">
                            <InlineEdit
                              value={selected.text}
                              onSave={(text) => updateHook(selected.id, { text })}
                              multiline
                              className="min-w-0 flex-1 text-xs leading-snug text-slate-800"
                            />
                            <ConfidenceDot score={selected.confidence} />
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1 text-[10px] text-slate-500">
                            <span>{selected.tags.platform.join("/")}</span>
                            <span>·</span>
                            <span>{selected.tags.intensity}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Panel>
          </div>
        )}
      </div>

      {data && draft && (
        <footer className="shrink-0 flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5">
          <p className="text-[10px] text-slate-400">
            已选 {draft.selected_audience_ids.length} 人群 · {orderedPains.length} 痛点 ·{" "}
            {Object.keys(draft.hook_selection_by_pain).length} 钩子
            {isManuallyEdited && " · 含人工修改"}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isRunning || agentRunBlocked}
              title={agentRunBlocked ? "请配置 OPENAI_API_KEY，或使用顶栏「一键跑通 Demo」" : undefined}
              onClick={onRunInsight}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-xs hover:bg-slate-50 disabled:opacity-50"
            >
              重新生成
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
              disabled={!canConfirm || synced}
              onClick={handleFeishuSync}
              className={`rounded-md px-3 py-1.5 text-xs disabled:opacity-50 ${
                synced
                  ? "cursor-default bg-emerald-600 text-white"
                  : "bg-brand-600 text-white hover:bg-brand-700"
              }`}
            >
              {synced ? "已同步" : "确认并同步飞书"}
            </button>
          </div>
        </footer>
      )}
    </div>
  );
}
