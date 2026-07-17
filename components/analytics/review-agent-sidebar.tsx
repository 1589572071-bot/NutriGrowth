"use client";

import { useEffect, useRef, useState } from "react";
import { ReviewAttributionPanel } from "@/components/analytics/review-attribution-panel";
import { answerAnalyticsQuery } from "@/lib/analytics/review-copilot";
import type { CompanyAnalyticsSnapshot, ProductCampaignAnalytics } from "@/lib/types/analytics";
import type { ReviewOutput } from "@/lib/types";

interface AgentMessage {
  id: string;
  role: "user" | "agent";
  text: string;
}

const SUGGESTIONS = ["当前 SKU ROI 表现", "投放前后 GMV 对比", "运行完整复盘"];

export function ReviewAgentSidebar({
  snapshot,
  product,
  review,
  reviewLoading,
  onRunReview,
}: {
  snapshot: CompanyAnalyticsSnapshot;
  product: ProductCampaignAnalytics | undefined;
  review: ReviewOutput | null;
  reviewLoading: boolean;
  onRunReview: () => void;
}) {
  const [messages, setMessages] = useState<AgentMessage[]>([
    {
      id: "welcome",
      role: "agent",
      text: "我是复盘 Agent，可帮你查看看板数据、解读投放表现，或运行完整复盘生成 Path 1 回写建议。",
    },
  ]);
  const [input, setInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const busy = reviewLoading || chatBusy;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, review]);

  const pushMessage = (role: AgentMessage["role"], text: string) => {
    setMessages((prev) => [...prev, { id: `${Date.now()}-${role}`, role, text }]);
  };

  const handleSend = async () => {
    const raw = input.trim();
    if (!raw || busy || !product) return;

    pushMessage("user", raw);
    setInput("");

    if (/运行.*复盘|完整复盘|复盘\s*agent/i.test(raw)) {
      onRunReview();
      pushMessage("agent", "正在运行复盘 Agent，请稍候…");
      return;
    }

    setChatBusy(true);
    try {
      await new Promise((r) => setTimeout(r, 320));
      pushMessage("agent", answerAnalyticsQuery(raw, snapshot, product));
    } finally {
      setChatBusy(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col border-l border-slate-200 bg-slate-50/40">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5">
        <p className="text-xs font-semibold text-slate-900">复盘 Agent</p>
        <button
          type="button"
          disabled={busy || !product}
          onClick={onRunReview}
          className="rounded-md bg-brand-600 px-2.5 py-1 text-[10px] font-medium text-white hover:bg-brand-700 disabled:opacity-40"
        >
          {reviewLoading ? "分析中…" : "运行复盘"}
        </button>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
        <ul className="space-y-2">
          {messages.map((msg) => (
            <li
              key={msg.id}
              className={`max-w-[96%] whitespace-pre-wrap rounded-lg px-2.5 py-1.5 text-[11px] leading-relaxed ${
                msg.role === "agent"
                  ? "mr-auto border border-slate-200 bg-white text-slate-800"
                  : "ml-auto border border-brand-200 bg-brand-50 text-brand-900"
              }`}
            >
              {msg.text}
            </li>
          ))}
        </ul>

        {review && (
          <div className="mt-3 border-t border-slate-200 pt-3">
            <ReviewAttributionPanel review={review} compact />
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-slate-200 bg-white p-2.5">
        <div className="mb-2 flex flex-wrap gap-1">
          {SUGGESTIONS.map((label) => (
            <button
              key={label}
              type="button"
              disabled={busy}
              onClick={() => setInput(label)}
              className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[9px] text-slate-700 hover:border-brand-200 hover:bg-brand-50 disabled:opacity-40"
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1.5 focus-within:border-brand-400 focus-within:ring-1 focus-within:ring-brand-100">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            rows={2}
            placeholder="查数据、问 ROI / GMV / 达人表现…"
            className="min-h-[40px] flex-1 resize-none border-0 bg-transparent text-[11px] text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            disabled={busy || !input.trim() || !product}
            onClick={() => void handleSend()}
            title="发送"
            className="mb-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-brand-600 hover:bg-brand-50 disabled:opacity-30"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-4 w-4"
              aria-hidden
            >
              <path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
