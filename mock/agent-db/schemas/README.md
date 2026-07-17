# Agent DB Schema 目录

本目录存放 **mock/agent-db 全部逻辑表的 JSON Schema 定义**，用于：

- 对接飞书 / 真实数据源时的字段校验与映射
- 与 TypeScript 类型（`lib/types/*.ts`）对照
- CI 或脚本校验 Mock JSON 是否符合 Schema

## 文件说明

| 文件 | 说明 |
|------|------|
| [`catalog.json`](catalog.json) | **总索引**：表 ID、Mock 路径、Schema 文件、TS 类型、读取函数、建议飞书来源 |
| `*.schema.json` | 各逻辑表的 JSON Schema（Draft 2020-12） |

## 三层映射关系

```
飞书/生产数据源  →  Adapter  →  mock/agent-db/*.json
                                      ↓
                              lib/agent-db/index.ts（读取层）
                                      ↓
                              lib/types/*.ts（应用类型）
```

## 维护约定

1. **新增 Mock 表**：先在本目录添加 `*.schema.json`，再在 `catalog.json` 注册一行。
2. **字段变更**：同步更新对应 Schema、`lib/types` 与 [`docs/DATA-SCHEMA.md`](../../docs/DATA-SCHEMA.md)。
3. **校验 Mock**（可选）：使用 `ajv` 等工具对照 Schema 校验 `mock/agent-db/` 下 JSON。

## 相关文档

- 总映射与人读说明：[`docs/DATA-SCHEMA.md`](../../docs/DATA-SCHEMA.md)
- Agent Prompt（独立目录）：[`prompts/`](../../prompts/)
