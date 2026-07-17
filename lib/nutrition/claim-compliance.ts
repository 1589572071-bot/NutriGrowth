import { getAgentDbLibrary, getAgentDbProduct } from "@/lib/agent-db";
import { stripStandardDisclaimers } from "@/lib/compliance/keyword-matcher";
import type { ComplianceRule } from "@/lib/types/library";
import type {
  NutritionComplianceHit,
  NutritionComplianceReport,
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
): NutritionComplianceHit[] {
  const sanitized = stripStandardDisclaimers(text);
  const hits: NutritionComplianceHit[] = [];
  for (const rule of rules) {
    if (sanitized.includes(rule.keyword)) {
      hits.push({
        id: `${meta.source}-${meta.source_id}-${rule.id}`,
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
): NutritionComplianceHit[] {
  const hits: NutritionComplianceHit[] = [];
  for (const rl of redlines) {
    if (text.includes(rl.text)) {
      hits.push({
        id: `${meta.source}-${meta.source_id}-redline-${rl.id}`,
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

export function runNutritionClaimComplianceCheck(
  data: NutritionData,
  draft: NutritionDraftState,
  productId: string
): NutritionComplianceReport {
  const rules = getAgentDbLibrary().complianceRules as ComplianceRule[];
  const product = getAgentDbProduct(productId);
  const productForbidden = product?.forbidden_claims ?? [];
  const hits: NutritionComplianceHit[] = [];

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
          id: `sp-${sp.id}-product-${forbidden}`,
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

  const deduped = hits.filter(
    (h, i, arr) => arr.findIndex((x) => x.id === h.id) === i
  );

  const highCount = deduped.filter((h) => h.level === "high").length;
  const mediumCount = deduped.filter((h) => h.level === "medium").length;
  const lowCount = deduped.filter((h) => h.level === "low").length;

  let score = 100 - highCount * 25 - mediumCount * 10 - lowCount * 3;
  score = Math.max(0, Math.min(100, score));
  const blocked = highCount > 0;

  return {
    score,
    blocked,
    hits: deduped,
    checked_at: new Date().toISOString(),
  };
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
