# Agent 3：内容创意 Agent — PRD V2.0（标签体系版）

> **NutriGrowth AI** · 斯伯特集团 · 飞书比赛  
> Path A · Step 3 · 内容工厂与爆款魔术师

| 项目 | 内容 |
|------|------|
| 版本 | V2.0 |
| 更新 | 2026-07-16 |
| 核心变更 | 输入输出全面标签化，多 Agent 角色化分工，与 Agent 1/2 无缝对接 |
| 关联文档 | [AGENT-1-INSIGHT-PRD.md](./AGENT-1-INSIGHT-PRD.md) · [PROJECT.md](../PROJECT.md) |

---

## 0. 执行摘要（答辩 30 秒版）

内容创意 Agent 承接 Agent 1（人群/痛点/钩子）与 Agent 2（卖点/合规边界），按**平台调性**（小红书/抖音/直播）和**剧本风格**（专业/种草/剧情）生成结构化脚本，并在源头强制注入合规底条与 AI 标识。

**V2.0 核心升级**：多版本 AB 选样（≥3 版）· 分镜标签溯源 · 置信度评分 · 合规底条安全锁。

**Demo 已可演示**：`/workflow/new` → 内容创意步 → 选平台/风格 → 切换版本 → 编辑分镜 →「确认剧本并提交合规」。

---

## 1. 实现状态一览

| 能力 | 状态 | 实现位置 |
|------|------|----------|
| V2 标签化 `ContentData` | ✅ | `lib/types/content.ts` |
| 双品类 Mock 数据 | ✅ | `mock/content/*-v2.json` |
| Legacy 下游兼容 | ✅ | `mapContentToLegacy()` · `lib/content/utils.ts` |
| 内容创意工作台（5 组件） | ✅ | `components/workbench/content/content-workbench.tsx` |
| 草稿态 + 确认门禁 | ✅ | `content_draft` · `confirmContent()` |
| 平台/风格策略控制台 | ✅ | 工作台内，同步 `ctx.platform` / `darren_style` |
| 多版本 AB 选样 | ✅ | 每平台 ≥3 抖音版本 + 小红书/直播各 1 版 |
| 分镜行内编辑 | ✅ | 画面/口播可编辑 textarea |
| 合规底条安全锁 | ✅ | 只读展示，不可删除 |
| `/` 唤醒 AI 快捷编辑 | ⏳ v2.1 | PRD 已定义，待接入 |
| 飞书文档协同 | ⏳ 赛后 | Mock 叙事层 |
| 后端 `POST /api/v1/creative/generate-script` | ⏳ 501 | 当前 Mock Agent |

图例：✅ 已实现 · ⏳ 规划中

---

## 2. 业务定位

### 2.1 职责

```
Agent 1（谁在买）+ Agent 2（能怎么说）→ Agent 3 内容创意 → Agent 4 合规 → Agent 5 达人
```

| 项 | 说明 |
|----|------|
| 角色定位 | 把策略翻译成内容，把卖点翻译成故事 |
| 负责人 | 内容运营 |
| 确认方式 | 选定版本 +「确认剧本并提交合规」（软确认） |
| 管道位置 | `content` → compliance → darren |

### 2.2 业务目标

| 维度 | 目标 | 指标 |
|------|------|------|
| 效率 | 打破空白屏幕窘境 | 单次生成 ≤ 60 秒 |
| 多版本 | 运营做选择题 | 每次 ≥ 3 版本 |
| 合规 | 源头强制注入 | 合规标注覆盖率 100% |
| 平台适配 | 差异化内容 | 采纳率 ≥ 65% |

### 2.3 边界

| ✅ 包含 | ❌ 不包含 |
|--------|----------|
| 多平台脚本生成 | 达人建联（Agent 5） |
| 专业/种草/剧情风格 | 投放与复盘（Agent 6） |
| 合规底条 + AI 标识 | 视频拍摄剪辑 |
| 多版本 AB 选样 | 实时热点借势 |

---

## 3. 算法架构（设计稿）

### 3.1 多 Agent 角色化分工

```
主控 Agent（Supervisor）
    ├── 小红书笔记 Agent
    ├── 抖音脚本 Agent
    └── 直播口播 Agent
```

### 3.2 标签注意力加权

| 标签来源 | 关键标签 | 嵌入位置 |
|---------|---------|----------|
| Agent 1 | confirmed_hook_ids | 前 3 秒黄金钩子 |
| Agent 1 | confirmed_pain_point_ids | 开篇情感共鸣 |
| Agent 2 | P0 卖点 | 中段核心展示 |
| Agent 2 | scientific_backup | 可信度建设 |

