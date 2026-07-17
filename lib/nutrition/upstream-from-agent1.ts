/**
 * Agent 1 → Agent 2 上游数据契约
 * 由 confirmInsight() 写入的 WorkflowContext 组装为 Prompt / 规则引擎输入
 */
import { getConfirmedPainPoints } from "@/lib/nutrition/pain-solution-engine";
import type { WorkflowContext } from "@/lib/types";
import type {
  AudienceTags,
  ProductTags,
} from "@/lib/types/insight";

/** assembleNutritionPrompt 注入块 upstream_from_agent1 的结构 */
export interface UpstreamFromAgent1 {
  retrieval_mode: "TARGETED_BY_PAIN";
  confirmed_pain_point_ids: string[];
  confirmed_pain_points: UpstreamConfirmedPainPoint[];
  confirmed_audience_name?: string;
  confirmed_audience_tags?: AudienceTags;
  confirmed_hook_ids?: string[];
  content_hooks?: UpstreamContentHook[];
  product_tags?: ProductTags;
  insight_confidence_overall?: number | null;
  pain_order?: string[];
}

export interface UpstreamConfirmedPainPoint {
  pain_id: string;
  text: string;
  emotion: string;
  weight?: number;
  related_ingredient?: string[];
  pain_type?: string[];
  frequency?: string;
  scenario?: string[];
}

export interface UpstreamContentHook {
  id: string;
  text: string;
  related_pain_id: string;
  style?: string;
}

export interface NutritionCopilotRequestPayload {
  action?: string;
  focused_pain_id?: string;
  instruction?: string;
  chat_refs?: unknown[];
}

export function buildUpstreamFromAgent1(ctx: WorkflowContext): UpstreamFromAgent1 {
  const confirmedPains = getConfirmedPainPoints(ctx);
  const hooks: UpstreamContentHook[] = [];
  for (const id of ctx.insight_confirmed?.confirmed_hook_ids ?? []) {
    const hook = ctx.insight_data?.content_hooks.find((h) => h.id === id);
    if (!hook) continue;
    hooks.push({
      id: hook.id,
      text: hook.text,
      related_pain_id: hook.related_pain_id,
      style: hook.style,
    });
  }

  return {
    retrieval_mode: "TARGETED_BY_PAIN",
    confirmed_pain_point_ids: ctx.insight_confirmed?.confirmed_pain_point_ids ?? [],
    confirmed_pain_points: confirmedPains.map((p) => ({
      pain_id: p.id,
      text: p.text,
      emotion: p.emotion,
      weight: p.weight,
      related_ingredient: p.tags.related_ingredient,
      pain_type: p.tags.pain_type,
      frequency: p.tags.frequency,
      scenario: p.tags.scenario,
    })),
    confirmed_audience_name: ctx.insight_confirmed?.confirmed_audience_name,
    confirmed_audience_tags: ctx.insight_confirmed?.confirmed_audience_tags,
    confirmed_hook_ids: ctx.insight_confirmed?.confirmed_hook_ids,
    content_hooks: hooks,
    product_tags: ctx.product_tags,
    insight_confidence_overall:
      ctx.insight_confirmed?.confidence_overall ?? ctx.insight_data?.confidence_overall,
    pain_order: ctx.insight_confirmed?.pain_order ?? ctx.insight_draft?.pain_order,
  };
}

export function hasNutritionUpstream(ctx: WorkflowContext): boolean {
  return buildUpstreamFromAgent1(ctx).confirmed_pain_points.length > 0;
}

export function extractCopilotRequest(
  summary?: Record<string, unknown>
): NutritionCopilotRequestPayload | null {
  if (!summary?.copilot_action) return null;
  return {
    action: String(summary.copilot_action),
    focused_pain_id: summary.focused_pain_id as string | undefined,
    instruction: summary.instruction as string | undefined,
    chat_refs: summary.chat_refs as unknown[] | undefined,
  };
}
