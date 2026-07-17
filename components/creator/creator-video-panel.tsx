"use client";

import { CollapsibleSection } from "@/components/creator/collapsible-section";
import { normalizeDouyinScene } from "@/lib/content/utils";
import type { VideoShootBriefing } from "@/lib/types/collaboration";
import type { ContentData, ContentDraftState, DouyinScriptContent } from "@/lib/types/content";
import type { GeneratedScripts } from "@/lib/types";

interface CreatorVideoPanelProps {
  contentData: ContentData | null;
  draft: ContentDraftState;
  scripts: GeneratedScripts | null;
  videoBriefing?: VideoShootBriefing;
  videoUrl: string;
  previewSceneIndex: number;
  onVideoUrlChange: (v: string) => void;
  onPreviewSceneChange: (index: number) => void;
  complianceScore?: number | null;
  blocked?: boolean;
  selfCheckRunning?: boolean;
}

function getDouyinVersion(
  contentData: ContentData | null,
  draft: ContentDraftState
): DouyinScriptContent | null {
  if (!contentData) return null;
  const v = contentData.versions.find((x) => x.version_id === draft.selected_version_id);
  const pick =
    v?.platform === "douyin" && "scenes" in v.content
      ? v
      : contentData.versions.find((x) => x.platform === "douyin" && "scenes" in x.content);
  if (!pick || !("scenes" in pick.content)) return null;
  return pick.content as DouyinScriptContent;
}

function VideoBriefingPanel({ briefing }: { briefing: VideoShootBriefing }) {
  return (
    <CollapsibleSection title="视频拍摄数据" defaultOpen>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["画幅", briefing.aspect_ratio],
          ["目标时长", briefing.target_duration_sec > 0 ? `${briefing.target_duration_sec}s` : "图文+切片"],
          ["钩子窗口", briefing.hook_window],
          ["推荐形式", briefing.recommended_format],
        ].map(([label, value]) => (
          <div key={label} className="rounded-md border border-slate-100 bg-slate-50/80 p-2">
            <p className="text-[9px] text-slate-500">{label}</p>
            <p className="mt-0.5 text-[10px] font-medium text-slate-800">{value}</p>
          </div>
        ))}
      </div>
      {briefing.delivery_checklist.length > 0 && (
        <ul className="mt-2 space-y-0.5 border-t border-slate-100 pt-2">
          {briefing.delivery_checklist.map((item) => (
            <li key={item} className="text-[9px] text-slate-600">
              ✓ {item}
            </li>
          ))}
        </ul>
      )}
    </CollapsibleSection>
  );
}

export function CreatorVideoPanel({
  contentData,
  draft,
  scripts,
  videoBriefing,
  videoUrl,
  previewSceneIndex,
  onVideoUrlChange,
  onPreviewSceneChange,
  complianceScore = null,
  blocked = false,
  selfCheckRunning = false,
}: CreatorVideoPanelProps) {
  const douyinContent = getDouyinVersion(contentData, draft);
  const scenes = douyinContent?.scenes.map(normalizeDouyinScene) ?? [];
  const legacyScenes = scripts?.douyin_script?.scenes ?? [];

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 overflow-y-auto">
      {videoBriefing && <VideoBriefingPanel briefing={videoBriefing} />}

      <CollapsibleSection title="对照剧本" defaultOpen>
        {scenes.length === 0 && legacyScenes.length === 0 ? (
          <p className="py-4 text-center text-[10px] text-slate-400">暂无剧本</p>
        ) : (
          <div className="max-h-[min(24vh,180px)] space-y-1 overflow-y-auto">
            {(scenes.length ? scenes : legacyScenes.map((s, i) => ({ ...s, scene_id: i + 1 }))).map(
              (scene, index) => {
                const isActive = previewSceneIndex === index;
                const copy =
                  "dialogue" in scene
                    ? scene.dialogue || scene.narrative
                    : (scene as { copy?: string }).copy ?? "";
                const time =
                  "time_range" in scene
                    ? scene.time_range
                    : (scene as { time?: string }).time ?? "";
                return (
                  <button
                    key={index}
                    type="button"
                    onClick={() => onPreviewSceneChange(index)}
                    className={`w-full rounded-md border px-2 py-1.5 text-left ${
                      isActive
                        ? "border-brand-300 bg-brand-50"
                        : "border-slate-100 bg-slate-50/80 hover:border-slate-200"
                    }`}
                  >
                    <p className="text-[9px] font-medium text-slate-500">
                      分镜 {index + 1} · {time}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[10px] text-slate-700">{copy}</p>
                  </button>
                );
              }
            )}
          </div>
        )}
      </CollapsibleSection>

      <CollapsibleSection title="成片回传" defaultOpen>
        <div className="space-y-2">
          <input
            type="url"
            value={videoUrl}
            onChange={(e) => onVideoUrlChange(e.target.value)}
            placeholder="视频链接"
            className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-[10px]"
          />
          {(selfCheckRunning || complianceScore !== null) && (
            <div
              className={`rounded-md px-2.5 py-2 text-[10px] ${
                selfCheckRunning
                  ? "bg-slate-50 text-slate-600"
                  : blocked || (complianceScore ?? 0) < 60
                    ? "bg-red-50 text-red-800"
                    : "bg-brand-50 text-brand-800"
              }`}
            >
              {selfCheckRunning ? (
                "Agent 合规检测中…"
              ) : (
                <>
                  成片合规 · {complianceScore}/100
                  {blocked || (complianceScore ?? 0) < 60 ? " · 🔴 需修改后提交" : " · 🟢 可提交"}
                </>
              )}
            </div>
          )}
        </div>
      </CollapsibleSection>
    </div>
  );
}
