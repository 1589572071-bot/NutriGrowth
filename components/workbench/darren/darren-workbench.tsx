"use client";

import { useEffect, useMemo, useState } from "react";
import {
  allDeliveriesApproved,
  darrenTierColor,
  darrenTierIcon,
  formatCurrency,
  formatFans,
  getPrimaryKol,
  getStandbyKols,
  getSelectedVersionName,
  normalizeDarrenDraft,
} from "@/lib/darren/utils";
import { KolDeliveryZone } from "@/components/workbench/darren/kol-delivery-zone";
import type { KolDeliveries } from "@/lib/types/darren";
import { getLibraryService } from "@/lib/services/library-index";
import { buildExportMarkdown, getActiveScripts } from "@/lib/utils";
import type { DarrenDraftState, RecommendedInfluencer } from "@/lib/types/darren";
import type { WorkflowContext } from "@/lib/types";

interface DarrenWorkbenchProps {
  ctx: WorkflowContext;
  isRunning: boolean;
  mode?: "select" | "dispatch";
  darrenConfirmed?: boolean;
  onRunDarren: () => void;
  onUpdateDraft: (patch: Partial<DarrenDraftState>) => void;
  onConfirm: () => boolean;
}

function kolQuote(kol: RecommendedInfluencer): number {
  return (
    kol.commercial_quote.duration_15s_video ??
    kol.commercial_quote.duration_视频 ??
    kol.commercial_quote.duration_图文 ??
    0
  );
}

function kolTags(kol: RecommendedInfluencer): string[] {
  const tags: string[] = [kol.platform, `${kol.match_scores.tier_label}级`];
  if (kol.historical_tag === "HIGH_REPURCHASE") tags.push("历史复购");
  if (kol.reasoning_trace.includes("成分党")) tags.push("成分党");
  if (kol.fans_count >= 100000 && kol.fans_count < 500000) tags.push("腰部达人");
  return tags;
}

function kolDisplayName(name: string): string {
  return name.replace(/^【模拟】/, "").trim();
}

function kolAvatarLabel(name: string): string {
  const cleaned = name.replace(/【模拟】|【/g, "").trim();
  return cleaned.slice(0, 2) || "达人";
}

const AVATAR_GRADIENTS = [
  "from-violet-400 to-indigo-500",
  "from-rose-400 to-orange-400",
  "from-emerald-400 to-teal-500",
  "from-sky-400 to-blue-500",
  "from-amber-400 to-yellow-500",
];

function avatarGradient(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash + id.charCodeAt(i)) % AVATAR_GRADIENTS.length;
  return AVATAR_GRADIENTS[hash];
}

/** 圆形头像用半身肖像，避免 pravatar 横幅裁切只剩眼睛 */
function kolPortraitUrl(kol: RecommendedInfluencer): string {
  if (kol.avatar && !kol.avatar.includes("pravatar.cc")) return kol.avatar;
  let hash = 0;
  for (let i = 0; i < kol.kol_id.length; i++) {
    hash = (hash + kol.kol_id.charCodeAt(i)) % 98;
  }
  const useMen = /博士|观察室|直播间|严选官/.test(kol.kol_name);
  return `https://randomuser.me/api/portraits/${useMen ? "men" : "women"}/${hash}.jpg`;
}

type KolCardRole = "primary" | "standby" | "candidate";

interface OrderedKol {
  kol: RecommendedInfluencer;
  role: KolCardRole;
}

function buildOrderedPool(
  influencers: RecommendedInfluencer[],
  draft: DarrenDraftState
): OrderedKol[] {
  const primaryId =
    draft.primary_kol_id ?? influencers[0]?.kol_id ?? null;
  const standbyIds = new Set(draft.standby_kol_ids);
  const seen = new Set<string>();
  const ordered: OrderedKol[] = [];

  const push = (kol: RecommendedInfluencer | undefined, role: KolCardRole) => {
    if (!kol || seen.has(kol.kol_id)) return;
    seen.add(kol.kol_id);
    ordered.push({ kol, role });
  };

  push(
    influencers.find((k) => k.kol_id === primaryId),
    "primary"
  );
  draft.standby_kol_ids.forEach((id) => {
    push(
      influencers.find((k) => k.kol_id === id),
      "standby"
    );
  });
  influencers.forEach((k) => {
    if (!seen.has(k.kol_id)) push(k, "candidate");
  });

  return ordered;
}

