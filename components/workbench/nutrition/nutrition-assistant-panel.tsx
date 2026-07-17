"use client";

import { useEffect, useRef, useState } from "react";
import {
  inferActionFromRefs,
  parseNutritionChatInput,
  primaryPainIdFromRefs,
  type NutritionChatRefTarget,
} from "@/lib/nutrition/chat-refs";
import type { NutritionCopilotActionId } from "@/lib/nutrition/copilot-actions";
import type { NutritionData } from "@/lib/types/nutrition";

interface AssistantMessage {
  id: string;
  role: "user" | "agent";
  text: string;
}

const SUGGESTION_BUBBLES = [
  "改成更口语的抖音话术",
  "重新找科学依据",
  "合规化改写",
];

export function NutritionAssistantPanel({
  data,
  focusedPainId,
  isRunning,
  input,
  onInputChange,
  onRunAction,
}: {
  data: NutritionData;
  focusedPainId: string | null;
  isRunning: boolean;
  input: string;
  onInputChange: (value: string) => void;
  onRunAction: (
    action: NutritionCopilotActionId,
    instruction?: string,
    refs?: NutritionChatRefTarget[]
  ) => Promise<string | null>;
}) {
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: "welcome",
      role: "agent",
      text: "划选左侧文字并 Add to chat，会插入组件引用链接；你只需在链接后写修改方向即可。",
    },
  ]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const pushMessage = (role: AssistantMessage["role"], text: string) => {
    setMessages((prev) => [...prev, { id: `${Date.now()}-${role}`, role, text }]);
  };

  const handleSend = async () => {
    const raw = input.trim();
    if (!raw || isRunning) return;

    const { instruction, refs } = parseNutritionChatInput(raw, data);
    const painId = primaryPainIdFromRefs(refs) ?? focusedPainId;

    if (!painId && refs.length === 0) {
      pushMessage("agent", "请划选左侧内容 Add to chat，或先点击一行痛点。");
      return;
    }

    pushMessage("user", raw);
    onInputChange("");

    const action = inferActionFromRefs(instruction, refs);
    const reply = await onRunAction(action, instruction || "优化改写", refs);
    if (reply) {
      pushMessage("agent", reply);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-violet-50/20">
      <div className="shrink-0 border-b border-violet-100 px-3 py-2">
        <p className="text-[11px] font-semibold text-violet-900">营养助手</p>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
        <ul className="space-y-2">
          {messages.map((msg) => (
            <li
              key={msg.id}
              className={`max-w-[95%] rounded-lg px-2.5 py-1.5 text-[10px] leading-relaxed ${
                msg.role === "agent"
                  ? "mr-auto border border-violet-100 bg-white text-violet-900"
                  : "ml-auto border border-brand-200 bg-brand-50 text-brand-900"
              }`}
            >
              {msg.text}
            </li>
          ))}
        </ul>
      </div>

      <div className="shrink-0 border-t border-violet-100 p-2" data-skip-add-to-chat>
        <div className="mb-1.5 flex flex-wrap gap-1">
          {SUGGESTION_BUBBLES.map((label) => (
            <button
              key={label}
              type="button"
              disabled={isRunning}
              onClick={() => onInputChange(input.trim() ? `${input.trimEnd()} ${label}` : label)}
              className="rounded-full border border-violet-200 bg-white px-2 py-0.5 text-[9px] text-violet-800 hover:bg-violet-50 disabled:opacity-40"
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-1 rounded-lg border border-violet-200 bg-white px-2 py-1.5 focus-within:border-violet-400 focus-within:ring-1 focus-within:ring-violet-200">
          <textarea
            data-chat-input
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            rows={2}
            placeholder="引用链接后写修改方向，如：改成抖音口播"
            className="min-h-[36px] flex-1 resize-none border-0 bg-transparent text-[10px] text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            disabled={isRunning || !input.trim()}
            onClick={() => void handleSend()}
            title="发送"
            className="mb-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-violet-600 hover:bg-violet-50 disabled:opacity-30"
          >
            {isRunning ? (
              <span className="text-[9px]">…</span>
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="h-4 w-4"
                aria-hidden
              >
                <path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
