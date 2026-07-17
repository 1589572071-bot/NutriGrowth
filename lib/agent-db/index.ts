/**
 * Agent 统一 Mock 数据库读取层
 * 所有 Agent 仅通过本模块访问 mock/agent-db/
 */
import complianceSamples from "@/mock/agent-db/compliance/compliance-samples.json";
import ntlInsightV2 from "@/mock/agent-db/insight/ntl-calcium-iron-zinc-v2.json";
import oxyInsightV2 from "@/mock/agent-db/insight/oxy-energy-arginine-v2.json";
import ntlNutritionV2 from "@/mock/agent-db/nutrition/ntl-calcium-iron-zinc-v2.json";
import oxyNutritionV2 from "@/mock/agent-db/nutrition/oxy-energy-arginine-v2.json";
import ntlContentV2 from "@/mock/agent-db/content/ntl-calcium-iron-zinc-v2.json";
import oxyContentV2 from "@/mock/agent-db/content/oxy-energy-arginine-v2.json";
import ntlCompliance from "@/mock/agent-db/agent-outputs/ntl-calcium-iron-zinc/compliance.json";
import ntlContentLegacy from "@/mock/agent-db/agent-outputs/ntl-calcium-iron-zinc/content.json";
import ntlDarren from "@/mock/agent-db/agent-outputs/ntl-calcium-iron-zinc/darren-match.json";
import oxyCompliance from "@/mock/agent-db/agent-outputs/oxy-energy-arginine/compliance.json";
import oxyContentLegacy from "@/mock/agent-db/agent-outputs/oxy-energy-arginine/content.json";
import oxyDarren from "@/mock/agent-db/agent-outputs/oxy-energy-arginine/darren-match.json";
import targetBaselineJson from "@/mock/agent-db/darren/target-baseline.json";
import historicalPoolJson from "@/mock/agent-db/darren/historical-pool.json";
import brandGateJson from "@/mock/agent-db/darren/brand-gate.json";
import externalPoolJson from "@/mock/agent-db/darren/external-pool.json";
import kolUidRegistryJson from "@/mock/agent-db/darren/kol-uid-registry.json";
import roiHistoryJson from "@/mock/agent-db/darren/roi-history-6m.json";
import audienceAuthJson from "@/mock/agent-db/darren/audience-package-auth.json";
import companyDashboardJson from "@/mock/agent-db/analytics/company-dashboard.json";
import creatorPerformanceJson from "@/mock/agent-db/collaboration/creator-performance.json";
import kolScriptAttributionJson from "@/mock/agent-db/review/kol-script-attribution.json";
import audienceVideoReactionsJson from "@/mock/agent-db/review/audience-video-reactions.json";
import seedProducts from "@/mock/agent-db/library/products.json";
import seedRules from "@/mock/agent-db/library/compliance-rules.json";
import seedAssets from "@/mock/agent-db/library/content-assets.json";
import seedCases from "@/mock/agent-db/library/violation-cases.json";

import type { InsightData } from "@/lib/types/insight";
import type { NutritionData } from "@/lib/types/nutrition";
import type { ContentData } from "@/lib/types/content";
import type {
  ComplianceReport,
  ContentOutput,
  DarrenMatchOutput,
  NutritionOutput,
  Product,
} from "@/lib/types";
import type { BrandGate, ExternalPool, HistoricalPool, SptTargetBaseline } from "@/lib/types/darren";
import type { CompanyAnalyticsSnapshot } from "@/lib/types/analytics";

export type AgentDbProductId = "ntl-calcium-iron-zinc" | "oxy-energy-arginine";

const INSIGHT_V2: Record<string, InsightData> = {
  "ntl-calcium-iron-zinc": ntlInsightV2 as InsightData,
  "oxy-energy-arginine": oxyInsightV2 as InsightData,
};

const NUTRITION_V2: Record<string, NutritionData> = {
  "ntl-calcium-iron-zinc": ntlNutritionV2 as NutritionData,
  "oxy-energy-arginine": oxyNutritionV2 as NutritionData,
};

const CONTENT_V2: Record<string, ContentData> = {
  "ntl-calcium-iron-zinc": ntlContentV2 as ContentData,
  "oxy-energy-arginine": oxyContentV2 as ContentData,
};

const PRODUCT_OUTPUTS: Record<
  string,
  {
    nutrition: NutritionOutput;
    compliance: ComplianceReport;
    content: ContentOutput;
    darren: DarrenMatchOutput;
  }
> = {
  "ntl-calcium-iron-zinc": {
    nutrition: ntlNutritionV2 as unknown as NutritionOutput,
    compliance: ntlCompliance as ComplianceReport,
    content: ntlContentLegacy as ContentOutput,
    darren: ntlDarren as DarrenMatchOutput,
  },
  "oxy-energy-arginine": {
    nutrition: oxyNutritionV2 as unknown as NutritionOutput,
    compliance: oxyCompliance as ComplianceReport,
    content: oxyContentLegacy as ContentOutput,
    darren: oxyDarren as DarrenMatchOutput,
  },
};

export function getAgentDbProducts(): Product[] {
  return seedProducts as Product[];
}

export function getAgentDbProduct(productId: string): Product | undefined {
  return getAgentDbProducts().find((p) => p.product_id === productId);
}

