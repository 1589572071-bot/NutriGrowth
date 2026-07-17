/**
 * 一键 Demo · Path 1 完成后串联 Path 2 / 3 / 知识库 Mock 数据
 */
import {
  buildCampaignDataFromProduct,
  getProductCampaignAnalytics,
} from "@/lib/analytics/company-analytics";
import {
  buildBriefSnapshotFromCtx,
  mirrorDeliveryReview,
  saveCreatorWorkspace,
  submitCreatorScript,
  submitCreatorVideo,
} from "@/lib/collaboration/brief-bridge";
import { publishCreatorPerformance } from "@/lib/collaboration/creator-performance";
import { initContentDraft } from "@/lib/content/utils";
import { buildCreatorDeliveryScript } from "@/lib/darren/delivery-script";
import { patchDeliverySlot } from "@/lib/darren/utils";
import { buildContentOutput, buildReviewOutput } from "@/lib/services/mock-agent-builders";
import { DEFAULT_CONTENT_DRAFT } from "@/lib/types/content";
import type { ContentPlatformKey } from "@/lib/types/content";
import { DEFAULT_KOL_DELIVERIES } from "@/lib/types/darren";
import type { KolDeliveries } from "@/lib/types/darren";
import type { PipelineLogEntry, WorkflowContext } from "@/lib/types";

const DEMO_FULL_CHAIN_KEY = "nutrigrowth-demo-full-chain";

type AddLog = (
  agent: string,
  message: string,
  status?: PipelineLogEntry["status"]
) => void;

function resolveCreatorPlatform(ctx: WorkflowContext): ContentPlatformKey {
  if (ctx.platform === "xiaohongshu" || ctx.platform === "live") return ctx.platform;
  return "douyin";
}

function buildApprovedDeliveries(
  scriptText: string,
  scriptPlatform: string,
  now: string
): KolDeliveries {
  return {
    shooting_script: {
      text: scriptText,
      platform: scriptPlatform,
      review_status: "approved",
      submitted_at: now,
      reviewed_at: now,
      compliance_score: 92,
    },
    xiaohongshu_copy: { text: "", review_status: "empty" },
    video: {
      text: "一键跑通 Mock 成片 · 口播与分镜已对齐",
      video_url: "https://mock-cdn.example.com/kol/demo-full-chain.mp4",
      review_status: "approved",
      submitted_at: now,
      reviewed_at: now,
      compliance_score: 88,
    },
  };
}

