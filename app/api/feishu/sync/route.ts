import { FeishuNotConfiguredError } from "@/lib/feishu/config";
import { syncFeishuTables, type FeishuSyncTable } from "@/lib/feishu/sync";
import { NextResponse } from "next/server";

const VALID: FeishuSyncTable[] = [
  "products",
  "compliance_rules",
  "rag_chunks",
  "user_research",
];

/** POST /api/feishu/sync — 从飞书多维表格拉取并缓存 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { tables?: FeishuSyncTable[] };
    const tables =
      body.tables && body.tables.length > 0
        ? body.tables.filter((t) => VALID.includes(t))
        : VALID;

    const result = await syncFeishuTables(tables);
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof FeishuNotConfiguredError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 503 });
    }
    const message = e instanceof Error ? e.message : "飞书同步失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
