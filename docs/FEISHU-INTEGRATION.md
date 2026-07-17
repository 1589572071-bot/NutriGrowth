# 飞书多维表格对接指南

> NutriGrowth AI · 飞书 Bitable → Agent Prompt / 前端选品

## 1. 架构

```
飞书多维表格（业务写入）
        ↓  Open API 拉取
lib/feishu/client.ts + adapters/
        ↓  内存缓存（sync-cache）
/api/feishu/sync  →  /api/catalog/products
        ↓
Agent Prompt（feishu_rag_context）· Path 1 选品 · 知识库展示
```

**Mock 仍保留**：未配置飞书或未同步时，继续使用 `mock/agent-db/`。

---

## 2. 开放平台配置

1. 登录 [飞书开放平台](https://open.feishu.cn/) → 创建**企业自建应用**
2. 权限（至少）：
   - `bitable:app:readonly` 或 `bitable:app`
   - `base:record:read`（按租户权限名称为准）
3. 发布应用并安装到企业
4. 创建**多维表格**，从 URL 获取：
   - `app_token`：`https://xxx.feishu.cn/base/{app_token}?table=...`
   - 各数据表 `table_id`：表设置或 API 列出

5. 写入 `.env.local`：

```bash
FEISHU_APP_ID=cli_xxxxxxxx
FEISHU_APP_SECRET=xxxxxxxx
FEISHU_BITABLE_APP_TOKEN=xxxxxxxx
FEISHU_TABLE_PRODUCTS=tblXXXXXXXX
FEISHU_TABLE_COMPLIANCE_RULES=tblXXXXXXXX
FEISHU_TABLE_RAG_CHUNKS=tblXXXXXXXX
FEISHU_USE_AS_PRIMARY=true
```

6. 重启 `npm run dev`

---

## 3. 推荐表结构（列名支持中英文别名）

### 3.1 产品主数据 · `FEISHU_TABLE_PRODUCTS`

| 列名（推荐） | 类型 | 映射字段 |
|-------------|------|----------|
| 产品ID | 文本 | `product_id` |
| SKU编码 | 文本 | `sku_code` |
| 产品名称 | 文本 | `product_name` |
| 品牌 | 文本 | `brand` |
| 品类 | 单选 | `category` |
| 产品类型 | 单选 | `product_type` |
| 状态 | 单选 | `status`（在售/草稿/已下架） |
| Demo就绪 | 复选框 | `agent_pipeline_ready` |
| 定价 | 文本 | `list_price` |
| 描述 | 多行文本 | `description` |
| 允许表述 | 多行文本 | `allowed_claims`（每行一条） |
| 禁止表述 | 多行文本 | `forbidden_claims` |
| 成分 | 多行文本 | `ingredients`（`钙:300mg` 每行或 JSON） |
| 人群标签 | 多行文本 | `target_audience_tags` |
| 场景 | 多行文本 | `scenes` |

Schema 对照：`mock/agent-db/schemas/library.products.schema.json`

### 3.2 合规词库 · `FEISHU_TABLE_COMPLIANCE_RULES`

| 列名 | 类型 | 映射 |
|------|------|------|
| 规则ID | 文本 | `id` |
| 词条 | 文本 | `keyword` |
| 等级 | 单选 | `level`（high/medium/low） |
| 类别 | 单选 | `category`（医疗化/绝对化/功效越界/强制标注） |
| 修改建议 | 多行文本 | `suggestion` |

### 3.3 RAG 检索文本 · `FEISHU_TABLE_RAG_CHUNKS`

| 列名 | 类型 | 映射 |
|------|------|------|
| 产品ID | 文本 | `product_id`（填 `*` 表示全局） |
| 适用Agent | 单选 | `rag_agent`（insight / nutrition / content / all） |
| 标题 | 文本 | `rag_title` |
| RAG文本 | 多行文本 | `rag_content`（**必填**） |
| 标签 | 多行文本 | `rag_tags` |

同步后注入 Insight / Nutrition / Content Agent 的 Prompt 块 `feishu_rag_context`。

---

## 4. API

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/feishu/status` | 凭证与连通性、缓存条数 |
| POST | `/api/feishu/sync` | 拉取飞书表 · body: `{ "tables": ["products","rag_chunks"] }` |
| GET | `/api/feishu/rag?product_id=&agent=insight` | 查看某 SKU 的 RAG 块 |
| GET | `/api/catalog/products` | 选品列表（飞书同步后优先） |

---

## 5. 同步操作

1. **API**：`POST /api/feishu/sync`，body 示例 `{ "tables": ["products","compliance_rules","rag_chunks","user_research"] }`
2. **脚本**：`npx tsx scripts/seed-feishu-bitable.ts --push --all --replace`（灌表 + 可选推送）
3. Path 1 **选品** 自动读 `/api/catalog/products`（飞书同步后优先 Bitable）

---

## 6. 字段映射扩展

列名别名见 `lib/feishu/field-utils.ts` → `FIELD_ALIASES`。新增列名时在对应 canonical key 下追加即可。

---

## 7. 赛后扩展

| 能力 | 状态 |
|------|------|
| Bitable 读 | ✅ 已实现 |
| RAG → Agent Prompt | ✅ insight / nutrition / content |
| 飞书审批 / 机器人 | ⏳ 见 docs/PROJECT.md §4 |
| Webhook 增量同步 | ⏳ 待做 |
| 写回飞书（洞察报告） | ⏳ 待做 |

---

## 8. 故障排查

| 现象 | 处理 |
|------|------|
| status `configured: false` | 检查 `.env.local` 三项必填 + 重启 dev |
| 鉴权失败 99991663 | App ID/Secret 错误或应用未安装 |
| 表读取失败 | 检查 table_id、应用是否有该 base 权限 |
| 同步 0 条 | 列名与 FIELD_ALIASES 不匹配；RAG 表缺少「RAG文本」列 |
| 选品仍 Mock | 需 `FEISHU_USE_AS_PRIMARY=true` 且 sync 成功 |
