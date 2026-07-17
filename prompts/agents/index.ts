import complianceRaw from "@/prompts/agents/compliance.prompt.md";
import contentRaw from "@/prompts/agents/content.prompt.md";
import darrenRaw from "@/prompts/agents/darren.prompt.md";
import insightRaw from "@/prompts/agents/insight.prompt.md";
import nutritionComplianceRaw from "@/prompts/agents/nutrition_compliance.prompt.md";
import nutritionRaw from "@/prompts/agents/nutrition.prompt.md";
import reviewRaw from "@/prompts/agents/review.prompt.md";
import { parsePromptMarkdown } from "@/prompts/parse-prompt-md";
import type { AgentPromptKind } from "@/lib/prompts/types";
import type { AgentPromptTemplate } from "@/prompts/types";

export const insightPrompt = parsePromptMarkdown(insightRaw);
export const nutritionPrompt = parsePromptMarkdown(nutritionRaw);
export const nutritionCompliancePrompt = parsePromptMarkdown(nutritionComplianceRaw);
export const contentPrompt = parsePromptMarkdown(contentRaw);
export const darrenPrompt = parsePromptMarkdown(darrenRaw);
export const reviewPrompt = parsePromptMarkdown(reviewRaw);
export const compliancePrompt = parsePromptMarkdown(complianceRaw);

/** 按 Agent 索引的全部 Prompt 模板（由 Markdown 解析） */
export const AGENT_PROMPT_TEMPLATES: Record<AgentPromptKind, AgentPromptTemplate> = {
  insight: insightPrompt,
  nutrition: nutritionPrompt,
  nutrition_compliance: nutritionCompliancePrompt,
  content: contentPrompt,
  darren: darrenPrompt,
  review: reviewPrompt,
  compliance: compliancePrompt,
};
