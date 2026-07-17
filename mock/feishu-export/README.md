# 飞书多维表格 · Mock 数据导入包

从 `mock/agent-db` 导出的 Demo 数据，列名与 `lib/feishu/field-utils.ts` 映射一致。

## 方式 A：CSV 导入（推荐 · 无需写权限）

1. 在飞书 Base 里打开 **产品主数据** 表（当前 `tbl0KQJ1IHoBb1pz`）
2. 右上角 **导入** → 选择 `产品主数据.csv` → 编码 **UTF-8**
3. 新建子表 **RAG检索文本**，同样导入 `RAG检索文本.csv`
4. 复制 RAG 表的 URL，把 `table=` 填到 `.env.local` 的 `FEISHU_TABLE_RAG_CHUNKS`
5. 重启 dev → `POST /api/feishu/sync` 或运行 seed 脚本 `--push`

## 方式 B：脚本 API 直写

```bash
# 重新生成 CSV
npx tsx scripts/seed-feishu-bitable.ts

# 写入飞书（需应用有多维表格编辑权限 + Base 添加文档应用·可编辑）
npx tsx scripts/seed-feishu-bitable.ts --push
```

## 文件说明

| 文件 | 行数 | 用途 |
|------|------|------|
| `产品主数据.csv` | 7 SKU | Path 1 选品 |
| `RAG检索文本.csv` | 5 条 | Insight / Nutrition / Content Agent |

重新生成：`npx tsx scripts/seed-feishu-bitable.ts`
