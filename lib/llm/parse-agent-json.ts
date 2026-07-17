import { LlmResponseParseError } from "@/lib/llm/errors";

/** 从 LLM 原始文本中提取 JSON 对象 */
export function parseAgentJsonResponse<T>(raw: string): T {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new LlmResponseParseError("LLM 返回为空");
  }

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence?.[1]) {
      try {
        return JSON.parse(fence[1].trim()) as T;
      } catch {
        /* fall through */
      }
    }

    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1)) as T;
      } catch {
        /* fall through */
      }
    }
  }

  throw new LlmResponseParseError();
}
