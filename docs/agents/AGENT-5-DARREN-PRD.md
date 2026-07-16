# Agent 5：达人匹配与分发 Agent — PRD V2.0

> **NutriGrowth AI** · Path A · Step 5 · 精准投放决策器

| 项目 | 内容 |
|------|------|
| 版本 | V2.0 |
| 更新 | 2026-07-16 |
| 核心变更 | Mock 驱动架构 · 三维匹配算法 · 双轨达人池 · 飞书媒介协同 |
| 关联文档 | [AGENT-3-CONTENT-PRD.md](./AGENT-3-CONTENT-PRD.md) · [PROJECT.md](../PROJECT.md) |

---

## 0. 执行摘要

达人匹配 Agent 承接合规放行的脚本，利用斯伯特一方 Mock 数据（人群 Baseline、历史红黑榜、品牌风控、外部达人池），通过 **人群 40% + 内容 35% + ROI 25%** 加权公式推荐达人，并完成 Brief 生成与分发协同。

**Demo 路径**：`/workflow/new` → 内容步合规通过 → 达人匹配 → 运行 Agent → 选定首选 → 复制素材包 → 确认完成。

---

## 1. 实现状态

| 能力 | 状态 | 实现位置 |
|------|------|----------|
| Mock Schema（4 类资产） | ✅ | `mock/darren/*.json` |
| 生产数据 Mock（UID / ROI / 人群包） | ✅ | `kol-uid-registry.json` · `roi-history-6m.json` · `audience-package-auth.json` |
| 类型契约 | ✅ | `lib/types/darren.ts` |
| 三维匹配引擎 | ✅ | `lib/darren/match-engine.ts` |
| Legacy 下游兼容 | ✅ | `mapDarrenToLegacy()` |
| 达人工作台（5 组件） | ✅ | `components/workbench/darren/darren-workbench.tsx` |
| 草稿态 + 确认门禁 | ✅ | `darren_draft` · `confirmDarren()` |
| 双轨池调换 | ✅ | 首选 / 备用池 UI |
| 飞书询价 / 分发 | ⏳ Mock | 按钮 + 日志叙事 |
| 真实数据源切换 | ⏳ v2.1 | `runtime_data_source: PRODUCTION` |
| 拖拽替换首选 | ⏳ v2.1 | 当前为按钮调换 |

---

## 2. 业务定位

```
Agent 4（合规放行）→ Agent 5 达人匹配 → 分发执行 → Agent 6 效果复盘
```

| 项 | 说明 |
|----|------|
| 角色 | 让好内容找到对的人 |
| 负责人 | 媒介运营 / 达人管理 |
| 确认方式 | 选定首选达人 + 确认 Brief + 复制素材包 |
| 管道位置 | `darren`（流程终点，无独立导出步） |

---

## 3. Mock 数据契约

| 资产 | 文件 | 用途 |
|------|------|------|
| 人群 Baseline | `target-baseline.json` | 粉丝画像重合度 |
| 历史投放库 | `historical-pool.json` | 复购奖励 / 黑名单熔断 |
| 品牌风控 | `brand-gate.json` | 层级权重偏好 |
| 外部达人池 | `external-pool.json` | 候选池 |

**原则**：`Mock Schema === 真实 Schema`，仅替换 Data Adapter。

---

## 4. 匹配算法

$$M_{score} = 0.4 \cdot S_{persona} + 0.35 \cdot S_{content} + 0.25 \cdot S_{roi}$$

| 偏置 | 效果 |
|------|------|
| 成分党 | $S_{content} \times 1.3$ |
| HIGH_REPURCHASE | $M_{score} + 0.15$ |
| CRITICAL_BLACKLIST | $M_{score} = 0$（不展示） |

| 梯队 | 区间 |
|------|------|
| S | ≥ 0.90 |
| A | 0.75 – 0.89 |
| B | 0.60 – 0.74 |

---

## 5. 前端组件

1. **数据源状态** — 后端 `data_coverage_report`；对接用折叠面板在左侧 Agent 设置，不对媒介主界面展示
2. **策略配置** — 预算 / 最低分 / 重新推荐
3. **推荐矩阵** — S/A 级卡片 + 三维雷达条
4. **双轨池** — 首选 + 备用调换
5. **飞书控制台** — 询价 / 素材包 / 分发（Mock）

---

## 6. 接口

| 路由 | 说明 |
|------|------|
| `POST /api/agents/darren-match` | 工作流内匹配（已实现 Mock 引擎） |
| `POST /api/v1/influencer/match-recommendation` | PRD 标准契约（待统一别名） |

---

## 7. 上下文写入

确认后写入 `ctx`：

- `darren_data` — 完整 V2 匹配结果
- `darren_draft` — 首选 / 备选 / 过滤配置
- `recommended_darrens` / `darren_brief` / `brief_id` — Legacy 字段

---

## 8. 待接入真实数据（品牌方交割）

| 优先级 | 资产 |
|--------|------|
| P0 | 历史投放多维表格（UID + ROI + 黑名单） |
| P0 | 达人媒介联系方式库 |
| P0 | 品牌人群包 API |
| P1 | 品牌风控手册 |
| P1 | 达人内容风格标签体系 |

---

*Agent 5 V2.0 · Mock 驱动 · 算法与 UI 已可演示*
