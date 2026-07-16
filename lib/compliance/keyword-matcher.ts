import { MockLibraryService } from "@/lib/services/mock-library-service";
import type { ComplianceRule } from "@/lib/types/library";

let cachedRules: ComplianceRule[] | null = null;

export async function getComplianceRules(): Promise<ComplianceRule[]> {
  if (typeof window === "undefined") {
    const svc = new MockLibraryService();
    return svc.listComplianceRules();
  }
  if (!cachedRules) {
    const svc = new MockLibraryService();
    cachedRules = await svc.listComplianceRules();
  }
  return cachedRules;
}

export function invalidateComplianceRulesCache() {
  cachedRules = null;
}

/** 法定合规标注，审核时应排除，避免「治疗」等词误报 */
const STANDARD_DISCLAIMERS = [
  "保健食品不是药物，不能代替药物治疗疾病。",
  "保健食品不是药物，不能代替药物治疗疾病",
];

export function stripStandardDisclaimers(text: string): string {
  let out = text;
  for (const disclaimer of STANDARD_DISCLAIMERS) {
    out = out.split(disclaimer).join("");
  }
  return out;
}

export async function hasViolationKeywords(text: string): Promise<boolean> {
  const rules = await getComplianceRules();
  const sanitized = stripStandardDisclaimers(text);
  return rules.some((r) => sanitized.includes(r.keyword));
}

export async function matchViolationRules(text: string): Promise<ComplianceRule[]> {
  const rules = await getComplianceRules();
  const sanitized = stripStandardDisclaimers(text);
  return rules.filter((r) => sanitized.includes(r.keyword));
}
