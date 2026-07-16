"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  contentConfidenceColor,
  contentConfidenceLabel,
  contentConfidenceLevel,
  contentPlatformLabel,
  contentStyleLabel,
  ctxPlatformToContentKey,
  estimateSpeechSeconds,
  getVersionsForPlatform,
  normalizeDouyinScene,
} from "@/lib/content/utils";
import {
  applyComplianceFix,
  computeComplianceScore,
  getSceneComplianceLevel,
  scanAllScenesCompliance,
  scanSceneCompliance,
} from "@/lib/content/scene-compliance";
import type { FieldComplianceHit } from "@/lib/content/scene-compliance";
import { ComplianceEmbedPanel } from "@/components/workbench/content/compliance-embed-panel";
import { SceneCard } from "@/components/workbench/content/scene-card";
import type {
  ContentData,
  ContentDraftState,
  ContentPlatformKey,
  ContentStyleKey,
  DouyinScene,
  DouyinScriptContent,
  LiveSegment,
  LiveScriptContent,
  ScriptVersion,
  XiaohongshuScriptContent,
} from "@/lib/types/content";
import type { WorkflowContext } from "@/lib/types";

interface ContentWorkbenchProps {
  ctx: WorkflowContext;
  isRunning: boolean;
  viewMode: "edit" | "audit";
  complianceBlocked: boolean;
  complianceConfirmed: boolean;
  onRunContent: () => void;
  onUpdateDraft: (patch: Partial<ContentDraftState>) => void;
  onUpdateData: (updater: (data: ContentData) => ContentData) => void;
  onUpdateContext: (patch: Partial<WorkflowContext>) => void;
  onSubmitForAudit: () => Promise<boolean>;
  onConfirmReview: () => void;
  onRejectReview: () => void;
  onEnterAuditMode: () => void;
  onGoToDarren: () => void;
  onResubmitCompliance: () => Promise<boolean>;
}

const PLATFORMS: { key: ContentPlatformKey; ctx: WorkflowContext["platform"] }[] = [
  { key: "xiaohongshu", ctx: "xiaohongshu" },
  { key: "douyin", ctx: "douyin" },
  { key: "live", ctx: "live" },
];

const STYLES: { key: ContentStyleKey; label: string }[] = [
  { key: "professional", label: "专业" },
  { key: "seeding", label: "种草" },
  { key: "drama", label: "剧情" },
];

