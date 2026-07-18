import { getHooksForPain, getOrderedPains, initInsightDraft } from "@/lib/insight/utils";
import type { WorkflowContext } from "@/lib/types";
import type { InsightData, InsightDraftState } from "@/lib/types/insight";

function confidenceTag(score: number | null): string {
  if (score === null) return "";
  if (score >= 85) return `🟢 高置信度 ${score}%`;
  if (score >= 60) return `🟡 中置信度 ${score}%`;
  return `🔴 低置信度 ${score}%`;
}

/** 汇总选中的人群名称 */
function selectedAudienceNames(data: InsightData, draft: InsightDraftState): string[] {
  return data.audiences
    .filter((a) => draft.selected_audience_ids.includes(a.id))
    .map((a) => a.name);
}

export interface InsightMessageBuildResult {
  /** 飞书交互式卡片 */
  card: Record<string, unknown>;
  /** 纯文本兜底（便于日志 / 降级） */
  text: string;
}

export interface InsightMessageOptions {
  /** 审核链接：联系人点击后回到系统进行确认 / 驳回 */
  reviewUrl?: string;
}

/**
 * 依据用户洞察 Agent 的输出（含运营人工勾选）构建飞书消息内容。
 * 数据来源：ctx.insight_data + ctx.insight_draft。
 */
export function buildInsightFeishuMessage(
  ctx: WorkflowContext,
  options: InsightMessageOptions = {}
): InsightMessageBuildResult {
  const data = ctx.insight_data;
  if (!data) {
    throw new Error("缺少洞察数据，无法构建飞书消息");
  }
  const draft = ctx.insight_draft ?? initInsightDraft(data);

  const productName = ctx.product_name || ctx.product_id || "未命名产品";
  const audiences = selectedAudienceNames(data, draft);
  const pains = getOrderedPains(data, draft);
  const generatedAt = new Date().toLocaleString("zh-CN", { hour12: false });

  // ── 文本兜底 ──────────────────────────────────────────────
  const textLines: string[] = [
    `【用户洞察报告】${productName}`,
    confidenceTag(data.confidence_overall),
    `目标人群：${audiences.join("、") || "—"}`,
    "核心痛点 & 内容钩子：",
  ];
  pains.forEach((pain, i) => {
    const hookId = draft.hook_selection_by_pain[pain.id];
    const hook =
      data.content_hooks.find((h) => h.id === hookId) ?? getHooksForPain(data, pain.id)[0];
    textLines.push(`${i + 1}. ${pain.text}`);
    if (hook) textLines.push(`   钩子（${hook.style}）：${hook.text}`);
  });
  if (options.reviewUrl) {
    textLines.push(`前往系统确认/驳回：${options.reviewUrl}`);
  }
  textLines.push(`同步时间：${generatedAt}`);
  const text = textLines.filter(Boolean).join("\n");

  // ── 交互式卡片 ────────────────────────────────────────────
  const elements: Record<string, unknown>[] = [];

  const headerMeta = [confidenceTag(data.confidence_overall)]
    .filter(Boolean)
    .join("  ");
  if (headerMeta) {
    elements.push({
      tag: "div",
      text: { tag: "lark_md", content: headerMeta },
    });
  }

  elements.push({
    tag: "div",
    fields: [
      {
        is_short: true,
        text: {
          tag: "lark_md",
          content: `**🎯 目标人群**\n${audiences.join("、") || "—"}`,
        },
      },
      {
        is_short: true,
        text: {
          tag: "lark_md",
          content: `**🏷️ 品类**\n${ctx.product_tags?.category?.join("/") || "—"}`,
        },
      },
    ],
  });

  elements.push({ tag: "hr" });
  elements.push({
    tag: "div",
    text: { tag: "lark_md", content: "**💡 核心痛点 & 内容钩子**" },
  });

  pains.forEach((pain, i) => {
    const hookId = draft.hook_selection_by_pain[pain.id];
    const hook =
      data.content_hooks.find((h) => h.id === hookId) ?? getHooksForPain(data, pain.id)[0];
    const hookLine = hook ? `\n> 钩子（${hook.style}）：${hook.text}` : "";
    elements.push({
      tag: "div",
      text: {
        tag: "lark_md",
        content: `**${i + 1}. ${pain.text}**${hookLine}`,
      },
    });
  });

  elements.push({ tag: "hr" });

  if (options.reviewUrl) {
    elements.push({
      tag: "div",
      text: {
        tag: "lark_md",
        content: "请点击下方链接前往系统进行 **确认** 或 **驳回**：",
      },
    });
    elements.push({
      tag: "action",
      actions: [
        {
          tag: "button",
          text: { tag: "plain_text", content: "前往系统确认 / 驳回" },
          type: "primary",
          url: options.reviewUrl,
        },
      ],
    });
    elements.push({ tag: "hr" });
  }

  elements.push({
    tag: "note",
    elements: [
      {
        tag: "lark_md",
        content: `NutriGrowth · 用户洞察 Agent · 同步时间 ${generatedAt}`,
      },
    ],
  });

  const card = {
    config: { wide_screen_mode: true },
    header: {
      template: "blue",
      title: {
        tag: "plain_text",
        content: `用户洞察报告 · ${productName}`,
      },
    },
    elements,
  };

  return { card, text };
}
