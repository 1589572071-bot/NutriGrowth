import products from "@/mock/agent-db/library/products.json";
import complianceRules from "@/mock/agent-db/library/compliance-rules.json";
import externalPool from "@/mock/agent-db/darren/external-pool.json";
import historicalPool from "@/mock/agent-db/darren/historical-pool.json";
import targetBaseline from "@/mock/agent-db/darren/target-baseline.json";
import ntlInsight from "@/mock/agent-db/insight/ntl-calcium-iron-zinc-v2.json";
import oxyInsight from "@/mock/agent-db/insight/oxy-energy-arginine-v2.json";
import userResearchSeed from "@/mock/agent-db/library/user-research-seed.json";
import seedContentAssets from "@/mock/agent-db/library/content-assets.json";
import { CONTENT_ASSET_FIELD_NAMES, contentAssetToFeishuFields } from "@/lib/feishu/adapters/content-assets";
import { USER_RESEARCH_FIELD_NAMES } from "@/lib/feishu/adapters/user-research";
import type { ContentAsset } from "@/lib/types/library";
import type { Product } from "@/lib/types";
import type { UserResearchRecord } from "@/lib/types/user-research";
import type { ComplianceRule } from "@/lib/types/library";
import type { InsightSeedRecord } from "@/lib/types/insight";

export interface FeishuProductRow {
  产品ID: string;
  SKU编码: string;
  产品名称: string;
  品牌: string;
  品类: string;
  产品类型: string;
  状态: string;
  Demo就绪: string;
  定价: string;
  描述: string;
  允许表述: string;
  禁止表述: string;
  成分: string;
  人群标签: string;
  场景: string;
}

export interface FeishuRagRow {
  产品ID: string;
  适用Agent: string;
  标题: string;
  RAG文本: string;
  标签: string;
}

const STATUS_LABEL: Record<Product["status"], string> = {
  active: "在售",
  draft: "草稿",
  archived: "已下架",
};

function joinLines(items: string[]) {
  return items.join("\n");
}

export function buildFeishuProductRows(): FeishuProductRow[] {
  return (products as Product[]).map((p) => ({
    产品ID: p.product_id,
    SKU编码: p.sku_code,
    产品名称: p.product_name,
    品牌: p.brand,
    品类: p.category,
    产品类型: p.product_type,
    状态: STATUS_LABEL[p.status] ?? p.status,
    Demo就绪: p.agent_pipeline_ready ? "是" : "否",
    定价: p.list_price ?? "",
    描述: p.description,
    允许表述: joinLines(p.allowed_claims),
    禁止表述: joinLines(p.forbidden_claims),
    成分: p.ingredients.map((i) => `${i.name}:${i.amount}`).join("\n"),
    人群标签: joinLines(p.target_audience_tags),
    场景: joinLines(p.scenes),
  }));
}

/** Demo RAG 块 · 从 Mock 洞察/产品摘要生成 */
export function buildFeishuRagRows(): FeishuRagRow[] {
  return [
    {
      产品ID: "ntl-calcium-iron-zinc",
      适用Agent: "insight",
      标题: "宝妈舆情·吞咽痛点",
      RAG文本:
        "达人评论区高频反馈：孩子抗拒传统钙片、吞咽困难，每次喂补剂像打仗；成分党妈妈担心钙铁锌同补相互拮抗；粉剂存在吸入气管安全隐患。",
      标签: "痛点\n舆情\n儿童营养",
    },
    {
      产品ID: "ntl-calcium-iron-zinc",
      适用Agent: "nutrition",
      标题: "科学机制·液态钙铁锌",
      RAG文本:
        "有机离子态小分子钙铁锌，开袋即饮；微囊缓释技术降低同补拮抗顾虑；备案声称「补充钙、铁、锌」「有助于骨骼健康」，禁止治疗、增高、100%吸收等表述。",
      标签: "机制\n合规",
    },
    {
      产品ID: "ntl-calcium-iron-zinc",
      适用Agent: "content",
      标题: "抖音脚本钩子参考",
      RAG文本:
        "前3秒：追着喂钙片的崩溃瞬间；3-8秒：产品特写+「撕开即饮」；口播方向：三种营养分开住、按顺序释放，类比微囊缓释，避免化学术语堆砌。",
      标签: "抖音\n分镜",
    },
    {
      产品ID: "oxy-energy-arginine",
      适用Agent: "insight",
      标题: "健身人群补给场景",
      RAG文本:
        "训练前后窗口期补给是核心决策点；用户关注一粒含量是否标清楚、是否符合 GB 24154 运动营养食品标注；拒绝功效越界与医疗化表述。",
      标签: "运动营养\n场景",
    },
    {
      产品ID: "*",
      适用Agent: "all",
      标题: "全品类合规红线",
      RAG文本:
        "禁止使用：治疗、预防疾病、100%有效、最好第一、医代药；保健食品须标注「保健食品不是药物，不能代替药物治疗疾病」。",
      标签: "红线\n合规",
    },
  ];
}

