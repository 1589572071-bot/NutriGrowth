# Agent 1：用户洞察 Agent — PRD V2.0（标签体系版）

> **NutriGrowth AI** · 斯伯特集团 · 飞书比赛  
> Path A · Step 1 · 增长策略发动机

| 项目 | 内容 |
|------|------|
| 版本 | V2.0 |
| 更新 | 2026-07-16 |
| 核心变更 | 数据结构、检索逻辑、输出格式均以**标签**为索引核心 |
| 关联文档 | [PROJECT.md](../PROJECT.md) · [DEMO_GUIDE.md](../DEMO_GUIDE.md) · [ARCHITECTURE.md](../ARCHITECTURE.md) |

---

## 0. 执行摘要（答辩 30 秒版）

用户洞察 Agent 把「产品主数据 + 历史消费信号」转化为**带标签、可溯源、可人工修正**的人群画像、场景痛点与内容钩子，是整个内容链路的战略原点。

**V2.0 核心升级**：从全文模糊检索 → **标签精准检索 + 向量语义补充**；从 AI 黑盒输出 → **置信度 + 数据溯源 + 人机共编工作台**。

**Demo 已可演示**：`/workflow/new` → 用户洞察步 → 运行 Agent → 勾选人群 / 排序痛点 / 切换钩子 AB →「确认并同步飞书」。

---

## 1. 实现状态一览

| 能力 | 状态 | 实现位置 |
|------|------|----------|
| V2 标签化 `InsightData` | ✅ | `lib/types/insight.ts` |
| 双品类 Mock 数据 | ✅ | `mock/insight/*-v2.json` |
| 产品标签自动映射 | ✅ | `productToTags()` · `lib/insight/utils.ts` |
| 用户洞察工作台（5 组件） | ✅ | `components/workbench/insight/insight-workbench.tsx` |
| 草稿态 + 确认门禁 | ✅ | `insight_draft` · `confirmInsight()` |
| Legacy 下游兼容 | ✅ | `mapInsightToLegacy()` |
| 三路 RAG 检索 | 🔶 Mock 叙事 | PipelineLog + UI 展示 |
| 手动模式完整表单 | ⏳ v2.1 | 当前仅开关 + 在 AI 结果上编辑 |
| 拖拽排序 | ⏳ v2.1 | 当前 ↑↓ 按钮 |
| 飞书真实 API | ⏳ 赛后 | `FeishuService` 设计稿 |
| 后端 `POST /api/agents/insight` | ⏳ 501 | `app/api/agents/insight/route.ts` |

图例：✅ 已实现 · 🔶 Demo 模拟 · ⏳ 规划中

---

## 2. 业务定位

### 2.1 职责

```
产品库（是什么）→ Agent 1 用户洞察（谁买、为何买、什么话术）→ Agent 2~5 → 导出
```

| 项 | 说明 |
|----|------|
| 角色定位 | 增长策略发动机、内容链路战略原点 |
| 负责人 | 内容运营 / 品牌增长 |
| 确认方式 | 工作台「确认并同步飞书」（软确认，须勾选 ≥1 人群） |
| 管道位置 | `insight` → nutrition → content → compliance → darren |

### 2.2 业务目标

| 维度 | 目标 | 指标 |
|------|------|------|
| 效率 | 一键锁定内容原点 | 生成 ≤ 3 min（人工 1–2 h） |
| 质量 | AI + 数据驱动策略 | 运营采纳率 ≥ 70% |
| 转化 | 精准内容钩子 | 相关内容转化率 +15% |
| 沉淀 | 标签化洞察归档 | ≥ 200 条/季度 |

### 2.3 边界

| ✅ 包含 | ❌ 不包含 |
|--------|----------|
| 标签化人群 / 痛点 / 钩子 | 竞品分析 |
| 飞书多维表格触发（规划） | 舆情监控 |
| 人工修正 + 排序闭环 | 完整剧本（Agent 3 内容创意） |
| 数据溯源 + 置信度 | 达人匹配（Agent 5） |

---

## 3. 标签体系

