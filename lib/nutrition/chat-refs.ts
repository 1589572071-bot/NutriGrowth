import type { NutritionData } from "@/lib/types/nutrition";

/** nutri:pain_01/copy · claim/cc_01 · redline/list */
export type NutritionChatRefKey = string;

export interface NutritionChatRefTarget {
  ref: NutritionChatRefKey;
  label: string;
  component: string;
  field: string;
  painId?: string;
  claimId?: string;
  content: string;
  selectedSnippet?: string;
}

const REF_LINK_RE = /\[([^\]]+)\]\(nutri:([^)]+)\)/g;

export function formatNutritionChatRefLink(target: Pick<NutritionChatRefTarget, "ref" | "label">): string {
  return `[${target.label}](nutri:${target.ref})`;
}

export function parseNutritionChatInput(
  input: string,
  data: NutritionData
): { instruction: string; refs: NutritionChatRefTarget[] } {
  const refs: NutritionChatRefTarget[] = [];
  let instruction = input;
  const re = new RegExp(REF_LINK_RE.source, "g");
  let match: RegExpExecArray | null;

  while ((match = re.exec(input)) !== null) {
    const refKey = match[2];
    const resolved = resolveNutritionChatRef(refKey, data);
    if (resolved) refs.push(resolved);
    instruction = instruction.replace(match[0], "").trim();
  }

  instruction = instruction.replace(/\s{2,}/g, " ").trim();
  return { instruction, refs };
}

export function resolveNutritionChatRef(
  refKey: NutritionChatRefKey,
  data: NutritionData,
  selectedSnippet?: string
): NutritionChatRefTarget | null {
  const [kind, id, field] = refKey.split("/");

  if (kind === "pain" && id) {
    const mapping = data.pain_solution_mapping?.find((m) => m.pain_id === id);
    if (!mapping) return null;

    const rowIndex =
      (data.pain_solution_mapping?.findIndex((m) => m.pain_id === id) ?? -1) + 1;

    if (field === "pain_text") {
      return {
        ref: refKey,
        label: `痛点·第${rowIndex}行`,
        component: "痛点—依据映射 / 痛点",
        field: "pain_text",
        painId: id,
        content: mapping.pain_text,
        selectedSnippet,
      };
    }
    if (field === "copy") {
      return {
        ref: refKey,
        label: `场景话术·第${rowIndex}行`,
        component: "痛点—依据映射 / 场景话术",
        field: "translated_selling_point",
        painId: id,
        content: mapping.translated_selling_point,
        selectedSnippet,
      };
    }
    if (field === "evidence_title") {
      return {
        ref: refKey,
        label: `依据标题·第${rowIndex}行`,
        component: "痛点—依据映射 / 科学依据",
        field: "evidence.source_title",
        painId: id,
        content: mapping.targeted_scientific_evidence.source_title,
        selectedSnippet,
      };
    }
    if (field === "evidence_summary") {
      return {
        ref: refKey,
        label: `依据摘要·第${rowIndex}行`,
        component: "痛点—依据映射 / 科学依据",
        field: "evidence.summary",
        painId: id,
        content: mapping.targeted_scientific_evidence.summary,
        selectedSnippet,
      };
    }
  }

  if (kind === "claim" && id) {
    const claim = data.compliant_claims.find((c) => c.id === id);
    if (!claim) return null;
    return {
      ref: refKey,
      label: `备案允许·${claim.text.slice(0, 8)}`,
      component: "备案允许",
      field: "compliant_claim.text",
      claimId: id,
      content: claim.text,
      selectedSnippet,
    };
  }

  if (kind === "redline" && id === "list") {
    const content = data.redline_claims.map((r) => r.text).join("\n");
    return {
      ref: refKey,
      label: "严禁表述",
      component: "严禁表述",
      field: "redline_claims",
      content,
      selectedSnippet,
    };
  }

  return null;
}

export function inferActionFromRefs(
  instruction: string,
  refs: NutritionChatRefTarget[]
): "rewrite_copy" | "refetch_evidence" | "compliance_rewrite" | "adopt_to_sp" {
  const text = `${instruction} ${refs.map((r) => r.field).join(" ")}`;
  if (/重找|检索|依据|证据/.test(text) || refs.some((r) => r.field.startsWith("evidence"))) {
    return "refetch_evidence";
  }
  if (/合规|红线|禁用/.test(text) || refs.some((r) => r.field.includes("redline"))) {
    return "compliance_rewrite";
  }
  if (/采纳|卖点/.test(text)) return "adopt_to_sp";
  return "rewrite_copy";
}

export function primaryPainIdFromRefs(refs: NutritionChatRefTarget[]): string | undefined {
  return refs.find((r) => r.painId)?.painId;
}
