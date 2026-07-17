"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CreatorBriefGrid } from "@/components/creator/creator-brief-grid";
import { CollapsibleSection } from "@/components/creator/collapsible-section";
import { CreatorBriefSelectPanel } from "@/components/creator/creator-brief-select-panel";
import { CreatorDataDashboard } from "@/components/creator/creator-data-dashboard";
import { CreatorScriptPanel, type CreatorScriptComplianceBridge } from "@/components/creator/creator-script-panel";
import { CreatorStepper, type CreatorPhase } from "@/components/creator/creator-stepper";
import { CreatorVideoPanel } from "@/components/creator/creator-video-panel";
import { ContentPreviewPanel } from "@/components/creator/content-preview-panel";
import { ComplianceEmbedPanel } from "@/components/workbench/content/compliance-embed-panel";
import {
  briefSnapshotToWorkflowContext,
  getBriefFromInbox,
  getCreatorSubmission,
  getScriptReviewStatus,
  hasVideoDelivery,
  isScriptApprovedByOps,
  isVideoApprovedByOps,
  listBriefInbox,
  loadCreatorWorkspace,
  normalizeCreatorPhase,
  CREATOR_SUBMISSION_EVENT,
  REVIEW_MIRROR_EVENT,
  saveCreatorWorkspace,
  submitCreatorScript,
  submitCreatorVideo,
} from "@/lib/collaboration/brief-bridge";
import {
  getCreatorPerformance,
  hasCreatorPerformance,
  publishCreatorPerformance,
  type CreatorPerformanceSnapshot,
} from "@/lib/collaboration/creator-performance";
import {
  getVersionsForPlatform,
  initContentDraft,
  mapContentToLegacy,
} from "@/lib/content/utils";
import { patchDeliverySlot } from "@/lib/darren/utils";
import { getAgentService } from "@/lib/services";
import { flattenScriptsForAudit } from "@/lib/utils";
import type {
  BriefInboxItem,
  BriefPackageSnapshot,
  CreatorWorkspaceState,
} from "@/lib/types/collaboration";
import { DEFAULT_KOL_DELIVERIES } from "@/lib/types/darren";
import type { ContentData, ContentDraftState, ContentPlatformKey, ContentStyleKey } from "@/lib/types/content";
import { DEFAULT_CONTENT_DRAFT } from "@/lib/types/content";
import type { GeneratedScripts, RiskItem, WorkflowContext } from "@/lib/types";

function buildShootingScriptText(scripts: GeneratedScripts | null): string {
  if (!scripts?.douyin_script?.scenes?.length) return "";
  return scripts.douyin_script.scenes
    .map((s) => `[${s.time}] ${s.visual}\n口播：${s.copy}`)
    .join("\n\n");
}

function defaultPlatform(brief: BriefPackageSnapshot): ContentPlatformKey {
  if (brief.platform.includes("小红书")) return "xiaohongshu";
  if (brief.platform.includes("直播")) return "live";
  return "douyin";
}

function workspaceFromBrief(briefId: string): CreatorWorkspaceState {
  return {
    brief_id: briefId,
    phase: "create",
    active_platform: "douyin",
    active_style: "seeding",
    draft: DEFAULT_CONTENT_DRAFT,
    content_data: null,
    video_url: "",
    video_voiceover: "",
    preview_scene_index: 0,
    compliance_score: null,
    blocked: false,
    submitted: false,
    updated_at: new Date().toISOString(),
  };
}