/** Path 2 → Path 3 → 知识库叙事（须在 withAgentExecutionMode('demo') 内调用） */
export async function runDemoCrossPathChain(options: {
  ctx: WorkflowContext;
  addLog: AddLog;
}): Promise<WorkflowContext> {
  const { ctx, addLog } = options;
  let nextCtx = { ...ctx };
  const now = new Date().toISOString();

  addLog("Path 2 · 达人创作", "Mock 生成多平台脚本…", "info");
  await new Promise((r) => setTimeout(r, 400));

  const contentOut = buildContentOutput(nextCtx);
  if (!contentOut.data) {
    addLog("Path 2 · 达人创作", "内容生成失败，跳过后续 Path", "warning");
    return nextCtx;
  }

  const draft = initContentDraft(contentOut.data);
  nextCtx = {
    ...nextCtx,
    content_data: contentOut.data,
    content_draft: draft,
    generated_scripts: {
      xiaohongshu_copy: contentOut.xiaohongshu_copy,
      douyin_script: contentOut.douyin_script,
      live_script: contentOut.live_script,
    },
    content_tags: contentOut.content_tags,
    updated_at: now,
  };

  const snapshot = buildBriefSnapshotFromCtx(nextCtx);
  if (!snapshot?.brief_id) {
    addLog("Path 2 · 达人创作", "未找到 Brief 快照，跳过达人链路", "warning");
    return nextCtx;
  }

  const platform = resolveCreatorPlatform(nextCtx);
  const built = buildCreatorDeliveryScript(nextCtx.generated_scripts ?? null, platform);
  const scriptText =
    built?.text ??
    "【抖音 · 拍摄脚本】\n\n[0-3s] Mock 分镜\n口播：诺特兰德钙铁锌直饮包，开袋即饮";
  const scriptPlatform = built?.platform ?? "抖音";

  submitCreatorScript({
    brief_id: snapshot.brief_id,
    product_id: snapshot.product_id,
    session_id: snapshot.session_id,
    kol_deliveries: patchDeliverySlot({ ...DEFAULT_KOL_DELIVERIES }, "shooting_script", {
      text: scriptText,
      platform: scriptPlatform,
      review_status: "submitted",
      submitted_at: now,
    }),
  });

  submitCreatorVideo(snapshot.brief_id, snapshot.session_id, snapshot.product_id, {
    text: "一键跑通 Mock 成片",
    video_url: "https://mock-cdn.example.com/kol/demo-full-chain.mp4",
    review_status: "submitted",
    submitted_at: now,
  });

  const approved = buildApprovedDeliveries(scriptText, scriptPlatform, now);
  mirrorDeliveryReview(snapshot.brief_id, approved, snapshot.product_id);

  saveCreatorWorkspace({
    brief_id: snapshot.brief_id,
    phase: "analytics",
    active_platform: platform,
    active_style:
      nextCtx.darren_style === "professional" ||
      nextCtx.darren_style === "drama" ||
      nextCtx.darren_style === "seeding"
        ? nextCtx.darren_style
        : "seeding",
    draft,
    content_data: contentOut.data,
    video_url: approved.video.video_url ?? "",
    video_voiceover: "",
    preview_scene_index: 0,
    compliance_score: 92,
    blocked: false,
    submitted: true,
    updated_at: now,
  });

  publishCreatorPerformance(snapshot);
  addLog(
    "Path 2 · 达人创作",
    "脚本/成片已提交 · 运营审核已通过 · Brief 可在 /creator 查看",
    "success"
  );

  addLog("Path 3 · 数据看盘", "Mock 复盘 Agent · 读取投放数据…", "info");
  await new Promise((r) => setTimeout(r, 350));

  const productAnalytics = getProductCampaignAnalytics(nextCtx.product_id);
  if (productAnalytics) {
    const campaign = buildCampaignDataFromProduct(productAnalytics);
    const review = buildReviewOutput(campaign, nextCtx);
    nextCtx = {
      ...nextCtx,
      campaign_data: campaign,
      optimization_feedback: review,
      updated_at: new Date().toISOString(),
    };
    addLog(
      "Path 3 · 数据看盘",
      "复盘完成 · cross_link 已回写 · 可在 /analytics 查看",
      "success"
    );
  } else {
    addLog("Path 3 · 数据看盘", "未找到 SKU 投放 Mock，跳过复盘", "warning");
  }

  addLog(
    "知识库",
    "合规词库 / 产品库 / 内容资产 / 违规案例已注入各 Agent Prompt（Mock）",
    "info"
  );

  if (typeof window !== "undefined") {
    localStorage.setItem(
      DEMO_FULL_CHAIN_KEY,
      JSON.stringify({
        at: new Date().toISOString(),
        product_id: nextCtx.product_id,
        brief_id: snapshot.brief_id,
        paths: ["internal", "creator", "analytics", "library"],
      })
    );
  }

  addLog("系统", "四 Path 全链路 Demo 跑通（内部协同 → 达人创作 → 数据看盘 → 知识库）", "success");
  return nextCtx;
}

export function readDemoFullChainMarker(): {
  at: string;
  product_id: string;
  brief_id?: string;
  paths: string[];
} | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(DEMO_FULL_CHAIN_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as {
      at: string;
      product_id: string;
      brief_id?: string;
      paths: string[];
    };
  } catch {
    return null;
  }
}
