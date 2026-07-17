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
| 知识库 | `/library` | 产品库 / 合规词库 / 内容资产 / 违规案例 |

详细演示脚本见 [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md)。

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
| 产品库 | 品牌 / 产品运营 | 洞察、营养、内容 |
| 合规词库 | 合规团队 | 工作流合规、达人创作台自检、交付审核 |
| 内容资产库 | 内容运营 | 内容创意（参考模板）、达人步保存 |
| 违规案例库 | 合规团队 | 交付审核合规检测参考 |

数据持久化至浏览器 `localStorage`，可通过 `LibraryService` 切换 Mock / API。

## 飞书联动（规划中 · Demo 层）

比赛方案将斯伯特组织分工映射到飞书五类板块（**当前为设计稿，尚未接入真实 API**）：

| 飞书板块 | 联动场景 |
|---------|---------|
| 多维表格 | 产品库、合规词库、内容资产库数据源 |
| 云文档 | 产品备案说明、违规案例沉淀 |
| 机器人 | 步骤完成通知、合规驳回提醒 |
| 任务 | 洞察确认、Brief 确认待办分派 |
| 审批 | 剧本合规硬门禁（唯一必审节点） |

详见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) 第六节。

## 技术架构

- **框架**：Next.js 14 + TypeScript + Tailwind CSS
- **状态**：Zustand + localStorage 持久化（`workflow-store`、`library-store`）
- **Agent 层**：`AgentService` 接口 + `MockAgentService` / `ApiAgentService`
- **合规检测**：`flattenScriptsForAudit` 拼接剧本 + `keyword-matcher` 词库匹配 + 分镜级 `scene-compliance`
- **达人匹配**：`lib/darren/match-engine.ts` 三维加权 + `mock/darren/` 双轨池

切换 Mock / API：

```env
NEXT_PUBLIC_USE_MOCK=true   # Demo 默认
NEXT_PUBLIC_USE_MOCK=false  # 接入真实后端后
```

## 目录结构

```
app/
  page.tsx                    # 首页 · 三条 Path 入口
  workflow/internal/page.tsx  # Path 1 · 内部协同
  creator/page.tsx            # Path 2 · 达人创作台
  analytics/page.tsx          # Path 3 · 效果数据看盘
  library/page.tsx            # 知识库中枢
  api/agents/*                # Agent API 空壳（501）
  api/library/[type]/route.ts # 知识库 API 空壳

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
  layout/header.tsx           # 顶栏导航 + 子页返回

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

1. 实现 `app/api/agents/*/route.ts` 与 `api/library/[type]/route.ts`
2. 填充 `api-agent-service.ts` / `api-library-service.ts`
3. 设置 `NEXT_PUBLIC_USE_MOCK=false`
4. （可选）接入飞书 Open API，替换 Mock 联动层

UI 与 Store 层无需大改。架构细节见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 文档索引

| 文档 | 说明 |
|------|------|
| [docs/agents/AGENT-1-INSIGHT-PRD.md](docs/agents/AGENT-1-INSIGHT-PRD.md) | Agent 1 用户洞察 PRD V2.0 |
| [docs/agents/AGENT-3-CONTENT-PRD.md](docs/agents/AGENT-3-CONTENT-PRD.md) | Agent 3 内容创意 PRD |
| [docs/agents/AGENT-5-DARREN-PRD.md](docs/agents/AGENT-5-DARREN-PRD.md) | Agent 5 达人匹配 PRD V2.0 |
| [docs/PROJECT.md](docs/PROJECT.md) | **项目完整说明**（背景、功能规格、角色、答辩要点） |
| [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) | 比赛演示脚本、分角色操作、FAQ |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 技术架构、数据流、门禁规则、飞书设计 |
