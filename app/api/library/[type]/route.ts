/**
 * Library CRUD API 占位
 * type: products | compliance-rules | content-assets | violation-cases
 * GET    → list
 * POST   → create (body)
 * PUT    → update (body, ?id=)
 * DELETE → delete (?id=)
 * @see lib/types/library.ts, lib/types/index.ts
 */
import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({ error: "Not Implemented" }, { status: 501 });
}

export async function POST() {
  return NextResponse.json({ error: "Not Implemented" }, { status: 501 });
}

export async function PUT() {
  return NextResponse.json({ error: "Not Implemented" }, { status: 501 });
}

export async function DELETE() {
  return NextResponse.json({ error: "Not Implemented" }, { status: 501 });
}
