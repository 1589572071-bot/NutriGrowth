# NutriGrowth AI · 项目说明

> 斯伯特集团 · 飞书比赛项目  
> 版本：Demo v0.3 · 2026-07  
> 技术栈：Next.js 14 + TypeScript + Tailwind + Zustand  
> 本文档重点：**Path A 新品内容生产（5 步主 Demo）** 的完整规格。Path B/C 待后续章节跟进。

---

## 1. 项目背景

**斯伯特集团**旗下拥有诺特兰德、氧气能量等营养健康品牌。NutriGrowth AI 将「内容运营 → 品牌备案 → 合规审核 → 达人下发」组织分工，编排为可演示的多 Agent 工作流，在关键节点保留人工确认，形成「AI 生成 + 人审核担责」范式。

**一句话价值**：把专业营养知识、用户洞察、合规要求与内容创意连成一条可跑通、可分工、可沉淀的 AI 内容生产管道。

---

## 2. 产品功能总览

| 路由 | 名称 | 文档状态 |
|------|------|---------|
| `/workflow/internal` | 内部协同（Path 1 · 5 步） | **本文 §3 完整规格** |
| `/creator` | 达人创作台（Path 2） | §3 协同桥 |
| `/analytics` | 效果数据复盘（Path 3） | §7 摘要 |
| `/library` | 知识库（全屏 Tab 工作台） | §5 · [FEISHU-INTEGRATION.md](./FEISHU-INTEGRATION.md) |

---

## 3. Path A · 新品内容生产（主 Demo · 5 步）

### 3.1 核心路径

#### 3.1.1 用户可见流程（侧栏 Stepper · 6 步）

```
选择产品 → 用户洞察 → 营养知识 → 达人初选 → 内容创意 → 合作分发
```

#### 3.1.2 系统管道（Store `PIPELINE_ORDER`）

```
insight → nutrition → darren → content → darren_confirm
```

合规审核在**管道层**仍维护 `compliance` 步骤状态，但在 **UI 层合并进「内容创意」步**，不单独占 Stepper 节点。

达人匹配拆为**两段式**：`darren`（初选，营养后、内容前）与 `darren_confirm`（合作分发，合规通过后向已锁定达人发 Brief）。

#### 3.1.3 主路径（Happy Path）

```mermaid
flowchart TD
    A[选择产品] --> B[运行洞察 Agent]
    B --> C[勾选人群/痛点/钩子 · 确认洞察]
    C --> D[运行营养 Agent]
    D --> E[编辑严禁词 · 勾选卖点 · 确认营养]
    D --> E[编辑严禁词 · 勾选卖点 · 确认营养]
    E --> L[运行达人初选 Agent]
    L --> M[定主推/备选 · 确认初选]
    M --> F[运行内容 Agent]
    F --> G[编辑分镜 · 选定版本]
    G --> H[提交审核并 CC 合规人员]
    H --> I{分镜预检 + Agent 全量审核}
    I -->|score≥60 且非 blocked| J[待 @王法务 复核]
    J --> K[法务审核通过]
    K --> N[刷新达人匹配分 · Brief + 飞书询价]
    N --> O[复制素材包 · 确认并完成]
```

#### 3.1.4 分支与门禁

| 节点 | 条件 | 行为 |
|------|------|------|
| 洞察确认 | 未勾选 ≥1 个人群 | 阻断，`error` 提示 |
| 洞察确认 | `confidence_overall ≤ 60` | UI 警示，仍须勾选人群 |
| 营养确认 | 未勾选 ≥1 条卖点 | 阻断 |
| 营养确认 | `nutrition_compliance_status !== "passed"` | 阻断，需先完成宣称合规审核 |
| 达人初选运行 | 营养步未完成 | `runStep("darren")` 管道顺序阻断 |
| 达人初选确认 | 未设 `primary_kol_id` | 阻断 |
| 内容运行 | `darren` 未 confirmed | `runStep("content")` 阻断 |
| 内容送审 | `confirmContent` 失败（未选版本） | 阻断 |
| 合规机审 | `blocked_flag` 或 `score < 60` | `compliance.status = blocked`，顶栏「合规未通过」 |
| 合规机审通过 | — | `compliance_review_status = pending`，待法务 |
| 法务驳回 | `rejectComplianceReview` | `blocked`，通知运营改稿（Mock 日志） |
| 法务通过 | `confirmComplianceReview` | `compliance.confirmed = true`，可进达人确认步 |
| 达人确认运行 | `compliance` 未 confirmed 或 blocked | `runStep("darren_confirm")` 阻断 |
| 达人确认完成 | 未设 `primary_kol_id` | `confirmDarrenDispatch` 阻断 |

#### 3.1.5 合规驳回后的两条恢复路径

1. **手动改稿**：在 `content-workbench` 编辑分镜 → 重新提交（触发 `runComplianceCheck`）
2. **重新生成**：顶栏 `regenerateContent()` → 重跑 `content` Agent，清空合规结果

#### 3.1.6 一键跑通（`runFullPipeline`）与手动的差异

