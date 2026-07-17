"use client";

import { useState, type ReactNode } from "react";

export function CollapsibleSection({
  title,
  subtitle,
  badge,
  defaultOpen = true,
  open: controlledOpen,
  onOpenChange,
  children,
}: {
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = controlledOpen ?? internalOpen;

  const toggle = () => {
    const next = !open;
    onOpenChange?.(next);
    if (controlledOpen === undefined) setInternalOpen(next);
  };

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <button
        type="button"
        onClick={toggle}
        className="flex w-full items-center gap-2 bg-slate-50/80 px-2.5 py-1.5 text-left hover:bg-slate-50"
      >
        <span className="text-[10px] text-slate-400">{open ? "▼" : "▶"}</span>
        <span className="min-w-0 flex-1">
          <span className="text-[10px] font-semibold text-slate-800">{title}</span>
          {subtitle && (
            <span className="ml-1.5 text-[9px] font-normal text-slate-500">{subtitle}</span>
          )}
        </span>
        {badge}
      </button>
      {open && <div className="border-t border-slate-100 p-2">{children}</div>}
    </div>
  );
}
