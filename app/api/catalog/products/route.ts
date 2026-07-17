import {
  getProductCatalogCategories,
  listProductCatalog,
} from "@/lib/catalog/product-catalog";
import { resolveProductCatalog } from "@/lib/feishu/products-source";
import type { ProductStatus } from "@/lib/types";
import { NextResponse } from "next/server";

/** GET /api/catalog/products — 产品主数据（飞书同步优先 · 否则 agent-db） */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const status = (searchParams.get("status") ?? "all") as ProductStatus | "all";
  const category = searchParams.get("category") ?? undefined;
  const query = searchParams.get("q") ?? undefined;
  const pipelineReadyOnly = searchParams.get("pipeline_ready") === "1";

  const catalog = resolveProductCatalog({
    status,
    category,
    query,
    pipelineReadyOnly,
  });

  const categories =
    catalog.data_source === "feishu_bitable"
      ? Array.from(new Set(catalog.products.map((p) => p.category))).sort()
      : getProductCatalogCategories();

  return NextResponse.json({
    ...catalog,
    categories,
  });
}