| 环节 | 一键跑通行为 | 手动演示建议 |
|------|-------------|-------------|
| 洞察 | 自动 `confirmInsight()` | 展示勾选人群 |
| 营养 | 自动 `confirmNutrition()` | 展示严禁词编辑 |
| 达人初选 | 自动 `confirmDarren()` | 展示横滑选达人 |
| 内容 | 自动 `confirmStep("content")` + 机审 | 展示分镜编辑 |
| 合规 | 机审通过后**自动** `confirmStep("compliance")` 并设 `approved`（跳过法务 pending） | 走法务复核叙事 |
| 达人确认 | 自动 `confirmDarrenDispatch()` | 展示 Brief + 飞书分发 |

> 答辩时：快速过全流程用「一键跑通」；讲人机协同用逐步手动 + 法务复核分支。

---

### 3.2 全局状态：WorkflowContext 数据流

所有步骤读写同一 `WorkflowContext`（`lib/types/index.ts`），由 `workflow-store` 持久化至 `localStorage`。

```
Product（知识库）
    ↓ selectProduct
WorkflowContext 初始化
    ↓ runInsight
insight_data + insight_draft → confirmInsight → insight_confirmed + legacy 字段
    ↓ runNutrition
nutrition_data + nutrition_draft → confirmNutrition → forbidden_claims / scenario_copy …
    ↓ runDarren（初选）
darren_data + darren_draft → confirmDarren → 锁定主推达人
    ↓ runContent（注入主推达人标签至 upstream_tags）
content_data + content_draft → generated_scripts
    ↓ submitContentForAudit → runCompliance
compliance_score / risk_items / blocked_flag
    ↓ confirmComplianceReview
compliance.confirmed = true
    ↓ runDarrenMatch（darren_confirm · 用 content_tags 重算）
darren_data 刷新 → Brief + 飞书分发
    ↓ confirmDarrenDispatch
流程终点（素材包在达人确认步导出）
```

**Legacy 扁平字段**（`target_audience`、`forbidden_claims`、`generated_scripts` 等）由各步 `map*ToLegacy()` 从 V2 结构化数据同步，供合规引擎、达人 Brief、导出 Markdown 等下游只读消费。

---

### 3.3 工作台布局

**页面**：`/workflow/new` · `app/workflow/new/page.tsx`

```
┌─────────────────┬──────────────────────────────────────────────┐
│ 左栏 w-52       │ 主工作区                                      │
├─────────────────┼──────────────────────────────────────────────┤
│ 新品内容生产    │ 顶栏：一键跑通 · 单步 Agent · 重置            │
│ Stepper（6步）  │ 状态条：合规未通过（blocked 时）              │
│ Agent 设置      │ 当前步 Workbench（见 §3.4–3.9）               │
│ （按步切换）    │                                               │
│                 │ 达人确认步可选右栏 w-52：ComplianceMeter + 风险摘要│
└─────────────────┴──────────────────────────────────────────────┘
```

| 区域 | 组件 | 说明 |
|------|------|------|
| 侧栏进度 | `stepper.tsx` | `WORKFLOW_STEPS` 6 项，blocked 合并显示在 content |
| Agent 设置 | `agent-settings-panel.tsx` | 按 `activeStep` 切换表单项，统一 `text-[10px]` |
| 选品 | `product-select-panel.tsx` | 仅 `activeStep === "select"` |
| 各步主区 | `*-workbench.tsx` | 见各 Agent 小节 |
| 合规仪表 | `compliance-meter.tsx` | 仅 `activeStep === "darren_confirm"` 且已有合规分 |

---

### 3.4 Step 0 · 选择产品

- **定位**：工作流入口；绑定 SKU 与默认策略，无 Agent 调用
- **负责人**：内容运营
- **上游**：知识库产品库 `LibraryService.listProducts()`
- **下游**：写入 `WorkflowContext` 产品基线，解锁洞察步

**写入字段**

| 字段 | 类型 | 说明 |
|------|------|------|
| `product_id` | string | SKU 主键 |
| `product_name` | string | 展示名 |
| `category` | string | 品类 |
| `ingredients` | array | 成分列表 |
| `platform` | Platform | 默认 `"all"` |
| `darren_style` | DarrenStyle | 默认 `"seeding"` |
| `marketing_goal` | MarketingGoal | 默认 `"conversion"` |
| `compliance_strictness` | string | 默认 `"standard"` |
| `audit_platforms` | Platform[] | 默认 `["all"]` |

**使用路径**：浏览产品卡片 → 选中 →「确认并开始」→ `selectProduct()` → `activeStep = "insight"`

**前端组件**：`product-select-panel.tsx`

**后端**：无独立 API；产品数据来自 `GET /api/library/products`（501 占位）或 Mock `localStorage`

**兜底**：产品库为空时列表为空；演示前确保 `/library` 或 `mock/library/products.json` 有数据

**演示 SKU**

| product_id | 产品名 | Mock 完备度 |
|------------|--------|------------|
| `ntl-calcium-iron-zinc` | 诺特兰德钙铁锌直饮包 | ★★★ 推荐 |
| `oxy-energy-arginine` | 氧气能量精氨酸胶囊 | ★★☆ |

---

### 3.5 Step 1 · 用户洞察 Agent

- **定位**：基于产品标签与营销策略，生成可勾选的结构化人群 / 痛点 / 钩子；软确认节点
- **负责人**：内容运营 / 品牌增长
- **上游**：`product_id`、`marketing_goal`（Agent 设置）、产品库 → `product_tags`
- **下游**：`insight_confirmed` → 营养 Agent 读取人群与痛点 ID 关联

