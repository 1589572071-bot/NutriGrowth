"use client";

import { usePathname } from "next/navigation";
import { LIBRARY_ENTRY_CHAIN, PATH_ENTRY_CHAINS } from "@/lib/demo/path-chain-copy";

const NAV_ITEMS = [
  { href: "/workflow/internal", label: "内部协同", match: (p: string) => p.startsWith("/workflow") },
  { href: "/creator", label: "达人创作台", match: (p: string) => p.startsWith("/creator") },
  {
    href: "/analytics",
    label: "数据看盘",
    match: (p: string) => p.startsWith("/analytics") || p.startsWith("/demo/closed-loop"),
  },
  { href: "/library", label: "知识库", match: (p: string) => p.startsWith("/library") },
] as const;

type WorkbenchMeta = {
  title: string;
  chain: { label: string; text: string };
  note: {
    label: string;
    text: string;
    action?: { href: string; label: string };
  };
};

function resolveWorkbenchMeta(pathname: string): WorkbenchMeta | null {
  if (pathname.startsWith("/workflow")) {
    return {
      title: "内部协同工作台",
      chain: {
        label: "链路",
        text: "选品 → 洞察 → 营养 → 达人初选 → 交付审核（Brief 同步 Path 2）",
      },
      note: {
        label: "Mock",
        text: "默认基于本季度诺特兰德钙铁锌直饮包数据跑通 ·",
        action: {
          href: "/analytics",
          label: "下一步 · Path 3 效果复盘 · 查看同 SKU Q2 投放数据 →",
        },
      },
    };
  }

  if (pathname.startsWith("/creator")) {
    return {
      title: "达人创作台",
      chain: { label: "链路", text: PATH_ENTRY_CHAINS.path2 },
      note: {
        label: "衔接",
        text: "Path 1 确认初选后 Brief 同步至本页 ·",
        action: { href: "/workflow/internal", label: "返回内部协同 →" },
      },
    };
  }

  if (pathname.startsWith("/analytics") || pathname.startsWith("/demo/closed-loop")) {
    return {
      title: "效果数据看盘",
      chain: { label: "链路", text: PATH_ENTRY_CHAINS.path3 },
      note: { label: "复盘", text: "同 SKU 投放前后对比 · Agent 优化建议回写 Path 1" },
    };
  }

  if (pathname.startsWith("/library")) {
    return {
      title: "知识库",
      chain: { label: "维护", text: LIBRARY_ENTRY_CHAIN },
      note: {
        label: "同步",
        text: "飞书多维表格拉取 · Agent Prompt RAG 注入 · Path 1 选品主数据",
      },
    };
  }

  return null;
}

function BackIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden>
      <path
        fillRule="evenodd"
        d="M11.78 5.22a.75.75 0 0 1 0 1.06L8.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06l-4.25-4.25a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function AppNav({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();

  return (
    <nav
      className={`relative z-10 flex shrink-0 items-center ${compact ? "gap-4 pr-6 text-sm" : "gap-4 text-sm"}`}
      aria-label="主导航"
    >
      {NAV_ITEMS.map((item) => {
        const active = item.match(pathname);
        return (
          <a
            key={item.href}
            href={item.href}
            className={`relative z-10 whitespace-nowrap hover:text-brand-700 ${
              active ? "font-medium text-brand-700" : "text-slate-600"
            }`}
          >
            {item.label}
          </a>
        );
      })}
    </nav>
  );
}

function WorkbenchHeaderBar({ meta }: { meta: WorkbenchMeta }) {
  return (
    <header className="relative z-50 shrink-0 border-b border-slate-200 bg-white">
      <div className="pointer-events-auto relative z-50 flex w-full items-center gap-3 py-2.5">
        <div className="relative z-10 flex shrink-0 items-center gap-2 pl-3">
          <a
            href="/"
            aria-label="返回首页"
            className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <BackIcon />
          </a>
          <a href="/" className="relative z-10 flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
              NG
            </div>
            <p className="truncate text-sm font-semibold text-slate-900">{meta.title}</p>
          </a>
        </div>

        <div className="relative z-10 min-w-0 flex-1 border-l border-slate-100 pl-4 pr-2">
          <p className="text-[10px] leading-relaxed text-slate-600">
            <span className="font-medium text-slate-700">{meta.chain.label}</span>：{meta.chain.text}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            <span className="font-medium text-slate-600">{meta.note.label}</span>：{meta.note.text}
            {meta.note.action && (
              <>
                {" "}
                <a href={meta.note.action.href} className="relative z-10 font-medium text-brand-700 hover:underline">
                  {meta.note.action.label}
                </a>
              </>
            )}
          </p>
        </div>

        <AppNav compact />
      </div>
    </header>
  );
}

function SimpleHeaderBar({ title }: { title?: string }) {
  const pathname = usePathname();
  const isHome = pathname === "/";

  return (
    <header className="relative z-50 shrink-0 border-b border-slate-200 bg-white">
      <div className="pointer-events-auto relative z-50 mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <div className="relative z-10 flex min-w-0 items-center gap-2">
          {!isHome && (
            <a
              href="/"
              aria-label="返回首页"
              className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <BackIcon />
            </a>
          )}
          <a href="/" className="relative z-10 flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
              NG
            </div>
            <p className="truncate text-sm font-semibold text-slate-900">{title ?? "NutriGrowth AI"}</p>
          </a>
        </div>
        {!isHome && <AppNav />}
      </div>
    </header>
  );
}

export function Header() {
  const pathname = usePathname();
  const workbenchMeta = resolveWorkbenchMeta(pathname);

  if (workbenchMeta) {
    return <WorkbenchHeaderBar meta={workbenchMeta} />;
  }

  return <SimpleHeaderBar />;
}
