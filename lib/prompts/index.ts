import { formatFeishuRagForPrompt } from "@/lib/feishu/rag-for-agent";
import { formatUserResearchForPrompt } from "@/lib/feishu/user-research-for-agent";
import {
  formatContentAssetsScriptPreview,
  formatContentSeedShotTemplate,
} from "@/lib/content/format-script";
import type { ContentData } from "@/lib/types/content";
import type { ContentAsset } from "@/lib/types/library";
import { sliceAgentDbForPrompt } from "@/lib/agent-db";
import { NutritionComplianceInputError } from "@/lib/nutrition/compliance-input";
import { NutritionAgentInputError } from "@/lib/nutrition/pain-solution-engine";
import {
  buildContentAssemblyInput,
  ContentAgentInputError,
  type ContentAssemblyInput,
} from "@/lib/content/upstream-for-content";
import { DarrenAgentInputError, type DarrenAssemblyInput } from "@/lib/darren/upstream-for-darren";
import {
  extractCopilotRequest,
  type UpstreamFromAgent1,
} from "@/lib/nutrition/upstream-from-agent1";
import { AGENT_PROMPT_TEMPLATES } from "@/prompts/agents";
import { fillPromptTemplate, jsonBlock } from "@/lib/prompts/template-vars";
import type { PromptContextInput, AssembledPrompt, AgentPromptKind } from "@/lib/prompts/types";

function formatJsonBlock(label: string, data: unknown): string {
  return `### ${label}\n\`\`\`json\n${JSON.stringify(data, null, 2)}\n\`\`\``;
}

function template(agent: AgentPromptKind) {
  return AGENT_PROMPT_TEMPLATES[agent];
}

export function assembleInsightPrompt(input: PromptContextInput): AssembledPrompt {
  const t = template("insight");
  const db = sliceAgentDbForPrompt("insight", input.product_id);
  const sessionId = String(
    input.session_id ?? input.upstream_summary?.session_id ?? ""
  );
  const marketingGoal = String(
    input.marketing_goal ?? input.upstream_summary?.marketing_goal ?? "conversion"
  );

  const variables: Record<string, string> = {
    product: jsonBlock(db.product),
    insight_seed: jsonBlock(db.insight_seed),
    violation_context: jsonBlock(db.library_violations ?? []),
    session_id: sessionId,
    product_id: input.product_id,
    marketing_goal: marketingGoal,
  };

  const feishuRag = formatFeishuRagForPrompt(input.product_id, "insight");
  const userResearch = formatUserResearchForPrompt(input.product_id);

  const user =
    t.assembly === "variable"
      ? fillPromptTemplate(t.userTasks, variables)
      : [
          t.userTasks,
          "",
          formatJsonBlock("product", db.product),
          formatJsonBlock("insight_seed", db.insight_seed),
          formatJsonBlock("violation_context", db.library_violations),
          input.upstream_summary ? formatJsonBlock("session", input.upstream_summary) : "",
          userResearch,
          feishuRag,
        ]
          .filter(Boolean)
          .join("\n\n");

  return {
    agent: t.agent,
    product_id: input.product_id,
    system: t.system,
    user,
    db_slices: [...t.dbSlices],
  };
}

export function assembleNutritionPrompt(input: PromptContextInput): AssembledPrompt {
  const t = template("nutrition");
  const db = sliceAgentDbForPrompt("nutrition", input.product_id);
  const upstream = (input.upstream_from_agent1 ??
    input.upstream_summary) as UpstreamFromAgent1 | undefined;

  if (!upstream?.confirmed_pain_points?.length) {
    throw new NutritionAgentInputError();
  }

  const copilot =
    input.copilot_request ?? extractCopilotRequest(input.upstream_summary) ?? {};

  const variables: Record<string, string> = {
    product: jsonBlock(db.product),
    nutrition_seed: jsonBlock(db.nutrition_seed),
    compliance_rules_sample: jsonBlock(db.compliance_rules ?? []),
    upstream_from_agent1: jsonBlock(upstream),
    copilot_request: jsonBlock(copilot),
    product_id: input.product_id,
  };

  const feishuRag = formatFeishuRagForPrompt(input.product_id, "nutrition");

  const user =
    t.assembly === "variable"
      ? fillPromptTemplate(t.userTasks, variables)
      : [
          t.userTasks,
          "",
          formatJsonBlock("product", db.product),
          formatJsonBlock("nutrition_seed", db.nutrition_seed),
          formatJsonBlock("compliance_rules_sample", db.compliance_rules),
          formatJsonBlock("upstream_from_agent1", upstream),
          formatJsonBlock("copilot_request", copilot),
          feishuRag,
        ]
          .filter(Boolean)
          .join("\n\n");

  return {
    agent: t.agent,
    product_id: input.product_id,
    system: t.system,
    user,
    db_slices: [...t.dbSlices],
  };
}

