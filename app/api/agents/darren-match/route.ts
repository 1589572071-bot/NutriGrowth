/** POST /api/agents/darren-match — Request: WorkflowContext, Response: DarrenMatchOutput */
import { NextResponse } from "next/server";
import targetBaselineJson from "@/mock/darren/target-baseline.json";
import historicalPoolJson from "@/mock/darren/historical-pool.json";
import brandGateJson from "@/mock/darren/brand-gate.json";
import externalPoolJson from "@/mock/darren/external-pool.json";
import { runDarrenMatchEngine } from "@/lib/darren/match-engine";
import { initDarrenDraft, mapDarrenToLegacy } from "@/lib/darren/utils";
import { DEFAULT_DARREN_FILTER } from "@/lib/types/darren";
import type { BrandGate, ExternalPool, HistoricalPool, SptTargetBaseline } from "@/lib/types/darren";
import type { WorkflowContext } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const ctx = (await request.json()) as WorkflowContext;
    const baseline = (targetBaselineJson as { mock_spt_target_baseline: SptTargetBaseline })
      .mock_spt_target_baseline;
    const historical = (historicalPoolJson as { mock_historical_pool: HistoricalPool })
      .mock_historical_pool;
    const brandGate = (brandGateJson as { mock_spt_brand_gate: BrandGate }).mock_spt_brand_gate;
    const external = (externalPoolJson as unknown as { mock_external_pool: ExternalPool })
      .mock_external_pool;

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
