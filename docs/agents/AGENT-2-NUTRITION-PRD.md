# Agent 2 · 研发与合规审查 Agent PRD

> NutriGrowth AI · 营养知识步（Path 1 Step 2）  
> 版本：v0.3 · 2026-07 · 痛点驱动型靶向检索

---

## 1. 功能定位

品牌工作流的 **「学术大脑」与「合规安全阀」**。**以 Agent 1 输出的用户痛点为「检索原点」**，靶向连接底层分子级营养科学数据，将科研论文与 SGS 报告翻译成 **「天生为解决特定痛点而生」** 的消费端卖点，并实现广告法/平台规则的源头刚性拦截。

---

## 2. 核心架构：从并行拼接到靶向注入

### 2.1 问题

Agent 1 与 Agent 2 若独立运行、工作台层拼装，会导致脚本开篇讲喂药痛苦、第 4 秒跳到吸收率——**研发与营销断层，GPM 崩盘**。

### 2.2 方案

```
Agent 1 确认痛点 → 强制注入 Agent 2 检索 Query
  Query = ingredient_name + pain_text
  → pain_solution_mapping
  → 下游内容 Agent 叙事连贯
```

---

## 3. Agent 1 → Agent 2 强制数据契约

| 字段 | 来源 | 必填 | 说明 |
|------|------|------|------|
| `confirmed_pain_points` | Agent 1 `insight_confirmed` | ✅ | 至少 1 条，含 pain_id / text / emotion |
| `confirmed_audience_tags` | Agent 1 | ✅ | 表达语气与深度 |
| `content_hooks` | Agent 1 确认钩子 | ✅ | 与钩子方向一致 |
| `product_tags.category` | 产品主数据 | ✅ | 品类限定 |
| `product_tags.ingredient` | 产品主数据 | ✅ | 检索对象 |

**校验**：`confirmed_pain_points` 为空 → HTTP/Store 错误 **`4006`**：`缺少 Agent 1 确认的痛点数据，无法执行靶向检索`。

实现：`NutritionAgentInputError` · `lib/nutrition/pain-solution-engine.ts`

---

## 4. 痛点驱动型科研检索

| 模式 | 输入 | 检索方向 | 示例输出 |
|------|------|----------|----------|
| 盲搜（废弃） | 柠檬酸钙 | 泛化功效 | 吸收率比碳酸钙高 20% |
| **靶向（默认）** | 柠檬酸钙 + 吞咽困难 | 剂型与体验 | 果冻态无吞咽障碍 |

Mock 模板：`mock/agent-db/nutrition/pain-solution-templates.json`  
引擎：`runPainSolutionTargetedRetrieval(ctx, baseNutritionData)`

---

## 5. 输出数据结构

`NutritionData` 扩展字段（`lib/types/nutrition.ts`）：

```typescript
pain_solution_mapping: Array<{
  pain_id: string;
  pain_text: string;
  query_ingredients: string[];
  targeted_scientific_evidence: {
    source_title: string;
    citation_id: string;
    summary: string;
  };
  translated_selling_point: string;
  confidence_score: number;
  confidence_label: "HIGH" | "MEDIUM" | "LOW";
}>;
retrieval_mode: "TARGETED_BY_PAIN";
pain_count_processed: number;
mapping_coverage_rate: number;
```

---

## 6. 前端工作台

### 6.1 左侧 · 痛点—科学依据关联看板

`components/workbench/nutrition/pain-solution-mapping-board.tsx`

三列：Agent 1 痛点 → Agent 2 靶向依据 → 转化话术；底部展示检索模式与映射覆盖率。

### 6.2 右侧 · Nutri-Copilot 牵线

`components/workbench/nutrition/nutrition-copilot-panel.tsx`

- 自动展示痛点—依据关联映射
- 话术与痛点脱节时提示改写
- **一键采纳** 回写左侧卖点

### 6.3 子 Tab

| Tab | 内容 |
|-----|------|
| 知识图谱 | 关联看板 + 宣称边界 + 成分矩阵 + 证据链 + Copilot |
| 卖点话术 | 备案 / 红线 / 卖点编辑 |
| 合规审核 | 宣称级 C_score 硬门禁 |

---

## 7. 工作流门禁

1. 选品后 **仅运行洞察**（不再与营养并行盲跑）
2. 用户 **确认洞察**（≥1 痛点）
3. 营养步 **运行 Agent** → 靶向检索 + mapping
4. 合规 Tab 审核 → **确认沉淀**

一键跑通：`confirmInsight()` → `runStep("nutrition")` → 合规 → 沉淀。

---

## 8. Prompt

`assembleNutritionPrompt()` 注入 `confirmed_pain_points`、`retrieval_mode: TARGETED_BY_PAIN`；system 角色强调痛点原点。

---

## 9. 影响范围

| 模块 | 改动 |
|------|------|
| Agent 1 输出 | 已有 `insight_confirmed`，无 schema 变更 |
| Agent 2 检索 | 重构为靶向引擎 |
| Agent 2 UI | 新增看板 + Copilot |
| Agent 3 合规 | 无影响 |
| Agent 4 内容 | 可选消费 `pain_solution_mapping`（upstream_summary） |

---

## 10. Demo 路径

1. 洞察步勾选 pain_01 / pain_02 / pain_03 → 确认洞察  
2. 营养步运行 Agent → 知识图谱查看看板（3 行映射，覆盖率 100%）  
3. Copilot 点「一键采纳」→ 卖点话术 Tab 验证  
4. 合规 Tab 审核 → 沉淀  

---

*核心变革：Agent 1 痛点从「可选参考」升级为「强制检索原点」。*
