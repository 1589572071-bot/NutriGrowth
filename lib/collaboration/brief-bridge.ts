import { getPrimaryKol } from "@/lib/darren/utils";
import { resolveScriptDeliverySlot } from "@/lib/darren/delivery-script";
import { buildDefaultVideoBriefing } from "@/lib/collaboration/video-briefing";
import type {
  BriefInboxItem,
  BriefPackageSnapshot,
  CreatorBriefStatus,
  CreatorSubmission,
  CreatorWorkspaceState,
} from "@/lib/types/collaboration";
import { DEFAULT_KOL_DELIVERIES } from "@/lib/types/darren";
import type { KolDeliveries } from "@/lib/types/darren";
import type { WorkflowContext } from "@/lib/types";

const ACTIVE_BRIEF_SESSION_KEY = "nutrigrowth-creator-active-brief";
const LEGACY_BRIEF_KEY = "nutrigrowth-brief-package";
const BRIEF_INBOX_KEY = "nutrigrowth-brief-inbox";
const SUBMISSIONS_KEY = "nutrigrowth-creator-submissions";
const WORKSPACES_KEY = "nutrigrowth-creator-workspaces";
const REVIEW_MIRROR_KEY = "nutrigrowth-delivery-review-mirror";
const INBOX_SEEDED_KEY = "nutrigrowth-brief-inbox-seeded";
const BRIDGE_VERSION_KEY = "nutrigrowth-bridge-version";
/** 协同桥数据结构变更时递增，自动清理旧 localStorage 避免链路错乱 */
const BRIDGE_VERSION = "2026-07-16-v3";
const PERFORMANCE_KEY = "nutrigrowth-creator-performance";
const LEGACY_SUBMISSION_KEY = "nutrigrowth-creator-submission";

export const COLLABORATION_STORAGE_KEYS = [
  BRIEF_INBOX_KEY,
  SUBMISSIONS_KEY,
  WORKSPACES_KEY,
  REVIEW_MIRROR_KEY,
  INBOX_SEEDED_KEY,
  PERFORMANCE_KEY,
  LEGACY_SUBMISSION_KEY,
  LEGACY_BRIEF_KEY,
  BRIDGE_VERSION_KEY,
] as const;
export const CREATOR_SUBMISSION_EVENT = "nutrigrowth-creator-submission";
export const REVIEW_MIRROR_EVENT = "nutrigrowth-delivery-review-mirror";

/** 同一产品使用稳定 Brief ID，避免内部协同与创作台 inbox 种子不一致 */
export function stableBriefId(productId: string): string {
  return `BRIEF-${productId.toUpperCase().replace(/-/g, "-")}`;
}

function notifyCreatorSubmissionChange(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CREATOR_SUBMISSION_EVENT));
}

/** 兼容旧版 phase 枚举 */
export function normalizeCreatorPhase(
  phase: string
): CreatorWorkspaceState["phase"] {
  if (phase === "brief" || phase === "script") return "create";
  if (phase === "submit") return "analytics";
  if (phase === "video" || phase === "analytics" || phase === "create") {
    return phase as CreatorWorkspaceState["phase"];
  }
  return "create";
}

/** 记住当前 Brief，便于从 Path 1 返回后恢复创作台会话 */
export function rememberActiveCreatorBrief(briefId: string): void {
  if (typeof window === "undefined" || !briefId) return;
  sessionStorage.setItem(ACTIVE_BRIEF_SESSION_KEY, briefId);
}

export function getRememberedCreatorBriefId(): string | null {
  if (typeof window === "undefined") return null;
  const id = sessionStorage.getItem(ACTIVE_BRIEF_SESSION_KEY);
  if (id && getBriefFromInbox(id)) return id;
  return null;
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  const raw = localStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(key, JSON.stringify(value));
}

function migrateLegacyBrief(inbox: BriefPackageSnapshot[]): BriefPackageSnapshot[] {
  if (typeof window === "undefined") return inbox;
  const raw = localStorage.getItem(LEGACY_BRIEF_KEY);
  if (!raw) return inbox;
  try {
    const legacy = JSON.parse(raw) as BriefPackageSnapshot;
    localStorage.removeItem(LEGACY_BRIEF_KEY);
    const idx = inbox.findIndex((b) => b.brief_id === legacy.brief_id);
    if (idx >= 0) {
      const next = [...inbox];
      next[idx] = { ...next[idx], ...legacy, published_at: legacy.published_at ?? new Date().toISOString() };
      return next;
    }
    return [{ ...legacy, published_at: legacy.published_at ?? new Date().toISOString() }, ...inbox];
  } catch {
    return inbox;
  }
}