标签是 Agent 1 知识库的**索引系统**，驱动检索、置信度评估与下游消费。

### 3.1 五大标签类

| 大类 | TypeScript 类型 | 关键字段 | 用途 |
|------|----------------|---------|------|
| 产品标签 | `ProductTags` | `category`, `ingredient`, `target_audience`, `formulation`, `selling_point` | 检索锚点 |
| 人群标签 | `AudienceTags` | `identity`, `age_range`, `city_tier`, `consumer_trait`, `info_channel` | 画像索引 |
| 痛点标签 | `PainPointTags` | `pain_type`, `emotion`, `scenario`, `frequency`, `source_type` | 痛点排序 + 置信度 |
| 钩子标签 | `ContentHookTags` | `hook_style`, `platform`, `intensity`, `related_pain_id` | AB 版本 + 平台适配 |
| 系统标签 | — | `data_version`, `status` | 生命周期（规划中） |

完整定义：[`lib/types/insight.ts`](../../lib/types/insight.ts)

### 3.2 标签驱动检索（RAG）

```mermaid
flowchart TD
    Input[product_id] --> Tags[读取 ProductTags]
    Tags --> Q1[路径1: 品类过滤]
    Tags --> Q2[路径2: 成分语义召回]
    Tags --> Q3[路径3: 人群关联痛点]
    Q1 --> Merge[融合去重 + frequency 排序]
    Q2 --> Merge
    Q3 --> Merge
    Merge --> CoT[三段式 CoT Prompt]
    CoT --> Output[InsightData 带完整 tags]
```

**数据源（目标态）**：历史洞察库、达人评论、用户调研、客服工单、高转化脚本库、行业白皮书。

**Demo**：`productToTags()` 从产品库映射标签；工作台顶栏展示三路 Query；`MockAgentService` 返回预置 V2 JSON。

### 3.3 三段式 CoT 框架

| 阶段 | 输入 | 输出 |
|------|------|------|
| 一 · 画像识别 | 产品标签 | `audiences[]`（含 `is_core`） |
| 二 · 情绪动因 | 人群 + 召回痛点 | `pain_points[]`（痛点/痒点/爽点） |
| 三 · 机会转化 | TOP 痛点 + 卖点 | `content_hooks[]`（关联 `pain_id`） |

### 3.4 置信度规则

| 区间 | 展示 | 条件（目标态） |
|------|------|---------------|
| ≥ 85% | 🟢 高 | 高频 + 双数据源 |
| 60–84% | 🟡 中 | 非低频 + ≥1 来源 |
| < 60% | 🔴 低 | 低频或无来源 → **须人工确认**（BR-04） |

公式（目标态）：`相似度 40% + 历史采纳率 30% + frequency 权重 30%`  
Demo：`confidenceLevel()` · `confidenceLabel()` · `confidenceColor()`

---

## 4. 数据契约

### 4.1 输入

**Demo 请求**：`runInsight(WorkflowContext)`，关键字段：

```typescript
{
  product_id: string;          // 必填，须在 product库
  product_name: string;
  platform?: Platform;         // 选品时设定
  marketing_goal?: "conversion" | "exposure";  // 左侧设置面板
  // product_tags 由 productToTags() 自动生成
}
```

**目标 API**：`POST /api/v1/insight/analyze`（含 `product_tags`、飞书 `bitable_record_id`）

| 字段 | 必填 | 缺失处理 |
|------|------|----------|
| `product_tags.category` | ✅ | 4001 MISSING_TAG |
| `product_tags.ingredient` | ✅ | 4001 |
| `product_tags.target_audience` | 建议 | 从 category 推导 + 低置信警告 |

### 4.2 输出 `InsightData`

