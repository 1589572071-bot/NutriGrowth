import { sliceAgentDbForPrompt } from "@/lib/agent-db";
import type { PromptContextInput, AssembledPrompt, AgentPromptKind } from "@/lib/prompts/types";

function formatJsonBlock(label: string, data: unknown): string {
  return `### ${label}\n\`\`\`json\n${JSON.stringify(data, null, 2)}\n\`\`\``;
}

const SYSTEM_ROLE: Record<AgentPromptKind, string> = {
  insight:
    "你是 NutriGrowth 用户洞察 Agent。基于产品库与品类/成分/人群 Mock 检索结果，输出结构化洞察，供营养 Agent 与内容 Agent 消费。",
  nutrition:
    "你是 NutriGrowth 营养知识 Agent（研发与合规审查）。**以 Agent 1 确认的用户痛点为检索原点**，执行成分+痛点双靶向科研检索，输出 pain_solution_mapping 与合规表述。",
  nutrition_compliance:
    "你是 NutriGrowth 营养宣称合规审核 Agent。对照备案规则、红线禁区与产品禁用词，审核已选卖点与白名单表述，输出 C_score 与修改建议。",
  content:
    "你是 NutriGrowth 内容创意 Agent。综合上游洞察、营养约束与达人风格，生成多平台剧本。",
  darren:
    "你是 NutriGrowth 达人匹配 Agent。基于历史 ROI、外部达人池与品牌门禁，输出初选推荐与匹配理由。",
  review:
    "你是 NutriGrowth 效果复盘 Agent。执行归因分析：对比达人剧本差异、人群视频反应差异，并输出可回写洞察/达人/剧本模块的联动建议。",
  compliance:
    "你是 NutriGrowth 合规审核 Agent。对照规则库与违规案例，输出风险项与修改建议。",
};

