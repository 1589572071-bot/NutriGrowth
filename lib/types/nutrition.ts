/** Agent 2 营养知识 · 标签体系 V2 */

export type ClaimType = "registered" | "scientific";
export type SellingPointLevel = "P0" | "P1" | "P2";

export interface CompliantClaim {
  id: string;
  type: ClaimType;
  text: string;
  confidence: number;
  tags?: {
    claim_type: ClaimType;
    related_ingredient?: string[];
    related_audience?: string[];
    source?: string;
  };
}

export interface RedlineClaim {
  id: string;
  /** 禁用词或短语（展示用，每项一条） */
  text: string;
  /** 内部标注，不在 UI 展示 */
  reason?: string;
  tags?: {
    violation_type: string;
    severity: "high" | "medium";
  };
}

export interface SellingPoint {
  id: string;
  level: SellingPointLevel;
  headline: string;
  desc: string;
  scientific_basis?: string;
  tags?: {
    related_pain_id?: string[];
    related_ingredient?: string[];
    audience_fit?: string[];
    platform?: string[];
  };
}

export interface ScientificReference {
  id: string;
  source: string;
  evidence: string;
  /** 原文链接，供用户跳转查阅 */
  url?: string;
  tags?: {
    source_type: string;
    related_ingredient?: string[];
    related_audience?: string[];
  };
}

export interface NutritionTagsSummary {
  ingredients: string[];
  top_claim_type: ClaimType;
  top_level: SellingPointLevel;
  total_references: number;
}

export type PainSolutionConfidenceLabel = "HIGH" | "MEDIUM" | "LOW";
export type NutritionRetrievalMode = "TARGETED_BY_PAIN" | "BLIND";

export interface TargetedScientificEvidence {
  source_title: string;
  citation_id: string;
  summary: string;
}

export interface PainSolutionMapping {
  pain_id: string;
  pain_text: string;
  query_ingredients: string[];
  targeted_scientific_evidence: TargetedScientificEvidence;
  translated_selling_point: string;
  confidence_score: number;
  confidence_label: PainSolutionConfidenceLabel;
  related_selling_point_id?: string;
}

export interface NutritionData {
  compliant_claims: CompliantClaim[];
  redline_claims: RedlineClaim[];
  selling_points: SellingPoint[];
  scientific_backup: ScientificReference[];
  ocr_ingredients: string[];
  confidence_overall: number;
  knowledge_id: string;
  generated_at: string;
  tags_summary: NutritionTagsSummary;
  warnings?: string[];
  /** 痛点—科学依据映射矩阵（Agent 1 → Agent 2 靶向检索输出） */
  pain_solution_mapping?: PainSolutionMapping[];
  retrieval_mode?: NutritionRetrievalMode;
  pain_count_processed?: number;
  mapping_coverage_rate?: number;
}

export interface NutritionDraftState {
  selected_selling_point_ids: string[];
  feedback_by_sp: Record<string, "positive" | "negative" | undefined>;
}

export type NutritionComplianceStatus = "pending" | "passed" | "blocked";

export interface NutritionComplianceHit {
  id: string;
  source: "selling_point" | "compliant_claim" | "redline";
  source_id: string;
  source_label: string;
  keyword: string;
  level: "high" | "medium" | "low";
  category: string;
  suggestion: string;
}

export interface NutritionComplianceReport {
  score: number;
  blocked: boolean;
  hits: NutritionComplianceHit[];
  checked_at: string;
}

export const DEFAULT_NUTRITION_DRAFT: NutritionDraftState = {
  selected_selling_point_ids: [],
  feedback_by_sp: {},
};
