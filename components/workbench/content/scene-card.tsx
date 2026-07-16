"use client";

import { useEffect, useState } from "react";
import type { DouyinScene } from "@/lib/types/content";
import type { FieldComplianceHit, SceneComplianceLevel } from "@/lib/content/scene-compliance";
import {
  hitHighlightClass,
  splitHighlightedText,
} from "@/lib/content/scene-compliance";

const VOICE_OPTIONS = ["画外音", "同期声", "旁白"] as const;

function RowField({
  icon,
  label,
  children,
}: {
  icon: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-x-2 border-b border-slate-50 py-1 last:border-0">
      <span className="pt-1 text-[10px] leading-none text-slate-500">
        {icon} {label}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function PlainInput({
  value,
  onSave,
  placeholder = "",
  multiline = false,
  readOnly = false,
}: {
  value: string;
  onSave: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  readOnly?: boolean;
}) {
  const [local, setLocal] = useState(value);
  useEffect(() => setLocal(value), [value]);
  const commit = () => {
    if (readOnly) return;
    const t = local.trim();
    if (t !== value) onSave(t || value);
  };
  const cls =
    "w-full rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] leading-snug focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-200";
  if (readOnly) {
    return (
      <p className="rounded border border-transparent bg-slate-50/80 px-1.5 py-0.5 text-[11px] leading-snug text-slate-700">
        {value || placeholder || "—"}
      </p>
    );
  }
  if (multiline) {
    return (
      <textarea
        value={local}
        rows={1}
        placeholder={placeholder}
        onChange={(e) => setLocal(e.target.value)}
        onBlur={commit}
        className={`${cls} max-h-12 resize-none overflow-y-auto`}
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
      className={cls}
    />
  );
}

function HighlightPreview({
  text,
  hits,
  field,
}: {
  text: string;
  hits: FieldComplianceHit[];
  field: FieldComplianceHit["field"];
}) {
  const segments = splitHighlightedText(text, hits, field);
  if (!text || !segments.some((s) => s.hit)) return null;
  return (
    <p className="mb-0.5 rounded bg-slate-50 px-1 py-0.5 text-[10px] leading-relaxed">
      {segments.map((seg, i) =>
        seg.hit ? (
          <span key={i} className={`rounded px-0.5 ${hitHighlightClass(seg.hit)}`}>
            {seg.text}
          </span>
        ) : (
          <span key={i}>{seg.text}</span>
        )
      )}
    </p>
  );
}

function HitNotes({
  hits,
  field,
  onApplyFix,
}: {
  hits: FieldComplianceHit[];
  field: FieldComplianceHit["field"];
  onApplyFix?: (hit: FieldComplianceHit) => void;
}) {
  const list = hits.filter((h) => h.field === field && h.status !== "whitelist");
  if (!list.length) return null;
  return (
    <ul className="mt-0.5 space-y-0.5">
      {list.map((h) => (
        <li key={h.id} className="flex flex-wrap items-center gap-1 text-[10px] text-slate-600">
          <span>{h.message}</span>
          {h.status === "blocked" && h.suggestion && onApplyFix && (
            <button
              type="button"
              onClick={() => onApplyFix(h)}
              className="text-brand-600 hover:underline"
            >
              替换为「{h.suggestion}」
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

export interface SceneCardProps {
  scene: DouyinScene;
  index: number;
  hits: FieldComplianceHit[];
  complianceLevel: SceneComplianceLevel;
  expanded: boolean;
  highlighted: boolean;
  onToggle: () => void;
  onPatch: (patch: Partial<DouyinScene>) => void;
  onDelete: () => void;
  onApplyFix: (hit: FieldComplianceHit) => void;
  readOnly?: boolean;
}

export function SceneCard({
  scene,
  index,
  hits,
  complianceLevel,
  expanded,
  highlighted,
  onToggle,
  onPatch,
  onDelete,
  onApplyFix,
  readOnly = false,
}: SceneCardProps) {
  const sceneSummary = scene.scene_setting
    ? scene.scene_setting.split("，")[0]
    : "未设定场景";

  const badge =
    complianceLevel === "blocked"
      ? "🔴 需修改"
      : complianceLevel === "warning"
        ? "🟡 含平替词"
        : "🟢 安全";

  return (
    <div
      id={`scene-card-${scene.scene_id}`}
      className={`rounded-md border bg-white transition ${
        highlighted ? "border-brand-400 ring-2 ring-brand-100" : "border-slate-200"
      }`}
    >
      <div className="flex items-center gap-1.5 px-2 py-1">
        <button
          type="button"
          onClick={onToggle}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
        >
          <span className="text-[10px] text-slate-400">{expanded ? "▼" : "▶"}</span>
          <span className="text-[11px] font-medium text-slate-800">分镜 {index + 1}</span>
          <span className="font-mono text-[10px] text-slate-500">{scene.time_range}</span>
          <span className="truncate text-[10px] text-slate-400">场景：{sceneSummary}</span>
          <span
            className={`shrink-0 rounded px-1 py-px text-[10px] ${
              complianceLevel === "blocked"
                ? "bg-red-50 text-red-700"
                : complianceLevel === "warning"
                  ? "bg-amber-50 text-amber-800"
                  : "bg-emerald-50 text-emerald-700"
            }`}
          >
            {badge}
          </span>
        </button>
        {!readOnly && (
          <button
            type="button"
            onClick={onDelete}
            className="shrink-0 rounded px-1 py-px text-[10px] text-slate-400 hover:bg-red-50 hover:text-red-600"
            title="删除分镜"
          >
            🗑️
          </button>
        )}
      </div>

      {expanded && (
        <div className="border-t border-slate-100 px-2 pb-1.5 pt-0.5">
          <RowField icon="🎬" label="镜头">
            <PlainInput
              value={scene.camera}
              onSave={(camera) => onPatch({ camera })}
              readOnly={readOnly}
            />
          </RowField>
          <RowField icon="🏠" label="场景">
            <PlainInput
              value={scene.scene_setting}
              onSave={(scene_setting) => onPatch({ scene_setting })}
              readOnly={readOnly}
            />
          </RowField>
          <RowField icon="📝" label="叙事">
            <HighlightPreview text={scene.narrative} hits={hits} field="narrative" />
            <PlainInput
              value={scene.narrative}
              onSave={(narrative) => onPatch({ narrative })}
              multiline
              placeholder="剧本叙述句"
              readOnly={readOnly}
            />
            <HitNotes hits={hits} field="narrative" onApplyFix={readOnly ? undefined : onApplyFix} />
          </RowField>
          <RowField icon="🎙️" label="人声">
            <div className="flex gap-1">
              {readOnly ? (
                <p className="rounded bg-slate-50/80 px-1.5 py-0.5 text-[11px] text-slate-700">
                  {scene.voice_type || "无"}
                  {scene.voice_character ? `（${scene.voice_character}）` : ""}
                </p>
              ) : (
                <>
                  <select
                    value={scene.voice_type ?? ""}
                    onChange={(e) => onPatch({ voice_type: e.target.value })}
                    className="rounded border border-slate-200 bg-white px-1 py-0.5 text-[11px]"
                  >
                    <option value="">无</option>
                    {VOICE_OPTIONS.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <PlainInput
                    value={scene.voice_character ?? ""}
                    onSave={(voice_character) => onPatch({ voice_character })}
                    placeholder="角色"
                  />
                </>
              )}
            </div>
          </RowField>
          <RowField icon="💬" label="台词">
            <HighlightPreview text={scene.dialogue ?? ""} hits={hits} field="dialogue" />
            <PlainInput
              value={scene.dialogue ?? ""}
              onSave={(dialogue) => onPatch({ dialogue })}
              multiline
              placeholder="无"
              readOnly={readOnly}
            />
            <HitNotes hits={hits} field="dialogue" onApplyFix={readOnly ? undefined : onApplyFix} />
          </RowField>
          <RowField icon="🔊" label="音效">
            <PlainInput
              value={scene.sfx ?? ""}
              onSave={(sfx) => onPatch({ sfx })}
              placeholder="无"
              readOnly={readOnly}
            />
          </RowField>
          <RowField icon="✏️" label="花字">
            <HighlightPreview text={scene.on_screen_text ?? ""} hits={hits} field="on_screen_text" />
            <PlainInput
              value={scene.on_screen_text ?? ""}
              onSave={(on_screen_text) => onPatch({ on_screen_text })}
              placeholder="无"
              readOnly={readOnly}
            />
            <HitNotes hits={hits} field="on_screen_text" onApplyFix={readOnly ? undefined : onApplyFix} />
          </RowField>
        </div>
      )}
    </div>
  );
}
