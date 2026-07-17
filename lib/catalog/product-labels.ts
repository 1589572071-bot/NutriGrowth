import type { ProductStatus } from "@/lib/types";

const STATUS_LABEL: Record<ProductStatus, string> = {
  active: "在售",
  draft: "草稿",
  archived: "已下架",
};

export function getProductStatusLabel(status: ProductStatus): string {
  return STATUS_LABEL[status] ?? status;
}
