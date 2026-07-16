"use client";

import { useEffect, useMemo, useState } from "react";
import { AgentOutputPanel } from "@/components/workbench/agent-output-panel";
import { AgentSettingsPanel } from "@/components/workbench/agent-settings-panel";
import { InsightWorkbench } from "@/components/workbench/insight/insight-workbench";
import { NutritionWorkbench } from "@/components/workbench/nutrition/nutrition-workbench";
import { ContentWorkbench } from "@/components/workbench/content/content-workbench";
import { DarrenWorkbench } from "@/components/workbench/darren/darren-workbench";
import { ComplianceMeter } from "@/components/workbench/compliance-meter";
import { ConfirmGate } from "@/components/workbench/confirm-gate";
import { ProductSelectPanel } from "@/components/workbench/product-select-panel";
import { Stepper } from "@/components/workbench/stepper";
import { getLibraryService } from "@/lib/services/library-index";
import { useWorkflowStore } from "@/lib/store/workflow-store";
import { buildExportMarkdown, getActiveScripts } from "@/lib/utils";
import type { GeneratedScripts, Product, RiskItem, WorkflowStep } from "@/lib/types";

export default function WorkflowPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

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
    editScripts,
    runStep,
    runFullPipeline,
    regenerateContent,
    confirmStep,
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

  const handleExport = async () => {
    if (!ctx) return;
    const scripts = getActiveScripts(ctx);
    const md = buildExportMarkdown({
      product_name: ctx.product_name,
      target_audience: ctx.target_audience,
      pain_points: ctx.pain_points,
      compliant_claims: ctx.compliant_claims,
      compliance_score: ctx.compliance_score,
      compliant_version: ctx.compliant_version,
      xiaohongshu_copy: scripts?.xiaohongshu_copy,
      douyin_script: scripts?.douyin_script,
      darren_brief: ctx.darren_brief,
      brief_id: ctx.brief_id,
    });
    await navigator.clipboard.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveToLibrary = async () => {
    if (!ctx) return;
    const scripts = getActiveScripts(ctx);
    if (!scripts) return;
    const svc = getLibraryService();

    if (scripts.douyin_script) {
      await svc.createContentAsset({
        id: "",
        title: `${ctx.product_name} · 抖音脚本`,
        platform: "douyin",
        tags: ctx.content_tags ?? [],
        script_summary: scripts.douyin_script.scenes
          .map((s) => `[${s.time}] ${s.copy}`)
          .join(" → "),
        product_id: ctx.product_id,
        source_brief_id: ctx.brief_id,
        created_at: new Date().toISOString(),
      });
    }
    if (scripts.xiaohongshu_copy) {
      await svc.createContentAsset({
        id: "",
        title: `${ctx.product_name} · 小红书笔记`,
        platform: "xiaohongshu",
        tags: ctx.content_tags ?? [],
        script_summary: scripts.xiaohongshu_copy.slice(0, 120),
        product_id: ctx.product_id,
        source_brief_id: ctx.brief_id,
        created_at: new Date().toISOString(),
      });
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleScriptsChange = (scripts: GeneratedScripts) => {
    editScripts(scripts);
  };

  const complianceBlocked = stepStates.compliance?.status === "blocked";
  const complianceConfirmed = stepStates.compliance?.confirmed === true;
  const showDarrenConfirm =
    stepStates.darren?.status === "done" && !stepStates.darren?.confirmed;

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
    (activeStep === "darren" || activeStep === "export") &&
    ctx?.compliance_score !== undefined;

  const showAgentSettings = ctx && activeStep !== "export";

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
          <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">
            Path A · 洞察 → 营养 → 内容（含合规）→ 达人
          </p>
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
            <p className="text-xs text-red-800">
              剧本合规审核未通过。请在本页修改分镜后重新提交，或一键重新生成内容。
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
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
                    onRunDarren={() => runStep("darren")}
                    onUpdateDraft={updateDarrenDraft}
                    onConfirm={() => {
                      if (confirmDarren()) setActiveStep("export");
                    }}
                  />
                )}

                {showDarrenConfirm && !isDarrenStep && (
                  <div className="mb-4">
                    <ConfirmGate
                      label="达人 Brief"
                      onConfirm={() => {
                        confirmStep("darren");
                        setActiveStep("export");
                      }}
                    />
                  </div>
                )}

                {!isInsightStep && !isNutritionStep && !isContentStep && !isDarrenStep && (
                  <AgentOutputPanel
                    ctx={ctx}
                    activeStep={activeStep}
                    editable={false}
                    onScriptsChange={handleScriptsChange}
                  />
                )}

                {activeStep === "export" && stepStates.darren?.confirmed && (
                  <div className="card mt-4">
                    <h3 className="font-semibold text-slate-900">导出素材包</h3>
                    <p className="mt-2 text-sm text-slate-600">
                      一键复制 Markdown 格式完整素材包（含 AI 生成标识）
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleExport}
                        className="rounded-md bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700"
                      >
                        {copied ? "已复制到剪贴板 ✓" : "复制素材包"}
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveToLibrary}
                        className="rounded-md border border-brand-300 bg-brand-50 px-4 py-2 text-sm text-brand-700 hover:bg-brand-100"
                      >
                        {saved ? "已保存至内容资产库 ✓" : "保存至内容资产库"}
                      </button>
                    </div>
                  </div>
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
