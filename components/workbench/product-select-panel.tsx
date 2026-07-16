"use client";

import { useMemo, useState } from "react";
import type { Product } from "@/lib/types";

const PAGE_SIZE = 4;

interface ProductSelectPanelProps {
  products: Product[];
  selectedId: string;
  onSelect: (id: string) => void;
  onStart: () => void;
}

export function ProductSelectPanel({
  products,
  selectedId,
  onSelect,
  onStart,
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

  const visibleProducts = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleCategory = (cat: string) => {
    setCategory(cat);
    setPage(1);
  };

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="shrink-0 border-b border-slate-100 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">选择产品</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              从产品库选择 SKU，开始 Path A 内容生产流程
            </p>
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="搜索产品名 / 品牌 / 品类"
            className="w-full max-w-xs rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-brand-400 focus:ring-1 focus:ring-brand-200"
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => handleCategory(cat)}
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

      <div className="shrink-0 p-4">
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">未找到匹配产品</div>
        ) : (
          <div className="grid grid-cols-2 items-start gap-3 lg:grid-cols-3 xl:grid-cols-4">
            {visibleProducts.map((p) => (
              <button
                key={p.product_id}
                type="button"
                onClick={() => onSelect(p.product_id)}
                className={`h-auto rounded-lg border p-4 text-left transition ${
                  selectedId === p.product_id
                    ? "border-brand-500 bg-brand-50 ring-2 ring-brand-200"
                    : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/50"
                }`}
              >
                <p className="font-medium text-slate-900">{p.product_name}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {p.brand} · {p.category}
                </p>
                <p className="mt-2 text-sm text-slate-600">{p.description}</p>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2">
        <span className="text-xs text-slate-500">
          共 {filtered.length} 款产品
          {selectedId && (
            <span className="ml-2 text-brand-700">
              已选：{products.find((p) => p.product_id === selectedId)?.product_name}
            </span>
          )}
        </span>
        <div className="flex items-center gap-2">
          {filtered.length > PAGE_SIZE && (
            <>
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
            </>
          )}
        </div>
      </div>

      <footer className="shrink-0 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 px-4 py-3">
        <p className="text-xs text-slate-500">
          平台与剧本风格将在「内容创意」步配置，达人筛选在「达人匹配」步配置
        </p>
        <button
          type="button"
          disabled={!selectedId}
          onClick={onStart}
          className="rounded-md bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          确认并开始
        </button>
      </footer>
    </div>
  );
}
