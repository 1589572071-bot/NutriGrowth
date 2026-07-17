# Agent 1 洞察 · 规则计分引擎

> 实现：[`lib/insight/scoring-engine.ts`](../lib/insight/scoring-engine.ts)  
> 类型：[`lib/types/insight.ts`](../lib/types/insight.ts) · `InsightSemanticDraft` / `InsightScoringTrace`  
> Mock 种子（仅语义）：[`mock/agent-db/insight/`](../mock/agent-db/insight/)

## 职责分离

| 层 | 负责方 | 产出 |
|----|--------|------|
| 语义层 | LLM（或 Mock 种子 JSON） | 人群/痛点/钩子文案与标签 |
| 计分层 | `runInsightScoringEngine()` | confidence、weight、confidence_overall、warnings、scoring_trace |

流水线：

```
Mock insight/*-v2.json (InsightSeedRecord)
  → semanticFromInsightSeed()
  → scoreInsightDraft({ product, marketing_goal, violation_cases })
  → InsightData → 前端 insight-workbench
```

接生产 LLM 时：

```
LLM → parse(InsightSemanticDraft) → scoreInsightDraft(...) → InsightData
```

## 输入

| 字段 | 来源 |
|------|------|
| `draft` | LLM 或 `getAgentDbInsight(product_id)` |
| `product` | `library/products.json` |
| `marketing_goal` | `WorkflowContext` · `conversion` \| `exposure` |
| `violation_cases` | `library/violation-cases.json` 前 3 条 + `product.forbidden_claims` |

## 计分规则摘要

### 人群 confidence（0–100）

| 规则 ID | 说明 |
|---------|------|
| `is_core` | 核心人群 +12 |
| `tag_completeness` | identity/age/info_channel/consumer_trait 每维 +4 |
| `product_persona_match` | 与 product.target_audience_tags 命中 +14 |
| `exposure_emotion_fit` | exposure + 焦虑/向往型 +6 |
| `conversion_decision_role` | conversion + 决策购买者 +5 |
| `desc_richness` | 描述 ≥20 字 +4 |

基线 52，封顶 100。

### 痛点 weight（0–100，越大越优先）

```
weight = 0.5×频次分 + 0.3×人群匹配 + 0.2×成分匹配 + 营销目标加成 + 证据加成
```

| 频次 | 分值 |
|------|------|
| 高频 | 100 |
| 中频 | 65 |
| 低频 | 35 |

营销目标加成见引擎内 `EMOTION_GOAL_BOOST` / `PAIN_TYPE_GOAL_BOOST`。

### 钩子 confidence（0–100）

```
confidence = 0.55×关联痛点weight + 0.25×强度分 + 风格/多平台加成 − 违规词惩罚
```

违规词来自 violation_cases + product.forbidden_claims，每条命中 −18。

### 整体 confidence_overall

```
0.35×核心人群平均confidence + 0.45×TOP3痛点平均weight + 0.20×钩子平均confidence
```

警告 ≥3 条时整体 −8。

## 输出追溯

`InsightData.scoring_trace` 含每条 audience/pain/hook 的 `factors[]`，便于 Demo 解释「分数怎么来的」。

## Mock 种子约定

`mock/agent-db/insight/*-v2.json` **不含** confidence/weight/confidence_overall。运行 Agent 1 时由引擎实时计算。
