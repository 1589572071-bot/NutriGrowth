export class LlmNotConfiguredError extends Error {
  readonly code = "LLM_NOT_CONFIGURED";

  constructor(
    message = "未配置 LLM API Key，请在 .env.local 设置 DEEPSEEK_API_KEY、LLM_API_KEY 或 OPENAI_API_KEY"
  ) {
    super(message);
    this.name = "LlmNotConfiguredError";
  }
}

export class LlmResponseParseError extends Error {
  readonly code = "LLM_PARSE_ERROR";

  constructor(message = "LLM 返回内容无法解析为 JSON") {
    super(message);
    this.name = "LlmResponseParseError";
  }
}
