/** 将 Prompt 模板中的 {{key}} 替换为运行时注入值 */
export function fillPromptTemplate(
  template: string,
  variables: Record<string, string>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    if (key in variables) return variables[key];
    return `{{${key}}}`;
  });
}

export function jsonBlock(value: unknown): string {
  return JSON.stringify(value, null, 2);
}