export function CreatorWorkbench() {
  const [inbox, setInbox] = useState<BriefInboxItem[]>([]);
  const [pickId, setPickId] = useState("");
  const [activeBriefId, setActiveBriefId] = useState<string | null>(null);

  const [brief, setBrief] = useState<BriefPackageSnapshot | null>(null);
  const [phase, setPhase] = useState<CreatorPhase>("create");
  const [contentData, setContentData] = useState<ContentData | null>(null);
  const [draft, setDraft] = useState<ContentDraftState>(DEFAULT_CONTENT_DRAFT);
  const [activePlatform, setActivePlatform] = useState<ContentPlatformKey>("douyin");
  const [activeStyle, setActiveStyle] = useState<ContentStyleKey>("seeding");
  const [scripts, setScripts] = useState<GeneratedScripts | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [complianceScore, setComplianceScore] = useState<number | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [riskItems, setRiskItems] = useState<RiskItem[]>([]);
  const [videoUrl, setVideoUrl] = useState("");
  const [previewSceneIndex, setPreviewSceneIndex] = useState(0);
  const [scriptSubmitted, setScriptSubmitted] = useState(false);
  const [videoSubmitted, setVideoSubmitted] = useState(false);
  const [reviewTick, setReviewTick] = useState(0);
  const [complianceBridge, setComplianceBridge] = useState<CreatorScriptComplianceBridge | null>(
    null
  );
  const [performanceData, setPerformanceData] = useState<CreatorPerformanceSnapshot | null>(null);
  const [briefOpen, setBriefOpen] = useState(true);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipSaveRef = useRef(false);

  const reloadInbox = useCallback(() => {
    const items = listBriefInbox();
    setInbox(items);
    setPickId((prev) => prev || items[0]?.brief_id || "");
  }, []);

  useEffect(() => {
    reloadInbox();
  }, [reloadInbox]);

  useEffect(() => {
    const syncFromBridge = () => {
      reloadInbox();
      if (activeBriefId && !getBriefFromInbox(activeBriefId)) {
        setActiveBriefId(null);
        setBrief(null);
      }
    };
    window.addEventListener(CREATOR_SUBMISSION_EVENT, syncFromBridge);
    return () => window.removeEventListener(CREATOR_SUBMISSION_EVENT, syncFromBridge);
  }, [activeBriefId, reloadInbox]);

  useEffect(() => {
    if (phase !== "create") setComplianceBridge(null);
  }, [phase]);

  const productId = brief?.product_id;

  const scriptApprovedByOps = useMemo(
    () => (activeBriefId ? isScriptApprovedByOps(activeBriefId, productId) : false),
    [activeBriefId, productId, reviewTick]
  );

  const videoApprovedByOps = useMemo(
    () => (activeBriefId ? isVideoApprovedByOps(activeBriefId, productId) : false),
    [activeBriefId, productId, reviewTick]
  );

  const analyticsUnlocked = videoApprovedByOps;

  const scriptReviewStatus = useMemo(
    () => (activeBriefId ? getScriptReviewStatus(activeBriefId, productId) : "empty"),
    [activeBriefId, productId, reviewTick]
  );

  useEffect(() => {
    if (!activeBriefId) return;
    const poll = () => setReviewTick((t) => t + 1);
    const id = setInterval(poll, 2500);
    const onStorage = (e: StorageEvent) => {
      if (
        e.key === "nutrigrowth-delivery-review-mirror" ||
        e.key === "nutrigrowth-creator-submissions"
      ) {
        poll();
      }
    };
    const onReviewMirror = () => poll();
    window.addEventListener(REVIEW_MIRROR_EVENT, onReviewMirror);
    window.addEventListener("storage", onStorage);
    return () => {
      clearInterval(id);
      window.removeEventListener(REVIEW_MIRROR_EVENT, onReviewMirror);
      window.removeEventListener("storage", onStorage);
    };
  }, [activeBriefId]);

  useEffect(() => {
    if (!activeBriefId || !brief) return;
    if (!analyticsUnlocked) return;
    if (!getCreatorPerformance(activeBriefId)) {
      publishCreatorPerformance(brief);
    }
    setPerformanceData(getCreatorPerformance(activeBriefId));
  }, [activeBriefId, brief, analyticsUnlocked, reviewTick]);

  useEffect(() => {
    if (videoApprovedByOps && phase === "video") {
      setPhase("analytics");
    }
  }, [videoApprovedByOps, phase]);

  useEffect(() => {
    if (scriptApprovedByOps && phase === "create" && scriptSubmitted) {
      setPhase("video");
    }
  }, [scriptApprovedByOps, scriptSubmitted, phase]);

  const applyWorkspace = useCallback(
    (ws: CreatorWorkspaceState, snapshot: BriefPackageSnapshot) => {
      skipSaveRef.current = true;
      const normalizedPhase = normalizeCreatorPhase(ws.phase);
      const approved = isVideoApprovedByOps(snapshot.brief_id, snapshot.product_id);
      setPhase(
        normalizedPhase === "analytics" && !approved ? "video" : normalizedPhase
      );
      setActivePlatform(ws.active_platform);
      setActiveStyle(ws.active_style);
      setDraft(ws.draft ?? DEFAULT_CONTENT_DRAFT);
      setContentData(ws.content_data);
      setVideoUrl(ws.video_url);
      setPreviewSceneIndex(ws.preview_scene_index);
      setComplianceScore(ws.compliance_score);
      setBlocked(ws.blocked);
      const sub = getCreatorSubmission(snapshot.brief_id);
      setScriptSubmitted(
        !!sub?.kol_deliveries.shooting_script.text.trim() &&
          sub.kol_deliveries.shooting_script.review_status !== "empty"
      );
      setVideoSubmitted(hasVideoDelivery(snapshot.brief_id, snapshot.product_id));
      if (approved && !getCreatorPerformance(snapshot.brief_id)) {
        publishCreatorPerformance(snapshot);
      }
      setPerformanceData(getCreatorPerformance(snapshot.brief_id));
      setBriefOpen(!ws.content_data);
      if (ws.content_data) {
        const legacy = mapContentToLegacy(ws.content_data, ws.draft ?? DEFAULT_CONTENT_DRAFT);
        setScripts({
          xiaohongshu_copy: legacy.xiaohongshu_copy,
          douyin_script: legacy.douyin_script,
          live_script: legacy.live_script,
        });
      } else {
        setScripts(null);
      }
      setTimeout(() => {
        skipSaveRef.current = false;
      }, 0);
    },
    []
  );

  const enterBrief = (briefId: string) => {
    const snapshot = getBriefFromInbox(briefId);
    if (!snapshot) return;
    const ws = loadCreatorWorkspace(briefId) ?? {
      ...workspaceFromBrief(briefId),
      active_platform: defaultPlatform(snapshot),
    };
    setActiveBriefId(briefId);
    setBrief(snapshot);
    applyWorkspace(ws, snapshot);
  };

  const exitToInbox = () => {
    setActiveBriefId(null);
    setBrief(null);
    reloadInbox();
  };

  const handlePhaseChange = (next: CreatorPhase) => {
    if (next === "video" && !scriptApprovedByOps) return;
    if (next === "analytics" && !analyticsUnlocked) return;
    setPhase(next);
  };

  const baseCtx = useMemo(
    () => (brief ? briefSnapshotToWorkflowContext(brief) : null),
    [brief]
  );

  const runCtx = useMemo((): WorkflowContext | null => {
    if (!baseCtx) return null;
    const platform =
      activePlatform === "xiaohongshu"
        ? "xiaohongshu"
        : activePlatform === "live"
          ? "live"
          : "douyin";
    return { ...baseCtx, platform, darren_style: activeStyle };
  }, [baseCtx, activePlatform, activeStyle]);

  const whitelistTerms = brief?.compliant_claims ?? [];

  const syncScripts = useCallback((data: ContentData, d: ContentDraftState) => {
    const legacy = mapContentToLegacy(data, d);
    setScripts({
      xiaohongshu_copy: legacy.xiaohongshu_copy,
      douyin_script: legacy.douyin_script,
      live_script: legacy.live_script,
    });
  }, []);

  useEffect(() => {
    if (contentData) syncScripts(contentData, draft);
  }, [contentData, draft, syncScripts]);

  useEffect(() => {
    if (!activeBriefId || skipSaveRef.current) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      const state: CreatorWorkspaceState = {
        brief_id: activeBriefId,
        phase,
        active_platform: activePlatform,
        active_style: activeStyle,
        draft,
        content_data: contentData,
        video_url: videoUrl,
        video_voiceover: "",
        preview_scene_index: previewSceneIndex,
        compliance_score: complianceScore,
        blocked,
        submitted: videoSubmitted,
        updated_at: new Date().toISOString(),
      };
      saveCreatorWorkspace(state);
    }, 400);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [
    activeBriefId,
    phase,
    activePlatform,
    activeStyle,
    draft,
    contentData,
    videoUrl,
    previewSceneIndex,
    complianceScore,
    blocked,
    videoSubmitted,
  ]);

  const handleGenerate = async () => {
    if (!runCtx) return;
    setIsRunning(true);
    setComplianceScore(null);
    setBlocked(false);
    setRiskItems([]);
    try {
      const service = getAgentService();
      const out = await service.runContent(runCtx);
      if (out.data) {
        const data = { ...out.data, platform: activePlatform, darren_style: activeStyle };
        const nextDraft = initContentDraft(data);
        const versions = getVersionsForPlatform(data, activePlatform);
        const rec = versions.find((v) => v.is_recommended) ?? versions[0];
        if (rec) nextDraft.selected_version_id = rec.version_id;
        setContentData(data);
        setDraft(nextDraft);
        syncScripts(data, nextDraft);
        setBriefOpen(false);
      }
    } finally {
      setIsRunning(false);
    }
  };

  const handleSelfCheck = async () => {
    if (!runCtx) return;
    const auditText =
      phase === "video"
        ? [videoUrl, flattenScriptsForAudit(scripts ?? undefined)].filter(Boolean).join("\n")
        : flattenScriptsForAudit(scripts ?? undefined);
    if (!auditText.trim()) return;
    setIsRunning(true);
    try {
      const service = getAgentService();
      const report = await service.runCompliance(auditText, runCtx);
      setComplianceScore(report.compliance_score);
      setBlocked(report.blocked_flag);
      setRiskItems(report.risk_items ?? []);
    } finally {
      setIsRunning(false);
    }
  };

  const handleSubmitScript = () => {
    if (!brief || !scripts) return;
    const now = new Date().toISOString();
    let deliveries = { ...DEFAULT_KOL_DELIVERIES };

    deliveries = patchDeliverySlot(deliveries, "shooting_script", {
      text: buildShootingScriptText(scripts),
      review_status: "submitted",
      submitted_at: now,
      compliance_score: complianceScore ?? undefined,
      blocked_flag: blocked,
    });
    deliveries = patchDeliverySlot(deliveries, "xiaohongshu_copy", {
      text: scripts.xiaohongshu_copy ?? "",
      review_status: "submitted",
      submitted_at: now,
    });

  submitCreatorScript({
      brief_id: brief.brief_id,
      product_id: brief.product_id,
      session_id: brief.session_id,
      kol_deliveries: deliveries,
      creator_self_check_score: complianceScore ?? undefined,
    });
    setScriptSubmitted(true);
    setReviewTick((t) => t + 1);
    reloadInbox();
  };

  const handleGenerateVideo = async () => {
    if (!brief) return;
    setIsGeneratingVideo(true);
    try {
      await new Promise((r) => setTimeout(r, 800));
      setVideoUrl(`https://mock-cdn.example.com/kol/${brief.brief_id.slice(0, 8)}.mp4`);
    } finally {
      setIsGeneratingVideo(false);
    }
  };

  const handleSubmitVideo = () => {
    if (!brief) return;
    const now = new Date().toISOString();
    submitCreatorVideo(
      brief.brief_id,
      brief.session_id,
      brief.product_id,
      {
        text: "",
        video_url: videoUrl,
        review_status: "submitted",
        submitted_at: now,
        compliance_score: complianceScore ?? undefined,
        blocked_flag: blocked,
      },
      complianceScore ?? undefined
    );
    setVideoSubmitted(true);
    setReviewTick((t) => t + 1);
    reloadInbox();
  };

  const handlePlatformChange = (p: ContentPlatformKey) => {
    setActivePlatform(p);
    if (contentData) {
      const versions = getVersionsForPlatform(contentData, p);
      const rec = versions.find((v) => v.is_recommended) ?? versions[0];
      if (rec) setDraft((d) => ({ ...d, selected_version_id: rec.version_id }));
    }
  };

  useEffect(() => {
    if (!activeBriefId || !brief) return;
    setPerformanceData(getCreatorPerformance(activeBriefId));
  }, [activeBriefId, brief, videoSubmitted, reviewTick]);

  const scriptReady = !!scripts?.douyin_script?.scenes?.length || !!scripts?.xiaohongshu_copy;
  const videoReady = !!videoUrl.trim();
  const analyticsReady = analyticsUnlocked && hasCreatorPerformance(activeBriefId ?? "");
  const showPreview = phase === "video";
  const showComplianceAside = phase === "create" && !!contentData;
  const previewPlatform =
    phase === "video" || activePlatform === "douyin" ? "douyin" : "xiaohongshu";
  const previewSceneCopy = scripts?.douyin_script?.scenes?.[previewSceneIndex]?.copy;

  const canSubmitScript =
    scriptReady &&
    complianceScore !== null &&
    !blocked &&
    complianceScore >= 60 &&
    (scriptReviewStatus === "empty" || scriptReviewStatus === "rejected");

  if (!activeBriefId) {
    return (
      <div className="flex h-full w-full">
        <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
          {inbox.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white py-16 text-center">
              <p className="text-lg font-semibold text-slate-900">暂无合作 Brief</p>
              <Link
                href="/workflow/internal"
                className="mt-6 inline-block rounded-md bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700"
              >
                前往内部协同 →
              </Link>
            </div>
          ) : (
            <CreatorBriefSelectPanel
              briefs={inbox}
              selectedId={pickId}
              onSelect={setPickId}
              onEnter={() => enterBrief(pickId)}
            />
          )}
        </div>
      </div>
    );
  }

  if (!brief) return null;

  return (
    <div className="flex h-full w-full">
      <aside className="flex h-full w-52 shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-white">
        <div className="shrink-0 border-b border-slate-100 px-3 py-2.5">
          <h1 className="text-sm font-bold text-slate-900">达人媒介工作台</h1>
        </div>
        <nav className="shrink-0 px-1.5 py-2">
          <CreatorStepper
            phase={phase}
            onPhaseChange={handlePhaseChange}
            scriptReady={scriptReady}
            videoReady={videoReady}
            scriptApprovedByOps={scriptApprovedByOps}
            analyticsReady={analyticsReady}
            analyticsUnlocked={analyticsUnlocked}
          />
        </nav>
        <div className="mt-auto shrink-0 border-t border-slate-100 p-2">
          <button
            type="button"
            onClick={exitToInbox}
            className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-left text-[10px] text-slate-700 hover:bg-slate-50"
          >
            ← 返回 Brief 列表
          </button>
          <p className="mt-2 truncate px-1 text-[10px] font-medium text-slate-800">
            {brief.product_name}
          </p>
          <p className="truncate px-1 font-mono text-[9px] text-slate-400">{brief.brief_id}</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="shrink-0 flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2 text-[10px] text-slate-600">
          <span className="font-medium text-slate-900">{brief.product_name}</span>
          <span className="text-slate-400">·</span>
          <span>{brief.category}</span>
          <span className="text-slate-400">·</span>
          <span>
            主推 <span className="font-medium">{brief.primary_kol_name ?? "—"}</span>
          </span>
          <span className="text-slate-400">·</span>
          <span>{brief.platform}</span>
          {brief.deadline && (
            <>
              <span className="text-slate-400">·</span>
              <span className="text-amber-800">截止 {brief.deadline}</span>
            </>
          )}
        </div>

        <div className="flex min-h-0 flex-1 overflow-hidden px-2 py-2">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {phase === "create" && (
              <>
                <div className="mx-2 mt-2 shrink-0">
                  <CollapsibleSection
                    title="合作 Brief"
                    subtitle={
                      briefOpen
                        ? `${brief.primary_kol_name ?? "—"} · ${brief.platform}`
                        : brief.product_name
                    }
                    open={briefOpen}
                    onOpenChange={setBriefOpen}
                  >
                    <CreatorBriefGrid brief={brief} hideHeader />
                  </CollapsibleSection>
                </div>
                {scriptReviewStatus === "submitted" && !scriptApprovedByOps && (
                  <div className="mx-2 mt-2 shrink-0 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                    待审核
                  </div>
                )}
                {scriptReviewStatus === "rejected" && (
                  <div className="mx-2 mt-2 shrink-0 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800">
                    已驳回
                  </div>
                )}
                {scriptApprovedByOps && phase === "create" && (
                  <div className="mx-2 mt-2 flex shrink-0 items-center justify-end gap-2 rounded-md border border-brand-200 bg-brand-50 px-3 py-2">
                    <button
                      type="button"
                      onClick={() => setPhase("video")}
                      className="shrink-0 rounded bg-brand-600 px-2.5 py-1 text-[10px] text-white hover:bg-brand-700"
                    >
                      进入成片对照 →
                    </button>
                  </div>
                )}
                <div className="min-h-0 flex-1 overflow-hidden px-2 pb-2 pt-2">
                  <CreatorScriptPanel
                    embedded
                    complianceExternal
                    onComplianceBridge={setComplianceBridge}
                    contentData={contentData}
                    draft={draft}
                    activePlatform={activePlatform}
                    activeStyle={activeStyle}
                    whitelistTerms={whitelistTerms}
                    isRunning={isRunning}
                    agentScore={complianceScore ?? undefined}
                    riskItems={riskItems}
                    onGenerate={handleGenerate}
                    onPlatformChange={handlePlatformChange}
                    onStyleChange={setActiveStyle}
                    onDraftChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
                    onDataChange={(updater) => {
                      setContentData((prev) => (prev ? updater(prev) : prev));
                    }}
                    onRunSelfCheck={handleSelfCheck}
                  />
                </div>
              </>
            )}

            {phase === "video" && (
              <div className="h-full overflow-y-auto p-2">
                <CreatorVideoPanel
                  contentData={contentData}
                  draft={draft}
                  scripts={scripts}
                  videoBriefing={brief.video_briefing}
                  videoUrl={videoUrl}
                  previewSceneIndex={previewSceneIndex}
                  onVideoUrlChange={setVideoUrl}
                  onPreviewSceneChange={setPreviewSceneIndex}
                />
              </div>
            )}

            {phase === "analytics" && (
              <CreatorDataDashboard data={performanceData} videoUnlocked={analyticsUnlocked} />
            )}
          </div>

          {showComplianceAside && (
            <aside className="ml-2 flex w-[280px] shrink-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              {complianceBridge?.showDouyinCompliance ? (
                <ComplianceEmbedPanel
                  score={complianceBridge.score}
                  hits={complianceBridge.hits}
                  focusedSceneId={complianceBridge.focusedSceneId}
                  onLocateScene={complianceBridge.locateScene}
                  onFixAll={complianceBridge.fixAllBlocked}
                  agentScore={complianceBridge.agentScore}
                  riskItems={complianceBridge.riskItems}
                  onRunAgentCheck={handleSelfCheck}
                  agentCheckRunning={isRunning}
                  agentCheckDisabled={!contentData}
                />
              ) : (
                <div className="flex h-full min-h-0 flex-col overflow-hidden">
                  <div className="shrink-0 border-b border-slate-100 bg-slate-50 px-3 py-2">
                    <p className="text-xs font-semibold text-slate-800">⚖️ 合规审核</p>
                  </div>
                  <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
                    {complianceScore !== null && (
                      <div className="rounded border border-slate-100 bg-slate-50/80 p-2">
                        <p className="text-[10px] font-medium text-slate-700">合规状态总览</p>
                        <p
                          className={`mt-1 text-xs ${
                            blocked || complianceScore < 60 ? "text-red-800" : "text-brand-800"
                          }`}
                        >
                          Agent 评分 {complianceScore}/100
                        </p>
                      </div>
                    )}
                  </div>
                  <div className="shrink-0 border-t border-slate-100 p-2">
                    <button
                      type="button"
                      disabled={isRunning || !contentData}
                      onClick={handleSelfCheck}
                      className="w-full rounded-md border border-brand-300 bg-brand-50 px-2 py-1.5 text-[10px] font-medium text-brand-800 hover:bg-brand-100 disabled:opacity-40"
                    >
                      {isRunning ? "检测中…" : "Agent 合规自检"}
                    </button>
                  </div>
                </div>
              )}
            </aside>
          )}

          {showPreview && (
            <aside className="ml-2 flex w-[280px] shrink-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="shrink-0 border-b border-slate-100 px-3 py-2">
                <p className="text-xs font-semibold text-slate-800">成片效果 · 对照剧本</p>
              </div>
              <div className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto p-3">
                <ContentPreviewPanel
                  size="wide"
                  platform={previewPlatform}
                  scripts={scripts}
                  productName={brief.product_name}
                  kolName={brief.primary_kol_name}
                  sceneIndex={previewSceneIndex}
                  overrideCopy={phase === "video" ? previewSceneCopy : undefined}
                />
              </div>
            </aside>
          )}
        </div>

        <footer className="shrink-0 flex flex-wrap items-center gap-2 border-t border-slate-100 bg-white px-4 py-2">
          {phase === "create" && (
            <div className="ml-auto flex flex-wrap gap-2">
              {!contentData && (
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={handleGenerate}
                  className="rounded-md bg-brand-600 px-3 py-1.5 text-xs text-white hover:bg-brand-700 disabled:opacity-50"
                >
                  {isRunning ? "生成中…" : "AI 生成剧本"}
                </button>
              )}
              <button
                type="button"
                disabled={!canSubmitScript}
                onClick={handleSubmitScript}
                className="rounded-md bg-brand-600 px-3 py-1.5 text-xs text-white hover:bg-brand-700 disabled:opacity-40"
              >
                {scriptSubmitted && scriptReviewStatus === "submitted"
                  ? "已提交 · 待审核"
                  : scriptReviewStatus === "approved"
                    ? "剧本已通过"
                    : "提交剧本审核"}
              </button>
            </div>
          )}

          {phase === "video" && (
            <>
              <button
                type="button"
                disabled={isGeneratingVideo}
                onClick={handleGenerateVideo}
                className="rounded-md border border-brand-300 bg-brand-50 px-3 py-1.5 text-xs text-brand-800 disabled:opacity-40"
              >
                {isGeneratingVideo ? "生成中…" : "生成视频"}
              </button>
              <button
                type="button"
                disabled={isRunning || !videoReady}
                onClick={handleSelfCheck}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs hover:bg-slate-50 disabled:opacity-40"
              >
                成片合规自检
              </button>
              {complianceScore !== null && (
                <span
                  className={`rounded px-2 py-0.5 text-[10px] ${
                    blocked || complianceScore < 60
                      ? "bg-red-50 text-red-800"
                      : "bg-brand-50 text-brand-800"
                  }`}
                >
                  {complianceScore}/100
                </span>
              )}
              <div className="ml-auto flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!videoReady || videoSubmitted || blocked}
                  onClick={handleSubmitVideo}
                  className="rounded-md bg-brand-600 px-3 py-1.5 text-xs text-white hover:bg-brand-700 disabled:opacity-40"
                >
                  {videoSubmitted ? "成片已提交 ✓" : "提交成片"}
                </button>
              </div>
            </>
          )}

          {phase === "analytics" && analyticsUnlocked && (
            <div className="ml-auto">
              <button
                type="button"
                onClick={() => setPhase("video")}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs hover:bg-slate-50"
              >
                ← 返回成片对照
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}
