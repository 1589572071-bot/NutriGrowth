"use client";

import { useEffect, useMemo, useState } from "react";
import { AgentSettingsPanel } from "@/components/workbench/agent-settings-panel";
import { InsightWorkbench } from "@/components/workbench/insight/insight-workbench";
import { NutritionWorkbench } from "@/components/workbench/nutrition/nutrition-workbench";
import { ContentWorkbench } from "@/components/workbench/content/content-workbench";
import { DarrenWorkbench } from "@/components/workbench/darren/darren-workbench";
import { ComplianceMeter } from "@/components/workbench/compliance-meter";
import { ProductSelectPanel } from "@/components/workbench/product-select-panel";
import { Stepper } from "@/components/workbench/stepper";
import { getLibraryService } from "@/lib/services/library-index";
import { useWorkflowStore } from "@/lib/store/workflow-store";
import type { Product, RiskItem, WorkflowStep } from "@/lib/types";

export default function WorkflowPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedId, setSelectedId] = useState("");

  const {
    ctx,
    stepStates,
    activeStep,
    contentViewMode,
    isRunning,
    error,
    initSession,
    selectProduct,
    updateContext,
    updateInsightDraft,
    updateInsightData,
    confirmInsight,
    updateNutritionDraft,
    updateNutritionData,
    confirmNutrition,
    updateContentDraft,
    updateContentData,
    submitContentForAudit,
    confirmComplianceReview,
    rejectComplianceReview,
    enterAuditMode,
    setContentViewMode,
    updateDarrenDraft,
    confirmDarren,
    runStep,
    runFullPipeline,
    regenerateContent,
    setActiveStep,
    reset,
  } = useWorkflowStore();

  useEffect(() => {
    if (!ctx) initSession();
  }, [ctx, initSession]);

  useEffect(() => {
    getLibraryService()
      .listProducts()
      .then(setProducts)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (activeStep === "compliance") setActiveStep("content");
  }, [activeStep, setActiveStep]);

  const handleStepClick = (step: WorkflowStep) => {
    if (step !== "content") setContentViewMode("edit");
    setActiveStep(step);
  };

  const handleStart = () => {
    const product = products.find((p) => p.product_id === selectedId);
    if (product) selectProduct(product);
  };

  const complianceBlocked = stepStates.compliance?.status === "blocked";
  const complianceConfirmed = stepStates.compliance?.confirmed === true;
  const darrenConfirmed = stepStates.darren?.confirmed === true;

  const sidebarStepStates = useMemo(() => {
    const contentStatus = complianceBlocked
      ? "blocked"
      : (stepStates.content?.status ?? "pending");
    return {
      ...stepStates,
      content: {
        ...stepStates.content,
        status: contentStatus,
        confirmed: stepStates.content?.confirmed,
      },
    };
  }, [stepStates, complianceBlocked]);

  const showCompliancePanel =
    activeStep === "darren" && ctx?.compliance_score !== undefined;

  const showAgentSettings = !!ctx;

  const isSelectStep = activeStep === "select";
  const isInsightStep = activeStep === "insight";
  const isNutritionStep = activeStep === "nutrition";
  const isContentStep = activeStep === "content";
  const isDarrenStep = activeStep === "darren";

  return (
    <div className="flex h-full w-full">
      <aside className="flex h-full w-52 shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-white">
        <div className="shrink-0 border-b border-slate-100 px-3 py-2.5">
          <h1 className="text-sm font-bold text-slate-900">新品内容生产</h1>
        </div>
        <nav className="shrink-0 px-1.5 py-2">
          <Stepper
            variant="sidebar"
            activeStep={activeStep === "compliance" ? "content" : activeStep}
            stepStates={sidebarStepStates}
            onStepClick={handleStepClick}
          />
        </nav>
        {showAgentSettings && (
          <div className="shrink-0 border-t border-slate-100 p-2">
            <AgentSettingsPanel
              compact
              activeStep={activeStep === "compliance" ? "content" : activeStep}
              ctx={ctx}
              onUpdate={updateContext}
            />
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {error && (
          <div className="shrink-0 border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">
            {error}
          </div>
        )}

        {ctx && activeStep !== "select" && (
          <div className="shrink-0 flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2">
            <button
              type="button"
              disabled={isRunning}
              onClick={() => runFullPipeline()}
              className="rounded-md bg-brand-600 px-3 py-1.5 text-xs text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {isRunning ? "运行中…" : "一键跑通全流程"}
            </button>
            {activeStep === "nutrition" && stepStates.insight?.status === "done" && (
              <button
                type="button"
                disabled={isRunning}
                onClick={() => runStep("nutrition")}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs hover:bg-slate-50 disabled:opacity-50"
              >
                运行营养 Agent
              </button>
            )}
            {isContentStep && stepStates.nutrition?.status === "done" && (
              <button
                type="button"
                disabled={isRunning}
                onClick={() => runStep("content")}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs hover:bg-slate-50 disabled:opacity-50"
              >
                运行内容 Agent
              </button>
            )}
            {activeStep === "darren" &&
              complianceConfirmed &&
              stepStates.compliance?.status === "done" && (
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => runStep("darren")}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs hover:bg-slate-50 disabled:opacity-50"
                >
                  运行达人匹配 Agent
                </button>
              )}
            <button
              type="button"
              onClick={reset}
              className="ml-auto rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
            >
              重置
            </button>
          </div>
        )}

        {complianceBlocked && isContentStep && (
          <div className="shrink-0 border-b border-red-200 bg-red-50 px-4 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs text-red-800">合规未通过</p>
              <button
                type="button"
                disabled={isRunning}
                onClick={() => regenerateContent()}
                className="rounded-md bg-red-600 px-3 py-1 text-xs text-white hover:bg-red-700 disabled:opacity-50"
              >
                重新生成内容
              </button>
            </div>
          </div>
        )}

        <div className="flex min-h-0 flex-1">
          <div
            className={`min-h-0 flex-1 ${
              isInsightStep || isNutritionStep || isContentStep || isDarrenStep
                ? "overflow-hidden px-2 py-2"
                : isSelectStep
                  ? "overflow-y-auto px-2 py-2"
                  : "overflow-y-auto px-3 py-3"
            }`}
          >
            {isSelectStep && (
              <ProductSelectPanel
                products={products}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onStart={handleStart}
              />
            )}

            {ctx && !isSelectStep && (
              <>
                {isInsightStep && (
                  <InsightWorkbench
                    ctx={ctx}
                    isRunning={isRunning}
                    onRunInsight={() => runStep("insight")}
                    onUpdateDraft={updateInsightDraft}
                    onUpdateData={updateInsightData}
                    onConfirm={() => {
                      if (confirmInsight()) setActiveStep("nutrition");
                    }}
                  />
                )}

                {isNutritionStep && (
                  <NutritionWorkbench
                    ctx={ctx}
                    isRunning={isRunning}
                    onRunNutrition={() => runStep("nutrition")}
                    onUpdateDraft={updateNutritionDraft}
                    onUpdateData={updateNutritionData}
                    onConfirm={() => {
                      if (confirmNutrition()) setActiveStep("content");
                    }}
                  />
                )}

                {isContentStep && (
                  <ContentWorkbench
                    ctx={ctx}
                    isRunning={isRunning}
                    viewMode={contentViewMode}
                    complianceBlocked={complianceBlocked}
                    complianceConfirmed={complianceConfirmed}
                    onRunContent={() => runStep("content")}
                    onUpdateDraft={updateContentDraft}
                    onUpdateData={updateContentData}
                    onUpdateContext={updateContext}
                    onSubmitForAudit={submitContentForAudit}
                    onConfirmReview={confirmComplianceReview}
                    onRejectReview={rejectComplianceReview}
                    onEnterAuditMode={enterAuditMode}
                    onGoToDarren={() => setActiveStep("darren")}
                    onResubmitCompliance={submitContentForAudit}
                  />
                )}

                {isDarrenStep && (
                  <DarrenWorkbench
                    ctx={ctx}
                    isRunning={isRunning}
                    darrenConfirmed={darrenConfirmed}
                    onRunDarren={() => runStep("darren")}
                    onUpdateDraft={updateDarrenDraft}
                    onConfirm={confirmDarren}
                  />
                )}
              </>
            )}
          </div>

          {showCompliancePanel && (
            <aside className="w-52 shrink-0 overflow-y-auto border-l border-slate-200 bg-slate-50/50 p-2">
              <ComplianceMeter
                score={ctx?.compliance_score}
                blocked={ctx?.blocked_flag}
              />
              {ctx?.risk_items && ctx.risk_items.length > 0 && (
                <div className="card mt-3">
                  <h3 className="text-sm font-semibold text-slate-900">风险摘要</h3>
                  <ul className="mt-2 space-y-1 text-xs text-slate-600">
                    {ctx.risk_items.slice(0, 4).map((r: RiskItem, i: number) => (
                      <li key={i}>
                        [{r.level}] {r.original}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
