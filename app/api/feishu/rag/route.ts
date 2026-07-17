import { getFeishuRagContext } from "@/lib/feishu/rag-for-agent";
import type { FeishuRagAgentScope } from "@/lib/feishu/adapters/rag-chunks";
import { getFeishuSyncSnapshot } from "@/lib/feishu/sync-cache";
import { NextResponse } from "next/server";

/** GET /api/feishu/rag?product_id=&agent=insight — 飞书 RAG 文本（Agent / 前端展示） */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const productId = searchParams.get("product_id") ?? "";
  const agent = (searchParams.get("agent") ?? "insight") as FeishuRagAgentScope;

  if (!productId) {
    return NextResponse.json({ error: "缺少 product_id" }, { status: 400 });
  }

  const snapshot = getFeishuSyncSnapshot();
  const rag = getFeishuRagContext({ productId, agent, limit: 20 });

  return NextResponse.json({
    product_id: productId,
    agent,
    synced_at: snapshot.synced_at,
    total_chunks: rag.chunks.length,
    chunks: rag.chunks,
    text: rag.text,
  });
}
