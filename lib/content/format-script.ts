import { normalizeDouyinScene } from "@/lib/content/utils";
import type { ContentData } from "@/lib/types/content";
import type { DouyinScene } from "@/lib/types/content";
import type { ContentAsset } from "@/lib/types/library";

/** 单镜 · 运营可读分镜块（与 Prompt / 导出一致） */
export function formatDouyinSceneBlock(scene: DouyinScene, index?: number): string {
  const s = normalizeDouyinScene(scene);
  const n = index ?? s.scene_id;
  const voice =
    [s.voice_type, s.voice_character ? `（${s.voice_character}）` : ""]
      .filter(Boolean)
      .join("") || "无";

  return [
    `镜头${n}（${s.time_range}）：`,
    `· 镜头语言：${s.camera || "—"}`,
    `· 叙事内容：${s.narrative || "—"}`,
    `· 场景描述：${s.scene_setting || "—"}`,
    `· 声音：${voice}`,
    `· 旁白/台词：${s.dialogue || "无"}`,
    `· 音效：${s.sfx || "无"}`,
    `· 花字：${s.on_screen_text || "无"}`,
  ].join("\n");
}

export function formatDouyinScenesScript(scenes: DouyinScene[], title?: string): string {
  const header = title ? `# ${title}\n\n` : "";
  return header + scenes.map((sc, i) => formatDouyinSceneBlock(sc, i + 1)).join("\n\n");
}

/** content_seed · 取当前平台推荐版本的分镜模板 */
export function formatContentSeedShotTemplate(
  seed: ContentData,
  platform = seed.platform
): string {
  const versions = seed.versions.filter((v) => v.platform === platform);
  const pick =
    versions.find((v) => v.is_recommended) ??
    versions.sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0))[0];

  if (!pick || !("scenes" in pick.content)) {
    return "（当前平台无抖音分镜模板，请按 DouyinScene 字段自行构造 scenes[]）";
  }

  const content = pick.content;
  const lines = [
    `模板来源：${pick.version_name}（${pick.version_id}）`,
    `钩子风格：${pick.tags.hook_style ?? "—"} · 模板：${pick.tags.template_source ?? "—"}`,
    `总时长：${content.duration_seconds}s`,
    "",
    "【分镜结构参考 · 生成时必须同字段输出 JSON】",
    formatDouyinScenesScript(content.scenes, content.title),
  ];
  return lines.join("\n");
}

/** content_assets · 爆款库完整分镜预览（Top N） */
export function formatContentAssetsScriptPreview(
  assets: ContentAsset[],
  options?: { platform?: ContentAsset["platform"]; limit?: number }
): string {
  const { platform, limit = 3 } = options ?? {};
  let pool = assets.filter((a) => a.scenes?.length);
  if (platform) pool = pool.filter((a) => a.platform === platform);
  pool = pool.sort((a, b) => (b.conversion_rate ?? 0) - (a.conversion_rate ?? 0)).slice(0, limit);

  if (pool.length === 0) {
    return "（暂无带完整分镜的爆款素材，仅 script_summary 可参考）";
  }

  return pool
    .map((a) => {
      const header = [
        `## ${a.title}`,
        `平台：${a.platform} · 转化率：${a.conversion_rate ?? "—"}% · 钩子：${a.hook_style ?? "—"}`,
        a.script_summary,
        "",
        formatDouyinScenesScript(a.scenes!, a.title),
      ].join("\n");
      return header;
    })
    .join("\n\n---\n\n");
}
