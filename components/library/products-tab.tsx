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
import type { Product } from "@/lib/types";

const emptyProduct = (): Product => ({
  product_id: "",
  product_name: "",
  brand: "",
  category: "",
  product_type: "",
  ingredients: [{ name: "", amount: "" }],
  allowed_claims: [""],
  forbidden_claims: [""],
  mandatory_labels: [""],
  target_audience_tags: [""],
  scenes: [""],
  description: "",
});

function parseLines(value: string) {
  return value
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function ProductsTab() {
  const { products, searchQuery, createProduct, updateProduct, deleteProduct } =
    useLibraryStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<Product>(emptyProduct());

  const filtered = products.filter(
    (p) =>
      p.product_name.includes(searchQuery) ||
      p.category.includes(searchQuery) ||
      p.brand.includes(searchQuery)
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyProduct());
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({ ...p });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.product_name.trim()) return;
    if (editing) {
      await updateProduct(editing.product_id, form);
    } else {
      await createProduct({
        ...form,
        product_id: form.product_id || `prod-${Date.now()}`,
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
          + 新增产品
        </button>
      </div>

      <div className="space-y-3">
        {filtered.map((p) => (
          <div key={p.product_id} className="card">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold text-slate-900">{p.product_name}</p>
                <p className="text-xs text-slate-500">
                  {p.brand} · {p.category} · {p.product_type}
                </p>
                <p className="mt-2 text-sm text-slate-600">{p.description}</p>
                <p className="mt-1 text-xs text-brand-700">
                  允许：{p.allowed_claims.join("、")}
                </p>
                <p className="text-xs text-red-600">
                  禁止：{p.forbidden_claims.join("、")}
                </p>
              </div>
              <ActionButtons
                onEdit={() => openEdit(p)}
                onDelete={() => {
                  if (confirm(`确定删除「${p.product_name}」？`)) {
                    deleteProduct(p.product_id);
                  }
                }}
              />
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={modalOpen}
        title={editing ? "编辑产品" : "新增产品"}
        onClose={() => setModalOpen(false)}
      >
        <div className="space-y-3">
          <FormField label="产品名称">
            <input
              className={inputClass}
              value={form.product_name}
              onChange={(e) => setForm({ ...form, product_name: e.target.value })}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="品牌">
              <input
                className={inputClass}
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
              />
            </FormField>
            <FormField label="品类">
              <input
                className={inputClass}
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
            </FormField>
          </div>
          <FormField label="产品类型">
            <input
              className={inputClass}
              value={form.product_type}
              onChange={(e) => setForm({ ...form, product_type: e.target.value })}
            />
          </FormField>
          <FormField label="描述">
            <textarea
              className={textareaClass}
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </FormField>
          <FormField label="允许表述（每行一条）">
            <textarea
              className={textareaClass}
              rows={3}
              value={form.allowed_claims.join("\n")}
              onChange={(e) =>
                setForm({ ...form, allowed_claims: parseLines(e.target.value) })
              }
            />
          </FormField>
          <FormField label="禁止表述（每行一条）">
            <textarea
              className={textareaClass}
              rows={3}
              value={form.forbidden_claims.join("\n")}
              onChange={(e) =>
                setForm({ ...form, forbidden_claims: parseLines(e.target.value) })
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