export function assembleNutritionCompliancePrompt(input: PromptContextInput): AssembledPrompt {
  const t = template("nutrition_compliance");
  const db = sliceAgentDbForPrompt("nutrition", input.product_id);

  const payload =
    input.compliance_check ??
    (input.upstream_summary
      ? {
          product: db.product,
          compliance_rules_sample: db.compliance_rules ?? [],
          selected_selling_points: input.upstream_summary.selected_selling_points,
          compliant_claims: input.upstream_summary.compliant_claims,
          redline_claims: input.upstream_summary.redline_claims,
        }
      : null);

  if (
    !payload?.selected_selling_points ||
    !Array.isArray(payload.selected_selling_points) ||
    payload.selected_selling_points.length === 0
  ) {
    throw new NutritionComplianceInputError();
  }

  const variables: Record<string, string> = {
    product: jsonBlock(payload.product ?? db.product),
    compliance_rules_sample: jsonBlock(
      payload.compliance_rules_sample ?? db.compliance_rules ?? []
    ),
    selected_selling_points: jsonBlock(payload.selected_selling_points),
    compliant_claims: jsonBlock(payload.compliant_claims ?? []),
    redline_claims: jsonBlock(payload.redline_claims ?? []),
    product_id: input.product_id,
  };

  const user =
    t.assembly === "variable"
      ? fillPromptTemplate(t.userTasks, variables)
      : [
          t.userTasks,
          "",
          formatJsonBlock("product", payload.product ?? db.product),
          formatJsonBlock(
            "compliance_rules_sample",
            payload.compliance_rules_sample ?? db.compliance_rules
          ),
          formatJsonBlock("selected_selling_points", payload.selected_selling_points),
          formatJsonBlock("compliant_claims", payload.compliant_claims),
          formatJsonBlock("redline_claims", payload.redline_claims),
        ]
          .filter(Boolean)
          .join("\n\n");

  return {
    agent: t.agent,
    product_id: input.product_id,
    system: t.system,
    user,
    db_slices: [...t.dbSlices],
  };
}

