import type { WorkflowContext } from "@/lib/types";
import type {
  BackupCandidate,
  BrandGate,
  DarrenData,
  DarrenFilterConfig,
  DarrenPlatform,
  DarrenProductionMockAssets,
  ExternalKolCandidate,
  ExternalPool,
  HistoricalPool,
  KolTierLabel,
  MatchScores,
  RecommendedInfluencer,
  RoiHistory6m,
  SptTargetBaseline,
} from "@/lib/types/darren";
import { buildUpstreamTags, ctxPlatformToContentKey } from "@/lib/content/utils";
import {
  buildMockProductionCoverageReport,
  enrichPersonaFromAudienceAuth,
  loadDarrenProductionMockAssets,
  lookupRoi6m,
  resolveProductionUid,
} from "@/lib/darren/load-mock-assets";

const W_PERSONA = 0.4;
const W_CONTENT = 0.35;
const W_ROI = 0.25;

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, Math.round(n * 100) / 100));
}

function tierFromScore(score: number): KolTierLabel {
  if (score >= 0.9) return "S";
  if (score >= 0.75) return "A";
  return "B";
}

function fansTierLabel(fans: number): string {
  if (fans >= 500_000) return "top_50w_plus";
  if (fans >= 100_000) return "waist_10w_50w";
  return "koc_under_10w";
}

function platformLabel(ctx: WorkflowContext): DarrenPlatform {
  const key = ctxPlatformToContentKey(ctx.platform);
  if (key === "xiaohongshu") return "小红书";
  if (key === "live") return "直播";
  return "抖音";
}

function calcPersonaFit(
  candidate: ExternalKolCandidate,
  baseline: SptTargetBaseline,
  productionAssets?: DarrenProductionMockAssets
): number {
  const demo = candidate.follower_demographics;
  const weights = baseline.core_demographics;
  const scores = [
    demo.gender_female_ratio * (weights.gender?.weight ?? 0.5),
    demo.age_30_39_ratio * (weights.age_range?.weight ?? 0.5),
    demo.tier_1_city_ratio * (weights.geo_distribution?.weight ?? 0.5),
    demo.purchasing_power_high_ratio * (weights.purchasing_power?.weight ?? 0.5),
  ];
  const tagOverlap =
    candidate.behavioral_tags.filter((t) => baseline.behavioral_tags.includes(t))
      .length / Math.max(baseline.behavioral_tags.length, 1);
  const negativeHit = candidate.behavioral_tags.some((t) =>
    baseline.negative_tags.some((n) => t.includes(n.slice(0, 2)))
  );
  let base = scores.reduce((a, b) => a + b, 0) / scores.length;
  base = base * 0.7 + tagOverlap * 0.3 - (negativeHit ? 0.15 : 0);
  if (productionAssets) {
    base = enrichPersonaFromAudienceAuth(base, productionAssets.audienceAuth);
  }
  return clamp01(base);
}

function calcContentFit(
  candidate: ExternalKolCandidate,
  contentTags: string[],
  baseline: SptTargetBaseline
): number {
  const pool = [...candidate.recent_content_tags, ...candidate.behavioral_tags];
  const upstream = [...contentTags, ...baseline.behavioral_tags];
  const overlap = pool.filter((t) =>
    upstream.some((u) => u.includes(t) || t.includes(u))
  ).length;
  let score = clamp01(overlap / Math.max(upstream.length, 3));
  if (candidate.behavioral_tags.includes("成分党")) {
    score = clamp01(score * 1.3);
  }
  return score;
}

