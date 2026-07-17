import type { BitableRecord } from "@/lib/feishu/client";
import { parseStringField } from "@/lib/feishu/field-utils";
import type { UserResearchRecord } from "@/lib/types/user-research";

function parseStatus(raw: string): UserResearchRecord["status"] {
  const s = raw.toLowerCase();
  if (["incorporated", "已纳入", "已处理", "done"].some((k) => s.includes(k))) {
    return "incorporated";
  }
  return "pending";
}

export function mapBitableRecordToUserResearch(record: BitableRecord): UserResearchRecord | null {
  const productId = parseStringField(record.fields, "research_product_id");
  const quote = parseStringField(record.fields, "verbatim_quote");
  const pain = parseStringField(record.fields, "pain_summary");

  if (!productId || (!quote && !pain)) return null;

  const researchId =
    parseStringField(record.fields, "research_id") || `feishu-${record.record_id}`;

  return {
    research_id: researchId,
    product_id: productId,
    research_date: parseStringField(record.fields, "research_date") || new Date().toISOString().slice(0, 10),
    city: parseStringField(record.fields, "city") || "—",
    channel: parseStringField(record.fields, "channel") || "—",
    audience_desc: parseStringField(record.fields, "audience_desc") || "",
    verbatim_quote: quote,
    pain_summary: pain,
    scenario: parseStringField(record.fields, "scenario") || "",
    submitted_by: parseStringField(record.fields, "submitted_by") || "—",
    status: parseStatus(parseStringField(record.fields, "research_status") || "pending"),
    source_record_id: record.record_id,
    synced_at: new Date().toISOString(),
  };
}

export function mapBitableRecordsToUserResearch(records: BitableRecord[]): UserResearchRecord[] {
  return records
    .map(mapBitableRecordToUserResearch)
    .filter((r): r is UserResearchRecord => r !== null);
}

export function userResearchToFeishuFields(
  input: Omit<UserResearchRecord, "source_record_id" | "synced_at">
): Record<string, string> {
  return {
    调研ID: input.research_id,
    产品ID: input.product_id,
    调研日期: input.research_date,
    调研城市: input.city,
    调研渠道: input.channel,
    人群描述: input.audience_desc,
    原话摘录: input.verbatim_quote,
    痛点摘要: input.pain_summary,
    使用场景: input.scenario,
    录入人: input.submitted_by,
    状态: input.status === "incorporated" ? "已纳入" : "待处理",
  };
}

export const USER_RESEARCH_FIELD_NAMES = [
  "调研ID",
  "产品ID",
  "调研日期",
  "调研城市",
  "调研渠道",
  "人群描述",
  "原话摘录",
  "痛点摘要",
  "使用场景",
  "录入人",
  "状态",
] as const;
