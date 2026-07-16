"use client";

import { WORKFLOW_STEPS, type StepState, type WorkflowStep } from "@/lib/types";

interface StepperProps {
  activeStep: WorkflowStep;
  stepStates: Partial<Record<WorkflowStep, StepState>>;
  onStepClick?: (step: WorkflowStep) => void;
  variant?: "default" | "sidebar";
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
  variant = "default",
}: StepperProps) {
  const isSidebar = variant === "sidebar";

  return (
    <ol className={isSidebar ? "space-y-0.5" : "space-y-2"}>
      {WORKFLOW_STEPS.map((step, i) => {
        const state = stepStates[step.id]?.status ?? "pending";
        const isActive = activeStep === step.id;
        return (
          <li key={step.id}>
            <button
              type="button"
              onClick={() => onStepClick?.(step.id)}
              className={`flex w-full items-center gap-2 rounded-md text-left transition ${
                isSidebar ? "px-2 py-2" : "items-start gap-3 rounded-lg px-3 py-2"
              } ${
                isActive
                  ? "bg-brand-50 ring-1 ring-brand-200"
                  : "hover:bg-slate-50"
              }`}
            >
              <span
                className={`flex shrink-0 items-center justify-center rounded-full font-medium ${
                  isSidebar ? "h-5 w-5 text-[10px]" : "mt-0.5 h-6 w-6 text-xs"
                } ${
                  state === "done"
                    ? "bg-brand-600 text-white"
                    : state === "running"
                      ? "animate-pulse bg-amber-400 text-white"
                      : state === "blocked"
                        ? "bg-red-500 text-white"
                        : "bg-slate-200 text-slate-600"
                }`}
              >
                {state === "done" ? statusIcon.done : i}
              </span>
              <div className="min-w-0">
                <p
                  className={`truncate font-medium text-slate-900 ${
                    isSidebar ? "text-xs" : "text-sm"
                  }`}
                >
                  {step.label}
                </p>
                {!isSidebar && <p className="text-xs text-slate-500">{step.agent}</p>}
              </div>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
