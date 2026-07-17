import type { BitableRecord } from "@/lib/feishu/client";
import { parseRagAgent, parseStringField, parseStringListField } from "@/lib/feishu/field-utils";

export type FeishuRagAgentScope = "insight" | "nutrition" | "content" | "all";

export interface FeishuRagChunk {
  chunk_id: string;
  product_id: string;
  agent: FeishuRagAgentScope;
  title: string;
  content: string;
  tags: string[];
  source_record_id: string;
  synced_at: string;
}

export function mapBitableRecordToRagChunk(record: BitableRecord): FeishuRagChunk | null {
  const content = parseStringField(record.fields, "rag_content");
  if (!content) return null;

  const productId = parseStringField(record.fields, "product_id") || "*";
  const agentRaw = parseStringField(record.fields, "rag_agent");

  return {
    chunk_id: `feishu-${record.record_id}`,
    product_id: productId,
    agent: parseRagAgent(agentRaw || "insight"),
    title: parseStringField(record.fields, "rag_title") || content.slice(0, 40),
    content,
    tags: parseStringListField(record.fields, "rag_tags"),
    source_record_id: record.record_id,
    synced_at: new Date().toISOString(),
  };
}

export function mapBitableRecordsToRagChunks(records: BitableRecord[]): FeishuRagChunk[] {
  return records
    .map(mapBitableRecordToRagChunk)
    .filter((c): c is FeishuRagChunk => c !== null);
}
