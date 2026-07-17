"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ActionButtons,
  FormField,
  Modal,
  inputClass,
  textareaClass,
} from "@/components/library/shared";
import { getProductStatusLabel } from "@/lib/catalog/product-labels";
import { useLibraryStore } from "@/lib/store/library-store";
import type { Product, ProductStatus } from "@/lib/types";

const emptyProduct = (): Product => ({
  product_id: "",
  sku_code: "",
  product_name: "",
  brand: "",
  category: "",
  product_type: "",
  status: "draft",
  agent_pipeline_ready: false,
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

export function ProductsTab({
  onRegisterCreate,
}: {
  onRegisterCreate?: (fn: (() => void) | null) => void;
}) {
  const { products, searchQuery, createProduct, updateProduct, deleteProduct, loadAll } =
    useLibraryStore();
  const [catalogRows, setCatalogRows] = useState<Product[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<Product>(emptyProduct());

  useEffect(() => {
    fetch("/api/catalog/products")
      .then((r) => r.json())
      .then((data: { products: Product[] }) => setCatalogRows(data.products ?? []))
      .catch(() => setCatalogRows(products));
  }, [products]);

  const rows = catalogRows.length > 0 ? catalogRows : products;

  const filtered = rows.filter(
    (p) =>
      p.product_name.includes(searchQuery) ||
      p.category.includes(searchQuery) ||
      p.brand.includes(searchQuery) ||
      p.sku_code.includes(searchQuery)
  );

  const openCreate = useCallback(() => {
    setEditing(null);
    setForm(emptyProduct());
    setModalOpen(true);
  }, []);

  useEffect(() => {
    onRegisterCreate?.(openCreate);
    return () => onRegisterCreate?.(null);
  }, [onRegisterCreate, openCreate]);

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
        sku_code: form.sku_code || `SKU-${Date.now().toString(36).slice(-6).toUpperCase()}`,
      });
    }
    setModalOpen(false);
    await loadAll();
  };

  return (
    <div>
      <p className="mb-3 text-xs text-slate-500">
        主数据表 · agent-db / library.products · 选品页从此读取
      </p>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-slate-500">
              <th className="pb-2 pr-3">SKU</th>
              <th className="pb-2 pr-3">产品名称</th>
              <th className="pb-2 pr-3">品牌</th>
              <th className="pb-2 pr-3">品类</th>
              <th className="pb-2 pr-3">类型</th>
              <th className="pb-2 pr-3">状态</th>
              <th className="pb-2 pr-3">Agent</th>
              <th className="pb-2 pr-3">允许表述</th>
              <th className="pb-2">操作</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.product_id} className="border-b border-slate-100">
                <td className="py-3 pr-3 font-mono text-[11px] text-slate-600">{p.sku_code}</td>
                <td className="py-3 pr-3">
                  <p className="font-medium text-slate-900">{p.product_name}</p>
                  <p className="text-[10px] text-slate-400">{p.product_id}</p>
                </td>
                <td className="py-3 pr-3">{p.brand}</td>
                <td className="py-3 pr-3">{p.category}</td>
                <td className="py-3 pr-3 text-xs">{p.product_type}</td>
                <td className="py-3 pr-3">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs">
                    {getProductStatusLabel(p.status)}
                  </span>
                </td>
                <td className="py-3 pr-3">
                  {p.agent_pipeline_ready ? (
                    <span className="rounded bg-violet-50 px-2 py-0.5 text-xs text-violet-800">
                      Demo 就绪
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">元数据</span>
                  )}
                </td>
                <td className="max-w-[200px] truncate py-3 pr-3 text-xs text-brand-700">
                  {p.allowed_claims.join("、")}
                </td>
                <td className="py-3">
                  <ActionButtons
                    onEdit={() => openEdit(p)}
                    onDelete={() => {
                      if (confirm(`确定删除「${p.product_name}」？`)) {
                        void deleteProduct(p.product_id).then(() => loadAll());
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
        title={editing ? "编辑产品" : "新增产品"}
        onClose={() => setModalOpen(false)}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="SKU 编码">
              <input
                className={inputClass}
                value={form.sku_code}
                onChange={(e) => setForm({ ...form, sku_code: e.target.value })}
                placeholder="NTL-XXX-001"
              />
            </FormField>
            <FormField label="状态">
              <select
                className={inputClass}
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as ProductStatus })
                }
              >
                <option value="active">在售</option>
                <option value="draft">草稿</option>
                <option value="archived">已下架</option>
              </select>
            </FormField>
          </div>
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
            onClick={() => void handleSave()}
            className="w-full rounded-md bg-brand-600 py-2 text-sm text-white hover:bg-brand-700"
          >
            保存
          </button>
        </div>
      </Modal>
    </div>
  );
}
