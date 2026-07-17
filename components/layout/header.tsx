"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LIBRARY_ENTRY_CHAIN, PATH_ENTRY_CHAINS } from "@/lib/demo/path-chain-copy";

const PAGE_TITLES: Record<string, string> = {
  "/workflow/internal": "内部协同工作台",
  "/workflow/new": "内部协同工作台",
  "/creator": "达人创作台",
  "/analytics": "效果数据看盘",
  "/library": "知识库",
  "/demo/closed-loop": "效果数据看盘",
};

const NAV_LINKS = [
  { href: "/workflow/internal", label: "内部协同" },
  { href: "/creator", label: "达人创作台" },
  { href: "/analytics", label: "数据看盘" },
  { href: "/library", label: "知识库" },
] as const;

function BackArrowIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      className="h-5 w-5"
      aria-hidden
    >
      <path
        fillRule="evenodd"
        d="M11.78 5.22a.75.75 0 0 1 0 1.06L8.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06l-4.25-4.25a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function NavLinks({ className = "" }: { className?: string }) {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === "/workflow/internal") return pathname.startsWith("/workflow");
    if (href === "/analytics") {
      return pathname.startsWith("/analytics") || pathname.startsWith("/demo/closed-loop");
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav className={`flex shrink-0 items-center gap-4 text-sm ${className}`}>
      {NAV_LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className={`whitespace-nowrap hover:text-brand-700 ${
            isActive(link.href) ? "font-medium text-brand-700" : "text-slate-600"
          }`}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

function BrandBlock({
  showBack,
  pageTitle,
}: {
  showBack: boolean;
  pageTitle?: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      {showBack && (
        <Link
          href="/"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          aria-label="返回首页"
        >
          <BackArrowIcon />
        </Link>
      )}
      <Link href="/" className="flex min-w-0 items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
          NG
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">
            {pageTitle ?? "NutriGrowth AI"}
          </p>
        </div>
      </Link>
    </div>
  );
}

export function Header() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const isWorkflow = pathname.startsWith("/workflow");
  const isCreator = pathname.startsWith("/creator");
  const isAnalytics = pathname.startsWith("/analytics");
  const isLibrary = pathname.startsWith("/library");
  const isFullWidthShell = isWorkflow || isCreator || isAnalytics || isLibrary;
  const pageTitle = PAGE_TITLES[pathname];

  if (isFullWidthShell) {
    const isInternalWorkflow =
      pathname === "/workflow/internal" || pathname === "/workflow/new";

    return (
      <header className="border-b border-slate-200 bg-white">
        <div className="flex w-full items-center gap-3 py-2.5">
          <div className="flex shrink-0 items-center pl-3">
            <BrandBlock showBack={!isHome} pageTitle={pageTitle} />
          </div>
          {isInternalWorkflow && (
            <div className="min-w-0 flex-1 border-l border-slate-100 pl-4 pr-2">
              <p className="text-[10px] leading-relaxed text-slate-600">
                <span className="font-medium text-slate-700">链路</span>：选品 → 洞察 → 营养 →
                达人初选 → 交付审核（Brief 同步 Path 2）
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500">
                <span className="font-medium text-slate-600">Mock</span>：默认基于本季度
                诺特兰德钙铁锌直饮包数据跑通 ·{" "}
                <Link href="/analytics" className="font-medium text-brand-700 hover:underline">
                  下一步 · Path 3 效果复盘 · 查看同 SKU Q2 投放数据 →
                </Link>
              </p>
            </div>
          )}
          {isCreator && (
            <div className="min-w-0 flex-1 border-l border-slate-100 pl-4 pr-2">
              <p className="text-[10px] leading-relaxed text-slate-600">
                <span className="font-medium text-slate-700">链路</span>：{PATH_ENTRY_CHAINS.path2}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500">
                <span className="font-medium text-slate-600">衔接</span>：Path 1 确认初选后 Brief
                同步至本页 ·{" "}
                <Link href="/workflow/internal" className="font-medium text-brand-700 hover:underline">
                  返回内部协同 →
                </Link>
              </p>
            </div>
          )}
          {isAnalytics && <div className="min-w-0 flex-1" />}
          {isLibrary && (
            <div className="min-w-0 flex-1 border-l border-slate-100 pl-4 pr-2">
              <p className="text-[10px] leading-relaxed text-slate-600">
                <span className="font-medium text-slate-700">维护</span>：{LIBRARY_ENTRY_CHAIN}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500">
                <span className="font-medium text-slate-600">同步</span>：飞书多维表格拉取 · Agent
                Prompt RAG 注入 · Path 1 选品主数据
              </p>
            </div>
          )}
          {!isInternalWorkflow && !isCreator && !isAnalytics && !isLibrary && (
            <div className="min-w-0 flex-1" />
          )}
          <NavLinks className="shrink-0 pr-6" />
        </div>
      </header>
    );
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <BrandBlock showBack={!isHome} pageTitle={isHome ? undefined : pageTitle} />
        {!isHome && <NavLinks />}
      </div>
    </header>
  );
}
