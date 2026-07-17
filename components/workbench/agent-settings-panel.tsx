"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { getLibraryService } from "@/lib/services/library-index";
import { WORKFLOW_STEPS, type WorkflowContext, type WorkflowStep } from "@/lib/types";
import type { ContentAsset } from "@/lib/types/library";

interface AgentSettingsPanelProps {
  activeStep: WorkflowStep;
  ctx: WorkflowContext;
  onUpdate: (patch: Partial<WorkflowContext>) => void;
  compact?: boolean;
}

const PLATFORM_OPTIONS = [
  { value: "all", label: "全平台" },
  { value: "xiaohongshu", label: "小红书" },
  { value: "douyin", label: "抖音" },
  { value: "live", label: "直播" },
] as const;

const INSIGHT_SOURCES = ["历史洞察", "达人评论", "用户调研", "客服工单", "高转化脚本"];

function cn(...parts: Array<string | false | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function usePanelStyles(compact: boolean) {
  return {
    title: compact ? "text-xs font-semibold text-slate-900" : "text-sm font-semibold text-slate-900",
    badge: compact
      ? "inline-block rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600"
      : "rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600",
    body: "space-y-2.5",
    label: "block text-[10px] font-semibold text-slate-700",
    value: "mt-1 text-[10px] leading-relaxed text-slate-600",
    chipRow: "mt-1 flex flex-wrap gap-1",
    chip: "rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600",
    toggle: (selected: boolean, accent: "brand" | "danger" = "brand") =>
      cn(
        "rounded-md px-2 py-0.5 text-[10px] font-medium transition",
        selected
          ? accent === "danger"
            ? "bg-red-600 text-white"
            : "bg-brand-600 text-white"
          : "border border-slate-200 text-slate-600 hover:bg-slate-50"
      ),
    field:
      "mt-1 w-full rounded-md border border-slate-200 px-2 py-1 text-[10px] text-slate-700 focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-200",
    link: "mt-1 inline-block text-[10px] font-medium text-brand-600 hover:underline",
  };
}

function Field({
  label,
  children,
  styles,
}: {
  label: string;
  children: ReactNode;
  styles: ReturnType<typeof usePanelStyles>;
}) {
  return (
    <div>
      <label className={styles.label}>{label}</label>
      {children}
    </div>
  );
}

export function AgentSettingsPanel({
  activeStep,
  ctx,
  onUpdate,
  compact = false,
}: AgentSettingsPanelProps) {
  const [assets, setAssets] = useState<ContentAsset[]>([]);
  const stepMeta = WORKFLOW_STEPS.find((s) => s.id === activeStep);
  const s = usePanelStyles(compact);

  useEffect(() => {
    if (activeStep === "content") {
      getLibraryService()
        .listContentAssets()
        .then(setAssets)
        .catch(() => {});
    }
  }, [activeStep]);

  if (!stepMeta) return null;

  return (
    <div
      className={cn(
        "rounded-lg border border-slate-200 bg-white shadow-sm",
        compact ? "p-2" : "rounded-xl p-3"
      )}
    >
      <div className={cn(compact ? "mb-2 space-y-1" : "mb-3 flex items-center justify-between")}>
        <h2 className={s.title}>Agent 设置</h2>
        <span className={s.badge}>{compact ? stepMeta.owner : `负责人：${stepMeta.owner}`}</span>
      </div>

      {activeStep === "insight" && (
        <div className={s.body}>
          <Field label="营销策略" styles={s}>
            <div className={cn(s.chipRow, "gap-1.5")}>
              {(["conversion", "exposure"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => onUpdate({ marketing_goal: g })}
                  className={s.toggle(ctx.marketing_goal === g)}
                >
                  {g === "conversion" ? "偏转化" : "偏曝光"}
                </button>
              ))}
            </div>
          </Field>

          <Field label="检索数据源" styles={s}>
            <div className={s.chipRow}>
              {INSIGHT_SOURCES.map((source) => (
                <span key={source} className={s.chip}>
                  {source}
                </span>
              ))}
            </div>
          </Field>

          {ctx.product_tags && (
            <Field label="产品标签摘要" styles={s}>
              <p className={s.value}>
                {ctx.product_tags.category.join("/")} ·{" "}
                {ctx.product_tags.ingredient.slice(0, 2).join("、")}
              </p>
            </Field>
          )}
        </div>
      )}

      {activeStep === "nutrition" && (
        <div className={s.body}>
          <Field label="产品库" styles={s}>
            <Link href="/library?tab=products" className={s.link}>
              前往产品库 →
            </Link>
          </Field>
        </div>
      )}

      {activeStep === "content" && (
        <div className={s.body}>
          <Field label="参考模板" styles={s}>
            <select
              value={ctx.reference_asset_id ?? ""}
              onChange={(e) => onUpdate({ reference_asset_id: e.target.value || undefined })}
              className={s.field}
            >
              <option value="">不引用模板</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}（{a.platform}）
                </option>
              ))}
            </select>
          </Field>

          <Field label="合规审核范围" styles={s}>
            <div className={cn(s.chipRow, "gap-1.5")}>
              {PLATFORM_OPTIONS.map((o) => {
                const selected = ctx.audit_platforms?.includes(o.value) ?? o.value === "all";
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => onUpdate({ audit_platforms: [o.value] })}
                    className={s.toggle(selected)}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label="审核严格度" styles={s}>
            <div className={s.chipRow}>
              <button
                type="button"
                onClick={() =>
                  onUpdate({
                    compliance_strictness:
                      ctx.compliance_strictness === "strict" ? "standard" : "strict",
                  })
                }
                className={s.toggle(ctx.compliance_strictness === "strict", "danger")}
              >
                {ctx.compliance_strictness === "strict" ? "严格模式" : "标准模式"}
              </button>
            </div>
          </Field>
        </div>
      )}

      {activeStep === "darren" && (
        <div className={s.body}>
          <Field label="匹配阶段" styles={s}>
            <p className={s.value}>初选</p>
          </Field>
          <Field label="预算区间" styles={s}>
            <select
              value={ctx.budget_range ?? ""}
              onChange={(e) => onUpdate({ budget_range: e.target.value || undefined })}
              className={s.field}
            >
              <option value="">不限</option>
              <option value="1-5万">1-5 万</option>
              <option value="5-20万">5-20 万</option>
              <option value="20万+">20 万+</option>
            </select>
          </Field>

          <Field label="优先达人类型" styles={s}>
            <input
              type="text"
              value={ctx.priority_darren_type ?? ""}
              onChange={(e) => onUpdate({ priority_darren_type: e.target.value || undefined })}
              placeholder="如：母婴博主"
              className={s.field}
            />
          </Field>
        </div>
      )}

      {activeStep === "darren_confirm" && (
        <div className={s.body}>
          <Field label="协同阶段" styles={s}>
            <p className={s.value}>分发</p>
          </Field>
          <Field label="预算区间" styles={s}>
            <select
              value={ctx.budget_range ?? ""}
              onChange={(e) => onUpdate({ budget_range: e.target.value || undefined })}
              className={s.field}
            >
              <option value="">不限</option>
              <option value="1-5万">1-5 万</option>
              <option value="5-20万">5-20 万</option>
              <option value="20万+">20 万+</option>
            </select>
          </Field>

          <Field label="优先达人类型" styles={s}>
            <input
              type="text"
              value={ctx.priority_darren_type ?? ""}
              onChange={(e) => onUpdate({ priority_darren_type: e.target.value || undefined })}
              placeholder="如：母婴博主"
              className={s.field}
            />
          </Field>
        </div>
      )}
    </div>
  );
}