#### 数据 Schema

**Agent 输出（V2）** · `lib/types/insight.ts` → `InsightData`

| 字段 | 类型 | 说明 |
|------|------|------|
| `audiences[]` | InsightAudience | 人群画像，含 `tags`、`confidence`、`is_core` |
| `pain_points[]` | InsightPainPoint | 加权痛点，含 `tags.emotion/frequency` |
| `content_hooks[]` | InsightContentHook | 钩子库，`related_pain_id` 关联痛点 |
| `confidence_overall` | number \| null | 整体置信度 |
| `insight_id` | string | 报告 ID |
| `tags_summary` | object | 品类/人群/场景聚合标签 |
| `warnings[]` | string[] | 可选告警 |

**草稿态** · `InsightDraftState`

| 字段 | 说明 |
|------|------|
| `selected_audience_ids` | 用户勾选的人群 |
| `pain_order` | 痛点排序 |
| `removed_pain_ids` | 移除的痛点 |
| `hook_selection_by_pain` | 每痛点选定的钩子 ID |

**确认载荷** · `InsightConfirmedPayload`（`confirmInsight` 写入）

**Legacy 同步** · `mapInsightToLegacy()` → `target_audience`, `pain_points`, `content_opportunities`, `audience_tags`

#### 使用路径

1. 左栏设置「偏转化 / 偏曝光」
2. 主区「运行洞察 Agent」
3. 三列 Workbench：目标人群 · 场景痛点 · 内容钩子（可 inline 编辑）
4. 底部「确认洞察」→ `confirmInsight()` → 进入营养步

#### 前端组件

| 组件 | 路径 |
|------|------|
| 主工作台 | `components/workbench/insight/insight-workbench.tsx` |
| Agent 设置 | `agent-settings-panel.tsx`（营销策略、检索数据源、产品标签摘要） |
| 工具函数 | `lib/insight/utils.ts` |

#### 后端 API

```
POST /api/agents/insight
Request:  WorkflowContext（至少含 product_id, marketing_goal）
Response: InsightOutput { data?: InsightData, target_audience, pain_points, ... }
Status:   501 占位 → 当前走 MockAgentService
```

契约定义：`lib/services/agent-service.ts` · `lib/types/index.ts`

#### Mock 与兜底

| 项 | 策略 |
|----|------|
| 数据源 | `mock/insight/{product_id}-v2.json` |
| 未知 product_id | 回退 `ntl-calcium-iron-zinc-v2.json` |
| `product_tags` | `productToTags()` 从产品库实时推导，覆盖 Mock |
| 延迟 | `randomDelay()` 800–1500ms 模拟 Agent 耗时 |
| 人工编辑 | `updateInsightData` 设 `generation_mode = "manual"` |

---

### 3.6 Step 2 · 营养知识 Agent（研发与合规审查）

- **定位**：以 **Agent 1 确认痛点为检索原点**，执行成分+痛点双靶向科研检索，输出 `pain_solution_mapping`；并将备案转化为合规表述与场景卖点。含 **宣称级合规预审核（硬门禁）**。
- **负责人**：品牌 / 产品运营（编辑）/ 合规（宣称审核）
- **上游（强制）**：`insight_confirmed.confirmed_pain_point_ids`（≥1）、`product_tags`、产品备案
- **下游**：`pain_solution_mapping` / `forbidden_claims` / `scenario_copy` → 内容创意

#### Agent 1 → Agent 2 强制数据契约

| 字段 | 必填 | 说明 |
|------|------|------|
| `confirmed_pain_point_ids` | ✅ | 来自 `insight_confirmed`，至少 1 条 |
| `confirmed_audience_tags` | ✅ | 调整科学依据表达语气 |
| `confirmed_hook_ids` | ✅ | 确保与钩子方向一致 |
| `product_tags.ingredient` | ✅ | 构造 `ingredient + pain_text` 检索 Query |

无痛点确认时 `runNutrition` 返回 **`4006`**：`缺少 Agent 1 确认的痛点数据，无法执行靶向检索`。

#### 痛点驱动型检索

| 模式 | 输入 | 输出 |
|------|------|------|
| 盲搜（废弃） | 仅成分 | 泛化功效，易与脚本痛点割裂 |
| **靶向（默认）** | 成分 + 痛点 text | `pain_solution_mapping` 矩阵 |

引擎：`lib/nutrition/pain-solution-engine.ts` · Mock 模板：`mock/agent-db/nutrition/pain-solution-templates.json`

#### 合规分层

| 层级 | 步骤 | 审核对象 | 门禁 |
|------|------|----------|------|
| 宣称级 | 营养 Tab · 合规子 Tab | 已选卖点 + 白名单表述 | **硬门禁**：`confirmNutrition()` 需 `nutrition_compliance_status === "passed"` |
| 剧本级 | 内容步 · 合规嵌入 | 全部分镜剧本 | 内容步硬门禁（不变） |

#### 工作台子 Tab

| 子 Tab | 职责 |
|--------|------|
| 知识图谱 | **痛点—科学依据关联看板**、宣称边界、成分矩阵、证据链；右侧 Nutri-Copilot 牵线 |
| 卖点话术 | 备案允许 / 严禁词 / 场景卖点编辑与勾选 |
| 合规审核 | C_score、风险项列表、「运行宣称合规审核」 |

