import { mapBitableRecordsToUserResearch } from "@/lib/feishu/adapters/user-research";
import { mapBitableRecordsToComplianceRules } from "@/lib/feishu/adapters/compliance-rules";
import { mapBitableRecordsToProducts } from "@/lib/feishu/adapters/products";
import { mapBitableRecordsToRagChunks } from "@/lib/feishu/adapters/rag-chunks";
import { listBitableRecords } from "@/lib/feishu/client";
import { assertFeishuConfigured } from "@/lib/feishu/config";
import {
  getFeishuSyncSnapshot,
  updateFeishuSyncSnapshot,
  type FeishuSyncTable,
} from "@/lib/feishu/sync-cache";

export type { FeishuSyncTable } from "@/lib/feishu/sync-cache";

export interface FeishuSyncResult {
  synced_at: string;
  tables: Partial<
    Record<
      FeishuSyncTable,
      {
        count: number;
        ok: boolean;
        error?: string;
      }
    >
  >;
  snapshot: ReturnType<typeof getFeishuSyncSnapshot>;
}

async function syncTable(table: FeishuSyncTable): Promise<{ count: number }> {
  const cfg = assertFeishuConfigured();
  const snapshot = getFeishuSyncSnapshot();

  switch (table) {
    case "products": {
      const tableId = cfg.tables.products;
      if (!tableId) throw new Error("未配置 FEISHU_TABLE_PRODUCTS");
      const records = await listBitableRecords(tableId);
      const products = mapBitableRecordsToProducts(records);
      updateFeishuSyncSnapshot({ products });
      return { count: products.length };
    }
    case "compliance_rules": {
      const tableId = cfg.tables.compliance_rules;
      if (!tableId) throw new Error("未配置 FEISHU_TABLE_COMPLIANCE_RULES");
      const records = await listBitableRecords(tableId);
      const compliance_rules = mapBitableRecordsToComplianceRules(records);
      updateFeishuSyncSnapshot({ compliance_rules });
      return { count: compliance_rules.length };
    }
    case "rag_chunks": {
      const tableId = cfg.tables.rag_chunks;
      if (!tableId) throw new Error("未配置 FEISHU_TABLE_RAG_CHUNKS");
      const records = await listBitableRecords(tableId);
      const rag_chunks = mapBitableRecordsToRagChunks(records);
      updateFeishuSyncSnapshot({ rag_chunks });
      return { count: rag_chunks.length };
    }
    case "user_research": {
      const tableId = cfg.tables.user_research;
      if (!tableId) throw new Error("未配置 FEISHU_TABLE_USER_RESEARCH");
      const records = await listBitableRecords(tableId);
      const user_research = mapBitableRecordsToUserResearch(records);
      updateFeishuSyncSnapshot({ user_research });
      return { count: user_research.length };
    }
    default:
      throw new Error(`未知表: ${table}`);
  }
}

export async function syncFeishuTables(
  tables: FeishuSyncTable[] = [
    "products",
    "compliance_rules",
    "rag_chunks",
    "user_research",
  ]
): Promise<FeishuSyncResult> {
  assertFeishuConfigured();

  const result: FeishuSyncResult = {
    synced_at: new Date().toISOString(),
    tables: {},
    snapshot: getFeishuSyncSnapshot(),
  };

  const errors: Partial<Record<FeishuSyncTable, string>> = {};

  for (const table of tables) {
    try {
      const { count } = await syncTable(table);
      result.tables[table] = { count, ok: true };
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      errors[table] = message;
      result.tables[table] = { count: 0, ok: false, error: message };
    }
  }

  updateFeishuSyncSnapshot({ synced_at: result.synced_at, errors });
  result.snapshot = getFeishuSyncSnapshot();
  return result;
}
