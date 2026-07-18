"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CREATOR_SUBMISSION_EVENT,
  getCreatorSubmissionForProduct,
  mergeCreatorDeliveriesIntoDraft,
  resetGlobalPlatformState,
} from "@/lib/collaboration/brief-bridge";
import { resolveInternalProductProgress } from "@/lib/workflow/internal-product-progress";
import {
  canAccessInternalStep,
  getInternalStepLockReason,
  resolveFallbackInternalStep,
} from "@/lib/workflow/internal-step-guards";
import { snapshotFromStore } from "@/lib/workflow/product-workspace";
import { AgentSettingsPanel } from "@/components/workbench/agent-settings-panel";
import { InsightWorkbench } from "@/components/workbench/insight/insight-workbench";
import { NutritionWorkbench } from "@/components/workbench/nutrition/nutrition-workbench";
import { DarrenWorkbench } from "@/components/workbench/darren/darren-workbench";
import { ProductSelectPanel } from "@/components/workbench/product-select-panel";
import { Stepper } from "@/components/workbench/stepper";
import { normalizeDarrenDraft } from "@/lib/darren/utils";
import { useAgentRuntimeStatus } from "@/lib/hooks/use-agent-runtime-status";
import { setClientLlmConfigured } from "@/lib/services";
import { getLibraryService } from "@/lib/services/library-index";
import { useWorkflowStore } from "@/lib/store/workflow-store";
import { INTERNAL_WORKFLOW_STEPS, type Product, type WorkflowStep } from "@/lib/types";
import { DEMO_PRIMARY_PRODUCT_ID } from "@/lib/analytics/company-analytics";

