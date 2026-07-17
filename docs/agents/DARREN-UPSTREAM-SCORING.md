# Agent 3 Darren · 上游契约与匹配计分

> Prompt：[`prompts/agents/darren.prompt.md`](../../prompts/agents/darren.prompt.md)  
> 上游组装：[`lib/darren/upstream-for-darren.ts`](../../lib/darren/upstream-for-darren.ts)  
> 语义模板：[`lib/darren/semantic-draft.ts`](../../lib/darren/semantic-draft.ts) · [`mock/agent-db/darren/strategy-templates.json`](../../mock/agent-db/darren/strategy-templates.json)  
> 匹配引擎：[`lib/darren/match-engine.ts`](../../lib/darren/match-engine.ts)  
> 合并层：[`lib/darren/finalize-darren.ts`](../../lib/darren/finalize-darren.ts)

## 上下游字段对照

| 上游（WorkflowContext） | Prompt / 引擎输入 | 用途 |
|-------------------------|-------------------|------|
| `insight_confirmed` + `insight_data` | `upstream.pain_points` / `content_opportunities` | 策略推理 |
| `target_audience` | `upstream.target_audience` | Persona 方向 |
| `compliant_claims` / `forbidden_claims` | `upstream.*` | Brief 合规边界 |
| `content_tags` 或 `buildUpstreamTags()` | `upstream.content_tags` | content_fit 计分 |
| `nutrition_draft.selected_selling_point_ids` | `upstream.nutrition_selling_point_ids` | 卖点协同 |
| `nutrition_data.pain_solution_mapping` | `upstream.pain_solution_mapping_count` | 靶向标签 |
| `optimization_feedback…darren_selection_hints` | `upstream.darren_selection_hints` | 复盘回写 |
| `library/products.json` | `product` | SKU / 人群 |
| `darren/target-baseline.json` | `target_baseline` | persona_fit 基准 |
| `darren/roi-history-6m.json`（样本） | `roi_history_sample` | roi_predict 参考 |
| `darren/external-pool.json`（仅 Meta） | `external_pool_meta.pool_size` | 池规模 · **全量池不进 Prompt** |

**硬门禁：** 未确认洞察 / 无营养数据 → `DarrenAgentInputError`（code **4008**）

## Prompt 注入块

| 变量 | 来源 |
|------|------|
| `{{product}}` | `buildDarrenAssemblyInput().product` |
| `{{target_baseline}}` | `getAgentDbDarrenAssets().baseline` |
| `{{roi_history_sample}}` | ROI 记录前 N 条 |
| `{{external_pool_meta}}` | `{ pool_size, platform, fetched_at }` |
| `{{upstream}}` | `buildUpstreamForDarren(ctx)` |
| `{{pool_size}}` | 候选池 `candidates.length` |

## 流水线

```
confirmInsight + confirmNutrition
  → buildDarrenAssemblyInput(ctx)
  → assembleDarrenPrompt()  [4008 门禁]
  → (LLM 语义层 · 未来) / Mock: buildDarrenSemanticDraft()
  → finalizeDarrenFromSemantic()
       └ runDarrenMatchEngine()   ← 全量 external_pool / historical / brand_gate
  → DarrenData → darren-workbench
```

## 职责分离

| 层 | 负责方 | 产出 |
|----|--------|------|
| 语义层 | LLM（Mock：`strategy-templates.json`） | `strategy_personas`、`brief_structured`、`reasoning_trace` 文案 |
| 计分层 | `runDarrenMatchEngine()` | 真实 KOL、`match_scores`、`scoring_trace` |

LLM 占位：`strategy_personas` 使用 `tpl_kol_*`，不含真实 UID。

## 计分公式（非 LLM）

`composite = 0.4×persona_fit + 0.35×content_fit + 0.25×roi_predict`  
黑名单熔断 · HIGH_REPURCHASE +0.15 · 超预算 −0.08

## Demo 验收

1. 完成洞察+营养确认 → 运行达人 Agent → 卡池有真实 Mock KOL + 分数  
2. Brief 四宫格含 structured 方向与合规红线  
3. `getLastPrompt("darren")` User 段含 `upstream` + `pool_size`  
4. `npm run verify:agents`（可扩展 Darren 段）
