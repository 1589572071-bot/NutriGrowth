"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  nutritionConfidenceDotClass,
  nutritionConfidenceLabel,
  nutritionConfidenceLevel,
} from "@/lib/nutrition/utils";

export function EditableField({
  value,
  onSave,
  multiline = false,
  rows = 2,
  className = "",
  placeholder = "",
  inline = false,
  chatRef,
}: {
  value: string;
  onSave: (value: string) => void;
  multiline?: boolean;
  rows?: number;
  className?: string;
  placeholder?: string;
  /** 单行紧凑样式，适合与标签并排 */
  inline?: boolean;
  /** Add to chat 组件定位 */
  chatRef?: string;
}) {
  const [local, setLocal] = useState(value);

  useEffect(() => {
    setLocal(value);
  }, [value]);

  const commit = () => {
    const trimmed = local.trim();
    if (trimmed !== value) onSave(trimmed || value);
  };

  const baseClass = inline
    ? "min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 py-0.5 text-[11px] text-inherit transition hover:border-slate-200 hover:bg-white/60 focus:border-brand-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-200"
    : "w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 shadow-sm transition focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-200";

  if (multiline) {
    return (
      <textarea
        value={local}
        rows={rows}
        placeholder={placeholder}
        data-chat-ref={chatRef}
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
      data-chat-ref={chatRef}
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

/** 带角色标签的编辑区（区分话术 / 场景 / 科学依据） */
export function LabeledField({
  label,
  hint,
  tone = "default",
  children,
}: {
  label: string;
  hint?: string;
  tone?: "copy" | "science" | "hook" | "default";
  children: ReactNode;
}) {
  const toneClass =
    tone === "copy"
      ? "text-brand-700"
      : tone === "science"
        ? "text-sky-700"
        : tone === "hook"
          ? "text-slate-700"
          : "text-slate-600";

  return (
    <div className="mt-1.5 first:mt-0">
      <div className="mb-0.5 flex items-baseline justify-between gap-1">
        <span className={`text-[10px] font-medium ${toneClass}`}>{label}</span>
        {hint && <span className="text-[9px] text-slate-400">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

/** 宣称文案 + 只读置信度并排 */
export function ClaimTextWithConfidence({
  text,
  confidence,
  onSaveText,
  tone = "registered",
  chatRef,
}: {
  text: string;
  confidence?: number;
  onSaveText: (text: string) => void;
  tone?: "registered" | "scientific" | "redline";
  chatRef?: string;
}) {
  const toneClass =
    tone === "registered"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : tone === "scientific"
        ? "border-sky-200 bg-sky-50 text-sky-900"
        : "border-red-200 bg-red-50 text-red-900";

  const confidenceLevel =
    confidence !== undefined ? nutritionConfidenceLevel(confidence) : null;

  return (
    <div className={`flex items-center gap-2 rounded-md border px-2 py-1 ${toneClass}`}>
      <EditableField value={text} onSave={onSaveText} inline placeholder="编辑表述" chatRef={chatRef} />
      {confidenceLevel && (
        <span
          className={`inline-block h-2 w-2 shrink-0 rounded-full ${nutritionConfidenceDotClass(confidenceLevel)}`}
          title={nutritionConfidenceLabel(confidenceLevel)}
          aria-label={nutritionConfidenceLabel(confidenceLevel)}
        />
      )}
    </div>
  );
}
