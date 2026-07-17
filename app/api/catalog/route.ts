import { getAgentDbCatalog } from "@/lib/catalog/agent-db-catalog";
import { NextResponse } from "next/server";

/** GET /api/catalog — Agent DB 逻辑表目录（Schema 注册 · 对接外部数据源用） */
export async function GET() {
  return NextResponse.json(getAgentDbCatalog());
}
