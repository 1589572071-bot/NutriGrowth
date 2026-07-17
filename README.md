# NutriGrowth AI · 斯伯特集团 AI 内容增长中枢

营养健康品牌 AI 内容增长多 Agent 工作流 Demo，面向**飞书比赛**场景。前端可完整跑通，Mock 数据驱动，预留后端与飞书 Open API 接入。

## 快速启动

```bash
npm install
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)

### 常见问题

若页面样式丢失或 JS 404（裸 HTML），多为 `.next` 缓存损坏：

```bash
rm -rf .next && npm run dev
```

## 演示路径

| 路径 | 页面 | 说明 |
|------|------|------|
| Path 1 | `/workflow/internal` | 内部协同 · 洞察 / 营养 / 达人初选 / 交付审核 |
| Path 2 | `/creator` | 达人创作台 · 脚本生成 / 合规自检 / 预览 / 提交 |
| Path 3 | `/analytics` | 效果数据看盘 · 投放复盘 |
| 知识库 | `/library` | 产品库 / 用户调研 / 合规词库 / 内容创意库 / 违规案例 · 飞书拉取 |

详细演示脚本见 [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) · 飞书对接见 [docs/FEISHU-INTEGRATION.md](docs/FEISHU-INTEGRATION.md)。

## 工作流顺序（Path A · 5 步）

```
选产品 → 用户洞察 → 营养知识 → 达人初选 → 内容创意（含合规） → 达人确认与分发
```

**核心逻辑**：

- **营养知识**：产出备案允许表述 + 严禁词清单（单文本框，每行一词），不再单独触发合规门禁
- **内容创意**：基于洞察 + 营养约束，生成小红书 / 抖音 / 直播剧本；抖音分镜右侧嵌入合规面板
- **合规审核**：合并在内容创意步内完成送审、法务复核、分镜级预检；管道仍保留 `compliance` 状态
- **合规不通过**：支持手动改稿或一键重新生成，再送审
- **达人初选**：营养确认后解锁；基于上游标签估算内容契合度
- **达人确认**：合规确认通过且非 blocked 后解锁；复制素材包与保存资产库在确认步完成

## 工作台布局（`/workflow/new`）

```
┌─────────────────┬──────────────────────────────────────────────┐
│ 左栏 w-52       │ 主工作区                                      │
├─────────────────┼──────────────────────────────────────────────┤
│ 新品内容生产    │ 顶栏：一键跑通 / 单步运行 / 重置              │
│ Stepper（5步）  │ 合规未通过提示条（内容步）                    │
│ Agent 设置      │ ┌──────────────────────────────────────────┐ │
│ （按步切换）    │ │ 各步专用 Workbench（占满主区）            │ │
│                 │ │ · 洞察：三列（人群/痛点/钩子）            │ │
│                 │ │ · 营养：白名单 | 严禁词文本框             │ │
│                 │ │ · 内容：剧本编辑 + 嵌入式合规面板         │ │
│                 │ │ · 达人初选/确认：横滑卡片池 + Brief + 飞书区 │ │
│                 │ └──────────────────────────────────────────┘ │
│                 │ 达人确认步可选右栏：合规仪表 + 风险摘要 w-52   │
└─────────────────┴──────────────────────────────────────────────┘
```

## 人机协同与角色分工

| 步骤 | 负责人 | AI 做什么 | 人必须做什么 |
|------|--------|-----------|-------------|
| 选择产品 | 内容运营 | — | 选 SKU |
| 用户洞察 | 内容运营 / 品牌增长 | 生成画像、痛点、钩子 | 勾选人群 · 确认洞察 |
| 营养知识 | 品牌 / 产品运营 | 转化备案为允许/禁止表述 | 编辑严禁词 · 选卖点 · 确认 |
| 内容创意 | 内容运营 / 合规 | 生成三平台剧本 + 合规预检 | 编辑分镜 → 送审 → 法务复核 |
| 达人初选 | 媒介运营 | 双轨池推荐 | 定主推 · 确认初选 |
| 达人确认 | 媒介运营 | Brief + 飞书协同 | 刷新匹配分 · 复制素材包 |

## 知识库与 Agent 读取关系

| 知识库 Tab | 维护负责人 | 被哪些 Agent 读取 |
|------------|------------|-------------------|
| 产品库 | 品牌 / 产品运营 | 选品、洞察、营养、内容 |
| 用户调研（Tier A） | 品牌 / 增长 | 洞察 Agent（飞书表 + 录入表单） |
| 合规词库 | 合规团队 | 工作流合规、达人创作台自检、交付审核 |
| 内容创意库 | 内容运营 | 内容 Agent 爆款分镜参考（`scenes[]`） |
| 违规案例库 | 合规团队 | 交付审核合规检测参考 |

**页面布局**：全屏工作台 · 顶栏 Tab +「从飞书拉取」· 搜索与「+ 新增」同一行左右对齐。

**数据持久化**：浏览器 `localStorage`（`nutrigrowth-library`）。`LibraryService` 在 `/api/library/*` 未实现前**固定走 Mock**（`lib/services/library-index.ts` · `LIBRARY_API_READY=false`），避免出现 `Library API failed: 501`。

**选品主数据**：`/api/catalog/products` · 飞书同步后优先读 Bitable（`FEISHU_USE_AS_PRIMARY=true`）。

## 飞书联动（已实现读 + 部分写）

| 能力 | 状态 |
|------|------|
| 多维表格读（产品 / 合规 / RAG / 用户调研） | ✅ `/api/feishu/sync` |
| 用户调研 Tier A 录入 | ✅ POST `/api/feishu/user-research` |
| 选品 / Agent Prompt RAG 注入 | ✅ 同步后生效 |
| 洞察 / 营养产出写回飞书 | ⏳ 待做 |
| 审批 / 机器人 / Webhook | ⏳ 设计稿 |

配置与表结构见 [docs/FEISHU-INTEGRATION.md](docs/FEISHU-INTEGRATION.md) · 一键灌表：`npx tsx scripts/seed-feishu-bitable.ts --push --all --replace`

## 技术架构

- **框架**：Next.js 14 + TypeScript + Tailwind CSS
- **状态**：Zustand + localStorage 持久化（`workflow-store`、`library-store`）
- **Agent 层**：`AgentService` 接口 + `MockAgentService` / `ApiAgentService`
- **合规检测**：`flattenScriptsForAudit` 拼接剧本 + `keyword-matcher` 词库匹配 + 分镜级 `scene-compliance`
- **达人匹配**：`lib/darren/match-engine.ts` 三维加权 + `mock/darren/` 双轨池

切换 Mock / API：

```env
NEXT_PUBLIC_USE_MOCK=true   # Demo 默认 · 单步 Agent 仍可用 DeepSeek（需 DEEPSEEK_API_KEY）
NEXT_PUBLIC_USE_MOCK=false  # Agent 走 /api/agents/*（部分仍为 501 占位）
```

知识库 CRUD 与 `LIBRARY_API_READY` 无关：**在 API 实现前始终 Mock**，不请求 `/api/library/*`。

## 目录结构

```
app/
  page.tsx                    # 首页 · 三条 Path 入口
  workflow/internal/page.tsx  # Path 1 · 内部协同
  creator/page.tsx            # Path 2 · 达人创作台
  analytics/page.tsx          # Path 3 · 效果数据看盘
  library/page.tsx            # 知识库 · 全屏 Tab 工作台
  api/feishu/*                # 飞书 Bitable 同步 / 用户调研录入
  api/catalog/products        # 选品主数据（飞书优先）
  api/agents/*                # Agent API（production 模式）
  api/library/[type]/route.ts # 知识库 API 占位（501 · 前端不依赖）

components/
  workbench/
    stepper.tsx               # 侧栏进度
    agent-settings-panel.tsx  # 按步 Agent 设置
    insight/insight-workbench.tsx
    nutrition/nutrition-workbench.tsx
    content/content-workbench.tsx
    content/compliance-embed-panel.tsx
    content/scene-card.tsx
    darren/darren-workbench.tsx
    product-select-panel.tsx
    compliance-meter.tsx
  library/                    # 四库 CRUD Tab
  layout/header.tsx           # 全屏顶栏 · 四 Path 导航 + 链路说明
  layout/full-width-shell.tsx # 工作台占满视口

lib/
  types/                      # WorkflowContext、各 Agent I/O、知识库类型
  store/                      # workflow-store、library-store
  services/                   # Agent / Library Mock + API 实现
  insight/ nutrition/ content/ darren/  # 各步工具与匹配引擎
  compliance/keyword-matcher.ts
  utils.ts                    # flattenScriptsForAudit、导出 Markdown

mock/
  library/                    # 四库种子数据
  insight/ nutrition/ content/ darren/  # 各 Agent V2 Mock
  agent-outputs/{product}/    # Legacy 预置输出
  compliance-samples.json     # 合规通过/违规样例
```

## 后续接入

1. 实现 `api/library/[type]` 写回并设 `LIBRARY_API_READY=true`
2. Agent 产出写回飞书（洞察 / 营养表）
3. 飞书审批 Webhook 对接合规门禁

UI 与 Store 层无需大改。架构细节见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 文档索引

| 文档 | 说明 |
|------|------|
| [docs/agents/AGENT-1-INSIGHT-PRD.md](docs/agents/AGENT-1-INSIGHT-PRD.md) | Agent 1 用户洞察 PRD V2.0 |
| [docs/agents/AGENT-3-CONTENT-PRD.md](docs/agents/AGENT-3-CONTENT-PRD.md) | Agent 3 内容创意 PRD |
| [docs/agents/AGENT-5-DARREN-PRD.md](docs/agents/AGENT-5-DARREN-PRD.md) | Agent 5 达人匹配 PRD V2.0 |
| [docs/PROJECT.md](docs/PROJECT.md) | **项目完整说明**（背景、功能规格、角色、答辩要点） |
| [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) | 比赛演示脚本、分角色操作、FAQ |
| [docs/FEISHU-INTEGRATION.md](docs/FEISHU-INTEGRATION.md) | 飞书 Bitable 配置、表结构、同步 API |
| [docs/DATA-SCHEMA.md](docs/DATA-SCHEMA.md) | agent-db / Mock 数据 Schema |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 技术架构、数据流、门禁规则 |