function KolCardScroller({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative -mx-1">
      <div
        className="flex items-stretch gap-3 overflow-x-auto px-1 pb-2 scroll-smooth snap-x snap-mandatory [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300"
        role="list"
        aria-label="达人候选列表"
      >
        {children}
      </div>
    </div>
  );
}

function ScoreExplainModal({
  kol,
  onClose,
}: {
  kol: RecommendedInfluencer;
  onClose: () => void;
}) {
  const composite = Math.round(kol.match_scores.composite_score * 100);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
    >
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-[2px]"
        aria-label="关闭"
        onClick={onClose}
      />
      <div
        className="relative z-10 w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="score-modal-title"
      >
        <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-3">
          <div className="min-w-0 pr-2">
            <p id="score-modal-title" className="text-sm font-semibold text-slate-900">
              匹配分
            </p>
            <p className="mt-0.5 truncate text-xs text-slate-500">{kol.kol_name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-200/80 hover:text-slate-700"
            aria-label="关闭"
          >
            ✕
          </button>
        </div>

        <div className="space-y-4 p-4">
          <div className="flex items-center justify-center gap-2 rounded-lg bg-brand-50 py-3">
            <span className="text-xs text-brand-800">综合匹配分</span>
            <span className="text-3xl font-bold text-brand-700">{composite}</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["人群拟合", kol.match_scores.persona_fit],
                ["内容契合", kol.match_scores.content_fit],
                ["ROI 预测", kol.match_scores.roi_predict],
              ] as const
            ).map(([label, v]) => (
              <div key={label} className="rounded-lg bg-slate-50 px-2 py-2 text-center">
                <p className="text-[10px] text-slate-500">{label}</p>
                <p className="text-lg font-semibold text-brand-700">{Math.round(v * 100)}</p>
              </div>
            ))}
          </div>

          {kol.spt_exclusive_insight && (
            <p className="text-sm leading-relaxed text-slate-700">{kol.spt_exclusive_insight}</p>
          )}
        </div>
      </div>
    </div>
  );
}

function KolActionButton({
  children,
  onClick,
  variant = "default",
}: {
  children: React.ReactNode;
  onClick: () => void;
  variant?: "primary" | "default" | "danger";
}) {
  const styles =
    variant === "primary"
      ? "border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100"
      : variant === "danger"
        ? "border-slate-200 text-slate-500 hover:bg-red-50 hover:text-red-600"
        : "border-slate-200 text-slate-600 hover:bg-slate-50";

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`flex h-7 w-full items-center justify-center rounded-md border px-1 text-[10px] leading-none whitespace-nowrap ${styles}`}
    >
      {children}
    </button>
  );
}

