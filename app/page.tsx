import { PathEntryCard } from "@/components/home/path-entry-card";
import {
  HOME_HERO_SUBTITLE,
  LIBRARY_ENTRY_CHAIN,
  LIBRARY_LABEL,
  PATH_ENTRY_CHAINS,
  PATH_LABELS,
} from "@/lib/demo/path-chain-copy";

const paths = [
  {
    href: "/workflow/internal",
    badge: PATH_LABELS.path1,
    step: 1,
    title: "内部协同工作台",
    chain: PATH_ENTRY_CHAINS.path1,
    accentClass: "border-brand-200 bg-brand-50/80",
    badgeClass: "bg-brand-100 text-brand-800",
  },
  {
    href: "/creator",
    badge: PATH_LABELS.path2,
    step: 2,
    title: "达人创作台",
    chain: PATH_ENTRY_CHAINS.path2,
    accentClass: "border-violet-200 bg-violet-50/80",
    badgeClass: "bg-violet-100 text-violet-800",
  },
  {
    href: "/analytics",
    badge: PATH_LABELS.path3,
    step: 3,
    title: "效果数据看板",
    chain: PATH_ENTRY_CHAINS.path3,
    accentClass: "border-slate-200 bg-slate-50/80",
    badgeClass: "bg-slate-200 text-slate-700",
  },
  {
    href: "/library",
    badge: LIBRARY_LABEL,
    title: "知识库中枢",
    chain: LIBRARY_ENTRY_CHAIN,
    accentClass: "border-amber-200 bg-amber-50/80",
    badgeClass: "bg-amber-100 text-amber-800",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      <section className="text-center">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          NutriGrowth AI
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-500">
          {HOME_HERO_SUBTITLE}
        </p>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
        {paths.map((p) => (
          <PathEntryCard
            key={p.href}
            href={p.href}
            badge={p.badge}
            step={p.step}
            title={p.title}
            chain={p.chain}
            accentClass={p.accentClass}
            badgeClass={p.badgeClass}
          />
        ))}
      </section>
    </div>
  );
}
