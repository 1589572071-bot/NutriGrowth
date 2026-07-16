"use client";

import { useState } from "react";
import { getActiveScripts } from "@/lib/utils";
import type { GeneratedScripts, WorkflowContext } from "@/lib/types";

type ScriptTab = "xiaohongshu" | "douyin" | "live";

interface AgentOutputPanelProps {
  ctx: WorkflowContext;
  activeStep: string;
  editable?: boolean;
  onScriptsChange?: (scripts: GeneratedScripts) => void;
}

export function AgentOutputPanel({
  ctx,
  activeStep,
  editable = false,
  onScriptsChange,
}: AgentOutputPanelProps) {
  const [scriptTab, setScriptTab] = useState<ScriptTab>("xiaohongshu");
  const scripts = getActiveScripts(ctx);

  const updateScripts = (patch: Partial<GeneratedScripts>) => {
    if (!scripts || !onScriptsChange) return;
    onScriptsChange({ ...scripts, ...patch });
  };

  return (
    <div className="space-y-4">
      {(activeStep === "insight" || ctx.target_audience) && (
        <section className="card">
          <h3 className="mb-3 font-semibold text-slate-900">用户洞察报告</h3>
          {ctx.target_audience ? (
            <div className="space-y-3 text-sm text-slate-700">
              <p>
                <span className="font-medium">目标人群：</span>
                {ctx.target_audience.segment}（{ctx.target_audience.identity}）
              </p>
              <div>
                <p className="font-medium">场景痛点：</p>
                <ul className="mt-1 list-inside list-disc">
                  {ctx.pain_points?.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-medium">内容机会点：</p>
                <ul className="mt-1 list-inside list-disc">
                  {ctx.content_opportunities?.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-wrap gap-2">
                {ctx.audience_tags?.map((t) => (
                  <span
                    key={t}
                    className="rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-400">点击「运行洞察 Agent」生成报告</p>
          )}
        </section>
      )}

      {ctx.compliant_claims && activeStep !== "nutrition" && (
        <section className="card">
          <h3 className="mb-3 font-semibold text-slate-900">营养知识卡片</h3>
          {ctx.compliant_claims ? (
            <div className="space-y-3 text-sm">
              <div>
                <p className="font-medium text-brand-700">合规功效表述</p>
                <ul className="mt-1 list-inside list-disc text-slate-700">
                  {ctx.compliant_claims.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-medium text-red-600">禁用表述</p>
                <ul className="mt-1 list-inside list-disc text-slate-700">
                  {ctx.forbidden_claims?.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-medium text-slate-900">场景化卖点</p>
                <ul className="mt-1 list-inside list-disc text-slate-700">
                  {ctx.scenario_copy?.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-400">等待营养知识 Agent…</p>
          )}
        </section>
      )}

      {(activeStep === "content" ||
        activeStep === "compliance" ||
        scripts) && (
        <section className="card">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold text-slate-900">多平台内容剧本</h3>
            {editable && (
              <span className="text-xs text-brand-600">可编辑 · 修改后重新送审</span>
            )}
          </div>
          {scripts ? (
            <div className="space-y-4 text-sm">
              <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
                {(
                  [
                    { id: "xiaohongshu", label: "小红书" },
                    { id: "douyin", label: "抖音" },
                    { id: "live", label: "直播" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setScriptTab(tab.id)}
                    className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                      scriptTab === tab.id
                        ? "bg-white text-brand-700 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {scriptTab === "xiaohongshu" && (
                editable ? (
                  <textarea
                    value={scripts.xiaohongshu_copy ?? ""}
                    onChange={(e) => updateScripts({ xiaohongshu_copy: e.target.value })}
                    rows={12}
                    className="w-full rounded-md border border-slate-200 p-3 font-sans text-sm text-slate-700 focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-200"
                  />
                ) : (
                  <pre className="whitespace-pre-wrap rounded-md bg-slate-50 p-3 text-slate-700">
                    {scripts.xiaohongshu_copy}
                  </pre>
                )
              )}

              {scriptTab === "douyin" && scripts.douyin_script && (
                editable ? (
                  <div className="space-y-2">
                    {scripts.douyin_script.scenes.map((s, i) => (
                      <div key={s.time} className="rounded-md border border-slate-200 p-2">
                        <span className="font-mono text-xs text-slate-500">{s.time}</span>
                        <textarea
                          value={s.copy}
                          onChange={(e) => {
                            const scenes = [...scripts.douyin_script!.scenes];
                            scenes[i] = { ...scenes[i], copy: e.target.value };
                            updateScripts({
                              douyin_script: { ...scripts.douyin_script!, scenes },
                            });
                          }}
                          rows={2}
                          className="mt-1 w-full rounded border-0 bg-slate-50 p-2 text-sm focus:ring-1 focus:ring-brand-200"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div>
                    <p className="font-medium text-slate-900">
                      {scripts.douyin_script.title}
                    </p>
                    <ul className="mt-1 space-y-1">
                      {scripts.douyin_script.scenes.map((s) => (
                        <li key={s.time} className="rounded-md bg-slate-50 px-3 py-2">
                          <span className="font-mono text-xs text-slate-500">{s.time}</span>{" "}
                          {s.visual} — {s.copy}
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              )}

              {scriptTab === "live" && scripts.live_script && (
                editable ? (
                  <div className="space-y-2">
                    {scripts.live_script.segments.map((s, i) => (
                      <div key={s.time} className="rounded-md border border-slate-200 p-2">
                        <span className="font-mono text-xs text-slate-500">{s.time}</span>
                        <textarea
                          value={s.content}
                          onChange={(e) => {
                            const segments = [...scripts.live_script!.segments];
                            segments[i] = { ...segments[i], content: e.target.value };
                            updateScripts({
                              live_script: { ...scripts.live_script!, segments },
                            });
                          }}
                          rows={2}
                          className="mt-1 w-full rounded border-0 bg-slate-50 p-2 text-sm focus:ring-1 focus:ring-brand-200"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <ul className="space-y-1">
                    {scripts.live_script.segments.map((s) => (
                      <li key={s.time} className="rounded-md bg-slate-50 px-3 py-2">
                        <span className="font-mono text-xs text-slate-500">{s.time}</span>{" "}
                        {s.content}
                      </li>
                    ))}
                  </ul>
                )
              )}

              <div className="flex flex-wrap gap-2">
                {ctx.content_tags?.map((t) => (
                  <span key={t} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-400">等待内容创意 Agent 生成剧本…</p>
          )}
        </section>
      )}

      {(activeStep === "compliance" || ctx.compliance_score !== undefined) && (
        <section className="card">
          <h3 className="mb-3 font-semibold text-slate-900">剧本合规审核报告</h3>
          {ctx.compliance_score !== undefined ? (
            <div className="space-y-3 text-sm">
              <p className="text-slate-600">
                审核对象：全平台剧本拼接文本
                {ctx.script_draft && (
                  <span className="ml-2 text-amber-600">（含手动改稿）</span>
                )}
              </p>
              {ctx.risk_items && ctx.risk_items.length > 0 && (
                <div>
                  <p className="font-medium text-slate-900">风险项</p>
                  <ul className="mt-2 space-y-2">
                    {ctx.risk_items.map((r, i) => (
                      <li
                        key={`${r.original}-${i}`}
                        className={`rounded-md px-3 py-2 ${
                          r.level === "high"
                            ? "bg-red-50 text-red-800"
                            : r.level === "medium"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-slate-50 text-slate-700"
                        }`}
                      >
                        <span className="font-medium">[{r.level}]</span> {r.original}
                        {r.position && (
                          <span className="text-xs text-slate-500"> · {r.position}</span>
                        )}
                        <span className="block text-xs">— {r.rule}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {ctx.modification_suggestions && ctx.modification_suggestions.length > 0 && (
                <div>
                  <p className="font-medium text-slate-900">修改建议</p>
                  <ul className="mt-1 list-inside list-disc text-slate-700">
                    {ctx.modification_suggestions.map((m) => (
                      <li key={m.risk_index}>{m.suggestion}</li>
                    ))}
                  </ul>
                </div>
              )}
              {ctx.compliant_version && (
                <div>
                  <p className="font-medium text-brand-700">合规改写版本</p>
                  <p className="mt-1 rounded-md bg-brand-50 p-3 text-slate-700">
                    {ctx.compliant_version}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-400">提交剧本后运行合规审核 Agent…</p>
          )}
        </section>
      )}

      {(activeStep === "darren" || activeStep === "export" || ctx.darren_brief) && (
        <section className="card">
          <h3 className="mb-3 font-semibold text-slate-900">达人匹配 & Brief</h3>
          {ctx.recommended_darrens ? (
            <div className="space-y-3 text-sm">
              <ul className="space-y-2">
                {ctx.recommended_darrens.map((d) => (
                  <li
                    key={d.type}
                    className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2"
                  >
                    <span>{d.type}</span>
                    <span className="font-medium text-brand-700">匹配度 {d.match_score}%</span>
                  </li>
                ))}
              </ul>
              {ctx.darren_brief && (
                <pre className="whitespace-pre-wrap rounded-md bg-brand-50 p-3 text-slate-700">
                  {ctx.darren_brief}
                </pre>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-400">等待达人匹配 Agent…</p>
          )}
        </section>
      )}
    </div>
  );
}