#### 数据 Schema

**Agent 输出（V2）** · `lib/types/nutrition.ts` → `NutritionData`

| 字段 | 类型 | 说明 |
|------|------|------|
| `compliant_claims[]` | CompliantClaim | 备案/科学表述，`type: registered \| scientific` |
| `redline_claims[]` | RedlineClaim | 严禁词，`text` 为禁用词/短语，`reason` 仅内部 |
| `selling_points[]` | SellingPoint | P0/P1/P2 场景卖点，可关联 `related_pain_id` |
| `scientific_backup[]` | ScientificReference | 引用源，含 `url` |
| `ocr_ingredients[]` | string[] | 成分 OCR 条 |
| `confidence_overall` | number | 整体置信度 |
| `knowledge_id` | string | 知识卡片 ID |
| `pain_solution_mapping[]` | PainSolutionMapping | 痛点 → 靶向科学依据 → 转化话术 |
| `retrieval_mode` | string | `TARGETED_BY_PAIN` |
| `mapping_coverage_rate` | number | 映射覆盖率 0–1 |

**WorkflowContext 扩展**

| 字段 | 说明 |
|------|------|
| `nutrition_compliance` | `NutritionComplianceReport`（C_score、hits、blocked） |
| `nutrition_compliance_status` | `pending` \| `passed` \| `blocked` |

**严禁词编辑**：UI 单文本框，每行一词 → `parseRedlineText()` 写回 `redline_claims[]`

**草稿态** · `NutritionDraftState`

| 字段 | 说明 |
|------|------|
| `selected_selling_point_ids` | 勾选用于下游的卖点 |
| `feedback_by_sp` | 👍/👎 反馈 |

**Legacy 同步** · `mapNutritionToLegacy()` → `compliant_claims[]`, `forbidden_claims[]`（来自 redline.text）, `scenario_copy[]`, `scientific_backup[]`

#### 使用路径

1. Agent 设置可跳转产品库
2.「运行营养 Agent」
3. **知识图谱**：查看宣称边界 / 成分矩阵 / 证据链
4. **卖点话术**：编辑备案允许表述与严禁词，勾选 P0 卖点（默认 P0 全选，首次审核可通过）
5. **合规审核**：「运行宣称合规审核」→ C_score 通过后可点「确认并沉淀百科」
6. Demo 拦截：勾选 P1「增强免疫力」卖点后重跑审核，演示红线拦截

#### 前端组件

| 组件 | 路径 |
|------|------|
| 主工作台 | `components/workbench/nutrition/nutrition-workbench.tsx` |
| 宣称边界图 | `components/workbench/nutrition/claim-boundary-chart.tsx` |
| 成分-宣称矩阵 | `components/workbench/nutrition/ingredient-claim-matrix.tsx` |
| 证据链 | `components/workbench/nutrition/evidence-chain-panel.tsx` |
| 合规面板 | `components/workbench/nutrition/nutrition-compliance-panel.tsx` |
| 痛点—科学依据看板 | `components/workbench/nutrition/pain-solution-mapping-board.tsx` |
| Nutri-Copilot 牵线 | `components/workbench/nutrition/nutrition-copilot-panel.tsx` |
| 靶向检索引擎 | `lib/nutrition/pain-solution-engine.ts` |
| 解析工具 | `lib/nutrition/utils.ts`（`redlineClaimsToText` / `parseRedlineText`） |

#### 后端 API

```
POST /api/agents/nutrition
Request:  WorkflowContext（含 insight 确认结果）
Response: NutritionOutput { data?: NutritionData, compliant_claims, forbidden_claims, ... }
Status:   501 占位
```

#### Mock 与兜底

| 项 | 策略 |
|----|------|
| 数据源 | `mock/agent-db/nutrition/{product_id}-v2.json` |
| 未知 product_id | 回退 `ntl-calcium-iron-zinc-v2.json` |
| 草稿初始化 | `initNutritionDraft()` 默认勾选全部 P0 卖点 |
| 合规扫描 | `runNutritionClaimComplianceCheck()` 对照 `compliance-rules` + 红线 + 产品禁用词 |
| 编辑后 | 重置 `nutrition_compliance_status` 为 `pending`，需重新审核 |

---

### 3.7 Step 3 · 内容创意 Agent（含合规子流程）

- **定位**：基于洞察 + 营养约束生成多平台多版本剧本；**剧本级合规审核嵌入本步**（与营养步宣称级预审核分层）
- **负责人**：内容运营（创意）/ 合规审核（法务）
- **上游**：`insight_confirmed`、`forbidden_claims`、`scenario_copy`、`platform`、`darren_style`、`reference_asset_id`
- **下游**：`generated_scripts` → 合规审核 → 达人匹配 Brief

#### 3.7.1 内容创意 Schema

**Agent 输出（V2）** · `lib/types/content.ts` → `ContentData`

| 字段 | 类型 | 说明 |
|------|------|------|
| `platform` | ContentPlatformKey | 主平台 douyin / xiaohongshu / live |
| `darren_style` | ContentStyleKey | professional / seeding / drama |
| `versions[]` | ScriptVersion | A/B 多版本，各含 `content` 平台脚本体 |
| `confidence_overall` | number | 版本推荐置信度 |
| `legal_notice` | string | 强制合规底条 |
| `upstream_tags` | string[] | 来自洞察/营养的标签注入 |
| `tags_summary` | object | 平台/风格/模板统计 |

