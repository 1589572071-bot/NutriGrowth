import Link from "next/link";
import { LibraryPreview } from "@/components/home/library-preview";

const paths = [
  {
    href: "/workflow/internal",
    title: "内部协同工作台",
    color: "border-brand-200 bg-brand-50",
  },
  {
    href: "/creator",
    title: "达人创作台",
    color: "border-violet-200 bg-violet-50",
  },
  {
    href: "/analytics",
    title: "效果数据看盘",
    color: "border-slate-200 bg-slate-50",
  },
];

const secondaryLinks = [{ href: "/library", label: "知识库" }];

export default function HomePage() {
  return (
    <div className="space-y-10">
      <section className="text-center">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          NutriGrowth AI
        </h1>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {paths.map((p) => (
          <Link
            key={p.href}
            href={p.href}
            className={`card border-2 transition hover:shadow-md ${p.color}`}
          >
            <h2 className="text-lg font-semibold text-slate-900">{p.title}</h2>
            <span className="mt-4 inline-block text-sm font-medium text-brand-700">进入 →</span>
          </Link>
        ))}
      </section>

      <section className="flex flex-wrap justify-center gap-3 text-sm">
        {secondaryLinks.map((l) => (
          <Link key={l.href} href={l.href} className="text-slate-500 hover:text-brand-700">
            {l.label} →
          </Link>
        ))}
      </section>

      <LibraryPreview />
    </div>
  );
}
