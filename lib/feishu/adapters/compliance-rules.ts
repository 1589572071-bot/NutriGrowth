import type { BitableRecord } from "@/lib/feishu/client";
import { parseStringField } from "@/lib/feishu/field-utils";
import type { ComplianceRule } from "@/lib/types/library";

const LEVELS = new Set(["high", "medium", "low"]);
const CATEGORIES = new Set(["医疗化", "绝对化", "功效越界", "强制标注"]);

export function mapBitableRecordToComplianceRule(record: BitableRecord): ComplianceRule | null {
  const keyword = parseStringField(record.fields, "keyword");
  if (!keyword) return null;

  const levelRaw = parseStringField(record.fields, "level").toLowerCase();
  const level = LEVELS.has(levelRaw) ? (levelRaw as ComplianceRule["level"]) : "high";

  const categoryRaw = parseStringField(record.fields, "category");
  const category = CATEGORIES.has(categoryRaw)
    ? (categoryRaw as ComplianceRule["category"])
    : "功效越界";

  return {
    id: parseStringField(record.fields, "id") || `feishu-${record.record_id}`,
    keyword,
    level,
    category,
    suggestion: parseStringField(record.fields, "suggestion") || "请按合规词库修改表述",
  };
}

export function mapBitableRecordsToComplianceRules(records: BitableRecord[]): ComplianceRule[] {
  return records
    .map(mapBitableRecordToComplianceRule)
    .filter((r): r is ComplianceRule => r !== null);
}
