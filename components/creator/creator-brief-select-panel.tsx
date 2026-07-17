"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PATH_ENTRY_CHAINS } from "@/lib/demo/path-chain-copy";
import type { BriefInboxItem, CreatorBriefStatus } from "@/lib/types/collaboration";

const PAGE_SIZE = 6;

const STATUS_LABEL: Record<CreatorBriefStatus, string> = {
  pending: "待开始",
  in_progress: "创作中",
  submitted: "已提交",
};

const STATUS_CLASS: Record<CreatorBriefStatus, string> = {
  pending: "bg-slate-100 text-slate-600",
  in_progress: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  submitted: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
};

interface CreatorBriefSelectPanelProps {
  briefs: BriefInboxItem[];
  selectedId: string;
  onSelect: (briefId: string) => void;
  onEnter: () => void;
}

export function CreatorBriefSelectPanel({
  briefs,
  selectedId,
  onSelect,
  onEnter,
}: CreatorBriefSelectPanelProps) {
  const [search, setSearch] = useState("");
  const [platform, setPlatform] = useState("全部");
  const [page, setPage] = useState(1);

  const platforms = useMemo(() => {
    const set = new Set(briefs.map((b) => b.platform));
    return ["全部", ...Array.from(set)];
  }, [briefs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return briefs.filter((b) => {
      const matchPlatform = platform === "全部" || b.platform === platform;
      const matchSearch =
        !q ||
        b.product_name.toLowerCase().includes(q) ||
        b.brief_id.toLowerCase().includes(q) ||
        (b.primary_kol_name ?? "").toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q);
      return matchPlatform && matchSearch;
    });
  }, [briefs, search, platform]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const selected = briefs.find((b) => b.brief_id === selectedId);

  const enterLabel =
    selected?.status === "submitted"
      ? "查看创作 →"
      : selected?.status === "in_progress"
        ? "继续创作 →"
        : "进入创作 →";

  if (briefs.length === 0) {
    return (
      <div className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <header className="shrink-0 border-b border-slate-100 px-4 py-3">
          <p className="text-[10px] font-medium text-violet-700">Path 2 · 达人创作</p>
          <h2 className="text-sm font-semibold text-slate-900">选择合作 Brief</h2>
          <p className="mt-1 text-[10px] text-slate-500">收件箱为空 · 需 Path 1 同步 Brief</p>
        </header>
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-12 text-center">
          <p className="text-lg font-semibold text-slate-900">暂无合作 Brief</p>
          <p className="mt-2 max-w-md text-sm text-slate-500">
            请先在 Path 1 完成达人初选并同步 Brief
          </p>
          <Link
            href="/workflow/internal"
            className="mt-6 inline-block rounded-md bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700"
          >
            前往内部协同 →
          </Link>
        </div>
        <footer className="shrink-0 border-t border-slate-100 px-4 py-3">
          <p className="text-[10px] leading-relaxed text-slate-500">
            <span className="font-medium text-slate-600">Path 2 · 达人创作台</span>：{PATH_ENTRY_CHAINS.path2}
          </p>
        </footer>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="shrink-0 border-b border-slate-100 px-4 py-3">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-medium text-violet-700">Path 2 · 达人创作</p>
            <h2 className="text-sm font-semibold text-slate-900">选择合作 Brief</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {platforms.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setPlatform(p);
                    setPage(1);
                  }}
                  className={`rounded-full px-2.5 py-1 text-xs transition ${
                    platform === p
                      ? "bg-brand-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="搜索产品 / Brief / 达人"
            className="w-56 shrink-0 rounded-md border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-brand-400 focus:ring-1 focus:ring-brand-200 sm:w-64"
          />
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400">未找到匹配 Brief</div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((b) => (
              <button
                key={b.brief_id}
                type="button"
                onClick={() => onSelect(b.brief_id)}
                className={`rounded-lg border p-4 text-left transition ${
                  selectedId === b.brief_id
                    ? "border-brand-500 bg-brand-50 ring-2 ring-brand-200"
                    : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-slate-900">{b.product_name}</p>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] ${STATUS_CLASS[b.status]}`}
                  >
                    {STATUS_LABEL[b.status]}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {b.category} · {b.platform}
                </p>
                <p className="mt-2 text-[11px] text-slate-600">
                  主推 <span className="font-medium">{b.primary_kol_name ?? "—"}</span>
                </p>
                <p className="mt-1 font-mono text-[10px] text-slate-400">{b.brief_id}</p>
                {b.deadline && (
                  <p className="mt-2 text-[10px] text-amber-700">截止 {b.deadline}</p>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2">
        <span className="text-xs text-slate-500">
          共 {filtered.length} 个 Brief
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
          <span className="font-medium text-slate-600">Path 2 · 达人创作台</span>：{PATH_ENTRY_CHAINS.path2}
        </p>
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!selectedId}
            onClick={onEnter}
            className="rounded-md bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {enterLabel}
          </button>
        </div>
      </footer>
    </div>
  );
}
