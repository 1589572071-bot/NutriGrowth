import { getOrderedPains, initInsightDraft } from "@/lib/insight/utils";
import { initNutritionDraft } from "@/lib/nutrition/utils";
import { initDarrenDraft } from "@/lib/darren/utils";
import { INTERNAL_WORKFLOW_STEPS, type WorkflowContext, type WorkflowStep } from "@/lib/types";

function stepMeta(step: WorkflowStep) {
  return INTERNAL_WORKFLOW_STEPS.find((s) => s.id === step);
}

/** Agent 跑完后的摘要（尚未人工确认） */
function buildAgentSummaryLines(step: WorkflowStep, ctx: WorkflowContext): string[] {
  const product = ctx.product_name || ctx.product_id || "当前产品";

  if (step === "insight" && ctx.insight_data) {
    const draft = ctx.insight_draft ?? initInsightDraft(ctx.insight_data);
    const audiences = ctx.insight_data.audiences.slice(0, 3).map((a) => a.name);
    const pains = getOrderedPains(ctx.insight_data, draft).slice(0, 2);
    return [
      `产品：${product}`,
      ctx.insight_data.confidence_overall != null
        ? `整体置信度 ${ctx.insight_data.confidence_overall}%`
        : "",
      `人群候选：${audiences.join("、") || "—"}`,
      pains.length ? `痛点示例：${pains.map((p) => p.text).join("；")}` : "",
    ].filter(Boolean);
  }

  if (step === "nutrition" && ctx.nutrition_data) {
    const data = ctx.nutrition_data;
    const p0 = data.selling_points.filter((sp) => sp.level === "P0").length;
    return [
      `产品：${product}`,
      data.confidence_overall != null ? `置信度 ${data.confidence_overall}%` : "",
      `映射覆盖率 ${Math.round((data.mapping_coverage_rate ?? 0) * 100)}%`,
      `P0 卖点 ${p0} 条 · 待勾选确认`,
      ctx.nutrition_compliance_status === "passed"
        ? `宣称合规 C 分 ${ctx.nutrition_compliance?.score ?? "—"}`
        : "",
    ].filter(Boolean);
  }

  if (step === "darren" && ctx.darren_data) {
    const draft = ctx.darren_draft ?? initDarrenDraft(ctx.darren_data);
    const primary =
      ctx.darren_data.recommended_influencers.find((k) => k.kol_id === draft.primary_kol_id) ??
      ctx.darren_data.recommended_influencers[0];
    return [
      `产品：${product}`,
      `推荐 ${ctx.darren_data.recommended_influencers.length} 位达人`,
      primary
        ? `系统首推 ${primary.kol_name} · ${Math.round(primary.match_scores.composite_score * 100)} 分`
        : "",
      `请确认主推并下发 Brief`,
    ].filter(Boolean);
  }

  if (step === "darren_confirm") {
    const draft = ctx.darren_draft ?? (ctx.darren_data ? initDarrenDraft(ctx.darren_data) : null);
    const primary = ctx.darren_data?.recommended_influencers.find(
      (k) => k.kol_id === draft?.primary_kol_id
    );
    return [
      `产品：${product}`,
      `主推达人：${primary?.kol_name ?? "—"}`,
      ctx.darren_brief ? `合作 Brief 已组装完成` : `交付审核材料已就绪`,
      `请审核达人回传脚本 / 视频`,
    ].filter(Boolean);
  }

  return [`产品：${product}`, `Agent 分析已完成，请进入系统确认`];
}

export interface StepAgentCompleteMessageResult {
  card: Record<string, unknown>;
  text: string;
  owner: string;
  stepLabel: string;
}

/**
 * 构建「本 Tab Agent 分析完成 → 通知该步负责人」的飞书卡片。
 */
export function buildStepAgentCompleteFeishuMessage(
  step: WorkflowStep,
  ctx: WorkflowContext,
  reviewUrl?: string
): StepAgentCompleteMessageResult {
  const meta = stepMeta(step);
  const owner = meta?.owner ?? "负责人";
  const stepLabel = meta?.label ?? step;
  const agentName = meta?.agent ?? "Agent";
  const productName = ctx.product_name || ctx.product_id || "未命名产品";
  const generatedAt = new Date().toLocaleString("zh-CN", { hour12: false });
  const summaryLines = buildAgentSummaryLines(step, ctx);

  const textLines = [
    `【${stepLabel} · ${agentName} 已完成】${productName}`,
    `负责人：${owner}`,
    ...summaryLines.map((l) => `· ${l}`),
    reviewUrl ? `前往确认：${reviewUrl}` : "",
    `时间：${generatedAt}`,
  ].filter(Boolean);
  const text = textLines.join("\n");

  const elements: Record<string, unknown>[] = [
    {
      tag: "div",
      text: {
        tag: "lark_md",
        content: `**${stepLabel}** · ${agentName} 分析已完成\n**负责人** · ${owner}`,
      },
    },
    { tag: "hr" },
    {
      tag: "div",
      text: {
        tag: "lark_md",
        content: `**结果摘要**\n${summaryLines.map((l) => `- ${l}`).join("\n")}`,
      },
    },
  ];

  if (reviewUrl) {
    elements.push({ tag: "hr" });
    elements.push({
      tag: "action",
      actions: [
        {
          tag: "button",
          text: { tag: "plain_text", content: `查看并确认 · ${stepLabel}` },
          type: "primary",
          url: reviewUrl,
        },
      ],
    });
  }

  elements.push({
    tag: "note",
    elements: [
      {
        tag: "lark_md",
        content: `NutriGrowth · Path 1 内部协同 · ${generatedAt}`,
      },
    ],
  });

  const card = {
    config: { wide_screen_mode: true },
    header: {
      template: step === "darren_confirm" ? "orange" : "blue",
      title: {
        tag: "plain_text",
        content: `${stepLabel} · 分析完成 · ${productName}`,
      },
    },
    elements,
  };

  return { card, text, owner, stepLabel };
}

/** @deprecated 使用 buildStepAgentCompleteFeishuMessage */
export function buildStepHandoffFeishuMessage(
  _completedStep: WorkflowStep,
  targetStep: WorkflowStep,
  ctx: WorkflowContext,
  reviewUrl?: string
): StepAgentCompleteMessageResult {
  return buildStepAgentCompleteFeishuMessage(targetStep, ctx, reviewUrl);
}
