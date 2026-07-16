"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getAgentService } from "@/lib/services";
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
  buildUpstreamTags,
  initContentDraft,
  mapContentToLegacy,
} from "@/lib/content/utils";
import { DEFAULT_INSIGHT_DRAFT } from "@/lib/types/insight";
import { DEFAULT_NUTRITION_DRAFT } from "@/lib/types/nutrition";
import { DEFAULT_CONTENT_DRAFT } from "@/lib/types/content";
import { DEFAULT_DARREN_DRAFT } from "@/lib/types/darren";
import { initDarrenDraft, mapDarrenToLegacy } from "@/lib/darren/utils";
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

const PIPELINE_ORDER: WorkflowStep[] = [
  "insight",
  "nutrition",
  "content",
  "darren",
];

type ContentViewMode = "edit" | "audit";

interface WorkflowStore {
  ctx: WorkflowContext | null;
  stepStates: Partial<Record<WorkflowStep, StepState>>;
  activeStep: WorkflowStep;
  contentViewMode: ContentViewMode;
  pipelineLogs: PipelineLogEntry[];
  isRunning: boolean;
  error: string | null;

  initSession: () => void;
  selectProduct: (product: Product) => void;
  updateContext: (patch: Partial<WorkflowContext>) => void;
  updateInsightDraft: (patch: Partial<InsightDraftState>) => void;
  updateInsightData: (updater: (data: InsightData) => InsightData) => void;
  confirmInsight: () => boolean;
  updateNutritionDraft: (patch: Partial<NutritionDraftState>) => void;
  updateNutritionData: (updater: (data: NutritionData) => NutritionData) => void;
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
  editScripts: (scripts: GeneratedScripts) => void;
  runStep: (step: WorkflowStep) => Promise<void>;
  runFullPipeline: () => Promise<void>;
  regenerateContent: () => Promise<void>;
  confirmStep: (step: WorkflowStep) => void;
  setActiveStep: (step: WorkflowStep) => void;
  addLog: (agent: string, message: string, status?: PipelineLogEntry["status"]) => void;
  reset: () => void;
}

const initialStepStates: Partial<Record<WorkflowStep, StepState>> = {
  select: { status: "pending" },
  insight: { status: "pending" },
  nutrition: { status: "pending" },
  content: { status: "pending" },
  compliance: { status: "pending" },
  darren: { status: "pending" },
  export: { status: "pending" },
};