function calcRoiPredict(
  candidate: ExternalKolCandidate,
  historical: HistoricalPool,
  kolUid: string,
  roiHistory?: RoiHistory6m,
  productionUid?: string
): number {
  const roi6m = roiHistory ? lookupRoi6m(roiHistory, kolUid, productionUid) : undefined;
  if (roi6m) {
    const roi = roi6m.avg_roi_6m;
    if (roi >= 2) return 0.95;
    if (roi >= 1.5) return 0.88;
    if (roi >= 1) return 0.75;
    return 0.35;
  }

  const hist = historical.records.find(
    (r) => r.kol_uid === kolUid || r.kol_name.includes(candidate.kol_name.slice(4, 8))
  );
  if (!hist) {
    const engagement = candidate.engagement_rate_30d;
    const fansFactor = candidate.fans_count < 500_000 ? 0.08 : 0.05;
    return clamp01(0.55 + engagement + fansFactor);
  }
  const roi = hist.historical_metrics.average_roi;
  if (roi >= 2) return 0.95;
  if (roi >= 1.5) return 0.88;
  if (roi >= 1) return 0.75;
  return 0.35;
}

function getHistoricalTag(
  candidate: ExternalKolCandidate,
  historical: HistoricalPool,
  roiHistory?: RoiHistory6m,
  productionUid?: string
): RecommendedInfluencer["historical_tag"] {
  const roi6m = roiHistory ? lookupRoi6m(roiHistory, candidate.kol_uid, productionUid) : undefined;
  if (roi6m?.blacklist_flag) return "CRITICAL_BLACKLIST";

  const hist = historical.records.find(
    (r) =>
      r.kol_uid === candidate.kol_uid ||
      (candidate.kol_name.includes("泛娱乐") && r.spt_brand_tag === "CRITICAL_BLACKLIST")
  );
  if (!hist) return null;
  if (hist.spt_brand_tag === "CRITICAL_BLACKLIST") return "CRITICAL_BLACKLIST" as const;
  if (hist.spt_brand_tag === "HIGH_REPURCHASE") return "HIGH_REPURCHASE";
  return null;
}

function buildInsight(
  candidate: ExternalKolCandidate,
  scores: MatchScores,
  historicalTag: RecommendedInfluencer["historical_tag"],
  roi6m?: { avg_roi_6m: number }
): string {
  const parts = [
    `粉丝画像拟合 ${Math.round(scores.persona_fit * 100)}%，内容契合 ${Math.round(scores.content_fit * 100)}%。`,
  ];
  if (roi6m) {
    parts.push(`近 6 个月 Mock ROI 均值 ${roi6m.avg_roi_6m.toFixed(2)}。`);
  }
  if (historicalTag === "HIGH_REPURCHASE") {
    parts.push("历史合作 ROI 表现优秀，属于高复购优质资产。");
  } else if (historicalTag === "CRITICAL_BLACKLIST") {
    parts.push("命中品牌黑名单，不可推荐。");
  } else {
    parts.push("无历史合作记录，基于内容标签匹配推荐。");
  }
  if (candidate.behavioral_tags.includes("成分党")) {
    parts.push("成分党加权已应用。");
  }
  return parts.join("");
}

function buildReasoningTrace(
  candidate: ExternalKolCandidate,
  historicalTag: RecommendedInfluencer["historical_tag"]
): string {
  const parts: string[] = [];
  if (candidate.behavioral_tags.includes("成分党")) parts.push("成分党加权（×1.3）");
  if (historicalTag === "HIGH_REPURCHASE") parts.push("历史复购奖励（+0.15）");
  if (historicalTag === "CRITICAL_BLACKLIST") parts.push("黑名单熔断");
  return parts.length ? parts.join(" + ") : "基于人群与内容标签匹配";
}

function quoteAmount(candidate: ExternalKolCandidate): number {
  return (
    candidate.commercial_quote.duration_15s_video ??
    candidate.commercial_quote.duration_视频 ??
    candidate.commercial_quote.duration_图文 ??
    0
  );
}

function estimateCpm(candidate: ExternalKolCandidate): number {
  const quote = quoteAmount(candidate);
  if (!quote || !candidate.avg_play_count_30d) return 0;
  return Math.round((quote / candidate.avg_play_count_30d) * 1000 * 100) / 100;
}

export interface MatchEngineInput {
  ctx: WorkflowContext;
  baseline: SptTargetBaseline;
  historical: HistoricalPool;
  external: ExternalPool;
  brandGate: BrandGate;
  filter: DarrenFilterConfig;
  productionAssets?: DarrenProductionMockAssets;
}

