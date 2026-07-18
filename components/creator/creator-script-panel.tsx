"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CollapsibleSection } from "@/components/creator/collapsible-section";
import { ComplianceEmbedPanel } from "@/components/workbench/content/compliance-embed-panel";
import { SceneCard } from "@/components/workbench/content/scene-card";
import {
  applyComplianceFix,
  computeComplianceScore,
  getSceneComplianceLevel,
  scanAllScenesCompliance,
  scanSceneCompliance,
} from "@/lib/content/scene-compliance";
import type { FieldComplianceHit } from "@/lib/content/scene-compliance";
import {
  contentPlatformLabel,
  contentStyleLabel,
  estimateSpeechSeconds,
  getVersionsForPlatform,
  normalizeDouyinScene,
} from "@/lib/content/utils";
import type {
  ContentData,
  ContentDraftState,
  ContentPlatformKey,
  ContentStyleKey,
  DouyinScene,
  DouyinScriptContent,
  LiveScriptContent,
  ScriptVersion,
  XiaohongshuScriptContent,
} from "@/lib/types/content";
import type { RiskItem } from "@/lib/types";

const PLATFORMS: ContentPlatformKey[] = ["douyin", "xiaohongshu", "live"];
const STYLES: { key: ContentStyleKey; label: string }[] = [
  { key: "professional", label: "专业" },
  { key: "seeding", label: "种草" },
  { key: "drama", label: "剧情" },
];

function StaticPanel({
  title,
  subtitle,
  badge,
  children,
  className = "",
  bodyClassName = "",
}: {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <div className={`overflow-hidden rounded-lg border border-slate-200 bg-white ${className}`}>
      <div className="flex items-center gap-2 bg-slate-50/80 px-2.5 py-1.5">
        <span className="min-w-0 flex-1">
          <span className="text-[10px] font-semibold text-slate-800">{title}</span>
          {subtitle && (
            <span className="ml-1.5 text-[9px] font-normal text-slate-500">{subtitle}</span>
          )}
        </span>
        {badge}
      </div>
      <div className={`border-t border-slate-100 p-2 ${bodyClassName}`}>{children}</div>
    </div>
  );
}

function isDouyin(content: ScriptVersion["content"]): content is DouyinScriptContent {
  return "scenes" in content;
}

function isXhs(content: ScriptVersion["content"]): content is XiaohongshuScriptContent {
  return "body" in content && !("scenes" in content);
}

function isLive(content: ScriptVersion["content"]): content is LiveScriptContent {
  return "segments" in content;
}

export interface CreatorScriptComplianceBridge {
  showDouyinCompliance: boolean;
  score: number;
  hits: FieldComplianceHit[];
  focusedSceneId: number | null;
  locateScene: (sceneId: number) => void;
  fixAllBlocked: () => void;
  agentScore?: number;
  riskItems: RiskItem[];
}

interface CreatorScriptPanelProps {
  contentData: ContentData | null;
  draft: ContentDraftState;
  activePlatform: ContentPlatformKey;
  activeStyle: ContentStyleKey;
  whitelistTerms: string[];
  forbiddenTerms: string[];
  isRunning: boolean;
  agentRunBlocked?: boolean;
  agentScore?: number;
  riskItems?: RiskItem[];
  onGenerate: () => void;
  onPlatformChange: (p: ContentPlatformKey) => void;
  onStyleChange: (s: ContentStyleKey) => void;
  onDraftChange: (patch: Partial<ContentDraftState>) => void;
  onDataChange: (updater: (data: ContentData) => ContentData) => void;
  onRunSelfCheck: () => void;
  embedded?: boolean;
  complianceExternal?: boolean;
  onComplianceBridge?: (bridge: CreatorScriptComplianceBridge | null) => void;
}