**抖音分镜** · `DouyinScene`：`time_range`, `camera`, `narrative`, `dialogue`, `on_screen_text`, `sfx` …

**草稿态** · `ContentDraftState`：`selected_version_id`, `expanded_scene_ids`

**Legacy 同步** · `mapContentToLegacy()` → `GeneratedScripts`（`xiaohongshu_copy`, `douyin_script`, `live_script`）, `content_tags`

#### 3.7.2 合规子流程 Schema

合规在 Store 中维护 `stepStates.compliance`，字段写入 `WorkflowContext`：

| 字段 | 类型 | 说明 |
|------|------|------|
| `compliance_score` | number | C_score 0–100 |
| `blocked_flag` | boolean | 是否硬阻断 |
| `risk_items[]` | RiskItem | 风险项（level, original, rule, position） |
| `modification_suggestions[]` | ModificationSuggestion | 改写建议 |
| `compliant_version` | string | 合规改写全文 |
| `compliance_review_status` | enum | none → pending → approved / rejected |
| `content_submitted_at` | string | 送审时间 |

**检测链（双层）**

```
① 分镜级预检（实时）
   content_data.douyin scenes
   → scanSceneCompliance()          # lib/content/scene-compliance.ts
   → compliance-embed-panel 展示 hits

② Agent 全量审核（送审时）
   flattenScriptsForAudit(scripts)  # lib/utils.ts
   → runCompliance(text, ctx)         # MockAgentService
   → hasViolationKeywords()           # lib/compliance/keyword-matcher.ts
   → ComplianceReport
```

**门禁阈值**：`blocked_flag === true` **或** `compliance_score < 60` → blocked

#### 使用路径

1. 左栏设置：参考模板、审核范围、严格度
2.「运行内容 Agent」→ 策略控制台选平台 / A/B 版本
3. 编辑分镜（抖音左侧）· 右侧合规面板查看 P0/P1/P2
4.「提交审核并 CC 合规人员」→ 机审 → `pending`
5.「法务复核」进入只读审核模式 → 通过 / 驳回
6. 通过后「进入达人匹配」

#### 前端组件

| 组件 | 路径 |
|------|------|
| 主工作台 | `components/workbench/content/content-workbench.tsx` |
| 合规嵌入 | `components/workbench/content/compliance-embed-panel.tsx` |
| 分镜卡片 | `components/workbench/content/scene-card.tsx` |
| 分镜合规 | `lib/content/scene-compliance.ts` |
| 内容工具 | `lib/content/utils.ts` |

#### 后端 API

```
POST /api/agents/content
Request:  WorkflowContext（含营养约束、洞察标签）
Response: ContentOutput { data?: ContentData, xiaohongshu_copy, douyin_script, ... }

POST /api/agents/compliance
Request:  { text: string } + WorkflowContext
Response: ComplianceReport
Status:   均 501 占位
```

#### Mock 与兜底

| 项 | 策略 |
|----|------|
| 内容 Mock | `mock/content/{product_id}-v2.json` |
| 未知 product | 回退 `ntl-calcium-iron-zinc-v2.json` |
| `upstream_tags` | `buildUpstreamTags(ctx)` 动态注入 |
| `legal_notice` | 有营养数据时用标准免责声明 |
| 合规 Mock | 命中词库 → `compliance-samples.violation_sample`；否则 `pass_sample` |
| 空审计文本 | 回退产品预置 `agent-outputs/{product}/compliance.json` |
| 免责声明剥离 | `stripStandardDisclaimers()` 避免标准底条误报「治疗」 |
| 改稿后 | `updateContentData` 重置 `compliance_review_status = none`，compliance pending |
| 重新生成 | `regenerateContent()` 重跑 content，清空合规态 |

---

### 3.8 Step 3 · 达人初选 Agent

- **定位**：营养确认后，基于人群画像 + ROI 初选主推达人；`content_fit` 使用 `buildUpstreamTags(ctx)` 估算
- **负责人**：媒介运营
- **上游**：`nutrition` confirmed；洞察/营养 legacy 标签
- **下游**：`confirmDarren()` → 解锁内容创意步；主推达人信息注入内容 Agent `upstream_tags`

**UI**：`DarrenWorkbench` · `mode="select"` — 仅双轨池 + 创作方向参考，无 Brief / 飞书 / 素材包

**门禁**：`runStep("content")` 要求 `darren.confirmed === true`

---

### 3.9 Step 5 · 合作分发

- **定位**：合规放行后，向**初选已锁定**的主推达人发送 Brief + 素材包，进入视频拍摄协同；不重跑匹配、不重选达人
- **负责人**：媒介运营
- **上游**：`compliance.confirmed === true`；`darren` 初选已确认；`generated_scripts`
- **下游**：达人拍摄 → 成片后用 Path B 快审

**UI**：`DarrenWorkbench` · `mode="dispatch"`

- `BriefSendPanel`：飞书询价 + 复制素材包
- `KolDeliveryZone`：达人交付区（拍摄脚本 / 小红书文案 / 成片视频 Tab），每项支持回传 → 合规检测 → 运营通过/驳回
- 三项全部通过后，可「确认完成流程」

#### 数据 Schema

