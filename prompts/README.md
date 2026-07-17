# Agent Prompt 模板目录

本目录存放 **各 Agent 的 Prompt 模板（Markdown）**，与运行时组装逻辑分离。

## 为什么用 Markdown？

- 产品 / 算法同学可直接编辑 `.prompt.md`，无需碰 TypeScript
- CoT、输入输出表、前端映射保持 Markdown 预览与 diff 友好
- `lib/prompts/index.ts` 仍负责注入 JSON 上下文 → 输出 `AssembledPrompt`

## 目录结构

```
prompts/
├── README.md
├── types.ts                 # AgentPromptTemplate 类型
├── parse-prompt-md.ts       # frontmatter + 正文解析
├── prompt-md.d.ts           # *.prompt.md 模块声明
└── agents/
    ├── index.ts             # 导入 .md → AGENT_PROMPT_TEMPLATES
    ├── insight.prompt.md
    ├── nutrition.prompt.md
    ├── nutrition_compliance.prompt.md
    ├── content.prompt.md
    ├── darren.prompt.md
    ├── review.prompt.md
    └── compliance.prompt.md
```

## 单个 `.prompt.md` 文件格式

```markdown
---
agent: insight
role: 角色定位一句话
system_suffix: |
  发给 LLM 的 System 段补充约束（会与 role 拼接）
db_slices:
  - library/products
  - insight/*-v2
---

## 思维链（CoT）· …
…

## 输入
…

## 输出 · …
…

## 前端映射
…
```

| Frontmatter | 说明 |
|-------------|------|
| `agent` | 与 `AgentPromptKind` 一致 |
| `role` | 角色定位 |
| `system_suffix` | 追加到 System 段 |
| `db_slices` | 引用的 Mock 表 |

正文四个 `##` 章节会解析为 `cotSteps` / `inputSpec` / `outputSpec` / `frontendMapping`；整段正文即运行时 `userTasks` 前缀。

完整索引见 [`docs/agents/PROMPTS.md`](../docs/agents/PROMPTS.md)。

## 调优流程

1. 编辑 `prompts/agents/<agent>.prompt.md`
2. 保存后 dev server 热更新（webpack 将 `.md` 作为字符串 bundle）
3. 触发对应 Agent，用 `getLastPrompt(agent)` 或复盘 `prompt_document` 验证
4. 重大变更同步 [`docs/agents/PROMPTS.md`](../docs/agents/PROMPTS.md)

## 运行时

Mock 模式下 Prompt **不会发送给 LLM**，但会 `tracePrompt()` 供调试；接生产 API 时 `ApiAgentService` 应使用同一套 `assembleAgentPrompt()` 输出。