export function CreatorScriptPanel({
  contentData,
  draft,
  activePlatform,
  activeStyle,
  whitelistTerms,
  forbiddenTerms,
  isRunning,
  agentRunBlocked = false,
  agentScore,
  riskItems = [],
  onGenerate,
  onPlatformChange,
  onStyleChange,
  onDraftChange,
  onDataChange,
  onRunSelfCheck,
  embedded = false,
  complianceExternal = false,
  onComplianceBridge,
}: CreatorScriptPanelProps) {
  const [focusedSceneId, setFocusedSceneId] = useState<number | null>(null);
  const [expandedIds, setExpandedIds] = useState<number[]>([]);
  const expandedInitVersionRef = useRef<string | null>(null);

  const platformVersions = useMemo(
    () => (contentData ? getVersionsForPlatform(contentData, activePlatform) : []),
    [contentData, activePlatform]
  );

  const selectedVersion = platformVersions.find(
    (v) => v.version_id === draft.selected_version_id
  ) ?? platformVersions[0];

  const douyinScenes = useMemo(() => {
    if (!selectedVersion || !isDouyin(selectedVersion.content)) return [];
    return selectedVersion.content.scenes.map(normalizeDouyinScene);
  }, [selectedVersion]);

  const complianceHits = useMemo(
    () => scanAllScenesCompliance(douyinScenes, whitelistTerms, forbiddenTerms),
    [douyinScenes, whitelistTerms, forbiddenTerms]
  );

  const complianceScore = useMemo(
    () => computeComplianceScore(complianceHits),
    [complianceHits]
  );

  const displayScore = agentScore ?? complianceScore;

  useEffect(() => {
    const versionId = selectedVersion?.version_id;
    if (!versionId || !douyinScenes.length) {
      if (!douyinScenes.length) setExpandedIds([]);
      return;
    }
    if (expandedInitVersionRef.current !== versionId) {
      expandedInitVersionRef.current = versionId;
      setExpandedIds([douyinScenes[0].scene_id]);
    }
  }, [selectedVersion?.version_id, douyinScenes]);

  const totalSpeechSeconds = useMemo(() => {
    if (!selectedVersion || !isDouyin(selectedVersion.content)) return 0;
    return selectedVersion.content.scenes.reduce(
      (sum, s) => sum + estimateSpeechSeconds(normalizeDouyinScene(s).dialogue),
      0
    );
  }, [selectedVersion]);

  const updateDouyinScene = (
    versionId: string,
    sceneId: number,
    patch: Partial<DouyinScene>
  ) => {
    onDataChange((d) => ({
      ...d,
      versions: d.versions.map((v) => {
        if (v.version_id !== versionId || !isDouyin(v.content)) return v;
        return {
          ...v,
          content: {
            ...v.content,
            scenes: v.content.scenes.map((s) =>
              s.scene_id === sceneId ? { ...s, ...patch } : s
            ),
          },
        };
      }),
    }));
  };

  const applyHitFix = (hit: FieldComplianceHit) => {
    if (!selectedVersion) return;
    const scene = douyinScenes.find((s) => s.scene_id === hit.scene_id);
    if (!scene) return;
    const field = hit.field;
    const current =
      field === "dialogue"
        ? scene.dialogue ?? ""
        : field === "narrative"
          ? scene.narrative
          : scene.on_screen_text ?? "";
    updateDouyinScene(selectedVersion.version_id, hit.scene_id, {
      [field]: applyComplianceFix(current, hit),
    });
  };

  const fixAllBlocked = useCallback(() => {
    complianceHits
      .filter((h) => h.status === "blocked" && h.suggestion)
      .forEach((h) => applyHitFix(h));
  }, [complianceHits, selectedVersion, douyinScenes]);

  const locateScene = useCallback((sceneId: number) => {
    setFocusedSceneId(sceneId);
    setExpandedIds((ids) => (ids.includes(sceneId) ? ids : [...ids, sceneId]));
    requestAnimationFrame(() => {
      document.getElementById(`scene-card-${sceneId}`)?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });
    window.setTimeout(() => setFocusedSceneId(null), 2000);
  }, []);

  const updateXhs = (versionId: string, patch: Partial<XiaohongshuScriptContent>) => {
    onDataChange((d) => ({
      ...d,
      versions: d.versions.map((v) => {
        if (v.version_id !== versionId || !isXhs(v.content)) return v;
        return { ...v, content: { ...v.content, ...patch } };
      }),
    }));
  };

  const showDouyinCompliance = useMemo(
    () =>
      !!contentData &&
      activePlatform === "douyin" &&
      !!selectedVersion &&
      isDouyin(selectedVersion.content),
    [contentData, activePlatform, selectedVersion]
  );

  useEffect(() => {
    if (!onComplianceBridge) return;
    if (!contentData) {
      onComplianceBridge(null);
      return;
    }
    onComplianceBridge({
      showDouyinCompliance,
      score: complianceScore,
      hits: complianceHits,
      focusedSceneId,
      locateScene,
      fixAllBlocked,
      agentScore,
      riskItems,
    });
  }, [
    onComplianceBridge,
    contentData,
    showDouyinCompliance,
    complianceScore,
    complianceHits,
    focusedSceneId,
    locateScene,
    fixAllBlocked,
    agentScore,
    riskItems,
  ]);

  useEffect(
    () => () => {
      onComplianceBridge?.(null);
    },
    [onComplianceBridge]
  );

  if (!contentData) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-center ${
          embedded ? "py-8 px-4" : "h-full p-6"
        }`}
      >
        <button
          type="button"
          disabled={isRunning || agentRunBlocked}
          title={agentRunBlocked ? "请配置 OPENAI_API_KEY；Mock 体验请先在 Path 1 使用「一键跑通 Demo」" : undefined}
          onClick={onGenerate}
          className="rounded-md bg-brand-600 px-4 py-2 text-xs text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {isRunning ? "生成中…" : "AI 生成剧本"}
        </button>
      </div>
    );
  }

  const showCompliance = showDouyinCompliance;

  const platformStyleBadge = (
    <button
      type="button"
      disabled={isRunning || agentRunBlocked}
      title={agentRunBlocked ? "请配置 OPENAI_API_KEY" : undefined}
      onClick={onGenerate}
      className="shrink-0 rounded bg-brand-600 px-2 py-0.5 text-[9px] text-white hover:bg-brand-700 disabled:opacity-50"
    >
      {isRunning ? "…" : "重新生成"}
    </button>
  );

  const platformStyleControls = (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex gap-1">
        {PLATFORMS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPlatformChange(p)}
            className={`rounded-full px-2 py-0.5 text-[10px] ${
              activePlatform === p
                ? "bg-brand-600 text-white"
                : "bg-white text-slate-600 ring-1 ring-slate-200"
            }`}
          >
            {contentPlatformLabel(p)}
          </button>
        ))}
      </div>
      <div className="flex gap-1">
        {STYLES.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => onStyleChange(s.key)}
            className={`rounded-full px-2 py-0.5 text-[10px] ${
              activeStyle === s.key
                ? "bg-slate-800 text-white"
                : "bg-white text-slate-600 ring-1 ring-slate-200"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <span className="text-[9px] text-slate-500">
        {contentPlatformLabel(activePlatform)} · {contentStyleLabel(activeStyle)} · C_score{" "}
        {activePlatform === "douyin" ? displayScore : "—"}
      </span>
    </div>
  );

  const sceneList = selectedVersion ? (
    <>
      {isDouyin(selectedVersion.content) &&
        douyinScenes.map((scene, index) => {
          const sceneHits = scanSceneCompliance(scene, whitelistTerms, forbiddenTerms);
          const level = getSceneComplianceLevel(sceneHits);
          return (
            <SceneCard
              key={scene.scene_id}
              scene={scene}
              index={index}
              hits={sceneHits}
              complianceLevel={level}
              expanded={expandedIds.includes(scene.scene_id)}
              highlighted={focusedSceneId === scene.scene_id}
              onToggle={() =>
                setExpandedIds((ids) =>
                  ids.includes(scene.scene_id)
                    ? ids.filter((id) => id !== scene.scene_id)
                    : [...ids, scene.scene_id]
                )
              }
              onPatch={(patch) =>
                updateDouyinScene(selectedVersion.version_id, scene.scene_id, patch)
              }
              onDelete={() => {}}
              onApplyFix={applyHitFix}
              readOnly={false}
            />
          );
        })}

      {isXhs(selectedVersion.content) && (
        <div className="space-y-2">
          <input
            className="w-full rounded border border-slate-200 px-2 py-1 text-[10px]"
            value={selectedVersion.content.title}
            onChange={(e) => updateXhs(selectedVersion.version_id, { title: e.target.value })}
          />
          <textarea
            className="w-full resize-none rounded border border-slate-200 p-2 text-[10px] leading-relaxed"
            rows={8}
            value={selectedVersion.content.body}
            onChange={(e) => updateXhs(selectedVersion.version_id, { body: e.target.value })}
          />
        </div>
      )}

      {isLive(selectedVersion.content) &&
        selectedVersion.content.segments.map((seg) => (
          <div key={seg.scene_id} className="rounded border border-slate-100 bg-slate-50/50 p-2">
            <span className="font-mono text-[9px] text-slate-500">{seg.time_range}</span>
            <textarea
              className="mt-1 w-full resize-none rounded border border-slate-200 p-1 text-[10px]"
              rows={2}
              value={seg.content}
              onChange={(e) =>
                onDataChange((d) => ({
                  ...d,
                  versions: d.versions.map((v) => {
                    if (v.version_id !== selectedVersion.version_id || !isLive(v.content)) return v;
                    return {
                      ...v,
                      content: {
                        ...v.content,
                        segments: v.content.segments.map((s) =>
                          s.scene_id === seg.scene_id ? { ...s, content: e.target.value } : s
                        ),
                      },
                    };
                  }),
                }))
              }
            />
          </div>
        ))}
    </>
  ) : null;

  return (
    <div
      className={
        embedded
          ? "flex h-full min-h-0 flex-col gap-2 p-2"
          : "grid h-full min-h-0 grid-cols-1 gap-2 p-2 lg:grid-cols-[minmax(0,1fr)_minmax(168px,200px)]"
      }
    >
      <div className="flex min-h-0 flex-col gap-2 overflow-hidden">
        <StaticPanel
          title="平台与剧本风格"
          badge={platformStyleBadge}
          className="shrink-0"
        >
          {platformStyleControls}
        </StaticPanel>

        {selectedVersion &&
          (embedded ? (
            <StaticPanel
              title="执行级分镜脚本"
              subtitle={
                activePlatform === "douyin"
                  ? `预估口播 ${totalSpeechSeconds}s · ${selectedVersion.version_name}`
                  : selectedVersion.version_name
              }
              className="flex min-h-0 flex-1 flex-col overflow-hidden"
              bodyClassName="flex min-h-0 flex-1 flex-col overflow-hidden"
            >
              <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">{sceneList}</div>
              <p className="mt-2 shrink-0 rounded border border-amber-100 bg-amber-50/50 px-2 py-1 text-[9px] text-amber-900">
                {contentData.legal_notice}
              </p>
            </StaticPanel>
          ) : (
            <CollapsibleSection
              title="执行级分镜脚本"
              subtitle={
                activePlatform === "douyin"
                  ? `预估口播 ${totalSpeechSeconds}s · ${selectedVersion.version_name}`
                  : selectedVersion.version_name
              }
              defaultOpen
            >
              <div className="max-h-[min(42vh,320px)] space-y-1 overflow-y-auto pr-0.5">
                {sceneList}
              </div>
              <p className="mt-2 rounded border border-amber-100 bg-amber-50/50 px-2 py-1 text-[9px] text-amber-900">
                {contentData.legal_notice}
              </p>
            </CollapsibleSection>
          ))}
      </div>

      {!complianceExternal &&
        (showCompliance ? (
          <div className="hidden min-h-0 overflow-hidden lg:block">
            <ComplianceEmbedPanel
              score={complianceScore}
              hits={complianceHits}
              focusedSceneId={focusedSceneId}
              onLocateScene={locateScene}
              onFixAll={fixAllBlocked}
              agentScore={agentScore}
              riskItems={riskItems}
            />
          </div>
        ) : (
          <div className="hidden rounded-lg border border-slate-200 bg-slate-50 p-3 lg:block">
            <p className="text-[10px] font-semibold text-slate-700">⚖️ 合规审核</p>
            <button
              type="button"
              disabled={isRunning || agentRunBlocked}
              title={agentRunBlocked ? "请配置 OPENAI_API_KEY" : undefined}
              onClick={onRunSelfCheck}
              className="mt-3 w-full rounded-md border border-slate-300 py-1.5 text-[10px] hover:bg-white disabled:opacity-40"
            >
            合规检查
            </button>
          </div>
        ))}
    </div>
  );
}
