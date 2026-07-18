import { getFeishuConfig } from "@/lib/feishu/config";
import { FeishuMessagingNotConfiguredError, listFeishuContacts } from "@/lib/feishu/im";
import { NextResponse } from "next/server";

/**
 * GET /api/feishu/contacts?query=&department_id=
 * 拉取飞书通讯录联系人，供「同步飞书」选择接收方。
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("query")?.trim() || undefined;
    const departmentId = searchParams.get("department_id")?.trim() || "0";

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

    const contacts = await listFeishuContacts(query, departmentId);
    return NextResponse.json({ total: contacts.length, contacts });
  } catch (e) {
    if (e instanceof FeishuMessagingNotConfiguredError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 503 });
    }
    const message = e instanceof Error ? e.message : "拉取飞书联系人失败";
    // 通讯录权限不足等，给出可诊断信息
    return NextResponse.json(
      { error: message, code: "CONTACT_FETCH_FAILED" },
      { status: 500 }
    );
  }
}
