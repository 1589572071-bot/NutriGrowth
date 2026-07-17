import { getAgentDbLibrary, getAgentDbProduct } from "@/lib/agent-db";
import type { NutritionChatRefTarget } from "@/lib/nutrition/chat-refs";
import { stripStandardDisclaimers } from "@/lib/compliance/keyword-matcher";
import { buildMappingForPain, getConfirmedPainPoints } from "@/lib/nutrition/pain-solution-engine";
import { scorePainSolutionMapping } from "@/lib/nutrition/scoring-engine";
import type { WorkflowContext } from "@/lib/types";
import type { ComplianceRule } from "@/lib/types/library";
import type { NutritionData, PainSolutionMapping } from "@/lib/types/nutrition";

export type NutritionCopilotActionId =
  | "rewrite_copy"
  | "refetch_evidence"
  | "compliance_rewrite"
  | "adopt_to_sp";

export interface NutritionCopilotPayload {
  painId?: string;
  instruction?: string;
  refs?: NutritionChatRefTarget[];
}

export interface NutritionCopilotResult {
  message: string;
  data: NutritionData;
}

const REWRITE_VARIANTS: Record<string, (base: string) => string> = {
  抖音: (base) => `【抖音口播】${base.replace(/！/g, "。")}`,
  小红书: (base) => `✨ ${base} #宝妈必备 #科学补钙`,
  专业: (base) => `基于产品机制：${base}`,
};

function detectTone(instruction?: string): keyof typeof REWRITE_VARIANTS | null {
  if (!instruction) return null;
  if (/抖音|口播/.test(instruction)) return "抖音";
  if (/小红书|笔记/.test(instruction)) return "小红书";
  if (/专业|严谨|医学/.test(instruction)) return "专业";
  return null;
}

function applyMappingPatch(
  data: NutritionData,
  painId: string,
  patch: Partial<PainSolutionMapping> & {
    targeted_scientific_evidence?: PainSolutionMapping["targeted_scientific_evidence"];
  }
): NutritionData {
  const mapping = data.pain_solution_mapping?.find((m) => m.pain_id === painId);
  if (!mapping) return data;

  const nextMappings = data.pain_solution_mapping!.map((m) => {
    if (m.pain_id !== painId) return m;
    return {
      ...m,
      ...patch,
      targeted_scientific_evidence: patch.targeted_scientific_evidence
        ? { ...m.targeted_scientific_evidence, ...patch.targeted_scientific_evidence }
        : m.targeted_scientific_evidence,
    };
  });

  const updated = nextMappings.find((m) => m.pain_id === painId)!;
  return syncMappingToSellingPoint({ ...data, pain_solution_mapping: nextMappings }, updated);
}

function syncMappingToSellingPoint(data: NutritionData, mapping: PainSolutionMapping): NutritionData {
  if (!mapping.related_selling_point_id) return data;
  return {
    ...data,
    selling_points: data.selling_points.map((sp) =>
      sp.id === mapping.related_selling_point_id
        ? {
            ...sp,
            desc: mapping.translated_selling_point,
            scientific_basis: mapping.targeted_scientific_evidence.summary.slice(0, 48),
          }
        : sp
    ),
  };
}

function complianceRewriteText(
  text: string,
  redlines: NutritionData["redline_claims"],
  rules: ComplianceRule[]
): string {
  let result = stripStandardDisclaimers(text);
  for (const rl of redlines) {
    if (result.includes(rl.text)) {
      result = result.split(rl.text).join("[已合规改写]");
    }
  }
  for (const rule of rules) {
    if (result.includes(rule.keyword)) {
      result = result.split(rule.keyword).join("[备案表述]");
    }
  }
  return result;
}

function findPainById(ctx: WorkflowContext, painId: string) {
  return getConfirmedPainPoints(ctx).find((p) => p.id === painId);
}