function resolveBriefStatus(
  briefId: string,
  submissions: Record<string, CreatorSubmission>,
  workspaces: Record<string, CreatorWorkspaceState>
): CreatorBriefStatus {
  if (submissions[briefId]) return "submitted";
  const ws = workspaces[briefId];
  const phase = ws ? normalizeCreatorPhase(ws.phase) : "create";
  if (ws && (ws.content_data || phase !== "create" || ws.video_url || ws.video_voiceover)) {
    return "in_progress";
  }
  return "pending";
}

function migrateLegacyBriefIds(inbox: BriefPackageSnapshot[]): BriefPackageSnapshot[] {
  const idMap: Record<string, string> = {
    "BRIEF-NTL-DEMO-01": "BRIEF-NTL-CALCIUM-IRON-ZINC",
    "BRIEF-OXY-DEMO-02": "BRIEF-OXY-ENERGY-ARGININE",
  };
  return inbox.map((b) => {
    const nextId = idMap[b.brief_id];
    return nextId ? { ...b, brief_id: nextId } : b;
  });
}

function writeMirrorDeliveries(
  briefId: string,
  deliveries: KolDeliveries,
  productId?: string | null
): void {
  const mirror = readJson<Record<string, KolDeliveries>>(REVIEW_MIRROR_KEY, {});
  mirror[briefId] = deliveries;
  if (productId) mirror[stableBriefId(productId)] = deliveries;
  writeJson(REVIEW_MIRROR_KEY, mirror);
  window.dispatchEvent(new CustomEvent(REVIEW_MIRROR_EVENT));
}

/** 达人重新提交时，清除对应 slot 的旧运营审核镜像，避免「已通过」残留 */
function resetMirrorSlotsOnResubmit(
  briefId: string,
  productId: string | undefined,
  patch: Partial<KolDeliveries>
): void {
  if (typeof window === "undefined") return;
  const mirror = readJson<Record<string, KolDeliveries>>(REVIEW_MIRROR_KEY, {});
  const base = mirror[briefId] ?? { ...DEFAULT_KOL_DELIVERIES };
  const next: KolDeliveries = {
    shooting_script: patch.shooting_script ?? base.shooting_script,
    xiaohongshu_copy: patch.xiaohongshu_copy ?? base.xiaohongshu_copy,
    video: patch.video ?? base.video,
  };
  writeMirrorDeliveries(briefId, next, productId);
}

/** 清空 Path 1 ↔ Path 2 协同缓存（不写入 Mock Brief，达人收件箱由 confirmDarren 下发） */
export function resetCollaborationDemoData(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(SUBMISSIONS_KEY);
  localStorage.removeItem(WORKSPACES_KEY);
  localStorage.removeItem(REVIEW_MIRROR_KEY);
  localStorage.removeItem(PERFORMANCE_KEY);
  localStorage.removeItem(LEGACY_SUBMISSION_KEY);
  localStorage.removeItem(LEGACY_BRIEF_KEY);
  writeJson(BRIEF_INBOX_KEY, []);
  localStorage.removeItem(INBOX_SEEDED_KEY);
  localStorage.setItem(BRIDGE_VERSION_KEY, BRIDGE_VERSION);
  window.dispatchEvent(new CustomEvent(CREATOR_SUBMISSION_EVENT));
  window.dispatchEvent(new CustomEvent(REVIEW_MIRROR_EVENT));
}

/** 全局演示重置：清空协同桥 + 达人 Brief 收件箱 */
export function resetGlobalPlatformState(): void {
  resetCollaborationDemoData();
}

function ensureCollaborationBridgeFresh(): void {
  if (typeof window === "undefined") return;
  if (localStorage.getItem(BRIDGE_VERSION_KEY) === BRIDGE_VERSION) return;
  resetCollaborationDemoData();
}

