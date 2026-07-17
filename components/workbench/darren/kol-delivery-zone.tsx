"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { mirrorDeliveryReview, stableBriefId } from "@/lib/collaboration/brief-bridge";
import { getAgentService } from "@/lib/services";
import {
  allDeliveriesApproved,
  deliveryStatusLabel,
  patchDeliverySlot,
} from "@/lib/darren/utils";
import type {
  KolDeliveries,
  KolDeliveryKind,
  KolDeliverySlot,
} from "@/lib/types/darren";
import type { WorkflowContext } from "@/lib/types";

type OpsReviewTab = "script" | "video";

const OPS_TABS: Array<{ id: OpsReviewTab; label: string; kinds: KolDeliveryKind[] }> = [
  { id: "script", label: "剧本审核", kinds: ["shooting_script", "xiaohongshu_copy"] },
  { id: "video", label: "成片审核", kinds: ["video"] },
];

function statusBadgeClass(status: KolDeliverySlot["review_status"]): string {
  if (status === "approved") return "bg-brand-50 text-brand-800 ring-brand-200";
  if (status === "rejected") return "bg-red-50 text-red-700 ring-red-200";
  if (status === "submitted") return "bg-amber-50 text-amber-800 ring-amber-200";
  return "bg-slate-50 text-slate-600 ring-slate-200";
}

function slotHasContent(kind: KolDeliveryKind, slot: KolDeliverySlot): boolean {
  if (kind === "video") return !!slot.video_url?.trim() || !!slot.text.trim();
  return !!slot.text.trim();
}

function tabReviewStatus(
  tab: OpsReviewTab,
  deliveries: KolDeliveries
): KolDeliverySlot["review_status"] {
  if (tab === "script") {
    const script = deliveries.shooting_script;
    const xhs = deliveries.xiaohongshu_copy;
    if (script.review_status === "rejected" || xhs.review_status === "rejected") return "rejected";
    if (script.review_status === "approved" && (!xhs.text.trim() || xhs.review_status === "approved")) {
      return "approved";
    }
    if (
      script.review_status === "submitted" ||
      (xhs.text.trim() && xhs.review_status === "submitted")
    ) {
      return "submitted";
    }
    return script.review_status;
  }
  return deliveries.video.review_status;
}

function canApproveTab(tab: OpsReviewTab, deliveries: KolDeliveries): boolean {
  if (tab === "script") {
    const script = deliveries.shooting_script;
    const xhs = deliveries.xiaohongshu_copy;
    if (script.review_status !== "submitted") return false;
    if (xhs.text.trim() && xhs.review_status !== "submitted") return false;
    if (script.blocked_flag || (script.compliance_score !== undefined && script.compliance_score < 60)) {
      return false;
    }
    if (
      xhs.text.trim() &&
      (xhs.blocked_flag || (xhs.compliance_score !== undefined && xhs.compliance_score < 60))
    ) {
      return false;
    }
    return true;
  }
  const video = deliveries.video;
  if (video.review_status !== "submitted") return false;
  if (video.blocked_flag || (video.compliance_score !== undefined && video.compliance_score < 60)) {
    return false;
  }
  return true;
}

function canRejectTab(tab: OpsReviewTab, deliveries: KolDeliveries): boolean {
  return tabReviewStatus(tab, deliveries) !== "empty";
}

interface KolDeliveryZoneProps {
  ctx: WorkflowContext;
  deliveries: KolDeliveries;
  onUpdateDeliveries: (next: KolDeliveries, distributionConfirmed?: boolean) => void;
}

