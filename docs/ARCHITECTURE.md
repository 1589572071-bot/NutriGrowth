# NutriGrowth AI · 技术架构

## 一、系统分层

```mermaid
flowchart TB
  subgraph ui [UI层_Next.js]
    Pages[app/pages]
    Workbench[components/workbench]
    Library[components/library]
  end

  subgraph state [状态层_Zustand]
    WorkflowStore[workflow-store]
    LibraryStore[library-store]
  end

  subgraph service [服务层]
    AgentSvc[AgentService]
    LibrarySvc[LibraryService]
    MockAgent[MockAgentService]
    ApiAgent[ApiAgentService]
    MockLib[MockLibraryService]
    ApiLib[ApiLibraryService]
  end

  subgraph data [数据层]
    MockJSON[mock/]
    LocalStorage[localStorage]
    APIRoutes[app/api/]
  end

  Pages --> WorkflowStore
  Pages --> LibraryStore
  Workbench --> WorkflowStore
  Library --> LibraryStore
  WorkflowStore --> AgentSvc
  LibraryStore --> LibrarySvc
  AgentSvc --> MockAgent
  AgentSvc --> ApiAgent
  LibrarySvc --> MockLib
  LibrarySvc --> ApiLib
  MockAgent --> MockJSON
  MockLib --> LocalStorage
  ApiAgent --> APIRoutes
  ApiLib --> APIRoutes
```

环境变量 `NEXT_PUBLIC_USE_MOCK` 控制 Mock / API 分支，默认 `true`。

---

## 二、工作流编排

### 2.1 管道顺序

定义于 [`lib/store/workflow-store.ts`](../lib/store/workflow-store.ts)：

```ts
const PIPELINE_ORDER = ["insight", "nutrition", "darren", "content", "darren_confirm"];
```

Stepper 展示顺序见 [`lib/types/index.ts`](../lib/types/index.ts) 中 `WORKFLOW_STEPS`（含 `select` 与 `export`）。

### 2.2 门禁规则

| 规则 | 实现 |
|------|------|
| 顺序执行 | `runStep` 检查上一步 `status === "done"` |
| 合规驳回 | `blocked_flag === true` 或 `score < 60` → `compliance: blocked` |
| 达人解锁 | `stepStates.compliance.confirmed === true` 且非 blocked |
| 剧本来源 | `getActiveScripts(ctx)` 优先 `script_draft`，否则 `generated_scripts` |

### 2.3 合规复检闭环

```mermaid
stateDiagram-v2
  [*] --> ContentDone
  ContentDone --> ComplianceRunning: 提交合规审核
  ComplianceRunning --> CompliancePass: scoreGte60且非blocked
  ComplianceRunning --> ComplianceFail: 高风险或低分
  ComplianceFail --> ManualEdit: editScripts
  ComplianceFail --> RegenerateContent: regenerateContent
  ManualEdit --> ComplianceRunning: 重新送审
  RegenerateContent --> ContentDone: runStep_content
  CompliancePass --> DarrenMatch: confirmStep_compliance
```

---

## 三、WorkflowContext 核心字段

定义于 [`lib/types/index.ts`](../lib/types/index.ts)。

| 字段组 | 字段 | 说明 |
|--------|------|------|
| 会话 | `session_id`, `product_id`, `current_step` | 工作流实例标识 |
| 选品设置 | `platform`, `darren_style`, `marketing_goal` | Agent 设置面板写入 |
| 洞察输出 | `target_audience`, `pain_points`, `content_opportunities` | 洞察 Agent |
| 营养约束 | `compliant_claims`, `forbidden_claims`, `scenario_copy` | 营养 Agent |
| 剧本 | `generated_scripts`, `script_draft`, `content_tags` | 内容 Agent + 人工改稿 |
| 合规 | `compliance_score`, `risk_items`, `blocked_flag`, `compliant_version` | 合规 Agent |
| 达人 | `recommended_darrens`, `darren_brief`, `brief_id` | 达人匹配 Agent |
| 合规设置 | `compliance_target`, `audit_platforms`, `compliance_strictness` | 合规步设置 |

---

## 四、Agent 服务

### 4.1 接口

[`lib/services/agent-service.ts`](../lib/services/agent-service.ts)：

| 方法 | 输入 | 输出 |
|------|------|------|
| `runInsight` | `WorkflowContext` | `InsightOutput` |
| `runNutrition` | `WorkflowContext` | `NutritionOutput` |
| `runContent` | `WorkflowContext` | `ContentOutput` |
| `runCompliance` | `text` + `WorkflowContext` | `ComplianceReport` |
| `runDarrenMatch` | `WorkflowContext` | `DarrenMatchOutput` |
| `runReview` | `CampaignData` + `WorkflowContext` | `ReviewOutput` |

### 4.2 Mock 实现要点

[`lib/services/mock-agent-service.ts`](../lib/services/mock-agent-service.ts)：

- 按 `product_id` 读取 `mock/agent-outputs/{product}/` 预置 JSON
- `runCompliance` 优先审核传入的剧本文本（`flattenScriptsForAudit` 拼接结果）
- `hasViolationKeywords` 命中合规词库 → 返回 `compliance-samples.json` 违规样例

### 4.3 合规检测链

```
generated_scripts / script_draft
  → flattenScriptsForAudit()   # lib/utils.ts
  → hasViolationKeywords()     # lib/compliance/keyword-matcher.ts
  → ComplianceReport
```

[`flattenScriptsForAudit`](../lib/utils.ts) 拼接小红书正文、抖音分镜口播、直播口播及强制标注。

