# NutriGrowth 数据 Schema 总映射

> **Schema 机器可读定义**：[`mock/agent-db/schemas/`](../mock/agent-db/schemas/)  
> **索引文件**：[`mock/agent-db/schemas/catalog.json`](../mock/agent-db/schemas/catalog.json)

本项目 Demo **无真实关系型数据库**。数据分三层：

1. **静态 Mock JSON** — `mock/agent-db/`（≈ 生产表）
2. **浏览器持久化** — `localStorage`（会话 / 知识库 CRUD / Path 1↔2 协同）
3. **TypeScript 类型** — `lib/types/*.ts`（应用层 Schema）

---

## 1. 逻辑表总览

| 表 ID | Mock 路径 | Schema 文件 | TS 类型 | 读取函数 |
|-------|-----------|-------------|---------|----------|
| `library.products` | `library/products.json` | `library.products.schema.json` | `Product[]` | `getAgentDbProducts()` |
| `library.compliance_rules` | `library/compliance-rules.json` | `library.compliance-rules.schema.json` | `ComplianceRule[]` | `getAgentDbLibrary()` |
| `library.content_assets` | `library/content-assets.json` | `library.content-assets.schema.json` | `ContentAsset[]` | `getAgentDbLibrary()` |
| `library.violation_cases` | `library/violation-cases.json` | `library.violation-cases.schema.json` | `ViolationCase[]` | `getAgentDbLibrary()` |
| `insight.seed` | `insight/{product_id}-v2.json` | `insight.seed.schema.json` | `InsightSeedRecord` → 引擎 → `InsightData` | `getAgentDbInsight()` + `runInsightScoringEngine()` |
| `nutrition.seed` | `nutrition/{product_id}-v2.json` | `nutrition.seed.schema.json` | `NutritionSeedRecord` → 引擎 → `NutritionData` | `getAgentDbNutrition()` + `runPainSolutionTargetedRetrieval()` |
| `nutrition.pain_solution_templates` | `nutrition/pain-solution-templates.json` | `nutrition.pain-solution-templates.schema.json` | `PainSolutionTemplates`（按 `product_id` 分组） | `pain-solution-engine` |
| `content.seed` | `content/{product_id}-v2.json` | `content.seed.schema.json` | `ContentData` | `getAgentDbContent()` |
| `darren.spt_target_baseline` | `darren/target-baseline.json` | `darren.spt-target-baseline.schema.json` | `SptTargetBaseline` | `getAgentDbDarrenAssets()` |
| `darren.historical_pool` | `darren/historical-pool.json` | `darren.historical-pool.schema.json` | `HistoricalPool` | `getAgentDbDarrenAssets()` |
| `darren.brand_gate` | `darren/brand-gate.json` | `darren.brand-gate.schema.json` | `BrandGate` | `getAgentDbDarrenAssets()` |
| `darren.external_pool` | `darren/external-pool.json` | `darren.external-pool.schema.json` | `ExternalPool` | `getAgentDbDarrenAssets()` |
| `darren.kol_uid_registry` | `darren/kol-uid-registry.json` | `darren.kol-uid-registry.schema.json` | `KolUidRegistry` | `getAgentDbDarrenAssets()` |
| `darren.roi_history_6m` | `darren/roi-history-6m.json` | `darren.roi-history-6m.schema.json` | `RoiHistory6m` | `getAgentDbDarrenAssets()` |
| `darren.audience_package_auth` | `darren/audience-package-auth.json` | `darren.audience-package-auth.schema.json` | `AudiencePackageAuth` | `getAgentDbDarrenAssets()` |
| `darren.strategy_templates` | `darren/strategy-templates.json` | `darren.strategy-templates.schema.json` | `Record<productId, DarrenStrategyTemplate>` | `lib/darren/semantic-draft.ts` |
| `review.kol_script_attribution` | `review/kol-script-attribution.json` | `review.kol-script-attribution.schema.json` | `KolScriptAttributionPack` | `getAgentDbKolScriptAttribution()` |
| `review.audience_video_reactions` | `review/audience-video-reactions.json` | `review.audience-video-reactions.schema.json` | `AudienceVideoReactionPack` | `getAgentDbAudienceVideoReactions()` |
| `analytics.company_dashboard` | `analytics/company-dashboard.json` | `analytics.company-dashboard.schema.json` | `CompanyAnalyticsSnapshot` | `getAgentDbCompanyAnalytics()` |
| `collaboration.creator_performance` | `collaboration/creator-performance.json` | `collaboration.creator-performance.schema.json` | `CreatorPerformanceSnapshot` | `getAgentDbCreatorPerformance()` |
| `compliance.compliance_samples` | `compliance/compliance-samples.json` | `compliance.compliance-samples.schema.json` | `ComplianceSamplesPack` | `getAgentDbComplianceSamples()` |
| `agent_outputs.by_sku` | `agent-outputs/{sku}/*.json` | `agent-outputs.schema.json` | 各 Agent Output | `getAgentDbProductOutputs()` |

