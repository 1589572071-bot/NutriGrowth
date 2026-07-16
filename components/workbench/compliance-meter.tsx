"use client";

interface ComplianceMeterProps {
  score?: number;
  blocked?: boolean;
}

export function ComplianceMeter({ score, blocked }: ComplianceMeterProps) {
  const displayScore = score ?? 0;
  const color =
    displayScore >= 80
      ? "text-brand-600"
      : displayScore >= 60
        ? "text-amber-600"
        : "text-red-600";

  return (
    <div className="card text-center">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
        合规评分
      </p>
      <p className={`mt-2 text-4xl font-bold ${color}`}>{displayScore}</p>
      <p className="mt-1 text-sm text-slate-500">/ 100</p>
      {blocked && (
        <p className="mt-3 rounded-md bg-red-50 px-2 py-1 text-xs text-red-700">
          高风险拦截
        </p>
      )}
    </div>
  );
}