export function KolDeliveryZone({
  ctx,
  deliveries,
  onUpdateDeliveries,
}: KolDeliveryZoneProps) {
  const [activeTab, setActiveTab] = useState<OpsReviewTab>("script");
  const [auditingKinds, setAuditingKinds] = useState<Set<KolDeliveryKind>>(new Set());
  const auditedKeysRef = useRef<Set<string>>(new Set());

  const allApproved = allDeliveriesApproved(deliveries);

  const emitDeliveries = useCallback(
    (next: KolDeliveries, distributionConfirmed?: boolean) => {
      const briefKey = ctx.brief_id ?? (ctx.product_id ? stableBriefId(ctx.product_id) : "");
      if (briefKey) mirrorDeliveryReview(briefKey, next, ctx.product_id);
      onUpdateDeliveries(next, distributionConfirmed);
    },
    [ctx.brief_id, ctx.product_id, onUpdateDeliveries]
  );

  const runComplianceForKind = useCallback(
    async (kind: KolDeliveryKind, current: KolDeliveries) => {
      const slot = current[kind];
      if (!slotHasContent(kind, slot) || slot.review_status !== "submitted") return current;
      if (slot.compliance_score !== undefined) return current;

      const auditKey = `${kind}-${slot.submitted_at ?? slot.text.slice(0, 32)}`;
      if (auditedKeysRef.current.has(auditKey)) return current;

      setAuditingKinds((prev) => new Set(prev).add(kind));
      try {
        const auditText =
          kind === "video"
            ? [slot.video_url ? `视频链接：${slot.video_url}` : "", slot.text]
                .filter(Boolean)
                .join("\n")
            : slot.text;
        if (!auditText.trim()) return current;

        const service = getAgentService();
        const report = await service.runCompliance(auditText, ctx);
        auditedKeysRef.current.add(auditKey);

        const next = patchDeliverySlot(current, kind, {
          compliance_score: report.compliance_score,
          blocked_flag: report.blocked_flag,
        });
        emitDeliveries(next, allDeliveriesApproved(next));
        return next;
      } finally {
        setAuditingKinds((prev) => {
          const n = new Set(prev);
          n.delete(kind);
          return n;
        });
      }
    },
    [ctx, emitDeliveries]
  );

  useEffect(() => {
    let cancelled = false;
    const kinds: KolDeliveryKind[] = ["shooting_script", "xiaohongshu_copy", "video"];
    (async () => {
      let current = deliveries;
      for (const kind of kinds) {
        if (cancelled) break;
        current = await runComplianceForKind(kind, current);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    deliveries.shooting_script.submitted_at,
    deliveries.shooting_script.text,
    deliveries.xiaohongshu_copy.submitted_at,
    deliveries.xiaohongshu_copy.text,
    deliveries.video.submitted_at,
    deliveries.video.text,
    deliveries.video.video_url,
    runComplianceForKind,
  ]);

  const pendingTab = useMemo(() => {
    if (tabReviewStatus("script", deliveries) === "submitted") return "script" as const;
    if (tabReviewStatus("video", deliveries) === "submitted") return "video" as const;
    return null;
  }, [deliveries]);

  useEffect(() => {
    if (pendingTab) setActiveTab(pendingTab);
  }, [pendingTab]);

  const handleOpsApprove = () => {
    const now = new Date().toISOString();
    if (activeTab === "script") {
      let next = patchDeliverySlot(deliveries, "shooting_script", {
        review_status: "approved",
        reviewed_at: now,
      });
      if (deliveries.xiaohongshu_copy.text.trim()) {
        next = patchDeliverySlot(next, "xiaohongshu_copy", {
          review_status: "approved",
          reviewed_at: now,
        });
      }
      emitDeliveries(next, allDeliveriesApproved(next));
      if (tabReviewStatus("video", next) === "submitted") setActiveTab("video");
      return;
    }

    const next = patchDeliverySlot(deliveries, "video", {
      review_status: "approved",
      reviewed_at: now,
    });
    emitDeliveries(next, allDeliveriesApproved(next));
  };

  const handleOpsReject = () => {
    const now = new Date().toISOString();
    if (activeTab === "script") {
      let next = patchDeliverySlot(deliveries, "shooting_script", {
        review_status: "rejected",
        reviewed_at: now,
      });
      if (deliveries.xiaohongshu_copy.text.trim()) {
        next = patchDeliverySlot(next, "xiaohongshu_copy", {
          review_status: "rejected",
          reviewed_at: now,
        });
      }
      emitDeliveries(next, false);
      return;
    }

    const next = patchDeliverySlot(deliveries, "video", {
      review_status: "rejected",
      reviewed_at: now,
    });
    emitDeliveries(next, false);
  };

  const scriptSlot = deliveries.shooting_script;
  const xhsSlot = deliveries.xiaohongshu_copy;
  const videoSlot = deliveries.video;
  const scriptAuditing =
    auditingKinds.has("shooting_script") || auditingKinds.has("xiaohongshu_copy");
  const videoAuditing = auditingKinds.has("video");

  const renderCompliance = (slot: KolDeliverySlot, auditing: boolean, label: string) => {
    if (auditing) {
      return (
        <div className="rounded-md bg-slate-50 px-2.5 py-2 text-[10px] text-slate-600">
          Agent 合规检测中…
        </div>
      );
    }
    if (slot.compliance_score === undefined) return null;
    return (
      <div
        className={`rounded-md px-2.5 py-2 text-[10px] ${
          slot.blocked_flag || slot.compliance_score < 60
            ? "bg-red-50 text-red-800"
            : "bg-brand-50 text-brand-800"
        }`}
      >
        {label} · {slot.compliance_score}/100
        {slot.blocked_flag ? " · 🔴" : slot.compliance_score >= 60 ? " · 🟢" : " · 🟡"}
      </div>
    );
  };

  const emptyHint = activeTab === "script" ? "暂无剧本" : "暂无成片";

  const hasContent =
    activeTab === "script"
      ? slotHasContent("shooting_script", scriptSlot) ||
        slotHasContent("xiaohongshu_copy", xhsSlot)
      : slotHasContent("video", videoSlot);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 bg-slate-50/80 px-3 py-2">
        <h3 className="text-xs font-semibold text-slate-900">📦 达人交付审核</h3>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-slate-100 px-2 py-1.5">
        {OPS_TABS.map((tab) => {
          const status = tabReviewStatus(tab.id, deliveries);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[10px] transition ${
                activeTab === tab.id
                  ? "bg-brand-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {tab.label}
              <span
                className={`rounded-full px-1.5 py-px ring-1 ${
                  activeTab === tab.id
                    ? "bg-white/20 text-white ring-white/30"
                    : statusBadgeClass(status)
                }`}
              >
                {deliveryStatusLabel(status)}
              </span>
            </button>
          );
        })}
      </div>

      <div className="space-y-2.5 p-3">
        {!hasContent ? (
          <p className="rounded-md border border-dashed border-slate-200 bg-slate-50/80 px-3 py-6 text-center text-[10px] text-slate-500">
            {emptyHint}
          </p>
        ) : activeTab === "script" ? (
          <>
            {slotHasContent("shooting_script", scriptSlot) && (
              <div>
                <p className="text-[10px] font-medium text-slate-700">拍摄脚本</p>
                <pre className="mt-1 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md border border-slate-200 bg-slate-50/80 p-2 text-[11px] leading-relaxed text-slate-800">
                  {scriptSlot.text}
                </pre>
                {scriptSlot.submitted_at && (
                  <p className="mt-1 text-[9px] text-slate-400">
                    回传时间 {new Date(scriptSlot.submitted_at).toLocaleString("zh-CN")}
                  </p>
                )}
              </div>
            )}
            {slotHasContent("xiaohongshu_copy", xhsSlot) && (
              <div>
                <p className="text-[10px] font-medium text-slate-700">小红书文案</p>
                <pre className="mt-1 max-h-36 overflow-y-auto whitespace-pre-wrap rounded-md border border-slate-200 bg-slate-50/80 p-2 text-[11px] leading-relaxed text-slate-800">
                  {xhsSlot.text}
                </pre>
              </div>
            )}
            {renderCompliance(scriptSlot, scriptAuditing, "拍摄脚本")}
            {xhsSlot.text.trim() &&
              renderCompliance(xhsSlot, scriptAuditing, "小红书文案")}
          </>
        ) : (
          <>
            {videoSlot.video_url && (
              <div>
                <p className="text-[10px] font-medium text-slate-700">成片链接</p>
                <p className="mt-1 break-all rounded-md border border-slate-200 bg-slate-50/80 px-2 py-1.5 font-mono text-[10px] text-brand-700">
                  {videoSlot.video_url}
                </p>
              </div>
            )}
            {videoSlot.text.trim() && (
              <div>
                <p className="text-[10px] font-medium text-slate-700">口播摘要</p>
                <pre className="mt-1 max-h-32 overflow-y-auto whitespace-pre-wrap rounded-md border border-slate-200 bg-slate-50/80 p-2 text-[11px] text-slate-800">
                  {videoSlot.text}
                </pre>
              </div>
            )}
            {renderCompliance(videoSlot, videoAuditing, "成片")}
          </>
        )}

        {hasContent && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
            <button
              type="button"
              disabled={!canApproveTab(activeTab, deliveries) || scriptAuditing || videoAuditing}
              onClick={handleOpsApprove}
              className="rounded-md bg-emerald-600 px-3 py-1.5 text-[10px] font-medium text-white hover:bg-emerald-700 disabled:opacity-40"
            >
              {activeTab === "script" ? "确认剧本通过" : "确认成片通过"}
            </button>
            <button
              type="button"
              disabled={!canRejectTab(activeTab, deliveries)}
              onClick={handleOpsReject}
              className="rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-[10px] text-red-700 hover:bg-red-100 disabled:opacity-40"
            >
              驳回
            </button>
          </div>
        )}

        {allApproved && (
          <p className="rounded-md bg-brand-50 px-2.5 py-2 text-[10px] text-brand-800">
            全部通过
          </p>
        )}
      </div>
    </div>
  );
}
