/**
 * Agent 2 · Nutrition Compliance 子模块输入契约
 * 上游：nutrition_data + nutrition_draft.selected_selling_point_ids
 */
import { getAgentDbLibrary, getAgentDbProduct } from "@/lib/agent-db";
import type { ComplianceRule } from "@/lib/types/library";
import type { Product } from "@/lib/types";
import type {
  CompliantClaim,
  NutritionData,
  NutritionDraftState,
  RedlineClaim,
  SellingPoint,
} from "@/lib/types/nutrition";

export interface NutritionComplianceCheckInput {
  product: Product;
  compliance_rules_sample: ComplianceRule[];
  selected_selling_points: SellingPoint[];
  compliant_claims: CompliantClaim[];
  redline_claims: RedlineClaim[];
}

export class NutritionComplianceInputError extends Error {
  readonly code = 4007;

  constructor(message = "请至少勾选 1 条卖点后再运行宣称合规审核") {
    super(message);
    this.name = "NutritionComplianceInputError";
  }
}

export function buildNutritionComplianceCheckInput(
  data: NutritionData,
  draft: NutritionDraftState,
  productId: string
): NutritionComplianceCheckInput {
  const selectedPoints = data.selling_points.filter((sp) =>
    draft.selected_selling_point_ids.includes(sp.id)
  );

  if (selectedPoints.length === 0) {
    throw new NutritionComplianceInputError();
  }

  const product = getAgentDbProduct(productId);
  if (!product) {
    throw new Error(`未找到产品 ${productId}`);
  }

  const rules = getAgentDbLibrary().complianceRules as ComplianceRule[];

  return {
    product,
    compliance_rules_sample: rules,
    selected_selling_points: selectedPoints,
    compliant_claims: data.compliant_claims,
    redline_claims: data.redline_claims,
  };
}

export function hasNutritionComplianceSelection(draft: NutritionDraftState): boolean {
  return draft.selected_selling_point_ids.length > 0;
}
