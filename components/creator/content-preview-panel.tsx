"use client";

import type { GeneratedScripts } from "@/lib/types";

interface ContentPreviewPanelProps {
  platform: "douyin" | "xiaohongshu";
  scripts: GeneratedScripts | null;
  productName: string;
  kolName?: string | null;
  /** @deprecated use size */
  compact?: boolean;
  size?: "compact" | "default" | "wide";
  sceneIndex?: number;
  overrideCopy?: string;
}

export function ContentPreviewPanel({
  platform,
  scripts,
  productName,
  kolName,
  compact = false,
  size,
  sceneIndex = 0,
  overrideCopy,
}: ContentPreviewPanelProps) {
  const resolvedSize = size ?? (compact ? "compact" : "default");
  const width =
    resolvedSize === "wide" ? "w-[260px]" : resolvedSize === "compact" ? "w-[148px]" : "w-[220px]";
  const border =
    resolvedSize === "wide"
      ? "border-[5px] rounded-[1.5rem]"
      : resolvedSize === "compact"
        ? "border-[4px] rounded-[1.25rem]"
        : "border-[6px] rounded-[1.75rem]";

  if (platform === "douyin") {
    const script = scripts?.douyin_script;
    const scene = script?.scenes?.[sceneIndex] ?? script?.scenes?.[0];
    const copy = overrideCopy ?? scene?.copy ?? "生成脚本后预览…";
    return (
      <div
        className={`mx-auto ${width} overflow-hidden ${border} border-slate-900 bg-black shadow-lg`}
      >
        <div className="bg-slate-900 px-2 py-0.5 text-center text-[8px] text-white/80">9:41</div>
        <div className="relative aspect-[9/16] bg-gradient-to-b from-slate-800 to-slate-950 p-2.5">
          <div className="absolute inset-x-2.5 bottom-12 rounded-lg bg-black/45 p-2 backdrop-blur-sm">
            <p className="text-[9px] font-medium text-white">@{kolName ?? "达人"}</p>
            <p className="mt-1 line-clamp-5 text-[9px] leading-relaxed text-white/90">{copy}</p>
            <p className="mt-1 line-clamp-1 text-[8px] text-white/60">{productName}</p>
            {script?.scenes && script.scenes.length > 1 && (
              <p className="mt-1 text-[7px] text-white/50">
                分镜 {sceneIndex + 1}/{script.scenes.length}
              </p>
            )}
          </div>
          <div className="absolute bottom-2.5 right-2.5 flex flex-col gap-1.5 text-center text-[8px] text-white">
            <span>❤️</span>
            <span>💬</span>
            <span>↗️</span>
          </div>
        </div>
      </div>
    );
  }

  const copy = overrideCopy ?? scripts?.xiaohongshu_copy ?? "生成文案后预览…";
  return (
    <div
      className={`mx-auto ${width} overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg`}
    >
      <div className="aspect-[4/3] bg-gradient-to-br from-rose-100 to-orange-50" />
      <div className="space-y-1 p-2.5">
        <p className="line-clamp-2 text-[10px] font-semibold text-slate-900">
          {copy.split("\n")[0] ?? productName}
        </p>
        <p className="line-clamp-5 text-[9px] leading-relaxed text-slate-600">{copy}</p>
        <p className="text-[8px] text-slate-400">@{kolName ?? "达人"}</p>
      </div>
    </div>
  );
}
