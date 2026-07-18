"use client";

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
  getRememberedCreatorBriefId,
  getScriptReviewStatus,
  hasVideoDelivery,
  isScriptApprovedByOps,
  isVideoApprovedByOps,
  listBriefInbox,
  loadCreatorWorkspace,
  normalizeCreatorPhase,
  rememberActiveCreatorBrief,
  resolveCreatorPhaseForBrief,
  CREATOR_SUBMISSION_EVENT,
  REVIEW_MIRROR_EVENT,
  saveCreatorWorkspace,
  submitCreatorScript,
  submitCreatorVideo,
} from "@/lib/collaboration/brief-bridge";
import { notifyCreatorSubmissionToFeishu } from "@/lib/feishu/notify-creator-submission";
import {
  getCreatorPerformance,
  hasCreatorPerformance,
  publishCreatorPerformance,
  type CreatorPerformanceSnapshot,
} from "@/lib/collaboration/creator-performance";
import { hydrateContentContextFromMockDb } from "@/lib/content/hydrate-context";
import {
  getVersionsForPlatform,
  initContentDraft,
  mapContentToLegacy,
} from "@/lib/content/utils";
import { patchDeliverySlot } from "@/lib/darren/utils";
import { buildCreatorDeliveryScript } from "@/lib/darren/delivery-script";
import { getAgentService, setClientLlmConfigured, assertManualAgentExecutionAllowed, ManualAgentRequiresLlmError } from "@/lib/services";
import { useAgentRuntimeStatus } from "@/lib/hooks/use-agent-runtime-status";
import {
  resolveScriptForbiddenTerms,
  runScriptForbiddenWordCheck,
} from "@/lib/content/script-forbidden-check";
import { computeComplianceScore, scanPlainTextForbiddenTerms } from "@/lib/content/scene-compliance";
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
  const agentRuntime = useAgentRuntimeStatus();
  const agentRunBlocked = !agentRuntime.llm_configured;
  const [agentError, setAgentError] = useState<string | null>(null);
  const [inbox, setInbox] = useState<BriefInboxItem[]>([]);
  const [pickId, setPickId] = useState("");
  const [activeBriefId, setActiveBriefId] = useState<string | null>(null);

  const [brief, setBrief] = useState<BriefPackageSnapshot | null>(null);
  const [phase, setPhase] = useState<CreatorPhase>("select");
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
    setClientLlmConfigured(agentRuntime.llm_configured);
  }, [agentRuntime.llm_configured]);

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
  }, []);

  useEffect(() => {
    if (!activeBriefId || !brief) return;
    if (!analyticsUnlocked) return;
    if (!getCreatorPerformance(activeBriefId)) {
      publishCreatorPerformance(brief);
    }
    setPerformanceData(getCreatorPerformance(activeBriefId));
  }, [activeBriefId, brief, analyticsUnlocked, reviewTick]);

  const applyWorkspace = useCallback(
    (ws: CreatorWorkspaceState, snapshot: BriefPackageSnapshot) => {
      skipSaveRef.current = true;
      const nextPhase = resolveCreatorPhaseForBrief(
        snapshot.brief_id,
        snapshot.product_id,
        ws.phase
      );
      const videoApproved = isVideoApprovedByOps(snapshot.brief_id, snapshot.product_id);
      setPhase(nextPhase);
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
      if (videoApproved && !getCreatorPerformance(snapshot.brief_id)) {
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

  const enterBrief = useCallback(
    (briefId: string) => {
      const snapshot = getBriefFromInbox(briefId);
      if (!snapshot) return;
      const ws = loadCreatorWorkspace(briefId) ?? {
        ...workspaceFromBrief(briefId),
        active_platform: defaultPlatform(snapshot),
      };
      rememberActiveCreatorBrief(briefId);
      setPickId(briefId);
      setActiveBriefId(briefId);
      setBrief(snapshot);
      applyWorkspace(ws, snapshot);
    },
    [applyWorkspace]
  );

  const restoredSessionRef = useRef(false);
  useEffect(() => {
    if (restoredSessionRef.current) return;
    const remembered = getRememberedCreatorBriefId();
    if (!remembered) return;
    restoredSessionRef.current = true;
    enterBrief(remembered);
  }, [enterBrief]);

  const handleEnterBrief = () => {
    if (!pickId) return;
    enterBrief(pickId);
  };

  const handlePhaseChange = (next: CreatorPhase) => {
    if (next === "select") {
      setPhase("select");
      return;
    }
    if (!activeBriefId || !brief) return;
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
    // Brief 若缺 insight_confirmed 等上游字段（旧快照），用 Mock DB 补齐以通过内容 Agent 门禁
    return hydrateContentContextFromMockDb({
      ...baseCtx,
      platform,
      darren_style: activeStyle,
    });
  }, [baseCtx, activePlatform, activeStyle]);

  const whitelistTerms = brief?.compliant_claims ?? [];

  const forbiddenTerms = useMemo(
    () =>
      resolveScriptForbiddenTerms({
        briefForbidden: brief?.forbidden_claims,
        ctxForbidden: runCtx?.forbidden_claims,
        nutritionRedlines: runCtx?.nutrition_data?.redline_claims,
      }),
    [brief?.forbidden_claims, runCtx?.forbidden_claims, runCtx?.nutrition_data?.redline_claims]
  );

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
    if (!activeBriefId || skipSaveRef.current || phase === "select") return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      const state: CreatorWorkspaceState = {
        brief_id: activeBriefId,
        phase: normalizeCreatorPhase(phase),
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
    try {
      assertManualAgentExecutionAllowed();
    } catch (e) {
      setAgentError(e instanceof ManualAgentRequiresLlmError ? e.message : "需要配置 LLM API");
      return;
    }
    setAgentError(null);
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
    } catch (e) {
      setAgentError(e instanceof Error ? e.message : "内容生成失败");
    } finally {
      setIsRunning(false);
    }
  };

  const applyForbiddenWordCheck = useCallback(
    (extraText = "") => {
      if (extraText.trim()) {
        const hits = scanPlainTextForbiddenTerms(extraText, forbiddenTerms);
        const score = computeComplianceScore(hits);
        setComplianceScore(score);
        setBlocked(hits.some((h) => h.status === "blocked" && !h.confirmed));
        setRiskItems([]);
        return;
      }
      const result = runScriptForbiddenWordCheck({
        contentData,
        draft,
        scripts,
        activePlatform,
        whitelistTerms,
        forbiddenTerms,
      });
      setComplianceScore(result.score);
      setBlocked(result.blocked);
      setRiskItems([]);
    },
    [contentData, draft, scripts, activePlatform, whitelistTerms, forbiddenTerms]
  );

  useEffect(() => {
    if (phase !== "create" || !contentData) {
      if (phase === "create" && !contentData) {
        setComplianceScore(null);
        setBlocked(false);
        setRiskItems([]);
      }
      return;
    }
    applyForbiddenWordCheck();
  }, [phase, contentData, draft, scripts, activePlatform, forbiddenTerms, whitelistTerms, applyForbiddenWordCheck]);

  const handleSelfCheck = () => {
    if (phase === "video") {
      const auditText = [videoUrl, flattenScriptsForAudit(scripts ?? undefined)]
        .filter(Boolean)
        .join("\n");
      if (!auditText.trim()) return;
      applyForbiddenWordCheck(auditText);
      return;
    }
    if (!contentData && !scripts) return;
    applyForbiddenWordCheck();
  };

  const handleSubmitScript = () => {
    if (!brief || !scripts) return;
    const now = new Date().toISOString();
    const built = buildCreatorDeliveryScript(scripts, activePlatform);
    if (!built) return;

    const deliveries = patchDeliverySlot({ ...DEFAULT_KOL_DELIVERIES }, "shooting_script", {
      text: built.text,
      platform: built.platform,
      review_status: "submitted",
      submitted_at: now,
      compliance_score: complianceScore ?? undefined,
      blocked_flag: blocked,
    });

    submitCreatorScript({
      brief_id: brief.brief_id,
      product_id: brief.product_id,
      session_id: brief.session_id,
      kol_deliveries: deliveries,
      creator_self_check_score: complianceScore ?? undefined,
    });
    void notifyCreatorSubmissionToFeishu(
      "script",
      brief,
      {
        brief_id: brief.brief_id,
        product_id: brief.product_id,
        session_id: brief.session_id,
        submitted_at: now,
        kol_deliveries: deliveries,
        creator_self_check_score: complianceScore ?? undefined,
      }
    );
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
    void notifyCreatorSubmissionToFeishu("video", brief, {
      brief_id: brief.brief_id,
      product_id: brief.product_id,
      session_id: brief.session_id,
      submitted_at: now,
      kol_deliveries: {
        ...DEFAULT_KOL_DELIVERIES,
        video: {
          text: "",
          video_url: videoUrl,
          review_status: "submitted",
          submitted_at: now,
          compliance_score: complianceScore ?? undefined,
          blocked_flag: blocked,
        },
      },
      creator_self_check_score: complianceScore ?? undefined,
    });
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
    if (activeBriefId) setPickId(activeBriefId);
  }, [activeBriefId]);

  useEffect(() => {
    if (!activeBriefId && phase !== "select") {
      setPhase("select");
    }
  }, [activeBriefId, phase]);

  useEffect(() => {
    if (phase !== "select" && activeBriefId && !brief) {
      setPhase("select");
    }
  }, [phase, activeBriefId, brief]);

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

  const isSelectPhase = phase === "select";
  const briefSelected = !!activeBriefId && !!brief;

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden">
      <aside className="flex h-full min-h-0 w-52 shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-white">
        <div className="shrink-0 border-b border-slate-100 px-3 py-2.5">
          <p className="text-[10px] font-medium text-violet-700">Path 2 · 达人创作</p>
          <h1 className="text-sm font-bold text-slate-900">达人媒介工作台</h1>
        </div>
        <nav className="shrink-0 px-1.5 py-2">
          <CreatorStepper
            phase={phase}
            onPhaseChange={handlePhaseChange}
            briefSelected={briefSelected}
            scriptReady={scriptReady}
            videoReady={videoReady}
            scriptApprovedByOps={scriptApprovedByOps}
            analyticsReady={analyticsReady}
            analyticsUnlocked={analyticsUnlocked}
          />
        </nav>
        {brief && (
          <div className="mt-auto shrink-0 border-t border-slate-100 p-2">
            <p className="truncate px-1 text-[10px] font-medium text-slate-800">
              {brief.product_name}
            </p>
            <p className="truncate px-1 font-mono text-[9px] text-slate-400">{brief.brief_id}</p>
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {brief && !isSelectPhase && (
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
        )}

        {agentError && (
          <div className="shrink-0 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
            {agentError}
          </div>
        )}

        {agentRunBlocked && brief && !isSelectPhase && (
          <div className="shrink-0 border-b border-slate-100 bg-slate-50 px-4 py-1.5 text-[10px] text-slate-600">
            单步 AI 生成需 API Key · Mock 完整流程请先在 Path 1 使用「一键跑通 Demo」
          </div>
        )}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden px-2 py-2">
          {isSelectPhase ? (
            <CreatorBriefSelectPanel
              briefs={inbox}
              selectedId={pickId}
              onSelect={setPickId}
              onEnter={handleEnterBrief}
            />
          ) : brief ? (
            <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
              <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                {phase === "create" && (
                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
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
                        forbiddenTerms={forbiddenTerms}
                        isRunning={isRunning}
                        agentRunBlocked={agentRunBlocked}
                        agentScore={undefined}
                        riskItems={[]}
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
                  </div>
                )}

                {phase === "video" && (
                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-2">
                    <CreatorVideoPanel
                      contentData={contentData}
                      draft={draft}
                      scripts={scripts}
                      videoBriefing={brief.video_briefing}
                      videoUrl={videoUrl}
                      previewSceneIndex={previewSceneIndex}
                      onVideoUrlChange={setVideoUrl}
                      onPreviewSceneChange={setPreviewSceneIndex}
                      complianceScore={complianceScore}
                      blocked={blocked}
                      selfCheckRunning={isRunning}
                    />
                  </div>
                )}

                {phase === "analytics" && (
                  <div className="min-h-0 flex-1 overflow-hidden">
                    <CreatorDataDashboard data={performanceData} videoUnlocked={analyticsUnlocked} />
                  </div>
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
                      agentScore={undefined}
                      riskItems={[]}
                      onRunAgentCheck={handleSelfCheck}
                      agentCheckRunning={false}
                      agentCheckDisabled={!contentData}
                      agentCheckLabel="重新扫描严禁词"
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
                              严禁词扫描 {complianceScore}/100
                            </p>
                          </div>
                        )}
                      </div>
                      <div className="shrink-0 border-t border-slate-100 p-2">
                        <button
                          type="button"
                          disabled={!contentData}
                          onClick={handleSelfCheck}
                          className="w-full rounded-md border border-brand-300 bg-brand-50 px-2 py-1.5 text-[10px] font-medium text-brand-800 hover:bg-brand-100 disabled:opacity-40"
                        >
                          严禁词合规检查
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
          ) : null}
        </div>

        {brief && !isSelectPhase && (
        <footer className="shrink-0 flex flex-wrap items-center gap-2 border-t border-slate-100 bg-white px-4 py-2">
          {phase === "create" && (
            <div className="ml-auto flex flex-wrap gap-2">
              {!contentData && (
                <button
                  type="button"
                  disabled={isRunning || agentRunBlocked}
                  title={agentRunBlocked ? "请配置 OPENAI_API_KEY" : undefined}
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
            <div className="ml-auto flex flex-wrap gap-2">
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
                disabled={!videoReady || videoSubmitted || blocked}
                onClick={handleSubmitVideo}
                className="rounded-md bg-brand-600 px-3 py-1.5 text-xs text-white hover:bg-brand-700 disabled:opacity-40"
              >
                {videoSubmitted ? "成片已提交 ✓" : "提交成片"}
              </button>
            </div>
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
        )}
      </div>
    </div>
  );
}
