import type { FeishuRagAgentScope } from "@/lib/feishu/adapters/rag-chunks";
import { getFeishuSyncSnapshot } from "@/lib/feishu/sync-cache";

/** 为 Agent Prompt 组装飞书 RAG 文本块 */
export function getFeishuRagContext(options: {
  productId: string;
  agent: FeishuRagAgentScope;
  limit?: number;
}): { chunks: Array<{ title: string; content: string; tags: string[] }>; text: string } {
  const { productId, agent, limit = 8 } = options;
  const snapshot = getFeishuSyncSnapshot();

  const chunks = snapshot.rag_chunks
    .filter(
      (c) =>
        (c.product_id === productId || c.product_id === "*" || c.product_id === "all") &&
        (c.agent === agent || c.agent === "all")
    )
    .slice(0, limit)
    .map((c) => ({ title: c.title, content: c.content, tags: c.tags }));

  if (chunks.length === 0) {
    return { chunks: [], text: "" };
  }

  const text = chunks
    .map(
      (c, i) =>
        `#### [${i + 1}] ${c.title}${c.tags.length ? ` · ${c.tags.join(" / ")}` : ""}\n${c.content}`
    )
    .join("\n\n");

  return { chunks, text };
}

export function formatFeishuRagForPrompt(productId: string, agent: FeishuRagAgentScope): string {
  const { text } = getFeishuRagContext({ productId, agent });
  if (!text) return "";
  return `### feishu_rag_context\n\`\`\`markdown\n${text}\n\`\`\``;
}
