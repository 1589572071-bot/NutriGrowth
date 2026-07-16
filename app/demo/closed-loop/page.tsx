"use client";

import { useState } from "react";
import { getAgentService } from "@/lib/services";
import type { ReviewOutput } from "@/lib/types";

const MOCK_CSV = `内容ID,播放量,互动率,转化率,内容标签
C001,150000,5.2%,3.1%,#痛点开场
C002,80000,3.1%,1.2%,#成分可视化
C003,200000,6.8%,3.5%,#家庭场景`;

export default function ClosedLoopPage() {
  const [review, setReview] = useState<ReviewOutput | null>(null);
  const [loading, setLoading] = useState(false);

  const handleUpload = async () => {
    setLoading(true);
    try {
      const service = getAgentService();
      const result = await service.runReview(
        {
          total_content: 156,
          avg_views: 123000,
          avg_engagement_rate: 4.7,
          top_conversion_rate: 3.2,
        },
        {
          session_id: "review-demo",
          product_id: "ntl-calcium-iron-zinc",
          product_name: "诺特兰德钙铁锌直饮包",
          category: "儿童营养",
          ingredients: [],
          current_step: 0,
          updated_at: new Date().toISOString(),
        }
      );
      setReview(result);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">增长闭环演示</h1>
        <p className="mt-1 text-sm text-slate-600">
          Path C · 模拟投放数据导入 → 效果复盘 Agent（Mock 静态结果）
        </p>
      </div>

      <div className="card">
        <h2 className="font-semibold text-slate-900">模拟 CSV 数据</h2>
        <pre className="mt-3 overflow-x-auto rounded-md bg-slate-50 p-3 text-xs text-slate-700">
          {MOCK_CSV}
        </pre>
        <button
          type="button"
          disabled={loading}
          onClick={handleUpload}
          className="mt-4 rounded-md bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {loading ? "分析中…" : "导入并运行效果复盘 Agent"}
        </button>
      </div>

      {review && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="card">
            <h3 className="font-semibold text-brand-700">高转化内容特征</h3>
            <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-slate-700">
              {review.top_performers.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
          <div className="card">
            <h3 className="font-semibold text-amber-700">优化建议</h3>
            <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-slate-700">
              {review.optimization_suggestions.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
          <div className="card sm:col-span-2">
            <h3 className="font-semibold text-slate-900">品牌资产标签（沉淀至知识库）</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {review.asset_tags.map((t) => (
                <span
                  key={t}
                  className="rounded-full bg-brand-50 px-3 py-1 text-sm text-brand-700"
                >
                  {t}
                </span>
              ))}
            </div>
            <p className="mt-4 text-xs text-slate-500">
              闭环反馈：optimization_feedback 将推送至内容创意 Agent 知识库（后端预留 R6）
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
