import complianceSamples from "@/mock/compliance-samples.json";
import ntlInsightV2 from "@/mock/insight/ntl-calcium-iron-zinc-v2.json";
import oxyInsightV2 from "@/mock/insight/oxy-energy-arginine-v2.json";
import ntlCompliance from "@/mock/agent-outputs/ntl-calcium-iron-zinc/compliance.json";
import ntlContent from "@/mock/agent-outputs/ntl-calcium-iron-zinc/content.json";
import ntlDarren from "@/mock/agent-outputs/ntl-calcium-iron-zinc/darren-match.json";
import ntlNutritionV2 from "@/mock/nutrition/ntl-calcium-iron-zinc-v2.json";
import oxyNutritionV2 from "@/mock/nutrition/oxy-energy-arginine-v2.json";
import ntlContentV2 from "@/mock/content/ntl-calcium-iron-zinc-v2.json";
import oxyContentV2 from "@/mock/content/oxy-energy-arginine-v2.json";
import oxyCompliance from "@/mock/agent-outputs/oxy-energy-arginine/compliance.json";
import oxyContent from "@/mock/agent-outputs/oxy-energy-arginine/content.json";
import oxyDarren from "@/mock/agent-outputs/oxy-energy-arginine/darren-match.json";
import targetBaselineJson from "@/mock/darren/target-baseline.json";
import historicalPoolJson from "@/mock/darren/historical-pool.json";
import brandGateJson from "@/mock/darren/brand-gate.json";
import externalPoolJson from "@/mock/darren/external-pool.json";
import { runDarrenMatchEngine } from "@/lib/darren/match-engine";
import { initDarrenDraft, mapDarrenToLegacy } from "@/lib/darren/utils";
import { DEFAULT_DARREN_FILTER } from "@/lib/types/darren";
import type { BrandGate, ExternalPool, HistoricalPool, SptTargetBaseline } from "@/lib/types/darren";
import { initNutritionDraft, mapNutritionToLegacy } from "@/lib/nutrition/utils";
import { buildUpstreamTags, initContentDraft, mapContentToLegacy } from "@/lib/content/utils";
import { initInsightDraft, mapInsightToLegacy, productToTags } from "@/lib/insight/utils";
import { hasViolationKeywords } from "@/lib/compliance/keyword-matcher";
import { flattenScriptsForAudit, getProductById } from "@/lib/utils";
import type { AgentService } from "@/lib/services/agent-service";
import type {
  CampaignData,
  ComplianceReport,
  ContentOutput,
  DarrenMatchOutput,
  InsightOutput,
  NutritionOutput,
  ReviewOutput,
  WorkflowContext,
} from "@/lib/types";
import type { InsightData } from "@/lib/types/insight";
import type { NutritionData } from "@/lib/types/nutrition";
import type { ContentData } from "@/lib/types/content";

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
    content: ntlContent as ContentOutput,
    darren: ntlDarren as DarrenMatchOutput,
  },
  "oxy-energy-arginine": {
    nutrition: oxyNutritionV2 as unknown as NutritionOutput,
    compliance: oxyCompliance as ComplianceReport,
    content: oxyContent as ContentOutput,
    darren: oxyDarren as DarrenMatchOutput,
  },
};

const REVIEW_OUTPUT: ReviewOutput = {
  top_performers: [
    "开头3秒直接展示痛点（「孩子不喝钙片」）",
    "使用真实用户场景（家庭早餐/睡前场景）",
    "成分可视化展示（产品成分表特写）",
  ],
  optimization_suggestions: [
    "所有脚本强制「3秒痛点开场」",
    "增加家庭场景拍摄比例",
    "优化合规话术表达（「经科学配比」替代夸大表述）",
  ],
  problem_diagnosis: {
    低效内容: ["开头铺垫过长（>5秒无核心信息）", "缺乏场景代入感"],
    合规问题: ["合规话术过于生硬", "缺少强制标注"],
  },
  asset_tags: ["#痛点开场", "#成分可视化", "#家庭场景"],
};

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomDelay() {
  return delay(800 + Math.random() * 700);
}

function getProductOutputs(productId: string) {
  return PRODUCT_OUTPUTS[productId] ?? PRODUCT_OUTPUTS["ntl-calcium-iron-zinc"];
}

function buildInsightOutput(ctx: WorkflowContext): InsightOutput {
  const data = INSIGHT_V2[ctx.product_id] ?? INSIGHT_V2["ntl-calcium-iron-zinc"];
  const draft = initInsightDraft(data);
  const legacy = mapInsightToLegacy(data, draft);
  const product = getProductById(ctx.product_id);
  const product_tags = product ? productToTags(product) : ctx.product_tags;

  return {
    ...legacy,
    data,
    product_tags,
  };
}

function buildNutritionOutput(ctx: WorkflowContext): NutritionOutput {
  const data = NUTRITION_V2[ctx.product_id] ?? NUTRITION_V2["ntl-calcium-iron-zinc"];
  const draft = initNutritionDraft(data);
  return { ...mapNutritionToLegacy(data, draft), data };
}

function buildContentOutput(ctx: WorkflowContext): ContentOutput {
  const base = CONTENT_V2[ctx.product_id] ?? CONTENT_V2["ntl-calcium-iron-zinc"];
  const data: ContentData = {
    ...base,
    platform:
      ctx.platform === "xiaohongshu" || ctx.platform === "live" || ctx.platform === "douyin"
        ? ctx.platform
        : base.platform,
    darren_style: (ctx.darren_style as ContentData["darren_style"]) ?? base.darren_style,
    upstream_tags: buildUpstreamTags(ctx),
    legal_notice:
      ctx.nutrition_data?.compliant_claims[0]?.text
        ? "保健食品不是药物，不能代替药物治疗疾病。"
        : base.legal_notice,
  };
  const draft = initContentDraft(data);
  const legacy = mapContentToLegacy(data, draft);
  return {
    xiaohongshu_copy: legacy.xiaohongshu_copy ?? "",
    douyin_script: legacy.douyin_script!,
    live_script: legacy.live_script!,
    content_tags: legacy.content_tags,
    data,
  };
}

export class MockAgentService implements AgentService {
  async runInsight(ctx: WorkflowContext): Promise<InsightOutput> {
    await randomDelay();
    return buildInsightOutput(ctx);
  }

  async runNutrition(ctx: WorkflowContext): Promise<NutritionOutput> {
    await randomDelay();
    return buildNutritionOutput(ctx);
  }

  async runCompliance(
    text: string,
    ctx: WorkflowContext
  ): Promise<ComplianceReport> {
    await randomDelay();

    const auditText =
      text.trim().length > 0
        ? text
        : flattenScriptsForAudit(ctx.generated_scripts);

    if (await hasViolationKeywords(auditText)) {
      return complianceSamples.violation_sample as ComplianceReport;
    }

    if (auditText.trim().length === 0) {
      return getProductOutputs(ctx.product_id).compliance;
    }

    return complianceSamples.pass_sample as ComplianceReport;
  }

  async runContent(ctx: WorkflowContext): Promise<ContentOutput> {
    await randomDelay();
    return buildContentOutput(ctx);
  }

  async runDarrenMatch(ctx: WorkflowContext): Promise<DarrenMatchOutput> {
    await randomDelay();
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
    return { ...legacy, data };
  }

  async runReview(
    _data: CampaignData,
    _ctx: WorkflowContext
  ): Promise<ReviewOutput> {
    await randomDelay();
    return REVIEW_OUTPUT;
  }
}