export function assembleInsightPrompt(input: PromptContextInput): AssembledPrompt {
  const db = sliceAgentDbForPrompt("insight", input.product_id);
  const user = [
    "## 任务",
    "1. 从 product / insight_seed 提取品类、成分、人群标签",
    "2. 生成 pain_points、content_hooks、audiences（含置信度）",
    "3. 标注数据来源字段",
    "",
    formatJsonBlock("product", db.product),
    formatJsonBlock("insight_seed", db.insight_seed),
    formatJsonBlock("violation_context", db.library_violations),
    input.upstream_summary ? formatJsonBlock("session", input.upstream_summary) : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  return {
    agent: "insight",
    product_id: input.product_id,
    system: SYSTEM_ROLE.insight,
    user,
    db_slices: ["library/products", "insight/*-v2", "library/violation-cases"],
  };
}

export function assembleNutritionPrompt(input: PromptContextInput): AssembledPrompt {
  const db = sliceAgentDbForPrompt("nutrition", input.product_id);
  const user = [
    "## 任务",
    "1. **强制**读取 upstream 中 Agent 1 确认的 confirmed_pain_points（至少 1 条）",
    "2. 对每条痛点执行靶向科研检索：Query = ingredient_name + pain_text",
    "3. 输出 pain_solution_mapping（痛点 → 靶向科学依据 → 转化话术）",
    "4. 结合 product 备案生成 compliant_claims、redlines、selling_points",
    "",
    "若 confirmed_pain_points 为空，接口应返回 4006，不得盲搜泛化功效。",
    "",
    formatJsonBlock("product", db.product),
    formatJsonBlock("nutrition_seed", db.nutrition_seed),
    formatJsonBlock("compliance_rules_sample", db.compliance_rules),
    input.upstream_summary?.copilot_action
      ? formatJsonBlock("copilot_request", {
          action: input.upstream_summary.copilot_action,
          focused_pain_id: input.upstream_summary.focused_pain_id,
          instruction: input.upstream_summary.instruction,
        })
      : "",
    input.upstream_summary ? formatJsonBlock("upstream_from_agent1", input.upstream_summary) : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  return {
    agent: "nutrition",
    product_id: input.product_id,
    system: SYSTEM_ROLE.nutrition,
    user,
    db_slices: ["library/products", "nutrition/*-v2", "library/compliance-rules"],
  };
}

export function assembleNutritionCompliancePrompt(input: PromptContextInput): AssembledPrompt {
  const db = sliceAgentDbForPrompt("nutrition", input.product_id);
  const selected = (input.upstream_summary?.selected_selling_points as unknown[]) ?? [];
  const user = [
    "## 任务",
    "1. 扫描已选卖点的 headline / desc / scientific_basis",
    "2. 对照 compliance_rules、redline_claims、product.forbidden_claims",
    "3. 输出 C_score（0-100）、blocked 标志与逐条 risk_items",
    "",
    formatJsonBlock("product", db.product),
    formatJsonBlock("compliance_rules_sample", db.compliance_rules),
    formatJsonBlock("redline_claims", input.upstream_summary?.redline_claims),
    formatJsonBlock("selected_selling_points", selected),
    formatJsonBlock("compliant_claims", input.upstream_summary?.compliant_claims),
  ].join("\n\n");

  return {
    agent: "nutrition_compliance",
    product_id: input.product_id,
    system: SYSTEM_ROLE.nutrition_compliance,
    user,
    db_slices: ["library/products", "library/compliance-rules", "nutrition/*-v2"],
  };
}

export function assembleContentPrompt(input: PromptContextInput): AssembledPrompt {
  const db = sliceAgentDbForPrompt("content", input.product_id);
  const user = [
    "## 任务",
    "1. 读取 upstream_summary（洞察确认 + 营养卖点 + 主推达人）",
    "2. 参考 content_seed 与 content_assets 生成 xiaohongshu / douyin / live 剧本",
    "3. 若 upstream 含复盘 content_generation_bias，优先遵循",
    "",
    formatJsonBlock("content_seed", db.content_seed),
    formatJsonBlock("content_assets", db.content_assets),
    input.upstream_summary ? formatJsonBlock("upstream", input.upstream_summary) : "",
    `platform: ${input.platform ?? "all"}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  return {
    agent: "content",
    product_id: input.product_id,
    system: SYSTEM_ROLE.content,
    user,
    db_slices: ["content/*-v2", "library/content-assets", "workflow upstream"],
  };
}

export function assembleDarrenPrompt(input: PromptContextInput): AssembledPrompt {
  const db = sliceAgentDbForPrompt("darren", input.product_id);
  const darren = db.darren!;
  const user = [
    "## 任务",
    "1. 三维矩阵匹配：人群 fit × 内容 fit × ROI",
    "2. 读取 historical-pool / external-pool / brand-gate / roi-history",
    "3. 若 upstream 含 darren_selection_hints（来自复盘），提升对应特征达人权重",
    "",
    formatJsonBlock("product", db.product),
    formatJsonBlock("target_baseline", darren.baseline),
    formatJsonBlock("roi_history_sample", db.roi_history),
    formatJsonBlock("external_pool_meta", {
      pool_size: (darren.external as { influencers?: unknown[] }).influencers?.length,
    }),
    input.upstream_summary ? formatJsonBlock("upstream", input.upstream_summary) : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  return {
    agent: "darren",
    product_id: input.product_id,
    system: SYSTEM_ROLE.darren,
    user,
    db_slices: ["darren/*", "review attribution hints"],
  };
}

export function assembleReviewPrompt(input: PromptContextInput): AssembledPrompt {
  const db = sliceAgentDbForPrompt("review", input.product_id);
  const user = [
    "## 任务 · 归因复盘（三大重点）",
    "",
    "### 1. 达人剧本归因",
    "- 对比 kol_script_attribution 中每位达人的 script_profile（hook / 叙事逻辑 / 切镜节奏 / 场景占比）",
    "- 解释 rank=1 达人为何最好，其他达人与最佳的 gap",
    "- 输出 darren_selection_hints → 回写达人匹配权重",
    "- 输出 content_generation_bias → 回写剧本生成模板",
    "",
    "### 2. 人群视频反应归因",
    "- 读取 audience_reactions 各 segment 的完播/互动/转化与 drop_off_segment",
    "- 输出 insight_iteration_hints → 回写用户洞察（人群/痛点/钩子）",
    "",
    "### 3. 联动与沉淀",
    "- 输出 cross_link_actions（target: insight|darren|content|nutrition）",
    "- 沉淀 asset_tags 供素材库检索",
    "- 识别 problem_diagnosis（低效内容 / 合规问题）",
    "",
    formatJsonBlock("campaign_data", input.campaign_data),
    formatJsonBlock("company_analytics_totals", (db.company_analytics as { totals?: unknown }).totals),
    formatJsonBlock("kol_script_attribution", db.kol_script_attribution),
    formatJsonBlock("audience_reactions", db.audience_reactions),
    formatJsonBlock("creator_performance", db.creator_performance),
  ].join("\n\n");

  return {
    agent: "review",
    product_id: input.product_id,
    system: SYSTEM_ROLE.review,
    user,
    db_slices: [
      "review/kol-script-attribution",
      "review/audience-video-reactions",
      "analytics/company-dashboard",
      "collaboration/creator-performance",
    ],
  };
}

export function assembleCompliancePrompt(input: PromptContextInput): AssembledPrompt {
  const db = sliceAgentDbForPrompt("compliance", input.product_id);
  const user = [
    "## 任务",
    "对照 compliance_rules 与 violation_cases 审核剧本文本，输出 risk_items 与 modification_suggestions",
    "",
    formatJsonBlock("rules_sample", (db.rules as { rules?: unknown[] }).rules?.slice(0, 8)),
    formatJsonBlock("violation_cases_sample", db.violation_cases),
  ].join("\n\n");

  return {
    agent: "compliance",
    product_id: input.product_id,
    system: SYSTEM_ROLE.compliance,
    user,
    db_slices: ["library/compliance-rules", "library/violation-cases"],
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