### 3.3 置信度

| 区间 | 标识 | 前端 |
|------|------|------|
| ≥ 85% | 高 | 绿色「高匹配度」 |
| 60-84% | 中 | 黄色「中匹配度」 |
| < 60% | 低 | 橙色「建议人工调整」 |

---

## 4. 数据定义

### 4.1 输入（节选）

必填：`context_id`、`product_id`、`confirmed_hooks`、`confirmed_selling_points`（≥1 P0）、`compliant_version`、`platform_config`。

详见用户提供的完整 JSON Schema（§3.1）。

### 4.2 输出 `ContentData`

```typescript
// lib/types/content.ts
interface ContentData {
  platform: "douyin" | "xiaohongshu" | "live";
  darren_style: "professional" | "seeding" | "drama";
  confidence_overall: number;
  versions: ScriptVersion[];  // 每版本含 tags + content
  legal_notice: string;
  upstream_tags: string[];
  tags_summary: ContentTagsSummary;
}
```

### 4.3 Legacy 映射

`mapContentToLegacy()` 将选定版本转为 `generated_scripts`（小红书/抖音/直播），供合规审核 Agent 使用。

---

## 5. 业务规则

| 编号 | 规则 |
|------|------|
| BR-01 | 抖音四段式：0-3s 钩子 → 3-8s 卖点 → 8-12s 背书 → 12-15s CTA |
| BR-02 | 每次 ≥ 3 版本，hook_style 差异化 |
| BR-03 | 合规底条 + AI 标识强制后处理，不可编辑 |
| BR-04 | 分镜 scene_type 标签与上游 ID 关联 |
| BR-05 | 模板匹配：platform + category + style 三标签召回 |

---

## 6. 前端交互（已实现）

### 6.1 工作台布局

1. **策略控制台** — 平台（小红书/抖音/直播）+ 风格（专业/种草/剧情）
2. **多版本 AB 选样** — 版本名、置信度、hook_style、模板来源
3. **结构化分镜工作台** — 时长 / 画面 / 口播三列表格（抖音）；正文编辑（小红书/直播）
4. **合规底条安全锁** — 只读，显示注入状态
5. **底部分发控制台** — 重新生成 / 复制 JSON / 确认剧本

### 6.2 时长测算

口播按每秒 4.5 字估算；抖音总时长 >20s 黄警，<10s 蓝提示。

---

## 7. 接口与下游

### 7.1 Context 写入

确认后写入：`content_data`、`content_draft`、`generated_scripts`、`content_tags`。

### 7.2 下游读取

| Agent | 读取字段 | 用途 |
|-------|---------|------|
| Agent 4 合规 | `generated_scripts` 拼接全文 | 五层检测 |
| Agent 5 达人 | `content_tags` + 剧本包 | 达人匹配与 Brief |

---

## 8. 飞书联动（规划）

- 选定脚本 → 创建飞书云文档（分镜表格 + 合规章 + 上游标签摘要）
- 划线评论 @ 成员 → 自动创建飞书任务
- 多维表格归档：脚本 JSON、content_tags、doc_url

当前 Demo 为 Mock 叙事，接口已预留。

---

## 9. 异常与降级

| 场景 | 策略 |
|------|------|
| Agent 1/2 未完成 | 阻断生成，提示先完成上游 |
| 模板召回不足 | 通用模板 + 低置信度标识 |
| 大模型超时 | 返回部分版本 + 可编辑静态框架 |
| 敏感词溢出 | `***` 遮蔽 + 小黄牌 |

降级模式：静态万能公式模板（抖音 15s / 小红书图文），合规底条仍锁定。

---

## 10. 埋点事件（规划）

`creative_triggered` · `creative_completed` · `version_selected` · `inline_edit_triggered` · `creative_confirmed` · `sensitive_word_blocked` · `template_missed`

---

## 11. 附录：完整性自检

| 检查项 | 状态 |
|--------|------|
| 业务定位与边界 | ✅ |
| 标签化输入输出 Schema | ✅ |
| 多 Agent 分工设计 | ✅ |
| 平台/风格/多版本规则 | ✅ |
| 合规强嵌入 | ✅ |
| 前端工作台 | ✅ Demo |
| 飞书联动路径 | ✅ 设计稿 |
| 异常降级 | ✅ 设计稿 |

---

*完整原始 PRD（含 JSON Schema 全文、飞书 API 链路、埋点清单）见本对话记录。代码实现以 `lib/types/content.ts` 与 `content-workbench.tsx` 为准。*