export function runDarrenMatchEngine(input: MatchEngineInput): DarrenData {
  const { ctx, baseline, historical, external, filter } = input;
  const productionAssets = input.productionAssets ?? loadDarrenProductionMockAssets();
  const { uidRegistry, roiHistory } = productionAssets;
  const targetPlatform = platformLabel(ctx);
  const upstreamTags = buildUpstreamTags(ctx);
  const contentTags =
    ctx.content_tags && ctx.content_tags.length > 0
      ? ctx.content_tags
      : upstreamTags.length > 0
        ? upstreamTags
        : ["儿童营养", "液态钙"];

  const platformCandidates = external.candidates.filter(
    (c) => c.platform === targetPlatform || targetPlatform === "抖音"
  );

  const scored: Array<{
    candidate: ExternalKolCandidate;
    scores: MatchScores;
    composite: number;
    historicalTag: RecommendedInfluencer["historical_tag"];
  }> = [];

  for (const candidate of platformCandidates) {
    const productionUid = resolveProductionUid(
      uidRegistry,
      candidate.kol_uid,
      candidate.mock_kol_id
    );
    const historicalTag = getHistoricalTag(
      candidate,
      historical,
      roiHistory,
      productionUid
    );
    if (historicalTag === "CRITICAL_BLACKLIST") {
      scored.push({
        candidate,
        scores: {
          composite_score: 0,
          persona_fit: 0,
          content_fit: 0,
          roi_predict: 0,
          tier_label: "B",
        },
        composite: 0,
        historicalTag,
      });
      continue;
    }

    const persona = calcPersonaFit(candidate, baseline, productionAssets);
    const content = calcContentFit(candidate, contentTags, baseline);
    const roi = calcRoiPredict(
      candidate,
      historical,
      candidate.kol_uid,
      roiHistory,
      productionUid
    );
    let composite = clamp01(
      W_PERSONA * persona + W_CONTENT * content + W_ROI * roi
    );
    if (historicalTag === "HIGH_REPURCHASE") composite = clamp01(composite + 0.15);
    const quote = quoteAmount(candidate);
    if (quote > filter.max_kol_budget) composite = clamp01(composite - 0.08);

    scored.push({
      candidate,
      scores: {
        composite_score: composite,
        persona_fit: persona,
        content_fit: content,
        roi_predict: roi,
        tier_label: tierFromScore(composite),
      },
      composite,
      historicalTag,
    });
  }

  const filtered = scored
    .filter((s) => s.composite >= filter.min_match_score && s.historicalTag !== "CRITICAL_BLACKLIST")
    .sort((a, b) => b.composite - a.composite);

  const recommended: RecommendedInfluencer[] = filtered.map((s) => {
    const productionUid = resolveProductionUid(
      uidRegistry,
      s.candidate.kol_uid,
      s.candidate.mock_kol_id
    );
    const roi6m = lookupRoi6m(roiHistory, s.candidate.kol_uid, productionUid);
    return {
      kol_id: `mock_kol_${s.candidate.mock_kol_id}`,
      kol_name: s.candidate.kol_name,
      kol_uid: s.candidate.kol_uid,
      production_uid: productionUid,
      roi_avg_6m: roi6m?.avg_roi_6m,
      avatar: s.candidate.avatar,
      platform: s.candidate.platform,
      fans_count: s.candidate.fans_count,
      tier: fansTierLabel(s.candidate.fans_count),
      match_scores: s.scores,
      spt_exclusive_insight: buildInsight(s.candidate, s.scores, s.historicalTag, roi6m),
      historical_tag: s.historicalTag,
      commercial_quote: {
        ...s.candidate.commercial_quote,
        currency: "CNY" as const,
      },
      estimated_cpm: estimateCpm(s.candidate),
      reasoning_trace: buildReasoningTrace(s.candidate, s.historicalTag),
    };
  });

  const crossPlatform = external.candidates
    .filter((c) => c.platform !== targetPlatform)
    .slice(0, 3)
    .map((c): BackupCandidate => {
      const productionUid = resolveProductionUid(uidRegistry, c.kol_uid, c.mock_kol_id);
      const persona = calcPersonaFit(c, baseline, productionAssets);
      const content = calcContentFit(c, contentTags, baseline);
      const roi = calcRoiPredict(c, historical, c.kol_uid, roiHistory, productionUid);
      const composite = clamp01(W_PERSONA * persona + W_CONTENT * content + W_ROI * roi);
      return {
        kol_id: `mock_kol_${c.mock_kol_id}`,
        kol_name: c.kol_name,
        platform: c.platform,
        fans_count: c.fans_count,
        match_scores: {
          composite_score: composite,
          persona_fit: persona,
          content_fit: content,
          roi_predict: roi,
          tier_label: tierFromScore(composite),
        },
        commercial_quote: { ...c.commercial_quote, currency: "CNY" },
        reason: `平台为${c.platform}，与当前目标平台(${targetPlatform})不一致，作为跨平台备选`,
      };
    });

  const avg =
    recommended.length > 0
      ? clamp01(
          recommended.reduce((s, r) => s + r.match_scores.composite_score, 0) /
            recommended.length
        )
      : 0;

  const brief = buildDarrenBrief(ctx, recommended[0], targetPlatform);

  return {
    strategy_applied: "腰部深耕与成分党优先策略",
    total_candidates_scanned: external.candidates.length,
    filtered_candidates: filtered.length,
    recommended_influencers: recommended,
    backup_candidates: crossPlatform,
    data_coverage_report: buildMockProductionCoverageReport(productionAssets),
    generated_at: new Date().toISOString(),
    tags_summary: {
      platform: targetPlatform,
      candidates_recommended: recommended.length,
      top_tier: recommended[0]?.match_scores.tier_label ?? "B",
      avg_match_score: avg,
    },
    brief,
    brief_id: `BRIEF-${ctx.product_id?.toUpperCase().slice(0, 8) ?? "SPT"}-${Date.now().toString(36).toUpperCase()}`,
    runtime_data_source: "MOCK_MODE",
  };
}