export const PRODUCT_FIELD_NAMES = [
  "产品ID",
  "SKU编码",
  "产品名称",
  "品牌",
  "品类",
  "产品类型",
  "状态",
  "Demo就绪",
  "定价",
  "描述",
  "允许表述",
  "禁止表述",
  "成分",
  "人群标签",
  "场景",
] as const;

export const RAG_FIELD_NAMES = ["产品ID", "适用Agent", "标题", "RAG文本", "标签"] as const;

export interface FeishuInsightRow {
  产品ID: string;
  记录类型: string;
  记录ID: string;
  名称: string;
  描述: string;
  是否核心: string;
  情绪: string;
  关联ID: string;
  风格: string;
  标签: string;
}

export interface FeishuKolExternalRow {
  达人ID: string;
  达人名称: string;
  平台: string;
  粉丝数: string;
  女性粉丝占比: string;
  "30-39岁占比": string;
  一线城市占比: string;
  高购买力占比: string;
  行为标签: string;
  近期内容标签: string;
  "30日平均播放": string;
  "30日互动率": string;
  "15s报价": string;
  "30s报价": string;
}

export interface FeishuKolHistoricalRow {
  达人ID: string;
  达人名称: string;
  平台: string;
  历史合作次数: string;
  平均ROI: string;
  平均GPM: string;
  CPA状态: string;
  最近合作日: string;
  品牌标签: string;
  内容风格标签: string;
}

export interface FeishuComplianceRow {
  规则ID: string;
  词条: string;
  等级: string;
  类别: string;
  修改建议: string;
}

export interface FeishuBaselineRow {
  产品线: string;
  品类标签: string;
  核心人群: string;
  行为标签: string;
  负向标签: string;
  说明: string;
}

export const INSIGHT_FIELD_NAMES = [
  "产品ID",
  "记录类型",
  "记录ID",
  "名称",
  "描述",
  "是否核心",
  "情绪",
  "关联ID",
  "风格",
  "标签",
] as const;

export const KOL_EXTERNAL_FIELD_NAMES = [
  "达人ID",
  "达人名称",
  "平台",
  "粉丝数",
  "女性粉丝占比",
  "30-39岁占比",
  "一线城市占比",
  "高购买力占比",
  "行为标签",
  "近期内容标签",
  "30日平均播放",
  "30日互动率",
  "15s报价",
  "30s报价",
] as const;

export const KOL_HISTORICAL_FIELD_NAMES = [
  "达人ID",
  "达人名称",
  "平台",
  "历史合作次数",
  "平均ROI",
  "平均GPM",
  "CPA状态",
  "最近合作日",
  "品牌标签",
  "内容风格标签",
] as const;

export const COMPLIANCE_FIELD_NAMES = ["规则ID", "词条", "等级", "类别", "修改建议"] as const;

export const BASELINE_FIELD_NAMES = [
  "产品线",
  "品类标签",
  "核心人群",
  "行为标签",
  "负向标签",
  "说明",
] as const;

function flattenTags(tags: Record<string, unknown> | undefined): string {
  if (!tags) return "";
  return Object.entries(tags)
    .map(([k, v]) => {
      if (Array.isArray(v)) return `${k}:${v.join("/")}`;
      if (v && typeof v === "object") return `${k}:${JSON.stringify(v)}`;
      return `${k}:${String(v)}`;
    })
    .join("\n");
}

function buildInsightRowsForProduct(productId: string, seed: InsightSeedRecord): FeishuInsightRow[] {
  const rows: FeishuInsightRow[] = [];

  for (const a of seed.audiences ?? []) {
    rows.push({
      产品ID: productId,
      记录类型: "人群",
      记录ID: a.id,
      名称: a.name,
      描述: a.desc,
      是否核心: a.is_core ? "是" : "否",
      情绪: "",
      关联ID: "",
      风格: "",
      标签: flattenTags(a.tags as unknown as Record<string, unknown>),
    });
  }

  for (const p of seed.pain_points ?? []) {
    rows.push({
      产品ID: productId,
      记录类型: "痛点",
      记录ID: p.id,
      名称: p.text.slice(0, 40),
      描述: p.text,
      是否核心: "",
      情绪: p.emotion ?? "",
      关联ID: "",
      风格: "",
      标签: flattenTags(p.tags as unknown as Record<string, unknown>),
    });
  }

  for (const h of seed.content_hooks ?? []) {
    rows.push({
      产品ID: productId,
      记录类型: "内容钩子",
      记录ID: h.id,
      名称: h.version_label ?? h.style ?? "",
      描述: h.text,
      是否核心: "",
      情绪: "",
      关联ID: h.related_pain_id ?? "",
      风格: h.style ?? "",
      标签: flattenTags(h.tags as unknown as Record<string, unknown>),
    });
  }

  return rows;
}

