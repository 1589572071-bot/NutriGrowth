import type { BriefPackageSnapshot } from "@/lib/types/collaboration";
import type { CreatorSubmission } from "@/lib/types/collaboration";

export type CreatorSubmissionNotifyType = "script" | "video";

export interface CreatorSubmissionMessageResult {
  card: Record<string, unknown>;
  text: string;
}

export function buildCreatorSubmissionFeishuMessage(
  type: CreatorSubmissionNotifyType,
  brief: BriefPackageSnapshot,
  submission: CreatorSubmission,
  reviewUrl?: string
): CreatorSubmissionMessageResult {
  const productName = brief.product_name || brief.product_id;
  const kolName = brief.primary_kol_name ?? "达人";
  const generatedAt = new Date().toLocaleString("zh-CN", { hour12: false });
  const title =
    type === "script" ? "达人已提交拍摄脚本" : "达人已提交成片视频";
  const slot =
    type === "script"
      ? submission.kol_deliveries.shooting_script
      : submission.kol_deliveries.video;
  const compliance =
    slot.compliance_score != null ? `合规自检 ${slot.compliance_score} 分` : "";
  const blocked = slot.blocked_flag ? " · 含风险待复核" : "";

  const summaryLines = [
    `产品：${productName}`,
    `达人：${kolName}`,
    type === "script"
      ? `平台：${submission.kol_deliveries.shooting_script.platform ?? brief.platform}`
      : `视频：${submission.kol_deliveries.video.video_url ? "已上传链接" : "已提交"}`,
    compliance ? `${compliance}${blocked}` : "",
    `负责人：媒介运营 · 请进入交付审核`,
  ].filter(Boolean);

  const text = [
    `【${title}】${productName}`,
    ...summaryLines.map((l) => `· ${l}`),
    reviewUrl ? `前往审核：${reviewUrl}` : "",
    `时间：${generatedAt}`,
  ]
    .filter(Boolean)
    .join("\n");

  const elements: Record<string, unknown>[] = [
    {
      tag: "div",
      text: {
        tag: "lark_md",
        content: `**${title}**\n负责人 · 媒介运营`,
      },
    },
    { tag: "hr" },
    {
      tag: "div",
      text: {
        tag: "lark_md",
        content: summaryLines.map((l) => `- ${l}`).join("\n"),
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
          text: { tag: "plain_text", content: "进入交付审核" },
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
        content: `NutriGrowth · Path 2 达人回传 · ${generatedAt}`,
      },
    ],
  });

  const card = {
    config: { wide_screen_mode: true },
    header: {
      template: type === "video" ? "orange" : "wathet",
      title: {
        tag: "plain_text",
        content: `${title} · ${productName}`,
      },
    },
    elements,
  };

  return { card, text };
}
