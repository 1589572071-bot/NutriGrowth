"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

export const PREVIEW_ROW_LIMIT = 3;

export function slicePreviewRows<T>(rows: T[], limit = PREVIEW_ROW_LIMIT): T[] {
  return rows.slice(0, limit);
}

const ExpandContext = createContext<{ open: () => void } | null>(null);

function ExpandCornerButton({ ariaLabel }: { ariaLabel: string }) {
  const ctx = useContext(ExpandContext);
  if (!ctx) return null;
  return (
    <button
      type="button"
      onClick={ctx.open}
      aria-label={ariaLabel}
      className="absolute bottom-1.5 right-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-md bg-white/95 text-[11px] leading-none text-slate-500 shadow-sm ring-1 ring-slate-200/80 transition hover:text-brand-700 hover:ring-brand-200"
    >
      ⤢
    </button>
  );
}

export function AnalyticsExpandModal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="analytics-expand-title"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-4 py-3">
          <h3 id="analytics-expand-title" className="text-sm font-semibold text-slate-900">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2 py-1 text-xs text-slate-600 hover:bg-slate-100"
          >
            关闭
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-4">{children}</div>
      </div>
    </div>
  );
}

function AnalyticsTableExpandProvider({
  title,
  fullContent,
  showExpand,
  children,
}: {
  title: string;
  fullContent: ReactNode;
  showExpand: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <ExpandContext.Provider value={showExpand ? { open: () => setOpen(true) } : null}>
      {children}
      {open && (
        <AnalyticsExpandModal title={title} onClose={() => setOpen(false)}>
          {fullContent}
        </AnalyticsExpandModal>
      )}
    </ExpandContext.Provider>
  );
}

export function AnalyticsTableSection({
  title,
  rowsCount,
  children,
  fullContent,
}: {
  title: string;
  rowsCount: number;
  children: ReactNode;
  fullContent: ReactNode;
}) {
  const showExpand = rowsCount > 0;

  return (
    <AnalyticsTableExpandProvider
      title={title}
      fullContent={fullContent}
      showExpand={showExpand}
    >
      <div>
        <p className="mb-1.5 text-xs font-semibold text-slate-800">{title}</p>
        <div className="relative overflow-hidden rounded-lg border border-slate-200 pb-5 pr-5">
          {children}
          {showExpand && <ExpandCornerButton ariaLabel={`展开${title}`} />}
        </div>
      </div>
    </AnalyticsTableExpandProvider>
  );
}
