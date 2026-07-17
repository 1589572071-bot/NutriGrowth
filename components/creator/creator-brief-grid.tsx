import type { ReactNode } from "react";
import type { BriefPackageSnapshot } from "@/lib/types/collaboration";

function BriefBlock({
  title,
  tone,
  children,
}: {
  title: string;
  tone: "slate" | "brand" | "emerald" | "red";
  children: ReactNode;
}) {
  const toneClass = {
    slate: "border-slate-200 bg-slate-50/80",
    brand: "border-brand-100 bg-brand-50/50",
    emerald: "border-emerald-100 bg-emerald-50/40",
    red: "border-red-100 bg-red-50/40",
  }[tone];
  const titleClass = {
    slate: "text-slate-600",
    brand: "text-brand-800",
    emerald: "text-emerald-800",
    red: "text-red-800",
  }[tone];

  return (
    <div
      className={`flex min-h-0 flex-col overflow-hidden rounded-lg border p-2 ${toneClass}`}
    >
      <p className={`shrink-0 text-[10px] font-semibold ${titleClass}`}>{title}</p>
      <div className="mt-1 min-h-0 flex-1 overflow-y-auto text-[10px] leading-snug text-slate-700">
        {children}
      </div>
    </div>
  );
}

function BulletList({ items, prefix }: { items: string[]; prefix?: string }) {
  if (items.length === 0) {
    return <p className="text-slate-400">—</p>;
  }
  return (
    <ul className="space-y-0.5">
      {items.map((item) => (
        <li key={item} className="line-clamp-2">
          {prefix}
          {item}
        </li>
      ))}
    </ul>
  );
}

export function CreatorBriefGrid({
  brief,
  hideHeader = false,
}: {
  brief: BriefPackageSnapshot;
  hideHeader?: boolean;
}) {
  const audienceLine = [
    brief.target_audience,
    brief.target_audience_identity,
    brief.target_audience_age_range ? `（${brief.target_audience_age_range}）` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className="shrink-0 space-y-1.5">
      {!hideHeader && (
        <div className="flex items-center justify-between gap-2 px-0.5">
          <p className="text-[10px] font-semibold text-slate-900">合作 Brief</p>
          <p className="truncate text-[9px] text-slate-400">
            {brief.brief_id} · {brief.primary_kol_name ?? "—"} · {brief.platform}
          </p>
        </div>
      )}
      <div className="grid min-h-[9.5rem] grid-cols-2 grid-rows-2 gap-2 sm:min-h-[10.5rem]">
        <BriefBlock title="用户洞察" tone="slate">
          {audienceLine && <p className="mb-1 line-clamp-2 font-medium">{audienceLine}</p>}
          <BulletList items={(brief.pain_points ?? []).slice(0, 4)} prefix="· " />
        </BriefBlock>

        <BriefBlock title="内容钩子" tone="brand">
          <BulletList items={(brief.content_opportunities ?? []).slice(0, 4)} prefix="· " />
        </BriefBlock>

        <BriefBlock title="可表述 · 场景话术" tone="emerald">
          <BulletList items={brief.compliant_claims.slice(0, 3)} prefix="✓ " />
          {(brief.scenario_copy?.length ?? 0) > 0 && (
            <ul className="mt-1 space-y-0.5 border-t border-emerald-100/80 pt-1">
              {brief.scenario_copy.slice(0, 2).map((s) => (
                <li key={s} className="line-clamp-2">
                  · {s}
                </li>
              ))}
            </ul>
          )}
        </BriefBlock>

        <BriefBlock title="严禁涉及" tone="red">
          <BulletList items={brief.forbidden_claims.slice(0, 5)} prefix="✕ " />
          <p className="mt-1 line-clamp-2 text-[9px] text-red-700/90">
            必须标注：保健食品不是药物，不能代替药物治疗疾病
          </p>
        </BriefBlock>
      </div>
    </section>
  );
}