export function InternalWorkflowPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const agentRuntime = useAgentRuntimeStatus();

  useEffect(() => {
    setClientLlmConfigured(agentRuntime.llm_configured);
  }, [agentRuntime.llm_configured]);

  const manualAgentBlocked = !agentRuntime.llm_configured;

  const {
    ctx,
    stepStates,
    activeStep,
    isRunning,
    error,
    pipelineLogs,
    initSession,
    selectProduct,
    updateContext,
    updateInsightDraft,
    updateInsightData,
    sendInsightCardToContact,
    approveInsightReview,
    rejectInsightReview,
    updateNutritionDraft,
    updateNutritionData,
    runNutritionCopilotAction,
    runNutritionComplianceCheck,
    confirmNutrition,
    updateDarrenDraft,
    confirmDarren,
    confirmDarrenDispatch,
    prepareDarrenDispatchStep,
    advanceInternalPipelineAfterConfirm,
    runStep,
    runFullPipeline,
    setActiveStep,
    setWorkflowMode,
    resetAll,
    productWorkspaces,
  } = useWorkflowStore();

  useEffect(() => {
    setWorkflowMode("internal");
    if (!ctx) initSession("internal");
  }, [ctx, initSession, setWorkflowMode]);

  useEffect(() => {
    fetch("/api/catalog/products")
      .then((r) => r.json())
      .then((data: { products: Product[] }) => {
        const list = data.products ?? [];
        setProducts(list);
        if (!ctx?.product_id) {
          const demo =
            list.find((p) => p.product_id === DEMO_PRIMARY_PRODUCT_ID) ?? list[0];
          if (demo) setSelectedId(demo.product_id);
        }
      })
      .catch(() => {
        getLibraryService()
          .listProducts()
          .then((list) => {
            setProducts(list);
            if (!ctx?.product_id) {
              const demo =
                list.find((p) => p.product_id === DEMO_PRIMARY_PRODUCT_ID) ?? list[0];
              if (demo) setSelectedId(demo.product_id);
            }
          })
          .catch(() => {});
      });
  }, [ctx?.product_id]);

  useEffect(() => {
    if (activeStep === "darren_confirm" && ctx?.darren_data && !ctx.darren_brief && !isRunning) {
      prepareDarrenDispatchStep();
    }
  }, [activeStep, ctx?.darren_data, ctx?.darren_brief, isRunning, prepareDarrenDispatchStep]);

  const creatorSubmitted = !!getCreatorSubmissionForProduct(ctx?.brief_id, ctx?.product_id);
  const syncedBriefRef = useRef<string | null>(null);
  const [submissionTick, setSubmissionTick] = useState(0);

  useEffect(() => {
    const bump = () => setSubmissionTick((t) => t + 1);
    const onStorage = (e: StorageEvent) => {
      if (e.key === "nutrigrowth-creator-submissions") bump();
    };
    window.addEventListener(CREATOR_SUBMISSION_EVENT, bump);
    window.addEventListener("storage", onStorage);
    const id = setInterval(bump, 2500);
    return () => {
      window.removeEventListener(CREATOR_SUBMISSION_EVENT, bump);
      window.removeEventListener("storage", onStorage);
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (!ctx?.product_id) return;
    const sub = getCreatorSubmissionForProduct(ctx.brief_id, ctx.product_id);
    if (!sub) return;
    const scriptStamp =
      sub.kol_deliveries.shooting_script.submitted_at ??
      sub.kol_deliveries.xiaohongshu_copy.submitted_at ??
      sub.submitted_at;
    const syncKey = `${sub.brief_id}-${sub.product_id}-${scriptStamp}-${sub.submitted_at}`;
    if (syncedBriefRef.current === syncKey) return;
    syncedBriefRef.current = syncKey;
    const draft = normalizeDarrenDraft(ctx.darren_draft);
    updateDarrenDraft({
      kol_deliveries: mergeCreatorDeliveriesIntoDraft(draft.kol_deliveries, sub),
    });
  }, [ctx?.brief_id, ctx?.product_id, updateDarrenDraft, submissionTick]);

  const darrenSelectConfirmed = stepStates.darren?.confirmed === true;
  const darrenDispatchConfirmed = stepStates.darren_confirm?.confirmed === true;

  const isStepLocked = (step: WorkflowStep) => !canAccessInternalStep(step, stepStates);

  const handleStepClick = (step: WorkflowStep) => {
    if (!canAccessInternalStep(step, stepStates)) {
      useWorkflowStore.setState({
        error: getInternalStepLockReason(step, stepStates) ?? "该步骤尚未解锁",
      });
      return;
    }
    useWorkflowStore.setState({ error: null });
    setActiveStep(step);
  };

  useEffect(() => {
    if (activeStep === "select") return;
    if (!canAccessInternalStep(activeStep, stepStates)) {
      setActiveStep(resolveFallbackInternalStep(stepStates));
    }
  }, [activeStep, stepStates, setActiveStep]);

  const handleGlobalReset = () => {
    if (
      !window.confirm(
        "确定重置全部演示数据？"
      )
    ) {
      return;
    }
    resetAll();
    resetGlobalPlatformState();
    setSelectedId(DEMO_PRIMARY_PRODUCT_ID);
    setSubmissionTick((t) => t + 1);
  };

  const handleRunFullPipeline = () => {
    const product =
      products.find((p) => p.product_id === DEMO_PRIMARY_PRODUCT_ID) ??
      products.find((p) => p.product_id === selectedId) ??
      products[0];
    if (!product) return;
    selectProduct(product);
    setSelectedId(product.product_id);
    void runFullPipeline();
  };

  const handleStart = () => {
    const product = products.find((p) => p.product_id === selectedId);
    if (!product) return;
    selectProduct(product);

    // 选品「继续流程」即预跑洞察 Agent，进入洞察页时结果可能已在路上/就绪
    const next = useWorkflowStore.getState();
    const alreadyHasInsight = !!next.ctx?.insight_data;
    const alreadyRunning =
      next.stepStates.insight?.status === "running" || next.isRunning;
    if (alreadyHasInsight || alreadyRunning) return;

    if (manualAgentBlocked) {
      useWorkflowStore.setState({
        error: "请配置 LLM API Key 后再继续，或使用选品页「一键跑通全链路 Demo」",
      });
      return;
    }
    void runStep("insight");
  };

  const progressByProductId = useMemo(() => {
    const map: Record<string, ReturnType<typeof resolveInternalProductProgress>> = {};
    const liveSnapshot = snapshotFromStore({
      ctx,
      stepStates,
      activeStep,
      pipelineLogs,
    });

    for (const p of products) {
      const saved = productWorkspaces[p.product_id];
      const isLive = ctx?.product_id === p.product_id && liveSnapshot;
      const stepStatesForProduct = isLive ? stepStates : saved?.stepStates;
      const hasWorkspace = !!(saved?.stepStates.select?.status === "done" || isLive);
      map[p.product_id] = resolveInternalProductProgress(stepStatesForProduct, hasWorkspace);
    }
    return map;
  }, [products, productWorkspaces, ctx?.product_id, stepStates, activeStep]);

  useEffect(() => {
    if (ctx?.product_id) {
      setSelectedId(ctx.product_id);
    }
  }, [ctx?.product_id]);

  const isSelectStep = activeStep === "select";
  const isInsightStep = activeStep === "insight";
  const isNutritionStep = activeStep === "nutrition";
  const isDarrenSelectStep = activeStep === "darren";
  const isDarrenConfirmStep = activeStep === "darren_confirm";

  const insightRunning = stepStates.insight?.status === "running";
  const nutritionRunning = stepStates.nutrition?.status === "running";
  const nutritionConfirmed = stepStates.nutrition?.confirmed === true;
  const nutritionBusy = nutritionRunning || (isRunning && isNutritionStep);

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden">
      <aside className="flex h-full min-h-0 w-52 shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-white">
        <div className="shrink-0 border-b border-slate-100 px-3 py-2.5">
          <p className="text-[10px] font-medium text-brand-600">内部协同</p>
          <h1 className="text-sm font-bold text-slate-900">品牌媒介工作台</h1>
        </div>
        <nav className="shrink-0 px-1.5 py-2">
          <Stepper
            variant="sidebar"
            steps={INTERNAL_WORKFLOW_STEPS}
            activeStep={activeStep}
            stepStates={stepStates}
            isStepLocked={isStepLocked}
            onStepClick={handleStepClick}
          />
        </nav>
        {ctx && (
          <div className="shrink-0 border-t border-slate-100 p-2">
            <AgentSettingsPanel compact activeStep={activeStep} ctx={ctx} onUpdate={updateContext} />
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {error && (
          <div className="shrink-0 border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">
            {error}
          </div>
        )}

        {creatorSubmitted && isDarrenConfirmStep && (
          <div className="shrink-0 border-b border-brand-200 bg-brand-50 px-4 py-2 text-xs text-brand-800">
            有新交付物
          </div>
        )}

        <div className="flex min-h-0 flex-1">
          <div
            className={`min-h-0 flex-1 ${
              !isSelectStep ? "overflow-hidden px-2 py-2" : "overflow-y-auto px-2 py-2"
            }`}
          >
            {isSelectStep && (
              <ProductSelectPanel
                products={products}
                selectedId={selectedId}
                progressByProductId={progressByProductId}
                onSelect={setSelectedId}
                onStart={handleStart}
                onResetGlobal={handleGlobalReset}
                onRunFullPipeline={handleRunFullPipeline}
                pipelineRunning={isRunning}
              />
            )}

            {ctx && !isSelectStep && (
              <div className="flex h-full min-h-0 flex-col">
                {isInsightStep && (
                  <div className="min-h-0 flex-1">
                    <InsightWorkbench
                    ctx={ctx}
                    isRunning={insightRunning}
                    agentRunBlocked={manualAgentBlocked}
                    onRunInsight={() => runStep("insight")}
                    onUpdateDraft={updateInsightDraft}
                    onUpdateData={updateInsightData}
                    onSendCard={sendInsightCardToContact}
                    onApprove={() => {
                      if (approveInsightReview()) {
                        void advanceInternalPipelineAfterConfirm("insight");
                      }
                    }}
                    onReject={rejectInsightReview}
                  />
                  </div>
                )}

                {isNutritionStep && (
                  <div className="min-h-0 flex-1">
                    <NutritionWorkbench
                    ctx={ctx}
                    isRunning={nutritionBusy}
                    agentRunBlocked={manualAgentBlocked}
                    nutritionConfirmed={nutritionConfirmed}
                    complianceReport={ctx.nutrition_compliance}
                    complianceStatus={ctx.nutrition_compliance_status}
                    onRunNutrition={() => runStep("nutrition")}
                    onRunComplianceCheck={() => runNutritionComplianceCheck()}
                    onRunCopilotAction={(action, payload) =>
                      runNutritionCopilotAction(action, payload)
                    }
                    onUpdateDraft={updateNutritionDraft}
                    onUpdateData={updateNutritionData}
                    onConfirm={() => {
                      if (confirmNutrition()) {
                        void advanceInternalPipelineAfterConfirm("nutrition");
                      }
                    }}
                  />
                  </div>
                )}

                {isDarrenSelectStep && (
                  <DarrenWorkbench
                    ctx={ctx}
                    mode="select"
                    isRunning={isRunning}
                    agentRunBlocked={manualAgentBlocked}
                    darrenConfirmed={darrenSelectConfirmed}
                    onRunDarren={() => runStep("darren")}
                    onUpdateDraft={updateDarrenDraft}
                    onUpdateContext={updateContext}
                    onConfirm={() => {
                      const ok = confirmDarren();
                      if (ok) {
                        void advanceInternalPipelineAfterConfirm("darren");
                      }
                      return ok;
                    }}
                  />
                )}

                {isDarrenConfirmStep && (
                  <DarrenWorkbench
                    ctx={ctx}
                    mode="dispatch"
                    isRunning={isRunning}
                    agentRunBlocked={manualAgentBlocked}
                    darrenConfirmed={darrenDispatchConfirmed}
                    onRunDarren={() => prepareDarrenDispatchStep()}
                    onUpdateDraft={updateDarrenDraft}
                    onUpdateContext={updateContext}
                    onConfirm={() => confirmDarrenDispatch()}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