**Agent 输出（V2）** · `lib/types/darren.ts` → `DarrenData`

| 字段 | 类型 | 说明 |
|------|------|------|
| `recommended_influencers[]` | RecommendedInfluencer | 主推荐池，含 `match_scores`、`commercial_quote` |
| `backup_candidates[]` | BackupCandidate | 结构化备选说明 |
| `brief` / `brief_id` | string | 合作 Brief 正文与 ID |
| `data_coverage_report` | object | Mock 数据就绪度 |
| `runtime_data_source` | MOCK_MODE \| PRODUCTION | 数据源模式 |
| `tags_summary` | object | 平台/梯队/均分 |

**匹配分** · `MatchScores`：`persona_fit` 40% + `content_fit` 35% + `roi_predict` 25%

**草稿态** · `DarrenDraftState`

| 字段 | 说明 |
|------|------|
| `primary_kol_id` | 主推达人 |
| `standby_kol_ids` | 备选（默认 4 位） |
| `filter_config` | 预算/分数阈值/是否用 Mock 池 |
| `quotation_sent` | 飞书询价状态 |
| `distribution_confirmed` | 分发确认 |

**Legacy 同步** · `mapDarrenToLegacy()` → `recommended_darrens[]`, `darren_brief`, `brief_id`

#### Mock 数据资产（`mock/darren/`）

| 文件 | Schema | 用途 |
|------|--------|------|
| `target-baseline.json` | SptTargetBaseline | 人群重合度 |
| `historical-pool.json` | HistoricalPool | 复购奖励 / 黑名单 |
| `brand-gate.json` | BrandGate | 品牌风控偏好 |
| `external-pool.json` | ExternalPool | 外部候选池（18 人） |
| `kol-uid-registry.json` | KolUidRegistry | UID 映射 |
| `roi-history-6m.json` | RoiHistory6m | ROI 回传 |
| `audience-package-auth.json` | AudiencePackageAuth | 人群包授权 |

引擎：`lib/darren/match-engine.ts` · `runDarrenMatchEngine()`

#### 使用路径

1. 左栏设置预算区间、优先达人类型
2.「刷新达人匹配分」或首次进入时运行 `darren_confirm`
3. 横滑卡片池：查看匹配分弹窗 · 调整主推 / 备选
4. Brief 预览（脚本摘要 + 合规红线）
5. 飞书区：询价 → 复制素材包 → 保存至资产库 → 确认分发
6. 底部「确认并完成」

#### 前端组件

| 组件 | 路径 |
|------|------|
| 主工作台 | `components/workbench/darren/darren-workbench.tsx` |
| 匹配引擎 | `lib/darren/match-engine.ts` |
| 工具 | `lib/darren/utils.ts` · `lib/utils.ts`（`buildExportMarkdown`） |

#### 后端 API

```
POST /api/agents/darren-match
Request:  WorkflowContext（含合规放行剧本、人群标签）
Response: DarrenMatchOutput { data?: DarrenData, recommended_darrens, darren_brief, brief_id }
Status:   501 占位
```

#### Mock 与兜底

| 项 | 策略 |
|----|------|
| 候选池 | `external-pool.json`，黑名单 `CRITICAL_BLACKLIST` 分数归零不展示 |
| 无历史 ROI | `roi_predict` 基于互动率与粉丝量级估算 |
| 默认主推 | `initDarrenDraft()` 取首个 S 级或列表首位 |
| 默认备选 | 除主推外前 4 位 |
| 飞书询价/分发 | UI 按钮 + `pipelineLogs` Mock 叙事，无真实 API |
| 素材包 | `buildExportMarkdown(ctx)` 本地剪贴板 |

---

### 3.9 API 契约汇总（Path A）

| 端点 | Agent | Request 核心字段 | Response 类型 |
|------|-------|-----------------|---------------|
| `POST /api/agents/insight` | 洞察 | `product_id`, `marketing_goal` | `InsightOutput` |
| `POST /api/agents/nutrition` | 营养 | `insight_confirmed`, `product_id` | `NutritionOutput` |
| `POST /api/agents/content` | 内容 | `forbidden_claims`, `scenario_copy`, `platform` | `ContentOutput` |
| `POST /api/agents/compliance` | 合规 | `text`（拼接剧本）, `ctx` | `ComplianceReport` |
| `POST /api/agents/darren-match` | 达人 | `generated_scripts`, 合规 confirmed | `DarrenMatchOutput` |
| `GET/POST /api/library/[type]` | 知识库 | 产品/词库/资产/案例 | **501 占位** · 前端 `LibraryService` 固定 Mock |
| `GET /api/catalog/products` | 选品 | 产品主数据 | ✅ 飞书同步优先 |
| `POST /api/feishu/sync` | 飞书 | 拉取 Bitable | ✅ |
| `POST /api/feishu/user-research` | 用户调研 | Tier A 录入 | ✅ |
| `POST /api/workflow/run` | 编排 | 全流程触发 | 501 |

**服务切换**：`NEXT_PUBLIC_USE_MOCK=true`（默认）→ 单步 Agent 可走 DeepSeek；一键 Demo 仍 Mock。**知识库**在 `LIBRARY_API_READY=false` 时始终 `MockLibraryService`，与上项无关。

**类型单一事实来源**：`lib/types/index.ts` + `lib/types/{insight,nutrition,content,darren}.ts`

