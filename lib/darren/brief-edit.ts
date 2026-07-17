import type { WorkflowContext } from "@/lib/types";

export const DEFAULT_BRIEF_LEGAL_NOTICE =
  "保健食品不是药物，不能代替药物治疗疾病";

export function linesToBriefItems(text: string): string[] {
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function briefItemsToLines(items: string[] | undefined): string {
  return (items ?? []).join("\n");
}

export function resolveBriefLegalNotice(ctx: WorkflowContext): string {
  return ctx.brief_legal_notice ?? DEFAULT_BRIEF_LEGAL_NOTICE;
}
