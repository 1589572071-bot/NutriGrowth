/** POST /api/agents/darren-match — Request: WorkflowContext, Response: DarrenMatchOutput */
import { NextResponse } from "next/server";
import { getAgentDbDarrenAssets } from "@/lib/agent-db";
import { runDarrenMatchEngine } from "@/lib/darren/match-engine";
import { initDarrenDraft, mapDarrenToLegacy } from "@/lib/darren/utils";
import { DEFAULT_DARREN_FILTER } from "@/lib/types/darren";
import type { WorkflowContext } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const ctx = (await request.json()) as WorkflowContext;
    const darrenAssets = getAgentDbDarrenAssets();
    const baseline = darrenAssets.baseline;
    const historical = darrenAssets.historical;
    const brandGate = darrenAssets.brandGate;
    const external = darrenAssets.external;

    const data = runDarrenMatchEngine({
      ctx,
      baseline,
      historical,
      external,
      brandGate,
      filter: { ...DEFAULT_DARREN_FILTER },
    });
    const draft = initDarrenDraft(data);
    const legacy = mapDarrenToLegacy(data, draft);
    return NextResponse.json({ ...legacy, data });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "达人匹配失败";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