核心字段见下表；**完整 JSON Schema 见 [§10.4](#104-完整-json-schema)**。

| 实体 | 关键字段 |
|------|----------|
| `audiences[]` | `id`, `name`, `is_core`, `confidence`, `tags` |
| `pain_points[]` | `id`, `weight`, `text`, `tags`（含 `source_detail`） |
| `content_hooks[]` | `id`, `related_pain_id`, `version_label`, `tags` |
| 元数据 | `confidence_overall`, `insight_id`, `tags_summary`, `warnings` |

**Mock 数据**：

- 儿童营养：[`mock/insight/ntl-calcium-iron-zinc-v2.json`](../../mock/insight/ntl-calcium-iron-zinc-v2.json)
- 运动营养：[`mock/insight/oxy-energy-arginine-v2.json`](../../mock/insight/oxy-energy-arginine-v2.json)

### 4.3 确认后写入 `WorkflowContext`

```mermaid
flowchart LR
    Draft[insight_draft 用户编辑] --> Confirm[confirmInsight]
    Confirm --> V2[insight_confirmed]
    Confirm --> Legacy[mapInsightToLegacy]
    Legacy --> Ctx[target_audience pain_points content_opportunities audience_tags]
    Ctx --> Downstream[Agent 2~5]
```

| V2 字段 | 说明 |
|---------|------|
| `insight_data` | AI 原始输出 |
| `insight_draft` | 用户编辑态（勾选、排序、钩子选择） |
| `insight_confirmed` | 确认快照 + `human_confirmed_at` |
| Legacy 字段 | 下游 Agent 消费的扁平结构 |

### 4.4 下游读取

| 下游 | 读取字段 | 用途 |
|------|----------|------|
| Agent 2 营养 | `target_audience` + `product_tags.category` | 人群对应营养表述 |
| Agent 3 内容 | `pain_points` + `content_opportunities` | 三平台剧本钩子 |
| Agent 4 合规 | 剧本文本 + `registration_type` | 功效/绝对化审核 |
| Agent 5 达人 | `audience_tags` + `info_channel` | 达人类型与渠道 |
| Agent 6 复盘 | `content_hooks[].tags.platform` | 转化归因 |

---

## 5. 业务规则

| 编号 | 规则 | Demo 实现 |
|------|------|----------|
| **BR-01** | 核心人群优先级：备案人群 → 成分推导 → 品类默认 | `initInsightDraft()` 默认勾选 `is_core` |
| **BR-02** | 痛点权重 = 频次 50% + 人群匹配 30% + 卖点关联 20% | 初始按 `weight` 排序，用户可 ↑↓ 调整 |
| **BR-03** | 钩子必须关联 `pain_id` | Mock 数据强制关联；默认选每痛点首个钩子 |
| **BR-04** | 置信度 ≤ 60% 须确认 ≥1 人群 | 红色警告条 + `confirmInsight()` 校验 |
| **BR-05** | 数据源 < 2 种 → 低数据覆盖警告 | `InsightData.warnings` + 琥珀色提示条 |

---

## 6. 前端：用户洞察工作台

**入口**：`/workflow/new` · `activeStep === "insight"`  
**组件**：[`insight-workbench.tsx`](../../components/workbench/insight/insight-workbench.tsx)  
**左侧设置**：营销策略、检索数据源标签（`agent-settings-panel.tsx`）

### 6.1 五组件一览

| # | 组件 | 用户操作 | Store 字段 |
|---|------|----------|------------|
| 1 | 顶栏 | 查看置信度；切换手动模式 | `insight_draft.manual_mode` |
| 2 | 画像卡片 | 多选人群（≥1） | `selected_audience_ids` |
| 3 | 痛点列表 | ↑↓ 排序；✕ 剔除；ⓘ 溯源 | `pain_order`, `removed_pain_ids` |
| 4 | 钩子看板 | 按痛点切换 AB 版本 | `hook_selection_by_pain` |
| 5 | 控制台 | 重新生成 / 复制 JSON / 确认同步 | `confirmInsight()` |

### 6.2 操作流程（Demo）

1. 选品并开始 → 进入洞察步  
2. 点击「运行洞察 Agent」（或工作台内按钮）  
3. 查看产品标签与三路检索说明  
4. 勾选目标人群（默认已选核心人群）  
5. 调整痛点优先级、剔除不相关项  
6. 为每个痛点选择钩子 AB 版本  
7. 点击「确认并同步飞书」→ 写入上下文 → 进入营养步  

**未生成洞察**或**未勾选人群**时，确认按钮置灰并提示错误。

### 6.3 手动模式（v2.1 规划）

顶栏开关切换 `manual_mode`。当前 Demo：在 AI 结果上人工调整即可确认；完整标签化表单录入待 v2.1。

---

## 7. 飞书联动（设计稿）

> Demo 点击「确认并同步飞书」仅触发 `confirmInsight()` + PipelineLog Mock 文案，无需飞书凭证。  
> **云文档模板与消息卡片见 [§10.5](#105-飞书云文档模板)**。

| 板块 | 场景 |
|------|------|
| 多维表格 | 产品主数据含标签 → Webhook 触发分析 |
| 云文档 | 确认后写入标签化洞察报告 |
| 机器人 | 洞察生成 / 待确认通知 @内容运营 |
| 任务 | 「确认洞察」待办分派 |

预留接口：`FeishuService.createDocFromInsight()` · `sendBotMessage()`（`lib/services/feishu-service.ts` 待建）

---

## 8. 异常与降级

| 场景 | 目标策略 | Demo 表现 |
|------|----------|----------|
| 标签缺失 | 4001 + 提示补全 | 产品库保证必填字段 |
| 召回不足 | 降级通用库 + LOW_DATA_COVERAGE | `warnings` 提示条 |
| LLM 超时 | 5001 + partial_data | Mock 无超时 |
| 飞书失败 | 不阻塞，可复制 JSON | 日志记录 Mock 同步 |
| 未选人群 | 阻断确认 | 按钮置灰 + error 文案 |

---

## 9. 度量与埋点（目标态）

**过程**：生成耗时 P95 ≤ 3min · 人群直接确认率 ≥ 80% · 痛点修改率 ≤ 30%  
**结果**：下游采纳率 ≥ 70% · 转化 +15% · 季度沉淀 ≥ 200 条

**关键事件**：`insight_triggered` · `insight_completed` · `audience_selected` · `pain_point_reordered` · `hook_version_switched` · `insight_confirmed`

---

## 10. 附录

### 10.1 实现文件索引

| 文件 | 职责 |
|------|------|
| `lib/types/insight.ts` | V2 类型 |
| `lib/insight/utils.ts` | 置信度、草稿初始化、Legacy 映射 |
| `lib/store/workflow-store.ts` | `runStep("insight")` · `confirmInsight()` |
| `lib/services/mock-agent-service.ts` | 加载 V2 Mock |
| `components/workbench/insight/insight-workbench.tsx` | 工作台 UI |
| `mock/insight/*.json` | 双品类样例数据 |

### 10.2 版本路线

| 版本 | 内容 |
|------|------|
| **V2.0**（当前） | 标签 Schema + 工作台 + Mock + Legacy 兼容 |
| V2.1 | 飞书 Mock 卡片、拖拽排序、手动表单 |
| V2.2 | 真实 RAG + 飞书 Open API + 埋点 |

### 10.3 答辩 FAQ

**Q：为什么用标签而不是纯 Prompt？**  
A：营养品场景需要可溯源、可复用、可检索；标签是连接产品库、评论数据与 AI 推理的桥梁。

**Q：Demo 里 RAG 是真的吗？**  
A：检索链路在 UI 和日志中完整呈现，数据来自预置 Mock；赛后接入向量库与飞书多维表格。

**Q：确认后下游 Agent 读什么？**  
A：同时保留 V2（`insight_confirmed`）与 Legacy 扁平字段，现有营养/内容 Agent 无需改动。

### 10.4 完整 JSON Schema

#### 10.4.1 分析请求（目标 API：`POST /api/v1/insight/analyze`）

```json
{
  "product_id": "ntl-calcium-iron-zinc",
  "product_name": "诺特兰德钙铁锌直饮包",
  "product_tags": {
    "category": ["儿童营养"],
    "formulation": ["液态饮"],
    "ingredient": ["钙", "铁", "锌"],
    "target_audience": ["3-10岁儿童家长", "儿童成长补给派"],
    "price_tier": "中端",
    "selling_point": ["开袋即饮", "黄金三角配方"],
    "registration_type": "保健食品"
  },
  "core_ingredients": [
    {
      "name": "钙",
      "content": "300mg/袋",
      "tags": ["有机离子态", "小分子"]
    }
  ],
  "target_price": 199.0,
  "platform": "all",
  "marketing_goal": "conversion",
  "trigger_source": "feishu_bitable",
  "bitable_record_id": "rec_xxxx",
  "session_id": "sess_20260716_001"
}
```

#### 10.4.2 分析响应 `InsightData`（成功 200）

```json
{
  "status": "success",
  "data": {
    "audiences": [
      {
        "id": "aud_01",
        "name": "精致中产宝妈",
        "desc": "30-38岁，一线城市，极度关注配方纯净度与吸收率",
        "is_core": true,
        "confidence": 92,
        "tags": {
          "identity": ["精致中产宝妈"],
          "age_range": "30-38",
          "city_tier": ["一线城市", "新一线"],
          "consumer_trait": ["成分党", "高净值", "KOL依赖"],
          "decision_role": "决策购买者",
          "info_channel": ["小红书", "亲友推荐"],
          "emotion_type": "焦虑型"
        }
      },
      {
        "id": "aud_02",
        "name": "职场打拼高知妈妈",
        "desc": "28-35岁，二线城市，时间碎片化，追求高效便捷的喂养方案",
        "is_core": false,
        "confidence": 78,
        "tags": {
          "identity": ["职场高知妈妈"],
          "age_range": "28-35",
          "city_tier": ["二线城市"],
          "consumer_trait": ["效率优先", "信息检索能力强"],
          "decision_role": "决策购买者",
          "info_channel": ["抖音", "小红书"],
          "emotion_type": "向往型"
        }
      }
    ],
    "pain_points": [
      {
        "id": "pain_01",
        "weight": 1,
        "text": "孩子抗拒传统钙片，吞咽困难，每次喂补剂像打仗",
        "emotion": "痛点：育儿焦虑",
        "tags": {
          "pain_type": ["使用痛点"],
          "emotion": "痛点",
          "scenario": ["早餐场景", "睡前场景"],
          "source_type": ["达人评论", "用户调研"],
          "frequency": "高频",
          "source_detail": "23条达人评论区反馈 + 2份用户调研报告",
          "related_category": ["儿童营养"],
          "related_ingredient": ["钙", "柠檬酸钙"],
          "related_audience": ["精致中产宝妈", "职场高知妈妈"]
        }
      },
      {
        "id": "pain_02",
        "weight": 2,
        "text": "担心粉剂钙吸入气管，存在吸入性安全隐患",
        "emotion": "痒点：追求更安全的喂养方式",
        "tags": {
          "pain_type": ["安全痛点"],
          "emotion": "痒点",
          "scenario": ["喂养场景"],
          "source_type": ["客服工单"],
          "frequency": "中频",
          "source_detail": "客服工单高频问题 TOP5",
          "related_category": ["儿童营养"],
          "related_ingredient": ["粉剂钙"],
          "related_audience": ["精致中产宝妈", "隔代育儿长辈"]
        }
      }
    ],
    "content_hooks": [
      {
        "id": "hook_01",
        "related_pain_id": "pain_01",
        "text": "「你家孩子吃钙片也在'上刑'吗？」",
        "style": "直击痛点型",
        "confidence": 88,
        "version_label": "A版",
        "tags": {
          "hook_style": "直击痛点型",
          "platform": ["抖音", "小红书"],
          "intensity": "强",
          "related_pain_id": ["pain_01"],
          "related_selling_point": ["开袋即饮"]
        }
      },
      {
        "id": "hook_02",
        "related_pain_id": "pain_01",
        "text": "「从追着喂到抢着喝，只差这一袋」",
        "style": "情感共鸣型",
        "confidence": 82,
        "version_label": "B版",
        "tags": {
          "hook_style": "情感共鸣型",
          "platform": ["抖音", "直播"],
          "intensity": "中",
          "related_pain_id": ["pain_01"],
          "related_selling_point": ["开袋即饮", "孩子主动喝"]
        }
      }
    ],
    "confidence_overall": 84,
    "insight_id": "ins_ntl_20260716",
    "generated_at": "2026-07-16T14:30:00Z",
    "generation_mode": "ai",
    "tags_summary": {
      "category": ["儿童营养"],
      "core_audience": ["精致中产宝妈"],
      "top_pain_type": ["使用痛点"],
      "top_scenario": ["早餐场景"],
      "hook_styles": ["直击痛点型", "情感共鸣型", "功效陈述型"]
    },
    "warnings": []
  }
}
```

#### 10.4.3 确认后上下文 `WorkflowContext`（节选）

```json
{
  "session_id": "sess_20260716_001",
  "product_id": "ntl-calcium-iron-zinc",
  "product_name": "诺特兰德钙铁锌直饮包",
  "product_tags": {
    "category": ["儿童营养"],
    "formulation": ["液态饮"],
    "ingredient": ["钙", "铁", "锌"],
    "target_audience": ["3-10岁儿童家长"],
    "registration_type": "保健食品"
  },
  "insight_confirmed": {
    "confirmed_audience_ids": ["aud_01"],
    "confirmed_pain_point_ids": ["pain_01", "pain_02"],
    "confirmed_hook_ids": ["hook_01", "hook_02"],
    "pain_order": ["pain_01", "pain_02"],
    "hook_selection_by_pain": {
      "pain_01": "hook_01",
      "pain_02": "hook_03"
    },
    "confirmed_audience_name": "精致中产宝妈",
    "confidence_overall": 84,
    "human_confirmed_at": "2026-07-16T14:45:00Z"
  },
  "target_audience": {
    "segment": "精致中产宝妈",
    "age_range": "30-38",
    "identity": "精致中产宝妈",
    "traits": ["成分党", "高净值", "KOL依赖"],
    "core_needs": ["30-38岁，一线城市，极度关注配方纯净度与吸收率"]
  },
  "pain_points": [
    "孩子抗拒传统钙片，吞咽困难，每次喂补剂像打仗",
    "担心粉剂钙吸入气管，存在吸入性安全隐患"
  ],
  "content_opportunities": [
    "直击痛点型：「你家孩子吃钙片也在'上刑'吗？」"
  ],
  "audience_tags": ["#精致中产宝妈", "#成分党", "#高净值"]
}
```

#### 10.4.4 错误响应

| 场景 | 响应示例 |
|------|----------|
| 标签缺失 | `{"error": "MISSING_TAG", "field": "category"}` |
| 低数据覆盖 | `{"warning": "LOW_DATA_COVERAGE", "data": {...}}` |
| LLM 超时 | `{"error": "LLM_TIMEOUT", "partial_data": {...}}` |
| 标签校验失败 | `{"error": "TAG_VALIDATION_FAILED", "invalid_tags": ["..."]}` |

TypeScript 类型定义：[`lib/types/insight.ts`](../../lib/types/insight.ts)

### 10.5 飞书云文档模板

用户点击「确认并同步飞书」后，系统将 `insight_confirmed` + `InsightData` 渲染为以下云文档结构（目标态由 `FeishuService.createDocFromInsight()` 写入）。

#### 10.5.1 洞察报告正文模板

```markdown
# 用户洞察报告：{product_name}

> 生成时间：{generated_at} | 置信度：{confidence_overall}% | 洞察ID：{insight_id}  
> 确认人：内容运营 | 确认时间：{human_confirmed_at}

---

## 标签摘要

| 维度 | 标签 |
|------|------|
| 品类 | #儿童营养 |
| 核心人群 | #精致中产宝妈 #成分党 #KOL依赖 |
| TOP 痛点类型 | #使用痛点 |
| TOP 场景 | #早餐场景 #睡前场景 |
| 推荐钩子风格 | #直击痛点型 #情感共鸣型 |

---

## 1. 目标人群画像

### 核心人群：{confirmed_audience_name}（已确认）

- **身份标签**：#精致中产宝妈
- **年龄区间**：30-38 岁
- **城市线级**：#一线城市 #新一线
- **消费特征**：#成分党 #高净值 #KOL依赖
- **决策角色**：决策购买者
- **信息渠道**：#小红书 #亲友推荐
- **情绪类型**：焦虑型
- **置信度**：92% 🟢 高

### 备选人群（未确认可折叠）

- 职场打拼高知妈妈 · 78% 🟡
- 隔代精细化育儿长辈 · 65% 🟡

---

## 2. 场景痛点清单（按确认优先级排序）

### 痛点 1 · 权重 1 · 🔴 高频

- **描述**：孩子抗拒传统钙片，吞咽困难，每次喂补剂像打仗
- **情绪动因**：#痛点 #育儿焦虑
- **使用场景**：#早餐场景 #睡前场景
- **数据溯源**：23 条达人评论区反馈 + 2 份用户调研报告
- **关联成分**：#钙 #柠檬酸钙
- **关联人群**：#精致中产宝妈 #职场高知妈妈

### 痛点 2 · 权重 2 · 🟡 中频

- **描述**：担心粉剂钙吸入气管，存在吸入性安全隐患
- **情绪动因**：#痒点
- **使用场景**：#喂养场景
- **数据溯源**：客服工单高频问题 TOP5

---

## 3. 内容机会点（已选钩子）

### 痛点 1 → A版 ⭐⭐⭐ 强烈推荐

- **话术**：「你家孩子吃钙片也在'上刑'吗？」
- **钩子风格**：#直击痛点型
- **推荐平台**：#抖音 #小红书
- **转化强度**：#强
- **关联卖点**：#开袋即饮
- **置信度**：88%

### 痛点 1 → B版（备选）

- **话术**：「从追着喂到抢着喝，只差这一袋」
- **钩子风格**：#情感共鸣型
- **推荐平台**：#抖音 #直播

---

## 4. 下游分发说明

| 下游 Agent | 消费字段 | 动作 |
|-----------|----------|------|
| 营养知识 | 核心人群 + 品类标签 | 生成合规表述约束 |
| 内容创意 | 痛点 + 已选钩子 | 三平台剧本开头 |
| 剧本合规 | 全文 + 备案类型 | 功效/绝对化审核 |
| 达人匹配 | 信息渠道 + 人群标签 | Brief 与达人类型 |

---

*本文档由 NutriGrowth AI 自动生成 · 人工已确认*
```

#### 10.5.2 飞书机器人消息卡片

```
📊 新洞察已生成：诺特兰德钙铁锌直饮包

📈 标签摘要
  品类：#儿童营养
  核心人群：#精致中产宝妈
  TOP 痛点：#使用痛点 #早餐场景
  推荐钩子：#直击痛点型
  整体置信度：84% 🟡 中

👤 待确认人群：精致中产宝妈（核心）、职场高知妈妈、隔代育儿长辈
⚠️ 请至少勾选 1 个人群后确认

[📄 查看完整洞察文档]  [✏️ 进入工作台编辑]

@内容运营 @品牌增长
```

#### 10.5.3 多维表格回写字段（产品主数据表）

| 字段名 | 写入值 | 说明 |
|--------|--------|------|
| AI洞察状态 | 已确认 | 触发下游营养 Agent |
| 核心人群标签 | 精致中产宝妈 | 来自 `confirmed_audience_name` |
| TOP痛点标签 | 使用痛点 | 来自 `tags_summary.top_pain_type` |
| 洞察ID | ins_ntl_20260716 | 关联云文档 |
| 置信度 | 84% | `confidence_overall` |
| 确认时间 | 2026-07-16 14:45 | `human_confirmed_at` |

---

*Agent 1 PRD V2.0 · 标签体系为核心索引 · 与代码实现同步至 2026-07-16*
