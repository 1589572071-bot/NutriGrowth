"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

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
  const isCreator = pathname.startsWith("/creator");
  const links = NAV_LINKS.filter((link) => {
    if (isCreator && link.href === "/workflow/internal") return false;
    return true;
  });

  return (
    <nav className={`flex shrink-0 items-center gap-4 text-sm ${className}`}>
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className={`whitespace-nowrap hover:text-brand-700 ${
            pathname === link.href ? "font-medium text-brand-700" : "text-slate-600"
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
  const isFullWidthShell = isWorkflow || isCreator;
  const pageTitle = PAGE_TITLES[pathname];

  if (isFullWidthShell) {
    return (
      <header className="border-b border-slate-200 bg-white">
        <div className="flex w-full items-center py-3">
          {/* 左缘与左侧栏 px-3 对齐 */}
          <div className="flex shrink-0 items-center pl-3">
            <BrandBlock showBack={!isHome} pageTitle={pageTitle} />
          </div>
          <div className="min-w-0 flex-1" />
          {/* 右缘与 Agent 设置栏 pr-2 对齐 */}
          <NavLinks className="pr-6" />
        </div>
      </header>
    );
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <BrandBlock showBack={!isHome} pageTitle={pageTitle} />
        <NavLinks />
      </div>
    </header>
  );
}
