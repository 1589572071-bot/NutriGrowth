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

/** LLM / Mock 模板语义层 · 映射条目不含计分 */
export type PainSolutionMappingSemantic = Omit<
  PainSolutionMapping,
  "confidence_score" | "confidence_label"
>;

/** LLM / Mock 种子语义层 · 数值由 scoring-engine 计算 */
export interface NutritionSemanticDraft {
  knowledge_id?: string;
  generated_at?: string;
  compliant_claims: Array<Omit<CompliantClaim, "confidence">>;
  redline_claims: RedlineClaim[];
  selling_points: SellingPoint[];
  scientific_backup: ScientificReference[];
  ocr_ingredients: string[];
  tags_summary: NutritionTagsSummary;
  warnings?: string[];
  pain_solution_mapping?: PainSolutionMappingSemantic[];
  retrieval_mode?: NutritionRetrievalMode;
}

export type NutritionSeedRecord = NutritionSemanticDraft & {
  knowledge_id: string;
  generated_at: string;
};

export interface NutritionScoreFactorTrace {
  rule: string;
  value: number;
  note?: string;
}

export interface NutritionMappingScoreTrace {
  pain_id: string;
  confidence_score: number;
  confidence_label: PainSolutionConfidenceLabel;
  factors: NutritionScoreFactorTrace[];
}

export interface NutritionScoringTrace {
  pain_count_processed: number;
  mapping_coverage_rate: number;
  confidence_overall: number;
  mapping_scores: NutritionMappingScoreTrace[];
  overall_factors: NutritionScoreFactorTrace[];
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
  /** 规则引擎计分追溯 */
  scoring_trace?: NutritionScoringTrace;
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
  /** high≈P0 刚性红线 · medium≈P1 平台敏感 · low 提示级 */
  level: "high" | "medium" | "low";
  category: string;
  suggestion: string;
}

/** LLM 语义层命中项（id 可选，计分引擎补全） */
export type NutritionComplianceHitSemantic = Omit<NutritionComplianceHit, "id"> & {
  id?: string;
};

/** LLM / Mock 语义层 · score/blocked 为占位，由 compliance-scoring-engine 覆写 */
export interface NutritionComplianceSemanticDraft {
  score?: number;
  blocked?: boolean;
  hits: NutritionComplianceHitSemantic[];
  checked_at?: string;
}

export interface NutritionComplianceScoreFactorTrace {
  rule: string;
  value: number;
  note?: string;
}

export interface NutritionComplianceScoringTrace {
  score: number;
  blocked: boolean;
  high_count: number;
  medium_count: number;
  low_count: number;
  pass_threshold: number;
  factors: NutritionComplianceScoreFactorTrace[];
}

export interface NutritionComplianceReport {
  score: number;
  blocked: boolean;
  hits: NutritionComplianceHit[];
  checked_at: string;
  /** 规则引擎计分追溯（非 LLM） */
  scoring_trace?: NutritionComplianceScoringTrace;
}

export const DEFAULT_NUTRITION_DRAFT: NutritionDraftState = {
  selected_selling_point_ids: [],
  feedback_by_sp: {},
};