export function executeNutritionCopilotAction(
  ctx: WorkflowContext,
  action: NutritionCopilotActionId,
  payload: NutritionCopilotPayload = {}
): NutritionCopilotResult {
  const data = ctx.nutrition_data;
  if (!data) {
    throw new Error("请先生成营养知识卡片");
  }

  const painId = payload.refs?.find((r) => r.painId)?.painId ?? payload.painId;
  const primaryRef = payload.refs?.[0];

  if (!painId && action !== "adopt_to_sp") {
    throw new Error("请先在左侧点击一行痛点以聚焦");
  }

  const mapping = painId
    ? data.pain_solution_mapping?.find((m) => m.pain_id === painId)
    : undefined;
  if (!mapping && action !== "adopt_to_sp") {
    throw new Error("未找到对应痛点映射");
  }

  switch (action) {
    case "rewrite_copy": {
      const tone = detectTone(payload.instruction);
      const base =
        primaryRef?.field === "translated_selling_point"
          ? primaryRef.content
          : mapping!.translated_selling_point;
      let rewritten = base;
      if (tone && REWRITE_VARIANTS[tone]) {
        rewritten = REWRITE_VARIANTS[tone](base);
      } else if (payload.instruction?.trim()) {
        rewritten = `${base}（${payload.instruction.trim().slice(0, 32)}）`;
      } else {
        rewritten = `【优化版】${base}`;
      }
      const next = applyMappingPatch(data, painId!, { translated_selling_point: rewritten });
      return {
        message: primaryRef
          ? `已改写 ${primaryRef.label}${tone ? `（${tone}）` : ""}`
          : tone
            ? `已按「${tone}」语气改写场景话术`
            : "已改写场景话术，可在左侧表格查看",
        data: next,
      };
    }

    case "refetch_evidence": {
      if (primaryRef?.field.startsWith("evidence") && painId) {
        const pain = findPainById(ctx, painId);
        if (!pain) throw new Error("无法在 Agent 1 确认痛点中找到该行");
        const fresh = buildMappingForPain(pain, ctx.product_id);
        if (!fresh) throw new Error("该痛点暂无预置靶向模板");
        const scored = scorePainSolutionMapping(
          fresh,
          pain,
          getAgentDbProduct(ctx.product_id) ?? null
        ).mapping;
        const next = applyMappingPatch(data, painId, {
          query_ingredients: scored.query_ingredients,
          targeted_scientific_evidence: scored.targeted_scientific_evidence,
          translated_selling_point: scored.translated_selling_point,
          confidence_score: scored.confidence_score,
          confidence_label: scored.confidence_label,
        });
        return {
          message: `已重新检索 ${primaryRef.label}：${fresh.targeted_scientific_evidence.source_title}`,
          data: next,
        };
      }
      const pain = findPainById(ctx, painId!);
      if (!pain) throw new Error("无法在 Agent 1 确认痛点中找到该行");
      const fresh = buildMappingForPain(pain, ctx.product_id);
      if (!fresh) throw new Error("该痛点暂无预置靶向模板");
      const scored = scorePainSolutionMapping(
        fresh,
        pain,
        getAgentDbProduct(ctx.product_id) ?? null
      ).mapping;
      const next = applyMappingPatch(data, painId!, {
        query_ingredients: scored.query_ingredients,
        targeted_scientific_evidence: scored.targeted_scientific_evidence,
        translated_selling_point: scored.translated_selling_point,
        confidence_score: scored.confidence_score,
        confidence_label: scored.confidence_label,
      });
      return {
        message: `已重新检索依据：${fresh.targeted_scientific_evidence.source_title}`,
        data: next,
      };
    }

    case "compliance_rewrite": {
      const rules = getAgentDbLibrary().complianceRules as ComplianceRule[];
      const sourceText = primaryRef?.content ?? mapping!.translated_selling_point;
      const rewritten = complianceRewriteText(sourceText, data.redline_claims, rules);
      if (primaryRef?.field === "compliant_claim.text" && primaryRef.claimId) {
        return {
          message: `已合规化改写 ${primaryRef.label}`,
          data: {
            ...data,
            compliant_claims: data.compliant_claims.map((c) =>
              c.id === primaryRef.claimId ? { ...c, text: rewritten } : c
            ),
          },
        };
      }
      const next = applyMappingPatch(data, painId!, { translated_selling_point: rewritten });
      return {
        message: "已对照红线词库与合规规则完成改写，请重新运行门禁",
        data: next,
      };
    }

    case "adopt_to_sp": {
      if (!mapping) throw new Error("未找到对应痛点映射");
      if (!mapping.related_selling_point_id) {
        throw new Error("该行未关联卖点，无法采纳");
      }
      const headline = mapping.translated_selling_point.slice(0, 24);
      const next: NutritionData = {
        ...data,
        selling_points: data.selling_points.map((sp) =>
          sp.id === mapping.related_selling_point_id
            ? {
                ...sp,
                headline,
                desc: mapping.translated_selling_point,
                scientific_basis: mapping.targeted_scientific_evidence.summary.slice(0, 48),
              }
            : sp
        ),
      };
      return {
        message: `已采纳到卖点「${headline}…」`,
        data: next,
      };
    }

    default:
      throw new Error("未知助手指令");
  }
}
