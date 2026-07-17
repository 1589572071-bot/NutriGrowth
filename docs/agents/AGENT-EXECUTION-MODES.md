# Demo / 生产双模式

## 行为

| 操作 | 执行模式 | 链路 |
|------|----------|------|
| **一键跑通全链路 Demo（Mock）** | 强制 `demo` | Path 1 内部协同 → Path 2 达人创作 → Path 3 复盘 → 知识库上下文 |
| **单步运行 Agent** | 固定 `production` | **必须**配置 LLM API Key，走真实模型 + 规则引擎 |
| **Path 2 达人创作台 · AI 生成** | 同上 | 未配置 Key 时按钮禁用 |

---

## DeepSeek 接入（推荐）

在项目根目录 `.env.local`：

```bash
# 关闭仅 Mock 演示开关（可选，单步已固定走 production）
NEXT_PUBLIC_USE_MOCK=false

# DeepSeek（OpenAI 兼容格式）
DEEPSEEK_API_KEY=sk-你的密钥
LLM_BASE_URL=https://api.deepseek.com
LLM_MODEL=deepseek-v4-flash
LLM_PROVIDER=deepseek
```

| 变量 | 说明 |
|------|------|
| `DEEPSEEK_API_KEY` | [DeepSeek 控制台](https://platform.deepseek.com/) 申请的 Key |
| `LLM_BASE_URL` | 固定 `https://api.deepseek.com`（**不要**加 `/v1`，客户端会拼 `/chat/completions`） |
| `LLM_MODEL` | `deepseek-v4-flash`（快）或 `deepseek-v4-pro`（强） |
| `LLM_PROVIDER` | 顶栏展示用，填 `deepseek` |
| `LLM_JSON_MODE` | 默认 `true`；若模型不支持 `response_format`，设为 `false` |

重启 `npm run dev` 后，顶栏应显示 **「生产 LLM 就绪」** + 模型名。

验证：

```bash
curl https://api.deepseek.com/chat/completions \
  -H "Authorization: Bearer $DEEPSEEK_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"deepseek-v4-flash","messages":[{"role":"user","content":"hi"}]}'
```

---

## OpenAI / 其他兼容网关

```bash
OPENAI_API_KEY=sk-...
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-4o-mini
LLM_PROVIDER=openai
```

也可只用通用变量：`LLM_API_KEY` + `LLM_BASE_URL` + `LLM_MODEL`。

---

## 无 API Key

- **一键跑通全链路 Demo**：无需 Key
- **单步 Agent**：禁用或报错
- 命令行：`npm run verify:agents`（Mock + 引擎，不调 LLM）

## 生产 API Route

| Route | Agent |
|-------|-------|
| `GET /api/agents/status` | 探测 Key / 模型 / provider |
| `POST /api/agents/insight` | Agent 1 |
| `POST /api/agents/nutrition` | Agent 2 |
| `POST /api/agents/nutrition-compliance` | Agent 2 合规 |
| `POST /api/agents/darren-match` | Agent 3 |
| `POST /api/agents/content` | Agent 4 |

代码：`lib/llm/client.ts` · `lib/config/agent-execution.ts`