function migrateLegacySubmissions(inbox: BriefPackageSnapshot[]): void {
  if (typeof window === "undefined") return;
  const submissions = readJson<Record<string, CreatorSubmission>>(SUBMISSIONS_KEY, {});
  const idMap: Record<string, string> = {
    "BRIEF-NTL-DEMO-01": "BRIEF-NTL-CALCIUM-IRON-ZINC",
    "BRIEF-OXY-DEMO-02": "BRIEF-OXY-ENERGY-ARGININE",
  };
  const productByBrief = Object.fromEntries(inbox.map((b) => [b.brief_id, b.product_id]));
  const next: Record<string, CreatorSubmission> = {};
  let changed = false;

  for (const [key, sub] of Object.entries(submissions)) {
    if (key.startsWith("product:")) continue;
    const newBriefId = idMap[sub.brief_id] ?? sub.brief_id;
    const productId =
      sub.product_id ?? productByBrief[newBriefId] ?? productByBrief[sub.brief_id] ?? "";
    const migrated: CreatorSubmission = {
      ...sub,
      brief_id: newBriefId,
      product_id: productId,
    };
    if (
      key !== newBriefId ||
      sub.brief_id !== newBriefId ||
      sub.product_id !== productId ||
      !submissions[`product:${productId}`]
    ) {
      changed = true;
    }
    next[newBriefId] = migrated;
    if (productId) next[`product:${productId}`] = migrated;
  }

  if (changed || Object.keys(next).length !== Object.keys(submissions).length) {
    writeJson(SUBMISSIONS_KEY, next);
  }
}

export function ensureBriefInboxSeeded(): void {
  if (typeof window === "undefined") return;
  ensureCollaborationBridgeFresh();
  let inbox = readJson<BriefPackageSnapshot[]>(BRIEF_INBOX_KEY, []);
  inbox = migrateLegacyBrief(inbox);
  inbox = migrateLegacyBriefIds(inbox);

  writeJson(BRIEF_INBOX_KEY, inbox);
  migrateLegacySubmissions(inbox);
}

