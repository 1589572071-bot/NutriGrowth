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
import type { ViolationCase } from "@/lib/types/library";

const emptyCase = (): ViolationCase => ({
  id: "",
  title: "",
  product_id: "ntl-calcium-iron-zinc",
  original_text: "",
  risk_items: [{ level: "high", original: "", rule: "" }],
  compliant_version: "",
  lesson: "",
});

export function ViolationCasesTab() {
  const {
    violationCases,
    products,
    searchQuery,
    createViolationCase,
    updateViolationCase,
    deleteViolationCase,
  } = useLibraryStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ViolationCase | null>(null);
  const [form, setForm] = useState<ViolationCase>(emptyCase());

  const filtered = violationCases.filter(
    (c) =>
      c.title.includes(searchQuery) ||
      c.original_text.includes(searchQuery) ||
      c.lesson.includes(searchQuery)
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyCase());
    setModalOpen(true);
  };

  const openEdit = (c: ViolationCase) => {
    setEditing(c);
    setForm({ ...c });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.title.trim()) return;
    if (editing) {
      await updateViolationCase(editing.id, form);
    } else {
      await createViolationCase({ ...form, id: `case-${Date.now()}` });
    }
    setModalOpen(false);
  };

  const [copiedCaseId, setCopiedCaseId] = useState<string | null>(null);

  const copyViolationText = async (caseId: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedCaseId(caseId);
    setTimeout(() => setCopiedCaseId(null), 2000);
  };

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <button
          type="button"
          onClick={openCreate}
          className="rounded-md bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700"
        >
          + 新增违规案例
        </button>
      </div>

      <div className="space-y-3">
        {filtered.map((c) => (
          <div key={c.id} className="card">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <p className="font-semibold text-slate-900">{c.title}</p>
                <p className="mt-2 rounded-md bg-red-50 p-2 text-sm text-red-800">
                  违规原文：{c.original_text}
                </p>
                <p className="mt-2 rounded-md bg-brand-50 p-2 text-sm text-brand-800">
                  合规改写：{c.compliant_version}
                </p>
                <p className="mt-2 text-xs text-slate-500">教训：{c.lesson}</p>
              </div>
              <ActionButtons
                onEdit={() => openEdit(c)}
                onDelete={() => {
                  if (confirm(`确定删除「${c.title}」？`)) {
                    deleteViolationCase(c.id);
                  }
                }}
                extra={
                  <button
                    type="button"
                    onClick={() => copyViolationText(c.id, c.original_text)}
                    className="rounded px-2 py-1 text-xs text-amber-700 hover:bg-amber-50"
                  >
                    {copiedCaseId === c.id ? "已复制 ✓" : "复制违规原文"}
                  </button>
                }
              />
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={modalOpen}
        title={editing ? "编辑违规案例" : "新增违规案例"}
        onClose={() => setModalOpen(false)}
      >
        <div className="space-y-3">
          <FormField label="案例标题">
            <input
              className={inputClass}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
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
          <FormField label="违规原文">
            <textarea
              className={textareaClass}
              rows={3}
              value={form.original_text}
              onChange={(e) => setForm({ ...form, original_text: e.target.value })}
            />
          </FormField>
          <FormField label="合规改写版">
            <textarea
              className={textareaClass}
              rows={3}
              value={form.compliant_version}
              onChange={(e) =>
                setForm({ ...form, compliant_version: e.target.value })
              }
            />
          </FormField>
          <FormField label="案例教训">
            <textarea
              className={textareaClass}
              rows={2}
              value={form.lesson}
              onChange={(e) => setForm({ ...form, lesson: e.target.value })}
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
