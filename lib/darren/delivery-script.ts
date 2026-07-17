import { contentPlatformLabel } from "@/lib/content/utils";
import type { ContentPlatformKey } from "@/lib/types/content";
import type { GeneratedScripts } from "@/lib/types";
import type { KolDeliveries, KolDeliverySlot } from "@/lib/types/darren";

export function buildCreatorDeliveryScript(
  scripts: GeneratedScripts | null,
  platform: ContentPlatformKey
): { text: string; platform: string } | null {
  if (!scripts) return null;
  const label = contentPlatformLabel(platform);

  if (platform === "douyin" && scripts.douyin_script?.scenes?.length) {
    const body = scripts.douyin_script.scenes
      .map((s) => `[${s.time}] ${s.visual}\n口播：${s.copy}`)
      .join("\n\n");
    return { text: `【${label} · 拍摄脚本】\n\n${body}`, platform: label };
  }

  if (platform === "xiaohongshu" && scripts.xiaohongshu_copy?.trim()) {
    return {
      text: `【${label} · 笔记文案】\n\n${scripts.xiaohongshu_copy.trim()}`,
      platform: label,
    };
  }

  if (platform === "live" && scripts.live_script?.segments?.length) {
    const body = scripts.live_script.segments
      .map((s) => `[${s.time}] ${s.content}${s.interaction ? `\n互动：${s.interaction}` : ""}`)
      .join("\n\n");
    return { text: `【${label} · 直播脚本】\n\n${body}`, platform: label };
  }

  return null;
}

/** 审核展示：剧本统一走 shooting_script；兼容旧版 xiaohongshu_copy 独立槽位 */
export function resolveScriptDeliverySlot(
  deliveries: KolDeliveries,
  fallbackPlatform = "抖音"
): KolDeliverySlot & { platformLabel: string } {
  const script = deliveries.shooting_script;
  if (script.text.trim()) {
    return {
      ...script,
      platformLabel: resolveScriptPlatformLabel(script, fallbackPlatform),
    };
  }

  const legacyXhs = deliveries.xiaohongshu_copy;
  if (legacyXhs.text.trim()) {
    const text = legacyXhs.text.startsWith("【")
      ? legacyXhs.text
      : `【小红书 · 笔记文案】\n\n${legacyXhs.text.trim()}`;
    return {
      ...legacyXhs,
      text,
      platformLabel: "小红书",
    };
  }

  return { ...script, platformLabel: fallbackPlatform };
}

export function resolveScriptPlatformLabel(
  slot: KolDeliverySlot,
  fallback = "抖音"
): string {
  if (slot.platform?.trim()) return slot.platform;
  const header = slot.text.match(/^【(.+?) ·/);
  if (header?.[1]) return header[1];
  return fallback;
}
