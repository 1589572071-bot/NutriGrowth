# Agent 4 Content · 上游契约与脚本计分

> Prompt：[`prompts/agents/content.prompt.md`](../../prompts/agents/content.prompt.md)  
> 上游组装：[`lib/content/upstream-for-content.ts`](../../lib/content/upstream-for-content.ts)  
> 语义模板：[`lib/content/semantic-draft.ts`](../../lib/content/semantic-draft.ts) · [`mock/agent-db/content/*-v2.json`](../../mock/agent-db/content/)  
> 计分引擎：[`lib/content/scoring-engine.ts`](../../lib/content/scoring-engine.ts)  
> 合并层：[`lib/content/finalize-content.ts`](../../lib/content/finalize-content.ts)

## 上下游字段对照

| 上游（WorkflowContext） | Prompt / 引擎输入 | 用途 |
|-------------------------|-------------------|------|
| `insight_confirmed` + `insight_data` | `upstream.confirmed_pain_points` / `content_hooks` | 痛点钩子、分镜开头 |
| `target_audience` | `upstream.target_audience` | 场景人设 |
| `nutrition_data.pain_solution_mapping` | `upstream.pain_solution_mapping` | **口播必须沿用的洗白卖点** |
| `nutrition_data.compliant_claims` | `upstream.compliant_claims` | 合规底条与可表述边界 |
| `nutrition_data.redline_claims` | `upstream.forbidden_claims` | 脚本红线 |
| `darren_data` + `darren_draft` | `upstream.primary_kol` | upstream_tags 注入 |
| `darren_data.brief_structured` | `upstream.content_directions` / `script_guidelines` | Brief 方向与刚性要求 |
| `platform` / `darren_style` | `platform` / `darren_style` | 强类型 content 分支 |
| `content/*-v2.json` | `content_seed` | 多版本结构种子（语义层无 confidence） |
| `library/content-assets`（Top 3） | `content_assets` | 爆款结构参考 |

**硬门禁：** 未确认洞察 / 无营养 mapping / 无 Darren 结果 / `upstream_tags` 为空 → `ContentAgentInputError`（code **4009**）

## Prompt 注入块

| 变量 | 来源 |
|------|------|
| `{{platform}}` | `resolveContentPlatform(ctx)` |
| `{{darren_style}}` | `resolveContentDarrenStyle(ctx)` |
| `{{content_seed}}` | `getAgentDbContent(product_id)`（语义层剥离 confidence） |
| `{{content_assets}}` | 素材库 Top 3 |
| `{{upstream}}` | `buildUpstreamForContent(ctx)` |
| `{{upstream_tags}}` | `upstream.upstream_tags` |
| `{{product_id}}` | `ctx.product_id` |

## 流水线

```
assembleContentPrompt(content_assembly)
  → LLM / buildContentSemanticDraft() → ContentSemanticDraft
  → finalizeContentFromSemantic()
      → runContentScoringEngine()  // confidence_overall、versions[].confidence
  → ContentData → mapContentToLegacy() → ContentOutput
```

## 计分规则摘要（`runContentScoringEngine`）

| 规则 | 说明 |
|------|------|
| `upstream_coverage` | 台词/正文命中 upstream_tags 与 translated_selling_point |
| `douyin_structure` | 分镜数 ≥3、首镜 hook、legal_notice |
| `xhs_structure` | 标题/正文长度、hashtags |
| `live_structure` | 分段数、互动逼单话术 |
| `recommended` | 同平台最高分版本标记 `is_recommended`（语义层未指定时） |

`confidence_overall` = 推荐版 60% + 版本均值 40%。

## 组装伪代码

```typescript
export function assembleContentPrompt(ctx: WorkflowContext, payload: ContentAssemblyInput) {
  if (!payload.upstream?.upstream_tags?.length) {
    throw new ContentAgentInputError();
  }
  return fillPromptTemplate(template, {
    platform: payload.platform,
    darren_style: payload.darren_style,
    content_seed: jsonBlock(payload.content_seed),
    content_assets: jsonBlock(payload.content_assets),
    upstream: jsonBlock(payload.upstream),
    upstream_tags: jsonBlock(payload.upstream.upstream_tags),
    product_id: ctx.product_id,
  });
}
```

## 前端映射

| 输出字段 | UI 位置 |
|----------|---------|
| `versions[]` | `content-workbench` 版本 Tab |
| `DouyinScriptContent.scenes` | 分镜编辑器 |
| `XiaohongshuScriptContent` | 小红书预览 |
| `LiveScriptContent.segments` | 直播稿列表 |
| `legal_notice` | 工作台底栏只读合规条 |
| `scoring_trace` | 可扩展计分追溯（可选展示） |

确认后写入：`content_data`、`content_draft`、`generated_scripts`、`content_tags`。
