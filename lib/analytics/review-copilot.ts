import type { CompanyAnalyticsSnapshot, ProductCampaignAnalytics } from "@/lib/types/analytics";

function topKol(product: ProductCampaignAnalytics) {
  return [...product.kol_rollups].sort((a, b) => parseFloat(b.roi) - parseFloat(a.roi))[0];
}

function formatLiftSummary(product: ProductCampaignAnalytics): string {
  return product.lift_summary
    .map((r) => `${r.metric} ${r.before} → ${r.after}（${r.lift}）`)
    .join("\n");
}

function formatKolRollups(product: ProductCampaignAnalytics): string {
  return product.kol_rollups
    .map(
      (k) =>
        `${k.kol_name}（${k.platform}）· ${k.content_count} 条 · 消耗 ${k.spend} · GMV ${k.gmv} · ROI ${k.roi}`
    )
    .join("\n");
}

/** Mock：基于当前看板数据回答查数 / 分析问题 */
export function answerAnalyticsQuery(
  query: string,
  snapshot: CompanyAnalyticsSnapshot,
  product: ProductCampaignAnalytics
): string {
  const q = query.trim();
  if (!q) return "请输入想查询或分析的指标，例如 GMV、ROI、达人贡献等。";

  const lower = q.toLowerCase();
  const top = topKol(product);
  const gmvLift = product.lift_summary.find((r) => r.metric.includes("GMV"));
  const totalGmv = snapshot.totals.find((t) => t.label.includes("GMV"));

  if (/复盘|归因|联动|回写|path\s*1/i.test(q)) {
    return `可点击上方「运行复盘 Agent」生成 ${product.product_name} 的达人剧本归因、人群反应与 Path 3 → Path 1 联动建议。`;
  }

  if (/roi|投入产出|回报/i.test(q)) {
    const lines = product.kol_rollups
      .sort((a, b) => parseFloat(b.roi) - parseFloat(a.roi))
      .map((k, i) => `${i + 1}. ${k.kol_name} · ROI ${k.roi} · GMV ${k.gmv}`);
    return [
      `${product.product_name} 达人 ROI 排序：`,
      ...lines,
      top ? `\n最高为 ${top.kol_name}（ROI ${top.roi}）。` : "",
    ].join("\n");
  }

  if (/gmv|销售额|成交/i.test(q)) {
    return [
      totalGmv ? `本季度投放总 GMV：${totalGmv.value}（${totalGmv.delta ?? "—"}）` : "",
      gmvLift
        ? `${product.product_name} 日均 GMV：${gmvLift.before} → ${gmvLift.after}，${gmvLift.lift}`
        : "",
      `投放周期：${product.campaign_start} ~ ${product.campaign_end}`,
    ]
      .filter(Boolean)
      .join("\n");
  }

  if (/达人|kol|博主/i.test(q)) {
    return [`${product.product_name} 达人贡献：`, formatKolRollups(product)].join("\n");
  }

  if (/投放前|投放后|lift|提升|对比|前后/i.test(q)) {
    return [`${product.product_name} 投放前后：`, formatLiftSummary(product)].join("\n");
  }

  if (/转化|conversion/i.test(q)) {
    const conv = product.lift_summary.find((r) => r.metric.includes("转化"));
    return conv
      ? `平均转化率 ${conv.before} → ${conv.after}（${conv.lift}）。`
      : `投放后平均转化率 ${product.after.avg_conversion}（前 ${product.before.avg_conversion}）。`;
  }

  if (/内容|视频|笔记|排行/i.test(q)) {
    const rows = snapshot.top_content.filter((c) => c.product_name === product.product_name);
    const list = (rows.length ? rows : snapshot.top_content)
      .slice(0, 5)
      .map((c) => `#${c.rank} ${c.title} · ${c.gmv} · 转化 ${c.conversion}`);
    return ["内容 TOP：", ...list].join("\n");
  }

  if (/搜索|心智|指数/i.test(q)) {
    const idx = product.lift_summary.find((r) => r.metric.includes("搜索"));
    return idx
      ? `品牌搜索指数 ${idx.before} → ${idx.after}（${idx.lift}）。`
      : `投放后品牌搜索指数 ${product.after.brand_search_index}。`;
  }

  if (/摘要|概览|总览/i.test(q)) {
    return [
      snapshot.period_label,
      totalGmv ? `总 GMV ${totalGmv.value}` : "",
      top ? `Top 达人 ${top.kol_name} · ROI ${top.roi}` : "",
      gmvLift ? `SKU 日均 GMV ${gmvLift.lift}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  return [
    `已读取 ${product.product_name} 看板数据。你可以继续问：`,
    "· ROI 最高的达人是谁？",
    "· 投放前后 GMV 变化？",
    "· 内容排行与转化表现",
    "· 输入「运行复盘」生成归因与回写建议",
  ].join("\n");
}
