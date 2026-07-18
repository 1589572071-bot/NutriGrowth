"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  getAgentService,
  withAgentExecutionMode,
  assertManualAgentExecutionAllowed,
  ManualAgentRequiresLlmError,
  isPipelineForcedDemo,
} from "@/lib/services";
import {
  flattenScriptsForAudit,
  getActiveScripts,
  createSessionId,
  formatTimestamp,
} from "@/lib/utils";
import {
  buildConfirmedInsightPayload,
  initInsightDraft,
  mapInsightToLegacy,
} from "@/lib/insight/utils";
import { initNutritionDraft, mapNutritionToLegacy } from "@/lib/nutrition/utils";
import {
  executeNutritionCopilotAction,
  type NutritionCopilotActionId,
  type NutritionCopilotPayload,
} from "@/lib/nutrition/copilot-actions";
import { buildNutritionComplianceCheckInput } from "@/lib/nutrition/compliance-input";
import { NutritionAgentInputError } from "@/lib/nutrition/pain-solution-engine";
import { assembleNutritionPrompt, tracePrompt } from "@/lib/prompts";
import { buildUpstreamFromAgent1 } from "@/lib/nutrition/upstream-from-agent1";
import {
  buildUpstreamTags,
  initContentDraft,
  mapContentToLegacy,
} from "@/lib/content/utils";
import { DEFAULT_INSIGHT_DRAFT } from "@/lib/types/insight";
import { DEFAULT_NUTRITION_DRAFT } from "@/lib/types/nutrition";
import { DEFAULT_CONTENT_DRAFT } from "@/lib/types/content";
import { DEFAULT_DARREN_DRAFT } from "@/lib/types/darren";
import { publishBriefPackage, buildBriefSnapshotFromCtx } from "@/lib/collaboration/brief-bridge";
import { runDemoCrossPathChain } from "@/lib/demo/full-chain-demo";
import {
  initDarrenDraft,
  mapDarrenToLegacy,
  prepareDarrenDispatch,
  allDeliveriesApproved,
  normalizeDarrenDraft,
  refreshCreatorBriefInCtx,
} from "@/lib/darren/utils";
import type { DarrenData, DarrenDraftState } from "@/lib/types/darren";
import type { InsightData, InsightDraftState } from "@/lib/types/insight";
import type { NutritionData, NutritionDraftState } from "@/lib/types/nutrition";
import type { ContentData, ContentDraftState } from "@/lib/types/content";
import type {
  GeneratedScripts,
  PipelineLogEntry,
  Product,
  StepState,
  WorkflowContext,
  WorkflowStep,
} from "@/lib/types";
import { INTERNAL_WORKFLOW_STEPS } from "@/lib/types";
import {
  mergeProductWorkspaces,
  snapshotFromStore,
  type ProductWorkspaceMap,
} from "@/lib/workflow/product-workspace";

const INTERNAL_PIPELINE_ORDER: WorkflowStep[] = [
  "insight",
  "nutrition",
  "darren",
  "darren_confirm",
];

const FULL_PIPELINE_ORDER: WorkflowStep[] = [
  "insight",
  "nutrition",
  "darren",
  "content",
  "darren_confirm",
];

export type WorkflowMode = "internal" | "full";

function pipelineForMode(mode: WorkflowMode): WorkflowStep[] {
  return mode === "internal" ? INTERNAL_PIPELINE_ORDER : FULL_PIPELINE_ORDER;
}

type ContentViewMode = "edit" | "audit";

interface WorkflowStore {
  ctx: WorkflowContext | null;
  workflowMode: WorkflowMode;
  stepStates: Partial<Record<WorkflowStep, StepState>>;
  activeStep: WorkflowStep;
  contentViewMode: ContentViewMode;
  pipelineLogs: PipelineLogEntry[];
  isRunning: boolean;
  error: string | null;
  productWorkspaces: ProductWorkspaceMap;

  initSession: (mode?: WorkflowMode) => void;
  selectProduct: (product: Product) => void;
  updateContext: (patch: Partial<WorkflowContext>) => void;
  updateInsightDraft: (patch: Partial<InsightDraftState>) => void;
  updateInsightData: (updater: (data: InsightData) => InsightData) => void;
  confirmInsight: () => boolean;
  sendInsightCardToContact: (args: {
    receiveId: string;
    receiveIdType?: string;
    contactName?: string;
    reviewUrl?: string;
  }) => Promise<boolean>;
  /** 洞察 Agent 完成后自动通知默认飞书联系人 */
  notifyInsightResultToFeishu: () => Promise<boolean>;
  /** 本 Tab Agent 分析完成后通知该步负责人（摘要 + 链接） */
  notifyStepAgentCompleteToFeishu: (step: WorkflowStep, reviewUrl?: string) => Promise<boolean>;
  /** @deprecated 使用 notifyStepAgentCompleteToFeishu */
  notifyStepHandoffToFeishu: (
    completedStep: WorkflowStep,
    targetStep: WorkflowStep,
    reviewUrl?: string
  ) => Promise<boolean>;
  /** Path 1：确认后自动进入下一步并运行 Agent */
  advanceInternalPipelineAfterConfirm: (completedStep: WorkflowStep) => Promise<void>;
  approveInsightReview: () => boolean;
  rejectInsightReview: () => void;
  updateNutritionDraft: (patch: Partial<NutritionDraftState>) => void;
  updateNutritionData: (updater: (data: NutritionData) => NutritionData) => void;
  runNutritionCopilotAction: (
    action: NutritionCopilotActionId,
    payload?: NutritionCopilotPayload
  ) => Promise<string | null>;
  runNutritionComplianceCheck: () => Promise<boolean>;
  confirmNutrition: () => boolean;
  updateContentDraft: (patch: Partial<ContentDraftState>) => void;
  updateContentData: (updater: (data: ContentData) => ContentData) => void;
  confirmContent: () => boolean;
  submitContentForAudit: () => Promise<boolean>;
  confirmComplianceReview: () => void;
  rejectComplianceReview: () => void;
  enterAuditMode: () => void;
  setContentViewMode: (mode: ContentViewMode) => void;
  runComplianceCheck: () => Promise<boolean>;
  updateDarrenDraft: (patch: Partial<DarrenDraftState>) => void;
  updateDarrenData: (updater: (data: DarrenData) => DarrenData) => void;
  confirmDarren: () => boolean;
  confirmDarrenDispatch: () => boolean;
  prepareDarrenDispatchStep: () => boolean;
  editScripts: (scripts: GeneratedScripts) => void;
  runStep: (step: WorkflowStep) => Promise<void>;
  runInsightAndNutritionParallel: () => Promise<void>;
  runFullPipeline: () => Promise<void>;
  regenerateContent: () => Promise<void>;
  confirmStep: (step: WorkflowStep) => void;
  setActiveStep: (step: WorkflowStep) => void;
  setWorkflowMode: (mode: WorkflowMode) => void;
  addLog: (agent: string, message: string, status?: PipelineLogEntry["status"]) => void;
  resetAll: () => void;
}

