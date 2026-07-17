import type { VideoShootBriefing } from "@/lib/types/collaboration";

export function buildDefaultVideoBriefing(
  platform: string,
  sceneCount = 5
): VideoShootBriefing {
  const isXhs = platform.includes("小红书");
  const shots = Array.from({ length: Math.min(sceneCount, 6) }, (_, i) => ({
    scene_index: i + 1,
    shot_type: i === 0 ? "特写 · 痛点钩子" : i === sceneCount - 1 ? "产品特写 + CTA" : "中景 · 口播",
    duration_hint: i === 0 ? "3s" : "5-8s",
    note:
      i === 0
        ? "前 3 秒必须出现核心痛点或反差画面"
        : i === sceneCount - 1
          ? "口播合规底条 + 产品包装清晰"
          : "保持口播与花字一致，避免超范围功效表述",
  }));

  return {
    aspect_ratio: isXhs ? "3:4 / 1:1 封面" : "9:16 竖屏",
    target_duration_sec: isXhs ? 0 : 45,
    hook_window: "0-3s",
    recommended_format: isXhs ? "图文笔记 + 15s 视频切片" : "真人口播 + 场景切换",
    benchmark: {
      label: isXhs ? "母婴品类笔记对标" : "母婴品类短视频对标",
      completion_rate: isXhs ? "38%" : "42%",
      avg_watch_sec: isXhs ? 12 : 18,
      like_rate: "4.2%",
      share_rate: "1.1%",
      sample_count: 128,
    },
    scene_shots: shots,
    delivery_checklist: [],
  };
}
