"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getLibraryService } from "@/lib/services/library-index";
import type { Product } from "@/lib/types";

export function LibraryPreview() {
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    getLibraryService()
      .listProducts()
      .then(setProducts)
      .catch(() => {});
  }, []);

  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">知识库中枢</h2>
          <p className="mt-1 text-sm text-slate-500">
            维护产品库、合规词库、内容资产库、违规案例库，供 Agent 与工作流调用
          </p>
        </div>
        <Link
          href="/library"
          className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          进入知识库维护 →
        </Link>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {products.slice(0, 2).map((p) => (
          <div key={p.product_id} className="rounded-lg bg-slate-50 px-4 py-3 text-sm">
            <p className="font-medium text-slate-800">{p.product_name}</p>
            <p className="mt-1 text-xs text-brand-700">
              允许：{p.allowed_claims.slice(0, 2).join("、")}
            </p>
            <p className="mt-0.5 text-xs text-red-600">
              禁止：{p.forbidden_claims.slice(0, 2).join("、")}
            </p>
          </div>
        ))}
      </div>

      <p className="mt-3 text-xs text-slate-400">
        四个子库均可新增、编辑、删除，数据持久化至 localStorage（后续可切换后端 API）
      </p>
    </section>
  );
}