const initialStepStates: Partial<Record<WorkflowStep, StepState>> = {
  select: { status: "pending" },
  insight: { status: "pending" },
  nutrition: { status: "pending" },
  content: { status: "pending" },
  compliance: { status: "pending" },
  darren: { status: "pending" },
  darren_confirm: { status: "pending" },
};

export const useWorkflowStore = create<WorkflowStore>()(
  persist(
    (set, get) => ({
      ctx: null,
      workflowMode: "internal" as WorkflowMode,
      stepStates: { ...initialStepStates },
      activeStep: "select",
      contentViewMode: "edit",
      pipelineLogs: [],
      isRunning: false,
      error: null,
      productWorkspaces: {},

      initSession: (mode: WorkflowMode = "internal") => {
        set({
          workflowMode: mode,
          ctx: {
            session_id: createSessionId(),
            product_id: "",
            product_name: "",
            category: "",
            ingredients: [],
            compliance_target: "scripts",
            compliance_strictness: "standard",
            audit_platforms: ["all"],
            current_step: 0,
            updated_at: new Date().toISOString(),
          },
          stepStates: { ...initialStepStates },
          activeStep: "select",
          contentViewMode: "edit",
          pipelineLogs: [],
          isRunning: false,
          error: null,
          productWorkspaces: get().productWorkspaces,
        });
      },

      selectProduct: (product) => {
        const state = get();
        let workspaces = mergeProductWorkspaces(
          state.productWorkspaces,
          snapshotFromStore(state)
        );

        const saved = workspaces[product.product_id];
        if (saved?.stepStates.select?.status === "done") {
          const resumeStep =
            saved.activeStep === "select" ? "insight" : saved.activeStep;
          set({
            productWorkspaces: workspaces,
            ctx: saved.ctx,
            stepStates: saved.stepStates,
            activeStep: resumeStep,
            pipelineLogs: saved.pipelineLogs ?? [],
            contentViewMode: "edit",
            error: null,
          });
          get().addLog("系统", `继续协同：${product.product_name}`, "info");
          return;
        }

        const sessionId = state.ctx?.session_id ?? createSessionId();
        set({
          productWorkspaces: workspaces,
          ctx: {
            session_id: sessionId,
            product_id: product.product_id,
            product_name: product.product_name,
            category: product.category,
            ingredients: product.ingredients,
            platform: "all",
            darren_style: "seeding",
            marketing_goal: "conversion",
            compliance_target: "scripts",
            compliance_strictness: "standard",
            audit_platforms: ["all"],
            current_step: 1,
            updated_at: new Date().toISOString(),
          },
          stepStates: {
            ...initialStepStates,
            select: { status: "done" },
          },
          activeStep: "insight",
          error: null,
        });
        get().addLog("系统", `已选择产品：${product.product_name}`, "success");
      },

      updateContext: (patch) => {
        const ctx = get().ctx;
        if (!ctx) return;
        set({
          ctx: { ...ctx, ...patch, updated_at: new Date().toISOString() },
        });
      },

      updateInsightDraft: (patch) => {
        const ctx = get().ctx;
        if (!ctx) return;
        const draft = { ...(ctx.insight_draft ?? DEFAULT_INSIGHT_DRAFT), ...patch };
        set({
          ctx: { ...ctx, insight_draft: draft, updated_at: new Date().toISOString() },
        });
      },

      updateInsightData: (updater) => {
        const ctx = get().ctx;
        if (!ctx?.insight_data) return;
        const next = updater(ctx.insight_data);
        set({
          ctx: {
            ...ctx,
            insight_data: { ...next, generation_mode: "manual" },
            updated_at: new Date().toISOString(),
          },
        });
        get().addLog("用户洞察", "已手动编辑洞察内容", "info");
      },

      confirmInsight: () => {
        const ctx = get().ctx;
        if (!ctx?.insight_data) {
          set({ error: "请先生成用户洞察" });
          return false;
        }
        const draft = ctx.insight_draft ?? initInsightDraft(ctx.insight_data);
        if (draft.selected_audience_ids.length === 0) {
          set({ error: "请至少勾选 1 个目标人群画像" });
          return false;
        }
        if (
          ctx.insight_data.confidence_overall !== null &&
          ctx.insight_data.confidence_overall <= 60 &&
          draft.selected_audience_ids.length === 0
        ) {
          set({ error: "低置信度洞察需人工确认至少 1 个人群画像" });
          return false;
        }
        const legacy = mapInsightToLegacy(ctx.insight_data, draft);
        const confirmed = buildConfirmedInsightPayload(ctx.insight_data, draft);
        set({
          ctx: {
            ...ctx,
            ...legacy,
            insight_draft: draft,
            insight_confirmed: confirmed,
            updated_at: new Date().toISOString(),
          },
          error: null,
        });
        get().confirmStep("insight");
        get().addLog("用户洞察", "已确认洞察并同步至工作流上下文", "success");
        return true;
      },

      sendInsightCardToContact: async ({ receiveId, receiveIdType, contactName, reviewUrl }) => {
        const ctx = get().ctx;
        if (!ctx?.insight_data) {
          set({ error: "请先生成用户洞察" });
          return false;
        }
        if (!receiveId) {
          set({ error: "请选择飞书联系人" });
          return false;
        }
        const draft = ctx.insight_draft ?? initInsightDraft(ctx.insight_data);
        if (draft.selected_audience_ids.length === 0) {
          set({ error: "请至少勾选 1 个目标人群画像" });
          return false;
        }
        get().addLog(
          "飞书同步",
          `正在将用户洞察报告发送至飞书联系人${contactName ? ` @${contactName}` : ""}…`,
          "info"
        );
        try {
          const res = await fetch("/api/feishu/insight-sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ctx,
              receive_id: receiveId,
              receive_id_type: receiveIdType,
              review_url: reviewUrl,
            }),
          });
          const json = await res.json().catch(() => ({} as Record<string, unknown>));
          if (!res.ok) {
            const msg = (json?.error as string) || "飞书同步失败";
            const notConfigured =
              json?.code === "FEISHU_MESSAGING_NOT_CONFIGURED" ||
              json?.code === "CONTACT_NOT_CONFIGURED";
            get().addLog("飞书同步", msg, notConfigured ? "warning" : "error");
            set({ error: msg });
            return false;
          }
          const current = get().ctx;
          if (current) {
            set({
              ctx: {
                ...current,
                insight_review: {
                  status: "sent",
                  contact_id: receiveId,
                  contact_name: contactName,
                  sent_at: new Date().toISOString(),
                },
                updated_at: new Date().toISOString(),
              },
              error: null,
            });
          }
          get().addLog(
            "飞书同步",
            `已发送用户洞察报告至飞书联系人${contactName ? ` @${contactName}` : ""}，等待系统内确认`,
            "success"
          );
          return true;
        } catch (e) {
          const msg = e instanceof Error ? e.message : "飞书同步失败";
          get().addLog("飞书同步", msg, "error");
          set({ error: msg });
          return false;
        }
      },

      /**
       * 洞察 Agent（DeepSeek）返回完整结果后触发：
       * 自动调用飞书发送 API，通知默认联系人。
       * 发送失败只记日志，不阻断洞察结果展示。
       */
      notifyInsightResultToFeishu: async () => {
        // 一键 Demo（Mock）不打真实飞书，避免误发
        if (isPipelineForcedDemo()) return false;

        const ctx = get().ctx;
        if (!ctx?.insight_data) return false;

        const reviewUrl =
          typeof window !== "undefined"
            ? `${window.location.origin}${window.location.pathname}`
            : undefined;

        get().addLog(
          "飞书通知",
          "洞察完成事件：正在发送至 .env.local 配置的默认飞书收件人…",
          "info"
        );

        try {
          const res = await fetch("/api/feishu/insight-sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ctx,
              review_url: reviewUrl,
            }),
          });
          const json = await res.json().catch(() => ({} as Record<string, unknown>));
          if (!res.ok) {
            get().addLog(
              "飞书通知",
              (json?.error as string) || "自动发送飞书消息失败",
              "warning"
            );
            return false;
          }
          const receiveId = (json?.receive_id as string) || undefined;
          const current = get().ctx;
          if (current) {
            set({
              ctx: {
                ...current,
                insight_review: {
                  status: "sent",
                  contact_id: receiveId,
                  contact_name: "默认收件人",
                  sent_at: new Date().toISOString(),
                },
                updated_at: new Date().toISOString(),
              },
            });
          }
          get().addLog(
            "飞书通知",
            "已将用户洞察完整结果发送至默认飞书收件人（FEISHU_INSIGHT_RECEIVE_ID）",
            "success"
          );
          return true;
        } catch (e) {
          get().addLog(
            "飞书通知",
            e instanceof Error ? e.message : "自动发送飞书消息失败",
            "warning"
          );
          return false;
        }
      },

      notifyStepAgentCompleteToFeishu: async (step, reviewUrl) => {
        if (isPipelineForcedDemo()) return false;

        const ctx = get().ctx;
        if (!ctx) return false;

        const meta = INTERNAL_WORKFLOW_STEPS.find((s) => s.id === step);
        get().addLog(
          "飞书通知",
          `${meta?.label ?? step} Agent 已完成，正在通知负责人 ${meta?.owner ?? ""}…`,
          "info"
        );

        try {
          const url =
            reviewUrl ??
            (typeof window !== "undefined"
              ? `${window.location.origin}${window.location.pathname}`
              : undefined);

          const res = await fetch("/api/feishu/step-notify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ step, ctx, review_url: url }),
          });
          const json = await res.json().catch(() => ({} as Record<string, unknown>));
          if (!res.ok) {
            get().addLog(
              "飞书通知",
              (json?.error as string) || "Agent 完成飞书通知失败",
              "warning"
            );
            return false;
          }
          get().addLog(
            "飞书通知",
            (json?.message as string) || "已发送 Agent 完成通知",
            "success"
          );
          return true;
        } catch (e) {
          get().addLog(
            "飞书通知",
            e instanceof Error ? e.message : "Agent 完成飞书通知失败",
            "warning"
          );
          return false;
        }
      },

      notifyStepHandoffToFeishu: async (completedStep, targetStep, reviewUrl) =>
        get().notifyStepAgentCompleteToFeishu(targetStep, reviewUrl),

      advanceInternalPipelineAfterConfirm: async (completedStep) => {
        if (get().workflowMode !== "internal") return;

        const NEXT: Partial<Record<WorkflowStep, WorkflowStep>> = {
          insight: "nutrition",
          nutrition: "darren",
          darren: "darren_confirm",
        };
        const targetStep = NEXT[completedStep];
        if (!targetStep) return;

        if (targetStep === "darren_confirm") {
          set({ activeStep: targetStep, error: null });
          get().prepareDarrenDispatchStep();
          get().addLog("内部协同", "已进入交付审核，Brief 已就绪", "success");
          return;
        }

        try {
          assertManualAgentExecutionAllowed();
        } catch (e) {
          const message =
            e instanceof ManualAgentRequiresLlmError
              ? e.message
              : e instanceof Error
                ? e.message
                : "需要配置 LLM API";
          set({ activeStep: targetStep, error: message });
          return;
        }

        await get().runStep(targetStep);
        if (get().error) return;

        if (targetStep === "nutrition") {
          await get().runNutritionComplianceCheck();
        }
      },

      approveInsightReview: () => {
        const ok = get().confirmInsight();
        if (!ok) return false;
        const ctx = get().ctx;
        if (ctx) {
          set({
            ctx: {
              ...ctx,
              insight_review: {
                ...(ctx.insight_review ?? { status: "sent" }),
                status: "approved",
                decided_at: new Date().toISOString(),
              },
              updated_at: new Date().toISOString(),
            },
          });
        }
        get().addLog("飞书审核", "审核通过，继续下一步", "success");
        return true;
      },

      rejectInsightReview: () => {
        const ctx = get().ctx;
        if (!ctx) return;
        set({
          ctx: {
            ...ctx,
            insight_review: {
              ...(ctx.insight_review ?? { status: "sent" }),
              status: "rejected",
              decided_at: new Date().toISOString(),
            },
            updated_at: new Date().toISOString(),
          },
          error: "审核未通过",
        });
        get().addLog("飞书审核", "审核未通过，流程已停止", "error");
      },

      updateNutritionDraft: (patch) => {
        const ctx = get().ctx;
        if (!ctx) return;
        const draft = { ...(ctx.nutrition_draft ?? DEFAULT_NUTRITION_DRAFT), ...patch };
        const legacy = ctx.nutrition_data
          ? mapNutritionToLegacy(ctx.nutrition_data, draft)
          : null;
        set({
          ctx: {
            ...ctx,
            nutrition_draft: draft,
            nutrition_compliance: undefined,
            nutrition_compliance_status: "pending",
            ...(legacy ?? {}),
            updated_at: new Date().toISOString(),
          },
        });
      },

      updateNutritionData: (updater) => {
        const ctx = get().ctx;
        if (!ctx?.nutrition_data) return;
        const next = updater(ctx.nutrition_data);
        const draft = ctx.nutrition_draft ?? initNutritionDraft(next);
        const legacy = mapNutritionToLegacy(next, draft);
        set({
          ctx: {
            ...ctx,
            nutrition_data: next,
            nutrition_compliance: undefined,
            nutrition_compliance_status: "pending",
            ...legacy,
            updated_at: new Date().toISOString(),
          },
        });
        get().addLog("营养知识", "已手动编辑营养知识内容", "info");
      },

      runNutritionCopilotAction: async (action, payload = {}) => {
        const ctx = get().ctx;
        if (!ctx?.nutrition_data) {
          set({ error: "请先生成营养知识卡片" });
          return null;
        }

        set({ isRunning: true, error: null });
        await new Promise((r) => setTimeout(r, 600));

        tracePrompt(
          assembleNutritionPrompt({
            product_id: ctx.product_id,
            product_name: ctx.product_name,
            upstream_from_agent1: buildUpstreamFromAgent1(ctx),
            copilot_request: {
              action,
              focused_pain_id: payload.painId,
              instruction: payload.instruction,
              chat_refs: payload.refs,
            },
          })
        );

        try {
          const result = executeNutritionCopilotAction(ctx, action, payload);
          const draft = ctx.nutrition_draft ?? initNutritionDraft(result.data);
          const legacy = mapNutritionToLegacy(result.data, draft);
          set({
            ctx: {
              ...get().ctx!,
              nutrition_data: result.data,
              nutrition_compliance: undefined,
              nutrition_compliance_status: "pending",
              ...legacy,
              updated_at: new Date().toISOString(),
            },
            isRunning: false,
          });
          get().addLog("营养助手", result.message, "success");
          return result.message;
        } catch (e) {
          const message = e instanceof Error ? e.message : "营养助手执行失败";
          set({ isRunning: false, error: message });
          get().addLog("营养助手", message, "error");
          return null;
        }
      },

      runNutritionComplianceCheck: async () => {
        const ctx = get().ctx;
        if (!ctx?.nutrition_data) {
          set({ error: "请先生成营养知识卡片" });
          return false;
        }
        try {
          assertManualAgentExecutionAllowed();
        } catch (e) {
          const message = e instanceof Error ? e.message : "需要配置 LLM API";
          set({ error: message });
          return false;
        }
        const draft = ctx.nutrition_draft ?? initNutritionDraft(ctx.nutrition_data);
        try {
          buildNutritionComplianceCheckInput(ctx.nutrition_data, draft, ctx.product_id);
        } catch (e) {
          const message = e instanceof Error ? e.message : "请先勾选卖点";
          set({ error: message });
          return false;
        }

        set({ isRunning: true, error: null });
        await new Promise((r) => setTimeout(r, 600));

        const service = getAgentService();

        try {
          const { report, status } = await service.runNutritionComplianceCheck(ctx);

          set({
            ctx: {
              ...get().ctx!,
              nutrition_compliance: report,
              nutrition_compliance_status: status,
              updated_at: new Date().toISOString(),
            },
            isRunning: false,
          });

          get().addLog(
            "营养合规",
            `宣称审核完成 · C_score ${report.score}${report.blocked ? " · 存在高风险表述" : " · 可沉淀"} · ${service.mode}`,
            report.blocked ? "error" : "success"
          );

          if (report.blocked) {
            set({ error: "宣称合规审核未通过，请修改后重新审核" });
            return false;
          }
          if (get().workflowMode === "internal") {
            void get().notifyStepAgentCompleteToFeishu("nutrition");
          }
          return true;
        } catch (e) {
          const message = e instanceof Error ? e.message : "合规审核失败";
          set({ isRunning: false, error: message });
          get().addLog("营养合规", message, "error");
          return false;
        }
      },

      confirmNutrition: () => {
        const ctx = get().ctx;
        if (!ctx?.nutrition_data) {
          set({ error: "请先生成营养知识卡片" });
          return false;
        }
        const draft = ctx.nutrition_draft ?? initNutritionDraft(ctx.nutrition_data);
        if (draft.selected_selling_point_ids.length === 0) {
          set({ error: "请至少勾选 1 条卖点" });
          return false;
        }
        if (ctx.nutrition_compliance_status !== "passed") {
          set({ error: "请先完成宣称合规审核并通过" });
          return false;
        }
        if (ctx.nutrition_compliance?.blocked || (ctx.nutrition_compliance?.score ?? 100) < 60) {
          set({ error: "宣称合规审核未通过，无法沉淀" });
          return false;
        }
        const legacy = mapNutritionToLegacy(ctx.nutrition_data, draft);
        set({
          ctx: {
            ...ctx,
            ...legacy,
            nutrition_draft: draft,
            updated_at: new Date().toISOString(),
          },
          error: null,
        });
        get().confirmStep("nutrition");
        get().addLog("营养知识", "已确认卖点并同步至工作流上下文", "success");
        return true;
      },

      updateContentDraft: (patch) => {
        const ctx = get().ctx;
        if (!ctx) return;
        const draft = { ...(ctx.content_draft ?? DEFAULT_CONTENT_DRAFT), ...patch };
        const legacy = ctx.content_data
          ? mapContentToLegacy(ctx.content_data, draft)
          : null;
        set({
          ctx: {
            ...ctx,
            content_draft: draft,
            ...(legacy
              ? {
                  generated_scripts: {
                    xiaohongshu_copy: legacy.xiaohongshu_copy,
                    douyin_script: legacy.douyin_script,
                    live_script: legacy.live_script,
                  },
                  content_tags: legacy.content_tags,
                }
              : {}),
            updated_at: new Date().toISOString(),
          },
        });
      },

      updateContentData: (updater) => {
        const ctx = get().ctx;
        if (!ctx?.content_data) return;
        const next = updater(ctx.content_data);
        const draft = ctx.content_draft ?? initContentDraft(next);
        const legacy = mapContentToLegacy(next, draft);
        set({
          ctx: {
            ...ctx,
            content_data: next,
            content_draft: draft,
            generated_scripts: {
              xiaohongshu_copy: legacy.xiaohongshu_copy,
              douyin_script: legacy.douyin_script,
              live_script: legacy.live_script,
            },
            content_tags: legacy.content_tags,
            compliance_review_status: "none",
            updated_at: new Date().toISOString(),
          },
          stepStates: {
            ...get().stepStates,
            compliance: { status: "pending", confirmed: false },
          },
        });
        get().addLog("内容创意", "已手动编辑剧本内容", "info");
      },

      confirmContent: () => {
        const ctx = get().ctx;
        if (!ctx?.content_data) {
          set({ error: "请先生成内容剧本" });
          return false;
        }
        const draft = ctx.content_draft ?? initContentDraft(ctx.content_data);
        if (!draft.selected_version_id) {
          set({ error: "请选定一个脚本版本" });
          return false;
        }
        const legacy = mapContentToLegacy(ctx.content_data, draft);
        set({
          ctx: {
            ...ctx,
            content_draft: draft,
            generated_scripts: {
              xiaohongshu_copy: legacy.xiaohongshu_copy,
              douyin_script: legacy.douyin_script,
              live_script: legacy.live_script,
            },
            script_draft: undefined,
            content_tags: legacy.content_tags,
            updated_at: new Date().toISOString(),
          },
          error: null,
        });
        get().confirmStep("content");
        get().addLog("内容创意", "剧本已锁定，正在提交合规检测…", "success");
        return true;
      },

      runComplianceCheck: async (): Promise<boolean> => {
        const ctx = get().ctx;
        if (!ctx) return false;
        const scripts = getActiveScripts(ctx);
        if (!scripts) {
          set({ error: "请先生成内容剧本" });
          return false;
        }

        try {
          assertManualAgentExecutionAllowed();
        } catch (e) {
          const message = e instanceof Error ? e.message : "需要配置 LLM API";
          set({ error: message });
          return false;
        }

        const service = getAgentService();
        const auditText = flattenScriptsForAudit(scripts);
        get().addLog("合规审核 Agent", "正在审核全平台剧本用词与合理性…");
        const out = await service.runCompliance(auditText, ctx);
        const failed = out.blocked_flag || out.compliance_score < 60;

        set({
          ctx: {
            ...get().ctx!,
            compliance_score: out.compliance_score,
            risk_items: out.risk_items,
            modification_suggestions: out.modification_suggestions,
            compliant_version: out.compliant_version,
            blocked_flag: out.blocked_flag,
            updated_at: new Date().toISOString(),
          },
          stepStates: {
            ...get().stepStates,
            compliance: { status: failed ? "blocked" : "done", confirmed: false },
          },
        });

        get().addLog(
          "合规审核 Agent",
          `剧本合规评分 ${out.compliance_score}/100${failed ? "，需修改或重新生成" : ""}`,
          failed ? "warning" : "success"
        );

        return !failed;
      },

      submitContentForAudit: async () => {
        if (!get().confirmContent()) return false;

        set({ isRunning: true, error: null });
        try {
          const passed = await get().runComplianceCheck();
          if (!passed) {
            set({
              isRunning: false,
              error: "剧本合规审核未通过，请修改分镜后重新提交",
            });
            return false;
          }

          set({
            isRunning: false,
            ctx: {
              ...get().ctx!,
              compliance_review_status: "pending",
              content_submitted_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
          });
          get().addLog(
            "飞书 Mock",
            "已 CC @王法务 · 飞书卡片「查看完整脚本」→ 进入审核模式",
            "info"
          );
          return true;
        } catch (e) {
          const msg = e instanceof Error ? e.message : "合规审核失败";
          get().addLog("系统", msg, "error");
          set({ isRunning: false, error: msg });
          return false;
        }
      },

      confirmComplianceReview: () => {
        const ctx = get().ctx;
        if (!ctx?.compliance_score) {
          set({ error: "暂无合规审核结果" });
          return;
        }
        get().confirmStep("compliance");
        set({
          contentViewMode: "edit",
          error: null,
          ctx: {
            ...ctx,
            compliance_review_status: "approved",
            blocked_flag: false,
            updated_at: new Date().toISOString(),
          },
          stepStates: {
            ...get().stepStates,
            compliance: { status: "done", confirmed: true },
          },
        });
        get().addLog("合规审核", "@王法务 已审核通过，可进入合作分发", "success");
      },

      rejectComplianceReview: () => {
        const ctx = get().ctx;
        if (!ctx) return;
        set({
          contentViewMode: "edit",
          ctx: {
            ...ctx,
            compliance_review_status: "rejected",
            blocked_flag: true,
            updated_at: new Date().toISOString(),
          },
          stepStates: {
            ...get().stepStates,
            compliance: { status: "blocked", confirmed: false },
          },
          error: "合规审核已驳回，请运营修改分镜后重新提交",
        });
        get().addLog("飞书 Mock", "已通知运营 @李小明 修改脚本", "warning");
      },

      enterAuditMode: () => {
        set({ contentViewMode: "audit", activeStep: "content" });
        get().addLog("系统", "已进入合规审核模式（只读）", "info");
      },

      setContentViewMode: (mode) => set({ contentViewMode: mode }),

      updateDarrenDraft: (patch) => {
        const ctx = get().ctx;
        if (!ctx) return;
        const draft = normalizeDarrenDraft({ ...ctx.darren_draft, ...patch });
        let nextCtx: WorkflowContext = {
          ...ctx,
          darren_draft: draft,
          ...(ctx.darren_data ? mapDarrenToLegacy(ctx.darren_data, draft) : {}),
          updated_at: new Date().toISOString(),
        };
        const refreshed = refreshCreatorBriefInCtx(nextCtx);
        if (refreshed) {
          nextCtx = {
            ...nextCtx,
            ...refreshed,
            ...mapDarrenToLegacy(refreshed.darren_data, draft),
          };
        }
        set({ ctx: nextCtx });
      },

      updateDarrenData: (updater) => {
        const ctx = get().ctx;
        if (!ctx?.darren_data) return;
        const next = updater(ctx.darren_data);
        const draft = ctx.darren_draft ?? initDarrenDraft(next);
        const legacy = mapDarrenToLegacy(next, draft);
        set({
          ctx: {
            ...ctx,
            darren_data: next,
            darren_draft: draft,
            ...legacy,
            updated_at: new Date().toISOString(),
          },
        });
      },

      confirmDarren: () => {
        const ctx = get().ctx;
        if (!ctx?.darren_data) {
          set({ error: "请先运行达人匹配 Agent" });
          return false;
        }
        const draft = ctx.darren_draft ?? initDarrenDraft(ctx.darren_data);
        if (!draft.primary_kol_id) {
          set({ error: "请选定首选达人" });
          return false;
        }
        let nextCtx: WorkflowContext = { ...ctx, darren_draft: draft };
        const refreshed = refreshCreatorBriefInCtx(nextCtx);
        if (refreshed) {
          nextCtx = {
            ...nextCtx,
            ...refreshed,
            ...mapDarrenToLegacy(refreshed.darren_data, draft),
          };
        } else {
          nextCtx = {
            ...nextCtx,
            ...mapDarrenToLegacy(ctx.darren_data, draft),
          };
        }
        set({
          ctx: { ...nextCtx, updated_at: new Date().toISOString() },
          error: null,
        });
        get().confirmStep("darren");
        const snapshot = buildBriefSnapshotFromCtx(get().ctx!);
        if (snapshot) {
          publishBriefPackage(snapshot);
          get().addLog("协同桥", "合作 Brief 已同步至达人创作台（Path 2）", "success");
        }
        get().addLog("达人匹配", "已确认初选主推达人", "success");
        return true;
      },

      confirmDarrenDispatch: () => {
        const ctx = get().ctx;
        if (!ctx?.darren_data) {
          set({ error: "请先完成合作分发准备" });
          return false;
        }
        const draft = ctx.darren_draft ?? initDarrenDraft(ctx.darren_data);
        if (!draft.primary_kol_id) {
          set({ error: "请选定首选达人" });
          return false;
        }
        if (!allDeliveriesApproved(draft.kol_deliveries)) {
          set({ error: "请完成达人三项交付物的运营审核" });
          return false;
        }
        if (!draft.distribution_confirmed) {
          set({ error: "交付物尚未全部通过审核" });
          return false;
        }
        const legacy = mapDarrenToLegacy(ctx.darren_data, draft);
        set({
          ctx: {
            ...ctx,
            darren_draft: draft,
            ...legacy,
            updated_at: new Date().toISOString(),
          },
          error: null,
        });
        get().confirmStep("darren_confirm");
        get().addLog("媒介协同", "达人交付物已全部通过，流程完成", "success");
        return true;
      },

      prepareDarrenDispatchStep: () => {
        const ctx = get().ctx;
        if (!ctx?.darren_data || !ctx.darren_draft?.primary_kol_id) {
          set({ error: "请先在达人初选步锁定主推达人" });
          return false;
        }
        if (!get().stepStates.compliance?.confirmed && get().workflowMode === "full") {
          set({ error: "请先完成内容合规审核" });
          return false;
        }
        if (!get().stepStates.darren?.confirmed && get().workflowMode === "internal") {
          set({ error: "请先完成达人初选" });
          return false;
        }
        const hadBrief = !!ctx.darren_brief;
        const prepared = prepareDarrenDispatch(ctx);
        if (!prepared) {
          set({ error: "无法生成合作 Brief" });
          return false;
        }
        const draft = ctx.darren_draft;
        const legacy = mapDarrenToLegacy(prepared.darren_data, draft);
        const primary = prepared.darren_data.recommended_influencers.find(
          (k) => k.kol_id === draft.primary_kol_id
        );
        set({
          ctx: {
            ...ctx,
            ...prepared,
            ...legacy,
            updated_at: new Date().toISOString(),
          },
          stepStates: {
            ...get().stepStates,
            darren_confirm: { status: "done", confirmed: false },
          },
          error: null,
        });
        get().addLog(
          "媒介协同",
          `合作 Brief 已就绪 · 待发往 ${primary?.kol_name ?? "主推达人"} 进入拍摄`,
          "success"
        );
        if (!hadBrief && get().workflowMode === "internal") {
          void get().notifyStepAgentCompleteToFeishu("darren_confirm");
        }
        return true;
      },

      editScripts: (scripts) => {
        const ctx = get().ctx;
        if (!ctx) return;
        set({
          ctx: {
            ...ctx,
            script_draft: scripts,
            updated_at: new Date().toISOString(),
          },
          stepStates: {
            ...get().stepStates,
            compliance: { status: "pending", confirmed: false },
          },
          error: null,
        });
        get().addLog("用户", "已手动修改剧本，请重新提交合规审核", "info");
      },

      addLog: (agent, message, status = "info") => {
        const entry: PipelineLogEntry = {
          id: `${Date.now()}-${Math.random()}`,
          agent,
          message,
          timestamp: formatTimestamp(),
          status,
        };
        set((s) => ({ pipelineLogs: [...s.pipelineLogs, entry] }));
      },

      confirmStep: (step) => {
        set((s) => ({
          stepStates: {
            ...s.stepStates,
            [step]: { ...s.stepStates[step], status: "done", confirmed: true },
          },
        }));
        get().addLog("用户", `已确认「${step}」步骤`, "success");
      },

      setWorkflowMode: (mode: WorkflowMode) => set({ workflowMode: mode }),

      setActiveStep: (step) => set({ activeStep: step }),

      runInsightAndNutritionParallel: async () => {
        const { ctx, stepStates, isRunning } = get();
        if (isRunning) return;
        if (!ctx?.product_id) {
          set({ error: "请先选择产品" });
          return;
        }
        if (stepStates.select?.status !== "done") {
          set({ error: "请先选择产品" });
          return;
        }

        try {
          assertManualAgentExecutionAllowed();
        } catch (e) {
          const message = e instanceof Error ? e.message : "需要配置 LLM API";
          set({ error: message });
          return;
        }

        set({
          isRunning: true,
          error: null,
          stepStates: {
            ...get().stepStates,
            insight: { status: "running" },
          },
          activeStep: "insight",
        });

        const service = getAgentService();
        const base = { ...get().ctx! };

        try {
          get().addLog(
            "系统",
            "启动用户洞察 Agent · 营养 Agent 将在洞察确认后以痛点靶向模式运行",
            "info"
          );
          get().addLog("用户洞察 Agent", "标签驱动三路检索：品类 / 成分 / 人群…");

          const insightOut = await service.runInsight(base);

          let updated = { ...base };

          const insightDraft = insightOut.data ? initInsightDraft(insightOut.data) : undefined;
          updated = {
            ...updated,
            target_audience: insightOut.target_audience,
            pain_points: insightOut.pain_points,
            content_opportunities: insightOut.content_opportunities,
            audience_tags: insightOut.audience_tags,
            product_tags: insightOut.product_tags,
            insight_data: insightOut.data,
            insight_draft: insightDraft,
            insight_confirmed: undefined,
            insight_review: undefined,
            current_step: 2,
          };

          get().addLog(
            "用户洞察 Agent",
            `洞察完成 · 整体置信度 ${insightOut.data?.confidence_overall ?? "-"}% · 请确认痛点后运行营养 Agent`,
            "success"
          );

          updated.updated_at = new Date().toISOString();
          set({
            ctx: updated,
            stepStates: {
              ...get().stepStates,
              insight: { status: "done", confirmed: false },
            },
            isRunning: false,
          });
          // DeepSeek 洞察完整结果返回后：触发飞书通知事件
          if (updated.insight_data) {
            void get().notifyInsightResultToFeishu();
          }
        } catch (e) {
          const msg = e instanceof Error ? e.message : "Agent 执行失败";
          get().addLog("系统", msg, "error");
          set({
            isRunning: false,
            error: msg,
            stepStates: {
              ...get().stepStates,
              insight: { status: "error" },
            },
          });
        }
      },

      runStep: async (step) => {
        const { ctx, stepStates } = get();
        if (!ctx?.product_id) {
          set({ error: "请先选择产品" });
          return;
        }

        const pipeline = pipelineForMode(get().workflowMode);
        const idx = pipeline.indexOf(step);

        if (step === "insight" || step === "nutrition") {
          if (stepStates.select?.status !== "done") {
            set({ error: "请先选择产品" });
            return;
          }
          if (step === "nutrition" && !stepStates.insight?.confirmed) {
            set({ error: "请先确认用户洞察" });
            return;
          }
        } else if (step === "darren") {
          if (!stepStates.insight?.confirmed || !stepStates.nutrition?.confirmed) {
            set({ error: "请先确认用户洞察与营养知识" });
            return;
          }
        } else if (step === "darren_confirm") {
          if (get().workflowMode === "internal" && !stepStates.darren?.confirmed) {
            set({ error: "请先完成达人初选并确认主推" });
            return;
          }
        } else if (idx > 0) {
          const prev = pipeline[idx - 1];
          if (stepStates[prev]?.status !== "done") {
            set({ error: `请先完成上一步` });
            return;
          }
        }

        if (step === "content") {
          if (!stepStates.darren?.confirmed) {
            set({ error: "请先完成达人初选并确认主推" });
            return;
          }
        }

        if (step === "darren_confirm") {
          if (get().workflowMode === "full") {
            if (!stepStates.compliance?.confirmed) {
              set({ error: "请先在内容创意步完成合规送审并通过法务复核" });
              return;
            }
            if (stepStates.compliance?.status === "blocked") {
              set({ error: "合规审核未通过，无法进入合作分发" });
              return;
            }
          } else if (!stepStates.darren?.confirmed) {
            set({ error: "请先完成达人初选并确认主推" });
            return;
          }
        }

        try {
          assertManualAgentExecutionAllowed();
        } catch (e) {
          const message =
            e instanceof ManualAgentRequiresLlmError
              ? e.message
              : e instanceof Error
                ? e.message
                : "需要配置 LLM API";
          set({ error: message });
          return;
        }

        set((s) => ({
          isRunning: true,
          error: null,
          stepStates: { ...s.stepStates, [step]: { status: "running" } },
          activeStep: step,
        }));

        const service = getAgentService();

        try {
          let updated = { ...get().ctx! };

          if (step === "insight") {
            get().addLog("用户洞察 Agent", "标签驱动三路检索：品类 / 成分 / 人群…");
            const out = await service.runInsight(updated);
            const draft = out.data ? initInsightDraft(out.data) : undefined;
            updated = {
              ...updated,
              target_audience: out.target_audience,
              pain_points: out.pain_points,
              content_opportunities: out.content_opportunities,
              audience_tags: out.audience_tags,
              product_tags: out.product_tags,
              insight_data: out.data,
              insight_draft: draft,
              insight_confirmed: undefined,
              insight_review: undefined,
              current_step: 2,
            };
            get().addLog(
              "用户洞察 Agent",
              `洞察完成 · 整体置信度 ${out.data?.confidence_overall ?? "-"}%`,
              "success"
            );
          }

          if (step === "nutrition") {
            if (!updated.insight_confirmed?.confirmed_pain_point_ids?.length) {
              throw new NutritionAgentInputError();
            }
            get().addLog(
              "营养知识 Agent",
              "靶向模式：成分 + Agent 1 确认痛点 → pain_solution_mapping…"
            );
            const out = await service.runNutrition(updated);
            const data = out.data;
            const draft = data ? initNutritionDraft(data) : undefined;
            const legacy = data && draft ? mapNutritionToLegacy(data, draft) : out;
            updated = {
              ...updated,
              nutrition_data: data,
              nutrition_draft: draft,
              nutrition_compliance: undefined,
              nutrition_compliance_status: "pending",
              compliant_claims: legacy.compliant_claims,
              forbidden_claims: legacy.forbidden_claims,
              scenario_copy: legacy.scenario_copy,
              scientific_backup: legacy.scientific_backup,
              current_step: 3,
            };
            get().addLog(
              "营养知识 Agent",
              `营养知识卡片生成完成 · 置信度 ${data?.confidence_overall ?? "-"}% · 映射覆盖率 ${Math.round((data?.mapping_coverage_rate ?? 0) * 100)}%`,
              "success"
            );
          }

          if (step === "content") {
            get().addLog("内容创意 Agent", "正在并行生成小红书/抖音/直播剧本…");
            const out = await service.runContent(updated);
            const data = out.data;
            const draft = data ? initContentDraft(data) : undefined;
            const legacy =
              data && draft
                ? mapContentToLegacy(data, draft)
                : {
                    xiaohongshu_copy: out.xiaohongshu_copy,
                    douyin_script: out.douyin_script,
                    live_script: out.live_script,
                    content_tags: out.content_tags,
                  };
            updated = {
              ...updated,
              content_data: data,
              content_draft: draft,
              generated_scripts: {
                xiaohongshu_copy: legacy.xiaohongshu_copy,
                douyin_script: legacy.douyin_script,
                live_script: legacy.live_script,
              },
              script_draft: undefined,
              content_tags: legacy.content_tags,
              compliance_score: undefined,
              risk_items: undefined,
              modification_suggestions: undefined,
              compliant_version: undefined,
              blocked_flag: undefined,
              current_step: 4,
            };
            set((s) => ({
              stepStates: {
                ...s.stepStates,
                compliance: { status: "pending", confirmed: false },
              },
            }));
            get().addLog("内容创意 Agent", "多平台剧本生成完成，可在本步编辑并提交合规", "success");
          }

          if (step === "darren") {
            const label = "初选";
            get().addLog("达人匹配 Agent", `三维矩阵${label}匹配：人群 + 内容 + ROI…`);
            const out = await service.runDarrenMatch(updated);
            const data = out.data;
            const prevDraft = get().ctx?.darren_draft;
            let draft = data ? initDarrenDraft(data) : undefined;
            if (data && draft && prevDraft?.primary_kol_id) {
              const stillPrimary = data.recommended_influencers.some(
                (k) => k.kol_id === prevDraft.primary_kol_id
              );
              if (stillPrimary) {
                draft = {
                  ...draft,
                  primary_kol_id: prevDraft.primary_kol_id,
                  standby_kol_ids: prevDraft.standby_kol_ids.filter((id) =>
                    data.recommended_influencers.some((k) => k.kol_id === id)
                  ),
                  quotation_sent: prevDraft.quotation_sent,
                  distribution_confirmed: prevDraft.distribution_confirmed,
                };
              }
            }
            updated = {
              ...updated,
              darren_data: data,
              darren_draft: draft,
              recommended_darrens: out.recommended_darrens,
              current_step: 4,
            };
            if (data && draft) {
              const refreshed = refreshCreatorBriefInCtx(updated);
              if (refreshed) {
                updated = {
                  ...updated,
                  ...refreshed,
                  ...mapDarrenToLegacy(refreshed.darren_data, draft),
                };
              } else {
                updated = {
                  ...updated,
                  darren_brief: out.darren_brief,
                  brief_id: out.brief_id,
                };
              }
            }
            const top = data?.recommended_influencers[0];
            get().addLog(
              "达人匹配 Agent",
              `${label}推荐 ${data?.recommended_influencers.length ?? 0} 位达人 · 首选 ${top?.kol_name ?? "-"}（${top ? Math.round(top.match_scores.composite_score * 100) : "-"}分）`,
              "success"
            );
            if (data?.data_coverage_report) {
              get().addLog(
                "数据适配层",
                `Mock 就绪度 ${Math.round(data.data_coverage_report.data_readiness_score * 100)}% · ${data.data_coverage_report.connected_mock_assets?.length ?? 0} 项 Mock 资产已加载（详见 API data_coverage_report）`,
                "info"
              );
            }
          }

          if (step === "darren_confirm") {
            get().addLog("媒介协同", "正在组装合作 Brief 与拍摄素材包…");
            const prepared = prepareDarrenDispatch(updated);
            if (!prepared) {
              throw new Error("无法生成合作 Brief，请确认初选主推达人");
            }
            const draft = updated.darren_draft ?? initDarrenDraft(prepared.darren_data);
            const legacy = mapDarrenToLegacy(prepared.darren_data, draft);
            const primary = prepared.darren_data.recommended_influencers.find(
              (k) => k.kol_id === draft.primary_kol_id
            );
            updated = {
              ...updated,
              ...prepared,
              ...legacy,
              current_step: 6,
            };
            get().addLog(
              "媒介协同",
              `Brief 已就绪 · ${primary?.kol_name ?? "主推达人"} 待接单拍摄`,
              "success"
            );
          }

          updated.updated_at = new Date().toISOString();
          set({
            ctx: updated,
            stepStates: {
              ...get().stepStates,
              [step]: { status: "done", confirmed: false },
            },
            isRunning: false,
          });
          // 洞察 Agent 完成后通知负责人（内容运营 / 品牌增长）
          if (step === "insight" && updated.insight_data) {
            void get().notifyInsightResultToFeishu();
          }
          if (step === "darren" && get().workflowMode === "internal") {
            void get().notifyStepAgentCompleteToFeishu("darren");
          }
        } catch (e) {
          const msg =
            e instanceof NutritionAgentInputError
              ? `[${e.code}] ${e.message}`
              : e instanceof Error
                ? e.message
                : "Agent 执行失败";
          get().addLog("系统", msg, "error");
          set({
            isRunning: false,
            error: msg,
            stepStates: { ...get().stepStates, [step]: { status: "error" } },
          });
        }
      },

      regenerateContent: async () => {
        set((s) => ({
          stepStates: {
            ...s.stepStates,
            content: { status: "pending", confirmed: false },
            compliance: { status: "pending", confirmed: false },
          },
          activeStep: "content",
          error: null,
        }));
        get().addLog("内容创意 Agent", "重新生成剧本…", "info");
        await get().runStep("content");
      },

      runFullPipeline: async () => {
        await withAgentExecutionMode("demo", async () => {
          const pipeline = pipelineForMode(get().workflowMode);
          const sequentialSteps = pipeline.filter((s) => s !== "insight" && s !== "nutrition");

          get().addLog("系统", "一键 Demo · Path 1–4 全链路 Mock（内部协同 → 达人 → 看盘 → 知识库）", "info");

          await get().runInsightAndNutritionParallel();
          if (get().error) return;
          if (get().stepStates.insight?.status === "done") {
            get().confirmInsight();
          }
          if (get().stepStates.insight?.confirmed) {
            await get().runStep("nutrition");
            if (get().error) return;
          }
          if (get().stepStates.nutrition?.status === "done") {
            await get().runNutritionComplianceCheck();
            if (get().error) return;
            get().confirmNutrition();
          }

          for (const step of sequentialSteps) {
            await get().runStep(step);
            if (get().error) break;
            if (step === "darren" && get().stepStates.darren?.status === "done") {
              get().confirmDarren();
            }
            if (
              step === "content" &&
              get().workflowMode === "full" &&
              get().stepStates.content?.status === "done"
            ) {
              get().confirmStep("content");
              const passed = await get().runComplianceCheck();
              if (!passed) break;
              get().confirmStep("compliance");
              set({
                ctx: {
                  ...get().ctx!,
                  compliance_review_status: "approved",
                  updated_at: new Date().toISOString(),
                },
              });
            }
            if (step === "darren_confirm" && get().stepStates.darren_confirm?.status === "done") {
              const now = new Date().toISOString();
              get().updateDarrenDraft({
                quotation_sent: true,
                brief_package_sent: true,
                kol_deliveries: {
                  shooting_script: {
                    text: "【抖音 · 拍摄脚本】\n\n[0-3s] 快切 · 追着喂钙片\n口播：当妈的都懂，钙片难喂…\n\n[3-8s] 产品特写\n口播：诺特兰德钙铁锌直饮包，开袋即饮",
                    platform: "抖音",
                    review_status: "approved",
                    submitted_at: now,
                    reviewed_at: now,
                    compliance_score: 92,
                  },
                  xiaohongshu_copy: { text: "", review_status: "empty" },
                  video: {
                    text: "成片口播摘要（一键跑通 Mock）",
                    video_url: "https://mock-cdn.example.com/kol/video.mp4",
                    review_status: "approved",
                    submitted_at: now,
                    reviewed_at: now,
                    compliance_score: 88,
                  },
                },
                distribution_confirmed: true,
              });
              get().confirmDarrenDispatch();
            }
          }
          if (!get().error && get().stepStates.darren_confirm?.status === "done") {
            if (!get().stepStates.darren_confirm?.confirmed) {
              const now = new Date().toISOString();
              get().updateDarrenDraft({
                quotation_sent: true,
                brief_package_sent: true,
                kol_deliveries: {
                  shooting_script: {
                    text: "【抖音 · 拍摄脚本】\n\n[0-3s] 快切 · 追着喂钙片\n口播：当妈的都懂，钙片难喂…\n\n[3-8s] 产品特写\n口播：诺特兰德钙铁锌直饮包，开袋即饮",
                    platform: "抖音",
                    review_status: "approved",
                    submitted_at: now,
                    reviewed_at: now,
                    compliance_score: 92,
                  },
                  xiaohongshu_copy: { text: "", review_status: "empty" },
                  video: {
                    text: "成片口播摘要（一键跑通 Mock）",
                    video_url: "https://mock-cdn.example.com/kol/video.mp4",
                    review_status: "approved",
                    submitted_at: now,
                    reviewed_at: now,
                    compliance_score: 88,
                  },
                },
                distribution_confirmed: true,
              });
              get().confirmDarrenDispatch();
            }
            set({
              activeStep: "darren_confirm",
              stepStates: {
                ...get().stepStates,
                darren_confirm: { status: "done", confirmed: true },
              },
            });
            get().addLog("系统", "Path 1 内部协同已完成", "success");

            const crossCtx = await runDemoCrossPathChain({
              ctx: get().ctx!,
              addLog: (agent, message, status) => get().addLog(agent, message, status),
            });
            set({
              ctx: { ...crossCtx, updated_at: new Date().toISOString() },
            });
          }
        });
      },

      resetAll: () => {
        set({
          ctx: null,
          stepStates: { ...initialStepStates },
          activeStep: "select",
          contentViewMode: "edit",
          pipelineLogs: [],
          isRunning: false,
          error: null,
          productWorkspaces: {},
        });
      },
    }),
    {
      name: "nutrigrowth-workflow",
      partialize: (s) => {
        const workspaces = mergeProductWorkspaces(
          s.productWorkspaces ?? {},
          snapshotFromStore(s)
        );
        return {
          ctx: s.ctx,
          workflowMode: s.workflowMode,
          stepStates: s.stepStates,
          activeStep: s.activeStep === "compliance" ? "content" : s.activeStep,
          contentViewMode: s.contentViewMode,
          pipelineLogs: s.pipelineLogs,
          productWorkspaces: workspaces,
        };
      },
    }
  )
);
