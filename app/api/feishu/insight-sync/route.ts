import { getFeishuConfig } from "@/lib/feishu/config";
import { FeishuMessagingNotConfiguredError, sendFeishuMessage } from "@/lib/feishu/im";
import { buildInsightFeishuMessage } from "@/lib/feishu/insight-message";
import type { WorkflowContext } from "@/lib/types";
import { NextResponse } from "next/server";

interface InsightSyncBody {
  ctx: WorkflowContext;
  /** 覆盖默认接收方（可选） */
  receive_id?: string;
  receive_id_type?: string;
  /** 审核链接：联系人点击后回到系统确认 / 驳回 */
  review_url?: string;
}

/**
 * POST /api/feishu/insight-sync
 * 将用户洞察 Agent 的输出（含运营勾选）以交互式卡片发送给飞书联系人。
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as InsightSyncBody;
    const ctx = body?.ctx;

    if (!ctx?.insight_data) {
      return NextResponse.json({ error: "缺少洞察数据，请先运行用户洞察 Agent" }, { status: 400 });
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

    const receiveId = body.receive_id?.trim() || cfg.messaging.insightReceiveId;
    if (!receiveId) {
      return NextResponse.json(
        {
          error:
            "未配置飞书接收方，请在 .env.local 设置 FEISHU_INSIGHT_RECEIVE_ID（联系人 open_id 或群 chat_id）",
          code: "CONTACT_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    const { card, text } = buildInsightFeishuMessage(ctx, {
      reviewUrl: body.review_url?.trim() || undefined,
    });

    const result = await sendFeishuMessage({
      receiveId,
      receiveIdType: body.receive_id_type?.trim() || cfg.messaging.receiveIdType,
      msgType: "interactive",
      content: card,
    });

    return NextResponse.json({
      ok: true,
      message: "已将用户洞察报告发送至飞书联系人",
      message_id: result.messageId,
      receive_id: receiveId,
      preview: text,
    });
  } catch (e) {
    if (e instanceof FeishuMessagingNotConfiguredError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 503 });
    }
    const message = e instanceof Error ? e.message : "飞书同步失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
