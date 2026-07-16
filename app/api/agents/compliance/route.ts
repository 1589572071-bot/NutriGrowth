/** POST /api/agents/compliance — Request: { text, ctx }, Response: ComplianceReport */
import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ error: "Not Implemented" }, { status: 501 });
}
