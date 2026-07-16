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
import type { ComplianceRule } from "@/lib/types/library";

const emptyRule = (): ComplianceRule => ({
  id: "",
  keyword: "",
  level: "high",
  category: "医疗化",
  suggestion: "",
});

export function ComplianceRulesTab() {
  const {
    complianceRules,
    searchQuery,
    createComplianceRule,
    updateComplianceRule,
    deleteComplianceRule,
  } = useLibraryStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ComplianceRule | null>(null);
  const [form, setForm] = useState<ComplianceRule>(emptyRule());

  const filtered = complianceRules.filter(
    (r) =>
      r.keyword.includes(searchQuery) ||
      r.category.includes(searchQuery) ||
      r.suggestion.includes(searchQuery)
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyRule());
    setModalOpen(true);
  };

  const openEdit = (r: ComplianceRule) => {
    setEditing(r);
    setForm({ ...r });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.keyword.trim()) return;
    if (editing) {
      await updateComplianceRule(editing.id, form);
    } else {
      await createComplianceRule({ ...form, id: `rule-${Date.now()}` });
    }
    setModalOpen(false);
  };

  const levelColor = {
    high: "bg-red-50 text-red-800",
    medium: "bg-amber-50 text-amber-800",
    low: "bg-slate-50 text-slate-700",
  };

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <button
          type="button"
          onClick={openCreate}
          className="rounded-md bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700"
        >
          + 新增规则
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-slate-500">
              <th className="pb-2 pr-4">词条</th>
              <th className="pb-2 pr-4">等级</th>
              <th className="pb-2 pr-4">类别</th>
              <th className="pb-2 pr-4">修改建议</th>
              <th className="pb-2">操作</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.id} className="border-b border-slate-100">
                <td className="py-3 pr-4 font-medium">{r.keyword}</td>
                <td className="py-3 pr-4">
                  <span
                    className={`rounded px-2 py-0.5 text-xs ${levelColor[r.level]}`}
                  >
                    {r.level}
                  </span>
                </td>
                <td className="py-3 pr-4">{r.category}</td>
                <td className="py-3 pr-4 text-slate-600">{r.suggestion}</td>
                <td className="py-3">
                  <ActionButtons
                    onEdit={() => openEdit(r)}
                    onDelete={() => {
                      if (confirm(`确定删除规则「${r.keyword}」？`)) {
                        deleteComplianceRule(r.id);
                      }
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        title={editing ? "编辑合规规则" : "新增合规规则"}
        onClose={() => setModalOpen(false)}
      >
        <div className="space-y-3">
          <FormField label="词条">
            <input
              className={inputClass}
              value={form.keyword}
              onChange={(e) => setForm({ ...form, keyword: e.target.value })}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="等级">
              <select
                className={inputClass}
                value={form.level}
                onChange={(e) =>
                  setForm({
                    ...form,
                    level: e.target.value as ComplianceRule["level"],
                  })
                }
              >
                <option value="high">high</option>
                <option value="medium">medium</option>
                <option value="low">low</option>
              </select>
            </FormField>
            <FormField label="类别">
              <select
                className={inputClass}
                value={form.category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    category: e.target.value as ComplianceRule["category"],
                  })
                }
              >
                <option value="医疗化">医疗化</option>
                <option value="绝对化">绝对化</option>
                <option value="功效越界">功效越界</option>
                <option value="强制标注">强制标注</option>
              </select>
            </FormField>
          </div>
          <FormField label="修改建议">
            <textarea
              className={textareaClass}
              rows={3}
              value={form.suggestion}
              onChange={(e) => setForm({ ...form, suggestion: e.target.value })}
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
