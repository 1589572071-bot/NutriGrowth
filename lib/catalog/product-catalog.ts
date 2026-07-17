import { getAgentDbProducts } from "@/lib/agent-db";
import type { Product, ProductStatus } from "@/lib/types";

/** 列表行 · 产品主数据表视图 */
export interface ProductCatalogRow extends Product {
  ingredient_count: number;
  allowed_claims_count: number;
  forbidden_claims_count: number;
}

export interface ProductCatalogResponse {
  table: "library.products";
  source: "mock/agent-db/library/products.json" | "feishu_bitable";
  total: number;
  products: ProductCatalogRow[];
}

export { getProductStatusLabel } from "@/lib/catalog/product-labels";

function toCatalogRow(product: Product): ProductCatalogRow {
  return {
    ...product,
    ingredient_count: product.ingredients.length,
    allowed_claims_count: product.allowed_claims.length,
    forbidden_claims_count: product.forbidden_claims.length,
  };
}

/** 从 agent-db 读取产品主数据表（选品 / Prompt 统一入口） */
export function listProductCatalog(options?: {
  status?: ProductStatus | "all";
  category?: string;
  query?: string;
  pipelineReadyOnly?: boolean;
}): ProductCatalogResponse {
  const { status = "all", category, query, pipelineReadyOnly } = options ?? {};
  const q = query?.trim().toLowerCase() ?? "";

  let products = getAgentDbProducts().map(toCatalogRow);

  if (status !== "all") {
    products = products.filter((p) => p.status === status);
  }
  if (category && category !== "全部") {
    products = products.filter((p) => p.category === category);
  }
  if (pipelineReadyOnly) {
    products = products.filter((p) => p.agent_pipeline_ready);
  }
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
    source: "mock/agent-db/library/products.json",
    total: products.length,
    products,
  };
}

export function getProductCatalogCategories(): string[] {
  const set = new Set(getAgentDbProducts().map((p) => p.category));
  return Array.from(set).sort();
}
