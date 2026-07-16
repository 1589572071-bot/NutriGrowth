"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getAgentService } from "@/lib/services";
import { getLibraryService } from "@/lib/services/library-index";
import type { ComplianceReport } from "@/lib/types";
import type { ViolationCase } from "@/lib/types/library";

const SAMPLE_VIOLATION = `诺特兰德钙铁锌直饮包，每包含300mg钙+1.2mg铁+2mg锌。
增强免疫力，预防缺铁性贫血，孩子长高不愁。
这是最好喝的钙，绝对有效！`;

const SAMPLE_COMPLIANT = `诺特兰德钙铁锌直饮包，每包含300mg钙+1.2mg铁+2mg锌，开袋即饮，孩子主动喝。
支持儿童成长营养补充。经SGS检测认证。
保健食品不是药物，不能代替药物治疗疾病。`;

export default function CompliancePage() {
  const [text, setText] = useState(SAMPLE_VIOLATION);
  const [report, setReport] = useState<ComplianceReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [cases, setCases] = useState<ViolationCase[]>([]);

  useEffect(() => {
    const prefill = sessionStorage.getItem("compliance-prefill");
    if (prefill) {
      setText(prefill);
      sessionStorage.removeItem("compliance-prefill");
    }
    getLibraryService()
      .listViolationCases()
      .then(setCases)
      .catch(() => {});
  }, []);

  const handleAudit = async () => {
    setLoading(true);
    try {
      const service = getAgentService();
      const result = await service.runCompliance(text, {
        session_id: "compliance-standalone",
        product_id: "ntl-calcium-iron-zinc",
        product_name: "诺特兰德钙铁锌直饮包",
        category: "儿童营养",
        ingredients: [],
        current_step: 0,
        updated_at: new Date().toISOString(),
      });
      setReport(result);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">合规快审</h1>
        <p className="mt-1 text-sm text-slate-600">
          Path B · 粘贴达人脚本，五层合规检测（Mock + 关键词匹配）
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setText(SAMPLE_VIOLATION)}
          className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700"
        >
          加载违规样例
        </button>
        <button
          type="button"
          onClick={() => setText(SAMPLE_COMPLIANT)}
          className="rounded-md border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs text-brand-700"
        >
          加载合规样例
        </button>
        <Link
          href="/library"
          className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
        >
          管理违规案例库 →
        </Link>
      </div>

      {cases.length > 0 && (
        <div className="card">
          <p className="text-sm font-medium text-slate-900">来自违规案例库</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {cases.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setText(c.original_text)}
                className="rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-800 hover:bg-amber-100"
              >
                {c.title}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-3 font-semibold text-slate-900">待审核文案</h2>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={12}
            className="w-full rounded-md border border-slate-200 p-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            placeholder="粘贴达人提交的脚本或文案…"
          />
          <button
            type="button"
            disabled={loading}
            onClick={handleAudit}
            className="mt-3 w-full rounded-md bg-brand-600 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {loading ? "审核中…" : "开始合规审核"}
          </button>
        </div>

        <div className="space-y-4">
          {report ? (
            <>
              <div className="card text-center">
                <p className="text-xs text-slate-500">合规评分</p>
                <p
                  className={`text-5xl font-bold ${
                    report.compliance_score >= 80
                      ? "text-brand-600"
                      : report.compliance_score >= 60
                        ? "text-amber-600"
                        : "text-red-600"
                  }`}
                >
                  {report.compliance_score}
                </p>
                {report.blocked_flag && (
                  <p className="mt-2 text-sm text-red-600">高风险拦截 · 需修改后继续</p>
                )}
              </div>

              <div className="card">
                <h3 className="font-semibold text-slate-900">风险项清单</h3>
                <ul className="mt-3 space-y-2">
                  {report.risk_items.map((r, i) => (
                    <li
                      key={i}
                      className={`rounded-md px-3 py-2 text-sm ${
                        r.level === "high"
                          ? "bg-red-50 text-red-800"
                          : r.level === "medium"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-slate-50 text-slate-700"
                      }`}
                    >
                      <span className="font-medium">[{r.level}]</span> {r.original}
                      <p className="mt-0.5 text-xs opacity-80">{r.rule}</p>
                      {report.modification_suggestions[i] && (
                        <p className="mt-1 text-xs">
                          建议：{report.modification_suggestions[i].suggestion}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="card">
                <h3 className="font-semibold text-brand-700">合规改写版</h3>
                <p className="mt-2 rounded-md bg-brand-50 p-3 text-sm text-slate-700">
                  {report.compliant_version}
                </p>
              </div>
            </>
          ) : (
            <div className="card flex h-64 items-center justify-center text-sm text-slate-400">
              输入文案并点击「开始合规审核」
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
