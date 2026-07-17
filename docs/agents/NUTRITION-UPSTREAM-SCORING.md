# Agent 2 营养 · 上游契约与规则计分

> Prompt：[`prompts/agents/nutrition.prompt.md`](../../prompts/agents/nutrition.prompt.md)  
> 上游组装：[`lib/nutrition/upstream-from-agent1.ts`](../../lib/nutrition/upstream-from-agent1.ts)  
> 靶向引擎：[`lib/nutrition/pain-solution-engine.ts`](../../lib/nutrition/pain-solution-engine.ts)  
> 计分引擎：[`lib/nutrition/scoring-engine.ts`](../../lib/nutrition/scoring-engine.ts)

## Agent 1 → Agent 2 字段对照（已核查）

| Agent 1 产出（confirmInsight 后） | Agent 2 输入 `upstream_from_agent1` | 用途 |
|-----------------------------------|-------------------------------------|------|
| `insight_confirmed.confirmed_pain_point_ids[]` | `confirmed_pain_point_ids[]` | 门禁 / 遍历范围 |
| `insight_data.pain_points[].id` | `confirmed_pain_points[].pain_id` | **主键对齐** |
| `pain_points[].text` | `confirmed_pain_points[].text` | 靶向 Query |
| `pain_points[].emotion` | `confirmed_pain_points[].emotion` | 话术语气 |
| `pain_points[].tags.related_ingredient` | `confirmed_pain_points[].related_ingredient` | 成分检索 |
| `pain_points[].weight`（规则引擎） | `confirmed_pain_points[].weight` | 排序参考 |
| `pain_points[].tags.frequency` 等 | `frequency` / `pain_type` / `scenario` | 计分因子 |
| `insight_confirmed.confirmed_audience_tags` | `confirmed_audience_tags` | 表述语气 |
| `insight_confirmed.confirmed_audience_name` | `confirmed_audience_name` | 卖点受众 |
| `insight_confirmed.confirmed_hook_ids` + hooks | `content_hooks[]` | 钩子方向一致 |
| `product_tags`（选品步生成） | `product_tags` | 成分 Query |
| — | `retrieval_mode: "TARGETED_BY_PAIN"` | 固定模式 |

**硬门禁：** `confirmed_pain_points.length === 0` → `NutritionAgentInputError`（code **4006**）

## Prompt 注入块

| 变量 | Mock 来源 |
|------|-----------|
| `{{product}}` | `library/products.json` |
| `{{nutrition_seed}}` | `nutrition/{product_id}-v2.json`（仅语义） |
| `{{compliance_rules_sample}}` | `library/compliance-rules.json` 前 5 条 |
| `{{upstream_from_agent1}}` | `buildUpstreamFromAgent1(ctx)` |
| `{{copilot_request}}` | `{}` 或 Copilot action  payload |

## 流水线

```
confirmInsight()
  → buildUpstreamFromAgent1(ctx)
  → assembleNutritionPrompt()  [4006 门禁]
  → (LLM 语义层 · 未来)
  → runPainSolutionTargetedRetrieval(seed, ctx)
       ├ buildMappingForPain(pain, product_id)  ← pain-solution-templates.json[product_id]
       ├ scorePainSolutionMapping() ← scoring-engine
       └ applyNutritionScoringMetrics()
  → NutritionData → nutrition-workbench
```

## 计分规则（非 LLM）

- **mapping confidence_score**：模板命中 + 证据来源(SGS/PubMed) + 成分重合 + 痛点频次
- **confidence_label**：≥85 HIGH · ≥60 MEDIUM · 否则 LOW
- **mapping_coverage_rate**：`mappings.length / confirmed_pains.length`
- **confidence_overall**：55% 映射均分 + 25% 覆盖率 + 备案/文献加成 − 覆盖率惩罚

完整因子见 `scoring_trace`（与 Agent 1 同理）。
