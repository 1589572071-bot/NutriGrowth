# Agent 2 · Nutrition Compliance 宣称合规 · 上游契约与规则计分

> Prompt：[`prompts/agents/nutrition_compliance.prompt.md`](../../prompts/agents/nutrition_compliance.prompt.md)  
> 输入组装：[`lib/nutrition/compliance-input.ts`](../../lib/nutrition/compliance-input.ts)  
> 语义扫描：[`lib/nutrition/claim-compliance.ts`](../../lib/nutrition/claim-compliance.ts) · `scanNutritionComplianceHits()`  
> 计分引擎：[`lib/nutrition/compliance-scoring-engine.ts`](../../lib/nutrition/compliance-scoring-engine.ts)

## 上下游字段对照（已核查）

| 上游（Nutrition 步 + 用户操作） | Prompt 注入 / 引擎输入 | 用途 |
|--------------------------------|------------------------|------|
| `nutrition_data.selling_points[]` + `nutrition_draft.selected_selling_point_ids[]` | `selected_selling_points[]` | **逐字审计核心** |
| `selling_points[].id` | `hits[].source_id` | 命中溯源 |
| `selling_points[].headline` | `hits[].source_label` | UI 展示 |
| `headline` / `desc` / `scientific_basis` 拼接 | LLM 扫描文本 | 穿透扫描 |
| `nutrition_data.compliant_claims[]` | `compliant_claims` | 白名单对照 |
| `nutrition_data.redline_claims[]` | `redline_claims` | 红线禁区 |
| `library/products.json` | `product` | `forbidden_claims` / 品类边界 |
| `library/compliance-rules.json` | `compliance_rules_sample` | 关键词规则 |

**硬门禁：** 未勾选卖点 → `NutritionComplianceInputError`（code **4007**）

## Prompt 注入块

| 变量 | 来源 |
|------|------|
| `{{product}}` | `buildNutritionComplianceCheckInput().product` |
| `{{compliance_rules_sample}}` | 全量 `compliance-rules.json` |
| `{{selected_selling_points}}` | draft 过滤后的卖点 |
| `{{compliant_claims}}` | `nutrition_data.compliant_claims` |
| `{{redline_claims}}` | `nutrition_data.redline_claims` |

## 流水线

```
用户勾选卖点 → 点击「宣称合规门禁」
  → buildNutritionComplianceCheckInput()
  → assembleNutritionCompliancePrompt()  [4007 门禁]
  → (LLM 语义层 · 未来) / Mock: scanNutritionComplianceHits()
  → applyComplianceScoringMetrics()
  → NutritionComplianceReport → nutrition_compliance_status
  → confirmNutrition()  [须 passed 且 score≥60 且无 blocked]
```

## 职责分离

| 层 | 负责方 | 产出 |
|----|--------|------|
| 语义层 | LLM（Mock：`scanNutritionComplianceHits`） | `hits[]`、洗白 `suggestion` |
| 计分层 | `applyComplianceScoringMetrics()` | `score`、`blocked`、`scoring_trace` |

LLM 输出占位：`score: 100`、`blocked: false`。

## 计分规则（非 LLM）

- 起始分 **100**
- 扣分：`high/P0` −25 · `medium/P1` −10 · `low` −3（每条 hit 独立计）
- **blocked** = 存在 `high` **或** `score < 60`
- **confirmNutrition** 须 `nutrition_compliance_status === "passed"`

## level 映射

| 业务口径 | JSON level | 规则引擎 |
|----------|------------|----------|
| P0 刚性红线 | `high` | 触发 blocked |
| P1 平台敏感 | `medium` | 仅扣分 |
| 提示级 | `low` | 仅扣分 |

## Demo 验收

1. 勾选 `sp_04`（「增强免疫力」）→ 运行合规门禁 → 应命中 high、blocked=true  
2. `getLastPrompt("nutrition_compliance")` User 段含完整 `selected_selling_points`  
3. 展开「规则引擎计分」可见 `scoring_trace.factors`