/** Agent 1 · 消费者洞察（人群 / 痛点 / 钩子） */
export function buildFeishuInsightRows(): FeishuInsightRow[] {
  return [
    ...buildInsightRowsForProduct("ntl-calcium-iron-zinc", ntlInsight as InsightSeedRecord),
    ...buildInsightRowsForProduct("oxy-energy-arginine", oxyInsight as InsightSeedRecord),
  ];
}

/** Agent 3 · 外部达人候选池（多维度画像） */
export function buildFeishuKolExternalRows(): FeishuKolExternalRow[] {
  const candidates =
    (externalPool as { mock_external_pool: { candidates: Array<Record<string, unknown>> } })
      .mock_external_pool?.candidates ?? [];

  return candidates.map((c) => {
    const demo = (c.follower_demographics ?? {}) as Record<string, number>;
    const quote = (c.commercial_quote ?? {}) as Record<string, number>;
    return {
      达人ID: String(c.mock_kol_id ?? ""),
      达人名称: String(c.kol_name ?? ""),
      平台: String(c.platform ?? "抖音"),
      粉丝数: String(c.fans_count ?? ""),
      女性粉丝占比: demo.gender_female_ratio != null ? String(demo.gender_female_ratio) : "",
      "30-39岁占比": demo.age_30_39_ratio != null ? String(demo.age_30_39_ratio) : "",
      一线城市占比: demo.tier_1_city_ratio != null ? String(demo.tier_1_city_ratio) : "",
      高购买力占比: demo.purchasing_power_high_ratio != null ? String(demo.purchasing_power_high_ratio) : "",
      行为标签: Array.isArray(c.behavioral_tags) ? c.behavioral_tags.join("\n") : "",
      近期内容标签: Array.isArray(c.recent_content_tags) ? c.recent_content_tags.join("\n") : "",
      "30日平均播放": String(c.avg_play_count_30d ?? ""),
      "30日互动率": String(c.engagement_rate_30d ?? ""),
      "15s报价": String(quote.duration_15s_video ?? ""),
      "30s报价": String(quote.duration_30s_video ?? ""),
    };
  });
}

/** Agent 3 · 历史合作达人 */
export function buildFeishuKolHistoricalRows(): FeishuKolHistoricalRow[] {
  const records =
    (historicalPool as { mock_historical_pool: { records: Array<Record<string, unknown>> } })
      .mock_historical_pool?.records ?? [];

  return records.map((r) => {
    const m = (r.historical_metrics ?? {}) as Record<string, unknown>;
    return {
      达人ID: String(r.mock_kol_id ?? ""),
      达人名称: String(r.kol_name ?? ""),
      平台: String(r.platform ?? ""),
      历史合作次数: String(m.total_cooperations ?? ""),
      平均ROI: String(m.average_roi ?? ""),
      平均GPM: String(m.average_gpm ?? ""),
      CPA状态: String(m.cpa_status ?? ""),
      最近合作日: String(m.last_cooperation_date ?? ""),
      品牌标签: String(r.spt_brand_tag ?? ""),
      内容风格标签: Array.isArray(r.content_style_tags) ? r.content_style_tags.join("\n") : "",
    };
  });
}

export function buildFeishuComplianceRows(): FeishuComplianceRow[] {
  return (complianceRules as ComplianceRule[]).map((r) => ({
    规则ID: r.id,
    词条: r.keyword,
    等级: r.level,
    类别: r.category,
    修改建议: r.suggestion,
  }));
}

export function buildFeishuBaselineRows(): FeishuBaselineRow[] {
  const bl = (targetBaseline as { mock_spt_target_baseline: Record<string, unknown> })
    .mock_spt_target_baseline;
  const tags = (bl.product_tags ?? {}) as Record<string, string[]>;
  const demo = (bl.core_demographics ?? {}) as Record<string, { value?: string; weight?: number }>;
  return [
    {
      产品线: String(bl.product_line ?? ""),
      品类标签: (tags.category ?? []).join("、"),
      核心人群: Object.entries(demo)
        .map(([k, v]) => `${k}:${v?.value ?? ""}(${v?.weight ?? ""})`)
        .join("\n"),
      行为标签: Array.isArray(bl.behavioral_tags) ? bl.behavioral_tags.join("\n") : "",
      负向标签: Array.isArray(bl.negative_tags) ? bl.negative_tags.join("\n") : "",
      说明: "品牌目标人群 Baseline · Darren 匹配权重参考",
    },
  ];
}

