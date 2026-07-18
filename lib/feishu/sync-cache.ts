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

/**
 * 缓存挂到 globalThis：Next.js 中不同 API 路由各自打包，模块级 `let`
 * 不会跨路由共享。放到进程级 global 才能让 sync / status / catalog 读到同一份。
 */
const CACHE_KEY = Symbol.for("nutrigrowth.feishu.syncCache");

type GlobalWithCache = typeof globalThis & {
  [CACHE_KEY]?: FeishuSyncSnapshot;
};

const globalWithCache = globalThis as GlobalWithCache;

if (!globalWithCache[CACHE_KEY]) {
  globalWithCache[CACHE_KEY] = emptySnapshot();
}

function getCache(): FeishuSyncSnapshot {
  if (!globalWithCache[CACHE_KEY]) {
    globalWithCache[CACHE_KEY] = emptySnapshot();
  }
  return globalWithCache[CACHE_KEY]!;
}

export function getFeishuSyncSnapshot(): FeishuSyncSnapshot {
  return getCache();
}

export function hasFeishuProducts(): boolean {
  return getCache().products.length > 0;
}

export function updateFeishuSyncSnapshot(patch: Partial<FeishuSyncSnapshot>): FeishuSyncSnapshot {
  const current = getCache();
  const next: FeishuSyncSnapshot = {
    ...current,
    ...patch,
    synced_at: patch.synced_at ?? current.synced_at ?? new Date().toISOString(),
  };
  globalWithCache[CACHE_KEY] = next;
  return next;
}

export function clearFeishuSyncSnapshot(): void {
  globalWithCache[CACHE_KEY] = emptySnapshot();
}
