import {
  getLlmModelName,
  getLlmProviderName,
  isServerLlmConfigured,
  resolveLlmApiKey,
  resolveLlmBaseUrl,
} from "@/lib/config/agent-execution";
import { LlmNotConfiguredError } from "@/lib/llm/errors";
import { parseAgentJsonResponse } from "@/lib/llm/parse-agent-json";

export interface LlmCompletionInput {
  system: string;
  user: string;
  model?: string;
  temperature?: number;
}

export interface LlmCompletionResult {
  raw: string;
  model: string;
  provider: string;
}

function jsonResponseFormatEnabled(): boolean {
  const flag = process.env.LLM_JSON_MODE?.trim().toLowerCase();
  if (flag === "false" || flag === "0") return false;
  return true;
}

/** 服务端调用 OpenAI 兼容 Chat Completions（支持 DeepSeek / OpenAI 等） */
export async function completeChat(input: LlmCompletionInput): Promise<LlmCompletionResult> {
  if (!isServerLlmConfigured()) {
    throw new LlmNotConfiguredError();
  }

  const model = input.model ?? getLlmModelName();
  const provider = getLlmProviderName();
  const apiKey = resolveLlmApiKey();
  if (!apiKey) throw new LlmNotConfiguredError();

  const baseUrl = resolveLlmBaseUrl();

  const body: Record<string, unknown> = {
    model,
    temperature: input.temperature ?? 0.2,
    messages: [
      { role: "system", content: input.system },
      { role: "user", content: input.user },
    ],
  };

  if (jsonResponseFormatEnabled()) {
    body.response_format = { type: "json_object" };
  }

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`LLM API 调用失败 (${res.status}): ${detail.slice(0, 480)}`);
  }

  const payload = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const raw = payload.choices?.[0]?.message?.content?.trim() ?? "";

  if (!raw) {
    throw new Error("LLM 返回空内容");
  }

  return { raw, model, provider };
}

/** 调用 LLM 并解析为 JSON 对象 */
export async function completeJson<T>(input: LlmCompletionInput): Promise<T> {
  const { raw } = await completeChat(input);
  return parseAgentJsonResponse<T>(raw);
}