export function buildFeishuContentAssetRows(): Array<Record<string, string>> {
  const assets = Array.isArray(seedContentAssets)
    ? (seedContentAssets as ContentAsset[])
    : ((seedContentAssets as { assets?: ContentAsset[] }).assets ?? []);
  return assets.map((a) => contentAssetToFeishuFields(a));
}

export { CONTENT_ASSET_FIELD_NAMES };

export function buildFeishuUserResearchRows(): Array<Record<string, string>> {
  return (userResearchSeed as UserResearchRecord[]).map((r) => ({
    调研ID: r.research_id,
    产品ID: r.product_id,
    调研日期: r.research_date,
    调研城市: r.city,
    调研渠道: r.channel,
    人群描述: r.audience_desc,
    原话摘录: r.verbatim_quote,
    痛点摘要: r.pain_summary,
    使用场景: r.scenario,
    录入人: r.submitted_by,
    状态: r.status === "incorporated" ? "已纳入" : "待处理",
  }));
}

export { USER_RESEARCH_FIELD_NAMES };

/** 全部可导入飞书的 CSV / API 写入清单 */
export const FEISHU_EXPORT_PACK = [
  {
    file: "产品主数据.csv",
    tableName: "产品主数据",
    envKey: "FEISHU_TABLE_PRODUCTS",
    builder: buildFeishuProductRows,
    headers: PRODUCT_FIELD_NAMES,
    agent: "选品 / 全 Agent",
  },
  {
    file: "消费者洞察.csv",
    tableName: "消费者洞察",
    envKey: "FEISHU_TABLE_INSIGHT",
    builder: buildFeishuInsightRows,
    headers: INSIGHT_FIELD_NAMES,
    agent: "Agent 1 洞察",
  },
  {
    file: "达人候选池.csv",
    tableName: "达人候选池",
    envKey: "FEISHU_TABLE_KOL_EXTERNAL",
    builder: buildFeishuKolExternalRows,
    headers: KOL_EXTERNAL_FIELD_NAMES,
    agent: "Agent 3 达人匹配",
  },
  {
    file: "历史合作达人.csv",
    tableName: "历史合作达人",
    envKey: "FEISHU_TABLE_KOL_HISTORICAL",
    builder: buildFeishuKolHistoricalRows,
    headers: KOL_HISTORICAL_FIELD_NAMES,
    agent: "Agent 3 达人匹配",
  },
  {
    file: "品牌人群Baseline.csv",
    tableName: "品牌人群Baseline",
    envKey: "FEISHU_TABLE_BASELINE",
    builder: buildFeishuBaselineRows,
    headers: BASELINE_FIELD_NAMES,
    agent: "Agent 3 达人匹配",
  },
  {
    file: "RAG检索文本.csv",
    tableName: "RAG检索文本",
    envKey: "FEISHU_TABLE_RAG_CHUNKS",
    builder: buildFeishuRagRows,
    headers: RAG_FIELD_NAMES,
    agent: "Insight / Nutrition / Content RAG",
  },
  {
    file: "合规词库.csv",
    tableName: "合规词库",
    envKey: "FEISHU_TABLE_COMPLIANCE_RULES",
    builder: buildFeishuComplianceRows,
    headers: COMPLIANCE_FIELD_NAMES,
    agent: "合规 / 营养",
  },
  {
    file: "用户调研.csv",
    tableName: "用户调研",
    envKey: "FEISHU_TABLE_USER_RESEARCH",
    builder: buildFeishuUserResearchRows,
    headers: USER_RESEARCH_FIELD_NAMES,
    agent: "Agent 1 · Tier A 一手录入",
  },
  {
    file: "内容创意库.csv",
    tableName: "内容创意库",
    envKey: "FEISHU_TABLE_CONTENT_ASSETS",
    builder: buildFeishuContentAssetRows,
    headers: CONTENT_ASSET_FIELD_NAMES,
    agent: "Agent 4 · 爆款分镜沉淀",
  },
] as const;

export function rowsToCsv<T extends Record<string, string>>(
  rows: T[],
  headers: readonly string[]
): string {
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => escape(row[h] ?? "")).join(","));
  }
  return `\uFEFF${lines.join("\n")}`;
}