完整字段定义见各 `*.schema.json`；复杂嵌套结构以 TS 类型为准（Schema 标注 `additionalProperties` 允许扩展）。

**目录 API**：`GET /api/catalog` 返回全部逻辑表元数据；`GET /api/catalog/products` 返回产品主数据表。

---

## 1.1 Agent × 逻辑表依赖

| Agent | 必读表 | 可选表 |
|-------|--------|--------|
| Insight | `library.products`, `insight.seed`, `library.violation_cases` | — |
| Nutrition | `library.products`, `nutrition.seed`, `nutrition.pain_solution_templates`, `library.compliance_rules` | — |
| Nutrition Compliance | `library.products`, `library.compliance_rules` | `library.violation_cases` |
| Content | `library.products`, `content.seed`, `library.content_assets` | 上游 insight / nutrition |
| Darren | `library.products`, `darren.*`（baseline / pool / gate / ROI / UID / **strategy_templates**） | `darren.audience_package_auth` |
| Compliance | `library.products`, `library.compliance_rules`, `compliance.compliance_samples` | `library.violation_cases` |
| Review | `library.products`, `analytics.company_dashboard`, `review.*` | `collaboration.creator_performance` |

机器可读：`lib/catalog/agent-db-catalog.ts` → `AGENT_TABLE_DEPENDENCIES`。

---

## 1.2 当前 Mock 数据覆盖（2026-07-17）

| 维度 | 状态 | 说明 |
|------|------|------|
| 逻辑表 + JSON Schema | **已规范** | 24 张逻辑表，`schemas/*.schema.json` + `catalog.json` |
| Mock JSON 文件 | **已落盘** | `mock/agent-db/` 下各域均有 Demo 数据 |
| 产品主数据 | **7 SKU** | `library.products` · 选品 / Prompt 统一入口 |
| 按 SKU 分文件种子 | **2 SKU 完整** | `ntl-calcium-iron-zinc`、`oxy-energy-arginine` 有 insight / nutrition / content / strategy / agent-outputs |
| 其余 5 SKU | **仅主数据** | 无 per-SKU 种子；运行时 **fallback** 至钙铁锌 |
| 外部数据 API | **未接** | `/api/library/*` 仍为 501；仅 `/api/catalog` 与 `/api/catalog/products` 可用 |
| 运行时 Schema 校验 | **未启用** | 依赖 TS 编译期 + 人工维护；可后续加 `scripts/validate-agent-db.ts` |

**结论**：各 Agent 需要的「表结构」和 Demo 数据**大部分已在 agent-db**；**不是**全部 7 个 SKU 都有完整种子。接外部飞书/BI 前，需保证 **Mock Schema === 生产 Schema**，并按 `product_id` 同步 per-SKU 分表。

---

## 1.3 Schema 规范化原则（对接外部数据源）

1. **单一真相**：字段定义以 `mock/agent-db/schemas/*.schema.json` + `lib/types/*.ts` 为准，飞书列名通过 Adapter 映射，不改 Agent 消费结构。
2. **主键约定**：产品域统一 `product_id`；Brief 协同用 `brief_id`；合规规则用 `rules[].id`。
3. **分表规则**：`{product_id}-v2.json` 类表必须与 `library.products` 中 `agent_pipeline_ready=true` 的 SKU 一一对应。
4. **读取层不变**：生产环境替换 `lib/agent-db/index.ts` 内部实现为 HTTP Adapter，**不**改 Agent Handler / Prompt 组装。
5. **Catalog 驱动**：新增表 → `schemas/*.schema.json` + `catalog.json` + `AGENT_TABLE_DEPENDENCIES` + 本文件一行。

---

## 2. 建议飞书 / 生产数据源映射

