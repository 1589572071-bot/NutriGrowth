"use client";

import { useCallback, useMemo, useState, useEffect } from "react";
import { formatDouyinScenesScript } from "@/lib/content/format-script";
import {
  ActionButtons,
  FormField,
  Modal,
  inputClass,
  textareaClass,
} from "@/components/library/shared";
import { useLibraryStore } from "@/lib/store/library-store";
import type { ContentAsset } from "@/lib/types/library";
import type { DouyinScene } from "@/lib/types/content";

const emptyAsset = (): ContentAsset => ({
  id: "",
  title: "",
  platform: "douyin",
  tags: [],
  script_summary: "",
  product_id: "ntl-calcium-iron-zinc",
  created_at: "",
});

const platformLabel = {
  xiaohongshu: "小红书",
  douyin: "抖音",
  live: "直播",
};

export function ContentAssetsTab({
  onRegisterCreate,
}: {
  onRegisterCreate?: (fn: (() => void) | null) => void;
}) {
  const {
    contentAssets,
    products,
    searchQuery,
    createContentAsset,
    updateContentAsset,
    deleteContentAsset,
  } = useLibraryStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ContentAsset | null>(null);
  const [form, setForm] = useState<ContentAsset>(emptyAsset());
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [scenesJson, setScenesJson] = useState("");

  const filtered = contentAssets.filter(
    (a) =>
      a.title.includes(searchQuery) ||
      a.tags.some((t) => t.includes(searchQuery)) ||
      a.script_summary.includes(searchQuery)
  );

  const openCreate = useCallback(() => {
    setEditing(null);
    setForm(emptyAsset());
    setScenesJson("");
    setModalOpen(true);
  }, []);

  useEffect(() => {
    onRegisterCreate?.(openCreate);
    return () => onRegisterCreate?.(null);
  }, [onRegisterCreate, openCreate]);

  const openEdit = (a: ContentAsset) => {
    setEditing(a);
    setForm({ ...a });
    setScenesJson(a.scenes?.length ? JSON.stringify(a.scenes, null, 2) : "");
    setModalOpen(true);
  };

  const parseScenes = (): DouyinScene[] | undefined => {
    if (!scenesJson.trim()) return undefined;
    try {
      const parsed = JSON.parse(scenesJson) as DouyinScene[];
      return Array.isArray(parsed) ? parsed : undefined;
    } catch {
      return undefined;
    }
  };

  const handleSave = async () => {
    if (!form.title.trim()) return;
    const scenes = parseScenes();
    const payload: ContentAsset = {
      ...form,
      scenes,
      duration_seconds: scenes?.length ? form.duration_seconds : undefined,
    };
    if (editing) {
      await updateContentAsset(editing.id, payload);
    } else {
      await createContentAsset({
        ...payload,
        id: `asset-${Date.now()}`,
        created_at: new Date().toISOString(),
      });
    }
    setModalOpen(false);
  };

  const previewMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of filtered) {
      if (a.scenes?.length) {
        map.set(a.id, formatDouyinScenesScript(a.scenes, a.title));
      }
    }
    return map;
  }, [filtered]);

  return (
    <div>
      <div className="mb-4 rounded-lg border border-brand-200 bg-brand-50/60 px-4 py-3 text-xs text-brand-950">
        <p className="font-medium">内容创意库 · 爆款分镜沉淀</p>
        <p className="mt-1 text-brand-900/90">
          抖音条目可含完整 <code className="text-[10px]">scenes[]</code> 分镜（镜头语言 / 叙事 /
          场景 / 声音 / 台词 / 音效 / 花字）。Agent 4 生成时会作为「爆款参考」注入 Prompt。
        </p>
      </div>

      <div className="space-y-3">
        {filtered.map((a) => (
          <div key={a.id} className="card">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-slate-900">{a.title}</p>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs">
                    {platformLabel[a.platform]}
                  </span>
                  {a.scenes?.length ? (
                    <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs text-emerald-800">
                      {a.scenes.length} 镜完整分镜
                    </span>
                  ) : null}
                  {a.conversion_rate != null && (
                    <span className="text-xs text-brand-700">转化率 {a.conversion_rate}%</span>
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-600">{a.script_summary}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {a.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700"
                    >
                      {t}
                    </span>
                  ))}
                </div>
                {previewMap.has(a.id) && (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => setExpandedId(expandedId === a.id ? null : a.id)}
                      className="text-xs font-medium text-brand-600 hover:underline"
                    >
                      {expandedId === a.id ? "收起分镜稿" : "查看分镜稿"}
                    </button>
                    {expandedId === a.id && (
                      <pre className="mt-2 max-h-64 overflow-auto rounded-md bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-700 whitespace-pre-wrap">
                        {previewMap.get(a.id)}
                      </pre>
                    )}
                  </div>
                )}
              </div>
              <ActionButtons
                onEdit={() => openEdit(a)}
                onDelete={() => {
                  if (confirm(`确定删除「${a.title}」？`)) {
                    deleteContentAsset(a.id);
                  }
                }}
              />
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={modalOpen}
        title={editing ? "编辑内容创意" : "沉淀内容创意"}
        onClose={() => setModalOpen(false)}
      >
        <div className="space-y-3">
          <FormField label="标题">
            <input
              className={inputClass}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="平台">
              <select
                className={inputClass}
                value={form.platform}
                onChange={(e) =>
                  setForm({
                    ...form,
                    platform: e.target.value as ContentAsset["platform"],
                  })
                }
              >
                <option value="douyin">抖音</option>
                <option value="xiaohongshu">小红书</option>
                <option value="live">直播</option>
              </select>
            </FormField>
            <FormField label="关联产品">
              <select
                className={inputClass}
                value={form.product_id}
                onChange={(e) => setForm({ ...form, product_id: e.target.value })}
              >
                {products.map((p) => (
                  <option key={p.product_id} value={p.product_id}>
                    {p.product_name}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
          <FormField label="脚本摘要">
            <textarea
              className={textareaClass}
              rows={2}
              value={form.script_summary}
              onChange={(e) => setForm({ ...form, script_summary: e.target.value })}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="钩子风格">
              <input
                className={inputClass}
                value={String(form.hook_style ?? "")}
                onChange={(e) => setForm({ ...form, hook_style: e.target.value })}
                placeholder="直击痛点型"
              />
            </FormField>
            <FormField label="转化率 (%)">
              <input
                className={inputClass}
                type="number"
                step="0.1"
                value={form.conversion_rate ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    conversion_rate: e.target.value ? parseFloat(e.target.value) : undefined,
                  })
                }
              />
            </FormField>
          </div>
          <FormField label="标签（逗号分隔）">
            <input
              className={inputClass}
              value={form.tags.join(", ")}
              onChange={(e) =>
                setForm({
                  ...form,
                  tags: e.target.value
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
            />
          </FormField>
          {form.platform === "douyin" && (
            <FormField label="完整分镜 JSON（DouyinScene[] · 可选）">
              <textarea
                className={`${textareaClass} font-mono text-[11px]`}
                rows={8}
                value={scenesJson}
                onChange={(e) => setScenesJson(e.target.value)}
                placeholder='[{"scene_id":1,"time_range":"0-3s","camera":"…",…}]'
              />
              <p className="mt-1 text-[10px] text-slate-500">
                保存后可在列表「查看分镜稿」；Agent 4 会引用完整镜头结构。
              </p>
            </FormField>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="w-full rounded-md bg-brand-600 py-2 text-sm text-white hover:bg-brand-700"
          >
            保存
          </button>
        </div>
      </Modal>
    </div>
  );
}
