"use client";

import { FULL_LOOP_STEPS } from "@/lib/demo/path-chain-copy";

export function PathChainStepper({ activeStep = 5 }: { activeStep?: number }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {FULL_LOOP_STEPS.map((step, i) => (
        <div key={step.id} className="flex items-center gap-1">
          {i > 0 && <span className="text-[10px] text-slate-300">→</span>}
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
              step.id === activeStep
                ? "bg-brand-600 text-white"
                : step.id < activeStep
                  ? "bg-brand-50 text-brand-700 ring-1 ring-brand-200"
                  : "bg-slate-100 text-slate-500"
            }`}
            title={step.label}
          >
            {step.id}. {step.short}
          </span>
        </div>
      ))}
    </div>
  );
}
