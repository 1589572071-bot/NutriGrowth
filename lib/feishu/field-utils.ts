/** 飞书 Bitable 字段解析 · 支持中英列名 */

const FIELD_ALIASES: Record<string, string[]> = {
  product_id: ["product_id", "产品ID", "产品id", "SKU主键"],
  sku_code: ["sku_code", "SKU编码", "SKU", "sku"],
  product_name: ["product_name", "产品名称", "产品名"],
  brand: ["brand", "品牌"],
  category: ["category", "品类", "类目", "类别", "分类"],
  product_type: ["product_type", "产品类型", "类型"],
  status: ["status", "状态"],
  agent_pipeline_ready: ["agent_pipeline_ready", "Agent就绪", "Demo就绪", "pipeline_ready"],
  list_price: ["list_price", "定价", "价格", "list_price_yuan"],
  updated_at: ["updated_at", "更新时间"],
  description: ["description", "描述", "产品描述"],
  allowed_claims: ["allowed_claims", "允许表述", "合规声称"],
  forbidden_claims: ["forbidden_claims", "禁止表述", "红线表述"],
  mandatory_labels: ["mandatory_labels", "强制标注"],
  target_audience_tags: ["target_audience_tags", "人群标签", "目标人群"],
  scenes: ["scenes", "场景", "使用场景"],
  ingredients: ["ingredients", "成分", "成分表"],
  keyword: ["keyword", "词条", "关键词"],
  level: ["level", "等级", "风险等级"],
  suggestion: ["suggestion", "修改建议", "建议"],
  id: ["id", "规则ID", "rule_id"],
  product_id_rag: ["product_id", "产品ID", "产品id"],
  rag_title: ["rag_title", "标题", "chunk_title", "文档标题"],
  rag_content: ["rag_content", "RAG文本", "检索文本", "正文", "content"],
  rag_agent: ["rag_agent", "Agent", "适用Agent", "agent"],
  rag_tags: ["rag_tags", "标签", "tags"],
  research_id: ["research_id", "调研ID", "调研id"],
  research_product_id: ["research_product_id", "产品ID", "产品id"],
  research_date: ["research_date", "调研日期", "日期"],
  city: ["city", "调研城市", "城市"],
  channel: ["channel", "调研渠道", "渠道"],
  audience_desc: ["audience_desc", "人群描述", "人群"],
  verbatim_quote: ["verbatim_quote", "原话摘录", "原话", "用户原话"],
  pain_summary: ["pain_summary", "痛点摘要", "痛点描述", "痛点"],
  scenario: ["scenario", "使用场景", "场景"],
  submitted_by: ["submitted_by", "录入人", "提交人"],
  research_status: ["research_status", "状态", "处理状态"],
  asset_scenes_json: ["asset_scenes_json", "分镜JSON", "分镜json", "scenes_json"],
  asset_id: ["asset_id", "资产ID", "id"],
  asset_title: ["asset_title", "标题"],
  asset_product_id: ["asset_product_id", "产品ID", "产品id"],
  asset_platform: ["asset_platform", "平台"],
  asset_hook_style: ["asset_hook_style", "钩子风格"],
  asset_darren_style: ["asset_darren_style", "演绎风格"],
  asset_duration: ["asset_duration", "时长秒", "时长"],
  asset_conversion_rate: ["asset_conversion_rate", "转化率"],
  asset_summary: ["asset_summary", "脚本摘要", "摘要"],
  asset_tags: ["asset_tags", "标签", "tags"],
  asset_brief_id: ["asset_brief_id", "BriefID", "brief_id"],
  asset_created_at: ["asset_created_at", "创建时间"],
};

function normalizeKey(key: string): string {
  return key.trim().toLowerCase();
}

function buildFieldLookup(fields: Record<string, unknown>): Map<string, unknown> {
  const lookup = new Map<string, unknown>();
  for (const [rawKey, value] of Object.entries(fields)) {
    lookup.set(normalizeKey(rawKey), value);
  }
  return lookup;
}

export function pickField(
  fields: Record<string, unknown>,
  canonical: keyof typeof FIELD_ALIASES
): unknown {
  const lookup = buildFieldLookup(fields);
  for (const alias of FIELD_ALIASES[canonical]) {
    const hit = lookup.get(normalizeKey(alias));
    if (hit !== undefined && hit !== null && hit !== "") return hit;
  }
  return undefined;
}

function textValue(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object" && "text" in item) {
          return String((item as { text?: string }).text ?? "");
        }
        return "";
      })
      .filter(Boolean)
      .join("\n");
  }
  if (typeof value === "object" && value !== null && "text" in value) {
    return String((value as { text?: string }).text ?? "").trim();
  }
  return String(value).trim();
}

function linesOrJsonArray(value: unknown): string[] {
  const raw = textValue(value);
  if (!raw) return [];
  if (raw.startsWith("[")) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
    } catch {
      /* fall through */
    }
  }
  return raw
    .split(/[\n;；|]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseStringField(fields: Record<string, unknown>, key: keyof typeof FIELD_ALIASES): string {
  return textValue(pickField(fields, key));
}

export function parseStringListField(
  fields: Record<string, unknown>,
  key: keyof typeof FIELD_ALIASES
): string[] {
  const value = pickField(fields, key);
  if (Array.isArray(value)) {
    return value.map((v) => textValue(v)).filter(Boolean);
  }
  return linesOrJsonArray(value);
}

export function parseBooleanField(
  fields: Record<string, unknown>,
  key: keyof typeof FIELD_ALIASES,
  fallback = false
): boolean {
  const value = pickField(fields, key);
  if (typeof value === "boolean") return value;
  const s = textValue(value).toLowerCase();
  if (!s) return fallback;
  return ["true", "1", "yes", "是", "y", "就绪", "ready"].includes(s);
}

export function parseIngredients(
  fields: Record<string, unknown>
): Array<{ name: string; amount: string }> {
  const raw = pickField(fields, "ingredients");
  const text = textValue(raw);
  if (text.startsWith("[")) {
    try {
      const parsed = JSON.parse(text) as Array<{ name?: string; amount?: string }>;
      return parsed
        .filter((i) => i?.name)
        .map((i) => ({ name: String(i.name), amount: String(i.amount ?? "") }));
    } catch {
      /* fall through */
    }
  }
  return linesOrJsonArray(raw).map((line) => {
    const [name, amount] = line.split(/[:：]/).map((s) => s.trim());
    return { name: name || line, amount: amount || "" };
  });
}

export function parseProductStatus(raw: string): "active" | "draft" | "archived" {
  const s = raw.toLowerCase();
  if (["draft", "草稿", "待上架"].some((k) => s.includes(k))) return "draft";
  if (["archived", "下架", "停用"].some((k) => s.includes(k))) return "archived";
  return "active";
}

export function parseRagAgent(raw: string): "insight" | "nutrition" | "content" | "all" {
  const s = raw.toLowerCase();
  if (s.includes("nutrition") || s.includes("营养")) return "nutrition";
  if (s.includes("content") || s.includes("内容") || s.includes("剧本")) return "content";
  if (s.includes("all") || s.includes("全部")) return "all";
  return "insight";
}

export { FIELD_ALIASES };
