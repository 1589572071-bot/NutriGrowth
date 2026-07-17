import type { BitableRecord } from "@/lib/feishu/client";
import {
  parseBooleanField,
  parseIngredients,
  parseProductStatus,
  parseStringField,
  parseStringListField,
} from "@/lib/feishu/field-utils";
import type { Product } from "@/lib/types";

export function mapBitableRecordToProduct(record: BitableRecord): Product | null {
  const { fields, record_id } = record;
  const productId = parseStringField(fields, "product_id");
  const productName = parseStringField(fields, "product_name");

  if (!productId && !productName) return null;

  const statusRaw = parseStringField(fields, "status");

  return {
    product_id: productId || `feishu-${record_id}`,
    sku_code: parseStringField(fields, "sku_code") || productId || record_id.slice(0, 8),
    product_name: productName || productId,
    brand: parseStringField(fields, "brand") || "—",
    category: parseStringField(fields, "category") || "未分类",
    product_type: parseStringField(fields, "product_type") || "—",
    status: parseProductStatus(statusRaw || "active"),
    agent_pipeline_ready: parseBooleanField(fields, "agent_pipeline_ready", false),
    list_price: parseStringField(fields, "list_price") || undefined,
    updated_at: parseStringField(fields, "updated_at") || new Date().toISOString(),
    ingredients: parseIngredients(fields),
    allowed_claims: parseStringListField(fields, "allowed_claims"),
    forbidden_claims: parseStringListField(fields, "forbidden_claims"),
    mandatory_labels: parseStringListField(fields, "mandatory_labels"),
    target_audience_tags: parseStringListField(fields, "target_audience_tags"),
    scenes: parseStringListField(fields, "scenes"),
    description: parseStringField(fields, "description"),
  };
}

export function mapBitableRecordsToProducts(records: BitableRecord[]): Product[] {
  return records
    .map(mapBitableRecordToProduct)
    .filter((p): p is Product => p !== null);
}