---

### 3.10 Mock 与全局兜底策略

| 层级 | 策略 |
|------|------|
| 产品级 | 所有 Agent Mock 按 `product_id` 索引，缺失则回退 `ntl-calcium-iron-zinc` |
| Agent 延迟 | 统一 `randomDelay()` 800–1500ms |
| 合规词库 | `keyword-matcher` 读 `LibraryService` 合规词库（localStorage 可热更新） |
| 管道顺序 | `runStep` 检查上一步 `status === "done"` |
| 达人门禁 | 硬依赖 `stepStates.compliance.confirmed` |
| 状态持久化 | `workflow-store` persist middleware，刷新页面可恢复 |
| 错误展示 | `workflow-store.error` → 页面顶栏红条 |
| 一键跑通 | 自动跳过营养确认与法务 pending（见 §3.1.6） |

---

## 4. Path A · 飞书联动设计

> **当前状态**：设计稿 + `pipelineLogs` Mock 叙事。**未实现** `FeishuService` 与真实 Open API 调用。以下按 Path A 各步定义目标联动。

### 4.1 逐步飞书映射

| Path A 步骤 | 公司角色 | 飞书板块 | 目标联动动作 | Demo 现状 |
|------------|---------|---------|-------------|----------|
| 选择产品 | 内容运营 | 多维表格 | 读取产品备案行 | 知识库 Mock |
| 用户洞察 | 内容运营 / 品牌增长 | 任务、云文档 | 创建「确认洞察」待办；报告归档 | `addLog` 模拟同步云文档 |
| 营养知识 | 品牌 / 产品运营 | 多维表格、云文档 | 读备案字段；严禁词变更写回 | Agent 设置跳转产品库 |
| 内容创意 | 内容运营 | 多维表格 | 读内容资产模板行 | `reference_asset_id` |
| 合规审核 | 合规团队 | **审批**、机器人 | 发起剧本审批；CC @王法务；驳回通知运营 | `pending` 状态 + 审核模式 UI |
| 达人匹配 | 媒介运营 | 任务、机器人 | Brief 确认待办；询价卡片；分发通知 | 飞书询价按钮 + Mock 日志 |
| 素材包导出 | 媒介运营 | 云文档、多维表格 | 素材包归档；回写内容资产库 | 复制 Markdown / 保存资产库 |

### 4.2 合规步飞书审批流（核心）

```mermaid
sequenceDiagram
    participant OP as 内容运营
    participant SYS as NutriGrowth
    participant FS as 飞书审批
    participant LEGAL as @王法务

    OP->>SYS: 提交审核并 CC 合规人员
    SYS->>SYS: 机审 runCompliance
    SYS->>FS: 创建审批实例（目标）
    FS->>LEGAL: 审批待办 + 脚本链接
    LEGAL->>SYS: 审核通过 / 驳回
    SYS->>OP: Bot 通知（驳回时）
    OP->>SYS: 改稿重新提交
```

**Store 已预留的状态字段**：`compliance_review_status`、`content_submitted_at`

**目标回调**：`confirmComplianceReview` / `rejectComplianceReview` 改为监听飞书审批 webhook

### 4.3 预留服务接口

```typescript
// 计划路径：lib/services/feishu-service.ts
interface FeishuService {
  syncBitableRecords(table: "products" | "compliance-rules" | "content-assets"): Promise<void>;
  createTask(payload: { title: string; assignee: string; step: WorkflowStep }): Promise<string>;
  sendBotMessage(payload: { chat_id: string; template: string; ctx: WorkflowContext }): Promise<void>;
  createApproval(payload: { script_url: string; product_id: string }): Promise<string>;
  onApprovalCallback(approval_id: string, status: "approved" | "rejected"): Promise<void>;
}
```

### 4.4 赛后接入步骤

1. 飞书开放平台创建企业自建应用，申请多维表格 / 审批 / 消息 / 任务权限
2. 实现 `ApiFeishuService`，`workflow-store` 关键节点替换 `addLog` 为真实调用
3. 合规步：`submitContentForAudit` 创建审批单；`confirm/reject` 改 webhook 驱动
4. 达人步：询价 / 分发对接飞书机器人卡片或媒介群

---

## 5. 知识库（Path A 依赖摘要）

Path A 运行时依赖五库 Tab（全屏 UI：Tab 顶栏 + 搜索/新增同一行）：

| Tab | Path A 使用点 |
|-----|--------------|
| 产品库 | 选品列表；营养备案；洞察 `product_tags` |
| 用户调研 | Agent 1 一手原话（飞书表 + 知识库录入） |
| 合规词库 | `keyword-matcher` 全量审核；分镜预检 |
| 内容创意库 | Agent 4 爆款分镜 `scenes[]` 参考 |
| 违规案例库 | 交付审核合规参考 |

持久化：`localStorage` 键 `nutrigrowth-library` · CRUD 即时影响 Agent 行为。

飞书：通过 `POST /api/feishu/sync` 或 `scripts/seed-feishu-bitable.ts` 同步产品/合规/RAG/调研（知识库页无拉取按钮）；详见 [FEISHU-INTEGRATION.md](./FEISHU-INTEGRATION.md)。

---

## 6. 合规能力（嵌入工作流与创作台）

