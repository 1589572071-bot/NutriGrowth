import type { UserResearchRecord } from "@/lib/types/user-research";
import { getFeishuSyncSnapshot } from "@/lib/feishu/sync-cache";
import userResearchSeed from "@/mock/agent-db/library/user-research-seed.json";

/** Agent 1 · 用户调研上下文（Tier A · 人工录入，非社媒爬取） */
export function getUserResearchForProduct(productId: string): UserResearchRecord[] {
  const snapshot = getFeishuSyncSnapshot();
  const fromFeishu = snapshot.user_research.filter((r) => r.product_id === productId);
  if (fromFeishu.length > 0) return fromFeishu;

  return (userResearchSeed as UserResearchRecord[]).filter((r) => r.product_id === productId);
}

export function formatUserResearchForPrompt(productId: string): string {
  const records = getUserResearchForProduct(productId);
  if (records.length === 0) return "";

  const lines = records.map(
    (r, i) =>
      `[${i + 1}] ${r.research_date} · ${r.city} · ${r.channel}\n` +
      `人群：${r.audience_desc}\n` +
      `原话：「${r.verbatim_quote}」\n` +
      `痛点：${r.pain_summary}\n` +
      `场景：${r.scenario}\n` +
      `录入：${r.submitted_by} · ${r.status === "incorporated" ? "已纳入" : "待处理"}`
  );

  return (
    "### user_research_context（Tier A · 运营线下录入 · 非 AI 自动爬取）\n" +
    "```markdown\n" +
    lines.join("\n\n") +
    "\n```\n\n" +
    "请优先引用以上一手调研原话构造 pain_points.tags.source_type=用户调研，并在 source_detail 标注调研日期与城市。"
  );
}
