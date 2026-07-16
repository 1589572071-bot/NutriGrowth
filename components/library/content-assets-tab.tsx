"use client";

import { useState } from "react";
import {
  ActionButtons,
  FormField,
  Modal,
  inputClass,
  textareaClass,
} from "@/components/library/shared";
import { useLibraryStore } from "@/lib/store/library-store";
import type { ContentAsset } from "@/lib/types/library";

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

export function ContentAssetsTab() {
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

  const filtered = contentAssets.filter(
    (a) =>
      a.title.includes(searchQuery) ||
      a.tags.some((t) => t.includes(searchQuery)) ||
      a.script_summary.includes(searchQuery)
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyAsset());
    setModalOpen(true);
  };

  const openEdit = (a: ContentAsset) => {
    setEditing(a);
    setForm({ ...a });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.title.trim()) return;
    if (editing) {
      await updateContentAsset(editing.id, form);
    } else {
      await createContentAsset({
        ...form,
        id: `asset-${Date.now()}`,
        created_at: new Date().toISOString(),
      });
    }
    setModalOpen(false);
  };

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <button
          type="button"
          onClick={openCreate}
          className="rounded-md bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700"
        >
          + 新增内容资产
        </button>
      </div>

      <div className="space-y-3">
        {filtered.map((a) => (
          <div key={a.id} className="card">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-slate-900">{a.title}</p>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs">
                    {platformLabel[a.platform]}
                  </span>
                  {a.conversion_rate && (
                    <span className="text-xs text-brand-700">
                      转化率 {a.conversion_rate}%
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-600">{a.script_summary}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {a.tags.map((t) => (
                    <span key={t} className="rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700">
                      {t}
                    </span>
                  ))}
                </div>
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
        title={editing ? "编辑内容资产" : "新增内容资产"}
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
              rows={3}
              value={form.script_summary}
              onChange={(e) => setForm({ ...form, script_summary: e.target.value })}
            />
          </FormField>
          <FormField label="标签（逗号分隔）">
            <input
              className={inputClass}
              value={form.tags.join(", ")}
              onChange={(e) =>
                setForm({
                  ...form,
                  tags: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                })
              }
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
                  conversion_rate: e.target.value
                    ? parseFloat(e.target.value)
                    : undefined,
                })
              }
            />
          </FormField>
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