合规检测通过 `runCompliance` + 合规词库实现，用于：full 模式内容步送审、Path 2 达人自检、Path 1 交付审核。无独立快审入口。

---

## 7. Path 3 · 效果复盘与三 Path 闭环

**路由**：`/analytics` · 组件 [`app/analytics/page.tsx`](../app/analytics/page.tsx)

**闭环链路**：Path 1 内部协同（选品 → 洞察 → 营养 → 达人初选 → 交付审核）→ Path 2 达人创作提交 → Path 1 交付审核 → **Path 3 本页复盘** → `cross_link_actions` 设计回写 Path 1 下轮（洞察 / 达人权重 / 剧本模板）。

**Demo SKU**：与 Path 1 选品、一键跑通对齐，主推 **诺特兰德钙铁锌直饮包**（`ntl-calcium-iron-zinc`），读取 `mock/agent-db/analytics/company-dashboard.json` Q2 投放 Mock。

**数据流**：

| 环节 | 说明 |
|------|------|
| 产品对齐 | Path 3 默认钙铁锌；若 Path 1 已选品（Zustand persist），自动同步 `product_id` |
| 复盘引擎 | `lib/review/attribution-engine.ts` → `ReviewOutput`（含 `kol_script_attribution`、`cross_link_actions`） |
| 下轮消费（设计） | `WorkflowContext.optimization_feedback?: ReviewOutput`；content/darren Agent prompt 已预留读取（Mock 演示文案闭环，UI 不写「已真实写回」） |

**UI 三区块 Path 话术**：Path 1 顶栏一键跑通条 · Path 3 头部六步步骤条 · 复盘联动「Path 3 → Path 1」区块（见 [`lib/demo/path-chain-copy.ts`](../lib/demo/path-chain-copy.ts)）。

> 历史入口 `/demo/closed-loop` 可保留占位；主 Demo 以 `/analytics` 为准。

---

## 8. 技术实现摘要

```
页面 UI → Zustand Store → AgentService / LibraryService → Mock JSON / localStorage / API(501)
```

| 模块 | 路径 |
|------|------|
| 工作流编排 | `lib/store/workflow-store.ts` |
| 全局类型 | `lib/types/index.ts` |
| Mock Agent | `lib/services/mock-agent-service.ts` |
| 合规词匹配 | `lib/compliance/keyword-matcher.ts` |
| 分镜合规 | `lib/content/scene-compliance.ts` |
| 达人匹配 | `lib/darren/match-engine.ts` |
| 剧本拼接 | `lib/utils.ts` → `flattenScriptsForAudit` |

```env
NEXT_PUBLIC_USE_MOCK=true    # 默认
NEXT_PUBLIC_USE_MOCK=false   # 接入后端后
```

架构细节、组件清单见 [ARCHITECTURE.md](./ARCHITECTURE.md)。

---

## 9. 核心竞争力（答辩用）

1. **先内容后合规**：营养步定边界，全剧本生成后再审，贴近达人投稿场景
2. **双层合规**：分镜级实时预检 + 送审全量 Agent 审核
3. **合规复检闭环**：改稿 / 重生双路径
4. **知识库真驱动**：四库 CRUD 影响 Agent 与检测
5. **达人三维匹配**：人群 + 内容 + ROI，Mock Schema 与生产同构
6. **飞书原生叙事**：审批 / 任务 / 多维表格与岗位一一对应

---

## 10. 演示建议

| 时长 | 内容 |
|------|------|
| 3 min | Path A 一键跑通 |
| 2 min | 合规驳回 → 改稿 → 法务复核 |
| 1 min | 严禁词编辑 + 营养确认 |
| 1 min | 达人横滑选主推 + 复制素材包 |

操作脚本见 [DEMO_GUIDE.md](./DEMO_GUIDE.md)。

---

## 11. 版本规划

| 阶段 | 内容 | 状态 |
|------|------|------|
| v0.1 | 三 Path 骨架、四库 CRUD | 已完成 |
| v0.2 | 5 步 Workbench、达人 V2、合规嵌入、PROJECT 规格文档 | **当前** |
| v0.3 | 飞书 Bitable 读同步、用户调研录入、知识库全屏 UI、LLM 单步 Agent、Insight/Nutrition 工作台优化 | **当前** |
| v0.4 | 洞察/营养写回飞书、Library REST API、审批 Webhook | 规划中 |

---

## 12. 文档索引

| 文档 | 用途 |
|------|------|
| [README.md](../README.md) | 快速上手 |
| **PROJECT.md**（本文） | Path A 完整规格、Schema、飞书设计 |
| [DEMO_GUIDE.md](./DEMO_GUIDE.md) | 现场演示脚本 |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | 技术架构与 API 现状 |
| [agents/AGENT-1-INSIGHT-PRD.md](./agents/AGENT-1-INSIGHT-PRD.md) | 洞察 Agent 深度 PRD |
| [agents/AGENT-3-CONTENT-PRD.md](./agents/AGENT-3-CONTENT-PRD.md) | 内容 Agent 深度 PRD |
| [agents/AGENT-5-DARREN-PRD.md](./agents/AGENT-5-DARREN-PRD.md) | 达人 Agent 深度 PRD |

---

## 13. 团队与联系

- **项目名称**：NutriGrowth AI
- **申报单位**：斯伯特集团
- **比赛场景**：飞书企业应用创新