export function assembleContentPrompt(input: PromptContextInput): AssembledPrompt {
  const t = template("content");
  const db = sliceAgentDbForPrompt("content", input.product_id);
  const fallbackUpstream = input.upstream_summary ?? {};

  const payload: ContentAssemblyInput =
    input.content_assembly ??
    ({
      product: db.product!,
      platform:
        input.platform === "douyin" ||
        input.platform === "xiaohongshu" ||
        input.platform === "live"
          ? input.platform
          : (db.content_seed as { platform?: ContentAssemblyInput["platform"] }).platform ?? "douyin",
      darren_style:
        (fallbackUpstream.darren_style as ContentAssemblyInput["darren_style"]) ?? "seeding",
      content_seed: db.content_seed,
      content_assets: (db.content_assets as unknown[]) ?? [],
      upstream: {
        product_id: input.product_id,
        platform:
          input.platform === "douyin" ||
          input.platform === "xiaohongshu" ||
          input.platform === "live"
            ? input.platform
            : "douyin",
        darren_style:
          (fallbackUpstream.darren_style as ContentAssemblyInput["darren_style"]) ?? "seeding",
        upstream_tags: (fallbackUpstream.upstream_tags as string[]) ?? [],
        confirmed_pain_points: [],
        content_hooks: [],
        content_opportunities: (fallbackUpstream.content_opportunities as string[]) ?? [],
        pain_solution_mapping:
          (fallbackUpstream.pain_solution_mapping as ContentAssemblyInput["upstream"]["pain_solution_mapping"]) ??
          [],
        compliant_claims: [],
        forbidden_claims: [],
        optimization_feedback: fallbackUpstream.optimization_feedback,
      },
    } as ContentAssemblyInput);

  if (!payload.upstream.upstream_tags?.length) {
    throw new ContentAgentInputError("缺少 upstream 上下文，请先完成洞察、营养与达人步");
  }

  const assetsList = (payload.content_assets ?? db.content_assets ?? []) as ContentAsset[];
  const seedData = (payload.content_seed ?? db.content_seed) as ContentData;
  const contentSeedShotTemplate = formatContentSeedShotTemplate(seedData, payload.platform);
  const contentAssetsPreview = formatContentAssetsScriptPreview(assetsList, {
    platform: payload.platform,
    limit: 3,
  });

  const variables: Record<string, string> = {
    platform: payload.platform,
    darren_style: payload.darren_style,
    content_seed: jsonBlock(seedData),
    content_seed_shot_template: contentSeedShotTemplate,
    content_assets: jsonBlock(assetsList),
    content_assets_script_preview: contentAssetsPreview,
    upstream: jsonBlock(payload.upstream),
    upstream_tags: jsonBlock(payload.upstream.upstream_tags),
    product_id: input.product_id,
  };

  const feishuRag = formatFeishuRagForPrompt(input.product_id, "content");

  const user =
    t.assembly === "variable"
      ? fillPromptTemplate(t.userTasks, variables)
      : [
          t.userTasks,
          "",
          `### content_seed_shot_template\n\`\`\`markdown\n${contentSeedShotTemplate}\n\`\`\``,
          formatJsonBlock("content_seed", seedData),
          `### content_assets_script_preview\n\`\`\`markdown\n${contentAssetsPreview}\n\`\`\``,
          formatJsonBlock("content_assets", assetsList),
          formatJsonBlock("upstream", payload.upstream),
          `platform: ${payload.platform}`,
          `darren_style: ${payload.darren_style}`,
          feishuRag,
        ]
          .filter(Boolean)
          .join("\n\n");

  return {
    agent: t.agent,
    product_id: input.product_id,
    system: t.system,
    user,
    db_slices: [...t.dbSlices],
  };
}

export { buildContentAssemblyInput, ContentAgentInputError };

export function assembleDarrenPrompt(input: PromptContextInput): AssembledPrompt {
  const t = template("darren");
  const db = sliceAgentDbForPrompt("darren", input.product_id);
  const darren = db.darren!;

  const fallbackUpstream = input.upstream_summary ?? {};
  const payload: DarrenAssemblyInput =
    input.darren_assembly ??
    ({
      product: db.product,
      target_baseline: darren.baseline,
      roi_history_sample: db.roi_history ?? [],
      external_pool_meta: {
        pool_size: (darren.external as { candidates?: unknown[] }).candidates?.length ?? 0,
        platform: (darren.external as { platform?: string }).platform,
      },
      upstream: {
        content_tags: (fallbackUpstream.content_tags as string[]) ?? [],
        compliant_claims: [],
        forbidden_claims: [],
        pain_points: [],
        content_opportunities: [],
        platform: String(fallbackUpstream.platform ?? "all"),
        darren_selection_hints: fallbackUpstream.darren_selection_hints as string[] | undefined,
        optimization_feedback: fallbackUpstream.optimization_feedback,
      },
    } as DarrenAssemblyInput);

  if (!payload.upstream.content_tags.length && !input.darren_assembly) {
    throw new DarrenAgentInputError("缺少 upstream 上下文，请先完成洞察与营养步");
  }

  const poolSize = payload.external_pool_meta.pool_size;

  const variables: Record<string, string> = {
    product: jsonBlock(payload.product ?? db.product),
    target_baseline: jsonBlock(payload.target_baseline ?? darren.baseline),
    roi_history_sample: jsonBlock(payload.roi_history_sample ?? db.roi_history ?? []),
    external_pool_meta: jsonBlock(payload.external_pool_meta),
    upstream: jsonBlock(payload.upstream),
    pool_size: String(poolSize),
    product_id: input.product_id,
  };

  const user =
    t.assembly === "variable"
      ? fillPromptTemplate(t.userTasks, variables)
      : [
          t.userTasks,
          "",
          formatJsonBlock("product", payload.product ?? db.product),
          formatJsonBlock("target_baseline", payload.target_baseline ?? darren.baseline),
          formatJsonBlock("roi_history_sample", payload.roi_history_sample ?? db.roi_history),
          formatJsonBlock("external_pool_meta", payload.external_pool_meta),
          formatJsonBlock("upstream", payload.upstream),
        ]
          .filter(Boolean)
          .join("\n\n");

  return {
    agent: t.agent,
    product_id: input.product_id,
    system: t.system,
    user,
    db_slices: [...t.dbSlices],
  };
}