---

## 五、知识库服务

### 5.1 四库结构

| Tab | 类型 | Store 字段 |
|-----|------|-----------|
| 产品库 | `Product` | `products` |
| 合规词库 | `ComplianceRule` | `complianceRules` |
| 内容资产库 | `ContentAsset` | `contentAssets` |
| 违规案例库 | `ViolationCase` | `violationCases` |

[`lib/store/library-store.ts`](../lib/store/library-store.ts) 通过 `LibraryService` 读写，Mock 实现持久化至 `localStorage`。

### 5.2 与工作流联动

- 工作流选品：`getLibraryService().listProducts()`
- 内容步参考模板：`reference_asset_id` → 内容资产库
- 合规检测：词库 → `keyword-matcher`（与工作流 / Path B 共用）
- 导出：`createContentAsset` 回写内容资产库

---

## 六、飞书联动设计（Demo 层 · 规划中）

> **当前状态**：设计稿与比赛叙事，**尚未实现** `FeishuService` 与相关 UI 组件。以下为目标架构。

### 6.1 角色 × 飞书板块映射

| Agent 步骤 | 公司角色 | 飞书板块 | 联动场景 |
|-----------|---------|---------|---------|
| 选产品 / 洞察 | 内容运营 / 品牌增长 | 多维表格、任务 | 读产品库；创建「确认洞察」待办 |
| 营养知识 | 品牌 / 产品运营 | 多维表格、云文档 | 读备案字段；备案说明文档 |
| 内容创意 | 内容运营 | 多维表格 | 引用内容资产模板行 |
| 剧本合规 | 合规审核团队 | 审批、机器人 | 发起审批；驳回通知运营 |
| 达人匹配 | 达人管理 | 任务、机器人 | Brief 确认待办；通过后推送群 |
| 效果复盘 | 品牌增长 | 多维表格、云文档 | 标签回写；复盘报告归档 |

### 6.2 目标 UI 结构（待实现）

```
左栏：Stepper + Agent设置（角色Tag）
中栏：人操作区 + ConfirmGate + AI输出区
右栏：FeishuLinkagePanel（Mock卡片）+ ComplianceMeter
```

### 6.3 预留服务接口

```ts
interface FeishuService {
  syncBitableRecords(table: string): Promise<void>;
  createTask(payload): Promise<FeishuLinkageEvent>;
  sendBotMessage(payload): Promise<void>;
  createApproval(payload): Promise<FeishuLinkageEvent>;
}
```

计划路径：`lib/services/feishu-service.ts` + `mock-feishu-service.ts`，由 `workflow-store` 在关键节点 `pushFeishuEvent`。

### 6.4 赛后真实接入步骤

1. 飞书开放平台创建企业自建应用
2. 申请权限：多维表格、审批、消息、任务（按需）
3. 实现 `ApiFeishuService`，替换 Mock
4. 合规步 `confirmStep` 改为监听审批回调 webhook

---

## 七、API 路由现状

| 路由 | 状态 | 说明 |
|------|------|------|
| `POST /api/agents/insight` | 501 占位 | 用户洞察 |
| `POST /api/agents/nutrition` | 501 占位 | 营养知识 |
| `POST /api/agents/content` | 501 占位 | 内容创意 |
| `POST /api/agents/compliance` | 501 占位 | 合规审核 |
| `POST /api/agents/darren-match` | 501 占位 | 达人匹配 |
| `POST /api/agents/review` | 501 占位 | 效果复盘 |
| `GET/POST /api/library/[type]` | 501 占位 | 知识库 CRUD |
| `POST /api/workflow/run` | 501 占位 | 全流程编排 |

接入时保持请求/响应体与 `lib/types` 中 Agent I/O 类型一致，前端无需改动。

---

## 八、组件清单

### 工作台 `components/workbench/`

| 组件 | 职责 |
|------|------|
| `stepper.tsx` | 侧栏工作流进度（5 可见步） |
| `agent-settings-panel.tsx` | 按步设置项 + 负责人徽章 |
| `product-select-panel.tsx` | 选品主区 |
| `insight/insight-workbench.tsx` | 洞察三列工作台 |
| `nutrition/nutrition-workbench.tsx` | 营养双列 + 严禁词文本框 |
| `content/content-workbench.tsx` | 内容创意 + 送审/复核 |
| `content/compliance-embed-panel.tsx` | 抖音分镜嵌入式合规面板 |
| `content/scene-card.tsx` | 分镜卡片编辑 |
| `darren/darren-workbench.tsx` | 达人双轨池 + Brief + 飞书区 |
| `compliance-meter.tsx` | 达人步右侧合规评分仪表 |
| `confirm-gate.tsx` | 人工确认门禁（遗留，部分步已内联） |
| `agent-output-panel.tsx` | Legacy 输出面板（主流程已改用各步 Workbench） |

### 知识库 `components/library/`

| 组件 | 职责 |
|------|------|
| `products-tab.tsx` | 产品库 CRUD |
| `compliance-rules-tab.tsx` | 合规词库 CRUD |
| `content-assets-tab.tsx` | 内容资产库 CRUD |
| `violation-cases-tab.tsx` | 违规案例库 CRUD |

### 布局 `components/layout/`

| 组件 | 职责 |
|------|------|
| `header.tsx` | 顶栏导航；子页面左上角返回首页 |

---

## 九、扩展阅读

- [README.md](../README.md) — 项目概览与快速启动
- [DEMO_GUIDE.md](./DEMO_GUIDE.md) — 比赛演示脚本与 FAQ
