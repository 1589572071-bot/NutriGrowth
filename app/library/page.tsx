"use client";

import { useCallback, useEffect, useRef } from "react";
import { FeishuSyncBar } from "@/components/library/feishu-sync-bar";
import { ComplianceRulesTab } from "@/components/library/compliance-rules-tab";
import { ContentAssetsTab } from "@/components/library/content-assets-tab";
import { ProductsTab } from "@/components/library/products-tab";
import { UserResearchTab } from "@/components/library/user-research-tab";
import { ViolationCasesTab } from "@/components/library/violation-cases-tab";
import { useLibraryStore } from "@/lib/store/library-store";
import { LIBRARY_TABS, type LibraryTab } from "@/lib/types/library";

const TAB_ADD_LABELS: Record<LibraryTab, string> = {
  products: "+ 新增产品",
  "user-research": "+ 录入用户调研",
  "compliance-rules": "+ 新增规则",
  "content-assets": "+ 沉淀内容创意",
  "violation-cases": "+ 新增违规案例",
};

export default function LibraryPage() {
  const createHandlerRef = useRef<(() => void) | null>(null);
  const {
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    loadAll,
    loading,
    error,
  } = useLibraryStore();

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    createHandlerRef.current = null;
  }, [activeTab]);

  const registerCreate = useCallback((fn: (() => void) | null) => {
    createHandlerRef.current = fn;
  }, []);

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-3 py-3">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
          <div className="flex min-w-0 flex-wrap gap-2">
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
          <FeishuSyncBar />
        </div>

        {error && (
          <div className="mt-3 shrink-0 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <div className="mt-3 flex shrink-0 items-center justify-between gap-3">
          <input
            type="search"
            placeholder="搜索…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="min-w-0 flex-1 rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 sm:max-w-md"
          />
          <button
            type="button"
            onClick={() => createHandlerRef.current?.()}
            className="shrink-0 rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            {TAB_ADD_LABELS[activeTab]}
          </button>
        </div>

        <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
          {loading ? (
            <p className="text-sm text-slate-400">加载中…</p>
          ) : (
            <>
              {activeTab === "products" && (
                <ProductsTab onRegisterCreate={registerCreate} />
              )}
              {activeTab === "user-research" && (
                <UserResearchTab searchQuery={searchQuery} onRegisterCreate={registerCreate} />
              )}
              {activeTab === "compliance-rules" && (
                <ComplianceRulesTab onRegisterCreate={registerCreate} />
              )}
              {activeTab === "content-assets" && (
                <ContentAssetsTab onRegisterCreate={registerCreate} />
              )}
              {activeTab === "violation-cases" && (
                <ViolationCasesTab onRegisterCreate={registerCreate} />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
