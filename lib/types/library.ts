import type { RiskItem } from "@/lib/types";
import type { DouyinScene } from "@/lib/types/content";
import type { ContentStyleKey, HookStyle } from "@/lib/types/content";

export type ComplianceCategory =
  | "医疗化"
  | "绝对化"
  | "功效越界"
  | "强制标注";

export type LibraryTab =
  | "products"
  | "user-research"
  | "compliance-rules"
  | "content-assets"
  | "violation-cases";

export interface ComplianceRule {
  id: string;
  keyword: string;
  level: "high" | "medium" | "low";
  category: ComplianceCategory;
  suggestion: string;
}

export interface ContentAsset {
  id: string;
  title: string;
  platform: "xiaohongshu" | "douyin" | "live";
  tags: string[];
  script_summary: string;
  /** 完整分镜（抖音 · 与 DouyinScene 同形） */
  scenes?: DouyinScene[];
  duration_seconds?: number;
  hook_style?: HookStyle | string;
  darren_style?: ContentStyleKey | string;
  conversion_rate?: number;
  source_brief_id?: string;
  product_id: string;
  created_at: string;
}

export interface ViolationCase {
  id: string;
  title: string;
  product_id: string;
  original_text: string;
  risk_items: RiskItem[];
  compliant_version: string;
  lesson: string;
}

export const LIBRARY_TABS: Array<{ id: LibraryTab; label: string }> = [
  { id: "products", label: "产品库" },
  { id: "user-research", label: "用户调研" },
  { id: "compliance-rules", label: "合规词库" },
  { id: "content-assets", label: "内容创意库" },
  { id: "violation-cases", label: "违规案例库" },
];