| 逻辑表 | 建议飞书/生产来源 | Mock 主键 | 映射注意 |
|--------|-------------------|-----------|----------|
| `library.products` | 产品主数据多维表格 | `product_id` | `allowed_claims` / `forbidden_claims` 与备案同步；`agent_pipeline_ready` 标识种子是否齐全 |
| `library.compliance_rules` | 合规词库表 | `rules[].id` | `keyword` + `category` 唯一 |
| `library.content_assets` | 内容资产库 | `assets[].id` | 关联 `product_id`、`source_brief_id` |
| `library.violation_cases` | 违规案例库 | `cases[].id` | 含 `risk_items` 结构 |
| `insight.seed` | RAG 检索 / 洞察种子 | `insight_id` | 按 `product_id` 分文件 |
| `nutrition.seed` | 营养知识卡片 | `knowledge_id` | 含 `pain_solution_mapping` |
| `darren.external_pool` | 外部达人 API | `mock_kol_id` | UID 经 `kol_uid_registry` 映射 |
| `darren.roi_history_6m` | 达人投放历史 | `production_uid` | 按月 `monthly[]` |
| `analytics.company_dashboard` | BI / 投放看板 | `period_label` | Q2 Demo SKU 对齐 Path 1 |

Adapter 层职责：飞书字段 → 本 Schema 字段 → 写入 Mock 或直接供 `lib/agent-db` 读取。

**飞书对接（已实现）**：见 [`FEISHU-INTEGRATION.md`](FEISHU-INTEGRATION.md) · API `/api/feishu/sync` · `/api/feishu/rag`

---

## 3. 浏览器持久化（非 JSON 文件）

| 表 ID | localStorage Key | Schema 文件 | 说明 |
|-------|------------------|-------------|------|
| `persistence.workflow` | `nutrigrowth-workflow` | `persistence.workflow.schema.json` | Path 1 工作流 · `WorkflowContext` |
| `persistence.library` | `nutrigrowth-library` | `persistence.library.schema.json` | 知识库 CRUD 缓存 |
| `persistence.creator_bridge` | `nutrigrowth-creator-*` 等 | `persistence.creator-bridge.schema.json` | Brief 收件、创作进度、交付镜像 |

详见 [`lib/collaboration/brief-bridge.ts`](../lib/collaboration/brief-bridge.ts)、[`lib/store/workflow-store.ts`](../lib/store/workflow-store.ts)。

---

## 4. 读取层与类型模块

```
mock/agent-db/*.json
        ↓
lib/agent-db/index.ts          ← 唯一 Mock 读取入口
        ↓
lib/types/
  ├── index.ts                 ← Product, WorkflowContext, Agent Outputs
  ├── insight.ts / nutrition.ts / content.ts / darren.ts
  ├── library.ts / analytics.ts / collaboration.ts
  └── agent-db.ts              ← KolUidRegistry, RoiHistory6m 等补充类型
```

---

## 5. 维护 checklist

- [ ] 新增 Mock 表 → `schemas/*.schema.json` + `catalog.json` + 本表一行
- [ ] 字段变更 → 同步 TS 类型 + Schema + 相关 Agent Prompt 的 `dbSlices`
- [ ] 接生产 → 实现 Adapter，保证 **Mock Schema === 生产 Schema**（见 AGENT-5 PRD）

---

## 6. 相关文档

- Agent 逐步 Schema：[`PROJECT.md`](PROJECT.md) §3.x
- Insight 完整 JSON 示例：[`AGENT-1-INSIGHT-PRD.md`](agents/AGENT-1-INSIGHT-PRD.md) §10.4
- Insight 规则计分：[`INSIGHT-SCORING.md`](agents/INSIGHT-SCORING.md)
- Nutrition 上游与计分：[`NUTRITION-UPSTREAM-SCORING.md`](agents/NUTRITION-UPSTREAM-SCORING.md)
- Nutrition 宣称合规计分：[`NUTRITION-COMPLIANCE-SCORING.md`](agents/NUTRITION-COMPLIANCE-SCORING.md)
- Darren 上游与计分：[`DARREN-UPSTREAM-SCORING.md`](agents/DARREN-UPSTREAM-SCORING.md)
- Prompt 模板：[`prompts/`](../prompts/) · [`agents/PROMPTS.md`](agents/PROMPTS.md)
