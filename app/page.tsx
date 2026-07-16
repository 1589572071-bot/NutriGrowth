import Link from "next/link";
import { LibraryPreview } from "@/components/home/library-preview";

const paths = [
  {
    href: "/workflow/new",
    title: "新品内容生产",
    desc: "选产品 → 5 步 Agent 串联 → 达人分发与素材包",
    tag: "Path A · 主 Demo",
    color: "border-brand-200 bg-brand-50",
  },
  {
    href: "/compliance",
    title: "合规快审",
    desc: "粘贴达人脚本 → 五层检测 → 风险报告 + 合规改写版",
    tag: "Path B · 核心差异化",
    color: "border-amber-200 bg-amber-50",
  },
  {
    href: "/demo/closed-loop",
    title: "增长闭环",
    desc: "模拟投放数据 → 效果复盘 → 内容迭代建议",
    tag: "Path C · 演示占位",
    color: "border-slate-200 bg-slate-50",
  },
];

export default function HomePage() {
  return (
    <div className="space-y-10">
      <section className="text-center">
        <p className="text-sm font-medium text-brand-600">斯伯特集团 · AI 内容增长工具</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          NutriGrowth AI
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-slate-600">
          营养健康品牌 AI 内容增长中枢 — 将用户洞察、营养知识、合规审核、内容创意、达人匹配、效果复盘
          六大能力整合为多 Agent 工作流，实现人机协同的内容生产范式。
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {paths.map((p) => (
          <Link
            key={p.href}
            href={p.href}
            className={`card border-2 transition hover:shadow-md ${p.color}`}
          >
            <span className="text-xs font-medium text-slate-500">{p.tag}</span>
            <h2 className="mt-2 text-lg font-semibold text-slate-900">{p.title}</h2>
            <p className="mt-2 text-sm text-slate-600">{p.desc}</p>
            <span className="mt-4 inline-block text-sm font-medium text-brand-700">
              进入 →
            </span>
          </Link>
        ))}
      </section>

      <LibraryPreview />
    </div>
  );
}