export function getAgentDbInsight(productId: string): InsightData {
  return INSIGHT_V2[productId] ?? INSIGHT_V2["ntl-calcium-iron-zinc"];
}

export function getAgentDbNutrition(productId: string): NutritionData {
  return NUTRITION_V2[productId] ?? NUTRITION_V2["ntl-calcium-iron-zinc"];
}

export function getAgentDbContent(productId: string): ContentData {
  return CONTENT_V2[productId] ?? CONTENT_V2["ntl-calcium-iron-zinc"];
}

export function getAgentDbProductOutputs(productId: string) {
  return PRODUCT_OUTPUTS[productId] ?? PRODUCT_OUTPUTS["ntl-calcium-iron-zinc"];
}

export function getAgentDbComplianceSamples() {
  return complianceSamples;
}

export function getAgentDbDarrenAssets() {
  return {
    baseline: (targetBaselineJson as { mock_spt_target_baseline: SptTargetBaseline })
      .mock_spt_target_baseline,
    historical: (historicalPoolJson as { mock_historical_pool: HistoricalPool })
      .mock_historical_pool,
    brandGate: (brandGateJson as { mock_spt_brand_gate: BrandGate }).mock_spt_brand_gate,
    external: (externalPoolJson as unknown as { mock_external_pool: ExternalPool })
      .mock_external_pool,
    kolUidRegistry: kolUidRegistryJson,
    roiHistory: roiHistoryJson,
    audienceAuth: audienceAuthJson,
  };
}

export function getAgentDbLibrary() {
  return {
    products: seedProducts as Product[],
    complianceRules: seedRules,
    contentAssets: seedAssets,
    violationCases: seedCases,
  };
}

export function getAgentDbCompanyAnalytics(): CompanyAnalyticsSnapshot {
  return companyDashboardJson as CompanyAnalyticsSnapshot;
}

export function getAgentDbCreatorPerformance() {
  return creatorPerformanceJson as Record<
    string,
    Omit<import("@/lib/collaboration/creator-performance").CreatorPerformanceSnapshot, "brief_id" | "product_id" | "product_name" | "kol_name" | "platform" | "published_at">
  >;
}

export function getAgentDbKolScriptAttribution(productId: string) {
  const map = kolScriptAttributionJson as Record<string, KolScriptAttributionPack>;
  return map[productId] ?? map["ntl-calcium-iron-zinc"];
}

export function getAgentDbAudienceVideoReactions(productId: string) {
  const map = audienceVideoReactionsJson as Record<string, AudienceVideoReactionPack>;
  return map[productId] ?? map["ntl-calcium-iron-zinc"];
}

export interface KolScriptAttributionPack {
  product_id: string;
  product_name: string;
  campaign_window: string;
  kol_scripts: Array<{
    kol_id: string;
    kol_name: string;
    rank: number;
    attributed_gmv: string;
    conversion_rate: string;
    script_profile: {
      hook_type: string;
      hook_sec: number;
      narrative_logic: string;
      cut_pace: string;
      scene_ratio: Record<string, number>;
      compliance_style: string;
    };
    script_excerpt: string;
    winning_factors?: string[];
    gap_vs_best?: string;
  }>;
  attribution_summary: {
    best_kol: string;
    primary_driver: string;
    darren_selection_hints: string[];
    content_generation_bias: string[];
  };
}

export interface AudienceVideoReactionPack {
  product_id: string;
  segments: Array<{
    audience_id: string;
    segment_label: string;
    video_completion: string;
    engagement_rate: string;
    conversion_rate: string;
    best_responding_hook: string;
    drop_off_segment: string;
    reaction_insight: string;
    insight_iteration_hints: string[];
  }>;
  cross_segment_summary: string[];
}

/** Prompt 拼装用：按 Agent 切片返回相关 DB 字段 */
export function sliceAgentDbForPrompt(
  agent: "insight" | "nutrition" | "content" | "darren" | "review" | "compliance",
  productId: string
) {
  const product = getAgentDbProduct(productId);
  switch (agent) {
    case "insight":
      return {
        product,
        insight_seed: getAgentDbInsight(productId),
        library_violations: (seedCases as { cases?: unknown[] }).cases?.slice(0, 3),
      };
    case "nutrition":
      return {
        product,
        nutrition_seed: getAgentDbNutrition(productId),
        compliance_rules: (seedRules as { rules?: unknown[] }).rules?.slice(0, 5),
      };
    case "content":
      return {
        product,
        content_seed: getAgentDbContent(productId),
        content_assets: (seedAssets as { assets?: unknown[] }).assets?.slice(0, 3),
      };
    case "darren":
      return {
        product,
        darren: getAgentDbDarrenAssets(),
        roi_history: (roiHistoryJson as { mock_roi_history_6m?: { records?: unknown[] } })
          .mock_roi_history_6m?.records?.slice(0, 3),
      };
    case "review":
      return {
        product,
        company_analytics: getAgentDbCompanyAnalytics(),
        kol_script_attribution: getAgentDbKolScriptAttribution(productId),
        audience_reactions: getAgentDbAudienceVideoReactions(productId),
        creator_performance: getAgentDbCreatorPerformance()[productId],
      };
    case "compliance":
      return {
        product,
        rules: seedRules,
        violation_cases: seedCases,
        samples: complianceSamples,
      };
  }
}