export const useWorkflowStore = create<WorkflowStore>()(
  persist(
    (set, get) => ({
      ctx: null,
      stepStates: { ...initialStepStates },
      activeStep: "select",
      contentViewMode: "edit",
      pipelineLogs: [],
      isRunning: false,
      error: null,

      initSession: () => {
        set({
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
        });
      },

      selectProduct: (product) => {
        const sessionId = get().ctx?.session_id ?? createSessionId();
        set({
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
        get().addLog("飞书 Mock", "已模拟同步洞察报告至云文档（Demo）", "info");
        return true;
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
            ...legacy,
            updated_at: new Date().toISOString(),
          },
        });
        get().addLog("营养知识", "已手动编辑营养知识内容", "info");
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
        get().addLog("飞书 Mock", "已模拟沉淀至企业百科（Demo）", "info");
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
        get().addLog("合规审核", "@王法务 已审核通过，可进入达人匹配", "success");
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
        const draft = { ...(ctx.darren_draft ?? DEFAULT_DARREN_DRAFT), ...patch };
        const legacy = ctx.darren_data ? mapDarrenToLegacy(ctx.darren_data, draft) : null;
        set({
          ctx: {
            ...ctx,
            darren_draft: draft,
            ...(legacy ?? {}),
            updated_at: new Date().toISOString(),
          },
        });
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
        get().confirmStep("darren");
        get().addLog("达人匹配", "已确认首选达人并锁定 Brief", "success");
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

      setActiveStep: (step) => set({ activeStep: step }),

      runStep: async (step) => {
        const { ctx, stepStates } = get();
        if (!ctx?.product_id) {
          set({ error: "请先选择产品" });
          return;
        }

        const idx = PIPELINE_ORDER.indexOf(step);
        if (idx > 0) {
          const prev = PIPELINE_ORDER[idx - 1];
          if (stepStates[prev]?.status !== "done") {
            set({ error: `请先完成上一步` });
            return;
          }
        }

        if (step === "darren") {
          if (!stepStates.compliance?.confirmed) {
            set({ error: "请先在内容创意步完成合规送审并通过法务复核" });
            return;
          }
          if (stepStates.compliance?.status === "blocked") {
            set({ error: "合规审核未通过，无法进入达人匹配" });
            return;
          }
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
              current_step: 2,
            };
            get().addLog(
              "用户洞察 Agent",
              `洞察完成 · 整体置信度 ${out.data?.confidence_overall ?? "-"}%`,
              "success"
            );
          }

          if (step === "nutrition") {
            get().addLog("营养知识 Agent", "正在转化合规表述约束与场景话术…");
            const out = await service.runNutrition(updated);
            const data = out.data;
            const draft = data ? initNutritionDraft(data) : undefined;
            const legacy = data && draft ? mapNutritionToLegacy(data, draft) : out;
            updated = {
              ...updated,
              nutrition_data: data,
              nutrition_draft: draft,
              compliant_claims: legacy.compliant_claims,
              forbidden_claims: legacy.forbidden_claims,
              scenario_copy: legacy.scenario_copy,
              scientific_backup: legacy.scientific_backup,
              current_step: 3,
            };
            get().addLog(
              "营养知识 Agent",
              `营养知识卡片生成完成 · 置信度 ${data?.confidence_overall ?? "-"}%`,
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
            get().addLog("达人匹配 Agent", "三维矩阵匹配：人群 + 内容 + ROI…");
            const out = await service.runDarrenMatch(updated);
            const data = out.data;
            const draft = data ? initDarrenDraft(data) : undefined;
            updated = {
              ...updated,
              darren_data: data,
              darren_draft: draft,
              recommended_darrens: out.recommended_darrens,
              darren_brief: out.darren_brief,
              brief_id: out.brief_id,
              current_step: 6,
            };
            const top = data?.recommended_influencers[0];
            get().addLog(
              "达人匹配 Agent",
              `推荐 ${data?.recommended_influencers.length ?? 0} 位达人 · 首选 ${top?.kol_name ?? "-"}（${top ? Math.round(top.match_scores.composite_score * 100) : "-"}分）`,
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

          updated.updated_at = new Date().toISOString();
          set({
            ctx: updated,
            stepStates: {
              ...get().stepStates,
              [step]: { status: "done", confirmed: false },
            },
            isRunning: false,
          });
        } catch (e) {
          const msg = e instanceof Error ? e.message : "Agent 执行失败";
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
        for (const step of PIPELINE_ORDER) {
          await get().runStep(step);
          if (get().error) break;
          if (step === "insight" && get().stepStates.insight?.status === "done") {
            get().confirmInsight();
          }
          if (step === "content" && get().stepStates.content?.status === "done") {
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
          if (step === "darren" && get().stepStates.darren?.status === "done") {
            get().confirmDarren();
          }
        }
        if (!get().error && get().stepStates.darren?.status === "done") {
          if (!get().stepStates.darren?.confirmed) {
            get().confirmDarren();
          }
          set({
            activeStep: "export",
            stepStates: {
              ...get().stepStates,
              export: { status: "done" },
              darren: { status: "done", confirmed: true },
            },
          });
          get().addLog("系统", "全流程执行完成，可导出素材包", "success");
        }
      },

      reset: () => {
        set({
          ctx: null,
          stepStates: { ...initialStepStates },
          activeStep: "select",
          contentViewMode: "edit",
          pipelineLogs: [],
          isRunning: false,
          error: null,
        });
      },
    }),
    {
      name: "nutrigrowth-workflow",
      partialize: (s) => ({
        ctx: s.ctx,
        stepStates: s.stepStates,
        activeStep: s.activeStep === "compliance" ? "content" : s.activeStep,
        contentViewMode: s.contentViewMode,
        pipelineLogs: s.pipelineLogs,
      }),
    }
  )
);
