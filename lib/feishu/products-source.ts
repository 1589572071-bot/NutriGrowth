import { getFeishuConfig } from "@/lib/feishu/config";
import { hasFeishuProducts, getFeishuSyncSnapshot } from "@/lib/feishu/sync-cache";
import { listProductCatalog, type ProductCatalogResponse } from "@/lib/catalog/product-catalog";
import type { Product } from "@/lib/types";

/** 产品 catalog：优先飞书同步缓存，否则 agent-db Mock */
export function resolveProductCatalog(options?: Parameters<typeof listProductCatalog>[0]): ProductCatalogResponse & {
  data_source: "feishu_bitable" | "mock/agent-db";
  synced_at: string | null;
} {
  const cfg = getFeishuConfig();
  const snapshot = getFeishuSyncSnapshot();

  if (cfg.useAsPrimary && hasFeishuProducts()) {
    let products = snapshot.products.map((p) => ({
      ...p,
      ingredient_count: p.ingredients.length,
      allowed_claims_count: p.allowed_claims.length,
      forbidden_claims_count: p.forbidden_claims.length,
    }));

    const status = options?.status ?? "all";
    const category = options?.category;
    const q = options?.query?.trim().toLowerCase() ?? "";
    const pipelineReadyOnly = options?.pipelineReadyOnly;

    if (status !== "all") products = products.filter((p) => p.status === status);
    if (category && category !== "全部") products = products.filter((p) => p.category === category);
    if (pipelineReadyOnly) products = products.filter((p) => p.agent_pipeline_ready);
    if (q) {
      products = products.filter(
        (p) =>
          p.product_name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.sku_code.toLowerCase().includes(q) ||
          p.product_id.toLowerCase().includes(q)
      );
    }

    return {
      table: "library.products",
      source: "feishu_bitable",
      total: products.length,
      products,
      data_source: "feishu_bitable",
      synced_at: snapshot.synced_at,
    };
  }

  const mock = listProductCatalog(options);
  return {
    ...mock,
    data_source: "mock/agent-db",
    synced_at: null,
  };
}

export function resolveProductsForAgent(): Product[] {
  const cfg = getFeishuConfig();
  if (cfg.useAsPrimary && hasFeishuProducts()) {
    return getFeishuSyncSnapshot().products;
  }
  return listProductCatalog().products;
}