export function listBriefInbox(): BriefInboxItem[] {
  ensureBriefInboxSeeded();
  const inbox = readJson<BriefPackageSnapshot[]>(BRIEF_INBOX_KEY, []);
  const submissions = readJson<Record<string, CreatorSubmission>>(SUBMISSIONS_KEY, {});
  const workspaces = readJson<Record<string, CreatorWorkspaceState>>(WORKSPACES_KEY, {});

  return inbox
    .map((b) => ({
      ...b,
      status: resolveBriefStatus(b.brief_id, submissions, workspaces),
    }))
    .sort((a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime());
}

export function getBriefFromInbox(briefId: string): BriefPackageSnapshot | null {
  return listBriefInbox().find((b) => b.brief_id === briefId) ?? null;
}

export function buildBriefSnapshotFromCtx(ctx: WorkflowContext): BriefPackageSnapshot | null {
  if (!ctx.product_id || !ctx.brief_id) return null;
  const primary =
    ctx.darren_data && ctx.darren_draft
      ? getPrimaryKol(ctx.darren_data, ctx.darren_draft)
      : undefined;
  const platform = ctx.darren_data?.tags_summary.platform ?? "抖音";
  const sceneCount = ctx.content_data?.versions?.[0]?.content
    ? "scenes" in ctx.content_data.versions[0].content
      ? ctx.content_data.versions[0].content.scenes.length
      : 5
    : 5;

  return {
    session_id: ctx.session_id,
    brief_id: ctx.brief_id,
    product_id: ctx.product_id,
    product_name: ctx.product_name,
    category: ctx.category,
    primary_kol_id: ctx.darren_draft?.primary_kol_id ?? null,
    primary_kol_name: primary?.kol_name ?? null,
    platform,
    darren_brief: ctx.darren_brief ?? ctx.darren_data?.brief ?? "",
    compliant_claims: ctx.compliant_claims ?? [],
    forbidden_claims: ctx.forbidden_claims ?? [],
    scenario_copy: ctx.scenario_copy ?? [],
    target_audience: ctx.target_audience?.segment,
    target_audience_identity: ctx.target_audience?.identity,
    target_audience_age_range: ctx.target_audience?.age_range,
    pain_points: ctx.pain_points,
    content_opportunities: ctx.content_opportunities,
    published_at: new Date().toISOString(),
    deadline: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    video_briefing: buildDefaultVideoBriefing(platform, sceneCount),
    upstream_context: {
      product_tags: ctx.product_tags,
      insight_data: ctx.insight_data,
      insight_draft: ctx.insight_draft,
      insight_confirmed: ctx.insight_confirmed,
      nutrition_data: ctx.nutrition_data,
      nutrition_draft: ctx.nutrition_draft,
      darren_data: ctx.darren_data,
      darren_draft: ctx.darren_draft,
      target_audience: ctx.target_audience,
      marketing_goal: ctx.marketing_goal,
    },
  };
}

/** 内部协同确认初选后：写入达人 Brief 收件箱（按 brief_id  upsert） */
export function publishBriefPackage(snapshot: BriefPackageSnapshot): void {
  if (typeof window === "undefined") return;
  ensureBriefInboxSeeded();
  const inbox = readJson<BriefPackageSnapshot[]>(BRIEF_INBOX_KEY, []);
  const enriched: BriefPackageSnapshot = {
    ...snapshot,
    video_briefing:
      snapshot.video_briefing ?? buildDefaultVideoBriefing(snapshot.platform),
  };
  const idx = inbox.findIndex((b) => b.brief_id === enriched.brief_id);
  const productIdx = inbox.findIndex((b) => b.product_id === enriched.product_id);
  const next =
    idx >= 0
      ? inbox.map((b, i) => (i === idx ? { ...b, ...enriched } : b))
      : productIdx >= 0
        ? inbox.map((b, i) =>
            i === productIdx ? { ...b, ...enriched, brief_id: enriched.brief_id } : b
          )
        : [enriched, ...inbox];
  writeJson(BRIEF_INBOX_KEY, next);
}

/** @deprecated 使用 getBriefFromInbox(briefId) */
export function getBriefPackage(briefId?: string): BriefPackageSnapshot | null {
  const items = listBriefInbox();
  if (briefId) return getBriefFromInbox(briefId);
  return items[0] ?? null;
}

function resolveMirrorDeliveries(
  briefId?: string | null,
  productId?: string | null
): KolDeliveries | null {
  const mirror = readJson<Record<string, KolDeliveries>>(REVIEW_MIRROR_KEY, {});
  if (briefId && mirror[briefId]) return mirror[briefId];
  if (productId) {
    const stable = stableBriefId(productId);
    if (mirror[stable]) return mirror[stable];
  }
  return null;
}

/** 内部运营审核结果回写，供达人创作台读取 */
export function mirrorDeliveryReview(
  briefId: string,
  deliveries: KolDeliveries,
  productId?: string | null
): void {
  if (typeof window === "undefined" || !briefId) return;
  writeMirrorDeliveries(briefId, deliveries, productId);
}

export function getEffectiveCreatorDeliveries(
  briefId: string,
  productId?: string | null
): KolDeliveries | null {
  const sub = getCreatorSubmissionForProduct(briefId, productId);
  const mirror =
    resolveMirrorDeliveries(briefId, productId) ??
    resolveMirrorDeliveries(sub?.brief_id, sub?.product_id);
  if (!sub && !mirror) return null;
  const base = sub?.kol_deliveries ?? { ...DEFAULT_KOL_DELIVERIES };
  if (!mirror) return base;
  return {
    shooting_script: { ...base.shooting_script, ...mirror.shooting_script },
    xiaohongshu_copy: { ...base.xiaohongshu_copy, ...mirror.xiaohongshu_copy },
    video: { ...base.video, ...mirror.video },
  };
}

export function isScriptApprovedByOps(briefId: string, productId?: string | null): boolean {
  const d = getEffectiveCreatorDeliveries(briefId, productId);
  if (!d) return false;
  return d.shooting_script.review_status === "approved";
}

export function isVideoApprovedByOps(briefId: string, productId?: string | null): boolean {
  const d = getEffectiveCreatorDeliveries(briefId, productId);
  if (!d) return false;
  return d.video.review_status === "approved";
}

/** 结合 Path 1 运营审核镜像，解析达人创作台应处阶段 */
export function resolveCreatorPhaseForBrief(
  briefId: string,
  productId: string | undefined,
  savedPhase: string
): CreatorWorkspaceState["phase"] {
  const phase = normalizeCreatorPhase(savedPhase);
  const scriptApproved = isScriptApprovedByOps(briefId, productId);
  const videoApproved = isVideoApprovedByOps(briefId, productId);

  if (phase === "analytics" && !videoApproved) return "video";
  if (scriptApproved && !videoApproved && phase === "create") return "video";
  if (videoApproved && phase === "create") return "video";
  return phase;
}

export function hasVideoDelivery(briefId: string, productId?: string | null): boolean {
  const d = getEffectiveCreatorDeliveries(briefId, productId);
  if (!d) return false;
  const v = d.video;
  const hasAsset = !!v.video_url?.trim() || !!v.text.trim();
  return hasAsset && (v.review_status === "submitted" || v.review_status === "approved");
}

export function getScriptReviewStatus(
  briefId: string,
  productId?: string | null
): "empty" | "submitted" | "approved" | "rejected" {
  const d = getEffectiveCreatorDeliveries(briefId, productId);
  const script = resolveScriptDeliverySlot(d ?? DEFAULT_KOL_DELIVERIES);
  if (!script.text.trim()) return "empty";
  if (script.review_status === "rejected") return "rejected";
  if (script.review_status === "approved") return "approved";
  if (script.review_status === "submitted") return "submitted";
  return "empty";
}

export function submitCreatorScript(
  submission: Omit<CreatorSubmission, "submitted_at"> & { submitted_at?: string }
): void {
  const existing = getCreatorSubmission(submission.brief_id);
  const now = submission.submitted_at ?? new Date().toISOString();
  const deliveries: KolDeliveries = {
    ...DEFAULT_KOL_DELIVERIES,
    ...(existing?.kol_deliveries ?? {}),
    shooting_script: submission.kol_deliveries.shooting_script,
    xiaohongshu_copy: submission.kol_deliveries.xiaohongshu_copy,
  };
  submitCreatorDeliveries({
    ...submission,
    submitted_at: now,
    product_id: submission.product_id,
    kol_deliveries: deliveries,
  });
  resetMirrorSlotsOnResubmit(submission.brief_id, submission.product_id, {
    shooting_script: deliveries.shooting_script,
    xiaohongshu_copy: deliveries.xiaohongshu_copy,
  });
}

export function submitCreatorVideo(
  briefId: string,
  sessionId: string,
  productId: string,
  videoSlot: KolDeliveries["video"],
  creatorSelfCheckScore?: number
): void {
  const existing = getCreatorSubmission(briefId);
  const now = new Date().toISOString();
  const deliveries: KolDeliveries = {
    ...DEFAULT_KOL_DELIVERIES,
    ...(existing?.kol_deliveries ?? {}),
    video: videoSlot,
  };
  submitCreatorDeliveries({
    brief_id: briefId,
    product_id: existing?.product_id ?? productId,
    session_id: sessionId,
    submitted_at: now,
    kol_deliveries: deliveries,
    creator_self_check_score: creatorSelfCheckScore ?? existing?.creator_self_check_score,
  });
  resetMirrorSlotsOnResubmit(briefId, existing?.product_id ?? productId, {
    video: deliveries.video,
  });
}

export function submitCreatorDeliveries(submission: CreatorSubmission): void {
  if (typeof window === "undefined") return;
  const submissions = readJson<Record<string, CreatorSubmission>>(SUBMISSIONS_KEY, {});
  submissions[submission.brief_id] = submission;
  if (submission.product_id) {
    submissions[`product:${submission.product_id}`] = submission;
  }
  writeJson(SUBMISSIONS_KEY, submissions);

  const hasVideo =
    !!submission.kol_deliveries.video.video_url?.trim() ||
    !!submission.kol_deliveries.video.text.trim();
  const workspaces = readJson<Record<string, CreatorWorkspaceState>>(WORKSPACES_KEY, {});
  const ws = workspaces[submission.brief_id];
  if (ws) {
    workspaces[submission.brief_id] = {
      ...ws,
      submitted: hasVideo,
      updated_at: new Date().toISOString(),
    };
    writeJson(WORKSPACES_KEY, workspaces);
  }
  notifyCreatorSubmissionChange();
}

export function getCreatorSubmission(briefId?: string): CreatorSubmission | null {
  const submissions = readJson<Record<string, CreatorSubmission>>(SUBMISSIONS_KEY, {});
  if (briefId) return submissions[briefId] ?? null;
  const legacy = readJson<CreatorSubmission | null>(LEGACY_SUBMISSION_KEY, null);
  if (legacy) return legacy;
  const ids = Object.keys(submissions).filter((k) => !k.startsWith("product:"));
  if (ids.length === 0) return null;
  return submissions[ids.sort().reverse()[0]] ?? null;
}

/** 内部协同：按 brief_id 或 product_id 匹配达人回传 */
export function getCreatorSubmissionForProduct(
  briefId?: string | null,
  productId?: string | null
): CreatorSubmission | null {
  ensureBriefInboxSeeded();
  const submissions = readJson<Record<string, CreatorSubmission>>(SUBMISSIONS_KEY, {});
  if (briefId && submissions[briefId]) return submissions[briefId];
  if (productId && submissions[`product:${productId}`]) {
    return submissions[`product:${productId}`];
  }
  if (productId) {
    const match = Object.values(submissions).find(
      (s) => !String(s.brief_id).startsWith("product:") && s.product_id === productId
    );
    if (match) return match;
  }
  return briefId ? getCreatorSubmission(briefId) : null;
}

export function mergeCreatorDeliveriesIntoDraft(
  draft: KolDeliveries,
  submission: CreatorSubmission
): KolDeliveries {
  const merged = { ...draft };
  (Object.keys(submission.kol_deliveries) as Array<keyof KolDeliveries>).forEach((key) => {
    const incoming = submission.kol_deliveries[key];
    if (incoming.text.trim() || incoming.video_url?.trim()) {
      merged[key] = {
        ...merged[key],
        ...incoming,
        review_status: incoming.review_status === "empty" ? "submitted" : incoming.review_status,
      };
    }
  });
  const effective = getEffectiveCreatorDeliveries(
    submission.brief_id,
    submission.product_id
  );
  if (!effective) return merged;
  (["shooting_script", "xiaohongshu_copy", "video"] as const).forEach((key) => {
    const slot = effective[key];
    if (slot.text.trim() || slot.video_url?.trim()) {
      merged[key] = { ...merged[key], ...slot };
    }
  });
  return merged;
}

export function loadCreatorWorkspace(briefId: string): CreatorWorkspaceState | null {
  const workspaces = readJson<Record<string, CreatorWorkspaceState>>(WORKSPACES_KEY, {});
  const ws = workspaces[briefId];
  if (!ws) return null;
  return { ...ws, phase: normalizeCreatorPhase(ws.phase) };
}

export function saveCreatorWorkspace(state: CreatorWorkspaceState): void {
  if (typeof window === "undefined") return;
  const workspaces = readJson<Record<string, CreatorWorkspaceState>>(WORKSPACES_KEY, {});
  workspaces[state.brief_id] = { ...state, updated_at: new Date().toISOString() };
  writeJson(WORKSPACES_KEY, workspaces);
}

export function briefSnapshotToWorkflowContext(
  brief: BriefPackageSnapshot
): WorkflowContext {
  const upstream = brief.upstream_context;
  return {
    session_id: brief.session_id,
    product_id: brief.product_id,
    product_name: brief.product_name,
    category: brief.category,
    ingredients: [],
    compliant_claims: brief.compliant_claims,
    forbidden_claims: brief.forbidden_claims,
    scenario_copy: brief.scenario_copy,
    pain_points: brief.pain_points,
    content_opportunities: brief.content_opportunities,
    target_audience:
      upstream?.target_audience ??
      (brief.target_audience
        ? {
            segment: brief.target_audience,
            identity: brief.target_audience_identity ?? "",
            age_range: brief.target_audience_age_range ?? "",
            traits: [],
            core_needs: [],
          }
        : undefined),
    // Agent 1–3 已确认上下文（若 Brief 携带）：供生产内容 Agent 门禁
    product_tags: upstream?.product_tags,
    insight_data: upstream?.insight_data,
    insight_draft: upstream?.insight_draft,
    insight_confirmed: upstream?.insight_confirmed,
    nutrition_data: upstream?.nutrition_data,
    nutrition_draft: upstream?.nutrition_draft,
    darren_data: upstream?.darren_data,
    darren_draft: upstream?.darren_draft,
    marketing_goal: upstream?.marketing_goal,
    darren_brief: brief.darren_brief,
    brief_id: brief.brief_id,
    platform: brief.platform.includes("小红书") ? "xiaohongshu" : "douyin",
    darren_style: "seeding",
    compliance_target: "scripts",
    compliance_strictness: "standard",
    audit_platforms: ["all"],
    current_step: 0,
    updated_at: new Date().toISOString(),
  };
}
