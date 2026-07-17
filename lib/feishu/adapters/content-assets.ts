import type { BitableRecord } from "@/lib/feishu/client";
import { parseStringField, parseStringListField } from "@/lib/feishu/field-utils";
import type { ContentAsset } from "@/lib/types/library";
import type { DouyinScene } from "@/lib/types/content";

function parseScenesJson(raw: string): DouyinScene[] | undefined {
  if (!raw.trim()) return undefined;
  try {
    const parsed = JSON.parse(raw) as DouyinScene[];
    return Array.isArray(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export function mapBitableRecordToContentAsset(record: BitableRecord): ContentAsset | null {
  const id = parseStringField(record.fields, "asset_id");
  const title = parseStringField(record.fields, "asset_title");
  const productId = parseStringField(record.fields, "asset_product_id");
  if (!id || !title || !productId) return null;

  const platformRaw = parseStringField(record.fields, "asset_platform").toLowerCase();
  const platform =
    platformRaw.includes("xiaohongshu") || platformRaw.includes("小红书")
      ? "xiaohongshu"
      : platformRaw.includes("live") || platformRaw.includes("直播")
        ? "live"
        : "douyin";

  const scenesRaw = parseStringField(record.fields, "asset_scenes_json");
  const conversionRaw = parseStringField(record.fields, "asset_conversion_rate");

  return {
    id,
    title,
    platform,
    tags: parseStringListField(record.fields, "asset_tags"),
    script_summary: parseStringField(record.fields, "asset_summary") || "",
    scenes: parseScenesJson(scenesRaw),
    duration_seconds: Number(parseStringField(record.fields, "asset_duration")) || undefined,
    hook_style: parseStringField(record.fields, "asset_hook_style") || undefined,
    darren_style: parseStringField(record.fields, "asset_darren_style") || undefined,
    conversion_rate: conversionRaw ? Number(conversionRaw) : undefined,
    source_brief_id: parseStringField(record.fields, "asset_brief_id") || undefined,
    product_id: productId,
    created_at: parseStringField(record.fields, "asset_created_at") || new Date().toISOString(),
  };
}

export function mapBitableRecordsToContentAssets(records: BitableRecord[]): ContentAsset[] {
  return records
    .map(mapBitableRecordToContentAsset)
    .filter((a): a is ContentAsset => a !== null);
}

export function contentAssetToFeishuFields(asset: ContentAsset): Record<string, string> {
  return {
    资产ID: asset.id,
    产品ID: asset.product_id,
    平台: asset.platform === "douyin" ? "抖音" : asset.platform === "xiaohongshu" ? "小红书" : "直播",
    标题: asset.title,
    钩子风格: String(asset.hook_style ?? ""),
    演绎风格: String(asset.darren_style ?? ""),
    时长秒: asset.duration_seconds != null ? String(asset.duration_seconds) : "",
    转化率: asset.conversion_rate != null ? String(asset.conversion_rate) : "",
    脚本摘要: asset.script_summary,
    分镜JSON: asset.scenes?.length ? JSON.stringify(asset.scenes, null, 2) : "",
    标签: asset.tags.join("\n"),
    BriefID: asset.source_brief_id ?? "",
    创建时间: asset.created_at,
  };
}

export const CONTENT_ASSET_FIELD_NAMES = [
  "资产ID",
  "产品ID",
  "平台",
  "标题",
  "钩子风格",
  "演绎风格",
  "时长秒",
  "转化率",
  "脚本摘要",
  "分镜JSON",
  "标签",
  "BriefID",
  "创建时间",
] as const;
