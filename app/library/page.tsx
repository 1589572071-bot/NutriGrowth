"use client";

import { useEffect } from "react";
import { ComplianceRulesTab } from "@/components/library/compliance-rules-tab";
import { ContentAssetsTab } from "@/components/library/content-assets-tab";
import { ProductsTab } from "@/components/library/products-tab";
import { ViolationCasesTab } from "@/components/library/violation-cases-tab";
import { useLibraryStore } from "@/lib/store/library-store";
import { LIBRARY_TABS } from "@/lib/types/library";

export default function LibraryPage() {
  const {
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    loadAll,
    loading,
    error,
    stats,
  } = useLibraryStore();

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">知识库中枢</h1>
        <p className="mt-1 text-sm text-slate-600">
          维护产品库、合规词库、内容资产库、违规案例库 · 支持 CRUD · 数据持久化 localStorage
        </p>
        {stats && (
          <p className="mt-2 text-xs text-slate-400">
            {stats.products} 产品 · {stats.complianceRules} 规则 ·{" "}
            {stats.contentAssets} 内容资产 · {stats.violationCases} 违规案例
          </p>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {LIBRARY_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-md px-4 py-2 text-sm font-medium transition ${
              activeTab === tab.id
                ? "bg-brand-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex gap-4">
        <input
          type="search"
          placeholder="搜索…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="flex-1 rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </div>

      {loading ? (
        <p className="text-sm text-slate-400">加载中…</p>
      ) : (
        <>
          {activeTab === "products" && <ProductsTab />}
          {activeTab === "compliance-rules" && <ComplianceRulesTab />}
          {activeTab === "content-assets" && <ContentAssetsTab />}
          {activeTab === "violation-cases" && <ViolationCasesTab />}
        </>
      )}
    </div>
  );
}
