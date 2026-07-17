"use client";

import { useState } from "react";

export function ExpandablePanel({
  title,
  badge,
  children,
  className = "",
  defaultCollapsed = false,
  previewMaxClass = "max-h-28",
}: {
  title: string;
  badge?: string;
  children: React.ReactNode;
  className?: string;
  defaultCollapsed?: boolean;
  previewMaxClass?: string;
}) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  return (
    <div
      className={`flex min-h-0 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white ${className}`}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <h3 className="truncate text-xs font-semibold text-slate-900">{title}</h3>
          {badge && (
            <span className="shrink-0 rounded bg-slate-200/80 px-1 py-0.5 text-[9px] text-slate-600">
              {badge}
            </span>
          )}
        </div>
        {defaultCollapsed && (
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="shrink-0 text-[10px] text-slate-500 hover:text-brand-700"
          >
            {collapsed ? "展开预览" : "收起"}
          </button>
        )}
      </div>
      <div className="relative min-h-0 flex-1 p-2">
        <div className="relative">
          <div
            className={
              collapsed
                ? `${previewMaxClass} overflow-hidden`
                : "max-h-[min(70vh,480px)] overflow-y-auto"
            }
          >
            {children}
          </div>
          {collapsed && (
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white to-transparent"
              aria-hidden
            />
          )}
        </div>
      </div>
    </div>
  );
}
