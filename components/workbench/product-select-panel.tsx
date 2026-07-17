"use client";

import { useMemo, useState } from "react";
import {
  INTERNAL_PROGRESS_CLASS,
  resolveInternalProductProgress,
  type InternalProductProgress,
} from "@/lib/workflow/internal-product-progress";
import type { Product } from "@/lib/types";

const PAGE_SIZE = 6;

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
  const [page, setPage] = useState(1);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ["全部", ...Array.from(set)];
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchCategory = category === "全部" || p.category === category;
      const matchSearch =
        !q ||
        p.product_name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchCategory && matchSearch;
    });
  }, [products, search, category]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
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
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-medium text-brand-700">内部协同</p>
            <h2 className="text-sm font-semibold text-slate-900">选择产品</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    setPage(1);
                  }}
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
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="搜索产品名 / 品牌 / 品类"
              className="w-56 rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-brand-400 focus:ring-1 focus:ring-brand-200 sm:w-64"
            />
            {onResetGlobal && (
              <button
                type="button"
                onClick={onResetGlobal}
                className="shrink-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
              >
                重置演示
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400">未找到匹配产品</div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((p) => {
              const progress =
                progressByProductId[p.product_id] ??
                resolveInternalProductProgress(undefined, false);
              return (
                <button
                  key={p.product_id}
                  type="button"
                  onClick={() => onSelect(p.product_id)}
                  className={`rounded-lg border p-4 text-left transition ${
                    selectedId === p.product_id
                      ? "border-brand-500 bg-brand-50 ring-2 ring-brand-200"
                      : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-slate-900">{p.product_name}</p>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] ${INTERNAL_PROGRESS_CLASS[progress.status]}`}
                    >
                      {progress.label}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {p.brand} · {p.category}
                  </p>
                  {progress.status === "in_progress" && progress.currentStepLabel && (
                    <p className="mt-2 text-[10px] text-amber-800">{progress.currentStepLabel}</p>
                  )}
                  {progress.status === "completed" && (
                    <p className="mt-2 text-[10px] text-emerald-700">已完成</p>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2">
        <span className="text-xs text-slate-500">
          共 {filtered.length} 款产品
          {selected && (
            <span className="ml-2 text-brand-700">已选：{selected.product_name}</span>
          )}
        </span>
        {filtered.length > PAGE_SIZE && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs disabled:opacity-40"
            >
              上一页
            </button>
            <span className="text-xs text-slate-600">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs disabled:opacity-40"
            >
              下一页
            </button>
          </div>
        )}
      </div>

      <footer className="shrink-0 space-y-2 border-t border-slate-100 px-4 py-3">
        <p className="text-[10px] leading-relaxed text-slate-500">
          <span className="font-medium text-slate-600">Path 1 · 内部协同</span>：选品 → 洞察 →
          营养 → 达人初选 → 交付审核（Brief 同步 Path 2）→ Path 3 复盘回写下轮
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
