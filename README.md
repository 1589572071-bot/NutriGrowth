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
| Path A | `/workflow/new` | 新品内容生产 · 六 Agent 工作流（主 Demo） |
| Path B | `/compliance` | 合规快审 · 粘贴达人脚本即时检测 |
| Path C | `/demo/closed-loop` | 增长闭环 · 模拟投放复盘 |
| 知识库 | `/library` | 产品库 / 合规词库 / 内容资产 / 违规案例 CRUD |

详细演示脚本见 [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md)。

## 工作流顺序（Path A）

```
选产品 → 用户洞察 → 营养知识 → 内容创意 → 剧本合规审核 → 达人匹配 → 导出
```

**核心逻辑**：

- **营养知识**：只产出合规表述约束与场景话术，不再单独触发合规门禁
- **内容创意**：基于洞察 + 营养约束，生成小红书 / 抖音 / 直播全剧本
- **合规审核**：审核对象为完整剧本拼接文本（非仅卖点话术）
- **合规不通过**：支持手动改稿或一键重新生成，再送审
- **达人匹配**：仅在合规确认通过且非 blocked 后解锁

## 人机协同与角色分工

| 步骤 | 负责人 | AI 做什么 | 人必须做什么 |
|------|--------|-----------|-------------|
| 选择产品 | 内容运营 | — | 选 SKU、定平台与达人风格 |
| 用户洞察 | 内容运营 / 品牌增长 | 生成画像、痛点、机会点 | 确认洞察方向 |
| 营养知识 | 品牌 / 产品运营 | 转化备案为允许/禁止表述 | 核对是否与备案一致 |
| 内容创意 | 内容运营 | 生成三平台剧本 | 可编辑剧本 → 提交合规 |
| 剧本合规 | 合规审核团队 | 标风险项 + 改写建议 | **必审确认**后才能下发 |
| 达人匹配 | 达人管理 | 推荐达人类型 + Brief | 确认 Brief 红线 |
| 导出 | 内容运营 | 组装素材包 | 复制 / 保存至内容资产库 |

## 知识库与 Agent 读取关系

| 知识库 Tab | 维护负责人 | 被哪些 Agent 读取 |
|------------|------------|-------------------|
| 产品库 | 品牌 / 产品运营 | 洞察、营养、内容 |
| 合规词库 | 合规团队 | 合规审核、Path B 快审 |
| 内容资产库 | 内容运营 | 内容创意（参考模板）、复盘沉淀 |
| 违规案例库 | 合规团队 | 合规审核、Path B 快审 |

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
- **合规检测**：`flattenScriptsForAudit` 拼接剧本 + `keyword-matcher` 词库匹配

切换 Mock / API：

```env
NEXT_PUBLIC_USE_MOCK=true   # Demo 默认
NEXT_PUBLIC_USE_MOCK=false  # 接入真实后端后
```

## 目录结构

```
app/
  page.tsx                    # 首页 · 三条 Path 入口
  workflow/new/page.tsx       # Path A 工作台
  compliance/page.tsx         # Path B 合规快审
  demo/closed-loop/page.tsx   # Path C 增长复盘
  library/page.tsx            # 知识库中枢
  api/agents/*                # Agent API 空壳（501）
  api/library/[type]/route.ts # 知识库 API 空壳

components/
  workbench/                  # Stepper、输出面板、设置面板、确认门禁
  library/                    # 四库 CRUD Tab
  layout/header.tsx           # 顶栏导航 + 子页返回

lib/
  types/                      # WorkflowContext、Agent I/O、知识库类型
  store/                      # workflow-store、library-store
  services/                   # Agent / Library Mock + API 实现
  compliance/keyword-matcher.ts
  utils.ts                    # flattenScriptsForAudit、导出 Markdown

mock/
  library/                    # 四库种子数据
  agent-outputs/{product}/    # 各 Agent 预置输出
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
| [docs/agents/AGENT-1-INSIGHT-PRD.md](docs/agents/AGENT-1-INSIGHT-PRD.md) | Agent 1 用户洞察 PRD V2.0（标签体系版） |
| [docs/PROJECT.md](docs/PROJECT.md) | **项目完整说明**（背景、功能规格、角色、答辩要点） |
| [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) | 比赛演示脚本、分角色操作、FAQ |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 技术架构、数据流、门禁规则、飞书设计 |
