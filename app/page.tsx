import Link from "next/link";
import { LibraryPreview } from "@/components/home/library-preview";
import { PATH_ENTRY_CHAINS } from "@/lib/demo/path-chain-copy";

const paths = [
  {
    href: "/workflow/internal",
    title: "内部协同工作台",
    chain: PATH_ENTRY_CHAINS.path1,
    color: "border-brand-200 bg-brand-50",
  },
  {
    href: "/creator",
    title: "达人创作台",
    chain: PATH_ENTRY_CHAINS.path2,
    color: "border-violet-200 bg-violet-50",
  },
  {
    href: "/analytics",
    title: "效果数据看板",
    chain: PATH_ENTRY_CHAINS.path3,
    color: "border-slate-200 bg-slate-50",
  },
];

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
            <p className="mt-2 text-xs leading-relaxed text-slate-600">{p.chain}</p>
            <span className="mt-4 inline-block text-sm font-medium text-brand-700">进入 →</span>
          </Link>
        ))}
      </section>

      <LibraryPreview />
    </div>
  );
}
