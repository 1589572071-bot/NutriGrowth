# Agent Prompt 完整规格

> **调优请改：** [`prompts/agents/*.prompt.md`](../prompts/agents/)  
> **运行时组装：** [`lib/prompts/index.ts`](../lib/prompts/index.ts)  
> **Markdown 解析：** [`prompts/parse-prompt-md.ts`](../prompts/parse-prompt-md.ts)  
> **数据 Schema：** [`DATA-SCHEMA.md`](../DATA-SCHEMA.md)

每个 Agent 一个 `.prompt.md` 文件，YAML frontmatter + Markdown 正文：

| 部分 | 用途 |
|------|------|
| frontmatter `role` / `system_suffix` | 拼成发给 LLM 的 System 段 |
| frontmatter `db_slices` | 声明引用的 Mock 表 |
| `## 思维链` | CoT |
| `## 输入` | 输入字段与来源 |
| `## 输出` | 输出 JSON 结构 |
| `## 前端映射` | 输出 → UI 组件映射 |

---

## Agent 一览

| Agent | 模板文件 | API | 前端主组件 |
|-------|----------|-----|------------|
| insight | [insight.prompt.md](../prompts/agents/insight.prompt.md) | `runInsight(ctx)` | `insight-workbench.tsx` |
| nutrition | [nutrition.prompt.md](../prompts/agents/nutrition.prompt.md) | `runNutrition(ctx)` | `nutrition-workbench.tsx` |
| nutrition_compliance | [nutrition_compliance.prompt.md](../prompts/agents/nutrition_compliance.prompt.md) | `runNutritionComplianceCheck()` | 营养步「合规审核」Tab |
| content | [content.prompt.md](../prompts/agents/content.prompt.md) | `runContent(ctx)` | `content-workbench.tsx` |
| darren | [darren.prompt.md](../prompts/agents/darren.prompt.md) | `runDarrenMatch(ctx)` | `darren-workbench.tsx` |
| review | [review.prompt.md](../prompts/agents/review.prompt.md) | `runReview(data, ctx)` | `company-analytics-dashboard` + `review-agent-sidebar` |
| compliance | [compliance.prompt.md](../prompts/agents/compliance.prompt.md) | `runCompliance(text, ctx)` | `compliance-embed-panel` / `kol-delivery-zone` |

---

## 1. Insight（用户洞察）

**角色：** 品类用户研究专家，输出 InsightData。

**CoT：** 画像识别 → 情绪动因（痛点）→ 机会转化（钩子）→ 置信度自检

**输入：** `product_id`, `marketing_goal`, 注入 `product` + `insight_seed`

**输出：** `audiences[]`, `pain_points[]`, `content_hooks[]`, `warnings[]`

**前端：**
- 左/中/右三列 Workbench 卡片
- 置信度色：≥85 绿 / 60–84 黄 / <60 红
- `confirmInsight()` → `insight_confirmed` + Legacy 扁平字段

---

## 2. Nutrition（营养知识）

**角色：** 研发+合规，**痛点原点**靶向检索。

**CoT：** 校验 upstream → 靶向检索 → pain_solution_mapping → 证据链

**输入：** `confirmed_pain_points[]`（必填，否则 4006）, `product`, `nutrition_seed`

**输出：** `NutritionData` + `pain_solution_mapping[]`（数值由 `scoring-engine` 覆写）

**前端：**
- 知识图谱看板（痛点×科学依据×话术）
- Header 可展开「规则引擎计分追溯」（`scoring_trace`）
- 宣称边界 / 卖点话术 / 合规审核 Tab

---

## 3. Nutrition Compliance（营养宣称合规）

**角色：** 终审法务审计 AI，**仅审核已勾选卖点**。

**CoT：** 逐条穿透扫描 → 对照规则/红线 → 输出 hits + 洗白 suggestion

**输入：** `selected_selling_points[]`（必填，否则 4007）、`product`、`compliance_rules_sample`、`compliant_claims`、`redline_claims`

**输出：** `NutritionComplianceSemanticDraft` → 引擎 → `NutritionComplianceReport`（`score`、`blocked` 由引擎覆写）

**前端：**
- Footer「宣称合规门禁」→ `NutritionComplianceResults`（C 分环 + hits 表 + `scoring_trace`）
- `confirmNutrition()` 门禁：status=passed 且 score≥60

详见 [`NUTRITION-COMPLIANCE-SCORING.md`](NUTRITION-COMPLIANCE-SCORING.md)

---

## 4. Content（内容创意）

**角色：** 全域爆款编剧 · 将洞察痛点 + 营养洗白卖点 + Darren 风格融会贯通为可拍摄脚本。

**CoT：** 读 upstream → 定平台/风格 → 吸收 content_seed 模板 + content_assets 爆款分镜 → 生分镜/笔记/直播稿 → 注入合规底条

**输入：** `platform`、`darren_style`、`content_seed`（模板层）、`content_assets`（沉淀层 · 含 scenes[]）、`upstream`（必填洞察+营养+Darren，否则 **4009**）

**抖音分镜标准格式：**

```
镜头1（0-3秒）：
· 镜头语言 / 叙事内容 / 场景描述 / 声音 / 旁白 / 音效 / 花字
```

对应 JSON 字段：`camera` / `narrative` / `scene_setting` / `voice_type` / `dialogue` / `sfx` / `on_screen_text`

**输出：** `ContentSemanticDraft` → `finalizeContentFromSemantic()` + `runContentScoringEngine()` → `ContentData` → Legacy `generated_scripts`

**前端：** 版本 Tab、分镜编辑器、只读 legal_notice

详见 [`CONTENT-UPSTREAM-SCORING.md`](CONTENT-UPSTREAM-SCORING.md)

---

## 5. Darren（达人匹配）

**角色：** 智能媒介投手 · 策略大脑（非全量池检索）。

**CoT：** 读约束 → 画像策略 → Brief 撰写 → 引擎匹配真实 KOL

**输入：** `product`、`target_baseline`、`roi_history_sample`、`external_pool_meta`、`upstream`（必填洞察+营养，否则 4008）

**输出：** `DarrenSemanticDraft` → `finalizeDarrenFromSemantic()` + `runDarrenMatchEngine()` → `DarrenData`

**前端：** 横滑卡池 · ScoreExplain · Brief 四宫格 · `scoring_trace`

详见 [`DARREN-UPSTREAM-SCORING.md`](DARREN-UPSTREAM-SCORING.md)

---

## 6. Review（效果复盘）

**CoT：** 达人剧本归因 → 人群反应 → cross_link 回写

**输出：** `ReviewOutput` → 看板三栏 + 回写卡片

---

## 7. Compliance（剧本/成片合规）

**CoT：** 分句 → 规则匹配 → 分级 → 修改建议

**输出：** `ComplianceReport` → 分数环 + 风险列表 + 提交门禁

---

## 运行时说明

```typescript
import { AGENT_PROMPT_TEMPLATES } from "@/prompts/agents";
import { withAgentExecutionMode } from "@/lib/services";
import { assembleAgentPrompt, getLastPrompt } from "@/lib/prompts";

// 一键 Demo：withAgentExecutionMode('demo', () => runFullPipeline()) — 全程 Mock
// 手动步骤：固定 production；未配置 Key 时 UI 禁用 + assertManualAgentExecutionAllowed（见 AGENT-EXECUTION-MODES.md）
```

调优流程：编辑 `prompts/agents/<agent>.prompt.md` → 触发对应 Agent → `getLastPrompt(agent)` 或 review 的 `prompt_document` 验证。