export function assembleReviewPrompt(input: PromptContextInput): AssembledPrompt {
  const t = template("review");
  const db = sliceAgentDbForPrompt("review", input.product_id);
  const user = [
    t.userTasks,
    "",
    formatJsonBlock("campaign_data", input.campaign_data),
    formatJsonBlock("company_analytics_totals", (db.company_analytics as { totals?: unknown }).totals),
    formatJsonBlock("kol_script_attribution", db.kol_script_attribution),
    formatJsonBlock("audience_reactions", db.audience_reactions),
    formatJsonBlock("creator_performance", db.creator_performance),
  ].join("\n\n");

  return {
    agent: t.agent,
    product_id: input.product_id,
    system: t.system,
    user,
    db_slices: [...t.dbSlices],
  };
}

export function assembleCompliancePrompt(input: PromptContextInput): AssembledPrompt {
  const t = template("compliance");
  const db = sliceAgentDbForPrompt("compliance", input.product_id);
  const user = [
    t.userTasks,
    "",
    formatJsonBlock("rules_sample", (db.rules as { rules?: unknown[] }).rules?.slice(0, 8)),
    formatJsonBlock("violation_cases_sample", db.violation_cases),
  ].join("\n\n");

  return {
    agent: t.agent,
    product_id: input.product_id,
    system: t.system,
    user,
    db_slices: [...t.dbSlices],
  };
}

export function assembleAgentPrompt(
  agent: AgentPromptKind,
  input: PromptContextInput
): AssembledPrompt {
  switch (agent) {
    case "insight":
      return assembleInsightPrompt(input);
    case "nutrition":
      return assembleNutritionPrompt(input);
    case "nutrition_compliance":
      return assembleNutritionCompliancePrompt(input);
    case "content":
      return assembleContentPrompt(input);
    case "darren":
      return assembleDarrenPrompt(input);
    case "review":
      return assembleReviewPrompt(input);
    case "compliance":
      return assembleCompliancePrompt(input);
  }
}

/** Demo：将 system + user 合并为可展示的单文档 */
export function formatPromptDocument(prompt: AssembledPrompt): string {
  return `# Agent: ${prompt.agent}\n# DB: ${prompt.db_slices.join(", ")}\n\n## System\n${prompt.system}\n\n## User\n${prompt.user}`;
}

const promptTrace = new Map<AgentPromptKind, AssembledPrompt>();

export function tracePrompt(prompt: AssembledPrompt) {
  promptTrace.set(prompt.agent, prompt);
}

export function getLastPrompt(agent: AgentPromptKind): AssembledPrompt | undefined {
  return promptTrace.get(agent);
}

export function getAllPromptTraces(): AssembledPrompt[] {
  return Array.from(promptTrace.values());
}

/** 读取当前生效的 Prompt 模板（调优入口） */
export { AGENT_PROMPT_TEMPLATES } from "@/prompts/agents";
