/** POST /api/workflow/run — 编排入口占位，后续实现完整 Agent 流水线 */
import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ error: "Not Implemented" }, { status: 501 });
}
