"use client";

import { WORKFLOW_STEPS, type StepState, type WorkflowStep } from "@/lib/types";

interface StepperProps {
  activeStep: WorkflowStep;
  stepStates: Partial<Record<WorkflowStep, StepState>>;
  onStepClick?: (step: WorkflowStep) => void;
  isStepLocked?: (step: WorkflowStep) => boolean;
  variant?: "default" | "sidebar";
  steps?: typeof WORKFLOW_STEPS;
}

const statusIcon: Record<string, string> = {
  pending: "○",
  running: "◉",
  done: "✓",
  blocked: "⚠",
  error: "✕",
};

export function Stepper({
  activeStep,
  stepStates,
  onStepClick,
  isStepLocked,
  variant = "default",
  steps = WORKFLOW_STEPS,
}: StepperProps) {
  const isSidebar = variant === "sidebar";

  return (
    <ol className={isSidebar ? "space-y-0.5" : "space-y-2"}>
      {steps.map((step, i) => {
        const state = stepStates[step.id]?.status ?? "pending";
        const isActive = activeStep === step.id;
        const locked = isStepLocked?.(step.id) ?? false;
        return (
          <li key={step.id}>
            <button
              type="button"
              disabled={locked}
              onClick={() => !locked && onStepClick?.(step.id)}
              className={`flex w-full items-center gap-2 rounded-md text-left transition ${
                isSidebar ? "px-2 py-2" : "items-start gap-3 rounded-lg px-3 py-2"
              } ${
                locked
                  ? "cursor-not-allowed opacity-45"
                  : isActive
                    ? "bg-brand-50 ring-1 ring-brand-200"
                    : "hover:bg-slate-50"
              }`}
            >
              <span
                className={`flex shrink-0 items-center justify-center rounded-full font-medium ${
                  isSidebar ? "h-5 w-5 text-[10px]" : "mt-0.5 h-6 w-6 text-xs"
                } ${
                  locked
                    ? "bg-slate-100 text-slate-400"
                    : state === "done"
                      ? "bg-brand-600 text-white"
                      : state === "running"
                        ? "animate-pulse bg-amber-400 text-white"
                        : state === "blocked"
                          ? "bg-red-500 text-white"
                          : "bg-slate-200 text-slate-600"
                }`}
              >
                {locked ? "🔒" : state === "done" ? statusIcon.done : i + 1}
              </span>
              <div className="min-w-0">
                <p
                  className={`truncate font-medium ${
                    locked ? "text-slate-400" : "text-slate-900"
                  } ${isSidebar ? "text-xs" : "text-sm"}`}
                >
                  {step.label}
                </p>
                {!isSidebar && null}
              </div>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