function EditableField({
  value,
  onSave,
  multiline = false,
  rows = 2,
  className = "",
  placeholder = "",
}: {
  value: string;
  onSave: (value: string) => void;
  multiline?: boolean;
  rows?: number;
  className?: string;
  placeholder?: string;
}) {
  const [local, setLocal] = useState(value);
  useEffect(() => setLocal(value), [value]);
  const commit = () => {
    const trimmed = local.trim();
    if (trimmed !== value) onSave(trimmed || value);
  };
  const base =
    "w-full rounded border border-slate-200 bg-white px-1.5 py-1 text-[11px] leading-snug text-slate-800 focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-200";
  if (multiline) {
    return (
      <textarea
        value={local}
        rows={rows}
        placeholder={placeholder}
        onChange={(e) => setLocal(e.target.value)}
        onBlur={commit}
        className={`${base} resize-none ${className}`}
      />
    );
  }
  return (
    <input
      type="text"
      value={local}
      placeholder={placeholder}
      onChange={(e) => setLocal(e.target.value)}
      onBlur={commit}
      className={`${base} ${className}`}
    />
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

export function ContentWorkbench({
  ctx,
  isRunning,
  viewMode,
  complianceBlocked,
  complianceConfirmed,
  onRunContent,
  onUpdateDraft,
  onUpdateData,
  onUpdateContext,
  onSubmitForAudit,
  onConfirmReview,
  onRejectReview,
  onEnterAuditMode,
  onGoToDarren,
  onResubmitCompliance,
}: ContentWorkbenchProps) {
  const readOnly = viewMode === "audit";
  const auditMode = viewMode === "audit";
  const data = ctx.content_data;
  const draft = ctx.content_draft;
  const [copied, setCopied] = useState(false);
  const [synced, setSynced] = useState(false);
  const [focusedSceneId, setFocusedSceneId] = useState<number | null>(null);
  const [expandedIds, setExpandedIds] = useState<number[]>([]);
  const expandedInitVersionRef = useRef<string | null>(null);

  const activePlatform = ctxPlatformToContentKey(ctx.platform);
  const activeStyle = (ctx.darren_style ?? "seeding") as ContentStyleKey;

  const platformVersions = useMemo(
    () => (data ? getVersionsForPlatform(data, activePlatform) : []),
    [data, activePlatform]
  );

  const selectedVersion = platformVersions.find(
    (v) => v.version_id === draft?.selected_version_id
  ) ?? platformVersions[0];

  const whitelistTerms = useMemo(
    () =>
      ctx.nutrition_data?.compliant_claims.map((c) => c.text) ??
      ctx.compliant_claims ??
      [],
    [ctx.nutrition_data, ctx.compliant_claims]
  );

  const douyinScenes = useMemo(() => {
    if (!selectedVersion || !isDouyin(selectedVersion.content)) return [];
    return selectedVersion.content.scenes.map(normalizeDouyinScene);
  }, [selectedVersion]);

  const complianceHits = useMemo(
    () => scanAllScenesCompliance(douyinScenes, whitelistTerms),
    [douyinScenes, whitelistTerms]
  );

  const complianceScore = useMemo(
    () => computeComplianceScore(complianceHits),
    [complianceHits]
  );

  useEffect(() => {
    const versionId = selectedVersion?.version_id;
    if (!versionId || !douyinScenes.length) {
      if (!douyinScenes.length) setExpandedIds([]);
      return;
    }
    // 仅在切换版本时默认展开第一个分镜，避免用户手动收起后被重新展开
    if (expandedInitVersionRef.current !== versionId) {
      expandedInitVersionRef.current = versionId;
      setExpandedIds([douyinScenes[0].scene_id]);
    }
  }, [selectedVersion?.version_id, douyinScenes]);

  const totalSpeechSeconds = useMemo(() => {
    if (!selectedVersion) return 0;
    const c = selectedVersion.content;
    if (isDouyin(c)) {
      return c.scenes.reduce(
        (sum, s) => sum + estimateSpeechSeconds(normalizeDouyinScene(s).dialogue),
        0
      );
    }
    if (isLive(c)) {
      return c.segments.reduce((sum, s) => sum + estimateSpeechSeconds(s.content), 0);
    }
    if (isXhs(c)) return estimateSpeechSeconds(c.body);
    return 0;
  }, [selectedVersion]);

  const setPlatform = (key: ContentPlatformKey) => {
    const ctxPlatform = key as WorkflowContext["platform"];
    onUpdateContext({ platform: ctxPlatform });
    if (data) {
      const versions = getVersionsForPlatform(data, key);
      const recommended =
        versions.find((v) => v.is_recommended) ?? versions[0];
      onUpdateData((d) => ({ ...d, platform: key }));
      if (recommended) onUpdateDraft({ selected_version_id: recommended.version_id });
    }
  };

  const setStyle = (style: ContentStyleKey) => {
    onUpdateContext({ darren_style: style });
    if (data) onUpdateData((d) => ({ ...d, darren_style: style }));
  };

  const updateDouyinScene = (
    versionId: string,
    sceneId: number,
    patch: Partial<DouyinScene>
  ) => {
    onUpdateData((d) => ({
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

  const addDouyinScene = () => {
    if (!selectedVersion || !isDouyin(selectedVersion.content)) return;
    const scenes = selectedVersion.content.scenes;
    const nextId = Math.max(0, ...scenes.map((s) => s.scene_id)) + 1;
    const newScene: DouyinScene = {
      scene_id: nextId,
      time_range: "0-3s",
      camera: "",
      scene_setting: "",
      narrative: "",
      voice_type: "",
      dialogue: "",
      sfx: "",
      on_screen_text: "",
    };
    onUpdateData((d) => ({
      ...d,
      versions: d.versions.map((v) => {
        if (v.version_id !== selectedVersion.version_id || !isDouyin(v.content)) return v;
        return {
          ...v,
          content: { ...v.content, scenes: [...v.content.scenes, newScene] },
        };
      }),
    }));
    setExpandedIds((ids) => [...ids, nextId]);
    setFocusedSceneId(nextId);
  };

  const deleteDouyinScene = (sceneId: number) => {
    if (!selectedVersion || !isDouyin(selectedVersion.content)) return;
    if (selectedVersion.content.scenes.length <= 1) return;
    if (!window.confirm("确定删除该分镜？")) return;
    onUpdateData((d) => ({
      ...d,
      versions: d.versions.map((v) => {
        if (v.version_id !== selectedVersion.version_id || !isDouyin(v.content)) return v;
        return {
          ...v,
          content: {
            ...v.content,
            scenes: v.content.scenes.filter((s) => s.scene_id !== sceneId),
          },
        };
      }),
    }));
    setExpandedIds((ids) => ids.filter((id) => id !== sceneId));
  };

  const locateScene = (sceneId: number) => {
    setFocusedSceneId(sceneId);
    setExpandedIds((ids) => (ids.includes(sceneId) ? ids : [...ids, sceneId]));
    requestAnimationFrame(() => {
      document.getElementById(`scene-card-${sceneId}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    window.setTimeout(() => setFocusedSceneId(null), 2000);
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

  const fixAllBlocked = () => {
    complianceHits
      .filter((h) => h.status === "blocked" && h.suggestion)
      .forEach((h) => applyHitFix(h));
  };

  const updateLiveSegment = (
    versionId: string,
    sceneId: number,
    patch: Partial<LiveSegment>
  ) => {
    onUpdateData((d) => ({
      ...d,
      versions: d.versions.map((v) => {
        if (v.version_id !== versionId || !isLive(v.content)) return v;
        return {
          ...v,
          content: {
            ...v.content,
            segments: v.content.segments.map((s) =>
              s.scene_id === sceneId ? { ...s, ...patch } : s
            ),
          },
        };
      }),
    }));
  };

  const updateXhs = (versionId: string, patch: Partial<XiaohongshuScriptContent>) => {
    onUpdateData((d) => ({
      ...d,
      versions: d.versions.map((v) => {
        if (v.version_id !== versionId || !isXhs(v.content)) return v;
        return { ...v, content: { ...v.content, ...patch } };
      }),
    }));
  };

  const handleCopyJson = async () => {
    if (!data || !draft) return;
    await navigator.clipboard.writeText(JSON.stringify({ data, draft }, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleConfirm = async () => {
    setSynced(true);
    const ok = complianceBlocked
      ? await onResubmitCompliance()
      : await onSubmitForAudit();
    if (!ok) setSynced(false);
    setTimeout(() => setSynced(false), 2000);
  };

  const reviewStatus = ctx.compliance_review_status ?? "none";
  const agentScore = ctx.compliance_score;
  const displayScore = agentScore ?? complianceScore;

  const overallLevel = contentConfidenceLevel(data?.confidence_overall ?? null);
  const canConfirm = !!selectedVersion && !!data;
  const durationHint =
    activePlatform === "douyin" && totalSpeechSeconds > 20
      ? "⚠️ 脚本过长，建议精简至 15-20 秒"
      : activePlatform === "douyin" && totalSpeechSeconds < 10
        ? "💡 脚本偏短，可增加 1-2 个分镜"
        : null;

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="shrink-0 border-b border-slate-100 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            {auditMode ? "内容创意 · 合规审核" : "内容创意（含合规）"}
          </h2>
          <span className="text-xs text-slate-500">· {ctx.product_name}</span>
          {auditMode && (
            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
              只读 · @王法务
            </span>
          )}
          {data && (
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${contentConfidenceColor(overallLevel)}`}
            >
              置信度 {data.confidence_overall}% · {contentConfidenceLabel(overallLevel)}
            </span>
          )}
        </div>
        {reviewStatus === "pending" && !auditMode && (
          <p className="mt-1.5 rounded bg-amber-50 px-2 py-1 text-[10px] text-amber-800">
            ⚠️ 已送审，等待 @王法务 复核。Demo：点击底部「模拟合规人员入口」进入审核模式。
          </p>
        )}
        {reviewStatus === "approved" && complianceConfirmed && (
          <p className="mt-1.5 rounded bg-emerald-50 px-2 py-1 text-[10px] text-emerald-800">
            ✅ 合规已通过，可进入达人匹配。
          </p>
        )}
        {complianceBlocked && !auditMode && (
          <p className="mt-1.5 rounded bg-red-50 px-2 py-1 text-[10px] text-red-800">
            🔴 合规未通过或被驳回，请修改分镜后重新提交。
          </p>
        )}
        {data && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {data.upstream_tags.map((t) => (
              <span
                key={t}
                className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] text-brand-700"
              >
                #{t}
              </span>
            ))}
          </div>
        )}
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-2">
        {!data ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-center">
            <p className="text-sm text-slate-500">
              基于已确认的洞察与营养知识，生成多平台结构化脚本
            </p>
            <button
              type="button"
              disabled={isRunning}
              onClick={onRunContent}
              className="rounded-md bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {isRunning ? "生成中…" : "运行内容创意 Agent"}
            </button>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            {/* 策略控制台 */}
            <div className="shrink-0 rounded-lg border border-slate-200 bg-slate-50/60 px-2 py-1.5">
              <p className="text-[10px] font-semibold text-slate-700">平台与剧本风格</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <div className="flex gap-1">
                  {PLATFORMS.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setPlatform(p.key)}
                      disabled={readOnly}
                      className={`rounded-full px-2.5 py-1 text-xs transition disabled:cursor-default disabled:opacity-80 ${
                        activePlatform === p.key
                          ? "bg-brand-600 text-white"
                          : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {contentPlatformLabel(p.key)}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1">
                  {STYLES.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setStyle(s.key)}
                      disabled={readOnly}
                      className={`rounded-full px-2.5 py-1 text-xs transition disabled:cursor-default disabled:opacity-80 ${
                        activeStyle === s.key
                          ? "bg-slate-800 text-white"
                          : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <span className="text-[10px] text-slate-500">
                  {contentPlatformLabel(activePlatform)} · {contentStyleLabel(activeStyle)} · C_score{" "}
                  {activePlatform === "douyin" ? displayScore : "-"}
                </span>
              </div>
            </div>

            <div className="flex min-h-0 flex-1 gap-2 overflow-hidden">
              {/* 左窗：分镜脚本编辑器 */}
              <div className="flex min-w-0 flex-[3] flex-col overflow-hidden rounded-lg border border-slate-200 bg-white">
                <div className="shrink-0 border-b border-slate-100 bg-slate-50 px-2 py-1">
                  <p className="text-[10px] font-semibold text-slate-700">多版本 A/B 选样</p>
                </div>
                <div className="shrink-0 flex flex-wrap gap-1.5 border-b border-slate-100 p-1.5">
                  {platformVersions.map((v) => {
                    const selected = v.version_id === draft?.selected_version_id;
                    const level = contentConfidenceLevel(v.confidence);
                    const vScenes = isDouyin(v.content) ? v.content.scenes : [];
                    const vHits = scanAllScenesCompliance(vScenes, whitelistTerms);
                    const vLevel = getSceneComplianceLevel(vHits);
                    return (
                      <button
                        key={v.version_id}
                        type="button"
                        onClick={() => {
                          onUpdateDraft({ selected_version_id: v.version_id });
                          setExpandedIds([]);
                        }}
                        className={`min-w-[120px] flex-1 rounded-lg border p-1.5 text-left transition ${
                          selected
                            ? "border-brand-400 bg-brand-50 ring-1 ring-brand-200"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-slate-900">
                            {v.is_recommended ? "★ " : ""}
                            {v.version_name}
                          </span>
                          <span
                            className={`shrink-0 rounded px-1 py-px text-[10px] ${contentConfidenceColor(level)}`}
                          >
                            {v.confidence}%
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10px] text-slate-500">
                          {vLevel === "blocked"
                            ? "🔴 需修改"
                            : vLevel === "warning"
                              ? "🟡 含平替"
                              : "🟢 安全"}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {selectedVersion && (
                  <>
                    <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-slate-50/80 px-2 py-1">
                      <p className="text-[10px] font-semibold text-slate-700">执行级分镜脚本</p>
                      {activePlatform === "douyin" && (
                        <span className="text-[10px] text-slate-500">
                          {durationHint ?? `预估口播 ${totalSpeechSeconds}s`}
                        </span>
                      )}
                    </div>

                    <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-1.5">
                      {isDouyin(selectedVersion.content) &&
                        douyinScenes.map((scene, index) => {
                          const sceneHits = scanSceneCompliance(scene, whitelistTerms);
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
                                updateDouyinScene(
                                  selectedVersion.version_id,
                                  scene.scene_id,
                                  patch
                                )
                              }
                              onDelete={() => deleteDouyinScene(scene.scene_id)}
                              onApplyFix={applyHitFix}
                              readOnly={readOnly}
                            />
                          );
                        })}

                      {isXhs(selectedVersion.content) && (
                        <div className="space-y-2 p-1">
                          <EditableField
                            value={selectedVersion.content.title}
                            onSave={(title) => updateXhs(selectedVersion.version_id, { title })}
                          />
                          <EditableField
                            value={selectedVersion.content.body}
                            onSave={(body) => updateXhs(selectedVersion.version_id, { body })}
                            multiline
                            rows={8}
                          />
                        </div>
                      )}

                      {isLive(selectedVersion.content) &&
                        selectedVersion.content.segments.map((seg) => (
                          <div
                            key={seg.scene_id}
                            className="mb-1 rounded border border-slate-100 bg-slate-50/50 p-2"
                          >
                            <span className="font-mono text-[10px] text-slate-500">
                              {seg.time_range}
                            </span>
                            <EditableField
                              value={seg.content}
                              onSave={(content) =>
                                updateLiveSegment(selectedVersion.version_id, seg.scene_id, {
                                  content,
                                })
                              }
                              multiline
                              rows={2}
                              className="mt-1"
                            />
                          </div>
                        ))}
                    </div>

                    {isDouyin(selectedVersion.content) && !readOnly && (
                      <div className="shrink-0 flex flex-wrap gap-1 border-t border-slate-100 p-1.5">
                        <button
                          type="button"
                          onClick={addDouyinScene}
                          className="rounded border border-slate-200 px-2 py-1 text-[10px] hover:bg-slate-50"
                        >
                          ➕ 新增分镜
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyJson}
                          className="rounded border border-slate-200 px-2 py-1 text-[10px] hover:bg-slate-50"
                        >
                          {copied ? "已复制 ✓" : "📋 复制 JSON"}
                        </button>
                      </div>
                    )}

                    <div className="shrink-0 border-t border-amber-100 bg-amber-50/40 px-2 py-1.5">
                      <p className="text-[10px] font-medium text-amber-900">
                        合规底条 · 不可编辑 ✅ 已注入
                      </p>
                      <p className="text-[10px] text-amber-800">{data.legal_notice}</p>
                    </div>
                  </>
                )}
              </div>

              {/* 右窗：合规嵌入式面板（抖音分镜） */}
              {activePlatform === "douyin" && selectedVersion && isDouyin(selectedVersion.content) && (
                <div className="min-w-0 flex-[2] overflow-hidden">
                  <ComplianceEmbedPanel
                    score={complianceScore}
                    hits={complianceHits}
                    focusedSceneId={focusedSceneId}
                    onLocateScene={locateScene}
                    onFixAll={fixAllBlocked}
                    readOnly={readOnly}
                    auditMode={auditMode}
                    agentScore={agentScore}
                    riskItems={ctx.risk_items}
                    modificationSuggestions={ctx.modification_suggestions}
                    onConfirmReview={onConfirmReview}
                    onRejectReview={onRejectReview}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {data && draft && (
        <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-3 py-2">
          <p className="text-[10px] text-slate-500">
            已选 {selectedVersion?.version_name ?? "-"} · C_score {displayScore}
            {reviewStatus === "pending" && " · 待 @王法务 复核"}
            {complianceConfirmed && " · 合规已通过"}
          </p>
          <div className="flex flex-wrap gap-2">
            {auditMode ? (
              <button
                type="button"
                onClick={() => onConfirmReview()}
                className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs text-white hover:bg-emerald-700"
              >
                ✅ 审核通过
              </button>
            ) : (
              <>
                {!readOnly && reviewStatus === "pending" && (
                  <button
                    type="button"
                    onClick={onEnterAuditMode}
                    className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs text-amber-800 hover:bg-amber-100"
                  >
                    模拟：合规人员入口
                  </button>
                )}
                {complianceConfirmed ? (
                  <button
                    type="button"
                    onClick={onGoToDarren}
                    className="rounded-md bg-brand-600 px-3 py-1.5 text-xs text-white hover:bg-brand-700"
                  >
                    进入达人匹配 →
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={isRunning || readOnly}
                      onClick={onRunContent}
                      className="rounded-md border border-slate-300 px-3 py-1.5 text-xs hover:bg-slate-50 disabled:opacity-50"
                    >
                      重新生成
                    </button>
                    <button
                      type="button"
                      disabled={
                        isRunning ||
                        !canConfirm ||
                        complianceScore < 70 ||
                        (reviewStatus === "pending" && !complianceBlocked)
                      }
                      onClick={handleConfirm}
                      className="rounded-md bg-brand-600 px-3 py-1.5 text-xs text-white hover:bg-brand-700 disabled:opacity-50"
                    >
                      {synced
                        ? "已提交 ✓"
                        : complianceBlocked
                          ? "🔄 修改后重新提交"
                          : "💾 提交审核并 CC 合规人员"}
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}
