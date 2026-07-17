"use client";

export type CreatorPhase = "select" | "create" | "video" | "analytics";

const STEPS: { id: CreatorPhase; label: string }[] = [
  { id: "select", label: "选择合作 Brief" },
  { id: "create", label: "Brief · 创作剧本" },
  { id: "video", label: "成片对照" },
  { id: "analytics", label: "数据看板" },
];

export function CreatorStepper({
  phase,
  onPhaseChange,
  briefSelected,
  scriptReady,
  videoReady,
  scriptApprovedByOps,
  analyticsReady,
  analyticsUnlocked,
  variant = "sidebar",
}: {
  phase: CreatorPhase;
  onPhaseChange: (p: CreatorPhase) => void;
  briefSelected: boolean;
  scriptReady: boolean;
  videoReady: boolean;
  scriptApprovedByOps: boolean;
  analyticsReady: boolean;
  analyticsUnlocked: boolean;
  variant?: "sidebar" | "card";
}) {
  const doneFor = (id: CreatorPhase) => {
    if (id === "select") return briefSelected;
    if (id === "create") return scriptReady;
    if (id === "video") return videoReady;
    return analyticsReady;
  };

  const unlocked = (id: CreatorPhase) => {
    if (id === "select") return true;
    if (!briefSelected) return false;
    if (id === "create") return true;
    if (id === "video") return scriptApprovedByOps;
    if (id === "analytics") return analyticsUnlocked;
    return false;
  };

  const isSidebar = variant === "sidebar";

  return (
    <ol className={isSidebar ? "space-y-0.5" : "space-y-1"}>
      {STEPS.map((step, i) => {
        const active = phase === step.id;
        const done = doneFor(step.id);
        const canNavigate = unlocked(step.id);
        const state = !canNavigate ? "locked" : done ? "done" : active ? "running" : "pending";
        return (
          <li key={step.id}>
            <button
              type="button"
              disabled={!canNavigate}
              onClick={() => {
                if (canNavigate) onPhaseChange(step.id);
              }}
              className={`flex w-full items-center gap-2 rounded-md text-left transition ${
                isSidebar ? "px-2 py-2" : "rounded-lg px-2 py-2"
              } ${active ? "bg-brand-50 ring-1 ring-brand-200" : canNavigate ? "hover:bg-slate-50" : ""} ${
                !canNavigate ? "cursor-not-allowed opacity-50" : ""
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-medium ${
                  state === "locked"
                    ? "bg-slate-100 text-slate-400"
                    : state === "done"
                      ? "bg-brand-600 text-white"
                      : state === "running"
                        ? "bg-brand-600 text-white"
                        : "bg-slate-200 text-slate-600"
                }`}
              >
                {state === "locked" ? "🔒" : state === "done" ? "✓" : i + 1}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-900">{step.label}</p>
              </div>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
