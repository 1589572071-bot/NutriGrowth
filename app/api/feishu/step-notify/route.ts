import { getFeishuConfig } from "@/lib/feishu/config";
import { FeishuMessagingNotConfiguredError, sendFeishuMessage } from "@/lib/feishu/im";
import { buildStepAgentCompleteFeishuMessage } from "@/lib/feishu/step-handoff-message";
import type { WorkflowContext, WorkflowStep } from "@/lib/types";
import { NextResponse } from "next/server";

interface StepNotifyBody {
  /** 本 Tab Agent 分析完成的步骤 */
  step: WorkflowStep;
  ctx: WorkflowContext;
  review_url?: string;
  /** 兼容旧字段 */
  target_step?: WorkflowStep;
  completed_step?: WorkflowStep;
}

/** POST /api/feishu/step-notify — Agent 分析完成后通知该步负责人（摘要 + 链接卡片） */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as StepNotifyBody;
    const step = body.step ?? body.target_step;
    const ctx = body.ctx;

    if (!ctx?.product_id) {
      return NextResponse.json({ error: "缺少工作流上下文" }, { status: 400 });
    }
    if (!step) {
      return NextResponse.json({ error: "缺少 step" }, { status: 400 });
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

    const { card, text, owner, stepLabel } = buildStepAgentCompleteFeishuMessage(
      step,
      ctx,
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
      message: `已通知 ${owner}：${stepLabel} Agent 分析完成`,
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
