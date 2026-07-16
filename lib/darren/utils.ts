import type { WorkflowContext } from "@/lib/types";
import type { RecommendedDarren } from "@/lib/types";
import type {
  DarrenData,
  DarrenDraftState,
  DarrenFilterConfig,
  KolTierLabel,
  RecommendedInfluencer,
} from "@/lib/types/darren";
import { DEFAULT_DARREN_DRAFT } from "@/lib/types/darren";
import { mapContentToLegacy } from "@/lib/content/utils";
import { initContentDraft } from "@/lib/content/utils";

export function darrenTierColor(tier: KolTierLabel): string {
  if (tier === "S") return "bg-amber-50 text-amber-900 ring-amber-200";
  if (tier === "A") return "bg-slate-100 text-slate-800 ring-slate-200";
  return "bg-slate-50 text-slate-600 ring-slate-100";
}

export function darrenTierIcon(tier: KolTierLabel): string {
  if (tier === "S") return "🏆";
  if (tier === "A") return "⭐";
  return "📌";
}

export function formatFans(count: number): string {
  if (count >= 10_000) return `${(count / 10_000).toFixed(1)}w`;
  return String(count);
}

export function formatCurrency(amount: number): string {
  return `¥${amount.toLocaleString("zh-CN")}`;
}

export function getScriptPreview(ctx: WorkflowContext): string {
  if (ctx.content_data && ctx.content_draft) {
    const legacy = mapContentToLegacy(ctx.content_data, ctx.content_draft);
    const script = legacy.douyin_script;
    if (script?.scenes?.length) {
      return script.scenes.map((s) => s.copy).join(" ");
    }
    if (legacy.xiaohongshu_copy) return legacy.xiaohongshu_copy.slice(0, 200);
  }
  const scripts = ctx.generated_scripts;
  if (scripts?.douyin_script?.scenes?.length) {
    return scripts.douyin_script.scenes.map((s) => s.copy).join(" ");
  }
  return "脚本预览待生成";
}

export function initDarrenDraft(data: DarrenData): DarrenDraftState {
  const sTier = data.recommended_influencers.find((k) => k.match_scores.tier_label === "S");
  const primary = sTier ?? data.recommended_influencers[0];
  const standby = data.recommended_influencers
    .filter((k) => k.kol_id !== primary?.kol_id)
    .slice(0, 4)
    .map((k) => k.kol_id);
  return {
    ...DEFAULT_DARREN_DRAFT,
    primary_kol_id: primary?.kol_id ?? null,
    standby_kol_ids: standby,
  };
}

export function mapDarrenToLegacy(data: DarrenData, draft: DarrenDraftState): {
  recommended_darrens: RecommendedDarren[];
  darren_brief: string;
  brief_id: string;
} {
  const all = [...data.recommended_influencers];
  return {
    recommended_darrens: all.slice(0, 3).map((k) => ({
      type: k.kol_name,
      match_score: Math.round(k.match_scores.composite_score * 100),
      reason: k.spt_exclusive_insight,
    })),
    darren_brief: data.brief,
    brief_id: data.brief_id,
  };
}

export function getPrimaryKol(
  data: DarrenData,
  draft: DarrenDraftState
): RecommendedInfluencer | undefined {
  if (!draft.primary_kol_id) return data.recommended_influencers[0];
  return (
    data.recommended_influencers.find((k) => k.kol_id === draft.primary_kol_id) ??
    data.recommended_influencers[0]
  );
}

export function getStandbyKols(
  data: DarrenData,
  draft: DarrenDraftState
): RecommendedInfluencer[] {
  return draft.standby_kol_ids
    .map((id) => data.recommended_influencers.find((k) => k.kol_id === id))
    .filter((k): k is RecommendedInfluencer => !!k);
}

export function applyFilterPatch(
  current: DarrenFilterConfig,
  patch: Partial<DarrenFilterConfig>
): DarrenFilterConfig {
  return { ...current, ...patch };
}

export function getSelectedVersionName(ctx: WorkflowContext): string {
  const draft = ctx.content_draft ?? (ctx.content_data ? initContentDraft(ctx.content_data) : null);
  if (!draft || !ctx.content_data) return "未选定";
  const v = ctx.content_data.versions.find((x) => x.version_id === draft.selected_version_id);
  return v?.version_name ?? "未选定";
}
