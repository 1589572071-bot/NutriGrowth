import { getFeishuConfig } from "@/lib/feishu/config";
import { probeFeishuConnection } from "@/lib/feishu/client";
import { getFeishuSyncSnapshot } from "@/lib/feishu/sync-cache";
import { NextResponse } from "next/server";

/** GET /api/feishu/status — 飞书对接状态 */
export async function GET() {
  const cfg = getFeishuConfig();
  const snapshot = getFeishuSyncSnapshot();

  if (!cfg.configured) {
    return NextResponse.json({
      configured: false,
      connected: false,
      message: "未配置 FEISHU_APP_ID / FEISHU_APP_SECRET / FEISHU_BITABLE_APP_TOKEN",
      tables: cfg.tables,
      synced_at: null,
      counts: { products: 0, compliance_rules: 0, rag_chunks: 0, user_research: 0 },
    });
  }

  const probe = await probeFeishuConnection();

  return NextResponse.json({
    configured: true,
    connected: probe.ok,
    message: probe.message,
    tables: cfg.tables,
    table_access: probe.tables,
    use_as_primary: cfg.useAsPrimary,
    synced_at: snapshot.synced_at,
    counts: {
      products: snapshot.products.length,
      compliance_rules: snapshot.compliance_rules.length,
      rag_chunks: snapshot.rag_chunks.length,
      user_research: snapshot.user_research.length,
    },
    errors: snapshot.errors,
  });
}
