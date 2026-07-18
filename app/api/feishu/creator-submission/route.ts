import { getFeishuConfig } from "@/lib/feishu/config";
import {
  buildCreatorSubmissionFeishuMessage,
  type CreatorSubmissionNotifyType,
} from "@/lib/feishu/creator-submission-message";
import { FeishuMessagingNotConfiguredError, sendFeishuMessage } from "@/lib/feishu/im";
import type { BriefPackageSnapshot, CreatorSubmission } from "@/lib/types/collaboration";
import { NextResponse } from "next/server";

interface CreatorSubmissionBody {
  type: CreatorSubmissionNotifyType;
  brief: BriefPackageSnapshot;
  submission: CreatorSubmission;
  review_url?: string;
}

/** POST /api/feishu/creator-submission — 达人提交脚本/视频后通知媒介运营 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as CreatorSubmissionBody;
    const { type, brief, submission } = body;

    if (!type || !brief?.brief_id || !submission?.brief_id) {
      return NextResponse.json({ error: "缺少 type / brief / submission" }, { status: 400 });
    }

    const cfg = getFeishuConfig();
    if (!cfg.appId || !cfg.appSecret) {
      return NextResponse.json(
        {
          error: "未配置飞书应用凭证（FEISHU_APP_ID / FEISHU_APP_SECRET）",
          code: "FEISHU_MESSAGING_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    const receiveId = cfg.messaging.insightReceiveId;
    if (!receiveId) {
      return NextResponse.json(
        {
          error: "未配置飞书接收方 FEISHU_INSIGHT_RECEIVE_ID",
          code: "CONTACT_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    const { card, text } = buildCreatorSubmissionFeishuMessage(
      type,
      brief,
      submission,
      body.review_url?.trim() || undefined
    );

    const result = await sendFeishuMessage({
      receiveId,
      receiveIdType: cfg.messaging.receiveIdType,
      msgType: "interactive",
      content: card,
    });

    return NextResponse.json({
      ok: true,
      message: type === "script" ? "已通知媒介：达人脚本待审核" : "已通知媒介：达人视频待审核",
      message_id: result.messageId,
      receive_id: receiveId,
      preview: text,
    });
  } catch (e) {
    if (e instanceof FeishuMessagingNotConfiguredError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 503 });
    }
    const message = e instanceof Error ? e.message : "飞书通知失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
