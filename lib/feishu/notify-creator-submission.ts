import type { BriefPackageSnapshot, CreatorSubmission } from "@/lib/types/collaboration";
import type { CreatorSubmissionNotifyType } from "@/lib/feishu/creator-submission-message";

/** 达人提交脚本/视频后通知飞书（失败不阻断提交） */
export async function notifyCreatorSubmissionToFeishu(
  type: CreatorSubmissionNotifyType,
  brief: BriefPackageSnapshot,
  submission: CreatorSubmission
): Promise<void> {
  const reviewUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/workflow/internal`
      : undefined;

  try {
    await fetch("/api/feishu/creator-submission", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type,
        brief,
        submission: {
          ...submission,
          brief_id: brief.brief_id,
          product_id: brief.product_id,
        },
        review_url: reviewUrl,
      }),
    });
  } catch {
    // 通知失败不影响达人提交
  }
}
