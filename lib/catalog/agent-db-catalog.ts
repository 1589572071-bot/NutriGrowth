import catalog from "@/mock/agent-db/schemas/catalog.json";

export interface AgentDbTableMeta {
  id: string;
  mock_path: string;
  schema_file: string;
  ts_type: string;
  ts_module: string;
  reader: string;
  feishu_source: string;
  primary_key: string;
}

export interface AgentDbCatalogResponse {
  version: string;
  description: string;
  schema_dir: string;
  doc: "docs/DATA-SCHEMA.md";
  tables: AgentDbTableMeta[];
}

/** 逻辑表目录 · 对接外部数据源时的 Schema 注册表 */
export function getAgentDbCatalog(): AgentDbCatalogResponse {
  const raw = catalog as {
    version: string;
    description: string;
    tables: AgentDbTableMeta[];
  };

  return {
    version: raw.version,
    description: raw.description,
    schema_dir: "mock/agent-db/schemas/",
    doc: "docs/DATA-SCHEMA.md",
    tables: raw.tables,
  };
}

export function getAgentDbTableMeta(tableId: string): AgentDbTableMeta | undefined {
  return getAgentDbCatalog().tables.find((t) => t.id === tableId);
}

/** Agent → 依赖逻辑表（生产 Adapter 按此切片拉数） */
export const AGENT_TABLE_DEPENDENCIES: Record<
  string,
  { required: string[]; optional: string[] }
> = {
  insight: {
    required: ["library.products", "insight.seed", "library.violation_cases"],
    optional: [],
  },
  nutrition: {
    required: [
      "library.products",
      "nutrition.seed",
      "nutrition.pain_solution_templates",
      "library.compliance_rules",
    ],
    optional: [],
  },
  nutrition_compliance: {
    required: ["library.products", "library.compliance_rules"],
    optional: ["library.violation_cases"],
  },
  content: {
    required: ["library.products", "content.seed", "library.content_assets"],
    optional: ["insight.seed", "nutrition.seed"],
  },
  darren: {
    required: [
      "library.products",
      "darren.spt_target_baseline",
      "darren.historical_pool",
      "darren.brand_gate",
      "darren.external_pool",
      "darren.kol_uid_registry",
      "darren.roi_history_6m",
      "darren.strategy_templates",
    ],
    optional: ["darren.audience_package_auth"],
  },
  compliance: {
    required: ["library.products", "library.compliance_rules", "compliance.compliance_samples"],
    optional: ["library.violation_cases"],
  },
  review: {
    required: [
      "library.products",
      "analytics.company_dashboard",
      "review.kol_script_attribution",
      "review.audience_video_reactions",
    ],
    optional: ["collaboration.creator_performance"],
  },
};

/** 按 product_id 分文件的表 · 外部同步时需与 library.products 对齐 */
export const PRODUCT_SCOPED_TABLES = [
  "insight.seed",
  "nutrition.seed",
  "content.seed",
  "darren.strategy_templates",
  "agent_outputs.by_sku",
  "review.kol_script_attribution",
  "review.audience_video_reactions",
] as const;
