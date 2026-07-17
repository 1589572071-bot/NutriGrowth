import { getAgentDbLibrary, getAgentDbProduct } from "@/lib/agent-db";
import { stripStandardDisclaimers } from "@/lib/compliance/keyword-matcher";
import {
  applyComplianceScoringMetrics,
  nutritionComplianceStatusFromReport,
} from "@/lib/nutrition/compliance-scoring-engine";
import type { ComplianceRule } from "@/lib/types/library";
import type {
  NutritionComplianceHit,
  NutritionComplianceHitSemantic,
  NutritionComplianceReport,
  NutritionComplianceSemanticDraft,
  NutritionComplianceStatus,
  NutritionData,
  NutritionDraftState,
} from "@/lib/types/nutrition";

function ruleLevel(rule: ComplianceRule): "high" | "medium" | "low" {
  if (rule.level === "high") return "high";
  if (rule.level === "medium") return "medium";
  return "low";
}

function scanTextForRules(
  text: string,
  rules: ComplianceRule[],
  meta: Pick<NutritionComplianceHit, "source" | "source_id" | "source_label">
): NutritionComplianceHitSemantic[] {
  const sanitized = stripStandardDisclaimers(text);
  const hits: NutritionComplianceHitSemantic[] = [];
  for (const rule of rules) {
    if (sanitized.includes(rule.keyword)) {
      hits.push({
        ...meta,
        keyword: rule.keyword,
        level: ruleLevel(rule),
        category: rule.category,
        suggestion: rule.suggestion,
      });
    }
  }
  return hits;
}

function scanRedlineOverlap(
  text: string,
  redlines: NutritionData["redline_claims"],
  meta: Pick<NutritionComplianceHit, "source" | "source_id" | "source_label">
): NutritionComplianceHitSemantic[] {
  const hits: NutritionComplianceHitSemantic[] = [];
  for (const rl of redlines) {
    if (text.includes(rl.text)) {
      hits.push({
        ...meta,
        keyword: rl.text,
        level: rl.tags?.severity === "high" ? "high" : "medium",
        category: "红线禁区",
        suggestion: rl.reason ?? "删除或改写该表述",
      });
    }
  }
  return hits;
}

/** Mock/规则层语义扫描 · 产出 hits（不含 score/blocked 计算） */
export function scanNutritionComplianceHits(
  data: NutritionData,
  draft: NutritionDraftState,
  productId: string
): NutritionComplianceSemanticDraft {
  const rules = getAgentDbLibrary().complianceRules as ComplianceRule[];
  const product = getAgentDbProduct(productId);
  const productForbidden = product?.forbidden_claims ?? [];
  const hits: NutritionComplianceHitSemantic[] = [];

  const selectedPoints = data.selling_points.filter((sp) =>
    draft.selected_selling_point_ids.includes(sp.id)
  );

  for (const sp of selectedPoints) {
    const blob = [sp.headline, sp.desc, sp.scientific_basis ?? ""].join("\n");
    hits.push(
      ...scanTextForRules(blob, rules, {
        source: "selling_point",
        source_id: sp.id,
        source_label: sp.headline,
      })
    );
    hits.push(
      ...scanRedlineOverlap(blob, data.redline_claims, {
        source: "selling_point",
        source_id: sp.id,
        source_label: sp.headline,
      })
    );
    for (const forbidden of productForbidden) {
      if (blob.includes(forbidden)) {
        hits.push({
          source: "selling_point",
          source_id: sp.id,
          source_label: sp.headline,
          keyword: forbidden,
          level: "high",
          category: "产品禁用宣称",
          suggestion: "删除或改为备案允许表述",
        });
      }
    }
  }

  for (const claim of data.compliant_claims) {
    hits.push(
      ...scanTextForRules(claim.text, rules, {
        source: "compliant_claim",
        source_id: claim.id,
        source_label: claim.text.slice(0, 24),
      })
    );
  }

  return {
    score: 100,
    blocked: false,
    hits,
    checked_at: new Date().toISOString(),
  };
}

/** 语义扫描 → 规则计分 → 完整报告 */
export function runNutritionClaimComplianceCheck(
  data: NutritionData,
  draft: NutritionDraftState,
  productId: string
): NutritionComplianceReport {
  const semantic = scanNutritionComplianceHits(data, draft, productId);
  return applyComplianceScoringMetrics(semantic);
}

export function nutritionComplianceStatusLabel(
  status: NutritionComplianceStatus | undefined,
  score?: number
): string {
  if (status === "passed") return "可沉淀";
  if (status === "blocked") return "需修改";
  if (score !== undefined && score >= 70) return "待复核";
  return "待审核";
}

export { nutritionComplianceStatusFromReport };
