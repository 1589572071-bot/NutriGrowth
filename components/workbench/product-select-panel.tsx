"use client";

import { useMemo, useState } from "react";
import {
  INTERNAL_PROGRESS_CLASS,
  resolveInternalProductProgress,
  type InternalProductProgress,
} from "@/lib/workflow/internal-product-progress";
import { getProductStatusLabel } from "@/lib/catalog/product-labels";
import type { Product } from "@/lib/types";

interface ProductSelectPanelProps {
  products: Product[];
  selectedId: string;
  progressByProductId: Record<string, InternalProductProgress>;
  onSelect: (id: string) => void;
  onStart: () => void;
  onResetGlobal?: () => void;
}

export function ProductSelectPanel({
  products,
  selectedId,
  progressByProductId,
  onSelect,
  onStart,
  onResetGlobal,
}: ProductSelectPanelProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("全部");
  const [pipelineOnly, setPipelineOnly] = useState(false);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ["全部", ...Array.from(set)];
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchCategory = category === "全部" || p.category === category;
      const matchPipeline = !pipelineOnly || p.agent_pipeline_ready;
      const matchSearch =
        !q ||
        p.product_name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.sku_code.toLowerCase().includes(q) ||
        p.product_id.toLowerCase().includes(q);
      return matchCategory && matchPipeline && matchSearch;
    });
  }, [products, search, category, pipelineOnly]);

  const selected = products.find((p) => p.product_id === selectedId);
  const selectedProgress = selectedId ? progressByProductId[selectedId] : undefined;

  const enterLabel =
    selectedProgress?.status === "completed"
      ? "查看协同 →"
      : selectedProgress?.status === "in_progress"
        ? "继续流程 →"
        : "进入协同 →";

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="shrink-0 border-b border-slate-100 px-4 py-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-medium text-brand-700">内部协同 · 产品主数据</p>
            <h2 className="text-sm font-semibold text-slate-900">选择产品</h2>
            <p className="mt-1 text-[10px] text-slate-500">共 {products.length} 款 SKU</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索产品 / 品牌 / SKU"
              className="w-52 rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-brand-400 focus:ring-1 focus:ring-brand-200 sm:w-60"
            />
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={pipelineOnly}
                onChange={(e) => setPipelineOnly(e.target.checked)}
                className="rounded border-slate-300"
              />
              仅 Demo 就绪
            </label>
            {onResetGlobal && (
              <button
                type="button"
                onClick={onResetGlobal}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
              >
                重置演示
              </button>
            )}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-2.5 py-1 text-xs transition ${
                category === cat
                  ? "bg-brand-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-auto p-4">
        {filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400">未找到匹配产品</div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((p) => {
              const progress =
                progressByProductId[p.product_id] ??
                resolveInternalProductProgress(undefined, false);
              const isSelected = selectedId === p.product_id;

              return (
                <button
                  key={p.product_id}
                  type="button"
                  onClick={() => onSelect(p.product_id)}
                  className={`flex min-h-[148px] flex-col rounded-xl border p-4 text-left transition ${
                    isSelected
                      ? "border-brand-500 bg-brand-50/80 shadow-md ring-2 ring-brand-200"
                      : "border-slate-200 bg-white hover:border-brand-200 hover:shadow-sm"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900">
                        {p.product_name}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {p.brand} · {p.category}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] ${INTERNAL_PROGRESS_CLASS[progress.status]}`}
                    >
                      {progress.label}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] ${
                        p.status === "active"
                          ? "bg-emerald-50 text-emerald-800"
                          : p.status === "draft"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {getProductStatusLabel(p.status)}
                    </span>
                    {p.agent_pipeline_ready ? (
                      <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[10px] text-violet-800">
                        Demo 就绪
                      </span>
                    ) : (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                        元数据
                      </span>
                    )}
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                      {p.product_type}
                    </span>
                  </div>

                  <div className="mt-auto flex items-end justify-between gap-2 pt-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] text-slate-400">{p.sku_code}</p>
                      {p.list_price && (
                        <p className="text-xs font-medium text-brand-700">¥{p.list_price}</p>
                      )}
                    </div>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        isSelected
                          ? "border-brand-600 bg-brand-600 text-white"
                          : "border-slate-300 bg-white"
                      }`}
                      aria-hidden
                    >
                      {isSelected ? "✓" : ""}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <footer className="shrink-0 space-y-2 border-t border-slate-100 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            显示 {filtered.length} / {products.length} 款
            {selected && (
              <span className="ml-2 text-brand-700">已选：{selected.product_name}</span>
            )}
          </span>
          {selected && !selected.agent_pipeline_ready && (
            <span className="text-amber-700">
              提示：该产品 Agent 种子未配置，Demo 将 fallback 至钙铁锌
            </span>
          )}
        </div>
        <p className="text-[10px] leading-relaxed text-slate-500">
          Path 1：选品 → 洞察 → 营养 → 达人初选 → 交付审核 → Path 3 复盘回写
        </p>
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!selectedId}
            onClick={onStart}
            className="rounded-md bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {enterLabel}
          </button>
        </div>
      </footer>
    </div>
  );
}
