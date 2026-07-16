"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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

export function AgentSettingsPanel({
  activeStep,
  ctx,
  onUpdate,
  compact = false,
}: AgentSettingsPanelProps) {
  const [assets, setAssets] = useState<ContentAsset[]>([]);
  const stepMeta = WORKFLOW_STEPS.find((s) => s.id === activeStep);

  useEffect(() => {
    if (activeStep === "content") {
      getLibraryService()
        .listContentAssets()
        .then(setAssets)
        .catch(() => {});
    }
  }, [activeStep]);

  if (!stepMeta || activeStep === "export") return null;

  return (
    <div
      className={`rounded-lg border border-slate-200 bg-white shadow-sm ${
        compact ? "p-2" : "rounded-xl p-3"
      }`}
    >
      <div className={`${compact ? "mb-2" : "mb-3"} ${compact ? "space-y-1" : "flex items-center justify-between"}`}>
        <h2 className={`font-semibold text-slate-900 ${compact ? "text-xs" : "text-sm"}`}>
          Agent 设置
        </h2>
        <span
          className={`rounded-full bg-slate-100 text-slate-600 ${
            compact ? "inline-block px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-xs"
          }`}
        >
          {compact ? stepMeta.owner : `负责人：${stepMeta.owner}`}
        </span>
      </div>

      {activeStep === "select" && (
        <p className="text-xs leading-relaxed text-slate-500">
          从产品库选择 SKU 即可开始。平台、剧本风格与达人筛选将在后续步骤分别配置。
        </p>
      )}

      {activeStep === "insight" && (
        <div className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-medium text-slate-600">营销策略</label>
            <div className="mt-1 flex gap-2">
              {(["conversion", "exposure"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => onUpdate({ marketing_goal: g })}
                  className={`rounded-md px-3 py-1 text-xs ${
                    ctx.marketing_goal === g
                      ? "bg-brand-600 text-white"
                      : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {g === "conversion" ? "偏转化" : "偏曝光"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">检索数据源（Mock）</label>
            <div className="mt-1 flex flex-wrap gap-1">
              {["历史洞察", "达人评论", "用户调研", "客服工单", "高转化脚本"].map((s) => (
                <span key={s} className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                  {s}
                </span>
              ))}
            </div>
          </div>
          {ctx.product_tags && (
            <div>
              <label className="block text-xs font-medium text-slate-600">产品标签摘要</label>
              <p className="mt-1 text-xs text-slate-500">
                {ctx.product_tags.category.join("/")} · {ctx.product_tags.ingredient.slice(0, 2).join("、")}
              </p>
            </div>
          )}
        </div>
      )}

      {activeStep === "nutrition" && (
        <div className="text-sm text-slate-600">
          <p>备案数据来源：产品库</p>
          <Link
            href="/library?tab=products"
            className="mt-2 inline-block text-xs text-brand-600 hover:underline"
          >
            前往产品库核对备案信息 →
          </Link>
        </div>
      )}

      {activeStep === "content" && (
        <div className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-medium text-slate-600">参考模板（可选）</label>
            <select
              value={ctx.reference_asset_id ?? ""}
              onChange={(e) =>
                onUpdate({ reference_asset_id: e.target.value || undefined })
              }
              className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5"
            >
              <option value="">不引用模板</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}（{a.platform}）
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">合规审核范围</label>
            <div className="mt-1 flex flex-wrap gap-2">
              {PLATFORM_OPTIONS.map((o) => {
                const selected = ctx.audit_platforms?.includes(o.value) ?? o.value === "all";
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => onUpdate({ audit_platforms: [o.value] })}
                    className={`rounded-md px-2 py-1 text-xs ${
                      selected
                        ? "bg-brand-600 text-white"
                        : "border border-slate-200 text-slate-600"
                    }`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">审核严格度</label>
            <button
              type="button"
              onClick={() =>
                onUpdate({
                  compliance_strictness:
                    ctx.compliance_strictness === "strict" ? "standard" : "strict",
                })
              }
              className={`mt-1 rounded-md px-3 py-1 text-xs ${
                ctx.compliance_strictness === "strict"
                  ? "bg-red-600 text-white"
                  : "border border-slate-200 text-slate-600"
              }`}
            >
              {ctx.compliance_strictness === "strict" ? "严格模式" : "标准模式"}
            </button>
          </div>
        </div>
      )}

      {activeStep === "compliance" && (
        <p className="text-xs text-slate-500">合规审核已合并至「内容创意」步，请在该步完成送审与复核。</p>
      )}

      {activeStep === "darren" && (
        <div className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-medium text-slate-600">预算区间</label>
            <select
              value={ctx.budget_range ?? ""}
              onChange={(e) => onUpdate({ budget_range: e.target.value || undefined })}
              className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs"
            >
              <option value="">不限</option>
              <option value="1-5万">1-5 万</option>
              <option value="5-20万">5-20 万</option>
              <option value="20万+">20 万+</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">优先达人类型</label>
            <input
              type="text"
              value={ctx.priority_darren_type ?? ""}
              onChange={(e) => onUpdate({ priority_darren_type: e.target.value || undefined })}
              placeholder="如：母婴博主"
              className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs"
            />
          </div>
          {ctx.darren_data?.data_coverage_report && (
            <details className="rounded-md border border-slate-200 bg-slate-50/80 p-2">
              <summary className="cursor-pointer text-[10px] font-medium text-slate-600">
                数据源状态（后端 · 对接用）
              </summary>
              <div className="mt-2 space-y-1 text-[10px] text-slate-500">
                <p>
                  {ctx.darren_data.runtime_data_source} · 就绪度{" "}
                  {Math.round(ctx.darren_data.data_coverage_report.data_readiness_score * 100)}%
                </p>
                <ul className="space-y-0.5">
                  {ctx.darren_data.data_coverage_report.connected_mock_assets?.map((a) => (
                    <li key={a.id}>
                      {a.label}（{a.mock_record_count ?? 0} 条 Mock）
                    </li>
                  ))}
                </ul>
                <p className="text-slate-400">
                  由 API <code className="text-[9px]">data_coverage_report</code> 返回，生产环境不对媒介运营展示。
                </p>
              </div>
            </details>
          )}
        </div>
      )}

      {(activeStep === "insight" ||
        activeStep === "nutrition" ||
        activeStep === "content" ||
        activeStep === "compliance" ||
        activeStep === "darren") && (
        <p className={`text-slate-400 ${compact ? "mt-2 text-[10px]" : "mt-3 text-xs"}`}>
          {stepMeta.agent} · 设置将写入工作流上下文
        </p>
      )}
    </div>
  );
}
