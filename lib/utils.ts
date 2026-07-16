import productsSeed from "@/mock/library/products.json";
import type { Product } from "@/lib/types";

/** @deprecated 请使用 getLibraryService().listProducts() */
export function getProducts(): Product[] {
  return productsSeed as Product[];
}

export function getProductById(productId: string): Product | undefined {
  return getProducts().find((p) => p.product_id === productId);
}

import type { GeneratedScripts } from "@/lib/types";

export function flattenScriptsForAudit(scripts?: GeneratedScripts): string {
  if (!scripts) return "";
  const parts: string[] = [];

  if (scripts.xiaohongshu_copy) {
    parts.push(`【小红书】\n${scripts.xiaohongshu_copy}`);
  }

  if (scripts.douyin_script) {
    const d = scripts.douyin_script;
    parts.push(
      `【抖音·${d.title}】\n` +
        d.scenes.map((s) => `[${s.time}] ${s.visual} | ${s.copy}`).join("\n") +
        `\n${d.compliance_label}\n${d.ai_label}`
    );
  }

  if (scripts.live_script) {
    const l = scripts.live_script;
    parts.push(
      `【直播口播】\n` +
        l.segments.map((s) => `[${s.time}] ${s.content}`).join("\n") +
        `\n${l.compliance_label}\n${l.ai_label}`
    );
  }

  return parts.join("\n\n");
}

export function getActiveScripts(ctx: {
  script_draft?: GeneratedScripts;
  generated_scripts?: GeneratedScripts;
}): GeneratedScripts | undefined {
  return ctx.script_draft ?? ctx.generated_scripts;
}

export function createSessionId(): string {
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function formatTimestamp(date = new Date()): string {
  return date.toLocaleTimeString("zh-CN", { hour12: false });
}

export function buildExportMarkdown(ctx: {
  product_name: string;
  target_audience?: { segment: string; identity: string };
  pain_points?: string[];
  compliant_claims?: string[];
  compliance_score?: number;
  compliant_version?: string;
  xiaohongshu_copy?: string;
  douyin_script?: { title: string; scenes: Array<{ time: string; copy: string }> };
  darren_brief?: string;
  brief_id?: string;
}): string {
  const lines = [
    `# NutriGrowth AI 内容素材包`,
    ``,
    `**产品**：${ctx.product_name}`,
    ``,
    `## 用户洞察`,
    `- 目标人群：${ctx.target_audience?.segment ?? ""}（${ctx.target_audience?.identity ?? ""}）`,
    ...(ctx.pain_points?.map((p) => `- 痛点：${p}`) ?? []),
    ``,
    `## 合规卖点`,
    ...(ctx.compliant_claims?.map((c) => `- ✅ ${c}`) ?? []),
    `- 合规评分：${ctx.compliance_score ?? "-"}/100`,
    `- 合规版本：${ctx.compliant_version ?? ""}`,
    ``,
    `## 小红书笔记`,
    ctx.xiaohongshu_copy ?? "",
    ``,
    `## 抖音脚本`,
    ctx.douyin_script?.title ?? "",
    ...(ctx.douyin_script?.scenes.map((s) => `- [${s.time}] ${s.copy}`) ?? []),
    ``,
    `## 达人 Brief（${ctx.brief_id ?? ""}）`,
    ctx.darren_brief ?? "",
    ``,
    `---`,
    `【AI辅助生成】`,
  ];
  return lines.join("\n");
}