function KolPoolCard({
  kol,
  role,
  onSetPrimary,
  onRemove,
  onAddStandby,
  onShowScore,
}: {
  kol: RecommendedInfluencer;
  role: "primary" | "standby" | "candidate";
  onSetPrimary?: () => void;
  onRemove?: () => void;
  onAddStandby?: () => void;
  onShowScore: () => void;
}) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const tier = kol.match_scores.tier_label;
  const score = Math.round(kol.match_scores.composite_score * 100);
  const portraitUrl = kolPortraitUrl(kol);
  const showAvatar = !avatarFailed;
  const isSelected = role === "primary";
  const selectable = !isSelected && !!onSetPrimary;

  const handleCardSelect = () => {
    if (selectable && onSetPrimary) onSetPrimary();
  };

  return (
    <div
      role={selectable ? "button" : undefined}
      tabIndex={selectable ? 0 : undefined}
      onClick={selectable ? handleCardSelect : undefined}
      onKeyDown={
        selectable
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleCardSelect();
              }
            }
          : undefined
      }
      className={`relative flex h-[300px] w-[200px] shrink-0 snap-start flex-col overflow-hidden rounded-xl border bg-white transition-all ${
        isSelected
          ? "border-brand-500 bg-brand-50/40 shadow-md ring-2 ring-brand-400"
          : selectable
            ? "cursor-pointer border-slate-200 hover:border-brand-300 hover:shadow-sm hover:ring-1 hover:ring-brand-100"
            : "border-slate-200 hover:border-slate-300"
      }`}
    >
      {isSelected && (
        <span className="absolute left-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-[10px] text-white shadow">
          ✓
        </span>
      )}
      {role === "primary" && (
        <span className="absolute right-2 top-2 z-10 rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-medium text-white">
          首选
        </span>
      )}
      {role === "standby" && (
        <span className="absolute right-2 top-2 z-10 rounded-full bg-slate-600 px-2 py-0.5 text-[10px] font-medium text-white">
          备选
        </span>
      )}

      <div
        className={`flex h-[88px] shrink-0 items-center justify-center bg-gradient-to-br px-3 ${avatarGradient(kol.kol_id)}`}
      >
        <div className="relative h-16 w-16 overflow-hidden rounded-full bg-white/20 ring-2 ring-white/90 shadow-sm">
          {showAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={portraitUrl}
              alt={kol.kol_name}
              className="h-full w-full object-cover object-center"
              onError={() => setAvatarFailed(true)}
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center bg-white/10 text-lg font-bold text-white">
              {kolAvatarLabel(kol.kol_name)}
            </span>
          )}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col p-2.5">
        <div className="flex shrink-0 items-start justify-between gap-1">
          <div className="min-w-0 flex-1">
            <p
              className="line-clamp-2 text-[11px] font-semibold leading-snug text-slate-900"
              title={kol.kol_name}
            >
              {kolDisplayName(kol.kol_name)}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-500">粉丝 {formatFans(kol.fans_count)}</p>
          </div>
          <span className={`shrink-0 rounded px-1.5 py-px text-[10px] ring-1 ${darrenTierColor(tier)}`}>
            {darrenTierIcon(tier)}
          </span>
        </div>

        <div className="mt-1.5 h-10 shrink-0 overflow-hidden">
          <div className="flex flex-wrap gap-1">
            {kolTags(kol).slice(0, 3).map((t) => (
              <span
                key={t}
                className="rounded-full bg-slate-100 px-1.5 py-px text-[10px] leading-4 text-slate-600"
              >
                {t}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-auto shrink-0 space-y-1.5 pt-2">
          <p className="text-xs font-medium text-slate-800">{formatCurrency(kolQuote(kol))}</p>
          <div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onShowScore();
              }}
              className="flex h-8 w-full items-center justify-between rounded-md bg-brand-50 px-2 text-left transition hover:bg-brand-100"
            >
              <span className="text-[10px] text-brand-800">匹配分</span>
              <span className="text-sm font-bold text-brand-700">{score}</span>
            </button>
          </div>
        </div>

        <div className="mt-2 grid shrink-0 gap-1">
          {role === "primary" ? (
            <span className="flex h-7 w-full items-center justify-center rounded-md bg-brand-50 text-[10px] text-brand-600">
              当前主推
            </span>
          ) : role === "standby" ? (
            <div className="grid grid-cols-2 gap-1">
              {onSetPrimary && (
                <KolActionButton onClick={onSetPrimary} variant="primary">
                  设为主推
                </KolActionButton>
              )}
              {onRemove && (
                <KolActionButton onClick={onRemove} variant="danger">
                  移除备选
                </KolActionButton>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1">
              {onSetPrimary && (
                <KolActionButton onClick={onSetPrimary} variant="primary">
                  设为主推
                </KolActionButton>
              )}
              {onAddStandby && (
                <KolActionButton onClick={onAddStandby}>加入备选</KolActionButton>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CreatorBriefPanel({
  ctx,
  primaryName,
  briefId,
  briefText,
  onCopyBrief,
  briefCopied,
}: {
  ctx: WorkflowContext;
  primaryName?: string;
  briefId?: string;
  briefText?: string;
  onCopyBrief: () => void;
  briefCopied: boolean;
}) {
  const audience = ctx.target_audience;
  const pains = ctx.pain_points?.slice(0, 4) ?? [];
  const hooks = ctx.content_opportunities?.slice(0, 3) ?? [];
  const claims = ctx.compliant_claims?.slice(0, 5) ?? [];
  const scenarios = ctx.scenario_copy?.slice(0, 4) ?? [];
  const forbidden = ctx.forbidden_claims?.slice(0, 6) ?? [];

  return (
    <div className="overflow-hidden rounded-xl border border-brand-200 bg-gradient-to-br from-brand-50/40 to-white">
      <div className="border-b border-brand-100 bg-white/80 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-slate-900">合作 Brief</p>
            <p className="mt-1 text-[11px] text-slate-600">
              {ctx.product_name} · 初选主推{" "}
              <span className="font-medium">{primaryName ?? "待选定"}</span>
              {briefId && (
                <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-500">
                  {briefId}
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onCopyBrief}
            disabled={!briefText}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[10px] text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            {briefCopied ? "已复制 ✓" : "复制 Brief"}
          </button>
        </div>
      </div>
      <div className="grid gap-3 p-3 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-100 bg-white p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            用户洞察
          </p>
          {audience && (
            <p className="mt-2 text-[11px] leading-relaxed text-slate-700">
              {audience.segment} · {audience.identity}（{audience.age_range}）
            </p>
          )}
          {pains.length > 0 && (
            <ul className="mt-2 space-y-1">
              {pains.map((p) => (
                <li key={p} className="text-[11px] text-slate-700">
                  · {p}
                </li>
              ))}
            </ul>
          )}
          {hooks.length > 0 && (
            <>
              <p className="mt-2 text-[10px] font-medium text-slate-500">内容钩子</p>
              <ul className="mt-1 space-y-1">
                {hooks.map((h) => (
                  <li key={h} className="text-[11px] text-slate-700">
                    · {h}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="space-y-3">
          <div className="rounded-lg border border-emerald-100 bg-emerald-50/30 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-800">
              营养 · 可表述
            </p>
            <ul className="mt-2 space-y-1">
              {claims.map((c) => (
                <li key={c} className="text-[11px] text-slate-700">
                  ✓ {c}
                </li>
              ))}
            </ul>
            {scenarios.length > 0 && (
              <>
                <p className="mt-2 text-[10px] font-medium text-emerald-800">场景话术</p>
                <ul className="mt-1 space-y-1">
                  {scenarios.map((s) => (
                    <li key={s} className="text-[11px] text-slate-700">
                      · {s}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          <div className="rounded-lg border border-red-100 bg-red-50/30 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-red-700">
              严禁涉及
            </p>
            <ul className="mt-2 space-y-1">
              {forbidden.map((c) => (
                <li key={c} className="flex gap-1.5 text-[11px] text-slate-700">
                  <span className="text-red-400">✕</span>
                  {c}
                </li>
              ))}
              <li className="flex gap-1.5 text-[11px] text-slate-700">
                <span className="text-red-400">!</span>
                必须标注：保健食品不是药物，不能代替药物治疗疾病
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

function PrimaryKolHero({
  kol,
  onShowScore,
}: {
  kol: RecommendedInfluencer;
  onShowScore: () => void;
}) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const tier = kol.match_scores.tier_label;
  const score = Math.round(kol.match_scores.composite_score * 100);
  const portraitUrl = kolPortraitUrl(kol);

  return (
    <div className="overflow-hidden rounded-xl border border-brand-200 bg-gradient-to-br from-brand-50/80 to-white">
      <div className="flex items-center gap-4 p-4">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full bg-white ring-2 ring-brand-200 shadow-sm">
          {!avatarFailed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={portraitUrl}
              alt={kol.kol_name}
              className="h-full w-full object-cover object-center"
              onError={() => setAvatarFailed(true)}
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center bg-brand-100 text-xl font-bold text-brand-700">
              {kolAvatarLabel(kol.kol_name)}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-base font-semibold text-slate-900">{kol.kol_name}</p>
            <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-medium text-white">
              已锁定主推
            </span>
            <span className={`rounded px-1.5 py-px text-[10px] ring-1 ${darrenTierColor(tier)}`}>
              {darrenTierIcon(tier)} {tier}级
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            {kol.platform} · 粉丝 {formatFans(kol.fans_count)} · 报价 {formatCurrency(kolQuote(kol))}
          </p>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-600">
            {kol.spt_exclusive_insight}
          </p>
        </div>
        <button
          type="button"
          onClick={onShowScore}
          className="shrink-0 rounded-lg bg-white px-3 py-2 text-center shadow-sm ring-1 ring-brand-200 transition hover:bg-brand-50"
        >
          <p className="text-[10px] text-brand-800">初选匹配分</p>
          <p className="text-2xl font-bold text-brand-700">{score}</p>
        </button>
      </div>
    </div>
  );
}

function BriefSendPanel({
  quotationSent,
  briefPackageSent,
  copiedPackage,
  savedLibrary,
  onQuotation,
  onExportPackage,
  onSaveLibrary,
}: {
  quotationSent: boolean;
  briefPackageSent: boolean;
  copiedPackage: boolean;
  savedLibrary: boolean;
  onQuotation: () => void;
  onExportPackage: () => void;
  onSaveLibrary: () => void;
}) {
  return (
    <Panel title="📤 发送 Brief">
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          disabled={quotationSent}
          onClick={onQuotation}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-[10px] hover:bg-slate-50 disabled:opacity-40"
        >
          {quotationSent ? "已询价 ✓" : "✉️ 飞书询价"}
        </button>
        <button
          type="button"
          onClick={onExportPackage}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-[10px] hover:bg-slate-50"
        >
          {copiedPackage || briefPackageSent ? "已发送素材包 ✓" : "📦 复制素材包"}
        </button>
        <button
          type="button"
          onClick={onSaveLibrary}
          className="rounded-md border border-brand-300 bg-brand-50 px-3 py-1.5 text-[10px] text-brand-700 hover:bg-brand-100"
        >
          {savedLibrary ? "已保存 ✓" : "保存至资产库"}
        </button>
      </div>
    </Panel>
  );
}

function Panel({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="border-b border-slate-100 bg-slate-50/80 px-3 py-2">
        <h3 className="text-xs font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="text-[10px] text-slate-500">{subtitle}</p>}
      </div>
      <div className="p-2.5">{children}</div>
    </div>
  );
}

export function DarrenWorkbench({
  ctx,
  isRunning,
  mode = "dispatch",
  darrenConfirmed = false,
  onRunDarren,
  onUpdateDraft,
  onConfirm,
}: DarrenWorkbenchProps) {
  const isSelect = mode === "select";
  const isDispatch = mode === "dispatch";
  const data = ctx.darren_data;
  const draft = ctx.darren_draft;
  const normalizedDraft = useMemo(() => normalizeDarrenDraft(draft), [draft]);
  const deliveries = normalizedDraft.kol_deliveries;
  const allApproved = allDeliveriesApproved(deliveries);

  const [quotationSent, setQuotationSent] = useState(normalizedDraft.quotation_sent);
  const [briefPackageSent, setBriefPackageSent] = useState(normalizedDraft.brief_package_sent);
  const [scoreModalKol, setScoreModalKol] = useState<RecommendedInfluencer | null>(null);
  const [copiedPackage, setCopiedPackage] = useState(false);
  const [savedLibrary, setSavedLibrary] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [showStandby, setShowStandby] = useState(false);

  const primary = useMemo(
    () => (data && draft ? getPrimaryKol(data, draft) : undefined),
    [data, draft]
  );

  const orderedPool = useMemo(() => {
    if (!data || !draft) return [];
    return buildOrderedPool(data.recommended_influencers, draft);
  }, [data, draft]);

  const standbyKols = useMemo(() => {
    if (!data || !draft) return [];
    return getStandbyKols(data, draft);
  }, [data, draft]);

  const setPrimary = (kolId: string) => {
    if (!draft || !data) return;
    const prevPrimary = draft.primary_kol_id;
    const newStandby = draft.standby_kol_ids.filter((id) => id !== kolId);
    if (prevPrimary && prevPrimary !== kolId) {
      newStandby.unshift(prevPrimary);
    }
    onUpdateDraft({
      primary_kol_id: kolId,
      standby_kol_ids: Array.from(new Set(newStandby)),
    });
  };

  const addStandby = (kolId: string) => {
    if (!draft || kolId === draft.primary_kol_id) return;
    if (draft.standby_kol_ids.includes(kolId)) return;
    onUpdateDraft({ standby_kol_ids: [...draft.standby_kol_ids, kolId] });
  };

  const removeStandby = (kolId: string) => {
    if (!draft) return;
    onUpdateDraft({
      standby_kol_ids: draft.standby_kol_ids.filter((id) => id !== kolId),
    });
  };

  useEffect(() => {
    setQuotationSent(normalizedDraft.quotation_sent);
    setBriefPackageSent(normalizedDraft.brief_package_sent);
  }, [normalizedDraft.quotation_sent, normalizedDraft.brief_package_sent]);

  const handleUpdateDeliveries = (next: KolDeliveries, distributionConfirmed?: boolean) => {
    onUpdateDraft({
      kol_deliveries: next,
      distribution_confirmed: distributionConfirmed ?? allDeliveriesApproved(next),
    });
  };

  const handleQuotation = () => {
    setQuotationSent(true);
    onUpdateDraft({ quotation_sent: true });
  };

  const handleCopyBrief = async () => {
    const text = ctx.darren_brief ?? data?.brief;
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedBrief(true);
    setTimeout(() => setCopiedBrief(false), 2000);
  };

  const handleExportPackage = async () => {
    const scripts = getActiveScripts(ctx);
    const md = buildExportMarkdown({
      product_name: ctx.product_name,
      target_audience: ctx.target_audience,
      pain_points: ctx.pain_points,
      compliant_claims: ctx.compliant_claims,
      compliance_score: ctx.compliance_score,
      compliant_version: ctx.compliant_version,
      xiaohongshu_copy: scripts?.xiaohongshu_copy,
      douyin_script: scripts?.douyin_script,
      darren_brief: ctx.darren_brief ?? data?.brief,
      brief_id: ctx.brief_id ?? data?.brief_id,
    });
    await navigator.clipboard.writeText(md);
    setCopiedPackage(true);
    setBriefPackageSent(true);
    onUpdateDraft({ brief_package_sent: true });
    setTimeout(() => setCopiedPackage(false), 2000);
  };

  const handleSaveToLibrary = async () => {
    const scripts = getActiveScripts(ctx);
    if (!scripts) return;
    const svc = getLibraryService();
    const briefId = ctx.brief_id ?? data?.brief_id;

    if (scripts.douyin_script) {
      await svc.createContentAsset({
        id: "",
        title: `${ctx.product_name} · 抖音脚本`,
        platform: "douyin",
        tags: ctx.content_tags ?? [],
        script_summary: scripts.douyin_script.scenes
          .map((s) => `[${s.time}] ${s.copy}`)
          .join(" → "),
        product_id: ctx.product_id,
        source_brief_id: briefId,
        created_at: new Date().toISOString(),
      });
    }
    if (scripts.xiaohongshu_copy) {
      await svc.createContentAsset({
        id: "",
        title: `${ctx.product_name} · 小红书笔记`,
        platform: "xiaohongshu",
        tags: ctx.content_tags ?? [],
        script_summary: scripts.xiaohongshu_copy.slice(0, 120),
        product_id: ctx.product_id,
        source_brief_id: briefId,
        created_at: new Date().toISOString(),
      });
    }
    setSavedLibrary(true);
    setTimeout(() => setSavedLibrary(false), 2000);
  };

  const handleConfirmComplete = () => {
    onConfirm();
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="shrink-0 border-b border-slate-100 px-4 py-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              {isSelect ? "达人初选" : "合作分发"}
            </h2>
            <span className="text-xs text-slate-500">· {ctx.product_name}</span>
            {data && (
              <span className="text-[10px] text-slate-400">
                {getSelectedVersionName(ctx)} · {data.tags_summary.platform}
              </span>
            )}
          </div>
          {data && isSelect && (
            <button
              type="button"
              disabled={isRunning}
              onClick={onRunDarren}
              className="shrink-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {isRunning ? "匹配中…" : "🔄 重新初选"}
            </button>
          )}
          {isDispatch && !ctx.darren_brief && (
            <button
              type="button"
              disabled={isRunning}
              onClick={onRunDarren}
              className="shrink-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {isRunning ? "准备中…" : "生成合作 Brief"}
            </button>
          )}
        </div>
      </header>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {!data ? (
          <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
            {isDispatch ? (
              <p className="text-sm text-slate-500">未选定达人</p>
            ) : (
              <button
                type="button"
                disabled={isRunning}
                onClick={onRunDarren}
                className="rounded-md bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700 disabled:opacity-50"
              >
                {isRunning ? "匹配中…" : "运行达人初选 Agent"}
              </button>
            )}
          </div>
        ) : isDispatch && primary ? (
          <>
            <PrimaryKolHero kol={primary} onShowScore={() => setScoreModalKol(primary)} />

            <BriefSendPanel
              quotationSent={quotationSent}
              briefPackageSent={briefPackageSent}
              copiedPackage={copiedPackage}
              savedLibrary={savedLibrary}
              onQuotation={handleQuotation}
              onExportPackage={handleExportPackage}
              onSaveLibrary={handleSaveToLibrary}
            />

            <KolDeliveryZone
              ctx={ctx}
              deliveries={deliveries}
              onUpdateDeliveries={handleUpdateDeliveries}
            />

            {standbyKols.length > 0 && (
              <div className="rounded-lg border border-slate-200 bg-white">
                <button
                  type="button"
                  onClick={() => setShowStandby((v) => !v)}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <span>备选达人</span>
                  <span className="text-slate-400">{showStandby ? "收起" : "展开"}</span>
                </button>
                {showStandby && (
                  <div className="border-t border-slate-100 p-2.5">
                    <KolCardScroller>
                      {standbyKols.map((kol) => (
                        <KolPoolCard
                          key={kol.kol_id}
                          kol={kol}
                          role="standby"
                          onShowScore={() => setScoreModalKol(kol)}
                          onSetPrimary={() => setPrimary(kol.kol_id)}
                          onRemove={() => removeStandby(kol.kol_id)}
                        />
                      ))}
                    </KolCardScroller>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            <Panel title="🎯 达人双轨池">
              {orderedPool.length === 0 ? (
                <p className="text-[11px] text-slate-500">暂无推荐达人</p>
              ) : (
                <KolCardScroller>
                  {orderedPool.map(({ kol, role }) => (
                    <KolPoolCard
                      key={kol.kol_id}
                      kol={kol}
                      role={role}
                      onShowScore={() => setScoreModalKol(kol)}
                      onSetPrimary={
                        role !== "primary" ? () => setPrimary(kol.kol_id) : undefined
                      }
                      onAddStandby={
                        role === "candidate" ? () => addStandby(kol.kol_id) : undefined
                      }
                      onRemove={
                        role === "standby" ? () => removeStandby(kol.kol_id) : undefined
                      }
                    />
                  ))}
                </KolCardScroller>
              )}
            </Panel>

            {isSelect && (
              <CreatorBriefPanel
                ctx={ctx}
                primaryName={primary?.kol_name}
                briefId={ctx.brief_id ?? data?.brief_id}
                briefText={ctx.darren_brief ?? data?.brief}
                onCopyBrief={handleCopyBrief}
                briefCopied={copiedBrief}
              />
            )}
          </>
        )}
      </div>

      {scoreModalKol && (
        <ScoreExplainModal kol={scoreModalKol} onClose={() => setScoreModalKol(null)} />
      )}

      {data && draft && (
        <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-3 py-2">
          <p className="text-[10px] text-slate-500">
            {isDispatch
              ? primary?.kol_name ?? "未选定"
              : primary?.kol_name ?? "未选定"}
            {isDispatch && allApproved && " · 已通过"}
            {isDispatch && darrenConfirmed && " · 已完成"}
            {!isDispatch && darrenConfirmed && " · 已确认"}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {isDispatch && (
              <button
                type="button"
                disabled={!data}
                onClick={handleExportPackage}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {copiedPackage ? "已复制 ✓" : "复制素材包"}
              </button>
            )}
            <button
              type="button"
              disabled={!primary || darrenConfirmed || (isDispatch && !allApproved)}
              onClick={handleConfirmComplete}
              className="rounded-md bg-brand-600 px-3 py-1.5 text-xs text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {darrenConfirmed
                ? "已完成 ✓"
                : isSelect
                  ? "确认初选 →"
                  : "确认完成流程"}
            </button>
          </div>
        </footer>
      )}
    </div>
  );
}
