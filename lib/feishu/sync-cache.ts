import type { FeishuRagChunk } from "@/lib/feishu/adapters/rag-chunks";
import type { Product } from "@/lib/types";
import type { ComplianceRule } from "@/lib/types/library";
import type { UserResearchRecord } from "@/lib/types/user-research";

export type FeishuSyncTable =
  | "products"
  | "compliance_rules"
  | "rag_chunks"
  | "user_research";

export interface FeishuSyncSnapshot {
  synced_at: string | null;
  source: "feishu_bitable";
  products: Product[];
  compliance_rules: ComplianceRule[];
  rag_chunks: FeishuRagChunk[];
  user_research: UserResearchRecord[];
  errors: Partial<Record<FeishuSyncTable, string>>;
}

const emptySnapshot = (): FeishuSyncSnapshot => ({
  synced_at: null,
  source: "feishu_bitable",
  products: [],
  compliance_rules: [],
  rag_chunks: [],
  user_research: [],
  errors: {},
});

let cache: FeishuSyncSnapshot = emptySnapshot();

export function getFeishuSyncSnapshot(): FeishuSyncSnapshot {
  return cache;
}

export function hasFeishuProducts(): boolean {
  return cache.products.length > 0;
}

export function updateFeishuSyncSnapshot(patch: Partial<FeishuSyncSnapshot>): FeishuSyncSnapshot {
  cache = {
    ...cache,
    ...patch,
    synced_at: patch.synced_at ?? cache.synced_at ?? new Date().toISOString(),
  };
  return cache;
}

export function clearFeishuSyncSnapshot(): void {
  cache = emptySnapshot();
}
