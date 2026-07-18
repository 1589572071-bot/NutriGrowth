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

/** 飞书 IM 消息接收方（联系人 / 群） */
export interface FeishuMessagingConfig {
  /** 洞察报告默认发送的接收方 ID（open_id / user_id / email / chat_id 等） */
  insightReceiveId: string | null;
  /** receive_id 类型，默认 open_id */
  receiveIdType: string;
}

export interface FeishuRuntimeConfig {
  configured: boolean;
  appId: string | null;
  appSecret: string | null;
  bitableAppToken: string | null;
  tables: FeishuTableConfig;
  messaging: FeishuMessagingConfig;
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

  const messaging: FeishuMessagingConfig = {
    // 洞察 Agent 完成后自动通知的默认联系人（可被 FEISHU_INSIGHT_RECEIVE_ID 覆盖）
    insightReceiveId:
      process.env.FEISHU_INSIGHT_RECEIVE_ID?.trim() ||
      "ou_a18e990e7eb651a581d3a00bf7514c73",
    receiveIdType: process.env.FEISHU_RECEIVE_ID_TYPE?.trim() || "open_id",
  };

  return {
    configured,
    appId,
    appSecret,
    bitableAppToken,
    tables,
    messaging,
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
