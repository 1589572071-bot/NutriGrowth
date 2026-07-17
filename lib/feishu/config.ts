/** 飞书 Open API · 环境变量 */

export interface FeishuTableConfig {
  products?: string;
  insight?: string;
  kol_external?: string;
  kol_historical?: string;
  baseline?: string;
  user_research?: string;
  compliance_rules?: string;
  rag_chunks?: string;
  content_assets?: string;
  violation_cases?: string;
}

export interface FeishuRuntimeConfig {
  configured: boolean;
  appId: string | null;
  appSecret: string | null;
  bitableAppToken: string | null;
  tables: FeishuTableConfig;
  useAsPrimary: boolean;
  apiBase: string;
}

export function getFeishuConfig(): FeishuRuntimeConfig {
  const appId = process.env.FEISHU_APP_ID?.trim() || null;
  const appSecret = process.env.FEISHU_APP_SECRET?.trim() || null;
  const bitableAppToken = process.env.FEISHU_BITABLE_APP_TOKEN?.trim() || null;

  const tables: FeishuTableConfig = {
    products: process.env.FEISHU_TABLE_PRODUCTS?.trim(),
    insight: process.env.FEISHU_TABLE_INSIGHT?.trim(),
    kol_external: process.env.FEISHU_TABLE_KOL_EXTERNAL?.trim(),
    kol_historical: process.env.FEISHU_TABLE_KOL_HISTORICAL?.trim(),
    baseline: process.env.FEISHU_TABLE_BASELINE?.trim(),
    user_research: process.env.FEISHU_TABLE_USER_RESEARCH?.trim(),
    compliance_rules: process.env.FEISHU_TABLE_COMPLIANCE_RULES?.trim(),
    rag_chunks: process.env.FEISHU_TABLE_RAG_CHUNKS?.trim(),
    content_assets: process.env.FEISHU_TABLE_CONTENT_ASSETS?.trim(),
    violation_cases: process.env.FEISHU_TABLE_VIOLATION_CASES?.trim(),
  };

  const configured = Boolean(appId && appSecret && bitableAppToken);

  return {
    configured,
    appId,
    appSecret,
    bitableAppToken,
    tables,
    useAsPrimary: process.env.FEISHU_USE_AS_PRIMARY?.trim().toLowerCase() !== "false",
    apiBase: (process.env.FEISHU_API_BASE?.trim() || "https://open.feishu.cn").replace(/\/$/, ""),
  };
}

export function assertFeishuConfigured(): FeishuRuntimeConfig {
  const cfg = getFeishuConfig();
  if (!cfg.configured) {
    throw new FeishuNotConfiguredError();
  }
  return cfg;
}

export class FeishuNotConfiguredError extends Error {
  code = "FEISHU_NOT_CONFIGURED" as const;
  constructor(
    message = "未配置飞书凭证，请在 .env.local 设置 FEISHU_APP_ID、FEISHU_APP_SECRET、FEISHU_BITABLE_APP_TOKEN"
  ) {
    super(message);
    this.name = "FeishuNotConfiguredError";
  }
}
