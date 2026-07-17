import Link from "next/link";

export function PathEntryCard({
  href,
  badge,
  step,
  title,
  chain,
  accentClass,
  badgeClass,
}: {
  href: string;
  badge: string;
  step?: number;
  title: string;
  chain: string;
  accentClass: string;
  badgeClass: string;
}) {
  return (
    <Link
      href={href}
      className={`group flex h-full min-h-[11rem] flex-col rounded-2xl border-2 p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${accentClass}`}
    >
      <div className="flex items-start gap-2.5">
        {step !== undefined ? (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/80 text-[11px] font-semibold text-slate-700 ring-1 ring-black/5">
            {step}
          </span>
        ) : (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/80 text-[10px] font-semibold text-amber-800 ring-1 ring-black/5">
            ★
          </span>
        )}
        <div className="min-w-0 flex-1">
          <span
            className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${badgeClass}`}
          >
            {badge}
          </span>
          <h2 className="mt-1.5 text-base font-semibold leading-snug text-slate-900">{title}</h2>
        </div>
      </div>

      <p className="mt-3 min-h-[3.5rem] flex-1 text-xs leading-relaxed text-slate-600 line-clamp-3">
        {chain}
      </p>

      <div className="mt-auto flex items-center justify-end border-t border-black/5 pt-3">
        <span className="text-sm font-medium text-brand-700 transition group-hover:translate-x-0.5">
          进入 →
        </span>
      </div>
    </Link>
  );
}