export function buildDarrenBrief(
  ctx: WorkflowContext,
  primary: RecommendedInfluencer | undefined,
  platform: string
): string {
  const audienceLine = ctx.target_audience
    ? `${ctx.target_audience.segment} · ${ctx.target_audience.identity}（${ctx.target_audience.age_range}）`
    : "见洞察报告";
  const pains = (ctx.pain_points ?? []).slice(0, 4);
  const hooks = (ctx.content_opportunities ?? []).slice(0, 3);
  const claims = (ctx.compliant_claims ?? []).slice(0, 5);
  const scenarios = (ctx.scenario_copy ?? []).slice(0, 4);
  const forbidden = (ctx.forbidden_claims ?? []).slice(0, 6);
  const legalNotice =
    ctx.brief_legal_notice ?? "保健食品不是药物，不能代替药物治疗疾病";

  return `【合作 Brief · ${ctx.product_name}】
（确认初选后将同步至达人创作台）

一、产品与合作
品类：${ctx.category || "—"}
合作平台：${platform}
主推达人：${primary?.kol_name ?? "待选定"}

二、用户洞察（内部 Agent 产出）
目标人群：${audienceLine}
${pains.length ? `核心痛点：\n${pains.map((p) => `- ${p}`).join("\n")}` : ""}
${hooks.length ? `内容钩子：\n${hooks.map((h) => `- ${h}`).join("\n")}` : ""}

三、营养知识 · 合规边界（达人创作必读）
${claims.length ? `可表述卖点：\n${claims.map((c) => `- ${c}`).join("\n")}` : ""}
${scenarios.length ? `场景话术参考：\n${scenarios.map((s) => `- ${s}`).join("\n")}` : ""}
${forbidden.length ? `严禁涉及：\n${forbidden.map((f) => `- ${f}`).join("\n")}` : ""}
- 必须标注：${legalNotice}

四、创作说明
请基于以上洞察与营养约束，在达人创作台生成拍摄脚本 / 小红书文案 / 成片。
品牌方将在交付审核步逐项审核回传内容。

【AI辅助生成 · 内部协同 Brief】`;
}
