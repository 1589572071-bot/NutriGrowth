/** Agent 统一 Mock 数据库 · 补充表级类型（与 mock/agent-db/schemas 对齐） */

export interface KolUidMapping {
  mock_kol_id: string;
  mock_uid: string;
  production_uid: string;
  platform: string;
  kol_name: string;
  profile_url?: string;
  media_contact?: string;
  verified?: boolean;
  source?: string;
}

export interface KolUidRegistry {
  mock_kol_uid_registry: {
    registry_id: string;
    last_synced: string;
    description?: string;
    mappings: KolUidMapping[];
  };
}

export interface RoiHistoryMonthlyRecord {
  month: string;
  roi: number;
  spend: number;
  gmv: number;
  orders: number;
}

export interface RoiHistoryRecord {
  production_uid: string;
  mock_uid: string;
  kol_name: string;
  platform: string;
  product_lines: string[];
  monthly: RoiHistoryMonthlyRecord[];
  avg_roi_6m: number;
  avg_gpm_6m?: number;
  cooperation_count: number;
  source?: string;
}

export interface RoiHistory6m {
  mock_roi_history_6m: {
    pool_id: string;
    period_start: string;
    period_end: string;
    description?: string;
    records: RoiHistoryRecord[];
  };
}

export interface AudiencePackageAuthEntry {
  package_id: string;
  package_name: string;
  authorized: boolean;
  expiry_date?: string;
  audience_size?: number;
  overlap_with_baseline?: number;
  source?: string;
}

export interface AudiencePackageAuth {
  mock_audience_package_auth: {
    auth_id: string;
    product_line: string;
    packages: AudiencePackageAuthEntry[];
    source?: string;
    data_ready?: boolean;
  };
}

export interface PainSolutionTemplateEntry {
  query_ingredients: string[];
  targeted_scientific_evidence: {
    source_title: string;
    citation_id: string;
    summary: string;
  };
  scientific_basis: string;
  translated_selling_point: string;
  related_selling_point_id?: string;
}

/** product_id → pain_id → 靶向模板（语义层，无数值计分） */
export type PainSolutionTemplates = Record<
  string,
  Record<string, PainSolutionTemplateEntry>
>;

export interface ComplianceSamplesPack {
  pass_sample: unknown;
  violation_sample: unknown;
}
